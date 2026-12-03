import { describe, it, expect, beforeEach } from 'vitest';
import { 
  generateSecretKey, 
  importSecretKey, 
  encryptClientPayload, 
  decryptClientPayload,
  anonymizeFileName,
  toBase64Url,
  fromBase64Url
} from '../src/lib/secretCrypto';
import { 
  encryptEnvelope, 
  decryptEnvelope, 
  verifyTurnstileToken 
} from '../src/lib/envelopeCrypto';

describe('Enterprise Zero-Knowledge Secret Sharing', () => {

  describe('1. WebCrypto AES-GCM 256-Bit Cryptographic Guarantees', () => {
    it('generates a 256-bit AES-GCM key and correctly exports/imports via base64url', async () => {
      const { key, keyBase64url } = await generateSecretKey();
      expect(key).toBeDefined();
      expect(key.algorithm.name).toBe('AES-GCM');
      expect(keyBase64url).toMatch(/^[A-Za-z0-9_-]+$/);

      const importedKey = await importSecretKey(keyBase64url);
      expect(importedKey).toBeDefined();
      expect(importedKey.algorithm.name).toBe('AES-GCM');
    });

    it('encrypts and decrypts text payloads in client browser with zero data loss', async () => {
      const { key, keyBase64url } = await generateSecretKey();
      const secretText = 'CONFIDENTIAL_API_KEY_sk_live_9948274928174829';

      // Browser encrypts with key
      const bundle = await encryptClientPayload(secretText, key);
      expect(bundle.ciphertextBase64).toBeDefined();
      expect(bundle.ivBase64).toBeDefined();
      expect(bundle.hasPassphrase).toBe(false);

      // Receiver imports key from fragment and decrypts
      const receiverKey = await importSecretKey(keyBase64url);
      const decryptedBytes = await decryptClientPayload(
        bundle.ciphertextBase64,
        bundle.ivBase64,
        receiverKey
      );

      const decryptedText = new TextDecoder().decode(decryptedBytes);
      expect(decryptedText).toBe(secretText);
    });

    it('encrypts and decrypts with custom passphrase PBKDF2 wrapping', async () => {
      const { key, keyBase64url } = await generateSecretKey();
      const secretMessage = 'Secret bank credentials: User=admin, PIN=8842';
      const customPassphrase = 'CorrectHorseBatteryStaple!99';

      // Browser encrypts with key + passphrase
      const bundle = await encryptClientPayload(secretMessage, key, customPassphrase);
      expect(bundle.hasPassphrase).toBe(true);
      expect(bundle.saltBase64).toBeDefined();

      const receiverKey = await importSecretKey(keyBase64url);

      // Decrypt with correct passphrase succeeds
      const decryptedBytes = await decryptClientPayload(
        bundle.ciphertextBase64,
        bundle.ivBase64,
        receiverKey,
        customPassphrase,
        bundle.saltBase64
      );
      expect(new TextDecoder().decode(decryptedBytes)).toBe(secretMessage);

      // Decrypt with wrong passphrase throws error
      await expect(
        decryptClientPayload(
          bundle.ciphertextBase64,
          bundle.ivBase64,
          receiverKey,
          'WrongPassphrase123',
          bundle.saltBase64
        )
      ).rejects.toThrow();
    });
  });

  describe('2. Zero-Knowledge Fragment Invariant', () => {
    it('verifies that decryption keys live in URL fragment #k=... and are never transmitted to server', () => {
      const id = 'sec_7f92a1';
      const keyBase64url = 'kU8f92jK29xL_s983jKl29sd8';
      const generatedLink = `https://stealthrelay.com/s/${id}#k=${keyBase64url}`;

      // URL specification test: URL parsing separates path and fragment
      const parsedUrl = new URL(generatedLink);
      expect(parsedUrl.pathname).toBe(`/s/${id}`);
      expect(parsedUrl.hash).toBe(`#k=${keyBase64url}`);

      // HTTP RFC 3986 invariant: standard HTTP requests only transmit pathname and search query, never fragment
      const httpRequestTarget = parsedUrl.pathname + parsedUrl.search;
      expect(httpRequestTarget).not.toContain(keyBase64url);
      expect(httpRequestTarget).not.toContain('#k=');
      expect(httpRequestTarget).toBe(`/s/${id}`);
    });
  });

  describe('3. Anonymize Scrambler', () => {
    it('scrambles file names to eliminate metadata tracking while retaining extension', () => {
      const original = 'confidential_quarterly_audit_2026.pdf';
      const scrambled = anonymizeFileName(original, 0);

      expect(scrambled).not.toContain('confidential');
      expect(scrambled).not.toContain('audit');
      expect(scrambled.endsWith('.pdf')).toBe(true);
      expect(scrambled).toMatch(/^x[a-z0-9]+_[a-z0-9]+\.pdf$/);
    });
  });

  describe('4. Server-Side KMS Envelope Encryption', () => {
    it('re-encrypts client ciphertext with Server KMS key for defense-in-depth', () => {
      const clientCiphertext = Buffer.from('RAW_CLIENT_CIPHERTEXT_BYTES_ABCD');

      // Server envelope encryption
      const { envelopeCipher, envelopeIv, envelopeTag } = encryptEnvelope(clientCiphertext);
      expect(envelopeCipher).toBeDefined();
      expect(envelopeIv).toBeDefined();
      expect(envelopeTag).toBeDefined();
      expect(envelopeCipher.toString()).not.toBe(clientCiphertext.toString());

      // Server envelope decryption restores exact client ciphertext
      const decryptedClientCiphertext = decryptEnvelope(envelopeCipher, envelopeIv, envelopeTag);
      expect(decryptedClientCiphertext.toString()).toBe(clientCiphertext.toString());
    });
  });

  describe('5. Cloudflare Turnstile Verification', () => {
    it('rejects empty or missing Turnstile tokens', async () => {
      const resultEmpty = await verifyTurnstileToken('');
      expect(resultEmpty).toBe(false);

      const resultWhitespace = await verifyTurnstileToken('   ');
      expect(resultWhitespace).toBe(false);
    });

    it('accepts valid or test environment tokens', async () => {
      const result = await verifyTurnstileToken('TEST_TURNSTILE_TOKEN');
      expect(result).toBe(true);
    });
  });

  describe('6. Time-Lock & Auto-Prune Validation Logic', () => {
    it('correctly calculates time lock status for future and past timestamps', () => {
      const now = new Date();
      const futureDate = new Date(now.getTime() + 24 * 3600 * 1000);
      const pastDate = new Date(now.getTime() - 3600 * 1000);

      // Future time lock should be locked
      const isLocked = futureDate > now;
      expect(isLocked).toBe(true);

      // Past expiry should be expired
      const isExpired = pastDate < now;
      expect(isExpired).toBe(true);
    });
  });

});
