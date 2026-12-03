import { getRequestContext } from '@/lib/db';
import { auth } from '@/auth';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { verifyActiveAccess } from '@/lib/subscription';
import { logger } from "@/lib/logger";
import { selectStorageBackend, putVaultObject, getVaultObject, deleteVaultObject } from '@/lib/storageAdapter';
import {
  ensureVaultStorageTables,
  getUnifiedVaultStorageSummary,
  assertStorageQuota,
  recordVaultStorageObject,
  deleteVaultStorageObject,
} from '@/lib/vaultQuota';


async function resolveVaultUser(request: NextRequest): Promise<string | null> {
  const fromHelper = await resolveAuthorizedUser(request);
  if (fromHelper) return fromHelper;
  const session = await auth();
  return session?.user?.email?.trim().toLowerCase() || null;
}

export async function GET(request: NextRequest, context: { params: Promise<{ slug?: string[] }> }) {
  try {
    const params = await context.params;
    const slug = params.slug || [];
    const primary = slug[0] || '';

    // Route 0: unified combined vault quota across all 16 products
    if (primary === 'quota') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      const ctx = getRequestContext();
      const summary = await getUnifiedVaultStorageSummary(ctx.env.DB, userId);
      return NextResponse.json(summary);
    }

    // Route 1: files (or root /api/vault)
    if (primary === 'files' || primary === '') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);

      const { results } = await db.prepare(
        `SELECT id, wrapped_key, file_iv, encrypted_metadata AS encrypted_meta, meta_iv, file_size, total_chunks, chunk_hashes,
                COALESCE(storage_backend, 'r2') AS storage_backend, created_at 
         FROM vault_files 
         WHERE user_id = ? 
         ORDER BY created_at DESC`
      ).bind(userId).all();

      return NextResponse.json({ files: results || [] });
    }

    // Route 2: profile
    if (primary === 'profile') {
      const userId = await resolveVaultUser(request);
      if (!userId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }

      const ctx = getRequestContext();
      const db = ctx.env.DB;

      const profile = await db.prepare(
        `SELECT salt, salt2, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec FROM vault_users WHERE user_id = ?`
      ).bind(userId).first() as any;

      if (!profile || !profile.wrapped_vault_key_pwd) {
        return NextResponse.json({ exists: false });
      }

      return NextResponse.json({ exists: true, profile });
    }

    // Route 3: download/[id]
    if (primary === 'download' && slug[1]) {
      const fileId = slug[1];
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);
      const storage = ctx.env.STEALTH_STORAGE;

      // Verify ownership
      const fileRecord: any = await db.prepare(
        `SELECT id, storage_key, COALESCE(storage_backend, 'r2') AS storage_backend, total_chunks, chunk_hashes, wrapped_key, file_iv, encrypted_metadata, meta_iv, file_size 
         FROM vault_files 
         WHERE id = ? AND user_id = ?`
      ).bind(fileId, userId).first();

      if (!fileRecord) {
        return NextResponse.json({ error: 'File not found or permission denied' }, { status: 404 });
      }

      const url = new URL(request.url);
      const manifestParam = url.searchParams.get('manifest');
      const chunkParam = url.searchParams.get('chunk');

      // Manifest request
      if (manifestParam === 'true') {
        const { results: chunks } = await db.prepare(
          `SELECT chunk_index, chunk_hash, chunk_iv, chunk_size, storage_key, COALESCE(storage_backend, 'r2') AS storage_backend 
           FROM vault_file_chunks 
           WHERE file_id = ? 
           ORDER BY chunk_index ASC`
        ).bind(fileId).all();

        return NextResponse.json({
          fileId: fileRecord.id,
          wrappedKey: fileRecord.wrapped_key,
          fileIv: fileRecord.file_iv,
          encryptedMeta: fileRecord.encrypted_metadata,
          metaIv: fileRecord.meta_iv,
          fileSize: fileRecord.file_size,
          storageBackend: fileRecord.storage_backend || 'r2',
          totalChunks: fileRecord.total_chunks || 1,
          chunkHashes: fileRecord.chunk_hashes ? JSON.parse(fileRecord.chunk_hashes) : [],
          chunks: chunks || []
        });
      }

      // Individual chunk request
      if (chunkParam !== null) {
        const chunkIndex = parseInt(chunkParam, 10);
        const chunkRecord: any = await db.prepare(
          `SELECT storage_key, chunk_hash, chunk_iv, COALESCE(storage_backend, ?) AS storage_backend FROM vault_file_chunks WHERE file_id = ? AND chunk_index = ?`
        ).bind(fileRecord.storage_backend || 'r2', fileId, chunkIndex).first();

        const storageKey = chunkRecord ? chunkRecord.storage_key : `${fileRecord.storage_key}/chunk_${chunkIndex}`;
        const obj = await getVaultObject({
          storage,
          key: storageKey,
          backendHint: chunkRecord?.storage_backend || fileRecord.storage_backend,
        });
        if (!obj) {
          return NextResponse.json({ error: `Chunk ${chunkIndex} missing in storage` }, { status: 404 });
        }

        const headers = new Headers();
        if (chunkRecord?.chunk_hash) headers.set('X-Chunk-Hash', chunkRecord.chunk_hash);
        if (chunkRecord?.chunk_iv) headers.set('X-Chunk-Iv', chunkRecord.chunk_iv);
        headers.set('X-Storage-Backend', obj.backend);
        headers.set('Content-Type', 'application/octet-stream');
        return new NextResponse(new Uint8Array(obj.data), { headers });
      }

      // Single-file ciphertext download (server never parses encrypted_metadata plaintext)
      const directObj =
        (await getVaultObject({
          storage,
          key: fileRecord.storage_key,
          backendHint: fileRecord.storage_backend,
        })) ||
        (await getVaultObject({
          storage,
          key: `${fileRecord.storage_key}/chunk_0`,
          backendHint: fileRecord.storage_backend,
        }));

      if (!directObj) {
        return NextResponse.json({ error: 'Object missing in physical storage' }, { status: 404 });
      }

      return new NextResponse(new Uint8Array(directObj.data), {
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Storage-Backend': directObj.backend,
          'Content-Disposition': 'attachment',
        },
      });
    }

    // Route 4: upload-status (checks uploaded chunks for resumable uploads)
    if (primary === 'upload-status') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const url = new URL(request.url);
      const fileId = url.searchParams.get('id');
      if (!fileId) return NextResponse.json({ error: 'Missing file id' }, { status: 400 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;

      const { results } = await db.prepare(
        `SELECT chunk_index FROM vault_file_chunks WHERE file_id = ? ORDER BY chunk_index ASC`
      ).bind(fileId).all();

      const fileRecord: any = await db.prepare(
        `SELECT total_chunks, file_size FROM vault_files WHERE id = ? AND user_id = ?`
      ).bind(fileId, userId).first();

      return NextResponse.json({
        fileId,
        totalChunks: fileRecord?.total_chunks || 1,
        uploadedChunks: results ? results.map((r: any) => r.chunk_index) : [],
        isComplete: fileRecord && results && results.length >= (fileRecord.total_chunks || 1)
      });
    }

    // Route 5: sync (desktop bidirectional synchronization)
    if (primary === 'sync') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);

      const { results: files } = await db.prepare(`
        SELECT id, wrapped_key, file_iv, encrypted_metadata AS encrypted_meta, meta_iv, file_size, total_chunks, chunk_hashes,
               COALESCE(storage_backend, 'r2') AS storage_backend, created_at
        FROM vault_files
        WHERE user_id = ?
        ORDER BY created_at DESC
      `).bind(userId).all();

      return NextResponse.json({
        success: true,
        serverTime: new Date().toISOString(),
        files: files || []
      });
    }

    // Route 6: share (fetch share payload, enforce expiration & geo/IP blocking)
    if (primary === 'share') {
      const url = new URL(request.url);
      const shareId = url.searchParams.get('id') || slug[1];
      if (!shareId) return NextResponse.json({ error: 'Missing share id' }, { status: 400 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      const storage = ctx.env.STEALTH_STORAGE;

      const share: any = await db.prepare(`
        SELECT id, owner_id, file_name_encrypted, file_size, mime_type, share_iv, created_at, expires_at, access_password_hash,
               blocked_countries, blocked_ips, whitelist_ips, whitelist_domains, pgp_key, is_revoked
        FROM vault_shares WHERE id = ?
      `).bind(shareId).first();

      if (!share || share.is_revoked === 1) {
        return NextResponse.json({ error: 'This secure link has been revoked or does not exist.' }, { status: 410 });
      }

      const now = new Date();
      if (share.expires_at) {
        const expiry = new Date(share.expires_at);
        if (expiry < now) {
          await storage.delete(`shares/${shareId}`).catch(() => {});
          await db.prepare(`DELETE FROM vault_shares WHERE id = ?`).bind(shareId).run();
          return NextResponse.json({ error: 'This secret has expired and was automatically destroyed.', expired: true }, { status: 410 });
        }
      }

      // Geo / IP blocking
      const clientCountry = request.headers.get('cf-ipcountry') || request.headers.get('cf-country');
      const clientIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

      if (share.blocked_countries) {
        const blockedList = share.blocked_countries.split(',').map((c: string) => c.trim().toUpperCase());
        if (clientCountry && blockedList.includes(clientCountry.toUpperCase())) {
          return NextResponse.json({ error: 'Access denied: Location blocked by sender policy.' }, { status: 403 });
        }
      }

      if (share.blocked_ips) {
        const blockedIps = share.blocked_ips.split(',').map((ip: string) => ip.trim());
        if (blockedIps.includes(clientIp)) {
          return NextResponse.json({ error: 'Access denied: IP address blocked by sender policy.' }, { status: 403 });
        }
      }

      if (share.whitelist_ips) {
        const allowedIps = share.whitelist_ips.split(',').map((ip: string) => ip.trim());
        if (!allowedIps.includes(clientIp)) {
          return NextResponse.json({ error: 'Access denied: IP address not on whitelist.' }, { status: 403 });
        }
      }

      const downloadParam = url.searchParams.get('download');
      if (downloadParam === 'true') {
        const obj = await storage.get(`shares/${shareId}`);
        if (!obj) {
          return NextResponse.json({ error: 'Ciphertext object not found in physical storage.' }, { status: 404 });
        }
        const headers = new Headers();
        headers.set('Content-Type', 'application/octet-stream');
        headers.set('X-Share-Iv', share.share_iv);
        return new NextResponse(obj.body, { headers });
      }

      return NextResponse.json({
        id: share.id,
        encryptedMeta: share.file_name_encrypted,
        fileSize: share.file_size,
        mimeType: share.mime_type,
        shareIv: share.share_iv,
        createdAt: share.created_at,
        expiresAt: share.expires_at,
        hasPassword: !!share.access_password_hash,
        hasPgp: !!share.pgp_key,
        pgpKey: share.pgp_key || null
      });
    }

    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  } catch (error: any) {
    logger.error('Vault API GET error:', error);
    return NextResponse.json({ error: 'Fetch failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ slug?: string[] }> }) {
  try {
    const params = await context.params;
    const slug = params.slug || [];
    const primary = slug[0] || '';

    // Route 1: profile initialization
    if (primary === 'profile') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const { salt, salt2, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, recovery_mnemonic_hash } = await request.json();

      if (!salt || !wrapped_vault_key_pwd || !iv_pwd || !wrapped_vault_key_rec || !iv_rec) {
        return NextResponse.json({ error: 'Incomplete credentials payload' }, { status: 400 });
      }

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      try { await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_hash TEXT DEFAULT ''`).run(); } catch {}
      try { await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_salt TEXT DEFAULT ''`).run(); } catch {}

      const existing = await db.prepare(`SELECT user_id, wrapped_vault_key_pwd FROM vault_users WHERE user_id = ?`).bind(userId).first() as any;
      if (existing && existing.wrapped_vault_key_pwd) {
        return NextResponse.json({ error: 'Vault already initialized' }, { status: 409 });
      }

      const recSalt = salt2 || salt;
      const recHash = typeof recovery_mnemonic_hash === 'string' && /^[a-f0-9]{64}$/i.test(recovery_mnemonic_hash) ? recovery_mnemonic_hash : '';

      if (existing) {
        await db.prepare(`
          UPDATE vault_users 
          SET salt = ?, salt2 = ?, wrapped_vault_key_pwd = ?, iv_pwd = ?, wrapped_vault_key_rec = ?, iv_rec = ?,
              recovery_mnemonic_hash = COALESCE(NULLIF(?, ''), recovery_mnemonic_hash),
              recovery_mnemonic_salt = COALESCE(NULLIF(?, ''), recovery_mnemonic_salt)
          WHERE user_id = ?
        `).bind(salt, recSalt, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, recHash, recSalt, userId).run();
      } else {
        await db.prepare(`
          INSERT INTO vault_users (user_id, salt, salt2, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, recovery_mnemonic_hash, recovery_mnemonic_salt)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(userId, salt, recSalt, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, recHash, recSalt).run();
      }

      return NextResponse.json({ success: true });
    }

    // Route 2: share creation
    if (primary === 'share') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const isActive = await verifyActiveAccess(userId);
      if (!isActive) {
        return NextResponse.json({ error: 'ACCESS_DENIED_EXPIRED', locked: true }, { status: 403 });
      }

      const formData = await request.formData();
      const file = formData.get('file') as File;
      const encryptedMeta = formData.get('encryptedMeta') as string;
      const shareIv = formData.get('shareIv') as string;
      const fileSize = parseInt(formData.get('fileSize') as string || '0');
      const mimeType = formData.get('mimeType') as string || 'application/octet-stream';
      const expiryHoursRaw = formData.get('expiryHours') as string | null;
      const passwordHash = formData.get('passwordHash') as string | null;

      if (!file || !encryptedMeta || !shareIv) {
        return NextResponse.json({ error: 'Incomplete encryption package' }, { status: 400 });
      }

      let hours = 24;
      if (expiryHoursRaw) {
        const parsed = parseInt(expiryHoursRaw);
        if (!isNaN(parsed) && parsed > 0) {
          hours = Math.min(336, parsed);
        }
      }
      const now = new Date();
      now.setHours(now.getHours() + hours);
      const expiresAt = now.toISOString();

      const blockedCountries = (formData.get('blockedCountries') as string) || '';
      const blockedIps = (formData.get('blockedIps') as string) || '';
      const whitelistIps = (formData.get('whitelistIps') as string) || '';
      const whitelistDomains = (formData.get('whitelistDomains') as string) || '';
      const pgpKey = (formData.get('pgpKey') as string) || '';

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);
      const storage = ctx.env.STEALTH_STORAGE;

      const buffer = await file.arrayBuffer();
      const effectiveSize = Math.max(fileSize || 0, buffer.byteLength);
      const quotaCheck = await assertStorageQuota(db, userId, effectiveSize);
      if (!quotaCheck.allowed) {
        return NextResponse.json(quotaCheck.body, { status: quotaCheck.status });
      }

      // Ensure optional columns exist
      try { await db.prepare(`ALTER TABLE vault_shares ADD COLUMN blocked_countries TEXT`).run(); } catch {}
      try { await db.prepare(`ALTER TABLE vault_shares ADD COLUMN blocked_ips TEXT`).run(); } catch {}
      try { await db.prepare(`ALTER TABLE vault_shares ADD COLUMN whitelist_ips TEXT`).run(); } catch {}
      try { await db.prepare(`ALTER TABLE vault_shares ADD COLUMN whitelist_domains TEXT`).run(); } catch {}
      try { await db.prepare(`ALTER TABLE vault_shares ADD COLUMN pgp_key TEXT`).run(); } catch {}
      try { await db.prepare(`ALTER TABLE vault_shares ADD COLUMN is_revoked INTEGER DEFAULT 0`).run(); } catch {}

      const shareId = uuidv4();
      const storageKey = `shares/${shareId}`;
      const preferredBackend = selectStorageBackend(effectiveSize, mimeType);

      const stored = await putVaultObject({
        storage,
        key: storageKey,
        data: buffer,
        preferredBackend,
        contentType: 'application/octet-stream',
        customMetadata: {
          shareId,
          ownerId: userId,
        },
      });

      await db.prepare(`
        INSERT INTO vault_shares (
          id, owner_id, file_name_encrypted, file_size, mime_type, share_iv, expires_at, access_password_hash,
          blocked_countries, blocked_ips, whitelist_ips, whitelist_domains, pgp_key
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        shareId,
        userId,
        encryptedMeta,
        effectiveSize,
        mimeType,
        shareIv,
        expiresAt,
        passwordHash,
        blockedCountries,
        blockedIps,
        whitelistIps,
        whitelistDomains,
        pgpKey
      ).run();

      await recordVaultStorageObject({
        db,
        id: shareId,
        userId,
        product: 'vault',
        storageKey,
        storageBackend: stored.storageBackend,
        sizeBytes: effectiveSize,
      });

      return NextResponse.json({ success: true, shareId, storageBackend: stored.storageBackend });
    }

    // Route 3: file upload (Initial metadata + optional chunk 0)
    if (primary === 'upload') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const isActive = await verifyActiveAccess(userId);
      if (!isActive) {
        return NextResponse.json({ error: 'ACCESS_DENIED_EXPIRED', locked: true }, { status: 403 });
      }

      const formData = await request.formData();
      const file = formData.get('file') as File;
      const wrappedKey = (formData.get('wrappedKey') as string) || '';
      const fileIv = formData.get('fileIv') as string;
      const encryptedMetadata = formData.get('encryptedMetadata') as string;
      const metaIv = formData.get('metaIv') as string;
      const fileSize = parseInt(formData.get('fileSize') as string || '0');
      const totalChunks = parseInt(formData.get('totalChunks') as string || '1');
      const chunkHashes = (formData.get('chunkHashes') as string) || '[]';
      const fileId = (formData.get('fileId') as string) || uuidv4();
      const chunkHash = (formData.get('chunkHash') as string) || '';
      const chunkIv = (formData.get('chunkIv') as string) || fileIv;

      if (!file || !fileIv || !encryptedMetadata || !metaIv) {
        return NextResponse.json({ error: 'Incomplete payload' }, { status: 400 });
      }

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);
      const storage = ctx.env.STEALTH_STORAGE;

      const buffer = await file.arrayBuffer();
      const logicalSize = Math.max(fileSize || 0, buffer.byteLength);

      const quotaCheck = await assertStorageQuota(db, userId, logicalSize);
      if (!quotaCheck.allowed) {
        return NextResponse.json(quotaCheck.body, { status: quotaCheck.status });
      }

      const storageKey = `vault/${userId}/${fileId}`;
      const preferredBackend = selectStorageBackend(logicalSize);
      const chunk0StorageKey = totalChunks > 1 ? `${storageKey}/chunk_0` : storageKey;

      const stored = await putVaultObject({
        storage,
        key: chunk0StorageKey,
        data: buffer,
        preferredBackend,
        contentType: 'application/octet-stream',
        customMetadata: {
          fileId,
          userId,
          chunkIndex: '0',
        },
      });

      // Insert file record with routed storage backend
      await db.prepare(`
        INSERT INTO vault_files (id, user_id, storage_key, storage_backend, wrapped_key, file_iv, encrypted_metadata, meta_iv, file_size, total_chunks, chunk_hashes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        fileId,
        userId,
        storageKey,
        stored.storageBackend,
        wrappedKey,
        fileIv,
        encryptedMetadata,
        metaIv,
        logicalSize,
        totalChunks,
        chunkHashes
      ).run();

      // Insert chunk 0 into vault_file_chunks
      const chunk0Id = uuidv4();
      await db.prepare(`
        INSERT INTO vault_file_chunks (id, file_id, chunk_index, storage_key, storage_backend, chunk_hash, chunk_iv, chunk_size)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        chunk0Id,
        fileId,
        0,
        chunk0StorageKey,
        stored.storageBackend,
        chunkHash || '',
        chunkIv,
        buffer.byteLength
      ).run();

      await recordVaultStorageObject({
        db,
        id: fileId,
        userId,
        product: 'vault',
        storageKey,
        storageBackend: stored.storageBackend,
        sizeBytes: logicalSize,
      });

      return NextResponse.json({
        success: true,
        id: fileId,
        storageBackend: stored.storageBackend,
      });
    }

    // Route 4: file chunk upload (supports both FormData AND raw application/octet-stream for max throughput)
    if (primary === 'upload-chunk' || primary === 'chunk') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const isActive = await verifyActiveAccess(userId);
      if (!isActive) {
        return NextResponse.json({ error: 'ACCESS_DENIED_EXPIRED', locked: true }, { status: 403 });
      }

      let fileId = '';
      let chunkIndex = NaN;
      let chunkHash = '';
      let chunkIv = '';
      let chunkSize = 0;
      let chunkBuffer: ArrayBuffer;

      const contentTypeHeader = request.headers.get('content-type') || '';
      if (contentTypeHeader.includes('application/octet-stream')) {
        fileId = request.headers.get('x-vault-file-id') || '';
        chunkIndex = parseInt(request.headers.get('x-vault-chunk-index') || '', 10);
        chunkHash = request.headers.get('x-vault-chunk-hash') || '';
        chunkIv = request.headers.get('x-vault-chunk-iv') || '';
        chunkBuffer = await request.arrayBuffer();
        chunkSize = parseInt(request.headers.get('x-vault-chunk-size') || '0', 10) || chunkBuffer.byteLength;
      } else {
        const formData = await request.formData();
        fileId = (formData.get('fileId') as string) || '';
        chunkIndex = parseInt(formData.get('chunkIndex') as string, 10);
        const chunk = formData.get('chunk') as File;
        chunkHash = (formData.get('chunkHash') as string) || '';
        chunkIv = (formData.get('chunkIv') as string) || '';
        chunkSize = parseInt((formData.get('chunkSize') as string) || '0', 10);
        if (!chunk) {
          return NextResponse.json({ error: 'Incomplete chunk payload' }, { status: 400 });
        }
        chunkBuffer = await chunk.arrayBuffer();
      }

      if (!fileId || isNaN(chunkIndex) || chunkBuffer.byteLength === 0) {
        return NextResponse.json({ error: 'Incomplete chunk payload' }, { status: 400 });
      }

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);
      const storage = ctx.env.STEALTH_STORAGE;

      // Verify file ownership & resolve consistent backend
      const fileRecord: any = await db.prepare(
        `SELECT id, storage_key, file_size, COALESCE(storage_backend, 'r2') AS storage_backend FROM vault_files WHERE id = ? AND user_id = ?`
      ).bind(fileId, userId).first();

      if (!fileRecord) {
        return NextResponse.json({ error: 'Vault file not found or unauthorized' }, { status: 404 });
      }

      const chunkStorageKey = `${fileRecord.storage_key}/chunk_${chunkIndex}`;
      const preferredBackend: 'r2' | 'b2' =
        fileRecord.storage_backend === 'b2' || fileRecord.storage_backend === 'b2-local-mirror'
          ? 'b2'
          : selectStorageBackend(fileRecord.file_size || chunkBuffer.byteLength);

      const stored = await putVaultObject({
        storage,
        key: chunkStorageKey,
        data: chunkBuffer,
        preferredBackend,
        contentType: 'application/octet-stream',
        customMetadata: {
          fileId,
          userId,
          chunkIndex: String(chunkIndex),
        },
      });

      const chunkId = uuidv4();
      await db.prepare(`
        INSERT INTO vault_file_chunks (id, file_id, chunk_index, storage_key, storage_backend, chunk_hash, chunk_iv, chunk_size)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        chunkId,
        fileId,
        chunkIndex,
        chunkStorageKey,
        stored.storageBackend,
        chunkHash,
        chunkIv,
        chunkSize || chunkBuffer.byteLength
      ).run();

      return NextResponse.json({
        success: true,
        chunkIndex,
        storageBackend: stored.storageBackend,
      });
    }

    // Route 5: finalize chunked upload manifest (stores full verified chunk hashes after parallel streaming)
    if (primary === 'finalize') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const body = await request.json();
      const { fileId, chunkHashes, totalChunks, fileSize } = body;
      if (!fileId) {
        return NextResponse.json({ error: 'Missing fileId' }, { status: 400 });
      }

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);

      const fileRecord: any = await db
        .prepare(`SELECT id, storage_key, file_size, COALESCE(storage_backend, 'r2') AS storage_backend FROM vault_files WHERE id = ? AND user_id = ?`)
        .bind(fileId, userId)
        .first();
      if (!fileRecord) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }

      await db
        .prepare(
          `UPDATE vault_files SET chunk_hashes = COALESCE(?, chunk_hashes), total_chunks = COALESCE(?, total_chunks), file_size = COALESCE(?, file_size) WHERE id = ? AND user_id = ?`
        )
        .bind(
          Array.isArray(chunkHashes) ? JSON.stringify(chunkHashes) : null,
          typeof totalChunks === 'number' ? totalChunks : null,
          typeof fileSize === 'number' ? fileSize : null,
          fileId,
          userId
        )
        .run();

      const finalSize = typeof fileSize === 'number' ? fileSize : fileRecord.file_size;
      await recordVaultStorageObject({
        db,
        id: fileId,
        userId,
        product: 'vault',
        storageKey: fileRecord.storage_key,
        storageBackend: fileRecord.storage_backend,
        sizeBytes: finalSize,
      });

      const summary = await getUnifiedVaultStorageSummary(db, userId);
      return NextResponse.json({
        success: true,
        fileId,
        storageBackend: fileRecord.storage_backend,
        quota: summary,
      });
    }

    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  } catch (error: any) {
    logger.error('Vault API Mutate error:', error);
    return NextResponse.json({ error: 'Logic breakdown' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ slug?: string[] }> }) {
  try {
    const params = await context.params;
    const slug = params.slug || [];
    const primary = slug[0] || '';

    if (primary === 'files') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const url = new URL(request.url);
      const fileId = url.searchParams.get('id') || slug[1];
      if (!fileId) return NextResponse.json({ error: 'Missing file ID' }, { status: 400 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      await ensureVaultStorageTables(db);
      const storage = ctx.env.STEALTH_STORAGE;

      const fileRecord: any = await db.prepare(
        `SELECT storage_key, COALESCE(storage_backend, 'r2') AS storage_backend FROM vault_files WHERE id = ? AND user_id = ?`
      ).bind(fileId, userId).first();

      if (!fileRecord) {
        return NextResponse.json({ error: 'File not found or permission denied' }, { status: 404 });
      }

      // 1. Delete all chunk objects from physical storage (R2 or B2)
      const { results: chunks } = await db.prepare(
        `SELECT storage_key, COALESCE(storage_backend, ?) AS storage_backend FROM vault_file_chunks WHERE file_id = ?`
      ).bind(fileRecord.storage_backend || 'r2', fileId).all();

      if (chunks && chunks.length > 0) {
        for (const c of chunks as any[]) {
          await deleteVaultObject({ storage, key: c.storage_key, backendHint: c.storage_backend });
        }
      }

      // 2. Delete primary storage key
      await deleteVaultObject({ storage, key: fileRecord.storage_key, backendHint: fileRecord.storage_backend });

      // 3. Purge chunk records, file record, and unified quota ledger
      await db.prepare(`DELETE FROM vault_file_chunks WHERE file_id = ?`).bind(fileId).run();
      await db.prepare(`DELETE FROM vault_files WHERE id = ? AND user_id = ?`).bind(fileId, userId).run();
      await deleteVaultStorageObject(db, fileId, userId);

      return NextResponse.json({ success: true, message: 'Encrypted item purged from storage.' });
    }

    if (primary === 'share') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const url = new URL(request.url);
      const shareId = url.searchParams.get('id') || slug[1];
      if (!shareId) return NextResponse.json({ error: 'Missing share ID' }, { status: 400 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      const storage = ctx.env.STEALTH_STORAGE;

      await deleteVaultObject({ storage, key: `shares/${shareId}` });
      await db.prepare(`DELETE FROM vault_shares WHERE id = ? AND owner_id = ?`).bind(shareId, userId).run();
      await deleteVaultStorageObject(db, shareId, userId);

      return NextResponse.json({ success: true, message: 'Share link revoked and purged.' });
    }

    if (primary === 'profile') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      const storage = ctx.env.STEALTH_STORAGE;

      // Find all user files to purge R2/B2 storage
      const { results: files } = await db.prepare(
        `SELECT id, storage_key, COALESCE(storage_backend, 'r2') AS storage_backend FROM vault_files WHERE user_id = ?`
      ).bind(userId).all();

      if (files && files.length > 0) {
        for (const f of files as any[]) {
          const { results: chunks } = await db.prepare(
            `SELECT storage_key, COALESCE(storage_backend, ?) AS storage_backend FROM vault_file_chunks WHERE file_id = ?`
          ).bind(f.storage_backend || 'r2', f.id).all();

          if (chunks) {
            for (const c of chunks as any[]) {
              await deleteVaultObject({ storage, key: c.storage_key, backendHint: c.storage_backend });
            }
          }
          await deleteVaultObject({ storage, key: f.storage_key, backendHint: f.storage_backend });
          await db.prepare(`DELETE FROM vault_file_chunks WHERE file_id = ?`).bind(f.id).run();
          await deleteVaultStorageObject(db, f.id, userId);
        }
      }

      // Clear encrypted vault envelope and any user files
      await db.prepare(`
        UPDATE vault_users 
        SET wrapped_vault_key_pwd = '', iv_pwd = '', wrapped_vault_key_rec = '', iv_rec = '', salt2 = ''
        WHERE user_id = ?
      `).bind(userId).run();

      await db.prepare(`DELETE FROM vault_files WHERE user_id = ?`).bind(userId).run();

      return NextResponse.json({ success: true, message: 'Vault profile reset successfully.' });
    }

    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  } catch (error: any) {
    logger.error('Vault API DELETE error:', error);
    return NextResponse.json({ error: 'Operation failed' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ slug?: string[] }> }) {
  try {
    const params = await context.params;
    const slug = params.slug || [];
    const primary = slug[0] || '';

    if (primary === 'files') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const body = await request.json();
      const { id, encryptedMeta, metaIv } = body;
      if (!id || !encryptedMeta || !metaIv) {
        return NextResponse.json({ error: 'Incomplete parameters' }, { status: 400 });
      }

      const ctx = getRequestContext();
      const db = ctx.env.DB;

      await db.prepare(`
        UPDATE vault_files 
        SET encrypted_metadata = ?, meta_iv = ? 
        WHERE id = ? AND user_id = ?
      `).bind(encryptedMeta, metaIv, id, userId).run();

      return NextResponse.json({ success: true, message: 'Metadata updated' });
    }

    if (primary === 'profile') {
      const userId = await resolveVaultUser(request);
      if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

      const body = await request.json();
      const { salt2, wrapped_vault_key_rec, iv_rec, recovery_mnemonic_hash } = body;
      if (!wrapped_vault_key_rec || !iv_rec) {
        return NextResponse.json({ error: 'Incomplete recovery payload' }, { status: 400 });
      }

      const ctx = getRequestContext();
      const db = ctx.env.DB;
      try { await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_hash TEXT DEFAULT ''`).run(); } catch {}
      try { await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_salt TEXT DEFAULT ''`).run(); } catch {}

      const recHash = typeof recovery_mnemonic_hash === 'string' && /^[a-f0-9]{64}$/i.test(recovery_mnemonic_hash) ? recovery_mnemonic_hash : '';
      await db.prepare(`
        UPDATE vault_users 
        SET wrapped_vault_key_rec = ?, iv_rec = ?, salt2 = COALESCE(?, salt2),
            recovery_mnemonic_hash = COALESCE(NULLIF(?, ''), recovery_mnemonic_hash),
            recovery_mnemonic_salt = COALESCE(NULLIF(?, ''), recovery_mnemonic_salt)
        WHERE user_id = ?
      `).bind(wrapped_vault_key_rec, iv_rec, salt2 || null, recHash, salt2 || null, userId).run();

      return NextResponse.json({ success: true, message: 'Recovery credentials updated' });
    }

    return NextResponse.json({ error: 'Not Found' }, { status: 404 });
  } catch (error: any) {
    logger.error('Vault API PATCH error:', error);
    return NextResponse.json({ error: 'Operation failed' }, { status: 500 });
  }
}


