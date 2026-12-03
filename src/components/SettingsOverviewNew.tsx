'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { 
  User, 
  Shield, 
  Key, 
  CreditCard, 
  Lock, 
  CheckCircle2, 
  AlertTriangle, 
  Loader2, 
  Copy, 
  Trash2, 
  Laptop, 
  Check,
  ChevronRight,
  ExternalLink,
  Download,
  X
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useVault } from '@/components/VaultProvider';
import SovereignAutoLockSettings from '@/components/SovereignAutoLockSettings';
import { useAppLocale } from '@/lib/appLocale';

interface UserSubInfo {
  email: string;
  plan: string;
  tierName?: string;
  seats?: number;
  maxWorkspaces?: number;
  quotaGb?: number;
  payingAmountUsd?: number;
  billingCycle?: string;
  status: string;
  current_period_end: string | null;
  defaultCard?: { brand: string; last4: string; expMonth: string; expYear: string } | null;
}

export default function SettingsOverviewNew() {
  const { data: session } = useSession();
  const { locale, setLocale, l, formatDate } = useAppLocale();
  const searchParams = useSearchParams();
  const router = useRouter();
  const activeTab = searchParams.get('tab') || 'general';

  const userEmail = session?.user?.email || '';

  const [displayName, setDisplayName] = useState('StealthRelay User');
  const [is2FAEnabled, setIs2FAEnabled] = useState(true);
  const [subInfo, setSubInfo] = useState<UserSubInfo | null>(null);
  const [loadingBilling, setLoadingBilling] = useState(false);

  const loadBillingSummary = async () => {
    setLoadingBilling(true);
    try {
      const res = await fetch('/api/billing/manage', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const defCard = Array.isArray(data.paymentMethods)
          ? data.paymentMethods.find((c: any) => c.isDefault) || data.paymentMethods[0] || null
          : null;
        setSubInfo({
          email: data.email || userEmail,
          plan: String(data.plan || 'FREE'),
          tierName: String(data.tierName || data.plan || 'Free'),
          seats: Number(data.seats || 1),
          maxWorkspaces: Number(data.maxWorkspaces || 1),
          quotaGb: Number(data.quotaGb || 2),
          payingAmountUsd: Number(data.payingAmountUsd || 0),
          billingCycle: String(data.billingCycle || 'yearly'),
          status: String(data.accountStatus || 'ACTIVE'),
          current_period_end: data.nextPaymentDate || null,
          defaultCard: defCard,
        });
      }
    } catch {} finally {
      setLoadingBilling(false);
    }
  };

  useEffect(() => {
    if (session?.user?.email) {
      void loadBillingSummary();
    }
  }, [session?.user?.email]);

  // Vault recovery phrase regeneration states
  const { vaultKey } = useVault();
  const [effectiveVaultKey, setEffectiveVaultKey] = useState<string | null>(null);
  const [isRegeneratingPhrase, setIsRegeneratingPhrase] = useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [newRegeneratedPhrase, setNewRegeneratedPhrase] = useState<string | null>(null);
  const [regenerateSuccess, setRegenerateSuccess] = useState(false);
  const [regenerateError, setRegenerateError] = useState<string | null>(null);
  const [recoveryPhraseCopied, setRecoveryPhraseCopied] = useState(false);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    if (vaultKey) {
      setEffectiveVaultKey(vaultKey);
    } else if (typeof window !== 'undefined') {
      const stored = sessionStorage.getItem('stealth_vault_key');
      setEffectiveVaultKey(stored);
      const savedPhrase = sessionStorage.getItem('stealth_regenerated_phrase');
      if (savedPhrase) {
        setNewRegeneratedPhrase(savedPhrase);
      }
    }
  }, [vaultKey]);

  useEffect(() => {
    try {
      const worker = new Worker(new URL('../workers/securityEngine.worker.ts', import.meta.url), {
        type: 'module'
      });
      workerRef.current = worker;

      worker.onmessage = async (e: MessageEvent) => {
        const data = e.data;
        if (data.type === 'VAULT_REGENERATE_RECOVERY_RESULT') {
          try {
            const normalized = String(data.mnemonic || '').trim().toLowerCase().replace(/\s+/g, ' ');
            let recovery_mnemonic_hash = '';
            if (normalized && data.salt2 && typeof crypto !== 'undefined' && crypto.subtle) {
              const digest = await crypto.subtle.digest(
                'SHA-256',
                new TextEncoder().encode(`STEALTH_REC_LOGIN:${data.salt2}:${normalized}`)
              );
              recovery_mnemonic_hash = Array.from(new Uint8Array(digest))
                .map((b) => b.toString(16).padStart(2, '0'))
                .join('');
            }

            const res = await fetch('/api/vault/profile', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                salt2: data.salt2,
                wrapped_vault_key_rec: data.wrappedKeyRec.key,
                iv_rec: data.wrappedKeyRec.iv,
                recovery_mnemonic_hash
              })
            });

            if (!res.ok) {
              throw new Error('Failed to persist regenerated recovery key envelope on edge server.');
            }

            setNewRegeneratedPhrase(data.mnemonic);
            setRegenerateSuccess(true);
            setRegenerateError(null);
            if (typeof window !== 'undefined') {
              sessionStorage.setItem('stealth_regenerated_phrase', data.mnemonic);
            }
          } catch (err: any) {
            setRegenerateError(err.message || 'Failed to update recovery key envelope');
          } finally {
            setIsRegeneratingPhrase(false);
          }
        } else if (data.type === 'ERROR') {
          setRegenerateError(data.message || 'Worker operation failed');
          setIsRegeneratingPhrase(false);
        }
      };
    } catch (err) {
      console.error('Settings worker initialization failed:', err);
    }

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const startRegenerateRecoveryPhrase = () => {
    const keyToUse = effectiveVaultKey;
    if (!keyToUse) {
      alert('Vault session key must be unlocked to regenerate recovery phrase.');
      return;
    }
    setIsRegeneratingPhrase(true);
    setRegenerateSuccess(false);
    setRegenerateError(null);
    setNewRegeneratedPhrase(null);

    workerRef.current?.postMessage({
      type: 'VAULT_REGENERATE_RECOVERY',
      rawVaultKeyBase64: keyToUse
    });
  };

  const handleDownloadRegeneratedBackup = () => {
    if (!newRegeneratedPhrase) return;
    const blob = new Blob([
      `STEALTHRELAY 12-WORD SEED (REGENERATED)\n\nTimestamp: ${new Date().toISOString()}\nSecurity Notice: Anyone with this 12-Word Seed plus Backup Email can recover access after 48h.\n\n12-Word Seed:\n${newRegeneratedPhrase}\n\n[Keep this file safe in an offline location]`
    ], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `StealthRelay_Recovery_Phrase_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Inline editing states
  const [editingRow, setEditingRow] = useState<string | null>(null);
  const [tempDisplayName, setTempDisplayName] = useState('Admin Operative');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Privacy toggles
  const [trackerBleaching, setTrackerBleaching] = useState(true);
  const [securityAlerts, setSecurityAlerts] = useState(true);

  const handleSaveDisplayName = async () => {
    setIsUpdating(true);
    try {
      await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: tempDisplayName.trim() })
      });
      setDisplayName(tempDisplayName.trim());
      setEditingRow(null);
      setFeedbackMessage('Profile name updated.');
      setTimeout(() => setFeedbackMessage(null), 3000);
    } catch {
      alert('Failed to update display name.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 8) {
      alert('New password must be at least 8 characters long.');
      return;
    }
    setIsUpdating(true);
    try {
      const res = await fetch('/api/user/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      if (res.ok) {
        setEditingRow(null);
        setCurrentPassword('');
        setNewPassword('');
        setFeedbackMessage('Password updated successfully.');
        setTimeout(() => setFeedbackMessage(null), 3000);
      } else {
        const data = await res.json();
        alert(data.error || 'Password update failed.');
      }
    } catch {
      alert('Error updating password.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="w-full flex flex-col font-sans pb-16">
      
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-[32px] font-bold text-[#222222] tracking-tight leading-tight">
          {activeTab === 'billing' ? 'Billing & Plan' : 'Account Settings'}
        </h1>
        <p className="text-[15px] text-[#717171] mt-2 leading-relaxed">
          {activeTab === 'billing' 
            ? 'Manage subscription quotas, payment methods, and invoices.'
            : 'Personal credentials, two-factor authentication, privacy policies, and security alerts.'}
        </p>
      </div>

      {feedbackMessage && (
        <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-xs font-semibold text-emerald-800 animate-in fade-in">
          <Check className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: GENERAL SETTINGS                                    */}
      {/* ======================================================== */}
      {activeTab !== 'billing' && (
        <div className="border-t border-[#EBEBEB]">
          
          {/* Section 1: Personal Info */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Primary Account Email
              </span>
              <p className="text-[15px] text-[#222222] mt-1">
                {userEmail}
              </p>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#222222] bg-[#F7F7F7] px-2.5 py-0.5 rounded-full border border-[#EBEBEB]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#008A05]" />
                  Verified Identity
                </span>
              </div>
            </div>
            <div>
              <span className="text-[14px] text-[#717171]">—</span>
            </div>
          </div>

          {/* Row 2: Display Name */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Display Name
              </span>
              {editingRow === 'name' ? (
                <div className="mt-3 max-w-sm space-y-3">
                  <input
                    type="text"
                    value={tempDisplayName}
                    onChange={(e) => setTempDisplayName(e.target.value)}
                    placeholder="Enter display name"
                    autoFocus
                    className="w-full border border-[#B0B0B0] rounded-lg px-3.5 py-2.5 text-[15px] text-[#222222] focus:outline-none focus:border-black"
                  />
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleSaveDisplayName}
                      disabled={isUpdating}
                      className="px-4 py-2 bg-black text-white text-[13px] font-semibold rounded-lg hover:bg-[#222222]"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingRow(null)}
                      className="text-[13px] font-medium text-[#222222] underline"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-[15px] text-[#222222] mt-1">{displayName}</p>
                  <p className="text-[13px] text-[#717171] mt-0.5">
                    Visible on shared workspace activities and team logs
                  </p>
                </>
              )}
            </div>
            <div>
              {editingRow !== 'name' && (
                <button
                  type="button"
                  onClick={() => {
                    setTempDisplayName(displayName);
                    setEditingRow('name');
                  }}
                  className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
                >
                  Edit
                </button>
              )}
            </div>
          </div>

          {/* Row 3: Passwordless Hard Auth */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Passwordless Hard Authentication
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-2 h-2 rounded-full bg-[#008A05]" />
                <p className="text-[15px] text-[#222222]">Active · Hardware Passkey + Backup Email + 12-Word Seed</p>
              </div>
              <p className="text-[13px] text-[#717171] mt-0.5">
                No password stored. Manage your devices, Backup Email, and SSO policy inside Account Settings.
              </p>
            </div>
            <div>
              <Link
                href="/login"
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                Devices &amp; Recovery
              </Link>
            </div>
          </div>

          {/* Row 4: Two-Factor Authentication */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Two-Factor Authentication (TOTP)
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-2 h-2 rounded-full bg-[#008A05]" />
                <p className="text-[15px] text-[#222222]">
                  {is2FAEnabled ? 'Enabled' : 'Disabled'}
                </p>
              </div>
              <p className="text-[13px] text-[#717171] mt-0.5">
                Requires standard authenticator code (Google Authenticator, 1Password) on sign-in
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => setIs2FAEnabled(!is2FAEnabled)}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                {is2FAEnabled ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>

          {/* Row 5: Tracker Bleaching */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Email Tracker Bleaching
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`w-2 h-2 rounded-full ${trackerBleaching ? 'bg-[#008A05]' : 'bg-[#717171]'}`} />
                <p className="text-[15px] text-[#222222]">
                  {trackerBleaching ? 'Active' : 'Bypassed'}
                </p>
              </div>
              <p className="text-[13px] text-[#717171] mt-0.5">
                Automatically strips 1x1 tracking pixels, UTM query arguments, and spy mail beacons
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => setTrackerBleaching(!trackerBleaching)}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                {trackerBleaching ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>

          {/* Row 6: Security Notifications */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Security Notifications
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`w-2 h-2 rounded-full ${securityAlerts ? 'bg-[#008A05]' : 'bg-[#717171]'}`} />
                <p className="text-[15px] text-[#222222]">
                  {securityAlerts ? 'Enabled' : 'Muted'}
                </p>
              </div>
              <p className="text-[13px] text-[#717171] mt-0.5">
                Critical alerts dispatched directly to primary inbox (new device login, vault re-key)
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => setSecurityAlerts(!securityAlerts)}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                {securityAlerts ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>

          {/* Row 7: Vault Zero-Knowledge Recovery Phrase */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4" id="vault-recovery-phrase-settings-row">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Vault 12-Word Seed
              </span>
              <div className="flex items-center gap-2 mt-1">
                <span className={`w-2 h-2 rounded-full ${effectiveVaultKey ? 'bg-[#008A05]' : 'bg-[#D97706]'}`} />
                <p className="text-[15px] text-[#222222]">
                  {effectiveVaultKey ? 'Active • 12-Word Seed' : 'Session Locked • Key Not In Memory'}
                </p>
              </div>
              <p className="text-[13px] text-[#717171] mt-0.5">
                {effectiveVaultKey 
                  ? 'Emergency 12-Word Seed used to recover access if all devices are lost. Regenerating updates your seed without touching existing files.'
                  : 'Your vault key is locked in this session. Unlock your vault or sign in with your Passkey to manage your 12-Word Seed.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {effectiveVaultKey ? (
                <button
                  type="button"
                  id="settings-regenerate-phrase-btn"
                  onClick={() => {
                    setShowRecoveryModal(true);
                    setRegenerateSuccess(false);
                    setRegenerateError(null);
                  }}
                  className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
                >
                  {newRegeneratedPhrase ? 'View / Regenerate Phrase' : 'Regenerate Phrase'}
                </button>
              ) : (
                <Link
                  href="/vault"
                  className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer flex items-center gap-1"
                >
                  <span>Unlock Vault</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          </div>

          {/* Row 9: Language & Region (English US / English UK) */}
          <div className="border-b border-[#EBEBEB] py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4" id="settings-language-region-row">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                {l('Language & Region')}
              </span>
              <p className="text-[13px] text-[#717171] mt-1">
                {locale === 'en-GB'
                  ? 'Active: English (UK) — UK spelling, DD MMM YYYY dates & 24-hour workspace clock.'
                  : 'Active: English (US) — US spelling, MMM DD, YYYY dates & regional workspace formatting.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="settings-lang-us-btn"
                onClick={() => setLocale('en-US')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  locale === 'en-US'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#222222] border-[#D1D5DB] hover:bg-[#F7F7F7]'
                }`}
              >
                English (US)
              </button>
              <button
                type="button"
                id="settings-lang-uk-btn"
                onClick={() => setLocale('en-GB')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  locale === 'en-GB'
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#222222] border-[#D1D5DB] hover:bg-[#F7F7F7]'
                }`}
              >
                English (UK)
              </button>
            </div>
          </div>

        </div>
      )}

      {/* BIP39 Recovery Phrase Management & Regeneration Modal */}
      {showRecoveryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">
                  {newRegeneratedPhrase ? 'New 12-Word Seed' : 'Regenerate 12-Word Seed'}
                </h3>
                <p className="text-xs text-[#717171] mt-0.5">
                  {newRegeneratedPhrase 
                    ? 'Success! Your live Master Key was re-wrapped with this new 12-Word Seed.' 
                    : 'Re-encrypts your vault key envelope with a newly generated 12-Word Seed.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowRecoveryModal(false);
                  setRegenerateSuccess(false);
                  setRegenerateError(null);
                }}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Alert / Status Banner */}
            {regenerateSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Zero-Knowledge envelope updated! Previous recovery phrase is permanently revoked.</span>
              </div>
            )}

            {regenerateError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-rose-800">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{regenerateError}</span>
              </div>
            )}

            {/* Words Grid (when regenerated) */}
            {newRegeneratedPhrase ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 bg-[#F9FAFB] p-4 rounded-2xl border border-[#EBEBEB]">
                  {newRegeneratedPhrase.split(' ').map((word, idx) => (
                    <div key={idx} className="bg-white px-2.5 py-1.5 rounded-lg border border-[#EBEBEB] text-xs font-mono flex items-center gap-1.5">
                      <span className="text-[#9CA3AF] text-[10px]">{idx + 1}.</span>
                      <span className="font-semibold text-[#111111]">{word}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  💡 <strong>Zero File Loss:</strong> All your encrypted files remain completely intact and readable. Write down your 12-Word Seed in an offline location.
                </p>
              </div>
            ) : (
              <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-2xl text-xs text-amber-900 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <Shield className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>12-Word Seed Rotation</span>
                </div>
                <p className="text-amber-800 leading-relaxed">
                  Regenerating will create a new 12-Word Seed and re-wrap your live vault key.
                </p>
                <p className="text-amber-800 leading-relaxed">
                  <strong>Zero data loss guarantee:</strong> All stored files, photos, and folders in your vault remain untouched. Your previous 12-Word Seed will become permanently obsolete.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#EBEBEB]">
              <div className="flex items-center gap-2">
                {newRegeneratedPhrase && (
                  <>
                    <button
                      type="button"
                      id="settings-copy-recovery-phrase-btn"
                      onClick={() => {
                        navigator.clipboard.writeText(newRegeneratedPhrase);
                        setRecoveryPhraseCopied(true);
                        setTimeout(() => setRecoveryPhraseCopied(false), 2000);
                      }}
                      className="px-3.5 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer transition shadow-xs"
                    >
                      {recoveryPhraseCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{recoveryPhraseCopied ? 'Copied' : 'Copy Phrase'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadRegeneratedBackup}
                      className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-[#D1D5DB] text-slate-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer transition shadow-2xs"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .txt</span>
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                id="settings-modal-regenerate-phrase-btn"
                disabled={isRegeneratingPhrase}
                onClick={startRegenerateRecoveryPhrase}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer transition shadow-xs active:scale-95"
              >
                {isRegeneratingPhrase ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deriving Argon2id...</span>
                  </>
                ) : (
                  <>
                    <Key className="w-3.5 h-3.5" />
                    <span>{newRegeneratedPhrase ? 'Regenerate Again' : 'Generate New Recovery Phrase'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB: BILLING & PLAN                                      */}
      {/* ======================================================== */}
      {activeTab === 'billing' && (
        <div className="border-t border-[#EBEBEB]">
          
          {/* Row 1: Plan */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Current Plan
              </span>
              <p className="text-[15px] text-[#222222] mt-1">
                {loadingBilling ? 'Loading active subscription...' : subInfo ? (
                  <>
                    <strong>{subInfo.tierName || subInfo.plan}</strong>
                    {subInfo.plan !== 'FREE' ? ` (${subInfo.seats || 1} ${(subInfo.seats || 1) === 1 ? 'seat' : 'seats'} • ${subInfo.maxWorkspaces || 1} workspaces • $${subInfo.payingAmountUsd || 0}/mo ${subInfo.billingCycle})` : ' ($0 forever • 1 workspace)'}
                  </>
                ) : (
                  'Free ($0 forever) • Starter ($15/seat/mo: 3 WS) • Pro ($41/seat/mo: 5 WS) • Enterprise ($79/seat/mo: 10 WS)'
                )}
              </p>
              <p className="text-[13px] text-[#717171] mt-0.5">
                All 16 StealthRelay products included • Combined Vault pool: {subInfo?.quotaGb ? (subInfo.quotaGb >= 1024 ? `${Number((subInfo.quotaGb / 1024).toFixed(1))} TB` : `${subInfo.quotaGb} GB`) : '2 GB up to 3 TB+'}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => router.push('/pricing')}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                Change plan / Add seats
              </button>
            </div>
          </div>

          {/* Row 2: Payment Method */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                Payment Method
              </span>
              <p className="text-[15px] text-[#222222] mt-1">
                {subInfo?.defaultCard
                  ? `${subInfo.defaultCard.brand} ending in ${subInfo.defaultCard.last4}`
                  : 'No payment card saved on this account'}
              </p>
              <p className="text-[13px] text-[#717171] mt-0.5">
                {subInfo?.defaultCard
                  ? `Expires ${subInfo.defaultCard.expMonth}/${subInfo.defaultCard.expYear} • Handled securely by Stripe`
                  : 'Cards and billing invoices are managed securely via Stripe Portal'}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={() => router.push('/checkout')}
                className="text-[14px] font-medium text-[#222222] underline hover:text-black cursor-pointer"
              >
                Manage payment method
              </button>
            </div>
          </div>

          {/* Row 3: Next Billing Date */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                {l('Next Billing Date')}
              </span>
              <p className="text-[15px] text-[#222222] mt-1">
                {subInfo?.current_period_end
                  ? `${formatDate(subInfo.current_period_end)} (${subInfo.tierName || subInfo.plan})`
                  : subInfo?.plan === 'FREE'
                  ? 'Free Tier — No recurring charge'
                  : 'Pending renewal schedule'}
              </p>
              <p className="text-[13px] text-[#717171] mt-0.5">
                {l(`Status: ${subInfo?.status || 'ACTIVE'} • Invoices sent to ${userEmail || subInfo?.email || ''}`)}
              </p>
            </div>
            <div>
              <span className="text-[14px] text-[#717171] font-mono">{subInfo?.status || 'ACTIVE'}</span>
            </div>
          </div>

          {/* Row 4: Cancel Subscription */}
          <div className="border-b border-[#EBEBEB] py-6 flex justify-between items-start gap-4">
            <div className="flex-1 pr-4">
              <span className="font-semibold text-[16px] text-[#222222] block">
                {l('Cancel Membership')}
              </span>
              <p className="text-[13px] text-[#717171] mt-1">
                {l('Canceling pauses auto-renewal at the end of the current billing period')}
              </p>
            </div>
            <div>
              <button
                type="button"
                disabled={!subInfo || subInfo.plan === 'FREE' || subInfo.status === 'CANCELLED'}
                onClick={async () => {
                  const res = await fetch('/api/billing/manage', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'cancel_subscription' }),
                  });
                  if (res.ok) {
                    setFeedbackMessage('Subscription renewal paused cleanly.');
                    await loadBillingSummary();
                  }
                }}
                className="text-[14px] font-medium text-[#C13515] underline hover:text-rose-700 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {subInfo?.status === 'CANCELLED' ? 'Cancelled' : 'Cancel plan'}
              </button>
            </div>
          </div>

        </div>
      )}

      {/* Footer */}
      <footer className="mt-16 pt-6 border-t border-[#EBEBEB] flex flex-col sm:flex-row justify-between items-center gap-4 text-[12px] text-[#717171]">
        <div className="flex items-center gap-4">
          <span>© 2026 StealthRelay</span>
          <Link href="/privacy" className="hover:underline hover:text-[#222222]">Privacy</Link>
          <Link href="/terms" className="hover:underline hover:text-[#222222]">Terms</Link>
          <Link href="/security" className="hover:underline hover:text-[#222222]">Security</Link>
        </div>
        <div className="text-[12px] text-[#717171]">
          Airbnb-style Account Settings • Full-width PC version
        </div>
      </footer>

    </div>
  );
}
