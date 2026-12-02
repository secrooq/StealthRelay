import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import {
  Sidebar,
  ChevronUp,
  ChevronDown,
  ZoomIn,
  ZoomOut,
  Printer,
  Maximize2,
  ArrowLeft,
  Send,
  PenTool,
  Feather,
  Building,
  Mail,
  Calendar,
  Type,
  AlignLeft,
  CheckSquare,
  Plus,
  Trash2,
  X,
  Check,
  Clock,
  Eye,
  Upload,
  UserPlus,
  HelpCircle,
  CalendarClock,
  Layers,
  Save,
  Download,
  FileText,
  Shield,
  ShieldCheck,
  Lock,
  User,
  Users
} from 'lucide-react';
import { getBrandConfig, getViewerIdentityLabel, type BrandConfig } from '@/lib/brandConfig';
import { 
  SignerField, 
  DocumentSigner, 
  FieldType,
  RecipientAction
} from '@/lib/signCrypto';
import { 
  DEFAULT_EMAIL_TEMPLATES, 
  EmailTemplate, 
  interpolateEmailVariables,
  getRecipientPermissionMeta,
  type RecipientPermissionKey
} from '@/lib/emailTemplates';

interface StealthSignCanvasEditorProps {
  documentTitle: string;
  contentHtmlOrText: string;
  signers: DocumentSigner[];
  currentSignerId?: string;
  isSelfSigning?: boolean;
  isRecipientMode?: boolean;
  allowRecipientAddEmail?: boolean;
  recipientPermission?: RecipientPermissionKey;
  recipientPermissionLabel?: string;
  viewerDisplayName?: string;
  onViewerDisplayNameChange?: (name: string) => void;
  envelopeId?: string;
  savedEmailTemplates?: EmailTemplate[];
  initialFields?: SignerField[];
  onSaveFields: (fields: SignerField[]) => void;
  onCompleteSigning?: (signedFields: SignerField[], updatedSigners?: DocumentSigner[]) => void;
  onRejectDocument?: () => void;
  onSendEnvelope?: (
    fields: SignerField[], 
    scheduledLater?: boolean, 
    scheduledSendAt?: number,
    updatedSigners?: DocumentSigner[],
    emailOptions?: {
      documentTitle?: string;
      templateId?: string;
      emailSubject?: string;
      customMessage?: string;
      customHeading?: string;
      customGreeting?: string;
      customButtonText?: string;
      customFootnote?: string;
      expiresInDays?: number;
      distributionMethod?: 'email' | 'none';
      replyToEmail?: string;
      allowRecipientAddEmail?: boolean;
      securitySettings?: {
        documentAccess: 'none' | 'require_account' | 'require_2fa';
        recipientAuth: 'none' | 'require_passkey' | 'require_2fa';
      };
    }
  ) => void;
  onCancel: () => void;
  onEditDocuments?: () => void;
  onContentChange?: (updatedHtml: string) => void;
  onTitleChange?: (updatedTitle: string) => void;
}

interface StandardFieldItem {
  type: FieldType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultWidth: number;
  defaultHeight: number;
  description: string;
}

// 7 Essential Fields requested by user
const STREAMLINED_FIELDS: StandardFieldItem[] = [
  { type: 'signature', label: 'Signature', icon: PenTool, defaultWidth: 20, defaultHeight: 6, description: 'Legal eIDAS binding signature' },
  { type: 'initial', label: 'Initials', icon: Feather, defaultWidth: 12, defaultHeight: 5, description: 'Short initials for paragraph approval' },
  { type: 'company', label: 'Company', icon: Building, defaultWidth: 22, defaultHeight: 5, description: 'Legal entity, address, and VAT' },
  { type: 'email', label: 'Email', icon: Mail, defaultWidth: 22, defaultHeight: 5, description: 'Verified signer email destination' },
  { type: 'date', label: 'Date', icon: Calendar, defaultWidth: 16, defaultHeight: 5, description: 'Standard execution date' },
  { type: 'checkbox', label: 'Checkbox', icon: CheckSquare, defaultWidth: 8, defaultHeight: 5, description: 'Sizeable checkbox (SM, MD, LG, XL)' },
  { type: 'text', label: 'Text / Description', icon: AlignLeft, defaultWidth: 40, defaultHeight: 12, description: 'Roomy description box or multi-line terms' },
];

const SIGNER_COLORS = [
  { bg: '#10b981', border: '#059669', light: '#ecfdf5', text: '#065f46' }, // Emerald (Signer 1)
  { bg: '#0ea5e9', border: '#0284c7', light: '#f0f9ff', text: '#075985' }, // Sky (Signer 2)
  { bg: '#8b5cf6', border: '#7c3aed', light: '#f5f3ff', text: '#5b21b6' }, // Purple (Signer 3)
  { bg: '#f59e0b', border: '#d97706', light: '#fffbeb', text: '#92400e' }, // Amber (Signer 4)
  { bg: '#ef4444', border: '#dc2626', light: '#fef2f2', text: '#991b1b' }, // Red (Signer 5)
  { bg: '#64748b', border: '#475569', light: '#f8fafc', text: '#1e293b' }, // Slate (Prefill by you)
];

// 4 Distinct Handwriting / Typing Styles
interface HandwritingStyle {
  id: string;
  name: string;
  sub: string;
  fontFamily: string;
  cssStyle: string;
}

const HANDWRITING_STYLES: HandwritingStyle[] = [
  {
    id: 'elegant',
    name: 'Elegant Script',
    sub: 'Flowing natural ink',
    fontFamily: "'Caveat', cursive, serif",
    cssStyle: "font-['Caveat',cursive] font-bold text-2xl tracking-wide",
  },
  {
    id: 'classic',
    name: 'Classic Cursive',
    sub: 'Traditional penmanship',
    fontFamily: "'Sacramento', cursive, 'Brush Script MT'",
    cssStyle: "font-['Sacramento',cursive] font-bold text-3xl",
  },
  {
    id: 'formal',
    name: 'Formal Calligraphy',
    sub: 'Executive flourishing script',
    fontFamily: "'Great Vibes', cursive, Georgia",
    cssStyle: "font-['Great_Vibes',cursive] text-2xl font-normal",
  },
  {
    id: 'modern',
    name: 'Modern Executive',
    sub: 'Fast clean signature',
    fontFamily: "'Dancing Script', cursive, 'Segoe Script'",
    cssStyle: "font-['Dancing_Script',cursive] font-bold text-2xl tracking-normal",
  },
];

export default function StealthSignCanvasEditor({
  documentTitle: initialTitle,
  contentHtmlOrText,
  signers: initialSigners,
  currentSignerId = initialSigners[0]?.id || 'signer-1',
  isSelfSigning = false,
  isRecipientMode = false,
  allowRecipientAddEmail = false,
  recipientPermission,
  recipientPermissionLabel,
  viewerDisplayName,
  onViewerDisplayNameChange,
  envelopeId,
  savedEmailTemplates,
  initialFields = [],
  onSaveFields,
  onCompleteSigning,
  onRejectDocument,
  onSendEnvelope,
  onCancel,
  onEditDocuments,
  onContentChange,
  onTitleChange
}: StealthSignCanvasEditorProps) {
  const { data: session } = useSession();
  const [isEditingDocumentText, setIsEditingDocumentText] = useState(false);
  const [editableDocHtml, setEditableDocHtml] = useState(contentHtmlOrText);
  useEffect(() => {
    setEditableDocHtml(contentHtmlOrText);
  }, [contentHtmlOrText]);
  const [brandConfig, setBrandConfig] = useState<BrandConfig>({
    brandName: 'StealthRelay',
    tagline: 'Zero-Knowledge Sovereign Enclave',
    logoDataUrl: '',
    updatedAt: 0,
  });
  const [viewerIdentity, setViewerIdentity] = useState<{ label: string; email?: string; isLoggedIn: boolean }>({
    label: 'Guest User',
    isLoggedIn: false,
  });
  useEffect(() => {
    setBrandConfig(getBrandConfig());
    setViewerIdentity(getViewerIdentityLabel());
    const syncBrand = () => setBrandConfig(getBrandConfig());
    window.addEventListener('stealthrelay-brand-updated', syncBrand);
    return () => window.removeEventListener('stealthrelay-brand-updated', syncBrand);
  }, []);

  const effectivePermission: RecipientPermissionKey =
    recipientPermission || (isRecipientMode ? 'sign' : 'owner');
  const isViewOnly = isRecipientMode && effectivePermission === 'view_only';
  const isApprover = isRecipientMode && effectivePermission === 'approve';
  const canManageRecipients =
    !isRecipientMode ||
    effectivePermission === 'manage_recipients' ||
    (allowRecipientAddEmail && !isViewOnly);
  const resolvedViewerIdentityLabel = session?.user?.email || viewerIdentity.label || 'Guest User';
  const resolvedViewerDisplayName =
    session?.user?.name ||
    session?.user?.email?.split('@')[0] ||
    (viewerDisplayName !== undefined ? viewerDisplayName : 'Guest User');
  const permissionBadgeLabel =
    recipientPermissionLabel ||
    (effectivePermission === 'view_only'
      ? 'View Only (Copy)'
      : effectivePermission === 'approve'
        ? 'Can Approve'
        : effectivePermission === 'manage_recipients'
          ? 'Manage Recipients'
          : effectivePermission === 'guest_sign'
            ? 'Guest Signer'
            : effectivePermission === 'owner'
              ? 'Owner'
              : 'Can Sign');

  const [docTitle, setDocTitle] = useState(initialTitle || 'Invoice-INV-2026-0163');
  useEffect(() => {
    if (initialTitle) {
      setDocTitle(initialTitle);
    }
  }, [initialTitle]);
  const [fields, setFields] = useState<SignerField[]>(initialFields);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [selfPlacedFieldIds, setSelfPlacedFieldIds] = useState<string[]>([]);

  // Dynamic Recipients State (starts empty unless signers were explicitly provided)
  const [localSigners, setLocalSigners] = useState<DocumentSigner[]>(() => {
    if (initialSigners && initialSigners.length > 0) return initialSigners;
    return [];
  });

  const [activeSignerId, setActiveSignerId] = useState<string>(
    isSelfSigning
      ? 'prefill'
      : isRecipientMode
        ? (currentSignerId || localSigners[0]?.id || 'guest')
        : (localSigners[0]?.id || 'prefill')
  );
  const [activeTool, setActiveTool] = useState<FieldType>('signature');
  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [linkExpiresInDays, setLinkExpiresInDays] = useState<number>(7);

  // Parse multi-page document content if delivered from document writer or templates
  const documentPages = useMemo(() => {
    if (!contentHtmlOrText) return [];
    const parts = contentHtmlOrText.split(/(?:<!--\s*STEALTH_PAGE_BREAK\s*-->|<div[^>]*class=["']stealth-page-break["'][^>]*>.*?<\/div>)/i);
    const filtered = parts.map(p => p.trim()).filter(p => p.length > 0);
    return filtered;
  }, [contentHtmlOrText]);

  useEffect(() => {
    if (documentPages.length > 0 && documentPages.length > totalPages) {
      setTotalPages(documentPages.length);
    }
  }, [documentPages.length, totalPages]);

  // Header Dropdowns & Modals
  const [isActionsDropdownOpen, setIsActionsDropdownOpen] = useState(false);
  const [isSendDropdownOpen, setIsSendDropdownOpen] = useState(false);
  
  // 1. Preview Modal State
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);

  // 2. Add Recipient Modal State
  const [isAddRecipientModalOpen, setIsAddRecipientModalOpen] = useState(false);
  const [newRecipientName, setNewRecipientName] = useState('');
  const [newRecipientEmail, setNewRecipientEmail] = useState('');
  const [newRecipientRole, setNewRecipientRole] = useState<'signer' | 'approver' | 'viewer' | 'assistant'>('signer');

  // Resizing State for Placed Fields
  const [resizingFieldId, setResizingFieldId] = useState<string | null>(null);
  const resizeStartRef = useRef<{ mouseX: number; mouseY: number; width: number; height: number } | null>(null);

  // Distribution & Security Settings (Send Modal)
  const [distributionMethod, setDistributionMethod] = useState<'email' | 'none'>('email');
  const [replyToEmail, setReplyToEmail] = useState<string>('');
  const [allowRecipientAddEmailState, setAllowRecipientAddEmailState] = useState<boolean>(allowRecipientAddEmail);
  const [documentAccessControl, setDocumentAccessControl] = useState<'none' | 'require_account' | 'require_2fa'>('none');
  const [recipientAuthRequirement, setRecipientAuthRequirement] = useState<'none' | 'require_passkey' | 'require_2fa'>('none');

  // 3. Send Later Scheduling Modal State
  const [isSendLaterModalOpen, setIsSendLaterModalOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [scheduleTime, setScheduleTime] = useState('09:00');
  const [userTimezone] = useState(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka';
    } catch {
      return 'Asia/Dhaka';
    }
  });

  // Save Feedback Toast State
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Alignment Guidelines State (visual crosshair snapping)
  const [alignmentGuides, setAlignmentGuides] = useState<{ x?: number; y?: number } | null>(null);

  // 5. Send Invitation & Email Customization Modal State
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [selectedEmailTemplateId, setSelectedEmailTemplateId] = useState<string>('tpl-email-standard');
  const [customEmailSubject, setCustomEmailSubject] = useState<string>('');
  const [customEmailMessage, setCustomEmailMessage] = useState<string>('');
  const [storedCustomTemplates, setStoredCustomTemplates] = useState<EmailTemplate[]>([]);
  const [previewRecipientIndex, setPreviewRecipientIndex] = useState<number>(0);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('stealth_sign_email_templates');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setStoredCustomTemplates(parsed);
      }
    } catch {}
  }, []);

  const availableEmailTemplates = useMemo(() => {
    const merged = new Map<string, EmailTemplate>();
    for (const t of DEFAULT_EMAIL_TEMPLATES) {
      merged.set(t.id, t);
    }
    const extraList = savedEmailTemplates && savedEmailTemplates.length > 0
      ? savedEmailTemplates
      : storedCustomTemplates;
    for (const t of extraList) {
      if (t?.id) merged.set(t.id, t);
    }
    return Array.from(merged.values());
  }, [savedEmailTemplates, storedCustomTemplates]);

  useEffect(() => {
    if (previewRecipientIndex >= localSigners.length && localSigners.length > 0) {
      setPreviewRecipientIndex(0);
    }
  }, [localSigners.length, previewRecipientIndex]);

  // Synchronize Email Template with current document title and selected preview recipient
  useEffect(() => {
    const tpl =
      availableEmailTemplates.find((t) => t.id === selectedEmailTemplateId) ||
      availableEmailTemplates[0] ||
      DEFAULT_EMAIL_TEMPLATES[0];
    const targetRec = localSigners[previewRecipientIndex] || localSigners[0];
    const permMeta = getRecipientPermissionMeta(targetRec?.actionRole, targetRec?.role);
    const senderDisplayEmail = session?.user?.email || 'business@stealthrelay.com';
    const senderDisplayName = session?.user?.name || brandConfig.brandName || 'StealthRelay';
    const vars = {
      recipient_name: targetRec?.name || targetRec?.email?.split('@')[0] || 'Signer',
      recipient_email: targetRec?.email || '',
      recipient_role_label: permMeta.emailRoleLabel,
      recipient_action_role: targetRec?.actionRole,
      private_note: targetRec?.privateNote,
      document_title: docTitle,
      sender_name: senderDisplayName,
      sender_email: senderDisplayEmail,
      signing_url: `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030'}/sign/${envelopeId || 'env-preview'}`,
      company_name: brandConfig.brandName || 'StealthRelay',
      envelope_id: envelopeId || 'env-preview',
      days_to_complete: linkExpiresInDays || 7,
    };
    setCustomEmailSubject(interpolateEmailVariables(tpl.subject, vars));
    setCustomEmailMessage(interpolateEmailVariables(tpl.body, vars));
  }, [
    availableEmailTemplates,
    selectedEmailTemplateId,
    docTitle,
    localSigners,
    previewRecipientIndex,
    session?.user?.email,
    session?.user?.name,
    brandConfig.brandName,
    envelopeId,
    linkExpiresInDays,
  ]);

  // Dragging field state on canvas with high-performance window tracking (zero lag)
  const [draggingFieldId, setDraggingFieldId] = useState<string | null>(null);
  const draggingFieldIdRef = useRef<string | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const fieldsRef = useRef<SignerField[]>(fields);

  useEffect(() => {
    fieldsRef.current = fields;
  }, [fields]);

  const docContainerRef = useRef<HTMLDivElement>(null);

  // Interactive Purpose Modal State
  const [activePurposeField, setActivePurposeField] = useState<SignerField | null>(null);
  
  // Signature / Initial State (Draw, Type, Upload)
  const [sigMode, setSigMode] = useState<'draw' | 'type' | 'upload'>('type');
  const [sigTypedName, setSigTypedName] = useState('');
  const [selectedHandwritingStyle, setSelectedHandwritingStyle] = useState<string>('elegant');
  const [sigPenColor, setSigPenColor] = useState('#000000');
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const isSigDrawing = useRef(false);
  const lastSigPointRef = useRef<{ x: number; y: number } | null>(null);
  const sigStrokePointsRef = useRef<{ x: number; y: number }[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Synchronize signature canvas buffer with devicePixelRatio for ultra-sharp, instantaneous drawing
  useEffect(() => {
    if (sigMode === 'draw' && sigCanvasRef.current) {
      const canvas = sigCanvasRef.current;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.max(window.devicePixelRatio || 1, 2);
      if (rect.width > 0 && rect.height > 0) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(dpr, dpr);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = sigPenColor;
        }
      }
    }
  }, [sigMode, activePurposeField, sigPenColor]);

  // Checkbox Size State
  const [checkboxSize, setCheckboxSize] = useState<'sm' | 'md' | 'lg' | 'xl'>('md');
  const [checkboxLabel, setCheckboxLabel] = useState('I agree and confirm');

  // Company State
  const [compName, setCompName] = useState('StealthRelay');
  const [compAddress, setCompAddress] = useState('Zero-Knowledge Sovereign Enclave');
  const [compEmail, setCompEmail] = useState('legal@stealthrelay.com');
  const [compZip, setCompZip] = useState('SR-2026');

  // Email State
  const [emailValue, setEmailValue] = useState('');

  // Generic Field Value
  const [genericText, setGenericText] = useState('');

  // Keyboard shortcut for Escape to exit or close modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSendModalOpen) {
          setIsSendModalOpen(false);
        } else if (isPreviewModalOpen) {
          setIsPreviewModalOpen(false);
        } else if (activePurposeField) {
          setActivePurposeField(null);
        } else if (isAddRecipientModalOpen) {
          setIsAddRecipientModalOpen(false);
        } else if (isSendLaterModalOpen) {
          setIsSendLaterModalOpen(false);
        } else if (isActionsDropdownOpen || isSendDropdownOpen) {
          setIsActionsDropdownOpen(false);
          setIsSendDropdownOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSendModalOpen, isPreviewModalOpen, activePurposeField, isAddRecipientModalOpen, isSendLaterModalOpen, isActionsDropdownOpen, isSendDropdownOpen]);

  // Ultra-Smooth Signature Drawing Handlers (Bézier quadratic interpolation + coalesced pointer events)
  const startSigDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Capture pointer to receive smooth events even if cursor moves outside canvas
    e.currentTarget.setPointerCapture(e.pointerId);
    isSigDrawing.current = true;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    lastSigPointRef.current = { x, y };
    sigStrokePointsRef.current = [{ x, y }];
    
    ctx.strokeStyle = sigPenColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Immediate dot feedback on tap
    ctx.fillStyle = sigPenColor;
    ctx.beginPath();
    ctx.arc(x, y, 1.25, 0, Math.PI * 2);
    ctx.fill();
  };

  const onSigDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isSigDrawing.current) return;
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastSigPointRef.current) return;

    // Retrieve high-frequency hardware coalesced events (eliminates mouse stutter & latency)
    const coalescedEvents = (typeof (e.nativeEvent as any).getCoalescedEvents === 'function'
      ? (e.nativeEvent as any).getCoalescedEvents()
      : [e]) as Array<{ clientX: number; clientY: number }>;

    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = sigPenColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const ev of coalescedEvents) {
      const currX = ev.clientX - rect.left;
      const currY = ev.clientY - rect.top;
      const prev: { x: number; y: number } = lastSigPointRef.current;

      // Midpoint quadratic Bézier smoothing
      const midX: number = (prev.x + currX) / 2;
      const midY: number = (prev.y + currY) / 2;

      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      ctx.stroke();

      lastSigPointRef.current = { x: midX, y: midY };
      sigStrokePointsRef.current.push({ x: currX, y: currY });
    }
  };

  const endSigDraw = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isSigDrawing.current) return;
    isSigDrawing.current = false;
    if (e) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx && lastSigPointRef.current && sigStrokePointsRef.current.length > 0) {
      const last = sigStrokePointsRef.current[sigStrokePointsRef.current.length - 1];
      ctx.beginPath();
      ctx.moveTo(lastSigPointRef.current.x, lastSigPointRef.current.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    lastSigPointRef.current = null;
    sigStrokePointsRef.current = [];
    setSigDataUrl(canvas.toDataURL('image/png'));
  };

  const clearSigCanvas = () => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    lastSigPointRef.current = null;
    sigStrokePointsRef.current = [];
    setSigDataUrl(null);
  };

  // Convert typed cursive text to transparent signature PNG using chosen handwriting style
  const generateTypedSigDataUrl = (text: string, styleId: string) => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 460;
    canvas.height = 130;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 460, 130);
    ctx.fillStyle = sigPenColor;

    const style = HANDWRITING_STYLES.find(s => s.id === styleId) || HANDWRITING_STYLES[0];
    ctx.font = `italic 38px ${style.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 230, 65);
    return canvas.toDataURL('image/png');
  };

  // Handle Image Upload for Signature
  const handleUploadSignatureFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setSigDataUrl(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  // Assign colors to signers
  const getSignerColor = (signerId: string) => {
    if (signerId === 'prefill') {
      return SIGNER_COLORS[5]; // slate
    }
    const idx = localSigners.findIndex(s => s.id === signerId);
    return SIGNER_COLORS[idx >= 0 ? idx % (SIGNER_COLORS.length - 1) : 0];
  };

  const getSignerLabel = (signerId: string) => {
    if (signerId === 'prefill') return 'Prefill by you';
    const s = localSigners.find(sig => sig.id === signerId);
    return s?.name || s?.email || 'Counterparty';
  };

  const canInteractWithField = (field: SignerField): boolean => {
    if (!isRecipientMode) return true;
    if (isViewOnly || field.signerId === 'prefill') return false;
    if (effectivePermission === 'guest_sign') return true;
    if (localSigners.length <= 1) return true;
    if (!field.signerId) return true;
    return field.signerId === currentSignerId;
  };

  // Open purpose configuration / execution modal
  const handleOpenFieldPurpose = (field: SignerField) => {
    if (!canInteractWithField(field)) {
      if (isViewOnly) {
        setSaveToast('View-only recipients cannot modify or sign fields.');
        setTimeout(() => setSaveToast(null), 3000);
      }
      return;
    }
    setActivePurposeField(field);
    const signerLabel = getSignerLabel(field.signerId);
    const preferredSignerName =
      resolvedViewerDisplayName && resolvedViewerDisplayName !== 'Guest User'
        ? resolvedViewerDisplayName
        : signerLabel && signerLabel !== 'Counterparty' && signerLabel !== 'Prefill by you'
          ? signerLabel
          : 'Authorized Signer';

    if (field.type === 'signature' || field.type === 'initial') {
      setSigDataUrl(field.signatureDataUrl || null);
      setSigTypedName(field.value?.replace(/^Signed: /, '') || preferredSignerName);
      setSigMode('type');
    } else if (field.type === 'checkbox') {
      setCheckboxSize(field.checkboxSize || 'md');
      setCheckboxLabel(field.value || 'I confirm and agree to terms');
    } else if (field.type === 'company') {
      if (field.value && field.value.includes(' | ')) {
        const parts = field.value.split(' | ');
        setCompName(parts[0] || 'StealthRelay');
        setCompAddress(parts[1] || 'Zero-Knowledge Sovereign Enclave');
        setCompEmail(parts[2] || 'legal@stealthrelay.com');
        setCompZip(parts[3] || 'SR-2026');
      } else {
        setCompName('StealthRelay');
        setCompAddress('Zero-Knowledge Sovereign Enclave');
        setCompEmail('legal@stealthrelay.com');
        setCompZip('SR-2026');
      }
    } else if (field.type === 'email') {
      const s = localSigners.find(si => si.id === field.signerId);
      setEmailValue(field.value || s?.email || session?.user?.email || '');
    } else if (field.type === 'date') {
      setGenericText(field.value || new Date().toISOString().split('T')[0]);
    } else {
      setGenericText(field.value || '');
    }
  };

  const handleQuickCreateSignature = () => {
    if (isViewOnly) {
      setSaveToast('View-only recipients cannot sign this document.');
      setTimeout(() => setSaveToast(null), 3000);
      return;
    }
    const existingSig =
      fields.find(
        (f) =>
          f.type === 'signature' &&
          canInteractWithField(f) &&
          !f.signatureDataUrl &&
          !f.value?.startsWith('Signed:')
      ) ||
      fields.find((f) => f.type === 'signature' && canInteractWithField(f));

    if (existingSig) {
      if (existingSig.page && existingSig.page !== currentPage) {
        setCurrentPage(existingSig.page);
      }
      setSelectedFieldId(existingSig.id);
      handleOpenFieldPurpose(existingSig);
      return;
    }

    const newField: SignerField = {
      id: `field-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: 'signature',
      signerId: currentSignerId || localSigners[0]?.id || 'guest',
      page: currentPage,
      x: 12,
      y: 74,
      width: 22,
      height: 7,
      required: true,
      value: '',
    };
    setSelfPlacedFieldIds((prev) => [...prev, newField.id]);
    setFields((prev) => [...prev, newField]);
    setSelectedFieldId(newField.id);
    handleOpenFieldPurpose(newField);
  };

  const placeElementOnCurrentPage = (type: FieldType, x = 14, y = 72) => {
    if (isViewOnly) {
      setSaveToast('View-only recipients cannot place fields.');
      setTimeout(() => setSaveToast(null), 3000);
      return;
    }
    const item = STREAMLINED_FIELDS.find((f) => f.type === type) || STREAMLINED_FIELDS[0];
    const targetOwnerId = isRecipientMode
      ? (currentSignerId || localSigners[0]?.id || 'guest')
      : activeSignerId;
    const newField: SignerField = {
      id: `field-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      signerId: targetOwnerId,
      page: currentPage,
      x: Math.max(1, Math.min(x, 100 - item.defaultWidth)),
      y: Math.max(1, Math.min(y, 100 - item.defaultHeight)),
      width: item.defaultWidth,
      height: item.defaultHeight,
      required: true,
      value: type === 'date' ? new Date().toISOString().split('T')[0] : '',
      checkboxSize: type === 'checkbox' ? 'md' : undefined,
    };
    if (isRecipientMode) {
      setSelfPlacedFieldIds((prev) => [...prev, newField.id]);
    }
    setFields((prev) => [...prev, newField]);
    setSelectedFieldId(newField.id);
    if (isRecipientMode) {
      handleOpenFieldPurpose(newField);
    }
  };

  // Save purpose execution back to field
  const handleSaveFieldPurpose = () => {
    if (!activePurposeField) return;
    
    let finalValue = activePurposeField.value;
    let finalSig = activePurposeField.signatureDataUrl;
    let finalSize = activePurposeField.checkboxSize;

    if (activePurposeField.type === 'signature' || activePurposeField.type === 'initial') {
      if (sigMode === 'type' && sigTypedName.trim()) {
        finalSig = generateTypedSigDataUrl(sigTypedName.trim(), selectedHandwritingStyle) || undefined;
        finalValue = `Signed: ${sigTypedName.trim()}`;
      } else if (sigMode === 'upload' && sigDataUrl) {
        finalSig = sigDataUrl;
        finalValue = sigTypedName ? `Signed: ${sigTypedName}` : 'Signed (Image)';
      } else {
        finalSig = (sigDataUrl || activePurposeField.signatureDataUrl) || undefined;
        finalValue = sigTypedName ? `Signed: ${sigTypedName}` : 'Signed';
      }
    } else if (activePurposeField.type === 'checkbox') {
      finalValue = checkboxLabel;
      finalSize = checkboxSize;
    } else if (activePurposeField.type === 'company') {
      finalValue = `${compName} | ${compAddress} | ${compEmail} | ${compZip}`;
    } else if (activePurposeField.type === 'email') {
      finalValue = emailValue;
    } else {
      finalValue = genericText;
    }

    setFields(prev => prev.map(f => {
      if (f.id === activePurposeField.id) {
        return {
          ...f,
          value: finalValue,
          signatureDataUrl: finalSig,
          checkboxSize: finalSize
        };
      }
      return f;
    }));

    setActivePurposeField(null);
  };

  // Sync back to parent (guarded against re-render loop)
  const onSaveFieldsRef = useRef(onSaveFields);
  useEffect(() => {
    onSaveFieldsRef.current = onSaveFields;
  }, [onSaveFields]);

  const prevFieldsJsonRef = useRef(JSON.stringify(fields));
  useEffect(() => {
    const currentJson = JSON.stringify(fields);
    if (prevFieldsJsonRef.current !== currentJson) {
      prevFieldsJsonRef.current = currentJson;
      onSaveFieldsRef.current?.(fields);
    }
  }, [fields]);

  // Click on Canvas background or paper: simply deselect currently active field (No duplicate creation)
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('.canvas-field-box')) {
      return;
    }
    setSelectedFieldId(null);
  };

  // Keyboard shortcut: Delete or Backspace key removes the currently selected field
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl && 
        (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || (activeEl as HTMLElement).isContentEditable)
      ) {
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedFieldId) {
        if (isRecipientMode && !selfPlacedFieldIds.includes(selectedFieldId)) {
          return;
        }
        e.preventDefault();
        setFields(prev => prev.filter(f => f.id !== selectedFieldId));
        setSelectedFieldId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFieldId, isRecipientMode, selfPlacedFieldIds]);

  // Drag and drop from Right Palette onto Canvas
  const handleDragStartFromPalette = (e: React.DragEvent, type: FieldType) => {
    if (isViewOnly) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', type);
    setActiveTool(type);
  };

  const handleDragOverCanvas = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDropOnCanvas = (e: React.DragEvent) => {
    e.preventDefault();
    if (isViewOnly) return;
    const type = e.dataTransfer.getData('text/plain') as FieldType;
    if (!type || !docContainerRef.current) return;

    const targetSigner = localSigners.find(s => s.id === activeSignerId);
    if (!isRecipientMode && targetSigner && (targetSigner.role === 'viewer' || targetSigner.actionRole === 'receives_copy')) {
      setSaveToast('View-only recipients cannot have fields assigned. Select a Signer, Approver, or Assistant.');
      setTimeout(() => setSaveToast(null), 3200);
      return;
    }

    const rect = docContainerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    placeElementOnCurrentPage(type, x, y);
  };

  // Canvas Dragging of Placed Field (Ultra-responsive 1:1 mouse movement without CSS latency)
  const handleFieldMouseDown = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedFieldId(id);
    if (isRecipientMode && !selfPlacedFieldIds.includes(id)) {
      return;
    }
    setDraggingFieldId(id);
    draggingFieldIdRef.current = id;

    if (docContainerRef.current) {
      const rect = docContainerRef.current.getBoundingClientRect();
      const currentMouseXPercent = ((e.clientX - rect.left) / rect.width) * 100;
      const currentMouseYPercent = ((e.clientY - rect.top) / rect.height) * 100;
      const targetField = fieldsRef.current.find(f => f.id === id);
      if (targetField) {
        const offset = {
          x: currentMouseXPercent - targetField.x,
          y: currentMouseYPercent - targetField.y
        };
        dragOffsetRef.current = offset;
      }
    }
  };

  // High-frequency window tracking for instantaneous mouse following
  useEffect(() => {
    if (!draggingFieldId) return;

    const onWindowMouseMove = (e: MouseEvent) => {
      const activeId = draggingFieldIdRef.current;
      if (!activeId || !docContainerRef.current) return;

      const rect = docContainerRef.current.getBoundingClientRect();
      const currentMouseXPercent = ((e.clientX - rect.left) / rect.width) * 100;
      const currentMouseYPercent = ((e.clientY - rect.top) / rect.height) * 100;

      const targetField = fieldsRef.current.find(f => f.id === activeId);
      if (!targetField) return;

      const rawX = currentMouseXPercent - dragOffsetRef.current.x;
      const rawY = currentMouseYPercent - dragOffsetRef.current.y;

      // 1. Crisp Snap to 0.5% grid
      let snappedX = Math.round(rawX * 2) / 2;
      let snappedY = Math.round(rawY * 2) / 2;

      let guideX: number | undefined = undefined;
      let guideY: number | undefined = undefined;

      // 2. Magnetic Alignment snapping to neighboring fields
      for (const other of fieldsRef.current) {
        if (other.id === activeId) continue;
        if (Math.abs(snappedX - other.x) < 1.5) {
          snappedX = other.x;
          guideX = other.x;
        }
        if (Math.abs(snappedY - other.y) < 1.5) {
          snappedY = other.y;
          guideY = other.y;
        }
      }

      setAlignmentGuides(guideX !== undefined || guideY !== undefined ? { x: guideX, y: guideY } : null);

      const newX = Math.max(0, Math.min(snappedX, 100 - targetField.width));
      const newY = Math.max(0, Math.min(snappedY, 100 - targetField.height));

      setFields(prev => prev.map(f => f.id === activeId ? { ...f, x: newX, y: newY } : f));
    };

    const onWindowMouseUp = () => {
      setDraggingFieldId(null);
      draggingFieldIdRef.current = null;
      setAlignmentGuides(null);
    };

    window.addEventListener('mousemove', onWindowMouseMove, { passive: false });
    window.addEventListener('mouseup', onWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
    };
  }, [draggingFieldId]);

  // High-frequency resize tracking for placed fields
  const handleResizeMouseDown = (field: SignerField, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (isRecipientMode && !selfPlacedFieldIds.includes(field.id)) return;
    setSelectedFieldId(field.id);
    setResizingFieldId(field.id);
    resizeStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      width: field.width || 20,
      height: field.height || 6,
    };
  };

  useEffect(() => {
    if (!resizingFieldId) return;
    const onResizeMove = (e: MouseEvent) => {
      if (!docContainerRef.current || !resizeStartRef.current) return;
      const rect = docContainerRef.current.getBoundingClientRect();
      const deltaW = ((e.clientX - resizeStartRef.current.mouseX) / rect.width) * 100;
      const deltaH = ((e.clientY - resizeStartRef.current.mouseY) / rect.height) * 100;
      const nextWidth = Math.max(8, Math.min(85, Math.round((resizeStartRef.current.width + deltaW) * 2) / 2));
      const nextHeight = Math.max(4, Math.min(60, Math.round((resizeStartRef.current.height + deltaH) * 2) / 2));
      setFields(prev => prev.map(f => (f.id === resizingFieldId ? { ...f, width: nextWidth, height: nextHeight } : f)));
    };
    const onResizeUp = () => {
      setResizingFieldId(null);
      resizeStartRef.current = null;
    };
    window.addEventListener('mousemove', onResizeMove);
    window.addEventListener('mouseup', onResizeUp);
    return () => {
      window.removeEventListener('mousemove', onResizeMove);
      window.removeEventListener('mouseup', onResizeUp);
    };
  }, [resizingFieldId]);

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    // Window mousemove handles real-time 1:1 drag tracking
  };

  const handleCanvasMouseUp = () => {
    setDraggingFieldId(null);
    draggingFieldIdRef.current = null;
    setAlignmentGuides(null);
  };

  // Delete a placed field
  const handleDeleteField = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isRecipientMode && !selfPlacedFieldIds.includes(id)) return;
    setFields(prev => prev.filter(f => f.id !== id));
    if (selectedFieldId === id) setSelectedFieldId(null);
  };

  // Toggle Checkbox direct click
  const handleToggleCheckbox = (field: SignerField, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canInteractWithField(field)) return;
    const nextVal = field.value === 'checked' ? '' : 'checked';
    setFields(prev => prev.map(f => f.id === field.id ? { ...f, value: nextVal } : f));
  };

  // Cycle Checkbox size (sm -> md -> lg -> xl -> sm)
  const handleCycleCheckboxSize = (field: SignerField, e: React.MouseEvent) => {
    e.stopPropagation();
    if (isViewOnly) return;
    const sizes: ('sm' | 'md' | 'lg' | 'xl')[] = ['sm', 'md', 'lg', 'xl'];
    const currentIdx = sizes.indexOf(field.checkboxSize || 'md');
    const nextSize = sizes[(currentIdx + 1) % sizes.length];
    setFields(prev => prev.map(f => f.id === field.id ? { ...f, checkboxSize: nextSize } : f));
  };


  // Manual Save Handler
  const handleManualSave = () => {
    if (isViewOnly) return;
    setIsSaving(true);
    onSaveFields(fields);
    setSaveToast('✓ Document & placed fields saved successfully');
    setTimeout(() => {
      setIsSaving(false);
      setSaveToast(null);
    }, 2500);
  };

  // Open Customize & Send Modal or Complete Signing
  const handleOpenSendModal = () => {
    if (isViewOnly) {
      setSaveToast('View-only recipients cannot sign or modify this document.');
      setTimeout(() => setSaveToast(null), 3500);
      return;
    }
    if (isRecipientMode) {
      if (!isApprover) {
        const hasSignedSignature = fields.some(
          (f) =>
            f.type === 'signature' &&
            canInteractWithField(f) &&
            (Boolean(f.signatureDataUrl) || Boolean(f.value?.startsWith('Signed:')))
        );
        if (!hasSignedSignature) {
          handleQuickCreateSignature();
          setSaveToast('Create & affix your signature (Type, Draw, or Upload) before completing.');
          setTimeout(() => setSaveToast(null), 3500);
          return;
        }
      }
      onSaveFields(fields);
      if (onCompleteSigning) onCompleteSigning(fields, localSigners);
      return;
    }
    onSaveFields(fields);
    if (isSelfSigning) {
      if (onCompleteSigning) onCompleteSigning(fields, localSigners);
      return;
    }
    if (localSigners.length === 0 || localSigners.some((s) => !s.email || !s.email.trim())) {
      setSaveToast('Please add at least one recipient email before sending.');
      setTimeout(() => setSaveToast(null), 3500);
      return;
    }
    const missingSigSigner = localSigners.find((s) => {
      const perm = getRecipientPermissionMeta(s.actionRole, s.role);
      if (!perm.canSign) return false;
      return !fields.some((f) => f.signerId === s.id && f.type === 'signature');
    });
    if (missingSigSigner) {
      setSaveToast(`Signer "${missingSigSigner.name || missingSigSigner.email}" requires at least one Signature field.`);
      setTimeout(() => setSaveToast(null), 4000);
      return;
    }
    setIsSendModalOpen(true);
  };

  // Final Confirmed Dispatch Trigger
  const handleConfirmSend = (later = false, scheduledAt?: number) => {
    if (localSigners.length === 0) {
      setSaveToast('At least one recipient is required.');
      setTimeout(() => setSaveToast(null), 3500);
      return;
    }
    const requiresEmail =
      distributionMethod === 'email' ||
      recipientAuthRequirement !== 'none' ||
      localSigners.some((s) => s.authType && s.authType !== 'none');
    if (requiresEmail && localSigners.some((s) => !s.email || !s.email.trim())) {
      setSaveToast('Email address is required for recipients when email delivery or authentication is enabled.');
      setTimeout(() => setSaveToast(null), 4000);
      return;
    }

    const activeTpl =
      availableEmailTemplates.find((t) => t.id === selectedEmailTemplateId) ||
      availableEmailTemplates[0] ||
      DEFAULT_EMAIL_TEMPLATES[0];

    setIsSendModalOpen(false);
    onSaveFields(fields);
    if (onSendEnvelope) {
      onSendEnvelope(fields, later, scheduledAt, localSigners, {
        documentTitle: docTitle.trim() || initialTitle,
        templateId: selectedEmailTemplateId,
        emailSubject: customEmailSubject,
        customMessage: customEmailMessage,
        customHeading: activeTpl.heading,
        customGreeting: activeTpl.greeting,
        customButtonText: activeTpl.buttonText,
        customFootnote: activeTpl.footnoteNotice,
        expiresInDays: linkExpiresInDays,
        distributionMethod,
        replyToEmail: replyToEmail.trim() || undefined,
        allowRecipientAddEmail: allowRecipientAddEmailState,
        securitySettings: {
          documentAccess: documentAccessControl,
          recipientAuth: recipientAuthRequirement,
        },
      });
    } else if (onCompleteSigning) {
      onCompleteSigning(fields, localSigners);
    }
  };

  // Helper to Download Document as PDF via browser print rendering
  const handleDownloadPdf = () => {
    setIsActionsDropdownOpen(false);
    window.print();
  };

  // Helper to Export Document as Microsoft Word .doc
  const handleExportDoc = () => {
    setIsActionsDropdownOpen(false);
    const docHtml = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <title>${docTitle}</title>
      </head>
      <body style="font-family: Arial, sans-serif; font-size: 11pt; color: #111111; line-height: 1.6; padding: 24px;">
        <div style="border-bottom: 2px solid #111111; padding-bottom: 12px; margin-bottom: 20px;">
          <h1 style="font-size: 20pt; margin: 0; text-transform: uppercase;">${docTitle}</h1>
          <p style="font-size: 9pt; color: #666; margin: 4px 0 0 0;">CONFIDENTIAL DOCUMENT • GENERATED VIA STEALTHRELAY ENCLAVE</p>
        </div>
        <div>
          ${contentHtmlOrText || '<p>StealthRelay Encrypted Agreement</p>'}
        </div>
      </body>
      </html>
    `;
    const blob = new Blob(['\ufeff' + docHtml], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${docTitle.replace(/\s+/g, '_')}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setSaveToast('Document exported as .doc file');
    setTimeout(() => setSaveToast(null), 3000);
  };

  // Add Recipient Handler
  const handleAddRecipient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRecipientEmail.trim()) return;

    const mappedActionRole: RecipientAction =
      newRecipientRole === 'viewer'
        ? 'receives_copy'
        : newRecipientRole === 'approver'
          ? 'approver'
          : 'needs_to_sign';

    const newSigner: DocumentSigner = {
      id: `signer-${Date.now()}`,
      name: newRecipientName.trim() || newRecipientEmail.split('@')[0],
      email: newRecipientEmail.trim().toLowerCase(),
      role: newRecipientRole,
      actionRole: mappedActionRole,
      status: 'pending',
      authType: 'email_otp'
    };

    setLocalSigners(prev => [...prev, newSigner]);
    if (!isRecipientMode) {
      setActiveSignerId(newSigner.id);
    }
    setNewRecipientName('');
    setNewRecipientEmail('');
    setIsAddRecipientModalOpen(false);
  };

  // Remove Recipient
  const handleRemoveRecipient = (signerId: string) => {
    if (localSigners.length <= 1) return;
    setLocalSigners(prev => prev.filter(s => s.id !== signerId));
    if (activeSignerId === signerId) {
      setActiveSignerId(localSigners[0]?.id || 'prefill');
    }
    // Re-assign fields that belonged to removed signer to first signer
    setFields(prev => prev.map(f => f.signerId === signerId ? { ...f, signerId: localSigners[0]?.id || 'prefill' } : f));
  };

  // Confirm Send Later
  const handleConfirmSendLater = () => {
    const scheduledDateTime = new Date(`${scheduleDate}T${scheduleTime}:00`);
    const scheduledTimestamp = scheduledDateTime.getTime();
    setIsSendLaterModalOpen(false);
    handleConfirmSend(true, scheduledTimestamp);
  };

  const handleViewerNameInputChange = (nextName: string) => {
    if (session?.user) return;
    onViewerDisplayNameChange?.(nextName);
    if (isRecipientMode && currentSignerId) {
      setLocalSigners((prev) =>
        prev.map((s) => (s.id === currentSignerId ? { ...s, name: nextName } : s))
      );
    }
  };

  return (
    <div 
      className="flex flex-col h-screen w-full bg-[#EEF0F4] text-[#111111] font-sans select-none overflow-hidden"
      onMouseMove={handleCanvasMouseMove}
      onMouseUp={handleCanvasMouseUp}
    >
      {/* ======================================================== */}
      {/* 1. TOP NAVBAR (Clear Navigation + Writer/Sheet Public Header) */}
      {/* ======================================================== */}
      <header className="min-h-14 py-1.5 border-b border-[#E1E4E8] bg-white px-3 sm:px-5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 shrink-0 z-30">
        
        {/* Left Section: Brand Logo & Hub link (Recipient Mode) or Back to Dashboard (Sender Mode) */}
        <div className="flex items-center gap-2.5 min-w-0">
          {isRecipientMode ? (
            <div className="flex items-center gap-2.5 min-w-0">
              {Boolean(session?.user) && (
                <a
                  href="/stealthsign"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[#E8E5DC] hover:bg-[#FAF8F5] text-xs font-semibold text-[#111111] transition shrink-0"
                  title="Return to Stealth Sign Hub"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">Stealth Sign Hub</span>
                </a>
              )}
              {brandConfig.logoDataUrl ? (
                <img
                  src={brandConfig.logoDataUrl}
                  alt={brandConfig.brandName}
                  className="h-8 w-auto max-w-[120px] object-contain rounded-lg border border-slate-200 bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
              )}
              <div className="hidden sm:flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold tracking-tight text-[#111111] truncate">
                    {brandConfig.brandName}
                  </span>
                  <span className="hidden 2xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                    <Lock className="w-2.5 h-2.5" /> End-to-end encrypted
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-500 max-w-[200px] truncate">
                  Stealth Sign • {docTitle}
                </span>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition cursor-pointer shadow-2xs hover:border-slate-300"
                title="Exit editor and return to Stealth Sign Documents list"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-700" />
                <span>Dashboard</span>
              </button>

              {/* Breadcrumb Navigation */}
              <div className="hidden sm:flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={onCancel}
                  className="text-slate-500 hover:text-slate-900 font-medium transition cursor-pointer"
                >
                  Stealth Sign
                </button>
                <span className="text-slate-300">/</span>
                <span className="text-slate-500 font-medium">Documents</span>
                <span className="text-slate-300">/</span>
                
                {/* Inline editable document title */}
                <input
                  id="sign-canvas-doc-title-input"
                  type="text"
                  value={docTitle}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setDocTitle(nextTitle);
                    onTitleChange?.(nextTitle);
                  }}
                  className="text-xs font-bold text-[#111111] hover:bg-slate-100 focus:bg-white px-2 py-1 rounded-md border border-transparent focus:border-slate-300 focus:outline-none max-w-[180px] md:max-w-[240px] truncate"
                  title="Click to rename document"
                />
              </div>
            </>
          )}

          <div className="h-4 w-[1px] bg-slate-200 shrink-0" />

          {/* Sidebar Toggle */}
          <button
            type="button"
            onClick={() => setIsLeftSidebarOpen(!isLeftSidebarOpen)}
            className={`p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0 ${
              isLeftSidebarOpen ? 'bg-slate-100 text-slate-900' : ''
            }`}
            title="Toggle Documents Pages Thumbnail Sidebar"
          >
            <Sidebar className="w-4 h-4" />
          </button>

          {/* Page Counter */}
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 text-slate-600"
              title="Previous Page"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-mono px-2 py-0.5 bg-slate-50 border border-slate-200 rounded">
              {currentPage}
            </span>
            <span className="text-xs text-slate-500 font-mono">of {totalPages}</span>
            <button
              type="button"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 text-slate-600"
              title="Next Page"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom & View Controls */}
          <div className="hidden 2xl:flex items-center gap-1 text-slate-600 shrink-0">
            <button
              type="button"
              onClick={() => setZoomLevel(Math.max(60, zoomLevel - 10))}
              className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono w-10 text-center">{zoomLevel}%</span>
            <button
              type="button"
              onClick={() => setZoomLevel(Math.min(150, zoomLevel + 10))}
              className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="p-1.5 rounded hover:bg-slate-100 cursor-pointer"
              title="Print Document"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Section: Permission Pill + Display Name + Identity Pill (Recipient Mode) or Save/Actions/Send */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-start xl:justify-end min-w-0 max-w-full">
          {isRecipientMode && (
            <>
              <span
                id="sign-permission-badge"
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                  effectivePermission === 'view_only'
                    ? 'bg-neutral-100 text-neutral-700 border-neutral-200'
                    : effectivePermission === 'approve'
                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                      : effectivePermission === 'manage_recipients'
                        ? 'bg-purple-50 text-purple-800 border-purple-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {permissionBadgeLabel}
              </span>

              <input
                id="sign-viewer-name-input"
                type="text"
                value={session?.user ? resolvedViewerDisplayName : (viewerDisplayName ?? '')}
                onChange={(e) => handleViewerNameInputChange(e.target.value)}
                readOnly={Boolean(session?.user)}
                placeholder="Your name"
                aria-label="Recipient display name"
                className="text-xs font-medium bg-[#FAF8F5] border border-[#E8E5DC] rounded-lg px-2.5 py-1.5 w-24 sm:w-32 focus:outline-none focus:border-[#111111]"
              />

              <span
                id="sign-viewer-identity-pill"
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border ${
                  session?.user?.email
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-neutral-100 text-neutral-800 border-neutral-200'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="max-w-[130px] truncate">{resolvedViewerIdentityLabel}</span>
              </span>

              {!isViewOnly && onRejectDocument && (
                <button
                  type="button"
                  onClick={onRejectDocument}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer"
                >
                  Reject
                </button>
              )}
            </>
          )}
          
          {/* SAVE CHANGES BUTTON (hidden for view-only copy recipients) */}
          {!isViewOnly && (
            <button
              type="button"
              onClick={handleManualSave}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-700 bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
              title="Save changes to document and placed fields"
            >
              {isSaving ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Saved</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5 text-neutral-300" />
                  <span>Save</span>
                </>
              )}
            </button>
          )}

          {!isRecipientMode && (
            <button
              type="button"
              onClick={() => setIsEditingDocumentText((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer shadow-2xs ${
                isEditingDocumentText
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-800'
              }`}
              title="Edit template/document text directly"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isEditingDocumentText ? 'Done Editing' : 'Edit Document'}</span>
            </button>
          )}

          {/* View-Only Actions vs Interactive Actions */}
          {isViewOnly ? (
            <>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-semibold transition cursor-pointer shadow-2xs"
              >
                <Eye className="w-3.5 h-3.5 text-neutral-600" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Download PDF</span>
              </button>
            </>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsActionsDropdownOpen(!isActionsDropdownOpen)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-neutral-800 text-xs font-semibold transition cursor-pointer shadow-2xs"
              >
                <span>Actions</span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
              </button>

              {isActionsDropdownOpen && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setIsActionsDropdownOpen(false)} 
                  />
                  <div className="absolute right-0 top-full mt-1 w-48 rounded-2xl border border-neutral-200 bg-white shadow-xl z-50 p-1.5 text-xs text-left animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => {
                        setIsActionsDropdownOpen(false);
                        setIsPreviewModalOpen(true);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-medium text-neutral-800 transition flex items-center gap-2 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-neutral-600" />
                      <span>Preview Document</span>
                    </button>
                    {!isRecipientMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsActionsDropdownOpen(false);
                          const nextP = totalPages + 1;
                          setTotalPages(nextP);
                          setCurrentPage(nextP);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-medium text-neutral-800 transition flex items-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-neutral-600" />
                        <span>Add New Page</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-medium text-neutral-800 transition flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-neutral-600" />
                      <span>Download as PDF (.pdf)</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportDoc}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-medium text-neutral-800 transition flex items-center gap-2 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-neutral-600" />
                      <span>Export Document (.doc)</span>
                    </button>
                    {!isRecipientMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsActionsDropdownOpen(false);
                          setFields([]);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 font-medium text-rose-700 transition flex items-center gap-2 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        <span>Clear All Fields</span>
                      </button>
                    )}
                    {!isRecipientMode && onEditDocuments && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsActionsDropdownOpen(false);
                          onEditDocuments();
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-medium text-neutral-800 transition flex items-center gap-2 border-t border-neutral-100 mt-1 cursor-pointer"
                      >
                        <Layers className="w-3.5 h-3.5 text-neutral-600" />
                        <span>Edit Document Files</span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Brand Black Send Split Button / Execute Signature CTA */}
          {isRecipientMode ? (
            !isViewOnly && (
              <button
                id="sign-execute-signature-btn"
                type="button"
                onClick={handleOpenSendModal}
                className="px-4 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
              >
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isApprover ? 'Approve Document' : 'Execute Signature'}</span>
              </button>
            )
          ) : (
            <div className="relative inline-flex rounded-xl shadow-xs">
            <button
              type="button"
              onClick={handleOpenSendModal}
              className="px-4 py-1.5 bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-l-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
            >
              <Send className="w-3.5 h-3.5 text-neutral-300" />
              <span>{isSelfSigning ? 'Complete & Sign' : 'Send'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSendDropdownOpen(!isSendDropdownOpen)}
              className="px-2.5 py-1.5 bg-[#1c1c1c] hover:bg-black text-white text-xs rounded-r-xl border-l border-neutral-700 transition cursor-pointer"
              title="Schedule dispatch / Send later options"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {isSendDropdownOpen && (
              <>
                <div 
                  className="fixed inset-0 z-40" 
                  onClick={() => setIsSendDropdownOpen(false)} 
                />
                <div className="absolute right-0 top-full mt-1.5 w-52 rounded-2xl border border-neutral-200 bg-white shadow-xl z-50 p-1.5 text-xs text-left animate-in fade-in zoom-in-95 duration-150">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSendDropdownOpen(false);
                      setIsSendModalOpen(true);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-semibold text-neutral-900 transition flex items-center gap-2 cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-neutral-700" />
                    <span>Customize &amp; Send Email</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSendDropdownOpen(false);
                      handleConfirmSend(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-semibold text-neutral-900 transition flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 text-neutral-700" />
                    <span>Send Immediately</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSendDropdownOpen(false);
                      setIsSendLaterModalOpen(true);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl hover:bg-neutral-100 font-semibold text-neutral-900 transition flex items-center gap-2 cursor-pointer"
                  >
                    <CalendarClock className="w-3.5 h-3.5 text-neutral-700" />
                    <span>Schedule for Later...</span>
                  </button>
                </div>
              </>
            )}
          </div>
          )}

        </div>
      </header>

      {/* Save Changes Toast Notification */}
      {saveToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#111111] border border-neutral-700 text-white text-xs px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
          <Check className="w-4 h-4 text-emerald-400" />
          <span className="font-medium">{saveToast}</span>
        </div>
      )}



      {/* ======================================================== */}
      {/* 2. MAIN WORKSPACE AREA                                   */}
      {/* ======================================================== */}
      <div className="flex-1 flex overflow-hidden relative">
        
        {/* ------------------------------------------------------ */}
        {/* LEFT SIDEBAR: Page Thumbnails                          */}
        {/* ------------------------------------------------------ */}
        {isLeftSidebarOpen && (
          <aside className="w-48 bg-white border-r border-[#E1E4E8] flex flex-col shrink-0 overflow-y-auto p-3 space-y-3 z-10">
            <div className="flex items-center justify-between pb-1 border-b border-slate-100">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Pages ({totalPages})
              </span>
              <span className="text-[10px] font-mono text-neutral-800 font-bold">A4 Standard</span>
            </div>

            {/* + Add Page Button (Sender only) */}
            {!isRecipientMode && (
              <button
                type="button"
                onClick={() => {
                  const nextP = totalPages + 1;
                  setTotalPages(nextP);
                  setCurrentPage(nextP);
                }}
                className="w-full py-2 px-3 border border-dashed border-neutral-300 hover:border-black rounded-xl text-xs font-semibold text-neutral-700 hover:text-black flex items-center justify-center gap-1.5 transition cursor-pointer bg-neutral-50 hover:bg-white shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Page</span>
              </button>
            )}

            {/* Dynamic Page Thumbnails */}
            <div className="space-y-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <div
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`rounded-xl border-2 p-2 transition cursor-pointer flex flex-col items-center gap-1.5 relative group ${
                    currentPage === pageNum 
                      ? 'border-neutral-900 bg-neutral-50 shadow-xs ring-2 ring-neutral-900/10' 
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  {!isRecipientMode && totalPages > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFields(prev => prev.filter(f => f.page !== pageNum).map(f => f.page > pageNum ? { ...f, page: f.page - 1 } : f));
                        setTotalPages(prev => Math.max(1, prev - 1));
                        if (currentPage >= pageNum) {
                          setCurrentPage(prev => Math.max(1, prev - 1));
                        }
                      }}
                      title={`Delete Page ${pageNum}`}
                      className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 p-1 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-md transition text-[10px] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                  <div className="w-28 h-36 bg-white border border-slate-200 shadow-2xs rounded p-1.5 flex flex-col justify-between overflow-hidden pointer-events-none text-[5px] text-slate-400">
                    <div className="space-y-1">
                      <div className="h-1 bg-slate-300 w-3/4 rounded" />
                      <div className="h-0.5 bg-slate-200 w-1/2 rounded" />
                      <div className="h-0.5 bg-slate-100 w-full rounded" />
                      <div className="h-0.5 bg-slate-100 w-4/5 rounded" />
                    </div>
                    <div className="flex justify-between items-end border-t border-slate-100 pt-1">
                      <span className="font-mono">Page {pageNum}</span>
                      <div className="w-4 h-2 bg-neutral-300 rounded" />
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-slate-700">Page {pageNum}</span>
                </div>
              ))}
            </div>
          </aside>
        )}

        {/* ------------------------------------------------------ */}
        {/* CENTER VIEWPORT: Document Canvas (Paper-like Sheet)    */}
        {/* ------------------------------------------------------ */}
        <main 
          className="flex-1 overflow-auto py-8 px-4 flex justify-center items-start bg-[#EEF0F4] relative"
          onClick={handleCanvasClick}
          onDragOver={handleDragOverCanvas}
          onDrop={handleDropOnCanvas}
        >
          <div
            ref={docContainerRef}
            style={{
              transform: `scale(${zoomLevel / 100})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease-out'
            }}
            className="w-[794px] min-h-[1123px] bg-white shadow-2xl rounded-sm p-14 relative text-[#111111] select-text transition-shadow border border-[#E1E4E8]"
          >
            {isEditingDocumentText && !isRecipientMode && (
              <div className="mb-4 p-2 rounded-xl bg-[#FAF8F5] border border-[#E8E5DC] flex flex-wrap items-center gap-1.5 sticky top-2 z-30 shadow-xs">
                <span className="text-[11px] font-bold text-emerald-700 px-2">Stealth Writer Inline Editor:</span>
                <button type="button" onClick={() => document.execCommand('bold')} className="px-2 py-1 rounded-lg bg-white border border-[#E8E5DC] text-xs font-bold cursor-pointer">B</button>
                <button type="button" onClick={() => document.execCommand('italic')} className="px-2 py-1 rounded-lg bg-white border border-[#E8E5DC] text-xs italic cursor-pointer">I</button>
                <button type="button" onClick={() => document.execCommand('underline')} className="px-2 py-1 rounded-lg bg-white border border-[#E8E5DC] text-xs underline cursor-pointer">U</button>
                <button type="button" onClick={() => document.execCommand('formatBlock', false, 'h2')} className="px-2 py-1 rounded-lg bg-white border border-[#E8E5DC] text-xs font-semibold cursor-pointer">H2</button>
                <button type="button" onClick={() => document.execCommand('insertUnorderedList')} className="px-2 py-1 rounded-lg bg-white border border-[#E8E5DC] text-xs cursor-pointer">List</button>
                <button
                  type="button"
                  onClick={() => setIsEditingDocumentText(false)}
                  className="ml-auto px-3 py-1 rounded-lg bg-[#111111] text-white text-xs font-bold cursor-pointer"
                >
                  Save &amp; Place Fields
                </button>
              </div>
            )}

            {/* Render document text on Page 1 or Clean Page Canvas on subsequent pages */}
            {documentPages.length > 0 ? (
              documentPages[currentPage - 1] ? (
                <div
                  contentEditable={isEditingDocumentText && !isRecipientMode}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    if (!isEditingDocumentText) return;
                    const updated = e.currentTarget.innerHTML;
                    setEditableDocHtml(updated);
                    onContentChange?.(updated);
                  }}
                  className={`prose prose-sm max-w-none text-slate-800 ${
                    isEditingDocumentText ? 'outline-2 outline-emerald-500 rounded-lg p-3 bg-emerald-50/10' : 'pointer-events-none'
                  }`}
                  dangerouslySetInnerHTML={{ __html: currentPage === 1 && editableDocHtml ? editableDocHtml : documentPages[currentPage - 1] }}
                />
              ) : (
                <div className="space-y-4 pointer-events-none select-none">
                  <div className="flex justify-between items-center border-b border-neutral-200 pb-3 text-xs text-neutral-500 font-mono">
                    <span className="font-bold text-neutral-800">{docTitle} — Page {currentPage}</span>
                    <span>StealthRelay Encrypted Document</span>
                  </div>
                  <div className="min-h-[780px] border border-dashed border-neutral-200 rounded-xl p-8 flex flex-col items-center justify-start text-center">
                    <FileText className="w-10 h-10 text-neutral-300 mb-2 mt-20" />
                    <p className="font-bold text-neutral-700 text-sm">Document Page {currentPage}</p>
                    <p className="text-xs text-neutral-400 max-w-sm mt-1">
                      Drag and drop fields (Signatures, Text, Dates, Checkboxes) from the right sidebar anywhere onto this page.
                    </p>
                  </div>
                </div>
              )
            ) : currentPage === 1 ? (
              contentHtmlOrText ? (
                <div
                  contentEditable={isEditingDocumentText && !isRecipientMode}
                  suppressContentEditableWarning
                  onBlur={(e) => {
                    if (!isEditingDocumentText) return;
                    const updated = e.currentTarget.innerHTML;
                    setEditableDocHtml(updated);
                    onContentChange?.(updated);
                  }}
                  className={`prose prose-sm max-w-none text-slate-800 ${
                    isEditingDocumentText ? 'outline-2 outline-emerald-500 rounded-lg p-3 bg-emerald-50/10' : 'pointer-events-none'
                  }`}
                  dangerouslySetInnerHTML={{ __html: editableDocHtml || contentHtmlOrText }}
                />
              ) : (
                <div className="space-y-6 pointer-events-none">
                  {/* Clean Invoice Header */}
                  <div className="flex justify-between items-start border-b border-slate-200 pb-6">
                    <div>
                      <h1 className="text-2xl font-black text-slate-900 tracking-tight">TAX INVOICE &amp; AGREEMENT</h1>
                      <p className="text-xs text-slate-500 font-mono mt-1">Ref: INV-2026-0163 • eIDAS Compliant</p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-bold text-slate-900">StealthRelay Sovereign Hub</p>
                      <p className="text-slate-500">Zero-Knowledge Cryptographic Enclave</p>
                      <p className="text-slate-500 font-mono">Date: {new Date().toISOString().split('T')[0]}</p>
                    </div>
                  </div>

                  {/* Recipient Details */}
                  <div className="grid grid-cols-2 gap-6 text-xs py-2">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="font-bold text-slate-500 block mb-1 uppercase tracking-wider text-[10px]">Billed To</span>
                      <p className="font-semibold text-slate-900">Counterparty Organization</p>
                      <p className="text-slate-600">counterparty@partner.com</p>
                      <p className="text-slate-600">Authorized Recipient Address</p>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="font-bold text-slate-500 block mb-1 uppercase tracking-wider text-[10px]">Terms of Service</span>
                      <p className="text-slate-700">Dedicated service agreement prepared under StealthRelay zero-knowledge confidentiality policies.</p>
                    </div>
                  </div>

                  {/* Line Item Table */}
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <div className="bg-slate-50 px-4 py-2.5 font-bold text-xs grid grid-cols-6 border-b border-slate-200">
                      <span className="col-span-3">Description</span>
                      <span className="text-center">Qty</span>
                      <span className="text-right">Unit Price</span>
                      <span className="text-right">Total</span>
                    </div>
                    <div className="px-4 py-3 text-xs grid grid-cols-6 border-b border-slate-100">
                      <span className="col-span-3 font-semibold text-slate-900">Dedicated Desk - Banani Hub</span>
                      <span className="text-center text-slate-600">1</span>
                      <span className="text-right text-slate-600 font-mono">BDT 7,000</span>
                      <span className="text-right text-slate-900 font-mono font-bold">BDT 7,000</span>
                    </div>
                  </div>

                  {/* Subtotal */}
                  <div className="flex justify-end pt-2 border-t border-slate-200">
                    <div className="w-64 space-y-1.5 text-right">
                      <div className="flex justify-between text-xs text-slate-600">
                        <span>Subtotal:</span>
                        <span className="font-mono font-bold text-slate-900">BDT 7,000</span>
                      </div>
                      <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                        <span>Total Due:</span>
                        <span className="font-mono text-emerald-700">BDT 7,000</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-20 text-slate-400 text-center text-xs italic">
                    [Place designated counterparty signature, date, and agreement checkboxes below]
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-4 pointer-events-none select-none">
                <div className="flex justify-between items-center border-b border-neutral-200 pb-3 text-xs text-neutral-500 font-mono">
                  <span className="font-bold text-neutral-800">{docTitle} — Page {currentPage}</span>
                  <span>StealthRelay Encrypted Document</span>
                </div>
                <div className="min-h-[780px] border border-dashed border-neutral-200 rounded-xl p-8 flex flex-col items-center justify-start text-center">
                  <FileText className="w-10 h-10 text-neutral-300 mb-2 mt-20" />
                  <p className="font-bold text-neutral-700 text-sm">Document Page {currentPage}</p>
                  <p className="text-xs text-neutral-400 max-w-sm mt-1">
                    Drag and drop fields (Signatures, Text, Dates, Checkboxes) from the right sidebar anywhere onto this page.
                  </p>
                </div>
              </div>
            )}

            {/* Dynamic Alignment Snapping Guidelines */}
            {alignmentGuides?.x !== undefined && (
              <div 
                className="absolute top-0 bottom-0 w-[1.5px] bg-emerald-500/80 z-40 pointer-events-none shadow-xs"
                style={{ left: `${alignmentGuides.x}%` }}
              />
            )}
            {alignmentGuides?.y !== undefined && (
              <div 
                className="absolute left-0 right-0 h-[1.5px] bg-emerald-500/80 z-40 pointer-events-none shadow-xs"
                style={{ top: `${alignmentGuides.y}%` }}
              />
            )}

            {/* Placed Interactive Field Overlays (Filtered for currentPage) */}
            {fields.filter(field => (field.page || 1) === currentPage).map((field) => {
              const signerColor = getSignerColor(field.signerId);
              const isSelected = selectedFieldId === field.id;
              const isDragging = draggingFieldId === field.id;
              const fieldMeta = STREAMLINED_FIELDS.find(f => f.type === field.type) || STREAMLINED_FIELDS[0];
              const IconComp = fieldMeta.icon;

              const isCheckbox = field.type === 'checkbox';
              const isText = field.type === 'text';
              const cbSize = field.checkboxSize || 'md';
              const isChecked = field.value === 'checked';
              const hasValue = Boolean(field.value || field.signatureDataUrl);
              const canModifyField = canInteractWithField(field);
              const canRepositionOrDelete = !isRecipientMode || selfPlacedFieldIds.includes(field.id);

              return (
                <div
                  key={field.id}
                  onMouseDown={(e) => {
                    if (isViewOnly) return;
                    if (!isRecipientMode || canRepositionOrDelete) {
                      handleFieldMouseDown(field.id, e);
                    } else {
                      e.stopPropagation();
                      setSelectedFieldId(field.id);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isRecipientMode && canModifyField) {
                      if (isCheckbox) {
                        handleToggleCheckbox(field, e);
                      } else {
                        handleOpenFieldPurpose(field);
                      }
                    }
                  }}
                  onDoubleClick={() => {
                    if (!isViewOnly && canModifyField) {
                      handleOpenFieldPurpose(field);
                    }
                  }}
                  style={{
                    left: `${field.x}%`,
                    top: `${field.y}%`,
                    width: isCheckbox 
                      ? (cbSize === 'sm' ? '8%' : cbSize === 'md' ? '12%' : cbSize === 'lg' ? '16%' : '20%') 
                      : isText
                      ? `${Math.max(field.width, 36)}%`
                      : `${Math.max(field.width, 16)}%`,
                    minHeight: isCheckbox 
                      ? (cbSize === 'sm' ? '28px' : cbSize === 'md' ? '36px' : cbSize === 'lg' ? '44px' : '52px')
                      : isText
                      ? '60px'
                      : (field.type === 'signature' || field.type === 'initial' ? '36px' : '28px'),
                    borderColor: isSelected && !isViewOnly
                      ? '#111111' 
                      : 'rgba(0, 0, 0, 0.25)',
                    backgroundColor: isSelected && !isViewOnly
                      ? 'rgba(0, 0, 0, 0.02)' 
                      : 'transparent',
                    transition: isDragging ? 'none' : 'box-shadow 0.15s ease, border-color 0.15s ease'
                  }}
                  className={`canvas-field-box absolute group select-none ${
                    isViewOnly
                      ? 'cursor-default z-20'
                      : isDragging
                        ? 'cursor-grabbing z-50'
                        : canRepositionOrDelete
                          ? 'cursor-grab z-20'
                          : canModifyField
                            ? 'cursor-pointer z-20'
                            : 'cursor-default z-20 opacity-90'
                  } ${
                    isSelected && !isViewOnly
                      ? 'border-2 border-neutral-900 rounded-md shadow-xs ring-2 ring-black/15 bg-neutral-900/5'
                      : isViewOnly
                        ? 'border-b border-transparent rounded'
                        : 'border-b border-dashed hover:border-solid hover:border-black/60 rounded'
                  }`}
                >
                  {/* Floating Micro-Toolbar ABOVE Field (hidden in View Only mode and restricted for sender-placed fields in Recipient Mode) */}
                  {!isViewOnly && canModifyField && (
                    <div 
                      className={`absolute -top-8 left-0 flex items-center gap-1.5 bg-[#111111] text-white px-2.5 py-1 rounded-xl shadow-xl text-[11px] z-50 pointer-events-auto whitespace-nowrap transition-all duration-150 ${
                        isSelected || isDragging ? 'opacity-100 scale-100 ring-2 ring-black/40' : 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto scale-95 group-hover:scale-100'
                      }`}
                    >
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: signerColor.bg }} />
                      <span className="font-bold tracking-tight text-neutral-100">{fieldMeta.label}</span>
                      <span className="text-[10px] text-neutral-400 font-mono">({getSignerLabel(field.signerId)})</span>
                      
                      <div className="h-3.5 w-[1px] bg-neutral-700 mx-0.5" />
                      
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenFieldPurpose(field);
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white cursor-pointer font-medium text-[10px] transition"
                        title="Edit field value or configuration"
                      >
                        <PenTool className="w-2.5 h-2.5 text-neutral-400" />
                        <span>{hasValue ? 'Edit' : (isRecipientMode && field.type === 'signature' ? 'Sign' : 'Configure')}</span>
                      </button>

                      {isCheckbox && !isRecipientMode && (
                        <button
                          type="button"
                          onClick={(e) => handleCycleCheckboxSize(field, e)}
                          className="px-1.5 py-0.5 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white cursor-pointer font-mono text-[10px]"
                          title="Cycle size: SM, MD, LG, XL"
                        >
                          {cbSize.toUpperCase()}
                        </button>
                      )}

                      {canRepositionOrDelete && (
                        <button
                          type="button"
                          onClick={(e) => handleDeleteField(field.id, e)}
                          className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-800 hover:bg-rose-600 text-neutral-300 hover:text-white cursor-pointer text-[10px] transition"
                          title="Delete field (or press Delete / Backspace key)"
                        >
                          <Trash2 className="w-2.5 h-2.5 text-rose-400" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Realistic Document View Body */}
                  <div className="w-full h-full flex items-end pb-0.5 px-1 relative">
                    {isText ? (
                      field.value ? (
                        <div className="w-full h-full p-2 text-xs font-normal text-slate-900 whitespace-pre-wrap leading-relaxed select-text overflow-hidden">
                          {field.value}
                        </div>
                      ) : (
                        <div className="w-full h-full p-2 flex flex-col justify-between text-neutral-400 select-none pointer-events-none">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-600">
                            <AlignLeft className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                            <span>Description / Text Box ({getSignerLabel(field.signerId)})</span>
                          </div>
                          <div className="text-[10px] text-neutral-400 italic">
                            {isViewOnly ? 'Empty text field' : isRecipientMode && canModifyField ? 'Click to enter text...' : 'Double-click or click Edit to enter description text...'}
                          </div>
                          <div className="border-b border-dashed border-neutral-300 w-full" />
                        </div>
                      )
                    ) : isCheckbox ? (
                      <div 
                        onClick={(e) => handleToggleCheckbox(field, e)}
                        className={`flex items-center gap-1.5 py-0.5 ${canModifyField ? 'cursor-pointer' : 'cursor-default'}`}
                        title={canModifyField ? 'Click to toggle check' : 'Read-only checkbox'}
                      >
                        <div 
                          className={`rounded border flex items-center justify-center transition-all ${
                            isChecked 
                              ? 'bg-neutral-900 border-neutral-950 text-white shadow-xs' 
                              : 'bg-white/80 border-slate-500 hover:border-black'
                          } ${
                            cbSize === 'sm' ? 'w-3.5 h-3.5' : cbSize === 'md' ? 'w-5 h-5' : cbSize === 'lg' ? 'w-6 h-6' : 'w-7 h-7'
                          }`}
                        >
                          {isChecked && <Check className={`${cbSize === 'sm' ? 'w-2.5 h-2.5' : cbSize === 'md' ? 'w-3.5 h-3.5' : cbSize === 'lg' ? 'w-4 h-4' : 'w-5 h-5'} stroke-[3]`} />}
                        </div>
                        <span className="text-[10px] font-medium text-slate-800 select-none">
                          {isChecked ? 'Confirmed' : 'Agree'}
                        </span>
                      </div>
                    ) : field.signatureDataUrl ? (
                      <div className="w-full h-full flex items-end">
                        <img 
                          src={field.signatureDataUrl} 
                          alt="Affixed Signature" 
                          className="max-h-8 max-w-full object-contain filter contrast-125" 
                        />
                      </div>
                    ) : field.value ? (
                      <div className={`w-full text-slate-900 select-none ${
                        field.type === 'signature' || field.type === 'initial'
                          ? "font-['Great_Vibes',cursive] text-2xl font-normal leading-none text-neutral-950 pb-0.5"
                          : field.type === 'date'
                          ? "font-mono text-xs font-semibold text-slate-800"
                          : "text-xs font-semibold text-slate-900"
                      }`}>
                        {field.value}
                      </div>
                    ) : (
                      /* Minimal non-intrusive guide line with signer label */
                      <div className="w-full flex items-center justify-between text-neutral-400 select-none pointer-events-none">
                        <span className="text-[10px] font-medium italic flex items-center gap-1">
                          <IconComp className="w-3 h-3 text-neutral-400 shrink-0" />
                          <span>{fieldMeta.label} ({getSignerLabel(field.signerId)})</span>
                        </span>
                        <span className={`text-[9px] font-mono ${canModifyField && isRecipientMode ? 'text-emerald-700 font-bold' : 'text-neutral-400'}`}>
                          {isViewOnly
                            ? 'Pending'
                            : canModifyField && isRecipientMode
                              ? (field.type === 'signature' || field.type === 'initial' ? 'Click to Sign' : 'Click to Fill')
                              : 'Sign here'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Bottom-Right Resize Handle (hidden for View-Only & sender-placed fields in Recipient Mode) */}
                  {!isViewOnly && canRepositionOrDelete && (
                    <div
                      onMouseDown={(e) => handleResizeMouseDown(field, e)}
                      title="Drag to resize field"
                      className={`absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-sm bg-[#111111] border border-white cursor-nwse-resize shadow-xs transition-opacity z-40 ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </main>

        {/* ------------------------------------------------------ */}
        {/* RIGHT SIDEBAR: Signature Quick Creator, Recipients & Elements */}
        {/* ------------------------------------------------------ */}
        <aside className="w-80 bg-white border-l border-[#E1E4E8] flex flex-col shrink-0 select-none z-20">
          {isRecipientMode && !isViewOnly && (
            <div className="p-3.5 border-b border-[#E1E4E8] bg-emerald-50/50 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-950">
                  Your Signing Action
                </span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white text-emerald-800 border border-emerald-200">
                  {fields.filter((f) => canInteractWithField(f) && (f.signatureDataUrl || f.value)).length}/
                  {Math.max(1, fields.filter((f) => canInteractWithField(f)).length)} ready
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                Click any highlighted field on the document or click below to Type, Draw, or Upload your signature.
              </p>
              <button
                id="sign-quick-create-signature-btn"
                type="button"
                onClick={handleQuickCreateSignature}
                className="w-full py-2.5 px-3 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                <PenTool className="w-3.5 h-3.5 text-emerald-400" />
                <span>Create / Affix Signature</span>
              </button>
            </div>
          )}

          {/* Top Half: Recipients List */}
          <div className="p-3.5 border-b border-[#E1E4E8] shrink-0">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-bold text-slate-900">
                Recipients ({localSigners.length})
              </span>
              {canManageRecipients && (
                <button
                  type="button"
                  onClick={() => setIsAddRecipientModalOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-800 hover:text-black bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 px-2.5 py-1 rounded-lg transition cursor-pointer"
                  title="Add multiple recipient emails to receive and sign this document"
                >
                  <Plus className="w-3 h-3 text-neutral-700" />
                  <span>Add Recipient</span>
                </button>
              )}
            </div>
            
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              {/* Prefill By Sender / You */}
              {!isRecipientMode && (
                <div
                  onClick={() => setActiveSignerId('prefill')}
                  className={`p-2 rounded-xl flex items-center justify-between transition border cursor-pointer ${
                    activeSignerId === 'prefill'
                      ? 'bg-slate-100 border-slate-300 shadow-2xs ring-1 ring-slate-400/30'
                      : 'border-transparent hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs">
                      P
                    </div>
                    <div className="flex flex-col text-left min-w-0">
                      <span className="text-xs font-semibold text-slate-800">Prefill by you</span>
                      <span className="text-[10px] text-slate-400">Fill before sending</span>
                    </div>
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 font-bold uppercase">YOU</span>
                </div>
              )}

              {/* Dynamic Recipients */}
              {localSigners.map((s, idx) => {
                const color = SIGNER_COLORS[idx % (SIGNER_COLORS.length - 1)];
                const isSelected = activeSignerId === s.id;
                const permMeta = getRecipientPermissionMeta(s.actionRole, s.role);
                const canRemoveThisRecipient =
                  localSigners.length > 1 &&
                  (!isRecipientMode || effectivePermission === 'manage_recipients');

                return (
                  <div
                    key={s.id}
                    onClick={() => {
                      if (!isRecipientMode) setActiveSignerId(s.id);
                    }}
                    style={{
                      backgroundColor: isSelected ? color.light : 'transparent',
                      borderColor: isSelected ? color.border : 'transparent'
                    }}
                    className={`p-2 rounded-xl flex items-center justify-between transition border group ${
                      isRecipientMode ? 'cursor-default' : 'cursor-pointer'
                    } ${isSelected ? 'shadow-2xs ring-1' : 'hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div 
                        className="w-7 h-7 rounded-full text-white flex items-center justify-center font-bold text-xs shrink-0"
                        style={{ backgroundColor: color.bg }}
                      >
                        {s.name ? s.name.charAt(0).toUpperCase() : 'S'}
                      </div>
                      <div className="flex flex-col text-left min-w-0">
                        <span className="text-xs font-bold text-slate-900 truncate">{s.name || 'Recipient'}</span>
                        <span className="text-[10px] text-slate-500 font-mono truncate">{s.email}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span 
                        className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-full"
                        style={{ backgroundColor: color.light, color: color.text }}
                      >
                        {permMeta.badge}
                      </span>
                      {canRemoveThisRecipient && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveRecipient(s.id);
                          }}
                          className="p-1 rounded hover:bg-red-50 text-slate-400 hover:text-red-600 transition cursor-pointer opacity-0 group-hover:opacity-100"
                          title="Remove recipient"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isViewOnly ? (
            <div className="flex-1 p-4 space-y-4 overflow-y-auto">
              <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-2 text-left">
                <div className="flex items-center gap-2 text-xs font-bold text-[#111111]">
                  <Eye className="w-4 h-4 text-neutral-700" />
                  <span>View Only (Copy) Access</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  You have received a read-only copy of this document. Editing, placing fields, rejecting, or signing is disabled for your link permission.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="w-full py-2.5 px-4 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                <span>Download PDF Copy</span>
              </button>
            </div>
          ) : (
            <>
              {/* Bottom Half: 7 Streamlined Fields Header */}
              <div className="px-3.5 py-2.5 border-b border-[#E1E4E8] bg-slate-50/70 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  {isRecipientMode ? 'Add Your Elements' : 'Document Elements'}
                </span>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {isRecipientMode ? 'Click or Drag' : '7 Essential Tools'}
                </span>
              </div>

              {/* 7 Streamlined Draggable / Clickable Fields */}
              <div className="flex-1 p-3 overflow-y-auto space-y-2">
                <div className="grid grid-cols-1 gap-2">
                  {STREAMLINED_FIELDS.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTool === item.type;

                    return (
                      <button
                        key={item.type}
                        type="button"
                        draggable
                        onDragStart={(e) => handleDragStartFromPalette(e, item.type)}
                        onClick={() => {
                          setActiveTool(item.type);
                          if (isRecipientMode) {
                            placeElementOnCurrentPage(item.type);
                          }
                        }}
                        className={`p-2.5 rounded-xl border flex items-center justify-between text-left transition cursor-grab active:cursor-grabbing group ${
                          isActive
                            ? 'border-emerald-600 bg-emerald-50/60 shadow-xs ring-1 ring-emerald-500'
                            : 'border-[#E1E4E8] bg-white hover:border-slate-300 hover:bg-slate-50/80'
                        }`}
                        title={
                          isRecipientMode
                            ? `Click to add ${item.label} onto this page, or drag to position`
                            : `Drag to place ${item.label} or click to select placement tool`
                        }
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-slate-100 group-hover:bg-emerald-100 text-slate-700 group-hover:text-emerald-800 flex items-center justify-center shrink-0 transition">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col text-left min-w-0">
                            <span className="text-xs font-bold text-slate-900">{item.label}</span>
                            <span className="text-[10px] text-slate-400 truncate">{item.description}</span>
                          </div>
                        </div>

                        <div className="text-slate-300 group-hover:text-slate-500 text-xs shrink-0">
                          ⠿
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Instruction Guide */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-left">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <HelpCircle className="w-3.5 h-3.5 text-slate-600" />
                    <span>{isRecipientMode ? 'How to Sign & Fill' : 'How to Manage Elements'}</span>
                  </div>
                  <ul className="text-[11px] text-slate-600 space-y-1.5 leading-tight">
                    <li className="flex items-start gap-1.5">
                      <span className="text-slate-900 font-bold shrink-0">1. Sign:</span>
                      <span>{isRecipientMode ? 'Click Create / Affix Signature or click any assigned field.' : 'Drag any element above directly onto the document paper.'}</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-slate-900 font-bold shrink-0">2. Move:</span>
                      <span>Click and drag your placed elements anywhere on the page.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="text-slate-900 font-bold shrink-0">3. Complete:</span>
                      <span>Click <strong>{isApprover ? 'Approve Document' : isRecipientMode ? 'Execute Signature' : 'Send'}</strong> in the header when ready.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* ======================================================== */}
      {/* 3. MODAL: DOCUMENT PREVIEW (As Requested by User)        */}
      {/* ======================================================== */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6 overflow-hidden animate-in fade-in duration-200">
          
          {/* Preview Header */}
          <div className="w-full max-w-4xl bg-white/95 backdrop-blur-xs rounded-2xl px-5 py-3 border border-slate-200 shadow-xl flex items-center justify-between shrink-0 mb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span>Document Preview: {docTitle}</span>
                  <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800 text-[10px] font-mono font-bold">
                    Clean Final Render
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  {fields.length} elements placed • {localSigners.length} designated recipient{localSigners.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isViewOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setIsPreviewModalOpen(false);
                    handleOpenSendModal();
                  }}
                  className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                >
                  <Send className="w-3.5 h-3.5 text-neutral-300" />
                  <span>{isRecipientMode ? (isApprover ? 'Approve Document' : 'Execute Signature') : 'Send Now'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition cursor-pointer"
                title="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Preview Sheet Viewport */}
          <div className="flex-1 w-full max-w-4xl overflow-y-auto flex justify-center pb-6">
            <div className="w-[794px] min-h-[1050px] bg-white shadow-2xl rounded-sm p-14 relative text-[#111111] border border-slate-200">
              
              {/* Document Base Content */}
              {documentPages.length > 0 ? (
                documentPages[currentPage - 1] ? (
                  <div 
                    className="prose prose-sm max-w-none text-slate-800"
                    dangerouslySetInnerHTML={{ __html: documentPages[currentPage - 1] }}
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center border-b border-neutral-200 pb-3 text-xs text-neutral-500 font-mono">
                      <span className="font-bold text-neutral-800">{docTitle} — Page {currentPage}</span>
                      <span>StealthRelay Encrypted Document</span>
                    </div>
                    <div className="min-h-[700px] border border-dashed border-neutral-200 rounded-xl p-8 flex flex-col items-center justify-start text-center">
                      <p className="font-bold text-neutral-700 text-sm mt-12">Page {currentPage}</p>
                    </div>
                  </div>
                )
              ) : currentPage === 1 ? (
                contentHtmlOrText ? (
                  <div 
                    className="prose prose-sm max-w-none text-slate-800"
                    dangerouslySetInnerHTML={{ __html: contentHtmlOrText }}
                  />
                ) : (
                  <div className="space-y-6">
                    <div className="flex justify-between items-start border-b border-slate-200 pb-6">
                      <div>
                        <h1 className="text-2xl font-black text-slate-900 tracking-tight">TAX INVOICE &amp; AGREEMENT</h1>
                        <p className="text-xs text-slate-500 font-mono mt-1">Ref: INV-2026-0163 • eIDAS Compliant</p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-bold text-slate-900">StealthRelay Sovereign Hub</p>
                        <p className="text-slate-500">Zero-Knowledge Cryptographic Enclave</p>
                        <p className="text-slate-500 font-mono">Date: {new Date().toISOString().split('T')[0]}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6 text-xs py-2">
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="font-bold text-slate-500 block mb-1 uppercase tracking-wider text-[10px]">Billed To</span>
                        <p className="font-semibold text-slate-900">Counterparty Organization</p>
                        <p className="text-slate-600">counterparty@partner.com</p>
                        <p className="text-slate-600">Authorized Recipient Address</p>
                      </div>
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="font-bold text-slate-500 block mb-1 uppercase tracking-wider text-[10px]">Terms of Service</span>
                        <p className="text-slate-700">Dedicated service agreement prepared under StealthRelay zero-knowledge confidentiality policies.</p>
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="bg-slate-50 px-4 py-2.5 font-bold text-xs grid grid-cols-6 border-b border-slate-200">
                        <span className="col-span-3">Description</span>
                        <span className="text-center">Qty</span>
                        <span className="text-right">Unit Price</span>
                        <span className="text-right">Total</span>
                      </div>
                      <div className="px-4 py-3 text-xs grid grid-cols-6 border-b border-slate-100">
                        <span className="col-span-3 font-semibold text-slate-900">Dedicated Desk - Banani Hub</span>
                        <span className="text-center text-slate-600">1</span>
                        <span className="text-right text-slate-600 font-mono">BDT 7,000</span>
                        <span className="text-right text-slate-900 font-mono font-bold">BDT 7,000</span>
                      </div>
                    </div>

                    <div className="flex justify-end pt-2 border-t border-slate-200">
                      <div className="w-64 space-y-1.5 text-right">
                        <div className="flex justify-between text-xs text-slate-600">
                          <span>Subtotal:</span>
                          <span className="font-mono font-bold text-slate-900">BDT 7,000</span>
                        </div>
                        <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                          <span>Total Due:</span>
                          <span className="font-mono text-emerald-700">BDT 7,000</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b border-neutral-200 pb-3 text-xs text-neutral-500 font-mono">
                    <span className="font-bold text-neutral-800">{docTitle} — Page {currentPage}</span>
                    <span>StealthRelay Encrypted Document</span>
                  </div>
                  <div className="min-h-[700px] border border-dashed border-neutral-200 rounded-xl p-8 flex flex-col items-center justify-start text-center">
                    <p className="font-bold text-neutral-700 text-sm mt-12">Page {currentPage}</p>
                  </div>
                </div>
              )}

              {/* Render Placed Fields Cleanly (Filtered for currentPage) */}
              {fields.filter(field => (field.page || 1) === currentPage).map((field) => {
                const isCheckbox = field.type === 'checkbox';
                const cbSize = field.checkboxSize || 'md';
                const isChecked = field.value === 'checked';

                return (
                  <div
                    key={field.id}
                    style={{
                      left: `${field.x}%`,
                      top: `${field.y}%`,
                      width: isCheckbox ? (cbSize === 'sm' ? '8%' : cbSize === 'md' ? '12%' : cbSize === 'lg' ? '16%' : '20%') : `${Math.max(field.width, 16)}%`,
                      minHeight: isCheckbox ? (cbSize === 'sm' ? '28px' : cbSize === 'md' ? '36px' : cbSize === 'lg' ? '46px' : '56px') : `${Math.max(field.height, 5.5)}%`,
                    }}
                    className="absolute flex items-center justify-center p-1"
                  >
                    {isCheckbox ? (
                      <div className="flex items-center gap-2">
                        <div 
                          className={`rounded border-2 flex items-center justify-center ${
                            isChecked 
                              ? 'bg-emerald-600 border-emerald-700 text-white' 
                              : 'bg-white border-slate-400'
                          } ${
                            cbSize === 'sm' ? 'w-4 h-4' : cbSize === 'md' ? 'w-6 h-6' : cbSize === 'lg' ? 'w-8 h-8' : 'w-10 h-10'
                          }`}
                        >
                          {isChecked && <Check className={`${cbSize === 'sm' ? 'w-3 h-3' : cbSize === 'md' ? 'w-4 h-4' : cbSize === 'lg' ? 'w-6 h-6' : 'w-8 h-8'} stroke-[3]`} />}
                        </div>
                        <span className="text-[10px] font-medium text-slate-800">
                          {field.value === 'checked' ? 'Agreed' : ''}
                        </span>
                      </div>
                    ) : field.signatureDataUrl ? (
                      <img 
                        src={field.signatureDataUrl} 
                        alt="Affixed Signature" 
                        className="max-h-14 max-w-full object-contain filter contrast-125" 
                      />
                    ) : field.value ? (
                      <div className="text-xs font-bold text-neutral-900 border-b border-neutral-300 pb-0.5 px-1 w-full text-center">
                        {field.value}
                      </div>
                    ) : (
                      <div className="w-full h-8 border border-dashed border-slate-300 rounded bg-slate-50/50 flex items-center justify-center text-[10px] font-mono text-slate-400">
                        [{field.type.toUpperCase()}]
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 4. MODAL: SEND INVITATION & EMAIL TEMPLATE CUSTOMIZER    */}
      {/* ======================================================== */}
      {isSendModalOpen && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-4xl w-full border border-neutral-200 shadow-2xl overflow-hidden flex flex-col my-6 animate-in zoom-in-95 duration-150">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900">
                    Send Document for Execution
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Select an email template, customize the invitation message, and review live recipient preview.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSendModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body: 2 Columns (Left: Configuration, Right: Live Email Preview) */}
            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[75vh] overflow-y-auto">
              
              {/* Left Column (7 cols): Email Template Settings */}
              <div className="lg:col-span-7 space-y-4">

                {/* 0. Distribution Method, Reply-To & Security Settings */}
                <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-neutral-700 uppercase tracking-wider mb-1">
                        Distribution Method
                      </label>
                      <select
                        value={distributionMethod}
                        onChange={(e) => setDistributionMethod(e.target.value as 'email' | 'none')}
                        className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-none focus:border-black"
                      >
                        <option value="email">Email (Automatic Invitation)</option>
                        <option value="none">None (Share Manually via Link)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-neutral-700 uppercase tracking-wider mb-1">
                        Reply-to Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={replyToEmail}
                        onChange={(e) => setReplyToEmail(e.target.value)}
                        placeholder="replies@yourcompany.com"
                        className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-xl bg-white font-mono focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-neutral-700 uppercase tracking-wider mb-1">
                        Document Access Control
                      </label>
                      <select
                        value={documentAccessControl}
                        onChange={(e) => setDocumentAccessControl(e.target.value as 'none' | 'require_account' | 'require_2fa')}
                        className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-none focus:border-black"
                      >
                        <option value="none">None (Direct signing link)</option>
                        <option value="require_account">Require account (Signed-in user)</option>
                        <option value="require_2fa">Require 2FA</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-neutral-700 uppercase tracking-wider mb-1">
                        Recipient Signature Auth
                      </label>
                      <select
                        value={recipientAuthRequirement}
                        onChange={(e) => setRecipientAuthRequirement(e.target.value as 'none' | 'require_passkey' | 'require_2fa')}
                        className="w-full px-3 py-1.5 text-xs border border-neutral-300 rounded-xl bg-white focus:outline-none focus:border-black"
                      >
                        <option value="none">None (No extra auth)</option>
                        <option value="require_passkey">Require passkey</option>
                        <option value="require_2fa">Require 2FA</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={allowRecipientAddEmailState}
                      onChange={(e) => setAllowRecipientAddEmailState(e.target.checked)}
                      className="rounded accent-emerald-700"
                    />
                    <span>Allow recipients to add new recipient email on shared link</span>
                  </label>
                </div>
                
                {/* 1. Email Template Selection */}
                <div>
                  <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1.5">
                    Select Email Template
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {availableEmailTemplates.map((tpl) => {
                      const isSelected = selectedEmailTemplateId === tpl.id;
                      return (
                        <div
                          key={tpl.id}
                          onClick={() => setSelectedEmailTemplateId(tpl.id)}
                          className={`p-3 rounded-2xl border text-left cursor-pointer transition flex flex-col justify-between ${
                            isSelected
                              ? 'border-[#111111] bg-neutral-900 text-white shadow-md'
                              : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100 text-neutral-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                                isSelected ? 'bg-neutral-800 text-neutral-300' : 'bg-neutral-200 text-neutral-700 font-bold'
                              }`}>
                                {tpl.category}
                              </span>
                              {tpl.isDefault && (
                                <span className={`text-[9px] font-bold ${isSelected ? 'text-emerald-400' : 'text-emerald-700'}`}>
                                  DEFAULT
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold truncate">{tpl.name}</div>
                          </div>
                          <p className={`text-[11px] line-clamp-1 mt-1 ${isSelected ? 'text-neutral-400' : 'text-neutral-500'}`}>
                            {tpl.subject.replace(/\{\{document_title\}\}/g, docTitle)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Recipient Notice */}
                <div className="p-3 rounded-2xl bg-neutral-50 border border-neutral-200">
                  <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1">
                    Designated Recipients ({localSigners.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {localSigners.map((s, idx) => {
                      const perm = getRecipientPermissionMeta(s.actionRole, s.role);
                      return (
                        <span key={s.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-neutral-800 shadow-2xs">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SIGNER_COLORS[idx % (SIGNER_COLORS.length - 1)].bg }} />
                          <strong>{s.name || s.email}</strong>
                          <span className="text-neutral-400 text-[10px] font-mono">({s.email})</span>
                          <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {perm.label}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Subject Line (Editable) */}
                <div>
                  <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1.5">
                    Email Subject Line
                  </label>
                  <input
                    type="text"
                    value={customEmailSubject}
                    onChange={(e) => setCustomEmailSubject(e.target.value)}
                    placeholder="Enter email subject line..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-medium text-neutral-900 focus:outline-hidden focus:ring-2 focus:ring-neutral-900 shadow-2xs"
                  />
                </div>

                {/* 4. Message Body (Editable) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider">
                      Invitation Message / Instructions
                    </label>
                    <span className="text-[10px] text-neutral-400">Personalized note to signers</span>
                  </div>
                  <textarea
                    rows={4}
                    value={customEmailMessage}
                    onChange={(e) => setCustomEmailMessage(e.target.value)}
                    placeholder="Write custom instructions for signers..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs text-neutral-900 focus:outline-hidden focus:ring-2 focus:ring-neutral-900 shadow-2xs leading-relaxed"
                  />
                </div>

                {/* 5. Signing Link Expiration */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider">
                      Signing Link Expiration
                    </label>
                    <span className="text-[10px] text-neutral-400">Security timeout</span>
                  </div>
                  <select
                    value={linkExpiresInDays}
                    onChange={(e) => setLinkExpiresInDays(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 bg-white text-xs font-medium text-neutral-900 focus:outline-hidden focus:ring-2 focus:ring-neutral-900 shadow-2xs cursor-pointer"
                  >
                    <option value={1}>1 Day (24 Hours - Expedited Execution)</option>
                    <option value={3}>3 Days</option>
                    <option value={7}>7 Days (Recommended Standard)</option>
                    <option value={14}>14 Days (Two Weeks)</option>
                    <option value={30}>30 Days (One Month)</option>
                  </select>
                </div>

                {/* 6. Delivery Infrastructure Explanation Box */}
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-900 space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-950">
                    <span>⚡ Real-Time Email Delivery &amp; Cryptographic Links</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-800">
                    Dispatches use Cloudflare MailChannels with Brevo SMTP fallback. On local development environments (127.0.0.1), direct cryptographic signing URLs are generated and anchored. External inbox dispatch is active in production or when BREVO_API_KEY is configured.
                  </p>
                </div>
              </div>

              {/* Right Column (5 cols): Live Per-Recipient Email Preview Card */}
              <div className="lg:col-span-5 flex flex-col space-y-2">
                {(() => {
                  const previewRecipient = localSigners[previewRecipientIndex] || localSigners[0];
                  const permMeta = getRecipientPermissionMeta(
                    previewRecipient?.actionRole,
                    previewRecipient?.role
                  );
                  const activeTpl =
                    availableEmailTemplates.find((t) => t.id === selectedEmailTemplateId) ||
                    availableEmailTemplates[0] ||
                    DEFAULT_EMAIL_TEMPLATES[0];
                  const previewVars = {
                    recipient_name:
                      previewRecipient?.name ||
                      previewRecipient?.email?.split('@')[0] ||
                      'Recipient',
                    recipient_email: previewRecipient?.email || '',
                    recipient_role_label: permMeta.emailRoleLabel,
                    recipient_action_role: previewRecipient?.actionRole,
                    private_note: previewRecipient?.privateNote,
                    document_title: docTitle,
                    sender_name: session?.user?.name || brandConfig.brandName || 'StealthRelay',
                    sender_email: session?.user?.email || 'business@stealthrelay.com',
                    signing_url: `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030'}/sign/${envelopeId || 'pending'}`,
                    company_name: brandConfig.brandName || 'StealthRelay',
                    envelope_id: envelopeId || 'pending',
                    days_to_complete: linkExpiresInDays || 7,
                  };
                  const previewSubject = permMeta.isViewOnly
                    ? `Copy Shared (View Only): "${docTitle}" from ${previewVars.sender_name}`
                    : permMeta.canApprove
                      ? `Approval Requested: "${docTitle}" from ${previewVars.sender_name}`
                      : customEmailSubject || interpolateEmailVariables(activeTpl.subject, previewVars);
                  const previewHeading =
                    permMeta.permission === 'sign'
                      ? interpolateEmailVariables(activeTpl.heading, previewVars)
                      : permMeta.emailHeading;
                  const previewBody =
                    permMeta.isViewOnly || permMeta.canApprove || permMeta.canManageRecipients
                      ? interpolateEmailVariables(permMeta.emailBodyFallback, previewVars)
                      : customEmailMessage || interpolateEmailVariables(activeTpl.body, previewVars);
                  const previewBtnText =
                    permMeta.permission === 'sign'
                      ? interpolateEmailVariables(activeTpl.buttonText, previewVars)
                      : permMeta.emailButtonText;
                  const accessNote =
                    documentAccessControl === 'require_account'
                      ? 'The sender requires signing in to a StealthRelay account matching your email before opening.'
                      : 'If you are signed in, your verified email is shown on the document; you may also open this link directly as a Guest User.';

                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider">
                          Recipient Inbox Preview
                        </span>
                        {localSigners.length > 0 && (
                          <select
                            id="send-modal-preview-recipient-select"
                            value={previewRecipientIndex}
                            onChange={(e) => setPreviewRecipientIndex(Number(e.target.value))}
                            className="text-[11px] font-mono bg-white border border-neutral-300 text-neutral-800 px-2 py-1 rounded-lg max-w-[180px]"
                            aria-label="Preview email for recipient"
                          >
                            {localSigners.map((s, idx) => {
                              const pm = getRecipientPermissionMeta(s.actionRole, s.role);
                              return (
                                <option key={s.id} value={idx}>
                                  {s.name || s.email} ({pm.label})
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </div>

                      <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-neutral-200 shadow-inner space-y-3 font-sans text-left">
                        {/* Email Envelope Header */}
                        <div className="text-[11px] border-b border-neutral-200 pb-2 space-y-1 font-mono text-neutral-500">
                          <div><span className="font-bold text-neutral-700">From:</span> StealthRelay Sign &lt;{previewVars.sender_email}&gt;</div>
                          <div><span className="font-bold text-neutral-700">To:</span> {previewRecipient?.email || '(No recipient added yet)'}</div>
                          <div className="truncate"><span className="font-bold text-neutral-700">Subject:</span> {previewSubject}</div>
                        </div>

                        {/* Rendered Email Card */}
                        <div className="bg-white rounded-xl border border-neutral-200 p-4 shadow-xs space-y-3">
                          <div className="bg-[#111111] text-white p-2.5 rounded-lg flex items-center justify-between">
                            <span className="text-xs font-extrabold uppercase tracking-wider">Stealth Sign</span>
                            <span className="text-[9px] font-mono bg-white/20 px-1.5 py-0.5 rounded">PQC ML-KEM-768</span>
                          </div>

                          <div className="space-y-1.5">
                            <span className="inline-block text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                              PERMISSION: {permMeta.emailRoleLabel.toUpperCase()}
                            </span>
                            <h4 className="text-sm font-bold text-neutral-900 leading-tight">
                              {previewHeading}
                            </h4>
                            <p className="text-xs text-neutral-600">
                              {interpolateEmailVariables(activeTpl.greeting, previewVars)}
                            </p>
                            <p className="text-xs text-neutral-700 leading-relaxed">
                              {previewBody}
                            </p>
                          </div>

                          {previewRecipient?.privateNote && (
                            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                              <strong>Private Note:</strong> {previewRecipient.privateNote}
                            </div>
                          )}

                          <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 space-y-0.5">
                            <div className="flex justify-between items-center text-[9px] font-mono uppercase text-neutral-400">
                              <span>Document Envelope</span>
                              <span className="text-amber-700 font-bold">Expires in {linkExpiresInDays} days</span>
                            </div>
                            <div className="text-xs font-bold text-neutral-900 truncate">{docTitle}</div>
                            <div className="text-[10px] text-neutral-500 font-mono">
                              ID: {envelopeId || 'Pending Dispatch'}
                            </div>
                          </div>

                          <div className="text-center pt-1">
                            <div className="inline-block px-4 py-2 bg-[#111111] text-white text-xs font-bold rounded-lg shadow-xs">
                              {previewBtnText}
                            </div>
                          </div>

                          <div className="p-2 rounded-lg bg-[#FAF8F5] border border-[#E8E5DC] text-[10px] text-neutral-600 leading-snug">
                            <strong>User &amp; Guest Access:</strong> {accessNote}
                          </div>

                          <div className="pt-2 border-t border-neutral-100 text-[9px] text-neutral-400 leading-tight">
                            {activeTpl.footnoteNotice || 'NIST FIPS 203 Post-Quantum Encryption. Compliant with US ESIGN Act and EU eIDAS.'}
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsSendModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSendModalOpen(false);
                    setIsSendLaterModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-neutral-800 transition cursor-pointer shadow-2xs"
                >
                  Schedule Later...
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmSend(false)}
                  className="px-5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer shadow-md active:scale-95"
                >
                  <Send className="w-3.5 h-3.5 text-neutral-300" />
                  <span>Confirm &amp; Send Document</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 5. MODAL: ADD RECIPIENT (+ Add Recipient)                */}
      {/* ======================================================== */}
      {isAddRecipientModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-sm text-[#111111]">Add Document Recipient</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddRecipientModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddRecipient} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Full Legal Name</label>
                <input
                  type="text"
                  value={newRecipientName}
                  onChange={(e) => setNewRecipientName(e.target.value)}
                  placeholder="e.g. Hasibul Mahmud"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Recipient Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={newRecipientEmail}
                  onChange={(e) => setNewRecipientEmail(e.target.value)}
                  placeholder="e.g. abc@example.com"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Role / Permissions</label>
                <select
                  value={newRecipientRole}
                  onChange={(e) => setNewRecipientRole(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none"
                >
                  <option value="signer">Signer (Requires at least one Signature field)</option>
                  <option value="approver">Approver (Can have fields, not required)</option>
                  <option value="viewer">Viewer (Cannot have fields assigned)</option>
                  <option value="assistant">Assistant (Can pre-fill fields for others)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddRecipientModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                >
                  <UserPlus className="w-3.5 h-3.5 text-neutral-300" />
                  <span>Add Recipient</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 5. MODAL: SEND LATER (Scheduled Auto-Dispatch)            */}
      {/* ======================================================== */}
      {isSendLaterModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#111111]">Schedule Document Dispatch</h3>
                  <p className="text-[10px] text-slate-500 font-mono">Local Timezone: {userTimezone}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSendLaterModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div className="p-3 bg-purple-50/60 border border-purple-200 rounded-2xl text-xs text-purple-950 space-y-1">
                <p className="font-semibold">Automated Timestamp Delivery</p>
                <p className="text-[11px] text-purple-800 leading-tight">
                  This document will automatically be dispatched to all {localSigners.length} recipient emails at the selected date and time.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Dispatch Date</label>
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Dispatch Time</label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* Recipient summary */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Dispatched To:
                </span>
                <div className="space-y-0.5 text-xs font-mono text-slate-700">
                  {localSigners.map(s => (
                    <div key={s.id} className="flex justify-between">
                      <span className="truncate">{s.email}</span>
                      <span className="text-slate-400 capitalize">{s.role}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSendLaterModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSendLater}
                  className="px-4 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Confirm Schedule</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. MODAL: INTERACTIVE PURPOSE & SIGNATURE MODAL          */}
      {/* ======================================================== */}
      {activePurposeField && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-neutral-900 text-white flex items-center justify-center">
                  <PenTool className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 capitalize">
                    {activePurposeField.type === 'text' 
                      ? 'Configure Description / Text Box' 
                      : `Configure & Affix ${activePurposeField.type.replace('_', ' ')}`}
                  </h3>
                  <p className="text-[10px] text-slate-500 font-mono">
                    Designated Signer: {getSignerLabel(activePurposeField.signerId)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePurposeField(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-4">

              {/* 1. SIGNATURE & INITIALS (Type, Draw, or Upload with 4 Handwriting Styles) */}
              {(activePurposeField.type === 'signature' || activePurposeField.type === 'initial') && (
                <div className="space-y-3">
                  {/* Mode switcher: Type | Draw | Upload */}
                  <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                    <button
                      type="button"
                      onClick={() => setSigMode('type')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        sigMode === 'type' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      <Type className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Type Handwriting</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSigMode('draw')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        sigMode === 'draw' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      <PenTool className="w-3.5 h-3.5 text-[#111111]" />
                      <span>Draw with Ink</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSigMode('upload')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        sigMode === 'upload' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Upload Image</span>
                    </button>
                  </div>

                  {/* TAB 1: TYPE HANDWRITING WITH 4 STYLES */}
                  {sigMode === 'type' && (
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">
                          Full Legal Name / Initials
                        </label>
                        <input
                          type="text"
                          value={sigTypedName}
                          onChange={(e) => setSigTypedName(e.target.value)}
                          placeholder="e.g. Alexander Wright"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                          autoFocus
                        />
                      </div>

                      {/* 4 Distinct Handwriting Styles to Choose From */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-mono font-bold uppercase text-slate-500 block">
                          Choose Handwriting Style (4 Choices)
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {HANDWRITING_STYLES.map((style) => {
                            const isChosen = selectedHandwritingStyle === style.id;

                            return (
                              <div
                                key={style.id}
                                onClick={() => setSelectedHandwritingStyle(style.id)}
                                className={`p-3 rounded-2xl border-2 transition cursor-pointer text-center relative ${
                                  isChosen 
                                    ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-500' 
                                    : 'border-slate-200 hover:border-slate-300 bg-white'
                                }`}
                              >
                                {isChosen && (
                                  <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                                    <Check className="w-2.5 h-2.5" />
                                  </div>
                                )}
                                <div className="text-[10px] font-semibold text-slate-500 mb-1">{style.name}</div>
                                <div 
                                  style={{ fontFamily: style.fontFamily, color: sigPenColor }}
                                  className="text-2xl italic tracking-wide truncate py-1 text-slate-900"
                                >
                                  {sigTypedName || 'Signature'}
                                </div>
                                <div className="text-[9px] text-slate-400 font-mono">{style.sub}</div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Ink Color Selector */}
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-semibold text-slate-600">Ink Color</span>
                        <div className="flex items-center gap-2">
                          {['#000000', '#1d4ed8', '#059669', '#7c3aed'].map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setSigPenColor(c)}
                              className={`w-6 h-6 rounded-full border-2 transition ${
                                sigPenColor === c ? 'border-black scale-110' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: DRAW WITH INK */}
                  {sigMode === 'draw' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-bold uppercase text-slate-500">
                          Sign below with mouse or touch
                        </span>
                        <div className="flex items-center gap-1.5">
                          {['#000000', '#1d4ed8', '#059669'].map((c) => (
                            <button
                              key={c}
                              type="button"
                              onClick={() => setSigPenColor(c)}
                              className={`w-5 h-5 rounded-full border-2 transition ${
                                sigPenColor === c ? 'border-black scale-110' : 'border-transparent'
                              }`}
                              style={{ backgroundColor: c }}
                            />
                          ))}
                          <button
                            type="button"
                            onClick={clearSigCanvas}
                            className="text-[10px] text-slate-500 hover:text-red-600 font-semibold underline ml-2 cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="border-2 border-dashed border-slate-300 rounded-2xl bg-slate-50/60 overflow-hidden relative">
                        <canvas
                          ref={sigCanvasRef}
                          onPointerDown={startSigDraw}
                          onPointerMove={onSigDraw}
                          onPointerUp={endSigDraw}
                          onPointerCancel={endSigDraw}
                          className="w-full h-36 cursor-crosshair touch-none select-none"
                        />
                        {!sigDataUrl && (
                          <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 font-mono text-xs">
                            ✍️ Click and draw signature here
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: UPLOAD SIGNATURE IMAGE */}
                  {sigMode === 'upload' && (
                    <div className="space-y-3">
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/png,image/jpeg,image/svg+xml"
                        onChange={handleUploadSignatureFile}
                        className="hidden"
                      />

                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className="border-2 border-dashed border-purple-300 hover:border-purple-500 bg-purple-50/30 rounded-2xl p-6 text-center transition cursor-pointer space-y-2"
                      >
                        <Upload className="w-8 h-8 text-purple-600 mx-auto" />
                        <div>
                          <p className="text-xs font-bold text-slate-800">Click to upload signature image</p>
                          <p className="text-[10px] text-slate-500">Supports PNG, JPG, or SVG with transparent background</p>
                        </div>
                      </div>

                      {sigDataUrl && (
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center">
                          <span className="text-[10px] font-mono text-slate-400 block mb-1">Image Preview:</span>
                          <img src={sigDataUrl} alt="Uploaded Signature" className="max-h-20 mx-auto object-contain" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 2. CHECKBOX CONFIGURATION (Sizing & Label) */}
              {activePurposeField.type === 'checkbox' && (
                <div className="space-y-4">
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-xs text-emerald-950 font-mono">
                    ☑️ <strong>Checkbox Size &amp; Behavior</strong>: Choose how large the checkbox renders on the legal contract.
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1.5">
                      Checkbox Size Option (Can be made bigger)
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { id: 'sm', label: 'Small (20px)', sub: 'Compact' },
                        { id: 'md', label: 'Medium (28px)', sub: 'Standard' },
                        { id: 'lg', label: 'Large (38px)', sub: 'Prominent' },
                        { id: 'xl', label: 'XL (52px)', sub: 'Maximum' },
                      ].map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => setCheckboxSize(sz.id as any)}
                          className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                            checkboxSize === sz.id 
                              ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-900 ring-1 ring-emerald-500' 
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="text-xs">{sz.label}</div>
                          <div className="text-[9px] text-slate-400 font-mono">{sz.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Confirmation Label
                    </label>
                    <input
                      type="text"
                      value={checkboxLabel}
                      onChange={(e) => setCheckboxLabel(e.target.value)}
                      placeholder="e.g. I agree to the terms and conditions"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* 3. COMPANY ELEMENT */}
              {activePurposeField.type === 'company' && (
                <div className="space-y-3">
                  <div className="p-3 bg-[#FAF8F5] border border-[#E8E5DC] rounded-2xl text-xs text-[#111111] font-mono">
                    🏢 <strong>Enterprise Company Profile</strong>: Specify corporate entity, headquarters address, and tax registration.
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-mono font-bold uppercase text-slate-500 block mb-1">
                        Company / Entity Name
                      </label>
                      <input
                        type="text"
                        value={compName}
                        onChange={(e) => setCompName(e.target.value)}
                        placeholder="e.g. StealthRelay"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-mono font-bold uppercase text-slate-500 block mb-1">
                        Registered Office Address
                      </label>
                      <input
                        type="text"
                        value={compAddress}
                        onChange={(e) => setCompAddress(e.target.value)}
                        placeholder="e.g. Zero-Knowledge Sovereign Enclave"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-mono font-bold uppercase text-slate-500 block mb-1">
                        Billing / Legal Email
                      </label>
                      <input
                        type="email"
                        value={compEmail}
                        onChange={(e) => setCompEmail(e.target.value)}
                        placeholder="legal@stealthrelay.com"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-mono font-bold uppercase text-slate-500 block mb-1">
                        Zip / Postal Code
                      </label>
                      <input
                        type="text"
                        value={compZip}
                        onChange={(e) => setCompZip(e.target.value)}
                        placeholder="EC1V 2NX"
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* 4. EMAIL ELEMENT */}
              {activePurposeField.type === 'email' && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Designated Signer Email Address
                  </label>
                  <input
                    type="email"
                    value={emailValue}
                    onChange={(e) => setEmailValue(e.target.value)}
                    placeholder="name@enterprise.org"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none font-mono"
                  />
                  <div className="text-[11px] text-slate-500">
                    Dispatched securely using Cloudflare Email Routing with DKIM verification.
                  </div>
                </div>
              )}

              {/* 5. DATE & TEXT / DESCRIPTION ELEMENTS */}
              {activePurposeField.type === 'date' && (
                <div className="space-y-3">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Document Execution Date
                  </label>
                  <input
                    type="date"
                    value={genericText}
                    onChange={(e) => setGenericText(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none"
                  />
                </div>
              )}

              {activePurposeField.type === 'text' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 block">
                      Description / Terms Box Content
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">Multi-line description</span>
                  </div>
                  <textarea
                    rows={5}
                    value={genericText}
                    onChange={(e) => setGenericText(e.target.value)}
                    placeholder="Enter detailed description, clause notes, or special contract terms..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:border-black focus:outline-none leading-relaxed resize-y"
                  />
                  <p className="text-[10px] text-slate-500">
                    This text renders cleanly on the document sheet at the placed position without obscuring contract text.
                  </p>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setActivePurposeField(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveFieldPurpose}
                className="px-5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
              >
                <Check className="w-3.5 h-3.5 text-neutral-300" />
                <span>Affix to Document</span>
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
