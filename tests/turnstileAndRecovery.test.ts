import { describe, expect, it, vi, beforeEach } from 'vitest';
import { verifyTurnstileToken } from '@/lib/turnstile';
import {
  generate12WordRecoverySeed,
  validate12WordMnemonic,
  normalizeMnemonicWords,
  generate8BackupCodes,
  generateTotpSetup,
  verifyTotpToken,
  isAnyAdminEmail,
} from '@/lib/userRecoveryCrypto';

describe('Turnstile Verification & Open User Recovery Crypto', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('generates and validates 12-word BIP39 recovery mnemonics cleanly', () => {
    const seed = generate12WordRecoverySeed();
    expect(seed.split(' ')).toHaveLength(12);
    expect(validate12WordMnemonic(seed)).toBe(true);
    expect(normalizeMnemonicWords(`  ${seed.toUpperCase()}  `)).toBe(seed);
    expect(validate12WordMnemonic('not a valid twelve word mnemonic seed phrase test here now')).toBe(false);
  });

  it('generates 8 single-use backup codes and verifies TOTP secrets', () => {
    const codes = generate8BackupCodes();
    expect(codes).toHaveLength(8);
    expect(codes[0]).toMatch(/^[0-9A-F]{5}-[0-9A-F]{5}$/);

    const totp = generateTotpSetup('abc@example.com');
    expect(totp.secret.length).toBeGreaterThanOrEqual(16);
    expect(totp.otpauthUrl).toContain('otpauth://totp/StealthRelay');
    expect(verifyTotpToken(totp.secret, '000000')).toBeTypeOf('boolean');
  });

  it('never registers privileged operator emails in public user edition', async () => {
    expect(await isAnyAdminEmail(null, 'info@stealthrelay.com')).toBe(false);
    expect(await isAnyAdminEmail(null, 'abc@example.com')).toBe(false);
  });

  it('verifies Turnstile tokens fail-closed on malformed payloads when configured', async () => {
    const origSecret = process.env.TURNSTILE_SECRET_KEY;
    process.env.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA';
    try {
      const missing = await verifyTurnstileToken('', '127.0.0.1');
      expect(missing.ok).toBe(false);
    } finally {
      if (origSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
      else process.env.TURNSTILE_SECRET_KEY = origSecret;
    }
  });
});
