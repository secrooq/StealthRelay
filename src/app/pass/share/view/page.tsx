'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import { 
  ShieldCheck, 
  Lock, 
  Copy, 
  Check, 
  Flame, 
  AlertTriangle, 
  Loader2, 
  Eye, 
  EyeOff, 
  Key, 
  CreditCard, 
  User, 
  Clock,
  Sparkles
} from 'lucide-react';
import { decryptPassItem, importMasterKey } from '@/lib/passCrypto';
import { StealthMark } from '@/components/StealthMark';

export default function PassShareRecipientPage() {
    const shareId = useDynamicSegment('id');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareMeta, setShareMeta] = useState<any>(null);
  const [decryptedData, setDecryptedData] = useState<any>(null);
  const [passphrase, setPassphrase] = useState('');
  const [needsPassphrase, setNeedsPassphrase] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [clipboardCountdown, setClipboardCountdown] = useState<number | null>(null);
  const clipboardTimerRef = useRef<NodeJS.Timeout | null>(null);
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const copyToClipboard = (text: string, keyName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyName);
    setTimeout(() => setCopiedKey(null), 2000);

    if (clipboardTimerRef.current) clearTimeout(clipboardTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);

    setClipboardCountdown(30);
    countdownIntervalRef.current = setInterval(() => {
      setClipboardCountdown(prev => {
        if (prev === null || prev <= 1) {
          if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    clipboardTimerRef.current = setTimeout(() => {
      navigator.clipboard.writeText('').catch(() => {});
      setClipboardCountdown(null);
    }, 30000);
  };

  useEffect(() => {
    return () => {
      if (clipboardTimerRef.current) clearTimeout(clipboardTimerRef.current);
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    if (!shareId) return;

    async function fetchAndDecrypt() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/pass/share?id=${encodeURIComponent(shareId)}`);
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || 'Secret not found or expired.');
        }

        const data = await res.json();
        setShareMeta(data);

        // Check hash for key
        const hash = window.location.hash;
        const keyMatch = hash.match(/#k=([^&]+)/);
        const keyBase64url = keyMatch ? keyMatch[1] : null;

        if (data.hasPassphrase && !keyBase64url) {
          setNeedsPassphrase(true);
          setLoading(false);
          return;
        }

        if (keyBase64url) {
          // Decode key from base64url to base64
          let base64 = keyBase64url.replace(/-/g, '+').replace(/_/g, '/');
          while (base64.length % 4) base64 += '=';
          const cryptoKey = await importMasterKey(base64);

          const decrypted = await decryptPassItem(data.ciphertext, data.iv, cryptoKey);
          setDecryptedData(decrypted);
        } else {
          setError('Decryption key missing from URL fragment.');
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load secret.');
      } finally {
        setLoading(false);
      }
    }

    fetchAndDecrypt();
  }, [shareId]);

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-between antialiased font-sans text-[#111111]">
      {/* Header */}
      <header className="h-16 border-b border-[#EBEBEB] bg-white px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-black text-white flex items-center justify-center shadow-xs">
            <StealthMark className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-base tracking-tight text-[#111111]">
            Stealth Pass
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium">
            Zero-Knowledge E2EE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono text-[#717171] hidden sm:inline">
            AES-256-GCM Ephemeral Link
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-xl w-full mx-auto p-4 sm:p-6 flex flex-col justify-center">
        <div className="bg-white rounded-3xl border border-[#EBEBEB] shadow-sm p-6 sm:p-8 space-y-6">
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <Loader2 className="w-8 h-8 text-neutral-400 animate-spin" />
              <p className="text-sm font-medium text-[#717171]">
                Decrypting secret in local browser RAM sandbox...
              </p>
            </div>
          )}

          {error && (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h2 className="text-base font-bold text-[#111111]">Secret Unavailable</h2>
              <p className="text-xs text-[#717171] max-w-sm mx-auto leading-relaxed">
                {error}
              </p>
            </div>
          )}

          {!loading && !error && decryptedData && (
            <div className="space-y-6">
              {/* Burn Status Banner */}
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-3">
                <Flame className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed text-amber-900">
                  <p className="font-semibold">
                    {shareMeta?.burned ? 'This secret has been burned from the server' : `${shareMeta?.viewsRemaining} view(s) remaining`}
                  </p>
                  <p className="text-amber-800 text-[11px] mt-0.5">
                    {shareMeta?.burned 
                      ? 'No copies exist on our servers. Once you close this window, it cannot be recovered.'
                      : 'This ephemeral record will self-destruct once the view quota is exhausted.'}
                  </p>
                </div>
              </div>

              {/* Title & Category */}
              <div className="flex items-center justify-between pb-3 border-b border-[#F0F0F0]">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#717171] font-semibold">
                    {decryptedData.category || 'Secret Item'}
                  </span>
                  <h1 className="text-lg font-bold text-[#111111]">
                    {decryptedData.title || shareMeta?.title || 'Shared Secret'}
                  </h1>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#F3F4F6] text-[#111111] text-xs font-medium">
                  Verified Decryption
                </span>
              </div>

              {/* Payload Fields */}
              <div className="space-y-3.5">
                {/* Login Credentials */}
                {decryptedData.username && (
                  <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-[#717171] font-medium">Username / Account</p>
                      <p className="text-xs font-mono font-semibold text-[#111111] select-all mt-0.5">
                        {decryptedData.username}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(decryptedData.username, 'username')}
                      className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-[#111111] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      {copiedKey === 'username' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'username' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}

                {decryptedData.password && (
                  <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-[#717171] font-medium">Password</p>
                      <p className="text-xs font-mono font-semibold text-[#111111] mt-0.5">
                        {showPassword ? decryptedData.password : '••••••••'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="p-1.5 rounded-lg border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[#717171] cursor-pointer"
                        title={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(decryptedData.password, 'password')}
                        className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-[#111111] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        {copiedKey === 'password' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'password' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Payment Card Details */}
                {decryptedData.cardNumber && (
                  <div className="p-4 bg-neutral-900 text-white rounded-2xl shadow-md space-y-3">
                    <div className="flex justify-between items-center text-xs opacity-75 font-mono">
                      <span>{decryptedData.cardholderName || 'CARDHOLDER'}</span>
                      <span>EXP: {decryptedData.expiry || 'MM/YY'}</span>
                    </div>
                    <p className="font-mono text-base tracking-widest font-semibold select-all">
                      {decryptedData.cardNumber}
                    </p>
                    <div className="flex justify-between items-center pt-1 border-t border-white/10 text-xs">
                      <span className="font-mono">CVV: {decryptedData.cvv || '•••'}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(decryptedData.cardNumber, 'card')}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'card' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>Copy Card</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Secret Value or Notes */}
                {(decryptedData.secretValue || decryptedData.notes) && (
                  <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] text-[#717171] font-medium">Secret Content / Notes</p>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(decryptedData.secretValue || decryptedData.notes, 'secret')}
                        className="px-2.5 py-1 rounded-lg border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#111111] transition flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'secret' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        <span>Copy</span>
                      </button>
                    </div>
                    <pre className="text-xs font-mono text-[#111111] bg-white p-3 rounded-xl border border-[#E5E7EB] overflow-x-auto whitespace-pre-wrap select-all">
                      {decryptedData.secretValue || decryptedData.notes}
                    </pre>
                  </div>
                )}

                {clipboardCountdown !== null && (
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-between text-xs font-mono text-[#111111]">
                    <div className="flex items-center gap-2">
                      <Clock className="w-3.5 h-3.5 text-neutral-600 animate-spin" />
                      <span>Copied to clipboard • Auto-clearing in {clipboardCountdown}s</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText('').catch(() => {});
                        setClipboardCountdown(null);
                      }}
                      className="text-[11px] underline text-[#717171] hover:text-[#111111] cursor-pointer"
                    >
                      Clear now
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="h-12 border-t border-[#EBEBEB] bg-white px-6 flex items-center justify-between text-[11px] text-[#717171]">
        <span>Powered by StealthRelay Zero-Knowledge Engine</span>
        <span>Client-Side WebCrypto RAM Sandbox</span>
      </footer>
    </div>
  );
}
