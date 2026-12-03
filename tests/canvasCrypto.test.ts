import { describe, it, expect } from 'vitest';
import {
  generateCanvasMasterKeyBase64,
  encryptCanvasDocument,
  decryptCanvasDocument,
  splitCanvasKeyGF256,
  combineCanvasKeyGF256,
  hashCanvasPassword,
  verifyCanvasPassword,
  isCanvasLinkExpired,
  getBuiltInCanvasTemplates,
  createBlankCanvasDocument,
} from '@/lib/canvasCrypto';

describe('Stealth Canvas Zero-Knowledge Cryptographic & Template Engine', () => {
  it('encrypts and decrypts a CanvasDocument with AES-256-GCM + ML-KEM-768 envelope', async () => {
    const key = generateCanvasMasterKeyBase64();
    const kanbanTpl = getBuiltInCanvasTemplates().find((t) => t.framework === 'kanban');
    expect(kanbanTpl).toBeDefined();

    const doc = createBlankCanvasDocument({
      title: 'Q4 Security Sprint Board',
      template: kanbanTpl,
      ownerName: 'Alice',
      ownerEmail: 'alice@stealthrelay.com',
    });

    const encrypted = await encryptCanvasDocument(doc, key);
    expect(encrypted.pqcEnvelope.algorithm).toBe('NIST-FIPS-203-ML-KEM-768');
    expect(encrypted.ciphertext.length).toBeGreaterThan(20);
    expect(encrypted.integrityHash).toMatch(/^[a-f0-9]{64}$/);

    const decrypted = await decryptCanvasDocument(encrypted, key);
    expect(decrypted.id).toBe(doc.id);
    expect(decrypted.title).toBe('Q4 Security Sprint Board');
    expect(decrypted.framework).toBe('kanban');
    expect(decrypted.nodes.length).toBe(doc.nodes.length);
  });

  it('splits and reconstructs a 256-bit Canvas key via GF(2^8) 2-of-3 Shamir Secret Sharing', async () => {
    const key = generateCanvasMasterKeyBase64();
    const shares = await splitCanvasKeyGF256(key, 2, 3);
    expect(shares).toHaveLength(3);

    const reconstructed = await combineCanvasKeyGF256([shares[0], shares[2]]);
    expect(reconstructed).toBe(key);
  });

  it('rejects tampered ciphertext via AES-GCM authentication tag', async () => {
    const key = generateCanvasMasterKeyBase64();
    const doc = createBlankCanvasDocument({ title: 'Tamper Test' });
    const encrypted = await encryptCanvasDocument(doc, key);

    const tampered = {
      ...encrypted,
      ciphertext: 'AAAA' + encrypted.ciphertext.slice(4),
    };

    await expect(decryptCanvasDocument(tampered, key)).rejects.toThrow();
  });

  it('validates salted password protection, expiry dates, and all 7 framework templates', async () => {
    const hash = await hashCanvasPassword('SovereignPass!2026');
    expect(await verifyCanvasPassword('SovereignPass!2026', hash)).toBe(true);
    expect(await verifyCanvasPassword('WrongPass', hash)).toBe(false);

    expect(isCanvasLinkExpired(new Date(Date.now() - 60_000).toISOString())).toBe(true);
    expect(isCanvasLinkExpired(new Date(Date.now() + 60_000).toISOString())).toBe(false);
    expect(isCanvasLinkExpired(null)).toBe(false);

    const templates = getBuiltInCanvasTemplates();
    expect(templates).toHaveLength(44);
    const frameworks = templates.map((t) => t.framework);
    expect(frameworks).toEqual(
      expect.arrayContaining([
        'whiteboard',
        'kanban',
        'flowchart',
        'roadmap',
        'mindmap',
        'logic_chart',
        'org_chart',
        'outline',
        'diagram',
        'sticky',
      ])
    );
    const industries = templates.map((t) => t.industry).filter(Boolean);
    expect(industries).toEqual(
      expect.arrayContaining(['M&A', 'Law', 'Wealth', 'Real Estate', 'HR', 'Journalism'])
    );
  });
});
