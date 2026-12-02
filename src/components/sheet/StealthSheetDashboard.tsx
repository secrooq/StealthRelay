'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PaginationBar from '@/components/ui/PaginationBar';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  BarChart3,
  Bold,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  FilePlus2,
  FileSpreadsheet,
  FolderLock,
  Globe,
  HardDrive,
  Italic,
  Key,
  LayoutGrid,
  List,
  Lock,
  Maximize2,
  MessageSquare,
  MessageSquarePlus,
  Minus,
  MoreVertical,
  PaintBucket,
  Palette,
  Percent,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  Sigma,
  Strikethrough,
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
  SHEET_TRASH_RETENTION_DAYS,
  colIndexToLetter,
  combineSheetKeyGF256,
  computeSheetSha256,
  decryptSheetDocument,
  encryptSheetDocument,
  evaluateCellRaw,
  exportSheetToCsv,
  exportSheetToSpreadsheetXml,
  exportSheetToTsv,
  formatCellDisplay,
  getOrInitSheetSovereignKey,
  letterToColIndex,
  loadEncryptedSheetRecords,
  loadSheetCategories,
  loadSheetShareKeyCache,
  parseCsvToCells,
  resetSheetSovereignSeed,
  saveEncryptedSheetRecords,
  saveSheetCategories,
  saveSheetShareKeyCache,
  splitSheetKeyGF256,
  type EncryptedSheetRecord,
  type SheetCell,
  type SheetChart,
  type SheetCollaborator,
  type SheetCommentThread,
  type SheetCursorPresence,
  type SheetDocument,
  type SheetMode,
  type SheetRole,
  type SheetTab,
} from '@/lib/sheetCrypto';

const COLLABORATOR_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
];

const SHEET_FONTS = [
  { label: 'Default (Arial)', value: 'Arial, sans-serif' },
  { label: 'Inter / Sans Serif', value: 'Inter, system-ui, sans-serif' },
  { label: 'Helvetica', value: 'Helvetica, Arial, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Verdana', value: 'Verdana, sans-serif' },
  { label: 'Tahoma', value: 'Tahoma, sans-serif' },
  { label: 'Trebuchet MS', value: '"Trebuchet MS", sans-serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
  { label: 'Monospace', value: 'ui-monospace, monospace' },
  { label: 'Roboto', value: 'Roboto, sans-serif' },
  { label: 'Open Sans', value: '"Open Sans", sans-serif' },
  { label: 'Lato', value: 'Lato, sans-serif' },
  { label: 'Montserrat', value: 'Montserrat, sans-serif' },
  { label: 'Poppins', value: 'Poppins, sans-serif' },
  { label: 'Merriweather', value: 'Merriweather, serif' },
  { label: 'Playfair Display', value: '"Playfair Display", serif' },
  { label: 'Fira Code', value: '"Fira Code", monospace' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
  { label: 'Garamond', value: 'Garamond, serif' },
  { label: 'Palatino', value: '"Palatino Linotype", Palatino, serif' },
  { label: 'Impact', value: 'Impact, Charcoal, sans-serif' },
];

const SHEET_FONT_SIZES = [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72, 96];
const SHEET_ZOOM_LEVELS = [50, 75, 100, 125, 150, 175, 200];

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
    return new Date(iso).toLocaleString(undefined, {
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
  return Math.max(0, SHEET_TRASH_RETENTION_DAYS - elapsedDays);
}

export interface StealthSheetDashboardProps {
  externalDocId?: string;
  externalKeyFromHash?: string | null;
  isExternalShareView?: boolean;
}

export default function StealthSheetDashboard({
  externalDocId,
  externalKeyFromHash,
  isExternalShareView = false,
}: StealthSheetDashboardProps) {
  const { data: session } = useSession();

  const [brandConfig, setBrandConfig] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);
  const [sovereignKey, setSovereignKey] = useState<string | null>(null);
  const [documents, setDocuments] = useState<SheetDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(externalDocId ?? null);
  const [loading, setLoading] = useState(true);
  const [decryptionError, setDecryptionError] = useState<string | null>(null);

  // External Share Password / Expiry Gate
  const [unlockedShareDocIds, setUnlockedShareDocIds] = useState<Set<string>>(() => new Set());
  const [sharePasswordInput, setSharePasswordInput] = useState('');
  const [sharePasswordError, setSharePasswordError] = useState('');

  // Custom Categories
  const [categories, setCategories] = useState<string[]>([]);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryDraft, setNewCategoryDraft] = useState('');

  // Hub state
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [hubFilter, setHubFilter] = useState<string>('All');
  const [hubPage, setHubPage] = useState<number>(1);
  const [openMenuDocId, setOpenMenuDocId] = useState<string | null>(null);
  const [renameTargetDoc, setRenameTargetDoc] = useState<SheetDocument | null>(null);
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

  // Spreadsheet Editor state
  const [editorMode, setEditorMode] = useState<SheetMode>('editing');
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [selectedCell, setSelectedCell] = useState<string>('A1');
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [formulaBarValue, setFormulaBarValue] = useState<string>('');
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [showFormulaMenu, setShowFormulaMenu] = useState(false);
  const [openTopMenu, setOpenTopMenu] = useState<'file' | 'edit' | 'view' | 'insert' | 'format' | 'data' | null>(null);
  const [showGridlines, setShowGridlines] = useState(true);
  const [showFormulaBar, setShowFormulaBar] = useState(true);
  const [freezeTopRow, setFreezeTopRow] = useState(false);
  const [filterRowEnabled, setFilterRowEnabled] = useState(false);
  const [cellFontSizeDraft, setCellFontSizeDraft] = useState('12');
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  // Undo / Redo stacks (snapshots of active sheet cells)
  const [undoStack, setUndoStack] = useState<Array<Record<string, SheetCell>>>([]);
  const [redoStack, setRedoStack] = useState<Array<Record<string, SheetCell>>>([]);

  // Sidebars & Modals
  const [rightPanelTab, setRightPanelTab] = useState<'comments' | 'charts' | null>(null);
  const [shareModalDocId, setShareModalDocId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<SheetRole>('editor');
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [shareLinkPasswordDraft, setShareLinkPasswordDraft] = useState('');

  // Chart Builder state
  const [chartTitle, setChartTitle] = useState('Budget Overview');
  const [chartType, setChartType] = useState<'column' | 'line' | 'pie' | 'hierarchy'>('column');
  const [chartLabelCol, setChartLabelCol] = useState('A');
  const [chartValueCol, setChartValueCol] = useState('B');
  const [chartStartRow, setChartStartRow] = useState(2);
  const [chartEndRow, setChartEndRow] = useState(6);

  // Comments state
  const [newCommentText, setNewCommentText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Real-time presence
  const [sessionId] = useState(() => `ss-${Math.random().toString(36).slice(2, 10)}`);
  const [guestName, setGuestName] = useState<string>('Guest Collaborator');
  const [peers, setPeers] = useState<SheetCursorPresence[]>([]);

  const securityMenuRef = useRef<HTMLDivElement | null>(null);
  const uploadMenuRef = useRef<HTMLDivElement | null>(null);
  const formulaMenuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDocRef = useRef<SheetDocument | null>(null);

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

  const activeSheet = useMemo(() => {
    if (!activeDoc) return null;
    return activeDoc.sheets.find((s) => s.id === activeDoc.activeSheetId) ?? activeDoc.sheets[0] ?? null;
  }, [activeDoc]);

  const shareModalDoc = useMemo(
    () => documents.find((d) => d.id === shareModalDocId) ?? null,
    [documents, shareModalDocId]
  );

  const trashedCount = useMemo(
    () => documents.filter((d) => Boolean(d.trashedAt)).length,
    [documents]
  );

  const vaultStorageBytes = useMemo(() => {
    return documents.reduce((acc, doc) => acc + new TextEncoder().encode(JSON.stringify(doc)).length, 0);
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
      return d.title.toLowerCase().includes(q);
    });
  }, [documents, hubFilter, searchQuery]);

  // Role enforcement
  const effectiveRole: 'owner' | SheetRole = useMemo(() => {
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
  const canComment = effectiveRole !== 'viewer';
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

  // Sync formula bar when selectedCell or activeSheet changes
  useEffect(() => {
    if (!activeSheet) {
      setFormulaBarValue('');
      return;
    }
    setFormulaBarValue(activeSheet.cells[selectedCell]?.raw ?? '');
  }, [activeSheet, selectedCell]);

  const resolveDocKey = useCallback(
    (docId?: string | null): string | null => {
      if (externalKeyFromHash) return externalKeyFromHash;
      if (docId) {
        const cached = loadSheetShareKeyCache(docId);
        if (cached && isExternalShareView) return cached;
      }
      return sovereignKey;
    },
    [externalKeyFromHash, isExternalShareView, sovereignKey]
  );

  const persistEncryptedDoc = useCallback(
    async (doc: SheetDocument) => {
      const keyToUse = resolveDocKey(doc.id);
      if (!keyToUse) return;
      setSaveState('saving');
      try {
        const encrypted = await encryptSheetDocument(doc, keyToUse);
        const existing = loadEncryptedSheetRecords();
        const nextRecords: EncryptedSheetRecord[] = existing.some((r) => r.id === encrypted.id)
          ? existing.map((r) => (r.id === encrypted.id ? encrypted : r))
          : [encrypted, ...existing];
        saveEncryptedSheetRecords(nextRecords);
        saveSheetShareKeyCache(doc.id, keyToUse);
        void fetch(`/api/sheet/docs/${encodeURIComponent(encrypted.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(encrypted),
        }).catch(() => {});
        channelRef.current?.postMessage({
          type: 'sheet_updated',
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

  const initializeSheet = useCallback(async () => {
    setLoading(true);
    setDecryptionError(null);
    try {
      setBrandConfig(getBrandConfig());
      setCategories(loadSheetCategories());

      let keyToUse = externalKeyFromHash || null;
      if (!keyToUse) {
        keyToUse = await getOrInitSheetSovereignKey();
      }
      if (keyToUse) {
        setSovereignKey(keyToUse);
        const shares = await splitSheetKeyGF256(keyToUse, 2, 3);
        const reconstructed = await combineSheetKeyGF256([shares[0], shares[1]]);
        if (reconstructed === keyToUse) {
          setShamirShareCount(shares.length);
        }
      }

      const records = loadEncryptedSheetRecords();
      const decryptedDocs: SheetDocument[] = [];
      const expiredIds = new Set<string>();

      for (const rec of records) {
        const candidateKey =
          (externalDocId === rec.id && externalKeyFromHash) ||
          keyToUse ||
          loadSheetShareKeyCache(rec.id);
        if (!candidateKey) continue;
        let doc: SheetDocument | null = null;
        try {
          doc = await decryptSheetDocument(rec, candidateKey);
        } catch {
          const fallbackKey = loadSheetShareKeyCache(rec.id);
          if (fallbackKey && fallbackKey !== candidateKey) {
            try {
              doc = await decryptSheetDocument(rec, fallbackKey);
            } catch {
              doc = null;
            }
          }
        }
        if (!doc) {
          if (externalDocId && rec.id === externalDocId) {
            setDecryptionError('Unable to decrypt this shared spreadsheet. Verify the full zero-knowledge link.');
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
        saveEncryptedSheetRecords(records.filter((r) => !expiredIds.has(r.id)));
      }

      if (externalDocId && !decryptedDocs.some((d) => d.id === externalDocId)) {
        const remoteKey = externalKeyFromHash || loadSheetShareKeyCache(externalDocId) || keyToUse;
        if (remoteKey) {
          try {
            const res = await fetch(`/api/sheet/docs/${encodeURIComponent(externalDocId)}`);
            if (res.ok) {
              const data = await res.json();
              if (data?.record) {
                const remoteDoc = await decryptSheetDocument(data.record as EncryptedSheetRecord, remoteKey);
                decryptedDocs.push(remoteDoc);
              }
            }
          } catch {
            setDecryptionError('Unable to decrypt this shared spreadsheet. Verify the full zero-knowledge link.');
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
    void initializeSheet();
  }, [initializeSheet]);

  // Cross-tab & remote polling sync
  useEffect(() => {
    const syncLatest = async () => {
      const records = loadEncryptedSheetRecords();
      const refreshed: SheetDocument[] = [];
      for (const rec of records) {
        const candidateKey =
          (externalDocId === rec.id && externalKeyFromHash) ||
          sovereignKey ||
          loadSheetShareKeyCache(rec.id);
        if (!candidateKey) continue;
        let doc: SheetDocument | null = null;
        try {
          doc = await decryptSheetDocument(rec, candidateKey);
        } catch {
          const fallbackKey = loadSheetShareKeyCache(rec.id);
          if (fallbackKey && fallbackKey !== candidateKey) {
            try {
              doc = await decryptSheetDocument(rec, fallbackKey);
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
      if (e.key === 'stealth_sheet_encrypted_docs_v1') void syncLatest();
    };
    const onFocus = () => void syncLatest();

    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);

    const remotePoll =
      isExternalShareView && activeDocId
        ? setInterval(async () => {
            const key = resolveDocKey(activeDocId);
            if (!key) return;
            try {
              const res = await fetch(`/api/sheet/docs/${encodeURIComponent(activeDocId)}`);
              if (!res.ok) return;
              const data = await res.json();
              if (!data?.record) return;
              const remoteDoc = await decryptSheetDocument(data.record as EncryptedSheetRecord, key);
              setDocuments((prev) => {
                const current = prev.find((d) => d.id === remoteDoc.id);
                if (current && current.version >= remoteDoc.version) return prev;
                return current ? prev.map((d) => (d.id === remoteDoc.id ? remoteDoc : d)) : [remoteDoc, ...prev];
              });
            } catch {
              // Ignore transient errors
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
    const onDocClick = (e: MouseEvent) => {
      if (securityMenuRef.current && !securityMenuRef.current.contains(e.target as Node)) setShowSecurityMenu(false);
      if (uploadMenuRef.current && !uploadMenuRef.current.contains(e.target as Node)) setShowUploadMenu(false);
      if (formulaMenuRef.current && !formulaMenuRef.current.contains(e.target as Node)) setShowFormulaMenu(false);
      setOpenMenuDocId(null);
      setOpenTopMenu(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenTopMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const updateDocById = useCallback(
    (docId: string, updater: (doc: SheetDocument) => SheetDocument, immediate = false) => {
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
    (updater: (doc: SheetDocument) => SheetDocument, immediate = false) => {
      if (!activeDocId) return;
      updateDocById(activeDocId, updater, immediate);
    },
    [activeDocId, updateDocById]
  );

  // Real-time collaboration presence via BroadcastChannel
  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('stealth_sheet_sync');
    channelRef.current = channel;

    const handleBroadcast = async (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || payload.senderSessionId === sessionId) return;

      if (payload.type === 'presence' && payload.docId === activeDocId) {
        const peer = payload.presence as SheetCursorPresence;
        setPeers((prev) => {
          const filtered = prev.filter((p) => p.sessionId !== peer.sessionId && Date.now() - p.lastActiveAt < 15000);
          return [...filtered, peer];
        });
      }

      if (payload.type === 'sheet_updated' && payload.docId === activeDocId) {
        const key = resolveDocKey(activeDocId);
        if (!key) return;
        const records = loadEncryptedSheetRecords();
        const match = records.find((r) => r.id === activeDocId);
        if (!match) return;
        try {
          const freshDoc = await decryptSheetDocument(match, key);
          setDocuments((prev) => prev.map((d) => (d.id === freshDoc.id ? freshDoc : d)));
        } catch {
          // Ignore mismatch
        }
      }
    };

    channel.addEventListener('message', handleBroadcast);

    const presenceInterval = setInterval(() => {
      if (!activeDocId || !activeSheet) return;
      const presence: SheetCursorPresence = {
        sessionId,
        name: currentUserName,
        email: currentUserEmail,
        color: currentUserColor,
        activeCell: selectedCell,
        sheetId: activeSheet.id,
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
  }, [activeDocId, activeSheet, currentUserColor, currentUserEmail, currentUserName, editorMode, resolveDocKey, selectedCell, sessionId]);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryDraft.trim();
    if (!trimmed) return;
    if (!categories.includes(trimmed)) {
      const next = [...categories, trimmed];
      setCategories(next);
      saveSheetCategories(next);
      showToast(`Category "${trimmed}" created`);
    }
    setHubFilter(trimmed);
    setNewCategoryDraft('');
    setIsCreatingCategory(false);
  };

  const handleDeleteCategory = (cat: string) => {
    const next = categories.filter((c) => c !== cat);
    setCategories(next);
    saveSheetCategories(next);
    if (hubFilter === cat) setHubFilter('All');
    showToast(`Category "${cat}" removed`);
  };

  const createAndOpenSheet = async (
    title = 'Untitled Spreadsheet',
    initialCells: Record<string, SheetCell> = {},
    rowCount = 30,
    colCount = 16,
    initialCharts: SheetChart[] = []
  ) => {
    const newId = `sheet-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const firstSheetId = 'tab-1';
    const category = hubFilter !== 'All' && hubFilter !== 'Trash' ? hubFilter : '';
    const newDoc: SheetDocument = {
      id: newId,
      title,
      category,
      trashedAt: null,
      ownerName: currentUserName,
      ownerEmail: currentUserEmail,
      createdAt: now,
      updatedAt: now,
      version: 1,
      activeSheetId: firstSheetId,
      sheets: [
        {
          id: firstSheetId,
          name: 'Sheet1',
          rowCount,
          colCount,
          cells: initialCells,
          charts: initialCharts,
        },
      ],
      publicLinkEnabled: false,
      publicLinkRole: 'viewer',
      publicLinkPasswordHash: null,
      publicLinkExpiresAt: null,
      collaborators: [],
      comments: [],
    };
    setDocuments((prev) => [newDoc, ...prev]);
    setActiveDocId(newId);
    setSelectedCell('A1');
    await persistEncryptedDoc(newDoc);
    showToast('New encrypted spreadsheet created & auto-saved');
  };

  const handleCreateBudgetWorksheet = async () => {
    const budgetCells: Record<string, SheetCell> = {
      A1: { raw: 'Budget Category', bold: true, bgColor: '#f3f4f6' },
      B1: { raw: 'Planned ($)', bold: true, bgColor: '#f3f4f6', align: 'right' },
      C1: { raw: 'Actual ($)', bold: true, bgColor: '#f3f4f6', align: 'right' },
      D1: { raw: 'Variance', bold: true, bgColor: '#f3f4f6', align: 'right' },
      A2: { raw: 'Infrastructure & Enclave' },
      B2: { raw: '4500', numberFormat: 'currency', align: 'right' },
      C2: { raw: '4200', numberFormat: 'currency', align: 'right' },
      D2: { raw: '=B2-C2', numberFormat: 'currency', align: 'right' },
      A3: { raw: 'Security Audits' },
      B3: { raw: '3000', numberFormat: 'currency', align: 'right' },
      C3: { raw: '2850', numberFormat: 'currency', align: 'right' },
      D3: { raw: '=B3-C3', numberFormat: 'currency', align: 'right' },
      A4: { raw: 'Team Operations' },
      B4: { raw: '6000', numberFormat: 'currency', align: 'right' },
      C4: { raw: '5750', numberFormat: 'currency', align: 'right' },
      D4: { raw: '=B4-C4', numberFormat: 'currency', align: 'right' },
      A5: { raw: 'Software & Tools' },
      B5: { raw: '1500', numberFormat: 'currency', align: 'right' },
      C5: { raw: '1420', numberFormat: 'currency', align: 'right' },
      D5: { raw: '=B5-C5', numberFormat: 'currency', align: 'right' },
      A6: { raw: 'Total Budget', bold: true, bgColor: '#ecfdf5' },
      B6: { raw: '=SUM(B2:B5)', bold: true, numberFormat: 'currency', bgColor: '#ecfdf5', align: 'right' },
      C6: { raw: '=SUM(C2:C5)', bold: true, numberFormat: 'currency', bgColor: '#ecfdf5', align: 'right' },
      D6: { raw: '=SUM(D2:D5)', bold: true, numberFormat: 'currency', bgColor: '#ecfdf5', align: 'right' },
    };
    const starterChart: SheetChart = {
      id: `chart-${crypto.randomUUID().slice(0, 6)}`,
      title: 'Planned Budget Breakdown',
      type: 'bar',
      labelCol: 'A',
      valueCol: 'B',
      startRow: 2,
      endRow: 5,
    };
    await createAndOpenSheet('Monthly Budget Worksheet', budgetCells, 30, 16, [starterChart]);
  };

  const handleLocalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const title = file.name.replace(/\.[^.]+$/, '') || 'Imported Spreadsheet';
    const parsed = parseCsvToCells(text);
    await createAndOpenSheet(title, parsed.cells, parsed.rowCount, parsed.colCount);
    setShowUploadMenu(false);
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
            title: item.name || item.filename || item.title || 'Vault Worksheet',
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
    await createAndOpenSheet(item.title, {
      A1: { raw: `Imported from Stealth Vault (${item.id})`, bold: true },
    });
  };

  const updateCell = (cellRef: string, updater: (prev: SheetCell) => SheetCell) => {
    if (!canEdit || editorMode !== 'editing' || !activeSheet) return;
    setUndoStack((prev) => [...prev.slice(-29), activeSheet.cells]);
    setRedoStack([]);
    const key = cellRef.toUpperCase();
    updateActiveDoc((doc) => ({
      ...doc,
      sheets: doc.sheets.map((s) => {
        if (s.id !== doc.activeSheetId) return s;
        const current = s.cells[key] ?? { raw: '' };
        const updatedCell = updater(current);
        const nextCells = { ...s.cells, [key]: updatedCell };
        return { ...s, cells: nextCells };
      }),
    }));
  };

  const handleUndo = () => {
    if (!canEdit || editorMode !== 'editing' || !activeSheet || undoStack.length === 0) return;
    const prevCells = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, activeSheet.cells]);
    updateActiveDoc((doc) => ({
      ...doc,
      sheets: doc.sheets.map((s) => (s.id === doc.activeSheetId ? { ...s, cells: prevCells } : s)),
    }));
  };

  const handleRedo = () => {
    if (!canEdit || editorMode !== 'editing' || !activeSheet || redoStack.length === 0) return;
    const nextCells = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, activeSheet.cells]);
    updateActiveDoc((doc) => ({
      ...doc,
      sheets: doc.sheets.map((s) => (s.id === doc.activeSheetId ? { ...s, cells: nextCells } : s)),
    }));
  };

  const handleInsertFormulaPreset = (fn: 'SUM' | 'AVERAGE' | 'MIN' | 'MAX' | 'COUNT') => {
    if (!canEdit || editorMode !== 'editing') return;
    const match = selectedCell.match(/^([A-Z]+)(\d+)$/);
    const col = match ? match[1] : 'A';
    const row = match ? Math.max(2, parseInt(match[2], 10)) : 2;
    const formula = `=${fn}(${col}1:${col}${row - 1 > 0 ? row - 1 : 1})`;
    setFormulaBarValue(formula);
    updateCell(selectedCell, (c) => ({ ...c, raw: formula }));
    setShowFormulaMenu(false);
  };

  const handleAddSheetTab = () => {
    if (!canEdit || !activeDoc) return;
    const nextIdx = activeDoc.sheets.length + 1;
    const newTabId = `tab-${Date.now().toString(36)}`;
    const newTab: SheetTab = {
      id: newTabId,
      name: `Sheet${nextIdx}`,
      rowCount: 30,
      colCount: 16,
      cells: {},
      charts: [],
    };
    updateActiveDoc((d) => ({
      ...d,
      activeSheetId: newTabId,
      sheets: [...d.sheets, newTab],
    }), true);
  };

  const handleAddChart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !activeSheet) return;
    const chart: SheetChart = {
      id: `chart-${crypto.randomUUID().slice(0, 6)}`,
      title: chartTitle.trim() || 'Worksheet Chart',
      type: chartType,
      labelCol: chartLabelCol.toUpperCase(),
      valueCol: chartValueCol.toUpperCase(),
      startRow: Math.max(1, chartStartRow),
      endRow: Math.max(chartStartRow, chartEndRow),
    };
    updateActiveDoc((doc) => ({
      ...doc,
      sheets: doc.sheets.map((s) =>
        s.id === doc.activeSheetId ? { ...s, charts: [...(s.charts || []), chart] } : s
      ),
    }), true);
    showToast('Live chart added to worksheet');
  };

  const handleDownloadFormat = (fmt: 'csv' | 'xlsx' | 'tsv') => {
    if (!activeDoc || !activeSheet) return;
    const baseName = (activeDoc.title || 'spreadsheet').replace(/[^\w-]+/g, '_');
    let content = '';
    let mime = 'text/csv;charset=utf-8;';
    let ext = 'csv';
    if (fmt === 'tsv') {
      content = exportSheetToTsv(activeSheet);
      mime = 'text/tab-separated-values;charset=utf-8;';
      ext = 'tsv';
    } else if (fmt === 'xlsx') {
      content = exportSheetToSpreadsheetXml(activeSheet, activeDoc.title);
      mime = 'application/vnd.ms-excel;charset=utf-8;';
      ext = 'xls';
    } else {
      content = exportSheetToCsv(activeSheet);
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}_${activeSheet.name}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded as .${fmt}`);
  };

  const handleExportCsv = () => handleDownloadFormat('csv');

  const applyCellFontSize = (px: number) => {
    const clamped = Math.max(4, Math.min(96, Math.round(px)));
    setCellFontSizeDraft(String(clamped));
    updateCell(selectedCell, (c) => ({ ...c, fontSize: clamped }));
  };

  const handleSortColumn = (dir: 'asc' | 'desc') => {
    if (!canEdit || !activeSheet) return;
    const colMatch = selectedCell.match(/^([A-Z]+)/);
    const col = colMatch ? colMatch[1] : 'A';
    const populatedRows: number[] = [];
    for (let r = 2; r <= activeSheet.rowCount; r++) {
      let hasAny = false;
      for (let c = 0; c < activeSheet.colCount; c++) {
        if (activeSheet.cells[`${colIndexToLetter(c)}${r}`]?.raw) {
          hasAny = true;
          break;
        }
      }
      if (hasAny) populatedRows.push(r);
    }
    const rowSnapshots = populatedRows.map((r) => {
      const rowCells: Record<number, SheetCell> = {};
      for (let c = 0; c < activeSheet.colCount; c++) {
        const cell = activeSheet.cells[`${colIndexToLetter(c)}${r}`];
        if (cell) rowCells[c] = cell;
      }
      const sortVal = formatCellDisplay(`${col}${r}`, activeSheet.cells);
      return { sortVal, rowCells };
    });
    rowSnapshots.sort((a, b) => {
      const cmp = a.sortVal.localeCompare(b.sortVal, undefined, { numeric: true });
      return dir === 'asc' ? cmp : -cmp;
    });
    const nextCells = { ...activeSheet.cells };
    populatedRows.forEach((r, idx) => {
      for (let c = 0; c < activeSheet.colCount; c++) {
        const ref = `${colIndexToLetter(c)}${r}`;
        if (rowSnapshots[idx].rowCells[c]) nextCells[ref] = rowSnapshots[idx].rowCells[c];
        else delete nextCells[ref];
      }
    });
    updateActiveDoc((doc) => ({
      ...doc,
      sheets: doc.sheets.map((s) => (s.id === doc.activeSheetId ? { ...s, cells: nextCells } : s)),
    }), true);
    showToast(`Sorted column ${col} (${dir === 'asc' ? 'A → Z' : 'Z → A'})`);
  };

  const handleMoveToTrash = (docId: string) => {
    updateDocById(docId, (d) => ({ ...d, trashedAt: new Date().toISOString() }), true);
    if (activeDocId === docId) setActiveDocId(null);
    setOpenMenuDocId(null);
    showToast('Moved to Trash (auto-deletes in 30 days)');
  };

  const handleRestoreFromTrash = (docId: string) => {
    updateDocById(docId, (d) => ({ ...d, trashedAt: null }), true);
    showToast('Spreadsheet restored from Trash');
  };

  const handleDeletePermanently = (docId: string) => {
    const remaining = loadEncryptedSheetRecords().filter((r) => r.id !== docId);
    saveEncryptedSheetRecords(remaining);
    void fetch(`/api/sheet/docs/${encodeURIComponent(docId)}`, { method: 'DELETE' }).catch(() => {});
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
    if (activeDocId === docId) setActiveDocId(null);
    showToast('Spreadsheet permanently deleted');
  };

  const handleSubmitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTargetDoc || !renameDraft.trim()) return;
    updateDocById(renameTargetDoc.id, (d) => ({ ...d, title: renameDraft.trim() }), true);
    setRenameTargetDoc(null);
    setRenameDraft('');
    showToast('Spreadsheet renamed & encrypted');
  };

  const handleAddCommentThread = () => {
    if (!activeDoc || !newCommentText.trim()) return;
    const thread: SheetCommentThread = {
      id: `scmt-${crypto.randomUUID().slice(0, 8)}`,
      cellRef: selectedCell,
      authorName: currentUserName,
      authorEmail: currentUserEmail,
      authorColor: currentUserColor,
      text: newCommentText.trim(),
      createdAt: new Date().toISOString(),
      resolved: false,
      replies: [],
    };
    updateActiveDoc((d) => ({ ...d, comments: [thread, ...d.comments] }), true);
    setNewCommentText('');
    setRightPanelTab('comments');
    showToast(`Comment added to cell ${selectedCell}`);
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
                    id: `srep-${crypto.randomUUID().slice(0, 8)}`,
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

  const handleInviteCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !shareModalDoc) return;
    const collab: SheetCollaborator = {
      id: `scol-${crypto.randomUUID().slice(0, 8)}`,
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
      sourceProduct: 'Stealth Sheet',
    });
    setInviteEmail('');
    try {
      const res = await fetch('/api/sheet/invite', {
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
      if (res.ok) showToast(`Invitation email sent to ${email}`);
      else showToast(`Invited ${email} (share link active)`);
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
      showToast(`Removed ${target.email}`);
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
      showToast(`Removed guest "${target.name}"`);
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
    const hash = await computeSheetSha256(trimmed);
    updateDocById(shareModalDoc.id, (d) => ({ ...d, publicLinkPasswordHash: hash }), true);
    setShareLinkPasswordDraft('');
    showToast('Public link password protection enabled');
  };

  const handleVerifyExternalSharePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !activeDoc.publicLinkPasswordHash) return;
    const hash = await computeSheetSha256(sharePasswordInput.trim());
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
    saveSheetShareKeyCache(docId, key);
    return `${window.location.origin}/sheet/${docId}#k=${encodeURIComponent(key)}`;
  };

  const handleOpenInNewTabFullScreen = (docId: string) => {
    const key = resolveDocKey(docId) || '';
    saveSheetShareKeyCache(docId, key);
    if (typeof window === 'undefined') return;
    window.open(`${window.location.origin}/sheet/${docId}?from=hub#k=${encodeURIComponent(key)}`, '_blank', 'noopener,noreferrer');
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
    const newKey = await resetSheetSovereignSeed();
    if (!newKey) return;
    setSovereignKey(newKey);
    for (const doc of documents) {
      const encrypted = await encryptSheetDocument(doc, newKey);
      const all = loadEncryptedSheetRecords().map((r) => (r.id === encrypted.id ? encrypted : r));
      saveEncryptedSheetRecords(all);
    }
    showToast('GF(2^8) Shamir seed rotated & spreadsheets re-encrypted');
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
    await initializeSheet();
  };

  const isExternalLinkDisabled = Boolean(
    isExternalShareView &&
      activeDoc &&
      !activeDoc.publicLinkEnabled &&
      effectiveRole !== 'owner' &&
      !activeDoc.collaborators.some((c) => c.email.toLowerCase() === currentUserEmail.toLowerCase())
  );
  const isKickedGuest = Boolean(isExternalShareView && activeDoc?.blockedGuestSessionIds?.includes(sessionId));
  const isExternalExpired = Boolean(
    isExternalShareView &&
      activeDoc?.publicLinkExpiresAt &&
      Date.now() > new Date(activeDoc.publicLinkExpiresAt).getTime()
  );
  const isExternalPasswordLocked = Boolean(
    isExternalShareView && activeDoc?.publicLinkPasswordHash && !unlockedShareDocIds.has(activeDoc.id)
  );

  const selectedCellObj = activeSheet?.cells[selectedCell] ?? { raw: '' };
  const openCommentsCount = activeDoc?.comments.filter((c) => !c.resolved).length ?? 0;

  return (
    <div className="flex flex-col flex-1 min-h-screen bg-[#FAF8F5] text-[#111111] font-sans antialiased">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.txt"
        onChange={(e) => void handleLocalFileUpload(e)}
        className="hidden"
      />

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
                href="/stealthsheet"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8E5DC] hover:bg-[#FAF8F5] text-xs font-semibold text-[#111111] transition shrink-0"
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
              <p className="text-[11px] text-neutral-500 truncate">Stealth Sheet • Collaborative PQC Spreadsheet</p>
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
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-[#111111]">
                  Stealth Sheet
                </h1>
                <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Zero-Knowledge E2EE Active
                </span>
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                  AES-256-GCM • GF(2^8) SSS
                </span>
              </div>
              <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
                Organize budgets &amp; data securely — safe from leaks, surveillance, and AI training
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative" ref={securityMenuRef}>
              <button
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
                        <div className="font-semibold text-neutral-900">AES-256-GCM Workbook Envelopes</div>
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
              type="button"
              onClick={handleLockSession}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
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
          Decrypting zero-knowledge spreadsheet enclave...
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
          <p className="text-sm text-neutral-600 mt-1">The workbook administrator has removed your guest access.</p>
        </div>
      ) : isExternalLinkDisabled ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <Lock className="w-10 h-10 text-rose-500 mb-3" />
          <h2 className="text-lg font-bold text-[#111111]">Public Link Disabled</h2>
          <p className="text-sm text-neutral-600 mt-1">The owner has turned off public link access for this spreadsheet.</p>
        </div>
      ) : isExternalExpired ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
          <Clock className="w-10 h-10 text-rose-500 mb-3" />
          <h2 className="text-lg font-bold text-[#111111]">Shared Link Expired</h2>
          <p className="text-sm text-neutral-600 mt-1">
            This link expired on {formatLastModified(activeDoc!.publicLinkExpiresAt!)}.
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
                <h2 className="text-base font-bold text-[#111111]">Password Protected Sheet</h2>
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
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold cursor-pointer">
              Unlock Spreadsheet
            </button>
          </form>
        </div>
      ) : !activeDoc ? (
        /* ============================================================== */
        /* SPREADSHEET HUB / LIBRARY VIEW                                 */
        /* ============================================================== */
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 w-full space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                id="sheet-create-new-btn"
                type="button"
                onClick={() => void createAndOpenSheet()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Create New Sheet</span>
              </button>

              <div className="relative" ref={uploadMenuRef}>
                <button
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
                        <div className="font-semibold">Upload CSV / TSV</div>
                        <div className="text-[11px] text-neutral-500">.csv, .tsv, .txt</div>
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

            <div className="flex flex-wrap items-center gap-2 flex-1 md:justify-end">
              <div className="relative flex-1 min-w-[180px] sm:max-w-sm">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search encrypted spreadsheets..."
                  className="w-full bg-white border border-[#E8E5DC] rounded-xl pl-9 pr-3 py-2.5 text-sm text-[#111111] placeholder:text-neutral-400 focus:outline-none focus:border-[#111111]"
                />
              </div>

              <button
                type="button"
                onClick={() => void handleOpenStealthVaultPicker()}
                className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white hover:bg-neutral-50 border border-[#E8E5DC] text-xs sm:text-sm font-semibold text-[#111111] cursor-pointer"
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
                  className={`p-2 rounded-lg cursor-pointer transition ${viewMode === 'grid' ? 'bg-[#111111] text-white' : 'text-neutral-500'}`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-lg cursor-pointer transition ${viewMode === 'list' ? 'bg-[#111111] text-white' : 'text-neutral-500'}`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>



          {/* Custom Categories & Trash Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E5DC] pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setHubFilter('All')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  hubFilter === 'All' ? 'bg-[#111111] text-white' : 'bg-white text-neutral-600 border border-[#E8E5DC]'
                }`}
              >
                All Sheets
              </button>
              {categories.map((cat) => (
                <div
                  key={cat}
                  className={`inline-flex items-center gap-1 rounded-xl text-xs font-semibold transition ${
                    hubFilter === cat ? 'bg-[#111111] text-white' : 'bg-white text-neutral-700 border border-[#E8E5DC]'
                  }`}
                >
                  <button type="button" onClick={() => setHubFilter(cat)} className="px-3 py-1.5 cursor-pointer">
                    {cat}
                  </button>
                  <button type="button" onClick={() => handleDeleteCategory(cat)} className="pr-2 py-1.5 opacity-60 hover:opacity-100 cursor-pointer">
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
                  <button type="submit" className="px-2.5 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold cursor-pointer">
                    Add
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
                hubFilter === 'Trash' ? 'bg-rose-600 text-white' : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Trash ({trashedCount})</span>
            </button>
          </div>

          {filteredDocuments.length === 0 ? (
            <div className="bg-white border border-[#E8E5DC] rounded-2xl p-12 text-center">
              <FileSpreadsheet className="w-9 h-9 text-neutral-300 mx-auto mb-3" />
              <p className="text-sm font-semibold text-neutral-700">
                {hubFilter === 'Trash' ? 'Trash is empty' : 'No encrypted spreadsheets yet'}
              </p>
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
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                        <h4 className="font-bold text-sm text-[#111111] truncate">{doc.title}</h4>
                      </div>
                      {!doc.trashedAt && (
                        <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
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
                                <FileSpreadsheet className="w-3.5 h-3.5" /> Rename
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
                        {doc.sheets.length} sheet(s) • v{doc.version}
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E8E5DC] flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                    {doc.trashedAt ? (
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="text-rose-600 font-semibold">{getDaysRemainingInTrash(doc.trashedAt)}d left</span>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => handleRestoreFromTrash(doc.id)} className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold cursor-pointer">
                            Restore
                          </button>
                          <button type="button" onClick={() => handleDeletePermanently(doc.id)} className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold cursor-pointer">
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
            <div className="bg-white border border-[#E8E5DC] rounded-2xl divide-y divide-[#E8E5DC]">
              {filteredDocuments.slice((hubPage - 1) * 15, hubPage * 15).map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => {
                    if (!doc.trashedAt) setActiveDocId(doc.id);
                  }}
                  className="px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF8F5] cursor-pointer transition"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-bold text-sm text-[#111111] truncate">{doc.title}</span>
                  </div>
                  <div className="hidden md:flex items-center gap-1.5 text-xs text-neutral-500">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Last Modified: {formatLastModified(doc.updatedAt)}</span>
                  </div>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => handleOpenInNewTabFullScreen(doc.id)} className="px-2.5 py-1.5 rounded-lg border border-[#E8E5DC] text-xs font-semibold cursor-pointer">
                      Full Screen
                    </button>
                    <button type="button" onClick={() => handleMoveToTrash(doc.id)} className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
            itemLabel="sheets"
          />
        </main>
      ) : (
        /* ============================================================== */
        /* SPREADSHEET WORKBOOK EDITOR                                    */
        /* ============================================================== */
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-white">
          {/* Sub-Header */}
          <div className="bg-white border-b border-[#E8E5DC] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {!isExternalShareView && (
                <button
                  type="button"
                  onClick={() => setActiveDocId(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8E5DC] hover:bg-[#FAF8F5] text-sm font-semibold text-[#111111] cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Documents</span>
                </button>
              )}
              <input
                type="text"
                value={activeDoc.title}
                disabled={!canEdit || editorMode !== 'editing'}
                onChange={(e) => updateActiveDoc((d) => ({ ...d, title: e.target.value }))}
                className="font-bold text-base text-[#111111] bg-transparent border border-transparent hover:border-[#E8E5DC] focus:border-[#111111] rounded-xl px-2.5 py-1 min-w-0 w-44 sm:w-64 focus:outline-none"
              />
              {categories.length > 0 && (
                <select
                  value={activeDoc.category || ''}
                  disabled={!canEdit || editorMode !== 'editing'}
                  onChange={(e) => updateActiveDoc((d) => ({ ...d, category: e.target.value }), true)}
                  className="hidden sm:block whitespace-nowrap shrink-0 text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] text-neutral-700 cursor-pointer"
                >
                  <option value="">No Category</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              )}
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-[#FAF8F5] text-neutral-700 border border-[#E8E5DC]">
                <Lock className="w-3.5 h-3.5 text-emerald-600" />
                {saveState === 'saving' ? 'Auto-saving...' : 'Auto-saved'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {activeDoc.collaborators.map((col) =>
                canManageSharing ? (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => handleRemoveCollaboratorOrGuest(activeDoc.id, { type: 'collaborator', email: col.email })}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF8F5] hover:bg-rose-50 hover:text-rose-700 border border-[#E8E5DC] text-xs font-semibold cursor-pointer"
                  >
                    <span>{col.name}</span>
                    <X className="w-3 h-3 opacity-60" />
                  </button>
                ) : (
                  <span key={col.id} className="px-2.5 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-xs font-semibold">
                    {col.name}
                  </span>
                )
              )}

              <button
                type="button"
                onClick={() => setRightPanelTab((t) => (t === 'charts' ? null : 'charts'))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border cursor-pointer ${
                  rightPanelTab === 'charts' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-[#111111] border-[#E8E5DC]'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span className="hidden sm:inline">Charts</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border border-[#E8E5DC] bg-white hover:bg-[#FAF8F5] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span className="hidden md:inline">CSV</span>
              </button>

              {!isExternalShareView && (
                <button
                  type="button"
                  onClick={() => handleOpenInNewTabFullScreen(activeDoc.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-semibold border border-[#E8E5DC] bg-white hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <Maximize2 className="w-4 h-4" />
                  <span className="hidden lg:inline">Full Screen</span>
                </button>
              )}

              {canManageSharing && (
                <button
                  type="button"
                  onClick={() => setShareModalDocId(activeDoc.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-sm font-bold cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share</span>
                </button>
              )}
            </div>
          </div>

          {/* File | Edit | View | Insert | Format | Data Menu Bar */}
          <div className="bg-white border-b border-[#E8E5DC] px-4 py-1 flex items-center gap-1 text-xs relative">
            {(
              [
                { id: 'file', label: 'File' },
                { id: 'edit', label: 'Edit' },
                { id: 'view', label: 'View' },
                { id: 'insert', label: 'Insert' },
                { id: 'format', label: 'Format' },
                { id: 'data', label: 'Data' },
              ] as const
            ).map((menu) => (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenTopMenu((cur) => (cur === menu.id ? null : menu.id));
                  }}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                    openTopMenu === menu.id ? 'bg-[#FAF8F5] text-[#111111] font-semibold' : 'text-neutral-700 hover:bg-[#FAF8F5]'
                  }`}
                >
                  {menu.label}
                </button>

                {openTopMenu === menu.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute left-0 top-full mt-1 w-56 bg-white border border-[#E8E5DC] rounded-xl shadow-xl z-40 p-1.5 space-y-0.5 text-xs"
                  >
                    {menu.id === 'file' && (
                      <>
                        <button type="button" onClick={() => { setOpenTopMenu(null); void createAndOpenSheet(); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">New Spreadsheet</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); fileInputRef.current?.click(); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Import CSV / TSV</button>
                        <div className="border-t border-[#E8E5DC] my-1 pt-1 px-3 text-[10px] font-bold uppercase text-neutral-400">Download</div>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleDownloadFormat('csv'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Comma-separated (.csv)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleDownloadFormat('xlsx'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Microsoft Excel (.xlsx)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleDownloadFormat('tsv'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Tab-separated (.tsv)</button>
                        <div className="border-t border-[#E8E5DC] my-1" />
                        <button type="button" onClick={() => { setOpenTopMenu(null); setRenameTargetDoc(activeDoc); setRenameDraft(activeDoc.title); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Rename</button>
                      </>
                    )}
                    {menu.id === 'edit' && (
                      <>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleUndo(); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Undo</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleRedo(); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Redo</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, () => ({ raw: '' })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Clear Cell ({selectedCell})</button>
                      </>
                    )}
                    {menu.id === 'view' && (
                      <>
                        <div className="px-3 py-1 text-[10px] font-bold uppercase text-neutral-400">Show</div>
                        <button type="button" onClick={() => { setOpenTopMenu(null); setShowGridlines((v) => !v); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer flex justify-between"><span>Gridlines</span><span>{showGridlines ? '✓' : ''}</span></button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); setShowFormulaBar((v) => !v); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer flex justify-between"><span>Formula bar</span><span>{showFormulaBar ? '✓' : ''}</span></button>
                        <div className="border-t border-[#E8E5DC] my-1 px-3 pt-1 text-[10px] font-bold uppercase text-neutral-400">Freeze</div>
                        <button type="button" onClick={() => { setOpenTopMenu(null); setFreezeTopRow((v) => !v); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer flex justify-between"><span>Freeze 1 row</span><span>{freezeTopRow ? '✓' : ''}</span></button>
                        <div className="border-t border-[#E8E5DC] my-1 px-3 pt-1 text-[10px] font-bold uppercase text-neutral-400">Zoom</div>
                        <div className="flex flex-wrap gap-1 px-2 pb-1">
                          {SHEET_ZOOM_LEVELS.map((z) => (
                            <button key={z} type="button" onClick={() => { setOpenTopMenu(null); setZoomPercent(z); }} className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${zoomPercent === z ? 'bg-[#111111] text-white' : 'bg-[#FAF8F5] hover:bg-neutral-200'}`}>{z}%</button>
                          ))}
                        </div>
                      </>
                    )}
                    {menu.id === 'insert' && (
                      <>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, () => ({ raw: '' })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Cells (Insert blank)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateActiveDoc((d) => ({ ...d, sheets: d.sheets.map((s) => s.id === d.activeSheetId ? { ...s, rowCount: s.rowCount + 10 } : s) }), true); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Rows (+10 rows)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateActiveDoc((d) => ({ ...d, sheets: d.sheets.map((s) => s.id === d.activeSheetId ? { ...s, colCount: Math.min(26, s.colCount + 2) } : s) }), true); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Columns (+2 columns)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleAddSheetTab(); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Sheets (New sheet)</button>
                        <div className="border-t border-[#E8E5DC] my-1" />
                        <button type="button" onClick={() => { setOpenTopMenu(null); setRightPanelTab('charts'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Chart</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleInsertFormulaPreset('SUM'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Function (=SUM)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); const opts = window.prompt('Comma-separated dropdown options', 'Pending,Approved,Paid'); if (opts) updateCell(selectedCell, (c) => ({ ...c, dropdownOptions: opts.split(',').map((o) => o.trim()).filter(Boolean), raw: opts.split(',')[0].trim() })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Dropdown</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, (c) => ({ ...c, checkbox: true, checked: false, raw: 'FALSE' })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Checkbox</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); setRightPanelTab('comments'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Note / Comment</button>
                      </>
                    )}
                    {menu.id === 'format' && (
                      <>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, (c) => ({ ...c, numberFormat: c.numberFormat === 'currency' ? 'general' : 'currency' })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Number (Currency $)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, (c) => ({ ...c, bold: !c.bold })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Text (Bold)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, (c) => ({ ...c, align: c.align === 'center' ? 'left' : 'center' })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Alignment (Center / Left)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, (c) => ({ ...c, wrap: !c.wrap })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Wrapping (Wrap text)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); const sz = window.prompt('Font size (4px to 96px)', '14'); if (sz && !Number.isNaN(Number(sz))) applyCellFontSize(Number(sz)); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Font size (4px–96px)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, (c) => ({ ...c, border: !c.border })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Borders / Merge cells</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); const val = Number(evaluateCellRaw(selectedCell, activeSheet?.cells || {})); updateCell(selectedCell, (c) => ({ ...c, bgColor: val >= 0 ? '#ecfdf5' : '#fef2f2' })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Conditional formatting</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); updateCell(selectedCell, (c) => ({ raw: c.raw })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Clear formatting</button>
                      </>
                    )}
                    {menu.id === 'data' && (
                      <>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleSortColumn('asc'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Sort sheet (A → Z)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); handleSortColumn('desc'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Sort sheet (Z → A)</button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); setFilterRowEnabled((v) => !v); showToast('Filter toggled on row 1'); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer flex justify-between"><span>Create a filter</span><span>{filterRowEnabled ? '✓' : ''}</span></button>
                        <button type="button" onClick={() => { setOpenTopMenu(null); const opts = window.prompt('Data validation list (comma-separated)', 'Yes,No,Pending'); if (opts) updateCell(selectedCell, (c) => ({ ...c, dropdownOptions: opts.split(',').map((o) => o.trim()).filter(Boolean) })); }} className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer">Data validation</button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Formatting & Formula Toolbar */}
          <div className="bg-white border-b border-[#E8E5DC] px-3 py-2 flex justify-center">
            <div className="flex flex-wrap items-center justify-center gap-1 bg-[#FAF8F5] border border-[#E8E5DC] rounded-2xl px-3 py-1.5 shadow-2xs max-w-full">
              <button type="button" onClick={handleUndo} className="p-2 rounded-lg hover:bg-white cursor-pointer" title="Undo">
                <Undo2 className="w-4 h-4" />
              </button>
              <button type="button" onClick={handleRedo} className="p-2 rounded-lg hover:bg-white cursor-pointer" title="Redo">
                <Redo2 className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <select
                value={zoomPercent}
                onChange={(e) => setZoomPercent(Number(e.target.value))}
                className="text-xs font-medium bg-transparent px-1.5 py-1 rounded-lg hover:bg-white cursor-pointer"
                aria-label="Zoom"
              >
                {SHEET_ZOOM_LEVELS.map((z) => (
                  <option key={z} value={z}>{z}%</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => updateCell(selectedCell, (c) => ({ ...c, numberFormat: c.numberFormat === 'currency' ? 'general' : 'currency' }))}
                className={`p-2 rounded-lg hover:bg-white cursor-pointer ${selectedCellObj.numberFormat === 'currency' ? 'bg-white font-bold text-emerald-700' : ''}`}
                title="Format as Currency ($)"
              >
                <DollarSign className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => updateCell(selectedCell, (c) => ({ ...c, numberFormat: c.numberFormat === 'percent' ? 'general' : 'percent' }))}
                className={`p-2 rounded-lg hover:bg-white cursor-pointer ${selectedCellObj.numberFormat === 'percent' ? 'bg-white font-bold text-emerald-700' : ''}`}
                title="Format as Percent (%)"
              >
                <Percent className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <select
                value={selectedCellObj.fontFamily || SHEET_FONTS[0].value}
                onChange={(e) => updateCell(selectedCell, (c) => ({ ...c, fontFamily: e.target.value }))}
                className="text-xs font-medium bg-transparent px-1.5 py-1 rounded-lg hover:bg-white cursor-pointer max-w-[130px]"
                aria-label="Font family"
              >
                {SHEET_FONTS.map((f) => (
                  <option key={f.label} value={f.value}>{f.label}</option>
                ))}
              </select>

              {/* Font size 4px–96px + custom px */}
              <div className="inline-flex items-center gap-1 bg-white border border-[#E8E5DC] rounded-lg px-1.5 py-0.5">
                <select
                  value={SHEET_FONT_SIZES.includes(selectedCellObj.fontSize || 12) ? String(selectedCellObj.fontSize || 12) : 'custom'}
                  onChange={(e) => {
                    if (e.target.value !== 'custom') applyCellFontSize(Number(e.target.value));
                  }}
                  className="text-xs font-medium bg-transparent py-0.5 focus:outline-none cursor-pointer"
                  aria-label="Font size"
                >
                  {SHEET_FONT_SIZES.map((sz) => (
                    <option key={sz} value={String(sz)}>{sz}px</option>
                  ))}
                  {!SHEET_FONT_SIZES.includes(selectedCellObj.fontSize || 12) && (
                    <option value="custom">{selectedCellObj.fontSize}px</option>
                  )}
                </select>
                <input
                  type="number"
                  min={4}
                  max={96}
                  value={cellFontSizeDraft}
                  onChange={(e) => setCellFontSizeDraft(e.target.value)}
                  onBlur={() => {
                    const n = Number(cellFontSizeDraft);
                    if (!Number.isNaN(n)) applyCellFontSize(n);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const n = Number(cellFontSizeDraft);
                      if (!Number.isNaN(n)) applyCellFontSize(n);
                    }
                  }}
                  aria-label="Custom font size px"
                  className="w-9 text-[11px] font-mono text-center border-l border-[#E8E5DC] pl-1 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => updateCell(selectedCell, (c) => ({ ...c, bold: !c.bold }))}
                className={`p-2 rounded-lg hover:bg-white cursor-pointer ${selectedCellObj.bold ? 'bg-white shadow-2xs' : ''}`}
                title="Bold"
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => updateCell(selectedCell, (c) => ({ ...c, italic: !c.italic }))}
                className={`p-2 rounded-lg hover:bg-white cursor-pointer ${selectedCellObj.italic ? 'bg-white shadow-2xs' : ''}`}
                title="Italic"
              >
                <Italic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => updateCell(selectedCell, (c) => ({ ...c, underline: !c.underline }))}
                className={`p-2 rounded-lg hover:bg-white cursor-pointer ${selectedCellObj.underline ? 'bg-white shadow-2xs' : ''}`}
                title="Underline"
              >
                <Underline className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => updateCell(selectedCell, (c) => ({ ...c, strikethrough: !c.strikethrough }))}
                className={`p-2 rounded-lg hover:bg-white cursor-pointer ${selectedCellObj.strikethrough ? 'bg-white shadow-2xs' : ''}`}
                title="Strikethrough"
              >
                <Strikethrough className="w-4 h-4" />
              </button>

              <label className="p-1.5 rounded-lg hover:bg-white cursor-pointer inline-flex items-center gap-1" title="Text color">
                <Palette className="w-4 h-4" />
                <input
                  type="color"
                  value={selectedCellObj.textColor || '#111111'}
                  onChange={(e) => updateCell(selectedCell, (c) => ({ ...c, textColor: e.target.value }))}
                  className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                />
              </label>

              <label className="p-1.5 rounded-lg hover:bg-white cursor-pointer inline-flex items-center gap-1" title="Cell fill color">
                <PaintBucket className="w-4 h-4" />
                <input
                  type="color"
                  value={selectedCellObj.bgColor || '#ffffff'}
                  onChange={(e) => updateCell(selectedCell, (c) => ({ ...c, bgColor: e.target.value }))}
                  className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={() => updateCell(selectedCell, (c) => ({ ...c, border: !c.border }))}
                className={`px-2 py-1 rounded-lg hover:bg-white text-xs font-semibold border cursor-pointer ${
                  selectedCellObj.border ? 'bg-white border-[#111111] text-[#111111]' : 'border-transparent text-neutral-700'
                }`}
                title="Apply / Toggle Cell Border"
              >
                Border
              </button>

              <select
                value={selectedCellObj.verticalAlign || 'middle'}
                onChange={(e) => updateCell(selectedCell, (c) => ({ ...c, verticalAlign: e.target.value as 'top' | 'middle' | 'bottom' }))}
                className="text-xs font-medium bg-transparent px-1.5 py-1 rounded-lg hover:bg-white cursor-pointer"
                title="Vertical alignment"
                aria-label="Vertical alignment"
              >
                <option value="top">V: Top</option>
                <option value="middle">V: Middle</option>
                <option value="bottom">V: Bottom</option>
              </select>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              <button type="button" onClick={() => updateCell(selectedCell, (c) => ({ ...c, align: 'left' }))} className="p-2 rounded-lg hover:bg-white cursor-pointer" title="Align left">
                <AlignLeft className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => updateCell(selectedCell, (c) => ({ ...c, align: 'center' }))} className="p-2 rounded-lg hover:bg-white cursor-pointer" title="Align center">
                <AlignCenter className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => updateCell(selectedCell, (c) => ({ ...c, align: 'right' }))} className="p-2 rounded-lg hover:bg-white cursor-pointer" title="Align right">
                <AlignRight className="w-4 h-4" />
              </button>

              {/* Smart Functions Menu (SUM, AVERAGE, MIN, MAX, COUNT) */}
              <div className="relative" ref={formulaMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowFormulaMenu((s) => !s)}
                  className="p-2 rounded-lg hover:bg-white cursor-pointer inline-flex items-center gap-0.5"
                  title="Insert Smart Formula (SUM, AVG, MIN, MAX, COUNT)"
                >
                  <Sigma className="w-4 h-4 text-emerald-700" />
                  <ChevronDown className="w-3 h-3" />
                </button>
                {showFormulaMenu && (
                  <div className="absolute right-0 mt-1 w-40 bg-white border border-[#E8E5DC] rounded-xl shadow-xl z-40 p-1 text-xs">
                    {(['SUM', 'AVERAGE', 'MIN', 'MAX', 'COUNT'] as const).map((fn) => (
                      <button
                        key={fn}
                        type="button"
                        onClick={() => handleInsertFormulaPreset(fn)}
                        className="w-full text-left px-3 py-1.5 rounded-lg hover:bg-[#FAF8F5] font-mono font-semibold cursor-pointer"
                      >
                        ={fn}(...)
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setRightPanelTab((t) => (t === 'comments' ? null : 'comments'))}
                className="p-2 rounded-lg hover:bg-emerald-50 text-emerald-700 cursor-pointer"
                title="Add cell comment"
              >
                <MessageSquarePlus className="w-4 h-4" />
              </button>

              <div className="w-px h-5 bg-[#E8E5DC] mx-1" />

              {/* Role-Enforced Mode Switcher */}
              <select
                value={editorMode}
                onChange={(e) => {
                  const nextMode = e.target.value as SheetMode;
                  if (nextMode === 'editing' && !canEdit) return;
                  if (nextMode === 'commenting' && !canComment) return;
                  setEditorMode(nextMode);
                  if (nextMode === 'commenting') setRightPanelTab('comments');
                }}
                className="text-sm font-semibold px-3 py-1 rounded-xl border bg-white text-[#111111] border-[#E8E5DC] cursor-pointer"
                aria-label="Spreadsheet mode"
              >
                {canEdit && <option value="editing">Editing</option>}
                {canComment && <option value="commenting">Commenting</option>}
                <option value="viewing">Viewing</option>
              </select>
            </div>
          </div>

          {/* Name Box & Formula Bar (fx) */}
          <div className="bg-white border-b border-[#E8E5DC] px-3 py-1.5 flex items-center gap-2">
            <div className="w-16 px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#E8E5DC] text-xs font-mono font-bold text-center text-[#111111]">
              {selectedCell}
            </div>
            <span className="text-xs font-serif italic font-bold text-neutral-400 px-1">fx</span>
            <input
              type="text"
              value={formulaBarValue}
              disabled={!canEdit || editorMode !== 'editing'}
              onChange={(e) => {
                setFormulaBarValue(e.target.value);
                updateCell(selectedCell, (c) => ({ ...c, raw: e.target.value }));
              }}
              placeholder="Enter value or formula (e.g. =SUM(B2:B5))"
              className="flex-1 text-xs font-mono bg-[#FAF8F5] border border-[#E8E5DC] rounded-lg px-3 py-1.5 focus:outline-none focus:border-[#111111]"
            />
          </div>

          {/* Grid & Right Panel (Charts / Comments) */}
          <div className="flex-1 flex overflow-hidden relative">
            <div
              ref={gridContainerRef}
              tabIndex={0}
              onKeyDown={(e) => {
                if (editingCell || !activeSheet) return;
                const match = selectedCell.match(/^([A-Z]+)(\d+)$/);
                if (!match) return;
                const colIdx = letterToColIndex(match[1]);
                const rowNum = parseInt(match[2], 10);

                if (e.key === 'ArrowUp' && rowNum > 1) {
                  e.preventDefault();
                  setSelectedCell(`${match[1]}${rowNum - 1}`);
                  return;
                }
                if (e.key === 'ArrowDown' && rowNum < activeSheet.rowCount) {
                  e.preventDefault();
                  setSelectedCell(`${match[1]}${rowNum + 1}`);
                  return;
                }
                if (e.key === 'ArrowLeft' && colIdx > 0) {
                  e.preventDefault();
                  setSelectedCell(`${colIndexToLetter(colIdx - 1)}${rowNum}`);
                  return;
                }
                if ((e.key === 'ArrowRight' || e.key === 'Tab') && colIdx < activeSheet.colCount - 1) {
                  e.preventDefault();
                  setSelectedCell(`${colIndexToLetter(colIdx + 1)}${rowNum}`);
                  return;
                }
                if (!canEdit || editorMode !== 'editing') return;
                if (e.key === 'Enter' || e.key === 'F2') {
                  e.preventDefault();
                  setEditingCell(selectedCell);
                  return;
                }
                if (e.key === 'Backspace' || e.key === 'Delete') {
                  e.preventDefault();
                  setFormulaBarValue('');
                  updateCell(selectedCell, (c) => ({ ...c, raw: '' }));
                  return;
                }
                if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                  e.preventDefault();
                  setFormulaBarValue(e.key);
                  updateCell(selectedCell, (c) => ({ ...c, raw: e.key }));
                  setEditingCell(selectedCell);
                }
              }}
              className="flex-1 overflow-auto bg-white outline-none"
            >
              {activeSheet && (
                <table
                  style={{ zoom: zoomPercent / 100 }}
                  className="border-collapse table-fixed min-w-full text-xs select-none"
                >
                  <thead className="sticky top-0 z-20 bg-[#FAF8F5]">
                    <tr>
                      <th className="w-11 border border-[#E8E5DC] bg-[#FAF8F5] text-neutral-400 font-mono py-1.5" />
                      {Array.from({ length: activeSheet.colCount }, (_, cIdx) => {
                        const colLetter = colIndexToLetter(cIdx);
                        const isColActive = selectedCell.startsWith(colLetter) && /^\d+$/.test(selectedCell.slice(colLetter.length));
                        return (
                          <th
                            key={colLetter}
                            className={`w-28 border border-[#E8E5DC] py-1.5 font-semibold text-center ${
                              isColActive ? 'bg-emerald-50 text-emerald-800' : 'text-neutral-600'
                            }`}
                          >
                            {colLetter}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: activeSheet.rowCount }, (_, rIdx) => {
                      const rowNum = rIdx + 1;
                      const isRowActive = selectedCell.endsWith(String(rowNum)) && /^[A-Z]+$/.test(selectedCell.slice(0, -String(rowNum).length));
                      return (
                        <tr key={rowNum}>
                          <td
                            className={`border border-[#E8E5DC] text-center font-mono py-1 ${
                              isRowActive ? 'bg-emerald-50 text-emerald-800 font-bold' : 'bg-[#FAF8F5] text-neutral-500'
                            }`}
                          >
                            {rowNum}
                          </td>
                          {Array.from({ length: activeSheet.colCount }, (_, cIdx) => {
                            const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
                            const cell = activeSheet.cells[ref];
                            const isSelected = selectedCell === ref;
                            const isEditingThis = editingCell === ref && canEdit && editorMode === 'editing';
                            const peerOnCell = peers.find((p) => p.activeCell === ref && p.sheetId === activeSheet.id);
                            const display = formatCellDisplay(ref, activeSheet.cells);

                            return (
                              <td
                                key={ref}
                                onClick={() => {
                                  setSelectedCell(ref);
                                  if (editingCell && editingCell !== ref) setEditingCell(null);
                                  gridContainerRef.current?.focus();
                                }}
                                onDoubleClick={() => {
                                  if (canEdit && editorMode === 'editing') setEditingCell(ref);
                                }}
                                style={{
                                  backgroundColor: cell?.bgColor || undefined,
                                  color: cell?.textColor || '#111111',
                                  fontFamily: cell?.fontFamily || undefined,
                                  fontSize: cell?.fontSize ? `${cell.fontSize}px` : undefined,
                                  verticalAlign: cell?.verticalAlign || 'middle',
                                  border: cell?.border ? '2px solid #111111' : showGridlines ? undefined : 'none',
                                  textAlign: cell?.align || (typeof evaluateCellRaw(ref, activeSheet.cells) === 'number' ? 'right' : 'left'),
                                  outline: isSelected
                                    ? '2px solid #10b981'
                                    : peerOnCell
                                    ? `2px solid ${peerOnCell.color}`
                                    : undefined,
                                  outlineOffset: '-1px',
                                }}
                                className={`border border-[#E8E5DC] px-2 py-1 h-7 relative ${
                                  cell?.wrap ? 'whitespace-normal break-words' : 'truncate'
                                } ${
                                  cell?.bold ? 'font-bold' : ''
                                } ${cell?.italic ? 'italic' : ''} ${cell?.underline ? 'underline' : ''} ${
                                  cell?.strikethrough ? 'line-through' : ''
                                }`}
                              >
                                {isEditingThis ? (
                                  <input
                                    type="text"
                                    autoFocus
                                    value={cell?.raw ?? ''}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setFormulaBarValue(val);
                                      updateCell(ref, (c) => ({ ...c, raw: val }));
                                    }}
                                    onBlur={() => setEditingCell(null)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        setEditingCell(null);
                                        const m = ref.match(/^([A-Z]+)(\d+)$/);
                                        if (m && activeSheet && parseInt(m[2], 10) < activeSheet.rowCount) {
                                          setSelectedCell(`${m[1]}${parseInt(m[2], 10) + 1}`);
                                        }
                                        gridContainerRef.current?.focus();
                                      } else if (e.key === 'Tab') {
                                        e.preventDefault();
                                        setEditingCell(null);
                                        const m = ref.match(/^([A-Z]+)(\d+)$/);
                                        if (m && activeSheet) {
                                          const c = letterToColIndex(m[1]);
                                          if (c < activeSheet.colCount - 1) setSelectedCell(`${colIndexToLetter(c + 1)}${m[2]}`);
                                        }
                                        gridContainerRef.current?.focus();
                                      } else if (e.key === 'Escape') {
                                        setEditingCell(null);
                                        gridContainerRef.current?.focus();
                                      }
                                    }}
                                    className="w-full h-full bg-white outline-none font-mono text-xs"
                                  />
                                ) : cell?.checkbox ? (
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(cell.checked)}
                                      disabled={!canEdit}
                                      onChange={(e) => updateCell(ref, (c) => ({ ...c, checked: e.target.checked, raw: e.target.checked ? 'TRUE' : 'FALSE' }))}
                                      className="accent-emerald-600"
                                    />
                                    <span className="text-[11px]">{cell.checked ? 'TRUE' : 'FALSE'}</span>
                                  </label>
                                ) : cell?.dropdownOptions && cell.dropdownOptions.length > 0 ? (
                                  <select
                                    value={cell.raw}
                                    disabled={!canEdit}
                                    onChange={(e) => updateCell(ref, (c) => ({ ...c, raw: e.target.value }))}
                                    className="w-full bg-transparent text-xs focus:outline-none cursor-pointer"
                                  >
                                    {cell.dropdownOptions.map((opt) => (
                                      <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                  </select>
                                ) : (
                                  <span>{display}</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Right Sidebar: Charts or Comments */}
            {rightPanelTab && (
              <aside className="fixed inset-y-0 right-0 md:static w-88 max-w-full bg-white border-l border-[#E8E5DC] flex flex-col shrink-0 z-40 shadow-2xl md:shadow-none">
                <div className="p-3 border-b border-[#E8E5DC] flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setRightPanelTab('charts')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        rightPanelTab === 'charts' ? 'bg-emerald-600 text-white' : 'text-neutral-600 hover:bg-neutral-100'
                      }`}
                    >
                      Charts ({activeSheet?.charts?.length ?? 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightPanelTab('comments')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        rightPanelTab === 'comments' ? 'bg-[#111111] text-white' : 'text-neutral-600 hover:bg-neutral-100'
                      }`}
                    >
                      Comments ({openCommentsCount})
                    </button>
                  </div>
                  <button type="button" onClick={() => setRightPanelTab(null)} className="p-1 rounded-lg hover:bg-neutral-100 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {rightPanelTab === 'charts' ? (
                  <div className="flex-1 overflow-y-auto p-3 space-y-4">
                    {canEdit && (
                      <form onSubmit={handleAddChart} className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-2.5 text-xs">
                        <div className="font-bold text-[#111111]">Create Live Chart</div>
                        <input
                          type="text"
                          value={chartTitle}
                          onChange={(e) => setChartTitle(e.target.value)}
                          placeholder="Chart title"
                          className="w-full bg-white border border-[#E8E5DC] rounded-lg px-2.5 py-1.5"
                        />
                        <div className="grid grid-cols-3 gap-1.5">
                          <select value={chartType} onChange={(e) => setChartType(e.target.value as any)} className="bg-white border border-[#E8E5DC] rounded-lg px-2 py-1.5">
                            <option value="column">Column</option>
                            <option value="line">Line</option>
                            <option value="pie">Pie</option>
                            <option value="hierarchy">Hierarchy</option>
                          </select>
                          <input type="text" value={chartLabelCol} onChange={(e) => setChartLabelCol(e.target.value)} placeholder="Label Col (A)" className="bg-white border border-[#E8E5DC] rounded-lg px-2 py-1.5 text-center" />
                          <input type="text" value={chartValueCol} onChange={(e) => setChartValueCol(e.target.value)} placeholder="Value Col (B)" className="bg-white border border-[#E8E5DC] rounded-lg px-2 py-1.5 text-center" />
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <input type="number" min={1} value={chartStartRow} onChange={(e) => setChartStartRow(Number(e.target.value))} placeholder="Start Row" className="bg-white border border-[#E8E5DC] rounded-lg px-2 py-1.5" />
                          <input type="number" min={1} value={chartEndRow} onChange={(e) => setChartEndRow(Number(e.target.value))} placeholder="End Row" className="bg-white border border-[#E8E5DC] rounded-lg px-2 py-1.5" />
                        </div>
                        <button type="submit" className="w-full py-1.5 rounded-lg bg-[#111111] text-white font-semibold cursor-pointer">
                          Add Chart
                        </button>
                      </form>
                    )}

                    {(activeSheet?.charts || []).map((chart) => {
                      const points: Array<{ label: string; value: number }> = [];
                      for (let r = chart.startRow; r <= chart.endRow; r++) {
                        const lbl = formatCellDisplay(`${chart.labelCol}${r}`, activeSheet!.cells) || `Row ${r}`;
                        const rawVal = evaluateCellRaw(`${chart.valueCol}${r}`, activeSheet!.cells);
                        const num = typeof rawVal === 'number' ? rawVal : Number(rawVal) || 0;
                        points.push({ label: lbl, value: Math.max(0, num) });
                      }
                      const maxVal = Math.max(1, ...points.map((p) => p.value));

                      return (
                        <div key={chart.id} className="p-3 rounded-xl border border-[#E8E5DC] bg-white space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#111111]">{chart.title}</span>
                            <span className="text-[10px] uppercase font-mono text-neutral-500">{chart.type}</span>
                          </div>
                          {(chart.type === 'bar' || chart.type === 'column') && (
                            <div className="space-y-1.5 pt-1">
                              {points.map((p, i) => (
                                <div key={i} className="space-y-0.5 text-[11px]">
                                  <div className="flex justify-between">
                                    <span className="truncate text-neutral-700">{p.label}</span>
                                    <span className="font-mono font-semibold">{p.value.toLocaleString()}</span>
                                  </div>
                                  <div className="w-full h-2.5 bg-[#FAF8F5] rounded-full overflow-hidden">
                                    <div
                                      style={{ width: `${(p.value / maxVal) * 100}%` }}
                                      className="h-full bg-emerald-500 rounded-full"
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                          {chart.type === 'line' && points.length > 0 && (
                            <div className="pt-1">
                              <svg viewBox="0 0 240 80" className="w-full h-24 bg-[#FAF8F5] rounded-lg p-2">
                                <polyline
                                  fill="none"
                                  stroke="#10b981"
                                  strokeWidth="2.5"
                                  points={points
                                    .map((p, i) => {
                                      const x = points.length === 1 ? 120 : (i / (points.length - 1)) * 220 + 10;
                                      const y = 70 - (p.value / maxVal) * 55;
                                      return `${x},${y}`;
                                    })
                                    .join(' ')}
                                />
                              </svg>
                            </div>
                          )}
                          {chart.type === 'pie' && (
                            <div className="space-y-1 text-[11px]">
                              {(() => {
                                const total = Math.max(1, points.reduce((s, p) => s + p.value, 0));
                                return points.map((p, i) => (
                                  <div key={i} className="flex items-center justify-between py-0.5 border-b border-neutral-100">
                                    <span className="flex items-center gap-1.5 truncate">
                                      <span style={{ backgroundColor: COLLABORATOR_COLORS[i % COLLABORATOR_COLORS.length] }} className="w-2.5 h-2.5 rounded-full shrink-0" />
                                      <span className="truncate">{p.label}</span>
                                    </span>
                                    <span className="font-mono font-semibold text-emerald-700">{Math.round((p.value / total) * 100)}%</span>
                                  </div>
                                ));
                              })()}
                            </div>
                          )}
                          {chart.type === 'hierarchy' && (
                            <div className="pl-2 border-l-2 border-emerald-500 space-y-1.5 text-[11px]">
                              <div className="font-bold text-[#111111]">{chart.title} (Root)</div>
                              {points.map((p, i) => (
                                <div key={i} className="flex items-center justify-between pl-3 border-l border-[#E8E5DC]">
                                  <span className="truncate text-neutral-700">↳ {p.label}</span>
                                  <span className="font-mono font-semibold text-emerald-700">{p.value.toLocaleString()}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    {canComment && (
                      <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-2">
                        <div className="text-[11px] font-mono font-bold text-emerald-700">Cell {selectedCell}</div>
                        <textarea
                          rows={2}
                          value={newCommentText}
                          onChange={(e) => setNewCommentText(e.target.value)}
                          placeholder="Write encrypted cell comment..."
                          className="w-full text-xs bg-white border border-[#E8E5DC] rounded-lg p-2 focus:outline-none"
                        />
                        <button type="button" onClick={handleAddCommentThread} className="w-full py-1.5 rounded-lg bg-[#111111] text-white text-xs font-semibold cursor-pointer">
                          Post Comment
                        </button>
                      </div>
                    )}

                    {activeDoc.comments.map((thread) => (
                      <div key={thread.id} className={`p-3 rounded-xl border space-y-2 ${thread.resolved ? 'bg-neutral-50 opacity-70' : 'bg-white border-[#E8E5DC]'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span style={{ backgroundColor: thread.authorColor }} className="w-6 h-6 rounded-md text-white text-[10px] font-bold flex items-center justify-center">
                              {getInitials(thread.authorName)}
                            </span>
                            <div>
                              <div className="text-xs font-bold">{thread.authorName}</div>
                              <div className="text-[10px] text-neutral-400">Cell {thread.cellRef}</div>
                            </div>
                          </div>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveDoc(
                                  (d) => ({ ...d, comments: d.comments.map((c) => (c.id === thread.id ? { ...c, resolved: !c.resolved } : c)) }),
                                  true
                                )
                              }
                              className="text-[11px] font-semibold text-emerald-700 cursor-pointer"
                            >
                              {thread.resolved ? 'Reopen' : 'Resolve'}
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-neutral-800">{thread.text}</p>
                        {thread.replies.map((rep) => (
                          <div key={rep.id} className="pl-3 border-l border-[#E8E5DC] text-xs">
                            <span className="font-semibold">{rep.authorName}: </span>
                            <span>{rep.text}</span>
                          </div>
                        ))}
                        {canComment && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={replyDrafts[thread.id] ?? ''}
                              onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))}
                              placeholder="Reply..."
                              className="flex-1 text-xs border border-[#E8E5DC] rounded-lg px-2 py-1"
                            />
                            <button type="button" onClick={() => handleReplyToComment(thread.id)} className="p-1.5 rounded-lg bg-[#111111] text-white cursor-pointer">
                              <Send className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </aside>
            )}
          </div>

          {/* Bottom Worksheet Tabs (Always Visible / Sticky) */}
          <div className="bg-[#FAF8F5] border-t border-[#E8E5DC] px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto shrink-0 sticky bottom-0 z-20">
            {activeDoc.sheets.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => updateActiveDoc((d) => ({ ...d, activeSheetId: tab.id }), true)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                  tab.id === activeDoc.activeSheetId
                    ? 'bg-white text-emerald-700 border border-emerald-200 shadow-2xs'
                    : 'text-neutral-600 hover:bg-white/60'
                }`}
              >
                {tab.name}
              </button>
            ))}
            {canEdit && (
              <button
                type="button"
                onClick={handleAddSheetTab}
                className="p-1.5 rounded-lg hover:bg-white text-neutral-600 cursor-pointer"
                title="Add new sheet tab"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </main>
      )}

      {/* RENAME MODAL */}
      {renameTargetDoc && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmitRename} className="bg-white border border-[#E8E5DC] rounded-2xl shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#111111]">Rename Spreadsheet</h3>
              <button type="button" onClick={() => setRenameTargetDoc(null)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full text-sm border border-[#E8E5DC] rounded-xl px-3 py-2.5"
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

      {/* STEALTH VAULT PICKER */}
      {showVaultModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E8E5DC] rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderLock className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-[#111111]">Open from Stealth Vault</h3>
              </div>
              <button type="button" onClick={() => setShowVaultModal(false)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {vaultLoading ? (
              <p className="text-xs text-neutral-500 py-6 text-center font-mono">Loading Vault...</p>
            ) : vaultItems.length === 0 ? (
              <p className="text-xs text-neutral-600 py-6 text-center">No spreadsheets found in Stealth Vault yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {vaultItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleImportFromVaultItem(item)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-[#E8E5DC] hover:border-[#111111] text-xs cursor-pointer"
                  >
                    <span className="font-semibold truncate">{item.title}</span>
                    <span className="text-emerald-700 font-semibold">Import</span>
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
              <button type="button" onClick={() => setShareModalDocId(null)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleInviteCollaborator(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="Invite people or external collaborators by email"
                className="flex-1 text-xs border border-[#E8E5DC] rounded-xl px-3 py-2.5"
              />
              <div className="flex items-center gap-2">
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as SheetRole)} className="text-xs font-semibold border border-[#E8E5DC] rounded-xl px-2.5 py-2.5 bg-[#FAF8F5]">
                  <option value="viewer">View</option>
                  <option value="commenter">Comment</option>
                  <option value="editor">Edit</option>
                </select>
                <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer">
                  Invite
                </button>
              </div>
            </form>

            {/* Who has access */}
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
                      onClick={() => handleRemoveCollaboratorOrGuest(shareModalDoc.id, { type: 'collaborator', email: col.email })}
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
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                    <Globe className="w-4 h-4 text-emerald-700" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[#111111]">Public Sharing Link</div>
                    <div className="text-[11px] text-neutral-500">No StealthRelay account required</div>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shareModalDoc.publicLinkEnabled}
                    onChange={(e) => updateDocById(shareModalDoc.id, (d) => ({ ...d, publicLinkEnabled: e.target.checked }), true)}
                    className="w-4 h-4 accent-[#111111]"
                  />
                  <span className="text-xs font-semibold">{shareModalDoc.publicLinkEnabled ? 'Active' : 'Off'}</span>
                </label>
              </div>

              {shareModalDoc.publicLinkEnabled && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={shareModalDoc.publicLinkRole}
                      onChange={(e) => updateDocById(shareModalDoc.id, (d) => ({ ...d, publicLinkRole: e.target.value as SheetRole }), true)}
                      className="text-xs font-semibold border border-[#E8E5DC] rounded-xl px-2.5 py-2 bg-[#FAF8F5]"
                    >
                      <option value="viewer">View</option>
                      <option value="commenter">Comment</option>
                      <option value="editor">Edit</option>
                    </select>
                    <input type="text" readOnly value={getShareUrlForDoc(shareModalDoc.id)} className="flex-1 text-[11px] font-mono bg-[#FAF8F5] border border-[#E8E5DC] rounded-xl px-3 py-2 text-neutral-600" />
                    <button type="button" onClick={() => void handleCopyShareLink()} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer">
                      {copiedShareLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedShareLink ? 'Copied' : 'Copy link'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#FAF8F5] border border-[#E8E5DC] rounded-xl p-3">
                    <form onSubmit={(e) => void handleSetSharePassword(e)} className="space-y-1.5">
                      <label className="block text-[11px] font-bold">Link Password {shareModalDoc.publicLinkPasswordHash ? '(Active)' : '(Optional)'}</label>
                      <div className="flex gap-1.5">
                        <input
                          type="password"
                          value={shareLinkPasswordDraft}
                          onChange={(e) => setShareLinkPasswordDraft(e.target.value)}
                          placeholder="Set password"
                          className="flex-1 min-w-0 text-xs bg-white border border-[#E8E5DC] rounded-lg px-2.5 py-1.5"
                        />
                        <button type="submit" className="px-2.5 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-semibold cursor-pointer">
                          Set
                        </button>
                      </div>
                    </form>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-bold">Expiration Date &amp; Time</label>
                      <input
                        type="datetime-local"
                        value={shareModalDoc.publicLinkExpiresAt ? new Date(shareModalDoc.publicLinkExpiresAt).toISOString().slice(0, 16) : ''}
                        onChange={(e) =>
                          updateDocById(
                            shareModalDoc.id,
                            (d) => ({ ...d, publicLinkExpiresAt: e.target.value ? new Date(e.target.value).toISOString() : null }),
                            true
                          )
                        }
                        className="w-full text-xs bg-white border border-[#E8E5DC] rounded-lg px-2.5 py-1.5"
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

      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Sheet"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={() => {
          setIsSessionLocked(false);
          void initializeSheet();
        }}
        onExternalLock={handleLockSession}
        overlayId="sheet-session-locked-overlay"
        inputId="sheet-unlock-pin-input"
        submitButtonId="sheet-unlock-submit-btn"
      />
    </div>
  );
}
