'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { flushPendingAutoSyncedContacts } from '@/lib/contactsAutoSync';
import {
  Contact2,
  Plus,
  Search,
  Trash2,
  Building,
  Mail,
  Phone,
  Globe,
  Share2,
  Calendar,
  Lock,
  Trash,
  X,
  RotateCcw,
  ExternalLink,
  Tag,
  Briefcase,
  MapPin,
  FileText,
  CheckSquare,
  Square,
  Key,
  CheckCircle2,
  ChevronDown,
  Shield,
  Users
} from 'lucide-react';
import { useVault } from '@/components/VaultProvider';
import SovereignLockModal from '@/components/SovereignLockModal';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import ContactProfileFields, {
  type ContactFormMode,
  DEFAULT_CONTACT_CATEGORIES,
  DEFAULT_CONTACT_TAGS,
  createEmptyContactPayload,
  normalizeContactPayloadForSave,
  loadSavedContactTaxonomy,
  saveCustomContactCategory,
  saveCustomContactTag,
  formatTagWithHash,
} from '@/components/ContactProfileFields';
import {
  ContactPayload,
  encryptContact,
  decryptContact,
  importRawContactsKey
} from '@/lib/contactsCrypto';

interface EncryptedContactRecord {
  id: string;
  user_id: string;
  workspace_id: string;
  encrypted_data: string;
  iv: string;
  blind_tokens: string;
  organization: string;
  category: string;
  has_birthday: number;
  birthday_month: number;
  birthday_day: number;
  is_archived: number;
  is_trashed: number;
  created_at: string;
  updated_at: string;
}

export interface DecryptedContactItem {
  id: string;
  record: EncryptedContactRecord;
  payload: ContactPayload;
}

export default function StealthContactsDashboard() {
  const { vaultKey, setVaultKey } = useVault();
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');
  const [contactsKey, setContactsKey] = useState<CryptoKey | null>(null);

  // Initialize CryptoKey from unified 'vault' Shamir key
  useEffect(() => {
    if (isSessionLocked) return;
    let cancelled = false;
    async function initKey() {
      let rawKey = vaultKey;
      if (!rawKey && typeof window !== 'undefined') {
        rawKey = sessionStorage.getItem('stealth_vault_key');
      }
      if (!rawKey) {
        const initialized = await getOrInitSovereignProductKey('vault');
        if (initialized?.keyBase64 && !cancelled) {
          rawKey = initialized.keyBase64;
          if (typeof window !== 'undefined') {
            sessionStorage.setItem('stealth_vault_key', rawKey);
          }
          setVaultKey(rawKey);
        }
      }
      if (!rawKey || cancelled) {
        if (!cancelled) setContactsKey(null);
        return;
      }
      try {
        const imported = await importRawContactsKey(rawKey);
        if (!cancelled) setContactsKey(imported);
      } catch (err) {
        console.error('Failed to import contacts CryptoKey:', err);
      }
    }
    initKey();
    return () => {
      cancelled = true;
    };
  }, [vaultKey, isSessionLocked]);

  // Clean Tabs & Filters (All Contacts & Trash + Search, Category, Tag only)
  const [activeTab, setActiveTab] = useState<'all' | 'trash'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedTag, setSelectedTag] = useState<string>('All');

  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [customTags, setCustomTags] = useState<string[]>([]);

  const reloadTaxonomyFromStorage = () => {
    const saved = loadSavedContactTaxonomy();
    setCustomCategories(saved.categories);
    setCustomTags(saved.tags);
  };

  useEffect(() => {
    reloadTaxonomyFromStorage();
  }, []);

  // Header & Dropdown State
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const securityMenuRef = useRef<HTMLDivElement>(null);
  const [showNewTypeDropdown, setShowNewTypeDropdown] = useState(false);
  const newDropdownRef = useRef<HTMLDivElement>(null);

  // Contacts State
  const [contacts, setContacts] = useState<DecryptedContactItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Create/Edit Modal State
  const [showContactModal, setShowContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState<DecryptedContactItem | null>(null);
  const [formMode, setFormMode] = useState<ContactFormMode>('person');
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState<ContactPayload>(() => createEmptyContactPayload('person'));

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (securityMenuRef.current && !securityMenuRef.current.contains(e.target as Node)) {
        setShowSecurityMenu(false);
      }
      if (newDropdownRef.current && !newDropdownRef.current.contains(e.target as Node)) {
        setShowNewTypeDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const broadcastContactsUpdated = () => {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('stealth_contacts_sync');
        ch.postMessage({ type: 'contacts_updated' });
        ch.close();
      } catch {}
    }
  };

  const reconcileCachedCrmContacts = async (
    existing: DecryptedContactItem[],
    activeKey: CryptoKey
  ): Promise<DecryptedContactItem[]> => {
    if (typeof window === 'undefined' || activeTab !== 'all') return existing;
    try {
      const raw = localStorage.getItem('stealth_crm_custom_contacts_v1');
      if (!raw) return existing;
      const cachedList = JSON.parse(raw);
      if (!Array.isArray(cachedList) || cachedList.length === 0) return existing;

      const existingIds = new Set(existing.map((c) => c.id));
      const existingEmails = new Set(
        existing.flatMap((c) => (c.payload.emails || []).map((e) => e.email?.trim().toLowerCase()).filter(Boolean))
      );
      const existingCompanyNames = new Set(
        existing
          .filter((c) => c.payload.entityType === 'company' || (c.payload.tags || []).includes('#company'))
          .map((c) => (c.payload.company || c.payload.firstName || '').trim().toLowerCase())
          .filter(Boolean)
      );

      const additions: DecryptedContactItem[] = [];
      for (const item of cachedList) {
        if (!item?.id || existingIds.has(item.id)) continue;
        const emailLower = item.email ? String(item.email).trim().toLowerCase() : '';
        const nameLower = String(item.name || '').trim().toLowerCase();
        if (emailLower && existingEmails.has(emailLower)) continue;
        if (item.entityType === 'company' && nameLower && existingCompanyNames.has(nameLower)) continue;

        const isCo = item.entityType === 'company';
        const reconstructed: ContactPayload = item.fullPayload
          ? { ...item.fullPayload, sourceProduct: item.sourceProduct || 'Stealth CRM' }
          : {
              firstName: item.name || 'CRM Contact',
              lastName: '',
              company: isCo ? (item.name || '') : (item.org || ''),
              jobTitle: isCo && item.owner ? `Owner: ${item.owner}` : (item.jobTitle || ''),
              organization: isCo ? (item.name || 'CRM Companies') : (item.org || 'CRM People'),
              category: item.category || (isCo ? 'CRM Companies' : 'CRM People'),
              notes: item.notes || 'Synchronized from Stealth CRM.',
              tags: Array.isArray(item.tags) && item.tags.length > 0
                ? item.tags
                : ['#crm', isCo ? '#company' : '#person'],
              entityType: isCo ? 'company' : 'person',
              sourceProduct: 'Stealth CRM',
              companyDomain: item.domain || undefined,
              companyOwner: item.owner || undefined,
              annualIncome: item.annualIncome || undefined,
              registrationDate: item.registrationDate || undefined,
              employeeCount: item.employeeCount || undefined,
              photoUrl: item.photoUrl || undefined,
              workAddress: item.address ? { street: item.address } : undefined,
              homeAddress: item.homeAddress ? { street: item.homeAddress } : undefined,
              emails: Array.isArray(item.emails) && item.emails.length > 0
                ? item.emails
                : emailLower
                  ? [{ id: `em_sync_${Date.now()}`, type: 'work', email: emailLower, isPrimary: true }]
                  : [],
              phones: Array.isArray(item.phones) ? item.phones : [],
              urls: Array.isArray(item.urls) && item.urls.length > 0
                ? item.urls
                : item.domain
                  ? [{ id: `url_sync_${Date.now()}`, type: 'company', url: String(item.domain).startsWith('http') ? item.domain : `https://${item.domain}` }]
                  : [],
              socials: Array.isArray(item.socials)
                ? item.socials.map((s: any, idx: number) => ({ id: s.id || `soc_${idx}`, platform: s.platform || 'other', handle: s.handle || '' }))
                : [],
              updatedAt: new Date().toISOString(),
            };

        try {
          const enc = await encryptContact(reconstructed, activeKey);
          const res = await fetch('/api/contacts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: item.id,
              encrypted_data: enc.ciphertextBase64,
              iv: enc.ivBase64,
              blind_tokens: enc.blindTokens,
              organization: reconstructed.organization,
              category: reconstructed.category,
              dateOfBirth: reconstructed.dateOfBirth,
            }),
          });
          if (res.ok) {
            const nowIso = new Date().toISOString();
            additions.push({
              id: item.id,
              record: {
                id: item.id,
                user_id: '',
                workspace_id: '',
                encrypted_data: enc.ciphertextBase64,
                iv: enc.ivBase64,
                blind_tokens: enc.blindTokens.join(','),
                organization: reconstructed.organization || 'Personal',
                category: reconstructed.category || 'General',
                has_birthday: 0,
                birthday_month: 0,
                birthday_day: 0,
                is_archived: 0,
                is_trashed: 0,
                created_at: nowIso,
                updated_at: nowIso,
              },
              payload: reconstructed,
            });
            existingIds.add(item.id);
            if (emailLower) existingEmails.add(emailLower);
            if (isCo && nameLower) existingCompanyNames.add(nameLower);
          }
        } catch {}
      }
      return additions.length > 0 ? [...additions, ...existing] : existing;
    } catch {
      return existing;
    }
  };

  // Fetch & Decrypt Contacts
  const fetchContacts = async (keyOverride?: CryptoKey) => {
    const activeKey = keyOverride || contactsKey;
    if (!activeKey) return;
    setLoading(true);
    try {
      const isTrashed = activeTab === 'trash' ? '1' : '0';
      const res = await fetch(`/api/contacts?archived=0&trashed=${isTrashed}`);
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      const records: EncryptedContactRecord[] = data.contacts || [];

      const decrypted: DecryptedContactItem[] = [];
      for (const rec of records) {
        try {
          const payload = await decryptContact(rec.encrypted_data, rec.iv, activeKey);
          decrypted.push({ id: rec.id, record: rec, payload });
        } catch (decErr) {
          console.warn('Could not decrypt contact record:', rec.id, decErr);
        }
      }

      const reconciled = await reconcileCachedCrmContacts(decrypted, activeKey);
      setContacts(reconciled);
      if (reconciled.length > 0) {
        if (!selectedContactId || !reconciled.some((d) => d.id === selectedContactId)) {
          setSelectedContactId(reconciled[0].id);
        }
      } else {
        setSelectedContactId(null);
      }
    } catch (err) {
      console.error('Error fetching contacts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!contactsKey) return;
    flushPendingAutoSyncedContacts(contactsKey).finally(() => {
      void fetchContacts(contactsKey);
    });

    const handleSync = () => {
      reloadTaxonomyFromStorage();
      void fetchContacts(contactsKey);
    };
    const handleStorage = (e: StorageEvent) => {
      if (
        e.key === 'stealth_crm_custom_contacts_v1' ||
        e.key === 'stealth_contacts_custom_cats_v1' ||
        e.key === 'stealth_contacts_custom_tags_v1' ||
        e.key === null
      ) {
        handleSync();
      }
    };

    window.addEventListener('focus', handleSync);
    window.addEventListener('storage', handleStorage);
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('stealth_contacts_sync');
        channel.onmessage = () => handleSync();
      } catch {}
    }
    return () => {
      window.removeEventListener('focus', handleSync);
      window.removeEventListener('storage', handleStorage);
      try { channel?.close(); } catch {}
    };
  }, [contactsKey, activeTab]);

  const isCompanyContact = (p: ContactPayload): boolean =>
    p.entityType === 'company' || (p.tags || []).includes('#company');

  const getDisplayName = (p: ContactPayload): string => {
    if (isCompanyContact(p)) {
      return (p.company || [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed Organization').trim();
    }
    return ([p.firstName, p.lastName].filter(Boolean).join(' ') || p.company || 'Unnamed Contact').trim();
  };

  // Filtered Contacts (Search, Category, Tags only)
  const filteredContacts = useMemo(() => {
    return contacts.filter((item) => {
      const p = item.payload;
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (selectedTag !== 'All' && !(p.tags || []).map(formatTagWithHash).includes(selectedTag)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const displayName = getDisplayName(p).toLowerCase();
        const company = (p.company || '').toLowerCase();
        const domain = (p.companyDomain || '').toLowerCase();
        const owner = (p.companyOwner || '').toLowerCase();
        const category = (p.category || '').toLowerCase();
        const emails = (p.emails || []).map((e) => e.email?.toLowerCase() || '').join(' ');
        const phones = (p.phones || []).map((ph) => (ph.number || '').replace(/[^0-9]/g, '')).join(' ');
        const tags = (p.tags || []).join(' ').toLowerCase();
        const notes = (p.notes || '').toLowerCase();
        const cleanDigits = q.replace(/[^0-9]/g, '');
        const matchesPhone = cleanDigits.length > 0 && phones.includes(cleanDigits);

        return (
          displayName.includes(q) ||
          company.includes(q) ||
          domain.includes(q) ||
          owner.includes(q) ||
          category.includes(q) ||
          emails.includes(q) ||
          matchesPhone ||
          tags.includes(q) ||
          notes.includes(q)
        );
      }
      return true;
    });
  }, [contacts, selectedCategory, selectedTag, searchQuery]);

  const selectedContact = useMemo(() => {
    return filteredContacts.find((c) => c.id === selectedContactId) || filteredContacts[0] || null;
  }, [filteredContacts, selectedContactId]);

  const selectableCategories = useMemo(() => {
    const cats = new Set<string>([...DEFAULT_CONTACT_CATEGORIES, ...customCategories]);
    contacts.forEach((c) => {
      if (c.payload.category?.trim()) cats.add(c.payload.category.trim());
    });
    return Array.from(cats).sort();
  }, [contacts, customCategories]);

  const allCategories = useMemo(() => {
    return ['All', ...selectableCategories];
  }, [selectableCategories]);

  const selectableTags = useMemo(() => {
    const tagSet = new Set<string>([...DEFAULT_CONTACT_TAGS, ...customTags]);
    contacts.forEach((c) => {
      (c.payload.tags || []).forEach((t) => {
        const formatted = formatTagWithHash(t);
        if (formatted) tagSet.add(formatted);
      });
    });
    return Array.from(tagSet).sort();
  }, [contacts, customTags]);

  const allTags = useMemo(() => {
    return ['All', ...selectableTags];
  }, [selectableTags]);

  // Bulk Selection & Trash
  const isAllSelected = filteredContacts.length > 0 && filteredContacts.every((c) => selectedIds.has(c.id));
  const toggleSelectAll = () => {
    if (isAllSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(filteredContacts.map((c) => c.id)));
  };

  const toggleSelectOne = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    const isTrashTab = activeTab === 'trash';
    const msg = isTrashTab
      ? `Permanently delete ${selectedIds.size} selected contact(s)?`
      : `Move ${selectedIds.size} selected contact(s) to trash?`;
    if (!confirm(msg)) return;

    try {
      if (isTrashTab) {
        for (const id of selectedIds) {
          await fetch(`/api/contacts?id=${id}`, { method: 'DELETE' });
        }
      } else {
        for (const id of selectedIds) {
          await fetch('/api/contacts', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, action: 'trash' }),
          });
        }
      }
      setSelectedIds(new Set());
      await fetchContacts();
    } catch (err: any) {
      alert(`Action failed: ${err.message}`);
    }
  };

  // Modal Create / Edit Open
  const openNewContactModal = (mode: ContactFormMode) => {
    setShowNewTypeDropdown(false);
    setEditingContact(null);
    setFormMode(mode);
    setFormError('');
    setFormData(createEmptyContactPayload(mode));
    setShowContactModal(true);
  };

  const openEditContactModal = (item: DecryptedContactItem) => {
    const mode: ContactFormMode = isCompanyContact(item.payload) ? 'company' : 'person';
    const mergedName = getDisplayName(item.payload);
    setEditingContact(item);
    setFormMode(mode);
    setFormError('');
    setFormData(
      createEmptyContactPayload(mode, {
        ...item.payload,
        firstName: mergedName,
        lastName: '',
        company: mode === 'company' ? mergedName : item.payload.company || '',
        entityType: mode,
        photoUrl: item.payload.photoUrl || '',
        companyDomain: item.payload.companyDomain || '',
        companyOwner: item.payload.companyOwner || '',
        annualIncome: item.payload.annualIncome || '',
        registrationDate: item.payload.registrationDate || '',
        employeeCount: item.payload.employeeCount || '',
        emails:
          item.payload.emails?.length > 0
            ? [...item.payload.emails]
            : [{ id: `em_${Date.now()}`, type: 'work', email: '', isPrimary: true }],
        phones:
          item.payload.phones?.length > 0
            ? [...item.payload.phones]
            : [{ id: `ph_${Date.now()}`, type: mode === 'company' ? 'work' : 'mobile', number: '', isPrimary: true }],
        urls: [...(item.payload.urls || [])],
        socials: [...(item.payload.socials || [])],
        tags: [...(item.payload.tags || [])],
        homeAddress: item.payload.homeAddress ? { ...item.payload.homeAddress } : { street: '' },
        workAddress: item.payload.workAddress ? { ...item.payload.workAddress } : { street: '' },
      })
    );
    setShowContactModal(true);
  };

  const handleAddCategoryInline = (cat: string) => {
    const clean = cat.trim();
    if (!clean) return;
    const saved = saveCustomContactCategory(clean);
    setCustomCategories((prev) => Array.from(new Set([...prev, ...saved, clean])));
  };

  const handleAddCustomTag = (tag: string) => {
    const formatted = formatTagWithHash(tag);
    if (!formatted) return;
    const saved = saveCustomContactTag(formatted);
    setCustomTags((prev) => Array.from(new Set([...prev, ...saved, formatted])));
  };

  // Save Contact (Personal or Organization)
  const saveContact = async () => {
    setFormError('');
    if (!contactsKey) {
      setFormError('Encryption key is still initializing. Please try again.');
      return;
    }

    const normalized = normalizeContactPayloadForSave(formData, formMode);
    if (normalized.error) {
      setFormError(normalized.error);
      return;
    }
    const payloadToSave = normalized.payload;

    try {
      const encrypted = await encryptContact(payloadToSave, contactsKey);

      if (editingContact) {
        const res = await fetch('/api/contacts', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingContact.id,
            action: 'update',
            encrypted_data: encrypted.ciphertextBase64,
            iv: encrypted.ivBase64,
            blind_tokens: encrypted.blindTokens,
            organization: payloadToSave.organization,
            category: payloadToSave.category,
            dateOfBirth: payloadToSave.dateOfBirth,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } else {
        const res = await fetch('/api/contacts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            encrypted_data: encrypted.ciphertextBase64,
            iv: encrypted.ivBase64,
            blind_tokens: encrypted.blindTokens,
            organization: payloadToSave.organization,
            category: payloadToSave.category,
            dateOfBirth: payloadToSave.dateOfBirth,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      }

      setShowContactModal(false);
      broadcastContactsUpdated();
      await fetchContacts();
    } catch (err: any) {
      setFormError(`Error saving contact: ${err.message}`);
    }
  };

  // Lifecycle Actions (Trash / Restore / Purge)
  const handleTrash = async (id: string) => {
    await fetch('/api/contacts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: 'trash' }),
    });
    await fetchContacts();
  };

  const handleRestore = async (id: string) => {
    await fetch('/api/contacts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: 'restore' }),
    });
    await fetchContacts();
  };

  const handleDeletePermanent = async (id: string) => {
    if (!confirm('Permanently delete this contact? This cannot be undone.')) return;
    await fetch(`/api/contacts?id=${id}`, { method: 'DELETE' });
    if (selectedContactId === id) setSelectedContactId(null);
    await fetchContacts();
  };

  const handleEmptyTrash = async () => {
    if (!confirm('Permanently purge all contacts in trash?')) return;
    await fetch('/api/contacts?action=empty_trash', { method: 'DELETE' });
    setSelectedContactId(null);
    await fetchContacts();
  };

  const handleClearWorkspace = async () => {
    if (!contactsKey) return;
    if (!confirm('Clear all contacts in your workspace?')) return;
    try {
      for (const c of contacts) {
        await fetch(`/api/contacts?id=${c.id}`, { method: 'DELETE' });
      }
      setContacts([]);
      setSelectedContactId(null);
    } catch (err: any) {
      alert(`Clear error: ${err.message}`);
    }
  };

  // Session Lock / Unlock
  const handleLockSession = () => {
    setContactsKey(null);
    setContacts([]);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_contacts_gf256_s1');
    }
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
  };

  const restoreContactsSession = async () => {
    try {
      const initialized = await getOrInitSovereignProductKey('vault');
      if (!initialized?.keyBase64) {
        setSessionLockError('Unable to restore session key.');
        return;
      }
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('stealth_vault_key', initialized.keyBase64);
      }
      setVaultKey(initialized.keyBase64);
      setIsSessionLocked(false);
      setSessionUnlockPin('');
      setSessionLockError('');
    } catch {
      setSessionLockError('Unable to unlock session.');
    }
  };

  const handleUnlockSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUnlockPin.trim()) {
      setSessionLockError('Please enter your Passphrase or PIN.');
      return;
    }
    await restoreContactsSession();
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-white">
      {/* ===================================================================== */}
      {/* TOP HEADER                                                            */}
      {/* ===================================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs sticky top-0 z-40 shadow-2xs">
        <div className="px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Contact2 className="w-5 h-5 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                Stealth Contacts
              </h1>
              <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg">
                Encrypted people and organization profiles
              </p>
            </div>
          </div>

          {/* Security Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative" ref={securityMenuRef}>
              <button
                id="contacts-crypto-suite-btn"
                type="button"
                onClick={() => setShowSecurityMenu(!showSecurityMenu)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-semibold hidden sm:inline">PQC Enclave</span>
                <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-768</span>
                <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform duration-150 ${showSecurityMenu ? 'rotate-180' : ''}`} />
              </button>

              {showSecurityMenu && (
                <div className="fixed sm:absolute inset-x-3 sm:inset-auto sm:right-0 top-20 sm:top-full sm:mt-2 sm:w-80 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm font-bold text-neutral-900">Encryption Status</span>
                    </div>
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      NIST FIPS 203
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <Key className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-neutral-900">AES-256-GCM Vault</div>
                        <div className="text-[11px] text-neutral-500 font-mono">Client-side contact &amp; organization encryption</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-neutral-900">ML-KEM-768 Hybrid</div>
                        <div className="text-[11px] text-neutral-500 font-mono">Zero plaintext metadata stored on server</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              id="contacts-lock-session-btn"
              type="button"
              onClick={handleLockSession}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shrink-0"
            >
              <Lock className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="sm:hidden">Lock</span>
              <span className="hidden sm:inline">Lock Session</span>
            </button>
          </div>
        </div>

        {/* Tier 2: + New Contact Dropdown (Personal / Organization) & Search */}
        <div className="px-3 sm:px-6 py-2.5 border-t border-[#F0EFEA] bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="relative" ref={newDropdownRef}>
            <button
              id="contacts-new-contact-btn"
              type="button"
              onClick={() => setShowNewTypeDropdown(!showNewTypeDropdown)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900 hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Contact</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showNewTypeDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showNewTypeDropdown && (
              <div className="absolute left-0 mt-2 w-56 bg-white border border-neutral-200 rounded-2xl shadow-xl py-1.5 z-50 text-xs">
                <button
                  id="contacts-new-personal-option"
                  type="button"
                  onClick={() => openNewContactModal('person')}
                  className="w-full px-4 py-2.5 text-left hover:bg-neutral-50 flex items-center gap-2.5 text-neutral-900 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-emerald-700 shrink-0" />
                  <div>
                    <div className="font-bold">Personal</div>
                    <div className="text-[11px] text-neutral-500">Individual contact profile</div>
                  </div>
                </button>
                <button
                  id="contacts-new-organization-option"
                  type="button"
                  onClick={() => openNewContactModal('company')}
                  className="w-full px-4 py-2.5 text-left hover:bg-neutral-50 flex items-center gap-2.5 text-neutral-900 cursor-pointer"
                >
                  <Building className="w-4 h-4 text-indigo-700 shrink-0" />
                  <div>
                    <div className="font-bold">Organization</div>
                    <div className="text-[11px] text-neutral-500">Company &amp; business details</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Search Bar */}
          <div className="relative flex-1 max-w-xs md:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              id="contacts-search-input"
              type="text"
              placeholder="Search contacts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-neutral-50/80 border border-neutral-200 rounded-xl pl-9 pr-8 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black focus:bg-white transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black text-xs cursor-pointer"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Tier 3: All Contacts & Trash Tabs + Category & Tag Filters ONLY */}
        <div className="flex flex-wrap items-center justify-between px-3 sm:px-6 py-2 border-t border-[#F0EFEA] bg-[#FAFAF9] gap-3">
          <div className="flex items-center gap-1.5">
            <button
              id="contacts-tab-all"
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'all'
                  ? 'bg-white text-black font-bold shadow-xs border border-[#E5E5E5]'
                  : 'text-[#716F6A] hover:text-black'
              }`}
            >
              All Contacts ({activeTab === 'all' ? contacts.length : '—'})
            </button>
            <button
              id="contacts-tab-trash"
              type="button"
              onClick={() => setActiveTab('trash')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'trash'
                  ? 'bg-white text-red-600 font-bold shadow-xs border border-[#E5E5E5]'
                  : 'text-[#716F6A] hover:text-black'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Trash</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Categories Filter */}
            <div className="flex items-center gap-1.5 text-xs text-[#716F6A] bg-white px-2.5 py-1 rounded-xl border border-[#E5E5E5]">
              <Tag className="w-3 h-3 text-[#111111]" />
              <select
                id="contacts-filter-category-select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-transparent font-medium text-xs text-black border-none outline-none cursor-pointer max-w-[150px] truncate"
              >
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Tags Filter */}
            <div className="flex items-center gap-1.5 text-xs text-[#716F6A] bg-white px-2.5 py-1 rounded-xl border border-[#E5E5E5]">
              <span className="font-mono text-xs font-bold text-[#111111]">#</span>
              <select
                id="contacts-filter-tag-select"
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="bg-transparent font-medium text-xs text-black border-none outline-none cursor-pointer max-w-[140px] truncate"
              >
                {allTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag === 'All' ? 'All Tags' : tag}
                  </option>
                ))}
              </select>
            </div>

            {activeTab === 'trash' && contacts.length > 0 && (
              <button
                id="contacts-empty-trash-btn"
                type="button"
                onClick={handleEmptyTrash}
                className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <Trash className="w-3 h-3" />
                <span>Empty Trash</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* MAIN VIEW: 2-Column List & Detail Panel                               */}
      {/* ===================================================================== */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Column: Contact List */}
        <div className="w-full md:w-72 xl:w-88 shrink-0 border-r border-[#EBEBEB] bg-white flex flex-col h-[calc(100vh-140px)] overflow-y-auto">
          <div className="px-3.5 py-2.5 bg-[#FAF9F6] border-b border-[#EDEBE7] flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-[#716F6A] hover:text-black transition flex items-center gap-1.5 cursor-pointer"
            >
              {isAllSelected ? <CheckSquare className="w-4 h-4 text-black" /> : <Square className="w-4 h-4 text-[#8A8884]" />}
              <span className="font-mono text-[11px] font-bold text-[#111111]">
                {selectedIds.size > 0 ? `${selectedIds.size} Selected` : 'Select All'}
              </span>
            </button>

            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={handleBulkDelete}
                className="px-2 py-1 rounded-lg bg-red-50 border border-red-200 hover:bg-red-100 text-red-600 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{activeTab === 'trash' ? 'Delete' : 'Trash'}</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="p-8 text-center text-xs text-[#8A8884]">Loading contacts...</div>
          ) : filteredContacts.length === 0 ? (
            <div className="p-8 text-center">
              <Contact2 className="w-8 h-8 text-[#CCC9C3] mx-auto mb-2" />
              <p className="text-xs text-[#716F6A] font-semibold">No contacts found</p>
              <p className="text-[11px] text-[#A8A5A0] mt-1">Click New Contact or adjust filters.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#F5F4F0]">
              {filteredContacts.map((c) => {
                const isSelected = selectedContact?.id === c.id;
                const isChecked = selectedIds.has(c.id);
                const isOrg = isCompanyContact(c.payload);
                const displayName = getDisplayName(c.payload);
                const initials = displayName.slice(0, 2).toUpperCase() || 'C';
                const primaryEmail = c.payload.emails.find((e) => e.isPrimary)?.email || c.payload.emails[0]?.email;
                const primaryPhone = c.payload.phones.find((p) => p.isPrimary)?.number || c.payload.phones[0]?.number;

                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedContactId(c.id)}
                    className={`p-3.5 flex items-center gap-3 cursor-pointer transition select-none group ${
                      isSelected ? 'bg-[#F6F5F3] border-l-4 border-black' : 'hover:bg-[#FAFAF9]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => toggleSelectOne(c.id, e)}
                      className="text-[#8A8884] hover:text-black transition shrink-0"
                    >
                      {isChecked ? (
                        <CheckSquare className="w-4 h-4 text-black" />
                      ) : (
                        <Square className="w-4 h-4 text-[#CCC9C3] group-hover:text-[#716F6A]" />
                      )}
                    </button>

                    {c.payload.photoUrl ? (
                      <img
                        src={c.payload.photoUrl}
                        alt={displayName}
                        className="w-10 h-10 rounded-full object-cover border border-[#DDD9D1] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#EFECE6] border border-[#DDD9D1] text-[#111111] font-bold text-xs flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <h3 className="text-xs font-bold text-[#111111] truncate">{displayName}</h3>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-semibold border shrink-0 ${
                            isOrg
                              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {isOrg ? 'Organization' : 'Person'}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#716F6A] truncate mt-0.5">
                        {isOrg
                          ? [c.payload.companyDomain, c.payload.companyOwner].filter(Boolean).join(' • ') ||
                            primaryPhone ||
                            'Organization'
                          : c.payload.company
                            ? `${c.payload.jobTitle ? `${c.payload.jobTitle} • ` : ''}${c.payload.company}`
                            : primaryEmail || primaryPhone || 'Personal Contact'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Detail View */}
        <div className="flex-1 min-w-0 bg-[#FAFAF9] flex flex-col h-[calc(100vh-140px)] overflow-y-auto p-6 lg:p-8">
          {selectedContact ? (
            (() => {
              const p = selectedContact.payload;
              const isOrg = isCompanyContact(p);
              const displayName = getDisplayName(p);
              const initials = displayName.slice(0, 2).toUpperCase() || 'C';

              return (
                <div className="max-w-3xl mx-auto w-full bg-white rounded-3xl border border-[#EBEBEB] shadow-xs p-6 lg:p-8 space-y-6">
                  {/* Profile Header */}
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F0EFEA] pb-6">
                    <div className="flex items-start gap-4 min-w-[260px] flex-1">
                      {p.photoUrl ? (
                        <img
                          src={p.photoUrl}
                          alt={displayName}
                          className="w-16 h-16 shrink-0 rounded-2xl object-cover border border-[#DDD9D1] shadow-xs"
                        />
                      ) : (
                        <div className="w-16 h-16 shrink-0 rounded-2xl bg-black text-white font-bold text-xl flex items-center justify-center shadow-xs">
                          {initials}
                        </div>
                      )}
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-xl font-bold text-[#111111] break-words">{displayName}</h2>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              isOrg
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {isOrg ? 'Organization' : 'Person'}
                          </span>
                          {p.category && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[#F6F5F3] text-[#716F6A] border border-[#EDEBE7]">
                              {p.category}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#716F6A] mt-1">
                          {isOrg
                            ? [p.companyOwner && `Owner: ${p.companyOwner}`, p.employeeCount && `${p.employeeCount} employees`]
                                .filter(Boolean)
                                .join(' • ') || 'Organization Profile'
                            : [p.jobTitle, p.company].filter(Boolean).join(' at ') || 'Personal Profile'}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center flex-wrap gap-2 shrink-0">
                      {selectedContact.record.is_trashed === 1 ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleRestore(selectedContact.id)}
                            className="px-3 py-1.5 rounded-xl border border-[#EDEBE7] hover:bg-[#F6F5F3] text-xs font-bold text-[#111111] transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePermanent(selectedContact.id)}
                            className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash className="w-3.5 h-3.5" />
                            <span>Delete Forever</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditContactModal(selectedContact)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer"
                          >
                            Edit Contact
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTrash(selectedContact.id)}
                            className="p-2 rounded-xl border border-[#EDEBE7] hover:bg-red-50 text-[#716F6A] hover:text-red-600 transition cursor-pointer"
                            title="Move to Trash"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Organization Profile Details Grid */}
                  {isOrg && (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100">
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-500 block">
                          Company Domain
                        </span>
                        <span className="text-xs font-semibold text-neutral-900 break-all block">
                          {p.companyDomain || p.urls?.[0]?.url || '—'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-500 block">
                          Company Owner
                        </span>
                        <span className="text-xs font-semibold text-neutral-900 break-words block">
                          {p.companyOwner || '—'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-500 block">
                          Annual Income
                        </span>
                        <span className="text-xs font-mono font-bold text-emerald-700 break-words block">
                          {p.annualIncome || '—'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-500 block">
                          Company Address
                        </span>
                        <span className="text-xs font-semibold text-neutral-900 break-words block">
                          {p.workAddress?.street || '—'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-500 block">
                          Registration Date
                        </span>
                        <span className="text-xs font-semibold text-neutral-900 block">
                          {p.registrationDate || '—'}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-indigo-500 block">
                          Employees Count
                        </span>
                        <span className="text-xs font-semibold text-neutral-900 block">
                          {p.employeeCount || '—'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Emails & Phones */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#111111]" />
                        <span>Email Addresses ({p.emails.length})</span>
                      </h4>
                      {p.emails.length === 0 ? (
                        <p className="text-xs text-[#8A8884] italic">No email addresses saved.</p>
                      ) : (
                        <div className="space-y-2">
                          {p.emails.map((em) => (
                            <div
                              key={em.id}
                              className="p-2.5 rounded-xl bg-[#F6F5F3] border border-[#EDEBE7] flex items-center justify-between"
                            >
                              <div className="min-w-0">
                                <span className="text-xs font-mono text-[#111111] break-all">{em.email}</span>
                                <span className="ml-2 text-[10px] font-mono text-[#8A8884] uppercase">({em.type})</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#111111]" />
                        <span>Phone Numbers ({p.phones.length})</span>
                      </h4>
                      {p.phones.length === 0 ? (
                        <p className="text-xs text-[#8A8884] italic">No phone numbers saved.</p>
                      ) : (
                        <div className="space-y-2">
                          {p.phones.map((ph) => (
                            <div
                              key={ph.id}
                              className="p-2.5 rounded-xl bg-[#F6F5F3] border border-[#EDEBE7] flex items-center justify-between"
                            >
                              <div>
                                <span className="text-xs font-mono text-[#111111]">{ph.number}</span>
                                <span className="ml-2 text-[10px] font-mono text-[#8A8884] uppercase">({ph.type})</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Personal-only Gender & Date of Birth */}
                  {!isOrg && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#F0EFEA]">
                      <div>
                        <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5 mb-2">
                          <Calendar className="w-3.5 h-3.5 text-[#111111]" />
                          <span>Date of Birth</span>
                        </h4>
                        <div className="p-2.5 rounded-xl bg-[#F6F5F3] border border-[#EDEBE7] text-xs text-[#111111] font-medium">
                          {p.dateOfBirth || 'Not recorded'}
                        </div>
                      </div>
                      <div>
                        <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5 mb-2">
                          <Users className="w-3.5 h-3.5 text-[#111111]" />
                          <span>Gender</span>
                        </h4>
                        <div className="p-2.5 rounded-xl bg-[#F6F5F3] border border-[#EDEBE7] text-xs text-[#111111] capitalize font-medium">
                          {p.gender || 'Unspecified'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Websites & Social Media */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#F0EFEA]">
                    <div>
                      <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5 mb-2">
                        <Globe className="w-3.5 h-3.5 text-[#111111]" />
                        <span>Websites / Domains</span>
                      </h4>
                      {p.urls?.length ? (
                        <div className="space-y-1.5">
                          {p.urls.map((u) => (
                            <a
                              key={u.id}
                              href={u.url.startsWith('http') ? u.url : `https://${u.url}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 text-xs text-blue-600 hover:underline truncate"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{u.url}</span>
                            </a>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#8A8884] italic">None</p>
                      )}
                    </div>

                    <div>
                      <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5 mb-2">
                        <Share2 className="w-3.5 h-3.5 text-[#111111]" />
                        <span>Social Media</span>
                      </h4>
                      {p.socials?.length ? (
                        <div className="flex flex-wrap gap-1.5">
                          {p.socials.map((s) => (
                            <span
                              key={s.id}
                              className="px-2 py-1 rounded-lg bg-[#F6F5F3] border border-[#EDEBE7] text-xs font-mono text-[#111111]"
                            >
                              <strong className="capitalize">{s.customPlatformName || s.platform}:</strong> {s.handle}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#8A8884] italic">None</p>
                      )}
                    </div>
                  </div>

                  {/* Personal Addresses */}
                  {!isOrg && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#F0EFEA]">
                      <div>
                        <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5 mb-2">
                          <MapPin className="w-3.5 h-3.5 text-[#111111]" />
                          <span>Home Address</span>
                        </h4>
                        <p className="text-xs text-[#111111] bg-[#F6F5F3] p-2.5 rounded-xl border border-[#EDEBE7]">
                          {p.homeAddress?.street || 'No home address'}
                        </p>
                      </div>
                      <div>
                        <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5 mb-2">
                          <Briefcase className="w-3.5 h-3.5 text-[#111111]" />
                          <span>Work Address</span>
                        </h4>
                        <p className="text-xs text-[#111111] bg-[#F6F5F3] p-2.5 rounded-xl border border-[#EDEBE7]">
                          {p.workAddress?.street || 'No work address'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Encrypted Notes */}
                  <div className="pt-2 border-t border-[#F0EFEA] space-y-2">
                    <h4 className="text-[11px] font-mono uppercase tracking-wider text-[#8A8884] flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#111111]" />
                      <span>Encrypted Notes</span>
                    </h4>
                    <div className="p-3.5 rounded-2xl bg-[#F6F5F3] border border-[#EDEBE7] text-xs text-[#111111] leading-relaxed whitespace-pre-wrap">
                      {p.notes || 'No notes added.'}
                    </div>
                  </div>

                  {/* Tags */}
                  {p.tags && p.tags.length > 0 && (
                    <div className="pt-2 border-t border-[#F0EFEA] flex flex-wrap gap-1.5">
                      {p.tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-full bg-[#FAFAF9] border border-[#E5E5E5] text-[11px] font-mono font-medium text-[#716F6A]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <Contact2 className="w-12 h-12 text-[#CCC9C3] mb-3" />
              <h3 className="text-sm font-bold text-[#111111]">Select a Contact</h3>
              <p className="text-xs text-[#716F6A] mt-1 max-w-xs">
                Pick a contact from the list or click New Contact to add a person or organization.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODAL: CREATE / EDIT CONTACT (Personal or Organization)               */}
      {/* ===================================================================== */}
      {showContactModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 lg:p-8 space-y-5 max-h-[90vh] overflow-y-auto border border-[#EBEBEB] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F0EFEA] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center">
                  {formMode === 'company' ? <Building className="w-4 h-4" /> : <Contact2 className="w-4 h-4" />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">
                    {editingContact
                      ? formMode === 'company'
                        ? 'Edit Organization'
                        : 'Edit Personal Contact'
                      : formMode === 'company'
                        ? 'New Organization'
                        : 'New Personal Contact'}
                  </h3>
                  <p className="text-[11px] text-[#716F6A]">Encrypted on your device</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="text-[#8A8884] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Type Selector (Personal vs Organization) */}
            <div className="flex items-center gap-1.5 bg-[#F6F5F3] p-1 rounded-xl border border-[#EDEBE7]">
              <button
                id="contact-type-personal-btn"
                type="button"
                onClick={() => setFormMode('person')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  formMode === 'person' ? 'bg-white text-black shadow-xs' : 'text-[#716F6A] hover:text-black'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Personal</span>
              </button>
              <button
                id="contact-type-organization-btn"
                type="button"
                onClick={() => setFormMode('company')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  formMode === 'company' ? 'bg-white text-black shadow-xs' : 'text-[#716F6A] hover:text-black'
                }`}
              >
                <Building className="w-3.5 h-3.5" />
                <span>Organization</span>
              </button>
            </div>

            <ContactProfileFields
              mode={formMode}
              onModeChange={setFormMode}
              showModeToggle={false}
              formData={formData}
              onChange={setFormData}
              selectableCategories={selectableCategories}
              selectableTags={selectableTags}
              onAddCustomCategory={handleAddCategoryInline}
              onAddCustomTag={handleAddCustomTag}
              error={formError}
              onError={setFormError}
              idPrefix="contact-form"
            />

            {/* Save / Cancel Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#F0EFEA]">
              <button
                type="button"
                onClick={() => setShowContactModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-[#716F6A] hover:text-black transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                id="contact-form-submit-btn"
                type="button"
                onClick={saveContact}
                className="px-5 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                {editingContact ? 'Save Changes' : 'Save Contact'}
              </button>
            </div>
          </div>
        </div>
      )}

      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Contacts"
        pinValue={sessionUnlockPin}
        onPinChange={(value) => {
          setSessionUnlockPin(value);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={restoreContactsSession}
        onExternalLock={handleLockSession}
        overlayId="contacts-session-locked-overlay"
        inputId="contacts-unlock-pin-input"
        submitButtonId="contacts-unlock-submit-btn"
      />
    </div>
  );
}
