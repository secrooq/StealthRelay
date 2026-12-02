import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { getDb, getEnv } from "@/lib/db";
import { sendEmail, wrapBrandedEmailHtml } from "@/lib/email";
import { checkRateLimit, incrementRateLimit } from "@/lib/rateLimit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { isAnyAdminEmail } from "@/lib/userRecoveryCrypto";

export async function POST(req: Request) {
  try {
    const { email, turnstileToken } = await req.json();
    if (!email) {
      return NextResponse.json({ error: "Identity email is required." }, { status: 400 });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const db = getDb();
    if (await isAnyAdminEmail(db, cleanEmail)) {
      return NextResponse.json(
        {
          error:
            "Restricted Portal: Administrator & SuperAdmin accounts cannot sign in via the user portal. Use your custom Admin Gateway URL.",
          adminPortalRequired: true,
        },
        { status: 403 }
      );
    }

    if (!turnstileToken) {
      return NextResponse.json({ error: "Security validation token is missing." }, { status: 400 });
    }

    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "127.0.0.1";
    const turnstileCheck = await verifyTurnstileToken(turnstileToken, ip);
    if (!turnstileCheck.ok) {
      return NextResponse.json({ error: "Failed anti-spam validation. Operation aborted." }, { status: 403 });
    }

    const allowed = await checkRateLimit(ip, "magic_link", 3, 10); // 3 requests per 10 minutes
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }
    await incrementRateLimit(ip, "magic_link");

    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 mins expiry

    // Persist link token
    const id = crypto.randomUUID();
    await db.prepare(`
      INSERT INTO magic_links (id, email, token, expires_at, is_used)
      VALUES (?, ?, ?, ?, 0)
    `).bind(id, cleanEmail, token, expiresAt).run();

    // Determine host origin dynamically
    const origin = req.headers.get("origin") || "https://stealthrelay.com";
    const magicLink = `${origin}/api/auth/magic/callback?email=${encodeURIComponent(cleanEmail)}&token=${token}`;

    // Get Brevo API Key
    const brevoApiKey = getEnv("BREVO_API_KEY");

    if (!brevoApiKey) {
      logger.error("BREVO_API_KEY missing from Edge Context.");
      return NextResponse.json({ error: "SMTP delivery network offline." }, { status: 500 });
    }

    const htmlContent = wrapBrandedEmailHtml({
      title: 'StealthRelay - Passwordless Entry',
      subtitle: 'Passwordless Access',
      bodyHtml: `
        <h1 style="font-size: 20px; font-weight: 800; margin: 0 0 14px 0; color: #111111;">Passwordless Link Generated</h1>
        <p style="font-size: 14px; line-height: 1.6; color: #4B5563; margin: 0 0 16px 0;">You requested a secure, passwordless magic link to access your StealthRelay workspace.</p>
        <p style="font-size: 14px; line-height: 1.6; color: #4B5563; margin: 0 0 24px 0;">This single-use security token is armored for 15 minutes. Click below to sign in:</p>
        <div style="text-align: center; margin: 28px 0;">
          <a href="${magicLink}" style="display: inline-block; background-color: #111111; color: #FFFFFF; font-weight: 700; font-size: 13px; text-decoration: none; padding: 14px 28px; border-radius: 10px;">Establish Secure Link</a>
        </div>
        <p style="font-size: 12px; color: #9CA3AF; margin: 0;">If you did not request this link, you can safely disregard this message.</p>
      `,
    });

    const dispatched = await sendEmail({
      to: cleanEmail,
      subject: "🔑 Secure Entry Protocol - StealthRelay",
      htmlContent,
      brevoApiKey
    });

    if (!dispatched) {
      return NextResponse.json({ error: "Failed to dispatch magic transmission email." }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "Magic link transmission dispatched successfully." });
  } catch (error: any) {
    logger.error("[MAGIC_REQUEST_ERROR]", error);
    return NextResponse.json({ error: "Failed to generate entry link." }, { status: 500 });
  }
}
