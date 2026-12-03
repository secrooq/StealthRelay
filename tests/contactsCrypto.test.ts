import { describe, it, expect } from 'vitest';
import {
  generateContactsKey,
  exportRawKey,
  importRawContactsKey,
  encryptContact,
  decryptContact,
  deriveContactBlindSearchToken,
  generateContactBlindTokens,
  exportContactToVCard,
  parseVCardText,
  parseContactsCsv,
  findDuplicateContacts,
  mergeContactPayloads,
  ContactPayload
} from '../src/lib/contactsCrypto';

describe('Stealth Contacts Zero-Knowledge & Post-Quantum Crypto Engine', () => {
  const sampleContact: ContactPayload = {
    firstName: 'Linus',
    lastName: 'Torvalds',
    company: 'Linux Foundation',
    jobTitle: 'Fellow & Chief Architect',
    organization: 'Google',
    category: 'Engineering',
    gender: 'male',
    dateOfBirth: '1969-12-28',
    notes: 'Creator of the Linux kernel and Git.',
    tags: ['#kernel', '#os', '#linux'],
    emails: [
      { id: 'em1', type: 'work', email: 'torvalds@linuxfoundation.org', isPrimary: true },
      { id: 'em2', type: 'personal', email: 'linus@kernel.org' }
    ],
    phones: [
      { id: 'ph1', type: 'work', number: '+1-503-555-0199', isPrimary: true }
    ],
    urls: [
      { id: 'u1', type: 'personal', url: 'https://kernel.org' }
    ],
    socials: [
      { id: 's1', platform: 'github', handle: 'torvalds' }
    ],
    homeAddress: {
      street: '123 Kernel Way',
      city: 'Portland',
      state: 'OR',
      zip: '97201',
      country: 'USA'
    }
  };

  it('generates, exports and imports contacts master key correctly', async () => {
    const key = await generateContactsKey();
    const rawB64 = await exportRawKey(key);
    expect(rawB64).toBeDefined();
    expect(rawB64.length).toBeGreaterThan(30);

    const reimported = await importRawContactsKey(rawB64);
    expect(reimported).toBeDefined();
    expect(reimported.algorithm.name).toBe('AES-GCM');
  });

  it('performs roundtrip zero-knowledge encryption and decryption without plaintext leakage', async () => {
    const key = await generateContactsKey();
    const encrypted = await encryptContact(sampleContact, key);

    expect(encrypted.ciphertextBase64).toBeDefined();
    expect(encrypted.ivBase64).toBeDefined();
    expect(encrypted.blindTokens.length).toBeGreaterThan(0);

    // Verify raw ciphertext contains none of the plaintext string
    const rawCiphertext = atob(encrypted.ciphertextBase64);
    expect(rawCiphertext.includes('Linus')).toBe(false);
    expect(rawCiphertext.includes('torvalds@linuxfoundation.org')).toBe(false);

    // Decrypt and match
    const decrypted = await decryptContact(encrypted.ciphertextBase64, encrypted.ivBase64, key);
    expect(decrypted.firstName).toBe('Linus');
    expect(decrypted.lastName).toBe('Torvalds');
    expect(decrypted.emails.length).toBe(2);
    expect(decrypted.emails[0].email).toBe('torvalds@linuxfoundation.org');
    expect(decrypted.dateOfBirth).toBe('1969-12-28');
    expect(decrypted.homeAddress?.city).toBe('Portland');
  });

  it('derives deterministic HKDF blind search index tokens for search matching', async () => {
    const key = await generateContactsKey();
    const token1 = await deriveContactBlindSearchToken('torvalds@linuxfoundation.org', key);
    const token2 = await deriveContactBlindSearchToken(' TORVALDS@LINUXFOUNDATION.ORG ', key);
    const tokenDiff = await deriveContactBlindSearchToken('alan.turing@cambridge.edu', key);

    expect(token1).toBe(token2);
    expect(token1).not.toBe(tokenDiff);

    // Verify contact blind tokens contain the email token and name tokens
    const tokens = await generateContactBlindTokens(sampleContact, key);
    expect(tokens).toContain(token1);
  });

  it('exports contact to vCard 3.0 format and parses it back faithfully', () => {
    const vcard = exportContactToVCard(sampleContact);
    expect(vcard).toContain('BEGIN:VCARD');
    expect(vcard).toContain('FN:Linus Torvalds');
    expect(vcard).toContain('EMAIL;TYPE=WORK:torvalds@linuxfoundation.org');
    expect(vcard).toContain('BDAY:19691228');
    expect(vcard).toContain('END:VCARD');

    const parsed = parseVCardText(vcard);
    expect(parsed.length).toBe(1);
    expect(parsed[0].firstName).toBe('Linus');
    expect(parsed[0].lastName).toBe('Torvalds');
    expect(parsed[0].emails.some(e => e.email === 'torvalds@linuxfoundation.org')).toBe(true);
    expect(parsed[0].dateOfBirth).toBe('1969-12-28');
  });

  it('detects duplicate contacts by email and provides clean merge', () => {
    const contactA = { id: 'c1', payload: sampleContact };
    const contactB = {
      id: 'c2',
      payload: {
        firstName: 'Linus',
        lastName: 'Torvalds',
        company: 'Linux Foundation',
        emails: [{ id: 'em3', type: 'work' as const, email: 'torvalds@linuxfoundation.org' }],
        phones: [{ id: 'ph2', type: 'mobile' as const, number: '+1-503-999-0000' }],
        urls: [],
        socials: [],
        tags: ['#git', '#open-source']
      }
    };

    const duplicates = findDuplicateContacts([contactA, contactB]);
    expect(duplicates.length).toBe(1);
    expect(duplicates[0].primary.id).toBe('c1');
    expect(duplicates[0].duplicate.id).toBe('c2');

    const merged = mergeContactPayloads(contactA.payload, contactB.payload);
    expect(merged.emails.length).toBe(2); // didn't duplicate torvalds@linuxfoundation.org
    expect(merged.phones.length).toBe(2); // merged the mobile phone
    expect(merged.tags).toContain('#git');
    expect(merged.tags).toContain('#kernel');
  });

  it('parses CSV contacts accurately with multiple fields and tags', () => {
    const csvData = `First Name,Last Name,Email,Phone,Company,Job Title,Organization,Category,Tags,Birthday,Notes
Satya,Nadella,satya@microsoft.com,+1 (425) 882-8080,Microsoft Corporation,CEO,Microsoft,VIP & Partners,"#cloud, #ai",1967-08-19,Chairman and CEO of Microsoft.`;

    const parsed = parseContactsCsv(csvData);
    expect(parsed.length).toBe(1);
    expect(parsed[0].firstName).toBe('Satya');
    expect(parsed[0].lastName).toBe('Nadella');
    expect(parsed[0].emails[0].email).toBe('satya@microsoft.com');
    expect(parsed[0].company).toBe('Microsoft Corporation');
    expect(parsed[0].organization).toBe('Microsoft');
    expect(parsed[0].dateOfBirth).toBe('1967-08-19');
    expect(parsed[0].tags).toContain('#cloud');
    expect(parsed[0].tags).toContain('#ai');
  });
});
