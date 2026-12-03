/**
 * src/lib/storageAdapter.ts
 * Enterprise Zero-Knowledge Dual-Storage Engine: Cloudflare R2 + Backblaze B2
 *
 * Routing Policy:
 * - Files < 50 MB (Hot Docs, Contact Cards, Notes, Ephemeral): Cloudflare R2 (`STEALTH_STORAGE`)
 * - Files >= 50 MB, Meeting Recordings, Archival Media: Backblaze B2 S3 (AWS SigV4) with resilient local staging mirror
 * - All payloads are client-side encrypted (AES-256-GCM + ML-KEM-1024 + GF(2^8) Shamir) before transfer.
 */

import { getEnv } from './db';

function getBuiltinModuleSafe(moduleName: string): any {
  try {
    if (typeof process !== 'undefined' && typeof (process as any).getBuiltinModule === 'function') {
      return (process as any).getBuiltinModule(moduleName);
    }
  } catch {}
  return null;
}

function getSafeCwd(): string {
  try {
    if (typeof process !== 'undefined' && typeof process.cwd === 'function') {
      return process.cwd();
    }
  } catch {}
  return '';
}

const textEncoder = new TextEncoder();

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

async function toBytes(value: ArrayBuffer | Uint8Array | Buffer | string): Promise<Uint8Array> {
  if (typeof value === 'string') return textEncoder.encode(value);
  if (value instanceof Uint8Array) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  return new Uint8Array(value);
}

export type VaultStorageBackend = 'r2' | 'b2' | 'b2-local-mirror';

export interface StorageDestinationTicket {
  backend: 'r2' | 'b2';
  bucket: string;
  key: string;
  uploadUrl: string;
  endpoint: string;
  region: string;
  isDirectS3Presigned: boolean;
  expiresInSeconds: number;
}

export function getB2Config() {
  return {
    keyId: (getEnv('B2_APPLICATION_KEY_ID') || process.env.B2_APPLICATION_KEY_ID || '').trim(),
    appKey: (getEnv('B2_APPLICATION_KEY') || process.env.B2_APPLICATION_KEY || '').trim(),
    bucketName: (getEnv('B2_BUCKET_NAME') || process.env.B2_BUCKET_NAME || 'StealthRelay').trim(),
    endpoint: (getEnv('B2_ENDPOINT') || process.env.B2_ENDPOINT || 'https://s3.eu-central-003.backblazeb2.com')
      .trim()
      .replace(/\/+$/, ''),
    region: (getEnv('B2_REGION') || process.env.B2_REGION || 'eu-central-003').trim(),
  };
}

export function isB2Configured(): boolean {
  const b2 = getB2Config();
  return Boolean(b2.keyId && b2.appKey && b2.bucketName && b2.endpoint);
}

export function getB2Diagnostics() {
  const b2 = getB2Config();
  return {
    r2Bound: true,
    b2Configured: isB2Configured(),
    b2KeyIdPresent: Boolean(b2.keyId),
    b2AppKeyPresent: Boolean(b2.appKey),
    b2Bucket: b2.bucketName,
    b2Endpoint: b2.endpoint,
    b2Region: b2.region,
    routingThresholdBytes: 50 * 1024 * 1024,
  };
}

/**
 * Determine the optimal zero-knowledge storage backend based on file size and mime category
 */
export function selectStorageBackend(fileSizeBytes: number, mimeType: string = ''): 'r2' | 'b2' {
  const isVideoOrRecording =
    mimeType.startsWith('video/') ||
    mimeType.includes('recording') ||
    mimeType.includes('tar') ||
    mimeType.includes('zip');
  const isAboveR2WorkerThreshold = fileSizeBytes >= 50 * 1024 * 1024; // 50 MB threshold

  if (isVideoOrRecording || isAboveR2WorkerThreshold) {
    return 'b2';
  }
  return 'r2';
}

async function hmacSha256(key: string | Uint8Array, data: string): Promise<Uint8Array> {
  const rawKey = typeof key === 'string' ? textEncoder.encode(key) : key;
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    rawKey as unknown as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', cryptoKey, textEncoder.encode(data));
  return new Uint8Array(sig);
}

async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === 'string' ? textEncoder.encode(data) : data;
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return toHex(new Uint8Array(digest));
}

function encodeS3PathSegments(key: string): string {
  return key
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function formatAmzDates(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  };
}

async function deriveSigningKey(secretKey: string, dateStamp: string, region: string, service = 's3'): Promise<Uint8Array> {
  const kDate = await hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

/**
 * Build AWS Signature V4 Authorization headers for Backblaze B2 S3-compatible requests.
 */
export async function signS3RequestSigV4(params: {
  method: 'GET' | 'PUT' | 'DELETE' | 'HEAD';
  endpoint: string;
  bucket: string;
  key: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  payload?: Buffer | Uint8Array | string;
  contentType?: string;
}): Promise<{ targetUrl: string; headers: Record<string, string> }> {
  const baseUrl = new URL(params.endpoint);
  const canonicalUri = `/${encodeURIComponent(params.bucket)}/${encodeS3PathSegments(params.key)}`;
  const targetUrl = `${baseUrl.origin}${canonicalUri}`;
  const { amzDate, dateStamp } = formatAmzDates();
  const payloadHash =
    params.payload !== undefined
      ? await sha256Hex(await toBytes(params.payload))
      : await sha256Hex('');

  const headerPairs: Array<[string, string]> = [
    ['host', baseUrl.host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  if (params.contentType) {
    headerPairs.push(['content-type', params.contentType]);
  }
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = headerPairs.map(([k]) => k).join(';');

  const canonicalRequest = [
    params.method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${params.region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await deriveSigningKey(params.secretAccessKey, dateStamp, params.region, 's3');
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const outHeaders: Record<string, string> = {
    Authorization: authorization,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (params.contentType) {
    outHeaders['Content-Type'] = params.contentType;
  }

  return { targetUrl, headers: outHeaders };
}

/**
 * Generate a real AWS SigV4 presigned URL for direct Backblaze B2 S3 upload/download.
 */
export async function createPresignedB2Url(params: {
  key: string;
  method?: 'PUT' | 'GET';
  expiresInSeconds?: number;
}): Promise<{ url: string; isRealSigV4: boolean }> {
  const b2 = getB2Config();
  const expires = Math.max(60, Math.min(86400, params.expiresInSeconds || 3600));
  const method = params.method || 'PUT';

  if (!isB2Configured()) {
    return {
      url: `${b2.endpoint}/${encodeURIComponent(b2.bucketName)}/${encodeS3PathSegments(params.key)}`,
      isRealSigV4: false,
    };
  }

  const baseUrl = new URL(b2.endpoint);
  const canonicalUri = `/${encodeURIComponent(b2.bucketName)}/${encodeS3PathSegments(params.key)}`;
  const { amzDate, dateStamp } = formatAmzDates();
  const credentialScope = `${dateStamp}/${b2.region}/s3/aws4_request`;

  const queryParams: Array<[string, string]> = [
    ['X-Amz-Algorithm', 'AWS4-HMAC-SHA256'],
    ['X-Amz-Credential', `${b2.keyId}/${credentialScope}`],
    ['X-Amz-Date', amzDate],
    ['X-Amz-Expires', String(expires)],
    ['X-Amz-SignedHeaders', 'host'],
  ];
  queryParams.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalQuery = queryParams
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    `host:${baseUrl.host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = await deriveSigningKey(b2.appKey, dateStamp, b2.region, 's3');
  const signature = toHex(await hmacSha256(signingKey, stringToSign));

  return {
    url: `${baseUrl.origin}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`,
    isRealSigV4: true,
  };
}

function getLocalB2FilePath(bucketName: string, key: string): string | null {
  const pathMod = getBuiltinModuleSafe('node:path') || getBuiltinModuleSafe('path');
  const cwd = getSafeCwd();
  if (!pathMod || !cwd) return null;
  const b2Dir = pathMod.join(cwd, '.wrangler', 'state', 'v3', 'b2', bucketName);
  return pathMod.join(b2Dir, encodeURIComponent(key));
}

/**
 * Persist an encrypted Vault object to Cloudflare R2 (`STEALTH_STORAGE`) or Backblaze B2.
 * Falls back cleanly to local B2 staging directory when B2_APPLICATION_KEY is absent or offline.
 */
export async function putVaultObject(params: {
  storage: any;
  key: string;
  data: ArrayBuffer | Uint8Array | Buffer | string;
  preferredBackend: 'r2' | 'b2';
  contentType?: string;
  customMetadata?: Record<string, string>;
}): Promise<{ storageBackend: VaultStorageBackend; key: string }> {
  const buf = await toBytes(params.data);

  if (params.preferredBackend === 'b2') {
    const b2 = getB2Config();
    if (isB2Configured()) {
      try {
        const signed = await signS3RequestSigV4({
          method: 'PUT',
          endpoint: b2.endpoint,
          bucket: b2.bucketName,
          key: params.key,
          region: b2.region,
          accessKeyId: b2.keyId,
          secretAccessKey: b2.appKey,
          payload: buf,
          contentType: params.contentType || 'application/octet-stream',
        });
        const res = await fetch(signed.targetUrl, {
          method: 'PUT',
          headers: signed.headers,
          body: new Uint8Array(buf),
        });
        if (res.ok) {
          return { storageBackend: 'b2', key: params.key };
        }
      } catch {
        // Offline / local sandbox fallback below
      }
    }

    // Local B2 mirror staging store (when B2 appKey missing or offline in local dev)
    const fsMod = getBuiltinModuleSafe('node:fs/promises') || getBuiltinModuleSafe('fs/promises');
    const pathMod = getBuiltinModuleSafe('node:path') || getBuiltinModuleSafe('path');
    const filePath = getLocalB2FilePath(b2.bucketName, params.key);
    if (fsMod && pathMod && filePath) {
      await fsMod.mkdir(pathMod.dirname(filePath), { recursive: true });
      await fsMod.writeFile(filePath, buf);
      return { storageBackend: 'b2-local-mirror', key: params.key };
    }
    throw new Error('Backblaze B2 upload failed and local mirror is unavailable in Edge runtime');
  }

  // Cloudflare R2 primary
  await params.storage.put(params.key, buf, {
    httpMetadata: params.contentType ? { contentType: params.contentType } : undefined,
    customMetadata: params.customMetadata,
  });
  return { storageBackend: 'r2', key: params.key };
}

/**
 * Retrieve an encrypted Vault object from R2, remote Backblaze B2, or local B2 mirror.
 */
export async function getVaultObject(params: {
  storage: any;
  key: string;
  backendHint?: string | null;
}): Promise<{ data: Uint8Array; backend: VaultStorageBackend } | null> {
  const hint = params.backendHint || 'r2';
  const b2 = getB2Config();

  const tryReadLocalB2 = async () => {
    try {
      const fsMod = getBuiltinModuleSafe('node:fs/promises') || getBuiltinModuleSafe('fs/promises');
      const filePath = getLocalB2FilePath(b2.bucketName, params.key);
      if (!fsMod || !filePath) return null;
      const data = await fsMod.readFile(filePath);
      return { data: new Uint8Array(data), backend: 'b2-local-mirror' as VaultStorageBackend };
    } catch {
      return null;
    }
  };

  const tryReadRemoteB2 = async () => {
    if (!isB2Configured()) return null;
    try {
      const signed = await signS3RequestSigV4({
        method: 'GET',
        endpoint: b2.endpoint,
        bucket: b2.bucketName,
        key: params.key,
        region: b2.region,
        accessKeyId: b2.keyId,
        secretAccessKey: b2.appKey,
      });
      const res = await fetch(signed.targetUrl, { method: 'GET', headers: signed.headers });
      if (res.ok) {
        const ab = await res.arrayBuffer();
        return { data: new Uint8Array(ab), backend: 'b2' as VaultStorageBackend };
      }
    } catch {}
    return null;
  };

  const tryReadR2 = async () => {
    try {
      const obj = await params.storage.get(params.key);
      if (obj) {
        const ab = await obj.arrayBuffer();
        return { data: new Uint8Array(ab), backend: 'r2' as VaultStorageBackend };
      }
    } catch {}
    return null;
  };

  if (hint === 'b2' || hint === 'b2-local-mirror') {
    return (await tryReadRemoteB2()) || (await tryReadLocalB2()) || (await tryReadR2());
  }

  return (await tryReadR2()) || (await tryReadLocalB2()) || (await tryReadRemoteB2());
}

/**
 * Delete an encrypted Vault object from its storage backend(s).
 */
export async function deleteVaultObject(params: {
  storage: any;
  key: string;
  backendHint?: string | null;
}): Promise<void> {
  const b2 = getB2Config();

  if (params.backendHint !== 'r2' && isB2Configured()) {
    try {
      const signed = await signS3RequestSigV4({
        method: 'DELETE',
        endpoint: b2.endpoint,
        bucket: b2.bucketName,
        key: params.key,
        region: b2.region,
        accessKeyId: b2.keyId,
        secretAccessKey: b2.appKey,
      });
      await fetch(signed.targetUrl, { method: 'DELETE', headers: signed.headers });
    } catch {}
  }

  try {
    const fsMod = getBuiltinModuleSafe('node:fs/promises') || getBuiltinModuleSafe('fs/promises');
    const filePath = getLocalB2FilePath(b2.bucketName, params.key);
    if (fsMod && filePath) {
      await fsMod.unlink(filePath);
    }
  } catch {}

  try {
    await params.storage.delete(params.key);
  } catch {}
}

/**
 * Generate a secure upload ticket for client-side encrypted payloads
 */
export async function createUploadTicket(params: {
  userId: string;
  fileId: string;
  fileSizeBytes: number;
  mimeType?: string;
  targetCategory?: 'vault' | 'recording' | 'vanish' | 'attachment';
}): Promise<StorageDestinationTicket> {
  const backend = selectStorageBackend(params.fileSizeBytes, params.mimeType);
  const category = params.targetCategory || 'vault';
  const objectKey = `${category}/${params.userId}/${params.fileId}.enc`;

  if (backend === 'b2') {
    const b2 = getB2Config();
    const presigned = await createPresignedB2Url({
      key: objectKey,
      method: 'PUT',
      expiresInSeconds: 3600,
    });

    return {
      backend: 'b2',
      bucket: b2.bucketName,
      key: objectKey,
      uploadUrl: presigned.url,
      endpoint: b2.endpoint,
      region: b2.region,
      isDirectS3Presigned: presigned.isRealSigV4,
      expiresInSeconds: 3600,
    };
  }

  // Cloudflare R2 default
  return {
    backend: 'r2',
    bucket: 'stealth-vault-storage',
    key: objectKey,
    uploadUrl: `/api/vault/upload?fileId=${encodeURIComponent(params.fileId)}`,
    endpoint: 'https://r2.cloudflarestorage.com',
    region: 'auto',
    isDirectS3Presigned: false,
    expiresInSeconds: 3600,
  };
}
