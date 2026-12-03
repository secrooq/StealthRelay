import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthCalendarTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';


// POST /api/calendar/share - Invite attendee & store post-quantum hybrid encrypted key
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { event_id, email, encrypted_key, status = 'pending' } = body;

    if (!event_id || !email || !encrypted_key) {
      return NextResponse.json(
        { error: 'Missing required attendee fields: event_id, email, encrypted_key' },
        { status: 400 }
      );
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);

    await db
      .prepare(
        `INSERT INTO stealth_calendar_attendees (event_id, email, encrypted_key, status)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(event_id, email) DO UPDATE SET encrypted_key = excluded.encrypted_key, status = excluded.status`
      )
      .bind(event_id, email.trim().toLowerCase(), encrypted_key, status)
      .run();

    return NextResponse.json({
      success: true,
      attendee: {
        event_id,
        email: email.trim().toLowerCase(),
        status
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to add attendee' }, { status: 500 });
  }
}
