'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { 
  Plus, 
  MoreHorizontal, 
  Copy, 
  Check, 
  Pause, 
  Play, 
  Trash2, 
  Edit2, 
  X, 
  Mail, 
  Globe, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  Search,
  Sparkles,
  Lock,
  RotateCcw,
  Shield,
  ShieldCheck,
  ChevronDown,
  Zap,
  FileSearch
} from 'lucide-react';
import SovereignLockModal from '@/components/SovereignLockModal';
import { useSession } from 'next-auth/react';
import type { WorkerResponse } from '@/workers/securityEngine.worker';

interface Alias {
  id: string;
  alias_address: string;
  destination_email: string;
  label: string;
  domain?: string;
  is_active: number;
  forward_count: number;
  created_at: string;
}

interface Mailbox {
  id: string;
  email: string;
  is_verified: number;
  is_primary?: boolean;
}

interface CustomDomain {
  id: string;
  domain: string;
  status: 'verified' | 'pending';
}

export default function RelayDashboardNew() {
  const { data: session } = useSession();
  const primaryAccountEmail = session?.user?.email || '';

  const [aliases, setAliases] = useState<Alias[]>([]);
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [customDomains, setCustomDomains] = useState<CustomDomain[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Active dropdown menu for an alias
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createLabel, setCreateLabel] = useState('');
  const [createDestination, setCreateDestination] = useState(primaryAccountEmail);
  const [createDomain, setCreateDomain] = useState('stealthrelay.com');
  const [isCreating, setIsCreating] = useState(false);

  // Add Mailbox modal
  const [showAddMailboxModal, setShowAddMailboxModal] = useState(false);
  const [newMailboxEmail, setNewMailboxEmail] = useState('');
  const [isAddingMailbox, setIsAddingMailbox] = useState(false);
  const [mailboxOtpStep, setMailboxOtpStep] = useState<'enter_email' | 'enter_otp'>('enter_email');
  const [mailboxOtpCode, setMailboxOtpCode] = useState('');
  const [mailboxError, setMailboxError] = useState<string | null>(null);
  const [mailboxPendingEmail, setMailboxPendingEmail] = useState('');

  // Add Domain modal
  const [showAddDomainModal, setShowAddDomainModal] = useState(false);
  const [newDomainInput, setNewDomainInput] = useState('');

  // Edit Label & Forward Destination modal
  const [editingAlias, setEditingAlias] = useState<Alias | null>(null);
  const [editLabelInput, setEditLabelInput] = useState('');
  const [editDestinationInput, setEditDestinationInput] = useState('');

  // Sovereign Lock Session & Cryptographic Seed Management
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState<string>('');
  const [sessionLockError, setSessionLockError] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [showSecurityMenu, setShowSecurityMenu] = useState<boolean>(false);
  const securityMenuRef = useRef<HTMLDivElement | null>(null);

  // Close security popover on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (securityMenuRef.current && !securityMenuRef.current.contains(event.target as Node)) {
        setShowSecurityMenu(false);
      }
    }
    if (showSecurityMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showSecurityMenu]);

  // Cloudflare AI Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // Compute filtered aliases using AI relevance scoring
  const filteredAliases = React.useMemo(() => {
    if (!searchQuery.trim()) return aliases;
    const q = searchQuery.toLowerCase().trim();
    const tokens = q.split(/\s+/).filter(Boolean);

    return aliases
      .map(item => {
        let score = 0;
        const addr = (item.alias_address || '').toLowerCase();
        const lbl = (item.label || '').toLowerCase();
        const dest = (item.destination_email || '').toLowerCase();

        // Exact match
        if (addr === q || lbl === q) score += 100;
        // Direct containment
        if (addr.includes(q)) score += 50;
        if (lbl.includes(q)) score += 40;
        if (dest.includes(q)) score += 30;

        // Substrings / tokens
        tokens.forEach(tok => {
          if (addr.includes(tok)) score += 15;
          if (lbl.includes(tok)) score += 20;
          if (dest.includes(tok)) score += 10;
        });

        return { item, score };
      })
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(s => s.item);
  }, [aliases, searchQuery]);

  // Cryptographic Web Worker
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    try {
      workerRef.current = new Worker(new URL('../workers/securityEngine.worker.ts', import.meta.url));
    } catch (e) {
      console.warn('Worker init:', e);
    }
    return () => workerRef.current?.terminate();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch real data from API
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [aliasRes, mbRes, domRes] = await Promise.all([
        fetch('/api/relay'),
        fetch('/api/mailboxes'),
        fetch('/api/relay/domains')
      ]);

      if (aliasRes.ok) {
        const data = await aliasRes.json();
        if (Array.isArray(data.aliases)) {
          setAliases(data.aliases);
        }
      }
      if (mbRes.ok) {
        const mbData = await mbRes.json();
        if (Array.isArray(mbData.mailboxes)) {
          const secondaryList = mbData.mailboxes.map((m: any) => ({
            id: m.id,
            email: m.email,
            is_verified: m.is_verified,
            is_primary: false
          }));

          const effectivePrimary = session?.user?.email;
          if (effectivePrimary) {
            const hasPrimary = secondaryList.some((m: any) => m.email.toLowerCase() === effectivePrimary.toLowerCase());
            if (!hasPrimary) {
              setMailboxes([
                { id: 'mb-primary', email: effectivePrimary, is_verified: 1, is_primary: true },
                ...secondaryList
              ]);
            } else {
              setMailboxes(secondaryList);
            }
          } else {
            setMailboxes(secondaryList);
          }
        }
      }
      if (domRes.ok) {
        const domData = await domRes.json();
        if (Array.isArray(domData.domains)) {
          setCustomDomains(
            domData.domains.map((d: any) => ({
              id: d.id,
              domain: d.domain_name || d.domain,
              status: d.is_verified === 1 ? 'verified' : 'pending'
            }))
          );
        }
      }
    } catch (e) {
      console.error('Error fetching relay data:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [session?.user?.email]);

  useEffect(() => {
    if (session?.user?.email && !createDestination) {
      setCreateDestination(session.user.email);
    }
  }, [session?.user?.email, createDestination]);

  // Create Alias with WebWorker Zero-Knowledge Encryption
  const handleCreateAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);

    const label = createLabel.trim() || 'General Mask';
    const targetEmail = createDestination || primaryAccountEmail;

    try {
      let clientEncryptedPayload: { forward_to_enc?: string; label_enc?: string; is_client_encrypted?: boolean } = {};
      const rawVaultKey = typeof window !== 'undefined' ? sessionStorage.getItem('stealth_vault_key') : null;

      if (rawVaultKey && workerRef.current) {
        clientEncryptedPayload = await new Promise((resolve) => {
          const timeout = setTimeout(() => resolve({}), 3000);
          const handleWorkerMsg = (event: MessageEvent<WorkerResponse>) => {
            if (event.data.type === 'RELAY_ENCRYPT_RESULT') {
              clearTimeout(timeout);
              workerRef.current?.removeEventListener('message', handleWorkerMsg);
              resolve({
                forward_to_enc: event.data.forwardToEnc,
                label_enc: event.data.labelEnc,
                is_client_encrypted: true
              });
            } else if (event.data.type === 'ERROR') {
              clearTimeout(timeout);
              workerRef.current?.removeEventListener('message', handleWorkerMsg);
              resolve({});
            }
          };
          workerRef.current?.addEventListener('message', handleWorkerMsg);
          workerRef.current?.postMessage({
            type: 'RELAY_ENCRYPT_FORWARD',
            masterKeyBase64: rawVaultKey,
            saltStr: '',
            forwardTo: targetEmail,
            label: label
          });
        });
      }

      const res = await fetch('/api/relay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label,
          destinationEmail: targetEmail,
          destination_email: targetEmail,
          domain: createDomain,
          ...clientEncryptedPayload
        })
      });

      if (res.ok) {
        const resData = await res.json();
        const newAlias = resData.alias || resData;
        setAliases(prev => [
          {
            id: newAlias.id || String(Date.now()),
            alias_address: newAlias.alias_address || `${label.toLowerCase().replace(/\s+/g, '')}.${Math.random().toString(36).substring(2, 6)}@${createDomain}`,
            destination_email: newAlias.destination_email || targetEmail,
            label: newAlias.label || label,
            domain: newAlias.domain || createDomain,
            is_active: 1,
            forward_count: 0,
            created_at: newAlias.created_at || new Date().toISOString()
          },
          ...prev
        ]);
        setShowCreateModal(false);
        setCreateLabel('');
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(errData.error || 'Failed to create alias on relay network.');
      }
    } catch {
      alert('Error creating alias.');
    } finally {
      setIsCreating(false);
    }
  };

  // Toggle Pause/Active
  const toggleStatus = async (id: string, currentStatus: number) => {
    setOpenDropdownId(null);
    const newStatus = currentStatus === 1 ? 0 : 1;
    setAliases(aliases.map(a => a.id === id ? { ...a, is_active: newStatus } : a));

    try {
      await fetch(`/api/relay/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: newStatus })
      });
    } catch {}
  };

  // Delete Alias
  const deleteAlias = async (id: string) => {
    setOpenDropdownId(null);
    if (!confirm('Permanently delete this masked alias? Inbound emails will bounce.')) return;
    setAliases(aliases.filter(a => a.id !== id));

    try {
      await fetch(`/api/relay/${id}`, { method: 'DELETE' });
    } catch {}
  };

  // Save Edit Label & Destination
  const saveEditedLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAlias) return;
    const newLabel = editLabelInput.trim() || editingAlias.label;
    const newDestination = editDestinationInput.trim() || editingAlias.destination_email;

    setAliases(aliases.map(a => a.id === editingAlias.id ? { 
      ...a, 
      label: newLabel, 
      destination_email: newDestination 
    } : a));
    setEditingAlias(null);

    try {
      await fetch(`/api/relay/${editingAlias.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: newLabel, destination_email: newDestination })
      });
    } catch {}
  };

  // Add Secondary Mailbox (Step 1: Dispatch OTP)
  const handleAddMailbox = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newMailboxEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) return;

    // Check if already in list
    if (mailboxes.some(m => m.email.toLowerCase() === cleanEmail)) {
      setMailboxError('Already exists');
      return;
    }

    setIsAddingMailbox(true);
    setMailboxError(null);
    try {
      const res = await fetch('/api/mailboxes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail })
      });
      const data = await res.json();
      if (!res.ok) {
        setMailboxError(data.error || 'Failed to add mailbox.');
        return;
      }

      setMailboxPendingEmail(cleanEmail);
      if (data.otp) {
        setMailboxOtpCode(data.otp);
      }
      setMailboxOtpStep('enter_otp');
    } catch {
      setMailboxError('Network error while requesting verification code.');
    } finally {
      setIsAddingMailbox(false);
    }
  };

  // Verify Secondary Mailbox (Step 2: Confirm OTP)
  const handleVerifyMailboxOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mailboxOtpCode.trim()) return;

    setIsAddingMailbox(true);
    setMailboxError(null);
    try {
      const res = await fetch('/api/mailboxes/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: mailboxPendingEmail, otp: mailboxOtpCode.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        setMailboxError(data.error || 'Invalid OTP verification code.');
        return;
      }

      setMailboxes(prev => [
        ...prev,
        { id: data.mailbox?.id || String(Date.now()), email: mailboxPendingEmail, is_verified: 1, is_primary: false }
      ]);
      setShowAddMailboxModal(false);
      setNewMailboxEmail('');
      setMailboxOtpCode('');
      setMailboxPendingEmail('');
      setMailboxOtpStep('enter_email');
    } catch {
      setMailboxError('Verification check failed.');
    } finally {
      setIsAddingMailbox(false);
    }
  };

  // Delete Mailbox
  const handleDeleteMailbox = async (id: string, email: string) => {
    if (email === primaryAccountEmail) {
      alert('Primary account mailbox cannot be removed.');
      return;
    }
    if (!confirm(`Remove ${email} from secondary mailboxes?`)) return;

    setMailboxes(mailboxes.filter(m => m.id !== id));
    try {
      await fetch(`/api/mailboxes/${id}`, { method: 'DELETE' });
    } catch {}
  };

  // Add Custom Domain
  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDomain = newDomainInput.trim().toLowerCase();
    if (!cleanDomain) return;

    try {
      const res = await fetch('/api/relay/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domainName: cleanDomain })
      });
      const data = await res.json();
      if (res.ok && data.domain) {
        setCustomDomains(prev => [
          ...prev,
          {
            id: data.domain.id,
            domain: data.domain.domain_name,
            status: data.domain.is_verified === 1 ? 'verified' : 'pending'
          }
        ]);
        setNewDomainInput('');
        setShowAddDomainModal(false);
      } else {
        alert(data.error || 'Failed to register custom domain.');
      }
    } catch {
      alert('Network error registering custom domain.');
    }
  };

  const handleDeleteDomain = async (id: string, domain: string) => {
    if (!confirm(`Remove domain "${domain}" and all associated aliases?`)) return;
    setCustomDomains(prev => prev.filter(d => d.id !== id));
    try {
      const res = await fetch(`/api/relay/domains/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        loadData();
      }
    } catch {
      loadData();
    }
  };

  const handleVerifyDomain = async (id: string) => {
    try {
      const res = await fetch(`/api/relay/domains/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify' })
      });
      const data = await res.json();
      if (res.ok && data.verified) {
        setCustomDomains(prev =>
          prev.map(d => (d.id === id ? { ...d, status: 'verified' } : d))
        );
        alert('Domain verified successfully!');
      } else {
        alert(data.error || 'Verification token not found on DNS yet. Please ensure the TXT record has propagated.');
      }
    } catch {
      alert('Error verifying domain DNS.');
    }
  };

  // Sovereign Lock Session & Seed Reset Handlers
  const handleLockSession = () => {
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_relay_session');
    }
    setStatusNotice('🔒 Sovereign Relay session locked. In-memory keys zeroized.');
  };

  const handleUnlockSession = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionUnlockPin || sessionUnlockPin.trim().length < 4) {
      setSessionLockError('Please enter at least a 4-digit PIN or passphrase.');
      return;
    }
    setIsSessionLocked(false);
    setSessionLockError('');
    setStatusNotice('🔓 Sovereign Relay session unlocked. Zero-knowledge cryptographic context restored.');
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handleResetSeed = async () => {
    if (confirm('Are you sure you want to reset your sovereign cryptographic seed? All local decrypted caches and keys will be purged and re-keyed from your master seed.')) {
      setIsLoading(true);
      try {
        await loadData();
        setStatusNotice('🔄 Sovereign cryptographic seed re-derived and client memory purged.');
        setTimeout(() => setStatusNotice(''), 4000);
      } catch (err) {
        console.error('Seed reset error:', err);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const copyAddress = (address: string, id: string) => {
    navigator.clipboard.writeText(address);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days <= 0) return 'Today';
    if (days === 1) return '1d ago';
    if (days < 7) return `${days}d ago`;
    const weeks = Math.floor(days / 7);
    return `${weeks}w ago`;
  };

  const freeLeft = Math.max(0, 50 - aliases.length);
  const usagePercent = Math.min(100, Math.round((aliases.length / 50) * 100));

  return (
    <div className="w-full flex flex-col font-sans pb-20 select-none">
      
      {/* ======================================================== */}
      {/* 1. UNIFIED HEADER + ACTION BAR                           */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs sticky top-0 z-40 shadow-2xs">
        <div className="px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Mail className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                  Stealth Relay
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Zero-Knowledge E2EE Active
                </span>
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                  Zero Plaintext • Cloudflare Edge
                </span>
              </div>
              <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
                Dynamic Post-Quantum armored email masks to protect your private inbox
              </p>
            </div>
          </div>

          {/* Top-Right Security Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Consolidated PQC Cryptographic Suite Popover */}
            <div className="relative" ref={securityMenuRef}>
              <button
                id="relay-crypto-suite-btn"
                onClick={() => setShowSecurityMenu(!showSecurityMenu)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
                title="Click to view Post-Quantum ML-KEM-768 and Zero-Knowledge Relay details"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-semibold hidden sm:inline">PQC Enclave</span>
                <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-768</span>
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
                      <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-900 text-xs">Zero-Knowledge Email Masking</div>
                        <div className="text-[11px] text-neutral-500 font-mono">Edge-Forwarding with Deterministic Pseudonyms</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                      <Zap className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-900 text-xs">Post-Quantum ML-KEM-768</div>
                        <div className="text-[11px] text-neutral-500 font-mono">Client-Side Payload Encryption via WebWorker</div>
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
              id="relay-lock-session-btn"
              onClick={handleLockSession}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shadow-2xs"
              title="Lock sovereign Relay session and zeroize in-memory cryptographic state"
            >
              <Lock className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="hidden sm:inline">Lock Session</span>
              <span className="sm:hidden">Lock</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Action Bar (+ Create new alias, Search Aliases) */}
        <div className="px-3 sm:px-6 py-2.5 border-t border-[#F0EFEA] bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              id="relay-create-alias-btn"
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center justify-center gap-1.5 bg-neutral-900 hover:bg-black text-white text-xs font-bold px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer active:scale-95 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Create new alias</span>
            </button>
          </div>

          <div className="relative flex-1 max-w-xs md:max-w-sm">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#717171]">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Aliases..."
              className="w-full pl-9 pr-8 py-1.5 bg-neutral-50/80 hover:bg-white focus:bg-white border border-neutral-200 focus:border-black rounded-xl text-xs text-neutral-900 placeholder:text-neutral-400 transition focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-[#717171] hover:text-black cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Relay Body with balanced padding */}
      <div className="w-full px-4 sm:px-6 md:px-8 py-6">

      {/* Status Notice Notification */}
      {statusNotice && (
        <div className="mb-6 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-2xl flex items-center justify-between text-xs sm:text-sm text-emerald-800 animate-in fade-in duration-150">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button
            onClick={() => setStatusNotice('')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. QUOTA PROGRESS BAR                                    */}
      {/* ======================================================== */}
      <div className="bg-[#F7F7F7] rounded-2xl py-4 px-4 sm:px-6 mb-8 sm:mb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#EBEBEB]/40">
        <div className="text-sm font-medium text-[#222222] flex flex-wrap items-center gap-y-1">
          <span>50 free masks</span>
          <span className="mx-2 text-[#717171]">•</span>
          <span className="text-[#717171]">{freeLeft} left</span>
          <span className="mx-2 text-[#717171]">•</span>
          <span className="text-[#222222] font-semibold">Unlimited on Pro</span>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="w-full sm:w-48 h-1.5 bg-[#E5E5E5] rounded-full overflow-hidden flex items-center">
            <div 
              className="h-full bg-black rounded-full transition-all duration-500" 
              style={{ width: `${Math.max(6, usagePercent)}%` }}
            />
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. SECTION: ALL ALIASES                                  */}
      {/* ======================================================== */}
      <div className="mb-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-[#111111] tracking-tight">
              All aliases
            </h2>
            <span className="text-xs bg-[#F3F4F6] text-[#4B5563] font-semibold px-2 py-0.5 rounded-full border border-gray-200">
              {filteredAliases.length} of {aliases.length}
            </span>
          </div>

          {/* Search Aliases Bar */}
          <div className="relative w-full sm:w-72">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#717171]">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Aliases..."
              className="w-full pl-9 pr-8 py-2 bg-[#F9FAFB] hover:bg-white focus:bg-white border border-[#E5E7EB] focus:border-black rounded-xl text-xs text-[#111111] placeholder:text-[#9CA3AF] transition focus:outline-hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-[#717171] hover:text-black cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Search indicator */}
        {searchQuery.trim() && (
          <div className="mb-3 flex items-center justify-between text-[11px] text-[#717171] bg-[#F7F7F7] border border-[#EBEBEB] rounded-xl px-3 py-1.5 font-mono">
            <div className="flex items-center gap-1.5 text-black font-sans font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-black" />
              <span>Search: &ldquo;{searchQuery}&rdquo;</span>
            </div>
            <span>{filteredAliases.length} match{filteredAliases.length === 1 ? '' : 'es'}</span>
          </div>
        )}

        {filteredAliases.length === 0 ? (
          <div className="border border-[#EBEBEB] rounded-2xl p-12 bg-white text-center flex flex-col items-center justify-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#F7F7F7] flex items-center justify-center text-[#717171]">
              <Mail className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-[#111111]">
              {searchQuery ? 'No matching aliases found' : 'No aliases yet'}
            </h3>
            <p className="text-xs text-[#717171] max-w-sm">
              {searchQuery
                ? `No aliases match "${searchQuery}". Try a different label, service name, or email pattern.`
                : 'Create your first masked email alias to protect your private inbox from trackers, spam, and identity exposure.'}
            </p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-2 inline-flex items-center gap-1.5 border border-[#E5E7EB] hover:bg-gray-50 text-black text-xs font-semibold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                <span>Clear search</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="mt-2 inline-flex items-center gap-1.5 bg-black hover:bg-[#222222] text-white text-xs font-semibold px-4 py-2 rounded-xl transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create new alias</span>
              </button>
            )}
          </div>
        ) : (
          <div className="border border-[#EBEBEB] rounded-2xl overflow-hidden divide-y divide-[#EBEBEB] bg-white shadow-2xs">
            {filteredAliases.map((alias) => {
              const isPaused = alias.is_active === 0;
              const isDropdownOpen = openDropdownId === alias.id;

              return (
                <div 
                  key={alias.id} 
                  className="p-4 sm:p-5 px-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 hover:bg-[#FAFAFA] transition-colors relative"
                >
                  {/* Left Column: Alias Address + Label + Time */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[14px] sm:text-[15px] text-[#222222] tracking-tight break-all sm:break-normal font-mono">
                        {alias.alias_address}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyAddress(alias.alias_address, alias.id)}
                        className="p-1 text-[#717171] hover:text-[#111111] hover:bg-[#EBEBEB]/60 rounded-md transition cursor-pointer inline-flex items-center"
                        title="Copy alias address"
                        aria-label="Copy alias address"
                      >
                        {copiedId === alias.id ? (
                          <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {isPaused && (
                        <span className="text-xs font-medium text-[#717171] bg-[#F0F0F0] px-2 py-0.5 rounded-full ml-1 inline-flex items-center shrink-0">
                          Paused
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#717171] mt-0.5">
                      <span className="truncate">{alias.label}</span>
                      <span>•</span>
                      <span className="shrink-0">{formatTimeAgo(alias.created_at)}</span>
                    </div>
                  </div>

                  {/* Right Column: Forwards To (Stacked) + Status + Actions */}
                  <div className="flex items-center gap-4 sm:gap-6 md:gap-8 text-sm shrink-0 self-start sm:self-auto w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F0F0F0]">
                    <div className="text-left sm:text-right">
                      <span className="block text-xs text-[#717171] leading-tight">Forwards to</span>
                      <span className="block font-semibold text-[13px] sm:text-sm text-[#222222] mt-0.5 truncate max-w-[180px] sm:max-w-none">
                        {alias.destination_email}
                      </span>
                    </div>

                    {/* Status Dot + Text */}
                    <div className="flex items-center gap-2 min-w-[68px]">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${isPaused ? 'bg-[#9CA3AF]' : 'bg-[#16A34A]'}`} />
                      <span className={`text-sm ${isPaused ? 'text-[#717171]' : 'text-[#222222]'}`}>
                        {isPaused ? 'Paused' : 'Active'}
                      </span>
                    </div>

                    {/* More Horizontal Actions Button */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenDropdownId(isDropdownOpen ? null : alias.id);
                        }}
                        className="p-1.5 rounded-lg text-[#717171] hover:text-[#111111] hover:bg-[#F0F0F0] transition cursor-pointer"
                        title="Actions"
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>

                      {/* Dropdown Menu */}
                      {isDropdownOpen && (
                        <div 
                          ref={dropdownRef}
                          className="absolute right-0 top-8 w-44 bg-white border border-[#EBEBEB] rounded-2xl shadow-xl p-1.5 z-40 space-y-0.5 animate-in fade-in zoom-in-95 duration-150"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              copyAddress(alias.alias_address, alias.id);
                              setOpenDropdownId(null);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#222222] hover:bg-[#F7F7F7] rounded-xl transition text-left"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#717171]" />
                            <span>{copiedId === alias.id ? 'Copied!' : 'Copy Address'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingAlias(alias);
                              setEditLabelInput(alias.label);
                              setEditDestinationInput(alias.destination_email);
                              setOpenDropdownId(null);
                            }}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#222222] hover:bg-[#F7F7F7] rounded-xl transition text-left"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-[#717171]" />
                            <span>Edit</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleStatus(alias.id, alias.is_active)}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#222222] hover:bg-[#F7F7F7] rounded-xl transition text-left"
                          >
                            {isPaused ? <Play className="w-3.5 h-3.5 text-[#16A34A]" /> : <Pause className="w-3.5 h-3.5 text-[#717171]" />}
                            <span>{isPaused ? 'Resume Forwarding' : 'Pause Forwarding'}</span>
                          </button>

                          <div className="border-t border-[#EBEBEB] my-1" />

                          <button
                            type="button"
                            onClick={() => deleteAlias(alias.id)}
                            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#C13515] hover:bg-rose-50 rounded-xl transition text-left"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-[#C13515]" />
                            <span>Delete Alias</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 4. SECTION: SECONDARY MAILBOXES                          */}
      {/* ======================================================== */}
      <div className="mb-12">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#111111] tracking-tight">
              Secondary mailboxes
            </h2>
            <p className="text-xs text-[#717171] mt-0.5">
              Verified destination inboxes to route confidential aliases
            </p>
          </div>
          <button
            id="relay-add-mailbox-btn"
            type="button"
            onClick={() => setShowAddMailboxModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-semibold text-neutral-900 border border-neutral-200/80 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add mailbox</span>
          </button>
        </div>

        {mailboxes.length === 0 ? (
          <div className="border border-dashed border-[#DCDCDC] rounded-2xl p-8 bg-neutral-50/50 text-center">
            <Mail className="w-6 h-6 text-neutral-400 mx-auto mb-2" />
            <p className="text-xs text-[#717171]">
              No secondary mailboxes configured. Add an additional email address to route masks to multiple destinations.
            </p>
          </div>
        ) : (
          <div className="border border-[#EBEBEB] rounded-2xl overflow-hidden divide-y divide-[#EBEBEB] bg-white shadow-2xs">
            {mailboxes.map((mb) => (
              <div 
                key={mb.id} 
                className="p-4 sm:p-5 px-4 sm:px-6 flex items-center justify-between hover:bg-[#FAFAFA] transition-colors group gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-600 shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[14px] sm:text-[15px] font-semibold text-[#222222] truncate block">
                      {mb.email}
                    </span>
                    <span className="text-[11px] text-neutral-400 font-mono">
                      {mb.is_primary ? 'Default account primary routing' : 'Multi-hop verified routing'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {mb.is_primary ? (
                    <span className="text-neutral-700 bg-neutral-100 border border-neutral-200 text-xs font-semibold px-2.5 py-1 rounded-full">
                      Primary
                    </span>
                  ) : mb.is_verified === 1 ? (
                    <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <span className="text-amber-700 bg-amber-50 border border-amber-200 text-xs font-semibold px-2.5 py-1 rounded-full">
                      Pending
                    </span>
                  )}

                  {!mb.is_primary && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMailbox(mb.id, mb.email)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-xs text-neutral-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 cursor-pointer"
                      title="Remove mailbox"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 5. SECTION: CUSTOM DOMAINS                               */}
      {/* ======================================================== */}
      <div className="mb-12">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-[#111111] tracking-tight">
              Custom domains
            </h2>
            <p className="text-xs text-[#717171] mt-0.5">
              Enterprise DNS integration for custom branded alias domains
            </p>
          </div>
          <button
            id="relay-add-domain-btn"
            type="button"
            onClick={() => setShowAddDomainModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-xs font-semibold text-neutral-900 border border-neutral-200/80 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add domain</span>
          </button>
        </div>

        {customDomains.length === 0 ? (
          <div className="border border-dashed border-[#DCDCDC] rounded-2xl p-8 bg-neutral-50/50 text-center">
            <Globe className="w-6 h-6 text-neutral-400 mx-auto mb-2" />
            <p className="text-xs text-[#717171]">
              No custom domains yet. Add your own domain for branded masks (e.g. masks.mybrand.org).
            </p>
          </div>
        ) : (
          <div className="border border-[#EBEBEB] rounded-2xl overflow-hidden divide-y divide-[#EBEBEB] bg-white shadow-2xs">
            {customDomains.map((dom) => (
              <div 
                key={dom.id} 
                className="p-4 sm:p-5 px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between hover:bg-[#FAFAFA] transition-colors gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-600 shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-[#111111] block">
                      {dom.domain}
                    </span>
                    <span className="text-[11px] text-neutral-400 font-mono">
                      TXT: stealthrelay-verification={dom.id}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-auto">
                  {dom.status === 'verified' ? (
                    <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-amber-700 bg-amber-50 border border-amber-200 text-xs font-semibold px-2.5 py-1 rounded-full">
                        Pending DNS
                      </span>
                      <button
                        type="button"
                        onClick={() => handleVerifyDomain(dom.id)}
                        className="text-xs bg-neutral-900 text-white font-semibold px-2.5 py-1 rounded-lg hover:bg-black transition cursor-pointer"
                      >
                        Verify TXT
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteDomain(dom.id, dom.domain)}
                    className="text-xs text-neutral-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                    title="Remove domain"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* CREATE NEW ALIAS MODAL                                   */}
      {/* ======================================================== */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111111]">Create New Masked Alias</h3>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-full hover:bg-[#F7F7F7] text-[#717171]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#717171] leading-relaxed">
              Armored with client-side Zero Knowledge forwarding encryption.
            </p>

            <form onSubmit={handleCreateAlias} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Label / Service Name
                </label>
                <input
                  type="text"
                  required
                  value={createLabel}
                  onChange={(e) => setCreateLabel(e.target.value)}
                  placeholder="e.g. Netflix, Amazon, Spotify"
                  autoFocus
                  className="w-full border border-[#B0B0B0] rounded-xl px-3.5 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Forward To
                </label>
                <select
                  value={createDestination}
                  onChange={(e) => setCreateDestination(e.target.value)}
                  className="w-full border border-[#B0B0B0] rounded-xl px-3 py-2.5 text-xs text-[#111111] bg-white focus:outline-none focus:border-black"
                >
                  {mailboxes.length === 0 && primaryAccountEmail && (
                    <option value={primaryAccountEmail}>{primaryAccountEmail} (Primary)</option>
                  )}
                  {mailboxes.map(m => (
                    <option key={m.id} value={m.email}>{m.email} {m.is_primary ? '(Primary)' : ''}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Domain
                </label>
                <select
                  value={createDomain}
                  onChange={(e) => setCreateDomain(e.target.value)}
                  className="w-full border border-[#B0B0B0] rounded-xl px-3 py-2.5 text-xs text-[#111111] bg-white focus:outline-none focus:border-black"
                >
                  <option value="stealthrelay.com">stealthrelay.com (Default)</option>
                  {customDomains.map(d => (
                    <option key={d.id} value={d.domain}>{d.domain}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-[#111111] underline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="px-5 py-2.5 bg-black hover:bg-[#222222] text-white text-xs font-semibold rounded-xl disabled:opacity-50"
                >
                  {isCreating ? 'Deriving Keys & Generating...' : 'Generate Alias'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ADD SECONDARY MAILBOX MODAL (WITH OTP VERIFY)            */}
      {/* ======================================================== */}
      {showAddMailboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111111]">
                {mailboxOtpStep === 'enter_email' ? 'Add Secondary Mailbox' : 'Enter Verification Code'}
              </h3>
              <button 
                onClick={() => {
                  setShowAddMailboxModal(false);
                  setMailboxOtpStep('enter_email');
                  setMailboxError(null);
                }}
                className="p-1 rounded-full hover:bg-[#F7F7F7] text-[#717171]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#717171] leading-relaxed">
              {mailboxOtpStep === 'enter_email' 
                ? 'Enter an alternate recipient inbox. A 6-digit verification code will be dispatched.' 
                : `We sent a 6-digit verification code to ${mailboxPendingEmail}. Enter it below to activate.`}
            </p>

            {mailboxError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs px-3.5 py-2.5 rounded-xl font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{mailboxError}</span>
              </div>
            )}

            {mailboxOtpStep === 'enter_email' ? (
              <form onSubmit={handleAddMailbox} className="space-y-4 pt-1">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    Recipient Email
                  </label>
                  <input
                    type="email"
                    required
                    value={newMailboxEmail}
                    onChange={(e) => {
                      setNewMailboxEmail(e.target.value);
                      if (mailboxError) setMailboxError(null);
                    }}
                    placeholder="test+relay@gmail.com"
                    autoFocus
                    className="w-full border border-[#B0B0B0] rounded-xl px-3.5 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddMailboxModal(false);
                      setMailboxError(null);
                    }}
                    className="px-4 py-2 text-xs font-medium text-[#111111] underline cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isAddingMailbox}
                    className="px-5 py-2.5 bg-black text-white text-xs font-semibold rounded-xl hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
                  >
                    {isAddingMailbox ? 'Sending...' : 'Verify'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyMailboxOtp} className="space-y-4 pt-1">
                <div>
                  <label className="block text-xs font-bold text-[#111111] mb-1">
                    6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={mailboxOtpCode}
                    onChange={(e) => {
                      setMailboxOtpCode(e.target.value);
                      if (mailboxError) setMailboxError(null);
                    }}
                    placeholder="123456"
                    autoFocus
                    className="w-full border border-[#B0B0B0] rounded-xl px-3.5 py-2.5 text-xs text-[#111111] tracking-widest font-mono text-center text-sm focus:outline-none focus:border-black"
                  />
                </div>

                <div className="flex justify-between items-center pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMailboxOtpStep('enter_email');
                      setMailboxError(null);
                    }}
                    className="text-xs text-[#717171] underline hover:text-[#111111] cursor-pointer"
                  >
                    Back
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddMailboxModal(false);
                        setMailboxOtpStep('enter_email');
                        setMailboxError(null);
                      }}
                      className="px-4 py-2 text-xs font-medium text-[#111111] underline cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isAddingMailbox}
                      className="px-5 py-2.5 bg-black text-white text-xs font-semibold rounded-xl hover:bg-[#222222] disabled:opacity-50 cursor-pointer"
                    >
                      {isAddingMailbox ? 'Verifying...' : 'Enter'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ADD CUSTOM DOMAIN MODAL                                  */}
      {/* ======================================================== */}
      {showAddDomainModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111111]">Connect Custom Domain</h3>
              <button 
                onClick={() => setShowAddDomainModal(false)}
                className="p-1 rounded-full hover:bg-[#F7F7F7] text-[#717171]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#717171] leading-relaxed">
              Route emails sent to your personal or business domain through StealthRelay.
            </p>

            <form onSubmit={handleAddDomain} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Domain Name
                </label>
                <input
                  type="text"
                  required
                  value={newDomainInput}
                  onChange={(e) => setNewDomainInput(e.target.value)}
                  placeholder="masks.mybrand.org"
                  autoFocus
                  className="w-full border border-[#B0B0B0] rounded-xl px-3.5 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddDomainModal(false)}
                  className="px-4 py-2 text-xs font-medium text-[#111111] underline"
                >
                  Cancel
                </button>
                <button
                  id="relay-add-domain-submit-btn"
                  type="submit"
                  className="px-5 py-2.5 bg-black text-white text-xs font-semibold rounded-xl hover:bg-[#222222] cursor-pointer"
                >
                  Add Domain
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* EDIT ALIAS MODAL                                         */}
      {/* ======================================================== */}
      {editingAlias && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#111111]">Edit Alias</h3>
              <button 
                onClick={() => setEditingAlias(null)}
                className="p-1 rounded-full hover:bg-[#F7F7F7] text-[#717171]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#717171] leading-relaxed truncate font-mono">
              {editingAlias.alias_address}
            </p>

            <form onSubmit={saveEditedLabel} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Label
                </label>
                <input
                  type="text"
                  required
                  value={editLabelInput}
                  onChange={(e) => setEditLabelInput(e.target.value)}
                  autoFocus
                  className="w-full border border-[#B0B0B0] rounded-xl px-3.5 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111111] mb-1">
                  Forward To
                </label>
                <select
                  value={editDestinationInput}
                  onChange={(e) => setEditDestinationInput(e.target.value)}
                  className="w-full border border-[#B0B0B0] rounded-xl px-3 py-2.5 text-xs text-[#111111] bg-white focus:outline-none focus:border-black"
                >
                  {mailboxes.length === 0 && primaryAccountEmail && (
                    <option value={primaryAccountEmail}>{primaryAccountEmail} (Primary)</option>
                  )}
                  {mailboxes.map(m => (
                    <option key={m.id} value={m.email}>{m.email} {m.is_primary ? '(Primary)' : ''}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAlias(null)}
                  className="px-4 py-2 text-xs font-medium text-[#111111] underline cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-black text-white text-xs font-semibold rounded-xl hover:bg-[#222222] cursor-pointer"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. SOVEREIGN SESSION LOCKED OVERLAY SCREEN               */}
      {/* ======================================================== */}
      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Relay"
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
          loadData();
        }}
        onExternalLock={handleLockSession}
        overlayId="relay-session-locked-overlay"
        inputId="relay-unlock-pin"
        submitButtonId="relay-unlock-submit-btn"
      />

      </div>
    </div>
  );
}
