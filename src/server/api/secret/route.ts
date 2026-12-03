import { getRequestContext } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthorizedUser as resolveSecretQuotaUser } from '@/lib/authHelper';
import { assertStorageQuota, ensureVaultStorageTables, recordVaultStorageObject } from '@/lib/vaultQuota';
import { putVaultObject, selectStorageBackend } from '@/lib/storageAdapter';
import { v4 as uuidv4 } from 'uuid';
import { logger } from "@/lib/logger";


export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const isFile = formData.get('isFile') === 'true';
    const ivBase64 = formData.get('iv') as string;
    
    const hasPassword = formData.get('hasPassword') === '1' ? 1 : 0;
    const salt = formData.get('salt') as string | null;

    const allowedCountries = formData.get('allowedCountries') as string | null;
    const allowedIps = formData.get('allowedIps') as string | null;
    const allowedDomains = formData.get('allowedDomains') as string | null;

    if (!file || !ivBase64) {
      return NextResponse.json({ error: 'Missing file or IV' }, { status: 400 });
    }

    const id = uuidv4();
    const storageKey = `secrets/${id}`;

    const ctx = getRequestContext();
    const db = ctx.env.DB;
    const storage = ctx.env.STEALTH_STORAGE;

    await ensureVaultStorageTables(db);
    const quotaUserId = await resolveSecretQuotaUser(request);

    // 1. Upload the encrypted blob to R2 / B2
    const buffer = await file.arrayBuffer();
    if (quotaUserId) {
      const quotaCheck = await assertStorageQuota(db, quotaUserId, buffer.byteLength);
      if (!quotaCheck.allowed) {
        return NextResponse.json(quotaCheck.body, { status: 413 });
      }
    }

    const preferredBackend = selectStorageBackend(buffer.byteLength, file.type);
    const putRes = await putVaultObject({
      storage,
      key: storageKey,
      data: new Uint8Array(buffer),
      preferredBackend,
    });
    if (quotaUserId) {
      await recordVaultStorageObject({
        db,
        id: `sec_${id}`,
        userId: quotaUserId,
        product: 'vanish',
        storageKey,
        storageBackend: putRes.storageBackend,
        sizeBytes: buffer.byteLength,
      });
    }

    // 2. Insert tracking record into D1 with lockdown parameters
    await db.prepare(`
      INSERT INTO stealth_secrets (
        id, storage_key, iv, is_file, has_password, salt, is_viewed, expires_at,
        allowed_countries, allowed_ips, allowed_domains, user_id, size_bytes
      )
      VALUES (?, ?, ?, ?, ?, ?, 0, datetime('now', '+3 days'), ?, ?, ?, ?, ?)
    `)
    .bind(
      id, 
      storageKey, 
      ivBase64, 
      isFile ? 1 : 0, 
      hasPassword, 
      salt,
      allowedCountries,
      allowedIps,
      allowedDomains,
      quotaUserId,
      buffer.byteLength
    )
    .run();

    return NextResponse.json({ id, success: true });
  } catch (error: any) {
    logger.error('Upload Error:', error);
    return NextResponse.json({ error: 'Failed to process secret' }, { status: 500 });
  }
}
