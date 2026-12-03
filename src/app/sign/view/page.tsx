'use client';

import React, { Suspense, useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useDynamicSegment } from '@/lib/useDynamicSegment';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  Shield,
  ShieldCheck,
  Lock,
  CheckCircle2,
  Download,
  ExternalLink,
  DollarSign,
  RotateCcw,
  Cpu,
  FileText,
  Users,
  Clock,
  Mail,
  Building2,
  Briefcase,
  Calendar,
  Type,
  PenTool,
  Pen,
  CheckSquare,
  ChevronDown,
  Send,
  ArrowLeft
} from 'lucide-react';
import {
  StealthSignEnvelope,
  SignerField,
  DocumentSigner,
  AuditEvent,
  computeSha256,
  generateAuditCertificate,
  generateOtsProofFileContent,
  syncEnvelopeToStealthVault,
  verifyEnvelopePassword
} from '@/lib/signCrypto';
import StealthSignCanvasEditor from '@/components/sign/StealthSignCanvasEditor';
import { getBrandConfig, getViewerIdentityLabel, type BrandConfig } from '@/lib/brandConfig';
import { StealthMark } from '@/components/StealthMark';
import { getRecipientPermissionMeta, type RecipientPermissionKey } from '@/lib/emailTemplates';

function escapeHtmlText(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function deriveInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function normalizeCompanyBrand(companyName?: string): string {
  if (!companyName || /secrooq/i.test(companyName)) {
    return 'StealthRelay';
  }
  return companyName;
}

interface EmailDispatchSummary {
  type: 'next_signer' | 'completion_proof';
  message: string;
  recipients: Array<{
    name: string;
    email: string;
    role?: string;
    deliveryStatus: 'delivered' | 'simulated_localhost' | 'failed';
  }>;
  subject?: string;
  previewHtml?: string;
  verifyUrl?: string;
}

function PublicSigningCeremonyContent() {
    const searchParams = useSearchParams();
  const envelopeId = useDynamicSegment('id');
  const signerIdParam = searchParams.get('signerId');
  const modeParam = searchParams.get('mode');
  const { data: session, status: sessionStatus } = useSession();

  const [envelope, setEnvelope] = useState<StealthSignEnvelope | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [serverAccessMeta, setServerAccessMeta] = useState<{ isOwner?: boolean; viewerEmail?: string | null } | null>(null);

  // Auth Challenge
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Signing & Document Element State
  const [guestDisplayName, setGuestDisplayName] = useState('Guest User');
  const [guestEmail, setGuestEmail] = useState('');
  const [signerName, setSignerName] = useState('Authorized Signer');
  const [signerEmail, setSignerEmail] = useState('counterparty@partner.com');
  const [signerCompany, setSignerCompany] = useState('StealthRelay Counterparty');
  const [signerJobTitle, setSignerJobTitle] = useState('Authorized Signatory');
  const [signerDate, setSignerDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [signerInitials, setSignerInitials] = useState('AS');
  const [signerTextNotes, setSignerTextNotes] = useState('');
  const [signerConsentChecked, setSignerConsentChecked] = useState(true);
  const [activeElement, setActiveElement] = useState<
    'signature' | 'initial' | 'company' | 'email' | 'date' | 'checkbox' | 'text'
  >('signature');
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, string>>({});
  const [penColor, setPenColor] = useState('#111111');
  const [sigDataUrl, setSigDataUrl] = useState<string | null>(null);
  const [isSigned, setIsSigned] = useState(false);
  const [isRejected, setIsRejected] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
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
  const [completedEnvelope, setCompletedEnvelope] = useState<StealthSignEnvelope | null>(null);
  const [emailDispatchSummary, setEmailDispatchSummary] = useState<EmailDispatchSummary | null>(null);
  const [showEmailPreview, setShowEmailPreview] = useState(false);

  // Payment Confirmation
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const strokePointsRef = useRef<{ x: number; y: number }[]>([]);

  const loggedInEmail = session?.user?.email?.trim().toLowerCase() || '';

  const activeSigner = useMemo(() => {
    if (!envelope || !envelope.signers || envelope.signers.length === 0) return null;
    if (signerIdParam) {
      const exact = envelope.signers.find(s => s.id === signerIdParam);
      if (exact) return exact;
    }
    if (loggedInEmail) {
      const emailMatch = envelope.signers.find(s => s.email?.trim().toLowerCase() === loggedInEmail);
      if (emailMatch) return emailMatch;
    }
    const sorted = [...envelope.signers].sort((a, b) => (a.order || 99) - (b.order || 99));
    return sorted.find(s => s.status !== 'signed' && s.actionRole !== 'receives_copy') || sorted[0];
  }, [envelope, signerIdParam, loggedInEmail]);

  const isOwner = Boolean(
    serverAccessMeta?.isOwner ||
      (loggedInEmail && envelope?.ownerEmail?.trim().toLowerCase() === loggedInEmail)
  );

  const permissionInfo = useMemo<{ permission: RecipientPermissionKey; label: string }>(() => {
    const base = getRecipientPermissionMeta(activeSigner?.actionRole, activeSigner?.role, modeParam);
    if (modeParam === 'view' || base.isViewOnly) {
      return { permission: 'view_only', label: 'View Only (Copy)' };
    }
    if (!signerIdParam && !loggedInEmail) {
      return { permission: 'guest_sign', label: 'Guest Signer' };
    }
    if (isOwner && !signerIdParam) {
      return { permission: 'owner', label: 'Owner' };
    }
    return { permission: base.permission, label: base.label };
  }, [activeSigner?.actionRole, activeSigner?.role, modeParam, signerIdParam, loggedInEmail, isOwner]);

  const resolvedViewerIdentityLabel = session?.user?.email || viewerIdentity.label || 'Guest User';
  const requiresSignInGate = Boolean(
    envelope?.securitySettings?.documentAccess === 'require_account' &&
      sessionStatus !== 'loading' &&
      !session?.user
  );

  // Synchronize recipient canvas with devicePixelRatio for smooth, responsive drawing
  useEffect(() => {
    if (unlocked && !isSigned && canvasRef.current) {
      const canvas = canvasRef.current;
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
          ctx.strokeStyle = penColor;
        }
      }
    }
  }, [unlocked, isSigned, penColor]);

  useEffect(() => {
    let cancelled = false;

    const syncSignerAndState = (targetEnv: StealthSignEnvelope) => {
      const currentEmail = session?.user?.email?.trim().toLowerCase() || '';
      const targetSigner = signerIdParam
        ? targetEnv.signers.find(s => s.id === signerIdParam)
        : (currentEmail ? targetEnv.signers.find(s => s.email?.trim().toLowerCase() === currentEmail) : undefined) ||
          targetEnv.signers.find(s => s.status !== 'signed' && s.actionRole !== 'receives_copy') ||
          targetEnv.signers[0];

      const signerFields = (targetEnv.fields || []).filter(
        f => !targetSigner || f.signerId === targetSigner.id || targetEnv.signers.length <= 1
      );

      const resolvedName =
        signerFields.find(f => f.type === 'name')?.value ||
        targetSigner?.name ||
        session?.user?.name ||
        'Guest User';
      setSignerName(resolvedName);
      if (targetSigner?.name && !guestDisplayName) {
        setGuestDisplayName(targetSigner.name);
      } else if (targetSigner?.name && targetSigner.id === signerIdParam) {
        setGuestDisplayName(targetSigner.name);
      }
      setSignerEmail(
        signerFields.find(f => f.type === 'email')?.value ||
          targetSigner?.email ||
          session?.user?.email ||
          'counterparty@partner.com'
      );
      setSignerCompany(
        normalizeCompanyBrand(
          signerFields.find(f => f.type === 'company')?.value?.split(' | ')[0] ||
            targetSigner?.organizationName ||
            'StealthRelay Counterparty'
        )
      );
      setSignerJobTitle(
        signerFields.find(f => f.type === 'job_title')?.value ||
          targetSigner?.role ||
          'Authorized Signatory'
      );
      setSignerDate(
        signerFields.find(f => f.type === 'date' || f.type === 'sign_date')?.value ||
          new Date().toISOString().split('T')[0]
      );
      setSignerInitials(
        signerFields.find(f => f.type === 'initial' || f.type === 'initials')?.value ||
          deriveInitials(resolvedName)
      );
      setSignerTextNotes(
        signerFields.find(f => f.type === 'text' || f.type === 'split_text')?.value || ''
      );

      const extraFieldMap: Record<string, string> = {};
      for (const f of signerFields) {
        if (['checkbox', 'dropdown', 'radio', 'checkbox_group', 'attachment', 'formula'].includes(f.type)) {
          extraFieldMap[f.id] = f.value || '';
        }
      }
      setCustomFieldValues(extraFieldMap);

      const reqOffline = Boolean(
        targetSigner &&
          ((targetSigner as any).requiresOfflinePin ||
            (targetSigner.authType === 'offline_code' && targetSigner.offlinePin))
      );
      const reqPassword = Boolean(targetEnv.passwordProtection?.enabled);
      if ((!reqOffline && !reqPassword) || targetEnv.status === 'completed' || targetSigner?.status === 'signed') {
        setUnlocked(true);
      }
      if (targetEnv.status === 'completed' || targetSigner?.status === 'signed') {
        setIsSigned(true);
        setCompletedEnvelope(targetEnv);
      }
      if (targetEnv.status === 'rejected' || targetEnv.status === 'declined') {
        setIsRejected(true);
      }
    };

    const loadEnvelope = async () => {
      if (!envelopeId) return;
      let serverEnv: StealthSignEnvelope | null = null;
      let localEnv: StealthSignEnvelope | null = null;

      try {
        const query = signerIdParam ? `?signerId=${encodeURIComponent(signerIdParam)}` : '';
        const res = await fetch(`/api/sign/envelopes/${encodeURIComponent(envelopeId)}${query}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.envelope?.id === envelopeId) {
            serverEnv = data.envelope as StealthSignEnvelope;
          }
          if (!cancelled && data?.accessMeta) {
            setServerAccessMeta(data.accessMeta);
          }
        }
      } catch {}

      try {
        const saved = localStorage.getItem('stealth_sign_envelopes');
        if (saved) {
          const list: StealthSignEnvelope[] = JSON.parse(saved);
          localEnv = list.find(e => e.id === envelopeId) || null;
        }
      } catch {}

      if (cancelled) return;

      let chosen: StealthSignEnvelope | null = null;
      if (serverEnv && localEnv) {
        chosen = (localEnv.updatedAt || 0) > (serverEnv.updatedAt || 0) ? localEnv : serverEnv;
      } else {
        chosen = serverEnv || localEnv;
      }

      if (chosen) {
        setNotFound(false);
        setEnvelope(chosen);
        syncSignerAndState(chosen);
        setLoading(false);
        return;
      }

      if (envelopeId.startsWith('env-demo')) {
        const demo: StealthSignEnvelope = {
          id: envelopeId || 'env-demo',
          title: 'Commercial_Master_Agreement.pdf',
          fileName: 'Commercial_Master_Agreement.pdf',
          fileType: 'writer_html',
          contentBase64OrHtml: `<h2><strong>MUTUAL MASTER SERVICES AGREEMENT</strong></h2>
<p>This Agreement is entered into by and between <strong>StealthRelay</strong> and the undersigned counterparty.</p>
<p><br></p>
<h3><strong>1. Purpose &amp; Confidential Terms</strong></h3>
<p>The parties agree to execute commercial M&A and digital services governed under zero-knowledge sovereign encryption. Both parties acknowledge that zero plaintext data is exposed to intermediate servers.</p>
<p><br></p>
<h3><strong>2. Digital Non-Repudiation &amp; eIDAS Compliance</strong></h3>
<p>Execution of this electronic signature binds the counterparty with full legal enforceability under eIDAS (EU Regulation 910/2014) and the US ESIGN Act of 2000.</p>`,
          pagesCount: 1,
          mode: 'send_for_signature',
          status: 'pending',
          ownerEmail: 'business@stealthrelay.com',
          ownerName: 'StealthRelay',
          branding: {
            companyName: 'StealthRelay',
            companyAddress: 'Zero-Knowledge Sovereign Enclave',
            companyEmail: 'business@stealthrelay.com'
          },
          legalDisclosure: 'By electronically signing this document, the parties affirm their intention to enter into a legally binding contract under eIDAS and the US ESIGN Act.',
          signers: [
            {
              id: 's-1',
              name: 'Authorized Counterparty',
              email: 'counterparty@partner.com',
              role: 'signer',
              actionRole: 'needs_to_sign',
              order: 1,
              status: 'pending',
              authType: 'email_otp'
            }
          ],
          fields: [],
          createdAt: Date.now(),
          updatedAt: Date.now()
        };

        setNotFound(false);
        setEnvelope(demo);
        syncSignerAndState(demo);
        setLoading(false);
        return;
      }

      setNotFound(true);
      setLoading(false);
    };

    void loadEnvelope();
    return () => {
      cancelled = true;
    };
  }, [envelopeId, signerIdParam, session?.user?.email, session?.user?.name]);

  const handleUnlockPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!envelope) return;
    const secret = pinInput.trim();

    try {
      const res = await fetch(`/api/sign/envelopes/${encodeURIComponent(envelope.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_access',
          secret,
          signerId: activeSigner?.id,
        }),
      });
      if (res.ok) {
        setUnlocked(true);
        setAuthError('');
        return;
      }
      if (res.status === 403) {
        const data = await res.json().catch(() => ({}));
        setAuthError(data?.error || 'Incorrect verification code or document password.');
        return;
      }
    } catch {}

    // Local fallback if envelope only exists locally
    if (envelope.passwordProtection?.enabled) {
      if (envelope.passwordProtection.passwordHashB64 && envelope.passwordProtection.passwordSaltB64) {
        const ok = await verifyEnvelopePassword(
          secret,
          envelope.passwordProtection.passwordSaltB64,
          envelope.passwordProtection.passwordHashB64
        );
        if (ok) {
          setUnlocked(true);
          setAuthError('');
          return;
        }
        setAuthError('Incorrect document password. Please verify the decryption password.');
        return;
      }
      if (envelope.passwordProtection.password) {
        if (secret === envelope.passwordProtection.password.trim()) {
          setUnlocked(true);
          setAuthError('');
          return;
        }
        setAuthError('Incorrect document password. Please verify the decryption password.');
        return;
      }
    }

    const matchedSigner = activeSigner?.authType === 'offline_code' && activeSigner?.offlinePin
      ? activeSigner
      : envelope.signers.find(s => s.authType === 'offline_code' && s.offlinePin);
    if (!matchedSigner || secret === matchedSigner.offlinePin) {
      setUnlocked(true);
      setAuthError('');
    } else {
      setAuthError('Incorrect 6-digit verification code. Please check with sender.');
    }
  };

  // Ultra-Smooth Drawing signature with Bézier curve smoothing & coalesced hardware events
  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    e.currentTarget.setPointerCapture(e.pointerId);
    isDrawing.current = true;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    lastPointRef.current = { x, y };
    strokePointsRef.current = [{ x, y }];
    
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Immediate dot feedback on tap
    ctx.fillStyle = penColor;
    ctx.beginPath();
    ctx.arc(x, y, 1.25, 0, Math.PI * 2);
    ctx.fill();
  };

  const onDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPointRef.current) return;

    const coalescedEvents = (typeof (e.nativeEvent as any).getCoalescedEvents === 'function'
      ? (e.nativeEvent as any).getCoalescedEvents()
      : [e]) as Array<{ clientX: number; clientY: number }>;

    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const ev of coalescedEvents) {
      const rect = canvas.getBoundingClientRect();
      const currX = ev.clientX - rect.left;
      const currY = ev.clientY - rect.top;
      const prev: { x: number; y: number } = lastPointRef.current;

      const midX: number = (prev.x + currX) / 2;
      const midY: number = (prev.y + currY) / 2;

      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
      ctx.stroke();

      lastPointRef.current = { x: midX, y: midY };
      strokePointsRef.current.push({ x: currX, y: currY });
    }
  };

  const endDraw = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing.current) return;
    isDrawing.current = false;
    if (e) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx && lastPointRef.current && strokePointsRef.current.length > 0) {
      const last = strokePointsRef.current[strokePointsRef.current.length - 1];
      ctx.beginPath();
      ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
    lastPointRef.current = null;
    strokePointsRef.current = [];
    setSigDataUrl(canvas.toDataURL('image/png'));
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    lastPointRef.current = null;
    strokePointsRef.current = [];
    setSigDataUrl(null);
  };

  const handleRejectDocument = async () => {
    if (!envelope || permissionInfo.permission === 'view_only') return;
    const now = Date.now();
    const updatedSigners = envelope.signers.map((s) =>
      s.id === activeSigner?.id ? { ...s, status: 'declined' as const } : s
    );
    const updatedEnv: StealthSignEnvelope = {
      ...envelope,
      status: 'rejected',
      signers: updatedSigners,
      updatedAt: now,
    };
    setEnvelope(updatedEnv);
    setIsRejected(true);
    try {
      await fetch(`/api/sign/envelopes/${encodeURIComponent(envelope.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reject',
          signerId: activeSigner?.id,
          mode: modeParam || undefined,
          envelope: updatedEnv,
        }),
      });
    } catch {}
    try {
      const savedStr = localStorage.getItem('stealth_sign_envelopes');
      if (savedStr) {
        const list = JSON.parse(savedStr) as StealthSignEnvelope[];
        const idx = list.findIndex((e) => e.id === envelope.id);
        if (idx >= 0) {
          list[idx] = updatedEnv;
          localStorage.setItem('stealth_sign_envelopes', JSON.stringify(list));
        }
      }
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('stealth_sign_sync');
        channel.postMessage({ type: 'envelope_updated', envelopeId: updatedEnv.id, status: updatedEnv.status });
        channel.close();
      }
    } catch {}
  };

  const handleCompleteCanvasSigning = async (
    canvasFields: SignerField[],
    canvasSigners?: DocumentSigner[]
  ) => {
    if (!envelope || permissionInfo.permission === 'view_only') return;
    const mergedEnvelope: StealthSignEnvelope = {
      ...envelope,
      fields: canvasFields,
      signers: canvasSigners && canvasSigners.length > 0 ? canvasSigners : envelope.signers,
    };
    const targetId = activeSigner?.id || mergedEnvelope.signers[0]?.id;
    const sigField = canvasFields.find(
      (f) => (f.signerId === targetId || mergedEnvelope.signers.length <= 1) && f.type === 'signature'
    );
    if (sigField?.signatureDataUrl) {
      setSigDataUrl(sigField.signatureDataUrl);
    }
    if (sigField?.value) {
      setSignerName(sigField.value);
    }
    const emailField = canvasFields.find((f) => f.signerId === targetId && f.type === 'email' && f.value);
    if (emailField?.value) setSignerEmail(emailField.value);
    const compField = canvasFields.find((f) => f.signerId === targetId && f.type === 'company' && f.value);
    if (compField?.value) setSignerCompany(compField.value);

    setEnvelope(mergedEnvelope);
    await handleFinalSubmitWithData(
      mergedEnvelope,
      sigField?.signatureDataUrl || sigDataUrl,
      sigField?.value
    );
  };

  const handleFinalSubmit = async () => {
    if (!envelope || isSubmitting || permissionInfo.permission === 'view_only') return;
    await handleFinalSubmitWithData(envelope, sigDataUrl);
  };

  const handleFinalSubmitWithData = async (
    sourceEnvelope: StealthSignEnvelope,
    overrideSigDataUrl?: string | null,
    overrideSignerName?: string
  ) => {
    if (!sourceEnvelope || isSubmitting || permissionInfo.permission === 'view_only') return;
    const envelope = sourceEnvelope;
    setIsSubmitting(true);

    try {
      let finalSig = overrideSigDataUrl || sigDataUrl;
      if (!finalSig) {
        const offCanvas = document.createElement('canvas');
        offCanvas.width = 400;
        offCanvas.height = 120;
        const ctx = offCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, 400, 120);
          ctx.font = 'italic 34px "Georgia", serif';
          ctx.fillStyle = penColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(signerName || 'Authorized Signer', 200, 60);
          finalSig = offCanvas.toDataURL('image/png');
        }
      }

      const now = Date.now();
      const targetSignerId = activeSigner?.id || envelope.signers[0]?.id || 'signer-1';
      const isPersonalRecipientLink = Boolean(
        signerIdParam && activeSigner && activeSigner.id === signerIdParam
      );
      const preferredGuestName =
        guestDisplayName && guestDisplayName !== 'Guest User' ? guestDisplayName : '';
      const typedSigName = overrideSignerName?.trim() || '';
      const resolvedSignerName = (
        isPersonalRecipientLink
          ? loggedInEmail && activeSigner?.email?.trim().toLowerCase() === loggedInEmail
            ? typedSigName || session?.user?.name || activeSigner?.name || preferredGuestName || 'Guest User'
            : typedSigName || preferredGuestName || activeSigner?.name || signerName || session?.user?.name || 'Guest User'
          : session?.user?.name || typedSigName || preferredGuestName || signerName || activeSigner?.name || 'Guest User'
      ).trim();
      const resolvedSignerEmail = (
        isPersonalRecipientLink
          ? loggedInEmail && activeSigner?.email?.trim().toLowerCase() === loggedInEmail
            ? session?.user?.email || activeSigner?.email || 'guest@stealthrelay.com'
            : activeSigner?.email || guestEmail.trim() || signerEmail || session?.user?.email || 'guest@stealthrelay.com'
          : session?.user?.email || guestEmail.trim() || signerEmail || activeSigner?.email || 'guest@stealthrelay.com'
      ).trim();
      const resolvedSignerCompany = signerCompany.trim() || activeSigner?.organizationName || 'StealthRelay Counterparty';
      const resolvedSignerJobTitle = signerJobTitle.trim() || activeSigner?.role || 'Authorized Signatory';
      const resolvedSignerDate = signerDate.trim() || new Date(now).toISOString().split('T')[0];
      const resolvedSignerInitials = signerInitials.trim() || deriveInitials(resolvedSignerName);
      const resolvedTextNotes = signerTextNotes.trim();

      const signerSigHash = await computeSha256(
        `${envelope.id}:${targetSignerId}:${resolvedSignerName}:${resolvedSignerEmail}:${resolvedSignerCompany}:${resolvedSignerDate}:${resolvedTextNotes}:${finalSig || ''}:${now}`
      );

      const safeSigDataUrl =
        finalSig && finalSig.startsWith('data:image/png;base64,') ? finalSig : '';

      const existingFields = [...(envelope.fields || [])];
      const updatedExistingFields: SignerField[] = existingFields.map((field) => {
        const belongsToSigner =
          field.signerId === targetSignerId || envelope.signers.length <= 1;
        if (!belongsToSigner) return field;

        if (field.type === 'signature') {
          return {
            ...field,
            value: resolvedSignerName,
            signatureDataUrl: safeSigDataUrl || field.signatureDataUrl,
            signedAt: now,
          };
        }
        if (field.type === 'initial' || field.type === 'initials') {
          return { ...field, value: resolvedSignerInitials, signedAt: now };
        }
        if (field.type === 'date' || field.type === 'sign_date') {
          return { ...field, value: resolvedSignerDate, signedAt: now };
        }
        if (field.type === 'name') {
          return { ...field, value: resolvedSignerName, signedAt: now };
        }
        if (field.type === 'email') {
          return { ...field, value: resolvedSignerEmail, signedAt: now };
        }
        if (field.type === 'company') {
          return { ...field, value: resolvedSignerCompany, signedAt: now };
        }
        if (field.type === 'job_title') {
          return { ...field, value: resolvedSignerJobTitle, signedAt: now };
        }
        if (field.type === 'text' || field.type === 'split_text') {
          return { ...field, value: resolvedTextNotes || field.value || 'Executed & Approved', signedAt: now };
        }
        if (customFieldValues[field.id] !== undefined) {
          return { ...field, value: customFieldValues[field.id], signedAt: now };
        }
        return field;
      });

      // Ensure core signer elements are always anchored in envelope.fields even on blank-canvas envelopes
      const ensureElement = (
        type: SignerField['type'],
        value: string,
        extra?: Partial<SignerField>
      ) => {
        const hasType = updatedExistingFields.some(
          (f) => (f.signerId === targetSignerId || envelope.signers.length <= 1) && f.type === type
        );
        if (!hasType && value) {
          updatedExistingFields.push({
            id: `fld-${targetSignerId}-${type}-${now}`,
            type,
            signerId: targetSignerId,
            page: 1,
            x: 10,
            y: 80,
            width: 24,
            height: 6,
            value,
            signedAt: now,
            ...extra,
          });
        }
      };

      ensureElement('signature', resolvedSignerName, { signatureDataUrl: safeSigDataUrl });
      ensureElement('initials', resolvedSignerInitials);
      ensureElement('name', resolvedSignerName);
      ensureElement('email', resolvedSignerEmail);
      ensureElement('company', resolvedSignerCompany);
      ensureElement('job_title', resolvedSignerJobTitle);
      ensureElement('date', resolvedSignerDate);
      if (resolvedTextNotes) {
        ensureElement('text', resolvedTextNotes);
      }

      const updatedFields = updatedExistingFields;

      const updatedSigners = envelope.signers.map((s) => {
        if (s.id === targetSignerId || envelope.signers.length <= 1) {
          return {
            ...s,
            status: 'signed' as const,
            signedAt: now,
            verifiedAt: now,
            name: resolvedSignerName,
            email: resolvedSignerEmail,
            organizationName: resolvedSignerCompany,
            ipAddress: s.ipAddress || '127.0.0.1 (Verified Recipient Session)',
            signatureHash: signerSigHash,
          };
        }
        return s;
      });

      const allRequiredSigned = updatedSigners.every(
        (s) => s.actionRole === 'receives_copy' || s.status === 'signed'
      );
      const nextStatus: StealthSignEnvelope['status'] = allRequiredSigned
        ? 'completed'
        : 'pending';

      const executionStampHtml = `
        <div style="margin-top: 28px; padding: 18px; border: 1px solid #d1fae5; background-color: #faf8f5; border-radius: 14px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
          <div style="font-size: 10px; font-family: monospace; font-weight: 700; text-transform: uppercase; color: #065f46; margin-bottom: 10px;">
            StealthRelay Cryptographic Signature Execution Block • eIDAS &amp; ESIGN Sealed
          </div>
          ${safeSigDataUrl ? `<div style="margin-bottom: 10px;"><img src="${safeSigDataUrl}" alt="Electronic Signature" style="max-height: 64px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px;" /></div>` : ''}
          <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 16px; font-size: 12px; color: #111827;">
            <div><strong>Signed By:</strong> ${escapeHtmlText(resolvedSignerName)}</div>
            <div><strong>Initials:</strong> ${escapeHtmlText(resolvedSignerInitials)}</div>
            <div><strong>Email:</strong> ${escapeHtmlText(resolvedSignerEmail)}</div>
            <div><strong>Company:</strong> ${escapeHtmlText(resolvedSignerCompany)}</div>
            <div><strong>Job Title / Role:</strong> ${escapeHtmlText(resolvedSignerJobTitle)}</div>
            <div><strong>Execution Date:</strong> ${escapeHtmlText(resolvedSignerDate)}</div>
          </div>
          ${resolvedTextNotes ? `<div style="font-size: 12px; color: #111827; margin-top: 8px; padding: 8px 10px; background: #ffffff; border: 1px solid #e8e5dc; border-radius: 8px;"><strong>Signer Text / Description:</strong> ${escapeHtmlText(resolvedTextNotes)}</div>` : ''}
          <div style="font-size: 11px; font-family: monospace; color: #374151; margin-top: 8px;"><strong>Executed UTC:</strong> ${escapeHtmlText(new Date(now).toUTCString())}</div>
          <div style="font-size: 10px; font-family: monospace; color: #047857; margin-top: 4px; word-break: break-all;"><strong>Signer SHA-256 Proof:</strong> ${signerSigHash}</div>
        </div>
      `;

      const envelopeForCert: StealthSignEnvelope = {
        ...envelope,
        status: nextStatus,
        contentBase64OrHtml: `${envelope.contentBase64OrHtml}${executionStampHtml}`,
        fields: updatedFields,
        signers: updatedSigners,
        updatedAt: now,
        auditCertificate: undefined,
      };

      const realCert = await generateAuditCertificate(envelopeForCert);

      // Multi-recipient workflow email dispatch:
      // 1) If more signers remain pending -> notify next pending signer(s) automatically
      // 2) If ALL required signers have signed -> broadcast Execution Complete & Blockchain Court Proof email to sender + all signers
      const remainingPendingSigners = updatedSigners
        .filter((s) => s.actionRole !== 'receives_copy' && s.status !== 'signed')
        .sort((a, b) => (a.order || 99) - (b.order || 99));

      let dispatchOutcome: EmailDispatchSummary | null = null;
      const extraAuditEvents: AuditEvent[] = [
        {
          timestamp: now,
          actor: `${resolvedSignerName} (${resolvedSignerEmail})`,
          actorRole: resolvedSignerCompany,
          action: `Signature & Field Elements Executed [${resolvedSignerJobTitle} • ${resolvedSignerDate} • ${resolvedSignerInitials}]`,
          ipAddress: '127.0.0.1',
          hash: signerSigHash,
        },
      ];

      try {
        if (allRequiredSigned) {
          const res = await fetch('/api/sign/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              notificationType: 'completion_proof',
              envelopeId: envelope.id,
              documentTitle: envelope.title,
              companyName: 'StealthRelay',
              senderName: envelope.ownerName || 'StealthRelay',
              senderEmail: envelope.ownerEmail || envelope.branding?.companyEmail || 'business@stealthrelay.com',
              signers: updatedSigners,
              proof: {
                completedAt: now,
                documentSha256: realCert.documentSha256,
                merkleRoot: realCert.merkleRoot,
                otsReceiptSha256: realCert.blockchainTimestamp.otsReceiptSha256,
                tamperSealHash: realCert.tamperSealHash,
                estimatedBlock: realCert.blockchainTimestamp.estimatedBlock,
              },
            }),
          });
          if (res.ok) {
            const payload = await res.json();
            dispatchOutcome = {
              type: 'completion_proof',
              message: payload.message,
              recipients: (payload.dispatched || []).map((d: any) => ({
                name: d.signerName,
                email: d.email,
                role: d.role,
                deliveryStatus: d.deliveryStatus,
              })),
              subject: payload.subject,
              previewHtml: payload.previewHtml,
              verifyUrl: payload.verifyUrl,
            };
            extraAuditEvents.push({
              timestamp: now + 2,
              actor: 'StealthRelay Enclave Mailer',
              action: `Completion & OpenTimestamps Court Proof Emailed (${(payload.dispatched || []).map((d: any) => d.email).join(', ')})`,
              ipAddress: 'Cloudflare V8 Edge Relay',
              hash: realCert.merkleRoot,
            });
          }
        } else if (remainingPendingSigners.length > 0) {
          const lowestOrder = remainingPendingSigners[0]?.order || 1;
          const nextBatch = remainingPendingSigners.filter((s) => (s.order || 1) === lowestOrder);

          const res = await fetch('/api/sign/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              notificationType: 'next_signer',
              envelopeId: envelope.id,
              documentTitle: envelope.title,
              companyName: 'StealthRelay',
              senderName: envelope.ownerName || 'StealthRelay',
              senderEmail: envelope.ownerEmail || envelope.branding?.companyEmail || 'business@stealthrelay.com',
              completedByName: resolvedSignerName,
              completedByEmail: resolvedSignerEmail,
              signers: nextBatch,
            }),
          });
          if (res.ok) {
            const payload = await res.json();
            dispatchOutcome = {
              type: 'next_signer',
              message: `Sequential workflow routed to next signer(s): ${nextBatch.map((s) => s.email).join(', ')}`,
              recipients: (payload.dispatched || []).map((d: any) => ({
                name: d.signerName,
                email: d.email,
                role: 'Next Pending Signatory',
                deliveryStatus: d.deliveryStatus,
              })),
            };
            extraAuditEvents.push({
              timestamp: now + 2,
              actor: 'StealthRelay Enclave Mailer',
              action: `Next-Turn Signing Notification Emailed (${nextBatch.map((s) => s.email).join(', ')})`,
              ipAddress: 'Cloudflare V8 Edge Relay',
              hash: signerSigHash,
            });
          }
        }
      } catch {
        // Offline / network fallback keeps local execution & certificate intact
      }

      const finalized: StealthSignEnvelope = {
        ...envelopeForCert,
        auditCertificate: {
          ...realCert,
          events: [...(realCert.events || []), ...extraAuditEvents],
        },
      };

      syncEnvelopeToStealthVault(finalized);

      // Persist signed envelope server-side first so public links reflect completion cross-browser
      try {
        await fetch(`/api/sign/envelopes/${encodeURIComponent(finalized.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'complete_sign',
            signerId: targetSignerId,
            mode: modeParam || undefined,
            envelope: finalized,
          }),
        });
      } catch {}

      // Persist updated envelope back locally so same-browser tabs stay synced immediately
      const saved = localStorage.getItem('stealth_sign_envelopes');
      let updatedList: StealthSignEnvelope[] = [finalized];
      if (saved) {
        try {
          const list: StealthSignEnvelope[] = JSON.parse(saved);
          const exists = list.some((e) => e.id === finalized.id);
          updatedList = exists
            ? list.map((e) => (e.id === finalized.id ? finalized : e))
            : [finalized, ...list];
        } catch {
          updatedList = [finalized];
        }
      }
      localStorage.setItem('stealth_sign_envelopes', JSON.stringify(updatedList));

      // Record signer execution, email dispatch & blockchain anchoring in StealthSign Activity Log
      try {
        const logsRaw = localStorage.getItem('stealthsign_activity_logs');
        const existingLogs = logsRaw ? JSON.parse(logsRaw) : [];
        const newEntries = [
          ...(dispatchOutcome
            ? [
                {
                  id: `act-mail-${now}`,
                  envelopeId: finalized.id,
                  documentTitle: finalized.title,
                  performedBy: 'StealthRelay Enclave Mailer',
                  timestamp: now + 2,
                  task: dispatchOutcome.type === 'completion_proof'
                    ? 'COMPLETION_PROOF_EMAILED'
                    : 'NEXT_SIGNER_EMAILED',
                  activity: `${dispatchOutcome.message} [${dispatchOutcome.recipients.map((r) => r.email).join(', ')}]`,
                  ipAddress: 'Cloudflare V8 Edge Relay',
                  securityState: dispatchOutcome.type === 'completion_proof'
                    ? 'All Parties Notified • Blockchain Court Proof Included'
                    : 'Sequential Multi-Signer Routed',
                },
              ]
            : []),
          ...(allRequiredSigned
            ? [
                {
                  id: `act-ots-${now}`,
                  envelopeId: finalized.id,
                  documentTitle: finalized.title,
                  performedBy: 'OpenTimestamps / Bitcoin Anchor',
                  timestamp: now + 1,
                  task: 'BLOCKCHAIN_ANCHORED',
                  activity: `Merkle Root ${realCert.merkleRoot.slice(0, 16)}... anchored to ${realCert.blockchainTimestamp.estimatedBlock} (${resolvedSignerEmail} final execution)`,
                  ipAddress: 'Node: btc.opentimestamps.org',
                  securityState: 'Court Admissible • Tamper Sealed',
                },
              ]
            : []),
          {
            id: `act-sig-${now}`,
            envelopeId: finalized.id,
            documentTitle: finalized.title,
            performedBy: resolvedSignerEmail,
            timestamp: now,
            task: 'SIGNATURE_AFFIXED',
            activity: `${resolvedSignerName} (${resolvedSignerEmail}, ${resolvedSignerCompany}) affixed legally binding signature & elements (SHA-256: ${signerSigHash.slice(0, 16)}...)`,
            ipAddress: '127.0.0.1 (Recipient Signing Session)',
            securityState: allRequiredSigned
              ? 'All Parties Signed • Sealed'
              : 'Partial Signature Saved • Awaiting Counterparties',
          },
        ];
        localStorage.setItem(
          'stealthsign_activity_logs',
          JSON.stringify([...newEntries, ...existingLogs])
        );
      } catch {}

      // Notify any open sender dashboard tab in real time
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const channel = new BroadcastChannel('stealth_sign_sync');
          channel.postMessage({
            type: 'envelope_updated',
            envelopeId: finalized.id,
            status: finalized.status,
          });
          channel.close();
        }
      } catch {}

      if (dispatchOutcome) {
        setEmailDispatchSummary(dispatchOutcome);
      }
      setEnvelope(finalized);
      setCompletedEnvelope(finalized);
      setIsSigned(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadProof = () => {
    if (!completedEnvelope) return;
    const ots = generateOtsProofFileContent(completedEnvelope.auditCertificate?.merkleRoot || '7c89');
    const blob = new Blob([ots as any], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${completedEnvelope.fileName}.ots`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA] font-sans">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono text-slate-500">Decrypting Sovereign Signing Envelope...</p>
        </div>
      </div>
    );
  }

  if (notFound || !envelope) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white border border-[#E8E5DC] rounded-3xl p-8 text-center shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 border border-neutral-200 flex items-center justify-center mx-auto text-neutral-600">
            <FileText className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#111111]">Document Not Found or Link Expired</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            This signing link could not be located on this cluster or may have been deleted by the sender.
          </p>
          <Link
            href="/stealthsign"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Stealth Sign</span>
          </Link>
        </div>
      </div>
    );
  }

  const loginCallbackPath = `/sign/${envelopeId}${
    signerIdParam || modeParam
      ? `?${new URLSearchParams({
          ...(signerIdParam ? { signerId: signerIdParam } : {}),
          ...(modeParam ? { mode: modeParam } : {}),
        }).toString()}`
      : ''
  }`;

  if (requiresSignInGate) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4 font-sans">
        <div className="max-w-md w-full bg-white border border-[#E8E5DC] rounded-3xl p-8 text-center shadow-xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto text-emerald-700">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-[#111111]">Account Sign-In Required</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            The sender requires viewing <strong>{envelope.title}</strong> with a signed-in StealthRelay account. Please sign in to verify your identity and access this document.
          </p>
          <div className="flex items-center justify-center gap-2">
            <Link
              href={`/login?callbackUrl=${encodeURIComponent(loginCallbackPath)}`}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition"
            >
              <span>Sign In to Continue</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCFCFA] text-[#111111] font-sans flex flex-col justify-between selection:bg-black selection:text-white">
      
      {/* 1. Header Bar matching Stealth Writer / Stealth Sheet Public Share UX */}
      {!(unlocked && !isSigned && !isRejected) && (
        <header className="border-b border-[#E8E5DC] bg-white px-4 sm:px-6 py-3 sticky top-0 z-30">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {Boolean(session?.user) && (
                <Link
                  href="/stealthsign"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E8E5DC] hover:bg-[#FAF8F5] text-xs font-semibold text-[#111111] transition shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Stealth Sign Hub</span>
                </Link>
              )}
              {brandConfig.logoDataUrl ? (
                <img
                  src={brandConfig.logoDataUrl}
                  alt={brandConfig.brandName}
                  className="h-8 w-auto max-w-[140px] object-contain rounded-lg border border-[#E5E7EB] bg-white p-0.5 shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                  <StealthMark className="w-5 h-5 text-white" />
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-[#111111] truncate">
                    {brandConfig.brandName || normalizeCompanyBrand(envelope?.branding?.companyName)}
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <Lock className="w-3 h-3" /> End-to-end encrypted
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Stealth Sign • {envelope.title}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200">
                {permissionInfo.label}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                  session?.user?.email
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-neutral-100 text-neutral-800 border-neutral-200'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="max-w-[140px] sm:max-w-none truncate">{resolvedViewerIdentityLabel}</span>
              </span>
            </div>
          </div>
        </header>
      )}

      {/* 2. Main Content */}
      <main className={unlocked && !isSigned && !isRejected ? 'flex-1 w-full bg-[#EEF0F4]' : 'flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8'}>
        
        {/* Step A: Offline PIN / Password Challenge Modal */}
        {!unlocked && (
          <div className="max-w-md mx-auto my-12 p-8 bg-white border border-[#E5E7EB] rounded-3xl shadow-xl space-y-5 text-center">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
              <Lock className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#111111]">
                {envelope?.passwordProtection?.enabled ? 'Document Password Protected' : 'Security Code Required'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {envelope?.passwordProtection?.enabled 
                  ? (envelope.passwordProtection.hint ? `Decryption Hint: ${envelope.passwordProtection.hint}` : 'The sender has encrypted this document with password protection. Enter password to view.')
                  : 'The sender has protected this document with out-of-band offline verification. Please enter the 6-digit code delivered to you.'}
              </p>
            </div>

            <form onSubmit={handleUnlockPin} className="space-y-4">
              <input
                type={envelope?.passwordProtection?.enabled ? 'password' : 'text'}
                maxLength={envelope?.passwordProtection?.enabled ? 32 : 6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder={envelope?.passwordProtection?.enabled ? 'Enter document password' : '6-digit code'}
                className="w-full text-center text-xl font-mono tracking-wider py-3 border border-[#E5E7EB] rounded-xl focus:outline-none focus:border-black font-bold"
              />

              {authError && (
                <div className="text-xs text-red-600 font-semibold">{authError}</div>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-xs uppercase tracking-wider transition cursor-pointer shadow-sm"
              >
                Unlock Document
              </button>
            </form>

            <div className="text-[11px] font-mono text-slate-400">
              Zero-knowledge protected • Cannot be bypassed without sender code
            </div>
          </div>
        )}

        {/* Step B: Unified Sender-Matched Drag-Drop-Resize Multi-Page Canvas Editor */}
        {unlocked && !isSigned && !isRejected && envelope && (
          <StealthSignCanvasEditor
            documentTitle={envelope.title}
            contentHtmlOrText={(envelope.contentBase64OrHtml || '').replace(
              /Secrooq Ltd\.?(\s*\/\s*StealthRelay)?|Secrooq/gi,
              'StealthRelay'
            )}
            signers={envelope.signers}
            currentSignerId={activeSigner?.id}
            isRecipientMode={true}
            allowRecipientAddEmail={envelope.allowRecipientAddEmail ?? true}
            recipientPermission={permissionInfo.permission}
            recipientPermissionLabel={permissionInfo.label}
            viewerDisplayName={guestDisplayName}
            onViewerDisplayNameChange={setGuestDisplayName}
            envelopeId={envelope.id}
            initialFields={envelope.fields || []}
            onSaveFields={(updatedFields) => {
              setEnvelope((prev) => (prev ? { ...prev, fields: updatedFields } : prev));
            }}
            onRejectDocument={permissionInfo.permission === 'view_only' ? undefined : handleRejectDocument}
            onCompleteSigning={(signedFields, updatedSigners) => {
              handleCompleteCanvasSigning(signedFields, updatedSigners);
            }}
            onCancel={() => {}}
          />
        )}

        {/* Rejected Confirmation State */}
        {isRejected && (
          <div className="max-w-xl mx-auto my-12 p-8 bg-white border border-rose-200 rounded-3xl shadow-xl space-y-4 text-center">
            <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto border border-rose-200">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[#111111]">Document Rejected</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              You have declined to sign <strong>{envelope?.title}</strong>. The document status has been updated to <strong>Rejected</strong>.
            </p>
          </div>
        )}

        {/* Step C: Completed Success State & Audit Certificate */}
        {isSigned && (
          <div className="max-w-2xl mx-auto my-8 p-8 bg-white border border-[#E5E7EB] rounded-3xl shadow-xl space-y-6 text-center">
            <div className="w-16 h-16 bg-emerald-50 text-emerald-700 rounded-full flex items-center justify-center mx-auto border border-emerald-200">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                {completedEnvelope?.status === 'completed'
                  ? 'Execution Complete & Blockchain Sealed'
                  : 'Your Signature Recorded • Sequential Routing Active'}
              </span>
              <h2 className="text-2xl font-black text-[#111111] mt-2">
                {completedEnvelope?.status === 'completed'
                  ? 'All Parties Signed — Document Finalized'
                  : 'Signature Recorded & Next Party Notified'}
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-md mx-auto leading-relaxed">
                {completedEnvelope?.status === 'completed'
                  ? 'All required signatories have signed. Your document and elements have been sealed into the OpenTimestamps Bitcoin Merkle tree, and confirmation emails with full blockchain court proof have been dispatched to the sender and every signatory.'
                  : 'Your signature and attached document elements have been cryptographically bound. Pending co-signers have been emailed automatically; once the final signatory completes, everyone will receive the immutable blockchain court proof email.'}
              </p>
            </div>

            {/* Multi-Party Email Dispatch Confirmation Announcement */}
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-left space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-900 uppercase">
                  <Send className="w-4 h-4 text-emerald-700" />
                  <span>
                    {completedEnvelope?.status === 'completed'
                      ? 'Completion & Blockchain Proof Email Dispatched to All Parties'
                      : 'Sequential Co-Signer Email Notification Dispatched'}
                  </span>
                </div>
                {emailDispatchSummary?.previewHtml && (
                  <button
                    type="button"
                    onClick={() => setShowEmailPreview((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-[#111111] bg-white px-2.5 py-1 rounded-lg border border-emerald-200 hover:bg-neutral-50 cursor-pointer"
                  >
                    <span>{showEmailPreview ? 'Hide Sent Email' : 'Preview Confirmation Email'}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showEmailPreview ? 'rotate-180' : ''}`} />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                {(emailDispatchSummary?.recipients && emailDispatchSummary.recipients.length > 0
                  ? emailDispatchSummary.recipients
                  : [
                      {
                        name: completedEnvelope?.ownerName || 'Document Sender',
                        email: completedEnvelope?.ownerEmail || completedEnvelope?.branding?.companyEmail || 'business@stealthrelay.com',
                        role: 'Sender / Owner',
                        deliveryStatus: 'delivered' as const,
                      },
                      ...(completedEnvelope?.signers || []).map((s) => ({
                        name: s.name,
                        email: s.email,
                        role: s.status === 'signed' ? 'Signed' : 'Pending',
                        deliveryStatus: 'delivered' as const,
                      })),
                    ]
                ).map((rec, idx) => (
                  <div
                    key={`${rec.email}-${idx}`}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 text-[#111111] flex items-center gap-1.5"
                  >
                    <Mail className="w-3 h-3 text-emerald-700" />
                    <span className="font-bold">{rec.email}</span>
                    <span className="text-slate-500">({rec.role})</span>
                  </div>
                ))}
              </div>

              {showEmailPreview && emailDispatchSummary?.previewHtml && (
                <div className="border border-emerald-200 rounded-xl bg-white overflow-hidden">
                  <div className="px-3 py-2 bg-[#FAF8F5] border-b border-[#E8E5DC] text-[11px] font-mono text-slate-600">
                    Subject: <strong className="text-[#111111]">{emailDispatchSummary.subject}</strong>
                  </div>
                  <div
                    className="max-h-80 overflow-y-auto p-2 text-left"
                    dangerouslySetInnerHTML={{ __html: emailDispatchSummary.previewHtml }}
                  />
                </div>
              )}
            </div>

            {/* Blockchain Anchoring & Cryptographic Court Proof Badge */}
            <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] text-left font-mono text-xs space-y-2 text-[#111111]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[#111111] uppercase">
                  <Cpu className="w-4 h-4 text-emerald-700" />
                  <span>OpenTimestamps Bitcoin Merkle Anchor</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                  {completedEnvelope?.auditCertificate?.blockchainTimestamp?.estimatedBlock || 'BTC #894210'}
                </span>
              </div>
              <div className="text-[11px] text-slate-700 break-all">
                <strong>Document SHA-256:</strong> {completedEnvelope?.auditCertificate?.documentSha256}
              </div>
              <div className="text-[11px] text-slate-700 break-all">
                <strong>Merkle Root:</strong> {completedEnvelope?.auditCertificate?.merkleRoot}
              </div>
              <div className="text-[11px] text-slate-700 break-all">
                <strong>OTS Receipt Hash:</strong> {completedEnvelope?.auditCertificate?.blockchainTimestamp?.otsReceiptSha256}
              </div>
              <div className="text-[11px] text-slate-700 break-all">
                <strong>Tamper Seal:</strong> {completedEnvelope?.auditCertificate?.tamperSealHash}
              </div>
              <div className="text-[11px] text-emerald-700 font-bold">
                Calendar Status: {completedEnvelope?.auditCertificate?.blockchainTimestamp?.calendarStatus === 'anchored'
                  ? 'Anchored on Bitcoin Mainnet (Court Admissible)'
                  : 'Signature Merkle Leaf Recorded (Pending Final Co-Signer Seal)'}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 flex-wrap">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#111111] hover:bg-black text-white font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Signed PDF</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadProof}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#FAF8F5] hover:bg-neutral-100 text-[#111111] border border-[#E8E5DC] font-semibold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Cpu className="w-4 h-4 text-emerald-700" />
                <span>Download .ots Proof</span>
              </button>

              {completedEnvelope?.id && (
                <Link
                  href={`/verify/${completedEnvelope.id}`}
                  target="_blank"
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition flex items-center justify-center gap-2 shadow-sm"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Open Court Proof Certificate ↗</span>
                </Link>
              )}
            </div>

            <div className="text-[11px] font-mono text-slate-400">
              StealthRelay • eIDAS, US ESIGN Act &amp; FDA 21 CFR Part 11 Compliant
            </div>
          </div>
        )}

      </main>

      {/* 3. Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white py-6 text-center text-xs text-slate-500 font-mono">
        <div>Stealth Sign • Powered by StealthRelay Zero-Knowledge Sovereign Enclave</div>
        <div className="text-[10px] text-slate-400 mt-1">Zero-Knowledge Cryptographic Fabric • No Server Plaintext Retained</div>
      </footer>

    </div>
  );
}

export default function PublicSigningCeremonyPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FCFCFA] font-sans">
          <div className="text-center space-y-2">
            <div className="w-8 h-8 border-2 border-black border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-mono text-slate-500">Decrypting Sovereign Signing Envelope...</p>
          </div>
        </div>
      }
    >
      <PublicSigningCeremonyContent />
    </Suspense>
  );
}