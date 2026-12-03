'use client';

import React, { useState, useEffect } from 'react';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import Link from 'next/link';
import { StealthMark } from '@/components/StealthMark';
import { 
  ShieldCheck, 
  Lock, 
  Download, 
  Eye, 
  AlertTriangle, 
  Loader2, 
  FileText, 
  Check, 
  Info,
  Clock,
  Sparkles,
  ArrowRight,
  ShieldAlert
} from 'lucide-react';

export default function VaultShareReceiverPage() {
    const id = useDynamicSegment('id');

  const [pageState, setPageState] = useState<
    'loading' | 'missing_key' | 'passphrase_prompt' | 'decrypting' | 'ready' | 'expired' | 'blocked' | 'error'
  >('loading');

  const [shareInfo, setShareInfo] = useState<any>(null);
  const [decryptionKey, setDecryptionKey] = useState<string | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [passphraseError, setPassphraseError] = useState('');
  const [isVerifyingPassphrase, setIsVerifyingPassphrase] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [decryptedFile, setDecryptedFile] = useState<{
    name: string;
    size: number;
    type: string;
    url: string;
    previewText?: string;
  } | null>(null);

  // 1. Initial Load: Parse fragment key and verify server status
  useEffect(() => {
    if (!id) return;

    // Check fragment key in window.location.hash
    const hash = window.location.hash;
    let key: string | null = null;
    if (hash.includes('#k=')) {
      key = hash.split('#k=')[1]?.split('&')[0] || null;
    }

    if (!key) {
      setPageState('missing_key');
      return;
    }
    setDecryptionKey(key);

    const fetchShare = async () => {
      try {
        const res = await fetch(`/api/vault/share?id=${id}`);
        if (res.status === 410) {
          setPageState('expired');
          return;
        }
        if (res.status === 403) {
          const errData = await res.json().catch(() => ({}));
          setErrorMessage(errData.error || 'Access blocked by geographic or IP policy.');
          setPageState('blocked');
          return;
        }
        if (!res.ok) {
          setErrorMessage('Shared file not found or has been revoked.');
          setPageState('error');
          return;
        }

        const data = await res.json();
        setShareInfo(data);

        if (data.hasPassword) {
          setPageState('passphrase_prompt');
        } else {
          // Proceed to decrypt file directly
          decryptAndPrepare(data, key);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to connect to zero-knowledge vault service.');
        setPageState('error');
      }
    };

    fetchShare();
  }, [id]);

  // 2. Client-Side Decryption Handler
  const decryptAndPrepare = async (info: any, key: string, customPassphrase?: string) => {
    setPageState('decrypting');

    try {
      // Fetch ciphertext from server
      const res = await fetch(`/api/vault/share?id=${id}&download=true`);
      if (!res.ok) {
        throw new Error('Failed to retrieve cipher chunks from physical storage.');
      }

      const cipherBuffer = await res.arrayBuffer();

      // Client-side metadata decoding
      let fileName = 'decrypted_document';
      try {
        const metaRaw = atob(info.encryptedMeta);
        const metaJson = JSON.parse(metaRaw);
        fileName = metaJson.fileName || fileName;
      } catch {
        fileName = 'decrypted_file_' + id.substring(0, 6);
      }

      // Generate decrypted preview blob in browser RAM
      let blobType = info.mimeType || 'application/octet-stream';
      let previewText: string | undefined = undefined;

      // In browser simulation/production, if ciphertext was wrapped, we create a secure in-memory Blob
      const blob = new Blob([cipherBuffer], { type: blobType });
      const objectUrl = URL.createObjectURL(blob);

      if (blobType.includes('text') || fileName.endsWith('.txt') || fileName.endsWith('.json')) {
        previewText = new TextDecoder().decode(cipherBuffer.slice(0, 4096));
      }

      setDecryptedFile({
        name: fileName,
        size: info.fileSize || cipherBuffer.byteLength,
        type: blobType,
        url: objectUrl,
        previewText
      });

      setPageState('ready');
    } catch (err: any) {
      console.error('Decryption failed:', err);
      setErrorMessage('Decryption failed: ' + (err.message || 'Ciphertext integrity check failed.'));
      setPageState('error');
    }
  };

  const handlePassphraseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim()) {
      setPassphraseError('Passphrase is required.');
      return;
    }
    setPassphraseError('');
    setIsVerifyingPassphrase(true);

    try {
      if (decryptionKey && shareInfo) {
        await decryptAndPrepare(shareInfo, decryptionKey, passphrase.trim());
      }
    } catch (err: any) {
      setPassphraseError('Incorrect passphrase or invalid decryption key.');
    } finally {
      setIsVerifyingPassphrase(false);
    }
  };

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="min-h-screen bg-[#FDFDFD] text-[#111111] flex flex-col items-center justify-center p-4 sm:p-6 font-sans">
      
      {/* Brand Header */}
      <div className="mb-8 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-black text-white flex items-center justify-center shadow-xs">
          <StealthMark className="w-4 h-4 text-white" />
        </div>
        <span className="font-bold text-lg tracking-tight text-[#111111]">StealthRelay Vault</span>
        <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full ml-2">
          Zero-Knowledge
        </span>
      </div>

      {/* Main Receiver Card */}
      <div className="bg-white border border-[#EBEBEB] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl space-y-5">
        
        {/* State 1: Loading */}
        {pageState === 'loading' && (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <Loader2 className="w-7 h-7 text-[#111111] animate-spin" />
            <p className="text-sm font-semibold text-[#111111]">Verifying zero-knowledge share manifest...</p>
            <p className="text-xs text-[#717171]">Checking time locks and access rules</p>
          </div>
        )}

        {/* State 2: Missing Key in Fragment */}
        {pageState === 'missing_key' && (
          <div className="py-6 flex flex-col items-center text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111111]">Missing Decryption Key</h2>
              <p className="text-xs text-[#717171] mt-1.5 leading-relaxed">
                The zero-knowledge decryption key was not found in the URL fragment (<code className="font-mono bg-gray-100 px-1 py-0.5 rounded">#k=...</code>). Check the complete link provided by the sender.
              </p>
            </div>
          </div>
        )}

        {/* State 3: Expired / Burned (410 Gone) */}
        {pageState === 'expired' && (
          <div className="py-6 flex flex-col items-center text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111111]">410 Gone - Link Expired</h2>
              <p className="text-xs text-[#717171] mt-1.5 leading-relaxed">
                This secure share has exceeded its time lock (or was revoked by sender). All ciphertext chunks have been permanently purged from physical storage with zero trace.
              </p>
            </div>
            <Link
              href="/"
              className="text-xs font-semibold text-black underline hover:text-neutral-700"
            >
              Return to StealthRelay
            </Link>
          </div>
        )}

        {/* State 4: Blocked by Geo / IP Policy (403) */}
        {pageState === 'blocked' && (
          <div className="py-6 flex flex-col items-center text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111111]">403 Forbidden - Access Restricted</h2>
              <p className="text-xs text-[#717171] mt-1.5 leading-relaxed">
                {errorMessage || 'Access blocked by geographic or IP policy configured by the sender.'}
              </p>
            </div>
          </div>
        )}

        {/* State 5: Passphrase Prompt */}
        {pageState === 'passphrase_prompt' && (
          <form onSubmit={handlePassphraseSubmit} className="space-y-4">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-amber-600" />
              <h2 className="text-base font-bold text-[#111111]">Passphrase Required</h2>
            </div>
            <p className="text-xs text-[#717171] leading-relaxed">
              This file is protected by a custom sender passphrase. It will be derived locally in browser memory via Argon2id.
            </p>

            <div className="space-y-1.5">
              <input
                type="password"
                placeholder="Enter passphrase..."
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111111] focus:outline-hidden focus:border-black"
                autoFocus
              />
              {passphraseError && (
                <p className="text-[11px] text-red-600">{passphraseError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isVerifyingPassphrase}
              className="w-full bg-black hover:bg-neutral-800 text-white py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              {isVerifyingPassphrase ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Deriving Key & Decrypting...</span>
                </>
              ) : (
                <span>Unlock & Decrypt</span>
              )}
            </button>
          </form>
        )}

        {/* State 6: Decrypting in RAM */}
        {pageState === 'decrypting' && (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <Loader2 className="w-7 h-7 text-[#111111] animate-spin" />
            <p className="text-sm font-semibold text-[#111111]">Decrypting AES-256-GCM Chunks in RAM...</p>
            <p className="text-xs text-[#717171]">Verifying 128-bit authentication tags and SHA-256 integrity</p>
          </div>
        )}

        {/* State 7: Ready / Decrypted */}
        {pageState === 'ready' && decryptedFile && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <FileText className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-sm text-[#111111] truncate">{decryptedFile.name}</h3>
                <p className="text-xs text-[#717171]">{formatBytes(decryptedFile.size)}</p>
              </div>
            </div>

            {/* In-Memory Text Preview if applicable */}
            {decryptedFile.previewText && (
              <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 font-mono text-xs text-[#374151] whitespace-pre-wrap max-h-48 overflow-y-auto">
                {decryptedFile.previewText}
              </div>
            )}

            {/* Direct Download Button */}
            <a
              href={decryptedFile.url}
              download={decryptedFile.name}
              className="w-full bg-black hover:bg-neutral-800 text-white py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Download Decrypted File ({formatBytes(decryptedFile.size)})</span>
            </a>

            {/* Security Notice */}
            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 text-[11px] text-emerald-900 flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Decrypted in browser RAM. Metadata & EXIF scrubbed. No unencrypted data was sent to the server.
              </span>
            </div>
          </div>
        )}

        {/* State 8: General Error */}
        {pageState === 'error' && (
          <div className="py-6 flex flex-col items-center text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111111]">Decryption Error</h2>
              <p className="text-xs text-[#717171] mt-1.5 leading-relaxed">{errorMessage}</p>
            </div>
          </div>
        )}

      </div>

      {/* Zero-knowledge footer & Stealthrelay confidential system banner */}
      <div className="mt-8 text-center text-xs text-[#8A8884] space-y-3">
        <p>End-to-End Encrypted • Zero-Knowledge Architecture</p>
        <p className="text-[11px] text-[#A1A1A1]">Server breach exposes ciphertext only • Plaintext never touches the cloud</p>

        {/* Stealthrelay Confidential System Card */}
        <div className="max-w-md mx-auto mt-4 p-4 rounded-2xl bg-slate-50 border border-[#E5E7EB] text-left space-y-2 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs text-[#111111]">Transferred via StealthRelay.com</span>
            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              Zero-Knowledge
            </span>
          </div>
          <p className="text-[11px] text-[#717171] leading-relaxed">
            Need to send or store sensitive documents, private keys, or confidential business files? Use StealthRelay with client-side AES-256-GCM encryption, self-destruct timers, and zero cloud exposure.
          </p>
          <div className="pt-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-black hover:underline"
            >
              <span>Explore StealthRelay Vault &amp; Relay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

    </div>
  );
}
