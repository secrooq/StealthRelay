'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  User,
  Lock,
  CreditCard,
  Laptop,
  Globe,
  Search,
  X,
  Check,
  Shield,
  ShieldCheck,
  Download,
  Trash2,
  Key,
  AlertTriangle,
  Clock,
  Building2,
  Plus,
  Loader2,
  HardDrive,
  Users,
  Save,
  ChevronDown,
  Mail,
  FileText,
  UserPlus,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  clearCustomSovereignLockPassphrase,
  getSovereignLockSettings,
  hasCustomSovereignLockPin,
  saveSovereignLockSettings,
  setSovereignLockPassphrase,
  triggerGlobalSovereignLock,
} from '@/lib/sovereignSessionLock';
import { useAppLocale, type AppLocale } from '@/lib/appLocale';
import { applyAppearanceToDom } from '@/components/AppPreferencesBoot';
import {
  isDowngradePlan,
  STEALTH_TIER_SPECS,
  normalizeStealthPlan,
  clampPlanSeats,
  computeScaledTierLimits,
} from '@/lib/plans';

export type SettingsNavTab = 'profile' | 'login' | 'billing' | 'workspaces' | 'appearance' | 'language';

type PlanId = 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsNavTab;
  activeWorkspace?: { id: string; name: string; slug: string; role: string; storage_allocation_gb?: number } | null;
  onWorkspaceDeleted?: (defaultWorkspaceId: string) => void;
}

const PLAN_CATALOG: Array<{
  id: PlanId;
  name: string;
  seats: string;
  storage: string;
  storageGb: number;
  workspacesPerSeat: number;
  maxWorkspaces: number;
  maxSeats: number;
  yearlyPrice: number;
  monthlyPrice: number;
}> = [
  { id: 'FREE', name: 'Free', seats: '1 WS · 1 user', storage: '2 GB Vault', storageGb: 2, workspacesPerSeat: 1, maxWorkspaces: 1, maxSeats: 1, yearlyPrice: 0, monthlyPrice: 0 },
  { id: 'STARTER', name: 'Starter', seats: '3 WS/seat · 5 users/ws', storage: '100 GB/seat', storageGb: 100, workspacesPerSeat: 3, maxWorkspaces: 3, maxSeats: 20, yearlyPrice: 15, monthlyPrice: 19 },
  { id: 'PRO', name: 'Pro', seats: '5 WS/seat · 10 users/ws', storage: '500 GB/seat', storageGb: 500, workspacesPerSeat: 5, maxWorkspaces: 5, maxSeats: 20, yearlyPrice: 41, monthlyPrice: 49 },
  { id: 'ENTERPRISE', name: 'Enterprise', seats: '10 WS/seat · 30 users/ws', storage: '3 TB/seat', storageGb: 3072, workspacesPerSeat: 10, maxWorkspaces: 10, maxSeats: 50, yearlyPrice: 79, monthlyPrice: 99 },
];

function formatBytesShort(bytes: number): string {
  const b = Math.max(0, Number(bytes) || 0);
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
  return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function AccountSettingsModal({
  isOpen,
  onClose,
  initialTab = 'profile',
  activeWorkspace,
}: AccountSettingsModalProps) {
  const { data: session } = useSession();
  const userEmail = session?.user?.email || 'admin@stealthrelay.com';
  const defaultDisplayName = userEmail.split('@')[0];

  const {
    locale,
    setLocale,
    regionFormat,
    setRegionFormat,
    timeZone,
    setTimeZone,
    startWeekOn,
    setStartWeekOn,
    t,
    formatDate,
  } = useAppLocale();

  const [activeTab, setActiveTab] = useState<SettingsNavTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 1. Profile States (persisted to D1 + localStorage)
  const [displayName, setDisplayName] = useState(defaultDisplayName);
  const [jobTitle, setJobTitle] = useState('Security Architect');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [showLocalTime, setShowLocalTime] = useState(true);
  const [presence, setPresence] = useState('Available');
  const [savingProfile, setSavingProfile] = useState(false);

  // 2. Login & Security States
  const [twoFactorAuth, setTwoFactorAuth] = useState(false);
  const [totpSetup, setTotpSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [verifyingTotp, setVerifyingTotp] = useState(false);
  const [hasRecoveryMnemonic, setHasRecoveryMnemonic] = useState(false);
  const [generatedMnemonic, setGeneratedMnemonic] = useState<string>('');
  const [mnemonicLength, setMnemonicLength] = useState<12 | 24>(12);
  const [savingMnemonic, setSavingMnemonic] = useState(false);
  const [backupEmail, setBackupEmail] = useState('');
  const [savingBackupEmail, setSavingBackupEmail] = useState(false);
  const [ssoAllowed, setSsoAllowed] = useState(false);
  const [ssoReason, setSsoReason] = useState('');
  const [savingSsoPref, setSavingSsoPref] = useState(false);
  const [passkeys, setPasskeys] = useState<Array<{ id: string; label: string; deviceName?: string; credentialId: string; transport?: string; createdAt?: string; lastUsedAt?: string; revoked?: boolean }>>([]);
  const [newPasskeyLabel, setNewPasskeyLabel] = useState('MacBook Pro / YubiKey');
  const [showPasskeyForm, setShowPasskeyForm] = useState(false);
  const [registeringPasskey, setRegisteringPasskey] = useState(false);
  const [showPasswordChangeModal, setShowPasswordChangeModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [autoLockMinutes, setAutoLockMinutes] = useState<number>(() => {
    try {
      const s = getSovereignLockSettings();
      return s.autoLockEnabled ? s.inactivityMinutes : 0;
    } catch {
      return 10;
    }
  });
  const [hasCustomLockPin, setHasCustomLockPin] = useState<boolean>(() => {
    try {
      return hasCustomSovereignLockPin();
    } catch {
      return false;
    }
  });
  const [customLockPinInput, setCustomLockPinInput] = useState('');
  const [savingCustomLockPin, setSavingCustomLockPin] = useState(false);
  const [sessions, setSessions] = useState<Array<{ id: string; device: string; location: string; time: string; isCurrent: boolean }>>([]);

  // 3. Billing States (Inline management - no page redirects)
  const [billingEmail, setBillingEmail] = useState(userEmail);
  const [companyName, setCompanyName] = useState('');
  const [emailInvoices, setEmailInvoices] = useState(true);
  const [planTier, setPlanTier] = useState<PlanId>('FREE');
  const [billingStatus, setBillingStatus] = useState('ACTIVE');
  const [billingCycle, setBillingCycle] = useState<'yearly' | 'monthly'>('yearly');
  const [stripeMode, setStripeMode] = useState<'LIVE' | 'TEST' | 'UNCONFIGURED'>('TEST');
  const [nextPaymentDate, setNextPaymentDate] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<Array<{
    id: string;
    invoiceNumber: string;
    companyName: string;
    billingEmail: string;
    plan: string;
    tierName: string;
    billingCycle: string;
    amountUsd: number;
    status: string;
    renewalStatus: string;
    invoiceDate: string;
    renewalDate: string;
    nextRenewalDate: string;
    stripeMode: string;
    usersLimit: number;
    storageGb: number;
  }>>([]);
  const [previewInvoice, setPreviewInvoice] = useState<any | null>(null);
  const [sendingInvoiceId, setSendingInvoiceId] = useState<string | null>(null);
  const [selectedInvoices, setSelectedInvoices] = useState<string[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<Array<{
    id: string;
    brand: string;
    last4: string;
    expMonth: string;
    expYear: string;
    holderName: string;
    postalCode: string;
    isDefault: boolean;
  }>>([]);
  const [showPaymentPanel, setShowPaymentPanel] = useState(false);
  const [cardBrand, setCardBrand] = useState('Visa');
  const [cardLast4, setCardLast4] = useState('');
  const [cardExpMonth, setCardExpMonth] = useState('12');
  const [cardExpYear, setCardExpYear] = useState('2028');
  const [cardHolder, setCardHolder] = useState(defaultDisplayName);
  const [cardPostal, setCardPostal] = useState('');
  const [savingBilling, setSavingBilling] = useState(false);
  const [pendingSwitchPlan, setPendingSwitchPlan] = useState<PlanId | null>(null);
  const [billingSeatsCount, setBillingSeatsCount] = useState<number>(1);
  const [currentPlanSeats, setCurrentPlanSeats] = useState<number>(1);
  const [ownedWorkspacesCount, setOwnedWorkspacesCount] = useState<number>(1);

  // 4. Appearance States (persisted to D1 + localStorage + instant DOM CSS variables)
  const [colorTheme, setColorTheme] = useState<'light' | 'dark' | 'system'>('light');
  const [interfaceFont, setInterfaceFont] = useState('System');
  const [interfaceDensity, setInterfaceDensity] = useState<'Comfortable' | 'Compact'>('Comfortable');
  const [reduceMotion, setReduceMotion] = useState(false);

  // 5. Workspaces Management States (Edit Name, Admin Email, Invitations, 50%/10GB Split, Danger Zone)
  const [workspacesList, setWorkspacesList] = useState<any[]>([]);
  const [multiWorkspaceUsers, setMultiWorkspaceUsers] = useState<Array<{
    email: string;
    totalUsedBytes: number;
    workspaces: Array<{ id: string; name: string; role: string }>;
  }>>([]);
  const [wsMeta, setWsMeta] = useState({
    totalCapacityGb: 2,
    minPrimaryGb: 2,
    maxDistributableGb: 0,
    remainingDistributableGb: 0,
    maxWorkspaces: 1,
    maxUsersPerWorkspace: 1,
    maxTotalUsers: 1,
    distinctUsersCount: 1,
    seats: 1,
    ownedWorkspacesCount: 1,
  });
  const [showCreateWsForm, setShowCreateWsForm] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsAdminEmail, setNewWsAdminEmail] = useState(userEmail);
  const [newWsStorageGb, setNewWsStorageGb] = useState<number>(10);
  const [creatingWs, setCreatingWs] = useState(false);

  const [expandedWsId, setExpandedWsId] = useState<string | null>(null);
  const [wsEditState, setWsEditState] = useState<Record<string, { name: string; adminEmail: string; storageGb: number; blockSso: boolean }>>({});
  const [wsInviteInputs, setWsInviteInputs] = useState<Record<string, { email: string; role: 'member' | 'admin' }>>({});
  const [invitingWsId, setInvitingWsId] = useState<string | null>(null);
  const [savingWsId, setSavingWsId] = useState<string | null>(null);

  const [deleteTargetWorkspace, setDeleteTargetWorkspace] = useState<{ id: string; name: string; isOnlyWorkspace?: boolean } | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteConfirmChecked, setDeleteConfirmChecked] = useState(false);
  const [isDeletingWs, setIsDeletingWs] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setErrorMsg(null);
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg((prev) => (prev === msg ? null : prev)), 4000);
  };

  const showError = (msg: string) => {
    setFeedbackMsg(null);
    setErrorMsg(msg);
  };

  const fetchAllSettingsData = useCallback(async () => {
    try {
      const [wsRes, billingRes, profRes, secRes, prefRes] = await Promise.all([
        fetch('/api/workspaces'),
        fetch('/api/billing/manage'),
        fetch('/api/user/profile'),
        fetch('/api/user/security'),
        fetch('/api/user/preferences'),
      ]);

      if (wsRes.ok) {
        const wsData = await wsRes.json();
        const list = wsData.workspaces || [];
        setWorkspacesList(list);
        setMultiWorkspaceUsers(Array.isArray(wsData.multiWorkspaceUsers) ? wsData.multiWorkspaceUsers : []);
        setWsMeta({
          totalCapacityGb: Number(wsData.totalCapacityGb ?? 2),
          minPrimaryGb: Number(wsData.minPrimaryGb ?? 2),
          maxDistributableGb: Number(wsData.maxDistributableGb ?? 0),
          remainingDistributableGb: Number(wsData.remainingDistributableGb ?? 0),
          maxWorkspaces: Number(wsData.maxWorkspaces ?? 1),
          maxUsersPerWorkspace: Number(wsData.maxUsersPerWorkspace ?? 1),
          maxTotalUsers: Number(wsData.maxTotalUsers ?? 1),
          distinctUsersCount: Number(wsData.distinctUsersCount ?? 1),
          seats: Number(wsData.seats ?? 1),
          ownedWorkspacesCount: Number(wsData.ownedWorkspacesCount ?? 1),
        });
        const nextEdits: Record<string, { name: string; adminEmail: string; storageGb: number; blockSso: boolean }> = {};
        for (const ws of list) {
          nextEdits[ws.id] = {
            name: ws.name || '',
            adminEmail: ws.admin_email || ws.owner_id || userEmail,
            storageGb: Number(ws.storage_allocation_gb ?? 2),
            blockSso: Number(ws.block_sso || 0) === 1,
          };
        }
        setWsEditState(nextEdits);
        if (list.length > 0 && !expandedWsId) {
          setExpandedWsId(activeWorkspace?.id || list[0].id);
        }
      }

      if (billingRes.ok) {
        const b = await billingRes.json();
        const rawPlan = String(b?.plan || 'FREE').toUpperCase();
        if (rawPlan.includes('ENTERPRISE') || rawPlan.includes('ELITE')) setPlanTier('ENTERPRISE');
        else if (rawPlan.includes('PRO')) setPlanTier('PRO');
        else if (rawPlan.includes('STARTER')) setPlanTier('STARTER');
        else setPlanTier('FREE');
        setBillingCycle(b?.billingCycle === 'monthly' ? 'monthly' : 'yearly');
        setBillingStatus(String(b?.accountStatus || 'ACTIVE').toUpperCase());
        setBillingEmail(b?.billingEmail || userEmail);
        setCompanyName(b?.companyName || '');
        setEmailInvoices(b?.emailInvoices !== false);
        setStripeMode(b?.stripeMode || 'TEST');
        setNextPaymentDate(b?.nextPaymentDate || null);
        const ownedCnt = Math.max(1, Number(b?.ownedWorkspacesCount || 1));
        const liveSeats = Math.max(1, Number(b?.seats || 1));
        setOwnedWorkspacesCount(ownedCnt);
        setCurrentPlanSeats(liveSeats);
        setBillingSeatsCount((prev) => Math.max(prev, liveSeats));
        setPaymentMethods(Array.isArray(b?.paymentMethods) ? b.paymentMethods : []);
        const nextInvs = Array.isArray(b?.invoices) ? b.invoices : [];
        setInvoices(nextInvs);
        if (nextInvs.length > 0) {
          setSelectedInvoices((prev) => (prev.length === 0 ? [nextInvs[0].id] : prev));
        }
      }

      if (profRes.ok) {
        const p = await profRes.json();
        if (p.displayName) setDisplayName(p.displayName);
        if (p.jobTitle) setJobTitle(p.jobTitle);
        if (typeof p.showLocalTime === 'boolean') setShowLocalTime(p.showLocalTime);
        if (p.presence) setPresence(p.presence);
        if (typeof p.recoveryEmail === 'string') setRecoveryEmail(p.recoveryEmail);
        if (typeof p.twoFactorEnabled === 'boolean') setTwoFactorAuth(p.twoFactorEnabled);
      }

      if (secRes.ok) {
        const s = await secRes.json();
        if (typeof s.twoFactorEnabled === 'boolean') setTwoFactorAuth(s.twoFactorEnabled);
        if (typeof s.hasRecoveryMnemonic === 'boolean') setHasRecoveryMnemonic(s.hasRecoveryMnemonic);
        if (typeof s.backupEmail === 'string') setBackupEmail(s.backupEmail);
        if (typeof s.ssoAllowed === 'boolean') setSsoAllowed(s.ssoAllowed);
        if (typeof s.ssoReason === 'string') setSsoReason(s.ssoReason);
        setPasskeys(Array.isArray(s.passkeys) ? s.passkeys : []);
        setSessions(Array.isArray(s.sessions) ? s.sessions : []);
      }

      if (prefRes.ok) {
        const pr = await prefRes.json();
        if (pr.ui_theme) {
          setColorTheme(pr.ui_theme);
          localStorage.setItem('stealth_ui_theme', pr.ui_theme);
        }
        if (pr.ui_font) {
          setInterfaceFont(pr.ui_font);
          localStorage.setItem('stealth_ui_font', pr.ui_font);
        }
        if (pr.ui_density) {
          setInterfaceDensity(pr.ui_density);
          localStorage.setItem('stealth_ui_density', pr.ui_density);
        }
        if (typeof pr.ui_reduce_motion === 'boolean') {
          setReduceMotion(pr.ui_reduce_motion);
          localStorage.setItem('stealth_ui_reduce_motion', String(pr.ui_reduce_motion));
        }
        applyAppearanceToDom();
      }
    } catch {}
  }, [activeWorkspace?.id, expandedWsId, userEmail]);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setNewWsAdminEmail(userEmail);
      setCardHolder(defaultDisplayName);
      void fetchAllSettingsData();
    }
  }, [isOpen, userEmail, defaultDisplayName, fetchAllSettingsData]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Apply appearance changes immediately to DOM + persist to DB + localStorage
  const handleAppearanceChange = async (updates: {
    theme?: 'light' | 'dark' | 'system';
    font?: string;
    density?: 'Comfortable' | 'Compact';
    motion?: boolean;
  }) => {
    const nextTheme = updates.theme ?? colorTheme;
    const nextFont = updates.font ?? interfaceFont;
    const nextDensity = updates.density ?? interfaceDensity;
    const nextMotion = typeof updates.motion === 'boolean' ? updates.motion : reduceMotion;

    if (updates.theme) setColorTheme(updates.theme);
    if (updates.font) setInterfaceFont(updates.font);
    if (updates.density) setInterfaceDensity(updates.density);
    if (typeof updates.motion === 'boolean') setReduceMotion(updates.motion);

    if (typeof window !== 'undefined') {
      localStorage.setItem('stealth_ui_theme', nextTheme);
      localStorage.setItem('stealth_ui_font', nextFont);
      localStorage.setItem('stealth_ui_density', nextDensity);
      localStorage.setItem('stealth_ui_reduce_motion', String(nextMotion));
      applyAppearanceToDom({
        theme: nextTheme,
        font: nextFont,
        density: nextDensity,
        reduceMotion: nextMotion,
      });
      window.dispatchEvent(new Event('stealth-appearance-change'));
    }

    try {
      await fetch('/api/user/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ui_theme: nextTheme,
          ui_font: nextFont,
          ui_density: nextDensity,
          ui_reduce_motion: nextMotion,
        }),
      });
    } catch {}

    if (updates.theme) showNotice(t(`Color theme set to ${updates.theme}.`, `Colour theme set to ${updates.theme}.`));
    else if (updates.font) showNotice(`Interface font changed to ${updates.font}.`);
    else if (updates.density) showNotice(`Interface density set to ${updates.density}.`);
    else if (typeof updates.motion === 'boolean') showNotice(updates.motion ? 'Reduced motion enabled.' : 'Reduced motion disabled.');
  };

  // Profile Save (D1 + localStorage)
  const handleSaveProfile = async () => {
    setSavingProfile(true);
    setErrorMsg(null);
    try {
      const cleanName = displayName.trim() || defaultDisplayName;
      const cleanRec = recoveryEmail.trim().toLowerCase();
      const res = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: cleanName,
          jobTitle: jobTitle.trim(),
          recoveryEmail: cleanRec,
          sendRecoveryAlert: Boolean(cleanRec),
          showLocalTime,
          presence,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to save profile.');
      } else {
        if (typeof window !== 'undefined') {
          localStorage.setItem('stealth_profile_name', cleanName);
          localStorage.setItem('stealth_profile_title', jobTitle.trim());
          localStorage.setItem('stealth_profile_presence', presence);
          window.dispatchEvent(new CustomEvent('stealth-profile-change', { detail: { displayName: cleanName } }));
        }
        showNotice('Profile saved cleanly.');
      }
    } catch {
      showError('Network error saving profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  // Password Change (Real /api/user/change-password)
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 8) {
      showError('New passphrase must be at least 8 characters.');
      return;
    }
    setSavingPassword(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to update passphrase.');
      } else {
        showNotice(data.message || 'Passphrase updated cleanly.');
        setShowPasswordChangeModal(false);
        setCurrentPassword('');
        setNewPassword('');
      }
    } catch {
      showError('Network error updating passphrase.');
    } finally {
      setSavingPassword(false);
    }
  };

  // 2FA Authenticator QR Setup + Verification (/api/user/security)
  const handleStart2FASetup = async () => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'init_2fa' }),
      });
      const data = await res.json();
      if (res.ok && data.otpauthUrl && data.secret) {
        setTotpSetup({ secret: data.secret, otpauthUrl: data.otpauthUrl });
        setTotpCode('');
      } else {
        showError(data.error || 'Failed to generate authenticator setup.');
      }
    } catch {
      showError('Network error initializing 2FA.');
    }
  };

  const handleVerifyEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyingTotp(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_enable_2fa', code: totpCode.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.twoFactorEnabled) {
        setTwoFactorAuth(true);
        setTotpSetup(null);
        setTotpCode('');
        showNotice('Authenticator Two-Factor Authentication verified and enabled.');
      } else {
        showError(data.error || 'Invalid 6-digit authenticator code.');
      }
    } catch {
      showError('Network error verifying 2FA code.');
    } finally {
      setVerifyingTotp(false);
    }
  };

  const handleDisable2FA = async () => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disable_2fa' }),
      });
      if (res.ok) {
        setTwoFactorAuth(false);
        setTotpSetup(null);
        showNotice('Two-factor authentication disabled.');
      }
    } catch {}
  };

  const handleGenerateDashboardMnemonic = async (wordsCount: 12 | 24) => {
    setErrorMsg(null);
    try {
      const bip39 = await import('@scure/bip39');
      const { wordlist } = await import('@scure/bip39/wordlists/english.js');
      const phrase = bip39.generateMnemonic(wordlist, wordsCount === 24 ? 256 : 128);
      setMnemonicLength(wordsCount);
      setGeneratedMnemonic(phrase);
    } catch {
      showError('Unable to generate BIP39 recovery key.');
    }
  };

  const handleSaveDashboardMnemonic = async () => {
    if (!generatedMnemonic.trim()) return;
    setSavingMnemonic(true);
    setErrorMsg(null);
    try {
      const normalized = generatedMnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
      const saltBytes = crypto.getRandomValues(new Uint8Array(16));
      const recoverySalt = Array.from(saltBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(`STEALTH_REC_LOGIN:${recoverySalt}:${normalized}`)
      );
      const recoveryHash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');

      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'setup_recovery_mnemonic',
          recoveryHash,
          recoverySalt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to store recovery key commitment.');
        return;
      }
      setHasRecoveryMnemonic(true);
      setGeneratedMnemonic('');
      showNotice(`${mnemonicLength}-word recovery key saved securely for 2FA device fallback.`);
    } catch {
      showError('Failed to save recovery key.');
    } finally {
      setSavingMnemonic(false);
    }
  };

  // Register Hardware Key / Passkey (Strict WebAuthn FIDO2 YubiKey / Touch ID + D1 persist)
  const handleAddPasskey = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegisteringPasskey(true);
    setErrorMsg(null);
    try {
      if (typeof window === 'undefined' || !navigator.credentials || !window.PublicKeyCredential) {
        showError('Your browser does not support WebAuthn / YubiKey hardware security keys.');
        return;
      }

      const chRes = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'webauthn_challenge' }),
      });
      const chData = chRes.ok ? await chRes.json() : null;
      const challengeBytes = new TextEncoder().encode(chData?.challenge || crypto.randomUUID());
      const userBytes = new TextEncoder().encode(userEmail);

      let credential: PublicKeyCredential | null = null;
      try {
        credential = (await navigator.credentials.create({
          publicKey: {
            challenge: challengeBytes,
            rp: { name: 'StealthRelay', id: window.location.hostname },
            user: {
              id: userBytes,
              name: userEmail,
              displayName: displayName || userEmail,
            },
            pubKeyCredParams: [
              { type: 'public-key', alg: -7 },
              { type: 'public-key', alg: -257 },
            ],
            authenticatorSelection: {
              userVerification: 'preferred',
              residentKey: 'preferred',
            },
            timeout: 45000,
            attestation: 'none',
          },
        })) as PublicKeyCredential | null;
      } catch (webAuthnErr: any) {
        if (webAuthnErr?.name === 'NotAllowedError' || webAuthnErr?.name === 'AbortError') {
          showError('Security key / passkey registration was cancelled. No key was added.');
        } else if (webAuthnErr?.name === 'InvalidStateError') {
          showError('This security key is already registered to your account.');
        } else {
          showError(webAuthnErr?.message || 'Could not communicate with hardware security key.');
        }
        return;
      }

      if (!credential?.id) {
        showError('No security key credential returned. Please try again.');
        return;
      }

      const credId = credential.id;
      const transport = 'fido2/webauthn';

      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_passkey',
          label: newPasskeyLabel.trim() || 'YubiKey Security Key',
          credentialId: credId,
          transport,
        }),
      });
      const data = await res.json();
      if (res.ok && data.passkey) {
        setPasskeys((prev) => [data.passkey, ...prev]);
        setShowPasskeyForm(false);
        showNotice(`Security key "${data.passkey.label}" enrolled cleanly.`);
      } else {
        showError(data.error || 'Failed to save security key.');
      }
    } catch {
      showError('Error enrolling security key.');
    } finally {
      setRegisteringPasskey(false);
    }
  };

  const handleSaveBackupEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBackupEmail(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_backup_email', backupEmail: backupEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to save backup email.');
      } else {
        setBackupEmail(data.backupEmail || backupEmail.trim());
        showNotice('Backup email saved for new-device verification and 48h recovery.');
      }
    } catch {
      showError('Network error saving backup email.');
    } finally {
      setSavingBackupEmail(false);
    }
  };

  const handleToggleSsoPreference = async (allowSso: boolean) => {
    setSavingSsoPref(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_sso_preference', allowSso }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Could not update SSO setting.');
      } else {
        setSsoAllowed(Boolean(data.ssoAllowed));
        setSsoReason(String(data.ssoReason || ''));
        showNotice(data.ssoAllowed ? 'SSO enabled (Less Private).' : 'SSO disabled — Hardware Passkey only.');
      }
    } catch {
      showError('Network error updating SSO policy.');
    } finally {
      setSavingSsoPref(false);
    }
  };

  const handleRemovePasskey = async (passkeyId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke_passkey', passkeyId }),
      });
      const data = await res.json();
      if (res.ok) {
        setPasskeys((prev) => prev.filter((p) => p.id !== passkeyId));
        showNotice('Passkey revoked cleanly.');
      } else {
        showError(data.error || 'Could not revoke passkey.');
      }
    } catch {
      showError('Network error revoking passkey.');
    }
  };

  const handleSignOutSession = async (sessionId: string) => {
    try {
      const res = await fetch('/api/user/security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke_session', sessionId }),
      });
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        showNotice('Device session terminated cleanly.');
      }
    } catch {}
  };

  const handleSaveCustomLockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customLockPinInput.trim();
    if (cleaned.length < 4) {
      showError('Session Unlock PIN / Passphrase must be at least 4 characters.');
      return;
    }
    setSavingCustomLockPin(true);
    setErrorMsg(null);
    try {
      await setSovereignLockPassphrase(cleaned);
      setHasCustomLockPin(true);
      setCustomLockPinInput('');
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('stealth-security-updated'));
      }
      showNotice('Session Unlock PIN saved securely (PBKDF2-SHA256 in browser enclave).');
    } catch (err: any) {
      showError(err?.message || 'Could not save Session Unlock PIN.');
    } finally {
      setSavingCustomLockPin(false);
    }
  };

  // Billing Upgrades (Routes to Stripe Checkout when Stripe is configured)
  const handleSwitchPlanInline = async (nextPlan: PlanId) => {
    if (isDowngradePlan(planTier, nextPlan)) {
      showError('Downgrading to a lower tier is not permitted. You can only upgrade or add workspaces.');
      return;
    }
    const isAddingSeatsOnCurrent = nextPlan === planTier && billingSeatsCount > currentPlanSeats && nextPlan !== 'FREE';
    if (nextPlan === planTier && !isAddingSeatsOnCurrent) return;

    const scaled = computeScaledTierLimits(nextPlan === 'ENTERPRISE' ? 'ELITE' : nextPlan, billingSeatsCount);
    const seatsForCheckout = clampPlanSeats(nextPlan === 'ENTERPRISE' ? 'ELITE' : nextPlan, billingSeatsCount);

    if (nextPlan !== 'FREE' && stripeMode !== 'UNCONFIGURED') {
      const targetPlanCode = nextPlan === 'ENTERPRISE' ? 'ELITE' : nextPlan;
      onClose();
      window.location.href = `/checkout?plan=${targetPlanCode}&billing=${billingCycle}&seats=${seatsForCheckout}&workspaces=${scaled.maxWorkspaces}`;
      return;
    }

    if (nextPlan !== 'FREE' && paymentMethods.length === 0) {
      setPendingSwitchPlan(nextPlan);
      setShowPaymentPanel(true);
      showNotice(`Add a payment method inline below to activate ${nextPlan} (${billingSeatsCount} seat${billingSeatsCount === 1 ? '' : 's'}).`);
      return;
    }

    setSavingBilling(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/billing/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'switch_plan',
          plan: nextPlan,
          billingCycle,
          seats: billingSeatsCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.error === 'PAYMENT_METHOD_REQUIRED') {
          setPendingSwitchPlan(nextPlan);
          setShowPaymentPanel(true);
        }
        showError(data.message || data.error || 'Could not upgrade plan.');
      } else {
        setPendingSwitchPlan(null);
        showNotice(data.message || `Upgraded cleanly to ${nextPlan}.`);
        await fetchAllSettingsData();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('stealth-workspace-updated'));
      }
    } catch {
      showError('Failed to process inline plan upgrade.');
    } finally {
      setSavingBilling(false);
    }
  };

  const handleSaveCardInline = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = cardLast4.replace(/\D/g, '');
    if (digits.length < 4) {
      showError('Enter at least the last 4 digits of your card.');
      return;
    }
    setSavingBilling(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/billing/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add_card',
          brand: cardBrand,
          last4: digits.slice(-4),
          expMonth: cardExpMonth,
          expYear: cardExpYear,
          holderName: cardHolder.trim() || defaultDisplayName,
          postalCode: cardPostal.trim(),
          makeDefault: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed to save payment method.');
      } else {
        setCardLast4('');
        await fetchAllSettingsData();
        showNotice(data.message || 'Payment method saved cleanly.');

        // If user clicked Upgrade before adding a card, complete the upgrade automatically
        if (pendingSwitchPlan && pendingSwitchPlan !== 'FREE') {
          const switchRes = await fetch('/api/billing/manage', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'switch_plan',
              plan: pendingSwitchPlan,
              billingCycle,
              seats: billingSeatsCount,
            }),
          });
          const sData = await switchRes.json();
          if (switchRes.ok) {
            setPendingSwitchPlan(null);
            showNotice(sData.message || `Upgraded cleanly to ${pendingSwitchPlan}.`);
            await fetchAllSettingsData();
          }
        }
      }
    } catch {
      showError('Network error saving payment method.');
    } finally {
      setSavingBilling(false);
    }
  };

  const handleSaveBillingPrefs = async (nextEmailInvoices?: boolean) => {
    const emailInv = typeof nextEmailInvoices === 'boolean' ? nextEmailInvoices : emailInvoices;
    setEmailInvoices(emailInv);
    try {
      const res = await fetch('/api/billing/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_preferences',
          billingEmail: billingEmail.trim(),
          companyName: companyName.trim(),
          emailInvoices: emailInv,
        }),
      });
      if (res.ok) {
        showNotice('Billing preferences saved.');
        await fetchAllSettingsData();
      }
    } catch {}
  };

  const handleToggleCancelSub = async () => {
    const action = billingStatus === 'CANCELLED' ? 'resume_subscription' : 'cancel_subscription';
    setSavingBilling(true);
    try {
      const res = await fetch('/api/billing/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok) {
        setBillingStatus(data.status || 'ACTIVE');
        showNotice(data.message);
        await fetchAllSettingsData();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('stealth-workspace-updated'));
      }
    } finally {
      setSavingBilling(false);
    }
  };

  const handleExportSelectedCsv = () => {
    const chosen = invoices.filter((i) => selectedInvoices.includes(i.id));
    if (chosen.length === 0) return;
    const csv = [
      'Invoice Number,Company,Plan,Amount USD,Status,Renewal Outcome,Renewal Date,Next Renewal Date,Seats',
      ...chosen.map((i) =>
        `"${i.invoiceNumber}","${i.companyName}","${i.tierName}",${Number(i.amountUsd || 0).toFixed(2)},${i.status},"${i.renewalStatus}","${formatDate(i.renewalDate)}","${i.nextRenewalDate ? formatDate(i.nextRenewalDate) : 'Free Tier'}",${i.usersLimit}`
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stealthrelay-invoices-${locale}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(`Downloaded ${chosen.length} invoice receipt(s) as CSV.`);
  };

  const handleDownloadHtmlInvoice = (inv: any) => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>StealthRelay Invoice ${inv.invoiceNumber}</title><style>body{font-family:Inter,Arial,sans-serif;padding:40px;color:#111;max-width:680px;margin:0 auto;}h1{font-size:22px;margin:0;}table{width:100%;border-collapse:collapse;margin-top:24px;}td,th{padding:10px;border-bottom:1px solid #EBEBEB;text-align:left;font-size:13px;}th{color:#717171;font-weight:600;}</style></head><body><h1>StealthRelay Official Invoice</h1><p style="color:#717171;font-size:13px;">Invoice #${inv.invoiceNumber} • Issued ${formatDate(inv.invoiceDate)} • Mode: Stripe ${inv.stripeMode}</p><p><strong>Billed To:</strong> ${inv.companyName} (${inv.billingEmail})</p><table><tr><th>Plan</th><th>Capacity</th><th>Renewal Status</th><th>Status</th><th>Amount</th></tr><tr><td>StealthRelay ${inv.tierName} (${inv.billingCycle})</td><td>${inv.storageGb >= 1024 ? `${inv.storageGb / 1024} TB` : `${inv.storageGb} GB`} • Up to ${inv.usersLimit} users/ws</td><td>${inv.renewalStatus}</td><td><strong>${inv.status}</strong></td><td><strong>$${Number(inv.amountUsd || 0).toFixed(2)} USD</strong></td></tr></table><p style="margin-top:20px;font-size:12px;color:#555;">Renewal Date: ${formatDate(inv.renewalDate)} | Next Renewal Date: ${inv.nextRenewalDate ? formatDate(inv.nextRenewalDate) : 'No scheduled charge'}</p></body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${inv.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(`Downloaded invoice ${inv.invoiceNumber}.`);
  };

  const handleEmailInvoice = async (inv: any) => {
    setSendingInvoiceId(inv.id);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/billing/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'email_invoice',
          recipientEmail: billingEmail.trim() || userEmail,
          invoiceNumber: inv.invoiceNumber,
          companyName: inv.companyName,
          tierName: inv.tierName,
          amountUsd: inv.amountUsd,
          status: inv.status,
          renewalDate: inv.renewalDate,
          nextRenewalDate: inv.nextRenewalDate,
          renewalStatus: inv.renewalStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Could not email invoice.');
      } else {
        showNotice(data.message || `Invoice emailed to ${billingEmail.trim() || userEmail}.`);
      }
    } catch {
      showError('Failed to dispatch invoice email.');
    } finally {
      setSendingInvoiceId(null);
    }
  };

  // Workspaces CRUD + 50% / 10GB Storage Split Enforcement
  const handleCreateWorkspaceInline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) {
      showError('Workspace name is required.');
      return;
    }
    setCreatingWs(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: newWsName.trim(),
          adminEmail: newWsAdminEmail.trim() || userEmail,
          storageAllocationGb: Number(newWsStorageGb),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.message || data.error || 'Could not create workspace.');
      } else {
        setNewWsName('');
        setShowCreateWsForm(false);
        await fetchAllSettingsData();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('stealth-workspace-updated'));
        showNotice(`Created workspace "${data.workspace?.name}" (${data.workspace?.storage_allocation_gb} GB).`);
      }
    } catch {
      showError('Failed creating workspace.');
    } finally {
      setCreatingWs(false);
    }
  };

  const handleInviteToWorkspaceInline = async (wsId: string, e: React.FormEvent) => {
    e.preventDefault();
    const form = wsInviteInputs[wsId] || { email: '', role: 'member' };
    const cleanEmail = form.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      showError('Enter a valid team member email.');
      return;
    }
    setInvitingWsId(wsId);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'invite',
          workspaceId: wsId,
          email: cleanEmail,
          role: form.role || 'member',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.message || data.error || 'Could not invite member.');
      } else {
        setWsInviteInputs((prev) => ({ ...prev, [wsId]: { email: '', role: 'member' } }));
        await fetchAllSettingsData();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('stealth-workspace-updated'));
        showNotice(data.message || `Invited ${cleanEmail}.`);
      }
    } catch {
      showError('Network error inviting user.');
    } finally {
      setInvitingWsId(null);
    }
  };

  const handleRemoveMemberInline = async (wsId: string, memberEmail: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove_member', workspaceId: wsId, email: memberEmail }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error || 'Failed removing member.');
      } else {
        await fetchAllSettingsData();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('stealth-workspace-updated'));
        showNotice(data.message || `Removed ${memberEmail}.`);
      }
    } catch {
      showError('Network error removing member.');
    }
  };

  const handleRevokeInviteInline = async (wsId: string, inviteId: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke_invite', workspaceId: wsId, inviteId }),
      });
      if (res.ok) {
        await fetchAllSettingsData();
        showNotice('Invitation revoked.');
      }
    } catch {}
  };

  const handleSaveWorkspaceSettings = async (wsId: string) => {
    const edits = wsEditState[wsId];
    if (!edits) return;
    setSavingWsId(wsId);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          workspaceId: wsId,
          name: edits.name.trim(),
          adminEmail: edits.adminEmail.trim(),
          storageAllocationGb: Number(edits.storageGb),
          blockSso: Boolean(edits.blockSso),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(data.message || data.error || 'Failed to update workspace settings.');
      } else {
        await fetchAllSettingsData();
        if (typeof window !== 'undefined') window.dispatchEvent(new Event('stealth-workspace-updated'));
        showNotice(data.message || 'Workspace settings saved.');
      }
    } catch {
      showError('Network error saving workspace settings.');
    } finally {
      setSavingWsId(null);
    }
  };

  const handleDeleteWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTargetWorkspace) return;
    if (deleteConfirmText.trim().toLowerCase() !== deleteTargetWorkspace.name.trim().toLowerCase()) {
      setDeleteError(`Please type "${deleteTargetWorkspace.name}" exactly to confirm deletion.`);
      return;
    }
    if (deleteTargetWorkspace.isOnlyWorkspace && !deleteConfirmChecked) {
      setDeleteError('Please confirm that you understand all files and data will be permanently deleted with zero recovery.');
      return;
    }

    setIsDeletingWs(true);
    setDeleteError(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          workspaceId: deleteTargetWorkspace.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error || 'Failed to delete workspace.');
        setIsDeletingWs(false);
        return;
      }

      showNotice(data.message || 'Workspace deleted.');
      setDeleteTargetWorkspace(null);
      setDeleteConfirmText('');
      setDeleteConfirmChecked(false);
      await fetchAllSettingsData();
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('stealth-workspace-updated'));
    } catch (err: any) {
      setDeleteError(err.message || 'Network error deleting workspace.');
    } finally {
      setIsDeletingWs(false);
    }
  };

  if (!isOpen) return null;

  const toggleInvoice = (id: string) => {
    setSelectedInvoices((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  const q = searchQuery.trim().toLowerCase();
  const navItems: Array<{ id: SettingsNavTab; label: string; group: 'account' | 'workspace'; keywords: string; icon: any }> = [
    { id: 'profile', label: 'Profile', group: 'account', keywords: 'profile name title pronouns presence recovery email', icon: User },
    { id: 'login', label: 'Login & security', group: 'account', keywords: 'login password passphrase 2fa two factor passkeys sessions lock security', icon: Lock },
    { id: 'billing', label: 'Billing', group: 'account', keywords: 'billing plan pricing free starter pro enterprise card invoices payment stripe', icon: CreditCard },
    { id: 'workspaces', label: 'Workspaces', group: 'workspace', keywords: 'workspaces partition storage allocation split danger zone delete', icon: Building2 },
    { id: 'appearance', label: 'Appearance', group: 'workspace', keywords: 'appearance theme color colour dark light font density motion', icon: Laptop },
    { id: 'language', label: 'Language & region', group: 'workspace', keywords: 'language region english us uk timezone calendar week date', icon: Globe },
  ];

  const visibleNavItems = q
    ? navItems.filter((item) => item.label.toLowerCase().includes(q) || item.keywords.includes(q))
    : navItems;

  return (
    <div
      data-settings-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/45 backdrop-blur-xs font-sans animate-in fade-in duration-150"
    >
      <div
        data-settings-dialog="true"
        className="bg-white rounded-3xl w-full max-w-5xl h-[90vh] max-h-[840px] shadow-2xl border border-[#EBEBEB] flex flex-col md:flex-row overflow-hidden text-[#111111]"
      >
        {/* LEFT SIDEBAR NAVIGATION */}
        <div className="w-full md:w-64 border-r border-[#EBEBEB] bg-[#FAFAFA] flex flex-col justify-between p-4 shrink-0 overflow-y-auto">
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#111111] px-2.5">Settings</h2>
              <div className="relative mt-2 px-1">
                <Search className="w-3.5 h-3.5 absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search settings"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-white border border-[#EBEBEB] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#111111] placeholder:text-neutral-400 focus:outline-hidden focus:border-black"
                />
              </div>
            </div>

            <div className="space-y-1 px-1 pt-1">
              {visibleNavItems
                .filter((i) => i.group === 'account')
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                        activeTab === item.id
                          ? 'bg-neutral-200/70 text-black shadow-2xs'
                          : 'text-neutral-600 hover:text-black hover:bg-neutral-100'
                      }`}
                    >
                      <Icon className="w-4 h-4 text-neutral-600" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

              {visibleNavItems.some((i) => i.group === 'workspace') && (
                <div className="pt-3 pb-1 px-2 text-[10px] font-mono uppercase tracking-wider text-neutral-400">
                  Workspace ({activeWorkspace?.name || 'Current'})
                </div>
              )}

              {visibleNavItems
                .filter((i) => i.group === 'workspace')
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer text-left ${
                        activeTab === item.id
                          ? 'bg-neutral-200/70 text-black shadow-2xs'
                          : 'text-neutral-600 hover:text-black hover:bg-neutral-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 text-neutral-600" />
                        <span>{item.label}</span>
                      </div>
                      {item.id === 'workspaces' && (
                        <span className="text-[10px] font-mono bg-neutral-200 px-1.5 py-0.5 rounded text-neutral-700">
                          {workspacesList.length || 1}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="p-2.5 bg-white rounded-2xl border border-[#EBEBEB] text-[11px] text-neutral-600 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#111111] truncate">
                {activeWorkspace?.name || 'Workspace'}
              </span>
              <span className="font-mono text-[9px] bg-neutral-100 px-1.5 py-0.5 rounded text-neutral-600">
                {wsMeta.totalCapacityGb >= 1024 ? `${(wsMeta.totalCapacityGb / 1024).toFixed(0)} TB` : `${wsMeta.totalCapacityGb} GB`}
              </span>
            </div>
            <p className="text-[10px] text-neutral-400">
              {locale === 'en-GB' ? 'English (UK)' : 'English (US)'} · {planTier}
            </p>
          </div>
        </div>

        {/* RIGHT CONTENT PANEL */}
        <div className="flex-1 bg-white flex flex-col overflow-y-auto">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#EBEBEB] sticky top-0 bg-white/95 backdrop-blur-xs z-10">
            <div>
              <h3 className="text-base font-bold text-[#111111]">
                {activeTab === 'profile' && 'Profile'}
                {activeTab === 'login' && 'Login & security'}
                {activeTab === 'billing' && 'Billing'}
                {activeTab === 'workspaces' && 'Workspaces'}
                {activeTab === 'appearance' && 'Appearance'}
                {activeTab === 'language' && 'Language & region'}
              </h3>
              <p className="text-xs text-neutral-500">
                {activeTab === 'profile' && 'Manage your display name, presence, and recovery contact.'}
                {activeTab === 'login' && 'Update passphrase, hardware passkeys, 2FA, and active devices.'}
                {activeTab === 'billing' && 'Switch plans, edit card methods, and export invoices directly in this panel.'}
                {activeTab === 'workspaces' && 'Edit workspace name, admin email, 50% / 10 GB storage split, or delete partitions.'}
                {activeTab === 'appearance' && t('Color theme, font, density, and motion for this browser.', 'Colour theme, font, density, and motion for this browser.')}
                {activeTab === 'language' && 'Instant backend language (English US / English UK), regional formatting, and time zone.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Settings"
              className="p-1.5 rounded-xl hover:bg-neutral-100 text-neutral-500 hover:text-black transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {feedbackMsg && (
            <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{feedbackMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="mx-6 mt-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-rose-800">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="p-6 space-y-6">
            {/* ============================================================== */}
            {/* VIEW 1: PROFILE                                                */}
            {/* ============================================================== */}
            {activeTab === 'profile' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-mono uppercase text-neutral-500 font-semibold mb-3">
                    Identity
                  </h4>
                  <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Mail className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#111111]">Primary email</span>
                            <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                              Primary
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-500">Your signed-in StealthRelay account identity.</div>
                        </div>
                      </div>
                      <input
                        id="settings-profile-primary-email"
                        type="email"
                        readOnly
                        value={userEmail}
                        className="bg-neutral-100 border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-neutral-600 max-w-xs w-full cursor-not-allowed"
                      />
                    </div>

                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <User className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-[#111111]">Display name</div>
                          <div className="text-[11px] text-neutral-500">Shown on your workspace documents and overview greeting.</div>
                        </div>
                      </div>
                      <input
                        id="settings-profile-displayname"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs w-full focus:outline-hidden focus:border-black"
                      />
                    </div>

                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Building2 className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-[#111111]">Job title</div>
                          <div className="text-[11px] text-neutral-500">Appears under your profile card.</div>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs w-full focus:outline-hidden focus:border-black"
                      />
                    </div>

                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="text-neutral-500 text-xs mt-0.5 font-bold">@</span>
                        <div>
                          <div className="text-xs font-semibold text-[#111111]">Backup / Recovery Email</div>
                          <div className="text-[11px] text-neutral-500">
                            Used for new-device OTP alerts &amp; 48h account recovery alongside your 12-Word Seed.
                          </div>
                        </div>
                      </div>
                      <input
                        id="settings-profile-recovery-email"
                        type="email"
                        placeholder="recovery@domain.com"
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs w-full focus:outline-hidden focus:border-black shrink-0"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-mono uppercase text-neutral-500 font-semibold mb-3">
                    Availability
                  </h4>
                  <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
                    <div className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Clock className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-[#111111]">Show my local time</div>
                          <div className="text-[11px] text-neutral-500">Helps collaborators across time zones pick a clean slot.</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowLocalTime(!showLocalTime)}
                        className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${showLocalTime ? 'bg-black' : 'bg-neutral-300'}`}
                      >
                        <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${showLocalTime ? 'translate-x-5' : ''}`} />
                      </button>
                    </div>

                    <div className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 mt-1 shrink-0" />
                        <div>
                          <div className="text-xs font-semibold text-[#111111]">Presence</div>
                          <div className="text-[11px] text-neutral-500">Active workspace indicator.</div>
                        </div>
                      </div>
                      <select
                        value={presence}
                        onChange={(e) => setPresence(e.target.value)}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs w-full focus:outline-hidden focus:border-black cursor-pointer"
                      >
                        <option value="Available">Available</option>
                        <option value="Busy">Busy</option>
                        <option value="Away">Away</option>
                        <option value="Do Not Disturb">Do Not Disturb</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    id="settings-save-profile-btn"
                    type="button"
                    disabled={savingProfile}
                    onClick={handleSaveProfile}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 2: LOGIN & SECURITY (Clean & Streamlined)                 */}
            {/* ============================================================== */}
            {activeTab === 'login' && (
              <div className="space-y-5">
                {/* 1. Passwordless Hard Status + Backup Email + SSO Policy */}
                <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#111111]">Passwordless Hard Authentication</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            No Password Stored
                          </span>
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          Sign in using Hardware Passkey / Biometrics + Backup Email OTP on new devices + 12-Word Seed for 48-hour lost-device recovery.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 1b. Backup Email (New device OTP & Recovery) */}
                  <form onSubmit={handleSaveBackupEmail} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#111111]">Backup Email (For New Device OTP &amp; 48h Recovery)</div>
                        <div className="text-[11px] text-neutral-500">Must be different from your primary login email ({userEmail}).</div>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="email"
                        required
                        value={backupEmail}
                        onChange={(e) => setBackupEmail(e.target.value)}
                        placeholder="backup-recovery@proton.me"
                        className="flex-1 bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111]"
                      />
                      <button
                        type="submit"
                        disabled={savingBackupEmail}
                        className="px-4 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {savingBackupEmail ? 'Saving...' : 'Save Backup Email'}
                      </button>
                    </div>
                  </form>

                  {/* 1c. SSO Privacy Control */}
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[#111111]">Google / GitHub SSO Sign-In</span>
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border ${
                          ssoAllowed ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}>
                          {ssoAllowed ? 'Allowed (Less Private)' : 'Disabled (Zero-Trace)'}
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-500 mt-0.5">
                        {ssoReason || (planTier === 'PRO' || planTier === 'ENTERPRISE'
                          ? 'Disabled by default on paid Pro/Elite plans. Hardware Passkey required.'
                          : 'Free accounts allow SSO with a privacy notice; paid teams enforce Passkey-only.')}
                      </div>
                    </div>
                    {planTier !== 'PRO' && planTier !== 'ENTERPRISE' && (
                      <button
                        type="button"
                        disabled={savingSsoPref}
                        onClick={() => void handleToggleSsoPreference(!ssoAllowed)}
                        className="px-3.5 py-1.5 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-50 text-xs font-semibold text-[#111111] transition cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {ssoAllowed ? 'Disable SSO' : 'Enable SSO'}
                      </button>
                    )}
                  </div>

                  {/* 2. Authenticator App (TOTP 2FA with QR Setup) */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Shield className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#111111]">Authenticator App (2FA)</span>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border ${
                              twoFactorAuth
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-neutral-100 text-neutral-600 border-[#EBEBEB]'
                            }`}>
                              {twoFactorAuth ? 'Active' : 'Not configured'}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            Scan a QR code with Google Authenticator, Authy, or 1Password to require a 6-digit code at sign-in.
                          </div>
                        </div>
                      </div>
                      {twoFactorAuth ? (
                        <button
                          id="settings-2fa-disable-btn"
                          type="button"
                          onClick={handleDisable2FA}
                          className="px-3.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 transition cursor-pointer shrink-0"
                        >
                          Disable
                        </button>
                      ) : (
                        <button
                          id="settings-2fa-setup-btn"
                          type="button"
                          onClick={() => (totpSetup ? setTotpSetup(null) : handleStart2FASetup())}
                          className="px-3.5 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold transition cursor-pointer shrink-0"
                        >
                          {totpSetup ? 'Cancel' : 'Set up 2FA'}
                        </button>
                      )}
                    </div>

                    {totpSetup && !twoFactorAuth && (
                      <form onSubmit={handleVerifyEnable2FA} className="p-4 rounded-2xl bg-white border border-[#EBEBEB] flex flex-col sm:flex-row items-center gap-4">
                        <div className="p-2.5 bg-white border border-[#EBEBEB] rounded-xl shrink-0">
                          <QRCodeSVG value={totpSetup.otpauthUrl} size={112} level="M" />
                        </div>
                        <div className="flex-1 space-y-2.5 text-xs w-full">
                          <div className="font-semibold text-[#111111]">1. Scan QR code with your Authenticator App</div>
                          <div className="text-[11px] text-neutral-500">
                            Manual setup key:{' '}
                            <code className="px-1.5 py-0.5 bg-neutral-100 rounded font-mono text-[10px] select-all text-[#111111]">
                              {totpSetup.secret}
                            </code>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <input
                              id="settings-2fa-code-input"
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              required
                              placeholder="6-digit code"
                              value={totpCode}
                              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              className="w-40 border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs font-mono text-center text-[#111111]"
                            />
                            <button
                              id="settings-2fa-verify-btn"
                              type="submit"
                              disabled={verifyingTotp || totpCode.length !== 6}
                              className="px-4 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {verifyingTotp ? 'Verifying...' : 'Verify & Enable'}
                            </button>
                          </div>
                        </div>
                      </form>
                    )}
                  </div>

                  {/* 2b. 12-Word Seed */}
                  <div className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Key className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#111111]">12-Word Seed</span>
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border ${
                                hasRecoveryMnemonic
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {hasRecoveryMnemonic ? 'Configured' : 'Not configured'}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            Emergency 12-word recovery seed + Backup Email OTP + 48-hour wait if all passkey devices are lost. Without 2 passkeys, Backup Email, or 12-Word Seed, accounts stay locked.
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleGenerateDashboardMnemonic(12)}
                          className="px-3 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-[11px] font-semibold transition cursor-pointer"
                        >
                          Generate 12-Word Seed
                        </button>
                      </div>
                    </div>

                    {generatedMnemonic && (
                      <div className="p-4 rounded-2xl bg-neutral-50 border border-[#EBEBEB] space-y-3">
                        <div className="text-[11px] font-semibold text-[#111111]">
                          Write down this 12-Word Seed offline — shown once and hashed before saving:
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                          {generatedMnemonic.split(' ').map((w, idx) => (
                            <div key={idx} className="bg-white border border-[#EBEBEB] rounded-lg px-2 py-1 text-[11px] font-mono">
                              <span className="text-neutral-400 mr-1">{idx + 1}.</span>
                              <span className="font-semibold text-[#111111]">{w}</span>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(generatedMnemonic);
                              showNotice('12-Word Seed copied to clipboard.');
                            }}
                            className="px-3 py-1.5 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-100 text-xs font-semibold text-[#111111] cursor-pointer"
                          >
                            Copy 12 Words
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setGeneratedMnemonic('')}
                              className="px-3 py-1.5 rounded-xl text-xs font-medium text-neutral-500 hover:text-black cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingMnemonic}
                              onClick={() => void handleSaveDashboardMnemonic()}
                              className="px-4 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {savingMnemonic ? 'Saving...' : 'Confirm & Save 12-Word Seed'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 3. Passkeys & Device Management (FIDO2 / WebAuthn) */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <Laptop className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#111111]">Device Management &amp; Passkeys</span>
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border ${
                              passkeys.length >= 2
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}>
                              {passkeys.length} Active {passkeys.length < 2 ? '(Add 2nd Key Recommended)' : ''}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            {passkeys.length === 0
                              ? 'Add your Laptop / Phone Passkey or YubiKey for Passwordless Hard login.'
                              : 'Manage enrolled Touch ID, Face ID, Phone, and Hardware Security Keys.'}
                          </div>
                        </div>
                      </div>
                      <button
                        id="settings-add-passkey-btn"
                        type="button"
                        onClick={() => setShowPasskeyForm((v) => !v)}
                        className="px-3.5 py-1.5 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-50 text-xs font-semibold text-[#111111] transition cursor-pointer shrink-0"
                      >
                        {showPasskeyForm ? 'Close' : 'Add Passkey / Device'}
                      </button>
                    </div>

                    {showPasskeyForm && (
                      <form onSubmit={handleAddPasskey} className="p-3.5 rounded-2xl bg-white border border-[#EBEBEB] space-y-2.5">
                        <p className="text-[11px] text-neutral-500">
                          Name this device (e.g. MacBook Pro, iPhone 16, or YubiKey 5C), then verify Touch ID / Face ID / USB key.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            id="settings-passkey-label-input"
                            type="text"
                            required
                            value={newPasskeyLabel}
                            onChange={(e) => setNewPasskeyLabel(e.target.value)}
                            placeholder="e.g. MacBook Pro or iPhone 16 or YubiKey 5C"
                            className="flex-1 bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111]"
                          />
                          <button
                            id="settings-passkey-register-submit"
                            type="submit"
                            disabled={registeringPasskey}
                            className="px-4 py-1.5 rounded-xl bg-black text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {registeringPasskey ? 'Waiting for Key...' : 'Add Passkey'}
                          </button>
                        </div>
                      </form>
                    )}

                    {passkeys.length > 0 && (
                      <div className="border border-[#EBEBEB] rounded-xl bg-white overflow-hidden divide-y divide-[#EBEBEB]">
                        <div className="grid grid-cols-12 px-3 py-2 bg-neutral-50 text-[10px] font-mono uppercase text-neutral-500 font-semibold">
                          <div className="col-span-5">Device Name</div>
                          <div className="col-span-3">Added</div>
                          <div className="col-span-3">Last Used</div>
                          <div className="col-span-1 text-right">Action</div>
                        </div>
                        {passkeys.map((pk) => (
                          <div key={pk.id} className="grid grid-cols-12 items-center px-3 py-2.5 text-xs">
                            <div className="col-span-5 pr-2 min-w-0">
                              <div className="font-semibold text-[#111111] truncate">{pk.deviceName || pk.label}</div>
                              <div className="font-mono text-[10px] text-neutral-400 truncate">{pk.credentialId}</div>
                            </div>
                            <div className="col-span-3 text-[11px] text-neutral-600">
                              {pk.createdAt ? formatDate(pk.createdAt) : 'Today'}
                            </div>
                            <div className="col-span-3 text-[11px] text-neutral-600">
                              {pk.lastUsedAt ? formatDate(pk.lastUsedAt) : 'Active'}
                            </div>
                            <div className="col-span-1 text-right">
                              <button
                                type="button"
                                onClick={() => handleRemovePasskey(pk.id)}
                                className="text-rose-600 hover:underline text-[11px] font-semibold cursor-pointer"
                              >
                                Revoke
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Streamlined Auto-Lock & Active Devices */}
                <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Clock className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-[#111111]">Inactivity Auto-Lock</div>
                        <div className="text-[11px] text-neutral-500">Automatically lock your workspace after a period of inactivity.</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={autoLockMinutes}
                        onChange={(e) => {
                          const mins = Number(e.target.value);
                          setAutoLockMinutes(mins);
                          saveSovereignLockSettings({
                            autoLockEnabled: mins > 0,
                            inactivityMinutes: mins > 0 ? mins : 10,
                          });
                          showNotice(mins > 0 ? `Auto-lock set to ${mins} minutes.` : 'Inactivity auto-lock turned off.');
                        }}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] cursor-pointer"
                      >
                        <option value={0}>Off</option>
                        <option value={5}>5 minutes</option>
                        <option value={10}>10 minutes</option>
                        <option value={30}>30 minutes</option>
                        <option value={60}>1 hour</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void triggerGlobalSovereignLock('manual', true)}
                        className="px-3 py-1.5 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-50 text-xs font-semibold text-[#111111] cursor-pointer"
                      >
                        Lock Now
                      </button>
                    </div>
                  </div>

                  <div id="settings-session-unlock-pin-box" className="p-4 space-y-2.5 bg-white">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-start gap-3">
                        <Lock className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-[#111111]">Session Unlock PIN / Passphrase</span>
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-semibold border ${
                                hasCustomLockPin
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              {hasCustomLockPin ? 'Custom PIN Configured' : 'Default Fallback (0000 / 1234)'}
                            </span>
                          </div>
                          <div className="text-[11px] text-neutral-500 mt-0.5">
                            Used to unlock your workspace when clicking <strong>Lock Session</strong> or after inactivity timeout.
                          </div>
                        </div>
                      </div>
                      {hasCustomLockPin && (
                        <button
                          type="button"
                          onClick={() => {
                            clearCustomSovereignLockPassphrase();
                            setHasCustomLockPin(false);
                            showNotice('Session Unlock PIN reset to fallback default (0000 / 1234).');
                          }}
                          className="px-3 py-1 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] hover:bg-neutral-100 text-[11px] font-semibold text-neutral-700 cursor-pointer shrink-0"
                        >
                          Reset to Default
                        </button>
                      )}
                    </div>

                    <form onSubmit={handleSaveCustomLockPin} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        id="settings-custom-lock-pin-input"
                        type="password"
                        minLength={4}
                        value={customLockPinInput}
                        onChange={(e) => setCustomLockPinInput(e.target.value)}
                        placeholder={
                          hasCustomLockPin
                            ? 'Enter new Unlock PIN / Passphrase (min 4 chars)'
                            : 'Set custom Unlock PIN / Passphrase (min 4 chars)'
                        }
                        className="flex-1 bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] focus:outline-hidden focus:border-black"
                      />
                      <button
                        id="settings-save-lock-pin-btn"
                        type="submit"
                        disabled={savingCustomLockPin || customLockPinInput.trim().length < 4}
                        className="px-4 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {savingCustomLockPin ? 'Saving...' : hasCustomLockPin ? 'Update Unlock PIN' : 'Save Unlock PIN'}
                      </button>
                    </form>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="text-[10px] font-mono uppercase text-neutral-400 font-semibold">
                      Active Sessions ({sessions.length})
                    </div>
                    {sessions.map((sess) => (
                      <div key={sess.id} className="p-3 bg-white border border-[#EBEBEB] rounded-xl flex items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <Laptop className="w-4 h-4 text-neutral-500 mt-0.5 shrink-0" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[#111111]">{sess.device}</span>
                              {sess.isCurrent && (
                                <span className="text-[10px] font-mono bg-neutral-200 text-neutral-800 px-2 py-0.5 rounded-full font-semibold">
                                  This device
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-neutral-500">
                              {sess.location} · {sess.time}
                            </div>
                          </div>
                        </div>
                        {!sess.isCurrent && (
                          <button
                            type="button"
                            onClick={() => handleSignOutSession(sess.id)}
                            className="text-xs font-medium text-neutral-600 hover:text-rose-600 cursor-pointer"
                          >
                            Sign out
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 3: BILLING & INLINE PAYMENT METHOD CONTROL                */}
            {/* ============================================================== */}
            {activeTab === 'billing' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-mono uppercase text-neutral-500 font-semibold">
                        Workspace Plans (All StealthRelay Products Included)
                      </h4>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold border ${
                        stripeMode === 'LIVE'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-neutral-100 text-neutral-600 border-neutral-200'
                      }`}>
                        Stripe {stripeMode}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500">
                      Combined Vault storage pooled per workspace · Status: <strong>{billingStatus}</strong>
                      {nextPaymentDate ? ` · Next renewal: ${formatDate(nextPaymentDate)}` : ' · Free Tier (No renewal charge)'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] text-[11px] font-semibold">
                      <span className="text-neutral-500">Plan Seats:</span>
                      <button
                        type="button"
                        onClick={() => setBillingSeatsCount((c) => Math.max(1, c - 1))}
                        className="w-5 h-5 rounded bg-white border border-[#EBEBEB] font-bold text-[#111111] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="font-mono font-bold text-[#111111] px-1">{billingSeatsCount}</span>
                      <button
                        type="button"
                        onClick={() => setBillingSeatsCount((c) => Math.min(50, c + 1))}
                        className="w-5 h-5 rounded bg-white border border-[#EBEBEB] font-bold text-[#111111] cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="inline-flex items-center p-1 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setBillingCycle('yearly')}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                          billingCycle === 'yearly' ? 'bg-black text-white' : 'text-neutral-600'
                        }`}
                      >
                        Yearly (Save 20%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingCycle('monthly')}
                        className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                          billingCycle === 'monthly' ? 'bg-black text-white' : 'text-neutral-600'
                        }`}
                      >
                        Monthly
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {PLAN_CATALOG.map((tier) => {
                    const isCurrent = planTier === tier.id;
                    const isDowngrade = isDowngradePlan(planTier, tier.id);
                    const scaledTier = computeScaledTierLimits(tier.id === 'ENTERPRISE' ? 'ELITE' : tier.id, billingSeatsCount);
                    const seatsForTier = clampPlanSeats(tier.id === 'ENTERPRISE' ? 'ELITE' : tier.id, billingSeatsCount);
                    const canAddSeats = isCurrent && tier.id !== 'FREE' && seatsForTier > currentPlanSeats;
                    const price = billingCycle === 'yearly' ? tier.yearlyPrice : tier.monthlyPrice;
                    const totalForTier = billingCycle === 'yearly' ? scaledTier.yearlyMonthlyUsd : scaledTier.monthlyUsd;
                    const storageForTierLabel =
                      scaledTier.storageGb >= 1024 ? `${Number((scaledTier.storageGb / 1024).toFixed(1))} TB` : `${scaledTier.storageGb} GB`;
                    const isDisabled = savingBilling || isDowngrade || (isCurrent && !canAddSeats);

                    return (
                      <div
                        key={tier.id}
                        className={`p-4 rounded-2xl border flex flex-col justify-between transition-all ${
                          isCurrent
                            ? 'bg-[#FAFAFA] border-black shadow-xs'
                            : isDowngrade
                            ? 'bg-neutral-50 border-[#EBEBEB] opacity-65'
                            : 'bg-white border-[#EBEBEB]'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs font-bold text-[#111111]">
                            <span>{tier.name}</span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[9px] uppercase">
                                Active ({currentPlanSeats}S)
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-neutral-500 mt-1">
                            {scaledTier.maxWorkspaces} WS · {scaledTier.maxTotalUsers} users max ({scaledTier.maxUsersPerWorkspace}/ws) · {storageForTierLabel}
                          </div>
                          <div className="mt-2.5 text-xl font-bold text-[#111111]">
                            ${price}{' '}
                            <span className="text-[11px] font-normal text-neutral-500">
                              {price === 0 ? 'forever' : '/ seat / mo'}
                            </span>
                          </div>
                          {tier.id !== 'FREE' && seatsForTier > 1 && (
                            <div className="text-[10px] font-mono text-emerald-700 mt-0.5">
                              {seatsForTier} Seats = ${totalForTier}/mo ({scaledTier.maxWorkspaces} WS)
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5 mt-3">
                          <button
                            type="button"
                            disabled={isDisabled}
                            onClick={() => handleSwitchPlanInline(tier.id)}
                            className={`w-full py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed ${
                              isDowngrade
                                ? 'bg-neutral-100 text-neutral-400 border border-neutral-200'
                                : isCurrent && !canAddSeats
                                ? 'bg-neutral-200 text-black'
                                : 'bg-black text-white hover:bg-neutral-800'
                            }`}
                          >
                            {isDowngrade
                              ? 'Downgrade Disabled'
                              : canAddSeats
                              ? `Upgrade to ${seatsForTier} Seats (${scaledTier.maxWorkspaces} WS)`
                              : isCurrent
                              ? 'Current plan'
                              : `Upgrade to ${tier.name}`}
                          </button>

                          {!isDowngrade && tier.id !== 'FREE' && (!isCurrent || canAddSeats) && (
                            <a
                              href={`/checkout?plan=${tier.id === 'ENTERPRISE' ? 'ELITE' : tier.id}&billing=${billingCycle}&seats=${seatsForTier}&workspaces=${scaledTier.maxWorkspaces}`}
                              className="block w-full text-center text-[10px] font-semibold text-neutral-500 hover:text-black underline"
                            >
                              Or pay via Stripe Checkout / Coupon →
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Inline Billing & Payment Method Control Box */}
                <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#111111]">Company / Organization Name</div>
                      <div className="text-[11px] text-neutral-500">Appears on downloadable PDF/HTML receipts &amp; invoices.</div>
                    </div>
                    <div className="flex items-center gap-2 max-w-xs w-full">
                      <input
                        id="settings-billing-company-input"
                        type="text"
                        placeholder={activeWorkspace?.name || `${defaultDisplayName} Organization`}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        onBlur={() => handleSaveBillingPrefs()}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] w-full focus:outline-hidden focus:border-black"
                      />
                    </div>
                  </div>

                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#111111]">Billing email</div>
                      <div className="text-[11px] text-neutral-500">Where receipts and payment notices are sent.</div>
                    </div>
                    <div className="flex items-center gap-2 max-w-xs w-full">
                      <input
                        id="settings-billing-email-input"
                        type="email"
                        value={billingEmail}
                        onChange={(e) => setBillingEmail(e.target.value)}
                        onBlur={() => handleSaveBillingPrefs()}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] w-full focus:outline-hidden focus:border-black"
                      />
                    </div>
                  </div>

                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#111111]">Email invoices</div>
                      <div className="text-[11px] text-neutral-500">Send a PDF receipt copy after each billing cycle.</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveBillingPrefs(!emailInvoices)}
                      className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${emailInvoices ? 'bg-black' : 'bg-neutral-300'}`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${emailInvoices ? 'translate-x-5' : ''}`} />
                    </button>
                  </div>

                  <div className="p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#111111]">Payment method</div>
                        <div className="text-[11px] text-neutral-500">
                          {paymentMethods.length > 0
                            ? `Default: ${paymentMethods[0].brand} ending in ${paymentMethods[0].last4} (Exp ${paymentMethods[0].expMonth}/${paymentMethods[0].expYear})`
                            : 'Control cards and subscription billing right here inside this panel.'}
                        </div>
                      </div>
                      <button
                        id="settings-manage-payment-inline-btn"
                        type="button"
                        onClick={() => setShowPaymentPanel((v) => !v)}
                        className="px-3.5 py-1.5 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-50 text-xs font-semibold text-[#111111] transition cursor-pointer flex items-center gap-1"
                      >
                        <span>{showPaymentPanel ? 'Hide Billing Panel' : 'Manage Payment Method'}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showPaymentPanel ? 'rotate-180' : ''}`} />
                      </button>
                    </div>

                    {/* Expanded Inline Payment Panel (Zero page redirects!) */}
                    {showPaymentPanel && (
                      <div className="bg-white border border-[#EBEBEB] rounded-2xl p-4 space-y-4">
                        {paymentMethods.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-[10px] font-mono uppercase text-neutral-400 font-semibold">Saved Payment Cards</div>
                            {paymentMethods.map((pm) => (
                              <div key={pm.id} className="p-3 rounded-xl bg-[#FAFAFA] border border-[#EBEBEB] flex items-center justify-between gap-3 text-xs">
                                <div className="flex items-center gap-2.5">
                                  <CreditCard className="w-4 h-4 text-neutral-600 shrink-0" />
                                  <div>
                                    <div className="font-semibold text-[#111111]">
                                      {pm.brand} •••• {pm.last4}
                                      {pm.isDefault && (
                                        <span className="ml-2 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[9px]">
                                          DEFAULT
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-neutral-500">
                                      {pm.holderName} · Exp {pm.expMonth}/{pm.expYear}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await fetch('/api/billing/manage', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ action: 'remove_card', cardId: pm.id }),
                                    });
                                    await fetchAllSettingsData();
                                    showNotice('Card removed.');
                                  }}
                                  className="text-neutral-400 hover:text-rose-600 text-[11px] font-semibold cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <form onSubmit={handleSaveCardInline} className="space-y-3">
                          <div className="text-[10px] font-mono uppercase text-neutral-400 font-semibold">
                            Add / Update Card Details (Stored Tokenized Metadata Only)
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <input
                              id="inline-card-holder"
                              type="text"
                              required
                              placeholder="Cardholder Name"
                              value={cardHolder}
                              onChange={(e) => setCardHolder(e.target.value)}
                              className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-[#111111] focus:outline-hidden focus:border-black"
                            />
                            <select
                              value={cardBrand}
                              onChange={(e) => setCardBrand(e.target.value)}
                              className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-[#111111] focus:outline-hidden focus:border-black"
                            >
                              <option value="Visa">Visa</option>
                              <option value="Mastercard">Mastercard</option>
                              <option value="Amex">American Express</option>
                            </select>
                            <input
                              id="inline-card-last4"
                              type="text"
                              required
                              maxLength={19}
                              placeholder="Last 4 digits (e.g. 4242)"
                              value={cardLast4}
                              onChange={(e) => setCardLast4(e.target.value)}
                              className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-[#111111] font-mono focus:outline-hidden focus:border-black"
                            />
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                type="text"
                                required
                                maxLength={2}
                                placeholder="MM"
                                value={cardExpMonth}
                                onChange={(e) => setCardExpMonth(e.target.value)}
                                className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-2.5 py-2 text-[#111111] font-mono text-center"
                              />
                              <input
                                type="text"
                                required
                                maxLength={4}
                                placeholder="YYYY"
                                value={cardExpYear}
                                onChange={(e) => setCardExpYear(e.target.value)}
                                className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-2.5 py-2 text-[#111111] font-mono text-center"
                              />
                              <input
                                type="text"
                                placeholder="ZIP"
                                value={cardPostal}
                                onChange={(e) => setCardPostal(e.target.value)}
                                className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-2.5 py-2 text-[#111111] font-mono"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            {planTier !== 'FREE' && (
                              <button
                                type="button"
                                onClick={handleToggleCancelSub}
                                disabled={savingBilling}
                                className={`text-xs font-semibold underline cursor-pointer ${
                                  billingStatus === 'CANCELLED' ? 'text-emerald-700' : 'text-rose-600'
                                }`}
                              >
                                {billingStatus === 'CANCELLED' ? 'Resume Subscription' : 'Cancel Subscription'}
                              </button>
                            )}
                            <button
                              id="inline-save-card-btn"
                              type="submit"
                              disabled={savingBilling}
                              className="ml-auto px-4 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {savingBilling ? 'Saving...' : 'Save Payment Card'}
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
                  </div>
                </div>

                {/* Billing History Table (Real Subscription & Invoice Ledger) */}
                <div>
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <div>
                      <h4 className="text-xs font-mono uppercase text-neutral-500 font-semibold">
                        Billing history &amp; Invoices ({invoices.length})
                      </h4>
                      <p className="text-[10px] text-neutral-400">
                        Active Key Mode: <strong>Stripe {stripeMode}</strong> · Plan limits &amp; renewal receipts synced live
                      </p>
                    </div>
                    {selectedInvoices.length > 0 && (
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-mono text-neutral-600 bg-neutral-100 px-2 py-0.5 rounded-lg">
                          {selectedInvoices.length} selected
                        </span>
                        <button
                          type="button"
                          onClick={handleExportSelectedCsv}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EBEBEB] bg-white text-[11px] font-semibold text-[#111111] hover:bg-neutral-50 cursor-pointer"
                        >
                          <Download className="w-3 h-3" />
                          Download CSV
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#EBEBEB] rounded-2xl overflow-hidden divide-y divide-[#EBEBEB]">
                    {invoices.map((inv) => {
                      const statusStyle =
                        inv.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : inv.status === 'CANCELLED'
                          ? 'bg-neutral-100 text-neutral-600 border-neutral-200'
                          : inv.status === 'PROBLEM' || inv.status === 'UNPAID'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-neutral-100 text-neutral-700 border-neutral-200';
                      return (
                        <div
                          key={inv.id}
                          className={`p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition ${
                            selectedInvoices.includes(inv.id) ? 'bg-neutral-50' : 'hover:bg-[#FAFAFA]'
                          }`}
                        >
                          <div className="flex items-start sm:items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={selectedInvoices.includes(inv.id)}
                              onChange={() => toggleInvoice(inv.id)}
                              className="mt-0.5 sm:mt-0 rounded border-[#EBEBEB] text-black focus:ring-0 cursor-pointer"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-[#111111]">{inv.invoiceNumber}</span>
                                <span className="font-mono text-[10px] bg-neutral-100 px-2 py-0.5 rounded text-neutral-800 font-semibold">
                                  {inv.tierName}
                                </span>
                                <span className="font-mono font-bold text-[#111111]">
                                  ${Number(inv.amountUsd || 0).toFixed(2)}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-bold ${statusStyle}`}>
                                  {inv.status}
                                </span>
                              </div>
                              <div className="text-[11px] text-neutral-500 mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5">
                                <span>{inv.companyName}</span>
                                <span>•</span>
                                <span>{inv.renewalStatus}</span>
                                <span>•</span>
                                <span>Renewed: {formatDate(inv.renewalDate)}</span>
                                {inv.nextRenewalDate && (
                                  <>
                                    <span>•</span>
                                    <span>Next renewal: {formatDate(inv.nextRenewalDate)}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewInvoice(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EBEBEB] bg-white hover:bg-neutral-50 text-[11px] font-semibold text-[#111111] cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Invoice</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadHtmlInvoice(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EBEBEB] bg-white hover:bg-neutral-50 text-[11px] font-semibold text-[#111111] cursor-pointer"
                              title="Download printable invoice"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={sendingInvoiceId === inv.id}
                              onClick={() => handleEmailInvoice(inv)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black hover:bg-neutral-800 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                              title={`Email invoice to ${billingEmail || userEmail}`}
                            >
                              <Mail className="w-3 h-3" />
                              <span>{sendingInvoiceId === inv.id ? 'Sending...' : 'Email'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Printable Branded Invoice Preview Modal */}
                {previewInvoice && (
                  <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-lg w-full border border-[#EBEBEB] shadow-2xl p-6 space-y-4 text-xs text-[#111111]">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="text-[10px] font-mono uppercase text-neutral-400">StealthRelay Official Invoice</div>
                          <h4 className="text-base font-bold text-[#111111] mt-0.5">{previewInvoice.invoiceNumber}</h4>
                          <p className="text-[11px] text-neutral-500">
                            Issued: {formatDate(previewInvoice.invoiceDate)} · Stripe {previewInvoice.stripeMode}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewInvoice(null)}
                          className="p-1.5 rounded-lg text-neutral-400 hover:text-black cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-[#EBEBEB] grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-[10px] font-mono uppercase text-neutral-400">Billed To</div>
                          <div className="font-semibold text-[#111111] mt-0.5">{previewInvoice.companyName}</div>
                          <div className="text-[11px] text-neutral-500">{previewInvoice.billingEmail}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] font-mono uppercase text-neutral-400">Payment Status</div>
                          <div className="font-bold text-[#111111] mt-0.5">{previewInvoice.status}</div>
                          <div className="text-[11px] text-neutral-500">{previewInvoice.renewalStatus}</div>
                        </div>
                      </div>

                      <div className="border border-[#EBEBEB] rounded-2xl overflow-hidden">
                        <div className="px-4 py-2.5 bg-neutral-50 border-b border-[#EBEBEB] flex justify-between font-semibold">
                          <span>StealthRelay {previewInvoice.tierName} ({previewInvoice.billingCycle})</span>
                          <span>${Number(previewInvoice.amountUsd || 0).toFixed(2)} USD</span>
                        </div>
                        <div className="p-4 space-y-1.5 text-[11px] text-neutral-600">
                          <div>Capacity: {previewInvoice.storageGb >= 1024 ? `${previewInvoice.storageGb / 1024} TB` : `${previewInvoice.storageGb} GB`} Vault · Up to {previewInvoice.usersLimit} users / ws</div>
                          <div>Date of Renewal: {formatDate(previewInvoice.renewalDate)}</div>
                          <div>Next Renewal Date: {previewInvoice.nextRenewalDate ? formatDate(previewInvoice.nextRenewalDate) : 'Free Tier (No renewal charge)'}</div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleEmailInvoice(previewInvoice)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#EBEBEB] bg-white hover:bg-neutral-50 font-semibold cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadHtmlInvoice(previewInvoice)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Invoice</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 4: APPEARANCE (Actually transforms UI Theme/Font/Density)*/}
            {/* ============================================================== */}
            {activeTab === 'appearance' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-mono uppercase text-neutral-500 font-semibold mb-3">
                    {t('Color theme', 'Colour theme')}
                  </h4>
                  <p className="text-[11px] text-neutral-500 mb-3">
                    Applies immediately to this browser and your workspace enclave session.
                  </p>

                  <div className="grid grid-cols-3 gap-3.5">
                    <button
                      id="appearance-theme-light"
                      type="button"
                      onClick={() => handleAppearanceChange({ theme: 'light' })}
                      className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${colorTheme === 'light' ? 'border-black bg-neutral-50 shadow-xs' : 'border-[#EBEBEB] bg-white'}`}
                    >
                      <div className="h-16 rounded-xl bg-white border border-[#EBEBEB] p-2 flex flex-col justify-between mb-2">
                        <div className="w-10 h-2 bg-neutral-200 rounded" />
                        <div className="space-y-1">
                          <div className="w-16 h-1.5 bg-neutral-200 rounded" />
                          <div className="w-12 h-1.5 bg-neutral-200 rounded" />
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-[#111111]">☀ Light</div>
                    </button>

                    <button
                      id="appearance-theme-dark"
                      type="button"
                      onClick={() => handleAppearanceChange({ theme: 'dark' })}
                      className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${colorTheme === 'dark' ? 'border-black bg-neutral-50 shadow-xs' : 'border-[#EBEBEB] bg-white'}`}
                    >
                      <div className="h-16 rounded-xl bg-neutral-900 border border-neutral-800 p-2 flex flex-col justify-between mb-2">
                        <div className="w-10 h-2 bg-neutral-700 rounded" />
                        <div className="space-y-1">
                          <div className="w-16 h-1.5 bg-neutral-700 rounded" />
                          <div className="w-12 h-1.5 bg-neutral-700 rounded" />
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-[#111111]">🌙 Dark</div>
                    </button>

                    <button
                      id="appearance-theme-system"
                      type="button"
                      onClick={() => handleAppearanceChange({ theme: 'system' })}
                      className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${colorTheme === 'system' ? 'border-black bg-neutral-50 shadow-xs' : 'border-[#EBEBEB] bg-white'}`}
                    >
                      <div className="h-16 rounded-xl bg-neutral-100 border border-[#EBEBEB] p-2 flex gap-1 mb-2">
                        <div className="w-1/2 bg-white rounded-lg p-1.5 flex flex-col justify-between">
                          <div className="w-6 h-1.5 bg-neutral-200 rounded" />
                          <div className="w-8 h-1 bg-neutral-200 rounded" />
                        </div>
                        <div className="w-1/2 bg-neutral-900 rounded-lg p-1.5 flex flex-col justify-between">
                          <div className="w-6 h-1.5 bg-neutral-700 rounded" />
                          <div className="w-8 h-1 bg-neutral-700 rounded" />
                        </div>
                      </div>
                      <div className="text-xs font-semibold text-[#111111]">💻 System</div>
                    </button>
                  </div>
                </div>

                <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#111111]">Interface font</div>
                      <div className="text-[11px] text-neutral-500">Menus, labels, and workspace typography.</div>
                    </div>
                    <select
                      id="appearance-font-select"
                      value={interfaceFont}
                      onChange={(e) => handleAppearanceChange({ font: e.target.value })}
                      className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs focus:outline-hidden focus:border-black cursor-pointer"
                    >
                      <option value="System">System default</option>
                      <option value="Inter">Inter font</option>
                      <option value="Mono">Monospace</option>
                    </select>
                  </div>

                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#111111]">Interface density</div>
                      <div className="text-[11px] text-neutral-500">Row spacing across sidebars and lists.</div>
                    </div>
                    <div className="flex items-center gap-1 bg-white border border-[#EBEBEB] p-1 rounded-xl">
                      <button
                        id="appearance-density-comfortable"
                        type="button"
                        onClick={() => handleAppearanceChange({ density: 'Comfortable' })}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${interfaceDensity === 'Comfortable' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'}`}
                      >
                        Comfortable
                      </button>
                      <button
                        id="appearance-density-compact"
                        type="button"
                        onClick={() => handleAppearanceChange({ density: 'Compact' })}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${interfaceDensity === 'Compact' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'}`}
                      >
                        Compact
                      </button>
                    </div>
                  </div>

                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#111111]">Reduce motion</div>
                      <div className="text-[11px] text-neutral-500">Disable smooth transitions and animations.</div>
                    </div>
                    <button
                      id="appearance-reduce-motion-toggle"
                      type="button"
                      onClick={() => handleAppearanceChange({ motion: !reduceMotion })}
                      className={`w-11 h-6 flex items-center rounded-full p-1 transition-colors cursor-pointer ${reduceMotion ? 'bg-black' : 'bg-neutral-300'}`}
                    >
                      <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${reduceMotion ? 'translate-x-5' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 5: LANGUAGE & REGION (English US / English UK)            */}
            {/* ============================================================== */}
            {activeTab === 'language' && (
              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-mono uppercase text-neutral-500 font-semibold mb-3">
                    Language &amp; region preferences
                  </h4>
                  <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl divide-y divide-[#EBEBEB]">
                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#111111]">Language</div>
                        <div className="text-[11px] text-neutral-500">
                          Switches all backend interface copy &amp; date formatting instantaneously.
                        </div>
                      </div>
                      <select
                        id="settings-language-select"
                        value={locale}
                        onChange={(e) => {
                          const next = e.target.value as AppLocale;
                          setLocale(next);
                          showNotice(
                            next === 'en-GB'
                              ? 'Language switched to English (UK) across workspace.'
                              : 'Language switched to English (US) across workspace.'
                          );
                        }}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs w-full focus:outline-hidden focus:border-black cursor-pointer"
                      >
                        <option value="en-US">English (US)</option>
                        <option value="en-GB">English (UK)</option>
                      </select>
                    </div>

                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#111111]">Region format</div>
                        <div className="text-[11px] text-neutral-500">
                          Preview: <span className="font-mono text-[#111111]">{formatDate(new Date('2026-11-23T12:00:00Z'))}</span>
                        </div>
                      </div>
                      <select
                        value={regionFormat}
                        onChange={(e) => {
                          setRegionFormat(e.target.value);
                          showNotice(`Region format updated to ${e.target.value}.`);
                        }}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs w-full focus:outline-hidden focus:border-black cursor-pointer"
                      >
                        <option value="United States">United States (MM/DD/YYYY · USD $)</option>
                        <option value="United Kingdom">United Kingdom (DD/MM/YYYY · GBP £)</option>
                      </select>
                    </div>

                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#111111]">Time zone</div>
                        <div className="text-[11px] text-neutral-500">Used for scheduling and workspace timestamps.</div>
                      </div>
                      <select
                        value={timeZone}
                        onChange={(e) => {
                          setTimeZone(e.target.value);
                          showNotice(`Time zone set to ${e.target.value}.`);
                        }}
                        className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-xs text-[#111111] max-w-xs w-full focus:outline-hidden focus:border-black cursor-pointer"
                      >
                        <option value="Pacific (GMT-08:00)">Pacific (GMT-08:00)</option>
                        <option value="Eastern (GMT-05:00)">Eastern (GMT-05:00)</option>
                        <option value="London (GMT+00:00)">London (GMT+00:00)</option>
                        <option value="UTC (GMT+00:00)">UTC (GMT+00:00)</option>
                        <option value="Central European (GMT+01:00)">Central European (GMT+01:00)</option>
                      </select>
                    </div>

                    <div className="p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#111111]">Start the week on</div>
                        <div className="text-[11px] text-neutral-500">Calendar and bookings week orientation.</div>
                      </div>
                      <div className="flex items-center gap-1 bg-white border border-[#EBEBEB] p-1 rounded-xl">
                        <button
                          type="button"
                          onClick={() => {
                            setStartWeekOn('Sunday');
                            showNotice('Calendar week now starts on Sunday.');
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${startWeekOn === 'Sunday' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'}`}
                        >
                          Sunday
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStartWeekOn('Monday');
                            showNotice('Calendar week now starts on Monday.');
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${startWeekOn === 'Monday' ? 'bg-black text-white' : 'text-neutral-600 hover:text-black'}`}
                        >
                          Monday
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* VIEW 6: WORKSPACES MANAGEMENT & STORAGE DISTRIBUTION           */}
            {/* ============================================================== */}
            {activeTab === 'workspaces' && (
              <div className="space-y-6">
                {/* Plan Pool Distribution & Limit Rules Card */}
                <div className="p-4 bg-[#FAFAFA] rounded-2xl border border-[#EBEBEB] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-[#111111]" />
                      <span className="text-xs font-bold text-[#111111]">
                        {planTier} ({wsMeta.seats} {wsMeta.seats === 1 ? 'Seat' : 'Seats'}) · {wsMeta.totalCapacityGb >= 1024 ? `${Number((wsMeta.totalCapacityGb / 1024).toFixed(1))} TB` : `${wsMeta.totalCapacityGb} GB`} · {wsMeta.ownedWorkspacesCount}/{wsMeta.maxWorkspaces} Workspaces · {wsMeta.distinctUsersCount}/{wsMeta.maxTotalUsers} Users ({wsMeta.maxUsersPerWorkspace}/WS)
                      </span>
                    </div>
                    {wsMeta.totalCapacityGb > 2 && wsMeta.ownedWorkspacesCount < wsMeta.maxWorkspaces ? (
                      <button
                        id="settings-create-workspace-toggle-btn"
                        type="button"
                        onClick={() => setShowCreateWsForm((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{showCreateWsForm ? 'Close' : 'Create Secondary Workspace'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveTab('billing')}
                        className="text-[11px] font-mono text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-1 rounded-xl cursor-pointer font-semibold"
                      >
                        {wsMeta.totalCapacityGb <= 2
                          ? 'Free Plan (1 WS max) · Upgrade to Create More'
                          : `Plan Limit Reached (${wsMeta.ownedWorkspacesCount}/${wsMeta.maxWorkspaces}) · Upgrade`}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-500 leading-relaxed">
                    Policy: Primary workspace retains at least <strong>50% ({wsMeta.minPrimaryGb} GB)</strong> of plan storage. Secondary workspaces require at least <strong>10 GB</strong> each. Remaining distributable capacity: <strong>{wsMeta.remainingDistributableGb} GB</strong>.
                  </p>
                </div>

                {/* Inline Create Workspace Form */}
                {showCreateWsForm && (
                  <form onSubmit={handleCreateWorkspaceInline} className="bg-white border border-[#EBEBEB] rounded-2xl p-4 space-y-3 shadow-xs">
                    <div className="text-xs font-bold text-[#111111]">Provision New Isolated Workspace</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Workspace Name</label>
                        <input
                          id="settings-new-ws-name"
                          type="text"
                          required
                          placeholder="e.g. Client Matter Alpha"
                          value={newWsName}
                          onChange={(e) => setNewWsName(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-[#111111]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Workspace Admin Email</label>
                        <input
                          id="settings-new-ws-admin"
                          type="email"
                          required
                          value={newWsAdminEmail}
                          onChange={(e) => setNewWsAdminEmail(e.target.value)}
                          className="w-full bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-[#111111]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                          Storage GB (10–{wsMeta.remainingDistributableGb} GB)
                        </label>
                        <input
                          id="settings-new-ws-gb"
                          type="number"
                          required
                          min={10}
                          max={Math.max(10, wsMeta.remainingDistributableGb)}
                          value={newWsStorageGb}
                          onChange={(e) => setNewWsStorageGb(Number(e.target.value))}
                          className="w-full bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-2 text-[#111111] font-mono"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowCreateWsForm(false)}
                        className="px-3 py-1.5 text-xs text-neutral-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        id="settings-new-ws-submit"
                        type="submit"
                        disabled={creatingWs}
                        className="px-4 py-1.5 rounded-xl bg-black text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {creatingWs ? 'Creating...' : 'Create Workspace'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Multi-Workspace Users Overview Directory */}
                {multiWorkspaceUsers.length > 0 && (
                  <div className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-2xl p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-mono uppercase text-neutral-500 font-semibold">
                        Users &amp; Multi-Workspace Memberships ({multiWorkspaceUsers.length})
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {multiWorkspaceUsers.map((u) => (
                        <div
                          key={u.email}
                          className="bg-white border border-[#EBEBEB] rounded-xl px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-[#111111] truncate">{u.email}</span>
                            <span className="font-mono text-[10px] text-neutral-500">
                              {formatBytesShort(u.totalUsedBytes)}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {u.workspaces.map((w) => (
                              <span
                                key={`${u.email}-${w.id}`}
                                className="px-2 py-0.5 rounded-lg bg-[#FAFAFA] border border-[#EBEBEB] text-[10px] font-mono text-neutral-700"
                              >
                                {w.name} ({w.role})
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Configured Workspaces List with Inline Settings + Invitations + Members/RBAC + Danger Zone */}
                <div className="space-y-3">
                  <div className="text-xs font-mono uppercase tracking-wider text-neutral-400 px-1">
                    Configured Workspaces ({workspacesList.length})
                  </div>

                  <div className="space-y-3">
                    {workspacesList.map((ws, idx) => {
                      const isDefault = idx === 0;
                      const isActive = ws.id === activeWorkspace?.id;
                      const isExpanded = expandedWsId === ws.id;
                      const storageGb = Number(ws.storage_allocation_gb ?? 2);
                      const usedBytes = Number(ws.used_bytes) || 0;
                      const wsMaxUsers = Number(ws.owner_max_users || wsMeta.maxUsersPerWorkspace || 1);
                      const membersArr = Array.isArray(ws.members) ? ws.members : [];
                      const pendingArr = Array.isArray(ws.pending_invites) ? ws.pending_invites : [];
                      const isWsAdmin = ws.role === 'owner' || ws.role === 'admin' || String(ws.admin_email || '').toLowerCase() === userEmail;
                      const canInviteMore = isWsAdmin && membersArr.length < wsMaxUsers;
                      const canDeleteWorkspace = (workspacesList.length === 1 && isWsAdmin) || (!isDefault && ws.role === 'owner');
                      const inviteInput = wsInviteInputs[ws.id] || { email: '', role: 'member' };

                      const edit = wsEditState[ws.id] || {
                        name: ws.name,
                        adminEmail: ws.admin_email || ws.owner_id || userEmail,
                        storageGb,
                        blockSso: Number(ws.block_sso || 0) === 1,
                      };

                      return (
                        <div key={ws.id} className="bg-white border border-[#EBEBEB] rounded-2xl overflow-hidden shadow-2xs">
                          {/* Card Header */}
                          <div
                            onClick={() => setExpandedWsId(isExpanded ? null : ws.id)}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-[#FAFAFA] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                                  isDefault
                                    ? 'bg-black text-white'
                                    : 'bg-neutral-100 text-neutral-800 border border-neutral-200'
                                }`}
                              >
                                {ws.name.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-xs text-[#111111] truncate">{ws.name}</span>
                                  {isDefault && (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-neutral-100 text-neutral-800 border border-neutral-200">
                                      Primary Creator{wsMeta.totalCapacityGb > 2 ? ' (≥50% Pool)' : ''}
                                    </span>
                                  )}
                                  {isActive && (
                                    <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      Active Now
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-neutral-500 flex items-center gap-2 mt-0.5 flex-wrap">
                                  <span>Admin: {ws.admin_email || ws.owner_id || userEmail}</span>
                                  <span>•</span>
                                  <span>{membersArr.length} / {wsMaxUsers} users</span>
                                  <span>•</span>
                                  <span className="font-mono text-[#111111]">
                                    {formatBytesShort(usedBytes)} used / {storageGb >= 1024 ? `${(storageGb / 1024).toFixed(0)} TB` : `${storageGb} GB`}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] font-mono px-2.5 py-1 rounded-xl bg-neutral-50 border border-[#EBEBEB] text-neutral-700">
                                {isExpanded ? 'Close Settings' : 'Edit & Invite'}
                              </span>
                            </div>
                          </div>

                          {/* Expanded Workspace Settings + User Invitation + Members RBAC + Danger Zone */}
                          {isExpanded && (
                            <div className="p-4 pt-3 border-t border-[#EBEBEB] bg-[#FAFAFA] space-y-5">
                              {/* Editable Settings Row */}
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Workspace Name</label>
                                  <input
                                    type="text"
                                    value={edit.name}
                                    onChange={(e) =>
                                      setWsEditState((prev) => ({
                                        ...prev,
                                        [ws.id]: { ...edit, name: e.target.value },
                                      }))
                                    }
                                    className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-[#111111]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">Workspace Admin Email</label>
                                  <input
                                    type="email"
                                    value={edit.adminEmail}
                                    onChange={(e) =>
                                      setWsEditState((prev) => ({
                                        ...prev,
                                        [ws.id]: { ...edit, adminEmail: e.target.value },
                                      }))
                                    }
                                    className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-[#111111]"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                    Storage Allocation (GB){isDefault ? ` [Min ${wsMeta.minPrimaryGb}]` : ' [Min 10 GB]'}
                                  </label>
                                  <input
                                    type="number"
                                    disabled={wsMeta.totalCapacityGb <= 2}
                                    min={isDefault ? wsMeta.minPrimaryGb : 10}
                                    max={wsMeta.totalCapacityGb}
                                    value={edit.storageGb}
                                    onChange={(e) =>
                                      setWsEditState((prev) => ({
                                        ...prev,
                                        [ws.id]: { ...edit, storageGb: Number(e.target.value) },
                                      }))
                                    }
                                    className="w-full bg-white border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-[#111111] font-mono disabled:opacity-50"
                                  />
                                </div>
                              </div>

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                                <label className="flex items-center gap-2 text-xs text-[#111111] cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(edit.blockSso)}
                                    onChange={(e) =>
                                      setWsEditState((prev) => ({
                                        ...prev,
                                        [ws.id]: { ...edit, blockSso: e.target.checked },
                                      }))
                                    }
                                    className="rounded border-neutral-300"
                                  />
                                  <span className="font-medium">Block Google / GitHub SSO for entire workspace (Passkey-only team policy)</span>
                                </label>
                                <button
                                  type="button"
                                  disabled={savingWsId === ws.id}
                                  onClick={() => handleSaveWorkspaceSettings(ws.id)}
                                  className="px-4 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {savingWsId === ws.id ? 'Saving...' : 'Save Workspace Settings'}
                                </button>
                              </div>

                              {/* User Invitation & Seat Control */}
                              <div className="p-3.5 rounded-2xl bg-white border border-[#EBEBEB] space-y-3">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-neutral-500 font-semibold">
                                    <UserPlus className="w-3.5 h-3.5" />
                                    <span>Invite User to Workspace ({membersArr.length}/{wsMaxUsers} Seats Used)</span>
                                  </div>
                                  {!canInviteMore && (
                                    <button
                                      type="button"
                                      onClick={() => setActiveTab('billing')}
                                      className="text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer"
                                    >
                                      Seat Limit Reached · Upgrade Plan
                                    </button>
                                  )}
                                </div>

                                {canInviteMore ? (
                                  <form
                                    onSubmit={(e) => handleInviteToWorkspaceInline(ws.id, e)}
                                    className="flex flex-col sm:flex-row gap-2 text-xs"
                                  >
                                    <input
                                      type="email"
                                      required
                                      placeholder="teammate@company.com"
                                      value={inviteInput.email}
                                      onChange={(e) =>
                                        setWsInviteInputs((prev) => ({
                                          ...prev,
                                          [ws.id]: { ...inviteInput, email: e.target.value },
                                        }))
                                      }
                                      className="flex-1 bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-[#111111]"
                                    />
                                    <select
                                      value={inviteInput.role}
                                      onChange={(e) =>
                                        setWsInviteInputs((prev) => ({
                                          ...prev,
                                          [ws.id]: { ...inviteInput, role: e.target.value as 'member' | 'admin' },
                                        }))
                                      }
                                      className="bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-3 py-1.5 text-[#111111]"
                                    >
                                      <option value="member">Member</option>
                                      <option value="admin">Admin</option>
                                    </select>
                                    <button
                                      type="submit"
                                      disabled={invitingWsId === ws.id}
                                      className="px-3.5 py-1.5 rounded-xl bg-black hover:bg-neutral-800 text-white font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      {invitingWsId === ws.id ? 'Inviting...' : 'Invite User'}
                                    </button>
                                  </form>
                                ) : (
                                  <p className="text-[11px] text-neutral-500">
                                    Your {ws.owner_tier_name || planTier} plan allows {wsMaxUsers} {wsMaxUsers === 1 ? 'user' : 'users'} per workspace. Upgrade to Starter (5 users), Pro (10 users), or Enterprise (30 users) to invite more collaborators.
                                  </p>
                                )}

                                {pendingArr.length > 0 && (
                                  <div className="space-y-1 pt-1">
                                    <div className="text-[10px] font-mono uppercase text-neutral-400">Pending Invitations</div>
                                    {pendingArr.map((inv: any) => (
                                      <div key={inv.id} className="flex items-center justify-between text-[11px] bg-[#FAFAFA] px-2.5 py-1.5 rounded-lg border border-[#EBEBEB]">
                                        <span>
                                          <strong>{inv.email}</strong> · {inv.role}
                                        </span>
                                        {isWsAdmin && (
                                          <button
                                            type="button"
                                            onClick={() => handleRevokeInviteInline(ws.id, inv.id)}
                                            className="text-neutral-500 hover:text-rose-600 font-semibold cursor-pointer"
                                          >
                                            Revoke
                                          </button>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* RBAC Users & Actual Consumption in this Workspace */}
                              <div className="space-y-2">
                                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-neutral-500 font-semibold">
                                  <Users className="w-3.5 h-3.5" />
                                  <span>Workspace Members &amp; Actual Consumption</span>
                                </div>
                                <div className="bg-white border border-[#EBEBEB] rounded-xl divide-y divide-[#EBEBEB]">
                                  {membersArr.map((m: any) => (
                                    <div key={m.id || m.user_id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className="font-semibold text-[#111111] truncate">{m.user_id}</span>
                                        <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-700 font-mono text-[10px] uppercase shrink-0">
                                          {m.role}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-3 shrink-0">
                                        <span className="font-mono text-[11px] text-neutral-600">
                                          {formatBytesShort(m.used_bytes || 0)} consumed
                                        </span>
                                        {isWsAdmin && m.role !== 'owner' && (
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveMemberInline(ws.id, m.user_id)}
                                            className="text-[11px] font-semibold text-neutral-400 hover:text-rose-600 cursor-pointer"
                                          >
                                            Remove
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Danger Zone */}
                              <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/40 space-y-2">
                                <div className="text-xs font-bold text-rose-800">
                                  Danger Zone — Irreversible and destructive actions
                                </div>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                  <div className="text-[11px] text-rose-700">
                                    <strong>Delete this workspace:</strong>{' '}
                                    {workspacesList.length === 1
                                      ? 'You only have one workspace. Deleting it will permanently wipe all files, keys, aliases, and data with zero recovery, and automatically create a fresh empty workspace.'
                                      : isDefault
                                      ? 'Delete secondary workspaces first before resetting and deleting your primary workspace.'
                                      : 'Once you delete a workspace, there is no going back.'}
                                  </div>
                                  <button
                                    id={`settings-delete-ws-${ws.id}`}
                                    type="button"
                                    disabled={!canDeleteWorkspace}
                                    onClick={() => {
                                      setDeleteTargetWorkspace({
                                        id: ws.id,
                                        name: ws.name,
                                        isOnlyWorkspace: workspacesList.length === 1,
                                      });
                                      setDeleteConfirmText('');
                                      setDeleteConfirmChecked(false);
                                      setDeleteError(null);
                                    }}
                                    className="px-3.5 py-1.5 rounded-xl border border-rose-300 bg-rose-600 hover:bg-rose-700 disabled:bg-neutral-200 disabled:border-neutral-300 disabled:text-neutral-500 text-white text-xs font-semibold transition shrink-0 cursor-pointer disabled:cursor-not-allowed"
                                  >
                                    Delete this workspace
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Typed Deletion Modal */}
                {deleteTargetWorkspace && (
                  <div className="fixed inset-0 z-60 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-md w-full border border-neutral-200 shadow-2xl p-6 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                          <AlertTriangle className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-neutral-900">
                            {deleteTargetWorkspace.isOnlyWorkspace
                              ? 'Delete Workspace & Create Empty Workspace'
                              : 'Delete this workspace'}
                          </h4>
                          <p className="text-xs text-neutral-500">Once you delete a workspace, there is no going back.</p>
                        </div>
                      </div>

                      <div className="text-xs text-neutral-600 bg-neutral-50 p-3.5 rounded-2xl border border-neutral-200 space-y-2">
                        {deleteTargetWorkspace.isOnlyWorkspace ? (
                          <p className="text-rose-700 font-medium">
                            All existing files, vault secrets, notes, contacts, meetings, and records inside <strong>{deleteTargetWorkspace.name}</strong> will be permanently erased and unrecoverable. A brand-new empty workspace with zero files will be created automatically.
                          </p>
                        ) : (
                          <p>This will erase all data inside <strong>{deleteTargetWorkspace.name}</strong> and return its storage back to your primary workspace.</p>
                        )}
                        <p>
                          Type <strong className="text-neutral-900">{deleteTargetWorkspace.name}</strong> below to confirm:
                        </p>
                      </div>

                      <form onSubmit={handleDeleteWorkspace} className="space-y-3">
                        <input
                          type="text"
                          value={deleteConfirmText}
                          onChange={(e) => setDeleteConfirmText(e.target.value)}
                          placeholder={deleteTargetWorkspace.name}
                          autoFocus
                          className="w-full bg-white border border-neutral-300 rounded-xl px-3 py-2 text-xs text-neutral-900 focus:outline-hidden focus:border-rose-600"
                        />
                        {deleteTargetWorkspace.isOnlyWorkspace && (
                          <label className="flex items-start gap-2 text-[11px] text-neutral-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={deleteConfirmChecked}
                              onChange={(e) => setDeleteConfirmChecked(e.target.checked)}
                              className="mt-0.5 rounded border-neutral-300 text-rose-600"
                            />
                            <span>
                              I understand all files and encrypted records will be permanently deleted with no recovery, and a new empty workspace will be created.
                            </span>
                          </label>
                        )}
                        {deleteError && <p className="text-[11px] text-rose-600 font-medium">{deleteError}</p>}
                        <div className="flex items-center justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTargetWorkspace(null);
                              setDeleteConfirmText('');
                              setDeleteConfirmChecked(false);
                              setDeleteError(null);
                            }}
                            disabled={isDeletingWs}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-neutral-600 hover:bg-neutral-100 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={
                              isDeletingWs ||
                              deleteConfirmText.trim().toLowerCase() !== deleteTargetWorkspace.name.trim().toLowerCase() ||
                              (Boolean(deleteTargetWorkspace.isOnlyWorkspace) && !deleteConfirmChecked)
                            }
                            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition disabled:opacity-50 cursor-pointer shadow-xs"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {isDeletingWs
                                ? 'Deleting...'
                                : deleteTargetWorkspace.isOnlyWorkspace
                                ? 'Delete & Create Empty Workspace'
                                : 'Permanently Delete'}
                            </span>
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
