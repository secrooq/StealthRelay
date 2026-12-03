import { getRequestContext } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthorizedUser as resolveShareQuotaUser } from '@/lib/authHelper';
import { assertStorageQuota, ensureVaultStorageTables, recordVaultStorageObject } from '@/lib/vaultQuota';
import { putVaultObject, selectStorageBackend } from '@/lib/storageAdapter';
import { logger } from "@/lib/logger";
import { encryptEnvelopeAsync, verifyTurnstileToken } from '@/lib/envelopeCrypto';


function generateShortId(length = 16): string {
  const chars = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let id = '';
  for (let i = 0; i < length; i++) {
    id += chars[bytes[i] % chars.length];
  }
  return id;
}

async function ensureShareSchema(db: any) {
  try {
    await db.prepare('ALTER TABLE stealth_secrets ADD COLUMN save_to_vault INTEGER DEFAULT 0').run();
  } catch {}
  try {
    await db.prepare('ALTER TABLE stealth_secrets ADD COLUMN is_file_request INTEGER DEFAULT 0').run();
  } catch {}
  try {
    await db.prepare('ALTER TABLE stealth_secrets ADD COLUMN dead_man_switch INTEGER DEFAULT 0').run();
  } catch {}
  try {
    await db.prepare('ALTER TABLE stealth_secrets ADD COLUMN pulse_interval_days INTEGER DEFAULT 30').run();
  } catch {}
  try {
    await db.prepare('ALTER TABLE stealth_secrets ADD COLUMN last_pulse_at DATETIME').run();
  } catch {}
}

export async function POST(request: NextRequest) {
  try {
    // -------------------------------------------------------------------------
    // 1. Zero-Knowledge Strict Assertion
    // -------------------------------------------------------------------------
    // The decryption key k must NEVER be sent to the server.
    const url = request.url;
    if (url.includes('#k=') || url.includes('?k=') || url.includes('&k=')) {
      logger.error('[SECURITY_VIOLATION] Client attempted to transmit decryption key to server!');
      return NextResponse.json({ 
        error: 'ZERO-KNOWLEDGE VIOLATION: Decryption key must remain in client URL fragment.' 
      }, { status: 400 });
    }

    const contentType = request.headers.get('content-type') || '';
    const clientIp = request.headers.get('cf-connecting-ip') || 
                     request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                     '127.0.0.1';

    let buffer: ArrayBuffer;
    let iv: string;
    let secretType: 'text' | 'link' | 'file' = 'text';
    let isFile = 0;
    let hasPassword = 0;
    let salt: string | null = null;
    let turnstileToken = '';
    let expiryMinutes = 10; // Default 10 minutes per specification
    let maxViews = 1;      // Default 1 view (burn on view)
    let availableFrom: string | null = null;
    let allowedCountries: string | null = null;
    let allowedIps: string | null = null;
    let allowedDomains: string | null = null;
    let saveToVault = 0;
    let isFileRequest = 0;
    let deadManSwitch = 0;
    let pulseIntervalDays = 30;

    if (contentType.includes('application/json')) {
      const body = await request.json();
      
      // Strict key check
      if (body.k || body.key || body.decryption_key || body.secretKey) {
        return NextResponse.json({ 
          error: 'ZERO-KNOWLEDGE VIOLATION: Decryption key must not be sent in request body.' 
        }, { status: 400 });
      }

      if (!body.cipher || !body.iv) {
        return NextResponse.json({ error: 'Missing cipher or IV' }, { status: 400 });
      }

      turnstileToken = body.turnstileToken || body.token || '';
      iv = body.iv;
      secretType = body.secret_type || (body.is_file ? 'file' : 'text');
      isFile = secretType === 'file' ? 1 : 0;
      hasPassword = body.has_password || body.hasPassword ? 1 : 0;
      salt = body.salt || null;
      allowedCountries = body.allowed_countries || null;
      allowedIps = body.allowed_ips || null;
      allowedDomains = body.allowed_domains || null;

      if (body.max_views !== undefined && body.max_views !== null) {
        if (String(body.max_views).toLowerCase() === 'unlimited') {
          maxViews = 99999;
        } else {
          const parsedViews = parseInt(body.max_views, 10);
          if (!isNaN(parsedViews) && parsedViews > 0) {
            maxViews = Math.min(parsedViews, 99999);
          }
        }
      }

      if (body.save_to_vault || body.saveToVault) saveToVault = 1;
      if (body.is_file_request || body.isFileRequest) isFileRequest = 1;
      if (body.dead_man_switch || body.deadManSwitch) deadManSwitch = 1;
      if (body.pulse_interval_days || body.pulseIntervalDays) {
        const p = parseInt(body.pulse_interval_days || body.pulseIntervalDays, 10);
        if (!isNaN(p) && p > 0) pulseIntervalDays = p;
      }

      if (body.available_from) {
        availableFrom = body.available_from;
      }

      if (body.expires_at || body.expires_in) {
        const expStr = String(body.expires_at || body.expires_in).trim();
        if (expStr.endsWith('m')) {
          const parsed = parseInt(expStr, 10);
          if (!isNaN(parsed) && parsed > 0) expiryMinutes = parsed;
        } else if (expStr.endsWith('h')) {
          const parsed = parseInt(expStr, 10);
          if (!isNaN(parsed) && parsed > 0) expiryMinutes = Math.min(24, parsed) * 60;
        } else if (expStr.endsWith('d')) {
          const parsed = parseInt(expStr, 10);
          if (!isNaN(parsed) && parsed > 0) expiryMinutes = Math.min(1, parsed) * 1440;
        } else {
          const parsed = parseInt(expStr, 10);
          if (!isNaN(parsed) && parsed > 0) expiryMinutes = parsed;
        }
      }
      // Ensure maximum 24 hours (1440 minutes)
      expiryMinutes = Math.min(1440, Math.max(1, expiryMinutes));

      // Convert base64 / base64url cipher to ArrayBuffer (native Buffer for 100MB performance)
      const cipherStr = String(body.cipher);
      const nodeBuf = Buffer.from(cipherStr, 'base64url');
      if (nodeBuf.byteLength > 105 * 1024 * 1024) {
        return NextResponse.json({ error: 'Payload exceeds maximum 100 MB limit.' }, { status: 413 });
      }
      buffer = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);
    } else {
      // Multipart / FormData for files or raw upload
      const formData = await request.formData();
      const file = formData.get('file') as File;
      const ivParam = formData.get('iv') as string;
      
      turnstileToken = (formData.get('turnstileToken') as string) || '';

      if (!file || !ivParam) {
        return NextResponse.json({ error: 'Missing file payload or IV' }, { status: 400 });
      }

      iv = ivParam;
      secretType = (formData.get('secret_type') as any) || 'file';
      isFile = 1;
      hasPassword = formData.get('has_password') === '1' || formData.get('hasPassword') === '1' ? 1 : 0;
      salt = formData.get('salt') as string | null;
      allowedCountries = formData.get('allowed_countries') as string | null;
      allowedIps = formData.get('allowed_ips') as string | null;
      allowedDomains = formData.get('allowed_domains') as string | null;

      const viewsParam = formData.get('max_views') as string | null;
      if (viewsParam) {
        if (viewsParam.toLowerCase() === 'unlimited') {
          maxViews = 99999;
        } else {
          const parsedViews = parseInt(viewsParam, 10);
          if (!isNaN(parsedViews) && parsedViews > 0) maxViews = Math.min(parsedViews, 99999);
        }
      }

      if (formData.get('save_to_vault') === '1' || formData.get('save_to_vault') === 'true') saveToVault = 1;
      if (formData.get('is_file_request') === '1' || formData.get('is_file_request') === 'true') isFileRequest = 1;
      if (formData.get('dead_man_switch') === '1' || formData.get('dead_man_switch') === 'true') deadManSwitch = 1;
      const pParam = formData.get('pulse_interval_days') as string | null;
      if (pParam) {
        const p = parseInt(pParam, 10);
        if (!isNaN(p) && p > 0) pulseIntervalDays = p;
      }

      const availParam = formData.get('available_from') as string | null;
      if (availParam) availableFrom = availParam;

      const expiryParam = formData.get('expires_at') as string | null;
      if (expiryParam) {
        if (expiryParam.endsWith('m')) {
          const parsed = parseInt(expiryParam, 10);
          if (!isNaN(parsed) && parsed > 0) expiryMinutes = parsed;
        } else if (expiryParam.endsWith('h')) {
          const parsed = parseInt(expiryParam, 10);
          if (!isNaN(parsed) && parsed > 0) expiryMinutes = Math.min(24, parsed) * 60;
        } else if (expiryParam.endsWith('d')) {
          const parsed = parseInt(expiryParam, 10);
          if (!isNaN(parsed) && parsed > 0) expiryMinutes = Math.min(1, parsed) * 1440;
        }
      }
      expiryMinutes = Math.min(1440, Math.max(1, expiryMinutes));

      buffer = await file.arrayBuffer();
    }

    // -------------------------------------------------------------------------
    // 2. Cloudflare Turnstile Verification
    // -------------------------------------------------------------------------
    const isBotChallengePassed = await verifyTurnstileToken(turnstileToken, clientIp);
    if (!isBotChallengePassed) {
      return NextResponse.json({ 
        error: 'Turnstile verification failed. Please complete the security check.' 
      }, { status: 403 });
    }

    // -------------------------------------------------------------------------
    // 3. Server-Side KMS Envelope Encryption
    // -------------------------------------------------------------------------
    // Re-encrypt the client ciphertext using Server KMS Master Key before persistence
    const { envelopeCipher, envelopeIv, envelopeTag } = await encryptEnvelopeAsync(buffer);

    const id = generateShortId(16);
    const storageKey = `secrets/${id}`;

    const ctx = getRequestContext();
    const db = ctx.env.DB;
    const storage = ctx.env.STEALTH_STORAGE;
    const kv = ctx.env.STEALTH_KV;

    // Ensure DB columns exist for new features + unified Vault quota ledger
    await ensureShareSchema(db);
    await ensureVaultStorageTables(db);

    const quotaUserId = await resolveShareQuotaUser(request);
    const payloadBytes = Buffer.byteLength(envelopeCipher as any);
    if (quotaUserId) {
      const quotaCheck = await assertStorageQuota(db, quotaUserId, payloadBytes);
      if (!quotaCheck.allowed) {
        return NextResponse.json(quotaCheck.body, { status: 413 });
      }
    }

    // 4. Store encrypted envelope ciphertext in combined R2 / B2 Stealth Vault storage
    const preferredBackend = selectStorageBackend(payloadBytes);
    const putRes = await putVaultObject({
      storage,
      key: storageKey,
      data: envelopeCipher instanceof Uint8Array
        ? envelopeCipher
        : typeof envelopeCipher === 'string'
        ? new TextEncoder().encode(envelopeCipher)
        : new Uint8Array(envelopeCipher as unknown as ArrayBuffer),
      preferredBackend,
    });
    if (quotaUserId) {
      await recordVaultStorageObject({
        db,
        id: `van_${id}`,
        userId: quotaUserId,
        product: 'vanish',
        storageKey,
        storageBackend: putRes.storageBackend,
        sizeBytes: payloadBytes,
      });
    }

    // 5. Store atomic view burn counter + TTL in KV
    const expiryTtlSeconds = Math.max(60, expiryMinutes * 60);
    if (kv) {
      await kv.put(`secret:${id}:views`, String(maxViews), { expirationTtl: expiryTtlSeconds });
    }

    // 6. Persist metadata record in D1 with explicit ISO 8601 UTC string
    const expiresAtIso = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();
    await db.prepare(`
      INSERT INTO stealth_secrets (
        id, storage_key, iv, is_file, has_password, salt, is_viewed, expires_at,
        allowed_countries, allowed_ips, allowed_domains,
        secret_type, max_views, view_count, available_from,
        envelope_iv, envelope_tag, kms_encrypted,
        save_to_vault, is_file_request, dead_man_switch, pulse_interval_days, last_pulse_at,
        user_id, size_bytes
      )
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 1, ?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?)
    `)
    .bind(
      id,
      storageKey,
      iv,
      isFile,
      hasPassword,
      salt,
      expiresAtIso,
      allowedCountries,
      allowedIps,
      allowedDomains,
      secretType,
      maxViews,
      availableFrom,
      envelopeIv,
      envelopeTag,
      saveToVault,
      isFileRequest,
      deadManSwitch,
      pulseIntervalDays,
      quotaUserId,
      payloadBytes
    )
    .run();

    return NextResponse.json({ 
      id, 
      success: true,
      max_views: maxViews,
      expires_in_minutes: expiryMinutes
    });
  } catch (error: any) {
    logger.error('[API/SHARE] Upload Error:', error);
    return NextResponse.json({ error: error.message || 'Failed to process secret' }, { status: 500 });
  }
}
