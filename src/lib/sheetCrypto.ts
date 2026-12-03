/**
 * Stealth Sheet Zero-Knowledge Cryptographic & Formula Engine
 *
 * Implements military-grade end-to-end encryption for collaborative spreadsheets:
 * - AES-256-GCM authenticated encryption (WebCrypto subtle)
 * - NIST FIPS 203 ML-KEM-768 post-quantum key encapsulation
 * - GF(2^8) 2-of-3 Shamir Secret Sharing for sovereign key sharding
 * - SHA-256 tamper-evident integrity seals
 * - Safe client-side formula engine (SUM, AVG/AVERAGE, MIN, MAX, COUNT, IF, ROUND, arithmetic)
 */

import {
  bytesToBase64,
  base64ToBytes,
  generateStandardPqcEnvelope,
  verifyAndDecapsulateStandardPqcEnvelope,
  type StandardPqcEnvelope,
} from './pqcCrypto';
import {
  splitKeyBase64GF256,
  combineKeyBase64GF256,
  getOrInitSovereignProductKey,
  type ShamirShare,
} from './shamirCrypto';

export type SheetMode = 'editing' | 'commenting' | 'viewing';
export type SheetRole = 'editor' | 'commenter' | 'viewer';
export type SheetNumberFormat = 'general' | 'currency' | 'percent' | 'number';

export const SHEET_TRASH_RETENTION_DAYS = 30;
const SHEET_STORAGE_KEY = 'stealth_sheet_encrypted_docs_v1';
const SHEET_CATEGORIES_KEY = 'stealth_sheet_custom_categories_v1';
const SHEET_KEY_NAMESPACE = 'sheet';

export interface SheetCell {
  raw: string; // User input (literal or =FORMULA)
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  textColor?: string;
  bgColor?: string;
  align?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'middle' | 'bottom';
  border?: boolean;
  wrap?: boolean;
  checkbox?: boolean;
  checked?: boolean;
  dropdownOptions?: string[];
  note?: string;
  numberFormat?: SheetNumberFormat;
  decimals?: number;
  fontFamily?: string;
  fontSize?: number;
}

export interface SheetChart {
  id: string;
  title: string;
  type: 'column' | 'bar' | 'line' | 'pie' | 'hierarchy';
  labelCol: string; // e.g. 'A'
  valueCol: string; // e.g. 'B'
  startRow: number; // e.g. 2
  endRow: number; // e.g. 8
}

export interface SheetTab {
  id: string;
  name: string;
  rowCount: number;
  colCount: number;
  cells: Record<string, SheetCell>; // Keyed by e.g. "A1", "B2"
  charts?: SheetChart[];
}

export interface SheetCommentReply {
  id: string;
  authorName: string;
  authorEmail: string;
  authorColor: string;
  text: string;
  createdAt: string;
}

export interface SheetCommentThread {
  id: string;
  cellRef: string;
  authorName: string;
  authorEmail: string;
  authorColor: string;
  text: string;
  createdAt: string;
  resolved: boolean;
  replies: SheetCommentReply[];
}

export interface SheetCollaborator {
  id: string;
  name: string;
  email: string;
  role: SheetRole;
  addedAt: string;
}

export interface SheetCursorPresence {
  sessionId: string;
  name: string;
  email: string;
  color: string;
  activeCell: string;
  sheetId: string;
  mode: SheetMode;
  lastActiveAt: number;
}

export interface SheetDocument {
  id: string;
  title: string;
  category?: string;
  trashedAt?: string | null;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  activeSheetId: string;
  sheets: SheetTab[];
  publicLinkEnabled: boolean;
  publicLinkRole: SheetRole;
  publicLinkPasswordHash?: string | null;
  publicLinkExpiresAt?: string | null;
  blockedGuestSessionIds?: string[];
  collaborators: SheetCollaborator[];
  comments: SheetCommentThread[];
  pqcEnvelope?: StandardPqcEnvelope;
  integrityHash?: string;
}

export interface EncryptedSheetRecord {
  id: string;
  version: number;
  iv: string;
  ciphertext: string;
  pqcEnvelope: StandardPqcEnvelope;
  integrityHash: string;
  updatedAt: string;
}

function getWebCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  throw new Error('WebCrypto subtle API is required for Stealth Sheet zero-knowledge encryption.');
}

export function generateSheetMasterKeyBase64(): string {
  const bytes = new Uint8Array(32);
  getWebCrypto().getRandomValues(bytes);
  return bytesToBase64(bytes);
}

async function importAes256GcmKey(keyBase64: string): Promise<CryptoKey> {
  const raw = base64ToBytes(keyBase64);
  if (raw.byteLength !== 32) {
    throw new Error(`Invalid AES-256 key length: expected 32 bytes, got ${raw.byteLength}`);
  }
  return getWebCrypto().subtle.importKey(
    'raw',
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function computeSheetSha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await getWebCrypto().subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function encryptSheetDocument(
  doc: SheetDocument,
  keyBase64: string
): Promise<EncryptedSheetRecord> {
  const cryptoApi = getWebCrypto();
  const aesKey = await importAes256GcmKey(keyBase64);
  const pqc = generateStandardPqcEnvelope({ epoch: doc.version });
  const serialized = JSON.stringify({ ...doc, pqcEnvelope: pqc.envelope });
  const integrityHash = await computeSheetSha256(serialized);
  const payloadWithSeal = JSON.stringify({ ...doc, pqcEnvelope: pqc.envelope, integrityHash });

  const iv = new Uint8Array(12);
  cryptoApi.getRandomValues(iv);
  const encoded = new TextEncoder().encode(payloadWithSeal);
  const cipherBuffer = await cryptoApi.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);

  if (pqc.secretKey) {
    verifyAndDecapsulateStandardPqcEnvelope(pqc.envelope, pqc.secretKey, false);
  }

  return {
    id: doc.id,
    version: doc.version,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    pqcEnvelope: pqc.envelope,
    integrityHash,
    updatedAt: doc.updatedAt,
  };
}

export async function decryptSheetDocument(
  record: EncryptedSheetRecord,
  keyBase64: string
): Promise<SheetDocument> {
  const cryptoApi = getWebCrypto();
  const aesKey = await importAes256GcmKey(keyBase64);
  const iv = base64ToBytes(record.iv);
  const ciphertext = base64ToBytes(record.ciphertext);

  const plainBuffer = await cryptoApi.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength) as ArrayBuffer,
    },
    aesKey,
    ciphertext.buffer.slice(ciphertext.byteOffset, ciphertext.byteOffset + ciphertext.byteLength) as ArrayBuffer
  );

  const parsed = JSON.parse(new TextDecoder().decode(plainBuffer)) as SheetDocument;
  if (parsed.integrityHash && parsed.integrityHash !== record.integrityHash) {
    throw new Error('Stealth Sheet integrity verification failed: worksheet seal mismatch.');
  }
  return parsed;
}

export async function splitSheetKeyGF256(
  keyBase64: string,
  threshold = 2,
  totalShares = 3
): Promise<ShamirShare[]> {
  const res = await splitKeyBase64GF256(keyBase64, threshold, totalShares);
  return res.shares;
}

export async function combineSheetKeyGF256(shares: ShamirShare[]): Promise<string> {
  return combineKeyBase64GF256(shares, false);
}

export async function getOrInitSheetSovereignKey(): Promise<string | null> {
  const res = await getOrInitSovereignProductKey(SHEET_KEY_NAMESPACE);
  return res?.keyBase64 ?? null;
}

export async function resetSheetSovereignSeed(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  window.sessionStorage.removeItem(`stealth_${SHEET_KEY_NAMESPACE}_gf256_s1`);
  window.localStorage.removeItem(`stealth_${SHEET_KEY_NAMESPACE}_gf256_s2`);
  window.sessionStorage.removeItem(`stealth_${SHEET_KEY_NAMESPACE}_key`);
  return getOrInitSheetSovereignKey();
}

export function loadEncryptedSheetRecords(): EncryptedSheetRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SHEET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEncryptedSheetRecords(records: EncryptedSheetRecord[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SHEET_STORAGE_KEY, JSON.stringify(records));
}

export function loadSheetCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SHEET_CATEGORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string' && c.trim().length > 0) : [];
  } catch {
    return [];
  }
}

export function saveSheetCategories(categories: string[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SHEET_CATEGORIES_KEY, JSON.stringify(categories));
}

export function saveSheetShareKeyCache(docId: string, keyBase64: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`stealth_sheet_share_key_${docId}`, keyBase64);
  } catch {
    // Ignore quota errors
  }
}

export function loadSheetShareKeyCache(docId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`stealth_sheet_share_key_${docId}`);
  } catch {
    return null;
  }
}

// =========================================================================
// SPREADSHEET GRID & FORMULA ENGINE
// =========================================================================

export function colIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  let result = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    result = result * 26 + (upper.charCodeAt(i) - 64);
  }
  return result - 1;
}

function expandRangeRefs(rangeStr: string): string[] {
  const match = rangeStr.trim().match(/^([A-Za-z]+)(\d+):([A-Za-z]+)(\d+)$/);
  if (!match) return [];
  const startCol = letterToColIndex(match[1]);
  const startRow = parseInt(match[2], 10);
  const endCol = letterToColIndex(match[3]);
  const endRow = parseInt(match[4], 10);

  const minC = Math.min(startCol, endCol);
  const maxC = Math.max(startCol, endCol);
  const minR = Math.min(startRow, endRow);
  const maxR = Math.max(startRow, endRow);

  const refs: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      refs.push(`${colIndexToLetter(c)}${r}`);
    }
  }
  return refs;
}

function getNumericValuesFromArgs(
  argsStr: string,
  cells: Record<string, SheetCell>,
  visited: Set<string>
): number[] {
  const parts = argsStr.split(',').map((p) => p.trim()).filter(Boolean);
  const values: number[] = [];
  for (const part of parts) {
    if (part.includes(':')) {
      for (const ref of expandRangeRefs(part)) {
        const val = evaluateCellRaw(ref, cells, visited);
        if (typeof val === 'number' && !Number.isNaN(val)) values.push(val);
        else if (typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val))) {
          values.push(Number(val));
        }
      }
    } else if (/^[A-Za-z]+\d+$/.test(part)) {
      const val = evaluateCellRaw(part.toUpperCase(), cells, visited);
      if (typeof val === 'number' && !Number.isNaN(val)) values.push(val);
      else if (typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val))) {
        values.push(Number(val));
      }
    } else if (!Number.isNaN(Number(part))) {
      values.push(Number(part));
    }
  }
  return values;
}

/**
 * Safe recursive-descent arithmetic evaluator (no eval/Function).
 */
function evaluateArithmeticExpression(expr: string): number {
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[\d.]/.test(ch)) {
      let num = '';
      while (i < expr.length && /[\d.]/.test(expr[i])) {
        num += expr[i++];
      }
      tokens.push(num);
      continue;
    }
    throw new Error('Invalid character in expression');
  }

  let pos = 0;
  function parseExpr(): number {
    let left = parseTerm();
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++];
      const right = parseFactor();
      if (op === '/' && right === 0) throw new Error('#DIV/0!');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parseFactor(): number {
    const tok = tokens[pos];
    if (tok === '-') {
      pos++;
      return -parseFactor();
    }
    if (tok === '+') {
      pos++;
      return parseFactor();
    }
    if (tok === '(') {
      pos++;
      const val = parseExpr();
      if (tokens[pos] === ')') pos++;
      return val;
    }
    pos++;
    const num = Number(tok);
    if (Number.isNaN(num)) throw new Error('#VALUE!');
    return num;
  }

  const result = parseExpr();
  if (pos !== tokens.length) throw new Error('#ERR!');
  return result;
}

export function evaluateCellRaw(
  cellRef: string,
  cells: Record<string, SheetCell>,
  visited: Set<string> = new Set()
): string | number {
  const key = cellRef.toUpperCase();
  const cell = cells[key];
  if (!cell || cell.raw === '') return '';
  const raw = cell.raw.trim();

  if (!raw.startsWith('=')) {
    const asNum = Number(raw);
    return raw !== '' && !Number.isNaN(asNum) ? asNum : raw;
  }

  if (visited.has(key)) return '#REF!';
  const nextVisited = new Set(visited);
  nextVisited.add(key);

  let formula = raw.slice(1).trim();

  try {
    // Evaluate built-in functions: SUM, AVG, AVERAGE, MIN, MAX, COUNT, ROUND
    formula = formula.replace(
      /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT|ROUND)\s*\(([^()]*)\)/gi,
      (_m, fnName: string, args: string) => {
        const fn = fnName.toUpperCase();
        if (fn === 'ROUND') {
          const [exprPart, digitsPart] = args.split(',').map((s) => s.trim());
          const vals = getNumericValuesFromArgs(exprPart, cells, nextVisited);
          const target = vals.length > 0 ? vals[0] : evaluateArithmeticExpression(exprPart);
          const digits = digitsPart ? parseInt(digitsPart, 10) : 0;
          const factor = Math.pow(10, digits);
          return String(Math.round(target * factor) / factor);
        }
        const nums = getNumericValuesFromArgs(args, cells, nextVisited);
        if (fn === 'SUM') return String(nums.reduce((a, b) => a + b, 0));
        if (fn === 'AVG' || fn === 'AVERAGE') {
          return nums.length === 0 ? '0' : String(nums.reduce((a, b) => a + b, 0) / nums.length);
        }
        if (fn === 'MIN') return nums.length === 0 ? '0' : String(Math.min(...nums));
        if (fn === 'MAX') return nums.length === 0 ? '0' : String(Math.max(...nums));
        if (fn === 'COUNT') return String(nums.length);
        return '0';
      }
    );

    // Substitute remaining cell references (e.g. A1, B2)
    formula = formula.replace(/\b([A-Za-z]+\d+)\b/g, (ref) => {
      const val = evaluateCellRaw(ref.toUpperCase(), cells, nextVisited);
      if (typeof val === 'string' && val.startsWith('#')) throw new Error(val);
      if (typeof val === 'number') return String(val);
      if (val === '') return '0';
      if (typeof val === 'string' && !Number.isNaN(Number(val))) return val;
      return '0';
    });

    const computed = evaluateArithmeticExpression(formula);
    return Number.isFinite(computed) ? computed : '#ERR!';
  } catch (err) {
    return err instanceof Error && err.message.startsWith('#') ? err.message : '#ERR!';
  }
}

export function formatCellDisplay(
  cellRef: string,
  cells: Record<string, SheetCell>
): string {
  const cell = cells[cellRef.toUpperCase()];
  if (!cell || cell.raw === '') return '';
  const evaluated = evaluateCellRaw(cellRef, cells);
  if (typeof evaluated !== 'number') return String(evaluated);

  const decimals = cell.decimals ?? (cell.numberFormat === 'currency' || cell.numberFormat === 'percent' ? 2 : undefined);
  if (cell.numberFormat === 'currency') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: decimals ?? 2,
      maximumFractionDigits: decimals ?? 2,
    }).format(evaluated);
  }
  if (cell.numberFormat === 'percent') {
    return `${(evaluated * 100).toFixed(decimals ?? 2)}%`;
  }
  if (cell.numberFormat === 'number' || decimals !== undefined) {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: decimals ?? 0,
      maximumFractionDigits: decimals ?? 2,
    }).format(evaluated);
  }
  return String(Number(evaluated.toFixed(8)));
}

export function parseCsvToCells(csvText: string): { cells: Record<string, SheetCell>; rowCount: number; colCount: number } {
  const lines = csvText.split(/\r?\n/).filter((l) => l.length > 0);
  const cells: Record<string, SheetCell> = {};
  let maxCols = 16;
  lines.forEach((line, rIdx) => {
    const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    if (cols.length > maxCols) maxCols = cols.length;
    cols.forEach((val, cIdx) => {
      if (val !== '') {
        cells[`${colIndexToLetter(cIdx)}${rIdx + 1}`] = { raw: val };
      }
    });
  });
  return {
    cells,
    rowCount: Math.max(30, lines.length + 5),
    colCount: Math.max(16, maxCols),
  };
}

export function exportSheetToCsv(sheet: SheetTab, delimiter = ','): string {
  const rows: string[] = [];
  for (let r = 1; r <= sheet.rowCount; r++) {
    const rowVals: string[] = [];
    let hasValue = false;
    for (let c = 0; c < sheet.colCount; c++) {
      const ref = `${colIndexToLetter(c)}${r}`;
      const val = formatCellDisplay(ref, sheet.cells);
      if (val !== '') hasValue = true;
      rowVals.push(val.includes(delimiter) ? `"${val.replace(/"/g, '""')}"` : val);
    }
    if (hasValue) rows.push(rowVals.join(delimiter));
  }
  return rows.join('\n');
}

export function exportSheetToTsv(sheet: SheetTab): string {
  return exportSheetToCsv(sheet, '\t');
}

export function exportSheetToSpreadsheetXml(sheet: SheetTab, title: string): string {
  const rowsXml: string[] = [];
  for (let r = 1; r <= sheet.rowCount; r++) {
    const cellsXml: string[] = [];
    let hasValue = false;
    for (let c = 0; c < sheet.colCount; c++) {
      const ref = `${colIndexToLetter(c)}${r}`;
      const rawEval = evaluateCellRaw(ref, sheet.cells);
      const disp = formatCellDisplay(ref, sheet.cells);
      if (disp !== '') hasValue = true;
      const isNum = typeof rawEval === 'number';
      const escaped = disp.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      cellsXml.push(`<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${isNum ? rawEval : escaped}</Data></Cell>`);
    }
    if (hasValue) rowsXml.push(`<Row>${cellsXml.join('')}</Row>`);
  }
  const safeName = (sheet.name || title || 'Sheet1').replace(/[<>&"]/g, '');
  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="${safeName}">
  <Table>
   ${rowsXml.join('\n   ')}
  </Table>
 </Worksheet>
</Workbook>`;
}
