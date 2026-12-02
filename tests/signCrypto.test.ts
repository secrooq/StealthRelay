import { describe, it, expect } from 'vitest';
import {
  computeSha256,
  computeMerkleRoot,
  generateOfflinePin,
  generateAuditCertificate,
  generateOtsProofFileContent,
  verifyAuditCertificateIntegrity,
  verifyOtsProofBytes,
  purgeExpiredTrashEnvelopes,
  DEFAULT_LEGAL_DISCLOSURES,
  type StealthSignEnvelope
} from '../src/lib/signCrypto';

describe('StealthSign Cryptographic Engine', () => {
  it('should compute valid SHA-256 hex string for plain text', async () => {
    const text = 'Hello, Stealth Sign!';
    const hash = await computeSha256(text);
    expect(hash).toHaveLength(64);
    expect(typeof hash).toBe('string');
    // SHA-256 is deterministic
    const hashAgain = await computeSha256(text);
    expect(hash).toBe(hashAgain);
  });

  it('should compute SHA-256 correctly for Uint8Array binary', async () => {
    const bytes = new TextEncoder().encode('Stealth sovereign contract');
    const hash = await computeSha256(bytes);
    expect(hash).toHaveLength(64);
  });

  it('should compute valid Merkle Root from an array of hashes', async () => {
    const h1 = '1111111111111111111111111111111111111111111111111111111111111111';
    const h2 = '2222222222222222222222222222222222222222222222222222222222222222';
    const h3 = '3333333333333333333333333333333333333333333333333333333333333333';

    const rootSingle = await computeMerkleRoot([h1]);
    expect(rootSingle).toBe(h1);

    const rootMultiple = await computeMerkleRoot([h1, h2, h3]);
    expect(rootMultiple).toHaveLength(64);
    expect(typeof rootMultiple).toBe('string');
  });

  it('should generate random 6-digit offline verification PINs', () => {
    const pin = generateOfflinePin();
    expect(pin).toHaveLength(6);
    expect(/^\d{6}$/.test(pin)).toBe(true);
    const pinNum = parseInt(pin, 10);
    expect(pinNum).toBeGreaterThanOrEqual(100000);
    expect(pinNum).toBeLessThanOrEqual(999999);
  });

  it('should generate an immutable audit certificate for an envelope', async () => {
    const mockEnvelope: StealthSignEnvelope = {
      id: 'env-test-12345',
      title: 'Mutual Non-Disclosure Agreement',
      fileName: 'Mutual_NDA.pdf',
      fileType: 'pdf',
      contentBase64OrHtml: 'JVBERi0xLjQKJcTl8uXr...',
      pagesCount: 1,
      mode: 'send_for_signature',
      status: 'completed',
      branding: {
        companyName: 'Acme Security Corp',
        companyAddress: '100 Silicon Way, Tech City, UK',
        companyEmail: 'legal@acmecorp.com'
      },
      legalDisclosure: DEFAULT_LEGAL_DISCLOSURES.standard,
      fields: [
        {
          id: 'field-1',
          type: 'signature',
          signerId: 'sig-1',
          page: 1,
          x: 100,
          y: 200,
          width: 160,
          height: 60,
          required: true,
          value: 'data:image/svg+xml;utf8,<svg>sig</svg>'
        }
      ],
      signers: [
        {
          id: 'sig-1',
          name: 'Jane Doe',
          email: 'jane@partner.org',
          role: 'signer',
          order: 1,
          status: 'signed',
          authType: 'offline_code',
          signedAt: 1711880900000,
          ipAddress: '192.168.1.100'
        }
      ],
      payment: {
        enabled: true,
        amount: '2500',
        currency: 'USD',
        paymentUrl: 'https://buy.stripe.com/test_123',
        status: 'paid'
      },
      createdAt: 1711880000000,
      updatedAt: 1711880900000
    };

    const cert = await generateAuditCertificate(mockEnvelope);
    expect(cert.documentId).toBe('env-test-12345');
    expect(cert.documentTitle).toBe('Mutual Non-Disclosure Agreement');
    expect(cert.merkleRoot).toHaveLength(64);
    expect(cert.tamperSealHash).toHaveLength(64);
    expect(cert.blockchainTimestamp.protocol).toContain('OpenTimestamps');
    expect(cert.complianceStandards).toContain('FDA 21 CFR Part 11 (Audit Trail & Tamper-Evident)');
    expect(cert.complianceStandards).toContain('eIDAS EU Regulation No 910/2014 (QES Compliant)');
    expect(cert.senderEmail).toBe('legal@acmecorp.com');
    expect(cert.blockchainTimestamp.publicVerificationUrl).toContain('/verify/env-test-12345');
    expect(cert.blockchainTimestamp.txExplorerUrl).toContain('mempool.space');
    expect(cert.blockchainTimestamp.courtAdmissibilityNotice).toContain('eIDAS');
  });

  it('should generate valid OpenTimestamps proof file structure and verify binary bytes', () => {
    const merkleRoot = '4a5e1e4baab89f3a32518a88c31bc87f618f76673e2cc77ab2127b7afdeda33b';
    const otsBytes = generateOtsProofFileContent(merkleRoot);
    expect(otsBytes).toBeInstanceOf(Uint8Array);
    expect(otsBytes.length).toBeGreaterThan(32);
    const decoded = new TextDecoder().decode(otsBytes);
    expect(decoded).toContain('OpenTimestamps');
    expect(decoded).toContain('Proof');
    expect(decoded).toContain(merkleRoot);

    expect(verifyOtsProofBytes(otsBytes, merkleRoot)).toBe(true);
    expect(verifyOtsProofBytes(otsBytes, 'f'.repeat(64))).toBe(false);
    expect(verifyOtsProofBytes(otsBytes.slice(0, 10), merkleRoot)).toBe(false);
  });

  it('should cryptographically verify a valid sealed audit certificate and detect tampering', async () => {
    const envelope: StealthSignEnvelope = {
      id: 'env-court-proof-01',
      title: 'Sovereign Court Proof Contract',
      fileName: 'Court_Proof_Contract.pdf',
      fileType: 'writer_html',
      contentBase64OrHtml: '<p>Original signed agreement clause.</p>',
      pagesCount: 1,
      mode: 'send_for_signature',
      status: 'completed',
      branding: {
        companyName: 'Secrooq Ltd.',
        companyAddress: '128 City Road, London, UK',
        companyEmail: 'legal@stealthrelay.com'
      },
      legalDisclosure: DEFAULT_LEGAL_DISCLOSURES.standard,
      fields: [
        {
          id: 'sig-field-1',
          type: 'signature',
          signerId: 'signer-a',
          page: 1,
          x: 10,
          y: 70,
          width: 30,
          height: 10,
          value: 'Alice Counterparty',
          signatureDataUrl: 'data:image/png;base64,iVBORw0KGgo='
        }
      ],
      signers: [
        {
          id: 'signer-a',
          name: 'Alice Counterparty',
          email: 'alice@partner.com',
          role: 'signer',
          actionRole: 'needs_to_sign',
          order: 1,
          status: 'signed',
          authType: 'eu_eid_qes',
          signedAt: 1762905600000,
          signatureHash: await computeSha256('alice-sig-proof')
        }
      ],
      createdAt: 1762900000000,
      updatedAt: 1762905600000
    };

    const cert = await generateAuditCertificate(envelope);
    const sealedEnvelope: StealthSignEnvelope = {
      ...envelope,
      auditCertificate: cert
    };

    const validResult = await verifyAuditCertificateIntegrity(sealedEnvelope);
    expect(validResult.valid).toBe(true);
    expect(validResult.documentHashMatch).toBe(true);
    expect(validResult.merkleRootMatch).toBe(true);
    expect(validResult.tamperSealMatch).toBe(true);
    expect(validResult.otsReceiptMatch).toBe(true);
    expect(validResult.otsProofBinaryMatch).toBe(true);

    // Tamper with a single character of the document body
    const tamperedDocResult = await verifyAuditCertificateIntegrity({
      ...sealedEnvelope,
      contentBase64OrHtml: '<p>Tampered signed agreement clause.</p>'
    });
    expect(tamperedDocResult.valid).toBe(false);
    expect(tamperedDocResult.documentHashMatch).toBe(false);
    expect(tamperedDocResult.merkleRootMatch).toBe(false);
    expect(tamperedDocResult.tamperSealMatch).toBe(false);

    // Tamper with signer signature hash
    const tamperedSignerResult = await verifyAuditCertificateIntegrity({
      ...sealedEnvelope,
      signers: [
        {
          ...sealedEnvelope.signers[0],
          signatureHash: '0'.repeat(64)
        }
      ]
    });
    expect(tamperedSignerResult.valid).toBe(false);
    expect(tamperedSignerResult.documentHashMatch).toBe(true);
    expect(tamperedSignerResult.merkleRootMatch).toBe(false);
    expect(tamperedSignerResult.tamperSealMatch).toBe(false);
  });

  it('should purge expired trash envelopes after 30 days retention', () => {
    const now = Date.now();
    const activeEnv = { id: 'env-1', status: 'completed' } as any;
    const freshTrash = { id: 'env-2', status: 'trash', deletedAt: now - 86400000 * 5, trashExpiresAt: now + 86400000 * 25 } as any;
    const expiredTrash = { id: 'env-3', status: 'trash', deletedAt: now - 86400000 * 35, trashExpiresAt: now - 86400000 * 5 } as any;

    const result = purgeExpiredTrashEnvelopes([activeEnv, freshTrash, expiredTrash]);
    expect(result).toHaveLength(2);
    expect(result.map((e: any) => e.id)).toEqual(['env-1', 'env-2']);
  });
});

