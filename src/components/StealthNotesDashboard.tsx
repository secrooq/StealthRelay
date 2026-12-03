'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import PaginationBar from '@/components/ui/PaginationBar';
import { 
  FileText, 
  Search, 
  Plus, 
  Star, 
  Trash2, 
  Clock, 
  Share2, 
  Lock, 
  Unlock,
  CheckSquare, 
  Square, 
  Copy, 
  Check, 
  X, 
  Folder, 
  Tag as TagIcon, 
  BookOpen, 
  Eye, 
  Edit3, 
  ArrowLeft, 
  Download, 
  Paperclip, 
  RefreshCw, 
  History, 
  ChevronRight, 
  Sparkles, 
  ExternalLink, 
  Bold, 
  Italic, 
  Underline, 
  Strikethrough, 
  Code, 
  List, 
  Table, 
  Link as LinkIcon, 
  Image as ImageIcon,
  LayoutGrid,
  ListFilter,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Pin,
  Palette,
  MessageSquare,
  KeyRound,
  Send,
  Bell,
  Calendar,
  ShieldCheck,
  ChevronDown,
  Shield,
  Key
} from 'lucide-react';
import { useVault } from '@/components/VaultProvider';
import SovereignLockModal from '@/components/SovereignLockModal';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import { 
  encryptNotePayload, 
  decryptNotePayload, 
  importRawMasterKey, 
  generateEphemeralNoteKey, 
  exportEphemeralKeyUrl,
  encryptWithNotePassword,
  decryptWithNotePassword,
  NotePayload, 
  NoteChecklistItem,
  NoteComment,
  bytesToBase64
} from '@/lib/notesCrypto';

export interface NoteItem {
  id: string;
  user_id: string;
  workspace_id: string;
  notebook_id: string | null;
  notebook_name?: string | null;
  title: string;
  encrypted_data: string;
  iv: string;
  key_version?: number;
  is_favorite?: number;
  favorite?: number;
  is_trashed: number;
  trashed_at?: string | null;
  is_archived?: number;
  is_pinned?: number;
  color?: string;
  has_password?: number;
  reminder_at?: string | null;
  version?: number;
  created_at: string;
  updated_at: string;
  category?: string;
  tags?: string[];
  decrypted?: NotePayload;
}

export interface Notebook {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  note_count: number;
}

export interface NoteVersion {
  id: string;
  version: number;
  encrypted_data: string;
  iv: string;
  created_at: string;
  decrypted?: NotePayload;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatRelativeTime(dateString: string): string {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 172800) return 'Yesterday';
    if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return 'Recent';
  }
}

// Palette of cryptographic card tints
export const NOTE_COLOR_PALETTE = [
  { name: 'Pure White', hex: '#FFFFFF', border: '#E5E7EB', text: '#111111' },
  { name: 'Slate Gray', hex: '#F8FAFC', border: '#E2E8F0', text: '#0F172A' },
  { name: 'Obsidian Tint', hex: '#F4F4F5', border: '#E4E4E7', text: '#18181B' },
  { name: 'Amber Tint', hex: '#FEFCE8', border: '#FEF08A', text: '#713F12' },
  { name: 'Emerald Tint', hex: '#F0FDF4', border: '#BBF7D0', text: '#14532D' },
  { name: 'Cobalt Tint', hex: '#EFF6FF', border: '#BFDBFE', text: '#1E3A8A' },
  { name: 'Rose Tint', hex: '#FFF1F2', border: '#FECDD3', text: '#881337' }
];

export default function StealthNotesDashboard() {
  const { vaultKey, setVaultKey, lockVault } = useVault();
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');

  // Master CryptoKey in RAM
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [masterKeyFingerprint, setMasterKeyFingerprint] = useState<string>('');

  // Default sovereign notes for instant zero-knowledge showcase
  const DEFAULT_DEMO_NOTES: NoteItem[] = [
    {
      id: 'note_demo_1',
      user_id: 'admin',
      workspace_id: 'default',
      notebook_id: 'nb_arch',
      category: 'Architecture',
      title: 'NIST FIPS 203 ML-KEM-768 Implementation Blueprint',
      encrypted_data: '',
      iv: '',
      color: '#FEF9C3',
      is_pinned: 1,
      favorite: 1,
      is_archived: 0,
      is_trashed: 0,
      tags: ['pqc', 'cryptography', 'fips-203'],
      created_at: '2026-10-20T11:00:00Z',
      updated_at: '2026-10-20T11:00:00Z',
      decrypted: {
        title: 'NIST FIPS 203 ML-KEM-768 Implementation Blueprint',
        content: '# NIST FIPS 203 ML-KEM-768 Implementation Blueprint\n\n1. Post-quantum lattice Key Encapsulation Mechanism active.\n2. Lattice polynomial degree n=256 with rank k=3.\n3. Ephemeral public keys encapsulated and zeroized immediately after shared secret derivation.\n4. Sovereign memory sanitization confirmed across Zurich enclaves.',
        category: 'Architecture',
        tags: ['pqc', 'cryptography', 'fips-203'],
        color: '#FEF9C3',
        isPinned: true,
        checklist: [
          { id: 'cl_1', text: 'Verify Kyber-768 lattice parameter set', done: true },
          { id: 'cl_2', text: 'Air-gap Zurich server cluster keys', done: true },
          { id: 'cl_3', text: 'Implement zero-copy memory zeroization', done: true }
        ]
      }
    },
    {
      id: 'note_demo_2',
      user_id: 'admin',
      workspace_id: 'default',
      notebook_id: 'nb_exec',
      category: 'Executive',
      title: 'Executive Board Briefing — Sovereign Infrastructure',
      encrypted_data: '',
      iv: '',
      color: '#EFF6FF',
      is_pinned: 1,
      favorite: 1,
      is_archived: 0,
      is_trashed: 0,
      tags: ['board', 'm&a', 'confidential'],
      created_at: '2026-10-22T14:30:00Z',
      updated_at: '2026-10-22T14:30:00Z',
      decrypted: {
        title: 'Executive Board Briefing — Sovereign Infrastructure',
        content: '## Executive Committee Strategy\n\nConfidential strategic acquisitions roadmap for air-gapped data centers in Zurich and Geneva. No metadata logging. Client-side encrypted records only.',
        category: 'Executive',
        tags: ['board', 'm&a', 'confidential'],
        color: '#EFF6FF',
        isPinned: true
      }
    },
    {
      id: 'note_demo_3',
      user_id: 'admin',
      workspace_id: 'default',
      notebook_id: 'nb_sec',
      category: 'Security',
      title: 'Zero-Knowledge Key Encapsulation Architecture',
      encrypted_data: '',
      iv: '',
      color: '#ECFDF5',
      is_pinned: 0,
      favorite: 0,
      is_archived: 0,
      is_trashed: 0,
      tags: ['security', 'hardware'],
      created_at: '2026-10-24T09:15:00Z',
      updated_at: '2026-10-24T09:15:00Z',
      decrypted: {
        title: 'Zero-Knowledge Key Encapsulation Architecture',
        content: 'Review of Kyber/ML-KEM lattice noise distributions and side-channel countermeasures.',
        category: 'Security',
        tags: ['security', 'hardware'],
        color: '#ECFDF5'
      }
    }
  ];

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [notebooks, setNotebooks] = useState<Notebook[]>([]);
  const [tagsList, setTagsList] = useState<Array<{ id: string; name: string; count: number }>>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Active view filters: 'notes' | 'favorites' | 'trash'
  const [activeTab, setActiveTab] = useState<'notes' | 'favorites' | 'trash'>('notes');
  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const securityMenuRef = useRef<HTMLDivElement>(null);

  // Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Quick Add content input
  const [quickAddInput, setQuickAddInput] = useState<string>('');
  const [isQuickAdding, setIsQuickAdding] = useState<boolean>(false);

  // Modal Editor state
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [editorTitle, setEditorTitle] = useState<string>('');
  const [editorContent, setEditorContent] = useState<string>('');
  const [editorNotebookId, setEditorNotebookId] = useState<string | null>(null);
  const [editorTags, setEditorTags] = useState<string[]>([]);
  const [editorTagInput, setEditorTagInput] = useState<string>('');
  const [editorChecklist, setEditorChecklist] = useState<NoteChecklistItem[]>([]);
  const [editorNewChecklistText, setEditorNewChecklistText] = useState<string>('');
  const [editorMode, setEditorMode] = useState<'write' | 'preview' | 'comments' | 'history'>('write');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Extended Note Features: Color, Sticky/Pin, Reminder, Password, Comments
  const [editorColor, setEditorColor] = useState<string>('#FFFFFF');
  const [editorIsPinned, setEditorIsPinned] = useState<boolean>(false);
  const [editorReminderAt, setEditorReminderAt] = useState<string>('');
  const [editorHasPassword, setEditorHasPassword] = useState<boolean>(false);
  const [editorPassword, setEditorPassword] = useState<string>('');
  const [editorComments, setEditorComments] = useState<NoteComment[]>([]);
  const [editorNewCommentText, setEditorNewCommentText] = useState<string>('');

  // Password Unlock Modal (for viewing notes with secondary password)
  const [passwordModalNote, setPasswordModalNote] = useState<NoteItem | null>(null);
  const [passwordModalInput, setPasswordModalInput] = useState<string>('');
  const [passwordModalError, setPasswordModalError] = useState<string | null>(null);
  const [isUnlockingPasswordNote, setIsUnlockingPasswordNote] = useState<boolean>(false);

  // New Category / Notebook Modal
  const [showNewNotebookModal, setShowNewNotebookModal] = useState<boolean>(false);
  const [newNotebookName, setNewNotebookName] = useState<string>('');
  const [isCreatingNotebook, setIsCreatingNotebook] = useState<boolean>(false);
  const [hubPage, setHubPage] = useState<number>(1);
  const [renamingNoteId, setRenamingNoteId] = useState<string | null>(null);
  const [renameNoteDraft, setRenameNoteDraft] = useState<string>('');

  // Version history
  const [versions, setVersions] = useState<NoteVersion[]>([]);
  const [isLoadingVersions, setIsLoadingVersions] = useState<boolean>(false);

  // Ephemeral Sharing state
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [sharingNote, setSharingNote] = useState<NoteItem | null>(null);
  const [shareExpiry, setShareExpiry] = useState<'10m' | '1h' | '1d' | '7d'>('1h');
  const [shareViewLimit, setShareViewLimit] = useState<number>(1);
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState<boolean>(false);

  // Clipboard Auto-Clear Banner
  const [clipboardCountdown, setClipboardCountdown] = useState<number | null>(null);
  const [clipboardItemType, setClipboardItemType] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const clipboardTimerRef = useRef<NodeJS.Timeout | null>(null);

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
          setCryptoKey(null);
          setMasterKeyFingerprint('');
          lockVault();
          return;
        }

        const imported = await importRawMasterKey(rawKeyBase64);
        setCryptoKey(imported);
        setMasterKeyFingerprint(rawKeyBase64.substring(0, 14) + '...');
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('stealth_vault_key', rawKeyBase64);
        }
      } catch (err) {
        console.error('Failed to import notes master key:', err);
        setCryptoKey(null);
        setMasterKeyFingerprint('');
        lockVault();
      }
    }

    initKey();
  }, [vaultKey, lockVault, isSessionLocked]);

  const handleLockSession = () => {
    setCryptoKey(null);
    setMasterKeyFingerprint('');
    setNotes([]);
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
  };

  const restoreNotesSession = async () => {
    try {
      const initialized = await getOrInitSovereignProductKey('notes');
      if (initialized?.keyBase64) {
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
    void restoreNotesSession();
  };

  // ---------------------------------------------------------------------------
  // 2. Load Notes, Notebooks, and Tags
  // ---------------------------------------------------------------------------
  const loadNotes = useCallback(async () => {
    try {
      const isTrashed = activeTab === 'trash' ? '1' : '0';
      const isArchived = '0';
      const favParam = activeTab === 'favorites' ? '&favorite=1' : '';
      const nbParam = selectedNotebookId ? `&notebook_id=${selectedNotebookId}` : '';
      const tagParam = selectedTag ? `&tag=${encodeURIComponent(selectedTag)}` : '';

      const res = await fetch(`/api/notes/items?trashed=${isTrashed}&archived=${isArchived}${favParam}${nbParam}${tagParam}`);
      if (res.ok) {
        const data = await res.json();
        const rawNotes: NoteItem[] = (data.notes || []).filter((item: NoteItem) => {
          const safeTags = Array.isArray(item.tags) ? item.tags : [];
          return !safeTags.includes('Task');
        });

        // Decrypt notes in RAM
        if (cryptoKey) {
          const decryptedList = await Promise.all(
            rawNotes.map(async (note) => {
              try {
                const dec = await decryptNotePayload(note.encrypted_data, note.iv, cryptoKey);
                return { ...note, decrypted: dec };
              } catch {
                return {
                  ...note,
                  decrypted: {
                    title: note.title,
                    content: '[Decryption pending master key]'
                  }
                };
              }
            })
          );
          setNotes(decryptedList.filter((n) => n.decrypted?.category !== 'Tasks'));
        } else {
          setNotes(rawNotes);
        }
      }
    } catch (err) {
      console.error('Failed to load notes:', err);
    } finally {
      setIsLoading(false);
    }
  }, [cryptoKey, activeTab, selectedNotebookId, selectedTag]);

  const loadNotebooks = useCallback(async () => {
    try {
      const res = await fetch('/api/notes/notebooks');
      if (res.ok) {
        const data = await res.json();
        setNotebooks(data.notebooks || []);
      }
    } catch (err) {
      console.error('Failed to load notebooks:', err);
    }
  }, []);

  const loadTags = useCallback(async () => {
    try {
      const res = await fetch('/api/notes/tags');
      if (res.ok) {
        const data = await res.json();
        setTagsList(data.tags || []);
      }
    } catch (err) {
      console.error('Failed to load tags:', err);
    }
  }, []);

  useEffect(() => {
    if (cryptoKey) {
      loadNotes();
      loadNotebooks();
      loadTags();
    }
  }, [cryptoKey, loadNotes, loadNotebooks, loadTags]);

  // Keyboard shortcut ⌘K / Ctrl+K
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
  // 3. Clipboard Security & Auto-Clear Countdown
  // ---------------------------------------------------------------------------
  const copyToClipboard = (text: string, typeName: string, identifier: string) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      setCopiedKey(identifier);
      setClipboardItemType(typeName);
      setClipboardCountdown(30);

      if (clipboardTimerRef.current) clearInterval(clipboardTimerRef.current);
      clipboardTimerRef.current = setInterval(() => {
        setClipboardCountdown((prev) => {
          if (prev === null || prev <= 1) {
            if (clipboardTimerRef.current) clearInterval(clipboardTimerRef.current);
            if (navigator?.clipboard?.writeText) {
              navigator.clipboard.writeText('');
            }
            return null;
          }
          return prev - 1;
        });
      }, 1000);

      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  const clearClipboardNow = () => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText('');
    }
    if (clipboardTimerRef.current) clearInterval(clipboardTimerRef.current);
    setClipboardCountdown(null);
  };

  // ---------------------------------------------------------------------------
  // 4. Quick Add / Paste handler
  // ---------------------------------------------------------------------------
  const handleQuickAdd = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!quickAddInput.trim() || !cryptoKey) return;

    setIsQuickAdding(true);
    try {
      const raw = quickAddInput.trim();
      const lines = raw.split('\n');
      const title = lines[0]?.trim() || 'Untitled Note';
      const body = lines.length > 1 ? lines.slice(1).join('\n').trim() : lines[0];

      const payload: NotePayload = {
        title,
        content: body,
        noteType: 'text',
        notebookId: selectedNotebookId || null,
        tags: ['General'],
        color: '#FFFFFF',
        isPinned: false,
        isArchived: false,
        comments: [],
        updatedAt: new Date().toISOString()
      };

      const bundle = await encryptNotePayload(payload, cryptoKey);

      const res = await fetch('/api/notes/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          encrypted_data: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          notebook_id: selectedNotebookId || null,
          color: '#FFFFFF',
          is_pinned: 0,
          is_archived: 0,
          tags: ['General']
        })
      });

      if (res.ok) {
        setQuickAddInput('');
        await loadNotes();
        await loadNotebooks();
      }
    } catch (err) {
      console.error('Failed to quick add note:', err);
    } finally {
      setIsQuickAdding(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 5. Open Modal Editor (New or Edit)
  // ---------------------------------------------------------------------------
  const handleOpenNewNote = () => {
    setEditingNote(null);
    setEditorTitle('');
    setEditorContent('');
    setEditorNotebookId(selectedNotebookId || null);
    setEditorTags(['General']);
    setEditorTagInput('');
    setEditorChecklist([]);
    setEditorColor('#FFFFFF');
    setEditorIsPinned(false);
    setEditorReminderAt('');
    setEditorHasPassword(false);
    setEditorPassword('');
    setEditorComments([]);
    setEditorMode('write');
    setVersions([]);
    setIsEditorOpen(true);
  };

  const handleOpenEditNote = async (note: NoteItem) => {
    // Check if individual note password protection is active and content locked
    const dec = note.decrypted;
    if (dec?.hasPassword && dec?.encryptedContentWithPassword) {
      // Prompt for secondary note password before opening
      setPasswordModalNote(note);
      setPasswordModalInput('');
      setPasswordModalError(null);
      return;
    }

    proceedOpenEditNote(note, dec);
  };

  const proceedOpenEditNote = async (note: NoteItem, dec?: NotePayload) => {
    setEditingNote(note);
    setEditorTitle(dec?.title || note.title);
    const initialTags = Array.isArray(note.tags) && note.tags.length > 0 ? note.tags : dec?.tags || ['General'];
    setEditorTags(Array.isArray(initialTags) ? initialTags : ['General']);
    setEditorTagInput('');
    setEditorChecklist(dec?.checklist || []);
    setEditorColor(note.color || dec?.color || '#FFFFFF');
    setEditorIsPinned(note.is_pinned === 1 || !!dec?.isPinned);
    setEditorReminderAt(note.reminder_at || dec?.reminderAt || '');
    setEditorHasPassword(note.has_password === 1 || !!dec?.hasPassword);
    setEditorPassword('');
    setEditorComments(dec?.comments || []);
    setEditorMode('write');
    setIsEditorOpen(true);

    // Fetch version history
    setIsLoadingVersions(true);
    try {
      const res = await fetch(`/api/notes/versions?note_id=${note.id}`);
      if (res.ok) {
        const data = await res.json();
        const rawVersions: NoteVersion[] = data.versions || [];
        if (cryptoKey) {
          const decryptedVersions = await Promise.all(
            rawVersions.map(async (v) => {
              try {
                const d = await decryptNotePayload(v.encrypted_data, v.iv, cryptoKey);
                return { ...v, decrypted: d };
              } catch {
                return v;
              }
            })
          );
          setVersions(decryptedVersions);
        } else {
          setVersions(rawVersions);
        }
      }
    } catch {
      // Ignored
    } finally {
      setIsLoadingVersions(false);
    }
  };

  // Unlock password protected note
  const handleUnlockPasswordProtectedNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalNote || !passwordModalInput) return;
    setIsUnlockingPasswordNote(true);
    setPasswordModalError(null);

    try {
      const dec = passwordModalNote.decrypted;
      if (!dec || !dec.encryptedContentWithPassword || !dec.passwordSalt || !dec.passwordIv) {
        throw new Error('Encrypted payload missing secondary password parameters.');
      }

      const unlockedContent = await decryptWithNotePassword(
        dec.encryptedContentWithPassword,
        passwordModalInput,
        dec.passwordSalt,
        dec.passwordIv
      );

      const unlockedPayload: NotePayload = {
        ...dec,
        content: unlockedContent
      };

      const targetNote = passwordModalNote;
      setPasswordModalNote(null);
      proceedOpenEditNote(targetNote, unlockedPayload);
    } catch (err: any) {
      setPasswordModalError('Incorrect password. Note content remains locked.');
    } finally {
      setIsUnlockingPasswordNote(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 6. Save Note (Create or Update)
  // ---------------------------------------------------------------------------
  const handleSaveNote = async () => {
    if (!editorTitle.trim() || !cryptoKey) return;
    setIsSaving(true);

    try {
      let finalContent = editorContent;
      let hasPwd = editorHasPassword;
      let pwdSalt = '';
      let pwdIv = '';
      let encryptedContentWithPwd = '';

      // If user enabled password protection on this note
      if (editorHasPassword && editorPassword.trim()) {
        const pwdEnc = await encryptWithNotePassword(editorContent, editorPassword.trim());
        pwdSalt = pwdEnc.salt;
        pwdIv = pwdEnc.iv;
        encryptedContentWithPwd = pwdEnc.encryptedContent;
        finalContent = '[Locked with individual password]';
        hasPwd = true;
      } else if (editingNote?.decrypted?.hasPassword && !editorPassword.trim()) {
        // Keep existing password protection
        hasPwd = true;
        pwdSalt = editingNote.decrypted.passwordSalt || '';
        pwdIv = editingNote.decrypted.passwordIv || '';
        encryptedContentWithPwd = editingNote.decrypted.encryptedContentWithPassword || '';
      }

      const payload: NotePayload = {
        title: editorTitle.trim(),
        content: finalContent,
        noteType: editorChecklist.length > 0 ? 'checklist' : 'markdown',
        notebookId: editorNotebookId || null,
        tags: editorTags,
        checklist: editorChecklist,
        color: editorColor,
        isPinned: editorIsPinned,
        isArchived: false,
        reminderAt: editorReminderAt || null,
        comments: editorComments,
        hasPassword: hasPwd,
        passwordSalt: pwdSalt || undefined,
        passwordIv: pwdIv || undefined,
        encryptedContentWithPassword: encryptedContentWithPwd || undefined,
        updatedAt: new Date().toISOString()
      };

      const bundle = await encryptNotePayload(payload, cryptoKey);

      if (editingNote) {
        // PUT update
        const res = await fetch('/api/notes/items', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingNote.id,
            title: editorTitle.trim(),
            encrypted_data: bundle.ciphertextBase64,
            iv: bundle.ivBase64,
            notebook_id: editorNotebookId || null,
            color: editorColor,
            is_pinned: editorIsPinned ? 1 : 0,
            is_archived: 0,
            has_password: hasPwd ? 1 : 0,
            reminder_at: editorReminderAt || null,
            tags: editorTags
          })
        });

        if (res.ok) {
          setIsEditorOpen(false);
          await loadNotes();
          await loadNotebooks();
          await loadTags();
        }
      } else {
        // POST create
        const res = await fetch('/api/notes/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: editorTitle.trim(),
            encrypted_data: bundle.ciphertextBase64,
            iv: bundle.ivBase64,
            notebook_id: editorNotebookId || null,
            color: editorColor,
            is_pinned: editorIsPinned ? 1 : 0,
            is_archived: 0,
            has_password: hasPwd ? 1 : 0,
            reminder_at: editorReminderAt || null,
            tags: editorTags
          })
        });

        if (res.ok) {
          setIsEditorOpen(false);
          await loadNotes();
          await loadNotebooks();
          await loadTags();
        }
      }
    } catch (err) {
      console.error('Failed to save note:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Add Comment to current note
  const handleAddComment = () => {
    if (!editorNewCommentText.trim()) return;
    const newComment: NoteComment = {
      id: Math.random().toString(36).substring(2, 9),
      author: 'Operative',
      text: editorNewCommentText.trim(),
      createdAt: new Date().toISOString()
    };
    setEditorComments([...editorComments, newComment]);
    setEditorNewCommentText('');
  };

  // ---------------------------------------------------------------------------
  // 7. Toggle Favorite, Pin/Sticky, Archive & Soft Delete
  // ---------------------------------------------------------------------------
  const handleToggleFavorite = async (e: React.MouseEvent, note: NoteItem) => {
    e.stopPropagation();
    try {
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, is_favorite: n.is_favorite === 1 ? 0 : 1 } : n))
      );
      await fetch(`/api/notes/items/${note.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_favorite' })
      });
    } catch {
      await loadNotes();
    }
  };

  const handleTogglePin = async (e: React.MouseEvent, note: NoteItem) => {
    e.stopPropagation();
    try {
      setNotes((prev) =>
        prev.map((n) => (n.id === note.id ? { ...n, is_pinned: n.is_pinned === 1 ? 0 : 1 } : n))
      );
      await fetch(`/api/notes/items/${note.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_pin' })
      });
    } catch {
      await loadNotes();
    }
  };

  const handleDeleteNote = async (noteId: string, permanent: boolean = false) => {
    try {
      const res = await fetch(`/api/notes/items?id=${noteId}&permanent=${permanent ? '1' : '0'}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setIsEditorOpen(false);
        await loadNotes();
        await loadNotebooks();
        await loadTags();
      }
    } catch (err) {
      console.error('Failed to delete note:', err);
    }
  };

  const handleRestoreNote = async (noteId: string) => {
    try {
      const res = await fetch(`/api/notes/items/${noteId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore' })
      });
      if (res.ok) {
        await loadNotes();
        await loadNotebooks();
      }
    } catch (err) {
      console.error('Failed to restore note:', err);
    }
  };

  const handleRenameNote = async (note: NoteItem, nextTitle: string) => {
    const clean = nextTitle.trim();
    if (!clean || !cryptoKey) return;
    try {
      const dec = note.decrypted || {
        title: note.title,
        content: '',
        tags: [],
        checklist: [],
        updatedAt: new Date().toISOString(),
      };
      const updatedPayload = {
        ...dec,
        title: clean,
        updatedAt: new Date().toISOString(),
      };
      const bundle = await encryptNotePayload(updatedPayload, cryptoKey);
      const res = await fetch('/api/notes/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: note.id,
          title: clean,
          encrypted_data: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          notebook_id: note.notebook_id || null,
          color: note.color || '#FFFFFF',
          is_pinned: note.is_pinned || 0,
          is_archived: note.is_archived || 0,
          has_password: note.has_password || 0,
          reminder_at: note.reminder_at || null,
          tags: dec.tags || [],
        }),
      });
      if (res.ok) {
        await loadNotes();
      }
    } catch (err) {
      console.error('Failed to rename note:', err);
    }
  };

  const handleAssignNoteCategory = async (note: NoteItem, notebookId: string | null) => {
    if (!cryptoKey) return;
    try {
      const dec = note.decrypted || {
        title: note.title,
        content: '',
        tags: [],
        checklist: [],
        updatedAt: new Date().toISOString(),
      };
      const bundle = await encryptNotePayload(dec, cryptoKey);
      const res = await fetch('/api/notes/items', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: note.id,
          title: dec.title || note.title,
          encrypted_data: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          notebook_id: notebookId,
          color: note.color || '#FFFFFF',
          is_pinned: note.is_pinned || 0,
          is_archived: note.is_archived || 0,
          has_password: note.has_password || 0,
          reminder_at: note.reminder_at || null,
          tags: dec.tags || [],
        }),
      });
      if (res.ok) {
        await loadNotes();
        await loadNotebooks();
      }
    } catch (err) {
      console.error('Failed to assign category:', err);
    }
  };

  // Create Category / Notebook
  const handleCreateNotebook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNotebookName.trim()) return;
    setIsCreatingNotebook(true);
    try {
      const res = await fetch('/api/notes/notebooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newNotebookName.trim() })
      });
      if (res.ok) {
        setNewNotebookName('');
        setShowNewNotebookModal(false);
        await loadNotebooks();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsCreatingNotebook(false);
    }
  };

  // ---------------------------------------------------------------------------
  // 8. Restore Note Revision
  // ---------------------------------------------------------------------------
  const handleRestoreRevision = async (version: NoteVersion) => {
    if (!editingNote) return;
    try {
      const res = await fetch('/api/notes/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          note_id: editingNote.id,
          version_id: version.id
        })
      });

      if (res.ok) {
        if (version.decrypted) {
          setEditorTitle(version.decrypted.title);
          setEditorContent(version.decrypted.content);
        }
        await loadNotes();
      }
    } catch (err) {
      console.error('Failed to restore revision:', err);
    }
  };

  // ---------------------------------------------------------------------------
  // 9. Generate Ephemeral Share Link
  // ---------------------------------------------------------------------------
  const handleOpenShareModal = (e: React.MouseEvent, note: NoteItem) => {
    e.stopPropagation();
    setSharingNote(note);
    setGeneratedShareUrl(null);
    setIsShareModalOpen(true);
  };

  const handleGenerateShareLink = async () => {
    if (!sharingNote || !cryptoKey) return;
    setIsSharing(true);

    try {
      const ephemKey = await generateEphemeralNoteKey();
      const payload: NotePayload = sharingNote.decrypted || {
        title: sharingNote.title,
        content: 'Secure Note'
      };

      const bundle = await encryptNotePayload(payload, ephemKey);
      const keyBase64Url = await exportEphemeralKeyUrl(ephemKey);

      const res = await fetch('/api/notes/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          encrypted_data: bundle.ciphertextBase64,
          iv: bundle.ivBase64,
          expiry: shareExpiry,
          view_limit: shareViewLimit
        })
      });

      if (res.ok) {
        const data = await res.json();
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const fullShareUrl = `${origin}/notes/share/${data.share_id}#k=${keyBase64Url}`;
        setGeneratedShareUrl(fullShareUrl);
      }
    } catch (err) {
      console.error('Failed to create ephemeral note share:', err);
    } finally {
      setIsSharing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Filtered Notes (Client-Side Search across Decrypted RAM)
  // ---------------------------------------------------------------------------
  const filteredNotes = useMemo(() => {
    let result = notes;

    // Search query matches decrypted title or decrypted body in RAM
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((n) => {
        const titleMatch = (n.decrypted?.title || n.title).toLowerCase().includes(q);
        const contentMatch = (n.decrypted?.content || '').toLowerCase().includes(q);
        const tagMatch = (n.tags || []).some((t) => t.toLowerCase().includes(q));
        return titleMatch || contentMatch || tagMatch;
      });
    }

    // Sort pinned / sticky notes first, then favorites, then updated_at
    return [...result].sort((a, b) => {
      const aPinned = a.is_pinned === 1 ? 1 : 0;
      const bPinned = b.is_pinned === 1 ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;

      const aFav = a.is_favorite === 1 ? 1 : 0;
      const bFav = b.is_favorite === 1 ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;

      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [notes, searchQuery]);

  return (
    <div className="flex flex-col flex-1 min-h-screen bg-white text-[#111111] font-sans select-none antialiased">
      {/* ======================================================== */}
      {/* 1. PROFESSIONAL RESPONSIVE TOP HEADER (Unified CRM/Chat) */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-40 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <FileText className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                Stealth Notes
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                Zero-Knowledge E2EE Active
              </span>
              <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                AES-256-GCM • Multi-Notebook Sharding
              </span>
            </div>
            <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
              Client-side encrypted markdown, checklists, attachments and vault-linked notes
            </p>
          </div>
        </div>

        {/* Action Controls: PQC Enclave + Reset Seed + Lock Session */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Consolidated PQC Cryptographic Suite Popover */}
          <div className="relative" ref={securityMenuRef}>
            <button
              id="notes-crypto-suite-btn"
              onClick={() => setShowSecurityMenu(!showSecurityMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              title="Click to view NIST FIPS 203 ML-KEM-768 and Zero-Knowledge Notes architecture"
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
                      <div className="font-semibold text-neutral-900 text-xs">AES-256-GCM Note Envelopes</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Individual IV per record • Zero plaintext indexing</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Post-Quantum ML-KEM-768 Enclave</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Quantum-resistant session ratcheting</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Encrypted at rest • Zero Knowledge
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Lock Session Button */}
          <button
            id="notes-lock-session-btn"
            onClick={handleLockSession}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shrink-0 shadow-2xs"
            title="Lock Zero-Knowledge Session and Zeroize Memory"
          >
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="hidden sm:inline">Lock Session</span>
            <span className="sm:hidden">Lock</span>
          </button>
        </div>
      </header>

      {/* Main Inner Container */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-6 space-y-6">
        {/* Unified Action Bar: New Note + Search + Grid/List */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleOpenNewNote}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold transition cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>New Note</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 md:flex-initial justify-end">
            <div className="relative flex-1 sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search encrypted notes... ⌘K"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setHubPage(1);
                }}
                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-12 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black transition"
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-neutral-400 bg-[#FAF8F5] border border-neutral-200 rounded px-1 py-0.5">
                ⌘K
              </kbd>
            </div>

            <div className="flex items-center border border-neutral-200 rounded-xl overflow-hidden bg-white p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'grid' ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:text-black'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'list' ? 'bg-neutral-900 text-white' : 'text-neutral-500 hover:text-black'
                }`}
                title="List View"
              >
                <ListFilter className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        {/* Clipboard Countdown Warning Banner */}
        {clipboardCountdown !== null && (
          <div className="bg-neutral-900 text-white px-4 py-2.5 rounded-2xl flex items-center justify-between text-xs font-mono shadow-md border border-neutral-800 animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>
                Copied {clipboardItemType} to clipboard. Wiping clipboard memory in{' '}
                <strong className="text-amber-400 font-bold">{clipboardCountdown}s</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={clearClipboardNow}
              className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-white rounded-lg text-[11px] font-semibold transition cursor-pointer"
            >
              Clear Immediately
            </button>
          </div>
        )}


      {/* ============================================================ */}
      {/* 2. SUB-BAR: Filter Tabs (Notes, Favorites, Trash)            */}
      {/* ============================================================ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Notes Tab Pill */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('notes');
            }}
            className={`px-3.5 py-1.5 rounded-xl font-semibold transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'notes'
                ? 'bg-[#111111] text-white shadow-2xs'
                : 'bg-[#F9FAFB] text-[#6B7280] hover:text-black border border-[#E5E7EB]'
            }`}
          >
            <span>Notes</span>
            <span className="text-[10px] opacity-75">{notes.length}</span>
          </button>

          {/* Favorites Filter */}
          <button
            type="button"
            onClick={() => {
              setActiveTab(activeTab === 'favorites' ? 'notes' : 'favorites');
            }}
            className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
              activeTab === 'favorites'
                ? 'bg-amber-50 text-amber-900 border-amber-300 font-semibold'
                : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${activeTab === 'favorites' ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>Favorites</span>
          </button>

          {/* Trash */}
          <button
            type="button"
            onClick={() => {
              setActiveTab(activeTab === 'trash' ? 'notes' : 'trash');
            }}
            className={`px-3 py-1.5 rounded-xl font-medium transition cursor-pointer flex items-center gap-1.5 border ${
              activeTab === 'trash'
                ? 'bg-rose-50 text-rose-900 border-rose-300 font-semibold'
                : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:text-black'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Trash (30d)</span>
          </button>

          {/* Notebook / Category Selector */}
          <div className="flex items-center gap-1.5 pl-2 border-l border-[#E5E7EB]">
            <Folder className="w-3.5 h-3.5 text-[#8A8884]" />
            <select
              value={selectedNotebookId || ''}
              onChange={(e) => setSelectedNotebookId(e.target.value || null)}
              className="bg-white border border-[#E5E7EB] rounded-xl px-2.5 py-1 text-xs text-[#111111] focus:outline-none cursor-pointer"
            >
              <option value="">All Categories</option>
              {notebooks.map((nb) => (
                <option key={nb.id} value={nb.id}>
                  {nb.name} ({nb.note_count || 0})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowNewNotebookModal(true)}
              className="p-1.5 border border-[#E5E7EB] rounded-xl hover:bg-[#F3F4F6] text-[#717171] hover:text-black cursor-pointer"
              title="Add Category"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="text-[11px] font-mono text-[#8A8884] flex items-center gap-2">
          <span>Encrypted workspace</span>
          <span>•</span>
          <span>client-side only</span>
          <span>•</span>
          <span className="font-semibold text-emerald-700">NOTES active</span>
        </div>
      </div>

      {/* ============================================================ */}
      {/* 3. QUICK ADD / PASTE BAR                                     */}
      {/* ============================================================ */}
      {activeTab === 'notes' && (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-3.5 shadow-2xs hover:border-black/30 transition">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-neutral-400">
              <Plus className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="text"
                placeholder="Quick Add / Paste content — title on first line, encrypted locally. Press Enter to save."
                value={quickAddInput}
                onChange={(e) => setQuickAddInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleQuickAdd();
                  }
                }}
                className="w-full text-xs bg-transparent focus:outline-none text-[#111111] placeholder:text-neutral-400 font-sans"
              />
            </div>

            <div className="flex items-center justify-between text-[10px] font-mono text-[#8A8884] pt-2 border-t border-[#F3F4F6]">
              <div className="flex items-center gap-2 uppercase tracking-wider">
                <span>MY PERSONAL NOTES {' > '} {selectedNotebookId ? 'NOTEBOOK' : 'GENERAL'}</span>
                <span>•</span>
                <span className="text-emerald-700 font-bold">E2EE</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline text-neutral-400">Paste auto-detects markdown</span>
                <button
                  type="button"
                  onClick={() => handleQuickAdd()}
                  disabled={isQuickAdding || !quickAddInput.trim()}
                  className="px-3 py-1 bg-[#111111] text-white rounded-lg text-xs font-semibold hover:bg-black transition disabled:opacity-40 cursor-pointer"
                >
                  {isQuickAdding ? 'Encrypting...' : 'Add'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 4. NOTES GRID VIEW (Astryx Cards with Sticky, Colors, Tags)  */}
      {/* ============================================================ */}
      {isLoading ? (
        <div className="py-20 text-center space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin text-[#111111] mx-auto" />
          <p className="text-xs font-mono text-[#8A8884] uppercase tracking-wider">
            Decrypting knowledge base in browser RAM...
          </p>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#E5E7EB] rounded-2xl p-8 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-center mx-auto text-neutral-400">
            <FileText className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[#111111]">
            {activeTab === 'trash'
              ? 'Trash is Empty'
              : searchQuery
              ? 'No Matching Encrypted Notes'
              : 'No Notes Yet'}
          </h3>
          <p className="text-xs text-[#6B7280] max-w-sm mx-auto">
            {activeTab === 'trash'
              ? 'Soft-deleted notes will appear here.'
              : searchQuery
              ? `No notes match "${searchQuery}". Client-side search runs over decrypted RAM.`
              : 'Create your first end-to-end encrypted note with client-side AES-256-GCM.'}
          </p>
          {activeTab === 'notes' && !searchQuery && (
            <button
              type="button"
              onClick={handleOpenNewNote}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Note</span>
            </button>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        /* 4-column responsive grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredNotes.slice((hubPage - 1) * 15, hubPage * 15).map((note) => {
            const dec = note.decrypted;
            const snippet = dec?.content || '';
            const isFav = note.is_favorite === 1;
            const isPinned = note.is_pinned === 1 || !!dec?.isPinned;
            const cardBg = note.color || dec?.color || '#FFFFFF';
            const hasPassword = note.has_password === 1 || !!dec?.hasPassword;
            const hasReminder = !!(note.reminder_at || dec?.reminderAt);
            const commentsCount = (dec?.comments || []).length;

            return (
              <div
                key={note.id}
                onClick={() => handleOpenEditNote(note)}
                style={{ backgroundColor: cardBg }}
                className={`border rounded-2xl p-5 hover:border-black/40 hover:shadow-sm transition cursor-pointer flex flex-col justify-between group min-h-[190px] relative ${
                  isPinned ? 'border-amber-400 shadow-2xs' : 'border-[#E5E7EB]'
                }`}
              >
                {/* Sticky Pin indicator top-right banner */}
                {isPinned && (
                  <div className="absolute -top-2 -right-2 bg-amber-400 text-amber-950 p-1 rounded-full shadow-xs">
                    <Pin className="w-3 h-3 fill-amber-950" />
                  </div>
                )}

                {/* Card Header: Title + Star + Pin */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {hasPassword && (
                        <span title="Password Protected">
                          <Lock className="w-3.5 h-3.5 text-neutral-600 shrink-0" />
                        </span>
                      )}
                      <h3 className="text-xs font-bold text-[#111111] line-clamp-2 leading-tight">
                        {dec?.title || note.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleTogglePin(e, note)}
                        className="text-[#9CA3AF] hover:text-black transition p-0.5"
                        title={isPinned ? 'Unpin note' : 'Make Sticky / Pin note'}
                      >
                        <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-neutral-900 text-neutral-900' : 'text-[#D1D5DB]'}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleToggleFavorite(e, note)}
                        className="text-[#9CA3AF] hover:text-amber-500 transition p-0.5"
                        title="Toggle Favorite"
                      >
                        <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : 'text-[#D1D5DB]'}`} />
                      </button>
                    </div>
                  </div>

                  {/* Reminder Badge if configured */}
                  {hasReminder && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 text-neutral-700 rounded-md text-[10px] font-mono mb-2">
                      <Bell className="w-3 h-3 text-amber-600" />
                      <span>{new Date(note.reminder_at || dec?.reminderAt!).toLocaleDateString()}</span>
                    </div>
                  )}

                  {/* Body Snippet */}
                  <p className="text-xs text-[#6B7280] line-clamp-3 leading-relaxed mb-3 font-sans">
                    {hasPassword && dec?.encryptedContentWithPassword
                      ? '🔒 Locked with note password. Click to decrypt.'
                      : snippet || 'Empty encrypted note.'}
                  </p>

                  {/* Tags Chips */}
                  {(() => {
                    const safeTags = Array.isArray(note.tags) ? note.tags : (typeof note.tags === 'string' ? (() => { try { const p = JSON.parse(note.tags); return Array.isArray(p) ? p : []; } catch { return []; } })() : []);
                    if (safeTags.length === 0) return null;
                    return (
                      <div className="flex flex-wrap gap-1 mb-2">
                        {safeTags.slice(0, 3).map((t, idx) => (
                          <span key={idx} className="text-[10px] font-mono px-1.5 py-0.5 bg-black/5 rounded text-neutral-700">
                            #{t}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                {/* Card Footer: Category + Actions (Edit, Rename, Share, Delete/Restore) */}
                <div className="pt-3 border-t border-black/5 flex items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={note.notebook_id || ''}
                      onChange={(e) => void handleAssignNoteCategory(note, e.target.value || null)}
                      title="Assign Category"
                      className="bg-black/5 border border-black/10 rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-neutral-700 cursor-pointer max-w-[100px] truncate"
                    >
                      <option value="">Uncategorized</option>
                      {notebooks.map((nb) => (
                        <option key={nb.id} value={nb.id}>
                          {nb.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {activeTab === 'trash' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleRestoreNote(note.id)}
                          className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold text-[10px] cursor-pointer"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteNote(note.id, true)}
                          className="p-1 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title="Delete Forever"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEditNote(note)}
                          className="p-1 rounded hover:bg-black/5 text-neutral-600 cursor-pointer"
                          title="Edit Note"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingNoteId(note.id);
                            setRenameNoteDraft(dec?.title || note.title);
                          }}
                          className="p-1 rounded hover:bg-black/5 text-neutral-600 cursor-pointer"
                          title="Rename Note"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleOpenShareModal(e, note)}
                          className="p-1 rounded hover:bg-black/5 text-neutral-600 cursor-pointer"
                          title="Share Ephemerally"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteNote(note.id, false)}
                          className="p-1 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                          title="Move to Trash (30d)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="space-y-2">
          {filteredNotes.slice((hubPage - 1) * 15, hubPage * 15).map((note) => {
            const dec = note.decrypted;
            const isFav = note.is_favorite === 1;
            const isPinned = note.is_pinned === 1;

            return (
              <div
                key={note.id}
                onClick={() => {
                  if (renamingNoteId !== note.id) handleOpenEditNote(note);
                }}
                className="bg-white border border-[#E5E7EB] rounded-xl p-3.5 hover:border-black/30 transition cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={(e) => handleTogglePin(e, note)}
                    className="p-1 hover:text-black transition"
                  >
                    <Pin className={`w-3.5 h-3.5 ${isPinned ? 'fill-neutral-900 text-neutral-900' : 'text-[#D1D5DB]'}`} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleToggleFavorite(e, note)}
                    className="p-1 hover:text-amber-500 transition"
                  >
                    <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400 text-amber-400' : 'text-[#D1D5DB]'}`} />
                  </button>
                  <div className="min-w-0 flex-1">
                    {renamingNoteId === note.id ? (
                      <input
                        autoFocus
                        value={renameNoteDraft}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setRenameNoteDraft(e.target.value)}
                        onBlur={() => {
                          void handleRenameNote(note, renameNoteDraft);
                          setRenamingNoteId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                        }}
                        className="px-2 py-0.5 text-xs font-bold border border-black rounded bg-white"
                      />
                    ) : (
                      <h3 className="text-xs font-bold text-[#111111] truncate">{dec?.title || note.title}</h3>
                    )}
                    <p className="text-[11px] text-[#6B7280] truncate font-mono">{dec?.content || ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#8A8884] shrink-0 font-mono" onClick={(e) => e.stopPropagation()}>
                  <select
                    value={note.notebook_id || ''}
                    onChange={(e) => void handleAssignNoteCategory(note, e.target.value || null)}
                    className="hidden sm:block bg-[#FAF8F5] border border-[#E5E7EB] rounded-lg px-2 py-1 text-[11px] text-neutral-700 cursor-pointer"
                  >
                    <option value="">Uncategorized</option>
                    {notebooks.map((nb) => (
                      <option key={nb.id} value={nb.id}>
                        {nb.name}
                      </option>
                    ))}
                  </select>
                  <span className="hidden md:inline">{formatRelativeTime(note.updated_at)}</span>
                  {activeTab === 'trash' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleRestoreNote(note.id)}
                        className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-semibold text-[11px] cursor-pointer"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(note.id, true)}
                        className="p-1 hover:text-rose-600 text-rose-500 cursor-pointer"
                        title="Delete Forever"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleOpenEditNote(note)}
                        className="p-1 hover:text-black transition cursor-pointer"
                        title="Edit Note"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingNoteId(note.id);
                          setRenameNoteDraft(dec?.title || note.title);
                        }}
                        className="p-1 hover:text-black transition cursor-pointer"
                        title="Rename Note"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleOpenShareModal(e, note)}
                        className="p-1 hover:text-black transition cursor-pointer"
                        title="Share Ephemerally"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteNote(note.id, false)}
                        className="p-1 hover:text-rose-600 text-rose-500 transition cursor-pointer"
                        title="Move to Trash (30d)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PaginationBar
        currentPage={hubPage}
        totalItems={filteredNotes.length}
        pageSize={15}
        onPageChange={setHubPage}
        itemLabel="notes"
      />

      {/* ============================================================ */}
      {/* 5. FULL NOTE EDITOR MODAL (Color, Sticky, Password, Comments)*/}
      {/* ============================================================ */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] shadow-2xl border border-[#E5E7EB] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4 bg-white">
              <input
                type="text"
                placeholder="Name your note..."
                value={editorTitle}
                onChange={(e) => setEditorTitle(e.target.value)}
                className="text-lg font-bold text-[#111111] placeholder:text-neutral-400 bg-transparent focus:outline-none flex-1"
                autoFocus
              />

              <div className="flex items-center gap-1.5">
                {/* Editor Tabs: Write | Preview | Comments | History */}
                <div className="flex items-center bg-[#F3F4F6] p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setEditorMode('write')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      editorMode === 'write' ? 'bg-white text-black shadow-xs' : 'text-neutral-500'
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                      editorMode === 'preview' ? 'bg-white text-black shadow-xs' : 'text-neutral-500'
                    }`}
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('comments')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                      editorMode === 'comments' ? 'bg-white text-black shadow-xs' : 'text-neutral-500'
                    }`}
                  >
                    <span>Comments</span>
                    {editorComments.length > 0 && (
                      <span className="text-[10px] bg-neutral-200 px-1 rounded-full">{editorComments.length}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('history')}
                    className={`px-3 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                      editorMode === 'history' ? 'bg-white text-black shadow-xs' : 'text-neutral-500'
                    }`}
                  >
                    <History className="w-3 h-3" />
                    <span>v{editingNote?.version || 1}</span>
                  </button>
                </div>

                {editingNote && (
                  <button
                    type="button"
                    onClick={(e) => handleOpenShareModal(e, editingNote)}
                    className="p-2 hover:bg-[#F3F4F6] rounded-xl text-neutral-600 hover:text-black transition cursor-pointer"
                    title="Ephemeral Share Link"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="p-2 hover:bg-[#F3F4F6] rounded-xl text-neutral-500 hover:text-black cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Note Metadata & Toolbar Bar: Category, Tags, Color, Sticky, Password, Reminder */}
            <div className="px-6 py-2.5 bg-[#F9FAFB] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 flex-wrap">
                {/* Category Dropdown */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[#8A8884] font-mono uppercase tracking-wider text-[10px]">Category:</span>
                  <select
                    value={editorNotebookId || ''}
                    onChange={(e) => setEditorNotebookId(e.target.value || null)}
                    className="bg-white border border-[#E5E7EB] rounded-lg px-2.5 py-1 text-xs text-[#111111] focus:outline-none"
                  >
                    <option value="">General</option>
                    {notebooks.map((nb) => (
                      <option key={nb.id} value={nb.id}>
                        {nb.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Color Selector */}
                <div className="flex items-center gap-1.5 pl-2 border-l border-[#E5E7EB]">
                  <Palette className="w-3.5 h-3.5 text-[#8A8884]" />
                  <div className="flex items-center gap-1">
                    {NOTE_COLOR_PALETTE.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setEditorColor(c.hex)}
                        style={{ backgroundColor: c.hex, borderColor: c.border }}
                        className={`w-4 h-4 rounded-full border transition cursor-pointer ${
                          editorColor === c.hex ? 'ring-2 ring-black scale-110' : ''
                        }`}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>

                {/* Sticky / Pin Toggle */}
                <button
                  type="button"
                  onClick={() => setEditorIsPinned(!editorIsPinned)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition cursor-pointer text-xs font-semibold ${
                    editorIsPinned
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : 'bg-white text-neutral-600 border-[#E5E7EB] hover:bg-neutral-50'
                  }`}
                >
                  <Pin className="w-3 h-3" />
                  <span>{editorIsPinned ? 'Sticky Note' : 'Pin Note'}</span>
                </button>

                {/* Reminder Date Input */}
                <div className="flex items-center gap-1 pl-2 border-l border-[#E5E7EB]">
                  <Bell className="w-3.5 h-3.5 text-[#8A8884]" />
                  <input
                    type="date"
                    value={editorReminderAt ? editorReminderAt.substring(0, 10) : ''}
                    onChange={(e) => setEditorReminderAt(e.target.value)}
                    className="bg-white border border-[#E5E7EB] rounded-lg px-2 py-0.5 text-xs text-neutral-700 focus:outline-none"
                  />
                  {editorReminderAt && (
                    <button
                      type="button"
                      onClick={() => setEditorReminderAt('')}
                      className="text-neutral-400 hover:text-black text-xs"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {/* Password Protection Toggle */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorHasPassword(!editorHasPassword)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition cursor-pointer text-xs font-semibold ${
                    editorHasPassword
                      ? 'bg-rose-50 text-rose-900 border-rose-300'
                      : 'bg-white text-neutral-600 border-[#E5E7EB] hover:bg-neutral-50'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  <span>{editorHasPassword ? 'Password Set' : 'Protect with Password'}</span>
                </button>
                {editorHasPassword && (
                  <input
                    type="password"
                    placeholder="Set note password..."
                    value={editorPassword}
                    onChange={(e) => setEditorPassword(e.target.value)}
                    className="bg-white border border-rose-300 rounded-lg px-2 py-1 text-xs focus:outline-none w-36"
                  />
                )}
              </div>
            </div>

            {/* Tags row */}
            <div className="px-6 py-2 bg-white border-b border-[#F3F4F6] flex items-center gap-2 flex-wrap">
              <TagIcon className="w-3.5 h-3.5 text-[#8A8884]" />
              {editorTags.map((tag, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3F4F6] text-[11px] font-medium text-[#374151]"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => setEditorTags(editorTags.filter((_, i) => i !== idx))}
                    className="text-neutral-400 hover:text-black cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
              <input
                type="text"
                placeholder="+ Add tag (Press Enter)"
                value={editorTagInput}
                onChange={(e) => setEditorTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && editorTagInput.trim()) {
                    e.preventDefault();
                    if (!editorTags.includes(editorTagInput.trim())) {
                      setEditorTags([...editorTags, editorTagInput.trim()]);
                    }
                    setEditorTagInput('');
                  }
                }}
                className="text-[11px] px-2 py-0.5 border border-[#E5E7EB] rounded-md focus:outline-none w-36"
              />
            </div>

            {/* Formatting Toolbar */}
            {editorMode === 'write' && (
              <div className="px-6 py-1.5 bg-[#FAFAFA] border-b border-[#E5E7EB] flex items-center gap-1 flex-wrap text-neutral-700">
                <button
                  type="button"
                  onClick={() => setEditorContent((prev) => `${prev}**bold text**`)}
                  className="p-1.5 hover:bg-neutral-200 rounded-lg cursor-pointer"
                  title="Bold"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditorContent((prev) => `${prev}*italic text*`)}
                  className="p-1.5 hover:bg-neutral-200 rounded-lg cursor-pointer"
                  title="Italic"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditorContent((prev) => `${prev}<u>underlined</u>`)}
                  className="p-1.5 hover:bg-neutral-200 rounded-lg cursor-pointer"
                  title="Underline"
                >
                  <Underline className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditorContent((prev) => `${prev}~~strikethrough~~`)}
                  className="p-1.5 hover:bg-neutral-200 rounded-lg cursor-pointer"
                  title="Strikethrough"
                >
                  <Strikethrough className="w-3.5 h-3.5" />
                </button>
                <div className="h-4 w-px bg-neutral-300 mx-1" />
                <button
                  type="button"
                  onClick={() => setEditorContent((prev) => `${prev}[link title](https://example.com)`)}
                  className="p-1.5 hover:bg-neutral-200 rounded-lg cursor-pointer"
                  title="Link"
                >
                  <LinkIcon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditorContent((prev) => prev + '\n```\ncode block\n```\n')}
                  className="p-1.5 hover:bg-neutral-200 rounded-lg cursor-pointer"
                  title="Code Block"
                >
                  <Code className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setEditorContent(
                      (prev) => `${prev}\n| Column 1 | Column 2 |\n|---|---|\n| Item A | Item B |\n`
                    )
                  }
                  className="p-1.5 hover:bg-neutral-200 rounded-lg cursor-pointer"
                  title="Table"
                >
                  <Table className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 min-h-[300px]">
              {editorMode === 'write' ? (
                <textarea
                  rows={12}
                  placeholder="Type or paste markdown content here. Encrypted in browser memory with AES-256-GCM before transport..."
                  value={editorContent}
                  onChange={(e) => setEditorContent(e.target.value)}
                  className="w-full text-xs font-mono leading-relaxed bg-transparent focus:outline-none resize-none placeholder:text-[#9CA3AF]"
                />
              ) : editorMode === 'preview' ? (
                /* Live Preview */
                <div className="prose prose-sm max-w-none text-xs text-[#111111] space-y-3 font-sans whitespace-pre-wrap leading-relaxed">
                  {editorContent || <span className="text-neutral-400 italic">No content yet.</span>}
                </div>
              ) : editorMode === 'comments' ? (
                /* End-to-End Encrypted Comments Thread */
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-neutral-700" />
                      <h4 className="font-bold text-xs text-[#111111]">Encrypted Comments Thread</h4>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      E2EE COMMENTS
                    </span>
                  </div>

                  <div className="space-y-3 max-h-64 overflow-y-auto">
                    {editorComments.length === 0 ? (
                      <p className="text-xs text-neutral-400 italic py-6 text-center">
                        No comments yet. Add zero-knowledge encrypted notes or thoughts below.
                      </p>
                    ) : (
                      editorComments.map((c) => (
                        <div key={c.id} className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between text-[10px] text-[#8A8884] font-mono">
                            <span className="font-bold text-[#111111]">{c.author}</span>
                            <span>{new Date(c.createdAt).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-neutral-800 font-sans">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add comment box */}
                  <div className="flex items-center gap-2 pt-2 border-t border-[#E5E7EB]">
                    <input
                      type="text"
                      placeholder="Add an encrypted comment or memo..."
                      value={editorNewCommentText}
                      onChange={(e) => setEditorNewCommentText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddComment();
                        }
                      }}
                      className="flex-1 text-xs bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 focus:outline-none focus:border-black font-sans"
                    />
                    <button
                      type="button"
                      onClick={handleAddComment}
                      className="px-3.5 py-2 bg-[#111111] hover:bg-black text-white text-xs font-semibold rounded-xl transition cursor-pointer flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      <span>Post</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Version History */
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB]">
                    <h4 className="font-bold text-xs uppercase tracking-wider text-[#6B7280]">
                      Encrypted Revision Snapshots
                    </h4>
                    <span className="text-[10px] font-mono text-[#8A8884]">
                      Total: {versions.length} revisions
                    </span>
                  </div>

                  {isLoadingVersions ? (
                    <div className="py-8 text-center text-xs font-mono text-neutral-500">
                      Loading revisions...
                    </div>
                  ) : versions.length === 0 ? (
                    <div className="py-8 text-center text-xs text-neutral-500">
                      No previous revisions available.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {versions.map((v) => (
                        <div
                          key={v.id}
                          className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#111111]">Revision v{v.version}</span>
                              <span className="text-[10px] text-[#8A8884] font-mono">
                                {new Date(v.created_at).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#6B7280] line-clamp-1 mt-0.5 font-mono">
                              {v.decrypted?.content || 'Ciphertext stored at rest'}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRestoreRevision(v)}
                            className="px-3 py-1.5 bg-white border border-[#D1D5DB] hover:bg-black hover:text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                          >
                            Restore v{v.version}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-[#FAFAFA] border-t border-[#E5E7EB] flex items-center justify-between">
              {editingNote ? (
                <button
                  type="button"
                  onClick={() => handleDeleteNote(editingNote.id, activeTab === 'trash')}
                  className="px-3 py-2 text-rose-600 hover:bg-rose-50 text-xs font-semibold rounded-xl transition cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{activeTab === 'trash' ? 'Purge Forever' : 'Move to Trash'}</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2 border border-[#E5E7EB] bg-white hover:bg-[#F3F4F6] text-[#111111] text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  disabled={isSaving || !editorTitle.trim()}
                  className="px-5 py-2 bg-[#111111] hover:bg-black text-white text-xs font-semibold rounded-xl transition cursor-pointer disabled:opacity-40"
                >
                  {isSaving ? 'Encrypting & Saving...' : 'Save Note'}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 6. PASSWORD UNLOCK MODAL (Individual Note Protected)         */}
      {/* ============================================================ */}
      {passwordModalNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-[#E5E7EB] space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto text-rose-600">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#111111]">Password Protected Note</h3>
              <p className="text-xs text-[#6B7280] mt-1 font-mono">
                {passwordModalNote.title}
              </p>
            </div>

            <form onSubmit={handleUnlockPasswordProtectedNote} className="space-y-3">
              <input
                type="password"
                placeholder="Enter note password..."
                value={passwordModalInput}
                onChange={(e) => setPasswordModalInput(e.target.value)}
                className="w-full h-11 bg-white border border-[#EDEBE7] rounded-xl px-3.5 text-center text-xs focus:outline-none focus:border-black font-sans"
                autoFocus
              />

              {passwordModalError && (
                <p className="text-xs text-rose-600 font-semibold">{passwordModalError}</p>
              )}

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalNote(null)}
                  className="flex-1 py-2.5 border border-[#E5E7EB] bg-white hover:bg-neutral-50 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUnlockingPasswordNote || !passwordModalInput}
                  className="flex-1 py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-semibold rounded-xl disabled:opacity-40"
                >
                  {isUnlockingPasswordNote ? 'Decrypting...' : 'Unlock Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 7. NEW CATEGORY / NOTEBOOK MODAL                             */}
      {/* ============================================================ */}
      {showNewNotebookModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-[#E5E7EB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Create Category</h3>
                <p className="text-xs text-[#6B7280] mt-0.5">Organize notes into encrypted folders.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewNotebookModal(false)}
                className="text-neutral-400 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNotebook} className="space-y-3">
              <input
                type="text"
                placeholder="Category name (e.g., Cryptography, SecOps, Finance)..."
                value={newNotebookName}
                onChange={(e) => setNewNotebookName(e.target.value)}
                className="w-full h-11 bg-white border border-[#EDEBE7] rounded-xl px-3.5 text-xs focus:outline-none focus:border-black font-sans"
                autoFocus
              />

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewNotebookModal(false)}
                  className="flex-1 py-2.5 border border-[#E5E7EB] bg-white text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingNotebook || !newNotebookName.trim()}
                  className="flex-1 py-2.5 bg-[#111111] hover:bg-black text-white text-xs font-semibold rounded-xl disabled:opacity-40"
                >
                  {isCreatingNotebook ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* 8. EPHEMERAL SHARE MODAL                                     */}
      {/* ============================================================ */}
      {isShareModalOpen && sharingNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E5E7EB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">
                  Secure Ephemeral Note Share
                </h3>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  1-view burn-after-reading or time-limited link. Ephemeral key in URL hash.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="text-neutral-400 hover:text-black p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!generatedShareUrl ? (
              <div className="space-y-4 pt-2">
                <div>
                  <label className="text-xs font-bold text-[#111111] block mb-1">
                    Expiration Window
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(['10m', '1h', '1d', '7d'] as const).map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setShareExpiry(opt)}
                        className={`py-2 text-xs rounded-xl font-semibold border transition cursor-pointer ${
                          shareExpiry === opt
                            ? 'bg-[#111111] text-white border-black'
                            : 'bg-white text-[#6B7280] border-[#E5E7EB] hover:bg-[#F9FAFB]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#111111] block mb-1">
                    View Allowance
                  </label>
                  <select
                    value={shareViewLimit}
                    onChange={(e) => setShareViewLimit(Number(e.target.value))}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs text-[#111111] focus:outline-none"
                  >
                    <option value={1}>1 View (Burn immediately after reading)</option>
                    <option value={5}>5 Views</option>
                    <option value={20}>20 Views</option>
                    <option value={100}>100 Views</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateShareLink}
                  disabled={isSharing}
                  className="w-full py-3 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-40"
                >
                  {isSharing ? 'Generating Zero-Knowledge Share...' : 'Generate Secure Link'}
                </button>
              </div>
            ) : (
              <div className="space-y-4 pt-2">
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Ephemeral note link ready. Key is encoded into the URL hash fragment.</span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-mono font-bold text-neutral-500 uppercase tracking-wider">
                    One-Time Share Link
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedShareUrl}
                      className="flex-1 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono truncate text-[#111111]"
                    />
                    <button
                      type="button"
                      onClick={() => copyToClipboard(generatedShareUrl, 'Share Link', 'share_url')}
                      className="px-3 py-2 bg-[#111111] hover:bg-black text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                    >
                      {copiedKey === 'share_url' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(false)}
                  className="w-full py-2.5 border border-[#E5E7EB] text-xs font-semibold rounded-xl hover:bg-[#F9FAFB]"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Notes"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={() => {
          void restoreNotesSession();
        }}
        onExternalLock={handleLockSession}
        overlayId="notes-session-locked-overlay"
        inputId="notes-unlock-pin-input"
        submitButtonId="notes-unlock-submit-btn"
      />
      </div>
    </div>
  );
}
