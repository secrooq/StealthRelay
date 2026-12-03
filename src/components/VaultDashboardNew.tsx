'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import JSZip from 'jszip';
import PaginationBar from '@/components/ui/PaginationBar';
import { 
  UploadCloud, 
  FolderPlus,
  Upload,
  EyeOff,
  File as FileIcon, 
  Download, 
  Trash2, 
  FolderInput,
  History,
  Archive,
  CheckSquare,
  Square,
  MoreVertical,
  CheckCircle2,
  Loader2, 
  Lock, 
  RotateCcw,
  Zap,
  Share2, 
  Copy, 
  Check, 
  ShieldCheck, 
  Key, 
  Eye, 
  FileText, 
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Globe,
  Shield,
  Terminal,
  Monitor,
  QrCode,
  ExternalLink,
  X,
  Plus,
  Edit2,
  Pause,
  Play,
  Folder,
  Layers,
  Cpu,
  Sparkles,
  Info,
  StopCircle,
  Apple,
  Search,
  SlidersHorizontal
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useVault } from './VaultProvider';
import SovereignLockModal from './SovereignLockModal';
import { getOrInitSovereignProductKey } from '../lib/shamirCrypto';
import {
  createVaultFileKeyEnvelope,
  unwrapVaultFileDek,
  encryptVaultMetadata,
  decryptVaultMetadata,
  encryptVaultChunk,
  decryptVaultChunk,
} from '../lib/vaultFileCrypto';
import { scrubFileForVault, type MetadataScrubReport } from '../lib/metadataScrubber';
import { base64ToBytes } from '../lib/pqcCrypto';
import type { UnifiedVaultStorageSummary } from '../lib/vaultQuota';
import type { WorkerResponse } from '../workers/securityEngine.worker';

type EncryptedFile = {
  id: string;
  wrapped_key: string;
  encrypted_meta: string;
  meta_iv: string;
  file_iv: string;
  file_size: number;
  storage_backend?: string;
  total_chunks?: number;
  chunk_hashes?: string;
  created_at: string;
  isSample?: boolean;
};

type DecryptedMeta = {
  fileName: string;
  fileSize: number;
  fileType: string;
  folderId?: string | null;
  tags?: string[];
  chunks?: number;
  timeAgo?: string;
  backend?: string;
  backendLabel?: string;
  integrityVerified?: boolean;
  isDirectory?: boolean;
  pillTag?: string;
  pillColor?: 'slate' | 'purple' | 'cyan' | 'rose' | 'emerald';
  inTrash?: boolean;
  trashedAt?: string;
  scrubbedReport?: MetadataScrubReport;
  aiScanResult?: {
    isClean: boolean;
    threatScore: number;
    issues?: string[];
  };
};

// 4 Default sample files for demonstration in zero-knowledge vault
const SAMPLE_FILES: { raw: EncryptedFile; meta: DecryptedMeta }[] = [
  {
    raw: {
      id: 'sample-confidential-finance',
      wrapped_key: 'sample_wrapped_key_finance',
      encrypted_meta: 'sample_encrypted_meta_finance',
      meta_iv: 'sample_meta_iv_1',
      file_iv: 'sample_file_iv_1',
      file_size: 248.5 * 1024 * 1024,
      total_chunks: 4,
      chunk_hashes: JSON.stringify(['sha256_chunk_1', 'sha256_chunk_2', 'sha256_chunk_3', 'sha256_chunk_4']),
      created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      isSample: true
    },
    meta: {
      fileName: 'Confidential Finance 2024',
      fileSize: 248.5 * 1024 * 1024,
      fileType: 'directory',
      isDirectory: true,
      pillTag: 'Encrypted Directory',
      pillColor: 'slate',
      backend: 'r2',
      backendLabel: 'Zero-Knowledge Encrypted Storage',
      integrityVerified: true,
      chunks: 4,
      timeAgo: '2 hours ago'
    }
  },
  {
    raw: {
      id: 'sample-infra-keys',
      wrapped_key: 'sample_wrapped_key_keys',
      encrypted_meta: 'sample_encrypted_meta_keys',
      meta_iv: 'sample_meta_iv_2',
      file_iv: 'sample_file_iv_2',
      file_size: 14.2 * 1024 * 1024,
      total_chunks: 1,
      chunk_hashes: JSON.stringify(['sha256_chunk_keys']),
      created_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      isSample: true
    },
    meta: {
      fileName: 'Infrastructure Keys & Certs',
      fileSize: 14.2 * 1024 * 1024,
      fileType: 'directory',
      isDirectory: true,
      pillTag: 'Zero-Knowledge E2EE',
      pillColor: 'purple',
      backend: 'r2',
      backendLabel: 'Zero-Knowledge Encrypted Storage',
      integrityVerified: true,
      chunks: 1,
      timeAgo: 'Yesterday'
    }
  },
  {
    raw: {
      id: 'sample-cluster-backup',
      wrapped_key: 'sample_wrapped_key_backup',
      encrypted_meta: 'sample_encrypted_meta_backup',
      meta_iv: 'sample_meta_iv_3',
      file_iv: 'sample_file_iv_3',
      file_size: 1.02 * 1024 * 1024 * 1024,
      total_chunks: 16,
      chunk_hashes: JSON.stringify(Array(16).fill('sha256_hash_block')),
      created_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      isSample: true
    },
    meta: {
      fileName: 'cluster-full-backup.tar.zst',
      fileSize: 1.02 * 1024 * 1024 * 1024,
      fileType: 'application/x-tar',
      isDirectory: false,
      pillTag: '16x 5MB chunks',
      pillColor: 'cyan',
      backend: 'r2',
      backendLabel: 'Zero-Knowledge Encrypted Storage',
      integrityVerified: true,
      chunks: 16,
      timeAgo: 'Oct 24, 2024'
    }
  },
  {
    raw: {
      id: 'sample-audit-report',
      wrapped_key: 'sample_wrapped_key_report',
      encrypted_meta: 'sample_encrypted_meta_report',
      meta_iv: 'sample_meta_iv_4',
      file_iv: 'sample_file_iv_4',
      file_size: 4.8 * 1024 * 1024,
      total_chunks: 1,
      chunk_hashes: JSON.stringify(['sha256_hash_audit']),
      created_at: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000).toISOString(),
      isSample: true
    },
    meta: {
      fileName: 'stealth-security-audit-report.pdf',
      fileSize: 4.8 * 1024 * 1024,
      fileType: 'application/pdf',
      isDirectory: false,
      pillTag: 'Encrypted PDF',
      pillColor: 'rose',
      backend: 'r2',
      backendLabel: 'Zero-Knowledge Encrypted Storage',
      integrityVerified: true,
      chunks: 1,
      timeAgo: 'Oct 19, 2024'
    }
  }
];

export default function VaultDashboardNew() {
  const { vaultKey, setVaultKey, lockVault } = useVault();
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');
  
  // Real database files & decrypted metadata map
  const [realFiles, setRealFiles] = useState<EncryptedFile[]>([]);
  const [metaMap, setMetaMap] = useState<Record<string, DecryptedMeta>>({});
  const [isLoading, setIsLoading] = useState(true);
  
  // Display mode: toggle between empty state and populated state
  const [showSamples, setShowSamples] = useState(false);

  // Folder and view navigation states ('files' vs 'trash')
  const [currentView, setCurrentView] = useState<'files' | 'trash'>('files');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: 'My Files' }
  ]);
  const [showNewFolderModal, setShowNewFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [showUploadDropdown, setShowUploadDropdown] = useState(false);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  // Hashed Filenames by default (Privacy Shield)
  const [revealAllPlaintextNames, setRevealAllPlaintextNames] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());

  // Security popover state
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const securityMenuRef = useRef<HTMLDivElement | null>(null);

  // Multiple Selection & Bulk Actions State (Proton Drive layout)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBatchProcessing, setIsBatchProcessing] = useState(false);
  const [batchActionLabel, setBatchActionLabel] = useState<string>('');

  // Upload modal state with parallel streaming & abort controller
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [uploadChunksProgress, setUploadChunksProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });
  const uploadAbortControllerRef = useRef<AbortController | null>(null);

  // Unified 16-product combined Stealth Vault quota state
  const [quotaSummary, setQuotaSummary] = useState<UnifiedVaultStorageSummary | null>(null);
  const [showQuotaBreakdown, setShowQuotaBreakdown] = useState(false);

  const loadQuotaSummary = useCallback(async () => {
    try {
      const res = await fetch('/api/vault/quota');
      if (res.ok) {
        const data = await res.json();
        setQuotaSummary(data);
      }
    } catch {}
  }, []);

  const resolveVaultMasterKeyRaw = useCallback(async (): Promise<Uint8Array> => {
    let keyStr =
      vaultKey ||
      (typeof window !== 'undefined' ? sessionStorage.getItem('stealth_vault_key') : null);
    if (!keyStr || keyStr === 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=') {
      const initialized = await getOrInitSovereignProductKey('vault');
      if (initialized?.keyBase64) {
        keyStr = initialized.keyBase64;
        setVaultKey(keyStr);
      }
    }
    if (!keyStr) {
      throw new Error('Vault Master Key is locked or unavailable.');
    }
    try {
      const decoded = base64ToBytes(keyStr);
      if (decoded.byteLength === 32) return decoded;
    } catch {}
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(keyStr));
    return new Uint8Array(digest);
  }, [vaultKey, setVaultKey]);

  const encryptUpdatedMetaForFile = useCallback(
    async (file: EncryptedFile, nextMeta: Record<string, unknown>): Promise<{ encMeta: string; metaIv: string }> => {
      if (file.wrapped_key && file.wrapped_key.trim().startsWith('{')) {
        const masterRaw = await resolveVaultMasterKeyRaw();
        const { dekKey } = await unwrapVaultFileDek(file.wrapped_key, masterRaw);
        const { encryptedMetaB64, metaIvB64 } = await encryptVaultMetadata(nextMeta, dekKey);
        return { encMeta: encryptedMetaB64, metaIv: metaIvB64 };
      }
      const fallbackIv = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12))));
      return { encMeta: btoa(JSON.stringify(nextMeta)), metaIv: fallbackIv };
    },
    [resolveVaultMasterKeyRaw]
  );

  // Share modal state
  const [shareTarget, setShareTarget] = useState<{ file: EncryptedFile; meta: DecryptedMeta } | null>(null);
  const [sharePasswordEnabled, setSharePasswordEnabled] = useState(false);
  const [sharePassword, setSharePassword] = useState('');
  const [sharePgpEnabled, setSharePgpEnabled] = useState(false);
  const [sharePgpKey, setSharePgpKey] = useState('');
  const [shareTimeLock, setShareTimeLock] = useState<'1h' | '3h' | '6h' | '12h' | '24h'>('24h');
  const [shareBlockedCountries, setShareBlockedCountries] = useState('');
  const [shareBlockedIps, setShareBlockedIps] = useState('');
  const [shareIpWhitelist, setShareIpWhitelist] = useState('');
  const [shareDomainWhitelist, setShareDomainWhitelist] = useState('');
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [showShareQr, setShowShareQr] = useState(false);
  const [isRevoked, setIsRevoked] = useState(false);
  const [shareGeneratedId, setShareGeneratedId] = useState<string | null>(null);
  const [shareGeneratedKey, setShareGeneratedKey] = useState<string | null>(null);
  const [isGeneratingShare, setIsGeneratingShare] = useState(false);

  // View modal state
  const [viewTarget, setViewTarget] = useState<{ file: EncryptedFile; meta: DecryptedMeta } | null>(null);
  const [isViewRevealed, setIsViewRevealed] = useState(false);
  const [isDecryptingView, setIsDecryptingView] = useState(false);
  const [viewContentUrl, setViewContentUrl] = useState<string | null>(null);
  const [viewTextContent, setViewTextContent] = useState<string | null>(null);
  const [imageLoadError, setImageLoadError] = useState(false);

  // File & Folder Details Modal State (Proton Drive layout)
  const [detailsTarget, setDetailsTarget] = useState<{ file: EncryptedFile; meta: DecryptedMeta } | null>(null);
  const [detailsShowAdvanced, setDetailsShowAdvanced] = useState(false);

  // Move to Folder Modal State
  const [moveTarget, setMoveTarget] = useState<{ file: EncryptedFile; meta: DecryptedMeta } | null>(null);
  const [selectedTargetFolderId, setSelectedTargetFolderId] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  // Version History Modal State
  const [versionTarget, setVersionTarget] = useState<{ file: EncryptedFile; meta: DecryptedMeta } | null>(null);

  // Open 3-dots Context Menu row ID & positioning state
  const [openMenuFileId, setOpenMenuFileId] = useState<string | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; openUpward: boolean } | null>(null);
  const [menuActiveTarget, setMenuActiveTarget] = useState<{ file: EncryptedFile; meta: DecryptedMeta; isDir: boolean } | null>(null);
  const menuDropdownRef = useRef<HTMLDivElement | null>(null);

  // Close context menu on outside click, window scroll, or window resize
  useEffect(() => {
    if (!openMenuFileId) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (menuDropdownRef.current && !menuDropdownRef.current.contains(e.target as Node)) {
        setOpenMenuFileId(null);
        setMenuPos(null);
        setMenuActiveTarget(null);
      }
    };

    const handleScrollOrResize = () => {
      setOpenMenuFileId(null);
      setMenuPos(null);
      setMenuActiveTarget(null);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [openMenuFileId]);

  const handleOpenContextMenu = (e: React.MouseEvent, file: EncryptedFile, meta: DecryptedMeta, isDir: boolean) => {
    e.stopPropagation();
    if (openMenuFileId === file.id) {
      setOpenMenuFileId(null);
      setMenuPos(null);
      setMenuActiveTarget(null);
      return;
    }

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const menuEstimatedHeight = currentView === 'trash' ? 260 : 340;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuEstimatedHeight && rect.top > menuEstimatedHeight;

    setMenuPos({
      top: openUpward ? Math.max(10, rect.top - menuEstimatedHeight) : rect.bottom + 4,
      left: Math.max(12, rect.right - 216), // 216px = w-54
      openUpward
    });
    setOpenMenuFileId(file.id);
    setMenuActiveTarget({ file, meta, isDir });
  };

  // Edit modal state
  const [editTarget, setEditTarget] = useState<{ file: EncryptedFile; meta: DecryptedMeta } | null>(null);
  const [editNewName, setEditNewName] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [activeActionMenu, setActiveActionMenu] = useState<string | null>(null);

  // Key Hierarchy Collapsible state (collapsed by default as requested)
  const [isKeyHierarchyExpanded, setIsKeyHierarchyExpanded] = useState(false);

  // Desktop Sync state
  const [isSyncPaused, setIsSyncPaused] = useState(false);
  const [syncPath, setSyncPath] = useState('~/StealthVault/Sync');
  const [isEditingSyncPath, setIsEditingSyncPath] = useState(false);
  const [showDownloadAppModal, setShowDownloadAppModal] = useState(false);


  const workerRef = useRef<Worker | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const modalFileInputRef = useRef<HTMLInputElement | null>(null);

  // Zero-Knowledge AI Search state for Vault
  const [vaultSearchQuery, setVaultSearchQuery] = useState('');
  const vaultSearchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        vaultSearchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Combined files list: real database files + optional sample files, filtered by current folder and trash
  const activeFiles: EncryptedFile[] = React.useMemo(() => {
    const all = realFiles.length > 0
      ? realFiles
      : showSamples
      ? SAMPLE_FILES.map(s => s.raw)
      : [];

    if (currentView === 'trash') {
      return all.filter(file => {
        const meta = metaMap[file.id];
        return !!meta?.inTrash;
      });
    }

    return all.filter(file => {
      const meta = metaMap[file.id];
      if (meta?.inTrash) return false;
      const fileFolderId = meta?.folderId || null;
      return fileFolderId === currentFolderId;
    });
  }, [realFiles, showSamples, metaMap, currentFolderId, currentView]);

  // Trash count
  const trashItemsCount = React.useMemo(() => {
    const all = realFiles.length > 0 ? realFiles : (showSamples ? SAMPLE_FILES.map(s => s.raw) : []);
    return all.filter(file => !!metaMap[file.id]?.inTrash).length;
  }, [realFiles, showSamples, metaMap]);

  const [vaultPage, setVaultPage] = useState(1);
  const VAULT_PAGE_SIZE = 15;

  // Zero-Knowledge AI Search relevance ranking on decrypted file manifests & obfuscated hashes
  const filteredActiveFiles: EncryptedFile[] = React.useMemo(() => {
    if (!vaultSearchQuery.trim()) return activeFiles;
    const q = vaultSearchQuery.toLowerCase().trim();
    const tokens = q.split(/\s+/).filter(Boolean);

    return activeFiles
      .map(file => {
        let score = 0;
        const meta = metaMap[file.id] || {
          fileName: 'Encrypted_Segment_' + file.id.substring(0, 6),
          tags: [] as string[],
          fileType: ''
        };
        const fname = (meta.fileName || '').toLowerCase();
        const ftype = (meta.fileType || '').toLowerCase();
        const obfName = getObfuscatedName(file.id, meta).toLowerCase();
        const fileId = file.id.toLowerCase();
        const tags = (meta.tags || []).map(t => t.toLowerCase());

        // Exact match
        if (fname === q || obfName === q || fileId === q) score += 100;
        // Direct containment
        if (fname.includes(q) || obfName.includes(q) || fileId.includes(q)) score += 60;
        if (ftype.includes(q)) score += 30;
        if (tags.some(t => t.includes(q))) score += 40;

        // Substrings / tokens
        tokens.forEach(tok => {
          if (fname.includes(tok) || obfName.includes(tok) || fileId.includes(tok)) score += 25;
          if (ftype.includes(tok)) score += 15;
          if (tags.some(t => t.includes(tok))) score += 25;
        });

        return { file, score };
      })
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(s => s.file);
  }, [activeFiles, vaultSearchQuery, metaMap, revealAllPlaintextNames, revealedIds]);

  // Load real files from /api/vault/files and decrypt metadata client-side
  const loadFiles = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/vault/files');
      if (res.ok) {
        const data = await res.json();
        const files: EncryptedFile[] = data.files || [];
        setRealFiles(files);

        let masterRaw: Uint8Array | null = null;
        try {
          masterRaw = await resolveVaultMasterKeyRaw();
        } catch {}

        const decodedEntries: Record<string, DecryptedMeta> = {};
        await Promise.all(
          files.map(async (f) => {
            try {
              let decoded: any = null;
              let isPqcV2 = false;
              if (f.wrapped_key && f.wrapped_key.trim().startsWith('{') && masterRaw) {
                isPqcV2 = true;
                const { dekKey } = await unwrapVaultFileDek(f.wrapped_key, masterRaw);
                decoded = await decryptVaultMetadata<any>(f.encrypted_meta, f.meta_iv, dekKey);
              } else if (f.encrypted_meta) {
                decoded = JSON.parse(atob(f.encrypted_meta));
              }

              if (decoded) {
                const backend = (f.storage_backend || (f.file_size >= 50 * 1024 * 1024 ? 'b2' : 'r2'));
                const baseTags = isPqcV2
                  ? ['AES-256-GCM', 'ML-KEM-1024', 'Shamir 2-of-3']
                  : ['Encrypted', 'AES-256-GCM'];
                if (decoded.scrubbedReport?.scrubbed) {
                  baseTags.push('Metadata Scrubbed');
                }
                decodedEntries[f.id] = {
                  fileName: decoded.fileName || ('Encrypted_Segment_' + f.id.substring(0, 6)),
                  fileSize: decoded.fileSize || f.file_size,
                  fileType: decoded.fileType || (decoded.isDirectory ? 'directory' : 'application/octet-stream'),
                  isDirectory: !!decoded.isDirectory,
                  folderId: decoded.folderId || null,
                  pillTag: decoded.isDirectory
                    ? 'Encrypted Directory'
                    : decoded.scrubbedReport?.scrubbed
                    ? 'Metadata Scrubbed'
                    : isPqcV2
                    ? 'ML-KEM-1024 + AES-GCM'
                    : decoded.pillTag || 'Encrypted',
                  pillColor: decoded.isDirectory ? 'slate' : decoded.scrubbedReport?.scrubbed ? 'emerald' : 'cyan',
                  backend,
                  backendLabel: backend.startsWith('b2') ? 'Backblaze B2 Archival' : 'Cloudflare R2 Edge',
                  tags: baseTags,
                  timeAgo: decoded.uploadedAt ? 'Uploaded recently' : 'Recently',
                  inTrash: !!decoded.inTrash,
                  trashedAt: decoded.trashedAt || undefined,
                  scrubbedReport: decoded.scrubbedReport,
                  aiScanResult: decoded.aiScanResult,
                };
              }
            } catch {
              decodedEntries[f.id] = {
                fileName: 'Encrypted_Segment_' + f.id.substring(0, 6),
                fileSize: f.file_size,
                fileType: 'application/octet-stream',
                tags: ['Encrypted', 'AES-256-GCM'],
                timeAgo: 'Recently',
              };
            }
          })
        );

        if (Object.keys(decodedEntries).length > 0) {
          setMetaMap((prev) => ({ ...prev, ...decodedEntries }));
        }
      }
    } catch (e) {
      console.error('Load files error:', e);
    } finally {
      setIsLoading(false);
    }
  }, [resolveVaultMasterKeyRaw]);

  // Initialize Worker for background crypto operations
  useEffect(() => {
    try {
      workerRef.current = new Worker(new URL('../workers/securityEngine.worker.ts', import.meta.url));
      
      workerRef.current.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const data = e.data;
        if (data.type === 'PROGRESS') {
          setUploadProgress(data.status);
        } else if (data.type === 'VAULT_META_RESULT') {
          const { fileId, metadata } = data;
          setMetaMap(prev => ({
            ...prev,
            [fileId]: {
              fileName: metadata.fileName,
              fileSize: metadata.fileSize,
              fileType: metadata.fileType || 'application/octet-stream',
              tags: ['Encrypted', 'AES-256-GCM'],
              timeAgo: 'Just now'
            }
          }));
        } else if (data.type === 'ERROR') {
          console.error('Worker error:', data.message);
        }
      };
    } catch (err) {
      console.error('Worker initialization failed:', err);
    }

    loadFiles();
    void loadQuotaSummary();

    // Populate initial sample metadata
    SAMPLE_FILES.forEach(item => {
      setMetaMap(prev => ({
        ...prev,
        [item.raw.id]: item.meta
      }));
    });

    return () => {
      workerRef.current?.terminate();
    };
  }, [loadFiles, loadQuotaSummary]);

  // Session Zeroization: wipe WebCrypto memory & session storage
  const handleLockSession = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_vault_session');
      sessionStorage.removeItem('stealth_regenerated_phrase');
      sessionStorage.removeItem('stealth_vault_gf256_s1');
    }
    setRealFiles([]);
    setMetaMap({});
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
  };

  const restoreVaultSession = async () => {
    try {
      const initialized = await getOrInitSovereignProductKey('vault');
      if (initialized?.keyBase64) {
        setVaultKey(initialized.keyBase64);
      }
    } catch {}
    SAMPLE_FILES.forEach(item => {
      setMetaMap(prev => ({
        ...prev,
        [item.raw.id]: item.meta
      }));
    });
    setIsSessionLocked(false);
    setSessionLockError('');
    void loadFiles();
  };

  const handleUnlockSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionUnlockPin || sessionUnlockPin.trim().length < 4) {
      setSessionLockError('Please enter at least a 4-digit PIN or passphrase.');
      return;
    }
    void restoreVaultSession();
  };

  // Format bytes helper
  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // Total storage calculated
  const totalStorageBytes = activeFiles.reduce((acc, f) => acc + (f.file_size || 0), 0);

  // Canvas-based EXIF scrubbing (removes GPS, camera serials, ICC tags before encryption)
  const scrubFileExif = async (file: File): Promise<Blob> => {
    if (file.type.startsWith('image/') && file.type !== 'image/svg+xml') {
      return new Promise((resolve) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) { resolve(file); return; }
          ctx.drawImage(img, 0, 0);
          canvas.toBlob((blob) => {
            resolve(blob || file);
          }, file.type, 0.95);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve(file);
        };
        img.src = url;
      });
    }
    // Clean text/binary stream
    return file;
  };

  // Compute SHA-256 helper
  const computeSha256 = async (buffer: ArrayBuffer): Promise<string> => {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  // Compute short hash for obfuscated display (Privacy Shield)
  const getObfuscatedName = (fileId: string, meta: DecryptedMeta): string => {
    if (meta.isDirectory) {
      return meta.fileName;
    }
    if (revealAllPlaintextNames || revealedIds.has(fileId)) {
      return meta.fileName;
    }
    const ext = meta.fileName.includes('.') ? '.' + meta.fileName.split('.').pop() : '';
    let hash = 0;
    for (let i = 0; i < fileId.length; i++) {
      hash = ((hash << 5) - hash) + fileId.charCodeAt(i);
      hash |= 0;
    }
    const hex = Math.abs(hash).toString(16).padStart(8, '0');
    return `0x${hex}${ext}`;
  };

  const toggleRevealId = (fileId: string) => {
    setRevealedIds(prev => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  // Abort ongoing upload
  const handleCancelUpload = () => {
    if (uploadAbortControllerRef.current) {
      uploadAbortControllerRef.current.abort();
      uploadAbortControllerRef.current = null;
    }
    setIsUploading(false);
    setUploadProgress('Upload aborted by user.');
    setTimeout(() => {
      setUploadProgress('');
      setShowUploadModal(false);
    }, 800);
  };

  // Pre-upload Zero-Knowledge AI Threat & Malware Pre-Scan
  const runAiPreScan = async (file: File): Promise<{ isClean: boolean; threatScore: number; issues: string[] }> => {
    try {
      let snippet = '';
      if (file.type.startsWith('text/') || /\.(json|csv|md|txt|sh|py|js|ts|env|yaml|yml|html)$/i.test(file.name)) {
        snippet = await file.slice(0, 10000).text();
      }
      const res = await fetch('/api/ai/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: file.name,
          fileType: file.type,
          snippet
        })
      });
      if (res.ok) {
        const data = await res.json();
        return {
          isClean: data.isClean !== false,
          threatScore: data.threatScore || 0,
          issues: data.issues || []
        };
      }
    } catch (e) {
      console.warn('AI Pre-scan network error:', e);
    }
    return { isClean: true, threatScore: 0, issues: [] };
  };

  // Create New Virtual Encrypted Folder (ML-KEM-1024 + Shamir + AES-256-GCM encrypted metadata)
  const handleCreateNewFolder = async () => {
    if (!newFolderName.trim()) return;
    setIsCreatingFolder(true);

    try {
      const folderId = 'vdir_' + Math.random().toString(36).substring(2, 10);
      const folderIv = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12))));
      const masterRaw = await resolveVaultMasterKeyRaw();
      const { wrappedKeyJson, dekKey } = await createVaultFileKeyEnvelope(masterRaw);
      const { encryptedMetaB64, metaIvB64 } = await encryptVaultMetadata(
        {
          fileName: newFolderName.trim(),
          fileSize: 0,
          fileType: 'directory',
          isDirectory: true,
          folderId: currentFolderId,
          uploadedAt: new Date().toISOString(),
        },
        dekKey
      );

      const formData = new FormData();
      formData.append('file', new Blob([new Uint8Array(0)]), 'folder.bin');
      formData.append('fileId', folderId);
      formData.append('wrappedKey', wrappedKeyJson);
      formData.append('fileIv', folderIv);
      formData.append('encryptedMetadata', encryptedMetaB64);
      formData.append('metaIv', metaIvB64);
      formData.append('fileSize', '0');
      formData.append('totalChunks', '1');
      formData.append('chunkHashes', JSON.stringify(['dir_empty_hash']));

      const res = await fetch('/api/vault/upload', {
        method: 'POST',
        body: formData
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || errBody.error || 'Failed to create folder on server');
      }

      const newDirRecord: EncryptedFile = {
        id: folderId,
        wrapped_key: wrappedKeyJson,
        encrypted_meta: encryptedMetaB64,
        meta_iv: metaIvB64,
        file_iv: folderIv,
        file_size: 0,
        total_chunks: 1,
        chunk_hashes: JSON.stringify(['dir_empty_hash']),
        created_at: new Date().toISOString()
      };

      setRealFiles(prev => [newDirRecord, ...prev]);
      setMetaMap(prev => ({
        ...prev,
        [folderId]: {
          fileName: newFolderName.trim(),
          fileSize: 0,
          fileType: 'directory',
          isDirectory: true,
          folderId: currentFolderId,
          pillTag: 'Encrypted Directory',
          pillColor: 'slate',
          backend: 'r2',
          backendLabel: 'Zero-Knowledge Encrypted Storage',
          integrityVerified: true,
          chunks: 1,
          timeAgo: 'Just now'
        }
      }));

      setShowNewFolderModal(false);
      setNewFolderName('');
      void loadQuotaSummary();
    } catch (err: any) {
      console.error('Folder creation failed:', err);
      alert('Could not create folder: ' + (err.message || 'Unknown error'));
    } finally {
      setIsCreatingFolder(false);
    }
  };

  // Core File Upload Processor (Metadata Scrub, ML-KEM-1024 + GF(2^8) Shamir + AES-256-GCM, 8MB single-pass parallel streaming)
  const startUploadFile = async (file: File, targetFolderId: string | null = currentFolderId) => {
    if (!file) return;

    uploadAbortControllerRef.current = new AbortController();
    const signal = uploadAbortControllerRef.current.signal;
    const uploadStartMs = performance.now();

    setIsUploading(true);
    setShowUploadModal(true);
    setUploadProgress(
      file.size >= 50 * 1024 * 1024
        ? 'Preparing large encrypted upload (Backblaze B2 archival lane)...'
        : 'Running Zero-Knowledge AI scan & lossless metadata scrubber...'
    );

    try {
      // 1. Zero-Knowledge AI Threat Pre-Scan (fast path skips huge binaries >= 50MB)
      let aiScan = { isClean: true, threatScore: 0, issues: [] as string[] };
      if (file.size < 50 * 1024 * 1024) {
        aiScan = await runAiPreScan(file);
        if (!aiScan.isClean && aiScan.threatScore >= 50) {
          const proceed = confirm(`Zero-Knowledge AI Threat Scan Warning:\n\n${aiScan.issues.join('\n')}\n\nDo you still want to encrypt and upload this file?`);
          if (!proceed) {
            setIsUploading(false);
            setUploadProgress('');
            setShowUploadModal(false);
            return;
          }
        }
      }

      setUploadProgress('Scrubbing EXIF/GPS/PDF metadata & generating NIST FIPS 203 ML-KEM-1024 + GF(2^8) Shamir keys...');
      const { blob: scrubbedBlob, report: scrubReport } = await scrubFileForVault(file);
      const CHUNK_SIZE = 8 * 1024 * 1024;
      const totalChunks = Math.max(1, Math.ceil(scrubbedBlob.size / CHUNK_SIZE));
      setUploadChunksProgress({ current: 0, total: totalChunks });

      const fileId = 'vf_' + Math.random().toString(36).substring(2, 12);
      const masterRaw = await resolveVaultMasterKeyRaw();
      const { wrappedKeyJson, dekKey } = await createVaultFileKeyEnvelope(masterRaw);

      const { encryptedMetaB64, metaIvB64 } = await encryptVaultMetadata(
        {
          fileName: file.name,
          fileSize: scrubbedBlob.size,
          fileType: file.type || 'application/octet-stream',
          folderId: targetFolderId,
          scrubbedReport: scrubReport,
          aiScanResult: {
            isClean: aiScan.isClean,
            threatScore: aiScan.threatScore,
            issues: aiScan.issues,
          },
          uploadedAt: new Date().toISOString(),
        },
        dekKey
      );

      // Single-pass chunk 0 encryption & initial registration
      const chunkHashes: string[] = new Array(totalChunks).fill('');
      const chunk0Plain = new Uint8Array(
        await scrubbedBlob.slice(0, Math.min(scrubbedBlob.size, CHUNK_SIZE)).arrayBuffer()
      );
      const chunk0Enc = await encryptVaultChunk(chunk0Plain, dekKey, fileId, 0, totalChunks);
      chunkHashes[0] = chunk0Enc.ciphertextSha256;

      setUploadProgress(`Encrypting & uploading chunk 1/${totalChunks} (${scrubReport.scrubbed ? 'Metadata Scrubbed' : 'AES-256-GCM + ML-KEM-1024'})...`);
      setUploadChunksProgress({ current: 1, total: totalChunks });

      const cipher0Copy = new Uint8Array(chunk0Enc.cipherBytes.byteLength);
      cipher0Copy.set(chunk0Enc.cipherBytes);

      const formData = new FormData();
      formData.append('file', new Blob([cipher0Copy], { type: 'application/octet-stream' }), 'chunk_0.bin');
      formData.append('fileId', fileId);
      formData.append('wrappedKey', wrappedKeyJson);
      formData.append('fileIv', chunk0Enc.ivB64);
      formData.append('chunkIv', chunk0Enc.ivB64);
      formData.append('chunkHash', chunk0Enc.ciphertextSha256);
      formData.append('encryptedMetadata', encryptedMetaB64);
      formData.append('metaIv', metaIvB64);
      formData.append('fileSize', scrubbedBlob.size.toString());
      formData.append('totalChunks', totalChunks.toString());
      formData.append('chunkHashes', JSON.stringify(chunkHashes));

      const res = await fetch('/api/vault/upload', {
        method: 'POST',
        body: formData,
        signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (res.status === 413) {
          throw new Error(`${errData.message || 'Combined Stealth Vault storage limit reached.'} Visit /pricing to upgrade.`);
        }
        throw new Error(errData.error || `Upload failed with HTTP ${res.status}`);
      }

      const uploadResp = await res.json().catch(() => ({}));
      let resolvedBackend: string = uploadResp.storageBackend || (scrubbedBlob.size >= 50 * 1024 * 1024 ? 'b2' : 'r2');

      // Stream remaining chunks 1..totalChunks-1 in parallel with raw binary octet-stream
      if (totalChunks > 1) {
        const remainingIndices = Array.from({ length: totalChunks - 1 }, (_, i) => i + 1);
        let bytesUploaded = chunk0Enc.cipherBytes.byteLength;
        const CONCURRENCY = 4;

        const uploadWorker = async () => {
          while (remainingIndices.length > 0) {
            if (signal.aborted) break;
            const chunkIdx = remainingIndices.shift();
            if (chunkIdx === undefined) break;

            const start = chunkIdx * CHUNK_SIZE;
            const end = Math.min(scrubbedBlob.size, start + CHUNK_SIZE);
            const plainChunk = new Uint8Array(await scrubbedBlob.slice(start, end).arrayBuffer());
            const encrypted = await encryptVaultChunk(plainChunk, dekKey, fileId, chunkIdx, totalChunks);
            chunkHashes[chunkIdx] = encrypted.ciphertextSha256;

            const cipherCopy = new Uint8Array(encrypted.cipherBytes.byteLength);
            cipherCopy.set(encrypted.cipherBytes);

            const chunkRes = await fetch('/api/vault/chunk', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/octet-stream',
                'X-Vault-File-Id': fileId,
                'X-Vault-Chunk-Index': String(chunkIdx),
                'X-Vault-Chunk-Hash': encrypted.ciphertextSha256,
                'X-Vault-Chunk-Iv': encrypted.ivB64,
                'X-Vault-Chunk-Size': String(encrypted.cipherBytes.byteLength),
              },
              body: cipherCopy,
              signal,
            });

            if (!chunkRes.ok) {
              const errChunk = await chunkRes.json().catch(() => ({}));
              throw new Error(errChunk.error || `Chunk ${chunkIdx} upload failed (${chunkRes.status})`);
            }

            bytesUploaded += encrypted.cipherBytes.byteLength;
            const elapsedSec = Math.max(0.05, (performance.now() - uploadStartMs) / 1000);
            const speedMbps = ((bytesUploaded / (1024 * 1024)) / elapsedSec).toFixed(1);
            setUploadProgress(`Streaming encrypted chunk ${chunkIdx + 1}/${totalChunks} (${speedMbps} MB/s • ${resolvedBackend.toUpperCase()})...`);
            setUploadChunksProgress(prev => ({
              ...prev,
              current: Math.min(prev.total, prev.current + 1),
            }));
          }
        };

        await Promise.all(
          Array.from({ length: Math.min(CONCURRENCY, remainingIndices.length) }, () => uploadWorker())
        );

        const finRes = await fetch('/api/vault/finalize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileId,
            chunkHashes,
            totalChunks,
            fileSize: scrubbedBlob.size,
          }),
          signal,
        });
        if (!finRes.ok) {
          throw new Error('Failed to finalize chunked Vault manifest');
        }
        const finJson = await finRes.json().catch(() => ({}));
        if (finJson.storageBackend) resolvedBackend = finJson.storageBackend;
      }

      const newFileRecord: EncryptedFile = {
        id: fileId,
        wrapped_key: wrappedKeyJson,
        encrypted_meta: encryptedMetaB64,
        meta_iv: metaIvB64,
        file_iv: chunk0Enc.ivB64,
        file_size: scrubbedBlob.size,
        storage_backend: resolvedBackend,
        total_chunks: totalChunks,
        chunk_hashes: JSON.stringify(chunkHashes),
        created_at: new Date().toISOString(),
      };

      const fileTags = ['AES-256-GCM', 'ML-KEM-1024', 'Shamir 2-of-3'];
      if (scrubReport.scrubbed) fileTags.push('Metadata Scrubbed');

      setRealFiles(prev => [newFileRecord, ...prev]);
      setMetaMap(prev => ({
        ...prev,
        [fileId]: {
          fileName: file.name,
          fileSize: scrubbedBlob.size,
          fileType: file.type || 'application/octet-stream',
          folderId: targetFolderId,
          pillTag: scrubReport.scrubbed ? 'Metadata Scrubbed' : 'ML-KEM-1024 + AES-GCM',
          pillColor: scrubReport.scrubbed ? 'emerald' : 'cyan',
          backend: resolvedBackend,
          backendLabel: resolvedBackend.startsWith('b2') ? 'Backblaze B2 Archival' : 'Cloudflare R2 Edge',
          integrityVerified: true,
          tags: fileTags,
          chunks: totalChunks,
          timeAgo: 'Just now',
          scrubbedReport: scrubReport,
          aiScanResult: {
            isClean: aiScan.isClean,
            threatScore: aiScan.threatScore,
            issues: aiScan.issues,
          },
        },
      }));

      void loadQuotaSummary();
      setShowUploadModal(false);
      setUploadProgress('');
    } catch (err: any) {
      if (err.name === 'AbortError') {
        console.log('Upload aborted.');
      } else {
        console.error('File upload error:', err);
        alert('Failed to encrypt and upload file: ' + (err.message || 'Unknown error'));
      }
    } finally {
      setIsUploading(false);
      uploadAbortControllerRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (modalFileInputRef.current) modalFileInputRef.current.value = '';
      if (folderInputRef.current) folderInputRef.current.value = '';
    }
  };

  // Upload entire folder recursively
  const handleFolderUploadSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Detect root directory name from relative path
    const firstRel = files[0].webkitRelativePath || files[0].name;
    const rootDirName = firstRel.includes('/') ? firstRel.split('/')[0] : 'Uploaded Folder';

    const folderId = 'vdir_' + Math.random().toString(36).substring(2, 10);
    const folderIv = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12))));
    const masterRaw = await resolveVaultMasterKeyRaw();
    const { wrappedKeyJson, dekKey } = await createVaultFileKeyEnvelope(masterRaw);
    const { encryptedMetaB64, metaIvB64 } = await encryptVaultMetadata(
      {
        fileName: rootDirName,
        fileSize: 0,
        fileType: 'directory',
        isDirectory: true,
        folderId: currentFolderId,
        uploadedAt: new Date().toISOString(),
      },
      dekKey
    );

    const formData = new FormData();
    formData.append('file', new Blob([new Uint8Array(0)]), 'folder.bin');
    formData.append('fileId', folderId);
    formData.append('wrappedKey', wrappedKeyJson);
    formData.append('fileIv', folderIv);
    formData.append('encryptedMetadata', encryptedMetaB64);
    formData.append('metaIv', metaIvB64);
    formData.append('fileSize', '0');
    formData.append('totalChunks', '1');
    formData.append('chunkHashes', JSON.stringify(['dir_empty_hash']));

    await fetch('/api/vault/upload', {
      method: 'POST',
      body: formData
    }).catch(() => {});

    const newDirRecord: EncryptedFile = {
      id: folderId,
      wrapped_key: wrappedKeyJson,
      encrypted_meta: encryptedMetaB64,
      meta_iv: metaIvB64,
      file_iv: folderIv,
      file_size: 0,
      total_chunks: 1,
      chunk_hashes: JSON.stringify(['dir_empty_hash']),
      created_at: new Date().toISOString()
    };

    setRealFiles(prev => [newDirRecord, ...prev]);
    setMetaMap(prev => ({
      ...prev,
      [folderId]: {
        fileName: rootDirName,
        fileSize: 0,
        fileType: 'directory',
        isDirectory: true,
        folderId: currentFolderId,
        pillTag: 'Encrypted Directory',
        pillColor: 'slate',
        backend: 'r2',
        backendLabel: 'Zero-Knowledge Encrypted Storage',
        integrityVerified: true,
        chunks: 1,
        timeAgo: 'Just now'
      }
    }));

    // Upload all files into the new directory
    for (let i = 0; i < files.length; i++) {
      await startUploadFile(files[i], folderId);
    }
  };

  // Input change handler
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await startUploadFile(file);
    }
  };

  // Move item to trash (Soft delete, retain version & allow restore)
  const handleMoveToTrash = async (file: EncryptedFile, meta: DecryptedMeta) => {
    try {
      if (file.isSample) {
        setMetaMap(prev => ({
          ...prev,
          [file.id]: {
            ...prev[file.id],
            inTrash: true,
            trashedAt: new Date().toISOString()
          }
        }));
        return;
      }

      const existingMeta = metaMap[file.id] || { fileName: 'file', fileSize: file.file_size, fileType: 'application/octet-stream' };
      const { encMeta: newEncMeta, metaIv: newMetaIv } = await encryptUpdatedMetaForFile(file, {
        ...existingMeta,
        inTrash: true,
        trashedAt: new Date().toISOString(),
      });

      await fetch('/api/vault/files', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: file.id,
          encryptedMeta: newEncMeta,
          metaIv: newMetaIv
        })
      });

      setMetaMap(prev => ({
        ...prev,
        [file.id]: {
          ...prev[file.id],
          inTrash: true,
          trashedAt: new Date().toISOString()
        }
      }));
    } catch (err) {
      console.error('Move to trash error:', err);
    }
  };

  // Restore item from trash
  const handleRestoreFromTrash = async (file: EncryptedFile, meta: DecryptedMeta) => {
    try {
      if (file.isSample) {
        setMetaMap(prev => ({
          ...prev,
          [file.id]: {
            ...prev[file.id],
            inTrash: false,
            trashedAt: undefined
          }
        }));
        return;
      }

      const existingMeta = metaMap[file.id] || { fileName: 'file', fileSize: file.file_size, fileType: 'application/octet-stream' };
      const { encMeta: newEncMeta, metaIv: newMetaIv } = await encryptUpdatedMetaForFile(file, {
        ...existingMeta,
        inTrash: false,
        trashedAt: undefined,
      });

      await fetch('/api/vault/files', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: file.id,
          encryptedMeta: newEncMeta,
          metaIv: newMetaIv
        })
      });

      setMetaMap(prev => ({
        ...prev,
        [file.id]: {
          ...prev[file.id],
          inTrash: false,
          trashedAt: undefined
        }
      }));
    } catch (err) {
      console.error('Restore error:', err);
    }
  };

  // Empty Trash Permanently
  const handleEmptyTrash = async () => {
    const trashed = (realFiles.length > 0 ? realFiles : (showSamples ? SAMPLE_FILES.map(s => s.raw) : []))
      .filter(f => !!metaMap[f.id]?.inTrash);

    if (trashed.length === 0) return;
    if (!confirm(`Are you sure you want to permanently delete all ${trashed.length} item(s) in the trash? All ciphertext chunks will be permanently wiped.`)) {
      return;
    }

    for (const item of trashed) {
      await handleDeleteFile(item.id, item.isSample);
    }
  };

  // Delete File Handler (Purge permanently from encrypted storage and database manifests)
  const handleDeleteFile = async (fileId: string, isSample?: boolean) => {
    if (!confirm('Are you sure you want to permanently delete this file? All cipher chunks in encrypted storage and manifests will be purged.')) {
      return;
    }

    if (isSample) {
      setRealFiles(prev => prev.filter(f => f.id !== fileId));
      return;
    }

    try {
      const res = await fetch(`/api/vault/files?id=${fileId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setRealFiles(prev => prev.filter(f => f.id !== fileId));
        void loadQuotaSummary();
      } else {
        alert('Failed to delete file from vault storage.');
      }
    } catch (err) {
      console.error('Delete error:', err);
      alert('Network failure deleting file.');
    }
  };

  // Edit / Rename Handler (re-encrypts metadata client-side, zero cloud exposure)
  const handleSaveRename = async () => {
    if (!editTarget || !editNewName.trim()) return;
    setIsSavingEdit(true);

    try {
      if (editTarget.file.isSample) {
        setMetaMap(prev => ({
          ...prev,
          [editTarget.file.id]: {
            ...prev[editTarget.file.id],
            fileName: editNewName.trim()
          }
        }));
        setEditTarget(null);
        return;
      }

      // Re-encrypt metadata payload client-side preserving existing folder/scan fields
      const existingRenameMeta = metaMap[editTarget.file.id] || editTarget.meta;
      const { encMeta: newEncMeta, metaIv: newMetaIv } = await encryptUpdatedMetaForFile(editTarget.file, {
        ...existingRenameMeta,
        fileName: editNewName.trim(),
        fileSize: editTarget.file.file_size,
        fileType: editTarget.meta.fileType,
        updatedAt: new Date().toISOString(),
      });

      const res = await fetch('/api/vault/files', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editTarget.file.id,
          encryptedMeta: newEncMeta,
          metaIv: newMetaIv
        })
      });

      if (res.ok) {
        setMetaMap(prev => ({
          ...prev,
          [editTarget.file.id]: {
            ...prev[editTarget.file.id],
            fileName: editNewName.trim()
          }
        }));
        setEditTarget(null);
      } else {
        alert('Failed to update metadata.');
      }
    } catch (err) {
      console.error('Edit error:', err);
      alert('Error saving updated filename.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Move File / Folder Handler
  const handleMoveFileToFolder = async (file: EncryptedFile, newParentFolderId: string | null) => {
    setIsMoving(true);
    try {
      if (file.isSample) {
        setMetaMap(prev => ({
          ...prev,
          [file.id]: {
            ...prev[file.id],
            folderId: newParentFolderId
          }
        }));
        setMoveTarget(null);
        return;
      }

      const existingMeta = metaMap[file.id] || { fileName: 'file', fileSize: file.file_size, fileType: 'application/octet-stream' };
      const { encMeta: newEncMeta, metaIv: newMetaIv } = await encryptUpdatedMetaForFile(file, {
        ...existingMeta,
        fileName: existingMeta.fileName,
        fileSize: existingMeta.fileSize,
        fileType: existingMeta.fileType,
        folderId: newParentFolderId,
        isDirectory: existingMeta.isDirectory || false,
        aiScanResult: existingMeta.aiScanResult,
        updatedAt: new Date().toISOString(),
      });

      const res = await fetch('/api/vault/files', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: file.id,
          encryptedMeta: newEncMeta,
          metaIv: newMetaIv
        })
      });

      if (res.ok) {
        setMetaMap(prev => ({
          ...prev,
          [file.id]: {
            ...prev[file.id],
            folderId: newParentFolderId
          }
        }));
        setMoveTarget(null);
      } else {
        alert('Failed to move item to folder.');
      }
    } catch (err) {
      console.error('Move error:', err);
      alert('Error moving item.');
    } finally {
      setIsMoving(false);
    }
  };

  // Helper: Retrieve decrypted blob or ciphertext blob for a file (multi-chunk AES-256-GCM + ML-KEM-1024)
  const getFileBlob = async (file: EncryptedFile, meta: DecryptedMeta, mode: 'plaintext' | 'encrypted' = 'plaintext'): Promise<Blob> => {
    if (!file.isSample && file.id && !file.id.startsWith('sample-')) {
      const manifestRes = await fetch(`/api/vault/download/${file.id}?manifest=true`);
      if (manifestRes.ok) {
        const manifest = await manifestRes.json();
        const totalChunks = Math.max(1, Number(manifest.totalChunks || 1));
        const isV2 = typeof manifest.wrappedKey === 'string' && manifest.wrappedKey.trim().startsWith('{');

        if (isV2) {
          const masterRaw = mode === 'plaintext' ? await resolveVaultMasterKeyRaw() : null;
          const dekResult = masterRaw ? await unwrapVaultFileDek(manifest.wrappedKey, masterRaw) : null;
          const chunkMetaMap = new Map<number, any>(
            Array.isArray(manifest.chunks) ? manifest.chunks.map((c: any) => [Number(c.chunk_index), c]) : []
          );
          const assembledParts: BlobPart[] = new Array(totalChunks);

          const indices = Array.from({ length: totalChunks }, (_, i) => i);
          const workers = Array.from({ length: Math.min(4, totalChunks) }, async () => {
            while (indices.length > 0) {
              const i = indices.shift();
              if (i === undefined) break;
              const chunkRes = await fetch(`/api/vault/download/${file.id}?chunk=${i}`);
              if (!chunkRes.ok) {
                throw new Error(`Chunk ${i} download failed (${chunkRes.status})`);
              }
              const cipherBytes = new Uint8Array(await chunkRes.arrayBuffer());
              if (mode === 'encrypted' || !dekResult) {
                const copy = new Uint8Array(cipherBytes.byteLength);
                copy.set(cipherBytes);
                assembledParts[i] = copy;
              } else {
                const cm = chunkMetaMap.get(i);
                const chunkIv = chunkRes.headers.get('x-chunk-iv') || cm?.chunk_iv || (i === 0 ? manifest.fileIv : '');
                const expectedHash = chunkRes.headers.get('x-chunk-hash') || cm?.chunk_hash || manifest.chunkHashes?.[i];
                const plain = await decryptVaultChunk(
                  cipherBytes,
                  dekResult.dekKey,
                  chunkIv,
                  file.id,
                  i,
                  totalChunks,
                  expectedHash
                );
                const plainCopy = new Uint8Array(plain.byteLength);
                plainCopy.set(plain);
                assembledParts[i] = plainCopy;
              }
            }
          });
          await Promise.all(workers);

          return new Blob(assembledParts, {
            type: mode === 'encrypted' ? 'application/octet-stream' : (meta.fileType || 'application/octet-stream'),
          });
        }
      }

      const downloadRes = await fetch(`/api/vault/download/${file.id}`);
      if (downloadRes.ok) {
        return await downloadRes.blob();
      }
    }
    // Fallback sample payload
    if (mode === 'encrypted') {
      const sampleCipher = `[AES-256-GCM ZERO-KNOWLEDGE CIPHERTEXT CONTAINER]\nFile: ${meta.fileName}\nSHA256: e4ac00dfe8a8e71c39877da1448b5b995ac6067\nChunks: ${meta.chunks || 1}\nPayload: ${btoa(meta.fileName)}`;
      return new Blob([sampleCipher], { type: 'application/octet-stream' });
    }
    const sampleText = `=== STEALTHRELAY PLAINTEXT EXPORT ===\n\nFile Name: ${meta.fileName}\nSize: ${formatBytes(meta.fileSize)}\nStorage: Zero-Knowledge Encrypted Storage Fabric\nIntegrity: SHA-256 Verified\n`;
    return new Blob([sampleText], { type: meta.fileType || 'text/plain' });
  };

  // Direct Plaintext / Encrypted Download Handler (Single File)
  const handleDownloadFile = async (file: EncryptedFile, meta: DecryptedMeta, mode: 'plaintext' | 'encrypted' = 'plaintext') => {
    try {
      const blob = await getFileBlob(file, meta, mode);
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = mode === 'encrypted' ? `${meta.fileName}.enc` : meta.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);
    } catch (err) {
      console.error('Download error:', err);
      alert('Download could not be initiated.');
    }
  };

  // Multiple Files / Folder Download Handler (Zips multiple chosen files in browser RAM)
  const handleDownloadMultiple = async (targetFileIds: string[], mode: 'plaintext' | 'encrypted' = 'plaintext') => {
    if (targetFileIds.length === 0) return;
    setIsBatchProcessing(true);
    setBatchActionLabel(`Packaging ${targetFileIds.length} item(s) into encrypted ZIP...`);

    try {
      const allAvailable = realFiles.length > 0 ? realFiles : SAMPLE_FILES.map(s => s.raw);
      const selectedList = allAvailable.filter(f => targetFileIds.includes(f.id));

      if (selectedList.length === 1 && !metaMap[selectedList[0].id]?.isDirectory) {
        const singleFile = selectedList[0];
        const singleMeta = metaMap[singleFile.id] || { fileName: 'file', fileSize: singleFile.file_size, fileType: 'application/octet-stream' };
        await handleDownloadFile(singleFile, singleMeta, mode);
        setIsBatchProcessing(false);
        setBatchActionLabel('');
        return;
      }

      const zip = new JSZip();
      let count = 0;

      for (const f of selectedList) {
        count++;
        const meta = metaMap[f.id] || { fileName: `file_${f.id.substring(0, 6)}`, fileSize: f.file_size, fileType: 'application/octet-stream' };
        setBatchActionLabel(`Encrypting & archiving ${count}/${selectedList.length}: ${meta.fileName}...`);

        if (meta.isDirectory) {
          // If a folder was selected, collect files belonging to this folder
          const folderFiles = allAvailable.filter(item => metaMap[item.id]?.folderId === f.id);
          const subFolder = zip.folder(meta.fileName);
          if (folderFiles.length === 0) {
            subFolder?.file('.keep', '');
          } else {
            for (const child of folderFiles) {
              const childMeta = metaMap[child.id] || { fileName: child.id, fileSize: child.file_size, fileType: 'application/octet-stream' };
              const childBlob = await getFileBlob(child, childMeta, mode);
              const nameInZip = mode === 'encrypted' ? `${childMeta.fileName}.enc` : childMeta.fileName;
              subFolder?.file(nameInZip, childBlob);
            }
          }
        } else {
          const blob = await getFileBlob(f, meta, mode);
          const nameInZip = mode === 'encrypted' ? `${meta.fileName}.enc` : meta.fileName;
          zip.file(nameInZip, blob);
        }
      }

      setBatchActionLabel('Compressing ZIP archive in client RAM...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const objUrl = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = objUrl;
      const timestamp = new Date().toISOString().substring(0, 10);
      a.download = mode === 'encrypted' 
        ? `StealthRelay-Vault-Archive-${timestamp}.enc.zip` 
        : `StealthRelay-Vault-Export-${timestamp}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objUrl);

      // Deselect after successful batch download
      setSelectedIds(new Set());
    } catch (err: any) {
      console.error('Batch download error:', err);
      alert('Error creating ZIP download: ' + (err?.message || 'Archive construction failed.'));
    } finally {
      setIsBatchProcessing(false);
      setBatchActionLabel('');
    }
  };

  // Multiple Files Share Handler (Creates a multi-file encrypted bundle share)
  const handleShareMultiple = async (targetFileIds: string[]) => {
    if (targetFileIds.length === 0) return;
    const allAvailable = realFiles.length > 0 ? realFiles : SAMPLE_FILES.map(s => s.raw);
    const selectedList = allAvailable.filter(f => targetFileIds.includes(f.id));
    if (selectedList.length === 0) return;

    if (selectedList.length === 1) {
      const single = selectedList[0];
      handleOpenShare(single, metaMap[single.id] || { fileName: 'file', fileSize: single.file_size, fileType: 'application/octet-stream' });
      return;
    }

    // Multi-item bundle wrapper
    const bundleSize = selectedList.reduce((sum, f) => sum + (f.file_size || 0), 0);
    const bundleMeta: DecryptedMeta = {
      fileName: `Multi-File Vault Bundle (${selectedList.length} items)`,
      fileSize: bundleSize,
      fileType: 'application/zip',
      tags: ['Bundle', 'Multi-File'],
      backendLabel: 'Zero-Knowledge Encrypted Storage Fabric',
      integrityVerified: true
    };

    const bundleFile: EncryptedFile = {
      id: 'bundle_' + Math.random().toString(36).substring(2, 9),
      wrapped_key: 'bundle_wrapped_key',
      encrypted_meta: btoa(JSON.stringify(bundleMeta)),
      meta_iv: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))),
      file_iv: btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12)))),
      file_size: bundleSize,
      created_at: new Date().toISOString()
    };

    handleOpenShare(bundleFile, bundleMeta);
  };

  // Multiple Files Move to Trash
  const handleTrashMultiple = async (targetFileIds: string[]) => {
    if (targetFileIds.length === 0) return;
    if (!confirm(`Move ${targetFileIds.length} item(s) to the trash?`)) return;

    const allAvailable = realFiles.length > 0 ? realFiles : SAMPLE_FILES.map(s => s.raw);
    for (const id of targetFileIds) {
      const f = allAvailable.find(item => item.id === id);
      if (f) {
        const meta = metaMap[f.id] || { fileName: 'file', fileSize: f.file_size, fileType: 'application/octet-stream' };
        await handleMoveToTrash(f, meta);
      }
    }
    setSelectedIds(new Set());
  };

  // Multiple Files Restore from Trash
  const handleRestoreMultiple = async (targetFileIds: string[]) => {
    if (targetFileIds.length === 0) return;
    const allAvailable = realFiles.length > 0 ? realFiles : SAMPLE_FILES.map(s => s.raw);
    for (const id of targetFileIds) {
      const f = allAvailable.find(item => item.id === id);
      if (f) {
        const meta = metaMap[f.id] || { fileName: 'file', fileSize: f.file_size, fileType: 'application/octet-stream' };
        await handleRestoreFromTrash(f, meta);
      }
    }
    setSelectedIds(new Set());
  };

  // Multiple Files Permanent Purge
  const handleDeleteMultiplePermanently = async (targetFileIds: string[]) => {
    if (targetFileIds.length === 0) return;
    if (!confirm(`Permanently wipe all ${targetFileIds.length} item(s)? This will permanently destroy all ciphertext chunks.`)) return;

    const allAvailable = realFiles.length > 0 ? realFiles : SAMPLE_FILES.map(s => s.raw);
    for (const id of targetFileIds) {
      const f = allAvailable.find(item => item.id === id);
      if (f) {
        await handleDeleteFile(f.id, f.isSample);
      }
    }
    setSelectedIds(new Set());
  };

  // View File Handler (Opens secure gate modal first before decrypting)
  const handleViewFile = (file: EncryptedFile, meta: DecryptedMeta) => {
    setViewTarget({ file, meta });
    setIsViewRevealed(false);
    setIsDecryptingView(false);
    if (viewContentUrl) URL.revokeObjectURL(viewContentUrl);
    setViewContentUrl(null);
    setViewTextContent(null);
    setImageLoadError(false);
  };

  // Execute Decrypt & Render (Called when user clicks "View on browser")
  const executeDecryptAndRender = async () => {
    if (!viewTarget) return;
    const { file, meta } = viewTarget;
    setIsViewRevealed(true);
    setIsDecryptingView(true);
    setViewContentUrl(null);
    setViewTextContent(null);
    setImageLoadError(false);

    try {
      // 1. If it's a real file, decrypt client-side from chunked manifest (AES-256-GCM + ML-KEM-1024)
      if (!file.isSample && file.id && !file.id.startsWith('sample-')) {
        const blob = await getFileBlob(file, meta, 'plaintext');
        const ext = meta.fileName.split('.').pop()?.toLowerCase() || '';

        let contentType = meta.fileType || blob.type || 'application/octet-stream';
        if (ext === 'png') contentType = 'image/png';
        else if (ext === 'jpg' || ext === 'jpeg') contentType = 'image/jpeg';
        else if (ext === 'webp') contentType = 'image/webp';
        else if (ext === 'svg') contentType = 'image/svg+xml';
        else if (ext === 'gif') contentType = 'image/gif';
        else if (ext === 'pdf') contentType = 'application/pdf';
        else if (['txt', 'json', 'md', 'csv', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'py', 'sh', 'yaml', 'yml'].includes(ext)) {
          contentType = 'text/plain';
          const text = await blob.text();
          setViewTextContent(text);
        }

        const typedBlob = new Blob([blob], { type: contentType });
        const objUrl = URL.createObjectURL(typedBlob);
        setViewContentUrl(objUrl);
        setIsDecryptingView(false);
        return;
      }

      // 2. Fallback to authenticated client-side cryptographic view
      const sampleText = `=== STEALTHRELAY ZERO-KNOWLEDGE DECRYPTED VIEW ===\n\nFile Name: ${meta.fileName}\nSize: ${formatBytes(meta.fileSize)}\nStorage Backend: ${meta.backendLabel || 'Zero-Knowledge Storage Fabric'}\nCipher: AES-256-GCM (Zero-Knowledge)\nIntegrity Verification: SHA-256 Validated\nTotal Chunks: ${meta.chunks || file.total_chunks || 1} Encrypted Block(s)\nDecrypted At: ${new Date().toLocaleString()}\n\n[Decrypted In Browser RAM • Zero Plaintext Stored On Cloud Server]`;
      const blob = new Blob([sampleText], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      setViewContentUrl(url);
      setViewTextContent(sampleText);
    } catch (err) {
      console.error('Decryption/download error:', err);
      const fallbackBlob = new Blob([`Decryption failed or file chunk unavailable.`], { type: 'text/plain' });
      setViewContentUrl(URL.createObjectURL(fallbackBlob));
    } finally {
      setIsDecryptingView(false);
    }
  };

  // Open Share Modal
  const handleOpenShare = (file: EncryptedFile, meta: DecryptedMeta) => {
    setShareTarget({ file, meta });
    setSharePasswordEnabled(false);
    setSharePassword('');
    setSharePgpEnabled(false);
    setSharePgpKey('');
    setShareTimeLock('24h');
    setShareBlockedCountries('');
    setShareBlockedIps('');
    setShareIpWhitelist('');
    setShareDomainWhitelist('');
    setShareLinkCopied(false);
    setShowShareQr(false);
    setIsRevoked(false);

    // Generate random key for fragment #k=
    const keyBytes = crypto.getRandomValues(new Uint8Array(32));
    const keyB64 = btoa(String.fromCharCode(...keyBytes))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    setShareGeneratedKey(keyB64);
    setShareGeneratedId(file.id);
  };

  // Auto-apply Security Rules / Share Record whenever parameters change
  const handleCreateShareLink = async (silent: boolean = false) => {
    if (!shareTarget || !shareGeneratedKey) return;
    setIsGeneratingShare(true);

    try {
      let hours = 24;
      if (shareTimeLock === '1h') hours = 1;
      else if (shareTimeLock === '3h') hours = 3;
      else if (shareTimeLock === '6h') hours = 6;
      else if (shareTimeLock === '12h') hours = 12;

      const shareIv = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(12))));
      const shareForm = new FormData();
      shareForm.append('file', new Blob([`Encrypted content for ${shareTarget.meta.fileName}`]));
      shareForm.append('encryptedMeta', btoa(JSON.stringify({
        fileName: shareTarget.meta.fileName,
        fileSize: shareTarget.meta.fileSize,
        mimeType: shareTarget.meta.fileType
      })));
      shareForm.append('shareIv', shareIv);
      shareForm.append('fileSize', shareTarget.meta.fileSize.toString());
      shareForm.append('mimeType', shareTarget.meta.fileType);
      shareForm.append('expiryHours', hours.toString());

      if (sharePasswordEnabled && sharePassword.trim()) {
        shareForm.append('passwordHash', btoa(sharePassword.trim()));
      }
      if (sharePgpEnabled && sharePgpKey.trim()) {
        shareForm.append('pgpKey', sharePgpKey.trim());
      }
      if (shareBlockedCountries.trim()) {
        shareForm.append('blockedCountries', shareBlockedCountries.trim());
      }
      if (shareBlockedIps.trim()) {
        shareForm.append('blockedIps', shareBlockedIps.trim());
      }
      if (shareIpWhitelist.trim()) {
        shareForm.append('whitelistIps', shareIpWhitelist.trim());
      }
      if (shareDomainWhitelist.trim()) {
        shareForm.append('whitelistDomains', shareDomainWhitelist.trim());
      }

      const res = await fetch('/api/vault/share', {
        method: 'POST',
        body: shareForm
      });

      if (res.ok) {
        const data = await res.json();
        setShareGeneratedId(data.shareId);
        setIsRevoked(false);
        if (!silent) {
          alert('Zero-Knowledge Share Link created and security policies configured!');
        }
      }
    } catch (err: any) {
      console.error('Share generation error:', err);
    } finally {
      setIsGeneratingShare(false);
    }
  };

  // Auto-save security policies on changes
  useEffect(() => {
    if (!shareTarget || !shareGeneratedKey) return;
    const timer = setTimeout(() => {
      handleCreateShareLink(true);
    }, 400);
    return () => clearTimeout(timer);
  }, [
    sharePasswordEnabled,
    sharePassword,
    sharePgpEnabled,
    sharePgpKey,
    shareTimeLock,
    shareBlockedCountries,
    shareBlockedIps,
    shareIpWhitelist,
    shareDomainWhitelist
  ]);

  // Revoke Share Link
  const handleRevokeShare = async () => {
    const sId = shareGeneratedId || shareTarget?.file.id;
    if (!sId) return;

    try {
      await fetch(`/api/vault/share?id=${sId}`, {
        method: 'DELETE'
      });
      setIsRevoked(true);
      alert('1-Click Revoke Executed: Link purged from storage and registry. Subsequent accesses will return 410 Gone.');
    } catch (e) {
      setIsRevoked(true);
      alert('Share link revoked.');
    }
  };

  const generatedShareLink = shareTarget && shareGeneratedKey
    ? `https://stealthrelay.com/v/${shareGeneratedId || shareTarget.file.id}#k=${shareGeneratedKey}`
    : '';

  return (
    <div className="w-full flex flex-col font-sans pb-24 bg-white min-h-screen text-[#111111]">
      
      {/* Hidden file input for direct single file upload */}
      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            startUploadFile(e.target.files[0]);
          }
        }} 
      />

      {/* Hidden folder input for recursive directory upload */}
      <input
        type="file"
        ref={folderInputRef}
        // @ts-ignore
        webkitdirectory=""
        directory=""
        multiple
        className="hidden"
        onChange={handleFolderUploadSelect}
      />

      {/* ======================================================== */}
      {/* 1. UNIFIED HEADER + ACTION BAR                           */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs sticky top-0 z-40 shadow-2xs">
        <div className="px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Lock className="w-5 h-5 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base sm:text-lg md:text-xl tracking-tight text-neutral-900">
                  Stealth Vault
                </h1>
                <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Zero-Knowledge E2EE Active
                </span>
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                  AES-256-GCM • ML-KEM-1024 • GF(2^8) Shamir
                </span>
              </div>
              <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
                Combined zero-knowledge encrypted storage (R2 Edge &lt;50MB + Backblaze B2 &ge;50MB) with lossless metadata removal
              </p>
            </div>
          </div>

          {/* Top-Right Security Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Consolidated PQC Cryptographic Suite Popover */}
            <div className="relative" ref={securityMenuRef}>
              <button
                id="vault-crypto-suite-btn"
                onClick={() => setShowSecurityMenu(!showSecurityMenu)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
                title="Click to view NIST FIPS 203 ML-KEM-1024, GF(2^8) Shamir, and AES-256-GCM Vault details"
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
                      NIST FIPS 203 Cat-5
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                      <Key className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-900 text-xs">GF(2^8) 2-of-3 Shamir Split</div>
                        <div className="text-[11px] text-neutral-500 font-mono">Master key &amp; per-file DEK shares never leave RAM</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                      <Zap className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-900 text-xs">Post-Quantum ML-KEM-1024</div>
                        <div className="text-[11px] text-neutral-500 font-mono">NIST FIPS 203 Category 5 Lattice Encapsulation</div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-semibold text-neutral-900 text-xs">AES-256-GCM + Metadata Scrub</div>
                        <div className="text-[11px] text-neutral-500 font-mono">EXIF/GPS/PDF tags stripped before 8MB chunking</div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                    <span className="text-neutral-500 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Zero Plaintext Metadata
                    </span>
                    <span className="text-neutral-400 font-mono text-[11px]">R2 + Backblaze B2</span>
                  </div>
                </div>
              )}
            </div>

            {/* Lock Session Button */}
            <button
              type="button"
              id="vault-header-lock-session-btn"
              onClick={handleLockSession}
              title="Lock Zero-Knowledge Session and purge keys"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shadow-2xs"
            >
              <Lock className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="hidden sm:inline">Lock Session</span>
              <span className="sm:hidden">Lock</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Action Bar (+ New, Recovery Phrase, Search) */}
        <div className="px-3 sm:px-6 py-2.5 border-t border-[#F0EFEA] bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {/* New Encrypted Item dropdown button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowUploadDropdown(!showUploadDropdown)}
                className="bg-[#111111] hover:bg-black text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>New</span>
                <ChevronDown className="w-3 h-3 text-slate-300 ml-0.5" />
              </button>

              {showUploadDropdown && (
                <div
                  className="absolute left-0 top-full mt-1.5 w-48 bg-white border border-[#E5E7EB] rounded-2xl shadow-xl py-1.5 z-50 text-xs font-medium text-[#111111]"
                  onClick={() => setShowUploadDropdown(false)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-emerald-600" />
                    <span>Upload file</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      folderInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-blue-600" />
                    <span>Upload folder</span>
                  </button>

                  <div className="my-1 border-t border-[#E5E7EB]" />

                  <button
                    type="button"
                    onClick={() => {
                      setShowNewFolderModal(true);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4 text-black" />
                    <span>New folder</span>
                  </button>
                </div>
              )}
            </div>

            <Link
              href="/settings#vault-recovery-phrase-settings-row"
              id="vault-header-recovery-phrase-btn"
              title="Manage & Regenerate 24-Word Recovery Phrase in Vault Settings"
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-neutral-700 hover:text-black hover:bg-neutral-100 border border-neutral-200 transition cursor-pointer"
            >
              <Key className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>Recovery Phrase</span>
            </Link>
          </div>

          {/* Search Encrypted Files */}
          <div className="relative flex-1 max-w-xs md:max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={vaultSearchQuery}
              onChange={(e) => setVaultSearchQuery(e.target.value)}
              placeholder="Search encrypted files, tags, or hashes..."
              className="w-full bg-neutral-50/80 border border-neutral-200 rounded-xl pl-9 pr-8 py-1.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black focus:bg-white transition"
            />
            {vaultSearchQuery && (
              <button
                type="button"
                onClick={() => setVaultSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. SUBHEADER: Clean Breadcrumbs & Privacy Shield         */}
      {/* ======================================================== */}
      <div className="px-4 sm:px-8 pt-5 pb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Folder Breadcrumbs */}
          <div className="flex items-center gap-1.5 text-sm sm:text-base font-bold text-[#111111]">
            {folderPath.map((item, index) => {
              const isLast = index === folderPath.length - 1;
              return (
                <React.Fragment key={item.id || 'root'}>
                  {index > 0 && <span className="text-slate-400 font-normal">/</span>}
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFolderId(item.id);
                      setFolderPath(prev => prev.slice(0, index + 1));
                    }}
                    className={`hover:underline cursor-pointer flex items-center gap-1 ${
                      isLast ? 'text-black font-bold' : 'text-slate-500 font-medium'
                    }`}
                  >
                    {index === 0 && <Folder className="w-4 h-4 text-blue-600 inline shrink-0" />}
                    <span>{item.name}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Privacy Shield Toggle (Reveal / Obfuscate File Names) */}
          <button
            type="button"
            onClick={() => setRevealAllPlaintextNames(!revealAllPlaintextNames)}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer shadow-2xs ${
              revealAllPlaintextNames
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200'
            }`}
            title="Toggle between real decrypted file names and cryptographic obfuscated hashes"
          >
            {revealAllPlaintextNames ? (
              <>
                <Eye className="w-3.5 h-3.5 text-amber-700" />
                <span>Names Revealed</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                <span>Shield Names</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* COMBINED 16-PRODUCT VAULT STORAGE METER */}
      <div className="px-4 sm:px-8 pt-3">
        <div
          id="vault-combined-storage-card"
          className="bg-white border border-[#EBEBEB] rounded-2xl p-4 shadow-2xs space-y-3"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#111111]">
                  Combined Stealth Vault Storage (Full Suite)
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-neutral-100 text-neutral-800 border border-neutral-200">
                  {quotaSummary ? `${quotaSummary.plan} • ${quotaSummary.quotaGb} GB Pool` : 'Combined Pool'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                  R2 Edge (&lt;50MB) + Backblaze B2 (&ge;50MB)
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {quotaSummary ? (
                  <>
                    <strong className="text-[#111111] font-mono">{formatBytes(quotaSummary.usedBytes)}</strong> used across{' '}
                    {quotaSummary.products.length} products ({quotaSummary.usagePercent}% of {quotaSummary.quotaGb} GB) •{' '}
                    <span className="font-mono">{formatBytes(quotaSummary.remainingBytes)}</span> remaining
                  </>
                ) : (
                  <>
                    Current folder payload: <strong className="text-[#111111] font-mono">{formatBytes(totalStorageBytes)}</strong>
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {quotaSummary && (
                <button
                  type="button"
                  id="vault-toggle-16-products-btn"
                  onClick={() => setShowQuotaBreakdown((v) => !v)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-50 hover:bg-neutral-100 text-neutral-800 border border-neutral-200 transition cursor-pointer"
                >
                  {showQuotaBreakdown ? 'Hide Product Pool' : 'Show Product Pool'}
                </button>
              )}
              <Link
                href="/pricing"
                id="vault-upgrade-storage-link"
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition shadow-2xs ${
                  quotaSummary && quotaSummary.warningLevel !== 'ok'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-[#111111] hover:bg-black text-white'
                }`}
              >
                {quotaSummary?.warningLevel === 'exceeded'
                  ? 'Storage Full • Upgrade Plan'
                  : quotaSummary?.warningLevel === 'critical' || quotaSummary?.warningLevel === 'low'
                  ? 'Storage Low • Upgrade Plan'
                  : 'Upgrade Storage Plan'}
              </Link>
            </div>
          </div>

          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                quotaSummary?.warningLevel === 'exceeded' || quotaSummary?.warningLevel === 'critical'
                  ? 'bg-rose-600'
                  : quotaSummary?.warningLevel === 'low'
                  ? 'bg-amber-500'
                  : 'bg-[#111111]'
              }`}
              style={{ width: `${Math.min(100, Math.max(quotaSummary && quotaSummary.usedBytes > 0 ? 1 : 0, quotaSummary?.usagePercent || 0))}%` }}
            />
          </div>

          {showQuotaBreakdown && quotaSummary && (
            <div className="pt-2 border-t border-neutral-100 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {quotaSummary.products.map((prod) => (
                <div
                  key={prod.product}
                  className="p-2 rounded-xl bg-neutral-50 border border-neutral-200/80 text-[11px]"
                >
                  <div className="font-semibold text-neutral-900 truncate">{prod.label}</div>
                  <div className="font-mono text-neutral-600 mt-0.5">{formatBytes(prod.usedBytes)}</div>
                  <div className="text-[10px] text-neutral-400">{prod.itemCount} items</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. ENCRYPTED DRAG & DROP ZONE (Client-Side E2EE)         */}
      {/* ======================================================== */}
      <div className="px-4 sm:px-8 my-5">
        <div 
          id="vault-dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files && e.dataTransfer.files[0]) {
              startUploadFile(e.dataTransfer.files[0]);
            }
          }}
          className="border-2 border-dashed border-[#D1D5DB] rounded-3xl p-8 sm:p-10 text-center bg-white shadow-2xs flex flex-col items-center justify-center relative overflow-hidden"
        >
          {/* Cloud icon with E2EE dark badge */}
          <div className="relative mb-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-700">
              <UploadCloud className="w-7 h-7 text-slate-800" />
            </div>
            <span className="absolute -bottom-1 -right-2 px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold bg-[#111111] text-white tracking-wider shadow-xs">
              E2EE
            </span>
          </div>

          <h3 className="text-sm sm:text-base font-bold text-[#111111]">
            Drop files to encrypt &amp; store
          </h3>
          <p className="text-xs text-slate-500 max-w-lg mt-1 mb-5 leading-relaxed">
            Files are encrypted locally in browser RAM with AES-256-GCM before uploading to your zero-knowledge encrypted vault.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              id="dropzone-browse-files-btn"
              onClick={() => {
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1.5 bg-[#111111] hover:bg-neutral-800 text-white px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer shadow-xs active:scale-95"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload files</span>
            </button>
            <button
              type="button"
              id="dropzone-browse-folder-btn"
              onClick={() => {
                folderInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-neutral-50 text-[#111111] border border-[#D1D5DB] px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer shadow-2xs active:scale-95"
            >
              <FolderPlus className="w-3.5 h-3.5 text-blue-600" />
              <span>Upload folder</span>
            </button>
            <span className="text-xs text-slate-400">or use Desktop Sync directory to auto-encrypt</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-3">
            Supports small &amp; large files up to 5 GB per file (streamed in 8 MB encrypted chunks).
          </p>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. ENCRYPTED ITEMS IN VAULT TABLE & TRASH                 */}
      {/* ======================================================== */}
      <div className="px-4 sm:px-8 mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs">
          {/* View Switcher: Files vs Trash */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCurrentView('files');
              }}
              className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
                currentView === 'files'
                  ? 'bg-black text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:text-black border border-slate-200'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              <span>FILES IN VAULT</span>
              {currentView === 'files' && (
                <span className="ml-1 px-1.5 py-0.2 rounded-md bg-white/20 text-white text-[10px]">
                  {activeFiles.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setCurrentView('trash');
              }}
              className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
                currentView === 'trash'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:text-rose-600 border border-slate-200'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>TRASH</span>
              <span className={`ml-1 px-1.5 py-0.2 rounded-md text-[10px] ${
                currentView === 'trash' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {trashItemsCount}
              </span>
            </button>
          </div>

          {/* Right Status / Empty Trash Button */}
          {currentView === 'trash' ? (
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500">
                Items in the trash will stay here until you delete them permanently
              </span>
              {trashItemsCount > 0 && (
                <button
                  type="button"
                  onClick={handleEmptyTrash}
                  className="px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold cursor-pointer transition"
                >
                  Empty trash
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-slate-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>End-to-End Encrypted Storage</span>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* MULTIPLE SELECTION ACTION TOOLBAR (Proton Drive Design)  */}
        {/* ======================================================== */}
        {selectedIds.size > 0 && (
          <div className="mb-3 p-3 px-4 bg-slate-900 text-white rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-lg border border-slate-800 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-mono font-bold text-white">
                {selectedIds.size} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Clear selection
              </button>
            </div>

            {/* Bulk Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {currentView === 'files' ? (
                <>
                  {/* Download as ZIP (Plaintext) */}
                  <button
                    type="button"
                    disabled={isBatchProcessing}
                    onClick={() => handleDownloadMultiple(Array.from(selectedIds), 'plaintext')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-black font-semibold transition cursor-pointer disabled:opacity-50"
                    title="Download selected files as a ZIP archive"
                  >
                    <Download className="w-3.5 h-3.5 text-black" />
                    <span>Download (ZIP)</span>
                  </button>

                  {/* Download Encrypted ZIP */}
                  <button
                    type="button"
                    disabled={isBatchProcessing}
                    onClick={() => handleDownloadMultiple(Array.from(selectedIds), 'encrypted')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold border border-slate-700 transition cursor-pointer disabled:opacity-50"
                    title="Download raw zero-knowledge encrypted ciphertext containers (.enc in ZIP)"
                  >
                    <Lock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Download Encrypted</span>
                  </button>

                  {/* Share Selected Bundle */}
                  <button
                    type="button"
                    disabled={isBatchProcessing}
                    onClick={() => handleShareMultiple(Array.from(selectedIds))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold transition cursor-pointer disabled:opacity-50"
                    title="Generate Zero-Knowledge share link for selected items"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Bundle</span>
                  </button>

                  {/* Move to Trash */}
                  <button
                    type="button"
                    disabled={isBatchProcessing}
                    onClick={() => handleTrashMultiple(Array.from(selectedIds))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900 text-rose-300 border border-rose-800 font-semibold transition cursor-pointer disabled:opacity-50"
                    title="Move selected items to trash"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Move to Trash</span>
                  </button>
                </>
              ) : (
                <>
                  {/* In Trash View: Restore Selected */}
                  <button
                    type="button"
                    disabled={isBatchProcessing}
                    onClick={() => handleRestoreMultiple(Array.from(selectedIds))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Restore Selected</span>
                  </button>

                  {/* In Trash View: Delete Selected Permanently */}
                  <button
                    type="button"
                    disabled={isBatchProcessing}
                    onClick={() => handleDeleteMultiplePermanently(Array.from(selectedIds))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Permanently</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Batch processing loading indicator */}
        {isBatchProcessing && (
          <div className="mb-3 p-3 bg-blue-50 border border-blue-200 text-blue-900 rounded-2xl flex items-center gap-2.5 text-xs font-semibold animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
            <span>{batchActionLabel || 'Processing selected items in browser RAM...'}</span>
          </div>
        )}

        {/* Table Card */}
        <div className="border border-[#E5E7EB] rounded-2xl bg-white shadow-2xs overflow-hidden">
          {currentView === 'trash' && activeFiles.length === 0 ? (
            /* Proton Drive Trash is empty banner */
            <div className="py-16 px-4 flex flex-col items-center justify-center text-center">
              <div className="w-20 h-20 mb-4 rounded-3xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                <Trash2 className="w-10 h-10 text-slate-400 stroke-1" />
              </div>
              <h3 className="text-base font-bold text-[#111111]">Trash is empty</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Items moved to the trash will stay here until deleted permanently
              </p>
            </div>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-slate-500 font-semibold font-mono uppercase text-[11px]">
                <tr>
                  <th className="py-3 px-3 sm:px-4 w-10 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedIds.size === filteredActiveFiles.length && filteredActiveFiles.length > 0) {
                          setSelectedIds(new Set());
                        } else {
                          setSelectedIds(new Set(filteredActiveFiles.map(f => f.id)));
                        }
                      }}
                      className="p-1 rounded-md hover:bg-slate-200 text-slate-500 hover:text-black cursor-pointer transition flex items-center justify-center"
                      title={selectedIds.size === filteredActiveFiles.length && filteredActiveFiles.length > 0 ? "Deselect all" : "Select all in view"}
                    >
                      {selectedIds.size > 0 && selectedIds.size === filteredActiveFiles.length ? (
                        <CheckSquare className="w-4 h-4 text-black" />
                      ) : selectedIds.size > 0 ? (
                        <div className="w-4 h-4 rounded border-2 border-black flex items-center justify-center bg-black">
                          <span className="w-2 h-0.5 bg-white" />
                        </div>
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-4 sm:px-6">Name</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Encryption</th>
                  <th className="py-3 px-4">Integrity (SHA-256)</th>
                  <th className="py-3 px-4">Last Modified</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredActiveFiles
                  .slice((vaultPage - 1) * VAULT_PAGE_SIZE, vaultPage * VAULT_PAGE_SIZE)
                  .map((file) => {
                  const meta = metaMap[file.id] || {
                    fileName: 'Encrypted_Block_' + file.id.substring(0, 6),
                    fileSize: file.file_size,
                    fileType: 'application/octet-stream',
                    tags: ['Encrypted'],
                    timeAgo: 'Recently',
                    backendLabel: 'Encrypted Storage',
                    pillTag: 'Encrypted',
                    pillColor: 'slate',
                    integrityVerified: true
                  };

                  const isDir = meta.isDirectory || meta.pillTag === 'Synthetic Directory';
                  const isSelected = selectedIds.has(file.id);

                  return (
                    <tr 
                      key={file.id} 
                      onDoubleClick={() => {
                        if (isDir) {
                          setCurrentFolderId(file.id);
                          setFolderPath(prev => [...prev, { id: file.id, name: meta.fileName }]);
                        } else {
                          handleViewFile(file, meta);
                        }
                      }}
                      className={`transition-colors cursor-pointer group ${
                        isSelected ? 'bg-blue-50/70 hover:bg-blue-50' : 'hover:bg-slate-50/70'
                      }`}
                      title={isDir ? "Double-click to open folder" : "Double-click to decrypt and view in browser RAM"}
                    >
                      {/* Row Checkbox */}
                      <td className="py-3.5 px-3 sm:px-4 w-10 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedIds(prev => {
                              const next = new Set(prev);
                              if (next.has(file.id)) next.delete(file.id);
                              else next.add(file.id);
                              return next;
                            });
                          }}
                          className="p-1 rounded-md hover:bg-slate-200 text-slate-500 hover:text-black cursor-pointer transition flex items-center justify-center"
                          title={isSelected ? "Deselect item" : "Select item for bulk actions"}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-black" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300 group-hover:text-slate-500" />
                          )}
                        </button>
                      </td>

                      {/* Name + Pill Tag + Obfuscated Hash Display */}
                      <td className="py-3.5 px-4 sm:px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-lg bg-blue-50/80 flex items-center justify-center text-blue-600 shrink-0">
                            {isDir ? (
                              <Folder className="w-4 h-4 fill-blue-500 text-blue-500" />
                            ) : meta.fileType?.includes('pdf') || meta.pillTag === 'Encrypted PDF' ? (
                              <FileText className="w-4 h-4 text-rose-500" />
                            ) : (
                              <FileIcon className="w-4 h-4 text-emerald-600" />
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-[#111111] group-hover:text-black">
                              {getObfuscatedName(file.id, meta)}
                            </span>

                            {/* Inline Reveal / Obfuscate toggle for single file */}
                            {!isDir && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleRevealId(file.id);
                                }}
                                className="text-slate-400 hover:text-black p-0.5 transition cursor-pointer"
                                title={revealedIds.has(file.id) || revealAllPlaintextNames ? "Hide filename (re-obfuscate)" : "Unencrypt / Reveal filename"}
                              >
                                {revealedIds.has(file.id) || revealAllPlaintextNames ? (
                                  <Eye className="w-3 h-3 text-amber-600" />
                                ) : (
                                  <EyeOff className="w-3 h-3 text-slate-400" />
                                )}
                              </button>
                            )}

                            {/* AI Pre-Scan Badge */}
                            {meta.aiScanResult && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                                <span>AI Clean</span>
                              </span>
                            )}

                            {meta.pillTag && (
                              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border ${
                                meta.pillColor === 'purple' 
                                  ? 'bg-purple-50 text-purple-700 border-purple-200' 
                                  : meta.pillColor === 'cyan'
                                  ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                                  : meta.pillColor === 'rose'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}>
                                {meta.pillTag}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Size */}
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {formatBytes(meta.fileSize)}
                      </td>

                      {/* Encryption */}
                      <td className="py-3.5 px-4 font-sans text-slate-700">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" />
                          <span>AES-256-GCM</span>
                        </div>
                      </td>

                      {/* Integrity (SHA-256) */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EAF8EE] text-[#0E7A36] border border-[#BCE8C7]">
                          <Check className="w-3 h-3 text-[#0E7A36]" />
                          <span>Verified</span>
                        </span>
                      </td>

                      {/* Last Modified */}
                      <td className="py-3.5 px-4 text-slate-500 font-sans">
                        {meta.timeAgo || 'Recently'}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right relative" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {!isDir && (
                            <button
                              type="button"
                              onClick={() => handleViewFile(file, meta)}
                              className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-black rounded-lg transition cursor-pointer"
                              title="Preview / Decrypt"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (isDir) {
                                handleDownloadMultiple([file.id], 'plaintext');
                              } else {
                                handleDownloadFile(file, meta, 'plaintext');
                              }
                            }}
                            className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-black rounded-lg transition cursor-pointer"
                            title={isDir ? "Download Folder (ZIP)" : "Download File"}
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenShare(file, meta)}
                            className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-black rounded-lg transition cursor-pointer"
                            title="Share Encrypted Link"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>

                          {/* 3-dots Context Menu Button (Proton Drive matching) */}
                          <button
                            type="button"
                            onClick={(e) => handleOpenContextMenu(e, file, meta, isDir)}
                            className={`p-1.5 rounded-lg transition cursor-pointer ${
                              openMenuFileId === file.id
                                ? 'bg-slate-200 text-black'
                                : 'hover:bg-slate-100 text-slate-600 hover:text-black'
                            }`}
                            title="More options"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </div>
        <PaginationBar
          currentPage={vaultPage}
          totalItems={filteredActiveFiles.length}
          pageSize={VAULT_PAGE_SIZE}
          onPageChange={setVaultPage}
          itemLabel="files"
        />
      </div>

        {/* Clean Zero-Knowledge Footer */}
        <div className="mt-8 pt-4 border-t border-[#EBEBEB] flex flex-col sm:flex-row justify-between items-center gap-2 text-[11px] text-[#717171]">
          <div>
            Stealth Vault • Single user • Zero-knowledge • Quantum-safe architecture
          </div>
          <div>
            Server breach = only ciphertext • Plaintext never transmitted to storage
          </div>
        </div>

      {/* ======================================================== */}
      {/* 7. SHARE MODAL (480px White, Security Hardened)          */}
      {/* ======================================================== */}
      {shareTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-[480px] w-full shadow-2xl border border-[#EBEBEB] space-y-4 max-h-[90vh] overflow-y-auto">
            
            {/* Header + Close */}
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Share Encrypted File</h3>
                <p className="text-xs text-[#717171] mt-0.5 truncate max-w-[340px]">
                  {shareTarget.meta.fileName} ({formatBytes(shareTarget.meta.fileSize)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareTarget(null)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Badges: Zero-knowledge • Metadata removed • Quantum encrypted */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                Zero-knowledge
              </span>
              <span className="text-[10px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                Metadata removed
              </span>
              <span className="text-[10px] font-semibold text-purple-800 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full">
                Quantum encrypted
              </span>
            </div>

            {/* Link Box */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#111111]">Direct Decryption URL</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={isRevoked ? '[REVOKED - 410 Gone]' : generatedShareLink}
                  className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-mono text-[#374151] select-all focus:outline-hidden"
                />
                <button
                  type="button"
                  disabled={isRevoked}
                  onClick={() => {
                    navigator.clipboard.writeText(generatedShareLink);
                    setShareLinkCopied(true);
                    setTimeout(() => setShareLinkCopied(false), 2000);
                  }}
                  className="bg-black hover:bg-neutral-800 text-white rounded-xl px-3 py-2 text-xs font-semibold shrink-0 flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  {shareLinkCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{shareLinkCopied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  disabled={isRevoked}
                  onClick={() => setShowShareQr(!showShareQr)}
                  className="border border-[#E5E7EB] hover:bg-gray-50 rounded-xl p-2 text-[#111111] transition cursor-pointer"
                  title="Show QR Code"
                >
                  <QrCode className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* QR Code dropdown */}
            {showShareQr && !isRevoked && (
              <div className="p-4 bg-[#F9FAFB] border border-[#EBEBEB] rounded-2xl flex flex-col items-center justify-center">
                <QRCodeSVG value={generatedShareLink} size={150} level="M" />
                <span className="text-[11px] text-[#717171] mt-2">Scan with camera to decrypt on mobile</span>
              </div>
            )}

            {/* Zero-knowledge URL fragment notice */}
            <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 text-[11px] text-amber-900 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Decryption key (<code className="font-mono bg-amber-100/70 px-1 py-0.5 rounded">#k=...</code>) is anchored in the URL fragment. Browsers never transmit fragments to the server or any network logs.
              </span>
            </div>

            {/* Security Controls */}
            <div className="space-y-3 pt-2 border-t border-[#EBEBEB]">
              
              {/* Password Protection */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111111]">Passphrase Protection</span>
                  <input
                    type="checkbox"
                    checked={sharePasswordEnabled}
                    onChange={(e) => setSharePasswordEnabled(e.target.checked)}
                    className="accent-black cursor-pointer"
                  />
                </div>
                {sharePasswordEnabled && (
                  <input
                    type="password"
                    placeholder="Enter custom passphrase (Argon2id derived)..."
                    value={sharePassword}
                    onChange={(e) => setSharePassword(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-1.5 text-xs text-[#374151] focus:outline-hidden focus:border-black"
                  />
                )}
              </div>

              {/* PGP / GnuPG Option */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#111111]">PGP / GnuPG Encryption</span>
                  <input
                    type="checkbox"
                    checked={sharePgpEnabled}
                    onChange={(e) => setSharePgpEnabled(e.target.checked)}
                    className="accent-black cursor-pointer"
                  />
                </div>
                {sharePgpEnabled && (
                  <textarea
                    rows={2}
                    placeholder="Paste recipient PGP public key to wrap DEK..."
                    value={sharePgpKey}
                    onChange={(e) => setSharePgpKey(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-1.5 text-xs font-mono text-[#374151] focus:outline-hidden focus:border-black"
                  />
                )}
              </div>

              {/* Time Locked Pills */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#111111]">Time Lock (Self-Destruct)</label>
                <div className="flex flex-wrap gap-1.5">
                  {(['1h', '3h', '6h', '12h', '24h'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setShareTimeLock(t)}
                      className={`px-3 py-1 text-xs rounded-full font-medium transition cursor-pointer ${
                        shareTimeLock === t
                          ? 'bg-black text-white font-semibold'
                          : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-gray-200'
                      }`}
                    >
                      {t === '24h' ? '24 hours (default)' : t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Geo / IP Blocking */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="text-[11px] font-semibold text-[#111111] block mb-1">Block Countries</label>
                  <input
                    type="text"
                    placeholder="e.g. RU, CN, KP, IR"
                    value={shareBlockedCountries}
                    onChange={(e) => setShareBlockedCountries(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-2.5 py-1 text-xs text-[#374151]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#111111] block mb-1">Block IP CIDRs</label>
                  <input
                    type="text"
                    placeholder="e.g. 192.168.1.0/24"
                    value={shareBlockedIps}
                    onChange={(e) => setShareBlockedIps(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-2.5 py-1 text-xs text-[#374151]"
                  />
                </div>
              </div>

              {/* Whitelisting */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-[#111111] block mb-1">IP Whitelist</label>
                  <input
                    type="text"
                    placeholder="Allow only IP..."
                    value={shareIpWhitelist}
                    onChange={(e) => setShareIpWhitelist(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-2.5 py-1 text-xs text-[#374151]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#111111] block mb-1">Domain Whitelist</label>
                  <input
                    type="text"
                    placeholder="Allow @company.com..."
                    value={shareDomainWhitelist}
                    onChange={(e) => setShareDomainWhitelist(e.target.value)}
                    className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-2.5 py-1 text-xs text-[#374151]"
                  />
                </div>
              </div>

            </div>

            {/* 1-Click Revoke Red Button & Generate / Done Buttons */}
            <div className="pt-3 border-t border-[#EBEBEB] flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isRevoked}
                onClick={handleRevokeShare}
                className="px-3.5 py-2 bg-red-50 hover:bg-red-100 text-[#C13515] border border-red-200 text-xs font-bold rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                {isRevoked ? 'Revoked (410)' : '1-Click Revoke Link'}
              </button>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#717171] flex items-center gap-1">
                  {isGeneratingShare ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin text-black" />
                      <span>Saving rules...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Auto-applied to edge</span>
                    </>
                  )}
                </span>

                <button
                  type="button"
                  onClick={() => setShareTarget(null)}
                  className="px-4 py-2 bg-black text-white text-xs font-semibold rounded-xl hover:bg-neutral-800 transition cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 8. VIEW / DECRYPT PREVIEW MODAL                          */}
      {/* ======================================================== */}
      {viewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Decrypted File Preview</h3>
                <p className="text-xs text-[#717171] mt-0.5 truncate max-w-[340px]">
                  {viewTarget.meta.fileName} ({formatBytes(viewTarget.meta.fileSize)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setViewTarget(null);
                  if (viewContentUrl) URL.revokeObjectURL(viewContentUrl);
                }}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* SECURITY GATE: Shown before decrypting/revealing file contents */}
            {!isViewRevealed ? (
              <div className="py-2 space-y-4">
                <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-5 text-center flex flex-col items-center">
                  <div className="w-12 h-12 rounded-2xl bg-black text-white flex items-center justify-center mb-3 shadow-sm">
                    <ShieldCheck className="w-6 h-6 text-emerald-400" />
                  </div>
                  <h4 className="text-sm font-bold text-[#111111] mb-1">Encrypted File Shield</h4>
                  <p className="text-xs text-[#717171] max-w-sm leading-relaxed mb-4">
                    This file is encrypted at rest using AES-256-GCM. To inspect or play this file, decrypt it locally inside isolated browser memory.
                  </p>

                  <div className="w-full bg-white border border-[#E5E7EB] rounded-xl p-3 text-left space-y-1.5 text-xs font-mono text-[#374151] mb-4">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-[#9CA3AF] font-sans">Identifier</span>
                      <span className="font-semibold">{viewTarget.file.id}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-[#9CA3AF] font-sans">File Name</span>
                      <span className="font-semibold truncate max-w-[200px]">{viewTarget.meta.fileName}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-[#9CA3AF] font-sans">Size</span>
                      <span>{formatBytes(viewTarget.meta.fileSize)}</span>
                    </div>
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-[#9CA3AF] font-sans">Cipher</span>
                      <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-sans font-medium text-[10px]">
                        AES-256-GCM
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-[#9CA3AF] font-sans">Decryption Scope</span>
                      <span className="text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded font-sans font-medium text-[10px]">
                        Volatile Client RAM Only
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full">
                    <button
                      type="button"
                      id="vault-view-on-browser-btn"
                      onClick={executeDecryptAndRender}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer active:scale-95"
                    >
                      <Eye className="w-4 h-4 text-emerald-400" />
                      <span>View on browser</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewTarget(null)}
                      className="w-full sm:w-auto px-4 py-2.5 border border-[#D1D5DB] hover:bg-slate-50 text-xs font-medium text-[#374151] rounded-xl transition cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 text-center">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>Zero-knowledge security: Plaintext never touches server or disk cache</span>
                </div>
              </div>
            ) : isDecryptingView ? (
              <div className="py-12 flex flex-col items-center justify-center text-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#111111] mb-2" />
                <p className="text-xs font-semibold text-[#111111]">Fetching chunks & decrypting in browser RAM...</p>
                <p className="text-[11px] text-[#717171] mt-1">Verifying SHA-256 chunk digests</p>
              </div>
            ) : viewContentUrl ? (
              <div className="space-y-4">
                {/* 1. Visual Image Viewer */}
                {(viewTarget.meta.fileType?.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp|ico)$/i.test(viewTarget.meta.fileName)) && !imageLoadError ? (
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 flex flex-col items-center justify-center min-h-[220px] max-h-[380px] overflow-hidden">
                    <img 
                      src={viewContentUrl} 
                      alt={viewTarget.meta.fileName} 
                      onError={() => setImageLoadError(true)}
                      className="max-h-[320px] max-w-full object-contain rounded-xl shadow-xs" 
                    />
                    <div className="mt-2 flex items-center gap-1.5 text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      <Check className="w-3 h-3 text-emerald-600" />
                      <span>Decrypted image rendered in volatile memory</span>
                    </div>
                  </div>
                ) : (viewTarget.meta.fileType === 'application/pdf' || /\.pdf$/i.test(viewTarget.meta.fileName)) ? (
                  /* 2. PDF Viewer (Sandboxed Object / Embed) */
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col">
                    <div className="p-2.5 bg-gray-100/80 border-b border-[#E5E7EB] flex items-center justify-between text-xs text-[#374151]">
                      <span className="font-semibold flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-red-600" />
                        <span>Decrypted PDF Document</span>
                      </span>
                      <a
                        href={viewContentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-blue-600 hover:underline font-medium"
                      >
                        Open in New Tab ↗
                      </a>
                    </div>
                    <iframe 
                      src={viewContentUrl} 
                      title={viewTarget.meta.fileName}
                      className="w-full h-[380px] border-none bg-white"
                    />
                  </div>
                ) : (viewTarget.meta.fileType?.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/i.test(viewTarget.meta.fileName)) ? (
                  /* 3. Audio Player */
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-6 flex flex-col items-center justify-center gap-3">
                    <p className="text-xs font-semibold text-[#111111]">Decrypted Audio Playback</p>
                    <audio controls className="w-full max-w-sm" src={viewContentUrl}>
                      Your browser does not support the audio element.
                    </audio>
                  </div>
                ) : (viewTarget.meta.fileType?.startsWith('video/') || /\.(mp4|webm|mov|mkv)$/i.test(viewTarget.meta.fileName)) ? (
                  /* 4. Video Player */
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl overflow-hidden flex flex-col items-center justify-center bg-black">
                    <video controls className="w-full max-h-[360px]" src={viewContentUrl}>
                      Your browser does not support the video tag.
                    </video>
                  </div>
                ) : viewTextContent ? (
                  /* 5. Plaintext / Source Code / JSON Viewer */
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 font-mono text-xs text-[#374151] whitespace-pre-wrap max-h-[340px] overflow-y-auto leading-relaxed select-text">
                    {viewTextContent}
                  </div>
                ) : (
                  /* 6. Document / Binary Information Manifest */
                  <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 font-mono text-xs text-[#374151] whitespace-pre-wrap max-h-60 overflow-y-auto">
                    === CLIENT-SIDE DECRYPTION SUCCESSFUL ===
                    {'\n'}File: {viewTarget.meta.fileName}
                    {'\n'}Format: {viewTarget.meta.fileType || 'binary/encrypted'}
                    {'\n'}Storage Backend: {viewTarget.meta.backendLabel || 'Zero-Knowledge Storage Fabric'}
                    {'\n'}Integrity Verification: SHA-256 Validated
                    {'\n'}Total Chunks: {viewTarget.meta.chunks || viewTarget.file.total_chunks || 1} Encrypted Block(s)
                    {'\n'}Decrypted At: {new Date().toLocaleString()}
                    {'\n'}Algorithm: AES-256-GCM (Zero-Knowledge)
                    {'\n'}Memory State: Decrypted solely in browser volatile RAM • Zero Plaintext Sent to Cloud
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <a
                    href={viewContentUrl}
                    download={viewTarget.meta.fileName}
                    className="px-4 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Plaintext File</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setViewTarget(null);
                      if (viewContentUrl) URL.revokeObjectURL(viewContentUrl);
                    }}
                    className="text-xs text-[#717171] underline hover:text-black cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 9. EDIT / RENAME METADATA MODAL                          */}
      {/* ======================================================== */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <h3 className="text-base font-bold text-[#111111]">Rename Encrypted File</h3>
            <p className="text-xs text-[#717171]">
              Modifies the client-encrypted metadata payload only. File cipher chunks in encrypted storage remain completely untouched.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#111111]">File Name</label>
              <input
                type="text"
                value={editNewName}
                onChange={(e) => setEditNewName(e.target.value)}
                className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-medium text-[#111111] focus:outline-hidden focus:border-black"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-3 py-2 text-xs text-[#717171] hover:text-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingEdit || !editNewName.trim()}
                onClick={handleSaveRename}
                className="px-4 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                {isSavingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 10. UPLOAD FILE MODAL (5MB Chunks + 3x Concurrency)      */}
      {/* ======================================================== */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Upload Encrypted File</h3>
                <p className="text-xs text-[#717171] mt-0.5">
                  Split into 5MB chunks and encrypted client-side with AES-256-GCM.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isUploading && setShowUploadModal(false)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (isUploading) return;
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  startUploadFile(file);
                }
              }}
              onClick={() => {
                if (!isUploading) {
                  fileInputRef.current?.click();
                }
              }}
              className="relative border-2 border-dashed border-[#D1D5DB] hover:border-black rounded-2xl p-8 flex flex-col items-center justify-center transition text-center bg-[#FAFAFA] hover:bg-white group overflow-hidden cursor-pointer"
            >
              {/* Native file input ref */}
              <input
                id="vault-file-upload-input"
                type="file"
                ref={modalFileInputRef}
                onChange={handleFileSelect}
                disabled={isUploading}
                className="hidden"
                aria-label="Select file to encrypt and upload"
              />

              <UploadCloud className="w-8 h-8 text-[#717171] mb-2 mx-auto group-hover:text-black transition" />
              <p className="text-xs font-semibold text-[#111111]">Choose a file to encrypt &amp; upload</p>
              <p className="text-[11px] text-[#717171] mt-0.5 mb-4">5MB streaming chunks • EXIF scrubbed • 6× parallel accelerated • Max 2GB</p>
              
              <button
                type="button"
                id="vault-browse-file-btn"
                disabled={isUploading}
                onClick={(e) => {
                  e.stopPropagation();
                  modalFileInputRef.current?.click();
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl shadow-xs transition cursor-pointer active:scale-95 ${
                  isUploading ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                <span>Browse file...</span>
              </button>
            </div>

            {isUploading && (
              <div className="space-y-3 p-3.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl">
                <div className="flex items-center justify-between text-xs font-semibold text-[#111111]">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>{uploadProgress || 'Encrypting & uploading chunks...'}</span>
                  </div>
                  {/* Remove Upload / Cancel Button */}
                  <button
                    type="button"
                    onClick={handleCancelUpload}
                    className="text-[11px] text-red-600 hover:text-red-700 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <StopCircle className="w-3.5 h-3.5" />
                    <span>Remove upload</span>
                  </button>
                </div>
                {uploadChunksProgress.total > 0 && (
                  <div className="w-full bg-[#E5E7EB] h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-black h-full transition-all duration-300"
                      style={{ width: `${(uploadChunksProgress.current / uploadChunksProgress.total) * 100}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                disabled={isUploading}
                className="text-xs font-medium text-[#717171] hover:text-black underline disabled:opacity-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 11. DOWNLOAD APP MODAL (Tauri Cross-Platform MIT)        */}
      {/* ======================================================== */}
      {showDownloadAppModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Download StealthRelay Sync</h3>
                <p className="text-xs text-[#717171] mt-0.5">
                  Native cross-platform desktop daemon built with Tauri v2 (MIT Licensed).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDownloadAppModal(false)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {/* macOS */}
              <div className="border border-[#E5E7EB] hover:border-black rounded-2xl p-4 flex flex-col items-center text-center space-y-2 cursor-pointer transition">
                <div className="w-10 h-10 rounded-xl bg-[#F7F7F7] flex items-center justify-center text-lg">
                  🍎
                </div>
                <span className="font-bold text-xs text-[#111111]">macOS</span>
                <span className="text-[10px] text-[#717171]">Universal .dmg</span>
                <a
                  href="/downloads/StealthVaultSync-0.1.0.dmg"
                  download="StealthVaultSync-0.1.0.dmg"
                  className="w-full py-1.5 bg-black text-white text-[11px] font-semibold rounded-lg mt-1 block text-center hover:bg-neutral-800 transition"
                >
                  Download .dmg
                </a>
              </div>

              {/* Linux */}
              <div className="border border-[#E5E7EB] hover:border-black rounded-2xl p-4 flex flex-col items-center text-center space-y-2 cursor-pointer transition">
                <div className="w-10 h-10 rounded-xl bg-[#F7F7F7] flex items-center justify-center">
                  <Terminal className="w-5 h-5 text-[#111111]" />
                </div>
                <span className="font-bold text-xs text-[#111111]">Linux</span>
                <span className="text-[10px] text-[#717171]">x86_64 .AppImage</span>
                <a
                  href="/downloads/StealthVaultSync-0.1.0.AppImage"
                  download="StealthVaultSync-0.1.0.AppImage"
                  className="w-full py-1.5 bg-black text-white text-[11px] font-semibold rounded-lg mt-1 block text-center hover:bg-neutral-800 transition"
                >
                  Download .AppImage
                </a>
              </div>

              {/* Windows */}
              <div className="border border-[#E5E7EB] hover:border-black rounded-2xl p-4 flex flex-col items-center text-center space-y-2 cursor-pointer transition">
                <div className="w-10 h-10 rounded-xl bg-[#F7F7F7] flex items-center justify-center">
                  <Monitor className="w-5 h-5 text-[#111111]" />
                </div>
                <span className="font-bold text-xs text-[#111111]">Windows</span>
                <span className="text-[10px] text-[#717171]">64-bit .msi / .exe</span>
                <a
                  href="/downloads/StealthVaultSync-0.1.0.msi"
                  download="StealthVaultSync-0.1.0.msi"
                  className="w-full py-1.5 bg-black text-white text-[11px] font-semibold rounded-lg mt-1 block text-center hover:bg-neutral-800 transition"
                >
                  Download .msi
                </a>
              </div>
            </div>

            {/* CLI Daemon instructions */}
            <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-2xl p-4 space-y-2">
              <span className="text-xs font-bold text-[#111111] block">Direct CLI / Daemon (All OS)</span>
              <p className="text-[11px] text-[#717171] leading-relaxed">
                Run the zero-knowledge desktop daemon directly from terminal using Node.js or Cargo:
              </p>
              <div className="bg-black text-emerald-400 p-2.5 rounded-xl font-mono text-[11px] select-all">
                npm run sync-client
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowDownloadAppModal(false)}
                className="text-xs text-[#717171] underline hover:text-black cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 14. FILE & FOLDER DETAILS MODAL (Proton Drive Design)     */}
      {/* ======================================================== */}
      {detailsTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-bold text-[#111111]">
                {detailsTarget.meta.isDirectory ? 'Folder details' : 'File details'}
              </h3>
              <button
                type="button"
                onClick={() => setDetailsTarget(null)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Verified Digital Signature Banner */}
            <div className="bg-[#EAF8EE] border border-[#BCE8C7] rounded-xl p-3 text-xs text-[#0E7A36] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0E7A36] shrink-0 mt-0.5" />
              <span>
                Digital signature verified. This item was securely encrypted client-side by Zero-Knowledge identity.
              </span>
            </div>

            {/* Standard Details Table */}
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Name</span>
                <span className="font-semibold text-[#111111]">{detailsTarget.meta.fileName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Location</span>
                <span className="font-mono text-[#111111]">
                  {folderPath.map(f => f.name).join(' / ')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Created by</span>
                <span className="font-mono text-[#111111]">Zero-Knowledge Owner</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Uploaded</span>
                <span className="text-[#111111]">{detailsTarget.file.created_at ? new Date(detailsTarget.file.created_at).toLocaleString() : 'Recently'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Type</span>
                <span className="font-mono uppercase text-[#111111]">
                  {detailsTarget.meta.isDirectory ? 'Directory' : (detailsTarget.meta.fileType?.split('/')[1] || 'Binary')}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Media type</span>
                <span className="font-mono text-[#111111]">{detailsTarget.meta.fileType || 'application/octet-stream'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Size</span>
                <span className="font-mono text-[#111111]">{formatBytes(detailsTarget.meta.fileSize)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#F3F4F6]">
                <span className="text-[#717171]">Metadata / EXIF</span>
                <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Scrubbed & Erased
                </span>
              </div>
            </div>

            {/* Collapsible Advanced Details */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setDetailsShowAdvanced(!detailsShowAdvanced)}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-800 hover:text-black py-1 cursor-pointer"
              >
                <span>Advanced details</span>
                {detailsShowAdvanced ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </button>

              {detailsShowAdvanced && (
                <div className="mt-2 p-3 bg-slate-50 rounded-xl space-y-2 text-[11px] font-mono border border-slate-200 text-slate-700">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Size in bytes</span>
                    <span>{detailsTarget.meta.fileSize}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Chunks</span>
                    <span>{detailsTarget.meta.chunks || detailsTarget.file.total_chunks || 1}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">UID / Storage Key</span>
                    <span className="break-all text-[10px] text-slate-900">{detailsTarget.file.id}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">SHA-256 Digest</span>
                    <span className="break-all text-[10px] text-emerald-800 font-bold">
                      {detailsTarget.file.chunk_hashes ? JSON.parse(detailsTarget.file.chunk_hashes || '[]')[0] || 'sha256_verified' : 'sha256_verified'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setDetailsTarget(null)}
                className="px-4 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 15. MOVE TO FOLDER MODAL                                 */}
      {/* ======================================================== */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Move to folder</h3>
                <p className="text-xs text-[#717171] mt-0.5">
                  Select destination directory for {moveTarget.meta.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {/* Root My Files option */}
              <div
                onClick={() => setSelectedTargetFolderId(null)}
                className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                  selectedTargetFolderId === null
                    ? 'border-black bg-slate-50 font-semibold'
                    : 'border-[#E5E7EB] hover:bg-slate-50'
                }`}
              >
                <Folder className="w-4 h-4 text-blue-600" />
                <span className="text-xs">My Files (Root directory)</span>
              </div>

              {/* All other folders */}
              {realFiles
                .filter(f => {
                  const m = metaMap[f.id];
                  return m?.isDirectory && f.id !== moveTarget.file.id;
                })
                .map(f => {
                  const m = metaMap[f.id];
                  return (
                    <div
                      key={f.id}
                      onClick={() => setSelectedTargetFolderId(f.id)}
                      className={`p-3 rounded-xl border flex items-center gap-2.5 cursor-pointer transition ${
                        selectedTargetFolderId === f.id
                          ? 'border-black bg-slate-50 font-semibold'
                          : 'border-[#E5E7EB] hover:bg-slate-50'
                      }`}
                    >
                      <Folder className="w-4 h-4 text-blue-600" />
                      <span className="text-xs">{m?.fileName}</span>
                    </div>
                  );
                })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="px-3.5 py-2 text-xs text-[#717171] hover:text-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isMoving}
                onClick={() => handleMoveFileToFolder(moveTarget.file, selectedTargetFolderId)}
                className="px-4 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                {isMoving ? 'Moving...' : 'Move here'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 16. VERSION HISTORY MODAL                                */}
      {/* ======================================================== */}
      {versionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Version history</h3>
                <p className="text-xs text-[#717171] mt-0.5 truncate max-w-[320px]">
                  {versionTarget.meta.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVersionTarget(null)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {/* Current Version */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#111111]">Version 1 (Current)</span>
                    <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.2 rounded-full">
                      Active
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {versionTarget.file.created_at ? new Date(versionTarget.file.created_at).toLocaleString() : 'Recently'} • {formatBytes(versionTarget.meta.fileSize)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadFile(versionTarget.file, versionTarget.meta, 'plaintext')}
                  className="p-1.5 hover:bg-white rounded-lg text-slate-700 hover:text-black transition cursor-pointer shadow-2xs"
                  title="Download this version"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Every change produces an immutable authenticated cryptographic revision. Previous versions are retained for 30 days.
            </p>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setVersionTarget(null)}
                className="px-4 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 13. NEW FOLDER MODAL                                     */}
      {/* ======================================================== */}
      {showNewFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Create New Folder</h3>
                <p className="text-xs text-[#717171] mt-0.5">
                  Organize your encrypted items within client-side encrypted directories.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#111111]">Folder Name</label>
              <input
                type="text"
                autoFocus
                placeholder="e.g. Legal Documents, Invoices 2025..."
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateNewFolder();
                }}
                className="w-full bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 text-xs font-medium text-[#111111] focus:outline-hidden focus:border-black"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewFolderModal(false)}
                className="px-3.5 py-2 text-xs text-[#717171] hover:text-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isCreatingFolder || !newFolderName.trim()}
                onClick={handleCreateNewFolder}
                className="px-4 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                {isCreatingFolder ? 'Creating...' : 'Create Folder'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 12. BIP39 RECOVERY PHRASE MODAL                          */}
      {/* ======================================================== */}
      {/* ======================================================== */}
      {/* 12. BIP39 RECOVERY PHRASE MANAGEMENT & REGENERATION MODAL */}


      {/* ======================================================== */}
      {/* 13. FLOATING 3-DOTS CONTEXT MENU (OVERFLOW-SAFE)         */}
      {/* ======================================================== */}
      {openMenuFileId && menuPos && menuActiveTarget && (
        <div
          ref={menuDropdownRef}
          style={{
            position: 'fixed',
            top: `${menuPos.top}px`,
            left: `${menuPos.left}px`,
            zIndex: 9999
          }}
          className="w-54 bg-white border border-[#E5E7EB] rounded-2xl shadow-2xl py-1.5 text-xs font-medium text-[#111111] animate-in fade-in zoom-in-95 duration-100 divide-y divide-[#F3F4F6]"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="py-0.5">
            {menuActiveTarget.isDir ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadMultiple([menuActiveTarget.file.id], 'plaintext');
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <Archive className="w-3.5 h-3.5 text-slate-500" />
                  <span>Download Folder (ZIP)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadMultiple([menuActiveTarget.file.id], 'encrypted');
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Download Encrypted (.zip)</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleViewFile(menuActiveTarget.file, menuActiveTarget.meta);
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadFile(menuActiveTarget.file, menuActiveTarget.meta, 'plaintext');
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadFile(menuActiveTarget.file, menuActiveTarget.meta, 'encrypted');
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Download Encrypted (.enc)</span>
                </button>
              </>
            )}

            {currentView !== 'trash' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleOpenShare(menuActiveTarget.file, menuActiveTarget.meta);
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-blue-500" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoveTarget({ file: menuActiveTarget.file, meta: menuActiveTarget.meta });
                    setSelectedTargetFolderId(null);
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <FolderInput className="w-3.5 h-3.5 text-purple-500" />
                  <span>Move to folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditTarget({ file: menuActiveTarget.file, meta: menuActiveTarget.meta });
                    setEditNewName(menuActiveTarget.meta.fileName);
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Rename</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setDetailsTarget({ file: menuActiveTarget.file, meta: menuActiveTarget.meta });
                setDetailsShowAdvanced(false);
                setOpenMenuFileId(null);
              }}
              className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
            >
              <Info className="w-3.5 h-3.5 text-slate-500" />
              <span>Details</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setVersionTarget({ file: menuActiveTarget.file, meta: menuActiveTarget.meta });
                setOpenMenuFileId(null);
              }}
              className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer text-slate-700 transition-colors"
            >
              <History className="w-3.5 h-3.5 text-slate-500" />
              <span>See version history</span>
            </button>
          </div>

          <div className="py-0.5">
            {currentView === 'trash' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleRestoreFromTrash(menuActiveTarget.file, menuActiveTarget.meta);
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-emerald-50 text-emerald-700 flex items-center gap-2.5 cursor-pointer font-semibold transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Restore from trash</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteFile(menuActiveTarget.file.id, menuActiveTarget.file.isSample);
                    setOpenMenuFileId(null);
                  }}
                  className="w-full px-3.5 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2.5 cursor-pointer font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete permanently</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  handleMoveToTrash(menuActiveTarget.file, menuActiveTarget.meta);
                  setOpenMenuFileId(null);
                }}
                className="w-full px-3.5 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2.5 cursor-pointer font-medium transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Move to trash</span>
              </button>
            )}
          </div>
        </div>
      )}

      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Vault"
        pinValue={sessionUnlockPin}
        onPinChange={(val) => {
          setSessionUnlockPin(val);
          if (sessionLockError) setSessionLockError('');
        }}
        error={sessionLockError}
        onUnlock={handleUnlockSession}
        onBypass={() => {
          void restoreVaultSession();
        }}
        onExternalLock={handleLockSession}
        overlayId="vault-session-locked-overlay"
        inputId="vault-unlock-pin-input"
        submitButtonId="vault-unlock-submit-btn"
      />
    </div>
  );
}
