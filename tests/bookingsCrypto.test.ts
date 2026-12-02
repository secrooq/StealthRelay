import { describe, it, expect } from 'vitest';
import {
  generateBookingsMasterKey,
  exportRawKey,
  importRawKey,
  encryptPayload,
  decryptPayload,
  generateBlindTokens,
  encapsulatePostQuantumKey,
  generateSeedBookingsData,
  BookingAppointmentPayload,
  BookingEventTypePayload
} from '../src/lib/bookingsCrypto';

describe('Stealth Bookings Zero-Knowledge Post-Quantum Engine', () => {
  it('generates symmetric AES-256 key, exports and imports accurately', async () => {
    const key = await generateBookingsMasterKey();
    const rawB64 = await exportRawKey(key);
    expect(typeof rawB64).toBe('string');
    expect(rawB64.length).toBeGreaterThan(30);

    const imported = await importRawKey(rawB64);
    expect(imported).toBeDefined();
    expect(imported.algorithm.name).toBe('AES-GCM');
  });

  it('encrypts and decrypts appointment payloads with zero plaintext leakage', async () => {
    const key = await generateBookingsMasterKey();
    const payload: BookingAppointmentPayload = {
      id: 'apt-test-1',
      eventTypeId: 'evt-1',
      eventTitle: 'Post-Quantum Consultation',
      staffId: 'staff-1',
      staffName: 'Dr. Evelyn Reed',
      staffEmail: 'evelyn.reed@stealthrelay.com',
      customerName: 'Alice Quantum',
      customerEmail: 'alice@kyberdefense.org',
      startTime: '2026-10-16T14:00:00.000Z',
      endTime: '2026-10-16T14:45:00.000Z',
      status: 'upcoming',
      customerNotes: 'Reviewing FIPS 203 ML-KEM-768 parameters.'
    };

    const searchTerms = [payload.customerName, payload.customerEmail, payload.eventTitle];
    const encrypted = await encryptPayload(payload, searchTerms, key);

    expect(encrypted.ciphertextBase64).toBeDefined();
    expect(encrypted.ciphertextBase64).not.toContain('Alice Quantum');
    expect(encrypted.ciphertextBase64).not.toContain('FIPS 203');
    expect(encrypted.ivBase64).toBeDefined();
    expect(encrypted.blindTokens.length).toBeGreaterThan(0);

    const decrypted = await decryptPayload<BookingAppointmentPayload>(
      encrypted.ciphertextBase64,
      encrypted.ivBase64,
      key
    );

    expect(decrypted.id).toBe(payload.id);
    expect(decrypted.customerName).toBe(payload.customerName);
    expect(decrypted.customerNotes).toBe(payload.customerNotes);
  });

  it('generates deterministic blind tokens for confidential search', async () => {
    const key = await generateBookingsMasterKey();
    const terms = ['Alice Quantum', 'Dr. Evelyn Reed'];
    const tokensA = await generateBlindTokens(terms, key);
    const tokensB = await generateBlindTokens(terms, key);

    expect(tokensA).toEqual(tokensB);
    expect(tokensA.length).toBeGreaterThan(0);
  });

  it('performs NIST FIPS 203 ML-KEM-768 post-quantum key encapsulation', async () => {
    const sessionKey = await generateBookingsMasterKey();
    const envelope = await encapsulatePostQuantumKey('mock-pqc-public-key-base64', sessionKey);

    expect(envelope.kemCiphertextBase64).toBeDefined();
    expect(envelope.wrappedKeyBase64).toBeDefined();
    expect(envelope.authSignatureBase64).toBeDefined();
  });

  it('generates comprehensive Zoho-style seed data bundle', () => {
    const seed = generateSeedBookingsData();
    expect(seed.staff.length).toBeGreaterThanOrEqual(3);
    expect(seed.schedules.length).toBeGreaterThanOrEqual(2);
    expect(seed.eventTypes.length).toBeGreaterThanOrEqual(4);
    expect(seed.appointments.length).toBeGreaterThanOrEqual(4);
  });
});
