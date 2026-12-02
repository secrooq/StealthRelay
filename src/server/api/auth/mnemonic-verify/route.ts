import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getAuthSecret } from "@/lib/authSecret";
import { logger } from "@/lib/logger";
import { checkRateLimit, incrementRateLimit } from "@/lib/rateLimit";
import { isAnyAdminEmail } from "@/lib/userRecoveryCrypto";

function normalizeMnemonic(raw: string): string {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function signRecoveryCookie(email: string, expiresAt: number): Promise<string> {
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
    const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || "127.0.0.1";
    const allowed = await checkRateLimit(ip, "mnemonic_recovery", 8, 15);
    if (!allowed) {
      return NextResponse.json({ error: "Too many recovery attempts. Please wait 15 minutes." }, { status: 429 });
    }
    await incrementRateLimit(ip, "mnemonic_recovery");

    const body = await req.json().catch(() => ({}));
    const email = String(body.email || "").trim().toLowerCase();
    const mnemonic = normalizeMnemonic(body.mnemonic || "");
    const words = mnemonic ? mnemonic.split(" ") : [];

    if (!email) {
      return NextResponse.json({ error: "Identity email is required." }, { status: 400 });
    }
    if (words.length !== 12 && words.length !== 24) {
      return NextResponse.json(
        { error: "12-Word Seed must be 12 words." },
        { status: 400 }
      );
    }

    const db = getDb();
    if (await isAnyAdminEmail(db, email)) {
      return NextResponse.json(
        {
          error:
            "Restricted Portal: Administrator & SuperAdmin accounts must recover and sign in on the custom Admin Gateway.",
          adminPortalRequired: true,
        },
        { status: 403 }
      );
    }
    try {
      await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_hash TEXT DEFAULT ''`).run();
    } catch {}
    try {
      await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_salt TEXT DEFAULT ''`).run();
    } catch {}

    const user: any = await db
      .prepare(
        `SELECT user_id, salt2, wrapped_vault_key_rec, recovery_mnemonic_hash, recovery_mnemonic_salt
         FROM vault_users
         WHERE LOWER(user_id) = ? OR (COALESCE(recovery_email, '') != '' AND LOWER(recovery_email) = ?)
         LIMIT 1`
      )
      .bind(email, email)
      .first();

    if (!user) {
      return NextResponse.json(
        { error: "No account or 12-word recovery seed found for this email. Request an Email OTP instead." },
        { status: 404 }
      );
    }

    const primaryEmail = String(user.user_id).trim().toLowerCase();
    const storedHash = String(user.recovery_mnemonic_hash || "").trim();
    const storedSalt = String(user.recovery_mnemonic_salt || user.salt2 || "").trim();

    if (!storedHash || !storedSalt) {
      return NextResponse.json(
        {
          error:
            "12-word recovery seed is not configured for this account yet. Use Email OTP fallback below (or configure your 12-word seed in Dashboard Settings -> Security).",
          noMnemonicConfigured: true,
        },
        { status: 404 }
      );
    }

    const candidateHash = await sha256Hex(`STEALTH_REC_LOGIN:${storedSalt}:${mnemonic}`);
    if (candidateHash !== storedHash) {
      return NextResponse.json({ error: "12-word recovery seed did not match this account." }, { status: 403 });
    }

    const expiresAt = Date.now() + 10 * 60 * 1000;
    const cookieVal = await signRecoveryCookie(primaryEmail, expiresAt);

    const res = NextResponse.json({
      success: true,
      verified: true,
      email: primaryEmail,
      recoveryToken: cookieVal,
    });
    res.cookies.set("stealth_2fa_verified", cookieVal, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return res;
  } catch (err: any) {
    logger.error("[MNEMONIC_VERIFY_ERROR]", err);
    return NextResponse.json({ error: "12-word seed verification failed." }, { status: 500 });
  }
}
