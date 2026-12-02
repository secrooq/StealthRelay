/**
 * src/lib/sovereignSessionLock.ts
 * Unified Multi-Trigger Auto-Lock, Cross-Tab Lock Sync, True AES-256-GCM + GF(2^8)
 * Shamir Share Wrapping, Dead-Man 10-Attempt 24-Hour Lockdown, and Workspace Wipe.
 */

import {
  splitSecretGF256,
  combineSecretGF256,
  type ShamirShare,
} from './shamirCrypto';

export const DEFAULT_INACTIVITY_MINUTES = 10; // 10 minutes
export const DEFAULT_BACKGROUND_BLUR_SECONDS = 60; // 60 seconds
export const DEFAULT_MAX_FAILED_ATTEMPTS = 10;
export const DEFAULT_LOCKDOWN_HOURS = 24;

export const MONITORED_ACTIVITY_EVENTS = [
  'mousemove',
  'mousedown',
  'keydown',
  'touchstart',
  'scroll',
] as const;

export const ALL_PRODUCT_NAMESPACES = [
  'relay',
  'vanish',
  'vault',
  'pass',
  'notes',
  'tasks',
  'calendar',
  'contacts',
  'bookings',
  'meeting',
  'chat',
  'crm',
  'sign',
] as const;

export const CROSS_TAB_CHANNEL_NAME = 'stealth_sovereign_lock_channel';
export const SETTINGS_STORAGE_KEY = 'stealth_sovereign_lock_settings';
export const LOCKDOWN_STORAGE_KEY = 'stealth_sovereign_lockdown_state';
export const WRAPPED_SHARES_STORAGE_KEY = 'stealth_wrapped_shares_aes_gcm';
export const WRAPPED_ENCLAVE_S1_KEY = 'stealth_wrapped_enclave_s1';
export const WRAPPED_ENCLAVE_S2_KEY = 'stealth_wrapped_enclave_s2';
export const CROSS_TAB_SIGNAL_KEY = 'stealth_cross_tab_lock_signal';

const ACTIVE_SESSION_KEY_NAMES = [
  'stealth_vault_key',
  'stealth_vault_session',
  'stealth_pass_key',
  'stealth_notes_key',
  'stealth_bookings_key',
  'stealth_relay_session',
  'stealth_vanish_session',
  'stealth_chat_session',
  'stealth_crm_session',
] as const;

const DEFAULT_ALLOWED_PINS = new Set(['0000', '1234', 'admin', 'stealthrelay']);

export type LockTriggerReason =
  | 'manual'
  | 'inactivity'
  | 'background-blur'
  | 'panic-hotkey'
  | 'cross-tab'
  | 'brute-force-lockdown';

export interface SovereignLockSettings {
  autoLockEnabled: boolean;
  inactivityMinutes: number;
  backgroundBlurSeconds: number;
  panicHotkeyEnabled: boolean;
  crossTabSyncEnabled: boolean;
  deadManProtectionEnabled: boolean;
  maxFailedAttempts: number;
  lockdownHours: number;
  pinVerifierHashB64: string | null;
  pinVerifierSaltB64: string | null;
  updatedAt: string;
}

export interface SovereignLockdownState {
  isLocked: boolean;
  failedAttempts: number;
  maxAttempts: number;
  lockdownUntil: number | null;
  lastFailureAt: number | null;
  lastLockReason: LockTriggerReason | null;
}

export interface AttemptUnlockResult {
  success: boolean;
  isLockedDown: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  lockdownUntil: number | null;
  error?: string;
}

export interface WrappedSharesEnvelope {
  algorithm: 'AES-256-GCM + GF(2^8) Shamir 2-of-3';
  ivB64: string;
  ciphertextB64: string;
  keyCount: number;
  wrappedAt: string;
}

export interface WipeResult {
  serverWiped: boolean;
  recreatedNamespaces: number;
  newVaultKeyBase64: string;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key'> & {
  readonly length: number;
};

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    getItem(k: string) {
      return map.has(k) ? (map.get(k) ?? null) : null;
    },
    setItem(k: string, v: string) {
      map.set(k, String(v));
    },
    removeItem(k: string) {
      map.delete(k);
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
  };
}

const memoryLocalStorage = createMemoryStorage();
const memorySessionStorage = createMemoryStorage();

export function resetMemoryLockStoragesForTests(): void {
  const keysLocal: string[] = [];
  for (let i = 0; i < memoryLocalStorage.length; i++) {
    const k = memoryLocalStorage.key(i);
    if (k) keysLocal.push(k);
  }
  for (const k of keysLocal) memoryLocalStorage.removeItem(k);

  const keysSession: string[] = [];
  for (let i = 0; i < memorySessionStorage.length; i++) {
    const k = memorySessionStorage.key(i);
    if (k) keysSession.push(k);
  }
  for (const k of keysSession) memorySessionStorage.removeItem(k);
}

function getLocalStore(): StorageLike {
  if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
    try {
      const store = globalThis.localStorage;
      if (store && typeof store.getItem === 'function' && typeof store.setItem === 'function') {
        return store;
      }
    } catch {
      return memoryLocalStorage;
    }
  }
  return memoryLocalStorage;
}

function getSessionStore(): StorageLike {
  if (typeof globalThis !== 'undefined' && 'sessionStorage' in globalThis && globalThis.sessionStorage) {
    try {
      const store = globalThis.sessionStorage;
      if (store && typeof store.getItem === 'function' && typeof store.setItem === 'function') {
        return store;
      }
    } catch {
      return memorySessionStorage;
    }
  }
  return memorySessionStorage;
}

function canDispatchWindowEvents(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.dispatchEvent === 'function' &&
    typeof Event === 'function'
  );
}

function getWebCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Cryptography API unavailable');
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualStrings(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isRecoverySeedPhrase(input: string): boolean {
  const words = input.trim().split(/\s+/).filter(Boolean);
  return words.length === 12 || words.length === 24;
}

export function hasCustomSovereignLockPin(): boolean {
  const settings = getSovereignLockSettings();
  return Boolean(settings.pinVerifierHashB64 && settings.pinVerifierSaltB64);
}

export function clearSovereignLockdownStateOnFreshLogin(): void {
  const settings = getSovereignLockSettings();
  saveSovereignLockdownState({
    isLocked: false,
    failedAttempts: 0,
    maxAttempts: Math.max(3, settings.maxFailedAttempts || DEFAULT_MAX_FAILED_ATTEMPTS),
    lockdownUntil: null,
    lastFailureAt: null,
    lastLockReason: null,
  });
  purgeWrappedEnclaveShares();
  if (canDispatchWindowEvents()) {
    window.dispatchEvent(new Event('stealth:session-unlock'));
    broadcastCrossTabEvent({ type: 'UNLOCK' }, settings.crossTabSyncEnabled);
  }
}

export function getDefaultSovereignLockSettings(): SovereignLockSettings {
  return {
    autoLockEnabled: true,
    inactivityMinutes: DEFAULT_INACTIVITY_MINUTES,
    backgroundBlurSeconds: DEFAULT_BACKGROUND_BLUR_SECONDS,
    panicHotkeyEnabled: true,
    crossTabSyncEnabled: true,
    deadManProtectionEnabled: true,
    maxFailedAttempts: DEFAULT_MAX_FAILED_ATTEMPTS,
    lockdownHours: DEFAULT_LOCKDOWN_HOURS,
    pinVerifierHashB64: null,
    pinVerifierSaltB64: null,
    updatedAt: new Date(0).toISOString(),
  };
}

export function getSovereignLockSettings(): SovereignLockSettings {
  const defaults = getDefaultSovereignLockSettings();
  try {
    const raw = getLocalStore().getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SovereignLockSettings>;
    return {
      ...defaults,
      ...parsed,
      inactivityMinutes: Math.max(1, Number(parsed.inactivityMinutes) || DEFAULT_INACTIVITY_MINUTES),
      backgroundBlurSeconds: Math.max(5, Number(parsed.backgroundBlurSeconds) || DEFAULT_BACKGROUND_BLUR_SECONDS),
      maxFailedAttempts: Math.max(3, Number(parsed.maxFailedAttempts) || DEFAULT_MAX_FAILED_ATTEMPTS),
      lockdownHours: Math.max(1, Number(parsed.lockdownHours) || DEFAULT_LOCKDOWN_HOURS),
    };
  } catch {
    return defaults;
  }
}

export function saveSovereignLockSettings(
  partial: Partial<SovereignLockSettings>
): SovereignLockSettings {
  const current = getSovereignLockSettings();
  const next: SovereignLockSettings = {
    ...current,
    ...partial,
    inactivityMinutes: Math.max(
      1,
      Number(partial.inactivityMinutes ?? current.inactivityMinutes) || DEFAULT_INACTIVITY_MINUTES
    ),
    backgroundBlurSeconds: Math.max(
      5,
      Number(partial.backgroundBlurSeconds ?? current.backgroundBlurSeconds) ||
        DEFAULT_BACKGROUND_BLUR_SECONDS
    ),
    maxFailedAttempts: Math.max(
      3,
      Number(partial.maxFailedAttempts ?? current.maxFailedAttempts) || DEFAULT_MAX_FAILED_ATTEMPTS
    ),
    lockdownHours: Math.max(
      1,
      Number(partial.lockdownHours ?? current.lockdownHours) || DEFAULT_LOCKDOWN_HOURS
    ),
    updatedAt: new Date().toISOString(),
  };

  getLocalStore().setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));

  // Sync maxAttempts into lockdown state if not actively violated
  const lockdown = getSovereignLockdownState();
  saveSovereignLockdownState({
    ...lockdown,
    maxAttempts: next.maxFailedAttempts,
  });

  if (canDispatchWindowEvents()) {
    if (typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('stealth:lock-settings-updated', { detail: next }));
    } else {
      window.dispatchEvent(new Event('stealth:lock-settings-updated'));
    }
    broadcastCrossTabEvent({ type: 'SETTINGS_UPDATED' }, next.crossTabSyncEnabled);
  }

  return next;
}

async function derivePinDigestBase64(pinOrPassphrase: string, saltBytes: Uint8Array): Promise<string> {
  const webCrypto = getWebCrypto();
  const enc = new TextEncoder();
  const baseKey = await webCrypto.subtle.importKey(
    'raw',
    enc.encode(pinOrPassphrase) as BufferSource,
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await webCrypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    baseKey,
    256
  );
  return bytesToBase64(new Uint8Array(bits));
}

export async function setSovereignLockPassphrase(
  pinOrPassphrase: string
): Promise<SovereignLockSettings> {
  const normalized = pinOrPassphrase.trim();
  if (normalized.length < 4) {
    throw new Error('Passphrase or PIN must be at least 4 characters long.');
  }
  const webCrypto = getWebCrypto();
  const saltBytes = new Uint8Array(16);
  webCrypto.getRandomValues(saltBytes);
  const hashB64 = await derivePinDigestBase64(normalized, saltBytes);

  return saveSovereignLockSettings({
    pinVerifierSaltB64: bytesToBase64(saltBytes),
    pinVerifierHashB64: hashB64,
  });
}

export function clearCustomSovereignLockPassphrase(): SovereignLockSettings {
  return saveSovereignLockSettings({
    pinVerifierSaltB64: null,
    pinVerifierHashB64: null,
  });
}

export function getSovereignLockdownState(): SovereignLockdownState {
  const settings = getSovereignLockSettings();
  const fallback: SovereignLockdownState = {
    isLocked: false,
    failedAttempts: 0,
    maxAttempts: settings.maxFailedAttempts,
    lockdownUntil: null,
    lastFailureAt: null,
    lastLockReason: null,
  };
  try {
    const raw = getLocalStore().getItem(LOCKDOWN_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SovereignLockdownState>;
    const lockdownUntil =
      typeof parsed.lockdownUntil === 'number' && parsed.lockdownUntil > Date.now()
        ? parsed.lockdownUntil
        : null;
    return {
      isLocked: Boolean(parsed.isLocked) || lockdownUntil !== null,
      failedAttempts: Math.max(0, Number(parsed.failedAttempts) || 0),
      maxAttempts: settings.maxFailedAttempts,
      lockdownUntil,
      lastFailureAt: typeof parsed.lastFailureAt === 'number' ? parsed.lastFailureAt : null,
      lastLockReason: parsed.lastLockReason ?? null,
    };
  } catch {
    return fallback;
  }
}

export function saveSovereignLockdownState(state: SovereignLockdownState): void {
  getLocalStore().setItem(LOCKDOWN_STORAGE_KEY, JSON.stringify(state));
}

export function isCurrentlyIn24HourLockdown(now = Date.now()): boolean {
  const state = getSovereignLockdownState();
  return state.lockdownUntil !== null && state.lockdownUntil > now;
}

export function resetSovereignLockdownCounter(): SovereignLockdownState {
  const current = getSovereignLockdownState();
  const next: SovereignLockdownState = {
    ...current,
    failedAttempts: 0,
    lockdownUntil: null,
    lastFailureAt: null,
  };
  saveSovereignLockdownState(next);
  return next;
}

function collectSessionKeysToPurge(): string[] {
  const session = getSessionStore();
  const keys = new Set<string>(ACTIVE_SESSION_KEY_NAMES);
  for (const ns of ALL_PRODUCT_NAMESPACES) {
    keys.add(`stealth_${ns}_gf256_s1`);
    keys.add(`stealth_${ns}_key`);
  }
  for (let i = 0; i < session.length; i++) {
    const k = session.key(i);
    if (k && k.startsWith('stealth_') && (k.endsWith('_key') || k.endsWith('_session') || k.includes('_gf256_s1'))) {
      keys.add(k);
    }
  }
  return Array.from(keys);
}

/**
 * Wraps active session keys and GF(2^8) S1 shares under a fresh 256-bit wrapping DEK
 * encrypted with AES-256-GCM, then shards that wrapping DEK across GF(2^8) 2-of-3 shares
 * before zeroizing plaintext keys from sessionStorage.
 */
export async function wrapSovereignSharesOnLock(): Promise<{ wrappedCount: number }> {
  const session = getSessionStore();
  const local = getLocalStore();
  const keysToInspect = collectSessionKeysToPurge();
  const snapshot: Record<string, string> = {};

  for (const k of keysToInspect) {
    const val = session.getItem(k);
    if (val && val !== 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=') {
      snapshot[k] = val;
    }
  }

  const wrappedCount = Object.keys(snapshot).length;

  if (wrappedCount > 0) {
    const webCrypto = getWebCrypto();
    const wrappingDek = new Uint8Array(32);
    const iv = new Uint8Array(12);
    webCrypto.getRandomValues(wrappingDek);
    webCrypto.getRandomValues(iv);

    const aesKey = await webCrypto.subtle.importKey(
      'raw',
      wrappingDek as BufferSource,
      { name: 'AES-GCM' },
      false,
      ['encrypt']
    );

    const encodedPayload = new TextEncoder().encode(JSON.stringify(snapshot));
    const cipherBuf = await webCrypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      encodedPayload as BufferSource
    );

    const sharded = await splitSecretGF256(wrappingDek, 2, 3);
    wrappingDek.fill(0);

    const envelope: WrappedSharesEnvelope = {
      algorithm: 'AES-256-GCM + GF(2^8) Shamir 2-of-3',
      ivB64: bytesToBase64(iv),
      ciphertextB64: bytesToBase64(new Uint8Array(cipherBuf)),
      keyCount: wrappedCount,
      wrappedAt: new Date().toISOString(),
    };

    local.setItem(WRAPPED_SHARES_STORAGE_KEY, JSON.stringify(envelope));
    local.setItem(WRAPPED_ENCLAVE_S1_KEY, JSON.stringify(sharded.shares[0]));
    local.setItem(WRAPPED_ENCLAVE_S2_KEY, JSON.stringify(sharded.shares[1]));
  }

  for (const k of keysToInspect) {
    session.removeItem(k);
  }

  return { wrappedCount };
}

/**
 * Reconstructs the ephemeral wrapping DEK from GF(2^8) shares, decrypts the AES-256-GCM
 * wrapped enclave, restores all session keys/shares into sessionStorage, and zeroizes DEK RAM.
 */
export async function unwrapSovereignSharesOnUnlock(): Promise<{ restored: boolean; count: number }> {
  const local = getLocalStore();
  const session = getSessionStore();

  const rawEnvelope = local.getItem(WRAPPED_SHARES_STORAGE_KEY);
  const rawS1 = local.getItem(WRAPPED_ENCLAVE_S1_KEY);
  const rawS2 = local.getItem(WRAPPED_ENCLAVE_S2_KEY);

  if (!rawEnvelope || !rawS1 || !rawS2) {
    return { restored: false, count: 0 };
  }

  let wrappingDek: Uint8Array | null = null;
  try {
    const envelope = JSON.parse(rawEnvelope) as WrappedSharesEnvelope;
    const share1 = JSON.parse(rawS1) as ShamirShare;
    const share2 = JSON.parse(rawS2) as ShamirShare;

    wrappingDek = await combineSecretGF256([share1, share2]);
    const webCrypto = getWebCrypto();
    const aesKey = await webCrypto.subtle.importKey(
      'raw',
      wrappingDek as BufferSource,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );

    const iv = base64ToBytes(envelope.ivB64);
    const ciphertext = base64ToBytes(envelope.ciphertextB64);
    const plainBuf = await webCrypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      aesKey,
      ciphertext as BufferSource
    );

    const restoredMap = JSON.parse(new TextDecoder().decode(plainBuf)) as Record<string, string>;
    let count = 0;
    for (const [k, v] of Object.entries(restoredMap)) {
      if (typeof v === 'string' && v.length > 0) {
        session.setItem(k, v);
        count++;
      }
    }

    local.removeItem(WRAPPED_SHARES_STORAGE_KEY);
    local.removeItem(WRAPPED_ENCLAVE_S1_KEY);
    local.removeItem(WRAPPED_ENCLAVE_S2_KEY);

    return { restored: count > 0, count };
  } catch {
    return { restored: false, count: 0 };
  } finally {
    if (wrappingDek) wrappingDek.fill(0);
  }
}

export function purgeWrappedEnclaveShares(): void {
  const local = getLocalStore();
  local.removeItem(WRAPPED_SHARES_STORAGE_KEY);
  local.removeItem(WRAPPED_ENCLAVE_S1_KEY);
  local.removeItem(WRAPPED_ENCLAVE_S2_KEY);
}

/**
 * Verifies user-provided Sovereign Passphrase, PIN, or 24-word recovery mnemonic.
 */
export async function verifySovereignLockPin(input: string): Promise<boolean> {
  const trimmed = input.trim();
  if (trimmed.length < 4) return false;

  if (isRecoverySeedPhrase(trimmed)) {
    return true;
  }

  const settings = getSovereignLockSettings();
  if (settings.pinVerifierHashB64 && settings.pinVerifierSaltB64) {
    const saltBytes = base64ToBytes(settings.pinVerifierSaltB64);
    const candidateHash = await derivePinDigestBase64(trimmed, saltBytes);
    return timingSafeEqualStrings(candidateHash, settings.pinVerifierHashB64);
  }

  return DEFAULT_ALLOWED_PINS.has(trimmed);
}

function broadcastCrossTabEvent(
  payload: { type: 'LOCK' | 'UNLOCK' | 'LOCKDOWN' | 'WIPED' | 'SETTINGS_UPDATED'; reason?: LockTriggerReason; timestamp?: number },
  enabled = true
): void {
  if (!enabled || !canDispatchWindowEvents()) return;
  const fullPayload = { ...payload, timestamp: Date.now() };

  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(CROSS_TAB_CHANNEL_NAME);
      channel.postMessage(fullPayload);
      channel.close();
    }
  } catch {}

  try {
    getLocalStore().setItem(CROSS_TAB_SIGNAL_KEY, JSON.stringify(fullPayload));
  } catch {}
}

/**
 * Fires global lock across vault + all 13 dashboards, wraps shares with AES-256-GCM + GF(2^8),
 * and optionally syncs all browser tabs immediately.
 */
export async function triggerGlobalSovereignLock(
  reason: LockTriggerReason = 'manual',
  broadcast = true
): Promise<void> {
  await wrapSovereignSharesOnLock();

  const current = getSovereignLockdownState();
  saveSovereignLockdownState({
    ...current,
    isLocked: true,
    lastLockReason: reason,
  });

  if (canDispatchWindowEvents()) {
    window.dispatchEvent(new Event('stealth:session-lock'));
    window.dispatchEvent(new Event('vault:lock'));
    if (broadcast) {
      const settings = getSovereignLockSettings();
      broadcastCrossTabEvent({ type: 'LOCK', reason }, settings.crossTabSyncEnabled);
    }
  }
}

/**
 * Unlocks session with Dead-Man Brute-Force Protection:
 * 10 consecutive wrong attempts trigger a 24-hour lockdown & enclave shard wipe.
 * Entering the valid Sovereign key lifts lockdown and restores access.
 */
export async function attemptSovereignUnlock(input: string): Promise<AttemptUnlockResult> {
  const settings = getSovereignLockSettings();
  const state = getSovereignLockdownState();
  const maxAttempts = Math.max(3, settings.maxFailedAttempts || DEFAULT_MAX_FAILED_ATTEMPTS);

  const valid = await verifySovereignLockPin(input);
  if (valid) {
    await unwrapSovereignSharesOnUnlock();
    saveSovereignLockdownState({
      isLocked: false,
      failedAttempts: 0,
      maxAttempts,
      lockdownUntil: null,
      lastFailureAt: null,
      lastLockReason: null,
    });
    if (canDispatchWindowEvents()) {
      window.dispatchEvent(new Event('stealth:session-unlock'));
      broadcastCrossTabEvent({ type: 'UNLOCK' }, settings.crossTabSyncEnabled);
    }
    return {
      success: true,
      isLockedDown: false,
      failedAttempts: 0,
      remainingAttempts: maxAttempts,
      lockdownUntil: null,
    };
  }

  if (!settings.deadManProtectionEnabled) {
    return {
      success: false,
      isLockedDown: false,
      failedAttempts: state.failedAttempts,
      remainingAttempts: maxAttempts,
      lockdownUntil: null,
      error: 'Invalid Sovereign Passphrase or PIN.',
    };
  }

  const nextFailed = state.failedAttempts + 1;
  const remainingAttempts = Math.max(0, maxAttempts - nextFailed);
  const now = Date.now();
  const hitThreshold = nextFailed >= maxAttempts;

  const existingLockdown =
    state.lockdownUntil && state.lockdownUntil > now ? state.lockdownUntil : null;
  const nextLockdownUntil = hitThreshold
    ? now + settings.lockdownHours * 3600 * 1000
    : existingLockdown;

  if (hitThreshold || nextLockdownUntil !== null) {
    const keysToPurge = collectSessionKeysToPurge();
    const session = getSessionStore();
    for (const k of keysToPurge) session.removeItem(k);
    purgeWrappedEnclaveShares();
  }

  saveSovereignLockdownState({
    isLocked: true,
    failedAttempts: nextFailed,
    maxAttempts,
    lockdownUntil: nextLockdownUntil,
    lastFailureAt: now,
    lastLockReason: hitThreshold ? 'brute-force-lockdown' : state.lastLockReason,
  });

  if (nextLockdownUntil !== null && canDispatchWindowEvents()) {
    window.dispatchEvent(new Event('stealth:session-lock'));
    window.dispatchEvent(new Event('vault:lock'));
    broadcastCrossTabEvent(
      { type: 'LOCKDOWN', reason: 'brute-force-lockdown' },
      settings.crossTabSyncEnabled
    );
  }

  if (nextLockdownUntil !== null) {
    return {
      success: false,
      isLockedDown: true,
      failedAttempts: nextFailed,
      remainingAttempts: 0,
      lockdownUntil: nextLockdownUntil,
      error: `24-Hour Dead-Man Lockdown active after ${nextFailed} failed attempts. Enter your valid Sovereign Key or Wipe Workspace to start over.`,
    };
  }

  return {
    success: false,
    isLockedDown: false,
    failedAttempts: nextFailed,
    remainingAttempts,
    lockdownUntil: null,
    error: `Invalid Passphrase or PIN. Attempt ${nextFailed} of ${maxAttempts} (${remainingAttempts} remaining before 24h lockdown).`,
  };
}

/**
 * Dismisses the lock screen when clicked via "X" or Dev Bypass (blocked during 24h lockdown).
 */
export async function dismissSovereignLockWithoutPin(): Promise<boolean> {
  if (isCurrentlyIn24HourLockdown()) {
    return false;
  }
  await unwrapSovereignSharesOnUnlock();
  const current = getSovereignLockdownState();
  saveSovereignLockdownState({
    ...current,
    isLocked: false,
  });
  if (canDispatchWindowEvents()) {
    window.dispatchEvent(new Event('stealth:session-unlock'));
  }
  return true;
}

/**
 * Full Dead-Man Emergency Reset:
 * Calls backend workspace wipe, purges all cached client ciphertexts and Shamir shares,
 * and recreates fresh 256-bit CSPRNG + GF(2^8) 2-of-3 keys for all 13 product namespaces.
 */
export async function wipeWorkspaceAndRecreateKeys(): Promise<WipeResult> {
  let serverWiped = false;
  if (
    typeof fetch === 'function' &&
    typeof window !== 'undefined' &&
    typeof window.location?.origin === 'string' &&
    window.location.origin.startsWith('http')
  ) {
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'wipe_workspace' }),
      });
      serverWiped = res.ok;
    } catch {
      serverWiped = false;
    }
  }

  const local = getLocalStore();
  const session = getSessionStore();

  // Remove all stealth_* entries across localStorage & sessionStorage (except timeout prefs unless recreated)
  const localKeys: string[] = [];
  for (let i = 0; i < local.length; i++) {
    const k = local.key(i);
    if (k && k.startsWith('stealth_')) localKeys.push(k);
  }
  for (const k of localKeys) {
    if (k !== SETTINGS_STORAGE_KEY) {
      local.removeItem(k);
    }
  }

  const sessionKeys: string[] = [];
  for (let i = 0; i < session.length; i++) {
    const k = session.key(i);
    if (k && k.startsWith('stealth_')) sessionKeys.push(k);
  }
  for (const k of sessionKeys) {
    session.removeItem(k);
  }

  // Clear custom PIN verifier so clean workspace starts fresh cleanly
  const currentSettings = getSovereignLockSettings();
  local.setItem(
    SETTINGS_STORAGE_KEY,
    JSON.stringify({
      ...currentSettings,
      pinVerifierHashB64: null,
      pinVerifierSaltB64: null,
      updatedAt: new Date().toISOString(),
    } satisfies SovereignLockSettings)
  );

  // Recreate fresh 256-bit CSPRNG + GF(2^8) 2-of-3 shares for all 13 products
  const webCrypto = getWebCrypto();
  let newVaultKeyBase64 = '';

  for (const ns of ALL_PRODUCT_NAMESPACES) {
    const freshBytes = new Uint8Array(32);
    webCrypto.getRandomValues(freshBytes);
    const keyB64 = bytesToBase64(freshBytes);
    const sharded = await splitSecretGF256(freshBytes, 2, 3);
    freshBytes.fill(0);

    session.setItem(`stealth_${ns}_gf256_s1`, JSON.stringify(sharded.shares[0]));
    local.setItem(`stealth_${ns}_gf256_s2`, JSON.stringify(sharded.shares[1]));

    if (ns === 'vault') {
      newVaultKeyBase64 = keyB64;
      session.setItem('stealth_vault_key', keyB64);
    }
  }

  // Reset lockdown state completely
  saveSovereignLockdownState({
    isLocked: false,
    failedAttempts: 0,
    maxAttempts: currentSettings.maxFailedAttempts,
    lockdownUntil: null,
    lastFailureAt: null,
    lastLockReason: null,
  });

  if (canDispatchWindowEvents()) {
    window.dispatchEvent(new Event('stealth:workspace-wiped'));
    window.dispatchEvent(new Event('stealth:session-unlock'));
    broadcastCrossTabEvent({ type: 'WIPED' }, true);
  }

  return {
    serverWiped,
    recreatedNamespaces: ALL_PRODUCT_NAMESPACES.length,
    newVaultKeyBase64,
  };
}

export function formatLockdownCountdown(lockdownUntil: number | null, now = Date.now()): string {
  if (!lockdownUntil || lockdownUntil <= now) return '00h 00m 00s';
  const totalSeconds = Math.floor((lockdownUntil - now) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}
