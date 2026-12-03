import { NextRequest, NextResponse } from 'next/server';
import { sendEmail, wrapBrandedEmailHtml } from '@/lib/email';
import { logger } from '@/lib/logger';


function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { recipientEmail, docTitle, shareLink, inviterName, role } = body as {
      recipientEmail?: string;
      docTitle?: string;
      shareLink?: string;
      inviterName?: string;
      role?: string;
    };

    const email = (recipientEmail || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid recipient email required' }, { status: 400 });
    }

    const safeTitle = escapeHtml((docTitle || 'Untitled Document').trim());
    const safeInviter = escapeHtml((inviterName || 'A StealthRelay user').trim());
    const safeLink = escapeHtml((shareLink || '').trim());
    const roleLabel =
      role === 'editor' ? 'Edit' : role === 'commenter' ? 'Comment' : 'View';

    const subject = `Stealth Writer Invitation: "${(docTitle || 'Untitled Document').trim()}" (${roleLabel} access)`;
    const htmlContent = wrapBrandedEmailHtml({
      title: subject,
      subtitle: 'Stealth Writer • ML-KEM-768',
      bodyHtml: `
        <p style="font-size: 15px; line-height: 1.6; margin: 0 0 18px 0;">
          <strong>${safeInviter}</strong> has invited you to collaborate on an encrypted Stealth Writer document with <strong>${roleLabel}</strong> permission:
        </p>
        <div style="background-color: #FAF8F5; border-radius: 10px; border: 1px solid #E8E5DC; padding: 18px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px 0; font-size: 17px; font-weight: 700; color: #111111;">${safeTitle}</p>
          <p style="margin: 0; font-size: 13px; color: #4B5563;">
            Permission: <strong>${roleLabel}</strong> &bull; Encrypted client-side with AES-256-GCM + GF(2^8) Shamir Secret Sharing. No StealthRelay account is required to open.
          </p>
        </div>
        <div style="text-align: center; margin-bottom: 24px;">
          <a href="${safeLink}" style="display: inline-block; background-color: #111111; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: 700; font-size: 14px;">Open Encrypted Document</a>
        </div>
        <p style="font-size: 12px; color: #6B7280; margin: 0 0 6px 0;">Zero-Knowledge Access Link:</p>
        <p style="font-size: 12px; font-family: monospace; background: #F9FAFB; border: 1px solid #E5E7EB; padding: 10px; border-radius: 8px; word-break: break-all; margin: 0;">${safeLink}</p>
      `,
    });

    const sent = await sendEmail({ to: email, subject, htmlContent });
    return NextResponse.json({ success: true, sent, subject, email });
  } catch (err) {
    logger.error('Stealth Writer invite email failed', err);
    return NextResponse.json({ error: 'Failed to dispatch invitation email' }, { status: 500 });
  }
}
