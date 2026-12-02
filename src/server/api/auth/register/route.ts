import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import { isAnyAdminEmail } from '@/lib/userRecoveryCrypto';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { checkRateLimit, incrementRateLimit } from '@/lib/rateLimit';
import {
  ensureHardenedAuthTables,
  extractNetworkMeta,
  parseDeviceLabelFromRequest,
  signHmacToken,
  verifyHmacToken,
} from '@/lib/hardenedAuthDb';
import { generate12WordRecoverySeed, normalizeMnemonicWords, sha256Hex } from '@/lib/userRecoveryCrypto';

const REG_COOKIE = 'stealth_reg_ctx';

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    await ensureHardenedAuthTables(db);
    const url = new URL(req.url);
    const enrollToken = url.searchParams.get('enrollToken')?.trim();

    if (enrollToken) {
      const row: any = await db
        .prepare(
          `SELECT token, user_email, device_hint, completed, expires_at
           FROM user_enroll_sessions WHERE token = ? LIMIT 1`
        )
        .bind(enrollToken)
        .first()
        .catch(() => null);
      if (!row || new Date(row.expires_at) < new Date()) {
        return NextResponse.json({ valid: false, error: 'Device enrollment link expired or invalid.' }, { status: 404 });
      }
      const pkCountRow: any = await db
        .prepare(`SELECT COUNT(*) as c FROM user_passkeys WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0`)
        .bind(String(row.user_email).toLowerCase())
        .first()
        .catch(() => ({ c: 0 }));
      return NextResponse.json({
        valid: true,
        email: row.user_email,
        deviceHint: row.device_hint,
        completed: Boolean(row.completed === 1),
        passkeyCount: Number(pkCountRow?.c || 0),
      });
    }

    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(REG_COOKIE)?.value;
    const verifiedPayload = await verifyHmacToken(rawCookie, 'REG|');
    if (!verifiedPayload) {
      return NextResponse.json({ active: false, passkeyCount: 0 });
    }
    const [, email, , , , expStr] = verifiedPayload.split('|');
    if (Date.now() > Number(expStr)) {
      return NextResponse.json({ active: false, passkeyCount: 0 });
    }
    const pkCountRow: any = await db
      .prepare(`SELECT COUNT(*) as c, id FROM user_passkeys WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0`)
      .bind(email.toLowerCase())
      .first()
      .catch(() => ({ c: 0 }));
    return NextResponse.json({
      active: true,
      email,
      passkeyCount: Number(pkCountRow?.c || 0),
    });
  } catch {
    return NextResponse.json({ active: false, passkeyCount: 0 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    await ensureHardenedAuthTables(db);
    const body = await req.json().catch(() => ({}));
    const step = String(body.step || '').trim();
    const { ip } = extractNetworkMeta(req);

    // -------------------------------------------------------------------------
    // STEP 1: Identity (Email + Turnstile — email is identifier only, not a secret)
    // -------------------------------------------------------------------------
    if (step === 'start') {
      const email = String(body.email || '').trim().toLowerCase();
      const turnstileToken = String(body.turnstileToken || '').trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
      }
      const allowed = await checkRateLimit(ip, 'user_register_start', 10, 15);
      if (!allowed) {
        return NextResponse.json({ error: 'Too many signup attempts. Wait 15 minutes.' }, { status: 429 });
      }
      await incrementRateLimit(ip, 'user_register_start');

      if (await isAnyAdminEmail(db, email)) {
        return NextResponse.json(
          {
            error: 'Admin & SuperAdmin accounts cannot register publicly. Admin access is invite-only.',
            isAdminAccount: true,
          },
          { status: 403 }
        );
      }

      const ts = await verifyTurnstileToken(turnstileToken, ip);
      if (!ts.ok) {
        return NextResponse.json({ error: 'Turnstile check failed. Please verify and retry.' }, { status: 403 });
      }

      const existingCompleted: any = await db
        .prepare(
          `SELECT vu.user_id, COALESCE(vu.signup_completed, 1) as signup_completed,
                  (SELECT COUNT(*) FROM user_passkeys up WHERE LOWER(up.user_id) = LOWER(vu.user_id) AND COALESCE(up.revoked, 0) = 0) as pk_cnt
           FROM vault_users vu WHERE LOWER(vu.user_id) = ? LIMIT 1`
        )
        .bind(email)
        .first()
        .catch(() => null);

      if (existingCompleted && Number(existingCompleted.signup_completed) === 1 && Number(existingCompleted.pk_cnt || 0) >= 2) {
        return NextResponse.json(
          {
            error: 'An account with this email already exists with enrolled passkeys. Please sign in at /login.',
            alreadyRegistered: true,
          },
          { status: 409 }
        );
      }

      if (!existingCompleted) {
        await db
          .prepare(
            `INSERT INTO vault_users (user_id, salt, password_hash, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, signup_completed)
             VALUES (?, 'webauthn_only', 'passwordless_hard', '', '', '', '', 0)`
          )
          .bind(email)
          .run();
        await db
          .prepare(
            `INSERT OR IGNORE INTO user_subscriptions (user_id, plan, status, current_period_end, created_at)
             VALUES (?, 'FREE', 'ACTIVE', NULL, CURRENT_TIMESTAMP)`
          )
          .bind(email)
          .run();
      }

      // Generate fresh 12-word BIP39 seed ONCE and bind HMAC digest + 2 random word checks in cookie
      const mnemonic = generate12WordRecoverySeed();
      const words = mnemonic.split(' ');
      const idx1 = 3; // 1-based position 4
      const idx2 = 8; // 1-based position 9
      const seedSalt = crypto.randomUUID().replace(/-/g, '').slice(0, 24);
      const seedHash = await sha256Hex(`STEALTH_REC_LOGIN:${seedSalt}:${normalizeMnemonicWords(mnemonic)}`);
      const wordConfirmHash = await sha256Hex(`${seedSalt}:${idx1}:${words[idx1]}:${idx2}:${words[idx2]}`);
      const exp = Date.now() + 45 * 60 * 1000;
      const regCookieVal = await signHmacToken(`REG|${email}|${seedSalt}|${seedHash}|${wordConfirmHash}|${exp}`);

      const res = NextResponse.json({
        success: true,
        email,
        mnemonicOnce: mnemonic,
        challengePositions: [idx1 + 1, idx2 + 1],
      });
      res.cookies.set(REG_COOKIE, regCookieVal, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 2700,
      });
      return res;
    }

    // -------------------------------------------------------------------------
    // STEP 2 & 3B: Enroll Passkey #1 or Passkey #2 (also supports phone enrollToken)
    // -------------------------------------------------------------------------
    if (step === 'add_passkey') {
      const enrollToken = String(body.enrollToken || '').trim();
      let targetEmail = '';

      if (enrollToken) {
        const sess: any = await db
          .prepare(`SELECT user_email, expires_at FROM user_enroll_sessions WHERE token = ? LIMIT 1`)
          .bind(enrollToken)
          .first()
          .catch(() => null);
        if (!sess || new Date(sess.expires_at) < new Date()) {
          return NextResponse.json({ error: 'Device enrollment link expired or invalid.' }, { status: 403 });
        }
        targetEmail = String(sess.user_email).toLowerCase();
      } else {
        const cookieStore = await cookies();
        const verified = await verifyHmacToken(cookieStore.get(REG_COOKIE)?.value, 'REG|');
        if (!verified) {
          return NextResponse.json({ error: 'Signup session expired. Restart Step 1.' }, { status: 401 });
        }
        const [, email, , , , expStr] = verified.split('|');
        if (Date.now() > Number(expStr)) {
          return NextResponse.json({ error: 'Signup session expired. Restart Step 1.' }, { status: 401 });
        }
        targetEmail = email.toLowerCase();
      }

      const credentialId = String(body.credentialId || '').trim();
      const publicKey = String(body.publicKey || '').trim().slice(0, 2000);
      const deviceName = parseDeviceLabelFromRequest(req, body.deviceName);
      const transport = String(body.transport || 'fido2/webauthn').slice(0, 48);

      if (!credentialId || credentialId.length < 8) {
        return NextResponse.json({ error: 'Valid WebAuthn passkey credential is required.' }, { status: 400 });
      }

      const existingCred: any = await db
        .prepare(`SELECT id FROM user_passkeys WHERE LOWER(user_id) = ? AND credential_id = ? AND COALESCE(revoked, 0) = 0 LIMIT 1`)
        .bind(targetEmail, credentialId)
        .first()
        .catch(() => null);

      if (existingCred) {
        return NextResponse.json(
          { error: 'Please enroll a DIFFERENT device or hardware key for your second passkey.' },
          { status: 409 }
        );
      }

      const pkId = 'pk_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
      await db
        .prepare(
          `INSERT INTO user_passkeys (id, user_id, label, device_name, credential_id, public_key, transport, created_at, last_used_at, revoked)
           VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)`
        )
        .bind(pkId, targetEmail, deviceName, deviceName, credentialId, publicKey, transport)
        .run();

      if (enrollToken) {
        await db.prepare(`UPDATE user_enroll_sessions SET completed = 1 WHERE token = ?`).bind(enrollToken).run();
      }

      const pkCountRow: any = await db
        .prepare(`SELECT COUNT(*) as c FROM user_passkeys WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0`)
        .bind(targetEmail)
        .first();

      return NextResponse.json({
        success: true,
        passkeyId: pkId,
        deviceName,
        passkeyCount: Number(pkCountRow?.c || 1),
      });
    }

    // -------------------------------------------------------------------------
    // STEP 3 Helper: Generate Cross-Device Mobile / Second-Device Passkey Link
    // -------------------------------------------------------------------------
    if (step === 'create_enroll_link') {
      const cookieStore = await cookies();
      const verified = await verifyHmacToken(cookieStore.get(REG_COOKIE)?.value, 'REG|');
      if (!verified) {
        return NextResponse.json({ error: 'Signup session expired.' }, { status: 401 });
      }
      const [, email] = verified.split('|');
      const token = 'enr_' + crypto.randomUUID().replace(/-/g, '');
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
      await db
        .prepare(
          `INSERT INTO user_enroll_sessions (token, user_email, device_hint, completed, expires_at)
           VALUES (?, ?, 'Phone / Hardware Key #2', 0, ?)`
        )
        .bind(token, email.toLowerCase(), expiresAt)
        .run();
      return NextResponse.json({ success: true, enrollToken: token, expiresAt });
    }

    // -------------------------------------------------------------------------
    // STEP 3 Finalize: Confirm 2 Seed Words + Backup Email + >= 2 Passkeys Required
    // -------------------------------------------------------------------------
    if (step === 'complete') {
      const cookieStore = await cookies();
      const verified = await verifyHmacToken(cookieStore.get(REG_COOKIE)?.value, 'REG|');
      if (!verified) {
        return NextResponse.json({ error: 'Signup session expired. Restart Step 1.' }, { status: 401 });
      }
      const [, email, seedSalt, seedHash, wordConfirmHash, expStr] = verified.split('|');
      if (Date.now() > Number(expStr)) {
        return NextResponse.json({ error: 'Signup session expired. Restart Step 1.' }, { status: 401 });
      }

      const backupEmail = String(body.backupEmail || '').trim().toLowerCase();
      const word1 = String(body.word1 || '').trim().toLowerCase();
      const word2 = String(body.word2 || '').trim().toLowerCase();
      if (!backupEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(backupEmail) || backupEmail === email) {
        return NextResponse.json(
          { error: 'Provide a valid Backup Email different from your primary email for recovery & new-device alerts.' },
          { status: 400 }
        );
      }

      const candidateConfirm = await sha256Hex(`${seedSalt}:3:${word1}:8:${word2}`);
      if (candidateConfirm !== wordConfirmHash) {
        return NextResponse.json(
          { error: 'Seed confirmation words did not match Word #4 and Word #9 of your 12-word seed.' },
          { status: 403 }
        );
      }

      const pkCountRow: any = await db
        .prepare(`SELECT COUNT(*) as c FROM user_passkeys WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0`)
        .bind(email.toLowerCase())
        .first()
        .catch(() => ({ c: 0 }));

      if (Number(pkCountRow?.c || 0) < 2) {
        return NextResponse.json(
          {
            error: 'Must enroll at least 2 passkeys (e.g. Laptop + Phone or Laptop + Hardware Key) to finish signup.',
            passkeyCount: Number(pkCountRow?.c || 0),
          },
          { status: 400 }
        );
      }

      await db
        .prepare(
          `UPDATE vault_users
           SET backup_email = ?,
               backup_email_verified = 1,
               recovery_mnemonic_hash = ?,
               recovery_mnemonic_salt = ?,
               signup_completed = 1
           WHERE LOWER(user_id) = ?`
        )
        .bind(backupEmail, seedHash, seedSalt, email.toLowerCase())
        .run();

      const authExp = Date.now() + 10 * 60 * 1000;
      const loginBridgeToken = await signHmacToken(`REG_DONE|${email}|${authExp}`);
      const trustedDeviceToken = await signHmacToken(`DEV|${email}|${Date.now()}`);

      const res = NextResponse.json({
        success: true,
        email,
        loginBridgeToken,
      });
      res.cookies.set(REG_COOKIE, '', { path: '/', maxAge: 0 });
      res.cookies.set('stealth_user_device', trustedDeviceToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 365 * 24 * 3600,
      });
      return res;
    }

    return NextResponse.json({ error: 'Unknown registration step.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Registration failed.' }, { status: 500 });
  }
}
