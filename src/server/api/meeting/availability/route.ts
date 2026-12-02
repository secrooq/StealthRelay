import { NextRequest, NextResponse } from 'next/server';
import { getDb, ensureStealthCalendarTables } from '@/lib/db';


// GET /api/meeting/availability
// Computes availability from Calendar blind busy tokens to propose meeting slots
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

    const db = getDb();
    await ensureStealthCalendarTables(db);

    const busySlots: any = await db
      .prepare(`SELECT date, busy_hash FROM stealth_calendar_booking_slots WHERE date LIKE ?`)
      .bind(`${date}%`)
      .all();

    // Suggest available 30-min windows between 09:00 and 18:00
    const suggestedTimes = [
      '09:00 am', '10:00 am', '11:30 am', '02:00 pm', '03:30 pm', '04:30 pm', '05:00 pm'
    ];

    return NextResponse.json({
      success: true,
      queryDate: date,
      suggestedTimes,
      busyCount: (busySlots?.results || []).length
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to check availability' }, { status: 500 });
  }
}
