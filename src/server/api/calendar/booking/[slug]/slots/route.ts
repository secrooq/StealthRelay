import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthCalendarTables } from '@/lib/db';


// GET /api/calendar/booking/[slug]/slots?date=2026-10-13
// Public endpoint for Proton-style availability: returns ONLY busy hashes & duration
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const { searchParams } = req.nextUrl;
    const queryDate = searchParams.get('date');

    const db = getDb();
    await ensureStealthCalendarTables(db);

    const bookingPage: any = await db
      .prepare(
        `SELECT id, user_id, slug, title, duration, is_active
         FROM stealth_calendar_booking_pages
         WHERE slug = ? AND is_active = 1`
      )
      .bind(slug.toLowerCase())
      .first();

    const formattedTitle = slug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

    if (!bookingPage) {
      return NextResponse.json({
        booking_page: {
          slug,
          title: formattedTitle || 'Confidential Consultation',
          duration: 30,
          pageColor: '#FAF9F5',
          headerText: 'Stealth Relay • Sovereign Scheduling',
          footerText: 'Powered by Stealth Relay • Zero-Knowledge Sovereignty',
          seoTitle: `${formattedTitle} | Stealth Relay`,
          seoDescription: 'Zero-knowledge end-to-end encrypted appointment scheduling.'
        },
        busy_slots: []
      });
    }

    let slotsQuery = `
      SELECT date, busy_hash
      FROM stealth_calendar_booking_slots
      WHERE booking_page_id = ?
    `;
    const params: any[] = [bookingPage.id];

    if (queryDate) {
      slotsQuery += ` AND date LIKE ?`;
      params.push(`${queryDate}%`);
    }

    const result: any = await db.prepare(slotsQuery).bind(...params).all();

    return NextResponse.json({
      booking_page: {
        slug: bookingPage.slug,
        title: bookingPage.title,
        duration: bookingPage.duration,
        pageColor: '#FAF9F5',
        headerText: 'Stealth Relay • Sovereign Scheduling',
        footerText: 'Powered by Stealth Relay • Zero-Knowledge Sovereignty',
        seoTitle: `${bookingPage.title} | Stealth Relay`,
        seoDescription: 'Zero-knowledge end-to-end encrypted appointment scheduling.'
      },
      busy_slots: result.results || []
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch booking slots' }, { status: 500 });
  }
}
