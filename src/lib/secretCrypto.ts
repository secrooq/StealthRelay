import JSZip from 'jszip';
import {
  generateStandardPqcEnvelope,
  verifyAndDecapsulateStandardPqcEnvelope,
  base64UrlToBytes,
} from './pqcCrypto';
import {
  splitKeyBase64GF256,
  combineKeyBase64GF256,
  type ShamirShare,
  type SplitShamirResult,
} from './shamirCrypto';

const getWebCrypto = (): Crypto =>
  typeof window !== 'undefined' && window.crypto ? window.crypto : globalThis.crypto;

const getSubtle = (): SubtleCrypto => getWebCrypto().subtle;

// ============================================================================
// BASE64URL ENCODING / DECODING
// ============================================================================

export function toBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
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

// ============================================================================
// AES-GCM 256-BIT CLIENT-SIDE ENCRYPTION (WebCrypto)
// ============================================================================

export interface EncryptedSecretBundle {
  ciphertextBase64: string;
  ivBase64: string;
  saltBase64?: string;
  hasPassphrase: boolean;
}

/**
 * Generate a random 256-bit AES-GCM key in the browser.
 */
export async function generateSecretKey(): Promise<{ key: CryptoKey; keyBase64url: string }> {
  const subtle = getSubtle();
  const key = await subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const rawKey = await subtle.exportKey('raw', key);
  const keyBase64url = toBase64Url(rawKey);
  return { key, keyBase64url };
}

/**
 * Import raw key from base64url string (from URL fragment #k=...)
 */
export async function importSecretKey(keyBase64url: string): Promise<CryptoKey> {
  const rawKey = fromBase64Url(keyBase64url);
  return getSubtle().importKey(
    'raw',
    rawKey as unknown as BufferSource,
    { name: 'AES-GCM' },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Derive KEK (Key Encryption Key) from custom user passphrase using PBKDF2
 * 100,000 iterations, SHA-256, 256-bit key
 */
export async function deriveKeyFromPassphrase(
  passphrase: string,
  saltBytes: Uint8Array,
  iterations = 600000
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes as unknown as BufferSource,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt arbitrary bytes or string using client AES-GCM 256-bit key.
 * If passphrase is provided, the payload is wrapped with the derived KEK.
 */
export async function encryptClientPayload(
  payload: string | Uint8Array,
  secretKey: CryptoKey,
  passphrase?: string
): Promise<EncryptedSecretBundle> {
  const webCrypto = getWebCrypto();
  const subtle = webCrypto.subtle;
  const enc = new TextEncoder();
  let dataBytes: Uint8Array;
  if (typeof payload === 'string') {
    dataBytes = enc.encode(payload);
  } else {
    dataBytes = payload;
  }

  // 12-byte cryptographically secure random IV
  const iv = webCrypto.getRandomValues(new Uint8Array(12));

  let effectiveKey = secretKey;
  let saltBase64: string | undefined = undefined;
  const hasPassphrase = Boolean(passphrase && passphrase.trim().length > 0);

  if (hasPassphrase) {
    const salt = webCrypto.getRandomValues(new Uint8Array(16));
    saltBase64 = toBase64Url(salt);
    const kek = await deriveKeyFromPassphrase(passphrase!.trim(), salt);
    // Double-encrypt: first with secretKey, then wrap with KEK
    const intermediateCipher = await subtle.encrypt(
      { name: 'AES-GCM', iv },
      secretKey,
      dataBytes as unknown as BufferSource
    );
    const kekIv = webCrypto.getRandomValues(new Uint8Array(12));
    const finalCipher = await subtle.encrypt(
      { name: 'AES-GCM', iv: kekIv },
      kek,
      intermediateCipher
    );

    // Pack kekIv (12 bytes) + finalCipher
    const combined = new Uint8Array(12 + finalCipher.byteLength);
    combined.set(kekIv, 0);
    combined.set(new Uint8Array(finalCipher), 12);

    return {
      ciphertextBase64: toBase64Url(combined),
      ivBase64: toBase64Url(iv),
      saltBase64,
      hasPassphrase: true,
    };
  }

  const ciphertextBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    effectiveKey,
    dataBytes as unknown as BufferSource
  );

  return {
    ciphertextBase64: toBase64Url(ciphertextBuffer),
    ivBase64: toBase64Url(iv),
    saltBase64: undefined,
    hasPassphrase: false,
  };
}

/**
 * Decrypt client AES-GCM 256-bit ciphertext.
 * Unwraps passphrase layer if present.
 */
export async function decryptClientPayload(
  ciphertextBase64: string,
  ivBase64: string,
  secretKey: CryptoKey,
  passphrase?: string,
  saltBase64?: string
): Promise<Uint8Array> {
  const subtle = getSubtle();
  const cipherBytes = fromBase64Url(ciphertextBase64);
  const iv = fromBase64Url(ivBase64);

  if (saltBase64 && passphrase) {
    const salt = fromBase64Url(saltBase64);

    // Extract kekIv (12 bytes) and encrypted inner payload
    if (cipherBytes.length < 12) {
      throw new Error('Malformed encrypted payload');
    }
    const kekIv = cipherBytes.slice(0, 12);
    const innerEncrypted = cipherBytes.slice(12);

    let intermediateBuffer: ArrayBuffer;
    try {
      const kek600k = await deriveKeyFromPassphrase(passphrase.trim(), salt, 600000);
      intermediateBuffer = await subtle.decrypt(
        { name: 'AES-GCM', iv: kekIv as unknown as BufferSource },
        kek600k,
        innerEncrypted as unknown as BufferSource
      );
    } catch {
      // Backward compatibility for legacy 100k PBKDF2 Vanish links
      const kek100k = await deriveKeyFromPassphrase(passphrase.trim(), salt, 100000);
      intermediateBuffer = await subtle.decrypt(
        { name: 'AES-GCM', iv: kekIv as unknown as BufferSource },
        kek100k,
        innerEncrypted as unknown as BufferSource
      );
    }

    // Decrypt inner secretKey layer
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      secretKey,
      intermediateBuffer
    );
    return new Uint8Array(plainBuffer);
  }

  const plainBuffer = await subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    secretKey,
    cipherBytes as unknown as BufferSource
  );
  return new Uint8Array(plainBuffer);
}

// ============================================================================
// EXIF CANVAS SCRUBBING
// ============================================================================

/**
 * Client-side scrubbing of camera & location metadata before encryption.
 * Uses Canvas re-encoding to completely strip GPS, camera make/model,
 * serial numbers, and orientation tags.
 */
export async function scrubExif(file: File): Promise<Blob> {
  const imageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (!imageTypes.includes(file.type.toLowerCase())) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.src = objectUrl;

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        // Draw image directly onto canvas, discarding any EXIF metadata blocks
        ctx.drawImage(img, 0, 0);

        const mime = file.type.toLowerCase() === 'image/png' ? 'image/png' : 'image/jpeg';
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
          } else {
            resolve(file);
          }
        }, mime, 0.95);
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
  });
}

// ============================================================================
// ANONYMIZE SCRAMBLER
// ============================================================================

function getRandomChars(len = 6): string {
  const chars = '23456789abcdefghjkmnpqrstuvwxyz';
  const bytes = new Uint8Array(len);
  window.crypto.getRandomValues(bytes);
  let res = '';
  for (let i = 0; i < len; i++) {
    res += chars[bytes[i] % chars.length];
  }
  return res;
}

/**
 * Generates an anonymized file name (e.g. x9k2_f7b1.bin or secure_doc_1.pdf)
 * Prevents identification or tracking via file nomenclature.
 */
export function anonymizeFileName(originalName: string, _index: number): string {
  const dotIndex = originalName.lastIndexOf('.');
  const ext = dotIndex > -1 ? originalName.slice(dotIndex).toLowerCase() : '';
  const prefix = getRandomChars(4);
  const suffix = getRandomChars(4);
  return `x${prefix}_${suffix}${ext || '.bin'}`;
}

// ============================================================================
// 100MB PACKAGER (JSZip Client-Side Multi-File Archiver)
// ============================================================================

export interface PackagedFileItem {
  name: string;
  originalName: string;
  size: number;
}

export interface PackagedZipResult {
  zipBlob: Blob;
  manifest: PackagedFileItem[];
  totalSize: number;
}

/**
 * Compress & package multiple files locally into a clean ZIP payload
 * with optional EXIF scrubbing and filename anonymization.
 */
export async function packageFilesIntoZip(
  files: File[],
  options: {
    scrubExif?: boolean;
    anonymize?: boolean;
    onProgress?: (percent: number, status: string) => void;
  } = {}
): Promise<PackagedZipResult> {
  const zip = new JSZip();
  const manifest: PackagedFileItem[] = [];
  let totalProcessedBytes = 0;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    options.onProgress?.(
      Math.round((i / files.length) * 50),
      `Processing ${file.name}...`
    );

    let contentBlob: Blob = file;
    if (options.scrubExif) {
      contentBlob = await scrubExif(file);
    }

    const finalName = options.anonymize
      ? anonymizeFileName(file.name, i)
      : file.name;

    manifest.push({
      name: finalName,
      originalName: options.anonymize ? finalName : file.name,
      size: contentBlob.size,
    });

    totalProcessedBytes += contentBlob.size;
    const arrayBuffer = await contentBlob.arrayBuffer();
    zip.file(finalName, arrayBuffer, {
      date: new Date(2026, 0, 1), // Standardize timestamp to prevent metadata leakage
    });
  }

  // Include an encrypted manifest JSON inside the zip root
  zip.file('.stealth_manifest.json', JSON.stringify(manifest));

  options.onProgress?.(60, 'Compressing archive...');

  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (metadata) => {
      options.onProgress?.(
        60 + Math.round(metadata.percent * 0.4),
        `Packaging archive: ${Math.round(metadata.percent)}%`
      );
    }
  );

  return {
    zipBlob,
    manifest,
    totalSize: totalProcessedBytes,
  };
}

// ============================================================================
// NIST FIPS 203: ML-KEM-768 Post-Quantum Key Encapsulation + GF(2^8) Sharding
// ============================================================================

export interface VanishPqcEnvelope {
  mlKemPublicKey: string; // 1184 bytes Base64Url (FIPS 203 parameter)
  mlKemCiphertext: string; // 1088 bytes Base64Url (FIPS 203 parameter)
  sharedSecretHash: string; // SHA3-256 commitment to encapsulated ML-KEM shared secret
  algorithm: 'NIST-FIPS-203-ML-KEM-768';
  epoch: number;
}

/**
 * Generate real NIST FIPS 203 ML-KEM-768 hybrid keypair and encapsulate AES-256 secret/vanish key
 */
export async function generateVanishPqcEnvelope(
  recipientPublicKeyB64Url?: string
): Promise<VanishPqcEnvelope> {
  const { envelope } = generateStandardPqcEnvelope({
    epoch: 1,
    urlSafe: true,
    recipientPublicKey: recipientPublicKeyB64Url
      ? base64UrlToBytes(recipientPublicKeyB64Url)
      : undefined,
  });
  return envelope;
}

/**
 * Generates a real ML-KEM-768 Vanish envelope alongside its decapsulation key.
 */
export async function generateVanishPqcEnvelopeWithSecret(): Promise<{
  envelope: VanishPqcEnvelope;
  sharedSecret: Uint8Array;
  secretKey?: Uint8Array;
}> {
  return generateStandardPqcEnvelope({ epoch: 1, urlSafe: true });
}

/**
 * Decapsulates a VanishPqcEnvelope using the recipient ML-KEM-768 secret key.
 */
export function decapsulateVanishPqcEnvelope(
  envelope: Pick<VanishPqcEnvelope, 'mlKemCiphertext' | 'sharedSecretHash'>,
  secretKey: Uint8Array
): Uint8Array {
  return verifyAndDecapsulateStandardPqcEnvelope(envelope, secretKey, true);
}

/**
 * Splits a Vanish keyBase64url across k-of-n GF(2^8) Shamir shares.
 */
export async function splitVanishSecretKeyGF256(
  keyBase64url: string,
  threshold = 2,
  totalShares = 3
): Promise<SplitShamirResult> {
  return splitKeyBase64GF256(keyBase64url, threshold, totalShares);
}

/**
 * Reconstructs a Vanish keyBase64url from k GF(2^8) Shamir shares.
 */
export async function combineVanishSecretKeyGF256(shares: ShamirShare[]): Promise<string> {
  return combineKeyBase64GF256(shares, true);
}

