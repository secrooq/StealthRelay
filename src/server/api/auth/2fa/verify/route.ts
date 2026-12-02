import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { getAuthSecret } from "@/lib/authSecret";
import { verifySync } from "otplib";
import { logger } from "@/lib/logger";

async function sign2FaToken(email: string, expiresAt: number): Promise<string> {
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

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Authentication session required." }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const code = String(body.code || "").replace(/\s+/g, "").trim();
    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app." }, { status: 400 });
    }

    const db = getDb();
    const user: any = await db
      .prepare(`SELECT two_factor_enabled, two_factor_secret FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`)
      .bind(email)
      .first();

    if (!user || user.two_factor_enabled !== 1 || !user.two_factor_secret) {
      return NextResponse.json({ error: "Two-factor authentication is not active on this account." }, { status: 400 });
    }

    const result = verifySync({ token: code, secret: String(user.two_factor_secret) });
    if (!result?.valid) {
      return NextResponse.json({ error: "Invalid 6-digit 2FA code. Please try again." }, { status: 403 });
    }

    const expiresAt = Date.now() + 10 * 60 * 1000;
    const cookieVal = await sign2FaToken(email, expiresAt);

    const res = NextResponse.json({ success: true, verified: true });
    res.cookies.set("stealth_2fa_verified", cookieVal, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return res;
  } catch (err: any) {
    logger.error("[AUTH_2FA_VERIFY_ERROR]", err);
    return NextResponse.json({ error: "2FA verification failed." }, { status: 500 });
  }
}
