'use client';

import { useState, useEffect, useRef } from 'react';
import { Key, CheckCircle2, Loader2, Download, ChevronRight, AlertTriangle, Copy, Lock, Shield } from 'lucide-react';
import type { WorkerMessage, WorkerResponse } from '../workers/securityEngine.worker';
import { useVault } from './VaultProvider';
import SovereignLockModal from './SovereignLockModal';
import { getSovereignLockdownState } from '../lib/sovereignSessionLock';
import { getOrInitSovereignProductKey } from '../lib/shamirCrypto';

export default function VaultSetup({ onComplete }: { onComplete: () => void }) {
  const { setVaultKey } = useVault();
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isSessionLocked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return getSovereignLockdownState().isLocked;
  });
  
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Recovery Phrase, 2: Password, 3: Done
  const [mnemonic, setMnemonic] = useState<string>('');
  const [saltStr, setSaltStr] = useState('');
  const [salt2Str, setSalt2Str] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressStatus, setProgressStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [backedUp, setBackedUp] = useState(false);

  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('../workers/securityEngine.worker.ts', import.meta.url));
    
    workerRef.current.onerror = (err) => {
      console.error("Worker crash:", err);
      setError("Security Engine error: " + err.message);
    };

    workerRef.current.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (data.type === 'MNEMONIC_RESULT') {
        setMnemonic(data.mnemonic);
        setSaltStr(data.saltStr);
        setSalt2Str(data.salt2Str);
      } else if (data.type === 'PROGRESS') {
        setProgressStatus(data.status);
      } else if (data.type === 'VAULT_INIT_RESULT') {
        handleBackendRegistration(data);
      } else if (data.type === 'ERROR') {
        setError(data.message);
        setIsProcessing(false);
      }
    };

    workerRef.current.postMessage({ type: 'VAULT_GENERATE_MNEMONIC' });

    return () => workerRef.current?.terminate();
  }, []);

  if (isSessionLocked) {
    const restoreSession = async () => {
      const initialized = await getOrInitSovereignProductKey('vault');
      if (initialized?.keyBase64) {
        setVaultKey(initialized.keyBase64);
      }
      onComplete();
    };
    return (
      <SovereignLockModal
        isOpen={true}
        productName="Stealth Relay"
        pinValue={pinInput}
        onPinChange={(v) => {
          setPinInput(v);
          if (pinError) setPinError('');
        }}
        error={pinError}
        onUnlock={(e) => {
          e.preventDefault();
          if (pinInput.trim().length < 4) {
            setPinError('Enter at least 4 characters to unlock.');
            return;
          }
          void restoreSession();
        }}
        onBypass={() => void restoreSession()}
      />
    );
  }

  const handleDownloadBackup = () => {
    const blob = new Blob([`STEALTHRELAY RECOVERY KEY\n\nKeep this safe. Anyone with this 24-word phrase can access your vault.\n\nRecovery Mnemonic (BIP39 256-bit entropy):\n${mnemonic}`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'StealthRelay_Recovery_Phrase.txt';
    a.click();
    URL.revokeObjectURL(url);
    setBackedUp(true);
    setError(null);
  };

  const handleCopyToClipboard = () => {
    navigator.clipboard.writeText(mnemonic);
    setBackedUp(true);
    setError(null);
  };

  const startInitialization = async () => {
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsProcessing(true);
    setProgressStatus("Deriving KEK via Argon2id (m=64MB, t=3, p=1)...");
    workerRef.current?.postMessage({
      type: 'VAULT_INITIALIZE',
      password,
      mnemonic,
      saltStr,
      salt2Str
    } as WorkerMessage);
  };

  const handleBackendRegistration = async (initData: any) => {
    try {
      const normalized = mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
      const recSalt = String(initData.salt2 || initData.salt || '');
      let recovery_mnemonic_hash = '';
      if (normalized && recSalt && typeof crypto !== 'undefined' && crypto.subtle) {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(`STEALTH_REC_LOGIN:${recSalt}:${normalized}`)
        );
        recovery_mnemonic_hash = Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      }

      const res = await fetch('/api/vault/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          salt: initData.salt,
          salt2: initData.salt2,
          wrapped_vault_key_pwd: initData.wrappedKeyPwd.key,
          iv_pwd: initData.wrappedKeyPwd.iv,
          wrapped_vault_key_rec: initData.wrappedKeyRec.key,
          iv_rec: initData.wrappedKeyRec.iv,
          recovery_mnemonic_hash
        })
      });

      if (!res.ok) throw new Error("Failed to save encrypted vault profile to server.");

      setVaultKey(initData.rawVaultKeyBase64);
      setStep(3);
      setIsProcessing(false);
    } catch (err: any) {
      setError(err.message);
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full max-w-xl mx-auto bg-white border border-[#EDEBE7] rounded-3xl shadow-[0_10px_30px_rgba(0,0,0,0.04)] p-8 md:p-12 my-8 text-center font-sans">
      
      {step === 1 && (
        <div className="space-y-6">
          <div className="w-14 h-14 bg-[#F6F5F3] rounded-full flex items-center justify-center mx-auto text-[#111111]">
            <Shield className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-[#111111] tracking-tight">Configure Secure Vault</h2>
          <p className="text-[#8A8884] max-w-md mx-auto text-xs leading-relaxed">
            Your vault uses zero-knowledge encryption. We cannot recover your files if you lose both credentials. Save this 24-word recovery phrase.
          </p>
          
          <div className="p-5 bg-[#F6F5F3] border border-[#EDEBE7] rounded-2xl text-left">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {(mnemonic || '...').split(' ').map((word, idx) => (
                <div key={idx} className="flex text-xs items-center bg-white px-2 py-1.5 rounded-lg border border-[#EDEBE7]">
                  <span className="text-[#8A8884] mr-1.5 w-4 text-right text-[10px]">{idx + 1}.</span>
                  <span className="text-[#111111] font-mono font-medium truncate">{word || '...'}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button 
              type="button"
              onClick={handleDownloadBackup}
              className="flex items-center justify-center px-4 py-2.5 bg-[#F6F5F3] hover:bg-[#F0EFED] border border-[#EDEBE7] text-xs font-semibold rounded-xl text-[#111111] transition"
            >
              <Download className="w-3.5 h-3.5 mr-2" /> Download Key File
            </button>
            <button 
              type="button"
              onClick={handleCopyToClipboard}
              className="flex items-center justify-center px-4 py-2.5 bg-[#F6F5F3] hover:bg-[#F0EFED] border border-[#EDEBE7] text-xs font-semibold rounded-xl text-[#111111] transition"
            >
              <Copy className="w-3.5 h-3.5 mr-2" /> Copy to Clipboard
            </button>
          </div>

          {error && (
            <p className="text-red-600 text-xs flex items-center justify-center font-medium">
              <AlertTriangle className="w-4 h-4 mr-1.5" /> {error}
            </p>
          )}

          <button 
            type="button"
            onClick={() => backedUp ? setStep(2) : setError("Please backup the recovery phrase first.")}
            className={`w-full py-3.5 px-4 rounded-xl font-bold transition flex items-center justify-center text-xs uppercase tracking-wider ${
              backedUp ? 'bg-[#111111] text-white hover:bg-black cursor-pointer' : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            I Saved It Safely <ChevronRight className="w-4 h-4 ml-1.5" />
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <div className="w-14 h-14 bg-[#F6F5F3] rounded-full flex items-center justify-center mx-auto text-[#111111]">
            <Key className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold text-[#111111] tracking-tight">Set Master Password</h2>
          <p className="text-[#8A8884] text-xs max-w-sm mx-auto">
            Used to decrypt your local browser session for daily access.
          </p>

          <div className="space-y-4 text-left">
            <div>
              <label className="text-xs font-semibold text-[#111111] block mb-1.5">Master Password</label>
              <input 
                type="password" 
                value={password} 
                onChange={e => setPassword(e.target.value)} 
                placeholder="At least 8 characters"
                className="w-full h-11 bg-white border border-[#EDEBE7] rounded-xl px-3.5 text-[#111111] placeholder-[#8A8884] text-xs focus:outline-none focus:border-[#111111] transition"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#111111] block mb-1.5">Confirm Password</label>
              <input 
                type="password" 
                value={confirmPassword} 
                onChange={e => setConfirmPassword(e.target.value)} 
                placeholder="Re-enter password"
                className="w-full h-11 bg-white border border-[#EDEBE7] rounded-xl px-3.5 text-[#111111] placeholder-[#8A8884] text-xs focus:outline-none focus:border-[#111111] transition"
              />
            </div>
          </div>

          {error && (
            <p className="text-red-600 text-xs flex items-center justify-center font-medium">
              <AlertTriangle className="w-4 h-4 mr-1.5" /> {error}
            </p>
          )}

          <button 
            type="button"
            onClick={startInitialization}
            disabled={isProcessing || !password}
            className="w-full bg-[#111111] hover:bg-black text-white py-3.5 px-4 rounded-xl font-bold transition flex items-center justify-center text-xs uppercase tracking-wider disabled:opacity-40"
          >
            {isProcessing ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> {progressStatus || 'Deriving Argon2id KEK...'}</>
            ) : (
              <><Lock className="w-4 h-4 mr-2" /> Complete Setup</>
            )}
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-6">
          <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto text-emerald-600 mb-2">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-[#111111] tracking-tight">Vault Ready</h2>
          <p className="text-[#8A8884] text-xs leading-relaxed max-w-sm mx-auto">
            Your zero-knowledge encrypted storage is now activated.
          </p>
          
          <button 
            type="button"
            onClick={onComplete}
            className="w-full bg-[#111111] hover:bg-black text-white py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition"
          >
            Open Vault
          </button>
        </div>
      )}
    </div>
  );
}
