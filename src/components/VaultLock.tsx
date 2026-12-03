'use client';

import { useState, useEffect, useRef } from 'react';
import { Lock, Key, Unlock, Loader2, AlertTriangle, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { WorkerMessage, WorkerResponse } from '../workers/securityEngine.worker';
import { useVault } from './VaultProvider';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import { dismissSovereignLockWithoutPin, isCurrentlyIn24HourLockdown } from '@/lib/sovereignSessionLock';

type Profile = {
  salt: string;
  salt2?: string;
  wrapped_vault_key_pwd: string;
  iv_pwd: string;
  wrapped_vault_key_rec: string;
  iv_rec: string;
};

export default function VaultLock({ profile, onReset }: { profile: Profile; onReset?: () => void }) {
  const { setVaultKey } = useVault();
  const [mode, setMode] = useState<'password' | 'recovery'>('password');
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('../workers/securityEngine.worker.ts', import.meta.url));
    workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
      const data = e.data;
      if (data.type === 'VAULT_UNLOCK_RESULT') {
        setIsProcessing(false);
        setVaultKey(data.rawVaultKeyBase64);
      } else if (data.type === 'PROGRESS') {
        setProgressStatus(data.status);
      } else if (data.type === 'ERROR') {
        setError("Access denied. Credentials do not match your vault fingerprint.");
        setIsProcessing(false);
      }
    };
    return () => workerRef.current?.terminate();
  }, [setVaultKey]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!input) return;

    setIsProcessing(true);
    setProgressStatus("Deriving Argon2id key (64MB memory)...");

    const isPwd = mode === 'password';
    const wrappedKeyBase64 = isPwd ? profile.wrapped_vault_key_pwd : profile.wrapped_vault_key_rec;
    const ivBase64 = isPwd ? profile.iv_pwd : profile.iv_rec;
    const saltStr = isPwd ? profile.salt : (profile.salt2 || profile.salt);

    workerRef.current?.postMessage({
      type: 'VAULT_UNLOCK',
      input: input.trim(),
      saltStr,
      salt2Str: profile.salt2 || profile.salt,
      wrappedKeyBase64,
      ivBase64
    } as WorkerMessage);
  };

  const handleResetVault = async () => {
    const confirmed = window.confirm(
      "Forgot password & recovery phrase?\n\nResetting your vault will delete existing encrypted metadata and let you configure a brand new Master Password and 24-Word Recovery Phrase.\n\nProceed?"
    );
    if (!confirmed) return;

    setIsResetting(true);
    try {
      const res = await fetch('/api/vault/profile', { method: 'DELETE' });
      if (res.ok) {
        if (typeof window !== "undefined") {
          sessionStorage.removeItem("stealth_vault_key");
        }
        setVaultKey(null);
        if (onReset) onReset();
      } else {
        alert("Failed to reset vault profile. Please try again.");
      }
    } catch (err: any) {
      alert("Error resetting vault: " + err.message);
    } finally {
      setIsResetting(false);
    }
  };

  const handleDismissVaultLock = async () => {
    if (isCurrentlyIn24HourLockdown()) {
      setError('24-Hour Dead-Man Lockdown active. Enter your valid credentials or wipe workspace.');
      return;
    }
    const allowed = await dismissSovereignLockWithoutPin();
    if (!allowed) return;
    if (typeof window !== 'undefined') {
      const restored = sessionStorage.getItem('stealth_vault_key');
      if (restored) {
        setVaultKey(restored);
        return;
      }
    }
    const initialized = await getOrInitSovereignProductKey('vault');
    if (initialized?.keyBase64) {
      setVaultKey(initialized.keyBase64);
      return;
    }
    setError('Please enter your Master Password or Recovery Phrase to unlock.');
  };

  return (
    <div
      id="vault-lock-overlay"
      data-sovereign-lock-overlay="true"
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md mx-auto bg-white border border-[#EDEBE7] rounded-3xl shadow-2xl p-6 sm:p-8 animate-in zoom-in-95 duration-200 text-center space-y-5 font-sans text-[#111111]">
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
        <Lock className="w-8 h-8" />
      </div>

      {/* Product Pill + Unified Title & Description */}
      <div className="space-y-2">
        <div className="flex justify-center">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F6F5F3] text-[#111111] border border-[#EDEBE7] font-mono text-[11px] font-semibold">
            Stealth Vault
          </span>
        </div>
        <h2 className="text-xl font-bold text-[#111111] tracking-tight">Sovereign Session Locked</h2>
        <p className="text-xs text-[#8A8884] max-w-sm mx-auto leading-relaxed">
          In-memory cryptographic keys, GF(2^8) Shamir shards, and decrypted session buffers have been zeroized. Enter your Sovereign Passphrase or PIN to restore your zero-knowledge context.
        </p>
      </div>

      {/* Pill Switcher Mode (Master Password / Recovery Phrase) */}
      <div className="flex bg-[#F6F5F3] p-1 rounded-xl text-xs font-medium border border-[#EDEBE7]">
        <button 
          type="button"
          onClick={() => { setMode('password'); setInput(''); setError(null); }}
          className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center font-semibold cursor-pointer ${
            mode === 'password' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#8A8884] hover:text-[#111111]'
          }`}
        >
          <Key className="w-3.5 h-3.5 mr-1.5" /> Master Password
        </button>
        <button 
          type="button"
          onClick={() => { setMode('recovery'); setInput(''); setError(null); }}
          className={`flex-1 py-2 rounded-lg transition-all flex items-center justify-center font-semibold cursor-pointer ${
            mode === 'recovery' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#8A8884] hover:text-[#111111]'
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Recovery Phrase
        </button>
      </div>

      <form onSubmit={handleUnlock} className="space-y-4">
        {mode === 'password' ? (
          <input 
            type="password"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Enter Passphrase or PIN"
            className="w-full px-4 py-3 bg-[#F6F5F3] focus:bg-white border border-[#EDEBE7] rounded-xl text-center tracking-widest font-mono text-base text-[#111111] placeholder:text-[#8A8884] focus:outline-none focus:ring-2 focus:ring-[#111111] focus:border-transparent transition"
            autoFocus
          />
        ) : (
          <textarea 
            rows={3}
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Enter 24 recovery words separated by spaces..."
            className="w-full bg-[#F6F5F3] focus:bg-white border border-[#EDEBE7] rounded-xl p-3.5 text-center text-[#111111] placeholder:text-[#8A8884] text-xs focus:outline-none focus:ring-2 focus:ring-[#111111] focus:border-transparent transition resize-none font-mono"
            autoFocus
          />
        )}

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-600 text-xs p-3 rounded-xl flex items-center justify-center font-medium">
            <AlertTriangle className="w-4 h-4 mr-1.5 shrink-0" /> {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button 
            type="submit"
            disabled={isProcessing || !input}
            className="w-full px-5 py-2.5 rounded-xl font-semibold transition-all flex items-center justify-center gap-1.5 bg-[#111111] hover:bg-black text-white text-xs disabled:opacity-40 cursor-pointer shadow-xs active:scale-[0.98]"
          >
            {isProcessing ? (
              <><Loader2 className="w-3.5 h-3.5 animate-spin" /> <span>{progressStatus || 'Deriving Argon2id Key...'}</span></>
            ) : (
              <><Unlock className="w-3.5 h-3.5" /> <span>Unlock Session</span></>
            )}
          </button>
        </div>
      </form>

      {/* Forgot Credentials / Reset Vault Option */}
      <div className="pt-4 border-t border-[#EDEBE7] flex flex-col items-center gap-2.5">
        <p className="text-xs text-[#8A8884]">Forgot your password and recovery phrase?</p>
        <button
          type="button"
          onClick={handleResetVault}
          disabled={isResetting}
          className="text-xs font-semibold text-[#111111] hover:text-rose-600 underline underline-offset-4 flex items-center transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isResetting ? (
            <><Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Resetting Vault...</>
          ) : (
            <><RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Reset & Reconfigure Vault</>
          )}
        </button>
      </div>

      {/* Cryptographic Footer */}
      <div className="pt-3 border-t border-[#EDEBE7] flex items-center justify-center gap-2 text-[11px] text-[#8A8884] font-mono">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>NIST FIPS 203 ML-KEM-768 • GF(2^8) Shamir • RAM Zeroized</span>
      </div>
      </div>
    </div>
  );
}
