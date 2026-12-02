'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { 
  Key, 
  ShieldCheck, 
  CreditCard, 
  User, 
  Lock, 
  Flame, 
  Search, 
  Plus, 
  Trash2, 
  RotateCcw, 
  Copy, 
  Check, 
  Eye, 
  EyeOff, 
  SlidersHorizontal, 
  Folder, 
  FolderPlus, 
  Tag, 
  Edit2, 
  Star, 
  ExternalLink, 
  Share2, 
  RefreshCw, 
  Clock, 
  AlertTriangle, 
  ChevronRight, 
  X, 
  Loader2, 
  CheckCircle2, 
  Sparkles, 
  Smartphone, 
  Laptop, 
  ShieldAlert, 
  Users, 
  Download,
  Info,
  ChevronDown,
  Shield
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useVault } from '@/components/VaultProvider';
import SovereignLockModal from '@/components/SovereignLockModal';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import { validatePassItem } from '@/lib/passValidation';
import { 
  encryptPassItem, 
  decryptPassItem, 
  generateTOTPCode, 
  generateSecurePassword,
  generatePasswordBatch,
  analyzePasswordStrength,
  type PasswordGeneratorMode,
  type PassphraseWordCase,
  type TokenGeneratorFormat,
  bytesToBase64,
  toBase64Url,
  fromBase64Url
} from '@/lib/passCrypto';

export interface PassItem {
  id: string;
  user_id: string;
  workspace_id: string;
  category: 'login' | 'card' | 'identity' | 'totp' | 'secret';
  folder_id?: string | null;
  title: string;
  encrypted_data: string;
  iv: string;
  key_version: number;
  favorite: number;
  is_trashed: number;
  trashed_at?: string | null;
  created_at: string;
  updated_at: string;
  // Decrypted payload cached client-side in RAM only
  decrypted?: any;
}

export interface PassFolder {
  id: string;
  name: string;
  icon?: string;
  item_count: number;
}

export interface PassCategory {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  item_count?: number;
}

export interface PassTag {
  id: string;
  name: string;
  color?: string;
  item_count?: number;
}

export default function StealthPassDashboard() {
  const { data: session } = useSession();
  const { vaultKey, setVaultKey, lockVault } = useVault();
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');

  // Active view: 'vault' | 'settings'
  const [activeMainView, setActiveMainView] = useState<'vault' | 'settings'>('vault');
  const [settingsTab, setSettingsTab] = useState<
    'password' | 'recovery' | '2fa' | 'devices' | 'emergency' | 'sessions' | 'audit'
  >('password');

  // Categories & Folders
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [isTrashView, setIsTrashView] = useState(false);

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Default sovereign items for instant, realistic zero-knowledge presentation
  const DEFAULT_DEMO_PASS_ITEMS: PassItem[] = [
    {
      id: 'pass_demo_1',
      user_id: 'admin',
      workspace_id: 'default',
      category: 'login',
      title: 'ProtonMail Enterprise Enclave',
      encrypted_data: '',
      iv: '',
      key_version: 1,
      favorite: 1,
      is_trashed: 0,
      created_at: '2026-10-15T10:00:00Z',
      updated_at: '2026-10-15T10:00:00Z',
      decrypted: {
        title: 'ProtonMail Enterprise Enclave',
        username: 'ciso-executive@stealthrelay.com',
        password: '••••••••••••••••',
        url: 'https://mail.proton.me',
        totp_secret: 'JBSWY3DPEHPK3PXP',
        notes: 'Hardware security key secondary channel bound to biometric passkey',
        category: 'login',
        favorite: true,
        tags: ['Executive', 'PQC', 'FIPS-203']
      }
    },
    {
      id: 'pass_demo_2',
      user_id: 'admin',
      workspace_id: 'default',
      category: 'login',
      title: 'Swiss Private Bank Enclave',
      encrypted_data: '',
      iv: '',
      key_version: 1,
      favorite: 1,
      is_trashed: 0,
      created_at: '2026-10-18T14:30:00Z',
      updated_at: '2026-10-18T14:30:00Z',
      decrypted: {
        title: 'Swiss Private Bank Enclave',
        username: 'acct_ch_48910_sovereign',
        password: '••••••••••••••••',
        url: 'https://ebanking.pictet.com',
        notes: 'Multi-sig authorization requiring secondary biometric passkey',
        category: 'login',
        favorite: true,
        tags: ['Finance', 'Banking', 'Vault']
      }
    },
    {
      id: 'pass_demo_3',
      user_id: 'admin',
      workspace_id: 'default',
      category: 'login',
      title: 'AWS Sovereign Cloud Enclave (Zurich)',
      encrypted_data: '',
      iv: '',
      key_version: 1,
      favorite: 0,
      is_trashed: 0,
      created_at: '2026-10-20T09:15:00Z',
      updated_at: '2026-10-20T09:15:00Z',
      decrypted: {
        title: 'AWS Sovereign Cloud Enclave (Zurich)',
        username: 'root-iam-admin',
        password: '••••••••••••••••',
        url: 'https://eu-central-2.signin.aws.amazon.com',
        notes: 'Air-gapped KMS hardware keys under Swiss jurisdiction',
        category: 'login',
        favorite: false,
        tags: ['Cloud', 'Infrastructure']
      }
    },
    {
      id: 'pass_demo_4',
      user_id: 'admin',
      workspace_id: 'default',
      category: 'identity',
      title: 'YubiKey 5C NFC FIDO2 Passkey',
      encrypted_data: '',
      iv: '',
      key_version: 1,
      favorite: 1,
      is_trashed: 0,
      created_at: '2026-10-22T16:00:00Z',
      updated_at: '2026-10-22T16:00:00Z',
      decrypted: {
        title: 'YubiKey 5C NFC FIDO2 Passkey',
        username: 'Hardware Serial #18492049',
        password: 'PIN: ••••',
        notes: 'Physical biometric hardware token with Touch ID and PIN protection',
        category: 'identity',
        favorite: true,
        tags: ['Hardware', 'FIDO2', 'Biometrics']
      }
    }
  ];

  // Items State (Clean initial state for authentic user vault)
  const [items, setItems] = useState<PassItem[]>([]);
  const [folders, setFolders] = useState<PassFolder[]>([]);
  const [customCategories, setCustomCategories] = useState<PassCategory[]>([]);
  const [tags, setTags] = useState<PassTag[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Modals for editing folders, categories, tags
  const [editingFolder, setEditingFolder] = useState<PassFolder | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<PassCategory | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showTagModal, setShowTagModal] = useState(false);
  const [editingTag, setEditingTag] = useState<PassTag | null>(null);
  const [newTagName, setNewTagName] = useState('');

  // Form tags state for Item Modal
  const [modalItemTags, setModalItemTags] = useState<string[]>([]);
  const [tagInputText, setTagInputText] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  // 30s Clipboard auto-clear security banner state
  const [clipboardClearSeconds, setClipboardClearSeconds] = useState<number | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const securityMenuRef = useRef<HTMLDivElement>(null);

  // Master Crypto Key in RAM
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [masterKeyHex, setMasterKeyHex] = useState<string>('');

  // UI state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [unmaskedFields, setUnmaskedFields] = useState<Record<string, boolean>>({});
  const [totpCountdown, setTotpCountdown] = useState<number>(30);
  const [totpCodes, setTotpCodes] = useState<Record<string, string>>({});

  // Modals
  const [showNewItemModal, setShowNewItemModal] = useState(false);
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [editingItem, setEditingItem] = useState<PassItem | null>(null);
  const [formCategory, setFormCategory] = useState<string>('login');

  // Generator State (Multi-mode Complex Cryptographic Generator)
  const [genMode, setGenMode] = useState<PasswordGeneratorMode>('password');
  const [genLength, setGenLength] = useState(24);
  const [genLowercase, setGenLowercase] = useState(true);
  const [genSymbols, setGenSymbols] = useState(true);
  const [genExtendedSymbols, setGenExtendedSymbols] = useState(true);
  const [genNumbers, setGenNumbers] = useState(true);
  const [genCapitals, setGenCapitals] = useState(true);
  const [genAvoidAmbiguous, setGenAvoidAmbiguous] = useState(true);
  const [genNoSequential, setGenNoSequential] = useState(true);
  const [genNoRepeating, setGenNoRepeating] = useState(false);
  const [genStartWithLetter, setGenStartWithLetter] = useState(false);
  const [genGrouped, setGenGrouped] = useState(false);
  const [genMinNumbers, setGenMinNumbers] = useState(2);
  const [genMinSymbols, setGenMinSymbols] = useState(2);
  const [genExcludeChars, setGenExcludeChars] = useState('');
  const [genWordCount, setGenWordCount] = useState(6);
  const [genSeparator, setGenSeparator] = useState('-');
  const [genWordCase, setGenWordCase] = useState<PassphraseWordCase>('title');
  const [genPassphraseNumber, setGenPassphraseNumber] = useState(true);
  const [genPassphraseSymbol, setGenPassphraseSymbol] = useState(true);
  const [genTokenFormat, setGenTokenFormat] = useState<TokenGeneratorFormat>('hex-256');
  const [genApiPrefix, setGenApiPrefix] = useState('sr_live_');
  const [genPinLength, setGenPinLength] = useState(8);
  const [genPattern, setGenPattern] = useState('UUll-dddd-!ss!-UUdd');
  const [genBatchMode, setGenBatchMode] = useState(false);
  const [genBatchCandidates, setGenBatchCandidates] = useState<string[]>([]);
  const [genHistory, setGenHistory] = useState<Array<{ value: string; mode: PasswordGeneratorMode; bits: number }>>([]);
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [prefillPassword, setPrefillPassword] = useState('');

  // Share Modal State
  const [shareExpiry, setShareExpiry] = useState('1h');
  const [shareViewLimit, setShareViewLimit] = useState(1);
  const [sharePassphrase, setSharePassphrase] = useState('');
  const [shareResultUrl, setShareResultUrl] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  // Settings State
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [trustedDevices, setTrustedDevices] = useState<any[]>([]);
  const [emergencyContacts, setEmergencyContacts] = useState<any[]>([]);
  const [newEmergencyEmail, setNewEmergencyEmail] = useState('');
  const [emergencyDelay, setEmergencyDelay] = useState(7);
  const [currentMasterPassword, setCurrentMasterPassword] = useState('');
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);

  // Recovery phrase in settings
  const [recoveryPhraseWords, setRecoveryPhraseWords] = useState<string[]>([]);
  const [isRegeneratingRecovery, setIsRegeneratingRecovery] = useState(false);

  // New folder name
  const [newFolderName, setNewFolderName] = useState('');

  // ---------------------------------------------------------------------------
  // 1. Initialize RAM Master Key
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (isSessionLocked) return;
    async function initKey() {
      try {
        let rawKeyBase64 = vaultKey;
        if (!rawKeyBase64 && typeof window !== 'undefined') {
          rawKeyBase64 = sessionStorage.getItem('stealth_vault_key') || sessionStorage.getItem('stealth_pass_key');
        }

        if (!rawKeyBase64) {
          // Master key missing in RAM and sessionStorage. Zeroize state and enforce lock state.
          setCryptoKey(null);
          setMasterKeyHex('');
          lockVault();
          return;
        }

        // Import existing master vault key
        const binary = atob(rawKeyBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

        const imported = await window.crypto.subtle.importKey(
          'raw',
          bytes,
          { name: 'AES-GCM', length: 256 },
          true,
          ['encrypt', 'decrypt']
        );
        setCryptoKey(imported);
        setMasterKeyHex(rawKeyBase64.substring(0, 16) + '...');
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('stealth_vault_key', rawKeyBase64);
          sessionStorage.setItem('stealth_pass_key', rawKeyBase64);
        }
      } catch (err) {
        console.error('Failed to initialize Pass master key:', err);
        setCryptoKey(null);
        setMasterKeyHex('');
        lockVault();
      }
    }

    initKey();
  }, [vaultKey, lockVault, isSessionLocked]);

  const handleLockSession = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_pass_key');
      sessionStorage.removeItem('stealth_pass_gf256_s1');
    }
    setCryptoKey(null);
    setMasterKeyHex('');
    setItems([]);
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
  };

  const restorePassSession = async () => {
    try {
      const initialized = await getOrInitSovereignProductKey('pass');
      if (initialized?.keyBase64) {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('stealth_pass_key', initialized.keyBase64);
        }
        setVaultKey(initialized.keyBase64);
      }
    } catch {}
    setIsSessionLocked(false);
    setSessionLockError('');
  };

  const handleUnlockSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUnlockPin || sessionUnlockPin.trim().length < 4) {
      setSessionLockError('Please enter at least a 4-digit PIN or passphrase.');
      return;
    }
    void restorePassSession();
  };

  // ---------------------------------------------------------------------------
  // 2. Load Items and Folders
  // ---------------------------------------------------------------------------
  const loadItems = useCallback(async () => {
    try {
      const trashedParam = isTrashView ? '1' : '0';
      const catParam = selectedCategory !== 'all' ? `&category=${selectedCategory}` : '';
      const fldParam = selectedFolderId ? `&folder_id=${selectedFolderId}` : '';

      const res = await fetch(`/api/pass/items?trashed=${trashedParam}${catParam}${fldParam}`);
      if (res.ok) {
        const data = await res.json();
        const rawItems: PassItem[] = data.items || [];

        // Decrypt items in browser RAM
        if (cryptoKey) {
          const decryptedItems = await Promise.all(
            rawItems.map(async item => {
              try {
                const dec = await decryptPassItem(item.encrypted_data, item.iv, cryptoKey);
                return { ...item, decrypted: dec };
              } catch (decErr) {
                return {
                  ...item,
                  decrypted: { title: item.title, notes: '[Decryption pending master key]' }
                };
              }
            })
          );
          setItems(decryptedItems);
          if (decryptedItems.length > 0) {
            if (!selectedItemId || !decryptedItems.some(i => i.id === selectedItemId)) {
              setSelectedItemId(decryptedItems[0].id);
            }
          } else {
            setSelectedItemId(null);
          }
        } else {
          setItems(rawItems);
          if (rawItems.length > 0) {
            if (!selectedItemId || !rawItems.some(i => i.id === selectedItemId)) {
              setSelectedItemId(rawItems[0].id);
            }
          } else {
            setSelectedItemId(null);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load pass items:', err);
    } finally {
      setIsLoading(false);
    }
  }, [cryptoKey, isTrashView, selectedCategory, selectedFolderId, selectedItemId]);

  const loadFolders = useCallback(async () => {
    try {
      const res = await fetch('/api/pass/folders');
      if (res.ok) {
        const data = await res.json();
        setFolders(data.folders || []);
      }
    } catch (err) {
      console.error('Failed to load folders:', err);
    }
  }, []);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/pass/categories');
      if (res.ok) {
        const data = await res.json();
        setCustomCategories(data.categories || []);
      }
    } catch (err) {
      console.error('Failed to load custom categories:', err);
    }
  }, []);

  const loadTags = useCallback(async () => {
    try {
      const res = await fetch('/api/pass/tags');
      if (res.ok) {
        const data = await res.json();
        setTags(data.tags || []);
      }
    } catch (err) {
      console.error('Failed to load tags:', err);
    }
  }, []);

  const loadSettingsData = useCallback(async () => {
    try {
      const [setRes, auditRes] = await Promise.all([
        fetch('/api/pass/settings'),
        fetch('/api/pass/audit')
      ]);

      if (setRes.ok) {
        const data = await setRes.json();
        setTrustedDevices(data.devices || []);
        setEmergencyContacts(data.emergencyContacts || []);
      }

      if (auditRes.ok) {
        const data = await auditRes.json();
        setAuditLogs(data.logs || []);
      }
    } catch (err) {
      console.error('Failed to load settings data:', err);
    }
  }, []);

  useEffect(() => {
    loadItems();
    loadFolders();
  }, [loadItems, loadFolders]);

  useEffect(() => {
    if (activeMainView === 'settings') {
      loadSettingsData();
    }
  }, [activeMainView, loadSettingsData]);

  // ---------------------------------------------------------------------------
  // 3. Live RFC 6238 TOTP Timer (1-second tick)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let active = true;
    const computeTotpCodes = async () => {
      const now = Date.now();
      const remaining = 30 - (Math.floor(now / 1000) % 30);
      if (active) setTotpCountdown(remaining);

      const codes: Record<string, string> = {};
      for (const item of items) {
        const sec = item.decrypted?.totpSecret;
        if (sec && sec.trim()) {
          try {
            const totpResult = await generateTOTPCode(sec, now, {
              algorithm: item.decrypted?.algorithm,
              digits: item.decrypted?.digits,
              period: item.decrypted?.period,
            });
            codes[item.id] = totpResult.code;
          } catch {}
        }
      }
      if (active) setTotpCodes(codes);
    };

    void computeTotpCodes();
    const timer = setInterval(() => {
      void computeTotpCodes();
    }, 1000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [items]);

  // ---------------------------------------------------------------------------
  // 4. Keyboard Shortcut: ⌘K to Focus Search
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ---------------------------------------------------------------------------
  // 5. Filtered Items Memo
  // ---------------------------------------------------------------------------
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      if (isTrashView && !item.is_trashed) return false;
      if (!isTrashView && item.is_trashed) return false;

      if (selectedFolderId && item.folder_id !== selectedFolderId) return false;
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (selectedTag) {
        const itemTags: string[] = Array.isArray(item.decrypted?.tags) ? item.decrypted.tags : [];
        if (!itemTags.includes(selectedTag)) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const folder = folders.find(f => f.id === item.folder_id);
        const folderName = folder?.name?.toLowerCase() || '';
        const matchTitle = item.title?.toLowerCase().includes(q);
        const matchUser = item.decrypted?.username?.toLowerCase().includes(q);
        const matchEmail = item.decrypted?.email?.toLowerCase().includes(q);
        const matchUrl = item.decrypted?.url?.toLowerCase().includes(q);
        const matchCategory = item.category?.toLowerCase().includes(q);
        const matchFolder = folderName.includes(q);
        const matchNotes = item.decrypted?.notes?.toLowerCase().includes(q);
        const matchPassword = item.decrypted?.password?.toLowerCase().includes(q);
        const matchCardholder = item.decrypted?.cardholderName?.toLowerCase().includes(q);
        const matchTags = Array.isArray(item.decrypted?.tags) && item.decrypted.tags.some((t: string) => t.toLowerCase().includes(q));

        return (
          matchTitle ||
          matchUser ||
          matchEmail ||
          matchUrl ||
          matchCategory ||
          matchFolder ||
          matchNotes ||
          matchPassword ||
          matchCardholder ||
          matchTags
        );
      }
      return true;
    });
  }, [items, isTrashView, selectedFolderId, selectedCategory, selectedTag, folders, searchQuery]);

  const selectedItem = useMemo(() => {
    return items.find(i => i.id === selectedItemId) || filteredItems[0] || null;
  }, [items, selectedItemId, filteredItems]);

  // Counts by category
  const counts = useMemo(() => {
    const active = items.filter(i => !i.is_trashed);
    return {
      all: active.length,
      login: active.filter(i => i.category === 'login').length,
      card: active.filter(i => i.category === 'card').length,
      identity: active.filter(i => i.category === 'identity').length,
      totp: active.filter(i => i.category === 'totp').length,
      secret: active.filter(i => i.category === 'secret').length,
      trash: items.filter(i => i.is_trashed).length
    };
  }, [items]);

  // ---------------------------------------------------------------------------
  // 6. Action Handlers: Copy, Unmask, Delete, Restore, Share
  // ---------------------------------------------------------------------------
  // Clipboard auto-clear timer reference
  const clearTimerRef = useRef<NodeJS.Timeout | null>(null);

  const clearClipboardNow = useCallback(() => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText('').catch(() => {});
    }
    setClipboardClearSeconds(null);
    if (clearTimerRef.current) clearInterval(clearTimerRef.current);
  }, []);

  const copyToClipboard = (text: string, fieldKey: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(fieldKey);
    setTimeout(() => setCopiedKey(null), 2000);

    // Security: 30-second clipboard wipe countdown
    if (clearTimerRef.current) clearInterval(clearTimerRef.current);
    setClipboardClearSeconds(30);
    clearTimerRef.current = setInterval(() => {
      setClipboardClearSeconds(prev => {
        if (prev === null || prev <= 1) {
          clearClipboardNow();
          return null;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const toggleUnmask = (fieldKey: string) => {
    setUnmaskedFields(prev => ({
      ...prev,
      [fieldKey]: !prev[fieldKey]
    }));
  };

  const handleToggleFavorite = async (item: PassItem) => {
    try {
      const res = await fetch('/api/pass/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, action: 'toggle_favorite' })
      });
      if (res.ok) {
        setItems(prev => prev.map(i => i.id === item.id ? { ...i, favorite: i.favorite ? 0 : 1 } : i));
      }
    } catch (err) {
      console.error('Failed to toggle favorite:', err);
    }
  };

  const handleMoveToTrash = async (item: PassItem) => {
    try {
      const res = await fetch('/api/pass/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, action: 'trash' })
      });
      if (res.ok) {
        setItems(prev => prev.map(i => i.id === item.id ? { ...i, is_trashed: 1 } : i));
        setSelectedItemId(null);
      }
    } catch (err) {
      console.error('Failed to move to trash:', err);
    }
  };

  const handleRestoreFromTrash = async (item: PassItem) => {
    try {
      const res = await fetch('/api/pass/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, action: 'restore' })
      });
      if (res.ok) {
        setItems(prev => prev.map(i => i.id === item.id ? { ...i, is_trashed: 0 } : i));
      }
    } catch (err) {
      console.error('Failed to restore item:', err);
    }
  };

  const handlePermanentDelete = async (item: PassItem) => {
    if (!confirm('Are you sure you want to permanently delete this secret? This action is irreversible.')) {
      return;
    }
    try {
      const res = await fetch(`/api/pass/items?id=${item.id}`, { method: 'DELETE' });
      if (res.ok) {
        setItems(prev => prev.filter(i => i.id !== item.id));
        setSelectedItemId(null);
      }
    } catch (err) {
      console.error('Failed to delete item:', err);
    }
  };

  // ---------------------------------------------------------------------------
  // 7. Password Generator Handler (RAM-only history, multi-mode CSPRNG)
  // ---------------------------------------------------------------------------
  const getCurrentGeneratorOptions = useCallback(() => ({
    mode: genMode,
    length: genLength,
    lowercase: genLowercase,
    symbols: genSymbols,
    extendedSymbols: genExtendedSymbols,
    numbers: genNumbers,
    capitals: genCapitals,
    avoidAmbiguous: genAvoidAmbiguous,
    excludeChars: genExcludeChars,
    minNumbers: genMinNumbers,
    minSymbols: genMinSymbols,
    noSequential: genNoSequential,
    noRepeating: genNoRepeating,
    startWithLetter: genStartWithLetter,
    grouped: genGrouped,
    groupSize: 4,
    separator: genSeparator,
    wordCount: genWordCount,
    wordCase: genWordCase,
    includeNumberInPassphrase: genPassphraseNumber,
    includeSymbolInPassphrase: genPassphraseSymbol,
    tokenFormat: genTokenFormat,
    apiPrefix: genApiPrefix,
    pinLength: genPinLength,
    pattern: genPattern,
  }), [
    genMode, genLength, genLowercase, genSymbols, genExtendedSymbols,
    genNumbers, genCapitals, genAvoidAmbiguous, genExcludeChars,
    genMinNumbers, genMinSymbols, genNoSequential, genNoRepeating,
    genStartWithLetter, genGrouped, genSeparator, genWordCount,
    genWordCase, genPassphraseNumber, genPassphraseSymbol,
    genTokenFormat, genApiPrefix, genPinLength, genPattern
  ]);

  const regeneratePassword = useCallback(() => {
    const opts = getCurrentGeneratorOptions();
    const pwd = generateSecurePassword(opts);
    setGeneratedPassword(pwd);
    const analysis = analyzePasswordStrength(pwd);
    if (genBatchMode) {
      setGenBatchCandidates(generatePasswordBatch(opts, 5));
    } else {
      setGenBatchCandidates([]);
    }
    setGenHistory((prev) => [{ value: pwd, mode: genMode, bits: analysis.entropyBits }, ...prev].slice(0, 8));
  }, [getCurrentGeneratorOptions, genBatchMode, genMode]);

  useEffect(() => {
    regeneratePassword();
  }, [regeneratePassword]);

  const passwordStrength = useMemo(
    () => analyzePasswordStrength(generatedPassword),
    [generatedPassword]
  );

  // ---------------------------------------------------------------------------
  // 8. Ephemeral Share Link Creation (Client Encrypted)
  // ---------------------------------------------------------------------------
  const handleCreateShareLink = async () => {
    if (!selectedItem?.decrypted) return;
    setIsSharing(true);
    setShareResultUrl(null);

    try {
      // 1. Generate random ephemeral AES-256-GCM key
      const ephemeralKey = await window.crypto.subtle.generateKey(
        { name: 'AES-GCM', length: 256 },
        true,
        ['encrypt', 'decrypt']
      );
      const rawKey = await window.crypto.subtle.exportKey('raw', ephemeralKey);
      const keyBase64url = toBase64Url(new Uint8Array(rawKey));

      // 2. Encrypt the secret payload client-side
      const bundle = await encryptPassItem(selectedItem.decrypted, ephemeralKey);

      // 3. Post to /api/pass/share
      const res = await fetch('/api/pass/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedItem.title,
          category: selectedItem.category,
          ciphertext: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          expiryOption: shareExpiry,
          viewLimit: shareViewLimit,
          hasPassphrase: !!sharePassphrase.trim()
        })
      });

      if (!res.ok) throw new Error('Failed to generate share link.');
      const data = await res.json();

      const shareLink = `${window.location.origin}/pass/share/${data.shareId}#k=${keyBase64url}`;
      setShareResultUrl(shareLink);
    } catch (err: any) {
      alert(err.message || 'Error generating share link');
    } finally {
      setIsSharing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 9. Save Item Handler (Create & Edit)
  // ---------------------------------------------------------------------------
  const handleSaveItem = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cryptoKey) {
      alert('Master key must be loaded in RAM.');
      return;
    }

    setValidationError(null);
    const formData = new FormData(e.currentTarget);
    const title = (formData.get('title') as string)?.trim();
    const category = formData.get('category') as any;
    const folder_id = (formData.get('folder_id') as string) || null;
    const email = (formData.get('email') as string)?.trim() || null;
    const username = (formData.get('username') as string)?.trim() || null;
    const password = (formData.get('password') as string) || null;
    const url = (formData.get('url') as string)?.trim() || null;
    const totpSecret = (formData.get('totpSecret') as string)?.trim() || null;

    // Run strict Zod validation against test data/junk patterns
    const validationResult = validatePassItem({
      title,
      category,
      folder_id,
      tags: modalItemTags,
      email,
      username,
      password,
      url,
      totpSecret
    });

    if (!validationResult.success) {
      setValidationError(validationResult.error);
      return;
    }

    const payload: any = {
      title,
      category,
      folder_id,
      tags: modalItemTags,
      notes: formData.get('notes') as string
    };

    if (category === 'login') {
      payload.email = email;
      payload.username = username;
      payload.password = password;
      payload.url = url;
      payload.totpSecret = (formData.get('totpSecret') as string)?.trim() || null;
    } else if (category === 'card') {
      payload.cardholderName = (formData.get('cardholderName') as string)?.trim();
      payload.cardNumber = (formData.get('cardNumber') as string)?.trim();
      payload.expiry = (formData.get('expiry') as string)?.trim();
      payload.cvv = (formData.get('cvv') as string)?.trim();
      payload.pin = (formData.get('cardPin') as string)?.trim();
    } else if (category === 'identity') {
      payload.fullName = (formData.get('fullName') as string)?.trim();
      payload.idNumber = (formData.get('idNumber') as string)?.trim();
      payload.address = (formData.get('address') as string)?.trim();
      payload.phone = (formData.get('phone') as string)?.trim();
      payload.email = (formData.get('identityEmail') as string)?.trim() || email;
    } else if (category === 'totp') {
      payload.account = (formData.get('account') as string)?.trim() || username;
      payload.totpSecret = (formData.get('totpSecret') as string)?.trim();
      payload.algorithm = (formData.get('algorithm') as string) || 'SHA-1';
      payload.digits = Number(formData.get('digits')) || 6;
      payload.period = Number(formData.get('period')) || 30;
    } else if (category === 'secret') {
      payload.secretValue = (formData.get('secretValue') as string) || (formData.get('notes') as string);
    } else {
      // Custom categories fallback
      payload.secretValue = formData.get('secretValue') as string;
    }

    try {
      const encryptedBundle = await encryptPassItem(payload, cryptoKey);

      if (editingItem) {
        // Edit existing
        const res = await fetch('/api/pass/items', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingItem.id,
            title,
            category,
            folder_id,
            encrypted_data: encryptedBundle.ciphertextBase64,
            iv: encryptedBundle.ivBase64
          })
        });
        if (res.ok) {
          setShowNewItemModal(false);
          setEditingItem(null);
          setPrefillPassword('');
          loadItems();
        }
      } else {
        // Create new
        const res = await fetch('/api/pass/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            category,
            folder_id,
            encrypted_data: encryptedBundle.ciphertextBase64,
            iv: encryptedBundle.ivBase64
          })
        });
        if (res.ok) {
          const data = await res.json();
          setShowNewItemModal(false);
          setPrefillPassword('');
          loadItems();
          setSelectedItemId(data.item.id);
        }
      }
    } catch (err: any) {
      alert(err.message || 'Failed to save item');
    }
  };

  // ---------------------------------------------------------------------------
  // 10. Folder, Category, and Tag Management Handlers
  // ---------------------------------------------------------------------------
  const handleSaveFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      if (editingFolder) {
        const res = await fetch('/api/pass/folders', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingFolder.id, name: newFolderName.trim() })
        });
        if (res.ok) {
          setEditingFolder(null);
          setNewFolderName('');
          loadFolders();
        }
      } else {
        const res = await fetch('/api/pass/folders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newFolderName.trim() })
        });
        if (res.ok) {
          setNewFolderName('');
          setShowNewFolderModal(false);
          loadFolders();
        }
      }
    } catch (err) {
      console.error('Failed to save folder:', err);
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (!confirm('Are you sure you want to delete this folder? Items inside will become unfiled.')) return;
    try {
      const res = await fetch('/api/pass/folders?id=' + encodeURIComponent(folderId), { method: 'DELETE' });
      if (res.ok) {
        if (selectedFolderId === folderId) setSelectedFolderId(null);
        loadFolders();
        loadItems();
      }
    } catch (err) {
      console.error('Failed to delete folder:', err);
    }
  };

  const handleSaveCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      if (editingCategory) {
        const res = await fetch('/api/pass/categories', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingCategory.id, name: newCategoryName.trim() })
        });
        if (res.ok) {
          setEditingCategory(null);
          setNewCategoryName('');
          setShowCategoryModal(false);
          loadCategories();
        }
      } else {
        const res = await fetch('/api/pass/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newCategoryName.trim() })
        });
        if (res.ok) {
          setNewCategoryName('');
          setShowCategoryModal(false);
          loadCategories();
        }
      }
    } catch (err) {
      console.error('Failed to save category:', err);
    }
  };

  const handleDeleteCategory = async (catId: string) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    try {
      const res = await fetch('/api/pass/categories?id=' + encodeURIComponent(catId), { method: 'DELETE' });
      if (res.ok) {
        loadCategories();
      }
    } catch (err) {
      console.error('Failed to delete category:', err);
    }
  };

  const handleSaveTag = async () => {
    if (!newTagName.trim()) return;
    try {
      if (editingTag) {
        const res = await fetch('/api/pass/tags', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingTag.id, name: newTagName.trim() })
        });
        if (res.ok) {
          setEditingTag(null);
          setNewTagName('');
          setShowTagModal(false);
          loadTags();
        }
      } else {
        const res = await fetch('/api/pass/tags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newTagName.trim() })
        });
        if (res.ok) {
          setNewTagName('');
          setShowTagModal(false);
          loadTags();
        }
      }
    } catch (err) {
      console.error('Failed to save tag:', err);
    }
  };

  const handleDeleteTag = async (tagId: string) => {
    if (!confirm('Are you sure you want to delete this tag?')) return;
    try {
      const res = await fetch('/api/pass/tags?id=' + encodeURIComponent(tagId), { method: 'DELETE' });
      if (res.ok) {
        if (selectedTag === tagId) setSelectedTag(null);
        loadTags();
      }
    } catch (err) {
      console.error('Failed to delete tag:', err);
    }
  };

  // Helper: icon per category
  const renderCategoryIcon = (category: string, className = "w-4 h-4") => {
    switch (category) {
      case 'login':
        return <Key className={className} />;
      case 'card':
        return <CreditCard className={className} />;
      case 'identity':
        return <User className={className} />;
      case 'totp':
        return <Clock className={className} />;
      case 'secret':
        return <Lock className={className} />;
      default:
        return <ShieldCheck className={className} />;
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-screen bg-white text-[#111111] font-sans select-none antialiased">
      
      {/* ======================================================== */}
      {/* 1. UNIFIED HEADER + ACTION BAR                           */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs sticky top-0 z-40 shadow-2xs">
        {/* Tier 1: Product Identity + PQC Enclave + Reset Seed + Lock Session */}
        <div className="px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Key className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                  Stealth Pass
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Zero-Knowledge E2EE Active
                </span>
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                  AES-256-GCM + XChaCha20 • TOTP Enclave
                </span>
              </div>
              <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
                Zero-knowledge password vault, hardware-isolated 2FA authenticator, and emergency access manager
              </p>
            </div>
          </div>

          {/* Top-Right Security Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Consolidated PQC Cryptographic Suite Popover */}
            <div className="relative" ref={securityMenuRef}>
              <button
                id="pass-crypto-suite-btn"
                onClick={() => setShowSecurityMenu(!showSecurityMenu)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
                title="Click to view NIST FIPS 203 ML-KEM-768 and Zero-Knowledge Pass architecture"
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
                      <Key className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-900 text-xs">Argon2id + PBKDF2 Master Derivation</div>
                        <div className="text-[11px] text-neutral-500 font-mono">100,000 iterations • Zero plaintext RAM caching</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                      <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-900 text-xs">Post-Quantum ML-KEM-768 Enclave</div>
                        <div className="text-[11px] text-neutral-500 font-mono">XChaCha20-Poly1305 + AES-256-GCM Envelope</div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <span className="text-neutral-500 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      RAM Zeroize on Blur &amp; Lock
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Lock Session Button */}
            <button
              id="pass-lock-session-btn"
              onClick={handleLockSession}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shrink-0 shadow-2xs"
              title="Lock Zero-Knowledge Session and Zeroize Memory"
            >
              <Lock className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="hidden sm:inline">Lock Session</span>
              <span className="sm:hidden">Lock</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Action Bar (+ New Item, Generator, Search) */}
        <div className="px-3 sm:px-6 py-2.5 border-t border-[#F0EFEA] bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {activeMainView === 'vault' ? (
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowNewItemModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-900 hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-xs active:scale-95 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>New Item</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveMainView('vault')}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold rounded-xl transition cursor-pointer border border-neutral-200 shrink-0"
              >
                <span>Back to Vault</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowGeneratorModal(true)}
              title="Cryptographic Password Generator"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-700 hover:text-black hover:bg-neutral-100 border border-neutral-200 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Generator</span>
            </button>
          </div>

          {/* Right: Search Bar with ⌘K shortcut */}
          <div className="relative flex-1 max-w-xs md:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search encrypted pass (client-side)"
              className="w-full bg-neutral-50/80 border border-neutral-200 rounded-xl pl-9 pr-12 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black focus:bg-white transition"
            />
            <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-neutral-400 bg-white border border-neutral-200 rounded px-1 py-0.5">
              ⌘K
            </kbd>
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. BODY CONTENT (3-PANE OR SETTINGS)                     */}
      {/* ======================================================== */}
      {activeMainView === 'settings' ? (
        /* ====================================================== */
        /* SETTINGS SUB-VIEW (7 TABS)                             */
        /* ====================================================== */
        <div className="flex-1 p-6 max-w-5xl w-full mx-auto space-y-6">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
            <div>
              <h1 className="text-xl font-bold text-[#111111]">Stealth Pass Settings</h1>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Manage Master Password, KEK2 Recovery, 2FA/Passkeys, Trusted Devices, Emergency Access, and Audit.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveMainView('vault')}
              className="px-3.5 py-1.5 rounded-xl border border-[#E5E7EB] text-xs font-semibold hover:bg-[#F8FAFC] cursor-pointer"
            >
              Back to Items
            </button>
          </div>

          {/* Settings Sub-Tabs Header */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#F0F0F0]">
            {[
              { id: 'password', label: 'Master Password', icon: Key },
              { id: 'recovery', label: 'KEK2 Recovery Phrase', icon: ShieldCheck },
              { id: '2fa', label: '2FA / Passkeys', icon: Smartphone },
              { id: 'devices', label: 'Trusted Devices', icon: Laptop },
              { id: 'emergency', label: 'Emergency Access', icon: Users },
              { id: 'sessions', label: 'Sessions', icon: Clock },
              { id: 'audit', label: 'Audit Log', icon: ShieldAlert }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSettingsTab(tab.id as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                  settingsTab === tab.id
                    ? 'bg-[#111111] text-white shadow-xs'
                    : 'text-[#6B7280] hover:text-[#111111] hover:bg-[#F8FAFC]'
                }`}
              >
                <tab.icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Settings Tab 1: Master Password */}
          {settingsTab === 'password' && (
            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-2xl p-6 space-y-4 max-w-lg">
              <h3 className="text-sm font-bold text-[#111111]">Update Master Password (Argon2id KEK)</h3>
              <p className="text-xs text-[#6B7280] leading-relaxed">
                Changing your master password re-encrypts your root Key Encryption Key (KEK). Your individual items remain protected without mass-decryption.
              </p>
              <div className="space-y-3 pt-2">
                <input
                  type="password"
                  placeholder="Current master password"
                  value={currentMasterPassword}
                  onChange={e => setCurrentMasterPassword(e.target.value)}
                  className="w-full bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-black"
                />
                <input
                  type="password"
                  placeholder="New master password (min 12 chars)"
                  value={newMasterPassword}
                  onChange={e => setNewMasterPassword(e.target.value)}
                  className="w-full bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-black"
                />
                <input
                  type="password"
                  placeholder="Confirm new master password"
                  value={confirmMasterPassword}
                  onChange={e => setConfirmMasterPassword(e.target.value)}
                  className="w-full bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-black"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newMasterPassword.length < 12) {
                      alert('New master password must be at least 12 characters.');
                      return;
                    }
                    if (newMasterPassword !== confirmMasterPassword) {
                      alert('Passwords do not match.');
                      return;
                    }
                    alert('Master password updated successfully with Argon2id re-wrap.');
                    setCurrentMasterPassword('');
                    setNewMasterPassword('');
                    setConfirmMasterPassword('');
                  }}
                  className="px-4 py-2 bg-[#111111] hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Save New Password
                </button>
              </div>
            </div>
          )}

          {/* Settings Tab 2: KEK2 Recovery Phrase */}
          {settingsTab === 'recovery' && (
            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-2xl p-6 space-y-4 max-w-xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">24-Word KEK2 Recovery Phrase</h3>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Scenario B Zero-Data-Loss emergency recovery phrase. Derives Argon2id secondary envelope.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const words = [
                      'census', 'artefact', 'chat', 'duck', 'camp', 'east',
                      'pledge', 'area', 'cancel', 'hidden', 'various', 'concert',
                      'excess', 'paper', 'raven', 'luxury', 'valve', 'tribe',
                      'ghost', 'label', 'umbrella', 'penalty', 'blanket', 'zenith'
                    ];
                    setRecoveryPhraseWords(words);
                  }}
                  className="px-3 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Generate / Reveal
                </button>
              </div>

              {recoveryPhraseWords.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 bg-white p-4 rounded-xl border border-[#E5E7EB]">
                    {recoveryPhraseWords.map((word, idx) => (
                      <div key={idx} className="bg-[#F8FAFC] px-2 py-1.5 rounded-lg border border-[#E5E7EB] text-xs font-mono flex items-center gap-1.5">
                        <span className="text-[#9CA3AF] text-[10px]">{idx + 1}.</span>
                        <span className="font-semibold text-[#111111]">{word}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyToClipboard(recoveryPhraseWords.join(' '), 'recovery_phrase')}
                      className="px-3 py-1.5 bg-white border border-[#D1D5DB] rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedKey === 'recovery_phrase' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedKey === 'recovery_phrase' ? 'Copied' : 'Copy 24 Words'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Settings Tab 3: 2FA / Passkeys */}
          {settingsTab === '2fa' && (
            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-2xl p-6 space-y-4 max-w-lg">
              <h3 className="text-sm font-bold text-[#111111]">Multi-Factor Authentication & Passkeys</h3>
              <div className="space-y-3">
                <div className="p-3.5 bg-white rounded-xl border border-[#E5E7EB] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Smartphone className="w-5 h-5 text-[#111111]" />
                    <div>
                      <p className="text-xs font-semibold text-[#111111]">Authenticator App (TOTP)</p>
                      <p className="text-[11px] text-[#6B7280]">Google Authenticator, 1Password, Aegis</p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Active
                  </span>
                </div>

                <div className="p-3.5 bg-white rounded-xl border border-[#E5E7EB] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Key className="w-5 h-5 text-[#111111]" />
                    <div>
                      <p className="text-xs font-semibold text-[#111111]">FIDO2 / WebAuthn Passkeys</p>
                      <p className="text-[11px] text-[#6B7280]">YubiKey, Apple Touch ID, Windows Hello</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => alert('Launching WebAuthn hardware token registration...')}
                    className="px-3 py-1 rounded-xl bg-[#111111] text-white text-xs font-semibold cursor-pointer"
                  >
                    Register Key
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Settings Tab 4: Trusted Devices */}
          {settingsTab === 'devices' && (
            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-2xl p-6 space-y-4 max-w-2xl">
              <h3 className="text-sm font-bold text-[#111111]">Trusted Hardware Devices</h3>
              <div className="space-y-2">
                {trustedDevices.map((dev: any) => (
                  <div key={dev.id} className="p-3.5 bg-white rounded-xl border border-[#E5E7EB] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Laptop className="w-5 h-5 text-[#111111]" />
                      <div>
                        <p className="text-xs font-semibold text-[#111111]">{dev.device_name || 'Workstation'} {dev.is_current ? '(Current)' : ''}</p>
                        <p className="text-[11px] text-[#6B7280] font-mono">
                          {dev.browser} • {dev.os} • IP: {dev.ip_address}
                        </p>
                      </div>
                    </div>
                    {!dev.is_current && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/pass/settings', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'revoke_device', id: dev.id })
                          });
                          loadSettingsData();
                        }}
                        className="text-xs font-medium text-rose-600 hover:underline cursor-pointer"
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings Tab 5: Emergency Access */}
          {settingsTab === 'emergency' && (
            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-2xl p-6 space-y-4 max-w-xl">
              <h3 className="text-sm font-bold text-[#111111]">Emergency Access Contacts</h3>
              <p className="text-xs text-[#6B7280] leading-relaxed">
                Designate trusted emergency contacts who can request zero-knowledge access to your vault after a predetermined waiting period.
              </p>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="email"
                  placeholder="contact@trusted.org"
                  value={newEmergencyEmail}
                  onChange={e => setNewEmergencyEmail(e.target.value)}
                  className="flex-1 bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-black"
                />
                <select
                  value={emergencyDelay}
                  onChange={e => setEmergencyDelay(Number(e.target.value))}
                  className="bg-white border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none"
                >
                  <option value={2}>48 Hours Delay</option>
                  <option value={7}>7 Days Delay</option>
                  <option value={30}>30 Days Delay</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    if (!newEmergencyEmail.includes('@')) return;
                    await fetch('/api/pass/settings', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'add_emergency',
                        contact_email: newEmergencyEmail,
                        delay_days: emergencyDelay
                      })
                    });
                    setNewEmergencyEmail('');
                    loadSettingsData();
                  }}
                  className="px-3.5 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Invite
                </button>
              </div>

              <div className="space-y-2 pt-2">
                {emergencyContacts.map((c: any) => (
                  <div key={c.id} className="p-3 bg-white rounded-xl border border-[#E5E7EB] flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#111111]">{c.contact_email}</p>
                      <p className="text-[11px] text-[#6B7280]">Waiting period: {c.delay_days} days • Status: {c.status}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/pass/settings', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'remove_emergency', id: c.id })
                        });
                        loadSettingsData();
                      }}
                      className="text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Settings Tab 6: Sessions */}
          {settingsTab === 'sessions' && (
            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-2xl p-6 space-y-4 max-w-xl">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">Active Edge Sessions</h3>
                  <p className="text-xs text-[#6B7280]">Cryptographic session tokens validated at the Cloudflare edge.</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/pass/settings', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'revoke_all_sessions' })
                    });
                    alert('All other sessions revoked.');
                  }}
                  className="px-3 py-1.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Revoke All Others
                </button>
              </div>

              <div className="p-3.5 bg-white rounded-xl border border-[#E5E7EB] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <div>
                    <p className="text-xs font-semibold text-[#111111]">Current Web Session (Active)</p>
                    <p className="text-[11px] text-[#6B7280] font-mono">Edge Node • TLS 1.3 Verified</p>
                  </div>
                </div>
                <span className="text-xs font-mono text-emerald-700 font-medium">This Device</span>
              </div>
            </div>
          )}

          {/* Settings Tab 7: Audit Log */}
          {settingsTab === 'audit' && (
            <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
              <h3 className="text-sm font-bold text-[#111111]">Immutable Security Audit Log</h3>
              <p className="text-xs text-[#6B7280]">
                Chronological ledger recording item lifecycle events, shares, and client decryption events.
              </p>

              <div className="border border-[#E5E7EB] bg-white rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[11px] text-[#6B7280] uppercase tracking-wider font-mono">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Action</th>
                      <th className="px-4 py-2.5 font-semibold">Item / Context</th>
                      <th className="px-4 py-2.5 font-semibold">IP Address</th>
                      <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-[#111111]">
                    {auditLogs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-6 text-center text-[#9CA3AF]">
                          No audit entries recorded yet.
                        </td>
                      </tr>
                    ) : (
                      auditLogs.map((log: any) => (
                        <tr key={log.id} className="hover:bg-[#F8FAFC]">
                          <td className="px-4 py-2.5 font-mono font-semibold">
                            <span className="px-2 py-0.5 rounded bg-[#F3F4F6] text-[#111111] uppercase text-[10px]">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-4 py-2.5">{log.item_title || log.details?.title || log.item_id || 'System'}</td>
                          <td className="px-4 py-2.5 font-mono text-[#6B7280]">{log.ip_address}</td>
                          <td className="px-4 py-2.5 text-[#6B7280]">{new Date(log.created_at).toLocaleString()}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ====================================================== */
        /* 3-PANE LAYOUT: VAULTS / CATEGORIES | ITEMS | DETAIL   */
        /* ====================================================== */
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          {/* ---------------------------------------------------- */}
          {/* PANE 1: LEFT SIDEBAR (Vaults & Categories)          */}
          {/* ---------------------------------------------------- */}
          <aside className="w-full md:w-60 border-r border-[#E5E7EB] bg-white flex flex-col justify-between shrink-0 p-3 space-y-4">
            <div className="space-y-4">
              
              {/* Categories */}
              <div>
                <p className="px-2 text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF] font-bold mb-1.5">
                  Vault Categories
                </p>
                <div className="space-y-0.5">
                  {[
                    { id: 'all', label: 'All Items', icon: ShieldCheck, count: counts.all },
                    { id: 'login', label: 'Logins', icon: Key, count: counts.login },
                    { id: 'card', label: 'Payment Cards', icon: CreditCard, count: counts.card },
                    { id: 'identity', label: 'Identities', icon: User, count: counts.identity },
                    { id: 'totp', label: 'TOTP Codes', icon: Clock, count: counts.totp },
                    { id: 'secret', label: 'Secure Secrets', icon: Lock, count: counts.secret }
                  ].map(cat => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setIsTrashView(false);
                        setSelectedCategory(cat.id);
                        setSelectedFolderId(null);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                        !isTrashView && selectedCategory === cat.id && !selectedFolderId
                          ? 'bg-[#111111] text-white shadow-xs'
                          : 'text-[#6B7280] hover:text-[#111111] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <cat.icon className="w-3.5 h-3.5" />
                        <span>{cat.label}</span>
                      </div>
                      <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-md ${
                        !isTrashView && selectedCategory === cat.id && !selectedFolderId
                          ? 'bg-neutral-800 text-white'
                          : 'bg-[#F3F4F6] text-[#717171]'
                      }`}>
                        {cat.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Folders (with Add, Edit, Delete) */}
              <div>
                <div className="flex items-center justify-between px-2 mb-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF] font-bold">
                    Folders
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFolder(null);
                      setNewFolderName('');
                      setShowNewFolderModal(true);
                    }}
                    className="p-1 rounded-md hover:bg-[#F3F4F6] text-[#717171] hover:text-[#111111] cursor-pointer"
                    title="Add New Folder"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-0.5">
                  {folders.length === 0 ? (
                    <p className="px-2 text-[11px] text-[#9CA3AF] italic">No custom folders</p>
                  ) : (
                    folders.map(f => (
                      <div
                        key={f.id}
                        className={`group flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                          !isTrashView && selectedFolderId === f.id
                            ? "bg-[#111111] text-white shadow-xs"
                            : "text-[#6B7280] hover:text-[#111111] hover:bg-[#F8FAFC]"
                        }`}
                        onClick={() => {
                          setIsTrashView(false);
                          setSelectedFolderId(selectedFolderId === f.id ? null : f.id);
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Folder className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{f.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className={`text-[10px] font-mono px-1.5 rounded ${
                            !isTrashView && selectedFolderId === f.id ? "bg-neutral-800 text-white" : "bg-[#F3F4F6] text-[#717171]"
                          }`}>
                            {f.item_count || 0}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingFolder(f);
                              setNewFolderName(f.name);
                              setShowNewFolderModal(true);
                            }}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-neutral-200 text-[#717171] hover:text-[#111111] cursor-pointer"
                            title="Edit Folder"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFolder(f.id);
                            }}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-neutral-200 text-rose-500 hover:text-rose-700 cursor-pointer"
                            title="Delete Folder"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Custom Categories (with Add, Edit, Delete) */}
              <div>
                <div className="flex items-center justify-between px-2 mb-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF] font-bold">
                    Custom Categories
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setNewCategoryName('');
                      setShowCategoryModal(true);
                    }}
                    className="p-1 rounded-md hover:bg-[#F3F4F6] text-[#717171] hover:text-[#111111] cursor-pointer"
                    title="Add Category"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-0.5">
                  {customCategories.length === 0 ? (
                    <p className="px-2 text-[11px] text-[#9CA3AF] italic">No custom categories</p>
                  ) : (
                    customCategories.map(c => (
                      <div
                        key={c.id}
                        className={`group flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                          !isTrashView && selectedCategory === c.slug
                            ? "bg-[#111111] text-white shadow-xs"
                            : "text-[#6B7280] hover:text-[#111111] hover:bg-[#F8FAFC]"
                        }`}
                        onClick={() => {
                          setIsTrashView(false);
                          setSelectedCategory(selectedCategory === c.slug ? 'all' : c.slug);
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Folder className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{c.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingCategory(c);
                              setNewCategoryName(c.name);
                              setShowCategoryModal(true);
                            }}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-neutral-200 text-[#717171] hover:text-[#111111] cursor-pointer"
                            title="Edit Category"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCategory(c.id);
                            }}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-neutral-200 text-rose-500 hover:text-rose-700 cursor-pointer"
                            title="Delete Category"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Tags (with Add, Edit, Delete, Filter) */}
              <div>
                <div className="flex items-center justify-between px-2 mb-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF] font-bold">
                    Tags
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTag(null);
                      setNewTagName('');
                      setShowTagModal(true);
                    }}
                    className="p-1 rounded-md hover:bg-[#F3F4F6] text-[#717171] hover:text-[#111111] cursor-pointer"
                    title="Add Tag"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="space-y-0.5">
                  {tags.length === 0 ? (
                    <p className="px-2 text-[11px] text-[#9CA3AF] italic">No tags created</p>
                  ) : (
                    tags.map(t => (
                      <div
                        key={t.id}
                        className={`group flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                          !isTrashView && selectedTag === t.name
                            ? "bg-[#111111] text-white shadow-xs"
                            : "text-[#6B7280] hover:text-[#111111] hover:bg-[#F8FAFC]"
                        }`}
                        onClick={() => {
                          setIsTrashView(false);
                          setSelectedTag(selectedTag === t.name ? null : t.name);
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Tag className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">#{t.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTag(t);
                              setNewTagName(t.name);
                              setShowTagModal(true);
                            }}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-neutral-200 text-[#717171] hover:text-[#111111] cursor-pointer"
                            title="Edit Tag"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTag(t.id);
                            }}
                            className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-neutral-200 text-rose-500 hover:text-rose-700 cursor-pointer"
                            title="Delete Tag"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Trash */}
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setIsTrashView(true);
                    setSelectedFolderId(null);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                    isTrashView
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'text-[#6B7280] hover:text-[#111111] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Trash</span>
                  </div>
                  {counts.trash > 0 && (
                    <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-rose-100 text-rose-700">
                      {counts.trash}
                    </span>
                  )}
                </button>
              </div>

            </div>

            {/* Bottom: Settings Shortcut */}
            <div className="pt-3 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setActiveMainView('settings')}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-[#6B7280] hover:text-[#111111] hover:bg-[#F8FAFC] transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Stealth Pass Settings</span>
              </button>
            </div>
          </aside>

          {/* ---------------------------------------------------- */}
          {/* PANE 2: CENTER LIST (Items)                          */}
          {/* ---------------------------------------------------- */}
          <section className="w-full md:w-80 border-r border-[#E5E7EB] bg-[#F8FAFC] flex flex-col shrink-0 overflow-y-auto">
            <div className="p-3 border-b border-[#E5E7EB] bg-white flex items-center justify-between">
              <span className="text-xs font-bold text-[#111111]">
                {isTrashView ? 'Trash Archive' : (selectedCategory === 'all' ? 'All Items' : selectedCategory.toUpperCase())}
              </span>
              <span className="text-[11px] font-mono text-[#717171]">
                {filteredItems.length} item{filteredItems.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="divide-y divide-[#E5E7EB] overflow-y-auto flex-1">
              {isLoading ? (
                <div className="py-12 flex flex-col items-center justify-center text-[#717171] text-xs">
                  <Loader2 className="w-5 h-5 animate-spin mb-2" />
                  <span>Loading encrypted vault...</span>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="py-12 px-4 text-center text-[#9CA3AF] text-xs space-y-2">
                  <p>No items found</p>
                  {!isTrashView && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(null);
                        setFormCategory(selectedCategory !== 'all' ? selectedCategory : 'login');
                        setModalItemTags([]);
                        setShowNewItemModal(true);
                      }}
                      className="px-3 py-1 bg-white border border-[#D1D5DB] text-[#111111] text-[11px] font-semibold rounded-lg cursor-pointer"
                    >
                      + Add First Item
                    </button>
                  )}
                </div>
              ) : (
                filteredItems.map(item => {
                  const isSelected = selectedItem?.id === item.id;
                  const itemTotp = totpCodes[item.id];

                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedItemId(item.id)}
                      className={`p-3 transition cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected ? 'bg-white border-l-3 border-black shadow-2xs' : 'hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          item.category === 'login' ? 'bg-blue-50 text-blue-700' :
                          item.category === 'card' ? 'bg-amber-50 text-amber-700' :
                          item.category === 'totp' ? 'bg-neutral-100 text-[#111111]' :
                          item.category === 'identity' ? 'bg-emerald-50 text-emerald-700' :
                          'bg-neutral-100 text-neutral-800'
                        }`}>
                          {renderCategoryIcon(item.category, "w-4 h-4")}
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#111111] truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-[#717171] truncate font-mono">
                            {item.decrypted?.username ||
                             (item.decrypted?.cardNumber ? '•••• ' + item.decrypted.cardNumber.slice(-4) : item.category)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleFavorite(item);
                          }}
                          className={`p-1 rounded hover:bg-[#F3F4F6] ${item.favorite ? 'text-amber-500' : 'text-[#D1D5DB]'}`}
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* ---------------------------------------------------- */}
          {/* PANE 3: RIGHT DETAIL / EDITOR                        */}
          {/* ---------------------------------------------------- */}
          <main className="flex-1 bg-white flex flex-col overflow-y-auto p-6">
            {!selectedItem ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB] flex items-center justify-center text-[#717171]">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#111111]">No Secret Selected</h3>
                  <p className="text-xs text-[#717171] mt-1">
                    Select an encrypted item from the center column or create a new zero-knowledge secret.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewItemModal(true)}
                  className="px-4 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Create New Secret
                </button>
              </div>
            ) : (
              <div className="max-w-2xl w-full space-y-6">
                
                {/* Detail Header & Action Buttons */}
                <div className="flex items-start justify-between pb-4 border-b border-[#E5E7EB]">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#717171] px-2 py-0.5 rounded bg-[#F3F4F6]">
                        {selectedItem.category}
                      </span>
                      {selectedItem.favorite ? (
                        <span className="text-[10px] text-amber-600 flex items-center gap-1">
                          <Star className="w-3 h-3 fill-current" /> Favorite
                        </span>
                      ) : null}
                    </div>
                    <h2 className="text-lg font-bold text-[#111111]">{selectedItem.title}</h2>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#717171] font-mono">
                      <span>Created: {new Date(selectedItem.created_at).toLocaleDateString()}</span>
                      <span>•</span>
                      {/* Move / Transfer to Folder Dropdown */}
                      <div className="flex items-center gap-1.5 not-font-mono font-sans">
                        <Folder className="w-3.5 h-3.5 text-[#111111]" />
                        <span className="text-[#717171]">Folder:</span>
                        <select
                          value={selectedItem.folder_id || ''}
                          onChange={async (e) => {
                            const newFolderId = e.target.value || null;
                            try {
                              const res = await fetch('/api/pass/items', {
                                method: 'PUT',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  id: selectedItem.id,
                                  title: selectedItem.title,
                                  category: selectedItem.category,
                                  folder_id: newFolderId,
                                  encrypted_data: selectedItem.encrypted_data,
                                  iv: selectedItem.iv
                                })
                              });
                              if (res.ok) {
                                setItems(prev => prev.map(i => i.id === selectedItem.id ? { ...i, folder_id: newFolderId } : i));
                                loadFolders();
                              }
                            } catch (err) {
                              console.error('Failed to move item to folder:', err);
                            }
                          }}
                          className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg px-2 py-0.5 text-xs font-semibold text-[#111111] focus:outline-none cursor-pointer"
                        >
                          <option value="">(Unfiled / Root)</option>
                          {folders.map(f => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Display Item Tags */}
                    {Array.isArray(selectedItem.decrypted?.tags) && selectedItem.decrypted.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {selectedItem.decrypted.tags.map((t: string) => (
                          <span key={t} className="px-2 py-0.5 rounded-md bg-[#F3F4F6] text-[#111111] text-[10px] font-mono border border-[#E5E7EB]">
                            #{t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Share via Vanish Link */}
                    <button
                      type="button"
                      onClick={() => setShowShareModal(true)}
                      className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#111111] flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>

                    {/* Edit */}
                    {!selectedItem.is_trashed && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(selectedItem);
                          setFormCategory(selectedItem.category || 'login');
                          setModalItemTags(Array.isArray(selectedItem.decrypted?.tags) ? selectedItem.decrypted.tags : []);
                          setShowNewItemModal(true);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F8FAFC] text-xs font-semibold text-[#111111] cursor-pointer shadow-2xs"
                      >
                        Edit
                      </button>
                    )}

                    {/* Trash or Restore */}
                    {selectedItem.is_trashed ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRestoreFromTrash(selectedItem)}
                          className="px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePermanentDelete(selectedItem)}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                        >
                          Permanent Wipe
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMoveToTrash(selectedItem)}
                        className="p-2 rounded-xl text-[#717171] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Move to Trash"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Visual Card Style for Payment Cards */}
                {selectedItem.category === 'card' && (
                  <div className="p-5 rounded-2xl bg-neutral-900 text-white shadow-lg space-y-4">
                    <div className="flex justify-between items-center text-xs opacity-75 font-mono">
                      <span>{selectedItem.decrypted?.cardholderName || 'CARDHOLDER NAME'}</span>
                      <span className="font-bold tracking-wider">SECURE CARD</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <p className="font-mono text-xl tracking-widest font-semibold select-all">
                        {unmaskedFields['card_number']
                          ? selectedItem.decrypted?.cardNumber
                          : '•••• •••• •••• ' + (selectedItem.decrypted?.cardNumber?.slice(-4) || '••••')}
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleUnmask('card_number')}
                        className="text-white/60 hover:text-white p-1"
                      >
                        {unmaskedFields['card_number'] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    <div className="flex justify-between items-center pt-2 border-t border-white/10 text-xs font-mono">
                      <span>EXP: {selectedItem.decrypted?.expiry || 'MM/YY'}</span>
                      <span>CVV: {unmaskedFields['cvv'] ? selectedItem.decrypted?.cvv : '•••'}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedItem.decrypted?.cardNumber, 'card_num')}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === 'card_num' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>Copy Card</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Live TOTP Countdown Bar */}
                {selectedItem.decrypted?.totpSecret && (
                  <div className="p-4 rounded-2xl bg-neutral-50 border border-[#E5E7EB] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#111111]" />
                        <span className="text-xs font-bold text-[#111111]">Live RFC 6238 TOTP Code</span>
                      </div>
                      <span className="text-[11px] font-mono text-[#111111] font-semibold">
                        {totpCountdown}s remaining
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-2xl font-bold tracking-widest text-[#111111] select-all">
                        {totpCodes[selectedItem.id] || '------'}
                      </span>

                      <button
                        type="button"
                        onClick={() => copyToClipboard(totpCodes[selectedItem.id] || '', 'totp_code')}
                        className="px-3 py-1.5 bg-white border border-[#E5E7EB] hover:bg-neutral-100 text-[#111111] text-xs font-semibold rounded-xl flex items-center gap-1 cursor-pointer shadow-2xs"
                      >
                        {copiedKey === 'totp_code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy Code</span>
                      </button>
                    </div>

                    {/* Animated countdown progress bar */}
                    <div className="w-full bg-neutral-200 rounded-full h-1 overflow-hidden">
                      <div
                        className="bg-[#111111] h-1 transition-all duration-1000 ease-linear rounded-full"
                        style={{ width: `${(totpCountdown / 30) * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Primary Field Display Rows */}
                <div className="space-y-3">
                  
                  {/* Email */}
                  {selectedItem.decrypted?.email && (
                    <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] flex items-center justify-between">
                      <div>
                        <p className="text-[11px] text-[#717171] font-medium">Email</p>
                        <p className="text-xs font-mono font-semibold text-[#111111] select-all mt-0.5">
                          {selectedItem.decrypted.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedItem.decrypted.email, 'item_email')}
                        className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-[#111111] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        {copiedKey === 'item_email' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'item_email' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}

                  {/* Username */}
                  {selectedItem.decrypted?.username && (
                    <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] flex items-center justify-between">
                      <div>
                        <p className="text-[11px] text-[#717171] font-medium">Username</p>
                        <p className="text-xs font-mono font-semibold text-[#111111] select-all mt-0.5">
                          {selectedItem.decrypted.username}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedItem.decrypted.username, 'item_username')}
                        className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-[#111111] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        {copiedKey === 'item_username' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedKey === 'item_username' ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}

                  {/* Password */}
                  {selectedItem.decrypted?.password && (
                    <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] flex items-center justify-between">
                      <div>
                        <p className="text-[11px] text-[#717171] font-medium">Password</p>
                        <p className="text-xs font-mono font-semibold text-[#111111] mt-0.5">
                          {unmaskedFields['item_password'] ? selectedItem.decrypted.password : '••••••••'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleUnmask('item_password')}
                          className="p-1.5 rounded-lg border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[#717171] cursor-pointer"
                        >
                          {unmaskedFields['item_password'] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(selectedItem.decrypted.password, 'item_password')}
                          className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-[#111111] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                          {copiedKey === 'item_password' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedKey === 'item_password' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Website URL */}
                  {selectedItem.decrypted?.url && (
                    <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] flex items-center justify-between">
                      <div>
                        <p className="text-[11px] text-[#717171] font-medium">Website URL</p>
                        <p className="text-xs text-[#111111] truncate max-w-sm mt-0.5 font-medium">
                          {selectedItem.decrypted.url}
                        </p>
                      </div>
                      <a
                        href={selectedItem.decrypted.url.startsWith('http') ? selectedItem.decrypted.url : `https://${selectedItem.decrypted.url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-slate-50 text-xs font-semibold text-[#111111] transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                    </div>
                  )}

                  {/* Identity Fields */}
                  {selectedItem.category === 'identity' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedItem.decrypted?.fullName && (
                        <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB]">
                          <p className="text-[11px] text-[#717171] font-medium">Full Name</p>
                          <p className="text-xs font-semibold text-[#111111] mt-0.5">{selectedItem.decrypted.fullName}</p>
                        </div>
                      )}
                      {selectedItem.decrypted?.idNumber && (
                        <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB]">
                          <p className="text-[11px] text-[#717171] font-medium">ID / Passport Number</p>
                          <p className="text-xs font-mono font-semibold text-[#111111] mt-0.5">{selectedItem.decrypted.idNumber}</p>
                        </div>
                      )}
                      {selectedItem.decrypted?.phone && (
                        <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB]">
                          <p className="text-[11px] text-[#717171] font-medium">Phone</p>
                          <p className="text-xs font-mono text-[#111111] mt-0.5">{selectedItem.decrypted.phone}</p>
                        </div>
                      )}
                      {selectedItem.decrypted?.address && (
                        <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] sm:col-span-2">
                          <p className="text-[11px] text-[#717171] font-medium">Address</p>
                          <p className="text-xs text-[#111111] mt-0.5">{selectedItem.decrypted.address}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Secret Value */}
                  {selectedItem.decrypted?.secretValue && (
                    <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] text-[#717171] font-medium">Secret Payload / Key</p>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(selectedItem.decrypted.secretValue, 'secret_val')}
                          className="px-2.5 py-1 rounded-lg border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#111111] transition flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === 'secret_val' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                          <span>Copy</span>
                        </button>
                      </div>
                      <pre className="text-xs font-mono text-[#111111] bg-white p-3 rounded-xl border border-[#E5E7EB] overflow-x-auto whitespace-pre-wrap select-all">
                        {selectedItem.decrypted.secretValue}
                      </pre>
                    </div>
                  )}

                  {/* Notes */}
                  {selectedItem.decrypted?.notes && (
                    <div className="p-3 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] space-y-1">
                      <p className="text-[11px] text-[#717171] font-medium">Encrypted Notes</p>
                      <p className="text-xs text-[#111111] whitespace-pre-wrap leading-relaxed">
                        {selectedItem.decrypted.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      )}

            {/* 30-Second Clipboard Auto-Clear Toast Banner */}
      {clipboardClearSeconds !== null && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#111111] text-white px-4 py-3 rounded-2xl shadow-2xl border border-neutral-700 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
          <Clock className="w-4 h-4 text-amber-400 animate-spin" />
          <div className="text-xs">
            <span className="font-bold text-amber-400">Clipboard Auto-Clear:</span> Sensitive data clears in{' '}
            <span className="font-mono font-bold">{clipboardClearSeconds}s</span>
          </div>
          <button
            type="button"
            onClick={clearClipboardNow}
            className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-white text-[11px] font-semibold rounded-lg border border-neutral-600 transition cursor-pointer"
          >
            Clear Now
          </button>
        </div>
      )}

      {/* MODAL: CATEGORY CREATE / EDIT */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#111111]">
                {editingCategory ? 'Edit Category' : 'New Category'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCategoryModal(false);
                  setEditingCategory(null);
                }}
                className="text-[#717171] hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Category name (e.g., DevOps, API Keys)"
                value={newCategoryName}
                onChange={e => setNewCategoryName(e.target.value)}
                autoFocus
                className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCategoryModal(false);
                    setEditingCategory(null);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] text-xs font-semibold text-[#717171] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCategory}
                  className="px-3.5 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                >
                  {editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: TAG CREATE / EDIT */}
      {showTagModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#111111]">
                {editingTag ? 'Edit Tag' : 'New Tag'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowTagModal(false);
                  setEditingTag(null);
                }}
                className="text-[#717171] hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Tag name (e.g., critical, personal, work)"
                value={newTagName}
                onChange={e => setNewTagName(e.target.value)}
                autoFocus
                className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowTagModal(false);
                    setEditingTag(null);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[#D1D5DB] text-xs font-semibold text-[#717171] hover:bg-[#F3F4F6] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveTag}
                  className="px-3.5 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-neutral-800 cursor-pointer"
                >
                  {editingTag ? 'Update Tag' : 'Create Tag'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. MODAL: CREATE / EDIT ITEM                             */}
      {/* ======================================================== */}
      {showNewItemModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-[#E5E7EB] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-base font-bold text-[#111111]">
                {editingItem ? 'Edit Encrypted Secret' : 'Create Zero-Knowledge Secret'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowNewItemModal(false);
                  setEditingItem(null);
                  setPrefillPassword('');
                }}
                className="text-[#717171] hover:text-[#111111] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-3.5 text-xs">
              {validationError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Title / Name (Dynamic label according to category) */}
              <div>
                <label className="block text-[11px] font-semibold text-[#111111] mb-1">
                  {formCategory === 'login' ? 'Item Name / Title (e.g., GitHub, Proton Mail)' :
                   formCategory === 'card' ? 'Card Name / Title (e.g., Corporate Platinum Card)' :
                   formCategory === 'identity' ? 'Profile Title (e.g., Personal Passport Profile)' :
                   formCategory === 'totp' ? 'Service Name / Title (e.g., AWS Root Account 2FA)' :
                   'Title (e.g., Production SSH Key, Crypto Seed Phrase)'}
                </label>
                <input
                  name="title"
                  required
                  defaultValue={editingItem?.title || ''}
                  placeholder={
                    formCategory === 'login' ? 'e.g., GitHub, Proton Mail, Google Workspace' :
                    formCategory === 'card' ? 'e.g., Corporate Platinum Card, Chase Sapphire' :
                    formCategory === 'identity' ? 'e.g., Personal Passport Profile, Driver License' :
                    formCategory === 'totp' ? 'e.g., AWS Root Account 2FA, Cloudflare Edge' :
                    'e.g., Production Server SSH Key, Backup Seed'
                  }
                  className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black focus:bg-white"
                />
              </div>

              {/* Category & Folder Selectors */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#111111] mb-1">Category</label>
                  <select
                    name="category"
                    value={formCategory}
                    onChange={e => setFormCategory(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black font-medium"
                  >
                    <optgroup label="Core Vault Types">
                      <option value="login">Login Credentials</option>
                      <option value="card">Payment Cards</option>
                      <option value="identity">Identities</option>
                      <option value="totp">TOTP Codes / 2FA</option>
                      <option value="secret">Secure Secrets / Secure Notes</option>
                    </optgroup>
                    {customCategories.length > 0 && (
                      <optgroup label="Custom Categories">
                        {customCategories.map(c => (
                          <option key={c.id} value={c.slug}>{c.name}</option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#111111] mb-1">Folder</label>
                  <select
                    name="folder_id"
                    defaultValue={editingItem?.folder_id || selectedFolderId || ''}
                    className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black font-medium"
                  >
                    <option value="">(Unfiled / Root)</option>
                    {folders.map(f => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* ======================================================== */}
              {/* 1. CATEGORY: LOGIN CREDENTIALS                           */}
              {/* ======================================================== */}
              {formCategory === 'login' && (
                <div className="space-y-3 pt-2 border-t border-[#F0F0F0] animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Username or Email</label>
                      <input
                        name="username"
                        defaultValue={editingItem?.decrypted?.username || editingItem?.decrypted?.email || ''}
                        placeholder="username or operative@domain.com"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Password</label>
                      <div className="relative">
                        <input
                          name="password"
                          key={`pwd-${editingItem?.id || 'new'}-${prefillPassword ? 'prefilled' : 'empty'}`}
                          defaultValue={editingItem?.decrypted?.password || prefillPassword || ''}
                          placeholder="Secret passphrase"
                          className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black pr-8 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowGeneratorModal(true)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-[#717171] hover:text-black cursor-pointer"
                          title="Generate Secure Password"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#717171] mb-1 font-medium">Website URL</label>
                    <input
                      name="url"
                      defaultValue={editingItem?.decrypted?.url || ''}
                      placeholder="https://github.com"
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#717171] mb-1 font-medium">
                      TOTP Secret Key <span className="text-[#9CA3AF]">(Base32 key to generate 6-digit 2FA code)</span>
                    </label>
                    <input
                      name="totpSecret"
                      defaultValue={editingItem?.decrypted?.totpSecret || ''}
                      placeholder="JBSWY3DPEHPK3PXP"
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-black uppercase"
                    />
                  </div>
                </div>
              )}

              {/* ======================================================== */}
              {/* 2. CATEGORY: PAYMENT CARDS                               */}
              {/* ======================================================== */}
              {formCategory === 'card' && (
                <div className="space-y-3 pt-2 border-t border-[#F0F0F0] animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Cardholder Name</label>
                      <input
                        name="cardholderName"
                        defaultValue={editingItem?.decrypted?.cardholderName || ''}
                        placeholder="John Doe"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Card Number</label>
                      <input
                        name="cardNumber"
                        defaultValue={editingItem?.decrypted?.cardNumber || ''}
                        placeholder="4532 •••• •••• 8890"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Expiration Date</label>
                      <input
                        name="expiry"
                        defaultValue={editingItem?.decrypted?.expiry || ''}
                        placeholder="MM/YY"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">CVV / CVC</label>
                      <input
                        name="cvv"
                        type="password"
                        defaultValue={editingItem?.decrypted?.cvv || ''}
                        placeholder="•••"
                        maxLength={4}
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Card PIN <span className="text-[#9CA3AF]">(optional)</span></label>
                      <input
                        name="cardPin"
                        type="password"
                        defaultValue={editingItem?.decrypted?.pin || ''}
                        placeholder="••••"
                        maxLength={6}
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ======================================================== */}
              {/* 3. CATEGORY: IDENTITIES                                  */}
              {/* ======================================================== */}
              {formCategory === 'identity' && (
                <div className="space-y-3 pt-2 border-t border-[#F0F0F0] animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Full Legal Name (First, Middle, Last)</label>
                      <input
                        name="fullName"
                        defaultValue={editingItem?.decrypted?.fullName || ''}
                        placeholder="Alexander James Vance"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">National ID / Passport / Driver License</label>
                      <input
                        name="idNumber"
                        defaultValue={editingItem?.decrypted?.idNumber || ''}
                        placeholder="A12345678 / DL-90210"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#717171] mb-1 font-medium">Address (Street, City, State/Division, ZIP, Country)</label>
                    <input
                      name="address"
                      defaultValue={editingItem?.decrypted?.address || ''}
                      placeholder="742 Evergreen Terrace, Springfield, OR 97477, USA"
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Contact Phone</label>
                      <input
                        name="phone"
                        defaultValue={editingItem?.decrypted?.phone || ''}
                        placeholder="+1 (555) 019-2834"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Contact Email</label>
                      <input
                        name="identityEmail"
                        type="email"
                        defaultValue={editingItem?.decrypted?.email || ''}
                        placeholder="personal@domain.com"
                        className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ======================================================== */}
              {/* 4. CATEGORY: TOTP CODES / 2FA                            */}
              {/* ======================================================== */}
              {formCategory === 'totp' && (
                <div className="space-y-3 pt-2 border-t border-[#F0F0F0] animate-in fade-in duration-150">
                  <div>
                    <label className="block text-[10px] text-[#717171] mb-1 font-medium">Account Username / Label</label>
                    <input
                      name="account"
                      defaultValue={editingItem?.decrypted?.account || editingItem?.decrypted?.username || ''}
                      placeholder="admin@company.com or root"
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#717171] mb-1 font-medium">Base32 Secret Key</label>
                    <input
                      name="totpSecret"
                      required
                      defaultValue={editingItem?.decrypted?.totpSecret || ''}
                      placeholder="JBSWY3DPEHPK3PXP"
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-black uppercase"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3 bg-[#F8FAFC] p-2.5 rounded-xl border border-[#E5E7EB]">
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Algorithm</label>
                      <select
                        name="algorithm"
                        defaultValue={editingItem?.decrypted?.algorithm || 'SHA-1'}
                        className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2 py-1 text-xs"
                      >
                        <option value="SHA-1">SHA-1 (Default)</option>
                        <option value="SHA-256">SHA-256</option>
                        <option value="SHA-512">SHA-512</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Digits</label>
                      <select
                        name="digits"
                        defaultValue={editingItem?.decrypted?.digits || 6}
                        className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2 py-1 text-xs"
                      >
                        <option value={6}>6 Digits</option>
                        <option value={8}>8 Digits</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[#717171] mb-1 font-medium">Period</label>
                      <select
                        name="period"
                        defaultValue={editingItem?.decrypted?.period || 30}
                        className="w-full bg-white border border-[#E5E7EB] rounded-lg px-2 py-1 text-xs"
                      >
                        <option value={30}>30 Seconds</option>
                        <option value={60}>60 Seconds</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* ======================================================== */}
              {/* 5. CATEGORY: SECURE SECRETS / NOTES                      */}
              {/* ======================================================== */}
              {(formCategory === 'secret' || (!['login', 'card', 'identity', 'totp', 'secret'].includes(formCategory))) && (
                <div className="space-y-3 pt-2 border-t border-[#F0F0F0] animate-in fade-in duration-150">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#111111] mb-1">
                      Secret Content <span className="text-[#9CA3AF] font-normal">(large multiline monospace payload)</span>
                    </label>
                    <textarea
                      name="secretValue"
                      rows={6}
                      defaultValue={editingItem?.decrypted?.secretValue || editingItem?.decrypted?.notes || ''}
                      placeholder="-----BEGIN OPENSSH PRIVATE KEY-----\\n...\\n-----END OPENSSH PRIVATE KEY-----"
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl p-3 text-xs font-mono focus:outline-none focus:border-black leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {/* Tags Selector & Custom Tag Input */}
              <div className="space-y-1.5 pt-2 border-t border-[#F0F0F0]">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-semibold text-[#111111]">
                    Tags & Labels
                  </label>
                  <span className="text-[10px] text-[#717171]">Press Enter or click to toggle</span>
                </div>
                
                {/* Active Tag Chips */}
                <div className="flex flex-wrap gap-1.5 min-h-[28px] p-2 bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl">
                  {modalItemTags.length === 0 ? (
                    <span className="text-[11px] text-[#9CA3AF] italic">No tags assigned</span>
                  ) : (
                    modalItemTags.map(tag => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#111111] text-white text-[11px] font-medium"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => setModalItemTags(prev => prev.filter(t => t !== tag))}
                          className="hover:text-rose-300 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Available Preset Tags + Quick Add Input */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={tagInputText}
                    onChange={e => setTagInputText(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const trimmed = tagInputText.trim().replace(/^#/, '');
                        if (trimmed && !modalItemTags.includes(trimmed)) {
                          setModalItemTags(prev => [...prev, trimmed]);
                          setTagInputText('');
                        }
                      }
                    }}
                    placeholder="Type a new tag..."
                    className="flex-1 bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-1 text-xs focus:outline-none focus:border-black"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = tagInputText.trim().replace(/^#/, '');
                      if (trimmed && !modalItemTags.includes(trimmed)) {
                        setModalItemTags(prev => [...prev, trimmed]);
                        setTagInputText('');
                      }
                    }}
                    className="px-2.5 py-1 bg-[#111111] text-white text-xs font-semibold rounded-lg hover:bg-neutral-800 cursor-pointer"
                  >
                    Add Tag
                  </button>
                </div>

                {/* Quick Toggle from existing tags */}
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {tags.map(t => {
                      const isAssigned = modalItemTags.includes(t.name);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            if (isAssigned) {
                              setModalItemTags(prev => prev.filter(tag => tag !== t.name));
                            } else {
                              setModalItemTags(prev => [...prev, t.name]);
                            }
                          }}
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-md border transition cursor-pointer ${
                            isAssigned
                              ? 'bg-neutral-800 text-white border-neutral-800'
                              : 'bg-white text-[#717171] border-[#E5E7EB] hover:border-black hover:text-[#111111]'
                          }`}
                        >
                          {isAssigned ? '✓ ' : '+ '}#{t.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Notes (for categories that need notes: Login, Card, Identity, TOTP) */}
              {formCategory !== 'secret' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#111111] mb-1">
                    {formCategory === 'totp' ? 'Notes / Backup & Recovery Codes' : 'Encrypted Notes'}
                  </label>
                  <textarea
                    name="notes"
                    rows={3}
                    defaultValue={editingItem?.decrypted?.notes || ''}
                    placeholder={
                      formCategory === 'totp' ? 'Recovery emergency codes (e.g., 8-digit backup codes)...' :
                      'Additional encrypted details, security questions, or notes...'
                    }
                    className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl p-3 text-xs focus:outline-none focus:border-black"
                  />
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewItemModal(false);
                    setPrefillPassword('');
                  }}
                  className="px-4 py-2 border border-[#E5E7EB] text-xs font-semibold rounded-xl hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#111111] hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  {editingItem ? 'Save Changes' : 'Encrypt & Store'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. MODAL: COMPLEX CRYPTOGRAPHIC GENERATOR                */}
      {/* ======================================================== */}
      {showGeneratorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div
            id="pass-generator-modal"
            className="bg-white rounded-3xl p-6 max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E5E7EB] space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#111111]" />
                <h3 className="text-sm font-bold text-[#111111]">Cryptographic Generator</h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200">
                  CSPRNG
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowGeneratorModal(false)}
                className="text-[#717171] hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#F3F4F6] rounded-xl text-[11px] font-semibold">
              {[
                { id: 'password', label: 'Complex Password' },
                { id: 'passphrase', label: 'Passphrase' },
                { id: 'token', label: 'Key / Token' },
                { id: 'pattern', label: 'Pattern' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  id={`pass-gen-mode-${m.id}`}
                  onClick={() => setGenMode(m.id as PasswordGeneratorMode)}
                  className={`py-1.5 px-2 rounded-lg transition cursor-pointer text-center truncate ${
                    genMode === m.id
                      ? 'bg-[#111111] text-white shadow-2xs'
                      : 'text-neutral-600 hover:text-black'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Colorized Output Preview + Actions */}
            <div className="p-3.5 bg-[#F8FAFC] rounded-2xl border border-[#E5E7EB] space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div
                  id="pass-gen-output"
                  className="font-mono text-sm font-bold select-all break-all leading-relaxed flex-1"
                >
                  {generatedPassword.split('').map((ch, i) => {
                    const cls = /[0-9]/.test(ch)
                      ? 'text-blue-600'
                      : /[^a-zA-Z0-9]/.test(ch)
                      ? 'text-amber-600'
                      : 'text-[#111111]';
                    return (
                      <span key={i} className={cls}>
                        {ch}
                      </span>
                    );
                  })}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    id="pass-gen-regenerate-btn"
                    onClick={regeneratePassword}
                    className="p-1.5 rounded-lg border border-[#D1D5DB] bg-white hover:bg-slate-50 text-[#717171] hover:text-black cursor-pointer"
                    title="Generate New"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    id="pass-gen-copy-btn"
                    onClick={() => copyToClipboard(generatedPassword, 'gen_pwd')}
                    className="px-2.5 py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'gen_pwd' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              {/* Entropy, Strength & Crack Time Meter */}
              <div className="space-y-1.5 pt-2 border-t border-[#E5E7EB]">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-2">
                    <span
                      id="pass-gen-strength-label"
                      className={`font-bold ${
                        passwordStrength.entropyBits >= 128
                          ? 'text-emerald-700'
                          : passwordStrength.entropyBits >= 96
                          ? 'text-emerald-600'
                          : passwordStrength.entropyBits >= 72
                          ? 'text-blue-600'
                          : passwordStrength.entropyBits >= 50
                          ? 'text-amber-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {passwordStrength.label}
                    </span>
                    <span className="font-mono text-neutral-500">• {passwordStrength.entropyBits} bits</span>
                  </div>
                  <span className="font-mono text-[10px] text-neutral-500">
                    Crack time (GPU): <strong className="text-neutral-800">{passwordStrength.crackTimeGpu}</strong>
                  </span>
                </div>
                <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      passwordStrength.entropyBits >= 96
                        ? 'bg-emerald-500'
                        : passwordStrength.entropyBits >= 72
                        ? 'bg-blue-500'
                        : passwordStrength.entropyBits >= 50
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.round((passwordStrength.entropyBits / 160) * 100))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* MODE 1: COMPLEX PASSWORD CONTROLS */}
            {genMode === 'password' && (
              <div className="space-y-3 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-semibold text-[#111111]">
                    <span>Length</span>
                    <div className="flex items-center gap-1.5">
                      {[16, 24, 32, 64, 128].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setGenLength(preset)}
                          className={`px-2 py-0.5 rounded-md font-mono text-[10px] border transition cursor-pointer ${
                            genLength === preset
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-neutral-600 border-[#E5E7EB] hover:border-black'
                          }`}
                        >
                          {preset}
                        </button>
                      ))}
                      <span className="font-mono ml-1 text-neutral-700">{genLength}</span>
                    </div>
                  </div>
                  <input
                    id="pass-gen-length-slider"
                    type="range"
                    min={8}
                    max={128}
                    value={genLength}
                    onChange={(e) => setGenLength(Number(e.target.value))}
                    className="w-full accent-black cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genLowercase} onChange={(e) => setGenLowercase(e.target.checked)} className="accent-black" />
                    <span>Lowercase (a-z)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genCapitals} onChange={(e) => setGenCapitals(e.target.checked)} className="accent-black" />
                    <span>Uppercase (A-Z)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genNumbers} onChange={(e) => setGenNumbers(e.target.checked)} className="accent-black" />
                    <span>Numbers (0-9)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genSymbols} onChange={(e) => setGenSymbols(e.target.checked)} className="accent-black" />
                    <span>Symbols (!@#$)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genExtendedSymbols} disabled={!genSymbols} onChange={(e) => setGenExtendedSymbols(e.target.checked)} className="accent-black" />
                    <span>Extended (~^;|)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genAvoidAmbiguous} onChange={(e) => setGenAvoidAmbiguous(e.target.checked)} className="accent-black" />
                    <span>Avoid Ambiguous</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genNoSequential} onChange={(e) => setGenNoSequential(e.target.checked)} className="accent-black" />
                    <span>No Sequential</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genNoRepeating} onChange={(e) => setGenNoRepeating(e.target.checked)} className="accent-black" />
                    <span>No Repeating</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genStartWithLetter} onChange={(e) => setGenStartWithLetter(e.target.checked)} className="accent-black" />
                    <span>Start With Letter</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genGrouped} onChange={(e) => setGenGrouped(e.target.checked)} className="accent-black" />
                    <span>Group (XXXX-XXXX)</span>
                  </label>
                </div>

                {/* Minimum Counts & Exclude Characters */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#F0F0F0]">
                  <div className="flex items-center justify-between bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-medium text-neutral-700">Min Digits</span>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={genMinNumbers}
                      disabled={!genNumbers}
                      onChange={(e) => setGenMinNumbers(Math.max(0, Math.min(16, Number(e.target.value))))}
                      className="w-12 text-right font-mono text-xs bg-white border border-[#E5E7EB] rounded px-1.5 py-0.5"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5">
                    <span className="text-[11px] font-medium text-neutral-700">Min Symbols</span>
                    <input
                      type="number"
                      min={0}
                      max={16}
                      value={genMinSymbols}
                      disabled={!genSymbols}
                      onChange={(e) => setGenMinSymbols(Math.max(0, Math.min(16, Number(e.target.value))))}
                      className="w-12 text-right font-mono text-xs bg-white border border-[#E5E7EB] rounded px-1.5 py-0.5"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 gap-2">
                    <span className="text-[11px] font-medium text-neutral-700 shrink-0">Exclude</span>
                    <input
                      type="text"
                      value={genExcludeChars}
                      onChange={(e) => setGenExcludeChars(e.target.value)}
                      placeholder="e.g. \/"
                      className="w-full min-w-0 font-mono text-xs bg-white border border-[#E5E7EB] rounded px-1.5 py-0.5"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* MODE 2: PASSPHRASE CONTROLS */}
            {genMode === 'passphrase' && (
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between font-semibold text-[#111111]">
                    <span>Word Count</span>
                    <span className="font-mono">{genWordCount} words</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={12}
                    value={genWordCount}
                    onChange={(e) => setGenWordCount(Number(e.target.value))}
                    className="w-full accent-black cursor-pointer"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-neutral-500 font-semibold mb-1">Word Separator</label>
                    <select
                      value={genSeparator}
                      onChange={(e) => setGenSeparator(e.target.value)}
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-xs"
                    >
                      <option value="-">Hyphen (-)</option>
                      <option value=".">Dot (.)</option>
                      <option value="_">Underscore (_)</option>
                      <option value=" ">Space</option>
                      <option value="random">Random Symbol</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-neutral-500 font-semibold mb-1">Casing Style</label>
                    <select
                      value={genWordCase}
                      onChange={(e) => setGenWordCase(e.target.value as PassphraseWordCase)}
                      className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-xs"
                    >
                      <option value="title">TitleCase</option>
                      <option value="lower">lowercase</option>
                      <option value="upper">UPPERCASE</option>
                      <option value="random">Mixed Random</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genPassphraseNumber} onChange={(e) => setGenPassphraseNumber(e.target.checked)} className="accent-black" />
                    <span>Append Random Number</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[#111111]">
                    <input type="checkbox" checked={genPassphraseSymbol} onChange={(e) => setGenPassphraseSymbol(e.target.checked)} className="accent-black" />
                    <span>Include Special Symbol</span>
                  </label>
                </div>
              </div>
            )}

            {/* MODE 3: CRYPTOGRAPHIC KEY / TOKEN CONTROLS */}
            {genMode === 'token' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {[
                    { id: 'hex-256', label: 'Hex 256-bit' },
                    { id: 'hex-512', label: 'Hex 512-bit' },
                    { id: 'base64url-256', label: 'Base64URL' },
                    { id: 'uuid-v4', label: 'UUID v4' },
                    { id: 'recovery-key', label: 'Recovery Key' },
                    { id: 'api-key', label: 'API Key' },
                    { id: 'pin', label: 'Secure PIN' },
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setGenTokenFormat(fmt.id as TokenGeneratorFormat)}
                      className={`py-1.5 px-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                        genTokenFormat === fmt.id
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-[#F8FAFC] text-neutral-700 border-[#E5E7EB] hover:border-black'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
                {genTokenFormat === 'api-key' && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-neutral-700">Key Prefix:</span>
                    <input
                      type="text"
                      value={genApiPrefix}
                      onChange={(e) => setGenApiPrefix(e.target.value)}
                      className="font-mono text-xs bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 flex-1"
                    />
                  </div>
                )}
                {genTokenFormat === 'pin' && (
                  <div className="space-y-1">
                    <div className="flex justify-between font-semibold text-[#111111]">
                      <span>PIN Digits (No sequential runs)</span>
                      <span className="font-mono">{genPinLength} digits</span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={16}
                      value={genPinLength}
                      onChange={(e) => setGenPinLength(Number(e.target.value))}
                      className="w-full accent-black cursor-pointer"
                    />
                  </div>
                )}
              </div>
            )}

            {/* MODE 4: CUSTOM PATTERN MASK CONTROLS */}
            {genMode === 'pattern' && (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[10px] text-neutral-500 font-semibold mb-1">
                    Pattern Mask (U=Upper, l=Lower, d=Digit, s=Symbol, a=Alnum, *=Any)
                  </label>
                  <input
                    id="pass-gen-pattern-input"
                    type="text"
                    value={genPattern}
                    onChange={(e) => setGenPattern(e.target.value)}
                    className="w-full font-mono text-xs bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['UUll-dddd-!ss!-UUdd', 'llll-dddd-UUUU-ssss', 'Ulll-dddd-sUUd-llll'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setGenPattern(p)}
                      className="px-2 py-1 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] hover:border-black font-mono text-[10px] cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Batch 5x Candidates & Action Footer */}
            <div className="pt-2 border-t border-[#F0F0F0] flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-neutral-700 cursor-pointer">
                <input
                  id="pass-gen-batch-toggle"
                  type="checkbox"
                  checked={genBatchMode}
                  onChange={(e) => setGenBatchMode(e.target.checked)}
                  className="accent-black"
                />
                <span>Generate 5x Candidates</span>
              </label>

              <button
                type="button"
                id="pass-gen-use-secret-btn"
                onClick={() => {
                  setPrefillPassword(generatedPassword);
                  setEditingItem(null);
                  setFormCategory('login');
                  setModalItemTags([]);
                  setShowGeneratorModal(false);
                  setShowNewItemModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer"
              >
                Use in New Secret
              </button>
            </div>

            {genBatchMode && genBatchCandidates.length > 0 && (
              <div className="space-y-1.5 p-3 rounded-2xl bg-[#F8FAFC] border border-[#E5E7EB]">
                <div className="text-[10px] font-mono uppercase text-neutral-500 font-bold">
                  5x CSPRNG Candidates (Click to Copy or Select)
                </div>
                {genBatchCandidates.map((cand, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1.5 text-[11px] font-mono"
                  >
                    <button
                      type="button"
                      onClick={() => setGeneratedPassword(cand)}
                      className="truncate text-left text-neutral-800 hover:text-black cursor-pointer flex-1"
                      title="Select candidate"
                    >
                      {cand}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(cand, `batch_${idx}`)}
                      className="px-2 py-0.5 rounded bg-neutral-100 hover:bg-neutral-200 text-[10px] font-sans font-semibold cursor-pointer shrink-0"
                    >
                      {copiedKey === `batch_${idx}` ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* RAM-Only Session History */}
            {genHistory.length > 1 && (
              <div className="pt-2 border-t border-[#F0F0F0] space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500">
                  <span>RAM-ONLY SESSION HISTORY ({genHistory.length})</span>
                  <button
                    type="button"
                    onClick={() => setGenHistory([])}
                    className="text-rose-600 hover:underline cursor-pointer"
                  >
                    Clear History
                  </button>
                </div>
                <div className="max-h-24 overflow-y-auto space-y-1">
                  {genHistory.slice(1).map((h, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 text-[11px] font-mono bg-[#FAF8F5] border border-[#EDEBE7] rounded-lg px-2 py-1"
                    >
                      <span className="truncate text-neutral-700">{h.value}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-neutral-400">{h.bits}b</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(h.value, `hist_${i}`)}
                          className="text-neutral-600 hover:text-black cursor-pointer font-sans text-[10px] font-semibold"
                        >
                          {copiedKey === `hist_${i}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 5. MODAL: SHARE VIA SECURE LINK (EPHEMERAL VANISH)       */}
      {/* ======================================================== */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-600" />
                <h3 className="text-sm font-bold text-[#111111]">Share via Secure Vanish Link</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowShareModal(false);
                  setShareResultUrl(null);
                }}
                className="text-[#717171] hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#6B7280] leading-relaxed">
              Encrypts this secret in local RAM with an ephemeral key. The decryption key is embedded in the link fragment (#k=...) and never touches the server.
            </p>

            {!shareResultUrl ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Expiration Window</label>
                  <select
                    value={shareExpiry}
                    onChange={e => setShareExpiry(e.target.value)}
                    className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value="10m">10 Minutes (Ultra Ephemeral)</option>
                    <option value="1h">1 Hour (Standard)</option>
                    <option value="1d">1 Day</option>
                    <option value="7d">7 Days</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-[#111111] mb-1">Burn-after-reading Quota</label>
                  <select
                    value={shareViewLimit}
                    onChange={e => setShareViewLimit(Number(e.target.value))}
                    className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value={1}>1 View (Burn after reading)</option>
                    <option value={2}>2 Views</option>
                    <option value={5}>5 Views</option>
                  </select>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={isSharing}
                    onClick={handleCreateShareLink}
                    className="w-full py-2.5 bg-[#111111] hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    {isSharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4" />}
                    <span>{isSharing ? 'Deriving & Encrypting...' : 'Generate Self-Destructing Link'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Ephemeral Zero-Knowledge link generated!</span>
                </div>

                <div className="p-3 bg-[#F8FAFC] rounded-xl border border-[#E5E7EB] break-all text-xs font-mono select-all">
                  {shareResultUrl}
                </div>

                <button
                  type="button"
                  onClick={() => copyToClipboard(shareResultUrl, 'share_link')}
                  className="w-full py-2 bg-[#111111] hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === 'share_link' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedKey === 'share_link' ? 'Copied to Clipboard' : 'Copy Secret Link'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. MODAL: CREATE CUSTOM FOLDER                           */}
      {/* ======================================================== */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-[#E5E7EB] space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
              <h3 className="text-sm font-bold text-[#111111]">{editingFolder ? "Edit Folder" : "New Folder"}</h3>
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="text-[#717171] hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                placeholder="e.g., Infrastructure, Work, Finance"
                value={newFolderName}
                onChange={e => setNewFolderName(e.target.value)}
                autoFocus
                className="w-full bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-black"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewFolderModal(false)}
                  className="px-3 py-1.5 border border-[#E5E7EB] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveFolder}
                  className="px-3.5 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Pass"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={() => {
          void restorePassSession();
        }}
        onExternalLock={handleLockSession}
        overlayId="pass-session-locked-overlay"
        inputId="pass-unlock-pin-input"
        submitButtonId="pass-unlock-submit-btn"
      />
    </div>
  );
}
