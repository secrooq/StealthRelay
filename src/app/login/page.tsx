'use client';

import React, { useState, useEffect, Suspense } from 'react';
import {
  Fingerprint,
  Mail,
  Key,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  ArrowRight,
  Check,
  Lock,
  ArrowLeft,
} from 'lucide-react';
import { signIn, signOut, useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

import TurnstileWidget from '@/components/TurnstileWidget';
import { StealthMark } from '@/components/StealthMark';
import { readCheckoutIntent, saveCheckoutIntent } from '@/lib/checkoutIntent';
import { clearSovereignLockdownStateOnFreshLogin } from '@/lib/sovereignSessionLock';

type LoginStep = 1 | 2 | 3;
type RecoveryMethod = 'seed' | 'otp';

function PasswordlessLoginContainer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session, status, update } = useSession();

  const getSafeCallback = (url: string | null): string => {
    if (!url || url === '/') return '/overview';
    try {
      if (url.startsWith('/') && !url.startsWith('//')) {
        return url;
      }
      const parsed = new URL(url);
      if (typeof window !== 'undefined' && parsed.origin === window.location.origin) {
        return parsed.pathname + parsed.search;
      }
    } catch {}
    return '/overview';
  };

  const callbackUrl = getSafeCallback(searchParams.get('callbackUrl'));
  const twoFactorPending = Boolean((session?.user as any)?.twoFactorPending);
  const sessionEmail = String(session?.user?.email || '').trim().toLowerCase();

  const [step, setStep] = useState<LoginStep>(searchParams.get('step') === '2fa' ? 2 : 1);
  const [recoveryMethod, setRecoveryMethod] = useState<RecoveryMethod>('seed');

  const [email, setEmail] = useState(searchParams.get('email') || '');
  const [isLoading, setIsLoading] = useState(false);

  const initialErr = searchParams.get('error');
  const [error, setError] = useState(
    initialErr === 'ADMIN_PORTAL_REQUIRED'
      ? 'Restricted Portal: SuperAdmin & Administrator accounts cannot sign in on the User Login link (/login). Use your custom Admin Gateway URL.'
      : initialErr === 'SSO_BLOCKED'
      ? searchParams.get('reason') || 'Google / GitHub SSO is disabled for your plan or workspace. Sign in with Hardware Passkey.'
      : ''
  );
  const [adminPortalWarning, setAdminPortalWarning] = useState(initialErr === 'ADMIN_PORTAL_REQUIRED');
  const [noPasskeysYet, setNoPasskeysYet] = useState(false);
  const [accountNotFound, setAccountNotFound] = useState(false);
  const [ssoAllowed, setSsoAllowed] = useState(initialErr !== 'SSO_BLOCKED');
  const [ssoReason, setSsoReason] = useState(
    searchParams.get('reason') || 'Free accounts only — Starter, Pro & Enterprise default SSO OFF'
  );

  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState(
    process.env.NODE_ENV === 'development' ? '1x00000000000000000000AA-dev-pass' : ''
  );

  // Step 2 & New-Device Backup OTP
  const [pendingCredentialId, setPendingCredentialId] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [newDeviceOtpRequired, setNewDeviceOtpRequired] = useState(false);
  const [deviceOtp, setDeviceOtp] = useState('');

  // Step 3: 12-Word Seed (All Devices Lost -> 48h Hold -> Replace Passkeys) or Email OTP
  const [seedPhrase, setSeedPhrase] = useState('');
  const [hardReqId, setHardReqId] = useState('');
  const [hardStage, setHardStage] = useState<'seed' | 'backup_otp' | 'hold_wait'>('seed');
  const [hardBackupOtp, setHardBackupOtp] = useState('');
  const [hardUnlockAt, setHardUnlockAt] = useState('');
  const [hardHint, setHardHint] = useState('');

  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const [brandLogoUrl, setBrandLogoUrl] = useState<string>('/logo.png');
  const [brandTitle, setBrandTitle] = useState<string>('StealthRelay');

  // Scrub any legacy ?plan=... or ?mode=register from URL bar so no plan leaks in URL/history
  useEffect(() => {
    const legacyPlan = searchParams.get('plan');
    const legacyMode = searchParams.get('mode');
    if (legacyPlan || legacyMode === 'register') {
      const billingParam = searchParams.get('billing') === 'monthly' ? 'monthly' : 'yearly';
      const workspacesParam = Number(searchParams.get('workspaces') || '1') || 1;
      void saveCheckoutIntent({
        plan: legacyPlan || undefined,
        billing: billingParam,
        workspaces: workspacesParam,
        callbackUrl: legacyPlan ? '/checkout' : undefined,
      }).then(() => {
        if (legacyMode === 'register') {
          router.replace('/register');
        } else if (typeof window !== 'undefined') {
          window.history.replaceState(null, '', '/login');
        }
      });
    }
  }, [searchParams, router]);

  useEffect(() => {
    fetch('/api/cms/public')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.settings?.logo_url) setBrandLogoUrl(String(data.settings.logo_url));
        if (data?.settings?.site_title) setBrandTitle(String(data.settings.site_title));
      })
      .catch(() => {});
  }, []);

  const navigatePostLogin = async () => {
    try {
      clearSovereignLockdownStateOnFreshLogin();
    } catch {}
    const intent = await readCheckoutIntent();
    if (intent?.plan && intent.plan !== 'FREE') {
      window.location.href = '/checkout';
      return;
    }
    window.location.href = callbackUrl || intent?.callbackUrl || '/overview';
  };

  useEffect(() => {
    if (status === 'authenticated') {
      if (twoFactorPending) {
        if (sessionEmail && !email) setEmail(sessionEmail);
        if (step === 1) setStep(2);
        return;
      }
      void (async () => {
        const intent = await readCheckoutIntent();
        if (intent?.plan && intent.plan !== 'FREE') {
          router.replace('/checkout');
        } else {
          router.replace(callbackUrl || intent?.callbackUrl || '/overview');
        }
      })();
    }
  }, [status, twoFactorPending, sessionEmail, email, step, router, callbackUrl]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const effectiveEmail = (email || sessionEmail).trim().toLowerCase();

  const inspectUserPolicy = async (
    candidateEmail: string
  ): Promise<{ blockedAdmin: boolean; missingPasskey: boolean; notFound: boolean }> => {
    const clean = candidateEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      return { blockedAdmin: false, missingPasskey: false, notFound: false };
    }
    try {
      const res = await fetch('/api/auth/pre-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.isAdminAccount) {
          setAdminPortalWarning(true);
          setNoPasskeysYet(false);
          setAccountNotFound(false);
          setSsoAllowed(false);
          setError(
            data.warning ||
              'Restricted Portal: SuperAdmin & Administrator accounts cannot sign in on /login.'
          );
          return { blockedAdmin: true, missingPasskey: false, notFound: false };
        }
        const notFound = data?.exists === false;
        const missingPasskey = Boolean(data?.exists) && Number(data?.passkeyCount ?? 0) === 0;
        setAdminPortalWarning(false);
        setNoPasskeysYet(missingPasskey);
        setAccountNotFound(notFound);
        setSsoAllowed(Boolean(data?.ssoAllowed));
        if (data?.ssoReason) setSsoReason(String(data.ssoReason));
        return { blockedAdmin: false, missingPasskey, notFound };
      }
    } catch {}
    return { blockedAdmin: false, missingPasskey: false, notFound: false };
  };

  // STEP 1: 1-Step Known Device Passkey Sign-In (or Email OTP fallback if 0 passkeys enrolled yet)
  const handlePasskeyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveEmail) {
      setError('Enter your account email address.');
      return;
    }
    const policy = await inspectUserPolicy(effectiveEmail);
    if (policy.blockedAdmin) return;

    if (policy.notFound) {
      setError('No account found for this email yet. Click "Create Passwordless Account" below to sign up.');
      return;
    }

    if (!newDeviceOtpRequired && !turnstileToken) {
      setError('Complete the Turnstile check before continuing.');
      return;
    }

    // Account exists (e.g. created by Admin or pre-passkey) with 0 passkeys enrolled:
    // skip WebAuthn QR prompt and immediately dispatch a 6-digit Email OTP.
    if (policy.missingPasskey && !pendingCredentialId) {
      setIsLoading(true);
      setError('');
      try {
        const res = await fetch('/api/auth/otp/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: effectiveEmail, turnstileToken, purpose: 'recovery_login' }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to send Email OTP.');
        setOtpSent(true);
        setCountdown(60);
        setStep(3);
        setRecoveryMethod('otp');
      } catch (err: any) {
        setError(err.message || 'Could not dispatch Email OTP.');
        setTurnstileResetKey((k) => k + 1);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      let credId = pendingCredentialId;
      if (!credId) {
        if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
          throw new Error('Passkeys are not supported in this browser.');
        }
        const challenge = crypto.getRandomValues(new Uint8Array(32));
        const asserted = (await navigator.credentials.get({
          publicKey: {
            challenge,
            timeout: 60000,
            userVerification: 'preferred',
            rpId: window.location.hostname,
          },
        })) as PublicKeyCredential | null;
        if (!asserted?.id) throw new Error('Passkey verification did not complete.');
        credId = asserted.id;
      }

      const res = await signIn('credentials', {
        email: effectiveEmail,
        password: credId,
        credential_id: credId,
        passkey_mode: 'login',
        device_otp: newDeviceOtpRequired ? deviceOtp.trim() : '',
        action: 'passkey',
        turnstile_token: turnstileToken || '1x00000000000000000000AA-dev-pass',
        redirect: false,
      });

      if (res?.error) {
        if (String(res.error).includes('NEW_DEVICE_OTP_REQUIRED')) {
          setPendingCredentialId(credId);
          setNewDeviceOtpRequired(true);
          setIsLoading(false);
          setError('New device detected. Enter the 6-digit OTP sent to your Backup Email (old devices notified).');
          return;
        }
        if (String(res.error).includes('INVALID_DEVICE_OTP')) {
          setIsLoading(false);
          setError('Invalid Backup Email OTP for this new device. Check your code and retry.');
          return;
        }
        if (String(res.error).includes('2FA_REQUIRED')) {
          setPendingCredentialId(credId);
          setStep(2);
          setIsLoading(false);
          return;
        }
        throw new Error(res.error || 'Passkey sign-in failed.');
      }

      await navigatePostLogin();
    } catch (err: any) {
      setError(err.message || 'Passkey sign-in failed.');
      setTurnstileResetKey((k) => k + 1);
      setIsLoading(false);
    }
  };

  // STEP 2: 2FA Authenticator PIN
  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = totpCode.replace(/\s+/g, '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Enter the 6-digit PIN from your Authenticator App.');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      if (status === 'authenticated' && twoFactorPending) {
        const res = await fetch('/api/auth/2fa/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: cleanCode }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Invalid 2FA code.');
        await update({ twoFactorVerified: true });
        await navigatePostLogin();
        return;
      }

      const res = await signIn('credentials', {
        email: effectiveEmail,
        password: pendingCredentialId,
        credential_id: pendingCredentialId,
        passkey_mode: 'login',
        totp_code: cleanCode,
        device_otp: deviceOtp.trim(),
        action: 'passkey',
        turnstile_token: turnstileToken || '1x00000000000000000000AA-dev-pass',
        redirect: false,
      });
      if (res?.error) throw new Error(res.error || '2FA verification failed.');
      await navigatePostLogin();
    } catch (err: any) {
      setError(err.message || '2FA verification failed.');
      setIsLoading(false);
    }
  };

  // STEP 3A: All-Device Recovery (12-Word Seed -> Backup Email OTP -> 48h Wait -> Replace Passkeys)
  const handleStartHardRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveEmail) {
      setError('Enter your account email.');
      return;
    }
    const words = seedPhrase.trim().toLowerCase().replace(/\s+/g, ' ').split(' ').filter(Boolean);
    if (words.length !== 12 && words.length !== 24) {
      setError('Enter your 12-word recovery seed.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/recover-hard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start_recovery',
          email: effectiveEmail,
          mnemonic: words.join(' '),
          turnstileToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTurnstileResetKey((k) => k + 1);
        throw new Error(data.error || '12-word seed check failed.');
      }
      setHardReqId(data.requestId);
      setHardUnlockAt(data.unlockAt);
      setHardStage('backup_otp');
      setHardHint(`6-digit OTP sent to ${data.backupTargetMasked || 'your Backup Email'} (all old devices notified).`);
    } catch (err: any) {
      setError(err.message || 'Recovery failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyHardBackupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/recover-hard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_backup_otp',
          requestId: hardReqId,
          otp: hardBackupOtp.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Backup Email OTP failed.');
      setHardUnlockAt(data.unlockAt);
      setHardStage('hold_wait');
      setHardHint(data.message || '48-hour recovery hold active.');
    } catch (err: any) {
      setError(err.message || 'Invalid OTP.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompleteHardRecovery = async () => {
    setIsLoading(true);
    setError('');
    try {
      if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
        throw new Error('Passkeys are not supported in this browser.');
      }
      const created = (await navigator.credentials.create({
        publicKey: {
          challenge: crypto.getRandomValues(new Uint8Array(32)),
          rp: { name: 'StealthRelay', id: window.location.hostname },
          user: {
            id: new TextEncoder().encode(`${effectiveEmail}:${Date.now()}`),
            name: effectiveEmail,
            displayName: effectiveEmail.split('@')[0],
          },
          pubKeyCredParams: [
            { alg: -7, type: 'public-key' },
            { alg: -257, type: 'public-key' },
          ],
          authenticatorSelection: { userVerification: 'preferred', residentKey: 'preferred' },
          timeout: 60000,
          attestation: 'none',
        },
      })) as PublicKeyCredential | null;
      if (!created?.id) throw new Error('New Passkey enrollment cancelled.');

      const res = await fetch('/api/auth/recover-hard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'complete_recovery',
          requestId: hardReqId,
          credentialId: created.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recovery hold still active.');

      const authRes = await signIn('credentials', {
        email: data.email || effectiveEmail,
        password: data.loginBridgeToken,
        action: 'register_complete',
        redirect: false,
      });
      if (authRes?.error) throw new Error(authRes.error);
      await navigatePostLogin();
    } catch (err: any) {
      setError(err.message || 'Could not finalize replacement passkey.');
      setIsLoading(false);
    }
  };

  // STEP 3B: Email OTP Fallback
  const handleSendOtp = async () => {
    if (!effectiveEmail) {
      setError('Enter your account email.');
      return;
    }
    const { blockedAdmin } = await inspectUserPolicy(effectiveEmail);
    if (blockedAdmin) return;
    if (!turnstileToken) {
      setError('Complete the Turnstile check below first.');
      return;
    }
    setOtpLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: effectiveEmail, turnstileToken, purpose: 'recovery_login' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send Email OTP.');
      setOtpSent(true);
      setCountdown(60);
    } catch (err: any) {
      setError(err.message || 'Could not dispatch OTP.');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveEmail || !otpCode.trim()) {
      setError('Enter your email and 6-digit OTP.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await signIn('credentials', {
        email: effectiveEmail,
        password: otpCode.trim(),
        action: 'otp_login',
        turnstile_token: turnstileToken || '1x00000000000000000000AA-dev-pass',
        redirect: false,
      });
      if (res?.error) throw new Error(res.error || 'OTP rejected.');
      await navigatePostLogin();
    } catch (err: any) {
      setError(err.message || 'OTP verification failed.');
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[440px] mx-auto">
      <div className="flex flex-col items-center mb-5 text-center">
        <Link href="/" className="inline-flex items-center gap-2.5 mb-3">
          {brandLogoUrl &&
          brandLogoUrl !== '/logo.png' &&
          brandLogoUrl !== '/logo.svg' &&
          brandLogoUrl !== '/mark.svg' &&
          brandLogoUrl !== '/icon.svg' &&
          brandLogoUrl !== '/icon-192.png' ? (
            <img src={brandLogoUrl} alt={brandTitle} className="h-9 w-auto max-w-[200px] object-contain" />
          ) : (
            <>
              <StealthMark className="w-7 h-7 text-[#111111]" />
              <span className="font-sans text-xl font-extrabold tracking-tight text-[#111111]">{brandTitle}</span>
            </>
          )}
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
          {step === 2 ? 'Two-Factor Check' : step === 3 ? 'Account Recovery' : 'Sign In with Passkey'}
        </h1>
        <p className="text-xs text-[#6B7280] mt-1 max-w-[350px]">
          {step === 2
            ? 'Enter your 6-digit Authenticator PIN to finish.'
            : step === 3
            ? 'All devices lost? Use your 12-Word Seed + Backup Email OTP + 48h hold, or request Email OTP.'
            : '1-Step Passwordless Sign In — Touch ID, Face ID, Windows Hello, or Hardware Key.'}
        </p>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7 shadow-[0_1px_3px_0_rgba(0,0,0,0.05),0_10px_25px_-5px_rgba(0,0,0,0.03)]">
        {/* 3-Step Indicator Bar */}
        <div className="grid grid-cols-3 gap-1.5 mb-5 p-1 bg-[#F3F4F6] rounded-xl border border-[#E5E7EB]/60 text-[10px] font-mono">
          {[
            { num: 1 as LoginStep, label: '1. Identity' },
            { num: 2 as LoginStep, label: '2. 2FA Check' },
            { num: 3 as LoginStep, label: '3. Recovery' },
          ].map((item) => (
            <div
              key={item.num}
              className={`py-1.5 px-2 rounded-lg text-center font-semibold transition ${
                step === item.num
                  ? 'bg-white text-[#111111] shadow-xs'
                  : step > item.num
                  ? 'text-emerald-700'
                  : 'text-[#6B7280]'
              }`}
            >
              {item.label}
            </div>
          ))}
        </div>

        {/* STEP 1: KNOWN DEVICE PASSKEY + CONDITIONAL FREE-ONLY SSO */}
        {step === 1 && (
          <>
            <form onSubmit={handlePasskeyLogin} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">Account Email</label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (adminPortalWarning || noPasskeysYet || accountNotFound) {
                        setAdminPortalWarning(false);
                        setNoPasskeysYet(false);
                        setAccountNotFound(false);
                        setError('');
                      }
                    }}
                    onBlur={() => {
                      if (email.trim()) void inspectUserPolicy(email);
                    }}
                    placeholder="abc@example.com"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D1D5DB] focus:border-[#111111] focus:ring-1 focus:ring-[#111111] rounded-lg text-xs sm:text-sm text-[#111111] placeholder:text-[#9CA3AF] outline-none"
                    disabled={isLoading}
                    autoFocus
                  />
                  <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="p-3 bg-emerald-50/70 border border-emerald-200/60 rounded-xl text-left flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-[11px] text-emerald-900 leading-snug">
                  <span className="font-bold">Passwordless Hard (FIDO2 / WebAuthn)</span>
                  <p className="text-emerald-700 mt-0.5">
                    Known device signs in immediately. New devices require Backup Email OTP + alert old devices.
                  </p>
                </div>
              </div>

              {noPasskeysYet && !adminPortalWarning && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-left flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div className="text-[11px] text-blue-900 leading-snug">
                    <span className="font-bold">No Passkey Enrolled Yet</span>
                    <p className="text-blue-700 mt-0.5">
                      Click below to sign in with a 6-digit Email OTP first, then add your device Passkey inside Security Settings.
                    </p>
                  </div>
                </div>
              )}

              {newDeviceOtpRequired && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
                  <label className="block text-[11px] font-bold text-blue-900">
                    New Device Detected — Backup Email OTP (6 Digits)
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={deviceOtp}
                    onChange={(e) => setDeviceOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full px-3 py-2 bg-white border border-blue-300 rounded-lg font-mono text-center text-base font-bold tracking-[0.25em] outline-none"
                  />
                </div>
              )}

              {!newDeviceOtpRequired && (
                <TurnstileWidget key="login-step1" onVerify={setTurnstileToken} resetKey={turnstileResetKey} />
              )}

              {error && (
                <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-lg text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                  <div className="flex-1 leading-snug">{error}</div>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || adminPortalWarning}
                className="w-full py-2.5 px-4 bg-[#111111] hover:bg-[#222222] text-white font-medium text-xs sm:text-sm rounded-lg shadow-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Authenticating...</span>
                  </>
                ) : (
                  <>
                    <Fingerprint className="w-4 h-4 text-emerald-400" />
                    <span>
                      {newDeviceOtpRequired
                        ? 'Verify Device OTP & Enter'
                        : noPasskeysYet
                        ? 'Continue with Email OTP'
                        : 'Sign In with Passkey'}
                    </span>
                  </>
                )}
              </button>
            </form>

            {/* SSO Rule: Free plan only, with explicit privacy notice. Starter/Pro/Enterprise OFF by default or Workspace Blocked */}
            {ssoAllowed && !adminPortalWarning ? (
              <>
                <div className="relative flex items-center justify-center my-5">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#E5E7EB]" />
                  </div>
                  <div className="relative px-3 bg-white text-[11px] text-[#6B7280]">
                    Or SSO (Free Plan Only)
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      document.cookie = 'stealth_login_portal=user; path=/; max-age=300; SameSite=Lax';
                      signIn('google', { callbackUrl });
                    }}
                    className="w-full py-2 px-4 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111111] rounded-lg border border-[#E5E7EB] transition flex flex-col items-center justify-center cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium">
                      <svg className="w-4 h-4" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Login with Google</span>
                    </span>
                    <span className="text-[10px] text-amber-800 font-medium mt-0.5">
                      Less Private — Google will know you signed in
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      document.cookie = 'stealth_login_portal=user; path=/; max-age=300; SameSite=Lax';
                      signIn('github', { callbackUrl });
                    }}
                    className="w-full py-2 px-4 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111111] rounded-lg border border-[#E5E7EB] transition flex flex-col items-center justify-center cursor-pointer"
                  >
                    <span className="flex items-center gap-2 text-xs font-medium">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                        <path
                          fillRule="evenodd"
                          clipRule="evenodd"
                          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                        />
                      </svg>
                      <span>Login with GitHub</span>
                    </span>
                    <span className="text-[10px] text-amber-800 font-medium mt-0.5">
                      Less Private — GitHub will know you signed in
                    </span>
                  </button>
                </div>
              </>
            ) : !adminPortalWarning ? (
              <div className="mt-4 p-3 rounded-xl bg-neutral-50 border border-[#E5E7EB] text-[11px] text-neutral-600 text-center">
                <strong>SSO Off:</strong> {ssoReason}
              </div>
            ) : null}

            <div className="mt-4 text-center space-y-2">
              <button
                type="button"
                onClick={() => {
                  setStep(3);
                  setRecoveryMethod('otp');
                  setError('');
                }}
                className="text-[11px] text-[#6B7280] hover:text-[#111111] transition cursor-pointer block mx-auto"
              >
                No passkey yet or all devices lost?{' '}
                <span className="font-semibold text-blue-600 hover:underline">
                  Sign in with Email OTP or 12-Word Seed
                </span>
              </button>
              <div className="text-xs text-[#6B7280] pt-2 border-t border-[#F3F4F6]">
                New to StealthRelay?{' '}
                <Link href="/register" className="font-semibold text-[#111111] hover:underline">
                  Create Passwordless Account
                </Link>
              </div>
            </div>
          </>
        )}

        {/* STEP 2: 2FA AUTHENTICATOR PIN */}
        {step === 2 && (
          <form onSubmit={handleVerify2FA} className="space-y-4">
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl flex items-start gap-2.5 text-left">
              <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <div className="text-[11px] text-blue-900 leading-snug">
                <div className="font-bold">Step 2: 2FA Verification Required</div>
                <div className="mt-0.5 text-blue-800 font-mono">{effectiveEmail}</div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#374151] mb-1">
                6-Digit Authenticator PIN
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full px-3.5 py-2.5 bg-neutral-50 border border-[#D1D5DB] focus:border-[#111111] rounded-lg text-center font-mono text-lg font-bold tracking-[0.35em] outline-none"
                disabled={isLoading}
                autoFocus
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-lg text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || totpCode.length !== 6}
              className="w-full py-2.5 px-4 bg-[#111111] hover:bg-black text-white font-medium text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
              <span>Verify 2FA &amp; Enter Dashboard</span>
            </button>

            <div className="text-center space-y-1.5 pt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => {
                  setStep(3);
                  setRecoveryMethod('seed');
                  setError('');
                }}
                className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer block mx-auto"
              >
                Recover with 12-Word Seed or Email OTP &rarr;
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (status === 'authenticated') await signOut({ redirect: false });
                  setStep(1);
                }}
                className="text-[11px] text-[#6B7280] hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back to Step 1</span>
              </button>
            </div>
          </form>
        )}

        {/* STEP 3: 12-WORD SEED (48H HOLD + PASSKEY REPLACE) OR EMAIL OTP */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex bg-[#F3F4F6] p-1 rounded-xl border border-[#E5E7EB]/50">
              <button
                type="button"
                onClick={() => {
                  setRecoveryMethod('seed');
                  setError('');
                }}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  recoveryMethod === 'seed' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#6B7280]'
                }`}
              >
                <Key className="w-3.5 h-3.5 text-emerald-600" />
                <span>12-Word Seed (48h Hold)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoveryMethod('otp');
                  setError('');
                }}
                className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  recoveryMethod === 'otp' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#6B7280]'
                }`}
              >
                <Mail className="w-3.5 h-3.5 text-blue-600" />
                <span>Email OTP</span>
              </button>
            </div>

            {recoveryMethod === 'seed' ? (
              hardStage === 'seed' ? (
                <form onSubmit={handleStartHardRecovery} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">Account Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="abc@example.com"
                      className="w-full px-3.5 py-2 bg-white border border-[#D1D5DB] rounded-lg text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#374151] mb-1">12-Word Seed</label>
                    <textarea
                      rows={3}
                      required
                      value={seedPhrase}
                      onChange={(e) => setSeedPhrase(e.target.value)}
                      placeholder="Enter your 12 recovery words separated by spaces..."
                      className="w-full px-3 py-2 bg-neutral-50 border border-[#D1D5DB] rounded-lg font-mono text-xs outline-none"
                    />
                  </div>
                  <TurnstileWidget key="login-seed-recover" onVerify={setTurnstileToken} resetKey={turnstileResetKey} />
                  {error && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 bg-[#111111] hover:bg-black text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    {isLoading ? 'Verifying 12-Word Seed...' : 'Verify 12-Word Seed & Send Backup OTP'}
                  </button>
                </form>
              ) : hardStage === 'backup_otp' ? (
                <form onSubmit={handleVerifyHardBackupOtp} className="space-y-3.5">
                  {hardHint && (
                    <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900">{hardHint}</div>
                  )}
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={hardBackupOtp}
                    onChange={(e) => setHardBackupOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-Digit Backup Email OTP"
                    className="w-full px-3.5 py-2.5 bg-neutral-50 border border-[#D1D5DB] rounded-lg text-center font-mono text-lg tracking-[0.3em]"
                  />
                  {error && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 bg-[#111111] text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    {isLoading ? 'Checking OTP...' : 'Confirm Backup Email OTP & Start 48h Hold'}
                  </button>
                </form>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                    <div className="font-bold">48-Hour Recovery Wait Active</div>
                    <p>{hardHint}</p>
                    <p className="font-mono text-[11px]">Unlocks at: {hardUnlockAt}</p>
                    <p className="text-[11px]">
                      Once the 48-hour delay completes, enrolling a new passkey revokes all old lost passkeys automatically.
                    </p>
                  </div>
                  {error && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                  )}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handleCompleteHardRecovery}
                    className="w-full py-2.5 bg-[#111111] text-white rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Enroll New Passkey &amp; Revoke Old Devices
                  </button>
                </div>
              )
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={email || sessionEmail}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="abc@example.com"
                    className="flex-1 px-3.5 py-2 bg-white border border-[#D1D5DB] rounded-lg text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={otpLoading || countdown > 0}
                    className="px-3 py-2 bg-neutral-100 border border-[#D1D5DB] rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    {otpLoading ? '...' : countdown > 0 ? `${countdown}s` : otpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
                {otpSent && (
                  <div className="p-2 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-900 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>6-digit Email OTP sent to {effectiveEmail}.</span>
                  </div>
                )}
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full px-3.5 py-2.5 bg-neutral-50 border border-[#D1D5DB] rounded-lg text-center font-mono text-lg font-bold tracking-[0.3em]"
                />
                <TurnstileWidget key="login-otp-recover" onVerify={setTurnstileToken} resetKey={turnstileResetKey} />
                {error && (
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
                )}
                <button
                  type="submit"
                  disabled={isLoading || !otpCode.trim()}
                  className="w-full py-2.5 bg-[#111111] text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Verify Email OTP &amp; Enter
                </button>
              </form>
            )}

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError('');
                }}
                className="text-[11px] text-[#6B7280] hover:text-[#111111] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Back to Step 1 (Passkey)</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="text-center mt-5 text-[11px] text-[#6B7280]">
        By continuing, you agree to our{' '}
        <Link href="/terms" className="text-[#111111] hover:underline">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="text-[#111111] hover:underline">
          Privacy Policy
        </Link>
        .
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen w-full bg-[#F3F4F6] flex flex-col items-center justify-center p-4 sm:p-6 font-sans antialiased text-[#111111]">
      <Suspense
        fallback={
          <div className="flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 text-[#111111] animate-spin mb-3" />
            <p className="text-xs font-semibold text-[#6B7280]">Loading login...</p>
          </div>
        }
      >
        <PasswordlessLoginContainer />
      </Suspense>
    </div>
  );
}
