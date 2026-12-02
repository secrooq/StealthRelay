'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Compass,
  CreditCard,
  Fingerprint,
  Key,
  Lock,
  ShieldCheck,
  Sparkles,
  X,
  ArrowRight,
} from 'lucide-react';
import { hasCustomSovereignLockPin } from '@/lib/sovereignSessionLock';

interface OnboardingStatus {
  passkeyCount: number;
  twoFactorEnabled: boolean;
  hasRecoveryMnemonic: boolean;
  backupEmail: string;
  hasCustomLockPin: boolean;
  plan: string;
}

interface OnboardingGuideButtonProps {
  userEmail: string;
  currentPlanKey?: string;
}

function openSettingsTab(tab: 'login' | 'billing' | 'workspaces') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('stealth:open-settings', { detail: { tab } }));
}

export default function OnboardingGuideButton({
  userEmail,
  currentPlanKey = 'FREE',
}: OnboardingGuideButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<OnboardingStatus>({
    passkeyCount: 0,
    twoFactorEnabled: false,
    hasRecoveryMnemonic: false,
    backupEmail: '',
    hasCustomLockPin: false,
    plan: currentPlanKey,
  });
  const [loaded, setLoaded] = useState(false);

  const loadChecklistStatus = async () => {
    try {
      const res = await fetch('/api/user/security', { cache: 'no-store' });
      const customPin = hasCustomSovereignLockPin();
      if (res.ok) {
        const data = await res.json();
        const next: OnboardingStatus = {
          passkeyCount: Array.isArray(data.passkeys) ? data.passkeys.length : 0,
          twoFactorEnabled: Boolean(data.twoFactorEnabled),
          hasRecoveryMnemonic: Boolean(data.hasRecoveryMnemonic),
          backupEmail: String(data.backupEmail || ''),
          hasCustomLockPin: customPin,
          plan: currentPlanKey,
        };
        setStatus(next);

        // Auto-open once per account when core security setup is incomplete
        if (typeof window !== 'undefined' && userEmail && !userEmail.startsWith('admin@')) {
          const dismissKey = `stealth_onboarding_seen_${userEmail.toLowerCase()}`;
          const alreadySeen = localStorage.getItem(dismissKey);
          const coreComplete =
            next.passkeyCount >= 1 &&
            next.twoFactorEnabled &&
            next.hasRecoveryMnemonic &&
            next.hasCustomLockPin;
          if (!alreadySeen && !coreComplete) {
            localStorage.setItem(dismissKey, '1');
            setIsOpen(true);
          }
        }
      } else {
        setStatus((prev) => ({ ...prev, hasCustomLockPin: customPin }));
      }
    } catch {
      setStatus((prev) => ({ ...prev, hasCustomLockPin: hasCustomSovereignLockPin() }));
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    void loadChecklistStatus();
    const onRefresh = () => void loadChecklistStatus();
    window.addEventListener('stealth-security-updated', onRefresh);
    window.addEventListener('stealth:lock-settings-updated', onRefresh);
    return () => {
      window.removeEventListener('stealth-security-updated', onRefresh);
      window.removeEventListener('stealth:lock-settings-updated', onRefresh);
    };
  }, [userEmail, currentPlanKey]);

  const checklist = [
    {
      id: 'passkey',
      done: status.passkeyCount >= 1,
      title: '1. Enroll Your Device Passkey (Required for 1-Step Login)',
      badge:
        status.passkeyCount >= 2
          ? `${status.passkeyCount} Keys Active`
          : status.passkeyCount === 1
          ? '1 Key (Add 2nd Recommended)'
          : 'Not Enrolled',
      detail:
        'Add Touch ID, Face ID, Windows Hello, or a hardware security key so you never rely on Email OTP.',
      actionLabel: status.passkeyCount >= 1 ? 'Manage Passkeys' : 'Add Passkey Now',
      icon: Fingerprint,
      onAction: () => {
        setIsOpen(false);
        openSettingsTab('login');
      },
    },
    {
      id: '2fa',
      done: status.twoFactorEnabled,
      title: '2. Enable Authenticator App (2FA TOTP)',
      badge: status.twoFactorEnabled ? 'Enabled' : 'Action Needed',
      detail: 'Protect account sign-ins and billing changes with a 6-digit authenticator code.',
      actionLabel: status.twoFactorEnabled ? 'Manage 2FA' : 'Setup 2FA',
      icon: ShieldCheck,
      onAction: () => {
        setIsOpen(false);
        openSettingsTab('login');
      },
    },
    {
      id: 'recovery',
      done: status.hasRecoveryMnemonic && Boolean(status.backupEmail),
      title: '3. Save 12-Word Recovery Seed & Backup Email',
      badge:
        status.hasRecoveryMnemonic && status.backupEmail
          ? 'Configured'
          : status.hasRecoveryMnemonic || status.backupEmail
          ? 'Half Done'
          : 'Not Set',
      detail:
        'Without a backup passkey, Backup Email, and offline 12-word seed, lost devices stay locked permanently.',
      actionLabel: 'Configure Recovery',
      icon: Key,
      onAction: () => {
        setIsOpen(false);
        openSettingsTab('login');
      },
    },
    {
      id: 'lock_pin',
      done: status.hasCustomLockPin,
      title: '4. Set Custom Session Unlock PIN',
      badge: status.hasCustomLockPin ? 'Custom PIN Active' : 'Default (0000)',
      detail:
        'Set a personal PIN/passphrase before clicking "Lock Session" so you can unlock cleanly after breaks.',
      actionLabel: status.hasCustomLockPin ? 'Change Lock PIN' : 'Set Unlock PIN',
      icon: Lock,
      onAction: () => {
        setIsOpen(false);
        openSettingsTab('login');
      },
    },
    {
      id: 'billing',
      done: String(currentPlanKey).toUpperCase() !== 'FREE',
      title: '5. Plan & Workspaces (Upgrade Anytime in Billing)',
      badge: String(currentPlanKey).toUpperCase() === 'FREE' ? 'Free (1 WS • 2 GB)' : String(currentPlanKey),
      detail:
        'Free starts at 1 WS / 2 GB. Go straight to Billing to upgrade to Starter (3 WS / 100 GB), Pro (5 WS / 500 GB), or Enterprise (10 WS / 3 TB).',
      actionLabel: 'Go to Billing & Plans',
      icon: CreditCard,
      onAction: () => {
        setIsOpen(false);
        openSettingsTab('billing');
      },
    },
  ];

  const completedCount = checklist.filter((c) => c.done).length;
  const allComplete = completedCount === checklist.length;

  return (
    <>
      <button
        type="button"
        id="overview-onboarding-btn"
        onClick={() => {
          void loadChecklistStatus();
          setIsOpen(true);
        }}
        title="Open Security & Plan Onboarding Guide"
        className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer select-none ${
          allComplete
            ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-200'
            : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border-amber-200'
        }`}
      >
        <Compass className={`w-4 h-4 shrink-0 ${allComplete ? 'text-emerald-600' : 'text-amber-600'}`} />
        <span className="hidden sm:inline">Setup Guide</span>
        <span
          className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
            allComplete ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
          }`}
        >
          {loaded ? `${completedCount}/${checklist.length}` : '...'}
        </span>
      </button>

      {isOpen && (
        <div
          id="overview-onboarding-modal"
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#EBEBEB] rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-[#EBEBEB] pb-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3" />
                  <span>Account Setup Checklist ({completedCount}/{checklist.length})</span>
                </div>
                <h3 className="text-lg font-extrabold text-[#111111]">
                  Complete Your Security &amp; Workspace Setup
                </h3>
                <p className="text-xs text-neutral-500">
                  Follow these 5 steps once after signing in to lock down passwordless login, recovery, and plan billing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl text-neutral-400 hover:text-black hover:bg-neutral-100 cursor-pointer"
                aria-label="Close onboarding guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {checklist.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                      item.done
                        ? 'bg-emerald-50/40 border-emerald-200/80'
                        : 'bg-[#FAFAFA] border-[#EBEBEB]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="mt-0.5 shrink-0">
                        {item.done ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <Circle className="w-5 h-5 text-amber-500" />
                        )}
                      </div>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Icon className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                          <span className="text-xs font-bold text-[#111111]">{item.title}</span>
                          <span
                            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                              item.done
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                : 'bg-amber-100 text-amber-800 border-amber-200'
                            }`}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-600 leading-relaxed">{item.detail}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={item.onAction}
                      className="px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition"
                    >
                      <span>{item.actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#EBEBEB] text-[11px] text-neutral-500">
              <span>Reopen anytime using the Setup Guide button beside Notifications.</span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-4 py-1.5 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] hover:bg-neutral-100 text-[#111111] font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
