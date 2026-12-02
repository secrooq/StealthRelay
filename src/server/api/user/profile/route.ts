import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";


async function ensureProfileColumns(db: any) {
  const alters = [
    `ALTER TABLE vault_users ADD COLUMN display_name TEXT DEFAULT ''`,
    `ALTER TABLE vault_users ADD COLUMN job_title TEXT DEFAULT 'Security Architect'`,
    `ALTER TABLE vault_users ADD COLUMN pronouns TEXT DEFAULT 'they/them'`,
    `ALTER TABLE vault_users ADD COLUMN show_local_time INTEGER DEFAULT 1`,
    `ALTER TABLE vault_users ADD COLUMN presence TEXT DEFAULT 'Available'`,
    `ALTER TABLE vault_users ADD COLUMN recovery_email TEXT DEFAULT ''`,
  ];
  for (const sql of alters) {
    try {
      await db.prepare(sql).run();
    } catch {}
  }
}

async function ensureUserRow(db: any, email: string) {
  const existing: any = await db
    .prepare("SELECT user_id FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1")
    .bind(email)
    .first();
  if (!existing) {
    await db
      .prepare(
        `INSERT INTO vault_users (user_id, salt, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, display_name, created_at)
         VALUES (?, '', '', '', '', '', ?, CURRENT_TIMESTAMP)`
      )
      .bind(email, email.split("@")[0])
      .run();
  }
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized access denied." }, { status: 401 });
    }

    const email = session.user.email.trim().toLowerCase();
    const db = getDb();
    await ensureProfileColumns(db);
    await ensureUserRow(db, email);

    const user: any = await db
      .prepare(
        `SELECT display_name, job_title, pronouns, show_local_time, presence, recovery_email, two_factor_enabled, two_factor_secret
         FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`
      )
      .bind(email)
      .first();

    return NextResponse.json({
      email,
      displayName: user?.display_name || email.split("@")[0] || "Operative",
      jobTitle: user?.job_title || "Security Architect",
      pronouns: user?.pronouns || "they/them",
      showLocalTime: user?.show_local_time !== 0,
      presence: user?.presence || "Available",
      recoveryEmail: user?.recovery_email || "",
      twoFactorEnabled: user?.two_factor_enabled === 1,
      twoFactorSecret: user?.two_factor_secret || "",
    });
  } catch (error: any) {
    logger.error("[PROFILE_GET_ERROR]", error);
    return NextResponse.json({ error: "Failed to retrieve security profile." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized access denied." }, { status: 401 });
    }

    const email = session.user.email.trim().toLowerCase();
    const body = await req.json().catch(() => ({}));
    const db = getDb();
    await ensureProfileColumns(db);
    await ensureUserRow(db, email);

    if ("displayName" in body) {
      await db
        .prepare("UPDATE vault_users SET display_name = ? WHERE LOWER(user_id) = ?")
        .bind(String(body.displayName || "").trim() || email.split("@")[0], email)
        .run();
    }

    if ("jobTitle" in body) {
      await db
        .prepare("UPDATE vault_users SET job_title = ? WHERE LOWER(user_id) = ?")
        .bind(String(body.jobTitle || "").trim(), email)
        .run();
    }

    if ("pronouns" in body) {
      await db
        .prepare("UPDATE vault_users SET pronouns = ? WHERE LOWER(user_id) = ?")
        .bind(String(body.pronouns || "they/them").trim(), email)
        .run();
    }

    if ("showLocalTime" in body) {
      await db
        .prepare("UPDATE vault_users SET show_local_time = ? WHERE LOWER(user_id) = ?")
        .bind(body.showLocalTime ? 1 : 0, email)
        .run();
    }

    if ("presence" in body) {
      await db
        .prepare("UPDATE vault_users SET presence = ? WHERE LOWER(user_id) = ?")
        .bind(String(body.presence || "Available").trim(), email)
        .run();
    }

    if ("recoveryEmail" in body) {
      const rec = String(body.recoveryEmail || "").trim().toLowerCase();
      if (rec && (!rec.includes("@") || rec === email)) {
        return NextResponse.json(
          { error: rec === email ? "Backup recovery email must be different from your primary email." : "Enter a valid backup recovery email address." },
          { status: 400 }
        );
      }
      await db
        .prepare("UPDATE vault_users SET recovery_email = ? WHERE LOWER(user_id) = ?")
        .bind(rec, email)
        .run();

      if (rec && body.sendRecoveryAlert) {
        try {
          const { sendEmail } = await import("@/lib/email");
          await sendEmail({
            to: rec,
            subject: "StealthRelay Backup Recovery Email Linked",
            htmlContent: `<p>Your address <strong>${rec}</strong> has been linked as the backup recovery contact for <strong>${email}</strong>.</p><p>In StealthRelay's zero-knowledge architecture, your recovery email can locate your encrypted vault if you lose access to your primary inbox—your 24-word Recovery Phrase is still required locally to decrypt your vault keys.</p>`,
          });
        } catch {}
      }
    }

    if ("twoFactorEnabled" in body) {
      const enabled = body.twoFactorEnabled ? 1 : 0;
      const secret = String(body.twoFactorSecret || "");

      if (enabled === 1 && secret && body.totpCode) {
        const { verify } = await import("otplib");
        const isValid = verify({ token: String(body.totpCode), secret });
        if (!isValid) {
          return NextResponse.json({ error: "Authenticator verification failed. Incorrect code." }, { status: 400 });
        }
      }

      await db
        .prepare("UPDATE vault_users SET two_factor_enabled = ?, two_factor_secret = COALESCE(NULLIF(?, ''), two_factor_secret) WHERE LOWER(user_id) = ?")
        .bind(enabled, secret, email)
        .run();
    }

    return NextResponse.json({ success: true, message: "Profile and security settings updated." });
  } catch (error: any) {
    logger.error("[PROFILE_POST_ERROR]", error);
    return NextResponse.json({ error: "Failed to update security profile." }, { status: 500 });
  }
}
