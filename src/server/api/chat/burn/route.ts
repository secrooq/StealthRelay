import { NextRequest, NextResponse } from 'next/server';
import { EphemeralChatDO } from '@/lib/ephemeralChatDO';
import { getDb } from '@/lib/db';


// POST /api/chat/burn
// Triggers instant DO.storage.deleteAll() memory wipe and clears D1 auth record
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sessionId, reason = 'ADMIN_TRIGGERED_TERMINATION' } = body;

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required to execute purge' }, { status: 400 });
    }

    // 1. Wipe in-memory EphemeralChatDO state immediately
    EphemeralChatDO.purgeRoom(sessionId);

    // 2. Clear D1 authentication record (zero residual trace)
    try {
      const db = getDb();
      await db.prepare(`DELETE FROM stealth_chat_auth WHERE id = ?`).bind(sessionId).run();
    } catch (e) {
      console.warn('D1 auth wipe optional cleanup:', e);
    }

    return NextResponse.json({
      success: true,
      burned: true,
      sessionId,
      reason,
      purgedAt: Date.now(),
      status: 'MEMORY_WIPED_ZERO_PERSISTENCE'
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to purge room' }, { status: 500 });
  }
}
