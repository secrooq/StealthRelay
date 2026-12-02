import { getRequestContext } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { logger } from "@/lib/logger";
import { getVaultObject, deleteVaultObject } from '@/lib/storageAdapter';
import { deleteVaultStorageObject } from '@/lib/vaultQuota';


export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    if (!id) return NextResponse.json({ error: 'Missing identifier' }, { status: 400 });

    const { passwordHash } = await request.json().catch(() => ({ passwordHash: null }));

    const { env, ctx } = getRequestContext();
    const db = env.DB;
    const storage = env.STEALTH_STORAGE;

    // Fetch base record and confirm expiry again before serving actual binary data
    const share: any = await db.prepare(`
      SELECT access_password_hash, expires_at
      FROM vault_shares WHERE id = ?
    `).bind(id).first();

    if (!share) {
      return NextResponse.json({ error: 'Payload not found' }, { status: 404 });
    }

    const shareKey = `shares/${id}`;
    const ledgerRow: any = await db
      .prepare(`SELECT storage_backend FROM vault_storage_ledger WHERE id = ? OR storage_key = ? LIMIT 1`)
      .bind(id, shareKey)
      .first()
      .catch(() => null);
    const backendHint = ledgerRow?.storage_backend || undefined;

    // Strict Expiry confirmation
    if (share.expires_at) {
      const expiry = new Date(share.expires_at);
      if (expiry < new Date()) {
        await deleteVaultObject({ storage, key: shareKey, backendHint });
        await deleteVaultStorageObject(db, shareKey);
        await db.prepare(`DELETE FROM vault_shares WHERE id = ?`).bind(id).run();
        return NextResponse.json({ error: 'Payload expired' }, { status: 410 });
      }
    }

    // Password verification
    if (share.access_password_hash) {
      if (!passwordHash || passwordHash !== share.access_password_hash) {
        return NextResponse.json({ error: 'AUTHENTICATION_REQUIRED', message: 'Incorrect or missing download key' }, { status: 401 });
      }
    }

    // Serve physical blob from R2 (<50MB) or Backblaze B2 (>=50MB)
    const fetched = await getVaultObject({ storage, key: shareKey, backendHint });
    if (!fetched) {
      return NextResponse.json({ error: 'Physical payload vanished' }, { status: 404 });
    }

    // 1. Delete D1 metadata record ATOMICALLY to prevent concurrency/TOCTOU race conditions
    const deletedShare = await db.prepare(`
      DELETE FROM vault_shares WHERE id = ? RETURNING id
    `).bind(id).first();

    if (!deletedShare) {
      return NextResponse.json({ error: 'Payload already viewed or concurrently downloaded' }, { status: 409 });
    }

    // 2. Clean physical storage across R2 & Backblaze B2 after claiming payload
    const cleanupPromise = (async () => {
      try {
        await deleteVaultObject({ storage, key: shareKey, backendHint: fetched.backend });
        await deleteVaultStorageObject(db, shareKey);
        logger.info(`[BURN] Share ${id} delivered and wiped from ${fetched.backend}.`);
      } catch (err: any) {
        logger.error(`[BURN] Cleanup warning for share ${id}:`, err);
      }
    })();

    if (ctx?.waitUntil) {
      ctx.waitUntil(cleanupPromise);
    } else {
      await cleanupPromise;
    }

    return new NextResponse(Buffer.from(fetched.data), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'no-cache',
        'X-Stealth-Storage-Backend': fetched.backend,
      }
    });
  } catch (error) {
    logger.error('Physical payload delivery fail:', error);
    return NextResponse.json({ error: 'Intergalactic pipe breakdown' }, { status: 500 });
  }
}
