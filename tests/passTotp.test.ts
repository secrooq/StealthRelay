import { describe, it, expect } from 'vitest';
import { generateTOTPCode, parseTotpSecretInput } from '../src/lib/passCrypto';

describe('Stealth Pass RFC 6238 TOTP Engine', () => {
  // ASCII "12345678901234567890" -> Base32
  const rfcSha1Secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  // ASCII "12345678901234567890123456789012" -> Base32
  const rfcSha256Secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQGEZA';

  it('matches RFC 6238 SHA-1 test vectors (6 and 8 digits)', async () => {
    const t59_8 = await generateTOTPCode(rfcSha1Secret, 59 * 1000, { digits: 8 });
    expect(t59_8.code).toBe('94287082');

    const t59_6 = await generateTOTPCode(rfcSha1Secret, 59 * 1000, { digits: 6 });
    expect(t59_6.code).toBe('287082');

    const t1111_8 = await generateTOTPCode(rfcSha1Secret, 1111111109 * 1000, { digits: 8 });
    expect(t1111_8.code).toBe('07081804');
  });

  it('matches RFC 6238 SHA-256 test vector', async () => {
    const t59_sha256 = await generateTOTPCode(rfcSha256Secret, 59 * 1000, {
      algorithm: 'SHA-256',
      digits: 8,
    });
    expect(t59_sha256.code).toBe('46119246');
  });

  it('parses otpauth://totp/ URIs with custom algorithm, digits, and period', async () => {
    const uri = `otpauth://totp/GitHub:alice@example.com?secret=${rfcSha1Secret}&issuer=GitHub&algorithm=SHA1&digits=8&period=30`;
    const parsed = parseTotpSecretInput(uri);
    expect(parsed.secret).toBe(rfcSha1Secret);
    expect(parsed.algorithm).toBe('SHA-1');
    expect(parsed.digits).toBe(8);
    expect(parsed.period).toBe(30);

    const result = await generateTOTPCode(uri, 59 * 1000);
    expect(result.code).toBe('94287082');
  });
});
