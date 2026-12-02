/**
 * src/lib/notesCrypto.ts
 * Stealth Notes Zero-Knowledge Cryptographic Engine
 * Uses WebCrypto AES-256-GCM, HKDF-SHA256 blind indexing, PBKDF2-SHA256 (600k),
 * GF(2^8) Shamir Secret Sharing, and NIST FIPS 203 ML-KEM-768 PQC encapsulation.
 */

import {
  generateStandardPqcEnvelope,
  verifyAndDecapsulateStandardPqcEnvelope,
  base64ToBytes as pqcBase64ToBytes,
} from './pqcCrypto';
import {
  splitKeyBase64GF256,
  combineKeyBase64GF256,
  type ShamirShare,
  type SplitShamirResult,
} from './shamirCrypto';

export interface NoteChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteAttachment {
  id: string;
  name: string;
  size: number;
  mimeType?: string;
  fileId?: string; // links to Stealth Vault R2 storage object
}

export interface NoteComment {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface NotePayload {
  title: string;
  content: string;
  noteType?: 'text' | 'markdown' | 'checklist' | 'code';
  notebookId?: string | null;
  category?: string;
  tags?: string[];
  checklist?: NoteChecklistItem[];
  attachments?: NoteAttachment[];
  color?: string; // Hex color: '#FFFFFF', '#FEF3C7', etc.
  isPinned?: boolean; // Sticky note / task
  isArchived?: boolean; // Archived
  reminderAt?: string | null; // ISO datetime
  comments?: NoteComment[]; // E2EE encrypted comments
  // Per-note secondary password protection
  hasPassword?: boolean;
  passwordSalt?: string;
  passwordIv?: string;
  encryptedContentWithPassword?: string;
  // Extended Task & Project Management fields
  startDate?: string | null; // ISO datetime
  dueDate?: string | null; // ISO datetime
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  groupName?: string; // e.g. "Sprint 12", "DevOps", "Infrastructure"
  assignedTo?: string; // Name or encrypted handle
  assignee?: string;
  checklistItems?: any[];
  subtasks?: { id: string; title: string; done: boolean }[];
  vaultAttachments?: { id: string; name: string; size: number; fileId: string; mimeType?: string }[];
  updatedAt?: string;
}

export interface EncryptedNoteBundle {
  ciphertextBase64: string;
  ivBase64: string;
}

// ---------------------------------------------------------------------------
// Helpers: Base64 / ArrayBuffer conversion
// ---------------------------------------------------------------------------

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(base64url: string): Uint8Array {
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getSubtle(): SubtleCrypto {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    return window.crypto.subtle;
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error('WebCrypto subtle is not available in current environment');
}

function getRandomValues(array: Uint8Array): Uint8Array {
  if (typeof window !== 'undefined' && window.crypto) {
    return window.crypto.getRandomValues(array);
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    return globalThis.crypto.getRandomValues(array);
  }
  throw new Error('WebCrypto getRandomValues is not available in current environment');
}

// ---------------------------------------------------------------------------
// 1. AES-256-GCM Note Encryption & Decryption
// ---------------------------------------------------------------------------

/**
 * Encrypt note payload into AES-256-GCM ciphertext with random 12-byte IV
 */
export async function encryptNotePayload(
  payload: NotePayload,
  masterKey: CryptoKey
): Promise<EncryptedNoteBundle> {
  const subtle = getSubtle();
  const iv = new Uint8Array(12);
  getRandomValues(iv);

  const encoder = new TextEncoder();
  const plaintextBytes = encoder.encode(JSON.stringify(payload));

  const encryptedBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    masterKey,
    plaintextBytes
  );

  return {
    ciphertextBase64: bytesToBase64(new Uint8Array(encryptedBuffer)),
    ivBase64: bytesToBase64(iv)
  };
}

/**
 * Decrypt AES-256-GCM note ciphertext into JSON NotePayload in RAM
 */
export async function decryptNotePayload(
  ciphertextBase64: string,
  ivBase64: string,
  masterKey: CryptoKey
): Promise<NotePayload> {
  const subtle = getSubtle();
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(ciphertextBase64);

  const decryptedBuffer = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    masterKey,
    ciphertext as BufferSource
  );

  const decoder = new TextDecoder();
  const jsonStr = decoder.decode(decryptedBuffer);
  return JSON.parse(jsonStr) as NotePayload;
}

// ---------------------------------------------------------------------------
// 2. Blind Index Search (HKDF-SHA256)
// ---------------------------------------------------------------------------

/**
 * Compute blind index token for searching keywords without revealing terms
 */
export async function deriveNoteBlindSearchToken(
  term: string,
  masterKey: CryptoKey
): Promise<string> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const termClean = term.trim().toLowerCase();

  let rawKey: BufferSource;
  try {
    rawKey = await subtle.exportKey('raw', masterKey);
  } catch {
    // Non-extractable key fallback: derive deterministic PRF key material from masterKey itself
    const domainBlock = encoder.encode('STEALTH_NOTES_BLIND_INDEX_DERIVE1');
    const derivedCipher = await subtle.encrypt(
      { name: 'AES-GCM', iv: new Uint8Array(12) },
      masterKey,
      domainBlock
    );
    rawKey = new Uint8Array(derivedCipher).slice(0, 32) as BufferSource;
  }

  const baseKey = await subtle.importKey(
    'raw',
    rawKey,
    { name: 'HKDF' },
    false,
    ['deriveBits']
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: encoder.encode('stealth-notes-blind-index-v1'),
      info: encoder.encode(`search:${termClean}`)
    },
    baseKey,
    128
  );

  return bytesToBase64(new Uint8Array(derivedBits));
}

// ---------------------------------------------------------------------------
// 3. Ephemeral Share Key Generation & Serialization
// ---------------------------------------------------------------------------

export async function generateEphemeralNoteKey(): Promise<CryptoKey> {
  const subtle = getSubtle();
  return subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function exportEphemeralKeyUrl(key: CryptoKey): Promise<string> {
  const subtle = getSubtle();
  const exported = await subtle.exportKey('raw', key);
  return toBase64Url(new Uint8Array(exported));
}

export async function importEphemeralKeyUrl(base64url: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const bytes = fromBase64Url(base64url);
  return subtle.importKey(
    'raw',
    bytes as BufferSource,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function importRawMasterKey(rawBase64: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const bytes = base64ToBytes(rawBase64);
  return subtle.importKey(
    'raw',
    bytes as BufferSource,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ---------------------------------------------------------------------------
// 4. Per-Note Password Encryption (Secondary E2EE Envelope)
// ---------------------------------------------------------------------------

/**
 * Derives a 256-bit AES-GCM key from an individual note password using PBKDF2/SHA-256 (600,000 iterations default)
 */
export async function deriveKeyFromPassword(
  password: string,
  saltBytes: Uint8Array,
  iterations = 600000
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes as unknown as BufferSource,
      iterations,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt note content with a specific password
 */
export async function encryptWithNotePassword(
  content: string,
  password: string
): Promise<{ encryptedContent: string; salt: string; iv: string }> {
  const subtle = getSubtle();
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  getRandomValues(salt);
  getRandomValues(iv);

  const key = await deriveKeyFromPassword(password, salt);
  const encoder = new TextEncoder();
  const encryptedBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    encoder.encode(content)
  );

  return {
    encryptedContent: bytesToBase64(new Uint8Array(encryptedBuf)),
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv)
  };
}

/**
 * Decrypt note content locked with an individual note password
 */
export async function decryptWithNotePassword(
  encryptedContent: string,
  password: string,
  saltBase64: string,
  ivBase64: string
): Promise<string> {
  const subtle = getSubtle();
  const salt = base64ToBytes(saltBase64);
  const iv = base64ToBytes(ivBase64);
  const ciphertext = base64ToBytes(encryptedContent);

  let decryptedBuf: ArrayBuffer;
  try {
    const key600k = await deriveKeyFromPassword(password, salt, 600000);
    decryptedBuf = await subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key600k,
      ciphertext as unknown as BufferSource
    );
  } catch {
    // Legacy compatibility for notes encrypted with 100,000 PBKDF2 iterations
    const key100k = await deriveKeyFromPassword(password, salt, 100000);
    decryptedBuf = await subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key100k,
      ciphertext as unknown as BufferSource
    );
  }

  return new TextDecoder().decode(decryptedBuf);
}

// ============================================================================
// NIST FIPS 203: ML-KEM-768 Post-Quantum Key Encapsulation + GF(2^8) Sharding
// ============================================================================

export interface NotesTasksPqcEnvelope {
  mlKemPublicKey: string; // 1184 bytes Base64 (FIPS 203 parameter)
  mlKemCiphertext: string; // 1088 bytes Base64 (FIPS 203 parameter)
  sharedSecretHash: string; // SHA3-256 commitment to encapsulated ML-KEM shared secret
  algorithm: 'NIST-FIPS-203-ML-KEM-768';
  epoch: number;
}

/**
 * Generate real NIST FIPS 203 ML-KEM-768 hybrid keypair and encapsulate AES-256 notes/tasks master key
 */
export async function generateNotesPqcEnvelope(
  recipientPublicKeyB64?: string
): Promise<NotesTasksPqcEnvelope> {
  const { envelope } = generateStandardPqcEnvelope({
    epoch: 1,
    recipientPublicKey: recipientPublicKeyB64
      ? pqcBase64ToBytes(recipientPublicKeyB64)
      : undefined,
  });
  return envelope;
}

/**
 * Generates an ML-KEM-768 Notes/Tasks envelope alongside its decapsulation key.
 */
export async function generateNotesPqcEnvelopeWithSecret(): Promise<{
  envelope: NotesTasksPqcEnvelope;
  sharedSecret: Uint8Array;
  secretKey?: Uint8Array;
}> {
  return generateStandardPqcEnvelope({ epoch: 1 });
}

/**
 * Decapsulates a NotesTasksPqcEnvelope using the ML-KEM-768 secret key.
 */
export function decapsulateNotesPqcEnvelope(
  envelope: Pick<NotesTasksPqcEnvelope, 'mlKemCiphertext' | 'sharedSecretHash'>,
  secretKey: Uint8Array
): Uint8Array {
  return verifyAndDecapsulateStandardPqcEnvelope(envelope, secretKey, false);
}

/**
 * Splits a Stealth Notes & Tasks Base64 master key across k-of-n GF(2^8) Shamir shares.
 */
export async function splitNotesMasterKeyGF256(
  rawKeyBase64: string,
  threshold = 2,
  totalShares = 3
): Promise<SplitShamirResult> {
  return splitKeyBase64GF256(rawKeyBase64, threshold, totalShares);
}

/**
 * Reconstructs a Stealth Notes & Tasks Base64 master key from k GF(2^8) Shamir shares.
 */
export async function combineNotesMasterKeyGF256(shares: ShamirShare[]): Promise<string> {
  return combineKeyBase64GF256(shares, false);
}


