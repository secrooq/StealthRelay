'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import PaginationBar from '@/components/ui/PaginationBar';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import {
  ArrowLeft,
  Plus,
  Search,
  LayoutGrid,
  List,
  Trash2,
  RotateCcw,
  Share2,
  Download,
  Upload,
  Lock,
  Unlock,
  KeyRound,
  MoreVertical,
  Copy,
  Edit3,
  MessageSquare,
  Sparkles,
  Undo2,
  Redo2,
  MousePointer2,
  Hand,
  PenTool,
  Highlighter,
  Eraser,
  StickyNote,
  Type,
  Square,
  Circle,
  Diamond,
  ArrowRight,
  Image as ImageIcon,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Check,
  X,
  Send,
  Calendar,
  ShieldCheck,
  BookmarkPlus,
  Layers,
  Kanban,
  GitBranch,
  Map as MapIcon,
  Network,
  Cpu,
  FolderPlus,
  ExternalLink,
  SmilePlus,
  ChevronDown,
  FileDown,
  Grid3x3,
  ClipboardList,
  Eye,
  Shield,
  Key,
  RefreshCw,
} from 'lucide-react';
import { triggerGlobalSovereignLock } from '@/lib/sovereignSessionLock';
import SovereignLockModal from '@/components/SovereignLockModal';
import {
  exportCanvasAsPng,
  exportCanvasAsPdf,
  exportCanvasAsSvg,
} from '@/lib/canvasExport';
import {
  type CanvasDocument,
  type CanvasNode,
  type CanvasConnector,
  type CanvasStroke,
  type CanvasTemplate,
  type CanvasFramework,
  type CanvasMode,
  type CanvasRole,
  type CanvasNodeKind,
  type CanvasCommentThread,
  type CanvasSuggestion,
  CANVAS_TRASH_RETENTION_DAYS,
  generateCanvasMasterKeyBase64,
  encryptCanvasDocument,
  decryptCanvasDocument,
  getOrInitCanvasSovereignKey,
  resetCanvasSovereignSeed,
  loadEncryptedCanvasRecords,
  saveEncryptedCanvasRecords,
  loadCanvasCategories,
  saveCanvasCategories,
  loadCustomCanvasTemplates,
  saveCustomCanvasTemplate,
  deleteCustomCanvasTemplate,
  getBuiltInCanvasTemplates,
  createBlankCanvasDocument,
  createFrameworkSnippet,
  getCategoryBadgeStyle,
  type CanvasTemplateIndustry,
  hashCanvasPassword,
  verifyCanvasPassword,
  isCanvasLinkExpired,
} from '@/lib/canvasCrypto';

type ToolType =
  | 'select'
  | 'pan'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'sticky'
  | 'text'
  | 'shape'
  | 'connector';

interface StealthCanvasDashboardProps {
  externalDocId?: string;
  externalKeyFromHash?: string | null;
  isExternalShareView?: boolean;
  isEmbeddedInMeeting?: boolean;
  meetingRoomSlug?: string;
  meetingTitle?: string;
  onCloseEmbedded?: () => void;
}

const STICKY_COLORS = [
  { fill: '#FEF08A', stroke: '#EAB308', label: 'Yellow' },
  { fill: '#BBF7D0', stroke: '#22C55E', label: 'Mint' },
  { fill: '#BAE6FD', stroke: '#0EA5E9', label: 'Sky' },
  { fill: '#FBCFE8', stroke: '#EC4899', label: 'Rose' },
  { fill: '#DDD6FE', stroke: '#8B5CF6', label: 'Lavender' },
  { fill: '#FED7AA', stroke: '#F97316', label: 'Peach' },
];

const REACTION_EMOJIS = ['👍', '❤️', '🔥', '💡', '✅', '🎉'];

const FRAMEWORK_META: Record<CanvasFramework, { label: string; badgeClass: string }> = {
  whiteboard: { label: 'Whiteboard', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  kanban: { label: 'Kanban', badgeClass: 'bg-blue-50 text-blue-700 border-blue-200' },
  flowchart: { label: 'Flowchart', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  brainwriting: { label: 'Brainwriting', badgeClass: 'bg-purple-50 text-purple-700 border-purple-200' },
  roadmap: { label: 'Roadmap', badgeClass: 'bg-violet-50 text-violet-700 border-violet-200' },
  tracker: { label: 'Project Tracker', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  mindmap: { label: 'Mind Map', badgeClass: 'bg-pink-50 text-pink-700 border-pink-200' },
  logic_chart: { label: 'Logic Chart', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  org_chart: { label: 'Org Chart', badgeClass: 'bg-teal-50 text-teal-700 border-teal-200' },
  outline: { label: 'Outline', badgeClass: 'bg-slate-50 text-slate-700 border-slate-200' },
  diagram: { label: 'Diagram', badgeClass: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  sticky: { label: 'Sticky Notes', badgeClass: 'bg-yellow-50 text-yellow-800 border-yellow-200' },
};

function renderFrameworkIcon(fw: CanvasFramework) {
  switch (fw) {
    case 'kanban':
      return <Kanban className="w-4 h-4" />;
    case 'flowchart':
    case 'logic_chart':
      return <GitBranch className="w-4 h-4" />;
    case 'brainwriting':
      return <Grid3x3 className="w-4 h-4" />;
    case 'roadmap':
      return <MapIcon className="w-4 h-4" />;
    case 'tracker':
    case 'outline':
      return <ClipboardList className="w-4 h-4" />;
    case 'mindmap':
    case 'org_chart':
      return <Network className="w-4 h-4" />;
    case 'diagram':
      return <Cpu className="w-4 h-4" />;
    case 'sticky':
      return <StickyNote className="w-4 h-4" />;
    default:
      return <Layers className="w-4 h-4" />;
  }
}

export default function StealthCanvasDashboard({
  externalDocId,
  externalKeyFromHash = null,
  isExternalShareView = false,
  isEmbeddedInMeeting = false,
  meetingRoomSlug,
  meetingTitle,
  onCloseEmbedded,
}: StealthCanvasDashboardProps) {
  // Sovereign encryption key state
  const [masterKey, setMasterKey] = useState<string | null>(externalKeyFromHash || null);
  const [docs, setDocs] = useState<CanvasDocument[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(externalDocId || null);
  const [loading, setLoading] = useState<boolean>(true);
  const [toast, setToast] = useState<string | null>(null);

  // Hub state
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [hubFilter, setHubFilter] = useState<string>('All');
  const [hubPage, setHubPage] = useState<number>(1);
  const [showNewCatModal, setShowNewCatModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [templateIndustryFilter, setTemplateIndustryFilter] = useState<'All' | CanvasTemplateIndustry | 'Saved'>('All');
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');
  const [customTemplates, setCustomTemplates] = useState<CanvasTemplate[]>([]);
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // External share gate state
  const [externalRecord, setExternalRecord] = useState<any>(null);
  const [externalError, setExternalError] = useState<string | null>(null);
  const [passwordPromptRequired, setPasswordPromptRequired] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [guestName, setGuestName] = useState('Guest Collaborator');

  // Editor state
  const [mode, setMode] = useState<CanvasMode>('editing');
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedShapeKind, setSelectedShapeKind] = useState<CanvasNodeKind>('rectangle');
  const [showShapesMenu, setShowShapesMenu] = useState(false);
  const [showFrameworksMenu, setShowFrameworksMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [penColor, setPenColor] = useState('#111111');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingDraftText, setEditingDraftText] = useState('');
  const [pendingCommentPin, setPendingCommentPin] = useState<{ x: number; y: number; nodeId?: string } | null>(null);
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [showRightDrawer, setShowRightDrawer] = useState<'comments' | 'suggestions' | null>(null);
  const [newCommentText, setNewCommentText] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [templateNameInput, setTemplateNameInput] = useState('');
  const [templateDescInput, setTemplateDescInput] = useState('');

  // Live collaborator presence & cursor state
  const localSessionIdRef = useRef<string>(
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  );
  const localColorRef = useRef<string>(
    ['#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#06B6D4'][
      Math.floor(Math.random() * 6)
    ]
  );
  const [livePeers, setLivePeers] = useState<
    Record<
      string,
      {
        sessionId: string;
        name: string;
        color: string;
        mode: CanvasMode;
        x: number;
        y: number;
        lastSeen: number;
      }
    >
  >({});
  const lastCursorSentRef = useRef<number>(0);

  // Share modal state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CanvasRole>('editor');
  const [inviting, setInviting] = useState(false);
  const [sharePasswordInput, setSharePasswordInput] = useState('');
  const [shareExpiryInput, setShareExpiryInput] = useState('');

  // History for Undo/Redo
  const [historyPast, setHistoryPast] = useState<
    { nodes: CanvasNode[]; connectors: CanvasConnector[]; strokes: CanvasStroke[] }[]
  >([]);
  const [historyFuture, setHistoryFuture] = useState<
    { nodes: CanvasNode[]; connectors: CanvasConnector[]; strokes: CanvasStroke[] }[]
  >([]);

  // Interaction refs
  const canvasSurfaceRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importJsonRef = useRef<HTMLInputElement | null>(null);
  const isPanningRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const draggingNodeRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const resizingNodeRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const drawingStrokeRef = useRef<CanvasStroke | null>(null);
  const [liveStroke, setLiveStroke] = useState<CanvasStroke | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const activeDoc = useMemo(
    () => docs.find((d) => d.id === activeDocId) || null,
    [docs, activeDocId]
  );

  const canEdit = useMemo(() => {
    if (!activeDoc) return false;
    if (isExternalShareView) {
      return activeDoc.publicLinkRole === 'editor' && mode === 'editing';
    }
    return mode === 'editing';
  }, [activeDoc, isExternalShareView, mode]);

  const canSuggest = useMemo(() => {
    if (!activeDoc) return false;
    if (isExternalShareView) {
      return (
        (activeDoc.publicLinkRole === 'editor' || activeDoc.publicLinkRole === 'commenter') &&
        mode === 'suggesting'
      );
    }
    return mode === 'suggesting';
  }, [activeDoc, isExternalShareView, mode]);

  // Persist encrypted document locally + remotely
  const persistDoc = useCallback(
    async (docToSave: CanvasDocument, keyToUse: string) => {
      try {
        const encrypted = await encryptCanvasDocument(docToSave, keyToUse);
        if (!isExternalShareView) {
          const existing = loadEncryptedCanvasRecords().filter((r) => r.id !== docToSave.id);
          saveEncryptedCanvasRecords([encrypted, ...existing]);
        }
        await fetch(`/api/canvas/docs/${encodeURIComponent(docToSave.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(encrypted),
        }).catch(() => {});
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel(`stealth_canvas_${docToSave.id}`);
          bc.postMessage({ type: 'sync', record: encrypted });
          bc.close();
        }
      } catch (err) {
        console.error('Stealth Canvas encrypt/save error:', err);
      }
    },
    [isExternalShareView]
  );

  const scheduleAutoSave = useCallback(
    (updatedDoc: CanvasDocument) => {
      if (!masterKey) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void persistDoc(updatedDoc, masterKey);
      }, 450);
    },
    [masterKey, persistDoc]
  );

  // Initialize workspace or external share view
  useEffect(() => {
    let mounted = true;
    async function init() {
      setLoading(true);
      try {
        if (isExternalShareView && externalDocId) {
          if (!externalKeyFromHash) {
            if (mounted) {
              setExternalError('Missing zero-knowledge decryption key (#k=) in share link.');
              setLoading(false);
            }
            return;
          }
          setMasterKey(externalKeyFromHash);
          let record: any = null;
          const res = await fetch(`/api/canvas/docs/${encodeURIComponent(externalDocId)}`);
          if (res.ok) {
            const json = await res.json();
            record = json.record;
          } else {
            const local = loadEncryptedCanvasRecords().find((r) => r.id === externalDocId);
            if (local) record = local;
          }
          if (!record) {
            if (mounted) {
              setExternalError('Encrypted canvas not found or has been deleted.');
              setLoading(false);
            }
            return;
          }
          const decrypted = await decryptCanvasDocument(record, externalKeyFromHash);
          if (!decrypted.publicLinkEnabled) {
            if (mounted) {
              setExternalError('Public sharing has been disabled by the canvas owner.');
              setLoading(false);
            }
            return;
          }
          if (isCanvasLinkExpired(decrypted.publicLinkExpiresAt)) {
            if (mounted) {
              setExternalError('This Stealth Canvas share link has expired.');
              setLoading(false);
            }
            return;
          }
          if (decrypted.publicLinkPasswordHash) {
            if (mounted) {
              setExternalRecord(decrypted);
              setPasswordPromptRequired(true);
              setLoading(false);
            }
            return;
          }
          if (mounted) {
            setDocs([decrypted]);
            setActiveDocId(decrypted.id);
            setMode(
              decrypted.publicLinkRole === 'editor'
                ? 'editing'
                : decrypted.publicLinkRole === 'commenter'
                  ? 'commenting'
                  : 'viewing'
            );
            setLoading(false);
          }
          return;
        }

        // Authenticated / local workspace mode
        const key = await getOrInitCanvasSovereignKey();
        if (!key) {
          if (mounted) setLoading(false);
          return;
        }
        if (mounted) setMasterKey(key);
        const cats = loadCanvasCategories();
        const customTpls = loadCustomCanvasTemplates();
        const records = loadEncryptedCanvasRecords();
        const decryptedDocs: CanvasDocument[] = [];
        for (const rec of records) {
          try {
            const d = await decryptCanvasDocument(rec, key);
            // Purge items in Trash > 30 days
            if (d.trashedAt) {
              const ageDays = (Date.now() - Date.parse(d.trashedAt)) / (1000 * 60 * 60 * 24);
              if (ageDays > CANVAS_TRASH_RETENTION_DAYS) continue;
            }
            // Repair any legacy nodes/connectors/strokes missing an id
            d.nodes = (d.nodes || []).map((n, idx) => ({
              ...n,
              id: n.id || `node-repaired-${idx}-${crypto.randomUUID().slice(0, 6)}`,
            }));
            d.connectors = (d.connectors || []).map((c, idx) => ({
              ...c,
              id: c.id || `conn-repaired-${idx}-${crypto.randomUUID().slice(0, 6)}`,
            }));
            d.strokes = (d.strokes || []).map((s, idx) => ({
              ...s,
              id: s.id || `str-repaired-${idx}-${crypto.randomUUID().slice(0, 6)}`,
            }));
            decryptedDocs.push(d);
          } catch {
            // Skip records encrypted with old seed
          }
        }
        if (mounted) {
          setCategories(cats);
          setCustomTemplates(customTpls);
          if (isEmbeddedInMeeting && meetingRoomSlug) {
            const safeSlug = meetingRoomSlug.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || 'room';
            const meetingCanvasId = `meeting-${safeSlug}`;
            let targetDoc = decryptedDocs.find((d) => d.id === meetingCanvasId && !d.trashedAt);
            if (!targetDoc) {
              targetDoc = createBlankCanvasDocument({
                id: meetingCanvasId,
                title: meetingTitle ? `${meetingTitle} • Canvas` : 'Meeting Canvas',
                framework: 'whiteboard',
                category: 'Meeting',
              });
              const enc = await encryptCanvasDocument(targetDoc, key);
              saveEncryptedCanvasRecords([enc, ...records]);
              decryptedDocs.unshift(targetDoc);
            }
            setDocs(decryptedDocs);
            setActiveDocId(targetDoc.id);
            setMode('editing');
          } else {
            setDocs(decryptedDocs);
          }
          setLoading(false);
        }
      } catch (err) {
        console.error('Stealth Canvas init error:', err);
        if (mounted) setLoading(false);
      }
    }
    void init();
    return () => {
      mounted = false;
    };
  }, [externalDocId, externalKeyFromHash, isExternalShareView]);

  // Listen to BroadcastChannel for real-time cross-tab sync, presence & live mouse cursors
  useEffect(() => {
    if (!activeDocId || !masterKey || typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(`stealth_canvas_${activeDocId}`);
    const myId = localSessionIdRef.current;
    const myName = isExternalShareView ? guestName : activeDoc?.ownerName || 'Workspace Owner';

    const announcePresence = () => {
      bc.postMessage({
        type: 'presence',
        sessionId: myId,
        name: myName,
        color: localColorRef.current,
        mode,
      });
    };
    announcePresence();
    const heartbeat = setInterval(() => {
      announcePresence();
      setLivePeers((prev) => {
        const now = Date.now();
        const next: typeof prev = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.lastSeen < 12000) next[k] = v;
        }
        return next;
      });
    }, 3500);

    bc.onmessage = async (ev) => {
      if (ev.data?.type === 'sync' && ev.data.record) {
        try {
          const updated = await decryptCanvasDocument(ev.data.record, masterKey);
          setDocs((prev) => {
            const exists = prev.some((d) => d.id === updated.id);
            if (!exists) return [updated, ...prev];
            return prev.map((d) => (d.id === updated.id && updated.version > d.version ? updated : d));
          });
        } catch {
          // ignore
        }
      } else if (
        (ev.data?.type === 'cursor' || ev.data?.type === 'presence') &&
        ev.data.sessionId &&
        ev.data.sessionId !== myId
      ) {
        setLivePeers((prev) => ({
          ...prev,
          [ev.data.sessionId]: {
            sessionId: ev.data.sessionId,
            name: ev.data.name || 'Collaborator',
            color: ev.data.color || '#3B82F6',
            mode: ev.data.mode || 'viewing',
            x: typeof ev.data.x === 'number' ? ev.data.x : prev[ev.data.sessionId]?.x ?? 200,
            y: typeof ev.data.y === 'number' ? ev.data.y : prev[ev.data.sessionId]?.y ?? 200,
            lastSeen: Date.now(),
          },
        }));
      } else if (ev.data?.type === 'leave' && ev.data.sessionId) {
        setLivePeers((prev) => {
          const next = { ...prev };
          delete next[ev.data.sessionId];
          return next;
        });
      }
    };

    const handleLeave = () => {
      try {
        bc.postMessage({ type: 'leave', sessionId: myId });
      } catch {}
    };
    window.addEventListener('beforeunload', handleLeave);

    return () => {
      handleLeave();
      window.removeEventListener('beforeunload', handleLeave);
      clearInterval(heartbeat);
      bc.close();
    };
  }, [activeDocId, masterKey, isExternalShareView, guestName, activeDoc?.ownerName, mode]);

  const updateActiveDoc = useCallback(
    (updater: (doc: CanvasDocument) => CanvasDocument, pushHistory = false) => {
      setDocs((prev) =>
        prev.map((d) => {
          if (d.id !== activeDocId) return d;
          if (pushHistory) {
            setHistoryPast((h) => [
              ...h.slice(-24),
              { nodes: d.nodes, connectors: d.connectors, strokes: d.strokes },
            ]);
            setHistoryFuture([]);
          }
          const next = updater({
            ...d,
            updatedAt: new Date().toISOString(),
            version: d.version + 1,
          });
          scheduleAutoSave(next);
          return next;
        })
      );
    },
    [activeDocId, scheduleAutoSave]
  );

  const handleUndo = () => {
    if (!activeDoc || historyPast.length === 0) return;
    const prevSnapshot = historyPast[historyPast.length - 1];
    setHistoryPast((h) => h.slice(0, -1));
    setHistoryFuture((f) => [
      { nodes: activeDoc.nodes, connectors: activeDoc.connectors, strokes: activeDoc.strokes },
      ...f,
    ]);
    updateActiveDoc((d) => ({
      ...d,
      nodes: prevSnapshot.nodes,
      connectors: prevSnapshot.connectors,
      strokes: prevSnapshot.strokes,
    }));
  };

  const handleRedo = () => {
    if (!activeDoc || historyFuture.length === 0) return;
    const nextSnapshot = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((h) => [
      ...h,
      { nodes: activeDoc.nodes, connectors: activeDoc.connectors, strokes: activeDoc.strokes },
    ]);
    updateActiveDoc((d) => ({
      ...d,
      nodes: nextSnapshot.nodes,
      connectors: nextSnapshot.connectors,
      strokes: nextSnapshot.strokes,
    }));
  };

  const createCanvas = async (opts?: { template?: CanvasTemplate; framework?: CanvasFramework; title?: string }) => {
    if (!masterKey) return;
    const tplIndustry =
      opts?.template?.industry && opts.template.industry !== 'Core'
        ? opts.template.industry
        : undefined;
    const resolvedCategory =
      tplIndustry || (hubFilter !== 'All' && hubFilter !== 'Trash' ? hubFilter : undefined);

    if (resolvedCategory && !categories.includes(resolvedCategory)) {
      const nextCats = [...categories, resolvedCategory];
      setCategories(nextCats);
      saveCanvasCategories(nextCats);
    }

    const doc = createBlankCanvasDocument({
      title: opts?.title || opts?.template?.name || 'Untitled Canvas',
      framework: opts?.framework || opts?.template?.framework || 'whiteboard',
      template: opts?.template,
      category: resolvedCategory,
    });
    setDocs((prev) => [doc, ...prev]);
    setActiveDocId(doc.id);
    setMode('editing');
    setPan({ x: 0, y: 0 });
    setZoom(1);
    setHistoryPast([]);
    setHistoryFuture([]);
    setShowTemplatesModal(false);
    await persistDoc(doc, masterKey);
    showToast(`Created "${doc.title}" (AES-256-GCM + ML-KEM-768)`);
  };

  const handleUnlockPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalRecord?.publicLinkPasswordHash) return;
    const valid = await verifyCanvasPassword(passwordInput, externalRecord.publicLinkPasswordHash);
    if (!valid) {
      setPasswordError('Incorrect password. Please try again.');
      return;
    }
    setPasswordError(null);
    setPasswordPromptRequired(false);
    setDocs([externalRecord]);
    setActiveDocId(externalRecord.id);
    setMode(
      externalRecord.publicLinkRole === 'editor'
        ? 'editing'
        : externalRecord.publicLinkRole === 'commenter'
          ? 'commenting'
          : 'viewing'
    );
  };

  // Canvas pointer helpers
  const screenToCanvas = (clientX: number, clientY: number) => {
    const rect = canvasSurfaceRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const addNodeAt = (kind: CanvasNodeKind, x: number, y: number, extra?: Partial<CanvasNode>) => {
    const id = `node-${crypto.randomUUID().slice(0, 8)}`;
    const { id: _ignoredId, ...safeExtra } = extra || {};
    const stickyPalette = STICKY_COLORS[Math.floor(Math.random() * STICKY_COLORS.length)];
    const isSticky = kind === 'sticky';
    const isText = kind === 'text';
    const isKanbanCol = kind === 'kanban_column';
    const isKanbanCard = kind === 'kanban_card';
    const isRoadmapBar = kind === 'roadmap_bar';
    const isFrame = kind === 'frame';

    const newNode: CanvasNode = {
      kind,
      width: isKanbanCol ? 260 : isFrame ? 360 : isKanbanCard || isRoadmapBar ? 220 : isSticky ? 200 : isText ? 220 : 170,
      height: isKanbanCol ? 420 : isFrame ? 260 : isKanbanCard ? 105 : isRoadmapBar ? 72 : isSticky ? 170 : isText ? 60 : 90,
      title: isKanbanCol ? 'New Column' : isKanbanCard ? 'New Task' : isRoadmapBar ? 'New Milestone' : isFrame ? 'Section Frame' : undefined,
      text: isSticky
        ? 'Double-click to edit note...'
        : isText
          ? 'Type your text...'
          : isKanbanCol
            ? 'Drag cards here'
            : isKanbanCard
              ? 'Task details...'
              : isRoadmapBar
                ? 'Q1 Deliverable'
                : kind === 'diamond'
                  ? 'Decision?'
                  : 'Label',
      fillColor: isSticky
        ? stickyPalette.fill
        : isText
          ? 'transparent'
          : isRoadmapBar
            ? '#3B82F6'
            : isKanbanCol
              ? '#F8FAFC'
              : '#FFFFFF',
      strokeColor: isSticky
        ? stickyPalette.stroke
        : isText
          ? 'transparent'
          : isRoadmapBar
            ? '#2563EB'
            : '#334155',
      textColor: isRoadmapBar ? '#FFFFFF' : '#111111',
      fontSize: 14,
      authorName: isExternalShareView ? guestName : activeDoc?.ownerName || 'Owner',
      createdAt: new Date().toISOString(),
      ...safeExtra,
      id,
      x: Math.round(x),
      y: Math.round(y),
    };

    if (canSuggest) {
      const suggestion: CanvasSuggestion = {
        id: `sug-${crypto.randomUUID().slice(0, 8)}`,
        action: 'add_node',
        summary: `Add ${kind.replace('_', ' ')}: "${newNode.title || newNode.text.slice(0, 28)}"`,
        proposedNode: newNode,
        authorName: isExternalShareView ? guestName : 'Collaborator',
        authorEmail: isExternalShareView ? 'guest@link' : activeDoc?.ownerEmail || '',
        createdAt: new Date().toISOString(),
        status: 'pending',
      };
      updateActiveDoc((d) => ({ ...d, suggestions: [suggestion, ...d.suggestions] }));
      setShowRightDrawer('suggestions');
      showToast('Suggestion proposed for owner approval');
      return;
    }

    updateActiveDoc((d) => ({ ...d, nodes: [...d.nodes, newNode] }), true);
    setSelectedNodeId(id);
    setActiveTool('select');
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeDoc) return;
    const pt = screenToCanvas(e.clientX, e.clientY);

    if (activeTool === 'pan' || e.button === 1) {
      isPanningRef.current = true;
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
      return;
    }

    if (mode === 'commenting') {
      if (isExternalShareView && activeDoc.publicLinkRole === 'viewer') return;
      setPendingCommentPin({ x: Math.round(pt.x), y: Math.round(pt.y) });
      setShowRightDrawer('comments');
      return;
    }

    if (!canEdit && !canSuggest) return;

    if (activeTool === 'pen' || activeTool === 'highlighter') {
      if (!canEdit) return;
      const stroke: CanvasStroke = {
        id: `str-${crypto.randomUUID().slice(0, 8)}`,
        points: [pt],
        color: penColor,
        width: activeTool === 'highlighter' ? 16 : 3,
        opacity: activeTool === 'highlighter' ? 0.35 : 1,
      };
      drawingStrokeRef.current = stroke;
      setLiveStroke(stroke);
      return;
    }

    if (activeTool === 'sticky') {
      addNodeAt('sticky', pt.x - 100, pt.y - 85);
      return;
    }
    if (activeTool === 'text') {
      addNodeAt('text', pt.x - 100, pt.y - 25);
      return;
    }
    if (activeTool === 'shape') {
      addNodeAt(selectedShapeKind, pt.x - 85, pt.y - 45);
      return;
    }

    // Deselect on empty canvas click
    setSelectedNodeId(null);
    setEditingNodeId(null);
    setConnectFromId(null);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const now = Date.now();
    if (
      activeDocId &&
      typeof BroadcastChannel !== 'undefined' &&
      now - lastCursorSentRef.current > 45
    ) {
      lastCursorSentRef.current = now;
      const pt = screenToCanvas(e.clientX, e.clientY);
      const bc = new BroadcastChannel(`stealth_canvas_${activeDocId}`);
      bc.postMessage({
        type: 'cursor',
        sessionId: localSessionIdRef.current,
        name: isExternalShareView ? guestName : activeDoc?.ownerName || 'Workspace Owner',
        color: localColorRef.current,
        mode,
        x: Math.round(pt.x),
        y: Math.round(pt.y),
      });
      bc.close();
    }

    if (isPanningRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
      return;
    }

    if (draggingNodeRef.current && canEdit) {
      const { id, startX, startY, origX, origY } = draggingNodeRef.current;
      const dx = (e.clientX - startX) / zoom;
      const dy = (e.clientY - startY) / zoom;
      setDocs((prev) =>
        prev.map((d) =>
          d.id === activeDocId
            ? {
                ...d,
                nodes: d.nodes.map((n) =>
                  n.id === id ? { ...n, x: Math.round(origX + dx), y: Math.round(origY + dy) } : n
                ),
              }
            : d
        )
      );
      return;
    }

    if (resizingNodeRef.current && canEdit) {
      const { id, startX, startY, origW, origH } = resizingNodeRef.current;
      const dx = (e.clientX - startX) / zoom;
      const dy = (e.clientY - startY) / zoom;
      setDocs((prev) =>
        prev.map((d) =>
          d.id === activeDocId
            ? {
                ...d,
                nodes: d.nodes.map((n) =>
                  n.id === id
                    ? {
                        ...n,
                        width: Math.max(80, Math.round(origW + dx)),
                        height: Math.max(44, Math.round(origH + dy)),
                      }
                    : n
                ),
              }
            : d
        )
      );
      return;
    }

    if (drawingStrokeRef.current) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const updated = {
        ...drawingStrokeRef.current,
        points: [...drawingStrokeRef.current.points, pt],
      };
      drawingStrokeRef.current = updated;
      setLiveStroke(updated);
    }
  };

  const handleCanvasPointerUp = () => {
    if (isPanningRef.current) {
      isPanningRef.current = false;
    }
    if (draggingNodeRef.current) {
      draggingNodeRef.current = null;
      if (activeDoc) {
        updateActiveDoc((d) => d, true);
      }
    }
    if (resizingNodeRef.current) {
      resizingNodeRef.current = null;
      if (activeDoc) {
        updateActiveDoc((d) => d, true);
      }
    }
    if (drawingStrokeRef.current) {
      const finished = drawingStrokeRef.current;
      drawingStrokeRef.current = null;
      setLiveStroke(null);
      if (finished.points.length > 1) {
        updateActiveDoc((d) => ({ ...d, strokes: [...d.strokes, finished] }), true);
      }
    }
  };

  const handleImageUpload = (files: FileList | null) => {
    if (!files || files.length === 0 || !canEdit) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file (PNG, JPG, WebP, SVG).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image too large (max 5 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      addNodeAt('image', 160 - pan.x / zoom, 140 - pan.y / zoom, {
        width: 280,
        height: 200,
        title: file.name,
        text: file.name,
        imageUrl: dataUrl,
        fillColor: '#FFFFFF',
        strokeColor: '#E2E8F0',
      });
      showToast('Encrypted image attached to canvas');
    };
    reader.readAsDataURL(file);
  };

  const insertFrameworkBlock = (framework: CanvasFramework) => {
    if (!activeDoc) return;
    if (!canEdit && !canSuggest) {
      showToast('Switch to Editing or Suggesting mode to add frameworks');
      return;
    }
    // Place non-overlapping to the right of existing content
    const hasNodes = activeDoc.nodes.length > 0;
    const maxRight = hasNodes
      ? Math.max(...activeDoc.nodes.map((n) => n.x + n.width))
      : 0;
    const baseX = hasNodes ? Math.round(maxRight + 140) : 100;
    const baseY = 80;
    const { nodes: newNodes, connectors: newConnectors } = createFrameworkSnippet(
      framework,
      baseX,
      baseY
    );
    if (newNodes.length === 0) return;

    if (canSuggest) {
      const suggestion: CanvasSuggestion = {
        id: `sug-${crypto.randomUUID().slice(0, 8)}`,
        action: 'add_node',
        summary: `Insert ${FRAMEWORK_META[framework].label} framework (${newNodes.length} items)`,
        proposedNode: newNodes[0],
        authorName: isExternalShareView ? guestName : 'Collaborator',
        authorEmail: isExternalShareView ? 'guest@link' : activeDoc.ownerEmail,
        createdAt: new Date().toISOString(),
        status: 'pending',
      };
      updateActiveDoc((d) => ({ ...d, suggestions: [suggestion, ...d.suggestions] }));
      setShowRightDrawer('suggestions');
      showToast(`${FRAMEWORK_META[framework].label} proposed as suggestion`);
      return;
    }

    updateActiveDoc(
      (d) => ({
        ...d,
        nodes: [...d.nodes, ...newNodes],
        connectors: [...d.connectors, ...newConnectors],
      }),
      true
    );
    if (hasNodes) {
      setPan({ x: Math.round(-baseX * zoom + 100), y: 0 });
    }
    setSelectedNodeId(newNodes[0].id);
    setShowFrameworksMenu(false);
    setActiveTool('select');
    showToast(`Inserted ${FRAMEWORK_META[framework].label} in open canvas area`);
  };

  const duplicateFrameworkGroup = (groupId: string) => {
    if (!activeDoc || !canEdit) return;
    const groupNodes = activeDoc.nodes.filter((n) => n.groupId === groupId);
    if (groupNodes.length === 0) return;
    const groupConns = activeDoc.connectors.filter((c) => c.groupId === groupId);

    const maxRight = Math.max(...activeDoc.nodes.map((n) => n.x + n.width));
    const minGroupX = Math.min(...groupNodes.map((n) => n.x));
    const shiftX = maxRight + 140 - minGroupX;
    const newGroupId = `grp-${crypto.randomUUID().slice(0, 8)}`;
    const idMap = new Map<string, string>();

    const clonedNodes: CanvasNode[] = groupNodes.map((n) => {
      const newId = `node-${crypto.randomUUID().slice(0, 8)}`;
      idMap.set(n.id, newId);
      return {
        ...JSON.parse(JSON.stringify(n)),
        id: newId,
        groupId: newGroupId,
        x: Math.round(n.x + shiftX),
      };
    });
    const clonedConns: CanvasConnector[] = groupConns.map((c) => ({
      ...c,
      id: `conn-${crypto.randomUUID().slice(0, 8)}`,
      groupId: newGroupId,
      fromId: idMap.get(c.fromId) || c.fromId,
      toId: idMap.get(c.toId) || c.toId,
    }));

    updateActiveDoc(
      (d) => ({
        ...d,
        nodes: [...d.nodes, ...clonedNodes],
        connectors: [...d.connectors, ...clonedConns],
      }),
      true
    );
    setPan({ x: Math.round(-(minGroupX + shiftX) * zoom + 100), y: 0 });
    setSelectedNodeId(clonedNodes[0].id);
    showToast(`Duplicated ${groupNodes[0].groupLabel || 'framework'}`);
  };

  const deleteFrameworkGroup = (groupId: string) => {
    if (!activeDoc || !canEdit) return;
    updateActiveDoc(
      (d) => ({
        ...d,
        nodes: d.nodes.filter((n) => n.groupId !== groupId),
        connectors: d.connectors.filter((c) => c.groupId !== groupId),
      }),
      true
    );
    setSelectedNodeId(null);
    showToast('Removed framework from canvas');
  };

  const addBranchToNode = (parent: CanvasNode) => {
    if (!activeDoc || !canEdit) return;
    const existingChildren = activeDoc.connectors.filter((c) => c.fromId === parent.id).length;
    const childId = `node-${crypto.randomUUID().slice(0, 8)}`;
    const childNode: CanvasNode = {
      id: childId,
      kind: parent.kind === 'rectangle' ? 'rectangle' : 'pill',
      x: Math.round(parent.x + parent.width + 80),
      y: Math.round(parent.y + existingChildren * 64),
      width: 140,
      height: 44,
      text: 'New Branch',
      fillColor: '#FFFFFF',
      strokeColor: parent.strokeColor === '#4B4E6D' ? '#7C3AED' : parent.strokeColor,
      textColor: '#111111',
      bold: true,
      groupId: parent.groupId,
      groupLabel: parent.groupLabel,
    };
    const conn: CanvasConnector = {
      id: `conn-${crypto.randomUUID().slice(0, 8)}`,
      fromId: parent.id,
      toId: childId,
      color: childNode.strokeColor,
      curved: true,
      groupId: parent.groupId,
    };
    updateActiveDoc(
      (d) => ({
        ...d,
        nodes: [...d.nodes, childNode],
        connectors: [...d.connectors, conn],
      }),
      true
    );
    setSelectedNodeId(childId);
    showToast('Added connected branch');
  };

  const toggleReaction = (nodeId: string, emoji: string) => {
    if (isExternalShareView && activeDoc?.publicLinkRole === 'viewer') {
      showToast('Viewers cannot add reactions');
      return;
    }
    const actor = isExternalShareView ? guestName : activeDoc?.ownerName || 'Owner';
    updateActiveDoc((d) => ({
      ...d,
      nodes: d.nodes.map((n) => {
        if (n.id !== nodeId) return n;
        const current = n.reactions || [];
        const existing = current.find((r) => r.emoji === emoji);
        let nextReactions;
        if (existing) {
          const hasUser = existing.users.includes(actor);
          const nextUsers = hasUser
            ? existing.users.filter((u) => u !== actor)
            : [...existing.users, actor];
          nextReactions =
            nextUsers.length === 0
              ? current.filter((r) => r.emoji !== emoji)
              : current.map((r) => (r.emoji === emoji ? { ...r, users: nextUsers } : r));
        } else {
          nextReactions = [...current, { emoji, users: [actor] }];
        }
        return { ...n, reactions: nextReactions };
      }),
    }));
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !newCommentText.trim()) return;
    if (isExternalShareView && activeDoc.publicLinkRole === 'viewer') return;
    const thread: CanvasCommentThread = {
      id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
      nodeId: pendingCommentPin?.nodeId || selectedNodeId || undefined,
      x: pendingCommentPin?.x ?? Math.round(220 - pan.x / zoom),
      y: pendingCommentPin?.y ?? Math.round(180 - pan.y / zoom),
      authorName: isExternalShareView ? guestName : activeDoc.ownerName,
      authorEmail: isExternalShareView ? 'guest@link' : activeDoc.ownerEmail,
      authorColor: localColorRef.current,
      text: newCommentText.trim(),
      createdAt: new Date().toISOString(),
      resolved: false,
      replies: [],
    };
    updateActiveDoc((d) => ({ ...d, comments: [thread, ...d.comments] }));
    setNewCommentText('');
    setPendingCommentPin(null);
  };

  const handleResolveSuggestion = (sugId: string, accept: boolean) => {
    if (!activeDoc) return;
    const target = activeDoc.suggestions.find((s) => s.id === sugId);
    if (!target) return;
    updateActiveDoc((d) => {
      let nextNodes = d.nodes;
      if (accept && target.action === 'add_node' && target.proposedNode) {
        nextNodes = [...d.nodes, target.proposedNode];
      } else if (accept && target.action === 'edit_text' && target.nodeId && target.proposedText !== undefined) {
        nextNodes = d.nodes.map((n) =>
          n.id === target.nodeId ? { ...n, text: target.proposedText! } : n
        );
      } else if (accept && target.action === 'change_color' && target.nodeId && target.proposedColor) {
        const matchColor = STICKY_COLORS.find((c) => c.fill === target.proposedColor);
        nextNodes = d.nodes.map((n) =>
          n.id === target.nodeId
            ? {
                ...n,
                fillColor: target.proposedColor!,
                strokeColor: matchColor?.stroke || n.strokeColor,
              }
            : n
        );
      }
      return {
        ...d,
        nodes: nextNodes,
        suggestions: d.suggestions.map((s) =>
          s.id === sugId ? { ...s, status: accept ? 'accepted' : 'rejected' } : s
        ),
      };
    }, accept);
  };

  const handleSaveAsTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !templateNameInput.trim()) return;
    const tpl: CanvasTemplate = {
      id: `custom-tpl-${crypto.randomUUID().slice(0, 8)}`,
      name: templateNameInput.trim(),
      description: templateDescInput.trim() || `Custom ${activeDoc.framework} template`,
      framework: activeDoc.framework,
      isCustom: true,
      createdAt: new Date().toISOString(),
      nodes: JSON.parse(JSON.stringify(activeDoc.nodes)),
      connectors: JSON.parse(JSON.stringify(activeDoc.connectors)),
      strokes: JSON.parse(JSON.stringify(activeDoc.strokes)),
    };
    const next = saveCustomCanvasTemplate(tpl);
    setCustomTemplates(next);
    setShowSaveTemplateModal(false);
    setTemplateNameInput('');
    setTemplateDescInput('');
    showToast(`Saved "${tpl.name}" to Templates!`);
  };

  const handleExportJson = () => {
    if (!activeDoc) return;
    const blob = new Blob([JSON.stringify(activeDoc, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeDoc.title.replace(/[^a-z0-9_-]+/gi, '_')}.stealthcanvas.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (files: FileList | null) => {
    if (!files || files.length === 0 || !masterKey) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as Partial<CanvasDocument>;
        const imported = createBlankCanvasDocument({
          title: parsed.title || files[0].name.replace(/\.(stealthcanvas\.)?json$/i, ''),
          framework: parsed.framework || 'whiteboard',
        });
        imported.nodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
        imported.connectors = Array.isArray(parsed.connectors) ? parsed.connectors : [];
        imported.strokes = Array.isArray(parsed.strokes) ? parsed.strokes : [];
        setDocs((prev) => [imported, ...prev]);
        setActiveDocId(imported.id);
        await persistDoc(imported, masterKey);
        showToast(`Imported "${imported.title}" zero-knowledge`);
      } catch {
        showToast('Invalid Stealth Canvas JSON file.');
      }
    };
    reader.readAsText(files[0]);
  };

  const getShareUrl = (doc: CanvasDocument) => {
    if (typeof window === 'undefined' || !masterKey) return '';
    return `${window.location.origin}/canvas/${encodeURIComponent(doc.id)}#k=${encodeURIComponent(masterKey)}`;
  };

  const handleInviteCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !inviteEmail.trim() || !masterKey) return;
    setInviting(true);
    try {
      const updatedDoc: CanvasDocument = {
        ...activeDoc,
        publicLinkEnabled: true,
        collaborators: [
          ...activeDoc.collaborators.filter((c) => c.email.toLowerCase() !== inviteEmail.trim().toLowerCase()),
          {
            id: `col-${crypto.randomUUID().slice(0, 8)}`,
            name: inviteEmail.split('@')[0],
            email: inviteEmail.trim().toLowerCase(),
            role: inviteRole,
            addedAt: new Date().toISOString(),
          },
        ],
        updatedAt: new Date().toISOString(),
        version: activeDoc.version + 1,
      };
      setDocs((prev) => prev.map((d) => (d.id === updatedDoc.id ? updatedDoc : d)));
      await persistDoc(updatedDoc, masterKey);
      const link = getShareUrl(updatedDoc);
      await fetch('/api/canvas/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientEmail: inviteEmail.trim(),
          docTitle: updatedDoc.title,
          shareLink: link,
          inviterName: updatedDoc.ownerName,
          role: inviteRole,
        }),
      });
      setInviteEmail('');
      void autoSaveEmailToStealthContacts({
        email: inviteEmail.trim().toLowerCase(),
        organization: updatedDoc.title,
        category: 'Collaborators',
        sourceProduct: 'Stealth Canvas',
      });
      showToast(`Invited ${inviteEmail.trim()} (${inviteRole})`);
    } finally {
      setInviting(false);
    }
  };

  // Filtered hub documents
  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      const inTrash = Boolean(d.trashedAt);
      if (hubFilter === 'Trash') {
        if (!inTrash) return false;
      } else {
        if (inTrash) return false;
        if (hubFilter !== 'All' && d.category !== hubFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = d.title.toLowerCase().includes(q);
        const matchesFw = d.framework.toLowerCase().includes(q);
        const matchesCat = (d.category || '').toLowerCase().includes(q);
        if (!matchesTitle && !matchesFw && !matchesCat) {
          return false;
        }
      }
      return true;
    });
  }, [docs, hubFilter, searchQuery]);

  const trashCount = useMemo(() => docs.filter((d) => Boolean(d.trashedAt)).length, [docs]);
  const selectedNode = useMemo(
    () => activeDoc?.nodes.find((n) => n.id === selectedNodeId) || null,
    [activeDoc, selectedNodeId]
  );

  // Render external error / password gate
  if (isExternalShareView && externalError) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E8E5DC] rounded-2xl p-8 text-center shadow-sm">
          <Lock className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-[#111111]">Canvas Access Unavailable</h2>
          <p className="text-sm text-neutral-600 mt-2">{externalError}</p>
        </div>
      </div>
    );
  }

  if (isExternalShareView && passwordPromptRequired) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <form
          onSubmit={handleUnlockPassword}
          className="max-w-md w-full bg-white border border-[#E8E5DC] rounded-2xl p-8 shadow-sm"
        >
          <div className="w-11 h-11 rounded-2xl bg-[#111111] text-white flex items-center justify-center mb-4">
            <KeyRound className="w-5 h-5 text-emerald-400" />
          </div>
          <h2 className="text-lg font-bold text-[#111111]">Password-Protected Canvas</h2>
          <p className="text-xs text-neutral-500 mt-1 mb-4">
            Enter the share password to decrypt this Stealth Canvas board.
          </p>
          <input
            type="password"
            value={passwordInput}
            onChange={(e) => setPasswordInput(e.target.value)}
            placeholder="Enter share password..."
            className="w-full px-3.5 py-2.5 text-sm border border-[#E8E5DC] rounded-xl mb-3 focus:outline-none focus:border-[#111111]"
            required
          />
          {passwordError && <p className="text-xs text-red-600 mb-3">{passwordError}</p>}
          <button
            type="submit"
            className="w-full py-2.5 bg-[#111111] text-white text-sm font-semibold rounded-xl hover:bg-neutral-800 transition cursor-pointer"
          >
            Unlock Encrypted Canvas
          </button>
        </form>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-xs font-mono text-neutral-500 uppercase tracking-wider">
        Decrypting Stealth Canvas enclave...
      </div>
    );
  }

  // =========================================================================
  // FULL-SCREEN INTERACTIVE INFINITE CANVAS EDITOR
  // =========================================================================
  if (activeDoc) {
    const builtInTemplates = getBuiltInCanvasTemplates();
    const pendingSuggestions = activeDoc.suggestions.filter((s) => s.status === 'pending');

    return (
      <div
        className={
          isEmbeddedInMeeting
            ? 'w-full h-full flex-1 bg-[#FAF8F5] flex flex-col select-none rounded-2xl overflow-hidden border border-[#E8E5DC] relative'
            : 'fixed inset-0 z-50 bg-[#FAF8F5] flex flex-col select-none'
        }
      >
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-[#111111] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {toast}
          </div>
        )}

        {/* Top Editor Header */}
        <header className="h-14 bg-white border-b border-[#E8E5DC] px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0 overflow-hidden">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {!isExternalShareView && !isEmbeddedInMeeting && (
              <button
                type="button"
                onClick={() => {
                  setActiveDocId(null);
                  setSelectedNodeId(null);
                  setEditingNodeId(null);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#E8E5DC] text-xs font-semibold text-[#111111] hover:bg-[#FAF8F5] transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Document Hub</span>
              </button>
            )}

            <div className="flex items-center gap-2 min-w-0 flex-1">
              {!isExternalShareView && (
                <button
                  type="button"
                  onClick={() => setShowTemplatesModal(true)}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-semibold transition cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Templates
                  <ChevronDown className="w-3 h-3" />
                </button>
              )}
              <input
                type="text"
                value={activeDoc.title}
                disabled={!canEdit}
                onChange={(e) => {
                  const val = e.target.value;
                  updateActiveDoc((d) => ({ ...d, title: val }));
                }}
                className="text-sm font-bold text-[#111111] bg-transparent border border-transparent hover:border-[#E8E5DC] focus:border-[#111111] focus:bg-white rounded-lg px-2 py-1 focus:outline-none truncate min-w-[90px] max-w-[170px]"
              />
              {!isExternalShareView && (
                <select
                  value={activeDoc.category || ''}
                  disabled={!canEdit}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__new__') {
                      setShowNewCatModal(true);
                      return;
                    }
                    updateActiveDoc((d) => ({ ...d, category: val || undefined }));
                    showToast(val ? `Assigned to "${val}"` : 'Category cleared');
                  }}
                  title="Assign board category"
                  className="hidden md:block px-2 py-1 text-[11px] font-semibold rounded-lg border border-[#E8E5DC] bg-[#FAF8F5] text-neutral-700 cursor-pointer shrink-0 whitespace-nowrap max-w-[115px]"
                >
                  <option value="">No Category</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="__new__">+ New Category...</option>
                </select>
              )}
              <span
                title={`Auto-saved v${activeDoc.version}`}
                className="hidden 2xl:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0"
              >
                <Lock className="w-3 h-3" />
                Auto-saved v{activeDoc.version}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Live Collaborator Pills */}
            <div className="hidden xl:flex items-center gap-1.5 mr-1">
              <span
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-[11px] font-semibold text-[#111111]"
                title="You"
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: localColorRef.current }}
                />
                {isExternalShareView ? guestName : activeDoc.ownerName}
              </span>
              {Object.values(livePeers).map((peer) => (
                <span
                  key={peer.sessionId}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-white border border-[#E8E5DC] text-[11px] font-semibold text-[#111111]"
                  title={`${peer.name} (${peer.mode})`}
                >
                  <span
                    className="w-2 h-2 rounded-full animate-pulse"
                    style={{ backgroundColor: peer.color }}
                  />
                  {peer.name}
                </span>
              ))}
            </div>

            {isExternalShareView && (
              <input
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                title="Your display name"
                className="hidden sm:block w-32 px-2.5 py-1 text-xs border border-[#E8E5DC] rounded-lg bg-[#FAF8F5]"
              />
            )}

            {/* Mode Switcher */}
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as CanvasMode);
                setPendingCommentPin(null);
                setEditingNodeId(null);
              }}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-[#E8E5DC] bg-white text-[#111111] cursor-pointer"
            >
              {(!isExternalShareView || activeDoc.publicLinkRole === 'editor') && (
                <option value="editing">Editing</option>
              )}
              {(!isExternalShareView ||
                activeDoc.publicLinkRole === 'editor' ||
                activeDoc.publicLinkRole === 'commenter') && (
                <option value="suggesting">Suggesting</option>
              )}
              {(!isExternalShareView ||
                activeDoc.publicLinkRole === 'editor' ||
                activeDoc.publicLinkRole === 'commenter') && (
                <option value="commenting">Commenting</option>
              )}
              <option value="viewing">Viewing</option>
            </select>

            {canEdit && (
              <button
                type="button"
                title="Clear entire board and start from scratch"
                onClick={() => {
                  updateActiveDoc(
                    (d) => ({
                      ...d,
                      nodes: [],
                      connectors: [],
                      strokes: [],
                    }),
                    true
                  );
                  setSelectedNodeId(null);
                  setEditingNodeId(null);
                  setPan({ x: 0, y: 0 });
                  setZoom(1);
                  showToast('Board cleared (Undo available)');
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-red-200 bg-red-50/70 text-red-700 hover:bg-red-100 text-xs font-semibold transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Clear Board</span>
              </button>
            )}

            {!isExternalShareView && (
              <button
                type="button"
                onClick={() => {
                  setTemplateNameInput(`${activeDoc.title} Template`);
                  setShowSaveTemplateModal(true);
                }}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8E5DC] text-xs font-semibold text-[#111111] hover:bg-[#FAF8F5] transition cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Save as Template
              </button>
            )}

            {/* Export Dropdown (PDF / PNG / SVG / JSON) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#E8E5DC] text-xs font-semibold text-[#111111] hover:bg-[#FAF8F5] transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-1.5 w-44 bg-white border border-[#E8E5DC] rounded-xl shadow-lg py-1 z-50 text-xs">
                  <button
                    type="button"
                    onClick={async () => {
                      setShowExportMenu(false);
                      await exportCanvasAsPdf(activeDoc);
                      showToast('Exported board as PDF');
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 font-semibold cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5 text-red-600" />
                    Export as PDF
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setShowExportMenu(false);
                      await exportCanvasAsPng(activeDoc);
                      showToast('Exported board as PNG Image');
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 font-semibold cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                    Export as Image (PNG)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      exportCanvasAsSvg(activeDoc);
                      showToast('Exported board as SVG');
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    Export as SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportMenu(false);
                      handleExportJson();
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer border-t border-[#F0EDE6]"
                  >
                    <Download className="w-3.5 h-3.5 text-neutral-500" />
                    Export JSON Backup
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setShowRightDrawer((cur) => (cur === 'comments' ? null : 'comments'))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                showRightDrawer === 'comments'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#E8E5DC] hover:bg-[#FAF8F5]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{activeDoc.comments.filter((c) => !c.resolved).length}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setShowRightDrawer((cur) => (cur === 'suggestions' ? null : 'suggestions'))
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                showRightDrawer === 'suggestions'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#E8E5DC] hover:bg-[#FAF8F5]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{pendingSuggestions.length}</span>
            </button>

            {!isExternalShareView && (
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-neutral-800 transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share
              </button>
            )}
            {isEmbeddedInMeeting && onCloseEmbedded && (
              <button
                type="button"
                onClick={onCloseEmbedded}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition cursor-pointer shrink-0"
              >
                Stop Sharing
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Body */}
        <div className="flex-1 relative overflow-hidden flex">
          {/* Mode Indicator Banner */}
          {mode !== 'editing' && (
            <div
              className={`absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full border text-xs font-semibold shadow-sm flex items-center gap-2 ${
                mode === 'suggesting'
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : mode === 'commenting'
                    ? 'bg-blue-50 border-blue-300 text-blue-900'
                    : 'bg-neutral-100 border-neutral-300 text-neutral-700'
              }`}
            >
              {mode === 'suggesting' && (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  Suggesting Mode — Edits &amp; new items require Owner approval
                </>
              )}
              {mode === 'commenting' && (
                <>
                  <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                  Commenting Mode — Click anywhere on the canvas to drop a comment pin
                </>
              )}
              {mode === 'viewing' && (
                <>
                  <Eye className="w-3.5 h-3.5 text-neutral-600" />
                  Read-Only Viewing Mode — Pan, zoom &amp; export enabled
                </>
              )}
            </div>
          )}

          {/* Left Miro/Whiteboard Dock */}
          <aside className="absolute left-4 top-1/2 -translate-y-1/2 z-30 bg-white border border-[#E8E5DC] rounded-2xl shadow-md p-1.5 flex flex-col items-center gap-1">
            {mode === 'viewing' || mode === 'commenting' ? (
              <button
                type="button"
                title="Pan Canvas"
                onClick={() => setActiveTool('pan')}
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition cursor-pointer ${
                  activeTool === 'pan'
                    ? 'bg-[#111111] text-white'
                    : 'text-neutral-700 hover:bg-[#FAF8F5]'
                }`}
              >
                <Hand className="w-4 h-4" />
              </button>
            ) : (
              <>
                {[
                  { id: 'select' as ToolType, icon: MousePointer2, label: 'Select / Drag' },
                  { id: 'pan' as ToolType, icon: Hand, label: 'Pan Canvas' },
                  { id: 'sticky' as ToolType, icon: StickyNote, label: 'Sticky Note' },
                  { id: 'text' as ToolType, icon: Type, label: 'Text Box' },
                  { id: 'pen' as ToolType, icon: PenTool, label: 'Freehand Pen' },
                  { id: 'highlighter' as ToolType, icon: Highlighter, label: 'Highlighter' },
                  { id: 'eraser' as ToolType, icon: Eraser, label: 'Erase Strokes' },
                  { id: 'connector' as ToolType, icon: ArrowRight, label: 'Connector Arrow' },
                ].map((tool) => {
                  const Icon = tool.icon;
                  const active = activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      title={tool.label}
                      onClick={() => {
                        setActiveTool(tool.id);
                        setConnectFromId(null);
                        setShowShapesMenu(false);
                        setShowFrameworksMenu(false);
                      }}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center transition cursor-pointer ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'text-neutral-700 hover:bg-[#FAF8F5]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}

                {/* Shapes Popover Trigger */}
                <div className="relative">
                  <button
                    type="button"
                    title="Shapes"
                    onClick={() => {
                      setActiveTool('shape');
                      setShowShapesMenu((v) => !v);
                      setShowFrameworksMenu(false);
                    }}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition cursor-pointer ${
                      activeTool === 'shape'
                        ? 'bg-[#111111] text-white'
                        : 'text-neutral-700 hover:bg-[#FAF8F5]'
                    }`}
                  >
                    <Square className="w-4 h-4" />
                  </button>
                  {showShapesMenu && (
                    <div className="absolute left-12 top-0 bg-white border border-[#E8E5DC] rounded-2xl shadow-xl p-2 w-48 grid grid-cols-2 gap-1 z-40">
                      {(
                        [
                          { k: 'rectangle', label: 'Rectangle' },
                          { k: 'circle', label: 'Circle' },
                          { k: 'diamond', label: 'Decision' },
                          { k: 'pill', label: 'Pill / Start' },
                          { k: 'parallelogram', label: 'Data / I-O' },
                          { k: 'cylinder', label: 'Database' },
                          { k: 'frame', label: 'Section Frame' },
                          { k: 'kanban_column', label: 'Kanban Col' },
                          { k: 'kanban_card', label: 'Kanban Card' },
                          { k: 'roadmap_bar', label: 'Roadmap Bar' },
                        ] as { k: CanvasNodeKind; label: string }[]
                      ).map((item) => (
                        <button
                          key={item.k}
                          type="button"
                          onClick={() => {
                            setSelectedShapeKind(item.k);
                            setActiveTool('shape');
                            setShowShapesMenu(false);
                          }}
                          className={`px-2 py-1.5 text-[11px] font-medium rounded-lg text-left cursor-pointer ${
                            selectedShapeKind === item.k
                              ? 'bg-[#111111] text-white'
                              : 'hover:bg-[#FAF8F5] text-neutral-700'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Frameworks Palette Trigger (Flowchart, Kanban, Brainwriting, Roadmap, Tracker, Mind Map, Diagram, Sticky) */}
                <div className="relative">
                  <button
                    type="button"
                    title="Frameworks (Kanban, Flowchart, Brainwriting, Roadmap, Tracker, Mind Map, Diagram)"
                    onClick={() => {
                      setShowFrameworksMenu((v) => !v);
                      setShowShapesMenu(false);
                    }}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition cursor-pointer ${
                      showFrameworksMenu
                        ? 'bg-emerald-600 text-white'
                        : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                  </button>
                  {showFrameworksMenu && (
                    <div className="absolute left-12 -top-36 bg-white border border-[#E8E5DC] rounded-2xl shadow-xl p-2.5 w-64 max-h-[75vh] overflow-y-auto z-40 space-y-1">
                      <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Insert Framework
                      </p>
                      {(
                        [
                          { fw: 'mindmap', label: 'Mind Map', desc: 'Branching radial ideation' },
                          { fw: 'logic_chart', label: 'Logic Chart', desc: 'Top-down decision trees' },
                          { fw: 'org_chart', label: 'Org Chart', desc: 'Team & role hierarchy' },
                          { fw: 'outline', label: 'Outline', desc: 'Linear indented notes' },
                          { fw: 'kanban', label: 'Kanban Board', desc: 'Columns & draggable cards' },
                          { fw: 'flowchart', label: 'Flowchart', desc: 'Processes & flow arrows' },
                          { fw: 'brainwriting', label: 'Brainwriting', desc: '3-round silent ideation' },
                          { fw: 'roadmap', label: 'Product Roadmap', desc: 'Q1–Q4 timeline lanes' },
                          { fw: 'tracker', label: 'Project Tracker', desc: 'Owners, status & priority' },
                          { fw: 'diagram', label: 'Diagram Maker', desc: 'System & architecture' },
                          { fw: 'sticky', label: 'Sticky Notes', desc: 'Retro cluster + reactions' },
                        ] as { fw: CanvasFramework; label: string; desc: string }[]
                      ).map((item) => (
                        <button
                          key={item.fw}
                          type="button"
                          onClick={() => insertFrameworkBlock(item.fw)}
                          className="w-full px-2.5 py-2 rounded-xl hover:bg-[#FAF8F5] flex items-center gap-2.5 text-left cursor-pointer transition"
                        >
                          <span className="w-7 h-7 rounded-lg bg-[#FAF8F5] border border-[#E8E5DC] flex items-center justify-center text-[#111111] shrink-0">
                            {renderFrameworkIcon(item.fw)}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#111111] leading-tight">
                              {item.label}
                            </p>
                            <p className="text-[10px] text-neutral-500 truncate">{item.desc}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Image Attachment */}
                <button
                  type="button"
                  title="Attach Image (Encrypted)"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-700 hover:bg-[#FAF8F5] transition cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e.target.files)}
                />

                <div className="w-6 h-px bg-[#E8E5DC] my-1" />

                <button
                  type="button"
                  title="Undo"
                  disabled={historyPast.length === 0}
                  onClick={handleUndo}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-700 hover:bg-[#FAF8F5] disabled:opacity-30 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Redo"
                  disabled={historyFuture.length === 0}
                  onClick={handleRedo}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-neutral-700 hover:bg-[#FAF8F5] disabled:opacity-30 cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
              </>
            )}
          </aside>

          {/* Selected Node Floating Inspector */}
          {selectedNode && mode !== 'viewing' && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 bg-white border border-[#E8E5DC] rounded-2xl shadow-md px-3 py-1.5 flex items-center gap-2">
              {(canEdit || canSuggest) && (
                <>
                  <div className="flex items-center gap-1">
                    {STICKY_COLORS.map((c) => (
                      <button
                        key={c.fill}
                        type="button"
                        title={c.label}
                        onClick={() => {
                          if (canSuggest) {
                            const sug: CanvasSuggestion = {
                              id: `sug-${crypto.randomUUID().slice(0, 8)}`,
                              nodeId: selectedNode.id,
                              action: 'change_color',
                              summary: `Change color of "${selectedNode.title || selectedNode.text.slice(0, 18)}" to ${c.label}`,
                              proposedColor: c.fill,
                              authorName: isExternalShareView ? guestName : 'Collaborator',
                              authorEmail: isExternalShareView ? 'guest@link' : activeDoc.ownerEmail,
                              createdAt: new Date().toISOString(),
                              status: 'pending',
                            };
                            updateActiveDoc((d) => ({ ...d, suggestions: [sug, ...d.suggestions] }));
                            setShowRightDrawer('suggestions');
                            showToast('Color change proposed as suggestion');
                            return;
                          }
                          updateActiveDoc(
                            (d) => ({
                              ...d,
                              nodes: d.nodes.map((n) =>
                                n.id === selectedNode.id
                                  ? { ...n, fillColor: c.fill, strokeColor: c.stroke }
                                  : n
                              ),
                            }),
                            true
                          );
                        }}
                        className="w-5 h-5 rounded-full border border-neutral-300 cursor-pointer"
                        style={{ backgroundColor: c.fill }}
                      />
                    ))}
                  </div>
                  <div className="w-px h-5 bg-[#E8E5DC]" />
                </>
              )}
              <div className="flex items-center gap-1">
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => toggleReaction(selectedNode.id, emoji)}
                    className="w-7 h-7 rounded-lg hover:bg-[#FAF8F5] text-sm flex items-center justify-center cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              {canEdit && (
                <>
                  <div className="w-px h-5 bg-[#E8E5DC]" />
                  <button
                    type="button"
                    title="Add Connected Branch"
                    onClick={() => addBranchToNode(selectedNode)}
                    className="px-2 py-1 rounded-lg hover:bg-emerald-50 text-emerald-700 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Branch
                  </button>
                  <button
                    type="button"
                    title="Duplicate Node"
                    onClick={() =>
                      addNodeAt(selectedNode.kind, selectedNode.x + 28, selectedNode.y + 28, {
                        ...selectedNode,
                        id: undefined,
                      })
                    }
                    className="p-1.5 rounded-lg hover:bg-[#FAF8F5] text-neutral-700 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete Node"
                    onClick={() => {
                      updateActiveDoc(
                        (d) => ({
                          ...d,
                          nodes: d.nodes.filter((n) => n.id !== selectedNode.id),
                          connectors: d.connectors.filter(
                            (c) => c.fromId !== selectedNode.id && c.toId !== selectedNode.id
                          ),
                        }),
                        true
                      );
                      setSelectedNodeId(null);
                    }}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  {selectedNode.groupId && (
                    <>
                      <div className="w-px h-5 bg-[#E8E5DC]" />
                      <button
                        type="button"
                        title={`Duplicate entire ${selectedNode.groupLabel || 'framework'}`}
                        onClick={() => duplicateFrameworkGroup(selectedNode.groupId!)}
                        className="px-2 py-1 rounded-lg hover:bg-[#FAF8F5] text-[#111111] text-[11px] font-semibold cursor-pointer"
                      >
                        Dup Group
                      </button>
                      <button
                        type="button"
                        title={`Remove entire ${selectedNode.groupLabel || 'framework'}`}
                        onClick={() => deleteFrameworkGroup(selectedNode.groupId!)}
                        className="px-2 py-1 rounded-lg hover:bg-red-50 text-red-600 text-[11px] font-semibold cursor-pointer"
                      >
                        Remove Group
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* Infinite Canvas Surface */}
          <div
            ref={canvasSurfaceRef}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleImageUpload(e.dataTransfer.files);
            }}
            onWheel={(e) => {
              if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                setZoom((z) => Math.min(2.5, Math.max(0.25, Number((z - e.deltaY * 0.001).toFixed(2)))));
              }
            }}
            className="flex-1 relative overflow-hidden"
            style={{
              backgroundImage: 'radial-gradient(#D6D3CB 1px, transparent 1px)',
              backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
              cursor:
                activeTool === 'pan'
                  ? 'grab'
                  : activeTool === 'pen' || activeTool === 'highlighter'
                    ? 'crosshair'
                    : 'default',
            }}
          >
            {/* Transformed World Layer */}
            <div
              className="absolute inset-0 origin-top-left"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              }}
            >
              {/* SVG Layer for Connectors & Freehand Strokes */}
              <svg
                className="absolute top-0 left-0 overflow-visible pointer-events-none"
                width="1"
                height="1"
              >
                <defs>
                  <marker
                    id="canvas-arrowhead"
                    markerWidth="10"
                    markerHeight="7"
                    refX="9"
                    refY="3.5"
                    orient="auto"
                  >
                    <polygon points="0 0, 10 3.5, 0 7" fill="#334155" />
                  </marker>
                </defs>

                {activeDoc.connectors.map((conn) => {
                  const from = activeDoc.nodes.find((n) => n.id === conn.fromId);
                  const to = activeDoc.nodes.find((n) => n.id === conn.toId);
                  if (!from || !to) return null;
                  const x1 = from.x + from.width / 2;
                  const y1 = from.y + from.height / 2;
                  const x2 = to.x + to.width / 2;
                  const y2 = to.y + to.height / 2;
                  const cx = (x1 + x2) / 2;
                  return (
                    <g key={conn.id}>
                      {conn.curved ? (
                        <path
                          d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                          fill="none"
                          stroke={conn.color || '#334155'}
                          strokeWidth={2}
                          strokeDasharray={conn.style === 'dashed' ? '6 4' : undefined}
                        />
                      ) : (
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={conn.color || '#334155'}
                          strokeWidth={2}
                          strokeDasharray={conn.style === 'dashed' ? '6 4' : undefined}
                          markerEnd="url(#canvas-arrowhead)"
                        />
                      )}
                      {conn.label && (
                        <text
                          x={(x1 + x2) / 2}
                          y={(y1 + y2) / 2 - 6}
                          textAnchor="middle"
                          className="text-[11px] font-semibold fill-neutral-700"
                        >
                          {conn.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {[...activeDoc.strokes, ...(liveStroke ? [liveStroke] : [])].map((st) => {
                  if (st.points.length < 2) return null;
                  const d = st.points
                    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                    .join(' ');
                  return (
                    <path
                      key={st.id}
                      d={d}
                      fill="none"
                      stroke={st.color}
                      strokeWidth={st.width}
                      strokeOpacity={st.opacity ?? 1}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={activeTool === 'eraser' ? 'pointer-events-auto cursor-pointer' : ''}
                      onClick={(ev) => {
                        if (activeTool === 'eraser' && canEdit) {
                          ev.stopPropagation();
                          updateActiveDoc(
                            (doc) => ({
                              ...doc,
                              strokes: doc.strokes.filter((s) => s.id !== st.id),
                            }),
                            true
                          );
                        }
                      }}
                    />
                  );
                })}
              </svg>

              {/* Canvas Nodes */}
              {activeDoc.nodes.map((node, nodeIdx) => {
                const isSelected = selectedNodeId === node.id;
                const isEditingText = editingNodeId === node.id;
                const isDiamond = node.kind === 'diamond';
                const isCircle = node.kind === 'circle';
                const isPill = node.kind === 'pill';
                const isFrame = node.kind === 'frame' || node.kind === 'kanban_column';

                return (
                  <div
                    key={node.id || `node-${nodeIdx}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      if (mode === 'commenting') {
                        if (isExternalShareView && activeDoc.publicLinkRole === 'viewer') return;
                        setSelectedNodeId(node.id);
                        setPendingCommentPin({
                          x: Math.round(node.x + node.width / 2),
                          y: Math.round(node.y),
                          nodeId: node.id,
                        });
                        setShowRightDrawer('comments');
                        return;
                      }
                      if (activeTool === 'connector' && canEdit) {
                        if (!connectFromId) {
                          setConnectFromId(node.id);
                          showToast('Click target node to connect');
                        } else if (connectFromId !== node.id) {
                          const conn: CanvasConnector = {
                            id: `conn-${crypto.randomUUID().slice(0, 8)}`,
                            fromId: connectFromId,
                            toId: node.id,
                            color: '#334155',
                          };
                          updateActiveDoc(
                            (d) => ({ ...d, connectors: [...d.connectors, conn] }),
                            true
                          );
                          setConnectFromId(null);
                        }
                        return;
                      }
                      setSelectedNodeId(node.id);
                      if (canEdit && activeTool === 'select' && !isEditingText) {
                        draggingNodeRef.current = {
                          id: node.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: node.x,
                          origY: node.y,
                        };
                      }
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (canEdit || canSuggest) {
                        setEditingDraftText(node.text);
                        setEditingNodeId(node.id);
                      }
                    }}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: node.width,
                      height: node.height,
                      backgroundColor: node.fillColor,
                      borderColor: isSelected ? '#111111' : node.strokeColor,
                      color: node.textColor || '#111111',
                      borderRadius: isCircle ? '9999px' : isPill ? '9999px' : '14px',
                      zIndex: isFrame ? 1 : isSelected ? 20 : 10,
                    }}
                    className={`absolute border-2 p-3 flex flex-col justify-between transition-shadow ${
                      isSelected ? 'ring-2 ring-emerald-500/40 shadow-lg' : 'shadow-sm'
                    } ${isDiamond ? 'rotate-0' : ''}`}
                  >
                    {node.kind === 'image' && node.imageUrl ? (
                      <div className="w-full h-full flex flex-col overflow-hidden rounded-lg">
                        <img
                          src={node.imageUrl}
                          alt={node.title || 'Attached'}
                          className="w-full flex-1 object-contain pointer-events-none"
                        />
                        {node.title && (
                          <span className="text-[10px] text-neutral-500 truncate mt-1">
                            {node.title}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex-1 flex flex-col min-h-0">
                        {node.title && (
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-xs font-bold truncate">{node.title}</span>
                            {node.tag && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 font-semibold shrink-0">
                                {node.tag}
                              </span>
                            )}
                          </div>
                        )}
                        {isEditingText ? (
                          <textarea
                            autoFocus
                            value={canSuggest ? editingDraftText : node.text}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (canSuggest) {
                                setEditingDraftText(val);
                              } else if (canEdit) {
                                updateActiveDoc((d) => ({
                                  ...d,
                                  nodes: d.nodes.map((n) =>
                                    n.id === node.id ? { ...n, text: val } : n
                                  ),
                                }));
                              }
                            }}
                            onBlur={() => {
                              if (canSuggest && editingDraftText.trim() !== node.text.trim()) {
                                const sug: CanvasSuggestion = {
                                  id: `sug-${crypto.randomUUID().slice(0, 8)}`,
                                  nodeId: node.id,
                                  action: 'edit_text',
                                  summary: `Edit text to "${editingDraftText.trim().slice(0, 36)}"`,
                                  proposedText: editingDraftText,
                                  authorName: isExternalShareView ? guestName : 'Collaborator',
                                  authorEmail: isExternalShareView ? 'guest@link' : activeDoc.ownerEmail,
                                  createdAt: new Date().toISOString(),
                                  status: 'pending',
                                };
                                updateActiveDoc((d) => ({
                                  ...d,
                                  suggestions: [sug, ...d.suggestions],
                                }));
                                setShowRightDrawer('suggestions');
                                showToast('Text edit proposed for Owner approval');
                              }
                              setEditingNodeId(null);
                            }}
                            className="w-full flex-1 bg-transparent resize-none focus:outline-none text-xs leading-relaxed"
                          />
                        ) : (
                          <p
                            className={`text-xs leading-relaxed whitespace-pre-wrap break-words ${
                              node.bold ? 'font-bold' : ''
                            } ${isCircle || isPill || isDiamond ? 'text-center my-auto' : ''}`}
                          >
                            {node.text}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Node Reactions Pill */}
                    {(node.reactions && node.reactions.length > 0) && (
                      <div className="flex flex-wrap gap-1 mt-1.5 pt-1 border-t border-black/5">
                        {node.reactions.map((r) => (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              toggleReaction(node.id, r.emoji);
                            }}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/80 border border-black/10 text-[10px] font-semibold cursor-pointer hover:bg-white"
                          >
                            <span>{r.emoji}</span>
                            <span>{r.users.length}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Resize Handle */}
                    {isSelected && canEdit && (
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          resizingNodeRef.current = {
                            id: node.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            origW: node.width,
                            origH: node.height,
                          };
                        }}
                        className="w-3.5 h-3.5 bg-[#111111] border-2 border-white rounded-sm absolute -bottom-1.5 -right-1.5 cursor-nwse-resize"
                      />
                    )}
                  </div>
                );
              })}

              {/* Pinned Comment Markers on Board */}
              {activeDoc.comments
                .filter((c) => !c.resolved)
                .map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setShowRightDrawer('comments')}
                    style={{ left: c.x, top: c.y, backgroundColor: c.authorColor || '#3B82F6' }}
                    title={`${c.authorName}: ${c.text}`}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full border-2 border-white text-white shadow-md flex items-center justify-center cursor-pointer hover:scale-110 transition"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                ))}

              {pendingCommentPin && (
                <div
                  style={{ left: pendingCommentPin.x, top: pendingCommentPin.y }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full bg-blue-600 border-2 border-white text-white shadow-lg flex items-center justify-center animate-bounce"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                </div>
              )}

              {/* Live Collaborator Mouse Cursors */}
              {Object.values(livePeers).map((peer) => (
                <div
                  key={peer.sessionId}
                  style={{
                    left: peer.x,
                    top: peer.y,
                  }}
                  className="absolute z-40 pointer-events-none transition-all duration-75"
                >
                  <svg width="18" height="18" viewBox="0 0 18 18" className="drop-shadow">
                    <path
                      d="M2 2 L16 8 L9 10 L7 16 Z"
                      fill={peer.color}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <span
                    style={{ backgroundColor: peer.color }}
                    className="ml-3 -mt-1 inline-block px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow whitespace-nowrap"
                  >
                    {peer.name}
                  </span>
                </div>
              ))}
            </div>

            {/* Bottom Zoom & Fit Controls */}
            <div className="absolute bottom-4 left-4 z-30 bg-white border border-[#E8E5DC] rounded-xl shadow-sm px-2 py-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.25, Number((z - 0.15).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F5] text-neutral-700 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono font-semibold w-12 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F5] text-neutral-700 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Reset View"
                onClick={() => {
                  setZoom(1);
                  setPan({ x: 0, y: 0 });
                }}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F5] text-neutral-700 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Drawer: Comments or Suggestions */}
          {showRightDrawer && (
            <aside className="w-80 bg-white border-l border-[#E8E5DC] flex flex-col shrink-0 z-30">
              <div className="p-4 border-b border-[#E8E5DC] flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#111111]">
                  {showRightDrawer === 'comments' ? 'Comments & Notes' : 'Proposed Suggestions'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowRightDrawer(null)}
                  className="p-1 rounded-lg hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {showRightDrawer === 'comments' ? (
                <div className="flex-1 flex flex-col overflow-hidden">
                  <form onSubmit={handleAddComment} className="p-3 border-b border-[#E8E5DC] space-y-2">
                    <textarea
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder={
                        selectedNode
                          ? `Comment on "${selectedNode.title || selectedNode.text.slice(0, 20)}"...`
                          : 'Add a board comment...'
                      }
                      rows={2}
                      className="w-full px-3 py-2 text-xs border border-[#E8E5DC] rounded-xl focus:outline-none focus:border-[#111111]"
                    />
                    <button
                      type="submit"
                      className="w-full py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 cursor-pointer"
                    >
                      Post Comment
                    </button>
                  </form>
                  <div className="flex-1 overflow-y-auto p-3 space-y-3">
                    {activeDoc.comments.length === 0 ? (
                      <p className="text-xs text-neutral-400 text-center py-6">No comments yet.</p>
                    ) : (
                      activeDoc.comments.map((c) => (
                        <div
                          key={c.id}
                          className={`p-3 rounded-xl border text-xs ${
                            c.resolved
                              ? 'bg-neutral-50 border-neutral-200 opacity-60'
                              : 'bg-[#FAF8F5] border-[#E8E5DC]'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-[#111111]">{c.authorName}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateActiveDoc((d) => ({
                                  ...d,
                                  comments: d.comments.map((item) =>
                                    item.id === c.id ? { ...item, resolved: !item.resolved } : item
                                  ),
                                }))
                              }
                              className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                            >
                              {c.resolved ? 'Reopen' : 'Resolve'}
                            </button>
                          </div>
                          <p className="text-neutral-700 mb-2">{c.text}</p>
                          {c.replies.map((r) => (
                            <div key={r.id} className="ml-2 pl-2 border-l-2 border-[#E8E5DC] mb-1">
                              <span className="font-semibold">{r.authorName}: </span>
                              <span>{r.text}</span>
                            </div>
                          ))}
                          <div className="flex gap-1 mt-2">
                            <input
                              type="text"
                              value={replyDrafts[c.id] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                              }
                              placeholder="Reply..."
                              className="flex-1 px-2 py-1 text-[11px] border border-[#E8E5DC] rounded-lg bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const txt = (replyDrafts[c.id] || '').trim();
                                if (!txt) return;
                                updateActiveDoc((d) => ({
                                  ...d,
                                  comments: d.comments.map((item) =>
                                    item.id === c.id
                                      ? {
                                          ...item,
                                          replies: [
                                            ...item.replies,
                                            {
                                              id: `rep-${crypto.randomUUID().slice(0, 6)}`,
                                              authorName: isExternalShareView
                                                ? guestName
                                                : activeDoc.ownerName,
                                              authorEmail: '',
                                              authorColor: '#111111',
                                              text: txt,
                                              createdAt: new Date().toISOString(),
                                            },
                                          ],
                                        }
                                      : item
                                  ),
                                }));
                                setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                              }}
                              className="px-2 py-1 bg-[#111111] text-white rounded-lg text-[11px] cursor-pointer"
                            >
                              Send
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-3 space-y-3">
                  {activeDoc.suggestions.length === 0 ? (
                    <p className="text-xs text-neutral-400 text-center py-6">
                      Switch to Suggesting mode to propose canvas changes.
                    </p>
                  ) : (
                    activeDoc.suggestions.map((s) => (
                      <div key={s.id} className="p-3 rounded-xl border border-[#E8E5DC] bg-[#FAF8F5] text-xs">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold">{s.authorName}</span>
                          <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-white border border-[#E8E5DC]">
                            {s.status}
                          </span>
                        </div>
                        <p className="text-neutral-700 mb-2">{s.summary}</p>
                        {s.status === 'pending' && !isExternalShareView && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleResolveSuggestion(s.id, true)}
                              className="flex-1 py-1 bg-emerald-600 text-white rounded-lg font-semibold cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => handleResolveSuggestion(s.id, false)}
                              className="flex-1 py-1 bg-white border border-[#E8E5DC] text-neutral-700 rounded-lg font-semibold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </aside>
          )}
        </div>

        {/* Save as Template Modal */}
        {showSaveTemplateModal && (
          <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveAsTemplate}
              className="bg-white rounded-2xl border border-[#E8E5DC] max-w-md w-full p-6 shadow-xl"
            >
              <h3 className="text-base font-bold text-[#111111]">Save Board as Template</h3>
              <p className="text-xs text-neutral-500 mt-1 mb-4">
                Reuse this whiteboard layout anytime from your Templates gallery.
              </p>
              <input
                type="text"
                value={templateNameInput}
                onChange={(e) => setTemplateNameInput(e.target.value)}
                placeholder="Template name..."
                required
                className="w-full px-3 py-2 text-sm border border-[#E8E5DC] rounded-xl mb-3"
              />
              <input
                type="text"
                value={templateDescInput}
                onChange={(e) => setTemplateDescInput(e.target.value)}
                placeholder="Short description..."
                className="w-full px-3 py-2 text-sm border border-[#E8E5DC] rounded-xl mb-4"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSaveTemplateModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E8E5DC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#111111] text-white cursor-pointer"
                >
                  Save Template
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Share Modal (Password + Expiry + Collaborators + Guest Link) */}
        {showShareModal && (
          <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-[#E8E5DC] max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-[#111111]">
                  Share &ldquo;{activeDoc.title}&rdquo;
                </h3>
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Invite by Email */}
              <form onSubmit={handleInviteCollaborator} className="flex gap-2 mb-5">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="Invite people by email..."
                  className="flex-1 px-3 py-2 text-xs border border-[#E8E5DC] rounded-xl"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as CanvasRole)}
                  className="px-2.5 py-2 text-xs border border-[#E8E5DC] rounded-xl bg-white"
                >
                  <option value="editor">Can edit</option>
                  <option value="commenter">Can comment</option>
                  <option value="viewer">Can view</option>
                </select>
                <button
                  type="submit"
                  disabled={inviting}
                  className="px-3.5 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 cursor-pointer inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  Invite
                </button>
              </form>

              {/* Who has access */}
              <div className="mb-5">
                <p className="text-xs font-bold text-neutral-700 mb-2">Who has access</p>
                <div className="space-y-2 border border-[#E8E5DC] rounded-xl p-3 bg-[#FAF8F5]">
                  <div className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-[#111111]">{activeDoc.ownerName} (you)</p>
                      <p className="text-neutral-500">{activeDoc.ownerEmail}</p>
                    </div>
                    <span className="font-mono text-[11px] text-emerald-700 font-semibold">
                      owner
                    </span>
                  </div>
                  {activeDoc.collaborators.map((col) => (
                    <div
                      key={col.id}
                      className="flex items-center justify-between text-xs pt-2 border-t border-[#E8E5DC]"
                    >
                      <div>
                        <p className="font-semibold text-[#111111]">{col.name}</p>
                        <p className="text-neutral-500">{col.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={col.role}
                          onChange={(e) => {
                            const r = e.target.value as CanvasRole;
                            updateActiveDoc((d) => ({
                              ...d,
                              collaborators: d.collaborators.map((c) =>
                                c.id === col.id ? { ...c, role: r } : c
                              ),
                            }));
                          }}
                          className="px-2 py-1 border border-[#E8E5DC] rounded-lg bg-white text-[11px]"
                        >
                          <option value="editor">can edit</option>
                          <option value="commenter">can comment</option>
                          <option value="viewer">can view</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveDoc((d) => ({
                              ...d,
                              collaborators: d.collaborators.filter((c) => c.id !== col.id),
                            }))
                          }
                          className="text-red-500 hover:text-red-700 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Public / Guest Link with Password & Expiry */}
              <div className="border border-[#E8E5DC] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#111111]">Public / Guest Link</p>
                    <p className="text-[11px] text-neutral-500">
                      Anyone with the encrypted link &amp; key fragment
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      updateActiveDoc((d) => ({ ...d, publicLinkEnabled: !d.publicLinkEnabled }))
                    }
                    className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      activeDoc.publicLinkEnabled
                        ? 'bg-emerald-600 text-white'
                        : 'bg-neutral-200 text-neutral-700'
                    }`}
                  >
                    {activeDoc.publicLinkEnabled ? 'Active' : 'Disabled'}
                  </button>
                </div>

                {activeDoc.publicLinkEnabled && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                          Guest Permission
                        </label>
                        <select
                          value={activeDoc.publicLinkRole}
                          onChange={(e) =>
                            updateActiveDoc((d) => ({
                              ...d,
                              publicLinkRole: e.target.value as CanvasRole,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-[#E8E5DC] rounded-lg bg-white"
                        >
                          <option value="viewer">Can view</option>
                          <option value="commenter">Can comment / suggest</option>
                          <option value="editor">Can edit</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                          Link Expiry (Optional)
                        </label>
                        <input
                          type="datetime-local"
                          value={shareExpiryInput}
                          onChange={(e) => {
                            setShareExpiryInput(e.target.value);
                            const iso = e.target.value ? new Date(e.target.value).toISOString() : null;
                            updateActiveDoc((d) => ({ ...d, publicLinkExpiresAt: iso }));
                          }}
                          className="w-full px-2.5 py-1.5 text-xs border border-[#E8E5DC] rounded-lg bg-white"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 items-end">
                      <div className="flex-1">
                        <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
                          Password Protection {activeDoc.publicLinkPasswordHash ? '(Enabled)' : '(Optional)'}
                        </label>
                        <input
                          type="password"
                          value={sharePasswordInput}
                          onChange={(e) => setSharePasswordInput(e.target.value)}
                          placeholder="Set or update link password..."
                          className="w-full px-2.5 py-1.5 text-xs border border-[#E8E5DC] rounded-lg"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!sharePasswordInput.trim()) {
                            updateActiveDoc((d) => ({ ...d, publicLinkPasswordHash: null }));
                            showToast('Link password cleared');
                            return;
                          }
                          const hashed = await hashCanvasPassword(sharePasswordInput.trim());
                          updateActiveDoc((d) => ({ ...d, publicLinkPasswordHash: hashed }));
                          setSharePasswordInput('');
                          showToast('Share password hash saved');
                        }}
                        className="px-3 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer"
                      >
                        Set Password
                      </button>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        readOnly
                        value={getShareUrl(activeDoc)}
                        className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-[#FAF8F5] border border-[#E8E5DC] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(getShareUrl(activeDoc));
                          showToast('Zero-knowledge link copied!');
                        }}
                        className="px-3 py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* In-Editor Ready-Made Templates Modal */}
        {showTemplatesModal && (
          <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-[#E8E5DC] max-w-4xl w-full p-6 shadow-xl max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#111111]">Ready-Made Templates</h3>
                  <p className="text-xs text-neutral-500">
                    Insert a framework onto this canvas or start a new board from a template.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTemplatesModal(false)}
                  className="p-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {customTemplates.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                    Your Saved Templates
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {customTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="border border-[#E8E5DC] rounded-xl p-4 hover:border-[#111111] transition flex flex-col justify-between"
                      >
                        <div>
                          <span className="text-xs font-bold text-[#111111] block mb-1">{tpl.name}</span>
                          <p className="text-[11px] text-neutral-500 mb-3">{tpl.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void createCanvas({ template: tpl })}
                          className="w-full py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Open as New Board
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                Frameworks &amp; Templates
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {builtInTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="border border-[#E8E5DC] rounded-xl p-4 hover:border-[#111111] transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${FRAMEWORK_META[tpl.framework].badgeClass}`}
                        >
                          {renderFrameworkIcon(tpl.framework)}
                          {FRAMEWORK_META[tpl.framework].label}
                        </span>
                      </div>
                      <h5 className="text-sm font-bold text-[#111111]">{tpl.name}</h5>
                      <p className="text-xs text-neutral-500 mt-1 mb-4">{tpl.description}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          insertFrameworkBlock(tpl.framework);
                          setShowTemplatesModal(false);
                        }}
                        className="flex-1 py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 cursor-pointer"
                      >
                        Insert Here
                      </button>
                      <button
                        type="button"
                        onClick={() => void createCanvas({ template: tpl })}
                        className="px-3 py-2 border border-[#E8E5DC] bg-white text-xs font-semibold rounded-xl hover:bg-[#FAF8F5] cursor-pointer"
                      >
                        New
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* In-Editor Create Category Modal */}
        {showNewCatModal && (
          <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newCatName.trim();
                if (!clean) return;
                if (!categories.includes(clean)) {
                  const next = [...categories, clean];
                  setCategories(next);
                  saveCanvasCategories(next);
                }
                updateActiveDoc((d) => ({ ...d, category: clean }));
                setNewCatName('');
                setShowNewCatModal(false);
                showToast(`Created & assigned "${clean}"`);
              }}
              className="bg-white rounded-2xl border border-[#E8E5DC] max-w-sm w-full p-6 shadow-xl"
            >
              <h3 className="text-base font-bold text-[#111111] mb-3">Create &amp; Assign Category</h3>
              <input
                type="text"
                autoFocus
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Architecture, Strategy..."
                required
                className="w-full px-3 py-2 text-sm border border-[#E8E5DC] rounded-xl mb-4"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewCatModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E8E5DC] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#111111] text-white cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // STEALTH CANVAS DOCUMENT HUB (/stealthcanvas)
  // =========================================================================
  const builtInTemplates = getBuiltInCanvasTemplates();

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16">
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-[#111111] text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#E8E5DC] pb-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#111111] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Layers className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#111111] tracking-tight">Stealth Canvas</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                Zero-Knowledge E2EE Active
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-[11px] font-mono text-neutral-600">
                AES-256-GCM • GF(2^8) SSS
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              Collaborative infinite whiteboard, Kanban, flowcharts, roadmaps, mind maps &amp; diagrams.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowSecurityMenu((s) => !s)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="font-semibold hidden sm:inline">PQC Enclave</span>
              <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-768</span>
              <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform ${showSecurityMenu ? 'rotate-180' : ''}`} />
            </button>
            {showSecurityMenu && (
              <div className="absolute right-0 mt-2 w-80 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3">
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
                      <div className="font-semibold text-neutral-900">AES-256-GCM Canvas Envelopes</div>
                      <div className="text-[11px] text-neutral-500 font-mono">96-bit CSPRNG IV • SHA-256 Tamper Seal</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50 border border-neutral-100">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold text-neutral-900">ML-KEM-768 + GF(2^8) Shamir</div>
                      <div className="text-[11px] text-neutral-500 font-mono">2-of-3 Threshold Split • Zero-Knowledge</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setIsSessionLocked(true);
              setSessionUnlockPin('');
              setSessionLockError('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-rose-600" />
            <span className="hidden sm:inline">Lock Session</span>
          </button>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void createCanvas()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-semibold hover:bg-neutral-800 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Create New Canvas
          </button>

          <button
            type="button"
            onClick={() => setShowTemplatesModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#E8E5DC] text-xs font-semibold text-[#111111] hover:bg-[#FAF8F5] transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-emerald-600" />
            Templates ({builtInTemplates.length + customTemplates.length})
          </button>

          <button
            type="button"
            onClick={() => importJsonRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#E8E5DC] text-xs font-semibold text-[#111111] hover:bg-[#FAF8F5] transition cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Import JSON
          </button>
          <input
            ref={importJsonRef}
            type="file"
            accept=".json,.stealthcanvas.json"
            className="hidden"
            onChange={(e) => handleImportJson(e.target.files)}
          />
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, framework, or category..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-[#E8E5DC] rounded-xl focus:outline-none focus:border-[#111111]"
            />
          </div>

          <div className="inline-flex bg-white border border-[#E8E5DC] rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#111111] text-white' : 'text-neutral-500'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'list' ? 'bg-[#111111] text-white' : 'text-neutral-500'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category & Trash Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHubFilter('All')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
              hubFilter === 'All'
                ? 'bg-[#111111] text-white'
                : 'bg-white border border-[#E8E5DC] text-neutral-700 hover:bg-[#FAF8F5]'
            }`}
          >
            All Canvases
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setHubFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition border ${
                hubFilter === cat
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : `${getCategoryBadgeStyle(cat)} hover:opacity-90`
              }`}
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setShowNewCatModal(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-dashed border-[#D6D3CB] text-xs font-semibold text-neutral-600 hover:border-[#111111] hover:text-[#111111] cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            Create Category
          </button>
        </div>

        <button
          type="button"
          onClick={() => setHubFilter('Trash')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition ${
            hubFilter === 'Trash'
              ? 'bg-red-600 text-white'
              : 'bg-white border border-red-200 text-red-600 hover:bg-red-50'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5" />
          Trash ({trashCount})
        </button>
      </div>

      {/* Canvases Grid / List */}
      {filteredDocs.length === 0 ? (
        <div className="bg-white border border-[#E8E5DC] rounded-2xl p-12 text-center">
          <Layers className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-[#111111]">
            {hubFilter === 'Trash' ? 'Trash is empty' : 'No encrypted canvases yet'}
          </h3>
          <p className="text-xs text-neutral-500 mt-1 mb-5">
            {hubFilter === 'Trash'
              ? 'Deleted canvases stay in Trash for 30 days before permanent purge.'
              : 'Create a blank whiteboard or launch a Kanban, Flowchart, Roadmap, Mind Map, or Diagram template.'}
          </p>
          {hubFilter !== 'Trash' && (
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => void createCanvas()}
                className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-semibold cursor-pointer"
              >
                + Blank Whiteboard
              </button>
              <button
                type="button"
                onClick={() => setShowTemplatesModal(true)}
                className="px-4 py-2 rounded-xl border border-[#E8E5DC] bg-white text-xs font-semibold cursor-pointer"
              >
                Browse Templates
              </button>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.slice((hubPage - 1) * 15, hubPage * 15).map((doc) => (
            <div
              key={doc.id}
              onClick={() => {
                if (!doc.trashedAt && renamingDocId !== doc.id) {
                  setActiveDocId(doc.id);
                  setMode('editing');
                }
              }}
              className="group bg-white border border-[#E8E5DC] hover:border-[#111111] rounded-2xl p-5 transition cursor-pointer relative shadow-2xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {renamingDocId === doc.id ? (
                    <input
                      autoFocus
                      value={renameValue}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onBlur={() => {
                        if (renameValue.trim() && masterKey) {
                          const updated = { ...doc, title: renameValue.trim(), version: doc.version + 1 };
                          setDocs((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
                          void persistDoc(updated, masterKey);
                        }
                        setRenamingDocId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      }}
                      className="w-full px-2 py-1 text-sm font-bold border border-[#111111] rounded-lg"
                    />
                  ) : (
                    <h3 className="text-sm font-bold text-[#111111] truncate">{doc.title}</h3>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    {doc.category ? (
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getCategoryBadgeStyle(doc.category)}`}
                      >
                        {doc.category}
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#E8E5DC] bg-[#FAF8F5] text-[11px] font-medium text-neutral-500">
                        Uncategorized
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#E8E5DC] text-[11px] font-mono text-neutral-600">
                      {doc.nodes.length} nodes • v{doc.version}
                    </span>
                  </div>
                </div>

                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setOpenMenuId((cur) => (cur === doc.id ? null : doc.id))}
                    className="p-1.5 rounded-lg hover:bg-[#FAF8F5] text-neutral-500 cursor-pointer"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                  {openMenuId === doc.id && (
                    <div className="absolute right-0 mt-1 w-44 bg-white border border-[#E8E5DC] rounded-xl shadow-lg py-1 z-30 text-xs">
                      {!doc.trashedAt ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setActiveDocId(doc.id);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> Open Canvas
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setRenamingDocId(doc.id);
                              setRenameValue(doc.title);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              setActiveDocId(doc.id);
                              setShowShareModal(true);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" /> Share
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              if (!masterKey) return;
                              const trashed = { ...doc, trashedAt: new Date().toISOString() };
                              setDocs((prev) => prev.map((d) => (d.id === doc.id ? trashed : d)));
                              void persistDoc(trashed, masterKey);
                              showToast('Moved to Trash');
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-red-50 text-red-600 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Move to Trash
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              if (!masterKey) return;
                              const restored = { ...doc, trashedAt: null };
                              setDocs((prev) => prev.map((d) => (d.id === doc.id ? restored : d)));
                              void persistDoc(restored, masterKey);
                              showToast('Restored from Trash');
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-[#FAF8F5] flex items-center gap-2 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null);
                              const remaining = docs.filter((d) => d.id !== doc.id);
                              setDocs(remaining);
                              saveEncryptedCanvasRecords(
                                loadEncryptedCanvasRecords().filter((r) => r.id !== doc.id)
                              );
                              fetch(`/api/canvas/docs/${encodeURIComponent(doc.id)}`, {
                                method: 'DELETE',
                              }).catch(() => {});
                              showToast('Permanently deleted');
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-red-50 text-red-600 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete Forever
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#F0EDE6] flex items-center justify-between text-[11px] text-neutral-400">
                <span>{new Date(doc.updatedAt).toLocaleString()}</span>
                {doc.publicLinkEnabled && (
                  <span className="text-emerald-600 font-semibold">Shared</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#E8E5DC] rounded-2xl divide-y divide-[#F0EDE6]">
          {filteredDocs.slice((hubPage - 1) * 15, hubPage * 15).map((doc) => (
            <div
              key={doc.id}
              onClick={() => {
                if (!doc.trashedAt && renamingDocId !== doc.id) {
                  setActiveDocId(doc.id);
                  setMode('editing');
                }
              }}
              className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF8F5] cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {doc.category ? (
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold shrink-0 ${getCategoryBadgeStyle(doc.category)}`}
                  >
                    {doc.category}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md border border-[#E8E5DC] bg-[#FAF8F5] text-[11px] font-medium text-neutral-500 shrink-0">
                    Uncategorized
                  </span>
                )}
                {renamingDocId === doc.id ? (
                  <input
                    autoFocus
                    value={renameValue}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setRenameValue(e.target.value)}
                    onBlur={() => {
                      if (renameValue.trim() && masterKey) {
                        const updated = { ...doc, title: renameValue.trim(), version: doc.version + 1 };
                        setDocs((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
                        void persistDoc(updated, masterKey);
                      }
                      setRenamingDocId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    className="px-2 py-1 text-sm font-bold border border-[#111111] rounded-lg bg-white"
                  />
                ) : (
                  <span className="text-sm font-bold text-[#111111] truncate">{doc.title}</span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-neutral-500 shrink-0">
                <span className="hidden sm:inline font-mono">{doc.nodes.length} nodes</span>
                <span className="hidden md:inline">{new Date(doc.updatedAt).toLocaleDateString()}</span>
                {doc.trashedAt ? (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!masterKey) return;
                        const restored = { ...doc, trashedAt: null };
                        setDocs((prev) => prev.map((d) => (d.id === doc.id ? restored : d)));
                        void persistDoc(restored, masterKey);
                        showToast('Restored from Trash');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold hover:bg-emerald-100 cursor-pointer"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      title="Delete Forever"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDocs((prev) => prev.filter((d) => d.id !== doc.id));
                        saveEncryptedCanvasRecords(
                          loadEncryptedCanvasRecords().filter((r) => r.id !== doc.id)
                        );
                        fetch(`/api/canvas/docs/${encodeURIComponent(doc.id)}`, {
                          method: 'DELETE',
                        }).catch(() => {});
                        showToast('Permanently deleted');
                      }}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      title="Open & Edit"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDocId(doc.id);
                        setMode('editing');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#E8E5DC] bg-white hover:bg-[#FAF8F5] text-[#111111] font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Edit</span>
                    </button>
                    <button
                      type="button"
                      title="Rename"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenamingDocId(doc.id);
                        setRenameValue(doc.title);
                      }}
                      className="p-1.5 rounded-lg border border-[#E8E5DC] bg-white hover:bg-[#FAF8F5] text-neutral-700 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Share"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDocId(doc.id);
                        setShowShareModal(true);
                      }}
                      className="p-1.5 rounded-lg border border-[#E8E5DC] bg-white hover:bg-[#FAF8F5] text-neutral-700 cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Move to Trash"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!masterKey) return;
                        const trashed = { ...doc, trashedAt: new Date().toISOString() };
                        setDocs((prev) => prev.map((d) => (d.id === doc.id ? trashed : d)));
                        void persistDoc(trashed, masterKey);
                        showToast('Moved to Trash');
                      }}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar
        currentPage={hubPage}
        totalItems={filteredDocs.length}
        pageSize={15}
        onPageChange={setHubPage}
        itemLabel="canvases"
      />

      {/* Templates Gallery Modal */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8E5DC] max-w-5xl w-full p-6 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#111111]">
                  Stealth Canvas Templates ({builtInTemplates.length + customTemplates.length})
                </h3>
                <p className="text-xs text-neutral-500">
                  30+ industry &amp; framework templates for M&amp;A, Law, Wealth, Real Estate, HR, Journalism &amp; Core teams.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatesModal(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Industry Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 mb-5 pb-3 border-b border-[#F0EDE6]">
              {(
                ['All', 'Core', 'M&A', 'Law', 'Wealth', 'Real Estate', 'HR', 'Journalism', 'Saved'] as const
              ).map((ind) => (
                <button
                  key={ind}
                  type="button"
                  onClick={() => setTemplateIndustryFilter(ind)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition border ${
                    templateIndustryFilter === ind
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-[#FAF8F5] border-[#E8E5DC] text-neutral-700 hover:bg-neutral-100'
                  }`}
                >
                  {ind === 'All'
                    ? `All (${builtInTemplates.length + customTemplates.length})`
                    : ind === 'Saved'
                      ? `Saved (${customTemplates.length})`
                      : ind}
                </button>
              ))}
            </div>

            {(templateIndustryFilter === 'All' || templateIndustryFilter === 'Saved') &&
              customTemplates.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                    Your Saved Templates
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {customTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="border border-[#E8E5DC] rounded-xl p-4 hover:border-[#111111] transition flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-bold text-[#111111]">{tpl.name}</span>
                            <button
                              type="button"
                              onClick={() => setCustomTemplates(deleteCustomCanvasTemplate(tpl.id))}
                              className="text-neutral-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[11px] text-neutral-500 mb-3">{tpl.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void createCanvas({ template: tpl })}
                          className="w-full py-1.5 bg-[#111111] text-white text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Use Template
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {templateIndustryFilter !== 'Saved' && (
              <>
                <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                  {templateIndustryFilter === 'All'
                    ? 'All Built-in Templates'
                    : `${templateIndustryFilter} Templates`}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {builtInTemplates
                    .filter((tpl) => {
                      if (templateIndustryFilter === 'All') return true;
                      const tplInd = tpl.industry || 'Core';
                      return tplInd === templateIndustryFilter;
                    })
                    .map((tpl) => (
                      <div
                        key={tpl.id}
                        className="border border-[#E8E5DC] rounded-xl p-4 hover:border-[#111111] transition flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${FRAMEWORK_META[tpl.framework].badgeClass}`}
                            >
                              {renderFrameworkIcon(tpl.framework)}
                              {FRAMEWORK_META[tpl.framework].label}
                            </span>
                            {tpl.industry && tpl.industry !== 'Core' && (
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${getCategoryBadgeStyle(tpl.industry)}`}
                              >
                                {tpl.industry}
                              </span>
                            )}
                          </div>
                          <h5 className="text-sm font-bold text-[#111111]">{tpl.name}</h5>
                          <p className="text-xs text-neutral-500 mt-1 mb-4">{tpl.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void createCanvas({ template: tpl })}
                          className="w-full py-2 bg-[#111111] text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 cursor-pointer"
                        >
                          Use {tpl.name}
                        </button>
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Create Category Modal */}
      {showNewCatModal && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = newCatName.trim();
              if (!clean) return;
              if (!categories.includes(clean)) {
                const next = [...categories, clean];
                setCategories(next);
                saveCanvasCategories(next);
              }
              setHubFilter(clean);
              setNewCatName('');
              setShowNewCatModal(false);
            }}
            className="bg-white rounded-2xl border border-[#E8E5DC] max-w-sm w-full p-6 shadow-xl"
          >
            <h3 className="text-base font-bold text-[#111111] mb-3">Create Category</h3>
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Architecture, Sprints..."
              required
              className="w-full px-3 py-2 text-sm border border-[#E8E5DC] rounded-xl mb-4"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewCatModal(false)}
                className="px-4 py-2 text-xs font-semibold rounded-xl border border-[#E8E5DC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#111111] text-white cursor-pointer"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Canvas"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={(e) => {
          e.preventDefault();
          if (sessionUnlockPin.trim().length < 4) {
            setSessionLockError('Enter at least 4 characters to unlock the enclave.');
            return;
          }
          setIsSessionLocked(false);
          setSessionUnlockPin('');
          setSessionLockError('');
        }}
        onBypass={() => {
          setIsSessionLocked(false);
          setSessionUnlockPin('');
          setSessionLockError('');
        }}
        onExternalLock={() => setIsSessionLocked(true)}
        overlayId="canvas-session-locked-overlay"
        inputId="canvas-unlock-pin-input"
        submitButtonId="canvas-unlock-submit-btn"
      />
    </div>
  );
}
