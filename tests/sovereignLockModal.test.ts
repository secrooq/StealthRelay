import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_PRODUCT_NAMESPACES,
  DEFAULT_BACKGROUND_BLUR_SECONDS,
  DEFAULT_INACTIVITY_MINUTES,
  DEFAULT_LOCKDOWN_HOURS,
  DEFAULT_MAX_FAILED_ATTEMPTS,
  MONITORED_ACTIVITY_EVENTS,
  WRAPPED_ENCLAVE_S1_KEY,
  WRAPPED_ENCLAVE_S2_KEY,
  WRAPPED_SHARES_STORAGE_KEY,
  attemptSovereignUnlock,
  getSovereignLockSettings,
  getSovereignLockdownState,
  resetMemoryLockStoragesForTests,
  setSovereignLockPassphrase,
  unwrapSovereignSharesOnUnlock,
  wipeWorkspaceAndRecreateKeys,
  wrapSovereignSharesOnLock,
} from '@/lib/sovereignSessionLock';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function makeMockStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

const PRODUCT_DASHBOARDS = [
  { file: 'src/components/RelayDashboardNew.tsx', productName: 'Stealth Relay' },
  { file: 'src/app/stealthvanish/page.tsx', productName: 'Stealth Vanish' },
  { file: 'src/components/VaultDashboardNew.tsx', productName: 'Stealth Vault' },
  { file: 'src/components/StealthPassDashboard.tsx', productName: 'Stealth Pass' },
  { file: 'src/components/StealthNotesDashboard.tsx', productName: 'Stealth Notes' },
  { file: 'src/components/StealthTasksDashboard.tsx', productName: 'Stealth Tasks' },
  { file: 'src/components/StealthMeetingDashboard.tsx', productName: 'Stealth Meeting' },
  { file: 'src/components/StealthMeetingRoom.tsx', productName: 'Stealth Meeting' },
  { file: 'src/components/StealthChatDashboard.tsx', productName: 'Stealth Chat' },
  { file: 'src/components/StealthCrmDashboard.tsx', productName: 'Stealth CRM' },
  { file: 'src/components/sign/StealthSignDashboard.tsx', productName: 'Stealth Sign' },
  { file: 'src/components/StealthCalendarDashboard.tsx', productName: 'Stealth Calendar' },
  { file: 'src/components/StealthContactsDashboard.tsx', productName: 'Stealth Contacts' },
  { file: 'src/components/StealthBookingsDashboard.tsx', productName: 'Stealth Bookings' },
];

describe('Unified Sovereign Lock Session across all 13 StealthRelay products', () => {
  it('defines canonical branding, copy, close X button, NIST footer, multi-trigger auto-lock, and cross-tab sync in SovereignLockModal', () => {
    const src = readProjectFile('src/components/SovereignLockModal.tsx');

    expect(src).toContain('STEALTH RELAY • ZERO-KNOWLEDGE ENCLAVE');
    expect(src).toContain('Sovereign Session Locked');
    expect(src).toContain(
      'In-memory cryptographic keys, GF(2^8) Shamir shards, and decrypted session buffers have been zeroized. Enter your Sovereign Passphrase or PIN to restore your zero-knowledge context.'
    );
    expect(src).toContain('Enter Passphrase or PIN');
    expect(src).toContain('Bypass (Dev)');
    expect(src).toContain('Unlock Session');
    expect(src).toContain('NIST FIPS 203 ML-KEM-768 • GF(2^8) Shamir • RAM Zeroized');
    expect(src).toContain('id="sovereign-lock-close-btn"');
    expect(src).toContain('aria-label="Close lock screen"');
    expect(src).toContain('sovereign-24h-lockdown-banner');
    expect(src).toContain('sovereign-lock-wipe-btn');
    expect(src).toContain("window.addEventListener('stealth:session-lock'");
    expect(src).toContain("e.key.toLowerCase() === 'l'");
    expect(src).toContain('e.ctrlKey || e.metaKey');
    expect(src).toContain('e.shiftKey');
    expect(src).toContain('MONITORED_ACTIVITY_EVENTS');
    expect(src).toContain("document.addEventListener('visibilitychange'");
    expect(src).toContain("window.addEventListener('blur'");
    expect(src).toContain('BroadcastChannel');
  });

  it('aligns VaultLock (with X close button) and AppWorkspaceShell to global lock dispatch', () => {
    const vaultLockSrc = readProjectFile('src/components/VaultLock.tsx');
    expect(vaultLockSrc).toContain('STEALTH RELAY • ZERO-KNOWLEDGE ENCLAVE');
    expect(vaultLockSrc).toContain('Sovereign Session Locked');
    expect(vaultLockSrc).toContain('Bypass (Dev)');
    expect(vaultLockSrc).toContain('Unlock Session');
    expect(vaultLockSrc).toContain('NIST FIPS 203 ML-KEM-768 • GF(2^8) Shamir • RAM Zeroized');
    expect(vaultLockSrc).toContain('id="vault-lock-close-btn"');

    const shellSrc = readProjectFile('src/components/AppWorkspaceShell.tsx');
    expect(shellSrc).toContain('triggerGlobalSovereignLock');
    expect(shellSrc).toContain('Lock Session');

    const lockLibSrc = readProjectFile('src/lib/sovereignSessionLock.ts');
    expect(lockLibSrc).toContain("new Event('stealth:session-lock')");
    expect(lockLibSrc).toContain("new Event('vault:lock')");
  });

  it('keeps VaultDashboardNew mounted in dev-bypass mode on vault pages', () => {
    const stealthVaultPage = readProjectFile('src/app/stealthvault/page.tsx');
    const vaultPage = readProjectFile('src/app/vault/page.tsx');

    expect(stealthVaultPage).toContain('if (isDevBypass)');
    expect(stealthVaultPage).toContain('<VaultDashboardNew />');
    expect(vaultPage).toContain('if (isDevBypass)');
    expect(vaultPage).toContain('<VaultDashboardNew />');
  });

  it('embeds SovereignAutoLockSettings in user security settings and exposes workspace wipe API', () => {
    const accountModalSrc = readProjectFile('src/components/AccountSettingsModal.tsx');
    const overviewSrc = readProjectFile('src/components/SettingsOverviewNew.tsx');
    const settingsCompSrc = readProjectFile('src/components/SovereignAutoLockSettings.tsx');
    const workspacesRouteSrc = readProjectFile('src/app/api/workspaces/route.ts');

    expect(accountModalSrc).toContain('<SovereignAutoLockSettings />');
    expect(overviewSrc).toContain('<SovereignAutoLockSettings />');
    expect(settingsCompSrc).toContain('settings-wipe-workspace-btn');
    expect(settingsCompSrc).toContain('Dead-Man Brute-Force Protection');
    expect(settingsCompSrc).toContain('Multi-Trigger Auto-Lock');
    expect(workspacesRouteSrc).toContain("if (action === 'wipe_workspace')");
  });

  it('wires SovereignLockModal into all 13 products and removes legacy lock modals', () => {
    for (const { file, productName } of PRODUCT_DASHBOARDS) {
      const src = readProjectFile(file);

      expect(src, `${file} should import SovereignLockModal`).toContain('SovereignLockModal');
      expect(src, `${file} should render <SovereignLockModal`).toContain('<SovereignLockModal');
      expect(src, `${file} should pass productName="${productName}"`).toContain(
        `productName="${productName}"`
      );

      expect(src, `${file} should not retain legacy dark lock modal #11161D`).not.toContain('#11161D');
      expect(src, `${file} should not retain legacy dark lock modal #11161B`).not.toContain('#11161B');
      expect(src, `${file} should not retain Quick Unlock (Demo PIN)`).not.toContain(
        'Quick Unlock (Demo PIN)'
      );
      expect(src, `${file} should not retain Sovereign Relay Locked heading`).not.toContain(
        'Sovereign Relay Locked'
      );
      expect(src, `${file} should not retain Stealth Sign Session Locked heading`).not.toContain(
        'Stealth Sign Session Locked'
      );
    }
  });
});

describe('Sovereign Auto-Lock, AES-256-GCM + GF(2^8) Share Wrapping & Dead-Man 10-Attempt 24h Lockdown', () => {
  const originalLocalStorage = (globalThis as any).localStorage;
  const originalSessionStorage = (globalThis as any).sessionStorage;
  let mockLocal: Storage;
  let mockSession: Storage;

  beforeEach(() => {
    resetMemoryLockStoragesForTests();
    mockLocal = makeMockStorage();
    mockSession = makeMockStorage();
    (globalThis as any).localStorage = mockLocal;
    (globalThis as any).sessionStorage = mockSession;
  });

  afterEach(() => {
    (globalThis as any).localStorage = originalLocalStorage;
    (globalThis as any).sessionStorage = originalSessionStorage;
  });

  it('uses strict defaults: 10m inactivity, 5 activity events, 60s blur/sleep, 10 attempts, 24h lockdown', () => {
    const settings = getSovereignLockSettings();
    expect(DEFAULT_INACTIVITY_MINUTES).toBe(10);
    expect(DEFAULT_BACKGROUND_BLUR_SECONDS).toBe(60);
    expect(DEFAULT_MAX_FAILED_ATTEMPTS).toBe(10);
    expect(DEFAULT_LOCKDOWN_HOURS).toBe(24);
    expect(Array.from(MONITORED_ACTIVITY_EVENTS)).toEqual([
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
    ]);
    expect(ALL_PRODUCT_NAMESPACES).toHaveLength(13);
    expect(settings.inactivityMinutes).toBe(10);
    expect(settings.backgroundBlurSeconds).toBe(60);
    expect(settings.maxFailedAttempts).toBe(10);
    expect(settings.lockdownHours).toBe(24);
  });

  it('wraps session keys & GF(2^8) shares with AES-256-GCM + 2-of-3 GF(2^8) on lock and restores them identically on unlock', async () => {
    mockSession.setItem('stealth_vault_key', 'VGVzdFZhdWx0S2V5MzJCeXRlc1NlY3JldEtleSEhISE=');
    mockSession.setItem(
      'stealth_sign_gf256_s1',
      JSON.stringify({ index: 1, dataB64: 'U2hhcmUxU2lnbg==', hash: 'h1' })
    );

    const wrapResult = await wrapSovereignSharesOnLock();
    expect(wrapResult.wrappedCount).toBe(2);

    // Plaintext keys purged from sessionStorage while locked
    expect(mockSession.getItem('stealth_vault_key')).toBeNull();
    expect(mockSession.getItem('stealth_sign_gf256_s1')).toBeNull();

    // Wrapped AES-256-GCM envelope and two GF(2^8) shares persisted in localStorage
    const envelope = JSON.parse(mockLocal.getItem(WRAPPED_SHARES_STORAGE_KEY)!);
    expect(envelope.algorithm).toBe('AES-256-GCM + GF(2^8) Shamir 2-of-3');
    expect(mockLocal.getItem(WRAPPED_ENCLAVE_S1_KEY)).toBeTruthy();
    expect(mockLocal.getItem(WRAPPED_ENCLAVE_S2_KEY)).toBeTruthy();

    const unwrapResult = await unwrapSovereignSharesOnUnlock();
    expect(unwrapResult.restored).toBe(true);
    expect(unwrapResult.count).toBe(2);
    expect(mockSession.getItem('stealth_vault_key')).toBe(
      'VGVzdFZhdWx0S2V5MzJCeXRlc1NlY3JldEtleSEhISE='
    );
    expect(mockSession.getItem('stealth_sign_gf256_s1')).toBe(
      JSON.stringify({ index: 1, dataB64: 'U2hhcmUxU2lnbg==', hash: 'h1' })
    );
  });

  it('triggers 24-hour lockdown after 10 wrong attempts, unlocks on valid key during lockdown, and wipes + recreates all 13 keys on reset', async () => {
    await setSovereignLockPassphrase('Sovereign#2026');
    mockSession.setItem('stealth_vault_key', 'T3JpZ2luYWxWYXVsdEtleQ==');
    await wrapSovereignSharesOnLock();

    for (let attempt = 1; attempt <= 9; attempt++) {
      const res = await attemptSovereignUnlock(`wrong-${attempt}`);
      expect(res.success).toBe(false);
      expect(res.isLockedDown).toBe(false);
      expect(res.failedAttempts).toBe(attempt);
      expect(res.remainingAttempts).toBe(10 - attempt);
    }

    // 10th wrong attempt triggers 24-hour lockdown and purges wrapped enclave shards
    const tenthRes = await attemptSovereignUnlock('wrong-10');
    expect(tenthRes.success).toBe(false);
    expect(tenthRes.isLockedDown).toBe(true);
    expect(tenthRes.failedAttempts).toBe(10);
    expect(tenthRes.remainingAttempts).toBe(0);
    expect(tenthRes.lockdownUntil).toBeGreaterThan(Date.now() + 23 * 3600 * 1000);
    expect(mockLocal.getItem(WRAPPED_SHARES_STORAGE_KEY)).toBeNull();

    // Valid key still lifts the 24-hour lockdown cleanly
    const overrideRes = await attemptSovereignUnlock('Sovereign#2026');
    expect(overrideRes.success).toBe(true);
    expect(overrideRes.isLockedDown).toBe(false);
    expect(getSovereignLockdownState().lockdownUntil).toBeNull();

    // Re-trigger 10 attempts, then wipe workspace & recreate fresh GF(2^8) keys across all 13 namespaces
    for (let i = 1; i <= 10; i++) {
      await attemptSovereignUnlock(`brute-${i}`);
    }
    expect(getSovereignLockdownState().lockdownUntil).toBeGreaterThan(Date.now());

    const wipeRes = await wipeWorkspaceAndRecreateKeys();
    expect(wipeRes.recreatedNamespaces).toBe(13);
    expect(wipeRes.newVaultKeyBase64.length).toBeGreaterThanOrEqual(43);
    expect(getSovereignLockdownState().lockdownUntil).toBeNull();
    expect(getSovereignLockdownState().failedAttempts).toBe(0);

    for (const ns of ALL_PRODUCT_NAMESPACES) {
      expect(mockSession.getItem(`stealth_${ns}_gf256_s1`)).toBeTruthy();
      expect(mockLocal.getItem(`stealth_${ns}_gf256_s2`)).toBeTruthy();
    }
  });
});
