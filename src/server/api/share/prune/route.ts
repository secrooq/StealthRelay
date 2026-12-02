import { getRequestContext } from '@/lib/db';
import { NextRequest, NextResponse } from 'next/server';
import { logger } from "@/lib/logger";
import { deleteVaultObject } from '@/lib/storageAdapter';
import { deleteVaultStorageObject } from '@/lib/vaultQuota';


/**
 * Cron / Scheduled Worker Endpoint to automatically prune expired secrets
 * and clean physical storage (R2 + KV + D1) with zero audit trails left behind.
 */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization') || '';
    const cronSecret = (process.env.CRON_SECRET || '').trim();
    if (!cronSecret) return NextResponse.json({ error: 'CRON_SECRET is not configured' }, { status: 503 });
    
    // Validate authorization if a secret is configured
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const ctx = getRequestContext();
    const db = ctx.env.DB;
    const storage = ctx.env.STEALTH_STORAGE;
    const kv = ctx.env.STEALTH_KV;

    // 1. Find all expired secrets
    const expiredSecrets: any = await db.prepare(
      `SELECT id, storage_key FROM stealth_secrets WHERE expires_at < datetime('now')`
    ).all();

    let prunedCount = 0;
    if (expiredSecrets?.results && Array.isArray(expiredSecrets.results)) {
      for (const item of expiredSecrets.results) {
        try {
          if (item.storage_key) {
            await deleteVaultObject({ storage, key: item.storage_key });
            await deleteVaultStorageObject(db, item.storage_key);
          }
          if (kv) {
            await kv.delete(`secret:${item.id}:views`);
          }
          await db.prepare(`DELETE FROM stealth_secrets WHERE id = ?`).bind(item.id).run();
          prunedCount++;
        } catch (delErr) {
          logger.error(`[AUTO_PRUNE] Failed to purge secret ${item.id}:`, delErr);
        }
      }
    }

    // 2. Also find already burned records older than 1 hour to clean metadata
    await db.prepare(
      `DELETE FROM stealth_secrets 
       WHERE is_viewed = 1 AND created_at < datetime('now', '-1 hour')`
    ).run();

    return NextResponse.json({ 
      success: true, 
      pruned: prunedCount,
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    logger.error('[AUTO_PRUNE_ERROR]', error);
    return NextResponse.json({ error: error.message || 'Auto-prune routine failed' }, { status: 500 });
  }
}
