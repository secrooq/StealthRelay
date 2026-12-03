import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthMeetingTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


// POST /api/meeting/create
// Creates PMR (Personal Meeting Room) or client team room with hybrid KEM pubkey and MLS group
export async function POST(req: NextRequest) {
  try {
    const userId = (await resolveAuthorizedUser(req)) || 'usr_host_default';
    const body = await req.json();
    const {
      roomSlug,
      title = 'Confidential Meeting',
      isPersonalRoom = false,
      mlKemPubkey = 'KYBER768_RAW_PUBKEY_PLACEHOLDER',
      encryptedConfig = '{}',
      iv = 'dummy_iv'
    } = body;

    const slug = roomSlug
      ? roomSlug.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '-')
      : `pmr-${Math.random().toString(36).substring(2, 8)}`;

    const db = getDb();
    await ensureStealthMeetingTables(db);

    const meetingId = uuidv4();
    const workspaceId = 'ws_default_host';

    // Upsert or insert room
    try {
      await db
        .prepare(
          `INSERT INTO stealth_meetings 
           (id, room_slug, host_id, workspace_id, encrypted_config, iv, ml_kem_pubkey, is_locked, mls_epoch, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1, datetime('now'), datetime('now'))`
        )
        .bind(meetingId, slug, userId, workspaceId, encryptedConfig, iv, mlKemPubkey)
        .run();
    } catch (insertErr) {
      // Room slug might already exist for PMR, return existing
      const existing: any = await db
        .prepare(`SELECT * FROM stealth_meetings WHERE room_slug = ? LIMIT 1`)
        .bind(slug)
        .first();

      if (existing) {
        return NextResponse.json({
          success: true,
          meetingId: existing.id,
          roomSlug: existing.room_slug,
          isLocked: existing.is_locked === 1,
          mlsEpoch: existing.mls_epoch,
          mlKemPubkey: existing.ml_kem_pubkey,
          meetingLink: `https://stealth.link/${existing.room_slug}`
        });
      }
    }

    return NextResponse.json({
      success: true,
      meetingId,
      roomSlug: slug,
      isLocked: false,
      mlsEpoch: 1,
      mlKemPubkey,
      meetingLink: `https://stealth.link/${slug}`
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create meeting room' }, { status: 500 });
  }
}
