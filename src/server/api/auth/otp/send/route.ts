import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { getDb, getEnv } from "@/lib/db";
import { sendEmail, wrapBrandedEmailHtml } from "@/lib/email";
import { checkRateLimit, incrementRateLimit } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { ensureAuthSupportTables, isAnyAdminEmail } from "@/lib/userRecoveryCrypto";

export async function POST(req: Request) {
  try {
    const { email, turnstileToken, purpose } = await req.json();

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: "Identity email is required." }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "127.0.0.1";

    // Strict Portal Separation: block Admin / SuperAdmin accounts from User Login
    const db = getDb();
    if (await isAnyAdminEmail(db, cleanEmail)) {
      return NextResponse.json(
        {
          error:
            "Restricted Portal: Administrator & SuperAdmin accounts cannot sign in on the user login page. Use your custom Admin Gateway URL.",
          adminPortalRequired: true,
        },
        { status: 403 }
      );
    }

    // Turnstile verification
    const turnstileCheck = await verifyTurnstileToken(turnstileToken, ip);
    if (!turnstileCheck.ok) {
      return NextResponse.json(
        { error: "Security verification failed. Please complete the Turnstile check and try again." },
        { status: 403 }
      );
    }

    // IP-based Rate Limiting (5 requests per 10 mins)
    const allowed = await checkRateLimit(ip, "email_otp", 5, 10);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a few minutes before requesting another code." }, { status: 429 });
    }
    await incrementRateLimit(ip, "email_otp");

    // Cryptographically secure 6-digit OTP code
    const randomBuffer = new Uint32Array(1);
    crypto.getRandomValues(randomBuffer);
    const otpCode = (100000 + (randomBuffer[0] % 900000)).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes expiry

    await ensureAuthSupportTables(db);

    // Mark previous unused OTPs for this email as invalidated
    try {
      await db.prepare("UPDATE email_otps SET is_used = 1 WHERE email = ? AND is_used = 0").bind(cleanEmail).run();
    } catch {
      // Ignore if table was just created
    }

    const id = crypto.randomUUID();
    await db.prepare(`
      INSERT INTO email_otps (id, email, otp_code, purpose, expires_at, is_used)
      VALUES (?, ?, ?, ?, ?, 0)
    `).bind(id, cleanEmail, otpCode, purpose || 'login', expiresAt).run();

    // Dispatch email
    const brevoApiKey = getEnv("BREVO_API_KEY");
    const htmlContent = wrapBrandedEmailHtml({
      title: 'StealthRelay - One-Time Verification Code',
      subtitle: 'Verification Code',
      bodyHtml: `
        <h1 style="font-size: 20px; font-weight: 800; margin: 0 0 12px 0; color: #111111;">Passwordless Verification Code</h1>
        <p style="font-size: 14px; line-height: 1.6; color: #4B5563; margin: 0 0 24px 0;">Use the 6-digit one-time code below to authenticate your identity or recover your device passkey on StealthRelay.</p>
        <div style="background-color: #FAF8F5; border: 1px solid #E5E7EB; border-radius: 12px; padding: 22px; text-align: center; margin: 24px 0;">
          <div style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 34px; font-weight: 900; letter-spacing: 0.28em; color: #111111;">${otpCode}</div>
          <div style="font-size: 11px; font-family: monospace; text-transform: uppercase; letter-spacing: 0.1em; color: #6B7280; margin-top: 8px;">Single-Use Code &bull; Expires in 10 minutes</div>
        </div>
        <p style="font-size: 12px; color: #6B7280; margin: 0;">
          Never share this code with anyone. StealthRelay staff will never ask for your verification code.
        </p>
      `,
    });

    try {
      await sendEmail({
        to: cleanEmail,
        subject: `🔑 ${otpCode} is your StealthRelay verification code`,
        htmlContent,
        brevoApiKey
      });
    } catch (emailErr) {
      logger.warn("[OTP_EMAIL_WARNING] Delivery failed or in offline dev mode:", emailErr);
    }

    return NextResponse.json({
      success: true,
      message: "One-time code dispatched to email.",
      ...(process.env.NODE_ENV === "development" ? { dev_otp: otpCode } : {})
    });
  } catch (error: any) {
    logger.error("[OTP_SEND_ERROR]", error);
    return NextResponse.json({ error: "Failed to dispatch verification code." }, { status: 500 });
  }
}
