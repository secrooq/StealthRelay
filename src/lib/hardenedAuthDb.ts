import { getAuthSecret } from './authSecret';
import { ensureAuthSupportTables, parseUserAgentSummary } from './userRecoveryCrypto';

export interface UserAuthPolicy {
  exists: boolean;
  isAdminAccount: boolean;
  plan: 'FREE' | 'STARTER' | 'PRO' | 'ELITE';
  ssoAllowed: boolean;
  ssoReason: string;
  hasBackupEmail: boolean;
  hasRecoverySeed: boolean;
  passkeyCount: number;
  signupCompleted: boolean;
}

let _hardenedSchemaReady = false;
let _hardenedSchemaPromise: Promise<void> | null = null;

export async function ensureHardenedAuthTables(db: any): Promise<void> {
  if (!db) return;
  if (_hardenedSchemaReady) return;
  if (_hardenedSchemaPromise) return _hardenedSchemaPromise;

  _hardenedSchemaPromise = (async () => {
    await ensureAuthSupportTables(db);

    const ddlStatements = [
      `ALTER TABLE user_passkeys ADD COLUMN device_name TEXT DEFAULT 'Trusted Device'`,
      `ALTER TABLE user_passkeys ADD COLUMN public_key TEXT DEFAULT ''`,
      `ALTER TABLE user_passkeys ADD COLUMN last_used_at DATETIME`,
      `ALTER TABLE user_passkeys ADD COLUMN revoked INTEGER DEFAULT 0`,
      `ALTER TABLE vault_users ADD COLUMN backup_email TEXT DEFAULT ''`,
      `ALTER TABLE vault_users ADD COLUMN backup_email_verified INTEGER DEFAULT 0`,
      `ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_hash TEXT DEFAULT ''`,
      `ALTER TABLE vault_users ADD COLUMN recovery_mnemonic_salt TEXT DEFAULT ''`,
      `ALTER TABLE vault_users ADD COLUMN sso_allowed_override INTEGER`,
      `ALTER TABLE vault_users ADD COLUMN signup_completed INTEGER DEFAULT 1`,
      `ALTER TABLE workspaces ADD COLUMN block_sso INTEGER DEFAULT 0`,
    ];

    await Promise.all([
      ...ddlStatements.map((sql) => Promise.resolve().then(() => db.prepare(sql).run()).catch(() => {})),
      Promise.resolve().then(() => db
        .prepare(
          `CREATE TABLE IF NOT EXISTS user_recovery_requests (
            id TEXT PRIMARY KEY,
            user_email TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'PENDING_BACKUP_OTP',
            backup_otp_hash TEXT DEFAULT '',
            backup_otp_verified INTEGER DEFAULT 0,
            unlock_at DATETIME NOT NULL,
            ip_address TEXT DEFAULT '127.0.0.1',
            device_label TEXT DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )`
        )
        .run()
      ).catch(() => {}),
      Promise.resolve().then(() => db
        .prepare(
          `CREATE TABLE IF NOT EXISTS user_enroll_sessions (
            token TEXT PRIMARY KEY,
            user_email TEXT NOT NULL,
            device_hint TEXT DEFAULT 'Mobile / Secondary Device',
            completed INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            expires_at DATETIME NOT NULL
          )`
        )
        .run()
      ).catch(() => {}),
    ]);
    _hardenedSchemaReady = true;
  })().finally(() => {
    _hardenedSchemaPromise = null;
  });

  return _hardenedSchemaPromise;
}

export function extractNetworkMeta(req: Request): { ip: string; country: string; ua: string; deviceLabel: string; location: string } {
  const ip =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    '127.0.0.1';
  const country = (
    req.headers.get('cf-ipcountry') ||
    req.headers.get('cf-country') ||
    (ip === '127.0.0.1' || ip === '::1' ? 'LOCAL' : '')
  )
    .trim()
    .toUpperCase();
  const ua = req.headers.get('user-agent') || '';
  const { device, browser } = parseUserAgentSummary(ua);
  const city = req.headers.get('cf-ipcity') || '';
  const location = city && country ? `${city}, ${country}` : country || 'Local Enclave';
  return { ip, country, ua, deviceLabel: `${browser} on ${device}`, location };
}

export async function getUserAuthPolicy(db: any, email: string): Promise<UserAuthPolicy> {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail || !db) {
    return {
      exists: false,
      isAdminAccount: false,
      plan: 'FREE',
      ssoAllowed: true,
      ssoReason: 'Free accounts allow SSO with privacy notice',
      hasBackupEmail: false,
      hasRecoverySeed: false,
      passkeyCount: 0,
      signupCompleted: false,
    };
  }

  await ensureHardenedAuthTables(db);

  const [userRow, subRow, wsBlockRow, pkRow]: any[] = await Promise.all([
    db
      .prepare(
        `SELECT user_id, COALESCE(backup_email, '') as backup_email,
                COALESCE(recovery_mnemonic_hash, '') as recovery_mnemonic_hash,
                sso_allowed_override,
                COALESCE(signup_completed, 1) as signup_completed
         FROM vault_users WHERE LOWER(user_id) = ? LIMIT 1`
      )
      .bind(cleanEmail)
      .first()
      .catch(() => null),
    db
      .prepare(`SELECT plan, status FROM user_subscriptions WHERE LOWER(user_id) = ? ORDER BY updated_at DESC LIMIT 1`)
      .bind(cleanEmail)
      .first()
      .catch(() => null),
    db
      .prepare(
        `SELECT COUNT(*) as c FROM workspaces w
         LEFT JOIN workspace_members wm ON w.id = wm.workspace_id
         WHERE COALESCE(w.block_sso, 0) = 1
           AND (LOWER(w.owner_id) = ? OR LOWER(wm.user_id) = ?)`
      )
      .bind(cleanEmail, cleanEmail)
      .first()
      .catch(() => ({ c: 0 })),
    db
      .prepare(`SELECT COUNT(*) as c FROM user_passkeys WHERE LOWER(user_id) = ? AND COALESCE(revoked, 0) = 0`)
      .bind(cleanEmail)
      .first()
      .catch(() => ({ c: 0 })),
  ]);

  const rawPlan = String(subRow?.plan || 'FREE').toUpperCase();
  const plan: UserAuthPolicy['plan'] = rawPlan.includes('ELITE') || rawPlan.includes('ENTERPRISE')
    ? 'ELITE'
    : rawPlan.includes('PRO')
    ? 'PRO'
    : rawPlan.includes('STARTER')
    ? 'STARTER'
    : 'FREE';

  const workspaceBlockedSso = Number(wsBlockRow?.c || 0) > 0;
  let ssoAllowed = plan === 'FREE';
  let ssoReason = plan === 'FREE'
    ? 'Less Private — Google/GitHub will know you signed in'
    : `SSO is off by default on ${plan} accounts for Zero-Trace security. Use Hardware Passkey.`;

  if (workspaceBlockedSso) {
    ssoAllowed = false;
    ssoReason = 'Blocked by Workspace Admin policy. Sign in with Hardware Passkey.';
  } else if (userRow?.sso_allowed_override !== null && userRow?.sso_allowed_override !== undefined) {
    if (plan === 'STARTER' || plan === 'FREE') {
      ssoAllowed = Number(userRow.sso_allowed_override) === 1;
      ssoReason = ssoAllowed
        ? 'Less Private — Google/GitHub will know you signed in'
        : 'SSO disabled in your Security Settings. Use Hardware Passkey.';
    } else {
      ssoAllowed = false;
      ssoReason = `SSO is disabled on ${plan} tier. Use Hardware Passkey.`;
    }
  }

  return {
    exists: Boolean(userRow?.user_id),
    isAdminAccount: false,
    plan,
    ssoAllowed,
    ssoReason,
    hasBackupEmail: Boolean(userRow?.backup_email),
    hasRecoverySeed: Boolean(userRow?.recovery_mnemonic_hash),
    passkeyCount: Number(pkRow?.c || 0),
    signupCompleted: Boolean(userRow ? Number(userRow.signup_completed ?? 1) === 1 : true),
  };
}

export async function signHmacToken(payload: string, secretOverride?: string): Promise<string> {
  const secret = (secretOverride || getAuthSecret()).trim();
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  const sigHex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${payload}:${sigHex}`;
}

export async function verifyHmacToken(token: string | undefined, expectedPrefix?: string, secretOverride?: string): Promise<string | null> {
  try {
    if (!token) return null;
    const lastColon = token.lastIndexOf(':');
    if (lastColon <= 0) return null;
    const payload = token.slice(0, lastColon);
    const sigHex = token.slice(lastColon + 1);
    const expectedFull = await signHmacToken(payload, secretOverride);
    if (expectedFull.slice(expectedFull.lastIndexOf(':') + 1) !== sigHex) return null;
    if (expectedPrefix && !payload.startsWith(expectedPrefix)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseDeviceLabelFromRequest(req: Request, clientHint?: string): string {
  const { deviceLabel } = extractNetworkMeta(req);
  if (clientHint && clientHint.trim().length > 1) {
    return clientHint.trim().slice(0, 60);
  }
  return deviceLabel;
}
