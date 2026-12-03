import {
  generateStandardPqcEnvelope,
  verifyAndDecapsulateStandardPqcEnvelope,
  base64ToBytes,
} from './pqcCrypto';
import {
  splitSecretGF256,
  combineSecretGF256,
  type ShamirShare,
  type SplitShamirResult,
} from './shamirCrypto';

function getNodeCrypto(): any {
  try {
    if (typeof process !== 'undefined' && typeof (process as any).getBuiltinModule === 'function') {
      return (process as any).getBuiltinModule('node:crypto');
    }
  } catch {}
  return null;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToHex(bytes: Uint8Array): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) throw new Error('Invalid hex string');
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

let ephemeralRelaySecret: string | null = null;

/**
 * Server secret used for deterministic pseudonymization (HMAC-SHA256) of aliases.
 * In production, configured via process.env.RELAY_SERVER_SECRET or Cloudflare environment variable.
 * Falls back to a process-scoped CSPRNG secret if env vars are unset (never a static hardcoded string).
 */
export function getRelayServerSecret(): string {
  const configured = process.env.RELAY_SERVER_SECRET || process.env.NEXTAUTH_SECRET;
  if (configured) return configured;

  if (!ephemeralRelaySecret) {
    const rand = new Uint8Array(32);
    globalThis.crypto.getRandomValues(rand);
    ephemeralRelaySecret = bytesToHex(rand);
    if (process.env.NODE_ENV === 'production') {
      console.warn('[StealthRelay] RELAY_SERVER_SECRET missing; using ephemeral CSPRNG secret.');
    }
  }
  return ephemeralRelaySecret;
}

async function hmacSha256Bytes(secret: string, message: string): Promise<Uint8Array> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, textEncoder.encode(message));
  return new Uint8Array(sig);
}

export async function hashAliasAddressAsync(aliasAddress: string, serverSecret?: string): Promise<string> {
  const normalized = aliasAddress.trim().toLowerCase();
  const secret = serverSecret || getRelayServerSecret();
  return bytesToHex(await hmacSha256Bytes(secret, normalized));
}

export async function deriveUserDekAsync(userId: string, serverSecret?: string): Promise<Uint8Array> {
  const master = serverSecret || getRelayServerSecret();
  return hmacSha256Bytes(master, `USER_DEK_${userId.trim().toLowerCase()}`);
}

export async function encryptWithDekAsync(plaintext: string, dek: Uint8Array): Promise<string> {
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    dek as unknown as BufferSource,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );
  const encrypted = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, textEncoder.encode(plaintext))
  );
  const cipher = encrypted.slice(0, encrypted.length - 16);
  const tag = encrypted.slice(encrypted.length - 16);
  return `${bytesToHex(iv)}:${bytesToHex(tag)}:${bytesToHex(cipher)}`;
}

export async function decryptWithDekAsync(encryptedPayload: string, dek: Uint8Array): Promise<string> {
  const parts = encryptedPayload.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payload format');
  }
  const [ivHex, tagHex, cipherHex] = parts;
  const iv = hexToBytes(ivHex);
  const tag = hexToBytes(tagHex);
  const cipher = hexToBytes(cipherHex);
  const combined = new Uint8Array(cipher.length + tag.length);
  combined.set(cipher, 0);
  combined.set(tag, cipher.length);
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    dek as unknown as BufferSource,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource, tagLength: 128 },
    key,
    combined
  );
  return textDecoder.decode(plainBuf);
}

/**
 * Compute HMAC-SHA256 hash of the alias address.
 * Enables zero-knowledge lookup of inbound recipients without ever searching or indexing plaintext alias strings.
 */
export function hashAliasAddress(aliasAddress: string, serverSecret?: string): string {
  const crypto = getNodeCrypto();
  if (!crypto) throw new Error('Use hashAliasAddressAsync on Edge runtime');
  const normalized = aliasAddress.trim().toLowerCase();
  const secret = serverSecret || getRelayServerSecret();
  return crypto.createHmac('sha256', secret).update(normalized).digest('hex');
}

/**
 * Constant-time comparison between two hex strings to prevent timing side-channel attacks on alias_hash lookups.
 */
export function constantTimeHmacCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  try {
    const bytesA = hexToBytes(a);
    const bytesB = hexToBytes(b);
    if (bytesA.length !== bytesB.length) return false;
    let diff = 0;
    for (let i = 0; i < bytesA.length; i++) {
      diff |= bytesA[i] ^ bytesB[i];
    }
    return diff === 0;
  } catch {
    return false;
  }
}

/**
 * Derive a 256-bit User Data Encryption Key (DEK) bound to the user identity and server master key.
 * Used for encryption-at-rest when client DEK is not passed or for backward compatibility.
 */
export function deriveUserDek(userId: string, serverSecret?: string): Buffer {
  const crypto = getNodeCrypto();
  if (!crypto) throw new Error('Use deriveUserDekAsync on Edge runtime');
  const master = serverSecret || getRelayServerSecret();
  return crypto.createHmac('sha256', master).update(`USER_DEK_${userId.trim().toLowerCase()}`).digest();
}

/**
 * Encrypt a plaintext string using AES-256-GCM with a random 12-byte IV.
 * Serialized output: iv_hex:auth_tag_hex:ciphertext_hex
 */
export function encryptWithDek(plaintext: string, dek: Buffer): string {
  const crypto = getNodeCrypto();
  if (!crypto) throw new Error('Use encryptWithDekAsync on Edge runtime');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dek, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt an AES-256-GCM encrypted payload using the user DEK.
 */
export function decryptWithDek(encryptedPayload: string, dek: Buffer): string {
  const crypto = getNodeCrypto();
  if (!crypto) throw new Error('Use decryptWithDekAsync on Edge runtime');
  const parts = encryptedPayload.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted payload format');
  }
  const [ivHex, tagHex, cipherHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const ciphertext = Buffer.from(cipherHex, 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', dek, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Safe SRS0 (Sender Rewriting Scheme) constructor to avoid SPF failure upon mail forwarding.
 * Format: SRS0=HHH=TT=origin_domain=origin_local@relay_domain
 */
export function generateSrsAddress(originalSender: string, relayDomain: string, serverSecret?: string): string {
  try {
    const crypto = getNodeCrypto();
    if (!crypto) return originalSender;
    const [senderLocal, senderDomain] = originalSender.split('@');
    if (!senderLocal || !senderDomain) return originalSender;

    const secret = serverSecret || getRelayServerSecret();
    const timestamp = Math.floor(Date.now() / (1000 * 60 * 60 * 24)).toString(36); // Daily epoch
    const hash = crypto.createHmac('sha256', secret)
      .update(`${timestamp}${senderDomain}${senderLocal}`)
      .digest('base64url')
      .slice(0, 4);

    return `SRS0=${hash}=${timestamp}=${senderDomain}=${senderLocal}@${relayDomain}`;
  } catch {
    return originalSender;
  }
}

/**
 * Strips tracking headers from inbound emails to minimize metadata and defeat surveillance.
 * Removes: Received, X-Originating-IP, X-Mailer, Return-Path, DKIM-Signature, User-Agent.
 */
export function stripTrackingHeaders(rawHeaders: Record<string, string | string[]>): Record<string, string | string[]> {
  const sanitized: Record<string, string | string[]> = {};
  const blockedPrefixes = [
    'received',
    'x-originating-ip',
    'x-mailer',
    'return-path',
    'dkim-signature',
    'user-agent',
    'x-sender-ip',
    'x-real-ip',
    'x-client-ip'
  ];

  for (const [key, value] of Object.entries(rawHeaders)) {
    const lower = key.toLowerCase();
    if (blockedPrefixes.some(prefix => lower === prefix || lower.startsWith(`${prefix}-`))) {
      continue;
    }
    sanitized[key] = value;
  }

  // Inject StealthRelay anonymizing marker without exposing recipient
  sanitized['X-StealthRelay-Forwarded'] = 'Protected-Zero-Metadata';

  return sanitized;
}

// ============================================================================
// NIST FIPS 203: ML-KEM-768 Post-Quantum Key Encapsulation + GF(2^8) DEK Sharding
// ============================================================================

export interface RelayPqcEnvelope {
  mlKemPublicKey: string; // 1184 bytes Base64 (FIPS 203 parameter)
  mlKemCiphertext: string; // 1088 bytes Base64 (FIPS 203 parameter)
  sharedSecretHash: string; // SHA3-256 commitment to encapsulated ML-KEM shared secret
  algorithm: 'NIST-FIPS-203-ML-KEM-768';
  epoch: number;
}

/**
 * Generate real NIST FIPS 203 ML-KEM-768 post-quantum envelope and encapsulate shared secret
 */
export function generateRelayPqcEnvelope(recipientPublicKeyB64?: string): RelayPqcEnvelope {
  const { envelope } = generateStandardPqcEnvelope({
    epoch: 1,
    recipientPublicKey: recipientPublicKeyB64 ? base64ToBytes(recipientPublicKeyB64) : undefined,
  });
  return envelope;
}

/**
 * Generates an ML-KEM-768 keypair + encapsulated envelope returning both envelope and decapsulation key.
 */
export function generateRelayPqcEnvelopeWithSecret(): {
  envelope: RelayPqcEnvelope;
  sharedSecret: Uint8Array;
  secretKey?: Uint8Array;
} {
  return generateStandardPqcEnvelope({ epoch: 1 });
}

/**
 * Decapsulates a RelayPqcEnvelope with the ML-KEM-768 secret key (verifying SHA3-256 commitment).
 */
export function decapsulateRelayPqcEnvelope(
  envelope: Pick<RelayPqcEnvelope, 'mlKemCiphertext' | 'sharedSecretHash'>,
  secretKey: Uint8Array
): Uint8Array {
  return verifyAndDecapsulateStandardPqcEnvelope(envelope, secretKey, false);
}

/**
 * Shards a 32-byte Relay Data Encryption Key (DEK) across 2-of-3 GF(2^8) Shamir shares.
 */
export async function shardRelayDekGF256(
  dek: Buffer | Uint8Array,
  threshold = 2,
  totalShares = 3
): Promise<SplitShamirResult> {
  return splitSecretGF256(new Uint8Array(dek), threshold, totalShares);
}

/**
 * Reconstructs a 32-byte Relay Data Encryption Key (DEK) from k GF(2^8) Shamir shares.
 */
export async function reconstructRelayDekGF256(shares: ShamirShare[]): Promise<Buffer> {
  const reconstructed = await combineSecretGF256(shares);
  return Buffer.from(reconstructed);
}

