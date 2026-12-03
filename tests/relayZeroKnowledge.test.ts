import { describe, it, expect } from 'vitest';
import { argon2id } from '@noble/hashes/argon2.js';
import { 
  hashAliasAddress, 
  constantTimeHmacCompare,
  deriveUserDek, 
  encryptWithDek, 
  decryptWithDek,
  generateSrsAddress,
  stripTrackingHeaders
} from '../src/lib/relayCrypto';

describe('Relay Zero-Knowledge Email Cryptography & SRS', () => {
  const testSecret = 'TEST_SERVER_SECRET_KEY_12345';
  const userId = 'user_secure_test@stealthrelay.com';
  const realEmail = 'real.target@gmail.com';
  const aliasAddress = 'shadow-hawk-101@stealthrelay.com';

  it('generates deterministic HMAC-SHA256 alias_hash without revealing plaintext', () => {
    const hash1 = hashAliasAddress(aliasAddress, testSecret);
    const hash2 = hashAliasAddress('SHADOW-HAWK-101@STEALTHRELAY.COM', testSecret);
    
    expect(hash1).toBeDefined();
    expect(hash1.length).toBe(64); // SHA-256 hex length
    expect(hash1).toBe(hash2); // Case insensitive matching
    expect(hash1).not.toContain('shadow');
  });

  it('encrypts and decrypts forward_to_enc at rest with user DEK', () => {
    const dek = deriveUserDek(userId, testSecret);
    const encrypted = encryptWithDek(realEmail, dek);

    expect(encrypted).not.toContain(realEmail);
    expect(encrypted.split(':').length).toBe(3); // iv:tag:ciphertext

    const decrypted = decryptWithDek(encrypted, dek);
    expect(decrypted).toBe(realEmail);
  });

  it('fails decryption if user DEK does not match or payload corrupted', () => {
    const dek1 = deriveUserDek(userId, testSecret);
    const dek2 = deriveUserDek('other_user@stealthrelay.com', testSecret);
    const encrypted = encryptWithDek(realEmail, dek1);

    expect(() => {
      decryptWithDek(encrypted, dek2);
    }).toThrow();
  });

  it('constructs valid SRS0 return-path to prevent SPF breakage', () => {
    const srs = generateSrsAddress('sender@externalservice.com', 'stealthrelay.com', testSecret);
    expect(srs).toContain('SRS0=');
    expect(srs).toContain('@stealthrelay.com');
    expect(srs).toContain('externalservice.com');
    expect(srs).toContain('sender');
  });

  it('strips tracking headers (Received, X-Originating-IP, DKIM, etc.)', () => {
    const rawHeaders = {
      'From': 'sender@example.com',
      'To': 'shadow-hawk-101@stealthrelay.com',
      'Subject': 'Confidential memo',
      'Received': 'from mail.example.com by mta.org with ESMTP',
      'X-Originating-IP': '[192.168.1.100]',
      'X-Mailer': 'Apple Mail (2.3654.120)',
      'Return-Path': '<sender@example.com>',
      'DKIM-Signature': 'v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.com',
      'User-Agent': 'Mozilla Thunderbird'
    };

    const sanitized = stripTrackingHeaders(rawHeaders);
    expect(sanitized['From']).toBe('sender@example.com');
    expect(sanitized['Subject']).toBe('Confidential memo');
    expect(sanitized['Received']).toBeUndefined();
    expect(sanitized['X-Originating-IP']).toBeUndefined();
    expect(sanitized['X-Mailer']).toBeUndefined();
    expect(sanitized['Return-Path']).toBeUndefined();
    expect(sanitized['DKIM-Signature']).toBeUndefined();
    expect(sanitized['User-Agent']).toBeUndefined();
    expect(sanitized['X-StealthRelay-Forwarded']).toBe('Protected-Zero-Metadata');
  });

  it('constant-time HMAC compare prevents timing side-channel attacks', () => {
    const hashA = hashAliasAddress(aliasAddress, testSecret);
    const hashB = hashAliasAddress(aliasAddress, testSecret);
    const hashC = hashAliasAddress('other-alias@stealthrelay.com', testSecret);

    expect(constantTimeHmacCompare(hashA, hashB)).toBe(true);
    expect(constantTimeHmacCompare(hashA, hashC)).toBe(false);
    expect(constantTimeHmacCompare(hashA, 'short_invalid')).toBe(false);
  });

  it('client-side Argon2id derives zero-knowledge DEK independent of server secret', () => {
    const masterPassword = 'CorrectHorseBatteryStaple99!';
    const clientSalt = new Uint8Array(16);
    clientSalt.fill(42);

    const clientDek1 = argon2id(masterPassword, clientSalt, {
      m: 32768,
      t: 2,
      p: 1,
      dkLen: 32
    });

    const clientDek2 = argon2id(masterPassword, clientSalt, {
      m: 32768,
      t: 2,
      p: 1,
      dkLen: 32
    });

    expect(Buffer.from(clientDek1).toString('hex')).toBe(Buffer.from(clientDek2).toString('hex'));
    // Ensure client DEK cannot be derived from server secret alone
    const serverDek = deriveUserDek(userId, testSecret);
    expect(Buffer.from(clientDek1).toString('hex')).not.toBe(serverDek.toString('hex'));
  });
});
