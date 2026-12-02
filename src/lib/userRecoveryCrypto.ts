/**
 * Public Zero-Knowledge User Recovery, Mnemonic, Backup Codes & TOTP Helpers
 * Purely operates on user-owned credentials using WebCrypto & @scure/bip39 + otplib.
 */
import * as bip39 from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import { generateSecret, generateURI, verifySync } from 'otplib';

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function normalizeMnemonicWords(phrase: string): string {
  return String(phrase || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function generate12WordRecoverySeed(): string {
  return bip39.generateMnemonic(wordlist, 128);
}

export function validate12WordMnemonic(phrase: string): boolean {
  const normalized = normalizeMnemonicWords(phrase);
  if (normalized.split(' ').length !== 12) return false;
  return bip39.validateMnemonic(normalized, wordlist);
}

export function generate8BackupCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < 8; i++) {
    const buf = new Uint8Array(5);
    crypto.getRandomValues(buf);
    const hex = Array.from(buf)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
    codes.push(`${hex.slice(0, 5)}-${hex.slice(5, 10)}`);
  }
  return codes;
}

export function generateTotpSetup(email: string): { secret: string; otpauthUrl: string } {
  const secret = generateSecret();
  const otpauthUrl = generateURI({
    issuer: 'StealthRelay',
    label: email,
    secret,
  });
  return { secret, otpauthUrl };
}

export function verifyTotpToken(secret: string, token: string): boolean {
  const cleanSecret = String(secret || '').trim();
  const cleanToken = String(token || '').replace(/\s+/g, '');
  if (!cleanSecret || !/^\d{6}$/.test(cleanToken)) return false;
  try {
    const result = verifySync({ secret: cleanSecret, token: cleanToken });
    return Boolean((result as any)?.valid);
  } catch {
    return false;
  }
}

export function parseUserAgentSummary(ua: string): { device: string; browser: string } {
  const raw = String(ua || '');
  let device = 'Desktop Workstation';
  if (/Windows/i.test(raw)) device = 'Windows Workstation';
  else if (/Macintosh|Mac OS/i.test(raw)) device = 'macOS Enclave';
  else if (/Linux/i.test(raw)) device = 'Linux Terminal';
  else if (/iPhone|iPad/i.test(raw)) device = 'iOS Device';
  else if (/Android/i.test(raw)) device = 'Android Device';

  let browser = 'Browser';
  if (/Edg\//i.test(raw)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(raw)) browser = 'Chrome';
  else if (/Firefox\//i.test(raw)) browser = 'Firefox';
  else if (/Safari\//i.test(raw)) browser = 'Safari';
  else if (/curl/i.test(raw)) browser = 'CLI / cURL';
  return { device, browser };
}

export async function ensureAuthSupportTables(db: any): Promise<void> {
  if (!db) return;
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS email_otps (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          otp_code TEXT NOT NULL,
          purpose TEXT DEFAULT 'login',
          expires_at DATETIME NOT NULL,
          is_used INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`
      )
      .run();
  } catch {}
  try {
    await db
      .prepare(`CREATE INDEX IF NOT EXISTS idx_email_otps_lookup ON email_otps(email, otp_code, is_used)`)
      .run();
  } catch {}
  try {
    await db
      .prepare(
        `CREATE TABLE IF NOT EXISTS user_passkeys (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          label TEXT NOT NULL,
          credential_id TEXT NOT NULL,
          transport TEXT DEFAULT 'fido2/webauthn',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`
      )
      .run();
  } catch {}
  try {
    await db.prepare(`ALTER TABLE vault_users ADD COLUMN status TEXT DEFAULT 'ACTIVE'`).run();
  } catch {}
  try {
    await db.prepare(`ALTER TABLE vault_users ADD COLUMN display_name TEXT DEFAULT ''`).run();
  } catch {}
}

/**
 * In the Open User Verification Edition, no administrative portal or privileged
 * operator table exists. Every registered identity uses standard user verification.
 */
export async function isAnyAdminEmail(_db: any, _email: string): Promise<boolean> {
  return false;
}
