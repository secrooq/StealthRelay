import { NextRequest, NextResponse } from 'next/server';
import { assertStorageQuota as assertCalendarStorageQuota } from '@/lib/vaultQuota';
import { getDb, ensureStealthCalendarTables } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { v4 as uuidv4 } from 'uuid';


function getWorkspaceId(req: NextRequest, userId: string): string {
  const wsParam = req.nextUrl.searchParams.get('workspace_id');
  if (wsParam) return wsParam;
  const wsCookie = req.cookies.get('stealth_active_workspace')?.value;
  if (wsCookie) return wsCookie;
  return `ws_default_${userId.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

// GET /api/calendar/events?calendar_id=&from=&to=&trashed=&archived=
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    const { searchParams } = req.nextUrl;
    const calendarId = searchParams.get('calendar_id');
    const fromTime = searchParams.get('from');
    const toTime = searchParams.get('to');
    const isTrashed = searchParams.get('trashed') === '1' ? 1 : 0;
    const isArchived = searchParams.get('archived') === '1' ? 1 : 0;

    let query = `
      SELECT e.id, e.calendar_id, e.user_id, e.workspace_id, e.encrypted_data, e.iv,
             e.start_at, e.end_at, e.is_all_day, e.recurrence, e.encrypted_key, e.key_version,
             e.created_at, e.updated_at, e.is_trashed, COALESCE(e.is_archived, 0) as is_archived,
             c.name as calendar_name, c.color as calendar_color
      FROM stealth_calendar_events e
      LEFT JOIN stealth_calendar_calendars c ON e.calendar_id = c.id
      WHERE e.user_id = ? AND e.is_trashed = ?
    `;
    const params: any[] = [userId, isTrashed];

    if (!isTrashed) {
      query += ` AND COALESCE(e.is_archived, 0) = ?`;
      params.push(isArchived);
    }

    if (workspaceId) {
      query += ` AND (e.workspace_id = ? OR e.workspace_id LIKE 'ws_default_%')`;
      params.push(workspaceId);
    }

    if (calendarId && calendarId !== 'all') {
      query += ` AND e.calendar_id = ?`;
      params.push(calendarId);
    }

    if (fromTime) {
      query += ` AND e.end_at >= ?`;
      params.push(fromTime);
    }

    if (toTime) {
      query += ` AND e.start_at <= ?`;
      params.push(toTime);
    }

    query += ` ORDER BY e.start_at ASC`;

    const result: any = await db.prepare(query).bind(...params).all();

    return NextResponse.json({ events: result.results || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch events' }, { status: 500 });
  }
}

// PATCH /api/calendar/events - toggle archive or restore
export async function PATCH(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, action } = body; // action: 'archive' | 'unarchive' | 'restore' | 'trash'

    if (!id || !action) {
      return NextResponse.json({ error: 'Missing id or action' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);
    const now = new Date().toISOString();

    if (action === 'archive') {
      await db
        .prepare(`UPDATE stealth_calendar_events SET is_archived = 1, updated_at = ? WHERE id = ? AND user_id = ?`)
        .bind(now, id, userId)
        .run();
    } else if (action === 'unarchive') {
      await db
        .prepare(`UPDATE stealth_calendar_events SET is_archived = 0, updated_at = ? WHERE id = ? AND user_id = ?`)
        .bind(now, id, userId)
        .run();
    } else if (action === 'restore') {
      await db
        .prepare(`UPDATE stealth_calendar_events SET is_trashed = 0, updated_at = ? WHERE id = ? AND user_id = ?`)
        .bind(now, id, userId)
        .run();
    } else if (action === 'trash') {
      await db
        .prepare(`UPDATE stealth_calendar_events SET is_trashed = 1, updated_at = ? WHERE id = ? AND user_id = ?`)
        .bind(now, id, userId)
        .run();
    }

    return NextResponse.json({ success: true, id, action });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to patch event' }, { status: 500 });
  }
}

// POST /api/calendar/events
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      calendar_id,
      encrypted_data,
      iv,
      start_at,
      end_at,
      is_all_day = 0,
      recurrence = 'none',
      encrypted_key,
      key_version = 1
    } = body;

    if (!calendar_id || !encrypted_data || !iv || !start_at || !end_at) {
      return NextResponse.json(
        { error: 'Missing required event fields: calendar_id, encrypted_data, iv, start_at, end_at' },
        { status: 400 }
      );
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);
    const eventPayloadBytes = Buffer.byteLength(String(encrypted_data) + String(iv), 'utf8') + 128;
    const quotaCheck = await assertCalendarStorageQuota(db, userId, eventPayloadBytes);
    if (!quotaCheck.allowed) {
      return NextResponse.json(quotaCheck.body, { status: 413 });
    }
    const workspaceId = getWorkspaceId(req, userId);
    const eventId = uuidv4();
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO stealth_calendar_events
         (id, calendar_id, user_id, workspace_id, encrypted_data, iv, start_at, end_at, is_all_day, recurrence, encrypted_key, key_version, created_at, updated_at, is_trashed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .bind(
        eventId,
        calendar_id,
        userId,
        workspaceId,
        encrypted_data,
        iv,
        start_at,
        end_at,
        is_all_day ? 1 : 0,
        recurrence,
        encrypted_key || null,
        key_version,
        now,
        now
      )
      .run();

    return NextResponse.json({
      success: true,
      event: {
        id: eventId,
        calendar_id,
        start_at,
        end_at,
        created_at: now
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create event' }, { status: 500 });
  }
}

// PUT /api/calendar/events
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      id,
      calendar_id,
      encrypted_data,
      iv,
      start_at,
      end_at,
      is_all_day = 0,
      recurrence = 'none',
      encrypted_key
    } = body;

    if (!id || !encrypted_data || !iv || !start_at || !end_at) {
      return NextResponse.json(
        { error: 'Missing required event update fields: id, encrypted_data, iv, start_at, end_at' },
        { status: 400 }
      );
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);
    const now = new Date().toISOString();

    await db
      .prepare(
        `UPDATE stealth_calendar_events
         SET calendar_id = COALESCE(?, calendar_id),
             encrypted_data = ?,
             iv = ?,
             start_at = ?,
             end_at = ?,
             is_all_day = ?,
             recurrence = ?,
             encrypted_key = COALESCE(?, encrypted_key),
             updated_at = ?
         WHERE id = ? AND user_id = ?`
      )
      .bind(
        calendar_id || null,
        encrypted_data,
        iv,
        start_at,
        end_at,
        is_all_day ? 1 : 0,
        recurrence,
        encrypted_key || null,
        now,
        id,
        userId
      )
      .run();

    return NextResponse.json({ success: true, id, updated_at: now });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update event' }, { status: 500 });
  }
}

// DELETE /api/calendar/events?id=&permanent=0|1
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const eventId = searchParams.get('id');
    const permanent = searchParams.get('permanent') === '1';

    if (!eventId) {
      return NextResponse.json({ error: 'Missing event id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);

    if (permanent) {
      await db
        .prepare(`DELETE FROM stealth_calendar_events WHERE id = ? AND user_id = ?`)
        .bind(eventId, userId)
        .run();
    } else {
      await db
        .prepare(
          `UPDATE stealth_calendar_events
           SET is_trashed = 1, updated_at = ?
           WHERE id = ? AND user_id = ?`
        )
        .bind(new Date().toISOString(), eventId, userId)
        .run();
    }

    return NextResponse.json({ success: true, id: eventId, permanent });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete event' }, { status: 500 });
  }
}
