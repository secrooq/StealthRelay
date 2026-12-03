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
  Copy,
  Smartphone,
  Plus,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { signIn } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import TurnstileWidget from '@/components/TurnstileWidget';
import { StealthMark } from '@/components/StealthMark';
import { readCheckoutIntent } from '@/lib/checkoutIntent';

type SignupStep = 1 | 2 | 3;

function detectDefaultDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Primary Device';
  const ua = navigator.userAgent || '';
  if (/Macintosh/i.test(ua)) return 'MacBook / Touch ID';
  if (/Windows/i.test(ua)) return 'Windows Hello PC';
  if (/iPhone/i.test(ua)) return 'iPhone Face ID';
  if (/Android/i.test(ua)) return 'Android Passkey';
  return 'Linux / Security Key';
}

function RegisterPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const enrollToken = searchParams.get('enrollToken')?.trim() || '';

  const [step, setStep] = useState<SignupStep>(1);
  const [email, setEmail] = useState('');
  const [turnstileToken, setTurnstileToken] = useState(
    process.env.NODE_ENV === 'development' ? '1x00000000000000000000AA-dev-pass' : ''
  );
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  // Passkey enrollment state
  const [deviceName1, setDeviceName1] = useState('Primary Laptop / Touch ID');
  const [deviceName2, setDeviceName2] = useState('Phone / YubiKey #2');
  const [passkeyCount, setPasskeyCount] = useState(0);
  const [mobileEnrollUrl, setMobileEnrollUrl] = useState('');

  // Cross-device enrollToken mode state
  const [enrollTargetEmail, setEnrollTargetEmail] = useState('');
  const [enrollValid, setEnrollValid] = useState(false);
  const [enrollCompleted, setEnrollCompleted] = useState(false);

  // Step 3: 12-Word Seed + 2 confirmation words + Backup Email
  const [seedWords, setSeedWords] = useState<string[]>([]);
  const [challengePositions, setChallengePositions] = useState<[number, number]>([4, 9]);
  const [confirmWord1, setConfirmWord1] = useState('');
  const [confirmWord2, setConfirmWord2] = useState('');
  const [backupEmail, setBackupEmail] = useState('');
  const [copiedSeed, setCopiedSeed] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setDeviceName1(detectDefaultDeviceName());
  }, []);

  // Verify cross-device enrollToken if opened from second device
  useEffect(() => {
    if (!enrollToken) return;
    fetch(`/api/auth/register?enrollToken=${encodeURIComponent(enrollToken)}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data?.valid) {
          setEnrollValid(true);
          setEnrollTargetEmail(String(data.email || ''));
          setEnrollCompleted(Boolean(data.completed));
        } else {
          setError(data?.error || 'Enrollment link expired or invalid.');
        }
      })
      .catch(() => setError('Could not validate enrollment link.'));
  }, [enrollToken]);

  // Poll desktop registration passkeyCount if cross-device link is open
  useEffect(() => {
    if (!mobileEnrollUrl || step !== 3 || passkeyCount >= 2) return;
    const timer = setInterval(() => {
      fetch('/api/auth/register', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.passkeyCount >= 2) {
            setPasskeyCount(Number(data.passkeyCount));
            setNotice('Second device passkey confirmed!');
          }
        })
        .catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [mobileEnrollUrl, step, passkeyCount]);

  const enrollWebAuthnPasskey = async (targetEmail: string, label: string, tokenOverride?: string) => {
    if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials) {
      throw new Error('Passkeys (WebAuthn) are not supported in this browser.');
    }
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userHandle = new TextEncoder().encode(`${targetEmail}:${Date.now()}`);
    const created = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'StealthRelay', id: window.location.hostname },
        user: {
          id: userHandle,
          name: targetEmail,
          displayName: label,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          userVerification: 'preferred',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!created?.id) {
      throw new Error('Passkey creation was cancelled.');
    }

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        step: 'add_passkey',
        credentialId: created.id,
        deviceName: label,
        transport: 'fido2/webauthn',
        enrollToken: tokenOverride || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Could not enroll passkey.');
    }
    return Number(data.passkeyCount || 1);
  };

  // Cross-device Phone / Secondary Device Passkey Screen
  if (enrollToken) {
    return (
      <div className="min-h-screen w-full bg-[#F3F4F6] flex flex-col items-center justify-center p-4 font-sans text-[#111111]">
        <div className="w-full max-w-[420px] bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4 shadow-sm text-center">
          <div className="w-10 h-10 rounded-xl bg-[#111111] text-white flex items-center justify-center mx-auto">
            <Smartphone className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold">Enroll 2nd Device Passkey</h1>
          {enrollCompleted ? (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-1">
              <div className="font-bold flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4 text-emerald-600" />
                <span>2nd Passkey Enrolled!</span>
              </div>
              <p>Return to your primary browser to finish account setup.</p>
            </div>
          ) : enrollValid ? (
            <div className="space-y-3 text-left">
              <div className="text-xs text-[#6B7280] text-center">
                Enrolling secondary passkey for <span className="font-mono font-semibold text-[#111111]">{enrollTargetEmail}</span>
              </div>
              <input
                type="text"
                value={deviceName2}
                onChange={(e) => setDeviceName2(e.target.value)}
                placeholder="Device Name (e.g. iPhone / YubiKey)"
                className="w-full px-3.5 py-2 border border-[#D1D5DB] rounded-lg text-xs"
              />
              {error && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>
              )}
              <button
                type="button"
                disabled={isLoading}
                onClick={async () => {
                  setIsLoading(true);
                  setError('');
                  try {
                    await enrollWebAuthnPasskey(enrollTargetEmail, deviceName2, enrollToken);
                    setEnrollCompleted(true);
                  } catch (err: any) {
                    setError(err.message || 'Passkey enrollment failed.');
                  } finally {
                    setIsLoading(false);
                  }
                }}
                className="w-full py-2.5 bg-[#111111] hover:bg-black text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Fingerprint className="w-4 h-4 text-emerald-400" />
                <span>{isLoading ? 'Waiting for Touch ID / Face ID...' : 'Add 2nd Passkey on This Device'}</span>
              </button>
            </div>
          ) : (
            <p className="text-xs text-rose-700">{error || 'Validating enrollment link...'}</p>
          )}
        </div>
      </div>
    );
  }

  // Step 1 Handler: Identity (Email + Turnstile)
  const handleStartStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !turnstileToken) {
      setError('Enter your email and complete the Turnstile verification check.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'start', email: cleanEmail, turnstileToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTurnstileResetKey((k) => k + 1);
        throw new Error(data?.error || 'Could not start registration.');
      }
      setSeedWords(String(data.mnemonicOnce || '').split(' ').filter(Boolean));
      if (Array.isArray(data.challengePositions) && data.challengePositions.length === 2) {
        setChallengePositions([data.challengePositions[0], data.challengePositions[1]]);
      }
      setStep(2);
    } catch (err: any) {
      setError(err.message || 'Registration error.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2 Handler: Create Passkey #1
  const handleCreatePasskey1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      const count = await enrollWebAuthnPasskey(email.trim().toLowerCase(), deviceName1.trim() || 'Primary Device');
      setPasskeyCount(count);
      setStep(3);
    } catch (err: any) {
      setError(err.message || 'Passkey enrollment failed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3 Handler: Add 2nd Passkey on current machine / hardware key
  const handleAddPasskey2 = async () => {
    setIsLoading(true);
    setError('');
    try {
      const count = await enrollWebAuthnPasskey(email.trim().toLowerCase(), deviceName2.trim() || 'Phone / Hardware Key #2');
      setPasskeyCount(count);
      setNotice('2nd Passkey enrolled!');
    } catch (err: any) {
      setError(err.message || '2nd Passkey enrollment failed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3 Handler: Generate Phone Link / QR for 2nd Passkey
  const handleGenerateMobileLink = async () => {
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ step: 'create_enroll_link' }),
      });
      const data = await res.json();
      if (res.ok && data.enrollToken && typeof window !== 'undefined') {
        setMobileEnrollUrl(`${window.location.origin}/register?enrollToken=${encodeURIComponent(data.enrollToken)}`);
      }
    } catch {
      setError('Could not generate device link.');
    }
  };

  // Step 3 Finalize: Confirm 2 Seed Words + Backup Email + 2 Passkeys
  const handleCompleteSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passkeyCount < 2) {
      setError('You must enroll at least 2 passkeys (e.g. Laptop + Phone or Hardware Key) to finish signup.');
      return;
    }
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'complete',
          backupEmail: backupEmail.trim().toLowerCase(),
          word1: confirmWord1.trim().toLowerCase(),
          word2: confirmWord2.trim().toLowerCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not finalize signup.');
      }

      const authRes = await signIn('credentials', {
        email: data.email,
        password: data.loginBridgeToken,
        action: 'register_complete',
        redirect: false,
      });
      if (authRes?.error) {
        throw new Error(authRes.error || 'Could not start authenticated session.');
      }

      const intent = await readCheckoutIntent();
      if (intent?.plan && intent.plan !== 'FREE') {
        router.push('/checkout');
      } else {
        router.push(intent?.callbackUrl || '/overview');
      }
    } catch (err: any) {
      setError(err.message || 'Completion failed.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F3F4F6] flex flex-col items-center justify-center p-4 sm:p-6 font-sans antialiased text-[#111111]">
      <div className="w-full max-w-[480px] mx-auto">
        <div className="flex flex-col items-center mb-5 text-center">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-3">
            <StealthMark className="w-7 h-7 text-[#111111]" />
            <span className="text-xl font-extrabold tracking-tight text-[#111111]">StealthRelay</span>
          </Link>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
            Passwordless Hard Signup
          </h1>
          <p className="text-xs text-[#6B7280] mt-1">
            No password ever. Hardware Passkeys, 12-Word Seed &amp; Backup Email.
          </p>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
          {/* 3-Step Bar */}
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3F4F6] rounded-xl text-[10px] font-mono">
            {[
              { num: 1 as SignupStep, label: '1. Identity' },
              { num: 2 as SignupStep, label: '2. Passkey #1' },
              { num: 3 as SignupStep, label: '3. Seed + Key #2' },
            ].map((item) => (
              <div
                key={item.num}
                className={`py-1.5 px-2 rounded-lg text-center font-semibold ${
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

          {step === 1 && (
            <form onSubmit={handleStartStep1} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Account Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="abc@example.com"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-[#D1D5DB] focus:border-[#111111] rounded-lg text-xs sm:text-sm outline-none"
                    autoFocus
                  />
                  <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
                </div>
                <p className="text-[11px] text-[#6B7280] mt-1">
                  Email is an identifier only — never a password.
                </p>
              </div>

              <TurnstileWidget key="reg-step1" onVerify={setTurnstileToken} resetKey={turnstileResetKey} />

              {error && (
                <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-lg text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || !turnstileToken}
                className="w-full py-2.5 px-4 bg-[#111111] hover:bg-black text-white font-semibold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                <span>Continue to Passkey Setup</span>
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleCreatePasskey1} className="space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-[11px] text-emerald-900">
                  <strong>Step 2: Create Primary Passkey</strong>
                  <p className="mt-0.5">
                    Touch ID, Face ID, Windows Hello, or Hardware Security Key. Your private key never leaves your device.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">Device Label</label>
                <input
                  type="text"
                  required
                  value={deviceName1}
                  onChange={(e) => setDeviceName1(e.target.value)}
                  placeholder="e.g. MacBook Pro"
                  className="w-full px-3.5 py-2 bg-white border border-[#D1D5DB] rounded-lg text-xs outline-none"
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
                disabled={isLoading}
                className="w-full py-2.5 px-4 bg-[#111111] hover:bg-black text-white font-semibold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Fingerprint className="w-4 h-4 text-emerald-400" />}
                <span>Create Passkey #1</span>
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleCompleteSignup} className="space-y-4">
              {/* 12-Word Seed (Shown Once) */}
              <div className="p-3.5 bg-neutral-950 text-white rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5" />
                    <span>Your 12-Word Seed (Shown Once)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(seedWords.join(' '));
                      setCopiedSeed(true);
                    }}
                    className="text-[10px] font-mono bg-neutral-800 px-2 py-1 rounded flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedSeed ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px]">
                  {seedWords.map((w, i) => (
                    <div key={i} className="bg-neutral-900 border border-neutral-800 rounded px-2 py-1">
                      <span className="text-neutral-500 mr-1">{i + 1}.</span>
                      <span className="font-bold">{w}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-neutral-400">
                  Write these 12 words down offline. Confirm 2 words below:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={confirmWord1}
                    onChange={(e) => setConfirmWord1(e.target.value)}
                    placeholder={`Confirm Word #${challengePositions[0]}`}
                    className="px-2.5 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-xs font-mono text-white"
                  />
                  <input
                    type="text"
                    required
                    value={confirmWord2}
                    onChange={(e) => setConfirmWord2(e.target.value)}
                    placeholder={`Confirm Word #${challengePositions[1]}`}
                    className="px-2.5 py-1.5 rounded bg-neutral-900 border border-neutral-700 text-xs font-mono text-white"
                  />
                </div>
              </div>

              {/* Backup Email */}
              <div>
                <label className="block text-xs font-semibold text-[#374151] mb-1">
                  Backup Email (for New-Device OTP &amp; 48h Recovery Alerts)
                </label>
                <input
                  type="email"
                  required
                  value={backupEmail}
                  onChange={(e) => setBackupEmail(e.target.value)}
                  placeholder="abc@example.com"
                  className="w-full px-3.5 py-2 border border-[#D1D5DB] rounded-lg text-xs"
                />
              </div>

              {/* 2nd Passkey Requirement */}
              <div className="p-3.5 bg-[#FAFAFA] border border-[#E5E7EB] rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">2nd Passkey Required ({passkeyCount}/2)</span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                      passkeyCount >= 2 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {passkeyCount >= 2 ? 'READY' : 'NEED 2ND KEY'}
                  </span>
                </div>

                {passkeyCount < 2 && (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={deviceName2}
                        onChange={(e) => setDeviceName2(e.target.value)}
                        placeholder="e.g. YubiKey / iPhone"
                        className="flex-1 px-2.5 py-1.5 bg-white border border-[#D1D5DB] rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddPasskey2}
                        disabled={isLoading}
                        className="px-3 py-1.5 bg-[#111111] text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add 2nd Passkey</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateMobileLink}
                      className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      Add 2nd Passkey from Phone / QR link &rarr;
                    </button>

                    {mobileEnrollUrl && (
                      <div className="p-3 bg-white border border-[#E5E7EB] rounded-lg flex flex-col items-center gap-2">
                        <QRCodeSVG value={mobileEnrollUrl} size={112} />
                        <input
                          type="text"
                          readOnly
                          value={mobileEnrollUrl}
                          onClick={(e) => (e.target as HTMLInputElement).select()}
                          className="w-full px-2 py-1 text-[10px] font-mono bg-[#F3F4F6] rounded border border-[#E5E7EB]"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {notice && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-semibold">
                  {notice}
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded-lg text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading || passkeyCount < 2}
                className="w-full py-2.5 px-4 bg-[#111111] hover:bg-black text-white font-semibold text-xs sm:text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 text-emerald-400" />}
                <span>Finish Passwordless Setup</span>
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-[#F3F4F6] text-center text-xs text-[#6B7280]">
            Already have a Passkey?{' '}
            <Link href="/login" className="font-semibold text-[#111111] hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F3F4F6]">
          <Loader2 className="w-7 h-7 animate-spin text-[#111111]" />
        </div>
      }
    >
      <RegisterPageInner />
    </Suspense>
  );
}
