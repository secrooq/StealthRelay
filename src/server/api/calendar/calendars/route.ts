import { NextRequest, NextResponse } from 'next/server';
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

// GET /api/calendar/calendars
export async function GET(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);
    const workspaceId = getWorkspaceId(req, userId);

    const result: any = await db
      .prepare(
        `SELECT c.id, c.user_id, c.workspace_id, c.name, c.color, c.encrypted_key, c.iv, c.key_version, c.created_at,
                COUNT(e.id) as event_count
         FROM stealth_calendar_calendars c
         LEFT JOIN stealth_calendar_events e ON c.id = e.calendar_id AND e.is_trashed = 0
         WHERE c.user_id = ? AND (c.workspace_id = ? OR c.workspace_id LIKE 'ws_default_%')
         GROUP BY c.id
         ORDER BY c.created_at ASC`
      )
      .bind(userId, workspaceId)
      .all();

    const rows: any[] = result.results || [];
    const deduplicated: any[] = [];
    let primaryDefaultCal: any | null = null;

    for (const row of rows) {
      const normalizedName = String(row.name || '').trim().toLowerCase();
      if (normalizedName === 'my calendar') {
        if (!primaryDefaultCal) {
          primaryDefaultCal = { ...row, event_count: Number(row.event_count || 0) };
          deduplicated.push(primaryDefaultCal);
        } else {
          // Merge duplicate "My calendar" rows created by earlier concurrent init calls
          primaryDefaultCal.event_count += Number(row.event_count || 0);
          await db
            .prepare(`UPDATE stealth_calendar_events SET calendar_id = ? WHERE calendar_id = ? AND user_id = ?`)
            .bind(primaryDefaultCal.id, row.id, userId)
            .run();
          await db
            .prepare(`DELETE FROM stealth_calendar_calendars WHERE id = ? AND user_id = ?`)
            .bind(row.id, userId)
            .run();
        }
      } else {
        deduplicated.push(row);
      }
    }

    return NextResponse.json({ calendars: deduplicated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch calendars' }, { status: 500 });
  }
}

// POST /api/calendar/calendars
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { name, color = '#111111', encrypted_key, iv, key_version = 1 } = body;

    if (!name || !encrypted_key || !iv) {
      return NextResponse.json(
        { error: 'Missing required fields: name, encrypted_key, iv' },
        { status: 400 }
      );
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);
    const workspaceId = getWorkspaceId(req, userId);
    const cleanName = name.trim();

    if (cleanName.toLowerCase() === 'my calendar') {
      const existingDefault: any = await db
        .prepare(
          `SELECT id, user_id, workspace_id, name, color, encrypted_key, iv, key_version, created_at
           FROM stealth_calendar_calendars
           WHERE user_id = ? AND LOWER(TRIM(name)) = 'my calendar'
           ORDER BY created_at ASC
           LIMIT 1`
        )
        .bind(userId)
        .first();
      if (existingDefault) {
        return NextResponse.json({ success: true, calendar: existingDefault });
      }
    }

    const calendarId = uuidv4();
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO stealth_calendar_calendars (id, user_id, workspace_id, name, color, encrypted_key, iv, key_version, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(calendarId, userId, workspaceId, cleanName, color, encrypted_key, iv, key_version, now)
      .run();

    return NextResponse.json({
      success: true,
      calendar: {
        id: calendarId,
        name: cleanName,
        color,
        encrypted_key,
        iv,
        key_version,
        created_at: now
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create calendar' }, { status: 500 });
  }
}

// DELETE /api/calendar/calendars?id=
export async function DELETE(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = req.nextUrl;
    const calendarId = searchParams.get('id');
    if (!calendarId) {
      return NextResponse.json({ error: 'Missing calendar id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);

    await db
      .prepare(`DELETE FROM stealth_calendar_events WHERE calendar_id = ? AND user_id = ?`)
      .bind(calendarId, userId)
      .run();

    await db
      .prepare(`DELETE FROM stealth_calendar_calendars WHERE id = ? AND user_id = ?`)
      .bind(calendarId, userId)
      .run();

    return NextResponse.json({ success: true, id: calendarId });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete calendar' }, { status: 500 });
  }
}

// PUT /api/calendar/calendars
export async function PUT(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { id, name, color, encrypted_key, iv } = body;
    if (!id) {
      return NextResponse.json({ error: 'Missing calendar id' }, { status: 400 });
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);

    await db
      .prepare(
        `UPDATE stealth_calendar_calendars
         SET encrypted_key = COALESCE(?, encrypted_key),
             iv = COALESCE(?, iv),
             name = COALESCE(?, name),
             color = COALESCE(?, color)
         WHERE id = ? AND user_id = ?`
      )
      .bind(encrypted_key || null, iv || null, name || null, color || null, id, userId)
      .run();

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update calendar' }, { status: 500 });
  }
}
