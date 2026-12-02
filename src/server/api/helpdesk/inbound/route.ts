import { NextRequest, NextResponse } from 'next/server';
import { getDb, getEnv } from '@/lib/db';
import { ingestHelpdeskTicket } from '@/lib/helpdeskDb';
import { logger } from '@/lib/logger';


/**
 * Inbound email webhook for info@stealthrelay.com (Cloudflare Email Worker / Brevo Inbound / Webhook).
 */
export async function POST(request: NextRequest) {
  try {
    const webhookSecret = getEnv('HELPDESK_WEBHOOK_SECRET');
    const providedSecret = request.headers.get('x-helpdesk-secret') || request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || '';

    if (!webhookSecret || providedSecret !== webhookSecret) {
      return NextResponse.json({ error: 'Unauthorized inbound webhook: configure HELPDESK_WEBHOOK_SECRET.' }, { status: 401 });
    }

    const payload = await request.json().catch(() => ({}));
    const senderEmail = String(payload.from || payload.senderEmail || '').trim().toLowerCase();
    const senderName = String(payload.fromName || payload.senderName || '').trim();
    const recipientEmail = String(payload.to || payload.recipientEmail || 'info@stealthrelay.com').trim().toLowerCase();
    const subject = String(payload.subject || 'Inbound Support Email').trim();
    const bodyText = String(payload.text || payload.body || payload.html || '').trim();
    const messageId = String(payload.messageId || '').trim();
    const priority = payload.priority;

    if (!senderEmail || !bodyText) {
      return NextResponse.json({ error: 'from/senderEmail and text/body are required.' }, { status: 400 });
    }

    const db = getDb();
    const result = await ingestHelpdeskTicket(db, {
      senderEmail,
      senderName,
      recipientEmail,
      subject,
      body: bodyText,
      priority,
      source: 'info_email',
      messageId,
    });

    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    logger.error('[HELPDESK_INBOUND_ERROR]', err);
    return NextResponse.json({ error: err?.message || 'Inbound ingestion failed.' }, { status: 500 });
  }
}
