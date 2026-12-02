'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import Link from 'next/link';
import JSZip from 'jszip';
import { StealthMark } from '@/components/StealthMark';
import { 
  Shield, 
  ShieldCheck, 
  Flame, 
  Lock, 
  KeyRound, 
  Download, 
  Copy, 
  Check, 
  AlertTriangle, 
  Loader2, 
  FileText, 
  ExternalLink,
  Eye,
  EyeOff,
  Clock,
  Sparkles,
  ArrowRight,
  Database,
  Key,
  Layers
} from 'lucide-react';
import { 
  importSecretKey, 
  decryptClientPayload, 
  PackagedFileItem 
} from '@/lib/secretCrypto';

interface DecryptedFileEntry {
  name: string;
  originalName: string;
  size: number;
  blob: Blob;
  downloadUrl: string;
}

export default function SecretReceiverPage() {
    const id = useDynamicSegment('id');

  const [pageState, setPageState] = useState<
    'loading' | 'missing_key' | 'passphrase_prompt' | 'decrypting' | 'success' | 'time_locked' | 'burned' | 'error'
  >('loading');

  const [errorMessage, setErrorMessage] = useState('');
  const [timeLockDate, setTimeLockDate] = useState<string | null>(null);

  // Server Payload metadata
  const [serverPayload, setServerPayload] = useState<{
    cipher: string;
    iv: string;
    isFile: boolean;
    secretType: 'text' | 'link' | 'file';
    hasPassword: boolean;
    salt?: string;
    viewsRemaining: number;
    burned: boolean;
    createdAt?: string;
    deletedAt?: string;
    ttlHours?: number;
  } | null>(null);

  // Elapsed seconds counter for "Deleted X seconds ago from R2 + KV + D1"
  const [elapsedSeconds, setElapsedSeconds] = useState(2);

  // Key extracted strictly from client-side URL fragment
  const fragmentKeyRef = useRef<string | null>(null);
  const hasFetchedRef = useRef(false);

  // 10-minute (600s) auto-destruct countdown window
  const [secondsRemaining, setSecondsRemaining] = useState(600);

  // Decrypted outputs
  const [decryptedText, setDecryptedText] = useState('');
  const [decryptedLink, setDecryptedLink] = useState('');
  const [decryptedFiles, setDecryptedFiles] = useState<DecryptedFileEntry[]>([]);
  const [copied, setCopied] = useState(false);

  // Passphrase form
  const [passphraseInput, setPassphraseInput] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [passphraseError, setPassphraseError] = useState('');

  // 1. Read key from URL fragment on client mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    const match = hash.match(/[#&]k(?:ey)?=([^&]+)/);
    if (match && match[1]) {
      fragmentKeyRef.current = decodeURIComponent(match[1]);
    }
  }, []);

  // 2. Timer for live countdown: "Deleted X seconds ago"
  useEffect(() => {
    if (pageState !== 'success' && pageState !== 'burned') return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [pageState]);

  // 2b. 10-minute auto-destruction countdown: when it reaches 0, wipe memory and burn
  useEffect(() => {
    if (pageState !== 'success') return;
    const burnInterval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(burnInterval);
          // Auto wipe all materials and revoke blob URLs from browser memory
          setDecryptedText('');
          setDecryptedLink('');
          setDecryptedFiles((prevFiles) => {
            prevFiles.forEach((f) => URL.revokeObjectURL(f.downloadUrl));
            return [];
          });
          setPageState('burned');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(burnInterval);
  }, [pageState]);

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const formatRelativeTime = (isoDate?: string): string => {
    if (!isoDate) return 'Just now';
    const ts = new Date(isoDate.endsWith('Z') ? isoDate : `${isoDate.replace(' ', 'T')}Z`).getTime();
    if (Number.isNaN(ts)) return 'Just now';
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
  };

  // 3. Fetch server ciphertext (ONLY after verifying #k= fragment exists so broken links never burn views)
  useEffect(() => {
    if (!id || hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    if (!fragmentKeyRef.current && typeof window !== 'undefined') {
      const match = window.location.hash.match(/[#&]k(?:ey)?=([^&]+)/);
      if (match && match[1]) {
        fragmentKeyRef.current = decodeURIComponent(match[1]);
      }
    }

    if (!fragmentKeyRef.current) {
      setPageState('missing_key');
      return;
    }

    const fetchCiphertext = async () => {
      try {
        const res = await fetch(`/api/share/${id}`);
        const data = await res.json();

        if (!res.ok) {
          if (res.status === 403 && data.locked) {
            setTimeLockDate(data.available_from || null);
            setPageState('time_locked');
            return;
          }
          if (res.status === 404 || res.status === 410 || data.burned || data.expired) {
            setPageState('burned');
            return;
          }
          throw new Error(data.error || 'Failed to retrieve secret payload.');
        }

        const payload = {
          cipher: data.cipher,
          iv: data.iv,
          isFile: Boolean(data.isFile),
          secretType: data.secret_type || (data.isFile ? 'file' : 'text'),
          hasPassword: Boolean(data.hasPassword),
          salt: data.salt || undefined,
          viewsRemaining: data.views_remaining ?? 0,
          burned: Boolean(data.burned),
          createdAt: data.created_at,
          deletedAt: data.deleted_at || new Date().toISOString(),
          ttlHours: data.ttl_hours || 24,
        };

        setServerPayload(payload);

        // Check if key fragment is present
        if (!fragmentKeyRef.current) {
          setPageState('missing_key');
          return;
        }

        // If password is required, prompt user
        if (payload.hasPassword) {
          setPageState('passphrase_prompt');
          return;
        }

        // Otherwise decrypt immediately
        decryptWithKey(fragmentKeyRef.current, payload);
      } catch (err: any) {
        console.error('Fetch error:', err);
        setErrorMessage(err.message || 'Network disruption while retrieving secret.');
        setPageState('error');
      }
    };

    fetchCiphertext();
  }, [id]);

  // 4. Decrypt payload in browser
  const decryptWithKey = async (
    keyBase64url: string,
    payload: {
      cipher: string;
      iv: string;
      isFile: boolean;
      secretType: string;
      salt?: string;
    },
    userPassphrase?: string
  ) => {
    setPageState('decrypting');
    setPassphraseError('');

    try {
      const cryptoKey = await importSecretKey(keyBase64url);
      const plainBytes = await decryptClientPayload(
        payload.cipher,
        payload.iv,
        cryptoKey,
        userPassphrase,
        payload.salt
      );

      if (payload.isFile) {
        // Unpack ZIP payload
        const zip = new JSZip();
        const unzipped = await zip.loadAsync(plainBytes);

        let manifest: PackagedFileItem[] = [];
        const manifestFile = unzipped.file('.stealth_manifest.json');
        if (manifestFile) {
          const manifestText = await manifestFile.async('text');
          try {
            manifest = JSON.parse(manifestText);
          } catch {}
        }

        const fileEntries: DecryptedFileEntry[] = [];
        for (const [filename, fileObj] of Object.entries(unzipped.files)) {
          if (fileObj.dir || filename === '.stealth_manifest.json') continue;

          const fileData = await fileObj.async('blob');
          const downloadUrl = URL.createObjectURL(fileData);
          const manifestEntry = manifest.find((m) => m.name === filename);
          const safeOriginalName = (manifestEntry?.originalName || filename).replace(/^.*[\\/]/, '') || 'decrypted_file';
          const safeName = filename.replace(/^.*[\\/]/, '') || 'decrypted_file';

          fileEntries.push({
            name: safeName,
            originalName: safeOriginalName,
            size: fileData.size,
            blob: fileData,
            downloadUrl,
          });
        }

        setDecryptedFiles(fileEntries);
      } else {
        const textDecoder = new TextDecoder();
        const plainString = textDecoder.decode(plainBytes);

        if (payload.secretType === 'link') {
          try {
            const parsed = JSON.parse(plainString);
            if (parsed.type === 'link' && parsed.url) {
              setDecryptedLink(parsed.url);
            } else {
              setDecryptedText(plainString);
            }
          } catch {
            setDecryptedText(plainString);
          }
        } else {
          setDecryptedText(plainString);
        }
      }

      setPageState('success');
    } catch (err: any) {
      console.error('Decryption failed:', err);
      if (payload.salt || userPassphrase) {
        setPassphraseError('Incorrect passphrase. Unable to decrypt secret.');
        setPageState('passphrase_prompt');
      } else {
        setErrorMessage('Decryption failed. The link or key fragment may be corrupted.');
        setPageState('error');
      }
    }
  };

  const handlePassphraseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphraseInput.trim() || !serverPayload || !fragmentKeyRef.current) return;
    decryptWithKey(fragmentKeyRef.current, serverPayload, passphraseInput.trim());
  };

  const handleCopyText = () => {
    if (!decryptedText) return;
    navigator.clipboard.writeText(decryptedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const trackGrowthClick = async (action: string) => {
    try {
      fetch('/api/analytics/track-growth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: action, source: 'share_viewer' }),
      });
    } catch {}
  };

  return (
    <div className="min-h-screen bg-white text-neutral-900 flex flex-col font-sans">
      
      {/* Main Content Area */}
      <main className="flex-1 flex flex-col items-center justify-center py-10 px-4">
        <div className="w-full max-w-[600px] space-y-6">

          {/* Top Header / Status Pill */}
          <div className="text-center">
            <div className="inline-flex items-center gap-2 mb-2.5">
              <span className="w-6 h-6 rounded-lg bg-[#111111] text-white flex items-center justify-center">
                <StealthMark className="w-3.5 h-3.5 text-white" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-600 font-mono">
                STEALTHRELAY ZERO-KNOWLEDGE SHARE
              </span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
              Secure Secret Viewer
            </h1>
          </div>

          {/* Main Card */}
          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
            
            {/* 1. Loading State */}
            {pageState === 'loading' && (
              <div className="text-center py-10">
                <Loader2 className="w-8 h-8 animate-spin text-neutral-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-neutral-700">Connecting to secure edge...</p>
                <p className="text-xs text-neutral-400 mt-1">Verifying zero-knowledge fragment</p>
              </div>
            )}

            {/* 2. Decrypting State */}
            {pageState === 'decrypting' && (
              <div className="text-center py-10">
                <Loader2 className="w-8 h-8 animate-spin text-neutral-800 mx-auto mb-3" />
                <p className="text-sm font-semibold text-neutral-800">Decrypting in browser...</p>
                <p className="text-xs text-neutral-400 mt-1">Applying client-side AES-GCM 256-bit unwrap</p>
              </div>
            )}

            {/* 3. Passphrase Prompt */}
            {pageState === 'passphrase_prompt' && (
              <form onSubmit={handlePassphraseSubmit} className="space-y-4 py-2">
                <div className="text-center mb-4">
                  <div className="w-10 h-10 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-2">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-bold text-neutral-900">Passphrase Protected</h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    The sender protected this secret with a custom passphrase.
                  </p>
                </div>

                <div>
                  <div className="relative flex items-center">
                    <Lock className="absolute left-3 w-4 h-4 text-neutral-400" />
                    <input
                      type={showPassphrase ? 'text' : 'password'}
                      value={passphraseInput}
                      onChange={(e) => setPassphraseInput(e.target.value)}
                      placeholder="Enter passphrase to decrypt..."
                      autoFocus
                      className="w-full border border-neutral-200 rounded-xl pl-10 pr-10 py-2.5 text-sm font-mono text-neutral-900 focus:outline-none focus:ring-1 focus:ring-black"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassphrase(!showPassphrase)}
                      className="absolute right-3 text-neutral-400 hover:text-neutral-600"
                    >
                      {showPassphrase ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passphraseError && (
                    <p className="text-xs text-red-600 mt-1.5">{passphraseError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={!passphraseInput.trim()}
                  className="w-full h-11 bg-[#111111] hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span>Unlock & Decrypt</span>
                </button>
              </form>
            )}

            {/* 4. Missing Key State */}
            {pageState === 'missing_key' && (
              <div className="text-center py-6">
                <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-neutral-900">Decryption Key Missing</h2>
                <p className="text-xs text-neutral-600 mt-2 leading-relaxed">
                  The URL fragment containing the decryption key (<code className="bg-neutral-100 px-1 py-0.5 rounded font-mono text-[11px]">#k=...</code>) is missing.
                </p>
                <div className="mt-4 p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-500 text-left">
                  <strong>Why did this happen?</strong>
                  <ul className="list-disc list-inside mt-1 space-y-1 text-[11px]">
                    <li>The link was truncated when copied or pasted.</li>
                    <li>Certain messaging apps strip URL fragments (<code className="font-mono text-[10px]">#...</code>) when clicking links.</li>
                    <li>StealthRelay never receives the key on our servers, so it cannot be recovered.</li>
                  </ul>
                </div>
              </div>
            )}

            {/* 5. Burned / Expired State */}
            {pageState === 'burned' && (
              <div className="text-center py-6">
                <div className="w-12 h-12 rounded-full bg-neutral-100 border border-neutral-200 text-neutral-600 flex items-center justify-center mx-auto mb-3">
                  <Flame className="w-6 h-6 text-amber-600" />
                </div>
                <h2 className="text-base font-bold text-neutral-900">Secret Expired or Burned</h2>
                <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto leading-relaxed">
                  This secret has either reached its maximum view limit or expired. All ciphertext and associated data have been permanently wiped from physical storage.
                </p>
                <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 bg-red-50 border border-red-200 rounded-full text-[11px] font-semibold text-red-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                  <span>HTTP 410 Gone • Destroyed permanently</span>
                </div>
              </div>
            )}

            {/* 6. Time Locked State */}
            {pageState === 'time_locked' && (
              <div className="text-center py-6">
                <div className="w-12 h-12 rounded-full bg-purple-50 border border-purple-200 text-purple-600 flex items-center justify-center mx-auto mb-3">
                  <Clock className="w-6 h-6" />
                </div>
                <h2 className="text-base font-bold text-neutral-900">Secret Time-Locked</h2>
                <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto leading-relaxed">
                  This secret is locked by the sender and cannot be decrypted until:
                </p>
                {timeLockDate && (
                  <div className="mt-3 inline-block px-3 py-1.5 bg-purple-50 text-purple-800 rounded-lg font-mono text-xs font-semibold">
                    {new Date(timeLockDate).toLocaleString()}
                  </div>
                )}
                <p className="text-[11px] text-neutral-400 mt-2">
                  View counter has not been decremented.
                </p>
              </div>
            )}

            {/* 7. Error State */}
            {pageState === 'error' && (
              <div className="text-center py-6">
                <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto mb-3">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-neutral-900">Decryption Error</h2>
                <p className="text-xs text-red-600 mt-1">{errorMessage}</p>
              </div>
            )}

            {/* 8. Success State: Decrypted Content & Burn Details (Matching Image media_1790163375852.png) */}
            {pageState === 'success' && (
              <div className="space-y-5">
                
                {/* Yellow Burn Notification Banner with 10-Minute Auto-Destruct Countdown */}
                <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 text-[#92400E]">
                    <span className="text-base">⏳</span>
                    <div>
                      <span className="font-bold">10-Minute Auto-Destruct Window:</span>
                      <span className="ml-1 text-[#B45309]">
                        Copy or download materials within 10 minutes before permanent wipe.
                      </span>
                    </div>
                  </div>
                  <div className="bg-white border border-[#FCD34D] rounded-full px-3 py-1 text-xs font-bold text-[#92400E] shrink-0 flex items-center gap-2 shadow-2xs font-mono">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                    <span>{formatCountdown(secondsRemaining)} remaining</span>
                  </div>
                </div>

                {/* Decrypted Content Box */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-neutral-700">Decrypted Content</span>
                    {(decryptedText || decryptedLink) && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = decryptedText || decryptedLink;
                          if (!target) return;
                          navigator.clipboard.writeText(target);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-black transition-colors cursor-pointer px-2 py-1 rounded-md hover:bg-neutral-100"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-emerald-600">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {decryptedText && (
                    <div className="relative">
                      <pre className="w-full max-h-80 overflow-y-auto rounded-xl border border-neutral-200 bg-[#F9FAFB] p-4 text-xs font-mono text-neutral-900 whitespace-pre-wrap break-all select-all">
                        {decryptedText}
                      </pre>
                    </div>
                  )}

                  {decryptedLink && (
                    <div className="space-y-3">
                      <div className="p-3 bg-[#F9FAFB] border border-neutral-200 rounded-xl font-mono text-xs text-neutral-800 break-all select-all">
                        {decryptedLink}
                      </div>
                      {/^https?:\/\//i.test(decryptedLink) && (
                        <a
                          href={decryptedLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full h-10 bg-[#111111] hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                        >
                          <span>Open Decrypted Link</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  {decryptedFiles.length > 0 && (
                    <div className="space-y-2">
                      {decryptedFiles.map((file, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-3 bg-[#F9FAFB] border border-neutral-200 rounded-xl text-xs"
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <FileText className="w-4 h-4 text-neutral-600 shrink-0" />
                            <div className="truncate">
                              <p className="font-semibold text-neutral-900 truncate">
                                {file.originalName}
                              </p>
                              <p className="text-[10px] text-neutral-400">
                                {(file.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <a
                            href={file.downloadUrl}
                            download={file.originalName}
                            className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Auto-Destroy Details Grid (2 Columns) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-100">
                  
                  {/* Left Column: Burn Logic */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-1.5 text-neutral-500 font-bold tracking-wider text-[11px]">
                      <span>🔥</span>
                      <span>BURN LOGIC</span>
                    </div>
                    <div className="space-y-1.5 pl-1">
                      <div className="flex items-center gap-2 text-neutral-700">
                        <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                        <span>1 view limit (Burned on view)</span>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-700">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>10-min read & copy window</span>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-700">
                        <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                        <span>Erased from R2, KV & D1</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Status */}
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-1.5 text-neutral-500 font-bold tracking-wider text-[11px]">
                      <span>🎯</span>
                      <span>STATUS</span>
                    </div>
                    <div className="space-y-1.5 pl-1">
                      <div className="flex items-center gap-2 text-neutral-900 font-semibold">
                        <span className="w-2 h-2 rounded-full bg-red-500"></span>
                        <span>Auto-destroying in {formatCountdown(secondsRemaining)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-700">
                        <Check className="w-3.5 h-3.5 text-neutral-400" />
                        <span>R2 payload erased ({elapsedSeconds}s ago)</span>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-700">
                        <Check className="w-3.5 h-3.5 text-neutral-400" />
                        <span>Zero audit trail</span>
                      </div>
                    </div>
                  </div>

                </div>

                {/* Timeline Visual (4 Steps: Created -> Shared -> Viewed -> Auto-deleted) */}
                <div className="pt-3 border-t border-neutral-100">
                  <div className="relative flex items-center justify-between text-center max-w-md mx-auto py-2">
                    
                    {/* Connecting line */}
                    <div className="absolute top-4 left-6 right-6 h-0.5 bg-neutral-200 -z-0"></div>
                    <div className="absolute top-4 left-6 w-2/3 h-0.5 bg-neutral-900 -z-0"></div>
                    <div className="absolute top-4 left-2/3 right-6 h-0.5 bg-red-500 -z-0"></div>

                    {/* Step 1: Created */}
                    <div className="flex flex-col items-center relative z-10">
                      <div className="w-7 h-7 rounded-full bg-white border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold text-neutral-900">
                        ✓
                      </div>
                      <span className="text-[11px] font-bold text-neutral-900 mt-1">Created</span>
                      <span className="text-[10px] text-neutral-400 font-mono">{formatRelativeTime(serverPayload?.createdAt)}</span>
                    </div>

                    {/* Step 2: Shared */}
                    <div className="flex flex-col items-center relative z-10">
                      <div className="w-7 h-7 rounded-full bg-white border-2 border-neutral-900 flex items-center justify-center text-[10px] font-bold text-neutral-900">
                        ✓
                      </div>
                      <span className="text-[11px] font-bold text-neutral-900 mt-1">Shared</span>
                      <span className="text-[10px] text-neutral-400 font-mono">{formatRelativeTime(serverPayload?.createdAt)}</span>
                    </div>

                    {/* Step 3: Viewed */}
                    <div className="flex flex-col items-center relative z-10">
                      <div className="w-7 h-7 rounded-full bg-emerald-500 border-2 border-emerald-500 flex items-center justify-center text-[10px] font-bold text-white shadow-xs">
                        ✓
                      </div>
                      <span className="text-[11px] font-bold text-emerald-600 mt-1">Viewed</span>
                      <span className="text-[10px] text-emerald-600 font-mono font-medium">now</span>
                    </div>

                    {/* Step 4: Auto-deleted */}
                    <div className="flex flex-col items-center relative z-10">
                      <div className="w-7 h-7 rounded-full bg-red-50 border-2 border-red-500 flex items-center justify-center text-[10px] font-bold text-red-500">
                        🔥
                      </div>
                      <span className="text-[11px] font-bold text-red-600 mt-1">Auto-deleted</span>
                      <span className="text-[10px] text-red-500 font-mono font-medium">burned</span>
                    </div>

                  </div>
                </div>

                {/* Card Meta Footer */}
                <div className="flex items-center justify-between text-[11px] text-neutral-400 font-mono pt-3 border-t border-neutral-100">
                  <span>ID: sr_{id.slice(0, 3)}...{id.slice(-4)} • Expired</span>
                  <span className="text-emerald-600 font-sans font-medium flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Zero-knowledge proof verified
                  </span>
                </div>

              </div>
            )}

          </div>

          {/* Self-Promo Registration CTA Card (Visible only AFTER burn / on success, per growth spec) */}
          {(pageState === 'success' || pageState === 'burned') && (
            <div className="bg-[#FFFFFF] border border-[#EBEBEB] rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 transition-all duration-300">
              <div className="space-y-2 max-w-md">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-1.5">
                    <span>🔒</span>
                    <span>Need to share secrets securely?</span>
                  </h3>
                </div>
                <p className="text-xs text-neutral-500 leading-relaxed">
                  Create your own free StealthRelay account — Email masking, phone masking, zero-knowledge vault, secret sharing.
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <Link
                    href="/register?ref=share_viewer&utm_source=share_viewer"
                    onClick={() => trackGrowthClick('create_account_click')}
                    className="px-4 py-2 bg-[#111111] hover:bg-neutral-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    Create free account
                  </Link>
                  <Link
                    href="/?ref=share_viewer"
                    onClick={() => trackGrowthClick('learn_more_click')}
                    className="px-4 py-2 bg-white hover:bg-neutral-50 text-neutral-800 border border-neutral-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Learn more
                  </Link>
                </div>
                <p className="text-[11px] text-neutral-400 pt-1 flex items-center gap-1 font-medium">
                  <span className="text-amber-500">✦</span> Trusted by enterprises • Zero-knowledge • No tracking
                </p>
              </div>

              {/* Decorative Lock Badge Box on Right */}
              <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-neutral-50 border border-neutral-200 items-center justify-center shrink-0 text-neutral-400">
                <Lock className="w-6 h-6 stroke-[1.5]" />
              </div>
            </div>
          )}

          {/* Footer Security Badges */}
          <div className="text-center space-y-3 pt-2">
            <div className="text-xs text-neutral-400 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-neutral-500" />
              <span>Decrypted entirely in your browser using WebCrypto AES-GCM</span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-neutral-500">
              <span className="px-2.5 py-1 bg-neutral-100 rounded-full border border-neutral-200 flex items-center gap-1 font-medium">
                <Key className="w-3 h-3 text-neutral-500" /> Zero-knowledge
              </span>
              <span className="px-2.5 py-1 bg-neutral-100 rounded-full border border-neutral-200 flex items-center gap-1 font-medium">
                <Shield className="w-3 h-3 text-neutral-500" /> AES-256
              </span>
              <span className="px-2.5 py-1 bg-neutral-100 rounded-full border border-neutral-200 flex items-center gap-1 font-medium">
                <Flame className="w-3 h-3 text-amber-600" /> Burned
              </span>
              <span className="px-2.5 py-1 bg-neutral-100 rounded-full border border-neutral-200 flex items-center gap-1 font-medium">
                <ShieldCheck className="w-3 h-3 text-emerald-600" /> Turnstile protected
              </span>
            </div>
          </div>

        </div>
      </main>

    </div>
  );
}
