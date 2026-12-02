import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { getDb } from "@/lib/db";
import { getAuthSecret } from "@/lib/authSecret";
import { checkRateLimit, incrementRateLimit } from "@/lib/rateLimit";

async function signOtp2FaCookie(email: string, expiresAt: number): Promise<string> {
  const secret = getAuthSecret();
  const payload = `${email.toLowerCase()}:${expiresAt}`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  const sigHex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `${payload}:${sigHex}`;
}


export async function POST(req: Request) {
  try {
    const { email, otpCode } = await req.json();

    if (!email || !otpCode) {
      return NextResponse.json({ error: "Email and verification code are required." }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = String(otpCode).trim();

    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "127.0.0.1";
    const allowed = await checkRateLimit(ip, "email_otp_verify", 10, 5);
    if (!allowed) {
      return NextResponse.json({ error: "Too many verification attempts. Please wait." }, { status: 429 });
    }
    await incrementRateLimit(ip, "email_otp_verify");

    const db = getDb();
    const nowIso = new Date().toISOString();

    const record: any = await db.prepare(`
      SELECT id, otp_code, expires_at, is_used 
      FROM email_otps 
      WHERE email = ? AND is_used = 0 
      ORDER BY created_at DESC LIMIT 1
    `).bind(cleanEmail).first();

    if (!record) {
      return NextResponse.json({ error: "No active verification code found for this email. Please request a new code." }, { status: 400 });
    }

    if (new Date(record.expires_at) < new Date(nowIso)) {
      return NextResponse.json({ error: "Verification code has expired. Please request a new code." }, { status: 400 });
    }

    if (record.otp_code !== cleanOtp) {
      return NextResponse.json({ error: "Invalid verification code. Please check the 6 digits and try again." }, { status: 400 });
    }

    // Mark code as used
    await db.prepare("UPDATE email_otps SET is_used = 1 WHERE id = ?").bind(record.id).run();

    // Check if user exists in ledger
    const user: any = await db.prepare("SELECT user_id, salt FROM vault_users WHERE user_id = ? LIMIT 1").bind(cleanEmail).first();

    const expiresAt = Date.now() + 10 * 60 * 1000;
    const cookieVal = await signOtp2FaCookie(cleanEmail, expiresAt);

    const res = NextResponse.json({
      success: true,
      verified: true,
      email: cleanEmail,
      isRegistered: !!user
    });
    res.cookies.set("stealth_2fa_verified", cookieVal, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return res;
  } catch (error: any) {
    logger.error("[OTP_VERIFY_ERROR]", error);
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}
