import { describe, it, expect } from 'vitest';
import {
  generateCalendarKey,
  exportRawKey,
  importRawKey,
  wrapCalendarKey,
  unwrapCalendarKey,
  encryptEvent,
  decryptEvent,
  generateHybridKeyPair,
  encryptCalendarKeyForAttendee,
  generateBusyHash,
  generateEphemeralCalendarKey,
  exportEphemeralCalendarKeyUrl,
  importEphemeralCalendarKeyUrl
} from '../src/lib/calendarCrypto';

describe('Stealth Calendar Cryptographic Engine', () => {
  it('generates symmetric calendar key and handles export/import', async () => {
    const key = await generateCalendarKey();
    const rawBase64 = await exportRawKey(key);
    expect(rawBase64).toBeDefined();
    expect(typeof rawBase64).toBe('string');

    const imported = await importRawKey(rawBase64);
    expect(imported).toBeDefined();
    expect(imported.algorithm.name).toBe('AES-GCM');
  });

  it('wraps and unwraps calendar key with master key using AES-256-GCM', async () => {
    const masterKey = await generateCalendarKey();
    const calendarKey = await generateCalendarKey();

    const wrapped = await wrapCalendarKey(calendarKey, masterKey);
    expect(wrapped.encryptedKeyBase64).toBeDefined();
    expect(wrapped.ivBase64).toBeDefined();

    const unwrapped = await unwrapCalendarKey(wrapped.encryptedKeyBase64, wrapped.ivBase64, masterKey);
    const originalRaw = await exportRawKey(calendarKey);
    const unwrappedRaw = await exportRawKey(unwrapped);
    expect(unwrappedRaw).toBe(originalRaw);
  });

  it('performs end-to-end zero-knowledge encryption and decryption of calendar events', async () => {
    const calendarKey = await generateCalendarKey();
    const payload = {
      title: 'Post-Quantum Key Exchange with Security Architecture',
      description: 'Reviewing FIPS 203 ML-KEM-768 parameters and FIPS 204 signatures.',
      location: 'Geneva / Virtual Stealth Meet',
      url: 'https://stealthrelay.com/meet/pq-audit',
      participants: ['alice@stealthrelay.com', 'bob@cryptography.org'],
      isPrivate: true,
      freeBusy: 'busy' as const,
      conference: 'stealth_meet' as const,
      recurrence: 'weekly' as const,
      associatedTasks: ['task-1234'],
      associatedNotes: ['note-5678']
    };

    const bundle = await encryptEvent(payload, calendarKey);
    expect(bundle.ciphertextBase64).toBeDefined();
    expect(bundle.ivBase64).toBeDefined();

    // Ensure raw title does not appear in ciphertext
    expect(bundle.ciphertextBase64).not.toContain('Post-Quantum');

    const decrypted = await decryptEvent(bundle.ciphertextBase64, bundle.ivBase64, calendarKey);
    expect(decrypted.title).toBe(payload.title);
    expect(decrypted.description).toBe(payload.description);
    expect(decrypted.location).toBe(payload.location);
    expect(decrypted.participants).toEqual(payload.participants);
    expect(decrypted.isPrivate).toBe(true);
    expect(decrypted.conference).toBe('stealth_meet');
  });

  it('generates deterministic HMAC-SHA256 busy hashes for booking slots without leaking titles', async () => {
    const calendarKey = await generateCalendarKey();
    const slot = '2026-10-13T14:00:00.000Z';

    const hash1 = await generateBusyHash(slot, calendarKey);
    const hash2 = await generateBusyHash(slot, calendarKey);
    expect(hash1).toBe(hash2);
    expect(hash1.length).toBeGreaterThan(20);

    // Different slot yields different hash
    const hashDifferentSlot = await generateBusyHash('2026-10-13T15:00:00.000Z', calendarKey);
    expect(hashDifferentSlot).not.toBe(hash1);
  });

  it('generates Post-Quantum hybrid keypairs and encapsulates calendar key', async () => {
    const calendarKey = await generateCalendarKey();
    const hybridKeys = await generateHybridKeyPair();

    expect(hybridKeys.classicalPublicKeyBase64).toBeDefined();
    expect(hybridKeys.pqcPublicKeyBase64).toBeDefined();

    const envelope = await encryptCalendarKeyForAttendee(calendarKey, {
      classicalPub: hybridKeys.classicalPublicKeyBase64,
      pqcPub: hybridKeys.pqcPublicKeyBase64
    });

    expect(envelope.classicalCiphertextBase64).toBeDefined();
    expect(envelope.pqcCiphertextBase64).toBeDefined();
    expect(envelope.wrappedKeyBase64).toBeDefined();
    expect(envelope.signatureBase64).toBeDefined();
  });

  it('supports ephemeral calendar key URL hash export and import', async () => {
    const ephemKey = await generateEphemeralCalendarKey();
    const urlHash = await exportEphemeralCalendarKeyUrl(ephemKey);
    expect(typeof urlHash).toBe('string');
    expect(urlHash).not.toContain('+');
    expect(urlHash).not.toContain('/');

    const imported = await importEphemeralCalendarKeyUrl(urlHash);
    expect(imported).toBeDefined();
    expect(imported.algorithm.name).toBe('AES-GCM');
  });
});
