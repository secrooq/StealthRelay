import { describe, it, expect } from 'vitest';
import { validatePassItem } from '../src/lib/passValidation';

describe('Stealth Pass Zod Validation', () => {
  it('blocks placeholder and junk titles like ss, sdsd, 2323', () => {
    expect(validatePassItem({ title: 'ss', category: 'login' }).success).toBe(false);
    expect(validatePassItem({ title: 'sdsd', category: 'login' }).success).toBe(false);
    expect(validatePassItem({ title: '2323', category: 'login' }).success).toBe(false);
    expect(validatePassItem({ title: 'a', category: 'login' }).success).toBe(false);
  });

  it('blocks junk usernames like ss or single char', () => {
    const res = validatePassItem({
      title: 'Valid GitHub Account',
      category: 'login',
      username: 'ss'
    });
    expect(res.success).toBe(false);
  });

  it('requires URLs to be valid https:// addresses and blocks plain text or sdsd', () => {
    expect(validatePassItem({
      title: 'Valid Service',
      category: 'login',
      url: 'sdsd'
    }).success).toBe(false);

    expect(validatePassItem({
      title: 'Valid Service',
      category: 'login',
      url: 'http://insecure.com'
    }).success).toBe(false);

    expect(validatePassItem({
      title: 'Valid Service',
      category: 'login',
      url: 'https://github.com'
    }).success).toBe(true);
  });

  it('accepts valid credentials with email, username, and password', () => {
    const res = validatePassItem({
      title: 'Proton Mail Account',
      category: 'login',
      email: 'user@proton.me',
      username: 'proton_user',
      password: 'super-secure-password-123!',
      url: 'https://mail.proton.me',
      tags: ['email', 'security']
    });
    expect(res.success).toBe(true);
  });

  it('validates and accepts payment card items', () => {
    const res = validatePassItem({
      title: 'Corporate Platinum Amex',
      category: 'card',
      cardholderName: 'Alice Vance',
      cardNumber: '4111 2222 3333 4444',
      expiry: '09/28',
      cvv: '888',
      tags: ['finance', 'business']
    });
    expect(res.success).toBe(true);
  });

  it('validates and accepts identity items', () => {
    const res = validatePassItem({
      title: 'Primary Passport Profile',
      category: 'identity',
      fullName: 'Alice Vance',
      idNumber: 'P12345678',
      phone: '+1 555 0199',
      address: '742 Evergreen Terrace',
      tags: ['personal']
    });
    expect(res.success).toBe(true);
  });

  it('validates TOTP secret key base32 constraints', () => {
    // Valid Base32
    expect(validatePassItem({
      title: 'GitHub 2FA',
      category: 'totp',
      totpSecret: 'JBSWY3DPEHPK3PXP'
    }).success).toBe(true);

    // Invalid Base32 characters (e.g. numbers 8 or 9)
    expect(validatePassItem({
      title: 'GitHub 2FA',
      category: 'totp',
      totpSecret: 'INVALID89!!!'
    }).success).toBe(false);
  });

  it('validates and accepts secure secret payloads', () => {
    const res = validatePassItem({
      title: 'Production Database SSL Certificate',
      category: 'secret',
      secretValue: '-----BEGIN CERTIFICATE-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA...\n-----END CERTIFICATE-----',
      tags: ['infra', 'certs']
    });
    expect(res.success).toBe(true);
  });
});
