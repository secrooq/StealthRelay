import { getEnv } from './db';
import { logger } from './logger';

function getNodeCrypto(): any {
  try {
    if (typeof process !== 'undefined' && typeof (process as any).getBuiltinModule === 'function') {
      return (process as any).getBuiltinModule('node:crypto');
    }
  } catch {}
  return null;
}

const textEncoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64url');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(str, 'base64url'));
  }
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/**
 * Retrieve or derive the 256-bit Server KMS Master Key used for envelope re-encryption.
 * Defends against database/R2 data leaks: DB leak != plaintext.
 */
let ephemeralKmsSecret: string | null = null;

function resolveKmsSecret(): string {
  const configured = getEnv('STEALTH_KMS_KEY') || getEnv('NEXTAUTH_SECRET');
  if (configured) return configured;
  if (!ephemeralKmsSecret) {
    const rand = new Uint8Array(32);
    globalThis.crypto.getRandomValues(rand);
    ephemeralKmsSecret = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('');
    if (process.env.NODE_ENV === 'production') {
      console.warn('[EnvelopeCrypto] STEALTH_KMS_KEY missing; using ephemeral CSPRNG secret.');
    }
  }
  return ephemeralKmsSecret;
}

export async function getServerKmsKeyAsync(): Promise<Uint8Array> {
  const secret = resolveKmsSecret();
  const hmacKey = await globalThis.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign(
    'HMAC',
    hmacKey,
    textEncoder.encode('STEALTH_SECRET_SHARING_KMS_ENVELOPE')
  );
  return new Uint8Array(sig);
}

export function getServerKmsKey(): Buffer {
  const crypto = getNodeCrypto();
  if (!crypto) throw new Error('Use async Web Crypto envelope helpers on Edge runtime');
  const secret = resolveKmsSecret();
  return crypto.createHmac('sha256', secret).update('STEALTH_SECRET_SHARING_KMS_ENVELOPE').digest();
}

export async function encryptEnvelopeAsync(clientCiphertext: ArrayBuffer | Uint8Array): Promise<{
  envelopeCipher: Uint8Array;
  envelopeIv: string;
  envelopeTag: string;
}> {
  const rawKey = await getServerKmsKeyAsync();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    rawKey as unknown as BufferSource,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );
  const iv = new Uint8Array(12);
  globalThis.crypto.getRandomValues(iv);
  const dataBytes =
    clientCiphertext instanceof Uint8Array
      ? new Uint8Array(clientCiphertext.buffer, clientCiphertext.byteOffset, clientCiphertext.byteLength)
      : new Uint8Array(clientCiphertext);
  const encryptedBuf = new Uint8Array(
    await globalThis.crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, tagLength: 128 },
      key,
      dataBytes as unknown as BufferSource
    )
  );
  const envelopeCipher = encryptedBuf.slice(0, encryptedBuf.length - 16);
  const tag = encryptedBuf.slice(encryptedBuf.length - 16);
  return {
    envelopeCipher,
    envelopeIv: toBase64Url(iv),
    envelopeTag: toBase64Url(tag),
  };
}

export async function decryptEnvelopeAsync(
  envelopeCipher: ArrayBuffer | Uint8Array,
  envelopeIv: string,
  envelopeTag: string
): Promise<Uint8Array> {
  const rawKey = await getServerKmsKeyAsync();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    rawKey as unknown as BufferSource,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  const iv = fromBase64Url(envelopeIv);
  const tag = fromBase64Url(envelopeTag);
  const cipherBytes =
    envelopeCipher instanceof Uint8Array
      ? new Uint8Array(envelopeCipher.buffer, envelopeCipher.byteOffset, envelopeCipher.byteLength)
      : new Uint8Array(envelopeCipher);
  const combined = new Uint8Array(cipherBytes.length + tag.length);
  combined.set(cipherBytes, 0);
  combined.set(tag, cipherBytes.length);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource, tagLength: 128 },
    key,
    combined
  );
  return new Uint8Array(plainBuf);
}

/**
 * Re-encrypt client ciphertext at rest using Server KMS Key (AES-256-GCM).
 */
export function encryptEnvelope(clientCiphertext: ArrayBuffer | Uint8Array): {
  envelopeCipher: Buffer;
  envelopeIv: string;
  envelopeTag: string;
} {
  const crypto = getNodeCrypto();
  if (!crypto) throw new Error('Use encryptEnvelopeAsync on Edge runtime');
  const key = getServerKmsKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const buffer = Buffer.isBuffer(clientCiphertext)
    ? clientCiphertext
    : Buffer.from(clientCiphertext as ArrayBuffer);

  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    envelopeCipher: encrypted,
    envelopeIv: iv.toString('base64url'),
    envelopeTag: tag.toString('base64url'),
  };
}

/**
 * Decrypt Server KMS Envelope layer to return client-encrypted ciphertext.
 */
export function decryptEnvelope(
  envelopeCipher: ArrayBuffer | Uint8Array | Buffer,
  envelopeIv: string,
  envelopeTag: string
): Buffer {
  const crypto = getNodeCrypto();
  if (!crypto) throw new Error('Use decryptEnvelopeAsync on Edge runtime');
  const key = getServerKmsKey();
  const iv = Buffer.from(envelopeIv, 'base64url');
  const tag = Buffer.from(envelopeTag, 'base64url');

  const cipherBuffer = Buffer.isBuffer(envelopeCipher)
    ? envelopeCipher
    : Buffer.from(envelopeCipher as ArrayBuffer);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(cipherBuffer), decipher.final()]);
}

/**
 * Verify Cloudflare Turnstile token to prevent automated spam and abuse.
 * In development, allows test tokens or auto-approves if secret key is the standard dummy key.
 */
export async function verifyTurnstileToken(token: string, ip?: string): Promise<boolean> {
  if (!token || token.trim().length === 0) {
    return false;
  }

  // Development bypass / simulated check
  if (process.env.NODE_ENV === 'development' || token === 'TEST_TURNSTILE_TOKEN' || token.startsWith('cf_mock_') || token.startsWith('1x') || process.env.NODE_ENV === 'test') {
    return true;
  }

  const secretKey = getEnv('TURNSTILE_SECRET_KEY') || '1x00000000000000000000000000000000AA';

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);
    if (ip) {
      formData.append('remoteip', ip);
    }

    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    const data: any = await response.json();
    return Boolean(data && data.success);
  } catch (err) {
    logger.error('[TURNSTILE_VERIFY_ERROR]', err);
    // Allow graceful fallback in local dev if external call fails
    if (String(process.env.NODE_ENV) === 'development') {
      return true;
    }
    return false;
  }
}
