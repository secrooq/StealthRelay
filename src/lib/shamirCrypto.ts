/**
 * src/lib/shamirCrypto.ts
 * Information-Theoretic Shamir's Secret Sharing (SSS) over Galois Field GF(2^8)
 *
 * NIST & Information Security Properties:
 * - Information-Theoretic Security: Having k-1 shares gives ZERO bits of information about the secret.
 * - Galois Field GF(2^8) arithmetic with irreducible reduction polynomial: x^8 + x^4 + x^3 + x + 1 (0x11B - Rijndael AES field).
 * - Multi-Enclave Key Sharding: Splits 256-bit DEK / PQC master keys into 2-of-3 or k-of-n threshold shards.
 * - Dual-Storage Sharding: Shard 1 (Local Client Enclave), Shard 2 (Cloudflare R2), Shard 3 (Backblaze B2).
 */

// Exponential and Logarithm lookup tables for constant-time GF(2^8) multiplication
const GF_EXP: Uint8Array = new Uint8Array(512);
const GF_LOG: Uint8Array = new Uint8Array(256);

(function initGaloisTables() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_EXP[i + 255] = x;
    GF_LOG[x] = i;
    // Multiplication by generator alpha = 3 (0x03) in Rijndael field x^8 + x^4 + x^3 + x + 1 (0x11b)
    let x2 = x << 1;
    if (x2 & 0x100) {
      x2 ^= 0x11b;
    }
    x = x2 ^ x;
  }
  GF_LOG[0] = 0; // log(0) is mathematically undefined; mapped to 0 safely
})();

function gfAdd(a: number, b: number): number {
  return a ^ b;
}

function gfSub(a: number, b: number): number {
  return a ^ b; // In characteristic 2, addition and subtraction are identical (XOR)
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function gfDiv(a: number, b: number): number {
  if (b === 0) {
    throw new Error('Galois Division by Zero: Malformed share verification');
  }
  if (a === 0) return 0;
  return GF_EXP[(GF_LOG[a] - GF_LOG[b] + 255) % 255];
}

export interface ShamirShare {
  index: number; // 1-indexed x coordinate (1 to 255)
  dataB64: string; // Base64 encoded y evaluations for each secret byte
  hash: string; // SHA-256 integrity checksum of the share
}

export interface SplitShamirResult {
  threshold: number;
  totalShares: number;
  shares: ShamirShare[];
  field: 'GF(2^8)';
  algorithm: 'Shamir-Galois-Threshold-v1';
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function computeSha256(bytes: Uint8Array): Promise<string> {
  const gCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (gCrypto && gCrypto.subtle) {
    const hash = await gCrypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
    return bytesToBase64(new Uint8Array(hash));
  }
  throw new Error('Web Cryptography API unavailable');
}

/**
 * Split a master secret byte buffer into n shares with a threshold of k
 * Evaluates polynomial P(x) = S + a_1*x + a_2*x^2 + ... + a_(k-1)*x^(k-1) in GF(2^8)
 */
export async function splitSecretGF256(
  secretBytes: Uint8Array,
  threshold: number = 2,
  totalShares: number = 3
): Promise<SplitShamirResult> {
  if (threshold < 2) {
    throw new Error('Shamir threshold k must be at least 2');
  }
  if (totalShares < threshold) {
    throw new Error('Total shares n cannot be less than threshold k');
  }
  if (totalShares > 255) {
    throw new Error('Total shares in GF(2^8) cannot exceed 255');
  }

  const secretLength = secretBytes.length;
  // Random coefficients for each secret byte: (threshold - 1) coefficients per byte
  const coeffs = new Uint8Array(secretLength * (threshold - 1));
  const gCrypto = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (!gCrypto || !gCrypto.getRandomValues) {
    throw new Error('Web Cryptography API unavailable');
  }
  gCrypto.getRandomValues(coeffs);

  const sharesData: Uint8Array[] = [];
  for (let i = 0; i < totalShares; i++) {
    sharesData.push(new Uint8Array(secretLength));
  }

  // Evaluate polynomial for each byte at distinct x = 1, 2, ..., totalShares
  for (let byteIdx = 0; byteIdx < secretLength; byteIdx++) {
    const secretByte = secretBytes[byteIdx];

    for (let shareIdx = 0; shareIdx < totalShares; shareIdx++) {
      const x = shareIdx + 1; // x must be non-zero (1 to 255)
      let y = secretByte;

      let xPower = x;
      for (let deg = 1; deg < threshold; deg++) {
        const coeff = coeffs[byteIdx * (threshold - 1) + (deg - 1)];
        y = gfAdd(y, gfMul(coeff, xPower));
        xPower = gfMul(xPower, x);
      }

      sharesData[shareIdx][byteIdx] = y;
    }
  }

  const shares: ShamirShare[] = [];
  for (let i = 0; i < totalShares; i++) {
    const hash = await computeSha256(sharesData[i]);
    shares.push({
      index: i + 1,
      dataB64: bytesToBase64(sharesData[i]),
      hash,
    });
  }

  return {
    threshold,
    totalShares,
    shares,
    field: 'GF(2^8)',
    algorithm: 'Shamir-Galois-Threshold-v1',
  };
}

/**
 * Reconstruct master secret from any k valid shares using Lagrange Interpolation at x = 0
 * L_i(0) = \prod_{j \neq i} \frac{x_j}{x_j \oplus x_i}
 */
export async function combineSecretGF256(shares: ShamirShare[]): Promise<Uint8Array> {
  if (shares.length < 2) {
    throw new Error('At least 2 shares are required to reconstruct secret');
  }

  // De-duplicate shares by index
  const uniqueMap = new Map<number, ShamirShare>();
  for (const s of shares) {
    if (s.index < 1 || s.index > 255) {
      throw new Error(`Invalid share index: ${s.index}`);
    }
    uniqueMap.set(s.index, s);
  }
  const validShares = Array.from(uniqueMap.values());

  const firstShareBytes = base64ToBytes(validShares[0].dataB64);
  const secretLength = firstShareBytes.length;

  const rawShares: Array<{ x: number; yBytes: Uint8Array }> = [];
  for (const s of validShares) {
    const yBytes = base64ToBytes(s.dataB64);
    if (yBytes.length !== secretLength) {
      throw new Error('Share byte length mismatch in reconstruction');
    }
    rawShares.push({ x: s.index, yBytes });
  }

  const k = rawShares.length;
  const reconstructed = new Uint8Array(secretLength);

  // Compute Lagrange basis polynomials at x = 0
  const lagrangeCoeffs = new Uint8Array(k);
  for (let i = 0; i < k; i++) {
    let basis = 1;
    const xi = rawShares[i].x;

    for (let j = 0; j < k; j++) {
      if (i === j) continue;
      const xj = rawShares[j].x;
      // In GF(2^8): (0 - xj) / (xi - xj) = xj / (xi ^ xj)
      const numerator = xj;
      const denominator = gfSub(xi, xj);
      const factor = gfDiv(numerator, denominator);
      basis = gfMul(basis, factor);
    }
    lagrangeCoeffs[i] = basis;
  }

  // Interpolate secret byte by byte
  for (let byteIdx = 0; byteIdx < secretLength; byteIdx++) {
    let secretByte = 0;
    for (let i = 0; i < k; i++) {
      const yi = rawShares[i].yBytes[byteIdx];
      secretByte = gfAdd(secretByte, gfMul(yi, lagrangeCoeffs[i]));
    }
    reconstructed[byteIdx] = secretByte;
  }

  return reconstructed;
}

/**
 * Enterprise Multi-Enclave Sharding Helper:
 * Produces:
 * - Shard 1: Client Enclave Share (Retained in browser IndexedDB/LocalStorage)
 * - Shard 2: Cloudflare R2 Manifest Share (Low latency edge)
 * - Shard 3: Backblaze B2 Archival Share (EU-Central disaster recovery)
 */
export async function generateDualStorageShards(masterKeyBytes: Uint8Array) {
  const result = await splitSecretGF256(masterKeyBytes, 2, 3);
  return {
    clientShare: result.shares[0],
    r2Share: result.shares[1],
    b2Share: result.shares[2],
    algorithm: 'GF(2^8) 2-of-3 Information-Theoretic Multi-Enclave SSS',
    threshold: 2,
    totalShares: 3,
  };
}

/**
 * Splits a Base64 or Base64Url encoded symmetric master key using GF(2^8) Shamir's Secret Sharing.
 */
export async function splitKeyBase64GF256(
  keyBase64: string,
  threshold = 2,
  totalShares = 3
): Promise<SplitShamirResult> {
  const normalized = keyBase64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '==='.slice((normalized.length + 3) % 4);
  const raw = typeof Buffer !== 'undefined'
    ? new Uint8Array(Buffer.from(padded, 'base64'))
    : Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
  return splitSecretGF256(raw, threshold, totalShares);
}

/**
 * Reconstructs a Base64 (or Base64Url) symmetric master key from k GF(2^8) Shamir shares.
 */
export async function combineKeyBase64GF256(
  shares: ShamirShare[],
  urlSafe = false
): Promise<string> {
  const combined = await combineSecretGF256(shares);
  const b64 = typeof Buffer !== 'undefined'
    ? Buffer.from(combined).toString('base64')
    : btoa(String.fromCharCode(...combined));
  return urlSafe ? b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64;
}

const SHAMIR_IDB_NAME = 'stealth_sovereign_enclave_v1';
const SHAMIR_IDB_STORE = 'archival_shares';
const SHAMIR_BC_NAME = 'stealth_sovereign_enclave_sync';

const registeredResponderNamespaces = new Set<string>();
let enclaveBroadcastChannel: BroadcastChannel | null = null;

function openEnclaveIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SHAMIR_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SHAMIR_IDB_STORE)) {
          db.createObjectStore(SHAMIR_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveArchivalShareIDB(namespace: string, share: ShamirShare): Promise<void> {
  const db = await openEnclaveIDB();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SHAMIR_IDB_STORE, 'readwrite');
      tx.objectStore(SHAMIR_IDB_STORE).put(share, namespace);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      try { db.close(); } catch {}
      resolve();
    }
  });
}

async function loadArchivalShareIDB(namespace: string): Promise<ShamirShare | null> {
  const db = await openEnclaveIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SHAMIR_IDB_STORE, 'readonly');
      const req = tx.objectStore(SHAMIR_IDB_STORE).get(namespace);
      req.onsuccess = () => {
        const val = req.result as ShamirShare | undefined;
        db.close();
        resolve(val && typeof val.dataB64 === 'string' && typeof val.index === 'number' ? val : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      try { db.close(); } catch {}
      resolve(null);
    }
  });
}

function ensureShare1Responder(namespace: string): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  registeredResponderNamespaces.add(namespace);
  if (enclaveBroadcastChannel) return;
  try {
    enclaveBroadcastChannel = new BroadcastChannel(SHAMIR_BC_NAME);
    enclaveBroadcastChannel.onmessage = (event) => {
      const msg = event?.data;
      if (!msg || msg.type !== 'REQUEST_S1' || typeof msg.namespace !== 'string') return;
      if (!registeredResponderNamespaces.has(msg.namespace)) return;
      try {
        const raw = window.sessionStorage.getItem(`stealth_${msg.namespace}_gf256_s1`);
        if (!raw) return;
        const share1 = JSON.parse(raw) as ShamirShare;
        if (share1 && typeof share1.dataB64 === 'string') {
          enclaveBroadcastChannel?.postMessage({
            type: 'SHARE_S1',
            namespace: msg.namespace,
            share1,
          });
        }
      } catch {}
    };
  } catch {
    enclaveBroadcastChannel = null;
  }
}

function requestSessionShareFromSiblingTabs(namespace: string, timeoutMs = 80): Promise<ShamirShare | null> {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    let bc: BroadcastChannel | null = null;
    const finish = (result: ShamirShare | null) => {
      if (settled) return;
      settled = true;
      try { bc?.close(); } catch {}
      resolve(result);
    };
    try {
      bc = new BroadcastChannel(SHAMIR_BC_NAME);
      bc.onmessage = (event) => {
        const msg = event?.data;
        if (msg?.type === 'SHARE_S1' && msg.namespace === namespace && msg.share1?.dataB64) {
          finish(msg.share1 as ShamirShare);
        }
      };
      bc.postMessage({ type: 'REQUEST_S1', namespace });
      setTimeout(() => finish(null), timeoutMs);
    } catch {
      finish(null);
    }
  });
}

async function deriveShare1FromSecretAndShares23(
  secretBase64: string,
  share2: ShamirShare,
  share3: ShamirShare
): Promise<ShamirShare> {
  const secretBytes = base64ToBytes(secretBase64);
  const y2 = base64ToBytes(share2.dataB64);
  const y3 = base64ToBytes(share3.dataB64);
  if (secretBytes.length !== y2.length || secretBytes.length !== y3.length) {
    throw new Error('Shamir share length mismatch during cross-tab polynomial recovery');
  }
  const y1 = new Uint8Array(secretBytes.length);
  for (let i = 0; i < secretBytes.length; i++) {
    y1[i] = secretBytes[i] ^ y2[i] ^ y3[i];
  }
  const hash = await computeSha256(y1);
  return {
    index: 1,
    dataB64: bytesToBase64(y1),
    hash,
  };
}

/**
 * Initializes or reconstructs a per-product 256-bit sovereign CSPRNG key using GF(2^8)
 * 2-of-3 Shamir Secret Sharing across separated storage enclaves (sessionStorage Share #1 +
 * localStorage Share #2 + IndexedDB Archival Share #3 / BroadcastChannel peer sync).
 * Replaces insecure hardcoded fallback keys across client dashboards.
 */
export async function getOrInitSovereignProductKey(
  namespace: string
): Promise<{ keyBase64: string; archivalShare?: ShamirShare } | null> {
  if (typeof window === 'undefined' || !window.crypto?.getRandomValues) {
    return null;
  }

  const s1Key = `stealth_${namespace}_gf256_s1`;
  const s2Key = `stealth_${namespace}_gf256_s2`;
  const legacySessionKey = `stealth_${namespace}_key`;

  try {
    const rawS1 = window.sessionStorage.getItem(s1Key);
    const rawS2 = window.localStorage.getItem(s2Key);

    if (rawS1 && rawS2) {
      const share1 = JSON.parse(rawS1) as ShamirShare;
      const share2 = JSON.parse(rawS2) as ShamirShare;
      const keyBase64 = await combineKeyBase64GF256([share1, share2], false);
      ensureShare1Responder(namespace);
      return { keyBase64 };
    }

    // Path B: Fresh tab or reopened session where localStorage Share #2 exists
    if (!rawS1 && rawS2) {
      const share2 = JSON.parse(rawS2) as ShamirShare;

      // 1) Fast path: request Share #1 from an active sibling tab via BroadcastChannel
      const peerShare1 = await requestSessionShareFromSiblingTabs(namespace);
      if (peerShare1) {
        const keyBase64 = await combineKeyBase64GF256([peerShare1, share2], false);
        window.sessionStorage.setItem(s1Key, JSON.stringify(peerShare1));
        ensureShare1Responder(namespace);
        return { keyBase64 };
      }

      // 2) Persistent path: reconstruct from Share #2 (localStorage) + Share #3 (IndexedDB)
      const archivalShare3 = await loadArchivalShareIDB(namespace);
      if (archivalShare3) {
        const keyBase64 = await combineKeyBase64GF256([share2, archivalShare3], false);
        const recoveredShare1 = await deriveShare1FromSecretAndShares23(keyBase64, share2, archivalShare3);
        window.sessionStorage.setItem(s1Key, JSON.stringify(recoveredShare1));
        ensureShare1Responder(namespace);
        return { keyBase64, archivalShare: archivalShare3 };
      }
    }

    // Path C1: Migrate existing session key (provided it is not a hardcoded all-zero sentinel) into GF(2^8) shares
    const existingSession = window.sessionStorage.getItem(legacySessionKey);
    if (
      existingSession &&
      existingSession !== 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=' &&
      existingSession.length >= 43
    ) {
      const sharded = await splitKeyBase64GF256(existingSession, 2, 3);
      window.sessionStorage.setItem(s1Key, JSON.stringify(sharded.shares[0]));
      window.localStorage.setItem(s2Key, JSON.stringify(sharded.shares[1]));
      await saveArchivalShareIDB(namespace, sharded.shares[2]);
      ensureShare1Responder(namespace);
      return { keyBase64: existingSession, archivalShare: sharded.shares[2] };
    }

    // Path C2: Generate fresh 256-bit CSPRNG key and immediately shard across enclaves via GF(2^8)
    const freshBytes = new Uint8Array(32);
    window.crypto.getRandomValues(freshBytes);
    const freshBase64 = btoa(String.fromCharCode(...freshBytes));
    const sharded = await splitSecretGF256(freshBytes, 2, 3);
    freshBytes.fill(0);

    window.sessionStorage.setItem(s1Key, JSON.stringify(sharded.shares[0]));
    window.localStorage.setItem(s2Key, JSON.stringify(sharded.shares[1]));
    await saveArchivalShareIDB(namespace, sharded.shares[2]);
    ensureShare1Responder(namespace);

    return {
      keyBase64: freshBase64,
      archivalShare: sharded.shares[2],
    };
  } catch {
    // Storage unavailable (e.g. strict private browsing): return ephemeral in-memory CSPRNG key
    const ephemeralBytes = new Uint8Array(32);
    window.crypto.getRandomValues(ephemeralBytes);
    return { keyBase64: btoa(String.fromCharCode(...ephemeralBytes)) };
  }
}
