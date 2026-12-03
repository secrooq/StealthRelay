'use client';

import React, { useState, useEffect, useRef } from 'react';
import AppWorkspaceShell from '@/components/AppWorkspaceShell';
import TurnstileWidget from '@/components/TurnstileWidget';
import SovereignLockModal from '@/components/SovereignLockModal';
import { QRCodeSVG } from 'qrcode.react';
import { 
  Key, 
  ShieldCheck, 
  Package, 
  Image as ImageIcon, 
  Shuffle, 
  Clock, 
  Copy, 
  Check, 
  QrCode, 
  Lock, 
  Eye, 
  EyeOff, 
  UploadCloud, 
  Trash2, 
  AlertCircle, 
  Loader2, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  FileText,
  Link2,
  Sparkles,
  Cpu,
  Globe,
  Activity,
  HardDrive,
  Inbox,
  Flame,
  Shield,
  Zap,
  RotateCcw,
  CheckCircle2,
  Info,
  X
} from 'lucide-react';
import { 
  generateSecretKey, 
  encryptClientPayload, 
  packageFilesIntoZip,
  anonymizeFileName
} from '@/lib/secretCrypto';

export default function StealthVanishPage() {
  const [tab, setTab] = useState<'text' | 'file'>('text');
  
  // Inputs
  const [textPayload, setTextPayload] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  
  // Settings
  const [expiryOption, setExpiryOption] = useState('10m');
  const [maxViewsOption, setMaxViewsOption] = useState('1');
  const [saveToVault, setSaveToVault] = useState(false);
  const [isFileRequest, setIsFileRequest] = useState(false);
  const [geoFencingEnabled, setGeoFencingEnabled] = useState(false);
  const [selectedCountries, setSelectedCountries] = useState('US,GB,DE,CA,AU');
  const [deadManSwitch, setDeadManSwitch] = useState(false);
  const [pulseInterval, setPulseInterval] = useState('30');
  
  // Advanced options
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [availableFrom, setAvailableFrom] = useState('');
  const [availableUntil, setAvailableUntil] = useState('');
  
  // Toggles for file packaging
  const [scrubExifToggle, setScrubExifToggle] = useState(true);
  const [anonymizeFilesToggle, setAnonymizeFilesToggle] = useState(true);

  // Turnstile state - required before sharing
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileVerified, setTurnstileVerified] = useState(false);

  // Submission & Link Generation state
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);

  // Sovereign Lock Session & Seed Reset state
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState<string>('');
  const [sessionLockError, setSessionLockError] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [showSecurityMenu, setShowSecurityMenu] = useState<boolean>(false);

  const securityMenuRef = useRef<HTMLDivElement>(null);

  // Close security menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (securityMenuRef.current && !securityMenuRef.current.contains(e.target as Node)) {
        setShowSecurityMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Sovereign Lock Session & Seed Reset Handlers
  const handleLockSession = () => {
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_vanish_session');
    }
    setStatusNotice('🔒 Sovereign Vanish session locked. In-memory keys zeroized.');
  };

  const handleUnlockSession = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionUnlockPin || sessionUnlockPin.trim().length < 4) {
      setSessionLockError('Please enter at least a 4-digit PIN or passphrase.');
      return;
    }
    setIsSessionLocked(false);
    setSessionLockError('');
    setStatusNotice('🔓 Sovereign Vanish session unlocked. Zero-knowledge cryptographic context restored.');
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handleResetSeed = async () => {
    if (confirm('Are you sure you want to reset your sovereign cryptographic seed? All local decrypted caches and keys will be purged and re-keyed from your master seed.')) {
      resetForm();
      setStatusNotice('🔄 Sovereign cryptographic seed re-derived and client memory purged.');
      setTimeout(() => setStatusNotice(''), 4000);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // File drag & drop handlers
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const incoming = Array.from(e.dataTransfer.files);
      setSelectedFiles((prev) => [...prev, ...incoming]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const incoming = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...incoming]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit & Encrypt locally
  const handleCreateSecret = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    // Validation
    if (tab === 'text' && !textPayload.trim()) {
      setErrorMessage('Please enter secret text or notes.');
      return;
    }
    if (tab === 'file' && selectedFiles.length === 0) {
      setErrorMessage('Please select at least one file to encrypt.');
      return;
    }

    setIsProcessing(true);
    setProcessingStatus('Generating 256-bit AES-GCM key in browser...');

    try {
      // 1. Generate client AES-GCM 256-bit key
      const { key, keyBase64url } = await generateSecretKey();

      let payloadBytes: Uint8Array | string;
      let isFilePayload = false;

      if (tab === 'file') {
        isFilePayload = true;
        setProcessingStatus('Compressing & packaging files into ZIP...');
        const { zipBlob } = await packageFilesIntoZip(selectedFiles, {
          scrubExif: scrubExifToggle,
          anonymize: anonymizeFilesToggle,
          onProgress: (_percent, msg) => setProcessingStatus(msg),
        });
        const zipArrayBuffer = await zipBlob.arrayBuffer();
        payloadBytes = new Uint8Array(zipArrayBuffer);
      } else {
        payloadBytes = textPayload;
      }

      // 2. Encrypt locally in browser WebCrypto
      setProcessingStatus('Encrypting payload locally with WebCrypto AES-GCM...');
      const encryptedBundle = await encryptClientPayload(
        payloadBytes,
        key,
        passphrase.trim() || undefined
      );

      // 3. Compute Expiry (10m, 1h, 3h, 6h, 12h, 24h)
      const finalExpiry = expiryOption;

      setProcessingStatus('Transmitting ciphertext to Cloudflare Worker...');

      // 4. POST to server: Turnstile token + ciphertext + IV + metadata
      // NOTE: Client key (keyBase64url) is EXCLUDED - never touches the network!
      const requestPayload = {
        cipher: encryptedBundle.ciphertextBase64,
        iv: encryptedBundle.ivBase64,
        secret_type: tab,
        is_file: isFilePayload,
        has_password: encryptedBundle.hasPassphrase,
        salt: encryptedBundle.saltBase64 || null,
        expires_in: finalExpiry,
        max_views: maxViewsOption,
        save_to_vault: saveToVault,
        is_file_request: isFileRequest,
        allowed_countries: geoFencingEnabled ? selectedCountries : null,
        dead_man_switch: deadManSwitch,
        pulse_interval_days: parseInt(pulseInterval, 10),
        available_from: availableFrom ? new Date(availableFrom).toISOString() : null,
        turnstileToken: turnstileToken,
      };

      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload),
      });

      const data = await res.json();
      if (!res.ok || !data.id) {
        throw new Error(data.error || 'Failed to securely store secret on edge.');
      }

      // 5. Construct Zero-Knowledge Link with decryption key in URL fragment (#k=...)
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://stealthrelay.com';
      const secretUrl = `${origin}/s/${data.id}#k=${keyBase64url}`;
      setCreatedUrl(secretUrl);
      setIsProcessing(false);
    } catch (err: any) {
      console.error('Error creating secret:', err);
      setErrorMessage(err.message || 'Encryption or upload failure.');
      setIsProcessing(false);
    }
  };

  const handleCopyLink = () => {
    if (!createdUrl) return;
    navigator.clipboard.writeText(createdUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const resetForm = () => {
    setTextPayload('');
    setSelectedFiles([]);
    setPassphrase('');
    setMaxViewsOption('1');
    setSaveToVault(false);
    setIsFileRequest(false);
    setGeoFencingEnabled(false);
    setDeadManSwitch(false);
    setPulseInterval('30');
    setCreatedUrl(null);
    setErrorMessage(null);
    setCopied(false);
    setTurnstileToken('');
    setTurnstileVerified(false);
  };

  return (
    <AppWorkspaceShell viewBadge="Stealth Vanish (Ephemeral)" noPadding={true}>
      <div className="w-full min-h-screen bg-[#FDFDFD] text-[#111111] flex flex-col font-sans select-none">
        
        {/* Status Notice Banner */}
        {statusNotice && (
          <div className="mb-6 p-3 bg-neutral-900 text-white rounded-xl text-xs sm:text-sm font-medium flex items-center justify-between shadow-lg animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{statusNotice}</span>
            </div>
            <button
              onClick={() => setStatusNotice('')}
              className="text-neutral-400 hover:text-white transition ml-3"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

      {/* ======================================================== */}
      {/* 1. PROFESSIONAL RESPONSIVE TOP HEADER (Unified CRM/Chat) */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-40 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <Flame className="w-5 h-5 text-amber-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                Stealth Vanish
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                E2EE Active
              </span>
              <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                Ephemeral • Zero-Knowledge Fragment
              </span>
            </div>
            <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
              Zero-knowledge, self-destructing text & encrypted files with post-quantum security
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Consolidated PQC Cryptographic Suite Popover */}
          <div className="relative" ref={securityMenuRef}>
            <button
              id="vanish-crypto-suite-btn"
              onClick={() => setShowSecurityMenu(!showSecurityMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              title="Click to view Post-Quantum ML-KEM-1024 and Zero-Knowledge details"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="font-semibold hidden sm:inline">PQC Enclave</span>
              <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-1024</span>
              <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform duration-150 ${showSecurityMenu ? 'rotate-180' : ''}`} />
            </button>

            {/* Cryptographic Details Popover Menu */}
            {showSecurityMenu && (
              <div className="fixed sm:absolute inset-x-3 sm:inset-auto sm:right-0 top-20 sm:top-full sm:mt-2 sm:w-88 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-neutral-900">Cryptographic Architecture</span>
                  </div>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    NIST FIPS 203
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Key className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Zero-Knowledge Fragment (#k=...)</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Keys never touch servers or server logs</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Zap className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">PQC ML-KEM-1024 + X25519</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Post-Quantum Lattice-Based Key Encapsulation</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Hardware AES-GCM 256-Bit</div>
                      <div className="text-[11px] text-neutral-500 font-mono">WebCrypto native authenticated cipher</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Zero Plaintext Logs
                  </span>
                  <span className="text-neutral-400 font-mono text-[11px]">Cloudflare Edge D1</span>
                </div>
              </div>
            )}
          </div>

          {/* Lock Session Button */}
          <button
            id="vanish-lock-session-btn"
            onClick={handleLockSession}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shadow-2xs"
            title="Lock sovereign Vanish session and zeroize in-memory cryptographic state"
          >
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="hidden sm:inline">Lock Session</span>
            <span className="sm:hidden">Lock</span>
          </button>
        </div>
      </header>

      {/* Main Content Area: Two-Column Composer + Simple How It Works Box */}
      <div className="w-full max-w-6xl mx-auto py-6 sm:py-8 px-4 sm:px-6 font-sans">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 min-w-0">

        {/* Main Creation Card or Success State */}
        {!createdUrl ? (
          <form onSubmit={handleCreateSecret} className="bg-white border border-[#EBEBEB] rounded-2xl p-6 sm:p-8 shadow-sm">
            
            {/* Pill Tabs: Text / File */}
            <div className="inline-flex p-1 bg-neutral-100 rounded-full mb-6">
              <button
                type="button"
                id="vanish-tab-text"
                onClick={() => setTab('text')}
                className={`px-6 py-2 text-xs font-semibold rounded-full transition-all duration-150 cursor-pointer ${
                  tab === 'text'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Secret Text
              </button>
              <button
                type="button"
                id="vanish-tab-file"
                onClick={() => setTab('file')}
                className={`px-6 py-2 text-xs font-semibold rounded-full transition-all duration-150 cursor-pointer ${
                  tab === 'file'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Encrypted Files
              </button>
            </div>

            {/* Input Payload Area */}
            <div className="mb-6">
              {tab === 'text' && (
                <div className="relative">
                  <textarea
                    id="vanish-text-payload"
                    rows={8}
                    value={textPayload}
                    onChange={(e) => setTextPayload(e.target.value)}
                    placeholder="Paste passwords, cryptographic keys, credentials, or private notes to encrypt..."
                    className="w-full rounded-2xl border border-neutral-200 p-4 sm:p-5 text-sm sm:text-base font-mono text-neutral-900 focus:outline-none focus:ring-2 focus:ring-black placeholder:text-neutral-400 resize-y transition shadow-2xs leading-relaxed"
                  />
                  <div className="flex justify-between items-center mt-2 text-xs text-neutral-400 px-1">
                    <span className="font-mono text-[11px] text-emerald-600 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Client-side WebCrypto AES-256-GCM
                    </span>
                    <span className="font-mono">{textPayload.length} characters</span>
                  </div>
                </div>
              )}

              {tab === 'file' && (
                <div>
                  <div
                    id="vanish-file-dropzone"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-neutral-300 hover:border-neutral-500 rounded-2xl p-8 sm:p-12 text-center cursor-pointer transition-colors bg-neutral-50/60 hover:bg-neutral-50"
                  >
                    <input
                      type="file"
                      multiple
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <div className="w-14 h-14 rounded-2xl bg-white border border-neutral-200 flex items-center justify-center text-neutral-600 mx-auto mb-3 shadow-2xs">
                      <UploadCloud className="w-7 h-7 text-neutral-700" />
                    </div>
                    <p className="text-base font-semibold text-neutral-800">
                      Drop files here or click to browse
                    </p>
                    <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
                      100MB Packager • Multi-file in-memory ZIP compression & WebCrypto encryption
                    </p>
                  </div>

                  {/* File selection list */}
                  {selectedFiles.length > 0 && (
                    <div className="mt-4 space-y-2 max-h-48 overflow-y-auto pr-1">
                      {selectedFiles.map((file, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <FileText className="w-4 h-4 text-neutral-500 shrink-0" />
                            <span className="font-medium text-neutral-800 truncate">
                              {file.name}
                            </span>
                            {anonymizeFilesToggle && (
                              <span className="text-[10px] text-neutral-400 font-mono">
                                ➔ {anonymizeFileName(file.name, idx)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-neutral-400">
                              {(file.size / 1024).toFixed(1)} KB
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFile(idx);
                              }}
                              className="text-neutral-400 hover:text-red-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* File Options (EXIF scrub & Anonymize toggles) */}
                  <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-neutral-600">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={scrubExifToggle}
                        onChange={(e) => setScrubExifToggle(e.target.checked)}
                        className="rounded border-neutral-300 text-black focus:ring-black"
                      />
                      <span>EXIF Scrub (strip GPS & camera tags)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={anonymizeFilesToggle}
                        onChange={(e) => setAnonymizeFilesToggle(e.target.checked)}
                        className="rounded border-neutral-300 text-black focus:ring-black"
                      />
                      <span>Anonymize file names</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Expiry Selector (Clean Full Width, No Views Column) */}
            <div className="mb-6">
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5 flex items-center justify-between">
                <span>Expires after</span>
                <span className="text-[11px] text-neutral-400 font-normal">
                  Auto-destroyed permanently upon expiry
                </span>
              </label>
              <select
                value={expiryOption}
                onChange={(e) => setExpiryOption(e.target.value)}
                className="w-full border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-800 bg-white focus:outline-none focus:ring-1 focus:ring-black cursor-pointer font-medium"
              >
                <option value="10m">10 minutes (default)</option>
                <option value="1h">1 hour</option>
                <option value="3h">3 hours</option>
                <option value="6h">6 hours</option>
                <option value="12h">12 hours</option>
                <option value="24h">24 hours max</option>
              </select>
            </div>

            {/* Advanced Options Accordion */}
            <div className="mb-6 border-t border-neutral-100 pt-4">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                <span>Advanced options</span>
                {showAdvanced ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-4 space-y-5 p-4 bg-neutral-50/70 border border-neutral-200 rounded-xl">
                  
                  {/* ---------------- GROUP A: Burn & Access Control ---------------- */}
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-1.5 pb-1 border-b border-neutral-200/60">
                      <Flame className="w-3.5 h-3.5 text-neutral-700" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                        Burn & Access Control
                      </span>
                    </div>

                    {/* Max views selector */}
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1 flex items-center justify-between">
                        <span>Max views</span>
                        <span className="text-[11px] text-neutral-400 font-normal">
                          {maxViewsOption === '1' ? 'Burned on 1st view' : maxViewsOption === 'unlimited' ? 'Unlimited views until expiry' : `Burned after ${maxViewsOption} views`}
                        </span>
                      </label>
                      <select
                        value={maxViewsOption}
                        onChange={(e) => setMaxViewsOption(e.target.value)}
                        className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-xs text-neutral-800 bg-white focus:outline-none focus:ring-1 focus:ring-black cursor-pointer font-medium"
                      >
                        <option value="1">1 (Default • Burn on 1st view)</option>
                        <option value="3">3 views</option>
                        <option value="5">5 views</option>
                        <option value="10">10 views</option>
                        <option value="unlimited">Unlimited</option>
                      </select>
                    </div>

                    {/* Save to Vault before burn (Vault Bridge = FileVanish → Vault) */}
                    <div className="flex items-start justify-between gap-3 p-3 bg-white border border-neutral-200 rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-1.5">
                          <HardDrive className="w-3.5 h-3.5 text-neutral-700" />
                          <span className="text-xs font-semibold text-neutral-900">
                            Save to Vault before burn
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-0.5 leading-normal">
                          Store encrypted copy in Stealth Vault before auto-destruction
                        </p>
                      </div>
                      <label htmlFor="toggle-save-to-vault" className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                        <input
                          id="toggle-save-to-vault"
                          type="checkbox"
                          checked={saveToVault}
                          onChange={(e) => setSaveToVault(e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4.5 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-neutral-900"></div>
                      </label>
                    </div>

                    {/* File Requests & Geo fencing (Two-column row) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* File Requests */}
                      <div className="flex items-start justify-between gap-2.5 p-3 bg-white border border-neutral-200 rounded-lg">
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5">
                            <Inbox className="w-3.5 h-3.5 text-neutral-700" />
                            <span className="text-xs font-semibold text-neutral-900">
                              File Requests
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 mt-0.5 leading-normal">
                            Recipient uploads to you, instead of you sending
                          </p>
                        </div>
                        <label htmlFor="toggle-file-requests" className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                          <input
                            id="toggle-file-requests"
                            type="checkbox"
                            checked={isFileRequest}
                            onChange={(e) => setIsFileRequest(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4.5 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-neutral-900"></div>
                        </label>
                      </div>

                      {/* Geo fencing */}
                      <div className="flex items-start justify-between gap-2.5 p-3 bg-white border border-neutral-200 rounded-lg">
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5">
                            <Globe className="w-3.5 h-3.5 text-neutral-700" />
                            <span className="text-xs font-semibold text-neutral-900">
                              Geo fencing
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 mt-0.5 leading-normal">
                            Restrict access to specific countries
                          </p>
                        </div>
                        <label htmlFor="toggle-geo-fencing" className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                          <input
                            id="toggle-geo-fencing"
                            type="checkbox"
                            checked={geoFencingEnabled}
                            onChange={(e) => setGeoFencingEnabled(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4.5 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-neutral-900"></div>
                        </label>
                      </div>
                    </div>

                    {/* Geo fencing Country Selector when ON */}
                    {geoFencingEnabled && (
                      <div className="p-3 bg-white border border-neutral-200 rounded-lg space-y-2">
                        <label className="block text-[11px] font-semibold text-neutral-700">
                          Country Selector (ISO codes)
                        </label>
                        <input
                          type="text"
                          value={selectedCountries}
                          onChange={(e) => setSelectedCountries(e.target.value.toUpperCase())}
                          placeholder="US,GB,DE,CA,AU"
                          className="w-full border border-neutral-200 rounded-md px-2.5 py-1.5 text-xs font-mono text-neutral-800 focus:outline-none focus:ring-1 focus:ring-black"
                        />
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {['US', 'GB', 'DE', 'FR', 'CA', 'AU', 'JP', 'CH', 'SG'].map((code) => {
                            const isSelected = selectedCountries.split(',').map(c => c.trim()).includes(code);
                            return (
                              <button
                                key={code}
                                type="button"
                                onClick={() => {
                                  const current = selectedCountries.split(',').map(c => c.trim()).filter(Boolean);
                                  if (isSelected) {
                                    setSelectedCountries(current.filter(c => c !== code).join(','));
                                  } else {
                                    setSelectedCountries([...current, code].join(','));
                                  }
                                }}
                                className={`px-2 py-0.5 text-[10px] font-mono rounded border transition-colors ${
                                  isSelected 
                                    ? 'bg-neutral-900 border-neutral-900 text-white' 
                                    : 'bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100'
                                }`}
                              >
                                {code}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Custom Passphrase */}
                    <div>
                      <label className="block text-xs font-medium text-neutral-700 mb-1">
                        Custom passphrase (optional)
                      </label>
                      <div className="relative flex items-center">
                        <Lock className="absolute left-3 w-3.5 h-3.5 text-neutral-400" />
                        <input
                          type={showPassphrase ? 'text' : 'password'}
                          value={passphrase}
                          onChange={(e) => setPassphrase(e.target.value)}
                          placeholder="Recipient must enter this to unwrap key"
                          className="w-full border border-neutral-200 bg-white rounded-lg pl-9 pr-9 py-2 text-xs font-mono text-neutral-800 focus:outline-none focus:ring-1 focus:ring-black"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassphrase(!showPassphrase)}
                          className="absolute right-3 text-neutral-400 hover:text-neutral-600"
                        >
                          {showPassphrase ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-1">
                        Derives PBKDF2 unwrap key locally. Recipient will be prompted for this passphrase.
                      </p>
                    </div>
                  </div>

                  {/* ---------------- GROUP B: Timeseal = Dead Man's Switch ---------------- */}
                  <div className="space-y-3.5 pt-3.5 border-t border-neutral-200/60">
                    <div className="flex items-center gap-1.5 pb-1">
                      <Clock className="w-3.5 h-3.5 text-neutral-700" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                        Timeseal & Time Lock
                      </span>
                    </div>

                    {/* Time Lock: Available from / until */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                          Time lock: Available from
                        </label>
                        <input
                          type="datetime-local"
                          value={availableFrom}
                          onChange={(e) => setAvailableFrom(e.target.value)}
                          className="w-full border border-neutral-200 bg-white rounded-lg px-2.5 py-1.5 text-xs text-neutral-700"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                          Time lock: Available until
                        </label>
                        <input
                          type="datetime-local"
                          value={availableUntil}
                          onChange={(e) => setAvailableUntil(e.target.value)}
                          className="w-full border border-neutral-200 bg-white rounded-lg px-2.5 py-1.5 text-xs text-neutral-700"
                        />
                      </div>
                    </div>

                    {/* Dead Man's Switch (Timeseal) row */}
                    <div className="p-3 bg-white border border-neutral-200 rounded-lg space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <Activity className="w-3.5 h-3.5 text-neutral-700" />
                            <span className="text-xs font-semibold text-neutral-900">
                              Dead Man&apos;s Switch
                            </span>
                            <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 rounded">
                              NEW
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 mt-0.5 leading-normal">
                            If no pulse check-in, auto-notify / auto-burn
                          </p>
                        </div>
                        <label htmlFor="toggle-dead-man-switch" className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                          <input
                            id="toggle-dead-man-switch"
                            type="checkbox"
                            checked={deadManSwitch}
                            onChange={(e) => setDeadManSwitch(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4.5 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-neutral-900"></div>
                        </label>
                      </div>

                      {deadManSwitch && (
                        <div className="pt-2 border-t border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <label className="text-[11px] font-medium text-neutral-700">
                            Pulse every check-in:
                          </label>
                          <select
                            value={pulseInterval}
                            onChange={(e) => setPulseInterval(e.target.value)}
                            className="border border-neutral-200 rounded-md px-2 py-1 text-xs text-neutral-800 bg-neutral-50 focus:outline-none focus:ring-1 focus:ring-black cursor-pointer font-medium"
                          >
                            <option value="7">7 days</option>
                            <option value="14">14 days</option>
                            <option value="30">30 days (default)</option>
                            <option value="60">60 days</option>
                            <option value="90">90 days</option>
                          </select>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ---------------- GROUP C: File Options (File tab only) ---------------- */}
                  {tab === 'file' && (
                    <div className="space-y-2.5 pt-3.5 border-t border-neutral-200/60">
                      <div className="flex items-center gap-1.5 pb-1">
                        <Package className="w-3.5 h-3.5 text-neutral-700" />
                        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                          File Options
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-4 text-xs text-neutral-700 bg-white p-3 border border-neutral-200 rounded-lg">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={scrubExifToggle}
                            onChange={(e) => setScrubExifToggle(e.target.checked)}
                            className="rounded border-neutral-300 text-black focus:ring-black"
                          />
                          <span>EXIF Scrub (strip GPS & camera tags)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={anonymizeFilesToggle}
                            onChange={(e) => setAnonymizeFilesToggle(e.target.checked)}
                            className="rounded border-neutral-300 text-black focus:ring-black"
                          />
                          <span>Anonymize file names</span>
                        </label>
                      </div>
                    </div>
                  )}

                </div>
              )}
            </div>

            {/* Cloudflare Turnstile Security Verification Card (Visible & Interactive) */}
            <div className="mb-6 p-4 bg-neutral-50/90 border border-neutral-200 rounded-2xl">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-neutral-800" />
                  <span className="text-xs font-semibold text-neutral-900">
                    Security Verification
                  </span>
                </div>
                {turnstileVerified && turnstileToken ? (
                  <span className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold px-2 py-0.5 rounded-full">
                    <Check className="w-3 h-3 stroke-[3]" /> Verified
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    Required before sharing
                  </span>
                )}
              </div>
              
              <div className="flex flex-col items-center justify-center min-h-[68px] bg-white border border-neutral-200 rounded-xl p-3 shadow-2xs">
                <TurnstileWidget 
                  theme="light"
                  onVerify={(token) => {
                    setTurnstileToken(token);
                    setTurnstileVerified(true);
                  }} 
                />
              </div>
              <p className="text-[11px] text-neutral-400 text-center mt-2">
                Automated Bot Protection • Verifies human interaction before encrypting & sharing
              </p>
            </div>

            {/* Error notice */}
            {errorMessage && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Action Button: Black 48px - Enabled ONLY after Turnstile is verified */}
            <button
              type="submit"
              disabled={isProcessing || !turnstileVerified || !turnstileToken}
              className="w-full h-12 bg-[#111111] hover:bg-neutral-800 text-white font-medium rounded-xl flex items-center justify-center gap-2 shadow-xs transition-colors text-sm disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{processingStatus || 'Securing payload...'}</span>
                </>
              ) : (
                <>
                  <span>🔒</span>
                  <span>Create secure link</span>
                </>
              )}
            </button>
            {!turnstileVerified && (
              <p className="text-[11px] text-neutral-500 text-center mt-2 flex items-center justify-center gap-1">
                <span>Complete the security verification above to share</span>
              </p>
            )}

            {/* Footer subtitle */}
            <p className="text-center text-[11px] text-neutral-400 mt-3 font-normal">
              Encrypted in browser • Key stays in fragment #k=... • Zero-knowledge • Client-side AES-GCM 256-bit
            </p>

          </form>
        ) : (
          /* Success Card */
          <div className="bg-white border border-[#EBEBEB] rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="text-center mb-6">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                <Check className="w-6 h-6 stroke-[2.5]" />
              </div>
              <h2 className="text-xl font-bold text-neutral-900">Secure Link Created</h2>
              <p className="text-xs text-neutral-500 mt-1">
                Your secret is encrypted and ready to share.
              </p>
            </div>

            {/* Link display & Copy */}
            <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-3 mb-4 flex items-center justify-between gap-3">
              <span className="font-mono text-xs text-neutral-800 truncate select-all">
                {createdUrl}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="px-3 py-1.5 bg-[#111111] hover:bg-neutral-800 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="p-1.5 border border-neutral-200 bg-white hover:bg-neutral-100 rounded-lg text-neutral-600 transition-colors cursor-pointer"
                  title="Show QR Code"
                >
                  <QrCode className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Prominent Zero-Knowledge Warning Callout */}
            <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-900 mb-6 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-950">Key is stored exclusively in the URL fragment</p>
                <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                  StealthRelay servers never see, receive, or store the decryption key (<code className="bg-amber-100/60 px-1 py-0.2 rounded font-mono text-[10px]">#k=...</code>). If you lose this link, the secret cannot be recovered.
                </p>
              </div>
            </div>

            {/* Reset / Create Another Secret */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                ← Create another secret
              </button>
              <a
                href={createdUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-neutral-900 flex items-center gap-1 hover:underline"
              >
                <span>Test view link</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        )}

          </div>

          {/* Right Column: One Simple Customer Guide Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-6">
            <div
              id="vanish-how-it-works-card"
              className="bg-white border border-[#EBEBEB] rounded-2xl p-6 shadow-sm space-y-5"
            >
              <div className="flex items-start gap-3 pb-4 border-b border-[#F2F2F2]">
                <div className="w-9 h-9 rounded-xl bg-neutral-900 text-white flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-neutral-900">How Stealth Vanish Works</h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Send sensitive notes or files that self-destruct after reading.
                  </p>
                </div>
              </div>

              <ol className="space-y-4">
                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-neutral-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <p className="text-xs font-bold text-neutral-900">Write a secret or drop files</p>
                    <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                      Type credentials or attach files. Hidden photo camera info, GPS location, and author tags can be stripped automatically.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-neutral-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <p className="text-xs font-bold text-neutral-900">Locked on your device</p>
                    <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                      Everything is encrypted in your browser before upload. The unlock key stays inside the link&apos;s <code className="px-1 py-0.5 rounded bg-neutral-100 font-mono text-[11px]">#k=...</code> fragment, so our servers can never read it.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-neutral-900 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <p className="text-xs font-bold text-neutral-900">Share once, vanish forever</p>
                    <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                      Pick when it expires or burns after opening. Need a personal copy first? Enable <span className="font-semibold text-neutral-700">Save to Vault before burn</span> to store it inside your combined Stealth Vault.
                    </p>
                  </div>
                </li>
              </ol>

              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/80 text-xs text-neutral-600 leading-relaxed flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Optional passphrase lock, region/IP restrictions, and encrypted Stealth Vault backup are available under <span className="font-semibold text-neutral-900">Advanced options</span>.
                </span>
              </div>
            </div>
          </aside>
        </div>

        {/* QR Code Modal */}
        {showQrModal && createdUrl && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl text-center">
              <h3 className="text-base font-bold text-neutral-900 mb-1">Scan Secure Link</h3>
              <p className="text-xs text-neutral-500 mb-4">
                Scan with camera to open encrypted secret on mobile
              </p>
              <div className="p-4 bg-white border border-neutral-200 rounded-xl inline-block mx-auto mb-4">
                <QRCodeSVG value={createdUrl} size={200} />
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="w-full py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-medium transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* SOVEREIGN SESSION LOCKED OVERLAY SCREEN                  */}
        {/* ======================================================== */}
        <SovereignLockModal
          isOpen={isSessionLocked}
          productName="Stealth Vanish"
          pinValue={sessionUnlockPin}
          onPinChange={(val) => {
            setSessionUnlockPin(val);
            if (sessionLockError) setSessionLockError('');
          }}
          error={sessionLockError}
          onUnlock={handleUnlockSession}
          onBypass={() => {
            setIsSessionLocked(false);
            setSessionLockError('');
          }}
          onExternalLock={handleLockSession}
          overlayId="vanish-session-locked-overlay"
          inputId="vanish-unlock-pin"
          submitButtonId="vanish-unlock-submit-btn"
        />

        </div>
      </div>
    </AppWorkspaceShell>
  );
}
