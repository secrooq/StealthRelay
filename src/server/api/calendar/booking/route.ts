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

// GET /api/calendar/booking - List booking pages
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
        `SELECT id, user_id, workspace_id, slug, title, duration, encrypted_config, iv, is_active, created_at
         FROM stealth_calendar_booking_pages
         WHERE user_id = ? AND (workspace_id = ? OR workspace_id LIKE 'ws_default_%')
         ORDER BY created_at DESC`
      )
      .bind(userId, workspaceId)
      .all();

    return NextResponse.json({ booking_pages: result.results || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch booking pages' }, { status: 500 });
  }
}

// POST /api/calendar/booking - Create booking page & sync busy hashes
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      slug,
      title,
      duration = 30,
      encrypted_config = '',
      iv = '',
      busy_hashes = [] // Array<{ date: string; busy_hash: string }>
    } = body;

    if (!slug || !title) {
      return NextResponse.json({ error: 'Missing required fields: slug, title' }, { status: 400 });
    }

    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
    const db = getDb();
    await ensureStealthCalendarTables(db);
    const workspaceId = getWorkspaceId(req, userId);
    const pageId = uuidv4();
    const now = new Date().toISOString();

    // Check if slug taken
    const existing: any = await db
      .prepare(`SELECT id FROM stealth_calendar_booking_pages WHERE slug = ?`)
      .bind(cleanSlug)
      .first();

    if (existing) {
      return NextResponse.json({ error: 'Slug is already in use' }, { status: 409 });
    }

    await db
      .prepare(
        `INSERT INTO stealth_calendar_booking_pages
         (id, user_id, workspace_id, slug, title, duration, encrypted_config, iv, is_active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .bind(pageId, userId, workspaceId, cleanSlug, title.trim(), duration, encrypted_config, iv, now)
      .run();

    // Insert public busy hashes computed client-side
    if (Array.isArray(busy_hashes) && busy_hashes.length > 0) {
      for (const slot of busy_hashes) {
        if (!slot.date || !slot.busy_hash) continue;
        const slotId = uuidv4();
        await db
          .prepare(
            `INSERT INTO stealth_calendar_booking_slots (id, booking_page_id, date, busy_hash, created_at)
             VALUES (?, ?, ?, ?, ?)`
          )
          .bind(slotId, pageId, slot.date, slot.busy_hash, now)
          .run();
      }
    }

    return NextResponse.json({
      success: true,
      booking_page: {
        id: pageId,
        slug: cleanSlug,
        title: title.trim(),
        duration,
        created_at: now
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create booking page' }, { status: 500 });
  }
}
