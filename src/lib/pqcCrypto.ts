/**
 * NIST FIPS 203: ML-KEM-768 Post-Quantum Key Encapsulation Mechanism (PQC)
 *
 * Pure TypeScript implementation of Module-Lattice-Based Key-Encapsulation Mechanism
 * using FIPS 203 ML-KEM-768 parameters (n=256, q=3329, k=3, eta1=2, eta2=2, du=10, dv=4)
 * backed by @noble/hashes SHA-3 / SHAKE primitives.
 *
 * Key & ciphertext sizes (exact FIPS 203 ML-KEM-768):
 * - Encapsulation Key (ek / publicKey): 1184 bytes
 * - Decapsulation Key (dk / secretKey): 2400 bytes
 * - Ciphertext (c): 1088 bytes
 * - Shared Secret (K): 32 bytes
 *
 * Compatible with Browser, Web Workers, Cloudflare Edge Runtime, and Node.js.
 */

import { sha3_256, sha3_512, shake128, shake256 } from '@noble/hashes/sha3.js';

export const MLKEM768_N = 256;
export const MLKEM768_Q = 3329;
export const MLKEM768_K = 3;
export const MLKEM768_ETA1 = 2;
export const MLKEM768_ETA2 = 2;
export const MLKEM768_DU = 10;
export const MLKEM768_DV = 4;

export const MLKEM768_PUBLIC_KEY_BYTES = 1184;
export const MLKEM768_SECRET_KEY_BYTES = 2400;
export const MLKEM768_CIPHERTEXT_BYTES = 1088;
export const MLKEM768_SHARED_SECRET_BYTES = 32;

// NIST FIPS 203 ML-KEM-1024 (Category 5: k=4, du=11, dv=5, eta1=2, eta2=2)
export const MLKEM1024_K = 4;
export const MLKEM1024_DU = 11;
export const MLKEM1024_DV = 5;
export const MLKEM1024_PUBLIC_KEY_BYTES = 1568;
export const MLKEM1024_SECRET_KEY_BYTES = 3168;
export const MLKEM1024_CIPHERTEXT_BYTES = 1568;
export const MLKEM1024_SHARED_SECRET_BYTES = 32;

interface MlKemParams {
  k: number;
  du: number;
  dv: number;
  publicKeyBytes: number;
  secretKeyBytes: number;
  ciphertextBytes: number;
  name: string;
}

const MLKEM768_PARAMS: MlKemParams = {
  k: MLKEM768_K,
  du: MLKEM768_DU,
  dv: MLKEM768_DV,
  publicKeyBytes: MLKEM768_PUBLIC_KEY_BYTES,
  secretKeyBytes: MLKEM768_SECRET_KEY_BYTES,
  ciphertextBytes: MLKEM768_CIPHERTEXT_BYTES,
  name: 'ML-KEM-768',
};

const MLKEM1024_PARAMS: MlKemParams = {
  k: MLKEM1024_K,
  du: MLKEM1024_DU,
  dv: MLKEM1024_DV,
  publicKeyBytes: MLKEM1024_PUBLIC_KEY_BYTES,
  secretKeyBytes: MLKEM1024_SECRET_KEY_BYTES,
  ciphertextBytes: MLKEM1024_CIPHERTEXT_BYTES,
  name: 'ML-KEM-1024',
};

const INV_128_MOD_Q = 3303; // 128^(-1) mod 3329

function modPow(base: number, exp: number, mod: number): number {
  let result = 1;
  let b = base % mod;
  let e = exp;
  while (e > 0) {
    if (e & 1) result = (result * b) % mod;
    b = (b * b) % mod;
    e >>>= 1;
  }
  return result;
}

function bitRev7(x: number): number {
  let r = 0;
  for (let i = 0; i < 7; i++) {
    r = (r << 1) | ((x >>> i) & 1);
  }
  return r;
}

// Precompute FIPS 203 NTT zetas: 17^(BitRev_7(k)) mod 3329 for k = 0..127
const ZETAS = new Int32Array(128);
// Precompute FIPS 203 BaseCaseMultiply gammas: 17^(2*BitRev_7(i) + 1) mod 3329
const GAMMAS = new Int32Array(128);
for (let i = 0; i < 128; i++) {
  const rev = bitRev7(i);
  ZETAS[i] = modPow(17, rev, MLKEM768_Q);
  GAMMAS[i] = modPow(17, 2 * rev + 1, MLKEM768_Q);
}

function getRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) {
    throw new Error('CSPRNG unavailable for NIST FIPS 203 ML-KEM-768 key generation');
  }
  cryptoObj.getRandomValues(bytes);
  return bytes;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const arr of arrays) total += arr.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

function modQ(x: number): number {
  const r = x % MLKEM768_Q;
  return r < 0 ? r + MLKEM768_Q : r;
}

/**
 * FIPS 203 Algorithm 5: ByteEncode_d(F)
 */
function byteEncode(f: Int32Array, d: number): Uint8Array {
  const out = new Uint8Array(32 * d);
  const mask = (1 << d) - 1;
  let acc = 0;
  let accBits = 0;
  let outIdx = 0;

  for (let i = 0; i < MLKEM768_N; i++) {
    acc |= (f[i] & mask) << accBits;
    accBits += d;
    while (accBits >= 8) {
      out[outIdx++] = acc & 0xff;
      acc >>>= 8;
      accBits -= 8;
    }
  }
  return out;
}

/**
 * FIPS 203 Algorithm 6: ByteDecode_d(B)
 */
function byteDecode(b: Uint8Array, d: number): Int32Array {
  const out = new Int32Array(MLKEM768_N);
  const mask = (1 << d) - 1;
  const mod = d === 12 ? MLKEM768_Q : (1 << d);
  let acc = 0;
  let accBits = 0;
  let inIdx = 0;

  for (let i = 0; i < MLKEM768_N; i++) {
    while (accBits < d) {
      acc |= (b[inIdx++] ?? 0) << accBits;
      accBits += 8;
    }
    out[i] = (acc & mask) % mod;
    acc >>>= d;
    accBits -= d;
  }
  return out;
}

/**
 * FIPS 203 Section 4.2.1: Compress_d(x)
 */
function compress(x: number, d: number): number {
  const twoD = 1 << d;
  return Math.floor(((modQ(x) * (twoD * 2)) + MLKEM768_Q) / (2 * MLKEM768_Q)) & (twoD - 1);
}

/**
 * FIPS 203 Section 4.2.1: Decompress_d(y)
 */
function decompress(y: number, d: number): number {
  return (y * MLKEM768_Q + (1 << (d - 1))) >> d;
}

function compressPoly(f: Int32Array, d: number): Int32Array {
  const out = new Int32Array(MLKEM768_N);
  for (let i = 0; i < MLKEM768_N; i++) out[i] = compress(f[i], d);
  return out;
}

function decompressPoly(f: Int32Array, d: number): Int32Array {
  const out = new Int32Array(MLKEM768_N);
  for (let i = 0; i < MLKEM768_N; i++) out[i] = decompress(f[i], d);
  return out;
}

/**
 * FIPS 203 Algorithm 7: SampleNTT(B) using SHAKE128 XOF
 */
function sampleNTT(seedRhoIJ: Uint8Array): Int32Array {
  const aHat = new Int32Array(MLKEM768_N);
  const reader = shake128.create({}).update(seedRhoIJ);
  let j = 0;
  try {
    while (j < MLKEM768_N) {
      const block = reader.xof(168);
      for (let idx = 0; idx + 2 < block.length && j < MLKEM768_N; idx += 3) {
        const b0 = block[idx];
        const b1 = block[idx + 1];
        const b2 = block[idx + 2];
        const d1 = b0 + 256 * (b1 & 0x0f);
        const d2 = (b1 >>> 4) + 16 * b2;
        if (d1 < MLKEM768_Q) {
          aHat[j++] = d1;
        }
        if (d2 < MLKEM768_Q && j < MLKEM768_N) {
          aHat[j++] = d2;
        }
      }
    }
  } finally {
    reader.destroy();
  }
  return aHat;
}

/**
 * FIPS 203 Algorithm 8: SamplePolyCBD_2(B) (eta = 2 -> 128 byte input)
 */
function samplePolyCBD2(bytes: Uint8Array): Int32Array {
  const f = new Int32Array(MLKEM768_N);
  for (let k = 0; k < 128; k++) {
    const byte = bytes[k];
    const lo = byte & 0x0f;
    const xLo = (lo & 1) + ((lo >>> 1) & 1);
    const yLo = ((lo >>> 2) & 1) + ((lo >>> 3) & 1);
    f[2 * k] = modQ(xLo - yLo);

    const hi = byte >>> 4;
    const xHi = (hi & 1) + ((hi >>> 1) & 1);
    const yHi = ((hi >>> 2) & 1) + ((hi >>> 3) & 1);
    f[2 * k + 1] = modQ(xHi - yHi);
  }
  return f;
}

function prfEta2(sigma: Uint8Array, counter: number): Int32Array {
  const input = new Uint8Array(sigma.length + 1);
  input.set(sigma, 0);
  input[sigma.length] = counter & 0xff;
  return samplePolyCBD2(shake256(input, { dkLen: 128 }));
}

/**
 * FIPS 203 Algorithm 9: NTT(f)
 */
function ntt(input: Int32Array): Int32Array {
  const f = new Int32Array(input);
  let k = 1;
  for (let len = 128; len >= 2; len >>>= 1) {
    for (let start = 0; start < MLKEM768_N; start += 2 * len) {
      const zeta = ZETAS[k++];
      for (let j = start; j < start + len; j++) {
        const t = (zeta * f[j + len]) % MLKEM768_Q;
        f[j + len] = modQ(f[j] - t);
        f[j] = modQ(f[j] + t);
      }
    }
  }
  return f;
}

/**
 * FIPS 203 Algorithm 10: NTT^(-1)(f_hat)
 */
function intt(input: Int32Array): Int32Array {
  const f = new Int32Array(input);
  let k = 127;
  for (let len = 2; len <= 128; len <<= 1) {
    for (let start = 0; start < MLKEM768_N; start += 2 * len) {
      const zeta = ZETAS[k--];
      for (let j = start; j < start + len; j++) {
        const t = f[j];
        f[j] = (t + f[j + len]) % MLKEM768_Q;
        const diff = modQ(f[j + len] - t);
        f[j + len] = (zeta * diff) % MLKEM768_Q;
      }
    }
  }
  for (let i = 0; i < MLKEM768_N; i++) {
    f[i] = (f[i] * INV_128_MOD_Q) % MLKEM768_Q;
  }
  return f;
}

/**
 * FIPS 203 Algorithms 11 & 12: MultiplyNTTs(f_hat, g_hat)
 */
function multiplyNTTs(f: Int32Array, g: Int32Array): Int32Array {
  const h = new Int32Array(MLKEM768_N);
  for (let i = 0; i < 128; i++) {
    const a0 = f[2 * i];
    const a1 = f[2 * i + 1];
    const b0 = g[2 * i];
    const b1 = g[2 * i + 1];
    const prod11 = (a1 * b1) % MLKEM768_Q;
    h[2 * i] = (a0 * b0 + prod11 * GAMMAS[i]) % MLKEM768_Q;
    h[2 * i + 1] = (a0 * b1 + a1 * b0) % MLKEM768_Q;
  }
  return h;
}

function polyAdd(a: Int32Array, b: Int32Array): Int32Array {
  const out = new Int32Array(MLKEM768_N);
  for (let i = 0; i < MLKEM768_N; i++) {
    out[i] = (a[i] + b[i]) % MLKEM768_Q;
  }
  return out;
}

function polySub(a: Int32Array, b: Int32Array): Int32Array {
  const out = new Int32Array(MLKEM768_N);
  for (let i = 0; i < MLKEM768_N; i++) {
    out[i] = modQ(a[i] - b[i]);
  }
  return out;
}

function sampleMatrixA(rho: Uint8Array, transpose: boolean, k: number = MLKEM768_K): Int32Array[][] {
  const matrix: Int32Array[][] = [];
  for (let i = 0; i < k; i++) {
    const row: Int32Array[] = [];
    for (let j = 0; j < k; j++) {
      const xofInput = new Uint8Array(34);
      xofInput.set(rho, 0);
      // FIPS 203 Algorithm 13 passes (rho || j || i); Algorithm 14 passes (rho || i || j)
      xofInput[32] = transpose ? i : j;
      xofInput[33] = transpose ? j : i;
      row.push(sampleNTT(xofInput));
    }
    matrix.push(row);
  }
  return matrix;
}

/**
 * FIPS 203 Algorithm 13: K-PKE.KeyGen(d)
 */
function kpkeKeyGen(d: Uint8Array, params: MlKemParams = MLKEM768_PARAMS): { ekPke: Uint8Array; dkPke: Uint8Array } {
  const { k } = params;
  const gInput = new Uint8Array(33);
  gInput.set(d, 0);
  gInput[32] = k;
  const g = sha3_512(gInput);
  const rho = g.subarray(0, 32);
  const sigma = g.subarray(32, 64);

  const aHat = sampleMatrixA(rho, false, k);
  const sHat: Int32Array[] = [];
  const eHat: Int32Array[] = [];
  let nonce = 0;

  for (let i = 0; i < k; i++) {
    sHat.push(ntt(prfEta2(sigma, nonce++)));
  }
  for (let i = 0; i < k; i++) {
    eHat.push(ntt(prfEta2(sigma, nonce++)));
  }

  const tHat: Int32Array[] = [];
  for (let i = 0; i < k; i++) {
    let acc: Int32Array = new Int32Array(MLKEM768_N);
    for (let j = 0; j < k; j++) {
      acc = polyAdd(acc, multiplyNTTs(aHat[i][j], sHat[j]));
    }
    tHat.push(polyAdd(acc, eHat[i]));
  }

  const ekChunks: Uint8Array[] = [];
  const dkChunks: Uint8Array[] = [];
  for (let i = 0; i < k; i++) {
    ekChunks.push(byteEncode(tHat[i], 12));
    dkChunks.push(byteEncode(sHat[i], 12));
  }
  ekChunks.push(rho);

  return {
    ekPke: concatBytes(...ekChunks),
    dkPke: concatBytes(...dkChunks),
  };
}

/**
 * FIPS 203 Algorithm 14: K-PKE.Encrypt(ekPke, m, r)
 */
function kpkeEncrypt(ekPke: Uint8Array, m: Uint8Array, r: Uint8Array, params: MlKemParams = MLKEM768_PARAMS): Uint8Array {
  const { k, du, dv } = params;
  const tHat: Int32Array[] = [];
  for (let i = 0; i < k; i++) {
    tHat.push(byteDecode(ekPke.subarray(i * 384, (i + 1) * 384), 12));
  }
  const rho = ekPke.subarray(384 * k, 384 * k + 32);

  const aHatT = sampleMatrixA(rho, true, k);
  const rHat: Int32Array[] = [];
  const e1: Int32Array[] = [];
  let nonce = 0;

  for (let i = 0; i < k; i++) {
    rHat.push(ntt(prfEta2(r, nonce++)));
  }
  for (let i = 0; i < k; i++) {
    e1.push(prfEta2(r, nonce++));
  }
  const e2 = prfEta2(r, nonce);

  const u: Int32Array[] = [];
  for (let i = 0; i < k; i++) {
    let acc: Int32Array = new Int32Array(MLKEM768_N);
    for (let j = 0; j < k; j++) {
      acc = polyAdd(acc, multiplyNTTs(aHatT[i][j], rHat[j]));
    }
    u.push(polyAdd(intt(acc), e1[i]));
  }

  let vAcc: Int32Array = new Int32Array(MLKEM768_N);
  for (let i = 0; i < k; i++) {
    vAcc = polyAdd(vAcc, multiplyNTTs(tHat[i], rHat[i]));
  }
  const mu = decompressPoly(byteDecode(m, 1), 1);
  const v = polyAdd(polyAdd(intt(vAcc), e2), mu);

  const c1Chunks = u.map((poly) => byteEncode(compressPoly(poly, du), du));
  const c2 = byteEncode(compressPoly(v, dv), dv);
  return concatBytes(...c1Chunks, c2);
}

/**
 * FIPS 203 Algorithm 15: K-PKE.Decrypt(dkPke, c)
 */
function kpkeDecrypt(dkPke: Uint8Array, c: Uint8Array, params: MlKemParams = MLKEM768_PARAMS): Uint8Array {
  const { k, du, dv } = params;
  const c1Len = 32 * du * k;
  const u: Int32Array[] = [];
  for (let i = 0; i < k; i++) {
    const chunk = c.subarray(i * 32 * du, (i + 1) * 32 * du);
    u.push(decompressPoly(byteDecode(chunk, du), du));
  }
  const v = decompressPoly(byteDecode(c.subarray(c1Len, c1Len + 32 * dv), dv), dv);

  const sHat: Int32Array[] = [];
  for (let i = 0; i < k; i++) {
    sHat.push(byteDecode(dkPke.subarray(i * 384, (i + 1) * 384), 12));
  }

  let stU: Int32Array = new Int32Array(MLKEM768_N);
  for (let i = 0; i < k; i++) {
    stU = polyAdd(stU, multiplyNTTs(sHat[i], ntt(u[i])));
  }
  const w = polySub(v, intt(stU));
  return byteEncode(compressPoly(w, 1), 1);
}

function isValidMlKemPublicKey(ek: Uint8Array, params: MlKemParams): boolean {
  if (!ek || ek.length !== params.publicKeyBytes) return false;
  let acc = 0;
  let accBits = 0;
  let inIdx = 0;
  const end = 384 * params.k;
  for (let i = 0; i < params.k * MLKEM768_N; i++) {
    while (accBits < 12 && inIdx < end) {
      acc |= ek[inIdx++] << accBits;
      accBits += 8;
    }
    const coeff = acc & 0xfff;
    if (coeff >= MLKEM768_Q) return false;
    acc >>>= 12;
    accBits -= 12;
  }
  return true;
}

/**
 * FIPS 203 Section 7.2: Validate ML-KEM-768 encapsulation key (type + modulus check)
 */
export function isValidMlKem768PublicKey(ek: Uint8Array): boolean {
  return isValidMlKemPublicKey(ek, MLKEM768_PARAMS);
}

/**
 * FIPS 203 Section 7.2: Validate ML-KEM-1024 encapsulation key (type + modulus check)
 */
export function isValidMlKem1024PublicKey(ek: Uint8Array): boolean {
  return isValidMlKemPublicKey(ek, MLKEM1024_PARAMS);
}

function mlKemKeygenParameterized(params: MlKemParams, seed?: Uint8Array): {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
} {
  const d = seed ? seed.subarray(0, 32) : getRandomBytes(32);
  const z = seed && seed.length >= 64 ? seed.subarray(32, 64) : getRandomBytes(32);
  if (d.length !== 32 || z.length !== 32) {
    throw new Error(`${params.name} KeyGen requires 32-byte randomness`);
  }

  const { ekPke, dkPke } = kpkeKeyGen(d, params);
  const h = sha3_256(ekPke);
  const secretKey = concatBytes(dkPke, ekPke, h, z);

  return {
    publicKey: ekPke,
    secretKey,
  };
}

function mlKemEncapsulateParameterized(
  params: MlKemParams,
  publicKey: Uint8Array,
  randomness?: Uint8Array
): { ciphertext: Uint8Array; sharedSecret: Uint8Array } {
  if (!isValidMlKemPublicKey(publicKey, params)) {
    throw new Error(`Invalid NIST FIPS 203 ${params.name} encapsulation key`);
  }

  const m = randomness ? new Uint8Array(randomness) : getRandomBytes(32);
  if (m.length !== 32) {
    throw new Error(`${params.name} Encaps requires 32-byte message seed`);
  }

  const hEk = sha3_256(publicKey);
  const gOut = sha3_512(concatBytes(m, hEk));
  const sharedSecret = new Uint8Array(gOut.subarray(0, 32));
  const r = gOut.subarray(32, 64);
  const ciphertext = kpkeEncrypt(publicKey, m, r, params);

  return { ciphertext, sharedSecret };
}

function mlKemDecapsulateParameterized(
  params: MlKemParams,
  secretKey: Uint8Array,
  ciphertext: Uint8Array
): Uint8Array {
  if (!secretKey || secretKey.length !== params.secretKeyBytes) {
    throw new Error(`Invalid NIST FIPS 203 ${params.name} decapsulation key length`);
  }
  if (!ciphertext || ciphertext.length !== params.ciphertextBytes) {
    throw new Error(`Invalid NIST FIPS 203 ${params.name} ciphertext length`);
  }

  const dkLen = 384 * params.k;
  const ekEnd = dkLen + params.publicKeyBytes;
  const dkPke = secretKey.subarray(0, dkLen);
  const ekPke = secretKey.subarray(dkLen, ekEnd);
  const h = secretKey.subarray(ekEnd, ekEnd + 32);
  const z = secretKey.subarray(ekEnd + 32, ekEnd + 64);

  const expectedH = sha3_256(ekPke);
  for (let i = 0; i < 32; i++) {
    if (expectedH[i] !== h[i]) {
      throw new Error(`Corrupted ${params.name} decapsulation key: hash check failed`);
    }
  }

  const mPrime = kpkeDecrypt(dkPke, ciphertext, params);
  const gPrime = sha3_512(concatBytes(mPrime, h));
  const kPrime = gPrime.subarray(0, 32);
  const rPrime = gPrime.subarray(32, 64);

  const kBar = shake256(concatBytes(z, ciphertext), { dkLen: 32 });
  const cPrime = kpkeEncrypt(ekPke, mPrime, rPrime, params);

  let diff = 0;
  for (let i = 0; i < params.ciphertextBytes; i++) {
    diff |= ciphertext[i] ^ cPrime[i];
  }
  const mask = (diff | -diff) >> 31;
  const sharedSecret = new Uint8Array(MLKEM768_SHARED_SECRET_BYTES);
  for (let i = 0; i < MLKEM768_SHARED_SECRET_BYTES; i++) {
    sharedSecret[i] = (kPrime[i] & ~mask) | (kBar[i] & mask);
  }

  return sharedSecret;
}

/**
 * FIPS 203 Algorithm 19: ML-KEM.KeyGen() for ML-KEM-768
 */
export function mlKem768Keygen(seed?: Uint8Array): {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
} {
  return mlKemKeygenParameterized(MLKEM768_PARAMS, seed);
}

/**
 * FIPS 203 Algorithm 20: ML-KEM.Encaps(ek) for ML-KEM-768
 */
export function mlKem768Encapsulate(
  publicKey: Uint8Array,
  randomness?: Uint8Array
): { ciphertext: Uint8Array; sharedSecret: Uint8Array } {
  return mlKemEncapsulateParameterized(MLKEM768_PARAMS, publicKey, randomness);
}

/**
 * FIPS 203 Algorithm 21: ML-KEM.Decaps(dk, c) for ML-KEM-768 with constant-time implicit rejection
 */
export function mlKem768Decapsulate(
  secretKey: Uint8Array,
  ciphertext: Uint8Array
): Uint8Array {
  return mlKemDecapsulateParameterized(MLKEM768_PARAMS, secretKey, ciphertext);
}

/**
 * FIPS 203 Algorithm 19: ML-KEM.KeyGen() for ML-KEM-1024 (NIST Category 5)
 */
export function mlKem1024Keygen(seed?: Uint8Array): {
  publicKey: Uint8Array;
  secretKey: Uint8Array;
} {
  return mlKemKeygenParameterized(MLKEM1024_PARAMS, seed);
}

/**
 * FIPS 203 Algorithm 20: ML-KEM.Encaps(ek) for ML-KEM-1024 (NIST Category 5)
 */
export function mlKem1024Encapsulate(
  publicKey: Uint8Array,
  randomness?: Uint8Array
): { ciphertext: Uint8Array; sharedSecret: Uint8Array } {
  return mlKemEncapsulateParameterized(MLKEM1024_PARAMS, publicKey, randomness);
}

/**
 * FIPS 203 Algorithm 21: ML-KEM.Decaps(dk, c) for ML-KEM-1024 with constant-time implicit rejection
 */
export function mlKem1024Decapsulate(
  secretKey: Uint8Array,
  ciphertext: Uint8Array
): Uint8Array {
  return mlKemDecapsulateParameterized(MLKEM1024_PARAMS, secretKey, ciphertext);
}

// ============================================================================
// Portable Base64 / Base64Url Helpers & Standard PQC Envelopes
// ============================================================================

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  return base64ToBytes(padded);
}

export interface StandardPqcEnvelope {
  mlKemPublicKey: string;
  mlKemCiphertext: string;
  sharedSecretHash: string;
  algorithm: 'NIST-FIPS-203-ML-KEM-768';
  epoch: number;
}

/**
 * Generates an authenticated NIST FIPS 203 ML-KEM-768 encapsulation envelope.
 * Never fabricates shared secrets from CSPRNG; binds sharedSecretHash to SHA3-256(K).
 */
export function generateStandardPqcEnvelope(options?: {
  epoch?: number;
  urlSafe?: boolean;
  recipientPublicKey?: Uint8Array;
}): {
  envelope: StandardPqcEnvelope;
  sharedSecret: Uint8Array;
  secretKey?: Uint8Array;
} {
  const encode = options?.urlSafe ? bytesToBase64Url : bytesToBase64;
  let publicKey: Uint8Array;
  let secretKey: Uint8Array | undefined;

  if (options?.recipientPublicKey) {
    publicKey = options.recipientPublicKey;
  } else {
    const kp = mlKem768Keygen();
    publicKey = kp.publicKey;
    secretKey = kp.secretKey;
  }

  const { ciphertext, sharedSecret } = mlKem768Encapsulate(publicKey);
  const sharedSecretHash = encode(sha3_256(sharedSecret));

  return {
    envelope: {
      mlKemPublicKey: encode(publicKey),
      mlKemCiphertext: encode(ciphertext),
      sharedSecretHash,
      algorithm: 'NIST-FIPS-203-ML-KEM-768',
      epoch: options?.epoch ?? 1,
    },
    sharedSecret,
    secretKey,
  };
}

/**
 * Decapsulates a StandardPqcEnvelope using the recipient ML-KEM-768 secret key
 * and verifies SHA3-256 shared secret commitment (rejects tampered ciphertexts).
 */
export function verifyAndDecapsulateStandardPqcEnvelope(
  envelope: Pick<StandardPqcEnvelope, 'mlKemCiphertext' | 'sharedSecretHash'>,
  secretKey: Uint8Array,
  urlSafe = false
): Uint8Array {
  const decode = urlSafe ? base64UrlToBytes : base64ToBytes;
  const encode = urlSafe ? bytesToBase64Url : bytesToBase64;
  const ct = decode(envelope.mlKemCiphertext);
  const sharedSecret = mlKem768Decapsulate(secretKey, ct);
  const derivedHash = encode(sha3_256(sharedSecret));

  if (derivedHash !== envelope.sharedSecretHash) {
    throw new Error('ML-KEM-768 decapsulation commitment mismatch (implicit rejection triggered)');
  }
  return sharedSecret;
}

export interface VaultPqc1024Envelope {
  mlKemPublicKey: string;
  mlKemCiphertext: string;
  sharedSecretHash: string;
  algorithm: 'NIST-FIPS-203-ML-KEM-1024';
  securityCategory: 5;
  epoch: number;
}

/**
 * Generates an authenticated NIST FIPS 203 ML-KEM-1024 (Category 5) encapsulation envelope.
 */
export function generateVaultPqc1024Envelope(options?: {
  epoch?: number;
  urlSafe?: boolean;
  recipientPublicKey?: Uint8Array;
}): {
  envelope: VaultPqc1024Envelope;
  sharedSecret: Uint8Array;
  secretKey?: Uint8Array;
} {
  const encode = options?.urlSafe ? bytesToBase64Url : bytesToBase64;
  let publicKey: Uint8Array;
  let secretKey: Uint8Array | undefined;

  if (options?.recipientPublicKey) {
    publicKey = options.recipientPublicKey;
  } else {
    const kp = mlKem1024Keygen();
    publicKey = kp.publicKey;
    secretKey = kp.secretKey;
  }

  const { ciphertext, sharedSecret } = mlKem1024Encapsulate(publicKey);
  const sharedSecretHash = encode(sha3_256(sharedSecret));

  return {
    envelope: {
      mlKemPublicKey: encode(publicKey),
      mlKemCiphertext: encode(ciphertext),
      sharedSecretHash,
      algorithm: 'NIST-FIPS-203-ML-KEM-1024',
      securityCategory: 5,
      epoch: options?.epoch ?? 1,
    },
    sharedSecret,
    secretKey,
  };
}

/**
 * Decapsulates a VaultPqc1024Envelope using the ML-KEM-1024 secret key and verifies SHA3-256 commitment.
 */
export function verifyAndDecapsulateVaultPqc1024Envelope(
  envelope: Pick<VaultPqc1024Envelope, 'mlKemCiphertext' | 'sharedSecretHash'>,
  secretKey: Uint8Array,
  urlSafe = false
): Uint8Array {
  const decode = urlSafe ? base64UrlToBytes : base64ToBytes;
  const encode = urlSafe ? bytesToBase64Url : bytesToBase64;
  const ct = decode(envelope.mlKemCiphertext);
  const sharedSecret = mlKem1024Decapsulate(secretKey, ct);
  const derivedHash = encode(sha3_256(sharedSecret));

  if (derivedHash !== envelope.sharedSecretHash) {
    throw new Error('ML-KEM-1024 decapsulation commitment mismatch (implicit rejection triggered)');
  }
  return sharedSecret;
}
