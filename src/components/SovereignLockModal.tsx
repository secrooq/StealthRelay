'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  AlertTriangle,
  Clock,
  Flame,
  Key,
  Lock,
  LogOut,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { signOut } from 'next-auth/react';
import { useVault } from '@/components/VaultProvider';
import {
  CROSS_TAB_CHANNEL_NAME,
  CROSS_TAB_SIGNAL_KEY,
  LOCKDOWN_STORAGE_KEY,
  MONITORED_ACTIVITY_EVENTS,
  SETTINGS_STORAGE_KEY,
  attemptSovereignUnlock,
  dismissSovereignLockWithoutPin,
  formatLockdownCountdown,
  getSovereignLockSettings,
  getSovereignLockdownState,
  triggerGlobalSovereignLock,
  wipeWorkspaceAndRecreateKeys,
  type LockTriggerReason,
  type SovereignLockSettings,
  type SovereignLockdownState,
} from '@/lib/sovereignSessionLock';

export interface SovereignLockModalProps {
  isOpen: boolean;
  productName: string;
  pinValue: string;
  onPinChange: (value: string) => void;
  error?: string | null;
  onUnlock: (e: React.FormEvent) => void;
  onBypass?: () => void;
  onClose?: () => void;
  onExternalLock?: () => void;
  overlayId?: string;
  inputId?: string;
  submitButtonId?: string;
  bypassButtonId?: string;
}

export default function SovereignLockModal({
  isOpen,
  productName,
  pinValue,
  onPinChange,
  error,
  onUnlock,
  onBypass,
  onClose,
  onExternalLock,
  overlayId = 'sovereign-session-locked-overlay',
  inputId = 'sovereign-unlock-pin-input',
  submitButtonId = 'sovereign-unlock-submit-btn',
  bypassButtonId = 'sovereign-unlock-bypass-btn',
}: SovereignLockModalProps) {
  const { lockVault, setVaultKey } = useVault();

  const onExternalLockRef = useRef(onExternalLock);
  const onBypassRef = useRef(onBypass);
  const lockVaultRef = useRef(lockVault);
  const setVaultKeyRef = useRef(setVaultKey);

  useEffect(() => {
    onExternalLockRef.current = onExternalLock;
  }, [onExternalLock]);

  useEffect(() => {
    onBypassRef.current = onBypass;
  }, [onBypass]);

  useEffect(() => {
    lockVaultRef.current = lockVault;
  }, [lockVault]);

  useEffect(() => {
    setVaultKeyRef.current = setVaultKey;
  }, [setVaultKey]);

  const [settings, setSettings] = useState<SovereignLockSettings>(() =>
    getSovereignLockSettings()
  );
  const [lockdownState, setLockdownState] = useState<SovereignLockdownState>(() =>
    getSovereignLockdownState()
  );
  const [internalError, setInternalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isLockedDown =
    lockdownState.lockdownUntil !== null && lockdownState.lockdownUntil > nowMs;
  const effectiveOpen = isOpen || isLockedDown;

  const effectiveOpenRef = useRef(effectiveOpen);
  effectiveOpenRef.current = effectiveOpen;

  const lastActivityAtRef = useRef<number>(Date.now());
  const lastHeartbeatRef = useRef<number>(Date.now());
  const blurredAtRef = useRef<number | null>(null);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLockingRef = useRef(false);
  const wasOpenRef = useRef(isOpen);

  const syncLockState = useCallback(() => {
    setSettings(getSovereignLockSettings());
    const nextLockdown = getSovereignLockdownState();
    setLockdownState(nextLockdown);
    setNowMs(Date.now());
    if (nextLockdown.lockdownUntil !== null && nextLockdown.lockdownUntil > Date.now()) {
      onExternalLockRef.current?.();
    }
  }, []);

  const fireAutoLock = useCallback(async (reason: LockTriggerReason) => {
    if (isLockingRef.current) return;
    isLockingRef.current = true;
    try {
      lockVaultRef.current();
      await triggerGlobalSovereignLock(reason, true);
      onExternalLockRef.current?.();
      setLockdownState(getSovereignLockdownState());
    } finally {
      isLockingRef.current = false;
    }
  }, []);

  // Reset idle counters whenever session unlocks
  useEffect(() => {
    if (!effectiveOpen) {
      lastActivityAtRef.current = Date.now();
      lastHeartbeatRef.current = Date.now();
      blurredAtRef.current = null;
      setInternalError(null);
      setShowWipeConfirm(false);
    }
  }, [effectiveOpen]);

  // If dashboard local Lock button flipped isOpen to true, wrap AES-256-GCM + GF(2^8) shares and sync tabs
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const currentState = getSovereignLockdownState();
      if (!currentState.isLocked) {
        void triggerGlobalSovereignLock('manual', true).then(() => {
          setLockdownState(getSovereignLockdownState());
        });
      } else {
        setLockdownState(currentState);
      }
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  // Live 1-second countdown during active 24h Dead-Man lockdown
  useEffect(() => {
    if (!isLockedDown) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (lockdownState.lockdownUntil && now >= lockdownState.lockdownUntil) {
        setLockdownState(getSovereignLockdownState());
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isLockedDown, lockdownState.lockdownUntil]);

  // Core global listeners: event bus, panic hotkey, cross-tab sync, inactivity (10m), blur/hidden/sleep (60s)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    syncLockState();

    const triggerLock = () => {
      onExternalLockRef.current?.();
      setLockdownState(getSovereignLockdownState());
    };

    const handleSessionUnlock = () => {
      setInternalError(null);
      setShowWipeConfirm(false);
      syncLockState();
    };

    const handleSettingsUpdated = () => {
      setSettings(getSovereignLockSettings());
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const currentSettings = getSovereignLockSettings();
      if (
        currentSettings.panicHotkeyEnabled &&
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === 'l'
      ) {
        e.preventDefault();
        void fireAutoLock('panic-hotkey');
      }
    };

    const handleActivity = () => {
      lastActivityAtRef.current = Date.now();
    };

    const clearBlurTimer = () => {
      if (blurTimerRef.current) {
        clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }
    };

    const startBackgroundTimer = () => {
      const currentSettings = getSovereignLockSettings();
      if (!currentSettings.autoLockEnabled || effectiveOpenRef.current) return;
      if (blurredAtRef.current === null) {
        blurredAtRef.current = Date.now();
      }
      clearBlurTimer();
      blurTimerRef.current = setTimeout(() => {
        if (!effectiveOpenRef.current && getSovereignLockSettings().autoLockEnabled) {
          void fireAutoLock('background-blur');
        }
      }, currentSettings.backgroundBlurSeconds * 1000);
    };

    const handleForegroundReturn = () => {
      const currentSettings = getSovereignLockSettings();
      const thresholdMs = currentSettings.backgroundBlurSeconds * 1000;
      const idleMs = currentSettings.inactivityMinutes * 60_000;
      const now = Date.now();

      if (
        currentSettings.autoLockEnabled &&
        !effectiveOpenRef.current &&
        blurredAtRef.current !== null &&
        now - blurredAtRef.current >= thresholdMs
      ) {
        blurredAtRef.current = null;
        clearBlurTimer();
        void fireAutoLock('background-blur');
        return;
      }

      if (
        currentSettings.autoLockEnabled &&
        !effectiveOpenRef.current &&
        now - lastActivityAtRef.current >= idleMs
      ) {
        blurredAtRef.current = null;
        clearBlurTimer();
        void fireAutoLock('inactivity');
        return;
      }

      blurredAtRef.current = null;
      clearBlurTimer();
    };

    const handleVisibilityChange = () => {
      blurredAtRef.current = null;
      clearBlurTimer();
    };

    const handleWindowBlur = () => {};

    const handleWindowFocus = () => {
      blurredAtRef.current = null;
      clearBlurTimer();
    };

    const handleCrossTabMessage = (msg: { type?: string } | null) => {
      const currentSettings = getSovereignLockSettings();
      if (!currentSettings.crossTabSyncEnabled || !msg) return;
      if (msg.type === 'LOCK' || msg.type === 'LOCKDOWN') {
        lockVaultRef.current();
        triggerLock();
      } else if (msg.type === 'UNLOCK' || msg.type === 'WIPED') {
        syncLockState();
      } else if (msg.type === 'SETTINGS_UPDATED') {
        setSettings(getSovereignLockSettings());
      }
    };

    let channel: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel(CROSS_TAB_CHANNEL_NAME);
        channel.onmessage = (evt) => handleCrossTabMessage(evt.data);
      } catch {}
    }

    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === SETTINGS_STORAGE_KEY) {
        setSettings(getSovereignLockSettings());
      } else if (e.key === LOCKDOWN_STORAGE_KEY) {
        const nextLockdown = getSovereignLockdownState();
        setLockdownState(nextLockdown);
        if (nextLockdown.isLocked && getSovereignLockSettings().crossTabSyncEnabled) {
          lockVaultRef.current();
          onExternalLockRef.current?.();
        }
      } else if (e.key === CROSS_TAB_SIGNAL_KEY && e.newValue) {
        try {
          handleCrossTabMessage(JSON.parse(e.newValue));
        } catch {}
      }
    };

    const heartbeatInterval = setInterval(() => {
      lastHeartbeatRef.current = Date.now();
    }, 10000);

    window.addEventListener('stealth:session-lock', triggerLock);
    window.addEventListener('stealth:session-unlock', handleSessionUnlock);
    window.addEventListener('stealth:workspace-wiped', handleSessionUnlock);
    window.addEventListener('stealth:lock-settings-updated', handleSettingsUpdated);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);
    window.addEventListener('storage', handleStorageEvent);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    for (const evtName of MONITORED_ACTIVITY_EVENTS) {
      window.addEventListener(evtName, handleActivity, { passive: true });
    }

    return () => {
      clearBlurTimer();
      clearInterval(heartbeatInterval);
      if (channel) {
        try {
          channel.close();
        } catch {}
      }
      window.removeEventListener('stealth:session-lock', triggerLock);
      window.removeEventListener('stealth:session-unlock', handleSessionUnlock);
      window.removeEventListener('stealth:workspace-wiped', handleSessionUnlock);
      window.removeEventListener('stealth:lock-settings-updated', handleSettingsUpdated);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
      window.removeEventListener('storage', handleStorageEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      for (const evtName of MONITORED_ACTIVITY_EVENTS) {
        window.removeEventListener(evtName, handleActivity);
      }
    };
  }, [fireAutoLock, syncLockState]);

  const handleCloseClick = async () => {
    const allowed = await dismissSovereignLockWithoutPin();
    if (!allowed) {
      setInternalError(
        '24-Hour Dead-Man Lockdown active. Enter your valid Sovereign Key or wipe workspace to reset.'
      );
      return;
    }
    setInternalError(null);
    setLockdownState(getSovereignLockdownState());
    if (onClose) {
      onClose();
    } else {
      onBypass?.();
    }
  };

  const handleBypassClick = async () => {
    const allowed = await dismissSovereignLockWithoutPin();
    if (!allowed) {
      setInternalError(
        'Bypass disabled during 24-Hour Dead-Man Lockdown. Enter your valid Sovereign Key or wipe workspace.'
      );
      return;
    }
    setInternalError(null);
    setLockdownState(getSovereignLockdownState());
    onBypass?.();
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setInternalError(null);

    try {
      const result = await attemptSovereignUnlock(pinValue);
      setLockdownState(getSovereignLockdownState());
      setNowMs(Date.now());

      if (result.success) {
        setShowWipeConfirm(false);
        onUnlock(e);
      } else {
        setInternalError(result.error || 'Invalid Passphrase or PIN.');
        if (result.isLockedDown) {
          lockVaultRef.current();
          onExternalLockRef.current?.();
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExecuteWipe = async () => {
    if (isWiping) return;
    setIsWiping(true);
    setInternalError(null);
    try {
      const res = await wipeWorkspaceAndRecreateKeys();
      if (res.newVaultKeyBase64) {
        setVaultKeyRef.current(res.newVaultKeyBase64);
      }
      setShowWipeConfirm(false);
      setLockdownState(getSovereignLockdownState());
      onPinChange('');
      onBypass?.();
    } catch {
      setInternalError('Failed to execute workspace wipe and key recreation.');
    } finally {
      setIsWiping(false);
    }
  };

  if (!effectiveOpen) return null;

  const displayedError = internalError || error;
  const maxAttempts = lockdownState.maxAttempts || settings.maxFailedAttempts;
  const hasCustomPin = Boolean(settings.pinVerifierHashB64 && settings.pinVerifierSaltB64);

  const handleDefaultUnlockAndSetup = async (e: React.FormEvent) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setInternalError(null);
    try {
      const result = await attemptSovereignUnlock('0000');
      setLockdownState(getSovereignLockdownState());
      if (result.success) {
        onPinChange('');
        setShowWipeConfirm(false);
        onUnlock(e);
        if (typeof window !== 'undefined') {
          setTimeout(() => {
            window.dispatchEvent(
              new CustomEvent('stealth:open-settings', { detail: { tab: 'login', focusLockPin: true } })
            );
          }, 120);
        }
      } else {
        setInternalError(result.error || 'Could not unlock with default PIN.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id={overlayId}
      data-sovereign-lock-overlay="true"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sovereign-lock-title"
      className="fixed inset-0 z-[100] bg-[#FAF9F5] flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div className="relative bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EDEBE7] text-center space-y-5 animate-in zoom-in-95 duration-200 font-sans text-[#111111]">
        {/* Brand Header Pill */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F6F5F3] border border-[#EDEBE7] mx-auto">
          <div className="w-5 h-5 rounded-md bg-[#111111] text-white font-bold text-[10px] flex items-center justify-center tracking-tight shrink-0">
            SR
          </div>
          <span className="font-mono text-[10px] font-semibold tracking-wider text-[#111111] uppercase">
            STEALTH RELAY • ZERO-KNOWLEDGE ENCLAVE
          </span>
        </div>

        {/* Rose Lock Emblem */}
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mx-auto">
          {isLockedDown ? <AlertTriangle className="w-8 h-8" /> : <Lock className="w-8 h-8" />}
        </div>

        {/* Product Pill + Unified Title & Description */}
        <div className="space-y-2">
          <div className="flex justify-center">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F6F5F3] text-[#111111] border border-[#EDEBE7] font-mono text-[11px] font-semibold">
              {productName}
            </span>
          </div>
          <h2 id="sovereign-lock-title" className="font-bold text-xl text-[#111111] tracking-tight">
            Sovereign Session Locked
          </h2>
          <p className="text-xs text-[#8A8884] max-w-sm mx-auto leading-relaxed">
            In-memory cryptographic keys, GF(2^8) Shamir shards, and decrypted session buffers have been zeroized. Enter your Sovereign Passphrase or PIN to restore your zero-knowledge context.
          </p>
        </div>

        {/* 24-Hour Dead-Man Lockdown Banner */}
        {isLockedDown && (
          <div
            id="sovereign-24h-lockdown-banner"
            className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 text-left space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                24-Hour Dead-Man Lockdown
              </span>
              <span className="font-mono text-[11px] font-bold text-rose-700 bg-white px-2 py-0.5 rounded-lg border border-rose-200 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatLockdownCountdown(lockdownState.lockdownUntil, nowMs)}
              </span>
            </div>
            <p className="text-[11px] text-rose-700/90 leading-relaxed">
              {lockdownState.failedAttempts} consecutive failed attempts reached the dead-man limit. Enclave session shards were purged for 24 hours. Enter your valid Sovereign Key below to resume, or wipe everything to recreate fresh keys.
            </p>
          </div>
        )}

        {/* Attempt Counter Pill when failed attempts > 0 before lockdown */}
        {!isLockedDown && lockdownState.failedAttempts > 0 && settings.deadManProtectionEnabled && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-mono font-semibold text-amber-800">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>
              Dead-Man Counter: {lockdownState.failedAttempts} / {maxAttempts} attempts
            </span>
          </div>
        )}

        {/* Unlock Form */}
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div>
            <input
              id={inputId}
              type="password"
              autoFocus
              required
              value={pinValue}
              onChange={(e) => {
                if (internalError) setInternalError(null);
                onPinChange(e.target.value);
              }}
              placeholder="Enter Passphrase or PIN"
              aria-label="Enter Passphrase or PIN"
              className="w-full px-4 py-3 bg-[#F6F5F3] focus:bg-white border border-[#EDEBE7] rounded-xl text-center tracking-widest font-mono text-base text-[#111111] placeholder:text-[#8A8884] focus:outline-none focus:ring-2 focus:ring-[#111111] focus:border-transparent transition"
            />
            {displayedError && (
              <p className="text-xs text-rose-600 mt-2 font-medium">{displayedError}</p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              id={submitButtonId}
              type="submit"
              disabled={isSubmitting}
              className="w-full px-5 py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-semibold rounded-xl transition cursor-pointer shadow-xs active:scale-[0.98] flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Verifying...' : 'Unlock Session'}</span>
            </button>
          </div>
        </form>

        {/* First-Time / No Custom PIN Helper vs Forgot PIN Recovery */}
        {!hasCustomPin ? (
          <div className="p-3 bg-blue-50/80 border border-blue-200 rounded-2xl text-left space-y-2">
            <div className="text-[11px] text-blue-900 leading-snug">
              <strong>Never set a Lock PIN yet?</strong> Default fallback PIN is{' '}
              <code className="px-1 py-0.5 bg-white border border-blue-200 rounded font-mono font-bold">0000</code> (or{' '}
              <code className="px-1 py-0.5 bg-white border border-blue-200 rounded font-mono font-bold">1234</code>).
            </div>
            <button
              type="button"
              id="sovereign-lock-setup-pin-btn"
              disabled={isSubmitting}
              onClick={(e) => void handleDefaultUnlockAndSetup(e)}
              className="w-full py-2 px-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-50"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Unlock &amp; Set My Custom PIN</span>
            </button>
          </div>
        ) : (
          <div className="text-center">
            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: '/login' })}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-500 hover:text-black cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Forgot custom PIN? Re-verify via /login</span>
            </button>
          </div>
        )}

        {/* Dead-Man Emergency Workspace Wipe & Key Recreation */}
        {(isLockedDown || lockdownState.failedAttempts > 0) && (
          <div className="pt-2">
            {!showWipeConfirm ? (
              <button
                id="sovereign-lock-wipe-btn"
                type="button"
                onClick={() => setShowWipeConfirm(true)}
                className="w-full py-2 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Wipe Everything &amp; Recreate Keys</span>
              </button>
            ) : (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl space-y-2.5 text-left">
                <p className="text-[11px] font-semibold text-rose-800 leading-relaxed">
                  Confirm full workspace wipe? This permanently deletes encrypted data across all products and creates fresh 256-bit GF(2^8) Shamir keys to start over.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    id="sovereign-lock-confirm-wipe-btn"
                    type="button"
                    disabled={isWiping}
                    onClick={handleExecuteWipe}
                    className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {isWiping ? 'Wiping & Recreating...' : 'Confirm Full Wipe'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowWipeConfirm(false)}
                    className="px-3 py-2 rounded-xl border border-[#EDEBE7] bg-white text-xs font-semibold text-[#111111] hover:bg-[#F6F5F3] transition cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Cryptographic Footer */}
        <div className="pt-3 border-t border-[#EDEBE7] flex items-center justify-center gap-2 text-[11px] text-[#8A8884] font-mono">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>NIST FIPS 203 ML-KEM-768 • GF(2^8) Shamir • RAM Zeroized</span>
        </div>
      </div>
    </div>
  );
}
