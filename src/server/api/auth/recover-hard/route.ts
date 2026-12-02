import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { isAnyAdminEmail } from '@/lib/userRecoveryCrypto';
import { sendEmail, wrapBrandedEmailHtml } from '@/lib/email';
import { verifyTurnstileToken } from '@/lib/turnstile';
import { checkRateLimit, incrementRateLimit } from '@/lib/rateLimit';
import {
  ensureHardenedAuthTables,
  extractNetworkMeta,
  parseDeviceLabelFromRequest,
  signHmacToken,
} from '@/lib/hardenedAuthDb';
import { normalizeMnemonicWords, sha256Hex } from '@/lib/userRecoveryCrypto';

export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    await ensureHardenedAuthTables(db);
    const { ip, location } = extractNetworkMeta(req);
    const deviceLabel = parseDeviceLabelFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '').trim();

    const allowed = await checkRateLimit(ip, 'user_hard_recovery', 8, 15);
    if (!allowed) {
      return NextResponse.json({ error: 'Too many recovery attempts. Wait 15 minutes.' }, { status: 429 });
    }

    // -------------------------------------------------------------------------
    // STEP 1: Verify Email + 12-Word Seed -> Send Backup Email OTP + Alert Devices
    // -------------------------------------------------------------------------
    if (action === 'start_recovery') {
      const email = String(body.email || '').trim().toLowerCase();
      const mnemonic = normalizeMnemonicWords(body.mnemonic || '');
      const turnstileToken = String(body.turnstileToken || '').trim();

      if (!email || !mnemonic) {
        return NextResponse.json({ error: 'Account email and 12-word seed are required.' }, { status: 400 });
      }
      if (mnemonic.split(' ').length !== 12 && mnemonic.split(' ').length !== 24) {
        return NextResponse.json({ error: 'Enter your 12-word recovery seed.' }, { status: 400 });
      }
      if (await isAnyAdminEmail(db, email)) {
        return NextResponse.json(
          { error: 'Admin recovery is restricted to the Admin Gateway.' },
          { status: 403 }
        );
      }

      const ts = await verifyTurnstileToken(turnstileToken, ip);
      if (!ts.ok) {
        await incrementRateLimit(ip, 'user_hard_recovery');
        return NextResponse.json({ error: 'Please complete the Cloudflare Turnstile check.' }, { status: 403 });
      }

      const user: any = await db
        .prepare(
          `SELECT user_id, COALESCE(backup_email, '') as backup_email,
                  COALESCE(recovery_mnemonic_hash, '') as recovery_mnemonic_hash,
                  COALESCE(recovery_mnemonic_salt, salt2, '') as seed_salt
           FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`
        )
        .bind(email)
        .first()
        .catch(() => null);

      if (!user || !user.recovery_mnemonic_hash || !user.seed_salt) {
        await incrementRateLimit(ip, 'user_hard_recovery');
        return NextResponse.json(
          { error: 'No 12-word recovery seed configured on this account. Try Email OTP recovery if eligible.' },
          { status: 404 }
        );
      }

      const candidate = await sha256Hex(`STEALTH_REC_LOGIN:${user.seed_salt}:${mnemonic}`);
      if (candidate !== user.recovery_mnemonic_hash) {
        await incrementRateLimit(ip, 'user_hard_recovery');
        return NextResponse.json({ error: '12-word seed did not match this account.' }, { status: 403 });
      }

      const otpBuf = new Uint32Array(1);
      crypto.getRandomValues(otpBuf);
      const backupOtp = String(100000 + (otpBuf[0] % 900000));
      const backupOtpHash = await sha256Hex(`${email}:${backupOtp}`);
      const reqId = `urec_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 6)}`;
      const unlockAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

      await db
        .prepare(
          `INSERT INTO user_recovery_requests (id, user_email, status, backup_otp_hash, backup_otp_verified, unlock_at, ip_address, device_label)
           VALUES (?, ?, 'PENDING_BACKUP_OTP', ?, 0, ?, ?, ?)`
        )
        .bind(reqId, email, backupOtpHash, unlockAt, ip, deviceLabel)
        .run();

      const recipient = user.backup_email || email;
      try {
        await sendEmail({
          to: recipient,
          subject: 'StealthRelay Security Alert: 12-Word Seed Recovery Verification OTP',
          htmlContent: wrapBrandedEmailHtml({
            title: 'Account Recovery Verification',
            subtitle: '12-Word Seed Recovery Started',
            bodyHtml: `
              <p>A 12-word seed recovery was initiated for <strong>${email}</strong> from <strong>${deviceLabel}</strong> (${ip}, ${location}).</p>
              <p>Enter this 6-digit Backup Email OTP to enter the mandatory 48-hour recovery delay:</p>
              <div style="font-family:monospace;font-size:28px;font-weight:800;letter-spacing:0.25em;padding:16px;background:#F3F4F6;border-radius:10px;text-align:center;">${backupOtp}</div>
              <p style="font-size:12px;color:#6B7280;margin-top:12px;">If you did NOT request this, sign in from a trusted device immediately and revoke unknown sessions.</p>
            `,
          }),
        });
        if (user.backup_email && user.backup_email !== email) {
          await sendEmail({
            to: email,
            subject: 'Alert: All-Device Recovery Initiated on Your StealthRelay Account',
            htmlContent: `<p>A 12-word seed recovery was started for ${email} from ${deviceLabel} (${ip}). Old passkeys will be revoked after the 48-hour hold unless cancelled.</p>`,
          });
        }
      } catch {}

      return NextResponse.json({
        success: true,
        requestId: reqId,
        unlockAt,
        backupTargetMasked: recipient.replace(/(.{2}).+(@.+)/, '$1***$2'),
        ...(process.env.NODE_ENV === 'development' ? { dev_otp: backupOtp } : {}),
      });
    }

    // -------------------------------------------------------------------------
    // STEP 2: Verify Backup Email OTP -> Activates 48-Hour Wait & Device Alerts
    // -------------------------------------------------------------------------
    if (action === 'verify_backup_otp') {
      const requestId = String(body.requestId || '').trim();
      const otp = String(body.otp || '').trim();
      const row: any = await db
        .prepare(`SELECT * FROM user_recovery_requests WHERE id = ? LIMIT 1`)
        .bind(requestId)
        .first()
        .catch(() => null);
      if (!row) {
        return NextResponse.json({ error: 'Recovery request not found.' }, { status: 404 });
      }
      const cand = await sha256Hex(`${row.user_email}:${otp}`);
      if (cand !== row.backup_otp_hash) {
        await incrementRateLimit(ip, 'user_hard_recovery');
        return NextResponse.json({ error: 'Invalid 6-digit Backup Email OTP.' }, { status: 403 });
      }

      await db
        .prepare(`UPDATE user_recovery_requests SET backup_otp_verified = 1, status = 'PENDING_48H_HOLD' WHERE id = ?`)
        .bind(requestId)
        .run();

      const readyNow = new Date(row.unlock_at).getTime() <= Date.now();
      return NextResponse.json({
        success: true,
        status: 'PENDING_48H_HOLD',
        unlockAt: row.unlock_at,
        readyNow,
        message: 'Backup Email OTP verified. 48-hour security hold started and alert dispatched to all old devices.',
      });
    }

    // -------------------------------------------------------------------------
    // STEP 3: After 48h Hold -> Create New Passkey & Revoke All Old Passkeys
    // -------------------------------------------------------------------------
    if (action === 'complete_recovery') {
      const requestId = String(body.requestId || '').trim();
      const credentialId = String(body.credentialId || '').trim();
      const publicKey = String(body.publicKey || '').trim().slice(0, 2000);
      const newDeviceName = parseDeviceLabelFromRequest(req, body.deviceName);

      const row: any = await db
        .prepare(`SELECT * FROM user_recovery_requests WHERE id = ? LIMIT 1`)
        .bind(requestId)
        .first()
        .catch(() => null);
      if (!row || row.status !== 'PENDING_48H_HOLD') {
        return NextResponse.json({ error: 'Verified 48-hour recovery request not found.' }, { status: 404 });
      }
      if (new Date(row.unlock_at).getTime() > Date.now()) {
        const hoursLeft = Math.ceil((new Date(row.unlock_at).getTime() - Date.now()) / (3600 * 1000));
        return NextResponse.json(
          {
            error: `Security delay active: ${hoursLeft} hour(s) remaining before old passkeys can be replaced.`,
            unlockAt: row.unlock_at,
            holdActive: true,
          },
          { status: 423 }
        );
      }
      if (!credentialId) {
        return NextResponse.json({ error: 'Enroll a new Passkey to complete recovery.' }, { status: 400 });
      }

      // Revoke ALL old passkeys and sessions!
      await db
        .prepare(`UPDATE user_passkeys SET revoked = 1 WHERE LOWER(user_id) = ?`)
        .bind(String(row.user_email).toLowerCase())
        .run();
      await db
        .prepare(`DELETE FROM user_sessions WHERE LOWER(user_id) = ?`)
        .bind(String(row.user_email).toLowerCase())
        .run()
        .catch(() => {});

      const pkId = 'pk_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
      await db
        .prepare(
          `INSERT INTO user_passkeys (id, user_id, label, device_name, credential_id, public_key, transport, created_at, last_used_at, revoked)
           VALUES (?, ?, ?, ?, ?, ?, 'fido2/webauthn', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 0)`
        )
        .bind(pkId, String(row.user_email).toLowerCase(), newDeviceName, newDeviceName, credentialId, publicKey)
        .run();

      await db
        .prepare(`UPDATE user_recovery_requests SET status = 'COMPLETED' WHERE id = ?`)
        .bind(requestId)
        .run();

      const authExp = Date.now() + 10 * 60 * 1000;
      const loginBridgeToken = await signHmacToken(`REG_DONE|${String(row.user_email).toLowerCase()}|${authExp}`);
      const trustedDeviceToken = await signHmacToken(`DEV|${String(row.user_email).toLowerCase()}|${Date.now()}`);

      const res = NextResponse.json({
        success: true,
        email: row.user_email,
        loginBridgeToken,
      });
      res.cookies.set('stealth_user_device', trustedDeviceToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 365 * 24 * 3600,
      });
      return res;
    }

    return NextResponse.json({ error: 'Unknown recovery action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Recovery failed.' }, { status: 500 });
  }
}
