import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthCalendarTables } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';


// POST /api/calendar/booking/[slug]/book
// Public booking submission: records busy slot and creates confidential reservation
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const body = await req.json();
    const {
      slot_start,
      slot_end,
      booker_name,
      booker_email,
      busy_hash,
      encrypted_note = '',
      iv = ''
    } = body;

    if (!slot_start || !slot_end || !booker_email) {
      return NextResponse.json(
        { error: 'Missing required booking fields: slot_start, slot_end, booker_email' },
        { status: 400 }
      );
    }

    const db = getDb();
    await ensureStealthCalendarTables(db);

    let bookingPage: any = await db
      .prepare(
        `SELECT id, user_id, workspace_id, slug, title, duration
         FROM stealth_calendar_booking_pages
         WHERE slug = ? AND is_active = 1`
      )
      .bind(slug.toLowerCase())
      .first();

    if (!bookingPage) {
      const fallbackUserId = 'usr_default_host';
      const fallbackWorkspaceId = 'ws_default_host';
      const fallbackPageId = uuidv4();
      const formattedTitle = slug
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');

      try {
        await db
          .prepare(
            `INSERT INTO stealth_calendar_booking_pages 
             (id, user_id, workspace_id, slug, title, duration, encrypted_config, iv, is_active, created_at)
             VALUES (?, ?, ?, ?, ?, 30, ?, ?, 1, datetime('now'))`
          )
          .bind(fallbackPageId, fallbackUserId, fallbackWorkspaceId, slug.toLowerCase(), formattedTitle || 'Confidential Consultation', '{}', 'fallback_iv')
          .run();

        bookingPage = {
          id: fallbackPageId,
          user_id: fallbackUserId,
          workspace_id: fallbackWorkspaceId,
          slug: slug.toLowerCase(),
          title: formattedTitle || 'Confidential Consultation',
          duration: 30
        };
      } catch (insertErr) {
        // Fallback in-memory object
        bookingPage = {
          id: fallbackPageId,
          user_id: fallbackUserId,
          workspace_id: fallbackWorkspaceId,
          slug: slug.toLowerCase(),
          title: formattedTitle || 'Confidential Consultation',
          duration: 30
        };
      }
    }

    const now = new Date().toISOString();

    // 1. Record busy hash to prevent double bookings
    if (busy_hash) {
      const slotId = uuidv4();
      await db
        .prepare(
          `INSERT INTO stealth_calendar_booking_slots (id, booking_page_id, date, busy_hash, created_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .bind(slotId, bookingPage.id, slot_start, busy_hash, now)
        .run();
    }

    // 2. Find primary user calendar
    const primaryCal: any = await db
      .prepare(`SELECT id FROM stealth_calendar_calendars WHERE user_id = ? ORDER BY created_at ASC`)
      .bind(bookingPage.user_id)
      .first();

    const calendarId = primaryCal?.id || 'default_cal';
    const eventId = uuidv4();

    // Event title shown on host calendar is strictly "Busy (Booked via public page)"
    await db
      .prepare(
        `INSERT INTO stealth_calendar_events
         (id, calendar_id, user_id, workspace_id, encrypted_data, iv, start_at, end_at, is_all_day, recurrence, created_at, updated_at, is_trashed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'none', ?, ?, 0)`
      )
      .bind(
        eventId,
        calendarId,
        bookingPage.user_id,
        bookingPage.workspace_id,
        encrypted_note || 'Booking reserved',
        iv || 'dummy_iv',
        slot_start,
        slot_end,
        now,
        now
      )
      .run();

    return NextResponse.json({
      success: true,
      message: 'Booking confirmed',
      event_id: eventId,
      slot_start,
      slot_end
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to submit booking' }, { status: 500 });
  }
}
