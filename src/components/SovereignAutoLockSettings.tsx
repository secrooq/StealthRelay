'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Flame,
  Key,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import {
  clearCustomSovereignLockPassphrase,
  formatLockdownCountdown,
  getSovereignLockSettings,
  getSovereignLockdownState,
  resetSovereignLockdownCounter,
  saveSovereignLockSettings,
  setSovereignLockPassphrase,
  triggerGlobalSovereignLock,
  wipeWorkspaceAndRecreateKeys,
  type SovereignLockSettings,
  type SovereignLockdownState,
} from '@/lib/sovereignSessionLock';
import { useVault } from '@/components/VaultProvider';

export default function SovereignAutoLockSettings() {
  const { setVaultKey } = useVault();
  const [settings, setSettings] = useState<SovereignLockSettings>(() =>
    getSovereignLockSettings()
  );
  const [lockdownState, setLockdownState] = useState<SovereignLockdownState>(() =>
    getSovereignLockdownState()
  );
  const [newPin, setNewPin] = useState('');
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const [wipeNotice, setWipeNotice] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const refreshState = () => {
    setSettings(getSovereignLockSettings());
    setLockdownState(getSovereignLockdownState());
    setNowMs(Date.now());
  };

  useEffect(() => {
    refreshState();
    const handleSync = () => refreshState();
    window.addEventListener('stealth:lock-settings-updated', handleSync);
    window.addEventListener('stealth:session-lock', handleSync);
    window.addEventListener('stealth:session-unlock', handleSync);
    window.addEventListener('stealth:workspace-wiped', handleSync);
    return () => {
      window.removeEventListener('stealth:lock-settings-updated', handleSync);
      window.removeEventListener('stealth:session-lock', handleSync);
      window.removeEventListener('stealth:session-unlock', handleSync);
      window.removeEventListener('stealth:workspace-wiped', handleSync);
    };
  }, []);

  const isLockedDown =
    lockdownState.lockdownUntil !== null && lockdownState.lockdownUntil > nowMs;

  useEffect(() => {
    if (!isLockedDown) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [isLockedDown]);

  const updateSetting = (patch: Partial<SovereignLockSettings>, msg?: string) => {
    const updated = saveSovereignLockSettings(patch);
    setSettings(updated);
    setLockdownState(getSovereignLockdownState());
    if (msg) {
      setPinStatus(msg);
      setTimeout(() => setPinStatus(null), 3000);
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinStatus(null);
    try {
      const updated = await setSovereignLockPassphrase(newPin);
      setSettings(updated);
      setNewPin('');
      setPinStatus('Custom Sovereign Lock PIN hashed with PBKDF2-SHA256.');
      setTimeout(() => setPinStatus(null), 3500);
    } catch (err: any) {
      setPinError(err?.message || 'PIN must be at least 4 characters.');
    }
  };

  const handleClearPin = () => {
    const updated = clearCustomSovereignLockPassphrase();
    setSettings(updated);
    setPinStatus('Reverted to default Sovereign Passphrase policy.');
    setTimeout(() => setPinStatus(null), 3000);
  };

  const handleWorkspaceWipe = async () => {
    setIsWiping(true);
    setPinError(null);
    try {
      const res = await wipeWorkspaceAndRecreateKeys();
      if (res.newVaultKeyBase64) {
        setVaultKey(res.newVaultKeyBase64);
      }
      setShowWipeConfirm(false);
      refreshState();
      setWipeNotice(
        `Workspace cleaned and ${res.recreatedNamespaces} product GF(2^8) Shamir key enclaves recreated.`
      );
      setTimeout(() => setWipeNotice(null), 5000);
    } catch {
      setPinError('Workspace wipe failed. Please retry.');
    } finally {
      setIsWiping(false);
    }
  };

  return (
    <div id="sovereign-autolock-settings-section" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-mono uppercase text-neutral-500 font-semibold">
            Zero-Knowledge Auto-Lock &amp; Dead-Man Brute-Force Protection
          </h4>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Applies globally across all 13 StealthRelay products and synchronized browser tabs.
          </p>
        </div>
        <button
          id="settings-trigger-lock-now-btn"
          type="button"
          onClick={() => void triggerGlobalSovereignLock('manual', true)}
          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Lock All Now</span>
        </button>
      </div>

      {pinStatus && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{pinStatus}</span>
        </div>
      )}

      {wipeNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{wipeNotice}</span>
        </div>
      )}

      {pinError && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-rose-700">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{pinError}</span>
        </div>
      )}

      <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
        {/* 1. Multi-Trigger Auto-Lock Master Switch & Inactivity Timeout */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Clock className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#111111]">
                Multi-Trigger Auto-Lock (Inactivity Monitor)
              </div>
              <div className="text-[11px] text-neutral-500">
                Monitors <span className="font-mono">mousemove, mousedown, keydown, touchstart, scroll</span> and locks all 13 dashboards via <span className="font-mono">lockVault()</span>.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Inactivity timeout"
              value={settings.inactivityMinutes}
              disabled={!settings.autoLockEnabled}
              onChange={(e) =>
                updateSetting(
                  { inactivityMinutes: Number(e.target.value) },
                  `Inactivity auto-lock updated to ${e.target.value} minutes.`
                )
              }
              className="bg-white border border-[#EBEBEB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] focus:outline-hidden focus:border-black cursor-pointer disabled:opacity-50"
            >
              <option value={1}>1 min</option>
              <option value={5}>5 min</option>
              <option value={10}>10 min (Default)</option>
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
            </select>
            <button
              type="button"
              aria-label="Toggle multi-trigger auto-lock"
              onClick={() =>
                updateSetting(
                  { autoLockEnabled: !settings.autoLockEnabled },
                  !settings.autoLockEnabled
                    ? 'Multi-trigger auto-lock enabled.'
                    : 'Multi-trigger auto-lock paused.'
                )
              }
              className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                settings.autoLockEnabled ? 'bg-black' : 'bg-neutral-300'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  settings.autoLockEnabled ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
        </div>

        {/* 2. Tab Hidden / Screen Sleep / Window Blur Timer */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Shield className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#111111]">
                Tab Hidden / Screen Sleep / Window Blur Timer
              </div>
              <div className="text-[11px] text-neutral-500">
                Automatically wraps keys and locks session when backgrounded or after OS sleep.
              </div>
            </div>
          </div>
          <select
            aria-label="Background blur timeout"
            value={settings.backgroundBlurSeconds}
            disabled={!settings.autoLockEnabled}
            onChange={(e) =>
              updateSetting(
                { backgroundBlurSeconds: Number(e.target.value) },
                `Background blur timer set to ${e.target.value}s.`
              )
            }
            className="bg-white border border-[#EBEBEB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] focus:outline-hidden focus:border-black cursor-pointer shrink-0 disabled:opacity-50"
          >
            <option value={15}>15 seconds</option>
            <option value={30}>30 seconds</option>
            <option value={60}>60 seconds (Default)</option>
            <option value={300}>5 minutes</option>
          </select>
        </div>

        {/* 3. Instant Panic Hotkey + Cross-Tab Instant Sync */}
        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <Key className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#111111]">
                Panic Hotkey (<span className="font-mono">Ctrl/Cmd + Shift + L</span>) &amp; Cross-Tab Instant Lock Sync
              </div>
              <div className="text-[11px] text-neutral-500">
                Locks one open tab and immediately locks every other StealthRelay tab via BroadcastChannel.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                updateSetting(
                  { panicHotkeyEnabled: !settings.panicHotkeyEnabled },
                  'Panic hotkey preference saved.'
                )
              }
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                settings.panicHotkeyEnabled
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-neutral-600 border-[#EBEBEB]'
              }`}
            >
              Hotkey {settings.panicHotkeyEnabled ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={() =>
                updateSetting(
                  { crossTabSyncEnabled: !settings.crossTabSyncEnabled },
                  'Cross-tab lock synchronization updated.'
                )
              }
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition cursor-pointer ${
                settings.crossTabSyncEnabled
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-neutral-600 border-[#EBEBEB]'
              }`}
            >
              Tab Sync {settings.crossTabSyncEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* 4. Dead-Man Brute-Force Protection (AES-256-GCM + GF(2^8) + 10-attempt 24h Lockdown) */}
        <div className="p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#111111]">
                    Dead-Man Brute-Force Protection (AES-256-GCM + GF(2^8))
                  </span>
                  <span className="text-[10px] font-mono bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-full font-semibold">
                    {settings.maxFailedAttempts} attempts → {settings.lockdownHours}h Lockdown
                  </span>
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5">
                  Wraps session GF(2^8) shares with AES-256-GCM on lock. After {settings.maxFailedAttempts} failed unlock attempts, enforces a {settings.lockdownHours}-hour lockdown unless the valid key is entered or the workspace is wiped.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <select
                aria-label="Max failed attempts before lockdown"
                value={settings.maxFailedAttempts}
                disabled={!settings.deadManProtectionEnabled}
                onChange={(e) =>
                  updateSetting(
                    { maxFailedAttempts: Number(e.target.value) },
                    `Dead-Man threshold updated to ${e.target.value} failed attempts.`
                  )
                }
                className="bg-white border border-[#EBEBEB] rounded-xl px-2.5 py-1.5 text-xs text-[#111111] focus:outline-hidden focus:border-black cursor-pointer disabled:opacity-50"
              >
                <option value={5}>5 attempts</option>
                <option value={10}>10 attempts (Default)</option>
                <option value={15}>15 attempts</option>
              </select>

              <button
                type="button"
                aria-label="Toggle Dead-Man protection"
                onClick={() =>
                  updateSetting(
                    { deadManProtectionEnabled: !settings.deadManProtectionEnabled },
                    !settings.deadManProtectionEnabled
                      ? 'Dead-Man Brute-Force Protection enabled.'
                      : 'Dead-Man Brute-Force Protection disabled.'
                  )
                }
                className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                  settings.deadManProtectionEnabled ? 'bg-black' : 'bg-neutral-300'
                }`}
              >
                <div
                  className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                    settings.deadManProtectionEnabled ? 'translate-x-5' : ''
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Live Attempt Status + Custom PIN setup */}
          <div className="bg-white border border-[#EBEBEB] rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-[11px] text-neutral-600 font-mono">
              {isLockedDown ? (
                <span className="text-rose-700 font-bold">
                  ACTIVE 24H LOCKDOWN • {formatLockdownCountdown(lockdownState.lockdownUntil, nowMs)} remaining ({lockdownState.failedAttempts}/{settings.maxFailedAttempts} attempts)
                </span>
              ) : (
                <span>
                  Enclave Counter: <strong>{lockdownState.failedAttempts}</strong> / {settings.maxFailedAttempts} failed attempts • Custom PIN:{' '}
                  <strong>{settings.pinVerifierHashB64 ? 'Configured (PBKDF2)' : 'Default (0000 / 1234)'}</strong>
                </span>
              )}
            </div>
            {lockdownState.failedAttempts > 0 && !isLockedDown && (
              <button
                type="button"
                onClick={() => {
                  setLockdownState(resetSovereignLockdownCounter());
                  setPinStatus('Attempt counter reset to 0.');
                }}
                className="text-[11px] font-semibold text-[#111111] underline flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3 h-3" /> Reset Counter
              </button>
            )}
          </div>

          <form onSubmit={handleSavePin} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              id="settings-sovereign-pin-input"
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="Set custom Sovereign Lock PIN / Passphrase (min 4 chars)"
              className="flex-1 bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] focus:outline-hidden focus:border-black"
            />
            <button
              id="settings-save-sovereign-pin-btn"
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-semibold transition cursor-pointer shrink-0"
            >
              Save Lock PIN
            </button>
            {settings.pinVerifierHashB64 && (
              <button
                type="button"
                onClick={handleClearPin}
                className="px-3 py-1.5 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-100 text-xs font-semibold text-neutral-700 transition cursor-pointer shrink-0"
              >
                Use Default
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
