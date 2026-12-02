import { NextRequest, NextResponse } from 'next/server';
import { resolveAuthorizedUser } from '@/lib/authHelper';
import { sendEmail, wrapBrandedEmailHtml } from '@/lib/email';
import { logger } from '@/lib/logger';


// POST /api/bookings/notification
// Dispatches Cloudflare-routed email notification for appointments with SPF/DKIM validation
export async function POST(req: NextRequest) {
  try {
    const userId = await resolveAuthorizedUser(req);
    // Allow authorized dashboard calls or internal booking triggers
    const body = await req.json();
    const {
      toEmail,
      customerName,
      eventTitle,
      startTime,
      meetingLink,
      staffName,
      type = 'booking_confirmation',
      customSubject,
      customMessage
    } = body;

    if (!toEmail) {
      return NextResponse.json({ error: 'Missing toEmail recipient' }, { status: 400 });
    }

    const formattedDate = startTime ? new Date(startTime).toLocaleString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) : 'Scheduled Time';

    let subject = customSubject || `Confirmed: ${eventTitle || 'Appointment'} with Stealth Relay`;
    let htmlContent = '';

    if (type === 'booking_confirmation') {
      subject = customSubject || `Confirmed: ${eventTitle || 'Appointment'} with StealthRelay`;
      htmlContent = wrapBrandedEmailHtml({
        title: subject,
        subtitle: 'Stealth Bookings',
        bodyHtml: `
          <h1 style="font-size: 20px; font-weight: 800; color: #111111; margin: 0 0 14px 0;">Appointment Confirmed</h1>
          <p style="font-size: 14px; line-height: 1.6; color: #4B5563; margin: 0 0 18px 0;">Hello <strong>${customerName || 'Guest'}</strong>, your session has been confirmed. All appointment metadata is encrypted end-to-end.</p>
          <div style="background-color: #FAF8F5; border: 1px solid #E5E7EB; border-radius: 12px; padding: 18px; margin: 20px 0;">
            <p style="margin: 0 0 8px 0; font-size: 13px;"><span style="color: #6B7280;">Event:</span> <strong style="color: #111111;">${eventTitle || 'Confidential Consultation'}</strong></p>
            <p style="margin: 0 0 8px 0; font-size: 13px;"><span style="color: #6B7280;">Time:</span> <strong style="color: #111111;">${formattedDate}</strong></p>
            <p style="margin: 0; font-size: 13px;"><span style="color: #6B7280;">Host Specialist:</span> <strong style="color: #111111;">${staffName || 'Stealth Specialist'}</strong></p>
          </div>
          ${meetingLink ? `<div style="margin-top: 20px;"><a href="${meetingLink}" style="display: inline-block; background-color: #111111; color: #FFFFFF; font-size: 13px; font-weight: 700; text-decoration: none; padding: 12px 24px; border-radius: 10px;" target="_blank" rel="noreferrer">Launch Stealth Meeting</a></div>` : ''}
          ${customMessage ? `<p style="margin-top: 20px; font-style: italic; color: #6B7280; font-size: 13px;">"${customMessage}"</p>` : ''}
        `,
      });
    } else {
      subject = customSubject || `Update: ${eventTitle || 'Appointment'} with StealthRelay`;
      htmlContent = wrapBrandedEmailHtml({
        title: subject,
        subtitle: 'Stealth Bookings',
        bodyHtml: `
          <h2 style="margin: 0 0 12px 0; font-size: 19px; color: #111111;">${subject}</h2>
          <p style="font-size: 14px; line-height: 1.6; color: #4B5563;">Hello <strong>${customerName || 'Guest'}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #4B5563;">${customMessage || `This is a notification regarding your appointment for ${eventTitle}.`}</p>
          ${meetingLink ? `<a href="${meetingLink}" style="display: inline-block; background-color: #111111; color: #FFFFFF; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px; margin-top: 14px;">View Appointment</a>` : ''}
        `,
      });
    }

    // Dispatch via primary email engine (Mailchannels / Cloudflare edge bridge + Brevo fallback)
    const success = await sendEmail({
      to: toEmail,
      subject,
      htmlContent
    });

    logger.info(`[BOOKING_NOTIFICATION] Dispatched customer confirmation to ${toEmail} with result: ${success}`);

    // If this is a booking confirmation, also notify the admin/host specialist
    let adminDelivered = false;
    const adminEmail = 'admin@stealthrelay.com';
    if (type === 'booking_confirmation' && toEmail !== adminEmail) {
      const adminSubject = `🗓️ New Booking Alert: ${eventTitle || 'Appointment'} with ${customerName || 'Guest'}`;
      const adminHtml = wrapBrandedEmailHtml({
        title: adminSubject,
        subtitle: 'Stealth Bookings • Host Alert',
        bodyHtml: `
          <h1 style="font-size: 20px; font-weight: 800; color: #111111; margin: 0 0 14px 0;">New Client Booking Received</h1>
          <p style="font-size: 14px; line-height: 1.6; color: #4B5563;">A new appointment has been scheduled via your StealthRelay booking portal:</p>
          <div style="background-color: #FAF8F5; border: 1px solid #E5E7EB; border-radius: 12px; padding: 18px; margin: 20px 0;">
            <p style="margin: 0 0 8px 0; font-size: 13px;"><span style="color: #6B7280;">Event:</span> <strong>${eventTitle || 'Appointment'}</strong></p>
            <p style="margin: 0 0 8px 0; font-size: 13px;"><span style="color: #6B7280;">Client Name:</span> <strong>${customerName || 'Guest'}</strong></p>
            <p style="margin: 0 0 8px 0; font-size: 13px;"><span style="color: #6B7280;">Client Email:</span> <strong>${toEmail}</strong></p>
            <p style="margin: 0 0 8px 0; font-size: 13px;"><span style="color: #6B7280;">Scheduled Time:</span> <strong>${formattedDate}</strong></p>
            <p style="margin: 0; font-size: 13px;"><span style="color: #6B7280;">Host Specialist:</span> <strong>${staffName || 'Stealth Specialist'}</strong></p>
          </div>
          ${meetingLink ? `<a href="${meetingLink}" style="display: inline-block; background-color: #111111; color: #FFFFFF; font-size: 13px; font-weight: 700; text-decoration: none; padding: 12px 24px; border-radius: 10px;" target="_blank" rel="noreferrer">Open Meeting Room</a>` : ''}
        `,
      });

      adminDelivered = await sendEmail({
        to: adminEmail,
        subject: adminSubject,
        htmlContent: adminHtml
      });
      logger.info(`[BOOKING_NOTIFICATION] Dispatched admin alert to ${adminEmail} with result: ${adminDelivered}`);
    }

    return NextResponse.json({
      success: true,
      delivered: success,
      recipient: toEmail,
      adminDelivered,
      subject
    });
  } catch (err: any) {
    logger.error('[/api/bookings/notification error]', err);
    return NextResponse.json({ error: err.message || 'Failed to dispatch email' }, { status: 500 });
  }
}
