/**
 * src/lib/passCrypto.ts
 * Stealth Pass Zero-Knowledge Cryptographic & TOTP Engine
 * Uses WebCrypto AES-256-GCM, HMAC-SHA1 (RFC 6238), HKDF-SHA256, GF(2^8) Shamir SSS,
 * and NIST FIPS 203 ML-KEM-768 post-quantum key encapsulation.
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
// 1. AES-256-GCM Item Encryption / Decryption
// ---------------------------------------------------------------------------

export interface EncryptedPassBundle {
  ciphertextBase64: string;
  ivBase64: string;
}

/**
 * Encrypt a JSON serializable item using AES-256-GCM and a 12-byte random IV.
 */
export async function encryptPassItem(
  data: any,
  masterKey: CryptoKey
): Promise<EncryptedPassBundle> {
  const subtle = getSubtle();
  const iv = new Uint8Array(12);
  getRandomValues(iv);

  const encoder = new TextEncoder();
  const plaintextBytes = encoder.encode(JSON.stringify(data));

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
 * Decrypt an AES-256-GCM payload using the provided master key and IV.
 */
export async function decryptPassItem<T = any>(
  ciphertextBase64: string,
  ivBase64: string,
  masterKey: CryptoKey
): Promise<T> {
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
  return JSON.parse(jsonStr) as T;
}

/**
 * Import a raw 256-bit AES-GCM CryptoKey from base64 string.
 */
export async function importMasterKey(rawKeyBase64: string): Promise<CryptoKey> {
  const subtle = getSubtle();
  const rawBytes = base64ToBytes(rawKeyBase64);
  return subtle.importKey(
    'raw',
    rawBytes as BufferSource,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ---------------------------------------------------------------------------
// 2. Blind Search Index (HKDF-SHA256)
// ---------------------------------------------------------------------------

/**
 * Derive a blind token for searchable keywords without revealing the keyword.
 * Always cryptographically bound to the user's masterKey (never falls back to static constants).
 */
export async function deriveBlindSearchToken(
  term: string,
  masterKey: CryptoKey
): Promise<string> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const termLower = term.trim().toLowerCase();

  let rawKey: BufferSource;
  try {
    rawKey = await subtle.exportKey('raw', masterKey);
  } catch {
    // Non-extractable key fallback: derive deterministic PRF key material from masterKey itself
    const domainBlock = encoder.encode('STEALTH_PASS_BLIND_INDEX_DERIVE_01');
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
      salt: encoder.encode('stealth-pass-blind-index-v1'),
      info: encoder.encode(`search:${termLower}`)
    },
    baseKey,
    128
  );

  return bytesToBase64(new Uint8Array(derivedBits));
}

// ---------------------------------------------------------------------------
// 3. RFC 6238 TOTP Engine (HMAC-SHA1, 30-second window)
// ---------------------------------------------------------------------------

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Decode an RFC 3548 / RFC 4648 Base32 string into raw bytes.
 */
export function decodeBase32(input: string): Uint8Array {
  const cleanInput = input.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < cleanInput.length; i++) {
    const char = cleanInput.charAt(i);
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) {
      continue; // Skip invalid padding/chars
    }

    value = (value << 5) | index;
    bits += 5;

    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return new Uint8Array(output);
}

export interface TotpOptions {
  algorithm?: 'SHA-1' | 'SHA-256' | 'SHA-512' | string;
  digits?: number;
  period?: number;
}

/**
 * Parse either a raw Base32 secret or an otpauth://totp/... URI.
 */
export function parseTotpSecretInput(
  input: string,
  defaults: TotpOptions = {}
): { secret: string; algorithm: 'SHA-1' | 'SHA-256' | 'SHA-512'; digits: number; period: number } {
  const trimmed = (input || '').trim();
  const normalizeAlg = (alg?: string): 'SHA-1' | 'SHA-256' | 'SHA-512' => {
    const upper = (alg || 'SHA-1').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (upper === 'SHA256') return 'SHA-256';
    if (upper === 'SHA512') return 'SHA-512';
    return 'SHA-1';
  };

  let secret = trimmed;
  let algorithm = normalizeAlg(defaults.algorithm);
  let digits = defaults.digits && defaults.digits >= 6 && defaults.digits <= 8 ? defaults.digits : 6;
  let period = defaults.period && defaults.period > 0 ? defaults.period : 30;

  if (trimmed.toLowerCase().startsWith('otpauth://')) {
    try {
      const parsed = new URL(trimmed);
      const uriSecret = parsed.searchParams.get('secret');
      if (uriSecret) secret = uriSecret;
      const uriAlg = parsed.searchParams.get('algorithm');
      if (uriAlg) algorithm = normalizeAlg(uriAlg);
      const uriDigits = Number(parsed.searchParams.get('digits'));
      if (uriDigits >= 6 && uriDigits <= 8) digits = uriDigits;
      const uriPeriod = Number(parsed.searchParams.get('period'));
      if (uriPeriod > 0) period = uriPeriod;
    } catch {
      // Fallback to treating as raw Base32
    }
  }

  return { secret, algorithm, digits, period };
}

/**
 * Generate an RFC 6238 TOTP code (6 or 8 digits) and remaining countdown seconds.
 */
export async function generateTOTPCode(
  secretBase32: string,
  timestampMs?: number,
  options: TotpOptions = {}
): Promise<{ code: string; remaining: number; period: number }> {
  const subtle = getSubtle();
  const { secret, algorithm, digits, period } = parseTotpSecretInput(secretBase32, options);
  const nowMs = timestampMs !== undefined ? timestampMs : Date.now();
  const timeSeconds = Math.floor(nowMs / 1000);
  const counter = Math.floor(timeSeconds / period);
  const remaining = period - (timeSeconds % period);

  // 8-byte big-endian counter
  const timeBuffer = new ArrayBuffer(8);
  const timeView = new DataView(timeBuffer);
  timeView.setUint32(0, Math.floor(counter / 0x100000000), false);
  timeView.setUint32(4, counter & 0xffffffff, false);

  const secretBytes = decodeBase32(secret);
  if (secretBytes.length === 0) {
    return { code: '0'.repeat(digits), remaining, period };
  }

  const key = await subtle.importKey(
    'raw',
    secretBytes as BufferSource,
    { name: 'HMAC', hash: { name: algorithm } },
    false,
    ['sign']
  );

  const signature = await subtle.sign('HMAC', key, timeBuffer);
  const hash = new Uint8Array(signature);

  // Dynamic truncation (RFC 4226 Section 5.4)
  const offset = hash[hash.length - 1] & 0x0f;
  const binaryCode =
    ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff);

  const mod = Math.pow(10, digits);
  const codeNumber = binaryCode % mod;
  const code = codeNumber.toString().padStart(digits, '0');

  return { code, remaining, period };
}

// ---------------------------------------------------------------------------
// 4. Cryptographic Password, Passphrase, Key & Pattern Generator
// ---------------------------------------------------------------------------

export type PasswordGeneratorMode = 'password' | 'passphrase' | 'token' | 'pattern';
export type PassphraseWordCase = 'lower' | 'title' | 'upper' | 'random';
export type TokenGeneratorFormat =
  | 'hex-256'
  | 'hex-512'
  | 'base64url-256'
  | 'uuid-v4'
  | 'recovery-key'
  | 'api-key'
  | 'pin';

export interface PasswordGeneratorOptions {
  mode?: PasswordGeneratorMode;
  length?: number;
  lowercase?: boolean;
  symbols?: boolean;
  extendedSymbols?: boolean;
  numbers?: boolean;
  capitals?: boolean;
  avoidAmbiguous?: boolean;
  excludeChars?: string;
  minNumbers?: number;
  minSymbols?: number;
  noSequential?: boolean;
  noRepeating?: boolean;
  startWithLetter?: boolean;
  grouped?: boolean;
  groupSize?: number;
  passphraseMode?: boolean;
  separator?: string;
  wordCount?: number;
  wordCase?: PassphraseWordCase;
  includeNumberInPassphrase?: boolean;
  includeSymbolInPassphrase?: boolean;
  tokenFormat?: TokenGeneratorFormat;
  apiPrefix?: string;
  pinLength?: number;
  pattern?: string;
}

export interface PasswordStrengthAnalysis {
  entropyBits: number;
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Weak' | 'Fair' | 'Strong' | 'Fortress' | 'Post-Quantum Grade';
  crackTimeGpu: string;
  classes: {
    lowercase: boolean;
    uppercase: boolean;
    digits: boolean;
    symbols: boolean;
  };
}

const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const STANDARD_SYMBOLS = '!@#$%^&*()-_=+[]{}';
const EXTENDED_SYMBOLS = '!@#$%^&*()_+-=[]{}|;:,.<>?/~`^\\';
const AMBIGUOUS = /[il1Lo0O]/g;

const PASSPHRASE_WORDS = [
  'abacus', 'abbey', 'acorn', 'admiral', 'aerolith', 'agate', 'albatross', 'alchemy',
  'alder', 'almanac', 'almond', 'alpine', 'amber', 'amethyst', 'anchor', 'anemone',
  'anklet', 'anthem', 'anvil', 'apricot', 'aqueduct', 'arcade', 'archipelago', 'arctic',
  'armada', 'armor', 'arrow', 'artifact', 'ashen', 'aspen', 'asteroid', 'astrolabe',
  'atlas', 'atrium', 'aurora', 'avalanche', 'azimuth', 'badger', 'ballast', 'bamboo',
  'banjo', 'banyan', 'baritone', 'barometer', 'basalt', 'bastion', 'beacon', 'bedrock',
  'beehive', 'belfry', 'bergamot', 'beryl', 'bison', 'blizzard', 'blossom', 'bobcat',
  'bolster', 'boulder', 'bramble', 'brass', 'breeze', 'brigade', 'brimstone', 'bronze',
  'buckle', 'bullion', 'bulwark', 'buoyant', 'burnish', 'butte', 'byzantine', 'cabin',
  'cactus', 'cadence', 'caldera', 'caliber', 'calyx', 'camellia', 'campfire', 'canary',
  'candle', 'canopy', 'canyon', 'caravan', 'carbide', 'cardinal', 'carillon', 'carnelian',
  'carousel', 'cascade', 'cashew', 'casque', 'castle', 'catalyst', 'cathedral', 'cavalry',
  'cavern', 'cedar', 'celadon', 'cenotaph', 'centaur', 'ceramic', 'chalice', 'chamfer',
  'chariot', 'charter', 'chasm', 'chestnut', 'chimera', 'chisel', 'chronicle', 'cinder',
  'cinnabar', 'cipher', 'citadel', 'citron', 'citrus', 'clavicle', 'cleaver', 'cliffside',
  'cloister', 'cobalt', 'cobble', 'cocoon', 'colonnade', 'colossus', 'comet', 'compass',
  'concord', 'condor', 'conduit', 'conifer', 'constable', 'copper', 'coral', 'cordial',
  'cornice', 'coronet', 'corsair', 'cosmos', 'cougar', 'courtyard', 'covenant', 'coyote',
  'crag', 'cranberry', 'crater', 'crescent', 'crest', 'crimson', 'crocus', 'crossbow',
  'crown', 'crucible', 'cryptex', 'crystal', 'culvert', 'cumulus', 'curfew', 'cutlass',
  'cyanide', 'cyclone', 'cypress', 'dagger', 'dahlia', 'dandelion', 'dawn', 'daybreak',
  'decagon', 'delta', 'denim', 'desert', 'diadem', 'diamond', 'diorama', 'diurnal',
  'dolphin', 'dominion', 'donjon', 'dorado', 'dragonfly', 'drake', 'driftwood', 'drizzle',
  'dromedary', 'druid', 'dynamo', 'eagle', 'earwig', 'ebony', 'echo', 'eclipse',
  'edifice', 'elderberry', 'elmwood', 'elysium', 'ember', 'emerald', 'enclave', 'enigma',
  'equinox', 'ermine', 'escarpment', 'estuary', 'etching', 'ethereal', 'evergreen', 'excalibur',
  'exodus', 'fabric', 'facet', 'falcon', 'fandango', 'fanfare', 'feather', 'feldspar',
  'fennel', 'ferment', 'ferryman', 'festival', 'filament', 'filigree', 'fir', 'firefly',
  'fjord', 'flagon', 'flamingo', 'flintlock', 'flotilla', 'flute', 'foliage', 'forest',
  'forger', 'fortress', 'fossil', 'fountain', 'foxhound', 'fraction', 'frigate', 'frostbite',
  'fuchsine', 'fulcrum', 'furnace', 'fusion', 'gable', 'galaxy', 'galleon', 'galvanic',
  'garnet', 'garrison', 'gauntlet', 'gazelle', 'gecko', 'geode', 'geranium', 'geyser',
  'gibraltar', 'ginger', 'glacial', 'glacier', 'glade', 'gondola', 'gossamer', 'granite'
];

function fillRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  getRandomValues(bytes);
  return bytes;
}

/**
 * Rejection-sampled uniform integer in [0, max) using WebCrypto CSPRNG (zero modulo bias).
 */
export function randomUnbiasedInt(max: number): number {
  if (max <= 1) return 0;
  const range = 0x100000000;
  const limit = range - (range % max);
  while (true) {
    const b = fillRandomBytes(4);
    const val = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
    if (val < limit) {
      return val % max;
    }
  }
}

function pickRandomChar(pool: string): string {
  return pool[randomUnbiasedInt(pool.length)];
}

function shuffleWithCsprng<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomUnbiasedInt(i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function isSequentialPair(prev: string, next: string): boolean {
  if (!prev || !next) return false;
  const a = prev.charCodeAt(0);
  const b = next.charCodeAt(0);
  const bothAlpha =
    /[a-zA-Z]/.test(prev) && /[a-zA-Z]/.test(next);
  const bothDigit = /[0-9]/.test(prev) && /[0-9]/.test(next);
  if (bothAlpha) {
    const la = prev.toLowerCase().charCodeAt(0);
    const lb = next.toLowerCase().charCodeAt(0);
    return Math.abs(lb - la) === 1;
  }
  if (bothDigit) {
    return Math.abs(b - a) === 1;
  }
  return false;
}

function pickFilteredChar(
  pool: string,
  prevChar: string | undefined,
  existingChars: string[],
  noSequential: boolean,
  noRepeating: boolean
): string {
  for (let attempt = 0; attempt < 48; attempt++) {
    const candidate = pickRandomChar(pool);
    if (noRepeating && existingChars.includes(candidate) && existingChars.length < pool.length) {
      continue;
    }
    if (noRepeating && prevChar === candidate) {
      continue;
    }
    if (noSequential && prevChar && isSequentialPair(prevChar, candidate)) {
      continue;
    }
    return candidate;
  }
  // Fallback if constraints cannot all simultaneously hold for very long lengths
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = pickRandomChar(pool);
    if (!noSequential || !prevChar || !isSequentialPair(prevChar, candidate)) {
      return candidate;
    }
  }
  return pickRandomChar(pool);
}

function formatPassphraseWord(word: string, wordCase: PassphraseWordCase): string {
  if (wordCase === 'upper') return word.toUpperCase();
  if (wordCase === 'title') return word.charAt(0).toUpperCase() + word.slice(1);
  if (wordCase === 'random') {
    const mode = randomUnbiasedInt(3);
    if (mode === 0) return word.toUpperCase();
    if (mode === 1) return word.charAt(0).toUpperCase() + word.slice(1);
    return word;
  }
  return word;
}

function generateTokenCredential(
  format: TokenGeneratorFormat,
  apiPrefix: string = 'sr_live_',
  pinLength: number = 8
): string {
  if (format === 'hex-256' || format === 'hex-512') {
    const bytes = fillRandomBytes(format === 'hex-512' ? 64 : 32);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  if (format === 'base64url-256') {
    return toBase64Url(fillRandomBytes(32));
  }
  if (format === 'uuid-v4') {
    const bytes = fillRandomBytes(16);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  if (format === 'recovery-key') {
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const blocks: string[] = [];
    for (let g = 0; g < 8; g++) {
      let block = '';
      for (let i = 0; i < 4; i++) block += pickRandomChar(alphabet);
      blocks.push(block);
    }
    return blocks.join('-');
  }
  if (format === 'api-key') {
    const prefix = (apiPrefix || 'sr_live_').replace(/\s+/g, '');
    return `${prefix}${toBase64Url(fillRandomBytes(30))}`;
  }
  // PIN (default 8 digits, bounded 4..24)
  const digitsLen = Math.max(4, Math.min(24, pinLength));
  const out: string[] = [];
  for (let i = 0; i < digitsLen; i++) {
    out.push(pickFilteredChar(NUMBERS, out[out.length - 1], out, true, false));
  }
  return out.join('');
}

function generatePatternCredential(
  pattern: string = 'UUll-dddd-!ss!-UUdd',
  avoidAmbiguous: boolean = true
): string {
  const cleanPool = (p: string) => (avoidAmbiguous ? p.replace(AMBIGUOUS, '') : p) || p;
  const upper = cleanPool(UPPERCASE);
  const lower = cleanPool(LOWERCASE);
  const digits = cleanPool(NUMBERS);
  const syms = cleanPool(STANDARD_SYMBOLS);
  const alnum = `${upper}${lower}${digits}`;
  const anyPool = `${alnum}${syms}`;

  let result = '';
  for (const ch of pattern) {
    if (ch === 'U') result += pickRandomChar(upper);
    else if (ch === 'l') result += pickRandomChar(lower);
    else if (ch === 'd') result += pickRandomChar(digits);
    else if (ch === 's') result += pickRandomChar(syms);
    else if (ch === 'a') result += pickRandomChar(alnum);
    else if (ch === '*') result += pickRandomChar(anyPool);
    else result += ch;
  }
  return result;
}

/**
 * Generate a cryptographically secure password, passphrase, API token/recovery key, or patterned secret.
 */
export function generateSecurePassword(options: PasswordGeneratorOptions = {}): string {
  const {
    mode = options.passphraseMode ? 'passphrase' : 'password',
    length = 24,
    lowercase = true,
    symbols = true,
    extendedSymbols = false,
    numbers = true,
    capitals = true,
    avoidAmbiguous = false,
    excludeChars = '',
    minNumbers = 2,
    minSymbols = 2,
    noSequential = true,
    noRepeating = false,
    startWithLetter = false,
    grouped = false,
    groupSize = 4,
    passphraseMode = false,
    separator = '-',
    wordCount = 6,
    wordCase = 'title',
    includeNumberInPassphrase = true,
    includeSymbolInPassphrase = true,
    tokenFormat = 'hex-256',
    apiPrefix = 'sr_live_',
    pinLength = 8,
    pattern = 'UUll-dddd-!ss!-UUdd'
  } = options;

  const effectiveMode: PasswordGeneratorMode = passphraseMode ? 'passphrase' : mode;

  if (effectiveMode === 'token') {
    return generateTokenCredential(tokenFormat, apiPrefix, pinLength);
  }

  if (effectiveMode === 'pattern') {
    return generatePatternCredential(pattern, avoidAmbiguous);
  }

  if (effectiveMode === 'passphrase') {
    const count = Math.max(3, Math.min(16, wordCount));
    const sepPool = ['-', '.', '_', '!', '@', '#'];
    const resolvedSep = separator === 'random' ? pickRandomChar(sepPool.join('')) : separator;
    const words: string[] = [];
    for (let i = 0; i < count; i++) {
      const rawWord = PASSPHRASE_WORDS[randomUnbiasedInt(PASSPHRASE_WORDS.length)];
      words.push(formatPassphraseWord(rawWord, wordCase));
    }
    if (includeNumberInPassphrase) {
      const idx = randomUnbiasedInt(words.length);
      words[idx] = `${words[idx]}${10 + randomUnbiasedInt(90)}`;
    }
    if (includeSymbolInPassphrase) {
      const symIdx = randomUnbiasedInt(words.length);
      words[symIdx] = `${words[symIdx]}${pickRandomChar('!@#$%&*?')}`;
    }
    return words.join(resolvedSep);
  }

  const excludedSet = new Set(excludeChars.split(''));
  const sanitizePool = (pool: string): string => {
    let cleaned = avoidAmbiguous ? pool.replace(AMBIGUOUS, '') : pool;
    if (excludedSet.size > 0) {
      cleaned = cleaned
        .split('')
        .filter((ch) => !excludedSet.has(ch))
        .join('');
    }
    return cleaned;
  };

  const lowerPool = lowercase ? sanitizePool(LOWERCASE) : '';
  const upperPool = capitals ? sanitizePool(UPPERCASE) : '';
  const numPool = numbers ? sanitizePool(NUMBERS) : '';
  const symPool = symbols
    ? sanitizePool(extendedSymbols ? EXTENDED_SYMBOLS : STANDARD_SYMBOLS)
    : '';

  const activePools: string[] = [lowerPool, upperPool, numPool, symPool].filter((p) => p.length > 0);
  const fallbackPool = sanitizePool(LOWERCASE) || LOWERCASE;
  const effectivePools = activePools.length > 0 ? activePools : [fallbackPool];
  const combinedCharset = effectivePools.join('');

  const targetLength = Math.max(4, Math.min(128, length));
  const chars: string[] = [];

  // Enforce required minimum digits and symbols (clamped to targetLength)
  const reqNums = numPool ? Math.min(Math.max(0, minNumbers), Math.max(0, targetLength - 1)) : 0;
  const reqSyms = symPool
    ? Math.min(Math.max(0, minSymbols), Math.max(0, targetLength - reqNums - (lowerPool || upperPool ? 1 : 0)))
    : 0;

  if (lowerPool && chars.length < targetLength) {
    chars.push(pickFilteredChar(lowerPool, chars[chars.length - 1], chars, noSequential, noRepeating));
  }
  if (upperPool && chars.length < targetLength) {
    chars.push(pickFilteredChar(upperPool, chars[chars.length - 1], chars, noSequential, noRepeating));
  }
  for (let i = 0; i < reqNums && chars.length < targetLength; i++) {
    chars.push(pickFilteredChar(numPool, chars[chars.length - 1], chars, noSequential, noRepeating));
  }
  for (let i = 0; i < reqSyms && chars.length < targetLength; i++) {
    chars.push(pickFilteredChar(symPool, chars[chars.length - 1], chars, noSequential, noRepeating));
  }

  while (chars.length < targetLength) {
    chars.push(pickFilteredChar(combinedCharset, chars[chars.length - 1], chars, noSequential, noRepeating));
  }

  let shuffled = shuffleWithCsprng(chars);

  if (noSequential) {
    for (let pass = 0; pass < 4; pass++) {
      let fixed = true;
      for (let i = 1; i < shuffled.length; i++) {
        if (isSequentialPair(shuffled[i - 1], shuffled[i])) {
          fixed = false;
          const swapIdx = randomUnbiasedInt(shuffled.length);
          const tmp = shuffled[i];
          shuffled[i] = shuffled[swapIdx];
          shuffled[swapIdx] = tmp;
        }
      }
      if (fixed) break;
    }
  }

  if (startWithLetter && (lowerPool || upperPool)) {
    const letterPool = `${upperPool}${lowerPool}`;
    const letterIdx = shuffled.findIndex((c) => letterPool.includes(c));
    if (letterIdx > 0) {
      const tmp = shuffled[0];
      shuffled[0] = shuffled[letterIdx];
      shuffled[letterIdx] = tmp;
    } else if (letterIdx === -1) {
      shuffled[0] = pickRandomChar(letterPool);
    }
  }

  if (grouped) {
    const gSize = Math.max(3, Math.min(8, groupSize));
    const segments: string[] = [];
    for (let i = 0; i < shuffled.length; i += gSize) {
      segments.push(shuffled.slice(i, i + gSize).join(''));
    }
    return segments.join('-');
  }

  return shuffled.join('');
}

/**
 * Analyze cryptographic entropy (bits), character diversity, and estimated offline crack time.
 */
export function analyzePasswordStrength(
  secret: string,
  poolSizeHint?: number
): PasswordStrengthAnalysis {
  const classes = {
    lowercase: /[a-z]/.test(secret),
    uppercase: /[A-Z]/.test(secret),
    digits: /[0-9]/.test(secret),
    symbols: /[^a-zA-Z0-9]/.test(secret)
  };

  let poolSize = poolSizeHint || 0;
  if (!poolSize) {
    if (classes.lowercase) poolSize += 26;
    if (classes.uppercase) poolSize += 26;
    if (classes.digits) poolSize += 10;
    if (classes.symbols) poolSize += 28;
    poolSize = Math.max(poolSize, 10);
  }

  const effectiveLength = secret.length;
  let entropyBits = Math.round(effectiveLength * Math.log2(poolSize));

  // Penalize overly short strings or lack of variety
  const classCount = Object.values(classes).filter(Boolean).length;
  if (classCount <= 1 && effectiveLength < 20) {
    entropyBits = Math.min(entropyBits, 48);
  }

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  let label: PasswordStrengthAnalysis['label'] = 'Weak';
  if (entropyBits >= 128) {
    score = 4;
    label = 'Post-Quantum Grade';
  } else if (entropyBits >= 96) {
    score = 4;
    label = 'Fortress';
  } else if (entropyBits >= 72) {
    score = 3;
    label = 'Strong';
  } else if (entropyBits >= 50) {
    score = 2;
    label = 'Fair';
  } else if (entropyBits >= 30) {
    score = 1;
    label = 'Weak';
  }

  // Offline cracking estimate against 10^12 guesses/sec GPU cluster
  const guessesPerSecondLog2 = Math.log2(1e12); // ~39.86 bits/sec
  const secondsLog2 = Math.max(0, entropyBits - 1 - guessesPerSecondLog2);
  let crackTimeGpu = '< 1 second';
  if (secondsLog2 > 95) {
    crackTimeGpu = '> Trillions of years (Unbreakable)';
  } else if (secondsLog2 > 55) {
    crackTimeGpu = '> Billions of years';
  } else if (secondsLog2 > 42) {
    crackTimeGpu = '> Millions of years';
  } else if (secondsLog2 > 32) {
    crackTimeGpu = 'Thousands of years';
  } else if (secondsLog2 > 25) {
    crackTimeGpu = 'Years';
  } else if (secondsLog2 > 16) {
    crackTimeGpu = 'Hours – Days';
  }

  return { entropyBits, score, label, crackTimeGpu, classes };
}

/**
 * Generate a batch of distinct CSPRNG candidates cleanly for comparison/selection.
 */
export function generatePasswordBatch(
  options: PasswordGeneratorOptions = {},
  count: number = 5
): string[] {
  const results = new Set<string>();
  const target = Math.max(1, Math.min(10, count));
  for (let i = 0; i < target * 3 && results.size < target; i++) {
    results.add(generateSecurePassword(options));
  }
  return Array.from(results);
}

// ============================================================================
// NIST FIPS 203: ML-KEM-768 Post-Quantum Key Encapsulation + GF(2^8) Sharding
// ============================================================================

export interface PostQuantumEnvelope {
  mlKemPublicKey: string; // 1184 bytes Base64 (FIPS 203 parameter)
  mlKemCiphertext: string; // 1088 bytes Base64 (FIPS 203 parameter)
  sharedSecretHash: string; // SHA3-256 commitment to encapsulated ML-KEM shared secret
  algorithm: 'NIST-FIPS-203-ML-KEM-768';
  epoch: number;
}

/**
 * Generate real NIST FIPS 203 ML-KEM-768 hybrid keypair and encapsulate AES-256 master key
 */
export async function generatePassPqcEnvelope(
  recipientPublicKeyB64?: string
): Promise<PostQuantumEnvelope> {
  const { envelope } = generateStandardPqcEnvelope({
    epoch: 1,
    recipientPublicKey: recipientPublicKeyB64
      ? pqcBase64ToBytes(recipientPublicKeyB64)
      : undefined,
  });
  return envelope;
}

/**
 * Generates an ML-KEM-768 Pass envelope alongside its decapsulation key.
 */
export async function generatePassPqcEnvelopeWithSecret(): Promise<{
  envelope: PostQuantumEnvelope;
  sharedSecret: Uint8Array;
  secretKey?: Uint8Array;
}> {
  return generateStandardPqcEnvelope({ epoch: 1 });
}

/**
 * Decapsulates a Pass PostQuantumEnvelope using the ML-KEM-768 secret key.
 */
export function decapsulatePassPqcEnvelope(
  envelope: Pick<PostQuantumEnvelope, 'mlKemCiphertext' | 'sharedSecretHash'>,
  secretKey: Uint8Array
): Uint8Array {
  return verifyAndDecapsulateStandardPqcEnvelope(envelope, secretKey, false);
}

/**
 * Splits a Stealth Pass Base64 master key across k-of-n GF(2^8) Shamir shares.
 */
export async function splitPassMasterKeyGF256(
  rawKeyBase64: string,
  threshold = 2,
  totalShares = 3
): Promise<SplitShamirResult> {
  return splitKeyBase64GF256(rawKeyBase64, threshold, totalShares);
}

/**
 * Reconstructs a Stealth Pass Base64 master key from k GF(2^8) Shamir shares.
 */
export async function combinePassMasterKeyGF256(shares: ShamirShare[]): Promise<string> {
  return combineKeyBase64GF256(shares, false);
}

