import { describe, it, expect } from 'vitest';
import { 
  encryptNotePayload, 
  decryptNotePayload, 
  deriveNoteBlindSearchToken,
  generateEphemeralNoteKey,
  exportEphemeralKeyUrl,
  importEphemeralKeyUrl,
  NotePayload
} from '../src/lib/notesCrypto';

describe('Stealth Notes Zero-Knowledge Cryptographic Engine', () => {
  it('encrypts note payload client-side with AES-256-GCM and decrypts cleanly in RAM', async () => {
    // Generate AES-256-GCM master key
    const masterKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const originalNote: NotePayload = {
      title: 'Delaware C-Corp Operating Agreement',
      content: 'Confidential corporate structure. 83(b) elections filed with IRS.',
      noteType: 'markdown',
      tags: ['Legal', 'Finance'],
      checklist: [
        { id: '1', text: 'Sign board consent', done: true },
        { id: '2', text: 'Issue stock certificates', done: false }
      ],
      updatedAt: new Date().toISOString()
    };

    // Encrypt
    const bundle = await encryptNotePayload(originalNote, masterKey);
    expect(bundle.ciphertextBase64).toBeDefined();
    expect(bundle.ivBase64).toBeDefined();
    expect(bundle.ciphertextBase64).not.toContain('Delaware');
    expect(bundle.ciphertextBase64).not.toContain('Confidential');

    // Decrypt
    const decrypted = await decryptNotePayload(bundle.ciphertextBase64, bundle.ivBase64, masterKey);
    expect(decrypted.title).toBe(originalNote.title);
    expect(decrypted.content).toBe(originalNote.content);
    expect(decrypted.tags).toEqual(originalNote.tags);
    expect(decrypted.checklist).toHaveLength(2);
    expect(decrypted.checklist![0].done).toBe(true);
    expect(decrypted.checklist![1].done).toBe(false);
  });

  it('generates distinct IVs and non-deterministic ciphertexts for identical note data', async () => {
    const masterKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const payload: NotePayload = {
      title: 'Secret Server Keys',
      content: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI...'
    };

    const bundle1 = await encryptNotePayload(payload, masterKey);
    const bundle2 = await encryptNotePayload(payload, masterKey);

    expect(bundle1.ivBase64).not.toBe(bundle2.ivBase64);
    expect(bundle1.ciphertextBase64).not.toBe(bundle2.ciphertextBase64);
  });

  it('computes deterministic blind search tokens using HKDF-SHA256 for encrypted searching', async () => {
    const masterKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const tokenA = await deriveNoteBlindSearchToken('delaware', masterKey);
    const tokenB = await deriveNoteBlindSearchToken('DELAWARE ', masterKey);
    const tokenDiff = await deriveNoteBlindSearchToken('california', masterKey);

    // Case and whitespace insensitive
    expect(tokenA).toBe(tokenB);
    // Distinct terms produce distinct hashes
    expect(tokenA).not.toBe(tokenDiff);
  });

  it('generates ephemeral key, exports to base64url for fragment #k=, and roundtrips decryption', async () => {
    const ephemeralKey = await generateEphemeralNoteKey();
    const keyUrlParam = await exportEphemeralKeyUrl(ephemeralKey);

    expect(typeof keyUrlParam).toBe('string');
    expect(keyUrlParam).not.toContain('+');
    expect(keyUrlParam).not.toContain('/');

    const note: NotePayload = {
      title: 'Ephemeral Burn-After-Reading Note',
      content: 'This note self-destructs after first view.'
    };

    const bundle = await encryptNotePayload(note, ephemeralKey);

    // Recipient imports key from URL param
    const importedRecipientKey = await importEphemeralKeyUrl(keyUrlParam);
    const decrypted = await decryptNotePayload(
      bundle.ciphertextBase64,
      bundle.ivBase64,
      importedRecipientKey
    );

    expect(decrypted.title).toBe(note.title);
    expect(decrypted.content).toBe(note.content);
  });
});
