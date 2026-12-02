import { getRequestContext } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { logger } from "@/lib/logger";
import { decryptEnvelopeAsync } from '@/lib/envelopeCrypto';
import { recordVaultStorageObject, deleteVaultStorageObject } from '@/lib/vaultQuota';
import { putVaultObject, getVaultObject, deleteVaultObject } from '@/lib/storageAdapter';


export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!id) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

    // -------------------------------------------------------------------------
    // Zero-Knowledge Strict Assertion
    // -------------------------------------------------------------------------
    // Decryption keys must NEVER be transmitted to the server.
    const url = request.url;
    if (url.includes('#k=') || url.includes('?k=') || url.includes('&k=')) {
      logger.error('[SECURITY_VIOLATION] Client sent decryption key in URL!');
      return NextResponse.json({ 
        error: 'ZERO-KNOWLEDGE VIOLATION: Decryption key must remain in client URL fragment.' 
      }, { status: 400 });
    }

    const ctx = getRequestContext();
    const db = ctx.env.DB;
    const storage = ctx.env.STEALTH_STORAGE;
    const kv = ctx.env.STEALTH_KV;

    // -------------------------------------------------------------------------
    // 1. Query stealth_secrets
    // -------------------------------------------------------------------------
    const secretRecord: any = await db.prepare(
      `SELECT * FROM stealth_secrets WHERE id = ?`
    ).bind(id).first();

    function parseUtcDate(dateStr: string | null | undefined): Date | null {
      if (!dateStr) return null;
      const s = String(dateStr).trim();
      if (!s.endsWith('Z') && !s.includes('+')) {
        return new Date(s.replace(' ', 'T') + 'Z');
      }
      return new Date(s);
    }

    if (secretRecord) {
      const now = new Date();

      // Check Expiry
      if (secretRecord.expires_at) {
        const expiry = parseUtcDate(secretRecord.expires_at);
        if (expiry && expiry < now) {
          await deleteVaultObject({ storage, key: secretRecord.storage_key });
          if (kv) await kv.delete(`secret:${id}:views`);
          await deleteVaultStorageObject(db, secretRecord.storage_key);
          await db.prepare(`DELETE FROM stealth_secrets WHERE id = ?`).bind(id).run();
          return NextResponse.json({ 
            error: 'This secret has expired and was automatically destroyed.',
            expired: true 
          }, { status: 410 });
        }
      }

      // Check Time-Lock (available_from)
      if (secretRecord.available_from) {
        const availableFrom = parseUtcDate(secretRecord.available_from);
        if (availableFrom && availableFrom > now) {
          return NextResponse.json({ 
            error: `This secret is time-locked until ${availableFrom.toUTCString()}.`,
            locked: true,
            available_from: secretRecord.available_from
          }, { status: 403 });
        }
      }

      // Check if already viewed / burned
      const maxViews = secretRecord.max_views || 1;
      const currentViews = secretRecord.view_count || 0;
      if (secretRecord.is_viewed === 1 || currentViews >= maxViews) {
        return NextResponse.json({ 
          error: 'This secret has already been read and burned from physical storage.',
          burned: true 
        }, { status: 410 });
      }

      // Geofencing verification
      const clientCountry = request.headers.get('cf-ipcountry') || request.headers.get('cf-country');
      const clientIp = request.headers.get('cf-connecting-ip') || 
                       request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                       '127.0.0.1';

      if (secretRecord.allowed_countries) {
        const list = secretRecord.allowed_countries.split(',').map((c: string) => c.trim().toUpperCase());
        if (!clientCountry || !list.includes(clientCountry.toUpperCase())) {
          return NextResponse.json({ 
            error: 'ACCESS DENIED: Geofenced secret. Access not authorized from your location.' 
          }, { status: 403 });
        }
      }

      // IP allowlist verification
      if (secretRecord.allowed_ips) {
        const list = secretRecord.allowed_ips.split(',').map((ip: string) => ip.trim());
        const isMatch = list.some((allowed: string) => {
          if (allowed.includes('/')) return clientIp.startsWith(allowed.split('/')[0]);
          return clientIp === allowed;
        });
        if (!isMatch) {
          return NextResponse.json({ 
            error: 'ACCESS DENIED: Source IP not authorized by sender.' 
          }, { status: 403 });
        }
      }

      // Atomic Claim & View Increment
      const deletionTimestamp = new Date().toISOString();
      const tenMinutesFromNow = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      const claim: any = await db.prepare(
        `UPDATE stealth_secrets 
         SET view_count = view_count + 1,
             is_viewed = CASE WHEN view_count + 1 >= max_views THEN 1 ELSE 0 END,
             expires_at = CASE WHEN view_count + 1 >= max_views THEN ? ELSE expires_at END
         WHERE id = ? AND is_viewed = 0
         RETURNING id, view_count, max_views, expires_at, is_viewed`
      ).bind(tenMinutesFromNow, id).first();

      if (!claim) {
        return NextResponse.json({ 
          error: 'This secret has already been viewed and burned.',
          burned: true 
        }, { status: 410 });
      }

      const isFinalBurn = claim.is_viewed === 1;

      // Retrieve payload from physical R2 / B2 storage
      const fetched = await getVaultObject({
        storage,
        key: secretRecord.storage_key,
      });
      if (!fetched) {
        return NextResponse.json({ 
          error: 'Payload missing in physical storage or already purged.',
          burned: true 
        }, { status: 410 });
      }

      const rawEnvelopeBuffer = Buffer.from(fetched.data);

      // If final burn reached: execute Vault Bridge (if configured) and purge from R2/B2/KV/ledger
      if (isFinalBurn) {
        if (secretRecord.save_to_vault === 1) {
          try {
            const vaultFileId = `vf_${id}`;
            const existing = await db.prepare('SELECT id FROM vault_files WHERE id = ?').bind(vaultFileId).first();
            if (!existing) {
              const vaultStorageKey = `vault/${vaultFileId}`;
              const ownerUserId = String(secretRecord.user_id || 'stealth_vault_bridge');
              const putVault = await putVaultObject({
                storage,
                key: vaultStorageKey,
                data: fetched.data,
                preferredBackend: fetched.data.byteLength >= 50 * 1024 * 1024 ? 'b2' : 'r2',
              });
              await db.prepare(`
                INSERT INTO vault_files (
                  id, user_id, storage_key, wrapped_key, file_iv, encrypted_metadata, meta_iv, file_size, total_chunks, chunk_hashes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `).bind(
                vaultFileId,
                ownerUserId,
                vaultStorageKey,
                'zero_knowledge_envelope',
                secretRecord.iv,
                JSON.stringify({ name: `burned_secret_${id}.bin`, type: secretRecord.secret_type || 'secret' }),
                secretRecord.iv,
                rawEnvelopeBuffer.byteLength || 0,
                1,
                '[]'
              ).run();
              await recordVaultStorageObject({
                db,
                id: vaultFileId,
                userId: ownerUserId,
                product: 'vault',
                storageKey: vaultStorageKey,
                storageBackend: putVault.storageBackend,
                sizeBytes: rawEnvelopeBuffer.byteLength || 0,
              });
              logger.info(`[VAULT_BRIDGE] Successfully archived burned secret ${id} into Stealth Vault.`);
            }
          } catch (vbErr) {
            logger.warn('[VAULT_BRIDGE_ERROR]', vbErr);
          }
        }

        // Proactively purge from physical R2/B2, ledger, and KV upon final burn
        await deleteVaultObject({ storage, key: secretRecord.storage_key, backendHint: fetched.backend });
        await deleteVaultStorageObject(db, secretRecord.storage_key);
        if (kv) await kv.delete(`secret:${id}:views`);
      }

      // Decrypt KMS Envelope layer (if envelope encryption was applied)
      let clientCipherBuffer: Uint8Array | Buffer | ArrayBuffer = rawEnvelopeBuffer;
      if (secretRecord.kms_encrypted === 1 && secretRecord.envelope_iv && secretRecord.envelope_tag) {
        try {
          clientCipherBuffer = await decryptEnvelopeAsync(
            rawEnvelopeBuffer,
            secretRecord.envelope_iv,
            secretRecord.envelope_tag
          );
        } catch (decryptErr) {
          logger.error('[KMS_ENVELOPE_DECRYPT_FAILURE]', decryptErr);
          return NextResponse.json({ error: 'Server KMS decryption failure.' }, { status: 500 });
        }
      }

      // Return base64url encoded client ciphertext (native Buffer for 100MB performance)
      const base64Cipher = (Buffer.isBuffer(clientCipherBuffer) ? clientCipherBuffer : Buffer.from(clientCipherBuffer)).toString('base64url');

      const viewsUsed = claim.view_count || currentViews + 1;
      const viewsRemaining = Math.max(0, maxViews - viewsUsed);

      return NextResponse.json({
        id,
        cipher: base64Cipher,
        iv: secretRecord.iv,
        secret_type: secretRecord.secret_type || (secretRecord.is_file ? 'file' : 'text'),
        isFile: secretRecord.is_file === 1,
        hasPassword: secretRecord.has_password === 1,
        salt: secretRecord.salt,
        max_views: maxViews,
        views_used: viewsUsed,
        views_remaining: viewsRemaining,
        burned: isFinalBurn,
        created_at: secretRecord.created_at,
        expires_at: (claim as any)?.expires_at || tenMinutesFromNow,
        burn_window_seconds: 600,
        deleted_at: isFinalBurn ? deletionTimestamp : null,
        ttl_hours: 24
      });
    }

    // -------------------------------------------------------------------------
    // 2. Fallback: Check vault_shares (Vault shared file)
    // -------------------------------------------------------------------------
    const share: any = await db.prepare(`
      SELECT file_name_encrypted, file_size, mime_type, share_iv, expires_at, access_password_hash
      FROM vault_shares WHERE id = ?
    `).bind(id).first();

    if (!share) {
      return NextResponse.json({ error: 'Link expired or deleted' }, { status: 404 });
    }

    if (share.expires_at) {
      const expiry = new Date(share.expires_at);
      if (expiry < new Date()) {
        await deleteVaultObject({ storage, key: `shares/${id}` });
        await deleteVaultStorageObject(db, `shares/${id}`);
        await db.prepare(`DELETE FROM vault_shares WHERE id = ?`).bind(id).run();
        return NextResponse.json({ error: 'This secure payload has expired and been wiped.' }, { status: 410 });
      }
    }

    return NextResponse.json({
      id,
      encryptedMeta: share.file_name_encrypted,
      fileSize: share.file_size,
      mimeType: share.mime_type,
      shareIv: share.share_iv,
      requiresPassword: !!share.access_password_hash
    });
  } catch (error) {
    logger.error('Public secret share fetch failure:', error);
    return NextResponse.json({ error: 'Zero-knowledge bridge disruption' }, { status: 500 });
  }
}
