'use client';

import { useState, useRef, useEffect } from 'react';
import { Lock, FileText, UploadCloud, CheckCircle, AlertTriangle, Loader2, Copy, KeyRound, Trash2, Clock, ShieldCheck, Eye, EyeOff } from 'lucide-react';
import JSZip from 'jszip';

const MAX_TEXT_CHARS = 6000; // Roughly 1000 words
const MAX_FILE_SIZE_MB = 250;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  const binaryStr = atob(base64);
  const buf = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) buf[i] = binaryStr.charCodeAt(i);
  return buf.buffer;
};

export default function GuestSecretUploader() {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<'text' | 'file'>('text');
  
  // Custom Parameters
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [durationHours, setDurationHours] = useState<number>(1);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [anonymizeFilenames, setAnonymizeFilenames] = useState(true);

  // State hooks for UX pipeline
  const [status, setStatus] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalUrl, setFinalUrl] = useState<string | null>(null);

  // Compute word count
  const getWordCount = (str: string) => {
    const trimmed = str.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  };
  const wordCount = getWordCount(text);

  // Cryptographic Helper Functions inside main thread for blazing speed on smaller files
  const deriveKeyFromText = async (plainText: string, saltBuffer: ArrayBuffer): Promise<CryptoKey> => {
    const enc = new TextEncoder();
    const keyMaterial = await window.crypto.subtle.importKey(
      'raw',
      enc.encode(plainText),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return window.crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBuffer,
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  };

  const sanitizeImage = (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/') || file.type === 'image/gif') {
        resolve(file);
        return;
      }
      
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.src = objectUrl;
      
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else resolve(file);
        }, file.type, 0.92);
      };
      
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'text' && !text.trim()) {
      setError('Please provide text payload to encrypt.');
      return;
    }

    if (mode === 'file' && files.length === 0) {
      setError('Please select at least one file.');
      return;
    }

    if (usePassword && !password.trim()) {
      setError('A decryption password is required when custom password lock is toggled.');
      return;
    }

    setIsProcessing(true);
    setStatus('Initializing WebCrypto context...');
    setProgressPercent(10);

    try {
      // 1. Generate master symmetrical key or derive from password
      let rawKeyBytes: Uint8Array;
      let aesKey: CryptoKey;
      let salt: Uint8Array | null = null;

      if (usePassword) {
        salt = window.crypto.getRandomValues(new Uint8Array(16));
        aesKey = await deriveKeyFromText(password, salt.buffer as ArrayBuffer);
      } else {
        rawKeyBytes = window.crypto.getRandomValues(new Uint8Array(32)); // 256-bit AES
        aesKey = await window.crypto.subtle.importKey(
          'raw',
          rawKeyBytes.buffer as ArrayBuffer,
          { name: 'AES-GCM' },
          true,
          ['encrypt', 'decrypt']
        );
      }

      const iv = window.crypto.getRandomValues(new Uint8Array(12)); // 96-bit standard IV
      let dataToEncrypt: ArrayBuffer;

      // 2. Prepare payload
      if (mode === 'text') {
        setStatus('Sealing text payload into client-side RAM...');
        setProgressPercent(30);
        const enc = new TextEncoder();
        dataToEncrypt = enc.encode(text).buffer as ArrayBuffer;
      } else {
        setStatus('Scrubbing metadata and packaging ZIP bundle...');
        setProgressPercent(30);

        const zip = new JSZip();
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          let processedBlob: Blob = file;

          if (stripMetadata) {
            processedBlob = await sanitizeImage(file);
          }

          let finalName = file.name;
          if (anonymizeFilenames) {
            const ext = file.name.includes('.') ? file.name.split('.').pop() : '';
            finalName = `payload_segment_${i + 1}${ext ? '.' + ext : ''}`;
          }

          zip.file(finalName, processedBlob);
        }

        setStatus('Compressing asset payload...');
        setProgressPercent(50);
        const zipBlob = await zip.generateAsync({
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 }
        });

        dataToEncrypt = await zipBlob.arrayBuffer();
      }

      // 3. Encrypt data with AES-GCM 256
      setStatus('Applying AES-GCM 256-bit cryptographic seal...');
      setProgressPercent(70);

      const cipherBuffer = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv },
        aesKey,
        dataToEncrypt
      );

      // Convert cipher to base64
      let binaryStr = '';
      const cipherBytes = new Uint8Array(cipherBuffer);
      for (let i = 0; i < cipherBytes.length; i++) {
        binaryStr += String.fromCharCode(cipherBytes[i]);
      }
      const encryptedBase64 = btoa(binaryStr);

      let ivStr = '';
      for (let i = 0; i < iv.length; i++) {
        ivStr += String.fromCharCode(iv[i]);
      }
      const ivBase64 = btoa(ivStr);

      let saltBase64: string | undefined;
      if (salt) {
        let saltStr = '';
        for (let i = 0; i < salt.length; i++) {
          saltStr += String.fromCharCode(salt[i]);
        }
        saltBase64 = btoa(saltStr);
      }

      // 4. Send encrypted payload to edge backend
      setStatus('Broadcasting encrypted cipher to Cloudflare edge...');
      setProgressPercent(85);

      const payload = {
        encrypted_data: encryptedBase64,
        iv: ivBase64,
        salt: saltBase64,
        is_password_protected: usePassword,
        duration_hours: durationHours,
        metadata: {
          type: mode,
          originalName: mode === 'file' ? (files.length === 1 ? files[0].name : 'archive.zip') : undefined,
          fileCount: mode === 'file' ? files.length : undefined,
          isZip: mode === 'file'
        }
      };

      const res = await fetch('/api/guest/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to dispatch encrypted secret payload.');
      }

      const resData = await res.json();
      setProgressPercent(100);
      setStatus('Dispatched successfully.');

      // 5. Construct URL
      let generatedUrl = `${window.location.origin}/s/${resData.id}`;
      if (!usePassword && rawKeyBytes!) {
        let keyStr = '';
        for (let i = 0; i < rawKeyBytes.length; i++) {
          keyStr += String.fromCharCode(rawKeyBytes[i]);
        }
        generatedUrl += `#k=${encodeURIComponent(btoa(keyStr))}`;
      }

      setFinalUrl(generatedUrl);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Cryptographic transit error. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileSelection = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      let total = files.reduce((acc, f) => acc + f.size, 0);

      const processedFiles: File[] = [];
      for (const file of selected) {
        if (total + file.size > MAX_FILE_SIZE_BYTES) {
          setError(`File allocation exceeds guest ceiling of ${MAX_FILE_SIZE_MB}MB.`);
          break;
        }

        total += file.size;
        processedFiles.push(file);
      }
      setStatus('Idle');
      setFiles((prev) => [...prev, ...processedFiles]);
    }
  };

  const removeFile = (idx: number) => {
    setFiles(files.filter((_, i) => i !== idx));
  };

  const copyToClipboard = () => {
    if (finalUrl) {
      navigator.clipboard.writeText(finalUrl);
      setStatus('Link copied to clipboard!');
      setTimeout(() => setStatus(''), 2000);
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto bg-white border border-[#E5E7EB] rounded-3xl shadow-xl overflow-hidden font-mono text-[#111111]">
      {/* Console Topbar */}
      <div className="bg-[#F9FAFB] border-b border-[#E5E7EB] px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-300" />
          <div className="w-2.5 h-2.5 rounded-full bg-slate-300" />
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span className="text-xs font-mono text-slate-800 ml-2 uppercase tracking-wider font-bold">
            Guest Ephemeral Channel • AES-256-GCM
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold">
          <ShieldCheck className="w-3 h-3 text-emerald-600" />
          <span>E2EE ACTIVE</span>
        </div>
      </div>

      {/* Info Sub-banner */}
      <div className="bg-[#F3F4F6] px-6 py-2.5 border-b border-[#E5E7EB] flex items-center justify-between text-xs font-mono text-slate-600 font-medium">
        <span>⚡ Free Client-Side Encryption // Up to 250MB • In-RAM EXIF Scrubbing</span>
        <span className="text-[10px] text-slate-400 font-semibold uppercase hidden sm:inline">Zero Server Logs</span>
      </div>

      <div className="p-6 md:p-8">
        {/* Navigation Mode Tabs */}
        <div className="flex space-x-1.5 mb-6 p-1 bg-[#F3F4F6] border border-[#E5E7EB] rounded-xl w-max mx-auto shadow-xs">
          <button 
            type="button"
            onClick={() => setMode('text')} 
            disabled={isProcessing}
            className={`flex items-center px-5 py-2 rounded-lg text-xs uppercase tracking-wider font-mono font-bold transition-all ${
              mode === 'text' 
                ? 'bg-white text-black shadow-xs' 
                : 'text-slate-600 hover:text-black hover:bg-white/50'
            }`}
          >
            <FileText className="w-3.5 h-3.5 mr-2" /> Text Payload
          </button>
          <button 
            type="button"
            onClick={() => setMode('file')} 
            disabled={isProcessing}
            className={`flex items-center px-5 py-2 rounded-lg text-xs uppercase tracking-wider font-mono font-bold transition-all ${
              mode === 'file' 
                ? 'bg-white text-black shadow-xs' 
                : 'text-slate-600 hover:text-black hover:bg-white/50'
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5 mr-2" /> Secure Files
          </button>
        </div>

        {!finalUrl ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Guest Tier Capabilities Box */}
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4">
              <h4 className="text-[11px] font-mono font-bold uppercase text-slate-900 tracking-wider mb-2.5 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Zero-Knowledge Privacy Guarantee
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 font-sans">
                <div className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>Keys stay local:</strong> Decryption key in URL hash `#k=`, invisible to servers</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>AES-256-GCM:</strong> High-throughput authenticated browser-side encryption</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>EXIF Canvas Bleach:</strong> Scrub camera models and GPS before upload</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>Self-Destructs:</strong> Permanent deletion after first read or expiry</span>
                </div>
              </div>
            </div>

            {/* TEXT INPUT */}
            {mode === 'text' ? (
              <div className="space-y-2">
                <label className="block text-xs font-mono text-slate-700 uppercase tracking-wider font-bold">
                  Secret Text Payload
                </label>
                <div className="relative bg-[#F9FAFB] hover:bg-white focus-within:bg-white rounded-xl border border-[#E5E7EB] focus-within:border-black transition-all overflow-hidden">
                  <textarea
                    className="w-full bg-transparent border-none text-[#111111] font-sans text-sm p-4 h-44 resize-none focus:ring-0 focus:outline-hidden placeholder:text-slate-400"
                    placeholder="Enter confidential message or credentials here..."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={MAX_TEXT_CHARS}
                    disabled={isProcessing}
                  />
                  <div className="absolute bottom-2.5 right-3 text-xs font-mono text-slate-400 font-medium">
                    {wordCount} / 1000 words
                  </div>
                </div>
              </div>
            ) : (
              /* FILE DROPZONE */
              <div className="space-y-3">
                <label className="block text-xs font-mono text-slate-700 uppercase tracking-wider font-bold">
                  File Allocation
                </label>
                
                {files.length === 0 ? (
                  <label className={`group flex flex-col items-center justify-center border-2 border-dashed border-[#E5E7EB] hover:border-black bg-[#F9FAFB] hover:bg-white transition-all rounded-2xl p-8 text-center cursor-pointer ${isProcessing ? 'pointer-events-none opacity-50' : ''}`}>
                    <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-slate-800 mb-3 border border-[#E5E7EB] group-hover:scale-105 transition-all">
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <p className="text-xs text-slate-900 font-mono font-bold uppercase tracking-wider">Select Files for Encryption</p>
                    <p className="text-xs text-slate-500 font-sans mt-1 max-w-xs leading-relaxed">Drag &amp; drop or click to browse. Metadata stripped in browser memory.</p>
                    <p className="text-[10px] text-slate-400 font-mono mt-3 uppercase">Free Limit: {MAX_FILE_SIZE_MB} MB Combined</p>
                    <input 
                      type="file" 
                      className="hidden" 
                      multiple 
                      onChange={handleFileSelection}
                    />
                  </label>
                ) : (
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-slate-100/70 border-b border-[#E5E7EB]">
                      <span className="text-xs font-mono font-bold text-slate-800 uppercase tracking-wider">{files.length} File{files.length > 1 ? 's' : ''} Selected</span>
                      <label className="cursor-pointer text-xs text-slate-900 hover:underline font-mono uppercase font-bold">
                        Add More
                        <input type="file" multiple className="hidden" onChange={handleFileSelection} />
                      </label>
                    </div>
                    <div className="max-h-40 overflow-y-auto divide-y divide-[#E5E7EB]">
                      {files.map((f, index) => (
                        <div key={index} className="flex items-center justify-between p-3 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center gap-2.5 overflow-hidden">
                            <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                            <div className="overflow-hidden text-ellipsis whitespace-nowrap">
                              <p className="text-xs font-mono text-[#111111] font-bold truncate">{f.name}</p>
                              <p className="text-[10px] text-slate-500 font-mono">{(f.size / 1024 / 1024).toFixed(2)} MB</p>
                            </div>
                          </div>
                          <button 
                            type="button" 
                            onClick={() => removeFile(index)} 
                            className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Options Matrix */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
              {/* Duration Module */}
              <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-slate-700" />
                  <span className="text-xs font-mono uppercase tracking-wider font-bold text-slate-800">Time-Lock Duration</span>
                </div>
                <p className="text-xs text-slate-500 font-sans">Secret auto-destructs after read or expiry.</p>
                <select
                  disabled={isProcessing}
                  value={durationHours}
                  onChange={(e) => setDurationHours(Number(e.target.value))}
                  className="w-full bg-white border border-[#E5E7EB] rounded-lg px-3 py-2 text-xs font-mono text-slate-800 focus:outline-hidden focus:border-black"
                >
                  <option value="1">1 Hour (Recommended)</option>
                  <option value="3">3 Hours</option>
                  <option value="6">6 Hours</option>
                  <option value="12">12 Hours</option>
                  <option value="24">24 Hours (Guest Max)</option>
                </select>
              </div>

              {/* Password Module */}
              <div className={`bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 flex flex-col gap-2 ${usePassword ? 'border-slate-400 bg-white' : ''}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-slate-700" />
                    <span className="text-xs font-mono uppercase tracking-wider font-bold text-slate-800">Password Lock</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUsePassword(!usePassword)}
                    className={`relative inline-flex h-5 w-9 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${usePassword ? 'bg-black' : 'bg-slate-200'}`}
                  >
                    <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs ring-0 transition duration-200 ease-in-out ${usePassword ? 'translate-x-4' : 'translate-x-0'}`} />
                  </button>
                </div>
                {usePassword ? (
                  <div className="relative mt-1">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      disabled={isProcessing}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter custom unlock key..."
                      className="w-full bg-white border border-[#E5E7EB] rounded-lg pl-3 pr-8 py-1.5 text-xs font-mono text-[#111111] placeholder:text-slate-400 focus:outline-hidden focus:border-black"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 font-sans">
                    Keys are embedded in URL hash `#k=` so only link holders can read.
                  </p>
                )}
              </div>
            </div>

            {/* Error Display */}
            {error && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-start gap-2.5 text-rose-700">
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0 text-rose-600" />
                <p className="text-xs font-mono leading-relaxed">{error}</p>
              </div>
            )}

            {/* CTA Button & Progress */}
            {isProcessing ? (
              <div className="space-y-2.5">
                <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden border border-slate-200">
                  <div 
                    className="bg-black h-full transition-all duration-300"
                    style={{ width: `${progressPercent || 0}%` }}
                  />
                </div>
                <div className="flex items-center gap-2 text-slate-600 font-mono text-xs uppercase tracking-wider font-semibold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
                  {status}
                </div>
              </div>
            ) : (
              <button
                type="submit"
                className="w-full flex items-center justify-center bg-[#111111] hover:bg-neutral-800 text-white font-mono uppercase font-bold tracking-wider text-xs py-3.5 rounded-xl transition-all shadow-xs cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5 mr-2" />
                Generate Zero-Knowledge Link
              </button>
            )}
          </form>
        ) : (
          /* SUCCESS STATE */
          <div className="space-y-6 py-2">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <CheckCircle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#111111] tracking-tight">Payload Locked Successfully</h3>
                <p className="text-xs text-slate-600 max-w-md mt-1">
                  The link below contains the decryption key. It will permanently self-destruct after read or in {durationHours} hour{durationHours > 1 ? 's' : ''}.
                </p>
              </div>
            </div>

            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 space-y-3">
              <div className="relative flex items-center">
                <input 
                  type="text" 
                  readOnly 
                  value={finalUrl}
                  className="w-full bg-white border border-[#E5E7EB] rounded-xl pl-3 pr-24 py-3 text-xs font-mono text-[#111111] truncate"
                />
                <button
                  type="button"
                  onClick={copyToClipboard}
                  className="absolute right-1.5 px-3.5 py-1.5 bg-[#111111] text-white rounded-lg text-xs font-mono font-bold uppercase tracking-wider flex items-center hover:bg-neutral-800 transition-all cursor-pointer"
                >
                  <Copy className="w-3 h-3 mr-1" /> Copy
                </button>
              </div>
              {status && (
                <p className="text-xs font-mono text-emerald-700 text-center font-semibold">{status}</p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setFinalUrl(null);
                  setText('');
                  setFiles([]);
                  setPassword('');
                  setUsePassword(false);
                }}
                className="px-5 py-2.5 bg-white border border-[#E5E7EB] hover:bg-slate-50 rounded-xl text-xs uppercase tracking-wider font-mono font-bold text-slate-800 transition-all cursor-pointer text-center"
              >
                Seal Another Secret
              </button>
              <a
                href="/secret"
                className="px-5 py-2.5 bg-[#111111] hover:bg-neutral-800 text-white rounded-xl text-xs uppercase tracking-wider font-mono font-bold transition-all text-center"
              >
                Unlock Vault Features (Up to 50GB)
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
