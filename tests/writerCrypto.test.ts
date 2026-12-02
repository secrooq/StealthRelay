import { describe, it, expect } from 'vitest';
import {
  generateWriterMasterKeyBase64,
  encryptWriterDocument,
  decryptWriterDocument,
  splitWriterKeyGF256,
  combineWriterKeyGF256,
  type WriterDocument,
} from '../src/lib/writerCrypto';

describe('Stealth Writer Cryptographic Engine', () => {
  const sampleDoc: WriterDocument = {
    id: 'doc-test-001',
    title: 'Zero-Knowledge Architecture Spec',
    contentHtml: '<p>Post-quantum collaborative content</p>',
    ownerName: 'Alice Sovereign',
    ownerEmail: 'alice@stealthrelay.com',
    createdAt: '2026-11-15T10:00:00.000Z',
    updatedAt: '2026-11-15T10:05:00.000Z',
    version: 1,
    publicLinkEnabled: true,
    publicLinkRole: 'commenter',
    collaborators: [
      {
        id: 'col-1',
        name: 'Bob Reviewer',
        email: 'bob@partner.io',
        role: 'commenter',
        addedAt: '2026-11-15T10:01:00.000Z',
      },
    ],
    suggestions: [
      {
        id: 'sug-1',
        authorName: 'Bob Reviewer',
        authorEmail: 'bob@partner.io',
        authorColor: '#3b82f6',
        type: 'replace',
        originalText: 'collaborative',
        proposedText: 'post-quantum collaborative',
        status: 'pending',
        createdAt: '2026-11-15T10:02:00.000Z',
      },
    ],
    comments: [
      {
        id: 'cmt-1',
        quote: 'Post-quantum',
        authorName: 'Bob Reviewer',
        authorEmail: 'bob@partner.io',
        authorColor: '#3b82f6',
        text: 'Confirmed ML-KEM-768 compliance.',
        createdAt: '2026-11-15T10:03:00.000Z',
        resolved: false,
        replies: [],
      },
    ],
  };

  it('encrypts and decrypts a WriterDocument with AES-256-GCM + ML-KEM-768 envelope', async () => {
    const key = generateWriterMasterKeyBase64();
    const encrypted = await encryptWriterDocument(sampleDoc, key);

    expect(encrypted.pqcEnvelope.algorithm).toBe('NIST-FIPS-203-ML-KEM-768');
    expect(encrypted.ciphertext).not.toContain('Zero-Knowledge Architecture Spec');

    const decrypted = await decryptWriterDocument(encrypted, key);
    expect(decrypted.id).toBe(sampleDoc.id);
    expect(decrypted.title).toBe(sampleDoc.title);
    expect(decrypted.suggestions).toHaveLength(1);
    expect(decrypted.comments).toHaveLength(1);
  });

  it('splits and reconstructs a 256-bit Writer key via GF(2^8) 2-of-3 Shamir Secret Sharing', async () => {
    const key = generateWriterMasterKeyBase64();
    const shares = await splitWriterKeyGF256(key, 2, 3);
    expect(shares).toHaveLength(3);

    const reconstructed = await combineWriterKeyGF256([shares[0], shares[2]]);
    expect(reconstructed).toBe(key);
  });

  it('rejects decryption with a different key', async () => {
    const key1 = generateWriterMasterKeyBase64();
    const key2 = generateWriterMasterKeyBase64();
    const encrypted = await encryptWriterDocument(sampleDoc, key1);

    await expect(decryptWriterDocument(encrypted, key2)).rejects.toThrow();
  });

  it('detects ciphertext tampering via AES-GCM authentication tag', async () => {
    const key = generateWriterMasterKeyBase64();
    const encrypted = await encryptWriterDocument(sampleDoc, key);
    const tampered = {
      ...encrypted,
      ciphertext: 'A' + encrypted.ciphertext.slice(1),
    };

    await expect(decryptWriterDocument(tampered, key)).rejects.toThrow();
  });
});
