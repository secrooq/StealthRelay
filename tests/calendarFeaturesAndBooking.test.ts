import { describe, it, expect } from 'vitest';
import {
  generateCalendarKey,
  encryptEvent,
  decryptEvent,
  generateBusyHash,
  CalendarEventPayload
} from '@/lib/calendarCrypto';

describe('Stealth Calendar Features & Booking Availability Test Suite', () => {
  it('encrypts and decrypts event payload with category, tags, and vault attachments', async () => {
    const key = await generateCalendarKey();

    const payload: CalendarEventPayload = {
      title: 'Post-Quantum Team Sync',
      description: 'Discussing NIST FIPS 203 & ML-KEM-768 integration',
      category: 'Research & Security',
      tags: ['pqc', 'fips203', 'e2ee'],
      color: '#EFF6FF',
      attachments: [
        {
          id: 'vf_abc123',
          name: 'NIST-PQC-Draft.pdf',
          size: 1048576,
          fileId: 'vf_abc123',
          mimeType: 'application/pdf'
        }
      ],
      isPrivate: true,
      freeBusy: 'busy'
    };

    const bundle = await encryptEvent(payload, key);
    expect(bundle.ciphertextBase64).toBeDefined();
    expect(bundle.ivBase64).toBeDefined();

    const decrypted = await decryptEvent(bundle.ciphertextBase64, bundle.ivBase64, key);
    expect(decrypted.title).toBe('Post-Quantum Team Sync');
    expect(decrypted.category).toBe('Research & Security');
    expect(decrypted.tags).toEqual(['pqc', 'fips203', 'e2ee']);
    expect(decrypted.attachments).toHaveLength(1);
    expect(decrypted.attachments![0].name).toBe('NIST-PQC-Draft.pdf');
  });

  it('generates consistent HMAC-SHA256 busy hash for booking availability without leaking title', async () => {
    const key = await generateCalendarKey();
    const slot = '2026-10-14T10:00:00.000Z';

    const hash1 = await generateBusyHash(slot, key);
    const hash2 = await generateBusyHash(slot, key);

    expect(hash1).toBe(hash2);
    expect(typeof hash1).toBe('string');
    expect(hash1.length).toBeGreaterThan(20);
    // Title is NOT contained anywhere in hash
    expect(hash1).not.toContain('Post-Quantum Team Sync');
  });
});
