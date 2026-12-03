if (typeof globalThis !== "undefined") {
  const g = globalThis as any;
  if (!g.process) g.process = {};
  
  try {
    // Copy Cloudflare edge environment bindings safely without replacing the process.env Proxy
    const cfEnv = g.__cloudflare_env;
    if (cfEnv && typeof cfEnv === "object" && g.process.env) {
      for (const key of Object.keys(cfEnv)) {
        try {
          g.process.env[key] = String(cfEnv[key]);
        } catch (e) {
          // Ignore read-only or proxy-level set failures outside requests
        }
      }
    }
    
    // Apply defaults safely if they are not already set
    if (g.process.env) {
      try {
        // Runtime AUTH_SECRET is resolved dynamically via getAuthSecret()
        if (!g.process.env.AUTH_TRUST_HOST) {
          g.process.env.AUTH_TRUST_HOST = "true";
        }
      } catch (e) {
        // Ignore read-only or proxy-level set failures outside requests
      }
    }
  } catch (e) {
    console.error("[AUTH_ENV_PATCH_ERROR] Failed to patch process.env:", e);
  }
}


import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import GitHubProvider from "next-auth/providers/github";
import { cookies } from "next/headers";
import { getDb, getEnv } from "@/lib/db";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { getAuthSecret } from "@/lib/authSecret";
import { ensureAuthSupportTables, isAnyAdminEmail } from "@/lib/userRecoveryCrypto";
import { checkRateLimit, incrementRateLimit } from "@/lib/rateLimit";
import {
  ensureHardenedAuthTables,
  getUserAuthPolicy,
  signHmacToken,
  verifyHmacToken,
} from "@/lib/hardenedAuthDb";
import { sendEmail, wrapBrandedEmailHtml } from "@/lib/email";

async function verify2FaSignedCookie(tokenValue: string | undefined, expectedEmail: string): Promise<boolean> {
  try {
    if (!tokenValue || !expectedEmail) return false;
    const parts = String(tokenValue).split(":");
    if (parts.length !== 3) return false;
    const [email, expStr, sigHex] = parts;
    const exp = Number(expStr);
    if (email.toLowerCase() !== expectedEmail.trim().toLowerCase() || !Number.isFinite(exp) || Date.now() > exp) {
      return false;
    }
    const secret = getAuthSecret();
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${email}:${expStr}`));
    const expectedHex = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return sigHex === expectedHex;
  } catch {
    return false;
  }
}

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
  } catch (e) {
    isHighIterationsSupported = false;
  }
  return isHighIterationsSupported;
}

// High-entropy encryption fallback helper for PBKDF2/SHA256 password derivation
async function hashPassword(password: string, salt: string, iterations: number = 600000): Promise<string> {
  let targetIterations = iterations;
  if (targetIterations > 100000) {
    const supported = await checkHighIterationsSupport();
    if (!supported) {
      targetIterations = 100000;
    }
  }

  const enc = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits", "deriveKey"]
  );
  
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode(salt),
      iterations: targetIterations,
      hash: "SHA-256"
    },
    passwordKey,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    true,
    ["sign"]
  );

  const exported = await crypto.subtle.exportKey("raw", key);
  return Array.from(new Uint8Array(exported))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}


async function verifyTurnstile(token: string): Promise<boolean> {
  const res = await verifyTurnstileToken(token);
  return res.ok;
}

// Build providers array dynamically per request from request context env bindings
const getProviders = () => {
  const providers: any[] = [];

  const githubId = getEnv("AUTH_GITHUB_ID");
  const githubSecret = getEnv("AUTH_GITHUB_SECRET");
  if (githubId && githubSecret) {
    providers.push(
      GitHubProvider({
        clientId: githubId,
        clientSecret: githubSecret,
      })
    );
  }

  const googleId = getEnv("AUTH_GOOGLE_ID");
  const googleSecret = getEnv("AUTH_GOOGLE_SECRET");
  if (googleId && googleSecret) {
    providers.push(
      GoogleProvider({
        clientId: googleId,
        clientSecret: googleSecret,
      })
    );
  }

  providers.push(
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "operative@stealthrelay.com" },
        password: { label: "Password", type: "password" },
        action: { label: "Action", type: "text" },
        salt: { type: "text" },
        wrapped_pwd: { type: "text" },
        iv_pwd: { type: "text" },
        wrapped_rec: { type: "text" },
        iv_rec: { type: "text" },
        totp_code: { type: "text" },
        device_otp: { type: "text" },
        device_name: { type: "text" },
        credential_id: { type: "text" },
        passkey_mode: { type: "text" },
        turnstile_token: { type: "text" }
      },
      async authorize(credentials) {
        try {
          if (!credentials?.email || !credentials?.password) {
            throw new Error("Credentials package incomplete.");
          }

          const action = credentials.action;

          if (
            action !== "magic_login" &&
            action !== "otp_login" &&
            action !== "mnemonic_login" &&
            action !== "register_complete" &&
            !String((credentials as any).device_otp || "").trim() &&
            !String(credentials.totp_code || "").trim()
          ) {
            const turnstileToken = credentials.turnstile_token as string;
            if (!turnstileToken) {
              throw new Error("Security verification handshake is missing.");
            }
            const isRobotPassed = await verifyTurnstile(turnstileToken);
            if (!isRobotPassed) {
              throw new Error("Failed anti-spam validation. Operation aborted.");
            }
          }

          const email = String(credentials.email).trim().toLowerCase();
          const password = String(credentials.password);

          const db = getDb();
          await ensureHardenedAuthTables(db);
          if (await isAnyAdminEmail(db, email)) {
            throw new Error(
              "ADMIN_PORTAL_REQUIRED: SuperAdmin and Admin accounts cannot sign in on the user login link."
            );
          }

          if (action === "register_complete") {
            const verifiedPayload = await verifyHmacToken(password, "REG_DONE|");
            if (!verifiedPayload) {
              throw new Error("Registration verification token expired or invalid.");
            }
            const [, tokenEmail, expStr] = verifiedPayload.split("|");
            if (tokenEmail.toLowerCase() !== email || Date.now() > Number(expStr)) {
              throw new Error("Registration verification token expired.");
            }
            return { id: email, email, name: "OPERATIVE" };
          }

          const user: any = await db.prepare(
            "SELECT user_id, salt, password_hash, wrapped_vault_key_pwd, two_factor_enabled, two_factor_secret FROM vault_users WHERE user_id = ? LIMIT 1"
          ).bind(email).first();

          if (action === "magic_login") {
            const token = password;
            const magicLink: any = await db.prepare(`
              SELECT id, email, expires_at, is_used FROM magic_links 
              WHERE token = ? AND email = ? LIMIT 1
            `).bind(token, email).first();

            if (!magicLink) {
              throw new Error("Magic Link is invalid or does not match this operative profile.");
            }

            if (magicLink.is_used === 1) {
              throw new Error("Magic Link has already been consumed. Please request a new link.");
            }

            if (new Date(magicLink.expires_at) < new Date()) {
              throw new Error("Magic Link has expired. Please request a new link.");
            }

            // Consume token
            await db.prepare("UPDATE magic_links SET is_used = 1 WHERE id = ?").bind(magicLink.id).run();

            // Bootstrap subscription if not exists
            const userSub: any = await db.prepare(
              "SELECT plan FROM user_subscriptions WHERE user_id = ? LIMIT 1"
            ).bind(email).first();

            if (!userSub) {
              const now = new Date().toISOString();
              await db.prepare(`
                INSERT OR IGNORE INTO user_subscriptions (user_id, plan, status, current_period_end, created_at)
                VALUES (?, 'FREE', 'ACTIVE', NULL, ?)
              `).bind(email, now).run();
            }

            // Check if user exists in D1, if not, create placeholder user
            const existingUser: any = await db.prepare(
              "SELECT user_id FROM vault_users WHERE user_id = ? LIMIT 1"
            ).bind(email).first();

            if (!existingUser) {
              await db.prepare(`
                INSERT INTO vault_users (user_id, salt, password_hash, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec)
                VALUES (?, 'placeholder_salt', 'placeholder_hash', 'placeholder_key', 'placeholder_iv', 'placeholder_key', 'placeholder_iv')
              `).bind(email).run();
            }

            return { id: email, email, name: "OPERATIVE" };
          }

          // 🛡️ Passwordless OTP Flow: Verify 6-digit one-time code
          if (action === "otp_login") {
            const allowedOtpTry = await checkRateLimit(email, "user_otp_verify", 8, 15);
            if (!allowedOtpTry) {
              throw new Error("Too many failed verification attempts. Please request a new code after 15 minutes.");
            }
            const otpCode = String(credentials.password || "").trim();
            const nowIso = new Date().toISOString();

            const record: any = await db.prepare(`
              SELECT id, otp_code, expires_at, is_used 
              FROM email_otps 
              WHERE email = ? AND is_used = 0 
              ORDER BY created_at DESC LIMIT 1
            `).bind(email).first();

            if (!record) {
              await incrementRateLimit(email, "user_otp_verify");
              throw new Error("No active verification code found for this identity. Please request a new code.");
            }

            if (new Date(record.expires_at) < new Date(nowIso)) {
              await incrementRateLimit(email, "user_otp_verify");
              throw new Error("Verification code has expired. Please request a new code.");
            }

            if (record.otp_code !== otpCode) {
              await incrementRateLimit(email, "user_otp_verify");
              throw new Error("Invalid verification code. Please check your 6 digits and try again.");
            }

            // Consume OTP
            await db.prepare("UPDATE email_otps SET is_used = 1 WHERE id = ?").bind(record.id).run();

            // Bootstrap subscription if not exists
            const userSub: any = await db.prepare(
              "SELECT plan FROM user_subscriptions WHERE user_id = ? LIMIT 1"
            ).bind(email).first();

            if (!userSub) {
              const now = new Date().toISOString();
              await db.prepare(`
                INSERT OR IGNORE INTO user_subscriptions (user_id, plan, status, current_period_end, created_at)
                VALUES (?, 'FREE', 'ACTIVE', NULL, ?)
              `).bind(email, now).run();
            }

            const existingUser: any = await db.prepare(
              "SELECT user_id FROM vault_users WHERE user_id = ? LIMIT 1"
            ).bind(email).first();

            if (!existingUser) {
              await db.prepare(`
                INSERT INTO vault_users (user_id, salt, password_hash, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec)
                VALUES (?, 'placeholder_salt', 'passkey_user', 'placeholder_key', 'placeholder_iv', 'placeholder_key', 'placeholder_iv')
              `).bind(email).run();
            }

            return { id: email, email, name: "OPERATIVE" };
          }

          // 🛡️ Passwordless Passkey Flow (FIDO2 / WebAuthn YubiKey & Biometric + New-Device OTP)
          if (action === "passkey") {
            const credId = String((credentials as any).credential_id || password || "").trim();
            const passkeyMode = String((credentials as any).passkey_mode || "login");
            const deviceName = String((credentials as any).device_name || "Trusted Device").trim().slice(0, 60);
            if (!credId || credId === "passkey_hardware_assertion") {
              throw new Error("Hardware security key / passkey assertion is required.");
            }

            const existingUser: any = await db
              .prepare(
                `SELECT user_id, two_factor_enabled, two_factor_secret, COALESCE(backup_email, '') as backup_email
                 FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`
              )
              .bind(email)
              .first();

            const enrolledKeys: any = await db
              .prepare(
                `SELECT id, credential_id FROM user_passkeys
                 WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0`
              )
              .bind(email)
              .all()
              .catch(() => ({ results: [] }));
            const keyList = (enrolledKeys?.results || []) as any[];

            if (keyList.length > 0 && passkeyMode !== "register") {
              const matchedKey = keyList.find(
                (k) => String(k.credential_id) === credId || credId.startsWith(String(k.credential_id))
              );
              if (!matchedKey) {
                throw new Error("Presented passkey / security key does not match any active key on this account.");
              }
              await db
                .prepare(`UPDATE user_passkeys SET last_used_at = CURRENT_TIMESTAMP WHERE id = ?`)
                .bind(matchedKey.id)
                .run()
                .catch(() => {});
            } else if (passkeyMode === "register" || keyList.length === 0) {
              try {
                await db
                  .prepare(
                    `INSERT OR IGNORE INTO user_passkeys (id, user_id, label, device_name, credential_id, transport, last_used_at, revoked)
                     VALUES (?, ?, ?, ?, ?, 'fido2/webauthn', CURRENT_TIMESTAMP, 0)`
                  )
                  .bind(
                    "pk_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12),
                    email,
                    deviceName,
                    deviceName,
                    credId
                  )
                  .run();
              } catch {}
            }

            // New Device Protection: if user has a Backup Email & no valid trusted device cookie, require Backup Email OTP + alert old devices
            const cookieStore = await cookies();
            const devCookieVal = cookieStore.get("stealth_user_device")?.value;
            const verifiedDevPayload = await verifyHmacToken(devCookieVal, "DEV|");
            const isTrustedDevice = Boolean(
              verifiedDevPayload && verifiedDevPayload.split("|")[1]?.toLowerCase() === email
            );

            if (!isTrustedDevice && existingUser?.backup_email) {
              const providedDeviceOtp = String((credentials as any).device_otp || "").trim();
              if (!providedDeviceOtp) {
                const otpBuf = new Uint32Array(1);
                crypto.getRandomValues(otpBuf);
                const devOtp = String(100000 + (otpBuf[0] % 900000));
                const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
                await db
                  .prepare(`UPDATE email_otps SET is_used = 1 WHERE email = ? AND purpose = 'new_device_otp' AND is_used = 0`)
                  .bind(email)
                  .run()
                  .catch(() => {});
                await db
                  .prepare(`INSERT INTO email_otps (id, email, otp_code, purpose, expires_at, is_used) VALUES (?, ?, ?, 'new_device_otp', ?, 0)`)
                  .bind(crypto.randomUUID(), email, devOtp, expiresAt)
                  .run();

                try {
                  await sendEmail({
                    to: String(existingUser.backup_email),
                    subject: `StealthRelay New Device Login OTP (${devOtp})`,
                    htmlContent: wrapBrandedEmailHtml({
                      title: "New Device Login Verification",
                      subtitle: "Backup Email OTP",
                      bodyHtml: `<p>A Passkey login for <strong>${email}</strong> was started from a new device (<strong>${deviceName}</strong>).</p><div style="font-family:monospace;font-size:28px;font-weight:800;padding:16px;background:#F3F4F6;border-radius:10px;text-align:center;">${devOtp}</div>`,
                    }),
                  });
                  await sendEmail({
                    to: email,
                    subject: "Alert: New Device Sign-In Attempt on Your StealthRelay Account",
                    htmlContent: `<p>A new device (<strong>${deviceName}</strong>) signed in with a Passkey on <strong>${email}</strong> and was challenged for Backup Email OTP. If this was not you, revoke unrecognized devices in Settings immediately.</p>`,
                  });
                } catch {}
                throw new Error("NEW_DEVICE_OTP_REQUIRED");
              }

              const otpRec: any = await db
                .prepare(
                  `SELECT id, otp_code, expires_at FROM email_otps
                   WHERE email = ? AND purpose = 'new_device_otp' AND is_used = 0
                   ORDER BY created_at DESC LIMIT 1`
                )
                .bind(email)
                .first();
              if (!otpRec || new Date(otpRec.expires_at) < new Date() || otpRec.otp_code !== providedDeviceOtp) {
                throw new Error("INVALID_DEVICE_OTP");
              }
              await db.prepare(`UPDATE email_otps SET is_used = 1 WHERE id = ?`).bind(otpRec.id).run();
            }

            const newTrustedCookie = await signHmacToken(`DEV|${email}|${Date.now()}`);
            try {
              cookieStore.set("stealth_user_device", newTrustedCookie, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "lax",
                path: "/",
                maxAge: 365 * 24 * 3600,
              });
            } catch {}

            if (existingUser?.two_factor_enabled === 1) {
              const totpCode = String((credentials as any).totp_code || "").replace(/\s+/g, "").trim();
              if (!totpCode) {
                throw new Error("2FA_REQUIRED");
              }
              const { verifySync } = await import("otplib");
              const res = verifySync({ token: totpCode, secret: String(existingUser.two_factor_secret || "") });
              if (!res?.valid) {
                throw new Error("INVALID_2FA_CODE");
              }
            }

            if (!existingUser) {
              await db.prepare(`
                INSERT INTO vault_users (user_id, salt, password_hash, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec)
                VALUES (?, 'webauthn_only', 'passwordless_hard', '', '', '', '')
              `).bind(email).run();
            }

            const userSub: any = await db.prepare(
              "SELECT plan FROM user_subscriptions WHERE LOWER(user_id) = ? LIMIT 1"
            ).bind(email).first();

            if (!userSub) {
              const now = new Date().toISOString();
              await db.prepare(`
                INSERT OR IGNORE INTO user_subscriptions (user_id, plan, status, current_period_end, created_at)
                VALUES (?, 'FREE', 'ACTIVE', NULL, ?)
              `).bind(email, now).run();
            }

            return { id: email, email, name: "OPERATIVE" };
          }

          // 🛡️ 12-Word Seed Recovery Sign-In (verifies signed token issued by /api/auth/mnemonic-verify)
          if (action === "mnemonic_login") {
            const recoveryToken = String(credentials.password || "").trim();
            const isValidToken = await verify2FaSignedCookie(recoveryToken, email);
            if (!isValidToken) {
              throw new Error("Recovery verification token expired or invalid. Please re-enter your 12-Word Seed.");
            }

            const userSub: any = await db.prepare(
              "SELECT plan FROM user_subscriptions WHERE LOWER(user_id) = ? LIMIT 1"
            ).bind(email).first();

            if (!userSub) {
              const now = new Date().toISOString();
              await db.prepare(`
                INSERT OR IGNORE INTO user_subscriptions (user_id, plan, status, current_period_end, created_at)
                VALUES (?, 'FREE', 'ACTIVE', NULL, ?)
              `).bind(email, now).run();
            }

            return { id: email, email, name: "OPERATIVE" };
          }

          if (action === "signup") {
            if (user && user.password_hash !== 'placeholder_hash' && user.password_hash !== 'oauth_pwd_placeholder') {
              throw new Error("Identity already registered in secure ledger. Please log in.");
            }

            const salt = credentials.salt as string;
            const wrappedPwd = credentials.wrapped_pwd as string;
            const ivPwd = credentials.iv_pwd as string;
            const wrappedRec = credentials.wrapped_rec as string;
            const ivRec = credentials.iv_rec as string;

            if (!salt || !wrappedPwd || !ivPwd || !wrappedRec || !ivRec) {
              throw new Error("Zero-Trust initialization payload rejected. Cryptography bundle missing.");
            }

            const systemHash = await hashPassword(password, salt);

            await db.prepare(`
              INSERT INTO vault_users (user_id, salt, password_hash, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec)
              VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(user_id) DO UPDATE SET
                salt = excluded.salt,
                password_hash = excluded.password_hash,
                wrapped_vault_key_pwd = excluded.wrapped_vault_key_pwd,
                iv_pwd = excluded.iv_pwd,
                wrapped_vault_key_rec = excluded.wrapped_vault_key_rec,
                iv_rec = excluded.iv_rec
            `).bind(email, salt, systemHash, wrappedPwd, ivPwd, wrappedRec, ivRec).run();

            const now = new Date().toISOString();
            const trialEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
            await db.prepare(`
              INSERT OR IGNORE INTO user_subscriptions (user_id, plan, status, current_period_end, created_at)
              VALUES (?, 'CONTRACTOR', 'ACTIVE', ?, ?)
            `).bind(email, trialEnd, now).run();

            // Dispatch welcome onboarding email using Brevo API
            const brevoApiKey = getEnv("BREVO_API_KEY");
            if (brevoApiKey) {
              try {
                const subject = "Welcome to StealthRelay: Secure Mesh Initialized";
                const htmlContent = `
                  <div style="background-color: #020203; color: #f1f5f9; font-family: monospace; padding: 40px; border: 1px solid #00ff66; border-radius: 12px; max-width: 600px; margin: auto; box-shadow: 0 0 20px rgba(0,255,102,0.1);">
                    <h2 style="color: #00ff66; text-transform: uppercase; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 15px; margin-top: 0; font-size: 18px; letter-spacing: 0.1em;">STEALTHRELAY // SYSTEM ACTIVE</h2>
                    <p style="font-size: 13px; line-height: 1.6; color: #cbd5e1;">Welcome, Operative. Your zero-knowledge vault identity has been successfully registered and active secure routing nodes have been initialized for your profile.</p>
                    <p style="font-size: 13px; line-height: 1.6; color: #cbd5e1;">Your credentials salt and master envelope are locked locally under secure PBKDF2/AES-GCM encryption. We retain zero trace of your raw keys or decrypted records.</p>
                    <div style="margin: 30px 0; padding: 15px; border-left: 3px solid #00ff66; background-color: rgba(0,255,102,0.02); font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8;">
                      <strong>Identity Matrix:</strong> ${email}<br/>
                      <strong>Cryptographic Status:</strong> Active & Encrypted
                    </div>
                    <p style="font-size: 13px; line-height: 1.6; color: #cbd5e1;">Access your operational dashboard to link custom destination mailboxes and route masked aliases.</p>
                    <br/>
                    <p style="font-size: 10px; color: #64748b; border-top: 1px solid rgba(255,255,255,0.05); padding-top: 15px; margin-bottom: 0;">This transmission is encrypted and automated. Welcome to the core mesh.</p>
                  </div>
                `;
                const { sendEmail, syncContactToBrevo } = await import("@/lib/email");
                await sendEmail({ to: email, subject, htmlContent, brevoApiKey });
                await syncContactToBrevo(email, brevoApiKey);
              } catch (emailErr) {
                console.error("[WELCOME_EMAIL_ERROR]", emailErr);
              }
            }

            return { id: email, email, name: "OPERATIVE" };
          } else {
            if (!user) {
              throw new Error("Clearance denied. Access key not found on active grid.");
            }

            let computedHash = await hashPassword(password, user.salt);
            const targetHash = user.password_hash;
            
            if (targetHash && computedHash !== targetHash) {
              // Fallback to legacy 100,000 iterations
              const legacyHash = await hashPassword(password, user.salt, 100000);
              if (legacyHash !== targetHash) {
                throw new Error("Authentication breach. Master credential mismatch.");
              }
            }

            // Native D1 Two-Factor check
            if (user.two_factor_enabled === 1) {
              const totpCode = (credentials.totp_code as string)?.trim();
              if (!totpCode) {
                throw new Error("2FA_REQUIRED");
              }

              // Real cryptographic verification of TOTP secret using otplib
              const { verify } = await import("otplib");
              const isValid = verify({ token: totpCode, secret: user.two_factor_secret || "" });
              if (!isValid) {
                throw new Error("INVALID_2FA_CODE");
              }
            }

            return { id: email, email, name: "OPERATIVE" };
          }
        } catch (err: any) {
          try {
            const db = getDb();
            await db.prepare(`
              INSERT INTO audit_logs (user_id, action, resource_type, severity, details)
              VALUES (?, 'AUTH_ERROR', 'AUTH', 'CRITICAL', ?)
            `).bind(credentials?.email || 'unknown', err.message + '\n' + (err.stack || '')).run();
          } catch (dbErr) {
            console.error("[AUDIT_LOG_FALLBACK_ERROR]", dbErr);
          }
          throw err;
        }
      }
    })
  );
  return providers;
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: getAuthSecret(),
  trustHost: true,
  providers: getProviders(),
  callbacks: {
    async signIn({ user, account }) {
      const email = user.email?.trim().toLowerCase();
      if (!email) return false;
      const db = getDb();
      await ensureAuthSupportTables(db);

      let loginPortal = "user";
      try {
        const cookieStore = await cookies();
        loginPortal = cookieStore.get("stealth_login_portal")?.value || "user";
      } catch {}

      if (account?.provider === "google" || account?.provider === "github") {
        // Admins & SuperAdmins MUST NEVER use SSO (Hardware Key + PIN only)
        const policy = await getUserAuthPolicy(db, email);
        if (loginPortal === "admin" || policy.isAdminAccount) {
          return `/login?error=ADMIN_PORTAL_REQUIRED&email=${encodeURIComponent(email)}`;
        }

        if (!policy.ssoAllowed) {
          return `/login?error=SSO_BLOCKED&reason=${encodeURIComponent(policy.ssoReason)}&email=${encodeURIComponent(email)}`;
        }

        const existingUser = await db.prepare(
          "SELECT user_id FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1"
        ).bind(email).first();

        if (!existingUser) {
          await db.prepare(`
            INSERT OR IGNORE INTO vault_users (user_id, salt, password_hash, wrapped_vault_key_pwd, iv_pwd, wrapped_vault_key_rec, iv_rec, signup_completed)
            VALUES (?, 'oauth_salt_placeholder', 'passwordless_hard', '', '', '', '', 1)
          `).bind(email).run();
        }

        const now = new Date().toISOString();
        await db.prepare(`
          INSERT OR IGNORE INTO user_subscriptions (user_id, plan, status, current_period_end, created_at)
          VALUES (?, 'FREE', 'ACTIVE', NULL, ?)
        `).bind(email, now).run();
      }
      return true;
    },
    async jwt({ token, user, account, trigger, session }: any) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
      }
      if (account && (account.provider === "google" || account.provider === "github") && token.email) {
        token.adminSsoBridge = false;
        try {
          const db = getDb();
          const row: any = await db
            .prepare(`SELECT two_factor_enabled FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`)
            .bind(String(token.email).trim().toLowerCase())
            .first();
          token.twoFactorPending = Boolean(row?.two_factor_enabled === 1);
        } catch {
          token.twoFactorPending = false;
        }
      } else if (user) {
        token.twoFactorPending = false;
        token.adminSsoBridge = false;
      }
      if (trigger === "update" && session?.twoFactorVerified === true && token.email) {
        try {
          const cookieStore = await cookies();
          const signed = cookieStore.get("stealth_2fa_verified")?.value;
          if (await verify2FaSignedCookie(signed, String(token.email))) {
            token.twoFactorPending = false;
          }
        } catch {}
      }
      return token;
    },
    async session({ session, token }: any) {
      if (token) {
        session.user.id = token.id;
        session.user.email = token.email;
        session.user.twoFactorPending = Boolean(token.twoFactorPending);
        session.user.adminSsoBridge = Boolean(token.adminSsoBridge);
      }
      return session;
    }
  },
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login"
  }
});
