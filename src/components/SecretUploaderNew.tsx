'use client';

import { useState, useRef, useEffect } from 'react';
import { Lock, FileText, UploadCloud, CheckCircle, AlertTriangle, Loader2, Copy, KeyRound, Globe, Trash2, XCircle, Shield, ArrowRight } from 'lucide-react';
import type { WorkerMessage, WorkerResponse } from '../workers/securityEngine.worker';
import JSZip from 'jszip';

export default function SecretUploaderNew() {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [mode, setMode] = useState<'text' | 'file'>('text');
  
  // Features States matching clean design
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [useAiScan, setUseAiScan] = useState(false);
  const [stripMetadata, setStripMetadata] = useState(true);
  const [anonymizeFilenames, setAnonymizeFilenames] = useState(true);
  
  const [useLockdown, setUseLockdown] = useState(false);
  const [allowedCountries, setAllowedCountries] = useState('');
  const [allowedIps, setAllowedIps] = useState('');
  const [allowedDomains, setAllowedDomains] = useState('');
  
  const [status, setStatus] = useState<string>('');
  const [progressPercent, setProgressPercent] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalUrl, setFinalUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Safety Refs
  const stateRef = useRef({ text, files, mode, password, usePassword, stripMetadata, anonymizeFilenames, allowedCountries, allowedIps, allowedDomains, useLockdown });
  useEffect(() => {
    stateRef.current = { text, files, mode, password, usePassword, stripMetadata, anonymizeFilenames, allowedCountries, allowedIps, allowedDomains, useLockdown };
  }, [text, files, mode, password, usePassword, stripMetadata, anonymizeFilenames, allowedCountries, allowedIps, allowedDomains, useLockdown]);

  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    workerRef.current = new Worker(new URL('../workers/securityEngine.worker.ts', import.meta.url));
    
    workerRef.current.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      if (data.type === 'PROGRESS') {
        setStatus(data.status);
        if (data.progress !== undefined) setProgressPercent(data.progress);
        else setProgressPercent(null);
      } else if (data.type === 'ERROR') {
        setError(data.message);
        setIsProcessing(false);
        setProgressPercent(null);
      } else if (data.type === 'SCAN_RESULT') {
        if (!data.isSafe) {
          setError('Harmful or unsafe content detected. Upload aborted.');
          setIsProcessing(false);
          setProgressPercent(null);
        } else {
          processAndEncryptPayload();
        }
      } else if (data.type === 'ENCRYPT_RESULT') {
        uploadToServer(data.encryptedBuffer, data.iv, data.keyBuffer, data.salt, data.hasPassword, stateRef.current.mode);
      }
    };

    return () => {
      workerRef.current?.terminate();
    };
  }, []); 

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

  const processAndEncryptPayload = async () => {
    try {
      const current = stateRef.current;
      let bufferToEncrypt: ArrayBuffer;

      if (current.mode === 'text') {
        setStatus('Encrypting message payload...');
        setProgressPercent(50);
        const encoder = new TextEncoder();
        bufferToEncrypt = encoder.encode(current.text).buffer;
      } else {
        setStatus('Building encrypted archive stream...');
        setProgressPercent(20);
        const zip = new JSZip();
        
        const sanitizedFiles = await Promise.all(
          current.files.map(async (file, index) => {
            if (current.stripMetadata) {
              const sanitizedBlob = await sanitizeImage(file);
              return { file, blob: sanitizedBlob, index };
            }
            return { file, blob: file, index };
          })
        );
        
        sanitizedFiles.forEach(({ file, blob, index }) => {
          let filenameToUse = file.name;
          if (current.anonymizeFilenames) {
            const ext = file.name.includes('.') ? file.name.split('.').pop() : '';
            filenameToUse = `asset_${index + 1}${ext ? '.' + ext : ''}`;
          }
          zip.file(filenameToUse, blob);
        });
        
        const zipBlob = await zip.generateAsync({ 
          type: 'blob', 
          compression: 'STORE'
        });
        
        setProgressPercent(60);
        setStatus('Generating cryptographic envelope...');
        bufferToEncrypt = await zipBlob.arrayBuffer();
      }

      workerRef.current?.postMessage({ 
        type: 'ENCRYPT', 
        buffer: bufferToEncrypt,
        password: current.usePassword ? current.password : undefined 
      } as WorkerMessage);

    } catch (err: any) {
      setError('Pipeline failure: ' + err.message);
      setIsProcessing(false);
    }
  };

  const uploadToServer = async (encryptedBuffer: ArrayBuffer, iv: ArrayBuffer, keyBuffer?: ArrayBuffer, salt?: string, hasPassword?: boolean, activeMode?: string) => {
    try {
      setStatus('Uploading encrypted blob to edge...');
      setProgressPercent(90);
      
      const formData = new FormData();
      const blob = new Blob([encryptedBuffer]);
      formData.append('file', blob);
      formData.append('isFile', String(activeMode === 'file'));
      
      const ivBase64 = btoa(String.fromCharCode(...new Uint8Array(iv)));
      formData.append('iv', ivBase64);

      if (hasPassword && salt) {
        formData.append('hasPassword', '1');
        formData.append('salt', salt);
      }

      if (stateRef.current.useLockdown) {
        if (stateRef.current.allowedCountries.trim()) formData.append('allowedCountries', stateRef.current.allowedCountries.trim());
        if (stateRef.current.allowedIps.trim()) formData.append('allowedIps', stateRef.current.allowedIps.trim());
        if (stateRef.current.allowedDomains.trim()) formData.append('allowedDomains', stateRef.current.allowedDomains.trim());
      }

      let res = await fetch('/api/share', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        res = await fetch('/api/secret', {
          method: 'POST',
          body: formData
        });
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.error || 'Upload rejected by server.');
      }

      const data = await res.json();
      
      let url = `${window.location.origin}/s/${data.id}`;
      if (!hasPassword && keyBuffer) {
        const bytes = new Uint8Array(keyBuffer);
        let binary = '';
        for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const keyBase64Url = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        url += `#k=${keyBase64Url}`;
      }

      setProgressPercent(100);
      setFinalUrl(url);
      setStatus('Ready');
      setIsProcessing(false);
    } catch (err: any) {
      setError(err.message || 'An error occurred during final upload');
      setIsProcessing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsProcessing(true);
    setFinalUrl(null);
    setProgressPercent(null);
    
    if (mode === 'text' && !text.trim()) {
      setError('Please enter a secret text.');
      setIsProcessing(false);
      return;
    }

    if (mode === 'file' && files.length === 0) {
      setError('Please select at least one file.');
      setIsProcessing(false);
      return;
    }

    const totalSize = files.reduce((acc, f) => acc + f.size, 0);
    if (mode === 'file' && totalSize > 250 * 1024 * 1024) {
      setError('Combined total size exceeds 250MB limit.');
      setIsProcessing(false);
      return;
    }

    if (usePassword && !password) {
      setError('Please provide an encryption password.');
      setIsProcessing(false);
      return;
    }

    if (mode === 'text' && useAiScan) {
      setStatus('Scanning content with neural engine...');
      workerRef.current?.postMessage({
        type: 'SCAN_TEXT',
        payload: text
      } as WorkerMessage);
    } else {
      processAndEncryptPayload();
    }
  };

  const handleFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const addedFiles = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...addedFiles]);
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const copyToClipboard = () => {
    if (finalUrl) {
      navigator.clipboard.writeText(finalUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="w-full max-w-3xl flex flex-col font-sans">
      {/* Title Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-950 tracking-tight">Secure Share</h1>
        <p className="text-sm text-gray-500 mt-1">
          Create a burn-after-reading link. Encrypted in your browser before upload.
        </p>
      </div>

      {/* Pill Switcher (TEXT / FILES) */}
      <div className="flex items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setMode('text')}
          className={`px-5 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase transition ${
            mode === 'text'
              ? 'bg-black text-white shadow-xs'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200/80'
          }`}
        >
          TEXT
        </button>
        <button
          type="button"
          onClick={() => setMode('file')}
          className={`px-5 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase transition ${
            mode === 'file'
              ? 'bg-black text-white shadow-xs'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200/80'
          }`}
        >
          FILES
        </button>
      </div>

      {!finalUrl ? (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Main Input Box */}
          <div className="border border-gray-200 rounded-2xl p-4 bg-white shadow-xs">
            {mode === 'text' ? (
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={7}
                placeholder="Enter passwords, API keys, or sensitive notes... Encrypted locally."
                className="w-full text-sm text-gray-900 placeholder-gray-400 focus:outline-none resize-none leading-relaxed"
              />
            ) : (
              <div>
                <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center hover:border-gray-400 transition bg-gray-50/50 relative cursor-pointer">
                  <input
                    type="file"
                    multiple
                    onChange={handleFileSelection}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                  />
                  <div className="flex flex-col items-center">
                    <UploadCloud className="w-8 h-8 text-gray-400 mb-2" />
                    <span className="text-xs font-semibold text-gray-800">
                      Click or drag files to add
                    </span>
                    <span className="text-[11px] text-gray-400 mt-0.5">
                      Max total size 250MB (R2 &lt;50MB &bull; B2 &ge;50MB, Client encrypted)
                    </span>
                  </div>
                </div>

                {files.length > 0 && (
                  <div className="mt-3 space-y-2 max-h-40 overflow-y-auto pr-1">
                    {files.map((f, idx) => (
                      <div key={`${f.name}-${idx}`} className="p-2.5 bg-gray-50 border border-gray-200/70 rounded-xl flex items-center justify-between text-xs">
                        <div className="flex items-center overflow-hidden gap-2">
                          <FileText className="w-4 h-4 text-gray-500 shrink-0" />
                          <span className="text-gray-800 truncate font-medium">{f.name}</span>
                          <span className="text-gray-400 text-[10px] shrink-0">({(f.size / 1024 / 1024).toFixed(2)} MB)</span>
                        </div>
                        <button type="button" onClick={() => removeFile(idx)} className="text-gray-400 hover:text-red-500 p-1">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Bottom Meta info */}
            <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-[11px] text-gray-400 font-medium">
              <span>{mode === 'text' ? `${text.length} chars` : `${files.length} files`} • Client-side AES-GCM</span>
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3" /> End-to-end
              </span>
            </div>
          </div>

          {/* Options Group (Matching Screenshot) */}
          <div className="border border-gray-200 rounded-2xl bg-white overflow-hidden shadow-xs divide-y divide-gray-100">
            {/* AI Anti-Toxicity */}
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                  <span className="text-sm font-black">✦</span>
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-gray-900 leading-tight">AI Anti-Toxicity</p>
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500 inline-block" />
                  </div>
                  <p className="text-[11px] text-gray-400 leading-tight mt-0.5">Filter harmful content before encrypt</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUseAiScan(!useAiScan)}
                className={`w-11 h-6 flex items-center rounded-full p-1 transition duration-200 ${
                  useAiScan ? 'bg-black' : 'bg-gray-200'
                }`}
              >
                <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-200 ${
                  useAiScan ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Custom Lock */}
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-gray-50 text-gray-500 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-gray-400" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-900 leading-tight">Custom Lock</p>
                  <p className="text-[11px] text-gray-400 leading-tight mt-0.5">Require password to open</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUsePassword(!usePassword)}
                className={`w-11 h-6 flex items-center rounded-full p-1 transition duration-200 ${
                  usePassword ? 'bg-black' : 'bg-gray-200'
                }`}
              >
                <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-200 ${
                  usePassword ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>

            {/* Geofencing / IP */}
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-gray-50 text-gray-500 flex items-center justify-center shrink-0">
                  <Globe className="w-4 h-4 text-gray-400" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-900 leading-tight">Geofencing / IP</p>
                  <p className="text-[11px] text-gray-400 leading-tight mt-0.5">Restrict by region or IP allowlist</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUseLockdown(!useLockdown)}
                className={`w-11 h-6 flex items-center rounded-full p-1 transition duration-200 ${
                  useLockdown ? 'bg-black' : 'bg-gray-200'
                }`}
              >
                <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-200 ${
                  useLockdown ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>
          </div>

          {/* Conditional Input for Custom Lock */}
          {usePassword && (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl animate-in fade-in">
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">Decryption Passphrase</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password required to unlock this link..."
                className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-black"
              />
            </div>
          )}

          {/* Conditional Inputs for Geofencing */}
          {useLockdown && (
            <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl space-y-3 animate-in fade-in">
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Allowed Country Codes (ISO)</label>
                <input
                  type="text"
                  value={allowedCountries}
                  onChange={(e) => setAllowedCountries(e.target.value)}
                  placeholder="e.g. US, GB, CA"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-gray-700 mb-1">Allowed IP CIDR</label>
                <input
                  type="text"
                  value={allowedIps}
                  onChange={(e) => setAllowedIps(e.target.value)}
                  placeholder="e.g. 192.168.1.1, 10.0.0.0/24"
                  className="w-full bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-black"
                />
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center justify-between">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)}>
                <XCircle className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isProcessing}
            className="w-full bg-black hover:bg-gray-900 text-white font-medium py-3 px-4 rounded-xl transition flex items-center justify-center gap-2 text-xs shadow-sm disabled:opacity-50"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{status || 'Securing link...'}</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Generate Secure Link</span>
              </>
            )}
          </button>

          {/* Footer Telemetry Banner (Matching Screenshot) */}
          <div className="text-center pt-2 text-[10px] text-gray-400 font-mono tracking-wider uppercase">
            ALLOCATION: 0.00 MB / 100 MB • LINKS EXPIRE AFTER 1 VIEW • NO LOGS • CLIENT AES-256-GCM • SR-EDGE US-EAST-1
          </div>
        </form>
      ) : (
        /* Result Screen */
        <div className="border border-gray-200 rounded-2xl p-8 bg-white text-center shadow-xs space-y-6 animate-in fade-in">
          <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mx-auto text-black">
            <CheckCircle className="w-6 h-6 text-emerald-600" />
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-950">Secure Link Generated</h2>
            <p className="text-xs text-gray-500 mt-1 max-w-md mx-auto">
              This single-use ephemeral URL is encrypted locally. Once accessed, it will self-destruct forever.
            </p>
          </div>

          <div className="flex items-center gap-2 p-2.5 bg-gray-50 border border-gray-200 rounded-xl max-w-xl mx-auto">
            <input
              type="text"
              readOnly
              value={finalUrl}
              className="w-full bg-transparent text-xs text-gray-800 font-mono focus:outline-none truncate px-1"
            />
            <button
              type="button"
              onClick={copyToClipboard}
              className="px-3 py-1.5 bg-black hover:bg-gray-800 text-white rounded-lg text-xs font-semibold shrink-0 transition flex items-center gap-1.5"
            >
              {copied ? 'Copied' : <><Copy className="w-3.5 h-3.5" /> Copy</>}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setFinalUrl(null);
              setText('');
              setFiles([]);
              setPassword('');
            }}
            className="text-xs font-semibold text-gray-600 hover:text-black transition inline-flex items-center gap-1"
          >
            Create another secure share <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
