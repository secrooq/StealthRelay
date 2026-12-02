import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";


let isHighIterationsSupported: boolean | null = null;

async function checkHighIterationsSupport(): Promise<boolean> {
  if (isHighIterationsSupported !== null) return isHighIterationsSupported;
  try {
    const encTest = new TextEncoder();
    const testKey = await crypto.subtle.importKey("raw", encTest.encode("test"), { name: "PBKDF2" }, false, ["deriveBits"]);
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: encTest.encode("salt"), iterations: 600000, hash: "SHA-256" },
      testKey,
      256
    );
    isHighIterationsSupported = true;
  } catch {
    isHighIterationsSupported = false;
  }
  return isHighIterationsSupported;
}

async function hashPassword(password: string, salt: string, iterations: number = 600000): Promise<string> {
  let targetIterations = iterations;
  if (targetIterations > 100000) {
    const supported = await checkHighIterationsSupport();
    if (!supported) targetIterations = 100000;
  }

  const enc = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey("raw", enc.encode(password), { name: "PBKDF2" }, false, ["deriveBits", "deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: enc.encode(salt), iterations: targetIterations, hash: "SHA-256" },
    passwordKey,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    true,
    ["sign"]
  );
  const exported = await crypto.subtle.exportKey("raw", key);
  return Array.from(new Uint8Array(exported))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized access denied." }, { status: 401 });
    }

    const email = session.user.email.trim().toLowerCase();
    const { currentPassword, newPassword } = await req.json();

    if (!newPassword || String(newPassword).length < 8) {
      return NextResponse.json({ error: "New passphrase must be at least 8 characters." }, { status: 400 });
    }

    const db = getDb();
    try {
      await db.prepare(`ALTER TABLE vault_users ADD COLUMN password_hash TEXT DEFAULT ''`).run();
    } catch {}

    let user: any = await db
      .prepare("SELECT salt, password_hash FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1")
      .bind(email)
      .first();

    if (!user) {
      const freshSalt = crypto.randomUUID().replace(/-/g, "");
      await db
        .prepare(
          `INSERT INTO vault_users (user_id, salt, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, created_at)
           VALUES (?, ?, '', '', '', '', CURRENT_TIMESTAMP)`
        )
        .bind(email, freshSalt)
        .run();
      user = { salt: freshSalt, password_hash: "" };
    }

    const activeSalt = String(user.salt || crypto.randomUUID().replace(/-/g, ""));
    const existingHash = String(user.password_hash || "");

    // Verify current password when an existing password hash is already enrolled
    if (existingHash.length > 0) {
      if (!currentPassword) {
        return NextResponse.json({ error: "Current passphrase is required." }, { status: 400 });
      }
      const currentComputedHash = await hashPassword(currentPassword, activeSalt);
      if (currentComputedHash !== existingHash) {
        const legacyHash = await hashPassword(currentPassword, activeSalt, 100000);
        if (legacyHash !== existingHash) {
          return NextResponse.json({ error: "Incorrect current passphrase." }, { status: 400 });
        }
      }
    }

    const newComputedHash = await hashPassword(newPassword, activeSalt);
    await db
      .prepare("UPDATE vault_users SET password_hash = ?, salt = ? WHERE LOWER(user_id) = ?")
      .bind(newComputedHash, activeSalt, email)
      .run();

    return NextResponse.json({
      success: true,
      message: existingHash.length > 0 ? "Passphrase rotated cleanly." : "Passphrase set cleanly on your account.",
    });
  } catch (error: any) {
    logger.error("[CHANGE_PASSWORD_ERROR]", error);
    return NextResponse.json({ error: error.message || "Failed to update security credentials." }, { status: 500 });
  }
}
