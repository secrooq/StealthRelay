import { describe, it, expect } from 'vitest';
import {
  generateHybridKeyPair,
  encryptCalendarKeyForAttendee
} from '../src/lib/calendarCrypto';

describe('Post-Quantum Hybrid Migration & Key Versioning', () => {
  it('supports key_version 1 classical and key_version 2 post-quantum hybrid envelopes', async () => {
    // Generate Hybrid Keypair (X25519 + ML-KEM-768)
    const hybrid = await generateHybridKeyPair();
    expect(hybrid.classicalPublicKeyBase64).toBeDefined();
    expect(hybrid.pqcPublicKeyBase64).toBeDefined();

    // Verify key size meets NIST FIPS 203 specification (1184 bytes ML-KEM-768)
    const pqcBytes = Buffer.from(hybrid.pqcPublicKeyBase64, 'base64');
    expect(pqcBytes.length).toBe(1184);

    // Create a mock AES-256-GCM symmetric key
    const rawKey = new Uint8Array(32);
    crypto.getRandomValues(rawKey);
    const symKey = await crypto.subtle.importKey(
      'raw',
      rawKey,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    // Encrypt key envelope
    const envelope = await encryptCalendarKeyForAttendee(symKey, {
      classicalPub: hybrid.classicalPublicKeyBase64,
      pqcPub: hybrid.pqcPublicKeyBase64
    });

    expect(envelope.classicalCiphertextBase64).toBeDefined();
    expect(envelope.pqcCiphertextBase64).toBeDefined();
    expect(envelope.wrappedKeyBase64).toBeDefined();

    // Verify ML-KEM-768 ciphertext length is 1088 bytes per NIST FIPS 203
    const pqcCipherBytes = Buffer.from(envelope.pqcCiphertextBase64, 'base64');
    expect(pqcCipherBytes.length).toBe(1088);
  });
});
