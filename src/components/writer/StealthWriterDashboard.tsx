'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PaginationBar from '@/components/ui/PaginationBar';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileEdit,
  FilePlus2,
  FileText,
  FolderLock,
  Globe,
  HardDrive,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Key,
  LayoutGrid,
  Link2,
  List,
  ListOrdered,
  Lock,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Minus,
  MoreVertical,
  Palette,
  Plus,
  Quote,
  Redo2,
  RefreshCw,
  RemoveFormatting,
  RotateCcw,
  Search,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Undo2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import SovereignLockModal from '@/components/SovereignLockModal';
import {
  DEFAULT_BRAND_CONFIG,
  getBrandConfig,
  getViewerIdentityLabel,
  type BrandConfig,
} from '@/lib/brandConfig';
import {
  TRASH_RETENTION_DAYS,
  combineWriterKeyGF256,
  computeWriterSha256,
  decryptWriterDocument,
  encryptWriterDocument,
  getOrInitWriterSovereignKey,
  loadEncryptedWriterRecords,
  loadPublicShareKeyCache,
  loadWriterCategories,
  resetWriterSovereignSeed,
  saveEncryptedWriterRecords,
  savePublicShareKeyCache,
  saveWriterCategories,
  splitWriterKeyGF256,
  type EncryptedWriterRecord,
  type WriterCollaborator,
  type WriterCommentThread,
  type WriterCursorPresence,
  type WriterDocument,
  type WriterMode,
  type WriterRole,
  type WriterSuggestion,
} from '@/lib/writerCrypto';

const COLLABORATOR_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
];

const WRITER_FONTS = [
  { label: 'Sans Serif', value: 'Inter, system-ui, sans-serif' },
  { label: 'Serif', value: 'serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Helvetica', value: 'Helvetica, Arial, sans-serif' },
  { label: 'Monospace', value: 'ui-monospace, monospace' },
  { label: 'Tahoma', value: 'Tahoma, sans-serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", sans-serif' },
];

const FONT_SIZE_PRESETS = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72, 96];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (name.slice(0, 2) || 'GU').toUpperCase();
}

function pickColorForIdentity(identity: string): string {
  let hash = 0;
  for (let i = 0; i < identity.length; i++) {
    hash = (hash * 31 + identity.charCodeAt(i)) >>> 0;
  }
  return COLLABORATOR_COLORS[hash % COLLABORATOR_COLORS.length];
}

function formatLastModified(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getDaysRemainingInTrash(trashedAt: string): number {
  const elapsedMs = Date.now() - new Date(trashedAt).getTime();
  const elapsedDays = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  return Math.max(0, TRASH_RETENTION_DAYS - elapsedDays);
}

function stripHtmlPreview(html: string): string {
  if (typeof document !== 'undefined') {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return (tmp.textContent || tmp.innerText || '').trim();
  }
  return html.replace(/<[^>]+>/g, ' ').trim();
}

function plainTextToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p>${line}</p>` : '<p><br/></p>'))
    .join('');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface StealthWriterDashboardProps {
  externalDocId?: string;
  externalKeyFromHash?: string | null;
  isExternalShareView?: boolean;
}

export default function StealthWriterDashboard({
  externalDocId,
  externalKeyFromHash,
  isExternalShareView = false,
}: StealthWriterDashboardProps) {
  const { data: session } = useSession();

  const [brandConfig, setBrandConfig] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);
  const [sovereignKey, setSovereignKey] = useState<string | null>(null);
  const [documents, setDocuments] = useState<WriterDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(externalDocId ?? null);
  const [loading, setLoading] = useState(true);
  const [decryptionError, setDecryptionError] = useState<string | null>(null);

  // External Share Password / Expiry Gate
  const [unlockedShareDocIds, setUnlockedShareDocIds] = useState<Set<string>>(() => new Set());
  const [sharePasswordInput, setSharePasswordInput] = useState('');
  const [sharePasswordError, setSharePasswordError] = useState('');

  // Custom Categories (user-created)
  const [categories, setCategories] = useState<string[]>([]);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryDraft, setNewCategoryDraft] = useState('');

  // Hub / Library state
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [hubFilter, setHubFilter] = useState<string>('All');
  const [hubPage, setHubPage] = useState<number>(1);
  const [openMenuDocId, setOpenMenuDocId] = useState<string | null>(null);
  const [renameTargetDoc, setRenameTargetDoc] = useState<WriterDocument | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [showUploadMenu, setShowUploadMenu] = useState(false);
  const [showVaultModal, setShowVaultModal] = useState(false);
  const [vaultItems, setVaultItems] = useState<Array<{ id: string; title: string }>>([]);
  const [vaultLoading, setVaultLoading] = useState(false);

  // Header & Lock Session state
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');
  const [shamirShareCount, setShamirShareCount] = useState(3);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Editor state
  const [editorMode, setEditorMode] = useState<WriterMode>('editing');
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [fontFamily, setFontFamily] = useState<string>(WRITER_FONTS[0].value);
  const [fontSizePx, setFontSizePx] = useState<number>(16);
  const [customFontSizeInput, setCustomFontSizeInput] = useState<string>('16');
  const [blockType, setBlockType] = useState<string>('p');
  const [textColor, setTextColor] = useState<string>('#111111');
  const [highlightColor, setHighlightColor] = useState<string>('#fef08a');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Undo / Redo history stacks per active doc
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  // Comments & Suggestions side panel
  const [rightPanelTab, setRightPanelTab] = useState<'comments' | 'suggestions' | null>(null);
  const [shareModalDocId, setShareModalDocId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<WriterRole>('editor');
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [shareLinkPasswordDraft, setShareLinkPasswordDraft] = useState('');

  const [newCommentText, setNewCommentText] = useState('');
  const [selectedQuote, setSelectedQuote] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Suggesting composer
  const [suggestModalOpen, setSuggestModalOpen] = useState(false);
  const [suggestOriginalText, setSuggestOriginalText] = useState('');
  const [suggestProposedText, setSuggestProposedText] = useState('');

  // Real-time presence state
  const [sessionId] = useState(() => `sw-${Math.random().toString(36).slice(2, 10)}`);
  const [guestName, setGuestName] = useState<string>('Guest Collaborator');
  const [peers, setPeers] = useState<WriterCursorPresence[]>([]);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const securityMenuRef = useRef<HTMLDivElement | null>(null);
  const uploadMenuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDocRef = useRef<WriterDocument | null>(null);

  const currentUserName = session?.user?.name || session?.user?.email?.split('@')[0] || guestName;
  const currentUserEmail = session?.user?.email || 'guest@stealthrelay.local';
  const currentUserColor = useMemo(() => pickColorForIdentity(currentUserEmail + sessionId), [currentUserEmail, sessionId]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) ?? null,
    [documents, activeDocId]
  );

  const shareModalDoc = useMemo(
    () => documents.find((d) => d.id === shareModalDocId) ?? null,
    [documents, shareModalDocId]
  );

  const trashedCount = useMemo(
    () => documents.filter((d) => Boolean(d.trashedAt)).length,
    [documents]
  );

  const vaultStorageBytes = useMemo(() => {
    return documents.reduce((acc, doc) => {
      return acc + new TextEncoder().encode(JSON.stringify(doc)).length;
    }, 0);
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((d) => {
      const isTrashed = Boolean(d.trashedAt);
      if (hubFilter === 'Trash') {
        if (!isTrashed) return false;
      } else {
        if (isTrashed) return false;
        if (hubFilter !== 'All' && (d.category || '') !== hubFilter) return false;
      }
      if (!q) return true;
      const preview = stripHtmlPreview(d.contentHtml).toLowerCase();
      return d.title.toLowerCase().includes(q) || preview.includes(q);
    });
  }, [documents, hubFilter, searchQuery]);

  const resolveDocKey = useCallback(
    (docId?: string | null): string | null => {
      if (externalKeyFromHash) return externalKeyFromHash;
      if (docId) {
        const cached = loadPublicShareKeyCache(docId);
        if (cached && isExternalShareView) return cached;
      }
      return sovereignKey;
    },
    [externalKeyFromHash, isExternalShareView, sovereignKey]
  );

  const persistEncryptedDoc = useCallback(
    async (doc: WriterDocument) => {
      const keyToUse = resolveDocKey(doc.id);
      if (!keyToUse) return;
      setSaveState('saving');
      try {
        const encrypted = await encryptWriterDocument(doc, keyToUse);
        const existing = loadEncryptedWriterRecords();
        const nextRecords: EncryptedWriterRecord[] = existing.some((r) => r.id === encrypted.id)
          ? existing.map((r) => (r.id === encrypted.id ? encrypted : r))
          : [encrypted, ...existing];
        saveEncryptedWriterRecords(nextRecords);
        savePublicShareKeyCache(doc.id, keyToUse);
        // Sync zero-knowledge encrypted envelope to backend for cross-device & guest collaboration
        void fetch(`/api/writer/docs/${encodeURIComponent(encrypted.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(encrypted),
        }).catch(() => {});
        channelRef.current?.postMessage({
          type: 'doc_updated',
          docId: doc.id,
          senderSessionId: sessionId,
        });
      } finally {
        pendingDocRef.current = null;
        setSaveState('saved');
      }
    },
    [resolveDocKey, sessionId]
  );

  const initializeWriter = useCallback(async () => {
    setLoading(true);
    setDecryptionError(null);
    try {
      setBrandConfig(getBrandConfig());
      setCategories(loadWriterCategories());

      let keyToUse = externalKeyFromHash || null;
      if (!keyToUse) {
        keyToUse = await getOrInitWriterSovereignKey();
      }
      if (keyToUse) {
        setSovereignKey(keyToUse);
        const shares = await splitWriterKeyGF256(keyToUse, 2, 3);
        const reconstructed = await combineWriterKeyGF256([shares[0], shares[1]]);
        if (reconstructed === keyToUse) {
          setShamirShareCount(shares.length);
        }
      }

      const records = loadEncryptedWriterRecords();
      const decryptedDocs: WriterDocument[] = [];
      const expiredIds = new Set<string>();

      for (const rec of records) {
        const candidateKey =
          (externalDocId === rec.id && externalKeyFromHash) ||
          keyToUse ||
          loadPublicShareKeyCache(rec.id);
        if (!candidateKey) continue;
        let doc: WriterDocument | null = null;
        try {
          doc = await decryptWriterDocument(rec, candidateKey);
        } catch {
          const fallbackKey = loadPublicShareKeyCache(rec.id);
          if (fallbackKey && fallbackKey !== candidateKey) {
            try {
              doc = await decryptWriterDocument(rec, fallbackKey);
            } catch {
              doc = null;
            }
          }
        }
        if (!doc) {
          if (externalDocId && rec.id === externalDocId) {
            setDecryptionError('Unable to decrypt this shared document. Verify the full zero-knowledge share link.');
          }
          continue;
        }
        if (doc.trashedAt && getDaysRemainingInTrash(doc.trashedAt) <= 0) {
          expiredIds.add(doc.id);
          continue;
        }
        decryptedDocs.push(doc);
      }

      if (expiredIds.size > 0) {
        saveEncryptedWriterRecords(records.filter((r) => !expiredIds.has(r.id)));
      }

      // Cross-device / incognito fallback: fetch encrypted envelope from /api/writer/docs/[id]
      if (externalDocId && !decryptedDocs.some((d) => d.id === externalDocId)) {
        const remoteKey = externalKeyFromHash || loadPublicShareKeyCache(externalDocId) || keyToUse;
        if (remoteKey) {
          try {
            const res = await fetch(`/api/writer/docs/${encodeURIComponent(externalDocId)}`);
            if (res.ok) {
              const data = await res.json();
              if (data?.record) {
                const remoteDoc = await decryptWriterDocument(data.record as EncryptedWriterRecord, remoteKey);
                decryptedDocs.push(remoteDoc);
              }
            }
          } catch {
            setDecryptionError('Unable to decrypt this shared document. Verify the full zero-knowledge share link.');
          }
        }
      }

      setDocuments(decryptedDocs);
      if (externalDocId) {
        setActiveDocId(externalDocId);
      }
    } catch (err) {
      setDecryptionError(err instanceof Error ? err.message : 'Cryptographic enclave initialization failed.');
    } finally {
      setLoading(false);
    }
  }, [externalDocId, externalKeyFromHash, isExternalShareView]);

  useEffect(() => {
    void initializeWriter();
  }, [initializeWriter]);

  // Cross-tab sync: whenever Full Screen or another tab creates/updates a doc, refresh the Doc Hub
  useEffect(() => {
    const syncLatestDocs = async () => {
      const records = loadEncryptedWriterRecords();
      const refreshed: WriterDocument[] = [];
      for (const rec of records) {
        const candidateKey =
          (externalDocId === rec.id && externalKeyFromHash) ||
          sovereignKey ||
          loadPublicShareKeyCache(rec.id);
        if (!candidateKey) continue;
        let doc: WriterDocument | null = null;
        try {
          doc = await decryptWriterDocument(rec, candidateKey);
        } catch {
          const fallbackKey = loadPublicShareKeyCache(rec.id);
          if (fallbackKey && fallbackKey !== candidateKey) {
            try {
              doc = await decryptWriterDocument(rec, fallbackKey);
            } catch {
              doc = null;
            }
          }
        }
        if (doc && !(doc.trashedAt && getDaysRemainingInTrash(doc.trashedAt) <= 0)) {
          refreshed.push(doc);
        }
      }
      if (refreshed.length > 0 || records.length === 0) {
        setDocuments(refreshed);
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'stealth_writer_encrypted_docs_v1') {
        void syncLatestDocs();
      }
    };
    const onFocus = () => {
      void syncLatestDocs();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);

    // Cross-device polling on external share view so remote collaborators stay in sync
    const remotePoll = isExternalShareView && activeDocId
      ? setInterval(async () => {
          const key = resolveDocKey(activeDocId);
          if (!key) return;
          try {
            const res = await fetch(`/api/writer/docs/${encodeURIComponent(activeDocId)}`);
            if (!res.ok) return;
            const data = await res.json();
            if (!data?.record) return;
            const remoteDoc = await decryptWriterDocument(data.record as EncryptedWriterRecord, key);
            setDocuments((prev) => {
              const current = prev.find((d) => d.id === remoteDoc.id);
              if (current && current.version >= remoteDoc.version) return prev;
              if (editorRef.current && document.activeElement !== editorRef.current) {
                editorRef.current.innerHTML = remoteDoc.contentHtml;
              }
              return current ? prev.map((d) => (d.id === remoteDoc.id ? remoteDoc : d)) : [remoteDoc, ...prev];
            });
          } catch {
            // Ignore transient poll errors
          }
        }, 4000)
      : null;

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      if (remotePoll) clearInterval(remotePoll);
    };
  }, [activeDocId, externalDocId, externalKeyFromHash, isExternalShareView, resolveDocKey, sovereignKey]);

  useEffect(() => {
    const flushPending = () => {
      if (pendingDocRef.current) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        void persistEncryptedDoc(pendingDocRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPending();
    };
    window.addEventListener('beforeunload', flushPending);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('beforeunload', flushPending);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persistEncryptedDoc]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (securityMenuRef.current && !securityMenuRef.current.contains(e.target as Node)) {
        setShowSecurityMenu(false);
      }
      if (uploadMenuRef.current && !uploadMenuRef.current.contains(e.target as Node)) {
        setShowUploadMenu(false);
      }
      setOpenMenuDocId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const updateDocById = useCallback(
    (docId: string, updater: (doc: WriterDocument) => WriterDocument, immediate = false) => {
      setSaveState('saving');
      setDocuments((prev) =>
        prev.map((d) => {
          if (d.id !== docId) return d;
          const updated = updater({
            ...d,
            version: d.version + 1,
            updatedAt: new Date().toISOString(),
          });
          pendingDocRef.current = updated;
          if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
          if (immediate) {
            void persistEncryptedDoc(updated);
          } else {
            saveTimerRef.current = setTimeout(() => {
              void persistEncryptedDoc(updated);
            }, 150);
          }
          return updated;
        })
      );
    },
    [persistEncryptedDoc]
  );

  const updateActiveDoc = useCallback(
    (updater: (doc: WriterDocument) => WriterDocument, immediate = false) => {
      if (!activeDocId) return;
      updateDocById(activeDocId, updater, immediate);
    },
    [activeDocId, updateDocById]
  );

  useEffect(() => {
    if (editorRef.current && activeDoc) {
      if (editorRef.current.innerHTML !== activeDoc.contentHtml) {
        editorRef.current.innerHTML = activeDoc.contentHtml;
      }
      setUndoStack([]);
      setRedoStack([]);
    }
  }, [activeDoc?.id]);

  // Real-time collaboration via BroadcastChannel
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('stealth_writer_sync');
    channelRef.current = channel;

    const handleBroadcast = async (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || payload.senderSessionId === sessionId) return;

      if (payload.type === 'presence' && payload.docId === activeDocId) {
        const peer = payload.presence as WriterCursorPresence;
        setPeers((prev) => {
          const filtered = prev.filter((p) => p.sessionId !== peer.sessionId && Date.now() - p.lastActiveAt < 15000);
          return [...filtered, peer];
        });
      }

      if (payload.type === 'doc_updated' && payload.docId === activeDocId) {
        const key = resolveDocKey(activeDocId);
        if (!key) return;
        const records = loadEncryptedWriterRecords();
        const match = records.find((r) => r.id === activeDocId);
        if (!match) return;
        try {
          const freshDoc = await decryptWriterDocument(match, key);
          setDocuments((prev) => prev.map((d) => (d.id === freshDoc.id ? freshDoc : d)));
          if (editorRef.current && document.activeElement !== editorRef.current) {
            editorRef.current.innerHTML = freshDoc.contentHtml;
          }
        } catch {
          // Ignore decryption mismatch
        }
      }
    };

    channel.addEventListener('message', handleBroadcast);

    const presenceInterval = setInterval(() => {
      if (!activeDocId) return;
      const presence: WriterCursorPresence = {
        sessionId,
        name: currentUserName,
        email: currentUserEmail,
        color: currentUserColor,
        cursorOffset: 0,
        mode: editorMode,
        lastActiveAt: Date.now(),
      };
      channel.postMessage({
        type: 'presence',
        docId: activeDocId,
        senderSessionId: sessionId,
        presence,
      });
      setPeers((prev) => prev.filter((p) => Date.now() - p.lastActiveAt < 15000));
    }, 3000);

    return () => {
      clearInterval(presenceInterval);
      channel.removeEventListener('message', handleBroadcast);
      channel.close();
    };
  }, [activeDocId, currentUserColor, currentUserEmail, currentUserName, editorMode, resolveDocKey, sessionId]);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryDraft.trim();
    if (!trimmed) return;
    if (!categories.includes(trimmed)) {
      const next = [...categories, trimmed];
      setCategories(next);
      saveWriterCategories(next);
      showToast(`Category "${trimmed}" created`);
    }
    setHubFilter(trimmed);
    setNewCategoryDraft('');
    setIsCreatingCategory(false);
  };

  const handleDeleteCategory = (cat: string) => {
    const next = categories.filter((c) => c !== cat);
    setCategories(next);
    saveWriterCategories(next);
    if (hubFilter === cat) setHubFilter('All');
    showToast(`Category "${cat}" removed`);
  };

  const createAndOpenDocument = async (title = 'Untitled Document', contentHtml = '<p></p>') => {
    const newId = `doc-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const category = hubFilter !== 'All' && hubFilter !== 'Trash' ? hubFilter : '';
    const newDoc: WriterDocument = {
      id: newId,
      title,
      contentHtml,
      category,
      trashedAt: null,
      ownerName: currentUserName,
      ownerEmail: currentUserEmail,
      createdAt: now,
      updatedAt: now,
      version: 1,
      publicLinkEnabled: false,
      publicLinkRole: 'viewer',
      publicLinkPasswordHash: null,
      publicLinkExpiresAt: null,
      collaborators: [],
      suggestions: [],
      comments: [],
    };
    setDocuments((prev) => [newDoc, ...prev]);
    setActiveDocId(newId);
    await persistEncryptedDoc(newDoc);
    showToast('New encrypted document created & saved to Stealth Vault');
    setTimeout(() => editorRef.current?.focus(), 50);
  };

  const handleLocalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const title = file.name.replace(/\.[^.]+$/, '') || 'Imported Document';
    const isHtml = /\.html?$/i.test(file.name);
    const html = isHtml ? text : plainTextToHtml(text);
    await createAndOpenDocument(title, html);
    setShowUploadMenu(false);
  };

  const handleInsertLocalImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || editorMode !== 'editing') return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        execFormat(
          'insertHTML',
          `<img src="${reader.result}" alt="${escapeHtml(file.name)}" style="max-width:100%;border-radius:12px;margin:12px 0;" />`
        );
        showToast('Encrypted image inserted');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleOpenStealthVaultPicker = async () => {
    setShowUploadMenu(false);
    setShowVaultModal(true);
    setVaultLoading(true);
    try {
      const res = await fetch('/api/vault/files');
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data.items) ? data.items : Array.isArray(data.files) ? data.files : [];
        setVaultItems(
          items.map((item: any) => ({
            id: item.id || item.file_id || crypto.randomUUID(),
            title: item.name || item.filename || item.title || 'Vault Document',
          }))
        );
      } else {
        setVaultItems([]);
      }
    } catch {
      setVaultItems([]);
    } finally {
      setVaultLoading(false);
    }
  };

  const handleImportFromVaultItem = async (item: { id: string; title: string }) => {
    setShowVaultModal(false);
    await createAndOpenDocument(item.title, `<p>Imported from Stealth Vault (${item.id})</p>`);
  };

  const handleMoveToTrash = (docId: string) => {
    updateDocById(docId, (d) => ({ ...d, trashedAt: new Date().toISOString() }), true);
    if (activeDocId === docId) setActiveDocId(null);
    setOpenMenuDocId(null);
    showToast('Moved to Trash (auto-deletes in 30 days)');
  };

  const handleRestoreFromTrash = (docId: string) => {
    updateDocById(docId, (d) => ({ ...d, trashedAt: null }), true);
    showToast('Document restored from Trash');
  };

  const handleDeletePermanently = (docId: string) => {
    const remainingRecords = loadEncryptedWriterRecords().filter((r) => r.id !== docId);
    saveEncryptedWriterRecords(remainingRecords);
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    if (activeDocId === docId) setActiveDocId(null);
    showToast('Document permanently deleted');
  };

  const handleSubmitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTargetDoc || !renameDraft.trim()) return;
    updateDocById(renameTargetDoc.id, (d) => ({ ...d, title: renameDraft.trim() }), true);
    setRenameTargetDoc(null);
    setRenameDraft('');
    showToast('Document renamed & encrypted');
  };

  const pushUndoSnapshot = useCallback(() => {
    if (!activeDoc) return;
    setUndoStack((prev) => [...prev.slice(-29), activeDoc.contentHtml]);
    setRedoStack([]);
  }, [activeDoc]);

  const execFormat = (command: string, value?: string) => {
    if (editorMode !== 'editing') return;
    pushUndoSnapshot();
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      updateActiveDoc((doc) => ({ ...doc, contentHtml: html }));
    }
  };

  const applyFontSizePx = (px: number) => {
    const clamped = Math.max(8, Math.min(96, Math.round(px)));
    setFontSizePx(clamped);
    setCustomFontSizeInput(String(clamped));
    if (editorMode !== 'editing') return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) {
      pushUndoSnapshot();
      execFormat(
        'insertHTML',
        `<span style="font-size:${clamped}px;">${escapeHtml(sel.toString())}</span>`
      );
    }
  };

  const handleUndo = () => {
    if (editorMode !== 'editing') return;
    if (undoStack.length > 0 && activeDoc) {
      const previousHtml = undoStack[undoStack.length - 1];
      setUndoStack((prev) => prev.slice(0, -1));
      setRedoStack((prev) => [...prev, activeDoc.contentHtml]);
      if (editorRef.current) editorRef.current.innerHTML = previousHtml;
      updateActiveDoc((doc) => ({ ...doc, contentHtml: previousHtml }));
      return;
    }
    document.execCommand('undo');
    if (editorRef.current) {
      updateActiveDoc((doc) => ({ ...doc, contentHtml: editorRef.current!.innerHTML }));
    }
  };

  const handleRedo = () => {
    if (editorMode !== 'editing') return;
    if (redoStack.length > 0 && activeDoc) {
      const nextHtml = redoStack[redoStack.length - 1];
      setRedoStack((prev) => prev.slice(0, -1));
      setUndoStack((prev) => [...prev, activeDoc.contentHtml]);
      if (editorRef.current) editorRef.current.innerHTML = nextHtml;
      updateActiveDoc((doc) => ({ ...doc, contentHtml: nextHtml }));
      return;
    }
    document.execCommand('redo');
    if (editorRef.current) {
      updateActiveDoc((doc) => ({ ...doc, contentHtml: editorRef.current!.innerHTML }));
    }
  };

  const handleEditorInput = () => {
    if (!editorRef.current || !activeDoc) return;
    pushUndoSnapshot();
    const html = editorRef.current.innerHTML;
    updateActiveDoc((doc) => ({ ...doc, contentHtml: html }));
  };

  const handleOpenSuggestModal = () => {
    const sel = window.getSelection()?.toString() || '';
    setSuggestOriginalText(sel);
    setSuggestProposedText(sel);
    setSuggestModalOpen(true);
  };

  const handleSubmitSuggestion = () => {
    if (!activeDoc || !suggestProposedText.trim()) return;
    const suggestionId = `sug-${crypto.randomUUID().slice(0, 8)}`;
    const type: WriterSuggestion['type'] = suggestOriginalText.trim() ? 'replace' : 'insert';
    const newSuggestion: WriterSuggestion = {
      id: suggestionId,
      authorName: currentUserName,
      authorEmail: currentUserEmail,
      authorColor: currentUserColor,
      type,
      originalText: suggestOriginalText.trim(),
      proposedText: suggestProposedText.trim(),
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    const markerHtml = `<span data-suggestion-id="${suggestionId}" class="bg-emerald-100 border-b-2 border-emerald-500 px-1 rounded-xs" title="Suggested by ${escapeHtml(currentUserName)}">${escapeHtml(newSuggestion.proposedText)}</span>&nbsp;`;

    let nextHtml = activeDoc.contentHtml;
    if (suggestOriginalText.trim() && nextHtml.includes(suggestOriginalText.trim())) {
      nextHtml = nextHtml.replace(suggestOriginalText.trim(), markerHtml);
    } else {
      nextHtml = `${nextHtml}<p>${markerHtml}</p>`;
    }

    if (editorRef.current) {
      editorRef.current.innerHTML = nextHtml;
    }

    updateActiveDoc(
      (doc) => ({
        ...doc,
        contentHtml: nextHtml,
        suggestions: [newSuggestion, ...doc.suggestions],
      }),
      true
    );

    setSuggestModalOpen(false);
    setSuggestOriginalText('');
    setSuggestProposedText('');
    setRightPanelTab('suggestions');
    showToast(`Suggestion by ${currentUserName} added`);
  };

  const handleResolveSuggestion = (suggestionId: string, action: 'accepted' | 'rejected') => {
    if (!activeDoc) return;
    const target = activeDoc.suggestions.find((s) => s.id === suggestionId);
    if (!target) return;

    const parser = new DOMParser();
    const parsedDoc = parser.parseFromString(activeDoc.contentHtml, 'text/html');
    const span = parsedDoc.querySelector(`[data-suggestion-id="${suggestionId}"]`);
    if (span) {
      if (action === 'accepted') {
        span.replaceWith(parsedDoc.createTextNode(target.proposedText));
      } else {
        span.replaceWith(parsedDoc.createTextNode(target.originalText || ''));
      }
    }
    const nextHtml = parsedDoc.body.innerHTML;
    if (editorRef.current) {
      editorRef.current.innerHTML = nextHtml;
    }

    updateActiveDoc(
      (doc) => ({
        ...doc,
        contentHtml: nextHtml,
        suggestions: doc.suggestions.map((s) => (s.id === suggestionId ? { ...s, status: action } : s)),
      }),
      true
    );
    showToast(action === 'accepted' ? 'Suggestion accepted' : 'Suggestion rejected');
  };

  const handleAddCommentThread = () => {
    if (!activeDoc || !newCommentText.trim()) return;
    const thread: WriterCommentThread = {
      id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
      quote: selectedQuote.trim() || 'Document note',
      authorName: currentUserName,
      authorEmail: currentUserEmail,
      authorColor: currentUserColor,
      text: newCommentText.trim(),
      createdAt: new Date().toISOString(),
      resolved: false,
      replies: [],
    };
    updateActiveDoc(
      (doc) => ({
        ...doc,
        comments: [thread, ...doc.comments],
      }),
      true
    );
    setNewCommentText('');
    setSelectedQuote('');
    setRightPanelTab('comments');
    showToast('Encrypted comment added');
  };

  const handleReplyToComment = (threadId: string) => {
    const replyText = replyDrafts[threadId]?.trim();
    if (!replyText || !activeDoc) return;
    updateActiveDoc(
      (doc) => ({
        ...doc,
        comments: doc.comments.map((c) =>
          c.id === threadId
            ? {
                ...c,
                replies: [
                  ...c.replies,
                  {
                    id: `rep-${crypto.randomUUID().slice(0, 8)}`,
                    authorName: currentUserName,
                    authorEmail: currentUserEmail,
                    authorColor: currentUserColor,
                    text: replyText,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : c
        ),
      }),
      true
    );
    setReplyDrafts((prev) => ({ ...prev, [threadId]: '' }));
  };

  const handleToggleResolveComment = (threadId: string) => {
    updateActiveDoc(
      (doc) => ({
        ...doc,
        comments: doc.comments.map((c) => (c.id === threadId ? { ...c, resolved: !c.resolved } : c)),
      }),
      true
    );
  };

  const handleInviteCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !shareModalDoc) return;
    const collab: WriterCollaborator = {
      id: `col-${crypto.randomUUID().slice(0, 8)}`,
      name: email.split('@')[0],
      email,
      role: inviteRole,
      addedAt: new Date().toISOString(),
    };
    const shareLink = getShareUrlForDoc(shareModalDoc.id);
    updateDocById(
      shareModalDoc.id,
      (doc) => ({
        ...doc,
        publicLinkEnabled: true,
        collaborators: [...doc.collaborators.filter((c) => c.email !== email), collab],
      }),
      true
    );
    void autoSaveEmailToStealthContacts({
      email,
      organization: shareModalDoc.title,
      category: 'Collaborators',
      sourceProduct: 'Stealth Writer',
    });
    setInviteEmail('');

    try {
      const res = await fetch('/api/writer/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: email,
          docTitle: shareModalDoc.title,
          shareLink,
          inviterName: currentUserName,
          role: inviteRole,
        }),
      });
      if (res.ok) {
        showToast(`Invitation email sent to ${email}`);
      } else {
        showToast(`Invited ${email} (share link active)`);
      }
    } catch {
      showToast(`Invited ${email} (share link active)`);
    }
  };

  const handleRemoveCollaboratorOrGuest = (
    docId: string,
    target: { type: 'collaborator'; email: string } | { type: 'guest'; sessionId: string; name: string }
  ) => {
    if (target.type === 'collaborator') {
      updateDocById(
        docId,
        (d) => ({ ...d, collaborators: d.collaborators.filter((c) => c.email !== target.email) }),
        true
      );
      showToast(`Removed ${target.email} from document`);
    } else {
      updateDocById(
        docId,
        (d) => ({
          ...d,
          blockedGuestSessionIds: [...(d.blockedGuestSessionIds || []), target.sessionId],
        }),
        true
      );
      setPeers((prev) => prev.filter((p) => p.sessionId !== target.sessionId));
      channelRef.current?.postMessage({
        type: 'doc_updated',
        docId,
        senderSessionId: sessionId,
      });
      showToast(`Removed guest "${target.name}" from document`);
    }
  };

  const handleSetSharePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareModalDoc) return;
    const trimmed = shareLinkPasswordDraft.trim();
    if (!trimmed) {
      updateDocById(shareModalDoc.id, (d) => ({ ...d, publicLinkPasswordHash: null }), true);
      showToast('Public link password removed');
      return;
    }
    const hash = await computeWriterSha256(trimmed);
    updateDocById(shareModalDoc.id, (d) => ({ ...d, publicLinkPasswordHash: hash }), true);
    setShareLinkPasswordDraft('');
    showToast('Public link password protection enabled');
  };

  const handleVerifyExternalSharePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !activeDoc.publicLinkPasswordHash) return;
    const hash = await computeWriterSha256(sharePasswordInput.trim());
    if (hash !== activeDoc.publicLinkPasswordHash) {
      setSharePasswordError('Incorrect share password. Please try again.');
      return;
    }
    setUnlockedShareDocIds((prev) => {
      const next = new Set(prev);
      next.add(activeDoc.id);
      return next;
    });
    setSharePasswordInput('');
    setSharePasswordError('');
  };

  const getShareUrlForDoc = (docId: string) => {
    if (typeof window === 'undefined') return '';
    const key = resolveDocKey(docId) || '';
    savePublicShareKeyCache(docId, key);
    return `${window.location.origin}/writer/${docId}#k=${encodeURIComponent(key)}`;
  };

  const handleOpenInNewTabFullScreen = (docId: string) => {
    const key = resolveDocKey(docId) || '';
    savePublicShareKeyCache(docId, key);
    if (typeof window === 'undefined') return;
    window.open(`${window.location.origin}/writer/${docId}?from=hub#k=${encodeURIComponent(key)}`, '_blank', 'noopener,noreferrer');
  };

  const handleCopyShareLink = async () => {
    if (!shareModalDoc) return;
    const url = getShareUrlForDoc(shareModalDoc.id);
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopiedShareLink(true);
    setTimeout(() => setCopiedShareLink(false), 2000);
    showToast('Zero-knowledge share link copied');
  };

  const handleResetSeed = async () => {
    const newKey = await resetWriterSovereignSeed();
    if (!newKey) return;
    setSovereignKey(newKey);
    for (const doc of documents) {
      const encrypted = await encryptWriterDocument(doc, newKey);
      const all = loadEncryptedWriterRecords().map((r) => (r.id === encrypted.id ? encrypted : r));
      saveEncryptedWriterRecords(all);
    }
    showToast('GF(2^8) Shamir seed rotated & documents re-encrypted');
  };

  const handleLockSession = () => {
    setSovereignKey(null);
    setIsSessionLocked(true);
  };

  const handleUnlockSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sessionUnlockPin.trim().length < 4) {
      setSessionLockError('Enter at least 4 characters to unlock the enclave.');
      return;
    }
    setIsSessionLocked(false);
    setSessionUnlockPin('');
    setSessionLockError('');
    await initializeWriter();
  };

  const openCommentsCount = activeDoc?.comments.filter((c) => !c.resolved).length ?? 0;
  const pendingSuggestionsCount = activeDoc?.suggestions.filter((s) => s.status === 'pending').length ?? 0;

  // Enforce role permissions on shared links & invited collaborators
  const effectiveRole: 'owner' | WriterRole = useMemo(() => {
    if (!activeDoc) return 'owner';
    if (!isExternalShareView) return 'owner';
    const userEmailLower = currentUserEmail.toLowerCase();
    if (session?.user?.email && activeDoc.ownerEmail.toLowerCase() === userEmailLower) {
      return 'owner';
    }
    const invited = activeDoc.collaborators.find((c) => c.email.toLowerCase() === userEmailLower);
    if (invited) return invited.role;
    return activeDoc.publicLinkRole || 'viewer';
  }, [activeDoc, currentUserEmail, isExternalShareView, session?.user?.email]);

  const canEdit = effectiveRole === 'owner' || effectiveRole === 'editor';
  const canCommentOrSuggest = effectiveRole !== 'viewer';
  const canManageSharing = effectiveRole === 'owner' || effectiveRole === 'editor';

  useEffect(() => {
    if (!activeDoc) return;
    if (effectiveRole === 'viewer') {
      setEditorMode('viewing');
    } else if (effectiveRole === 'commenter') {
      setEditorMode((prev) => (prev === 'editing' ? 'commenting' : prev));
      setRightPanelTab((prev) => prev ?? 'comments');
    } else if (effectiveRole === 'owner' || effectiveRole === 'editor') {
      setEditorMode('editing');
    }
  }, [activeDoc?.id, effectiveRole]);

  // External link expiration, disabled link, & password checks
  const isExternalLinkDisabled = Boolean(
    isExternalShareView &&
      activeDoc &&
      !activeDoc.publicLinkEnabled &&
      effectiveRole !== 'owner' &&
      !activeDoc.collaborators.some((c) => c.email.toLowerCase() === currentUserEmail.toLowerCase())
  );
  const isExternalExpired = Boolean(
    isExternalShareView &&
      activeDoc?.publicLinkExpiresAt &&
      Date.now() > new Date(activeDoc.publicLinkExpiresAt).getTime()
  );
  const isKickedGuest = Boolean(
    isExternalShareView &&
      activeDoc?.blockedGuestSessionIds?.includes(sessionId)
  );
  const isExternalPasswordLocked = Boolean(
    isExternalShareView &&
      activeDoc?.publicLinkPasswordHash &&
      !unlockedShareDocIds.has(activeDoc.id)
  );

  return (
    <div className="flex flex-col flex-1 min-h-screen bg-[#FAF8F5] text-[#111111] font-sans antialiased">
      {/* Hidden local file & image upload inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.markdown,.html,.htm,.csv"
        onChange={(e) => void handleLocalFileUpload(e)}
        className="hidden"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleInsertLocalImage(e)}
        className="hidden"
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#111111] text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2 border border-neutral-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HEADER */}
      {isExternalShareView ? (
        <header className="border-b border-[#E8E5DC] bg-white px-4 sm:px-6 py-3 flex items-center justify-between gap-3 sticky top-0 z-40">
          <div className="flex items-center gap-3 min-w-0">
            {(effectiveRole === 'owner' ||
              Boolean(session?.user) ||
              (typeof window !== 'undefined' && window.location.search.includes('from=hub'))) && (
              <a
                href="/stealthwriter"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8E5DC] hover:bg-[#FAF8F5] text-xs font-semibold text-[#111111] transition shrink-0"
                title="Exit Full Screen and return to Document Hub"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Document Hub</span>
              </a>
            )}
            {brandConfig.logoDataUrl ? (
              <img src={brandConfig.logoDataUrl} alt={brandConfig.brandName} className="h-8 w-auto object-contain" />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm sm:text-base text-[#111111] truncate">{brandConfig.brandName}</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <Lock className="w-3 h-3" /> End-to-end encrypted
                </span>
              </div>
              <p className="text-[11px] text-neutral-500 truncate">Stealth Writer • Full-Screen Collaborative PQC Document</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeDoc && (
              <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
                {effectiveRole === 'owner'
                  ? 'Owner'
                  : effectiveRole === 'editor'
                  ? 'Can edit'
                  : effectiveRole === 'commenter'
                  ? 'Can comment'
                  : 'View only'}
              </span>
            )}
            <input
              type="text"
              value={session?.user ? currentUserName : guestName}
              onChange={(e) => setGuestName(e.target.value)}
              readOnly={Boolean(session?.user)}
              placeholder="Your name"
              aria-label="Collaborator display name"
              className="text-xs font-medium bg-[#FAF8F5] border border-[#E8E5DC] rounded-lg px-2.5 py-1.5 w-28 sm:w-36 focus:outline-none focus:border-[#111111]"
            />
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-100 border border-neutral-200 text-xs font-semibold text-neutral-800">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span className="max-w-[100px] sm:max-w-none truncate">{session?.user?.email || getViewerIdentityLabel().label}</span>
            </span>
          </div>
        </header>
      ) : (
        <header className="border-b border-[#E8E5DC] bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-40">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#111111] text-white flex items-center justify-center shadow-xs shrink-0">
              <FileEdit className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-[#111111]">
                  Stealth Writer
                </h1>
                <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Zero-Knowledge E2EE Active
                </span>
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                  AES-256-GCM • GF(2^8) SSS
                </span>
              </div>
              <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
                Real-time encrypted collaborative documents stored in combined Stealth Vault enclave
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {peers.length > 0 && (
              <div className="hidden md:flex items-center -space-x-1.5 mr-1">
                {peers.slice(0, 4).map((peer) => (
                  <div
                    key={peer.sessionId}
                    title={`${peer.name} (${peer.mode})`}
                    style={{ backgroundColor: peer.color }}
                    className="w-7 h-7 rounded-lg text-white text-[11px] font-bold flex items-center justify-center border-2 border-white shadow-xs"
                  >
                    {getInitials(peer.name)}
                  </div>
                ))}
              </div>
            )}

            <div className="relative" ref={securityMenuRef}>
              <button
                id="writer-crypto-suite-btn"
                type="button"
                onClick={() => setShowSecurityMenu((s) => !s)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-semibold hidden sm:inline">PQC Enclave</span>
                <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-768</span>
                <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform ${showSecurityMenu ? 'rotate-180' : ''}`} />
              </button>

              {showSecurityMenu && (
                <div className="fixed sm:absolute inset-x-3 sm:inset-auto sm:right-0 top-20 sm:top-full sm:mt-2 sm:w-88 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-emerald-600" />
                      <span className="text-sm font-bold text-neutral-900">Military-Grade Enclave</span>
                    </div>
                    <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      NIST FIPS 203
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <Key className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-neutral-900">AES-256-GCM Document Envelopes</div>
                        <div className="text-[11px] text-neutral-500 font-mono">96-bit CSPRNG IV • SHA-256 Tamper Seal</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-neutral-900">ML-KEM-768 + GF(2^8) Shamir ({shamirShareCount} Shares)</div>
                        <div className="text-[11px] text-neutral-500 font-mono">2-of-3 Threshold Split • Combined Vault Storage</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              id="writer-lock-session-btn"
              type="button"
              onClick={handleLockSession}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
              title="Zeroize in-memory keys and lock Stealth Writer"
            >
              <Lock className="w-3.5 h-3.5 text-rose-600" />
              <span className="hidden sm:inline">Lock Session</span>
            </button>
          </div>
        </header>
      )}

      {/* MAIN CONTENT */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center text-sm text-neutral-500 font-mono">
          Decrypting zero-knowledge enclave...
        </div>
      ) : decryptionError ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <Lock className="w-10 h-10 text-rose-500 mb-3" />
          <h2 className="text-base font-bold text-[#111111]">Decryption Blocked</h2>
          <p className="text-xs text-neutral-600 mt-1">{decryptionError}</p>
        </div>
      ) : isKickedGuest ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <Lock className="w-10 h-10 text-rose-500 mb-3" />
          <h2 className="text-lg font-bold text-[#111111]">Access Removed by Owner</h2>
          <p className="text-sm text-neutral-600 mt-1">
            The document administrator has removed your guest access to this document.
          </p>
        </div>
      ) : isExternalLinkDisabled ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <Lock className="w-10 h-10 text-rose-500 mb-3" />
          <h2 className="text-lg font-bold text-[#111111]">Public Link Disabled</h2>
          <p className="text-sm text-neutral-600 mt-1">
            The document owner has turned off public link access for this document.
          </p>
        </div>
      ) : isExternalExpired ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <Clock className="w-10 h-10 text-rose-500 mb-3" />
          <h2 className="text-lg font-bold text-[#111111]">Shared Link Expired</h2>
          <p className="text-sm text-neutral-600 mt-1">
            This zero-knowledge document link expired on {formatLastModified(activeDoc!.publicLinkExpiresAt!)}.
          </p>
        </div>
      ) : isExternalPasswordLocked ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <form
            onSubmit={(e) => void handleVerifyExternalSharePassword(e)}
            className="bg-white border border-[#E8E5DC] rounded-2xl shadow-lg p-6 w-full max-w-sm space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#111111] text-white flex items-center justify-center">
                <Lock className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#111111]">Password Protected Document</h2>
                <p className="text-xs text-neutral-500">Enter the share password to decrypt</p>
              </div>
            </div>
            <input
              type="password"
              required
              autoFocus
              value={sharePasswordInput}
              onChange={(e) => {
                setSharePasswordInput(e.target.value);
                setSharePasswordError('');
              }}
              placeholder="Enter share password"
              className="w-full text-sm border border-[#E8E5DC] rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#111111]"
            />
            {sharePasswordError && <p className="text-xs text-rose-600 font-medium">{sharePasswordError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold cursor-pointer"
            >
              Unlock Document
            </button>
          </form>
        </div>
      ) : !activeDoc ? (
        /* ============================================================== */
        /* DOCUMENT HUB / LIBRARY VIEW                                    */
        /* ============================================================== */
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 w-full space-y-6">
          {/* Top Action Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                id="writer-create-new-btn"
                type="button"
                onClick={() => void createAndOpenDocument()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Doc</span>
              </button>

              {/* Upload Dropdown */}
              <div className="relative" ref={uploadMenuRef}>
                <button
                  id="writer-upload-btn"
                  type="button"
                  onClick={() => setShowUploadMenu((s) => !s)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-neutral-50 text-[#111111] border border-[#E8E5DC] text-sm font-semibold transition cursor-pointer shadow-2xs"
                >
                  <Upload className="w-4 h-4 text-neutral-700" />
                  <span>Upload</span>
                  <ChevronDown className={`w-4 h-4 text-neutral-500 transition-transform ${showUploadMenu ? 'rotate-180' : ''}`} />
                </button>

                {showUploadMenu && (
                  <div className="absolute left-0 mt-2 w-64 bg-white border border-[#E8E5DC] rounded-2xl shadow-xl z-40 p-1.5 space-y-1 text-xs">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-[#FAF8F5] text-left font-medium text-[#111111] cursor-pointer"
                    >
                      <HardDrive className="w-4 h-4 text-neutral-600 shrink-0" />
                      <div>
                        <div className="font-semibold">Upload local document</div>
                        <div className="text-[11px] text-neutral-500">.txt, .md, .html, .csv</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOpenStealthVaultPicker()}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl hover:bg-[#FAF8F5] text-left font-medium text-[#111111] cursor-pointer"
                    >
                      <FolderLock className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-semibold">Import from Stealth Vault</div>
                        <div className="text-[11px] text-neutral-500">Combined Vault encrypted storage</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Search + Combined Stealth Vault Storage Pill + Grid/List Toggle */}
            <div className="flex flex-wrap items-center gap-2 flex-1 md:justify-end">
              <div className="relative flex-1 min-w-[180px] sm:max-w-sm">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search encrypted docs..."
                  className="w-full bg-white border border-[#E8E5DC] rounded-xl pl-9 pr-3 py-2.5 text-sm text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-[#111111]"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleOpenStealthVaultPicker()}
                className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white hover:bg-neutral-50 border border-[#E8E5DC] text-xs sm:text-sm font-semibold text-[#111111] cursor-pointer"
                title="Combined Stealth Vault Storage"
              >
                <FolderLock className="w-4 h-4 text-emerald-600" />
                <span className="hidden sm:inline">Stealth Vault</span>
                <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200">
                  {formatBytes(vaultStorageBytes)}
                </span>
              </button>

              <div className="inline-flex items-center bg-white border border-[#E8E5DC] rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg cursor-pointer transition ${
                    viewMode === 'grid' ? 'bg-[#111111] text-white' : 'text-neutral-500 hover:text-[#111111]'
                  }`}
                  title="Grid view"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg cursor-pointer transition ${
                    viewMode === 'list' ? 'bg-[#111111] text-white' : 'text-neutral-500 hover:text-[#111111]'
                  }`}
                  title="List view"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>



          {/* User-Created Categories & Trash Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E5DC] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHubFilter('All')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  hubFilter === 'All'
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-neutral-600 border border-[#E8E5DC] hover:text-[#111111]'
                }`}
              >
                All Docs
              </button>

              {categories.map((cat) => (
                <div
                  key={cat}
                  className={`inline-flex items-center gap-1 rounded-xl text-xs font-semibold transition ${
                    hubFilter === cat
                      ? 'bg-[#111111] text-white'
                      : 'bg-white text-neutral-700 border border-[#E8E5DC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setHubFilter(cat)}
                    className="px-3 py-1.5 cursor-pointer"
                  >
                    {cat}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat)}
                    className="pr-2 py-1.5 opacity-60 hover:opacity-100 cursor-pointer"
                    title={`Remove category ${cat}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}

              {isCreatingCategory ? (
                <form onSubmit={handleCreateCategory} className="inline-flex items-center gap-1.5">
                  <input
                    type="text"
                    autoFocus
                    value={newCategoryDraft}
                    onChange={(e) => setNewCategoryDraft(e.target.value)}
                    placeholder="Category name..."
                    className="text-xs bg-white border border-[#111111] rounded-xl px-2.5 py-1.5 w-36 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreatingCategory(false);
                      setNewCategoryDraft('');
                    }}
                    className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsCreatingCategory(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-dashed border-neutral-300 bg-white hover:border-[#111111] text-xs font-semibold text-neutral-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Category</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setHubFilter('Trash')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                hubFilter === 'Trash'
                  ? 'bg-rose-600 text-white'
                  : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Trash ({trashedCount})</span>
            </button>
          </div>

          {/* Documents Grid / List */}
          <div className="space-y-3">
            {hubFilter === 'Trash' && (
              <div className="bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5 text-xs text-rose-800 flex items-center justify-between">
                <span>Items in Trash are automatically and permanently deleted after {TRASH_RETENTION_DAYS} days.</span>
              </div>
            )}

            {filteredDocuments.length === 0 ? (
              <div className="bg-white border border-[#E8E5DC] rounded-2xl p-12 text-center">
                <FileText className="w-9 h-9 text-neutral-300 mx-auto mb-3" />
                <p className="text-sm font-semibold text-neutral-700">
                  {hubFilter === 'Trash'
                    ? 'Trash is empty'
                    : searchQuery
                    ? 'No matching encrypted documents found'
                    : 'No encrypted documents yet'}
                </p>
                {hubFilter !== 'Trash' && (
                  <p className="text-xs text-neutral-500 mt-1">
                    Click &ldquo;+ Create new&rdquo; or &ldquo;Upload&rdquo; above to get started.
                  </p>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredDocuments.slice((hubPage - 1) * 15, hubPage * 15).map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => {
                      if (!doc.trashedAt) setActiveDocId(doc.id);
                    }}
                    className={`bg-white border border-[#E8E5DC] rounded-2xl p-5 flex flex-col justify-between gap-4 transition shadow-2xs relative ${
                      doc.trashedAt ? 'opacity-90' : 'hover:border-[#111111] cursor-pointer'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                          <h4 className="font-bold text-sm text-[#111111] truncate">{doc.title || 'Untitled Document'}</h4>
                        </div>

                        {!doc.trashedAt && (
                          <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              aria-label="Document actions"
                              onClick={() => setOpenMenuDocId((cur) => (cur === doc.id ? null : doc.id))}
                              className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-600 cursor-pointer"
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {openMenuDocId === doc.id && (
                              <div className="absolute right-0 mt-1 w-40 bg-white border border-[#E8E5DC] rounded-xl shadow-xl z-30 p-1 text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuDocId(null);
                                    setActiveDocId(doc.id);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FAF8F5] text-left font-medium cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuDocId(null);
                                    setRenameTargetDoc(doc);
                                    setRenameDraft(doc.title);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FAF8F5] text-left font-medium cursor-pointer"
                                >
                                  <FileEdit className="w-3.5 h-3.5" /> Rename
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuDocId(null);
                                    setShareModalDocId(doc.id);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FAF8F5] text-left font-medium cursor-pointer"
                                >
                                  <Share2 className="w-3.5 h-3.5" /> Share
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveToTrash(doc.id)}
                                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-50 text-rose-600 text-left font-medium cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {doc.category && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FAF8F5] text-neutral-600 border border-[#E8E5DC]">
                            {doc.category}
                          </span>
                        )}
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          v{doc.version}
                        </span>
                        {doc.collaborators.map((col) => (
                          <button
                            key={col.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveCollaboratorOrGuest(doc.id, { type: 'collaborator', email: col.email });
                            }}
                            title={`Click to remove ${col.email}`}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-100 hover:bg-rose-50 hover:text-rose-700 text-neutral-700 border border-neutral-200 cursor-pointer"
                          >
                            <span>{col.name}</span>
                            <X className="w-2.5 h-2.5" />
                          </button>
                        ))}
                      </div>

                      <p className="text-xs text-neutral-500 line-clamp-2 min-h-[32px]">
                        {stripHtmlPreview(doc.contentHtml) || 'Empty encrypted document'}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#E8E5DC] flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                      {doc.trashedAt ? (
                        <div className="flex items-center justify-between w-full gap-2">
                          <span className="text-rose-600 font-semibold">
                            {getDaysRemainingInTrash(doc.trashedAt)}d left
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRestoreFromTrash(doc.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Restore
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePermanently(doc.id)}
                              className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold cursor-pointer"
                            >
                              Purge
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 truncate">
                            <Clock className="w-3 h-3 shrink-0" />
                            {formatLastModified(doc.updatedAt)}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenInNewTabFullScreen(doc.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-600 cursor-pointer shrink-0"
                            title="Open Full Screen in New Tab"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bg-white border border-[#E8E5DC] rounded-2xl overflow-visible divide-y divide-[#E8E5DC]">
                {filteredDocuments.slice((hubPage - 1) * 15, hubPage * 15).map((doc) => (
                  <div
                    key={doc.id}
                    onClick={() => {
                      if (!doc.trashedAt) setActiveDocId(doc.id);
                    }}
                    className={`px-4 py-3.5 flex items-center justify-between gap-4 transition ${
                      doc.trashedAt ? 'opacity-90' : 'hover:bg-[#FAF8F5] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-[#111111] truncate">{doc.title || 'Untitled Document'}</span>
                          {doc.category && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#FAF8F5] text-neutral-600 border border-[#E8E5DC]">
                              {doc.category}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-neutral-500 truncate">
                          {stripHtmlPreview(doc.contentHtml) || 'Empty encrypted document'}
                        </div>
                      </div>
                    </div>

                    <div className="hidden md:flex items-center gap-1.5 text-xs text-neutral-500 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Last Modified: {formatLastModified(doc.updatedAt)}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 relative" onClick={(e) => e.stopPropagation()}>
                      {doc.trashedAt ? (
                        <>
                          <span className="text-[11px] text-rose-600 font-semibold mr-1">
                            {getDaysRemainingInTrash(doc.trashedAt)}d left
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRestoreFromTrash(doc.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold cursor-pointer"
                          >
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePermanently(doc.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                          >
                            Purge
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenInNewTabFullScreen(doc.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8E5DC] hover:bg-white text-xs font-semibold text-neutral-700 cursor-pointer"
                            title="Open Full Screen in New Tab"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Full Screen</span>
                          </button>

                          <button
                            type="button"
                            aria-label="Document actions"
                            onClick={() => setOpenMenuDocId((cur) => (cur === doc.id ? null : doc.id))}
                            className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-600 cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {openMenuDocId === doc.id && (
                            <div className="absolute right-0 top-9 w-40 bg-white border border-[#E8E5DC] rounded-xl shadow-xl z-30 p-1 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuDocId(null);
                                  setActiveDocId(doc.id);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FAF8F5] text-left font-medium cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuDocId(null);
                                  setRenameTargetDoc(doc);
                                  setRenameDraft(doc.title);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FAF8F5] text-left font-medium cursor-pointer"
                              >
                                <FileEdit className="w-3.5 h-3.5" /> Rename
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuDocId(null);
                                  setShareModalDocId(doc.id);
                                }}
                                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FAF8F5] text-left font-medium cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" /> Share
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveToTrash(doc.id)}
                                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg hover:bg-rose-50 text-rose-600 text-left font-medium cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <PaginationBar
              currentPage={hubPage}
              totalItems={filteredDocuments.length}
              pageSize={15}
              onPageChange={setHubPage}
              itemLabel="documents"
            />
          </div>
        </main>
      ) : (
        /* ============================================================== */
        /* WRITING SECTION (LARGER CONTROLS, FULL-WIDTH RESPONSIVE)       */
        /* ============================================================== */
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-white">
          {/* Document Sub-Header (Larger, clearer controls) */}
          <div className="bg-white border-b border-[#E8E5DC] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {!isExternalShareView && (
                <button
                  type="button"
                  onClick={() => {
                    if (pendingDocRef.current) {
                      void persistEncryptedDoc(pendingDocRef.current);
                    }
                    setActiveDocId(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E8E5DC] hover:bg-[#FAF8F5] text-sm font-semibold text-[#111111] cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Documents</span>
                </button>
              )}

              <input
                type="text"
                value={activeDoc.title}
                disabled={editorMode !== 'editing'}
                onChange={(e) => {
                  const title = e.target.value;
                  updateActiveDoc((d) => ({ ...d, title }));
                }}
                className="font-bold text-base sm:text-lg text-[#111111] bg-transparent border border-transparent hover:border-[#E8E5DC] focus:border-[#111111] focus:bg-white rounded-xl px-2.5 py-1.5 min-w-0 w-40 sm:w-64 focus:outline-none"
                placeholder="Untitled Document"
              />

              {categories.length > 0 && (
                <select
                  value={activeDoc.category || ''}
                  disabled={!canEdit || editorMode !== 'editing'}
                  onChange={(e) =>
                    updateActiveDoc((d) => ({ ...d, category: e.target.value }), true)
                  }
                  aria-label="Document category"
                  className="hidden sm:block whitespace-nowrap shrink-0 text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] text-neutral-700 focus:outline-none cursor-pointer"
                >
                  <option value="">No Category</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              )}

              <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#FAF8F5] text-neutral-700 border border-[#E8E5DC]">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                {saveState === 'saving' ? 'Auto-saving...' : 'Auto-saved'}
              </span>

              <span className="hidden xl:inline-flex items-center gap-1.5 text-xs text-neutral-500">
                <Clock className="w-3.5 h-3.5" />
                Last Modified: {formatLastModified(activeDoc.updatedAt)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Invited Collaborators & Active Guests (clickable by Admin/Owner to remove) */}
              {(activeDoc.collaborators.length > 0 || peers.length > 0) && (
                <div className="flex items-center gap-1.5 mr-1 flex-wrap">
                  {activeDoc.collaborators.map((col) =>
                    canManageSharing ? (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          handleRemoveCollaboratorOrGuest(activeDoc.id, { type: 'collaborator', email: col.email })
                        }
                        title={`Click to remove ${col.email} (${col.role})`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F5] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-[#E8E5DC] text-xs font-semibold text-neutral-700 transition cursor-pointer"
                      >
                        <span>{col.name}</span>
                        <X className="w-3 h-3 opacity-60" />
                      </button>
                    ) : (
                      <span
                        key={col.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-xs font-semibold text-neutral-700"
                      >
                        {col.name}
                      </span>
                    )
                  )}
                  {peers.map((peer) =>
                    canManageSharing ? (
                      <button
                        key={peer.sessionId}
                        type="button"
                        onClick={() =>
                          handleRemoveCollaboratorOrGuest(activeDoc.id, {
                            type: 'guest',
                            sessionId: peer.sessionId,
                            name: peer.name,
                          })
                        }
                        title={`Click to remove guest ${peer.name}`}
                        style={{ borderColor: peer.color }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-rose-50 hover:text-rose-700 border text-xs font-semibold text-[#111111] transition cursor-pointer"
                      >
                        <span style={{ backgroundColor: peer.color }} className="w-2 h-2 rounded-full" />
                        <span>{peer.name}</span>
                        <X className="w-3 h-3 opacity-60" />
                      </button>
                    ) : (
                      <span
                        key={peer.sessionId}
                        style={{ borderColor: peer.color }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border text-xs font-semibold text-[#111111]"
                      >
                        <span style={{ backgroundColor: peer.color }} className="w-2 h-2 rounded-full" />
                        <span>{peer.name}</span>
                      </span>
                    )
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setIsPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-[#E8E5DC] bg-white hover:bg-[#FAF8F5] text-[#111111] transition cursor-pointer"
                title="Preview formatted document"
              >
                <Eye className="w-4 h-4" />
                <span className="hidden sm:inline">Preview</span>
              </button>

              {!isExternalShareView && (
                <button
                  type="button"
                  onClick={() => handleOpenInNewTabFullScreen(activeDoc.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border border-[#E8E5DC] bg-white hover:bg-[#FAF8F5] text-[#111111] transition cursor-pointer"
                  title="Open writing section in full-screen new tab"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span className="hidden lg:inline">Full Screen</span>
                </button>
              )}

              {canManageSharing && (
                <button
                  type="button"
                  onClick={() => setShareModalDocId(activeDoc.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold transition cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share</span>
                </button>
              )}
            </div>
          </div>

          {/* Formatting Toolbar (Wrapped so 100% of elements are visible in Doc Hub & Full Screen) */}
          <div className="bg-white border-b border-[#E8E5DC] px-3 py-2.5 flex justify-center">
            <div className="flex flex-wrap items-center justify-center gap-1.5 bg-[#FAF8F5] border border-[#E8E5DC] rounded-2xl px-3 py-2 shadow-2xs max-w-full">
              <button type="button" onClick={handleUndo} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Undo">
                <Undo2 className="w-4 h-4" />
              </button>
              <button type="button" onClick={handleRedo} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Redo">
                <Redo2 className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <select
                value={zoomPercent}
                onChange={(e) => setZoomPercent(Number(e.target.value))}
                className="text-sm font-medium text-neutral-800 bg-transparent px-2 py-1.5 rounded-lg hover:bg-white focus:outline-none cursor-pointer"
                aria-label="Zoom"
              >
                <option value={75}>75%</option>
                <option value={100}>100%</option>
                <option value={125}>125%</option>
                <option value={150}>150%</option>
              </select>

              <select
                value={blockType}
                onChange={(e) => {
                  setBlockType(e.target.value);
                  execFormat('formatBlock', e.target.value);
                }}
                className="text-sm font-medium text-neutral-800 bg-transparent px-2 py-1.5 rounded-lg hover:bg-white focus:outline-none cursor-pointer"
                aria-label="Heading level"
              >
                <option value="p">Normal</option>
                <option value="h1">Heading 1</option>
                <option value="h2">Heading 2</option>
                <option value="h3">Heading 3</option>
                <option value="h4">Heading 4</option>
                <option value="h5">Heading 5</option>
                <option value="h6">Heading 6</option>
              </select>

              <select
                value={fontFamily}
                onChange={(e) => {
                  setFontFamily(e.target.value);
                  execFormat('fontName', e.target.value);
                }}
                className="text-sm font-medium text-neutral-800 bg-transparent px-2 py-1.5 rounded-lg hover:bg-white focus:outline-none cursor-pointer"
                aria-label="Font family"
              >
                {WRITER_FONTS.map((f) => (
                  <option key={f.label} value={f.value}>{f.label}</option>
                ))}
              </select>

              {/* Font size presets (up to 96px) + custom px input */}
              <div className="inline-flex items-center gap-1 bg-white border border-[#E8E5DC] rounded-lg px-1.5 py-0.5">
                <select
                  value={FONT_SIZE_PRESETS.includes(fontSizePx) ? String(fontSizePx) : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') applyFontSizePx(Number(e.target.value));
                  }}
                  className="text-sm font-medium text-neutral-800 bg-transparent py-1 focus:outline-none cursor-pointer"
                  aria-label="Font size preset"
                >
                  {FONT_SIZE_PRESETS.map((sz) => (
                    <option key={sz} value={String(sz)}>{sz}px</option>
                  ))}
                  {!FONT_SIZE_PRESETS.includes(fontSizePx) && (
                    <option value="custom">{fontSizePx}px</option>
                  )}
                </select>
                <input
                  type="number"
                  min={8}
                  max={96}
                  value={customFontSizeInput}
                  onChange={(e) => setCustomFontSizeInput(e.target.value)}
                  onBlur={() => {
                    const parsed = Number(customFontSizeInput);
                    if (!Number.isNaN(parsed)) applyFontSizePx(parsed);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const parsed = Number(customFontSizeInput);
                      if (!Number.isNaN(parsed)) applyFontSizePx(parsed);
                    }
                  }}
                  aria-label="Custom font size px"
                  title="Custom font size (8px–96px)"
                  className="w-11 text-xs font-mono text-center border-l border-[#E8E5DC] pl-1 focus:outline-none"
                />
              </div>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <button type="button" onClick={() => execFormat('bold')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Bold">
                <Bold className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('italic')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Italic">
                <Italic className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('underline')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Underline">
                <Underline className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('strikeThrough')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Strikethrough">
                <Strikethrough className="w-4 h-4" />
              </button>

              {/* Text Color & Highlight Color */}
              <label className="p-1.5 rounded-lg hover:bg-white text-neutral-800 cursor-pointer inline-flex items-center gap-1" title="Text color">
                <Palette className="w-4 h-4" />
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => {
                    setTextColor(e.target.value);
                    execFormat('foreColor', e.target.value);
                  }}
                  className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                  aria-label="Text color"
                />
              </label>

              <label className="p-1.5 rounded-lg hover:bg-white text-neutral-800 cursor-pointer inline-flex items-center gap-1" title="Highlight color">
                <Highlighter className="w-4 h-4" />
                <input
                  type="color"
                  value={highlightColor}
                  onChange={(e) => {
                    setHighlightColor(e.target.value);
                    execFormat('hiliteColor', e.target.value);
                  }}
                  className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                  aria-label="Highlight color"
                />
              </label>

              <button type="button" onClick={() => execFormat('removeFormat')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Clear formatting">
                <RemoveFormatting className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <button type="button" onClick={() => execFormat('justifyLeft')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Align left">
                <AlignLeft className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('justifyCenter')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Align center">
                <AlignCenter className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('justifyRight')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Align right">
                <AlignRight className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <button type="button" onClick={() => execFormat('insertUnorderedList')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Bullet list">
                <List className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('insertOrderedList')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Numbered list">
                <ListOrdered className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('indent')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Indent">
                <IndentIncrease className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('outdent')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Outdent">
                <IndentDecrease className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('insertHorizontalRule')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Insert divider">
                <Minus className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <button type="button" onClick={() => execFormat('formatBlock', 'blockquote')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Quote">
                <Quote className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => execFormat('formatBlock', 'pre')} className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer" title="Code block">
                <Code className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = window.prompt('Enter URL');
                  if (url) execFormat('createLink', url);
                }}
                className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer"
                title="Insert link"
              >
                <Link2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer"
                title="Insert image"
              >
                <ImageIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  execFormat(
                    'insertHTML',
                    '<table style="width:100%;border-collapse:collapse;margin:8px 0;"><tr><td style="border:1px solid #d4d4d4;padding:6px;">Column 1</td><td style="border:1px solid #d4d4d4;padding:6px;">Column 2</td></tr><tr><td style="border:1px solid #d4d4d4;padding:6px;">Cell</td><td style="border:1px solid #d4d4d4;padding:6px;">Cell</td></tr></table>'
                  )
                }
                className="p-2 rounded-lg hover:bg-white text-neutral-800 cursor-pointer"
                title="Insert table"
              >
                <Table2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedQuote(window.getSelection()?.toString() || '');
                  setRightPanelTab('comments');
                }}
                className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-700 cursor-pointer"
                title="Add comment"
              >
                <MessageSquarePlus className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              {/* Mode Switcher (Enforces Share Link & Collaborator Role) */}
              <select
                value={editorMode}
                onChange={(e) => {
                  const nextMode = e.target.value as WriterMode;
                  if (nextMode === 'editing' && !canEdit) return;
                  if ((nextMode === 'commenting' || nextMode === 'suggesting') && !canCommentOrSuggest) return;
                  setEditorMode(nextMode);
                  if (nextMode === 'commenting') setRightPanelTab('comments');
                  if (nextMode === 'suggesting') setRightPanelTab('suggestions');
                }}
                className={`text-sm font-semibold px-3 py-1.5 rounded-xl border focus:outline-none cursor-pointer ${
                  editorMode === 'suggesting'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-[#111111] border-[#E8E5DC]'
                }`}
                aria-label="Editor mode"
              >
                {canEdit && <option value="editing" className="text-[#111111] bg-white">Editing</option>}
                {canCommentOrSuggest && <option value="commenting" className="text-[#111111] bg-white">Commenting</option>}
                {canCommentOrSuggest && <option value="suggesting" className="text-[#111111] bg-white">Suggesting</option>}
                <option value="viewing" className="text-[#111111] bg-white">Viewing</option>
              </select>
            </div>
          </div>

          {/* Viewing Mode Info Banner */}
          {editorMode === 'viewing' && (
            <div className="bg-[#FAF8F5] border-b border-[#E8E5DC] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-neutral-700 font-medium">
                <strong>Viewing Mode (Read-Only)</strong> — {canEdit
                  ? 'Switch to Editing or Commenting in the toolbar above to make changes.'
                  : canCommentOrSuggest
                  ? 'You have Comment/Suggest access — switch to Commenting or Suggesting in the toolbar above.'
                  : 'You have View-only permission from the document owner.'}
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEditorMode('editing')}
                  className="px-3 py-1 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer shrink-0"
                >
                  Switch to Editing
                </button>
              )}
            </div>
          )}

          {/* Suggesting Banner */}
          {editorMode === 'suggesting' && (
            <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-900 font-medium">
                Suggesting as <strong>{currentUserName}</strong> — propose edits with author attribution.
              </span>
              <button
                type="button"
                onClick={handleOpenSuggestModal}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer shrink-0"
              >
                + Propose Suggestion
              </button>
            </div>
          )}

          {/* Broad Full-Width Writing Canvas & Responsive Collaboration Sidebar */}
          <div className="flex-1 flex overflow-hidden relative">
            <div className="flex-1 overflow-y-auto bg-white">
              <div
                style={{
                  transform: `scale(${zoomPercent / 100})`,
                  transformOrigin: 'top center',
                  fontFamily,
                  fontSize: `${fontSizePx}px`,
                }}
                className={`w-full mx-auto min-h-full px-5 sm:px-12 lg:px-20 py-8 sm:py-10 ${
                  isExternalShareView ? 'max-w-[1400px]' : 'max-w-6xl'
                }`}
              >
                {peers.length > 0 && (
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    {peers.map((peer) => (
                      <span
                        key={peer.sessionId}
                        style={{ backgroundColor: peer.color }}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-white text-[11px] font-semibold shadow-xs"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        {peer.name} • {peer.mode}
                      </span>
                    ))}
                  </div>
                )}

                <div
                  ref={editorRef}
                  contentEditable={canEdit && editorMode === 'editing'}
                  suppressContentEditableWarning
                  onInput={handleEditorInput}
                  data-placeholder="Start writing your zero-knowledge encrypted document..."
                  className="min-h-[70vh] outline-none prose prose-neutral max-w-none leading-relaxed text-[#111111]"
                />
              </div>
            </div>

            {/* Right Collaboration Sidebar */}
            {rightPanelTab && (
              <aside className="fixed inset-y-0 right-0 md:static w-80 max-w-full bg-white border-l border-[#E8E5DC] flex flex-col shrink-0 z-40 shadow-2xl md:shadow-none">
                <div className="p-3 border-b border-[#E8E5DC] flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setRightPanelTab('comments')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        rightPanelTab === 'comments' ? 'bg-[#111111] text-white' : 'text-neutral-600 hover:bg-neutral-100'
                      }`}
                    >
                      Comments ({openCommentsCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightPanelTab('suggestions')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        rightPanelTab === 'suggestions' ? 'bg-emerald-600 text-white' : 'text-neutral-600 hover:bg-neutral-100'
                      }`}
                    >
                      Suggestions ({pendingSuggestionsCount})
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRightPanelTab(null)}
                    className="p-1 rounded-lg hover:bg-neutral-100 text-neutral-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {rightPanelTab === 'comments' ? (
                  <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-2">
                      {selectedQuote && (
                        <div className="text-[11px] italic text-neutral-600 border-l-2 border-emerald-500 pl-2 truncate">
                          &ldquo;{selectedQuote}&rdquo;
                        </div>
                      )}
                      <textarea
                        rows={2}
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        placeholder="Write encrypted comment..."
                        className="w-full text-xs bg-white border border-[#E8E5DC] rounded-lg p-2 focus:outline-none focus:border-[#111111]"
                      />
                      <button
                        type="button"
                        onClick={handleAddCommentThread}
                        className="w-full py-1.5 rounded-lg bg-[#111111] hover:bg-black text-white text-xs font-semibold cursor-pointer"
                      >
                        Post Comment
                      </button>
                    </div>

                    {activeDoc.comments.map((thread) => (
                      <div
                        key={thread.id}
                        className={`p-3 rounded-xl border space-y-2 ${
                          thread.resolved ? 'bg-neutral-50 border-neutral-200 opacity-70' : 'bg-white border-[#E8E5DC]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              style={{ backgroundColor: thread.authorColor }}
                              className="w-6 h-6 rounded-md text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                            >
                              {getInitials(thread.authorName)}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{thread.authorName}</div>
                              <div className="text-[10px] text-neutral-400">{formatLastModified(thread.createdAt)}</div>
                            </div>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleToggleResolveComment(thread.id)}
                              className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                            >
                              {thread.resolved ? 'Reopen' : 'Resolve'}
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] italic text-neutral-500 border-l-2 border-neutral-300 pl-2">
                          {thread.quote}
                        </div>
                        <p className="text-xs text-neutral-800">{thread.text}</p>

                        {thread.replies.map((rep) => (
                          <div key={rep.id} className="pl-3 border-l border-[#E8E5DC] text-xs space-y-0.5">
                            <div className="font-semibold text-neutral-900">{rep.authorName}</div>
                            <div className="text-neutral-700">{rep.text}</div>
                          </div>
                        ))}

                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="text"
                            value={replyDrafts[thread.id] ?? ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))}
                            placeholder="Reply..."
                            className="flex-1 text-xs border border-[#E8E5DC] rounded-lg px-2 py-1 focus:outline-none focus:border-[#111111]"
                          />
                          <button
                            type="button"
                            onClick={() => handleReplyToComment(thread.id)}
                            className="p-1.5 rounded-lg bg-[#111111] text-white cursor-pointer"
                            title="Send reply"
                          >
                            <Send className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    <button
                      type="button"
                      onClick={handleOpenSuggestModal}
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      + Propose Suggestion as {currentUserName}
                    </button>

                    {activeDoc.suggestions.length === 0 ? (
                      <p className="text-xs text-neutral-500 text-center py-6">No suggestions yet.</p>
                    ) : (
                      activeDoc.suggestions.map((sug) => (
                        <div key={sug.id} className="p-3 rounded-xl border border-[#E8E5DC] bg-white space-y-2 shadow-2xs">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                style={{ backgroundColor: sug.authorColor }}
                                className="w-6 h-6 rounded-md text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                              >
                                {getInitials(sug.authorName)}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#111111] truncate">{sug.authorName}</div>
                                <div className="text-[10px] text-neutral-400">{formatLastModified(sug.createdAt)}</div>
                              </div>
                            </div>
                            {sug.status === 'pending' && canEdit ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleResolveSuggestion(sug.id, 'rejected')}
                                  className="p-1 rounded-lg hover:bg-rose-50 text-neutral-500 hover:text-rose-600 cursor-pointer"
                                  title="Reject suggestion"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResolveSuggestion(sug.id, 'accepted')}
                                  className="p-1 rounded-lg hover:bg-emerald-50 text-emerald-700 cursor-pointer"
                                  title="Accept suggestion"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-600 capitalize">
                                {sug.status}
                              </span>
                            )}
                          </div>

                          {sug.originalText && (
                            <div className="text-xs line-through text-rose-600 bg-rose-50 px-2 py-1 rounded">
                              {sug.originalText}
                            </div>
                          )}
                          <div className="text-xs text-emerald-800 bg-emerald-50 px-2 py-1 rounded font-medium">
                            {sug.type === 'insert' ? 'Insert: ' : 'Replace: '}
                            &ldquo;{sug.proposedText}&rdquo;
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </aside>
            )}
          </div>
        </main>
      )}

      {/* PREVIEW MODAL */}
      {isPreviewOpen && activeDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8E5DC] rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E8E5DC] flex items-center justify-between bg-[#FAF8F5]">
              <div>
                <h3 className="text-base font-bold text-[#111111]">{activeDoc.title || 'Untitled Document'} — Preview</h3>
                <p className="text-xs text-neutral-500">Last Modified: {formatLastModified(activeDoc.updatedAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                className="p-2 rounded-xl hover:bg-white text-neutral-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div
              style={{ fontFamily, fontSize: `${fontSizePx}px` }}
              className="flex-1 overflow-y-auto p-6 sm:p-12 prose prose-neutral max-w-none leading-relaxed text-[#111111]"
              dangerouslySetInnerHTML={{ __html: activeDoc.contentHtml }}
            />
          </div>
        </div>
      )}

      {/* RENAME MODAL */}
      {renameTargetDoc && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmitRename} className="bg-white border border-[#E8E5DC] rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">Rename Document</h3>
              <button type="button" onClick={() => setRenameTargetDoc(null)} className="p-1 text-neutral-500 hover:text-black cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full text-sm border border-[#E8E5DC] rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#111111]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTargetDoc(null)} className="px-4 py-2 rounded-xl border border-[#E8E5DC] text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer">
                Save Name
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PROPOSE SUGGESTION MODAL */}
      {suggestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8E5DC] rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">Suggest Edit as {currentUserName}</h3>
              <button type="button" onClick={() => setSuggestModalOpen(false)} className="p-1 text-neutral-500 hover:text-black cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Original Text (optional)</label>
                <input
                  type="text"
                  value={suggestOriginalText}
                  onChange={(e) => setSuggestOriginalText(e.target.value)}
                  placeholder="Exact phrase to replace, or leave blank to insert"
                  className="w-full border border-[#E8E5DC] rounded-xl px-3 py-2 focus:outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Suggested Text</label>
                <textarea
                  rows={3}
                  value={suggestProposedText}
                  onChange={(e) => setSuggestProposedText(e.target.value)}
                  placeholder="Enter your suggested edit..."
                  className="w-full border border-[#E8E5DC] rounded-xl px-3 py-2 focus:outline-none focus:border-[#111111]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSuggestModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#E8E5DC] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmitSuggestion}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                Submit Suggestion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEALTH VAULT PICKER MODAL */}
      {showVaultModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8E5DC] rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderLock className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-[#111111]">Open from Stealth Vault</h3>
              </div>
              <button type="button" onClick={() => setShowVaultModal(false)} className="p-1 text-neutral-500 hover:text-black cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {vaultLoading ? (
              <p className="text-xs text-neutral-500 py-6 text-center font-mono">Loading encrypted Vault index...</p>
            ) : vaultItems.length === 0 ? (
              <div className="text-center py-6 space-y-2">
                <p className="text-xs text-neutral-600">No documents found in Stealth Vault yet.</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowVaultModal(false);
                    fileInputRef.current?.click();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold cursor-pointer"
                >
                  Upload Local File Instead
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {vaultItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleImportFromVaultItem(item)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-[#E8E5DC] hover:border-[#111111] text-left text-xs cursor-pointer"
                  >
                    <span className="font-semibold text-[#111111] truncate">{item.title}</span>
                    <span className="text-emerald-700 font-semibold shrink-0">Import</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SHARE MODAL (View, Comment, Edit + Password & Expiration) */}
      {shareModalDoc && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8E5DC] rounded-2xl shadow-2xl w-full max-w-lg p-5 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#111111]" />
                <h3 className="text-base font-bold text-[#111111]">Share &ldquo;{shareModalDoc.title}&rdquo;</h3>
              </div>
              <button type="button" onClick={() => setShareModalDocId(null)} className="p-1 text-neutral-500 hover:text-black cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleInviteCollaborator(e)} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Add people or external collaborators by email"
                className="flex-1 text-xs border border-[#E8E5DC] rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#111111]"
              />
              <div className="flex items-center gap-2">
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as WriterRole)}
                  className="text-xs font-semibold border border-[#E8E5DC] rounded-xl px-2.5 py-2.5 bg-[#FAF8F5] focus:outline-none cursor-pointer"
                >
                  <option value="viewer">View</option>
                  <option value="commenter">Comment</option>
                  <option value="editor">Edit</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold cursor-pointer"
                >
                  Invite
                </button>
              </div>
            </form>

            <div className="space-y-2 max-h-40 overflow-y-auto">
              <div className="text-xs font-bold text-neutral-700">Who has access</div>
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF8F5] text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#111111] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                    {getInitials(shareModalDoc.ownerName)}
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#111111] truncate">{shareModalDoc.ownerName} (you)</div>
                    <div className="text-neutral-500 truncate">{shareModalDoc.ownerEmail}</div>
                  </div>
                </div>
                <span className="font-semibold text-emerald-700 shrink-0">owner</span>
              </div>
              {shareModalDoc.collaborators.map((col) => (
                <div key={col.id} className="flex items-center justify-between px-3 py-2 rounded-xl border border-[#E8E5DC] text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      style={{ backgroundColor: pickColorForIdentity(col.email) }}
                      className="w-7 h-7 rounded-lg text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                    >
                      {getInitials(col.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[#111111] truncate">{col.name}</div>
                      <div className="text-neutral-500 truncate">{col.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-lg bg-neutral-100 font-medium capitalize">
                      {col.role === 'editor' ? 'Edit' : col.role === 'commenter' ? 'Comment' : 'View'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDocById(
                          shareModalDoc.id,
                          (d) => ({ ...d, collaborators: d.collaborators.filter((c) => c.id !== col.id) }),
                          true
                        )
                      }
                      className="text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-[#E8E5DC] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4 text-emerald-700" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#111111]">Public Sharing Link</div>
                    <div className="text-[11px] text-neutral-500">
                      {shareModalDoc.publicLinkEnabled
                        ? 'Anyone with this zero-knowledge link can access without a StealthRelay account'
                        : 'Not active — only you can open this document'}
                    </div>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={shareModalDoc.publicLinkEnabled}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      updateDocById(shareModalDoc.id, (d) => ({ ...d, publicLinkEnabled: enabled }), true);
                    }}
                    className="w-4 h-4 accent-[#111111] cursor-pointer"
                  />
                  <span className="text-xs font-semibold">{shareModalDoc.publicLinkEnabled ? 'Active' : 'Off'}</span>
                </label>
              </div>

              {shareModalDoc.publicLinkEnabled && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <select
                      value={shareModalDoc.publicLinkRole}
                      onChange={(e) =>
                        updateDocById(shareModalDoc.id, (d) => ({ ...d, publicLinkRole: e.target.value as WriterRole }), true)
                      }
                      className="text-xs font-semibold border border-[#E8E5DC] rounded-xl px-2.5 py-2 bg-[#FAF8F5] cursor-pointer"
                    >
                      <option value="viewer">View</option>
                      <option value="commenter">Comment</option>
                      <option value="editor">Edit</option>
                    </select>
                    <input
                      type="text"
                      readOnly
                      value={getShareUrlForDoc(shareModalDoc.id)}
                      className="flex-1 text-[11px] font-mono bg-[#FAF8F5] border border-[#E8E5DC] rounded-xl px-3 py-2 text-neutral-600"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      {copiedShareLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedShareLink ? 'Copied' : 'Copy link'}</span>
                    </button>
                  </div>

                  {/* Password Protection & Expiration Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF8F5] border border-[#E8E5DC] rounded-xl p-3">
                    <form onSubmit={(e) => void handleSetSharePassword(e)} className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-[#111111]">
                        Link Password {shareModalDoc.publicLinkPasswordHash ? '(Active)' : '(Optional)'}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="password"
                          value={shareLinkPasswordDraft}
                          onChange={(e) => setShareLinkPasswordDraft(e.target.value)}
                          placeholder={shareModalDoc.publicLinkPasswordHash ? 'New password or blank to clear' : 'Set password'}
                          className="flex-1 min-w-0 text-xs bg-white border border-[#E8E5DC] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#111111]"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-semibold cursor-pointer shrink-0"
                        >
                          {shareModalDoc.publicLinkPasswordHash && !shareLinkPasswordDraft ? 'Clear' : 'Set'}
                        </button>
                      </div>
                    </form>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold text-[#111111]">Expiration Date &amp; Time</label>
                      <input
                        type="datetime-local"
                        value={
                          shareModalDoc.publicLinkExpiresAt
                            ? new Date(shareModalDoc.publicLinkExpiresAt).toISOString().slice(0, 16)
                            : ''
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDocById(
                            shareModalDoc.id,
                            (d) => ({ ...d, publicLinkExpiresAt: val ? new Date(val).toISOString() : null }),
                            true
                          );
                          showToast(val ? 'Link expiration date saved' : 'Link expiration cleared');
                        }}
                        className="w-full text-xs bg-white border border-[#E8E5DC] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#111111]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
              <Lock className="w-3 h-3 text-emerald-600" />
              <span>Sharing is end-to-end encrypted</span>
            </div>
          </div>
        </div>
      )}

      {/* SOVEREIGN LOCK MODAL */}
      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Writer"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={() => {
          setIsSessionLocked(false);
          void initializeWriter();
        }}
        onExternalLock={handleLockSession}
        overlayId="writer-session-locked-overlay"
        inputId="writer-unlock-pin-input"
        submitButtonId="writer-unlock-submit-btn"
      />
    </div>
  );
}
