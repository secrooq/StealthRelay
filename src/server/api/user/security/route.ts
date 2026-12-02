import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";
import { ensureHardenedAuthTables, getUserAuthPolicy, parseDeviceLabelFromRequest } from "@/lib/hardenedAuthDb";
import { generateSecret, generateURI, verifySync } from "otplib";


async function ensureSecurityTables(db: any) {
  try {
    await db.prepare(`ALTER TABLE vault_users ADD COLUMN two_factor_enabled INTEGER DEFAULT 0`).run();
  } catch {}
  try {
    await db.prepare(`ALTER TABLE vault_users ADD COLUMN two_factor_secret TEXT DEFAULT ''`).run();
  } catch {}
  try {
    await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_hash TEXT DEFAULT ''`).run();
  } catch {}
  try {
    await db.prepare(`ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_salt TEXT DEFAULT ''`).run();
  } catch {}
  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS user_passkeys (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        label TEXT NOT NULL,
        credential_id TEXT NOT NULL,
        transport TEXT DEFAULT 'usb/platform',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run();
  try {
    await db.prepare(`ALTER TABLE user_passkeys ADD COLUMN transport TEXT DEFAULT 'usb/platform'`).run();
  } catch {}

  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        device_label TEXT NOT NULL,
        location TEXT NOT NULL,
        ip_address TEXT,
        is_current INTEGER DEFAULT 0,
        last_active DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run();
}

function detectDevice(ua: string) {
  let os = "Linux PC";
  if (ua.includes("Windows")) os = "Windows PC";
  else if (ua.includes("Macintosh")) os = "macOS Device";
  else if (ua.includes("iPhone")) os = "iPhone iOS";
  else if (ua.includes("Android")) os = "Android Device";

  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("Chrome/")) browser = "Chromium / Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/")) browser = "Safari";

  return `${os} · ${browser}`;
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = getDb();
    await ensureSecurityTables(db);
    await ensureHardenedAuthTables(db);

    const ua = req.headers.get("user-agent") || "";
    const ip = req.headers.get("cf-connecting-ip") || "127.0.0.1";
    const city = req.headers.get("cf-ipcity") || "Local";
    const country = req.headers.get("cf-ipcountry") || "Enclave";
    const deviceLabel = detectDevice(ua);
    const location = `${city}, ${country}`;

    const existingCurr: any = await db
      .prepare(`SELECT id FROM user_sessions WHERE LOWER(user_id) = ? AND is_current = 1 LIMIT 1`)
      .bind(email)
      .first();

    if (!existingCurr) {
      await db
        .prepare(
          `INSERT INTO user_sessions (id, user_id, device_label, location, ip_address, is_current, last_active)
           VALUES (?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)`
        )
        .bind("sess_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12), email, deviceLabel, location, ip)
        .run();
    } else {
      await db
        .prepare(`UPDATE user_sessions SET device_label = ?, location = ?, last_active = CURRENT_TIMESTAMP WHERE id = ?`)
        .bind(deviceLabel, location, existingCurr.id)
        .run();
    }

    const [pkRes, sessRes, vuRow, authPolicy]: any[] = await Promise.all([
      db
        .prepare(
          `SELECT id, label, COALESCE(NULLIF(device_name, ''), label) as device_name, credential_id,
                  COALESCE(transport, 'usb/platform') as transport, created_at, last_used_at, COALESCE(revoked, 0) as revoked
           FROM user_passkeys
           WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0
           ORDER BY created_at DESC`
        )
        .bind(email)
        .all(),
      db
        .prepare(`SELECT id, device_label, location, ip_address, is_current, last_active FROM user_sessions WHERE LOWER(user_id) = ? ORDER BY is_current DESC, last_active DESC`)
        .bind(email)
        .all(),
      db
        .prepare(
          `SELECT COALESCE(two_factor_enabled, 0) as two_factor_enabled,
                  COALESCE(recovery_mnemonic_hash, '') as recovery_mnemonic_hash,
                  COALESCE(backup_email, '') as backup_email
           FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`
        )
        .bind(email)
        .first()
        .catch(() => null),
      getUserAuthPolicy(db, email),
    ]);

    return NextResponse.json({
      twoFactorEnabled: vuRow ? vuRow.two_factor_enabled === 1 : false,
      hasRecoveryMnemonic: Boolean(vuRow?.recovery_mnemonic_hash),
      backupEmail: String(vuRow?.backup_email || ""),
      plan: authPolicy.plan,
      ssoAllowed: authPolicy.ssoAllowed,
      ssoReason: authPolicy.ssoReason,
      passkeys: (pkRes?.results || []).map((p: any) => ({
        id: String(p.id),
        label: String(p.device_name || p.label),
        deviceName: String(p.device_name || p.label),
        credentialId: String(p.credential_id),
        transport: String(p.transport || "usb/platform"),
        createdAt: String(p.created_at),
        lastUsedAt: p.last_used_at ? String(p.last_used_at) : String(p.created_at),
        revoked: Number(p.revoked || 0) === 1,
      })),
      sessions: (sessRes?.results || []).map((s: any) => ({
        id: String(s.id),
        device: String(s.device_label),
        location: String(s.location),
        ip: String(s.ip_address || "127.0.0.1"),
        isCurrent: s.is_current === 1,
        time: s.is_current === 1 ? "Active now" : String(s.last_active),
      })),
    });
  } catch (err: any) {
    logger.error("[USER_SECURITY_GET_ERROR]", err);
    return NextResponse.json({ error: "Failed to load security metadata." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const email = session?.user?.email?.trim().toLowerCase();
    if (!email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const db = getDb();
    await ensureSecurityTables(db);
    await ensureHardenedAuthTables(db);

    if (body.action === "init_2fa") {
      const secret = generateSecret();
      const otpauthUrl = generateURI({
        issuer: "StealthRelay",
        label: email,
        secret,
      });

      const existingUser: any = await db
        .prepare(`SELECT user_id FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`)
        .bind(email)
        .first();
      if (!existingUser) {
        await db
          .prepare(`INSERT INTO vault_users (user_id, salt, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, two_factor_secret, two_factor_enabled) VALUES (?, '', '', '', '', '', ?, 0)`)
          .bind(email, secret)
          .run();
      } else {
        await db
          .prepare(`UPDATE vault_users SET two_factor_secret = ? WHERE LOWER(user_id) = ?`)
          .bind(secret, email)
          .run();
      }

      return NextResponse.json({ secret, otpauthUrl });
    }

    if (body.action === "verify_enable_2fa") {
      const token = String(body.code || "").replace(/\s+/g, "").trim();
      if (!/^\d{6}$/.test(token)) {
        return NextResponse.json({ error: "Enter the 6-digit code from your authenticator app." }, { status: 400 });
      }
      const userRow: any = await db
        .prepare(`SELECT two_factor_secret FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`)
        .bind(email)
        .first();
      const secret = String(userRow?.two_factor_secret || "");
      if (!secret) {
        return NextResponse.json({ error: "2FA setup expired. Click Enable 2FA to generate a new QR code." }, { status: 400 });
      }
      const verified = verifySync({ token, secret });
      if (!verified?.valid) {
        return NextResponse.json({ error: "Invalid authenticator code. Please check your app and try again." }, { status: 400 });
      }
      await db
        .prepare(`UPDATE vault_users SET two_factor_enabled = 1 WHERE LOWER(user_id) = ?`)
        .bind(email)
        .run();
      return NextResponse.json({ success: true, twoFactorEnabled: true });
    }

    if (body.action === "disable_2fa") {
      await db
        .prepare(`UPDATE vault_users SET two_factor_enabled = 0, two_factor_secret = '' WHERE LOWER(user_id) = ?`)
        .bind(email)
        .run();
      return NextResponse.json({ success: true, twoFactorEnabled: false });
    }

    if (body.action === "webauthn_challenge") {
      const challenge = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      return NextResponse.json({
        challenge,
        rpName: "StealthRelay",
        userId: email,
        userName: email,
      });
    }

    if (body.action === "add_passkey") {
      const deviceName = parseDeviceLabelFromRequest(req, body.deviceName || body.label || "Hardware Security Key");
      const credId = String(body.credentialId || "fido2_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16));
      const publicKey = String(body.publicKey || "");
      const transport = String(body.transport || "usb/platform").slice(0, 40);
      const pkId = "pk_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);

      await db
        .prepare(
          `INSERT INTO user_passkeys (id, user_id, label, device_name, credential_id, public_key, transport, last_used_at, revoked)
           VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, 0)`
        )
        .bind(pkId, email, deviceName, deviceName, credId, publicKey, transport)
        .run();

      const nowIso = new Date().toISOString();
      return NextResponse.json({
        success: true,
        passkey: {
          id: pkId,
          label: deviceName,
          deviceName,
          credentialId: credId,
          transport,
          createdAt: nowIso,
          lastUsedAt: nowIso,
          revoked: false,
        },
      });
    }

    if ((body.action === "remove_passkey" || body.action === "revoke_passkey") && body.passkeyId) {
      const cntRow: any = await db
        .prepare(`SELECT COUNT(*) as c FROM user_passkeys WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0`)
        .bind(email)
        .first();
      if (Number(cntRow?.c || 0) <= 1) {
        return NextResponse.json(
          { error: "Cannot revoke your last remaining passkey. Enroll a second device passkey first." },
          { status: 400 }
        );
      }
      await db
        .prepare(`UPDATE user_passkeys SET revoked = 1 WHERE id = ? AND LOWER(user_id) = ?`)
        .bind(String(body.passkeyId), email)
        .run();
      return NextResponse.json({ success: true });
    }

    if (body.action === "update_backup_email") {
      const backupEmail = String(body.backupEmail || "").trim().toLowerCase();
      if (!backupEmail || !backupEmail.includes("@")) {
        return NextResponse.json({ error: "Enter a valid backup email address." }, { status: 400 });
      }
      if (backupEmail === email) {
        return NextResponse.json({ error: "Backup email must be different from your primary login email." }, { status: 400 });
      }
      const existingUser: any = await db
        .prepare(`SELECT user_id FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`)
        .bind(email)
        .first();
      if (!existingUser) {
        await db
          .prepare(`INSERT INTO vault_users (user_id, salt, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, backup_email, backup_email_verified) VALUES (?, '', '', '', '', '', ?, 1)`)
          .bind(email, backupEmail)
          .run();
      } else {
        await db
          .prepare(`UPDATE vault_users SET backup_email = ?, backup_email_verified = 1 WHERE LOWER(user_id) = ?`)
          .bind(backupEmail, email)
          .run();
      }
      return NextResponse.json({ success: true, backupEmail });
    }

    if (body.action === "toggle_sso_preference") {
      const authPolicy = await getUserAuthPolicy(db, email);
      if (authPolicy.plan === "PRO" || authPolicy.plan === "ELITE") {
        return NextResponse.json(
          { error: `SSO is disabled for ${authPolicy.plan} accounts for Zero-Trace security.` },
          { status: 403 }
        );
      }
      const nextVal = body.allowSso ? 1 : 0;
      await db
        .prepare(`UPDATE vault_users SET sso_allowed_override = ? WHERE LOWER(user_id) = ?`)
        .bind(nextVal, email)
        .run();
      const updated = await getUserAuthPolicy(db, email);
      return NextResponse.json({ success: true, ssoAllowed: updated.ssoAllowed, ssoReason: updated.ssoReason });
    }

    if (body.action === "setup_recovery_mnemonic") {
      const recoveryHash = String(body.recoveryHash || "").trim();
      const recoverySalt = String(body.recoverySalt || "").trim();
      if (!/^[a-f0-9]{64}$/i.test(recoveryHash) || recoverySalt.length < 8) {
        return NextResponse.json({ error: "Invalid recovery phrase commitment." }, { status: 400 });
      }
      const existingUser: any = await db
        .prepare(`SELECT user_id FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`)
        .bind(email)
        .first();
      if (!existingUser) {
        await db
          .prepare(`INSERT INTO vault_users (user_id, salt, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, recovery_mnemonic_hash, recovery_mnemonic_salt) VALUES (?, '', '', '', '', '', ?, ?)`)
          .bind(email, recoveryHash, recoverySalt)
          .run();
      } else {
        await db
          .prepare(`UPDATE vault_users SET recovery_mnemonic_hash = ?, recovery_mnemonic_salt = ? WHERE LOWER(user_id) = ?`)
          .bind(recoveryHash, recoverySalt, email)
          .run();
      }
      return NextResponse.json({ success: true, hasRecoveryMnemonic: true });
    }

    if (body.action === "revoke_session" && body.sessionId) {
      await db
        .prepare(`DELETE FROM user_sessions WHERE id = ? AND LOWER(user_id) = ? AND is_current = 0`)
        .bind(String(body.sessionId), email)
        .run();
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unsupported security action." }, { status: 400 });
  } catch (err: any) {
    logger.error("[USER_SECURITY_POST_ERROR]", err);
    return NextResponse.json({ error: "Failed to execute security operation." }, { status: 500 });
  }
}
