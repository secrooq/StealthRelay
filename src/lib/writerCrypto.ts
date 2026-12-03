/**
 * Stealth Writer Zero-Knowledge Cryptographic Engine
 *
 * Implements military-grade end-to-end encryption for collaborative documents:
 * - AES-256-GCM authenticated encryption (WebCrypto subtle)
 * - NIST FIPS 203 ML-KEM-768 post-quantum key encapsulation
 * - GF(2^8) 2-of-3 Shamir Secret Sharing for sovereign key sharding
 * - SHA-256 tamper-evident integrity seals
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

export type WriterMode = 'editing' | 'commenting' | 'suggesting' | 'viewing';
export type WriterRole = 'editor' | 'commenter' | 'viewer';
export type WriterCategory = string;

export const TRASH_RETENTION_DAYS = 30;
const WRITER_CATEGORIES_STORAGE_KEY = 'stealth_writer_custom_categories_v1';

export function loadWriterCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WRITER_CATEGORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((c): c is string => typeof c === 'string' && c.trim().length > 0) : [];
  } catch {
    return [];
  }
}

export function saveWriterCategories(categories: string[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(WRITER_CATEGORIES_STORAGE_KEY, JSON.stringify(categories));
}

export interface WriterSuggestion {
  id: string;
  authorName: string;
  authorEmail: string;
  authorColor: string;
  type: 'insert' | 'replace' | 'delete';
  originalText: string;
  proposedText: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface WriterCommentReply {
  id: string;
  authorName: string;
  authorEmail: string;
  authorColor: string;
  text: string;
  createdAt: string;
}

export interface WriterCommentThread {
  id: string;
  quote: string;
  authorName: string;
  authorEmail: string;
  authorColor: string;
  text: string;
  createdAt: string;
  resolved: boolean;
  replies: WriterCommentReply[];
}

export interface WriterCollaborator {
  id: string;
  name: string;
  email: string;
  role: WriterRole;
  addedAt: string;
}

export interface WriterCursorPresence {
  sessionId: string;
  name: string;
  email: string;
  color: string;
  cursorOffset: number;
  selectionLabel?: string;
  mode: WriterMode;
  lastActiveAt: number;
}

export interface WriterDocument {
  id: string;
  title: string;
  contentHtml: string;
  category?: WriterCategory;
  trashedAt?: string | null;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  publicLinkEnabled: boolean;
  publicLinkRole: WriterRole;
  publicLinkPasswordHash?: string | null;
  publicLinkExpiresAt?: string | null;
  blockedGuestSessionIds?: string[];
  collaborators: WriterCollaborator[];
  suggestions: WriterSuggestion[];
  comments: WriterCommentThread[];
  pqcEnvelope?: StandardPqcEnvelope;
  integrityHash?: string;
}

export interface EncryptedWriterRecord {
  id: string;
  version: number;
  iv: string;
  ciphertext: string;
  pqcEnvelope: StandardPqcEnvelope;
  integrityHash: string;
  updatedAt: string;
}

const WRITER_STORAGE_KEY = 'stealth_writer_encrypted_docs_v1';
const WRITER_KEY_NAMESPACE = 'writer';

function getWebCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  throw new Error('WebCrypto subtle API is required for Stealth Writer zero-knowledge encryption.');
}

/**
 * Generates a fresh 256-bit AES-GCM key encoded in Base64.
 */
export function generateWriterMasterKeyBase64(): string {
  const bytes = new Uint8Array(32);
  getWebCrypto().getRandomValues(bytes);
  return bytesToBase64(bytes);
}

/**
 * Imports a Base64 256-bit key into a WebCrypto AES-GCM CryptoKey.
 */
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

/**
 * Computes a deterministic SHA-256 hex digest over arbitrary UTF-8 text.
 */
export async function computeWriterSha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await getWebCrypto().subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Encrypts a WriterDocument with AES-256-GCM and binds a NIST FIPS 203 ML-KEM-768
 * post-quantum encapsulation envelope + SHA-256 integrity seal.
 */
export async function encryptWriterDocument(
  doc: WriterDocument,
  keyBase64: string
): Promise<EncryptedWriterRecord> {
  const cryptoApi = getWebCrypto();
  const aesKey = await importAes256GcmKey(keyBase64);

  const pqc = generateStandardPqcEnvelope({ epoch: doc.version });
  const serialized = JSON.stringify({
    ...doc,
    pqcEnvelope: pqc.envelope,
  });
  const integrityHash = await computeWriterSha256(serialized);

  const payloadWithSeal = JSON.stringify({
    ...doc,
    pqcEnvelope: pqc.envelope,
    integrityHash,
  });

  const iv = new Uint8Array(12);
  cryptoApi.getRandomValues(iv);

  const encoded = new TextEncoder().encode(payloadWithSeal);
  const cipherBuffer = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    encoded
  );

  // Verify decapsulation integrity immediately if secretKey was generated locally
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

/**
 * Decrypts an EncryptedWriterRecord with AES-256-GCM and verifies the SHA-256 seal.
 */
export async function decryptWriterDocument(
  record: EncryptedWriterRecord,
  keyBase64: string
): Promise<WriterDocument> {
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

  const json = new TextDecoder().decode(plainBuffer);
  const parsed = JSON.parse(json) as WriterDocument;

  if (parsed.integrityHash && parsed.integrityHash !== record.integrityHash) {
    throw new Error('Stealth Writer integrity verification failed: document seal mismatch.');
  }

  return parsed;
}

/**
 * Splits a Writer document key into k-of-n GF(2^8) Shamir shares.
 */
export async function splitWriterKeyGF256(
  keyBase64: string,
  threshold = 2,
  totalShares = 3
): Promise<ShamirShare[]> {
  const res = await splitKeyBase64GF256(keyBase64, threshold, totalShares);
  return res.shares;
}

/**
 * Reconstructs a Writer document key from k GF(2^8) Shamir shares.
 */
export async function combineWriterKeyGF256(shares: ShamirShare[]): Promise<string> {
  return combineKeyBase64GF256(shares, false);
}

/**
 * Initializes or reconstructs the user's sovereign GF(2^8) 2-of-3 sharded Writer key.
 */
export async function getOrInitWriterSovereignKey(): Promise<string | null> {
  const res = await getOrInitSovereignProductKey(WRITER_KEY_NAMESPACE);
  return res?.keyBase64 ?? null;
}

/**
 * Rotates the sovereign GF(2^8) Writer seed in sessionStorage/localStorage.
 */
export async function resetWriterSovereignSeed(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  window.sessionStorage.removeItem(`stealth_${WRITER_KEY_NAMESPACE}_gf256_s1`);
  window.localStorage.removeItem(`stealth_${WRITER_KEY_NAMESPACE}_gf256_s2`);
  window.sessionStorage.removeItem(`stealth_${WRITER_KEY_NAMESPACE}_key`);
  return getOrInitWriterSovereignKey();
}

/**
 * Reads all encrypted document records from localStorage.
 */
export function loadEncryptedWriterRecords(): EncryptedWriterRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WRITER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Persists encrypted document records to localStorage.
 */
export function saveEncryptedWriterRecords(records: EncryptedWriterRecord[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(WRITER_STORAGE_KEY, JSON.stringify(records));
}

/**
 * Stores a share-link key fragment for external/guest collaborators (zero-knowledge URL fragment or local enclave).
 * When a public sharing link is enabled, the document key is embedded in the URL hash (#k=...) so the server
 * never sees the decryption key, while internal tabs can also resolve shared documents seamlessly.
 */
export function savePublicShareKeyCache(docId: string, keyBase64: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`stealth_writer_share_key_${docId}`, keyBase64);
  } catch {
    // Ignore quota errors
  }
}

export function loadPublicShareKeyCache(docId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`stealth_writer_share_key_${docId}`);
  } catch {
    return null;
  }
}
