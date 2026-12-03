import { NextRequest, NextResponse } from 'next/server';
import { sendEmail, wrapBrandedEmailHtml } from '@/lib/email';
import { logger } from '@/lib/logger';


export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { recipients, meetingTitle, meetingLink, hostName } = body;

    if (!recipients || (!Array.isArray(recipients) && typeof recipients !== 'string')) {
      return NextResponse.json({ error: 'Valid recipients required' }, { status: 400 });
    }

    const emailList: string[] = Array.isArray(recipients) 
      ? recipients 
      : recipients.split(',').map((e: string) => e.trim()).filter(Boolean);

    const safeTitle = meetingTitle || "Hasan Mahmud's meeting";
    const safeHost = hostName || "Hasan Mahmud";
    const safeLink = meetingLink || "https://stealth.link/hasan-room";

    const subject = `Invitation: ${safeTitle} with ${safeHost}`;
    const htmlContent = wrapBrandedEmailHtml({
      title: subject,
      subtitle: 'Stealth Meeting • ML-KEM-768',
      bodyHtml: `
        <p style="font-size: 15px; line-height: 1.6; margin: 0 0 18px 0;">
          <strong>${safeHost}</strong> has invited you to join a zero-knowledge confidential meeting:
        </p>
        <div style="background-color: #FAF8F5; border-radius: 10px; border: 1px solid #E5E7EB; padding: 18px; margin-bottom: 24px;">
          <p style="margin: 0 0 8px 0; font-size: 17px; font-weight: 700; color: #111111;">${safeTitle}</p>
          <p style="margin: 0; font-size: 13px; color: #4B5563;">Encrypted with NIST FIPS 203 ML-KEM-768 and SFrame WebRTC media encapsulation.</p>
        </div>
        <div style="text-align: center; margin-bottom: 26px;">
          <a href="${safeLink}" style="display: inline-block; background-color: #111111; color: #FFFFFF; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 14px;">Join Stealth Meeting</a>
        </div>
        <p style="font-size: 12px; color: #6B7280; margin: 0 0 6px 0;">Direct Meeting Link:</p>
        <p style="font-size: 12px; font-family: monospace; background: #F9FAFB; border: 1px solid #E5E7EB; padding: 10px; border-radius: 8px; word-break: break-all; margin: 0;">${safeLink}</p>
      `,
    });

    const results = await Promise.all(
      emailList.map(async (to) => {
        try {
          const sent = await sendEmail({ to, subject, htmlContent });
          return { email: to, success: sent };
        } catch (err) {
          logger.error(`Failed to send invite to ${to}`, err);
          return { email: to, success: false };
        }
      })
    );

    return NextResponse.json({ success: true, count: results.filter(r => r.success).length, results });
  } catch (error: any) {
    logger.error('Error dispatching meeting invitations:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
