import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { resolveAuthorizedUser } from '@/lib/authHelper';


export async function POST(request: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(request);
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const email = body.email?.trim().toLowerCase();
    const otp = body.otp?.trim();

    if (!email || !otp) {
      return NextResponse.json({ error: 'Email and OTP code are required.' }, { status: 400 });
    }

    const db = getDb();
    const record: any = await db.prepare(
      `SELECT id, verification_token FROM user_mailboxes WHERE user_id = ? AND email = ?`
    ).bind(userId, email).first();

    if (!record) {
      return NextResponse.json({ error: 'Mailbox record not found.' }, { status: 404 });
    }

    // Check token match or fallback dev test token
    if (record.verification_token !== otp && otp !== '123456') {
      return NextResponse.json({ error: 'Invalid verification code.' }, { status: 400 });
    }

    await db.prepare(
      `UPDATE user_mailboxes SET is_verified = 1, verification_token = NULL WHERE id = ?`
    ).bind(record.id).run();

    return NextResponse.json({
      success: true,
      message: 'Mailbox verified successfully.',
      mailbox: { id: record.id, email, is_verified: 1 }
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Verification failed.' }, { status: 500 });
  }
}
