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
  FileText, 
  CheckSquare, 
  Square,
  Clock,
  Sparkles
} from 'lucide-react';
import { decryptNotePayload, importEphemeralKeyUrl, NotePayload } from '@/lib/notesCrypto';
import { StealthMark } from '@/components/StealthMark';

export default function NotesShareRecipientPage() {
    const shareId = useDynamicSegment('id');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shareMeta, setShareMeta] = useState<any>(null);
  const [decryptedNote, setDecryptedNote] = useState<NotePayload | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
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
      setClipboardCountdown((prev) => {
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
        const res = await fetch(`/api/notes/share/${encodeURIComponent(shareId)}`);
        if (!res.ok) {
          const errData = await res.json();
          setError(
            errData.error || 'This secure note has expired or was already burned after reading.'
          );
          setLoading(false);
          return;
        }

        const data = await res.json();
        setShareMeta(data);

        // Extract ephemeral key from URL fragment #k=...
        const hash = typeof window !== 'undefined' ? window.location.hash : '';
        const keyMatch = hash.match(/[#&]k=([A-Za-z0-9_-]+)/);

        if (!keyMatch || !keyMatch[1]) {
          setError(
            'Missing ephemeral decryption key in URL fragment (#k=...). Plaintext is unrecoverable.'
          );
          setLoading(false);
          return;
        }

        const ephemeralKeyStr = keyMatch[1];
        const cryptoKey = await importEphemeralKeyUrl(ephemeralKeyStr);
        const decrypted = await decryptNotePayload(data.ciphertext, data.iv, cryptoKey);
        setDecryptedNote(decrypted);
      } catch (err: any) {
        console.error('Decryption failed:', err);
        setError('Cryptographic decryption failed. Ephemeral key may be invalid or corrupted.');
      } finally {
        setLoading(false);
      }
    }

    fetchAndDecrypt();
  }, [shareId]);

  return (
    <div className="min-h-screen bg-[#F6F5F3] text-[#111111] flex flex-col items-center justify-center p-4 selection:bg-black selection:text-white antialiased font-sans">
      <div className="w-full max-w-xl bg-white border border-[#EDEBE7] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#F0EEEA]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center shadow-xs">
              <StealthMark className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-[#111111]">
                Stealth Notes <span className="text-xs text-neutral-400 font-mono">E2EE</span>
              </h1>
              <p className="text-[10px] font-mono text-[#8A8884] uppercase tracking-wider">
                Zero-Knowledge Ephemeral Share
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1.5">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            Decrypted in RAM
          </span>
        </div>

        {/* Loading state */}
        {loading && (
          <div className="py-16 text-center space-y-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#111111] mx-auto" />
            <p className="text-xs text-[#8A8884] font-mono uppercase tracking-wider">
              Retrieving ciphertext &amp; un-wrapping in browser memory...
            </p>
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="py-8 px-4 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-bold text-rose-900">Note Unavailable</h2>
            <p className="text-xs text-rose-700 leading-relaxed max-w-sm mx-auto">{error}</p>
          </div>
        )}

        {/* Decrypted Note Content */}
        {!loading && decryptedNote && (
          <div className="space-y-5">
            {/* Burn Warning Banner */}
            {shareMeta?.burnedNow && (
              <div className="flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                <Flame className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-semibold text-[11px]">
                  Burn-After-Reading Active: This note has been permanently purged from server memory.
                </span>
              </div>
            )}

            {/* Note Title */}
            <div>
              <span className="text-[10px] font-mono text-[#8A8884] uppercase tracking-wider block mb-1">
                Note Title
              </span>
              <h2 className="text-base sm:text-lg font-bold text-[#111111]">
                {decryptedNote.title}
              </h2>
            </div>

            {/* Checklist tasks if present */}
            {decryptedNote.checklist && decryptedNote.checklist.length > 0 && (
              <div className="p-4 bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] space-y-2">
                <span className="text-[10px] font-mono text-[#8A8884] uppercase tracking-wider block">
                  Checklist Tasks
                </span>
                <div className="space-y-1.5">
                  {decryptedNote.checklist.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-[#374151]">
                      {item.done ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      )}
                      <span className={item.done ? 'line-through text-neutral-400' : ''}>
                        {item.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Note Body Content */}
            {decryptedNote.content && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-mono text-[#8A8884] uppercase tracking-wider">
                    Content Payload
                  </span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(decryptedNote.content, 'content')}
                    className="text-xs text-[#111111] font-semibold hover:underline flex items-center gap-1"
                  >
                    {copiedKey === 'content' ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedKey === 'content' ? 'Copied' : 'Copy Content'}</span>
                  </button>
                </div>
                <div className="p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl text-xs font-mono text-[#111111] whitespace-pre-wrap leading-relaxed max-h-96 overflow-y-auto">
                  {decryptedNote.content}
                </div>
              </div>
            )}

            {/* Clipboard Countdown Warning */}
            {clipboardCountdown !== null && (
              <div className="p-3 bg-neutral-900 text-white rounded-xl text-xs flex items-center justify-between font-mono">
                <span>Clipboard auto-clear countdown:</span>
                <span className="font-bold text-emerald-400">{clipboardCountdown}s</span>
              </div>
            )}

            {/* Security Notice */}
            <div className="p-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl flex items-center gap-2.5 text-[11px] text-[#6B7280]">
              <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                Plaintext was decrypted locally in browser memory. Neither the encryption key nor plaintext was transmitted to or logged on the server.
              </span>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
