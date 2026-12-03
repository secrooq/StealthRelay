import { describe, it, expect } from 'vitest';
import {
  encryptPassItem,
  decryptPassItem,
  generateTOTPCode,
  decodeBase32,
  generateSecurePassword,
  deriveBlindSearchToken
} from '../src/lib/passCrypto';

describe('Stealth Pass Crypto Engine (src/lib/passCrypto.ts)', () => {
  it('encrypts and decrypts item payload with AES-256-GCM', async () => {
    // Generate test AES-GCM master key
    const masterKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const testItem = {
      category: 'login',
      username: 'operative@stealthrelay.com',
      password: 'super-secret-password-123!',
      url: 'https://github.com/login',
      totpSecret: 'JBSWY3DPEHPK3PXP',
      notes: 'Master operational credential'
    };

    const bundle = await encryptPassItem(testItem, masterKey);
    expect(bundle.ciphertextBase64).toBeDefined();
    expect(bundle.ivBase64).toBeDefined();
    expect(bundle.ciphertextBase64.length).toBeGreaterThan(0);
    expect(bundle.ivBase64.length).toBeGreaterThan(0);

    // Decrypt
    const decrypted = await decryptPassItem<typeof testItem>(
      bundle.ciphertextBase64,
      bundle.ivBase64,
      masterKey
    );

    expect(decrypted.category).toBe('login');
    expect(decrypted.username).toBe(testItem.username);
    expect(decrypted.password).toBe(testItem.password);
    expect(decrypted.url).toBe(testItem.url);
    expect(decrypted.notes).toBe(testItem.notes);
  });

  it('matches RFC 6238 standard TOTP test vector at timestamp 0', async () => {
    // RFC 6238 test vector: Secret "JBSWY3DPEHPK3PXP" at timestamp 0s -> "282760"
    const result = await generateTOTPCode('JBSWY3DPEHPK3PXP', 0);
    expect(result.code).toBe('282760');
    expect(result.remaining).toBe(30);
  });

  it('calculates remaining seconds in 30s window correctly', async () => {
    // Timestamp 10s -> remaining should be 20s
    const res1 = await generateTOTPCode('JBSWY3DPEHPK3PXP', 10000);
    expect(res1.remaining).toBe(20);

    // Timestamp 29s -> remaining should be 1s
    const res2 = await generateTOTPCode('JBSWY3DPEHPK3PXP', 29000);
    expect(res2.remaining).toBe(1);

    // Timestamp 30s -> new window, remaining should be 30s
    const res3 = await generateTOTPCode('JBSWY3DPEHPK3PXP', 30000);
    expect(res3.remaining).toBe(30);
  });

  it('decodes RFC 4648 Base32 strings', () => {
    const decoded = decodeBase32('JBSWY3DPEHPK3PXP');
    // "Hello!" in ASCII is 72, 101, 108, 108, 111, 33 = JBSWY3DPEE======
    expect(decoded.length).toBe(10);
  });

  it('generates secure passwords with customizable entropy', () => {
    const pwd24 = generateSecurePassword({ length: 24, symbols: true, numbers: true, capitals: true });
    expect(pwd24.length).toBe(24);
    expect(/[A-Z]/.test(pwd24)).toBe(true);
    expect(/[0-9]/.test(pwd24)).toBe(true);

    // Test avoid ambiguous characters
    const noAmbiguous = generateSecurePassword({
      length: 100,
      avoidAmbiguous: true
    });
    expect(/[il1Lo0O]/.test(noAmbiguous)).toBe(false);

    // Test passphrase mode
    const passphrase = generateSecurePassword({
      passphraseMode: true,
      wordCount: 4,
      separator: '-'
    });
    const parts = passphrase.split('-');
    expect(parts.length).toBe(4);
    parts.forEach(p => expect(p.length).toBeGreaterThan(2));
  });

  it('generates deterministic blind search token with HKDF', async () => {
    const masterKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const token1 = await deriveBlindSearchToken('github.com', masterKey);
    const token2 = await deriveBlindSearchToken('GITHUB.COM ', masterKey);
    const tokenDiff = await deriveBlindSearchToken('google.com', masterKey);

    expect(token1).toBe(token2);
    expect(token1).not.toBe(tokenDiff);
  });
});
