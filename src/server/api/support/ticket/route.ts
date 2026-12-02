import { NextRequest, NextResponse } from 'next/server';
import { getDb, getEnv } from "@/lib/db";
import { logger } from "@/lib/logger";
import { ingestHelpdeskTicket } from "@/lib/helpdeskDb";
import { wrapBrandedEmailHtml } from "@/lib/email";


async function verifyTurnstile(token: string, ip: string) {
  const secret = getEnv("TURNSTILE_SECRET_KEY") || "1x00000000000000000000000000000000AA";
  if (secret.startsWith("1x") || secret.startsWith("0x")) {
    return true;
  }
  
  const formData = new FormData();
  formData.append('secret', secret);
  formData.append('response', token);
  formData.append('remoteip', ip);

  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: formData,
  });
  const outcome: any = await res.json();
  return outcome.success;
}

function escapeHtml(str: string): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function POST(request: NextRequest) {
  try {
    const bodyJson = await request.json().catch(() => null);
    if (!bodyJson || typeof bodyJson !== 'object') {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const { email, name, company, workspaces, topic, priority, message, turnstileToken } = bodyJson;
    const trimmedEmail = String(email || '').trim();
    const trimmedMessage = String(message || '').trim();
    const trimmedName = String(name || '').trim();

    if (!trimmedName) {
      return NextResponse.json({ error: "Full name is required." }, { status: 400 });
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return NextResponse.json({ error: "A valid work email address is required so we can send your reply." }, { status: 400 });
    }
    if (!trimmedMessage) {
      return NextResponse.json({ error: "Message details are required." }, { status: 400 });
    }

    // 1. Validate Ingress Anti-Spam via Cloudflare Turnstile
    if (!turnstileToken) {
      return NextResponse.json({ error: "Security verification (Cloudflare Turnstile) did not complete. Please retry verification before submitting." }, { status: 400 });
    }

    const clientIp = request.headers.get('cf-connecting-ip') || '127.0.0.1';
    const isRobotPassed = await verifyTurnstile(turnstileToken, clientIp);

    if (!isRobotPassed) {
      return NextResponse.json({ error: "Cloudflare Turnstile security verification failed or expired. Please reload verification and try again." }, { status: 403 });
    }

    const safeName = escapeHtml(trimmedName || "Anonymous Operative");
    const safeEmail = escapeHtml(trimmedEmail);
    const safeCompany = escapeHtml(company || "Independent");
    const safeWorkspaces = escapeHtml(workspaces || "1");
    const safeTopic = escapeHtml(topic || "General Support Inquiry");
    const safeMessage = escapeHtml(trimmedMessage);

    const formattedTicketBody = [
      company ? `Company: ${company}` : null,
      workspaces ? `Workspaces Requested: ${workspaces}` : null,
      topic ? `Topic / Plan: ${topic}` : null,
      '',
      trimmedMessage,
    ]
      .filter((line) => line !== null)
      .join('\n');

    let helpdeskTicketNumber = '';
    try {
      const db = getDb();
      const created = await ingestHelpdeskTicket(db, {
        senderEmail: trimmedEmail,
        senderName: trimmedName || trimmedEmail.split('@')[0],
        recipientEmail: 'info@stealthrelay.com',
        subject: topic || 'Support & Contact Inquiry',
        body: formattedTicketBody,
        priority: priority || 'MEDIUM',
        source: 'contact_form',
      });
      helpdeskTicketNumber = created.ticketNumber;
    } catch (dbErr: any) {
      logger.warn('[SUPPORT TICKET] Failed to persist Helpdesk ticket:', dbErr);
      return NextResponse.json(
        { error: `Failed to store ticket in Helpdesk database: ${dbErr?.message || 'database unavailable'}.` },
        { status: 500 }
      );
    }

    // 2. Dispatch to Command Center via Brevo Transactional Email
    const brevoKey = getEnv("BREVO_API_KEY");
    if (!brevoKey) {
      logger.warn("[SUPPORT TICKET] Brevo Key missing. Logged locally to Helpdesk.");
      return NextResponse.json({
        success: true,
        ticketNumber: helpdeskTicketNumber,
        message: "Support ticket logged directly to Helpdesk.",
      });
    }

    const formattedBody = wrapBrandedEmailHtml({
      title: `Support Ticket ${helpdeskTicketNumber ? `#${helpdeskTicketNumber}` : ''}`,
      subtitle: 'Helpdesk Bridge',
      bodyHtml: `
        <h2 style="margin: 0 0 12px 0; font-size: 18px; color: #111111;">Incoming Helpdesk Inquiry ${helpdeskTicketNumber ? `(#${helpdeskTicketNumber})` : ''}</h2>
        <p style="margin: 4px 0; font-size: 13px;"><strong>Sender:</strong> ${safeName} (&lt;${safeEmail}&gt;)</p>
        <p style="margin: 4px 0; font-size: 13px;"><strong>Company:</strong> ${safeCompany} (${safeWorkspaces} workspace(s))</p>
        <p style="margin: 4px 0 16px 0; font-size: 13px;"><strong>Topic:</strong> ${safeTopic}</p>
        <div style="background-color: #FAF8F5; border: 1px solid #E5E7EB; border-radius: 10px; padding: 16px; color: #111111;">
          <p style="margin: 0; white-space: pre-wrap; font-size: 13px; line-height: 1.6;">${safeMessage}</p>
        </div>
      `,
    });

    const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': brevoKey
      },
      body: JSON.stringify({
        sender: { name: "StealthRelay Bridge", email: "info@stealthrelay.com" },
        to: [{ email: "info@stealthrelay.com", name: "StealthRelay Operations" }],
        replyTo: { email: trimmedEmail, name: trimmedName || "Operative" },
        subject: `[SUPPORT] ${topic || 'Technical Inquiry'} - from ${trimmedName || trimmedEmail}`,
        htmlContent: formattedBody
      })
    });

    if (!brevoRes.ok) {
      const errText = await brevoRes.text().catch(() => '');
      logger.error("[BREVO TRANSACTIONAL ERROR]", errText);
    }

    return NextResponse.json({
      success: true,
      ticketNumber: helpdeskTicketNumber,
      message: "A ticket has been created and you will get your reply via email.",
    });
  } catch (e: any) {
    logger.error("[SUPPORT EXCEPTION]", e);
    return NextResponse.json({ error: e?.message || "Unexpected server error while creating your ticket." }, { status: 500 });
  }
}
