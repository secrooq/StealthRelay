import { describe, it, expect } from 'vitest';
import {
  generateSheetMasterKeyBase64,
  encryptSheetDocument,
  decryptSheetDocument,
  splitSheetKeyGF256,
  combineSheetKeyGF256,
  evaluateCellRaw,
  formatCellDisplay,
  type SheetDocument,
  type SheetCell,
} from '../src/lib/sheetCrypto';

describe('Stealth Sheet Cryptographic & Formula Engine', () => {
  const sampleCells: Record<string, SheetCell> = {
    A1: { raw: 'Item' },
    B1: { raw: 'Cost' },
    A2: { raw: 'Hosting' },
    B2: { raw: '1200', numberFormat: 'currency' },
    A3: { raw: 'Audits' },
    B3: { raw: '800', numberFormat: 'currency' },
    B4: { raw: '=SUM(B2:B3)', numberFormat: 'currency' },
    B5: { raw: '=AVERAGE(B2:B3)' },
    B6: { raw: '=(B2-B3)/B2', numberFormat: 'percent' },
    C1: { raw: '=C2' },
    C2: { raw: '=C1' },
  };

  const sampleDoc: SheetDocument = {
    id: 'sheet-test-001',
    title: 'Q4 Budget Workbook',
    ownerName: 'Alice Sovereign',
    ownerEmail: 'alice@stealthrelay.com',
    createdAt: '2026-11-16T10:00:00.000Z',
    updatedAt: '2026-11-16T10:05:00.000Z',
    version: 1,
    activeSheetId: 'tab-1',
    sheets: [
      {
        id: 'tab-1',
        name: 'Sheet1',
        rowCount: 30,
        colCount: 16,
        cells: sampleCells,
      },
    ],
    publicLinkEnabled: true,
    publicLinkRole: 'commenter',
    collaborators: [],
    comments: [],
  };

  it('encrypts and decrypts a SheetDocument with AES-256-GCM + ML-KEM-768 envelope', async () => {
    const key = generateSheetMasterKeyBase64();
    const encrypted = await encryptSheetDocument(sampleDoc, key);

    expect(encrypted.pqcEnvelope.algorithm).toBe('NIST-FIPS-203-ML-KEM-768');
    expect(encrypted.ciphertext).not.toContain('Q4 Budget Workbook');

    const decrypted = await decryptSheetDocument(encrypted, key);
    expect(decrypted.id).toBe(sampleDoc.id);
    expect(decrypted.title).toBe(sampleDoc.title);
    expect(decrypted.sheets[0].cells.B4.raw).toBe('=SUM(B2:B3)');
  });

  it('splits and reconstructs a 256-bit Sheet key via GF(2^8) 2-of-3 Shamir Secret Sharing', async () => {
    const key = generateSheetMasterKeyBase64();
    const shares = await splitSheetKeyGF256(key, 2, 3);
    expect(shares).toHaveLength(3);

    const reconstructed = await combineSheetKeyGF256([shares[0], shares[2]]);
    expect(reconstructed).toBe(key);
  });

  it('evaluates SUM, AVERAGE, arithmetic, currency/percent formatting, and detects cycles', () => {
    expect(evaluateCellRaw('B4', sampleCells)).toBe(2000);
    expect(formatCellDisplay('B4', sampleCells)).toBe('$2,000.00');
    expect(evaluateCellRaw('B5', sampleCells)).toBe(1000);
    expect(formatCellDisplay('B6', sampleCells)).toBe('33.33%');
    expect(evaluateCellRaw('C1', sampleCells)).toBe('#REF!');
  });

  it('rejects tampered ciphertext via AES-GCM authentication tag', async () => {
    const key = generateSheetMasterKeyBase64();
    const encrypted = await encryptSheetDocument(sampleDoc, key);
    const tampered = { ...encrypted, ciphertext: 'Z' + encrypted.ciphertext.slice(1) };

    await expect(decryptSheetDocument(tampered, key)).rejects.toThrow();
  });
});
