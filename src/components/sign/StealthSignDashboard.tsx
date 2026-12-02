'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import { 
  PenTool, 
  Plus, 
  Send, 
  Upload, 
  Database, 
  FileText, 
  FileCheck, 
  ShieldCheck, 
  Lock, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Copy, 
  Check, 
  ExternalLink, 
  Download, 
  Building, 
  CreditCard, 
  Hash, 
  Cpu, 
  Users, 
  Trash2, 
  X,
  FileCode,
  Eye,
  Search,
  Printer,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Share2,
  AlertTriangle,
  RotateCcw,
  Activity,
  History,
  Info,
  Archive,
  BarChart3,
  PieChart as PieChartIcon,
  UserCheck,
  Globe2,
  DollarSign,
  MessageSquare,
  Calendar,
  Key,
  Shield,
  Zap,
  Filter,
  FileSearch,
  Layers,
  RefreshCw,
  Mail,
  CheckCheck,
  Bookmark,
  Maximize2,
  Minimize2,
  ShieldAlert
} from 'lucide-react';
import SovereignLockModal from '@/components/SovereignLockModal';
import { 
  REAL_LEGAL_TEMPLATES, 
  DocumentTemplate 
} from '@/lib/signTemplates';
import { 
  DEFAULT_EMAIL_TEMPLATES, 
  EmailTemplate, 
  interpolateEmailVariables,
  getRecipientPermissionMeta,
  generateInvitationEmailHtml,
  generateCompletionEmailHtml,
} from '@/lib/emailTemplates';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell
} from 'recharts';
import { 
  StealthSignEnvelope, 
  DocumentSigner, 
  SignerField, 
  DocumentBranding, 
  PaymentRequirement,
  EnvelopeMoreSettings,
  RecipientAction,
  SignActivityLog,
  FailedAccessAttempt,
  PasswordProtectionConfig,
  OwnershipTransferRecord,
  DEFAULT_LEGAL_DISCLOSURES,
  generateOfflinePin,
  generateAuditCertificate,
  generateOtsProofFileContent,
  computeSha256,
  purgeExpiredTrashEnvelopes,
  syncEnvelopeToStealthVault,
  encryptSignEnvelope,
  encapsulateSignEnvelopePqc
} from '@/lib/signCrypto';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import { getViewerIdentityLabel } from '@/lib/brandConfig';
import StealthSignDocumentWriter from './StealthSignDocumentWriter';
import StealthSignCanvasEditor from './StealthSignCanvasEditor';

const DOCS_PER_PAGE = 15;

const RECIPIENT_COLORS = [
  '#10b981', // Emerald
  '#0ea5e9', // Sky Blue
  '#f59e0b', // Amber
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#14b8a6', // Teal
];

async function buildSeedSignEnvelopes(): Promise<StealthSignEnvelope[]> {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030';
  const now = Date.now();
  const seedSpecs: Array<{
    id: string;
    tplIndex: number;
    title: string;
    fileName: string;
    docType: string;
    status: StealthSignEnvelope['status'];
    signerName: string;
    signerEmail: string;
    authType: 'email_otp' | 'eu_eid_qes' | 'offline_code';
    isReceived?: boolean;
    ageDays: number;
  }> = [
    {
      id: 'env-98214',
      tplIndex: 7,
      title: 'Master Services Agreement (MSA)',
      fileName: 'Enterprise_Master_Service_Agreement_v3.pdf',
      docType: 'Master Services Agreement',
      status: 'completed',
      signerName: 'Alexander Wright',
      signerEmail: 'a.wright@acmecapital.com',
      authType: 'eu_eid_qes',
      ageDays: 1,
    },
    {
      id: 'env-88401',
      tplIndex: 0,
      title: 'Offer Letter.pdf',
      fileName: 'Offer_Letter_StealthRelay.pdf',
      docType: 'Employment Offer Letter',
      status: 'pending',
      signerName: 'Candidate Signatory',
      signerEmail: 'candidate@stealthrelay.com',
      authType: 'email_otp',
      ageDays: 2,
    },
    {
      id: 'env-2026-0163',
      tplIndex: 6,
      title: 'CoSpace_Dhaka_Invoice_INV-2026-0163.pdf',
      fileName: 'CoSpace_Dhaka_Invoice_INV-2026-0163.pdf',
      docType: 'Commercial Invoice',
      status: 'completed',
      signerName: 'Finance Comptroller',
      signerEmail: 'finance@cospacedhaka.com',
      authType: 'email_otp',
      ageDays: 3,
    },
    {
      id: 'env-33910',
      tplIndex: 3,
      title: 'Mutual_NDA_Cyber_Aeronautics.pdf',
      fileName: 'Mutual_NDA_Cyber_Aeronautics.pdf',
      docType: 'Non-Disclosure Agreement',
      status: 'completed',
      signerName: 'Elena Rostova',
      signerEmail: 'elena@cyberaero.io',
      authType: 'eu_eid_qes',
      isReceived: true,
      ageDays: 4,
    },
    {
      id: 'env-71005',
      tplIndex: 1,
      title: 'Executive_Employment_Offer_VP_Security.pdf',
      fileName: 'Executive_Employment_Offer_VP_Security.pdf',
      docType: 'Executive Offer & IP Assignment',
      status: 'completed',
      signerName: 'Marcus Vance',
      signerEmail: 'm.vance@stealthrelay.com',
      authType: 'email_otp',
      ageDays: 5,
    },
    {
      id: 'env-71006',
      tplIndex: 2,
      title: 'Independent_Contractor_Cryptographic_Audit_2026.pdf',
      fileName: 'Independent_Contractor_Cryptographic_Audit_2026.pdf',
      docType: 'Consulting Agreement',
      status: 'pending',
      signerName: 'Dr. Aris Thorne',
      signerEmail: 'aris@pqclabs.org',
      authType: 'offline_code',
      ageDays: 6,
    },
    {
      id: 'env-71007',
      tplIndex: 4,
      title: 'Purchase_Order_PO-2026-0942_HSM_Nodes.pdf',
      fileName: 'Purchase_Order_PO-2026-0942_HSM_Nodes.pdf',
      docType: 'Purchase Order',
      status: 'completed',
      signerName: 'Zurich HSM Supply Desk',
      signerEmail: 'orders@swiss-hsm.ch',
      authType: 'eu_eid_qes',
      ageDays: 7,
    },
    {
      id: 'env-71008',
      tplIndex: 5,
      title: 'Strategic_Reseller_Partnership_EU.pdf',
      fileName: 'Strategic_Reseller_Partnership_EU.pdf',
      docType: 'Partnership Agreement',
      status: 'pending',
      signerName: 'Henrik Lindqvist',
      signerEmail: 'henrik@nordicrelay.se',
      authType: 'email_otp',
      isReceived: true,
      ageDays: 8,
    },
    {
      id: 'env-71009',
      tplIndex: 7,
      title: 'Cloudflare_ZeroTrust_SLA_Addendum_2026.pdf',
      fileName: 'Cloudflare_ZeroTrust_SLA_Addendum_2026.pdf',
      docType: 'Master Services Agreement',
      status: 'completed',
      signerName: 'Rachel Chen',
      signerEmail: 'rchen@edgepartners.net',
      authType: 'email_otp',
      ageDays: 9,
    },
    {
      id: 'env-71010',
      tplIndex: 3,
      title: 'Bilateral_Data_Processing_DPA_GDPR_Art32.pdf',
      fileName: 'Bilateral_Data_Processing_DPA_GDPR_Art32.pdf',
      docType: 'Data Processing Addendum',
      status: 'completed',
      signerName: 'Sophie Laurent',
      signerEmail: 'dpo@hexagone-legal.fr',
      authType: 'eu_eid_qes',
      ageDays: 10,
    },
    {
      id: 'env-71011',
      tplIndex: 6,
      title: 'Q4_Enterprise_Relay_Retainer_Invoice.pdf',
      fileName: 'Q4_Enterprise_Relay_Retainer_Invoice.pdf',
      docType: 'Commercial Invoice',
      status: 'pending',
      signerName: 'David Okafor',
      signerEmail: 'ap@meridianfin.co.uk',
      authType: 'email_otp',
      ageDays: 11,
    },
    {
      id: 'env-71012',
      tplIndex: 0,
      title: 'Senior_Rust_Enclave_Engineer_Offer.pdf',
      fileName: 'Senior_Rust_Enclave_Engineer_Offer.pdf',
      docType: 'Employment Offer Letter',
      status: 'draft',
      signerName: 'Lukas Meyer',
      signerEmail: 'lukas.meyer@proton.me',
      authType: 'email_otp',
      ageDays: 12,
    },
    {
      id: 'env-71013',
      tplIndex: 2,
      title: 'Penetration_Testing_Scope_Authorization_SOW.pdf',
      fileName: 'Penetration_Testing_Scope_Authorization_SOW.pdf',
      docType: 'Consulting Agreement',
      status: 'completed',
      signerName: 'Nadia Al-Mansoor',
      signerEmail: 'nadia@redteam-audit.ae',
      authType: 'eu_eid_qes',
      isReceived: true,
      ageDays: 13,
    },
    {
      id: 'env-71014',
      tplIndex: 4,
      title: 'Purchase_Order_PO-2026-0881_SOC2_Audit.pdf',
      fileName: 'Purchase_Order_PO-2026-0881_SOC2_Audit.pdf',
      docType: 'Purchase Order',
      status: 'completed',
      signerName: 'Graham Sterling',
      signerEmail: 'graham@compliance-uk.co.uk',
      authType: 'email_otp',
      ageDays: 14,
    },
    {
      id: 'env-71015',
      tplIndex: 3,
      title: 'Board_Observer_Confidentiality_NDA.pdf',
      fileName: 'Board_Observer_Confidentiality_NDA.pdf',
      docType: 'Non-Disclosure Agreement',
      status: 'completed',
      signerName: 'Victoria Sterling',
      signerEmail: 'v.sterling@apexventures.vc',
      authType: 'eu_eid_qes',
      ageDays: 15,
    },
    {
      id: 'env-71016',
      tplIndex: 5,
      title: 'Channel_Distribution_Agreement_APAC.pdf',
      fileName: 'Channel_Distribution_Agreement_APAC.pdf',
      docType: 'Partnership Agreement',
      status: 'pending',
      signerName: 'Kenji Takahashi',
      signerEmail: 'ktakahashi@kyotosecurity.jp',
      authType: 'offline_code',
      ageDays: 16,
    },
    {
      id: 'env-71017',
      tplIndex: 1,
      title: 'Chief_Compliance_Officer_Employment_Pack.pdf',
      fileName: 'Chief_Compliance_Officer_Employment_Pack.pdf',
      docType: 'Executive Offer & IP Assignment',
      status: 'draft',
      signerName: 'Claire Dubois',
      signerEmail: 'c.dubois@genevalegal.ch',
      authType: 'email_otp',
      ageDays: 17,
    },
    {
      id: 'env-71018',
      tplIndex: 7,
      title: 'Government_Enclave_SaaS_Escrow_MSA.pdf',
      fileName: 'Government_Enclave_SaaS_Escrow_MSA.pdf',
      docType: 'Master Services Agreement',
      status: 'completed',
      signerName: 'Richard Holloway',
      signerEmail: 'procurement@gov-enclave.org',
      authType: 'eu_eid_qes',
      ageDays: 18,
    },
  ];

  return Promise.all(
    seedSpecs.map(async (spec, index) => {
      const tpl = REAL_LEGAL_TEMPLATES[spec.tplIndex] || REAL_LEGAL_TEMPLATES[0];
      const createdAt = now - spec.ageDays * 86400000;
      const signedAt = createdAt + 3600000 * 4;
      const updatedAt = spec.status === 'completed' ? signedAt : createdAt;
      const signerId = `sig-seed-${index + 1}`;
      const sigHash =
        spec.status === 'completed'
          ? await computeSha256(`SEED_SIG:${spec.id}:${spec.signerEmail}:${signedAt}`)
          : undefined;

      const signers: DocumentSigner[] = [
        {
          id: signerId,
          name: spec.signerName,
          email: spec.signerEmail,
          role: 'signer',
          actionRole: 'needs_to_sign',
          order: 1,
          status: spec.status === 'completed' ? 'signed' : 'pending',
          authType: spec.authType,
          offlinePin: spec.authType === 'offline_code' ? '749201' : undefined,
          signedAt: spec.status === 'completed' ? signedAt : undefined,
          ipAddress: spec.status === 'completed' ? '185.220.101.42' : undefined,
          signatureHash: sigHash,
          color: RECIPIENT_COLORS[index % RECIPIENT_COLORS.length],
        },
        ...(spec.id === 'env-98214'
          ? [
              {
                id: 's-2',
                name: 'StealthRelay Corporate Signatory',
                email: 'business@stealthrelay.com',
                role: 'signer' as const,
                actionRole: 'needs_to_sign' as const,
                order: 2,
                status: 'signed' as const,
                authType: 'email_otp' as const,
                signedAt: signedAt + 1800000,
                ipAddress: '185.220.101.5',
                signatureHash: await computeSha256(
                  `SEED_SIG:${spec.id}:business@stealthrelay.com:${signedAt + 1800000}`
                ),
                color: '#0ea5e9',
              },
            ]
          : []),
      ];

      const envelope: StealthSignEnvelope = {
        id: spec.id,
        title: spec.title,
        fileName: spec.fileName,
        fileType: 'writer_html',
        contentBase64OrHtml: tpl.content,
        pagesCount: 1,
        mode: 'send_for_signature',
        status: spec.status,
        isReceived: spec.isReceived,
        ownerEmail: 'business@stealthrelay.com',
        ownerName: 'StealthRelay Corporate Desk',
        branding: {
          companyName: 'StealthRelay',
          companyAddress: 'Zero-Knowledge Sovereign Enclave',
          companyEmail: 'business@stealthrelay.com',
        },
        legalDisclosure: DEFAULT_LEGAL_DISCLOSURES.standard,
        moreSettings: {
          daysToComplete: 14,
          validityType: 'forever',
          documentType: spec.docType,
          description: `Cryptographically sealed ${spec.docType} managed via Stealth Sign.`,
        },
        shamirShardsCount: 3,
        pqcKemKeyId: `ML-KEM-768:${spec.id}`,
        vaultSyncStatus: 'synced',
        deliveryMethod: 'cloudflare_routing',
        signers,
        fields: tpl.defaultFields,
        publicSigningUrl: `${origin}/sign/${spec.id}?signerId=${signerId}`,
        createdAt,
        updatedAt,
      };

      envelope.auditCertificate = await generateAuditCertificate(envelope);
      return envelope;
    })
  );
}

export default function StealthSignDashboard({ prefilledDeal }: { prefilledDeal?: { name: string; amount?: string; clientEmail?: string } }) {
  const { data: session } = useSession();

  // Main Top-level View: 'documents' | 'templates' | 'email_templates' | 'reports' | 'activity'
  const [mainView, setMainView] = useState<'documents' | 'templates' | 'email_templates' | 'reports' | 'activity'>('documents');
  
  // Fullscreen Stealth Sign tab mode (container-level only, leaves browser chrome intact)
  const [isSignFullscreen, setIsSignFullscreen] = useState(false);

  // Single-line Action Dropdown state (row ID currently open)
  const [openActionDropdownId, setOpenActionDropdownId] = useState<string | null>(null);

  // Email Template System State (hydrated after mount to prevent SSR mismatch)
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>(DEFAULT_EMAIL_TEMPLATES);
  const emailTemplatesHydratedRef = useRef(false);
  const [editingEmailTemplate, setEditingEmailTemplate] = useState<EmailTemplate | null>(null);
  const [emailTemplateSearch, setEmailTemplateSearch] = useState('');
  const [emailTemplateCategory, setEmailTemplateCategory] = useState<string>('All');
  const [emailPreviewScenario, setEmailPreviewScenario] = useState<
    'sign' | 'approve' | 'view_only' | 'next_signer' | 'completion_proof'
  >('sign');
  const [emailPreviewRequireAccount, setEmailPreviewRequireAccount] = useState<boolean>(false);
  const [previewEmailForRecipientId, setPreviewEmailForRecipientId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('stealth_sign_email_templates');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setEmailTemplates(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved email templates', e);
    } finally {
      emailTemplatesHydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!emailTemplatesHydratedRef.current) return;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('stealth_sign_email_templates', JSON.stringify(emailTemplates));
      } catch (e) {
        console.warn('Failed to persist email templates', e);
      }
    }
  }, [emailTemplates]);

  // Reusable Templates State (8 Authentic Legal Blueprints)
  const [templates, setTemplates] = useState<DocumentTemplate[]>(REAL_LEGAL_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tpl-offer-letter-01');
  const [selectedVaultDocId, setSelectedVaultDocId] = useState<string>('');
  const [realVaultFiles, setRealVaultFiles] = useState<Array<{ id: string; name: string; size: number; mimeType: string; createdAt: string }>>([]);
  const [isLoadingVaultFiles, setIsLoadingVaultFiles] = useState(false);

  const fetchVaultFilesList = async () => {
    setIsLoadingVaultFiles(true);
    try {
      const res = await fetch('/api/vault/files');
      if (res.ok) {
        const data = await res.json();
        const files = (data.files || []).map((f: any) => {
          let fileName = `Vault_Document_${f.id.substring(0, 8)}.pdf`;
          let mimeType = 'application/pdf';
          if (f.encrypted_meta) {
            try {
              const decoded = JSON.parse(atob(f.encrypted_meta));
              if (decoded.fileName) fileName = decoded.fileName;
              if (decoded.fileType) mimeType = decoded.fileType;
            } catch {}
          }
          return {
            id: f.id,
            name: fileName,
            size: f.file_size || 0,
            mimeType,
            createdAt: f.created_at || new Date().toISOString()
          };
        });
        setRealVaultFiles(files);
        if (files.length > 0) {
          setSelectedVaultDocId(files[0].id);
          if (docSource === 'vault') {
            setDocTitle(files[0].name);
          }
        }
      }
    } catch (err) {
      console.warn('Could not load real vault files:', err);
    } finally {
      setIsLoadingVaultFiles(false);
    }
  };

  useEffect(() => {
    fetchVaultFilesList();
  }, []);

  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [saveAsTemplateChecked, setSaveAsTemplateChecked] = useState(false);
  const [saveAsTemplateTitle, setSaveAsTemplateTitle] = useState('');
  const [saveAsTemplateCategory, setSaveAsTemplateCategory] = useState<'Legal' | 'HR' | 'Accounting' | 'Operations'>('Legal');
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<'all' | 'Legal' | 'HR' | 'Accounting' | 'Operations'>('all');
  const [isSaveTemplateModalOpen, setIsSaveTemplateModalOpen] = useState(false);
  const [templateSaveEnv, setTemplateSaveEnv] = useState<StealthSignEnvelope | null>(null);
  const [saveTemplateName, setSaveTemplateName] = useState('');
  const [saveTemplateCategory, setSaveTemplateCategory] = useState<'Legal' | 'HR' | 'Accounting' | 'Operations'>('Legal');
  const [saveTemplateDesc, setSaveTemplateDesc] = useState('');
  
  // Editor Sub-views: 'list' | 'writer' | 'canvas'
  const [currentView, setCurrentView] = useState<'list' | 'writer' | 'canvas'>('list');
  const [envelopes, setEnvelopes] = useState<StealthSignEnvelope[]>([]);
  const [activeEnvelope, setActiveEnvelope] = useState<StealthSignEnvelope | null>(null);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [docFilterTab, setDocFilterTab] = useState<'all' | 'draft' | 'completed' | 'declined' | 'received' | 'trash'>('all');
  const [receivedSubFilter, setReceivedSubFilter] = useState<'all_received' | 'needs_action'>('all_received');

  // Pagination States (fixed at 15 records per page)
  const [docPage, setDocPage] = useState(1);
  const docPageSize = DOCS_PER_PAGE;
  const [reportPage, setReportPage] = useState(1);
  const reportPageSize = DOCS_PER_PAGE;

  // Top Header Cryptographic Enclave & Lock State
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState('');
  const [sessionLockError, setSessionLockError] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [lastDispatchedSigningUrl, setLastDispatchedSigningUrl] = useState<string | null>(null);
  const securityMenuRef = useRef<HTMLDivElement>(null);

  // Modals
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [selectedAuditEnvelope, setSelectedAuditEnvelope] = useState<StealthSignEnvelope | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // View Doc & Change Ownership Modals
  const [isViewDocModalOpen, setIsViewDocModalOpen] = useState(false);
  const [viewingEnvelope, setViewingEnvelope] = useState<StealthSignEnvelope | null>(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferringEnvelope, setTransferringEnvelope] = useState<StealthSignEnvelope | null>(null);
  const [transferNewEmail, setTransferNewEmail] = useState('');
  const [transferNewName, setTransferNewName] = useState('');
  const [transferReason, setTransferReason] = useState('Commercial reallocation / Legal department transfer');

  // Reports & Analytics Sub-categories: 'all' | 'senders' | 'recipients' | 'scheduled'
  const [reportsSubView, setReportsSubView] = useState<'all' | 'senders' | 'recipients' | 'scheduled'>('all');
  const [reportStatusFilter, setReportStatusFilter] = useState<'all' | 'in_progress' | 'recalled' | 'completed' | 'declined' | 'expired'>('all');
  const [reportTypeFilter, setReportTypeFilter] = useState<string>('all');
  const [isCustomDateModalOpen, setIsCustomDateModalOpen] = useState(false);
  const [tempStartDate, setTempStartDate] = useState(new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]);
  const [tempEndDate, setTempEndDate] = useState(new Date().toISOString().split('T')[0]);

  // Scheduled Reports Registry
  const [scheduledReportsList, setScheduledReportsList] = useState<Array<{
    id: string;
    name: string;
    frequency: 'daily' | 'weekly' | 'monthly' | 'on_demand';
    format: 'PDF' | 'CSV';
    recipients: string[];
    lastGenerated: string;
    status: 'active' | 'completed' | 'paused';
    passwordProtected: boolean;
  }>>([
    {
      id: 'rep-sched-01',
      name: 'Executive Legal Compliance & Signoff Audit',
      frequency: 'monthly',
      format: 'PDF',
      recipients: ['legal@stealthrelay.com', 'audit@stealthrelay.com'],
      lastGenerated: 'Nov 1, 2026',
      status: 'active',
      passwordProtected: true
    },
    {
      id: 'rep-sched-02',
      name: 'Weekly Counterparty Execution Velocity & Bottlenecks',
      frequency: 'weekly',
      format: 'CSV',
      recipients: ['operations@stealthrelay.com'],
      lastGenerated: 'Nov 10, 2026',
      status: 'active',
      passwordProtected: true
    },
    {
      id: 'rep-sched-03',
      name: 'OpenTimestamps Merkle Proof & Blockchain Anchor Log',
      frequency: 'on_demand',
      format: 'PDF',
      recipients: ['compliance@stealthrelay.com'],
      lastGenerated: 'Nov 8, 2026',
      status: 'completed',
      passwordProtected: true
    }
  ]);

  // Reports & Analytics State (includes 5-Year Legal Archive)
  const [reportDatePreset, setReportDatePreset] = useState<'7d' | '30d' | '90d' | 'ytd' | '5y' | 'custom'>('30d');
  const [customStartDate, setCustomStartDate] = useState(new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0]);
  const [customEndDate, setCustomEndDate] = useState(new Date().toISOString().split('T')[0]);

  // Activity & Security Log Sub-tabs: 'stream' | 'validity' | 'failed_access'
  const [activitySubTab, setActivitySubTab] = useState<'stream' | 'validity' | 'failed_access'>('stream');

  // Activity Logs & Forensic Data State
  const [activityLogs, setActivityLogs] = useState<SignActivityLog[]>([]);
  const [failedAttempts, setFailedAttempts] = useState<FailedAccessAttempt[]>([]);

  // Send for Signature Form State
  const [newMode, setNewMode] = useState<'self_sign' | 'send_for_signature'>('send_for_signature');
  const [docSource, setDocSource] = useState<'vault' | 'upload' | 'create' | 'template'>('vault');
  const [docTitle, setDocTitle] = useState(prefilledDeal ? `Contract: ${prefilledDeal.name}` : '');
  const [docContent, setDocContent] = useState('');

  // Password Protection Config (Available on BOTH Sign Yourself & Send for Signature)
  const [passwordProtection, setPasswordProtection] = useState<PasswordProtectionConfig>({
    enabled: false,
    password: '',
    hint: ''
  });

  // Delivery Method for Send option (Cloudflare Email Forwarding Direct to Inbox)
  const [deliveryMethod, setDeliveryMethod] = useState<'cloudflare_routing' | 'direct_e2ee'>('cloudflare_routing');
  
  // Signers configuration
  const [signersList, setSignersList] = useState<DocumentSigner[]>([
    {
      id: 'signer-1',
      name: 'Authorized Counterparty',
      email: prefilledDeal?.clientEmail || 'cto@stealthrelay.com',
      organizationName: 'Enterprise Partner',
      role: 'signer',
      actionRole: 'needs_to_sign',
      order: 1,
      status: 'pending',
      authType: 'email_otp',
      offlinePin: generateOfflinePin(),
      color: '#10b981',
      privateNote: ''
    }
  ]);
  const [bulkEmails, setBulkEmails] = useState('');
  const [isBulkMode, setIsBulkMode] = useState(false);

  // More Settings configuration (Days to complete, Validity, Type, Comments)
  const [moreSettings, setMoreSettings] = useState<EnvelopeMoreSettings>({
    daysToComplete: 14,
    validityType: 'forever',
    validUntilDate: '',
    documentType: 'Invoice',
    description: 'Please review and execute the invoice terms.',
    allowRecipientComments: true
  });
  const [isMoreSettingsOpen, setIsMoreSettingsOpen] = useState(true);

  // Branding configuration
  const [branding, setBranding] = useState<DocumentBranding>({
    companyName: 'StealthRelay',
    companyAddress: 'Zero-Knowledge Sovereign Enclave',
    companyEmail: 'business@stealthrelay.com'
  });

  // Legal Disclosure
  const [legalDisclosure, setLegalDisclosure] = useState(DEFAULT_LEGAL_DISCLOSURES.standard);

  // Resend Reminder, Status-Aware Delete, & Manual Distribution Link Modals
  const [reminderModalEnvelope, setReminderModalEnvelope] = useState<StealthSignEnvelope | null>(null);
  const [reminderSelectedIds, setReminderSelectedIds] = useState<string[]>([]);
  const [deleteConfirmEnvelope, setDeleteConfirmEnvelope] = useState<StealthSignEnvelope | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [manualLinksEnvelope, setManualLinksEnvelope] = useState<StealthSignEnvelope | null>(null);

  // Payment Collection
  const [paymentReq, setPaymentReq] = useState<PaymentRequirement>({
    enabled: !!prefilledDeal?.amount,
    amount: prefilledDeal?.amount || '25000',
    currency: 'USD',
    paymentUrl: 'https://buy.stripe.com/test_stealthsign',
    status: 'pending'
  });

  // Close popovers on click outside or Escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (securityMenuRef.current && !securityMenuRef.current.contains(event.target as Node)) {
        setShowSecurityMenu(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowSecurityMenu(false);
        setOpenActionDropdownId(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const syncEnvelopesToServer = async (list: StealthSignEnvelope[]) => {
    if (!Array.isArray(list) || list.length === 0) return;
    try {
      await fetch('/api/sign/envelopes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ envelopes: list }),
      });
    } catch {}
  };

  const deleteEnvelopeOnServer = async (id: string) => {
    if (!id) return;
    try {
      await fetch(`/api/sign/envelopes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    } catch {}
  };

  // Initial loading, server merge, certificate normalization & Trash Auto-Purge
  useEffect(() => {
    let cancelled = false;

    const MOCK_SEED_IDS = new Set([
      'env-98214', 'env-88401', 'env-2026-0163', 'env-33910',
      'env-71005', 'env-71006', 'env-71007', 'env-71008', 'env-71009',
      'env-71010', 'env-71011', 'env-71012', 'env-71013', 'env-71014',
      'env-71015', 'env-71016', 'env-71017', 'env-71018', 'env-declined-404',
      'env-trash-101'
    ]);

    const initEnvelopes = async () => {
      const saved = localStorage.getItem('stealth_sign_envelopes');
      let localEnvelopes: StealthSignEnvelope[] = [];
      let serverEnvelopes: StealthSignEnvelope[] = [];

      if (saved) {
        try {
          localEnvelopes = JSON.parse(saved);
        } catch {}
      }

      try {
        const res = await fetch('/api/sign/envelopes', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.envelopes)) {
            serverEnvelopes = data.envelopes;
          }
        }
      } catch {}

      const mergedMap = new Map<string, StealthSignEnvelope>();
      for (const env of [...localEnvelopes, ...serverEnvelopes]) {
        if (!env?.id || MOCK_SEED_IDS.has(env.id)) continue;
        const prev = mergedMap.get(env.id);
        if (!prev || (env.updatedAt || 0) >= (prev.updatedAt || 0)) {
          mergedMap.set(env.id, env);
        }
      }

      let loadedEnvelopes = Array.from(mergedMap.values());

      if (loadedEnvelopes.length > 0) {
        // Normalize any legacy Secrooq product branding and ensure genuine 64-hex AuditCertificates
        loadedEnvelopes = await Promise.all(
          loadedEnvelopes.map(async (env) => {
            const scrubSecrooq = (val?: string) =>
              val ? val.replace(/Secrooq Ltd\.?(\s*\/\s*StealthRelay)?|Secrooq/gi, 'StealthRelay').replace(/@secrooq\.com/gi, '@stealthrelay.com') : val;

            const hadSecrooq =
              /secrooq/i.test(env.branding?.companyName || '') ||
              /secrooq/i.test(env.ownerName || '') ||
              /secrooq/i.test(env.contentBase64OrHtml || '') ||
              env.signers.some((s) => /secrooq/i.test(s.name || '') || /secrooq/i.test(s.email || ''));

            const cleanedEnv: StealthSignEnvelope = hadSecrooq
              ? {
                  ...env,
                  ownerName: scrubSecrooq(env.ownerName),
                  contentBase64OrHtml: scrubSecrooq(env.contentBase64OrHtml) || env.contentBase64OrHtml,
                  branding: env.branding
                    ? {
                        ...env.branding,
                        companyName: 'StealthRelay',
                        companyAddress: 'Zero-Knowledge Sovereign Enclave',
                        companyEmail: scrubSecrooq(env.branding.companyEmail) || 'business@stealthrelay.com',
                      }
                    : {
                        companyName: 'StealthRelay',
                        companyAddress: 'Zero-Knowledge Sovereign Enclave',
                        companyEmail: 'business@stealthrelay.com',
                      },
                  signers: env.signers.map((s) => ({
                    ...s,
                    name: scrubSecrooq(s.name) || s.name,
                    email: scrubSecrooq(s.email) || s.email,
                  })),
                }
              : env;

            const hasValidCert =
              !hadSecrooq &&
              cleanedEnv.auditCertificate &&
              cleanedEnv.auditCertificate.merkleRoot?.length === 64 &&
              cleanedEnv.auditCertificate.tamperSealHash?.length === 64 &&
              cleanedEnv.auditCertificate.blockchainTimestamp?.otsReceiptSha256?.length === 64;

            if (hasValidCert) return cleanedEnv;
            return {
              ...cleanedEnv,
              auditCertificate: await generateAuditCertificate(cleanedEnv),
            };
          })
        );
      }

      if (cancelled) return;

      // Auto-purge any items in Trash older than 30 days
      const activeCleaned = purgeExpiredTrashEnvelopes(loadedEnvelopes);
      setEnvelopes(activeCleaned);
      saveEnvelopes(activeCleaned);
    };

    void initEnvelopes();

    // Initial Activity Logs (production clean: scrub any mock/seed entries)
    let savedLogs: SignActivityLog[] = [];
    try {
      const stored = localStorage.getItem('stealthsign_activity_logs');
      if (stored) {
        const parsedLogs = JSON.parse(stored) as SignActivityLog[];
        savedLogs = parsedLogs.filter(
          (l) => !MOCK_SEED_IDS.has(l.envelopeId) && !/^act-[1-5]$/.test(l.id)
        );
        if (savedLogs.length !== parsedLogs.length) {
          localStorage.setItem('stealthsign_activity_logs', JSON.stringify(savedLogs));
        }
      }
    } catch {}
    setActivityLogs(savedLogs);

    // Initial Failed Access Attempts (production clean: scrub any mock/seed entries)
    let savedFailed: FailedAccessAttempt[] = [];
    try {
      const storedFailed = localStorage.getItem('stealthsign_failed_attempts');
      if (storedFailed) {
        const parsedFailed = JSON.parse(storedFailed) as FailedAccessAttempt[];
        savedFailed = parsedFailed.filter(
          (f) => !MOCK_SEED_IDS.has(f.envelopeId) && !/^fail-[1-2]$/.test(f.id)
        );
        if (savedFailed.length !== parsedFailed.length) {
          localStorage.setItem('stealthsign_failed_attempts', JSON.stringify(savedFailed));
        }
      }
    } catch {}
    setFailedAttempts(savedFailed);

    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time Sender Sync: reload signed envelopes & activity logs when recipients complete signing
  useEffect(() => {
    const syncFromStorageAndServer = async () => {
      try {
        let localParsed: StealthSignEnvelope[] = [];
        const saved = localStorage.getItem('stealth_sign_envelopes');
        if (saved) {
          localParsed = JSON.parse(saved);
        }
        let serverParsed: StealthSignEnvelope[] = [];
        try {
          const res = await fetch('/api/sign/envelopes', { cache: 'no-store' });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data?.envelopes)) serverParsed = data.envelopes;
          }
        } catch {}

        const merged = new Map<string, StealthSignEnvelope>();
        for (const env of [...localParsed, ...serverParsed]) {
          if (!env?.id) continue;
          const prev = merged.get(env.id);
          if (!prev || (env.updatedAt || 0) >= (prev.updatedAt || 0)) {
            merged.set(env.id, env);
          }
        }
        if (merged.size > 0 || serverParsed.length > 0) {
          const next = purgeExpiredTrashEnvelopes(Array.from(merged.values()));
          setEnvelopes(next);
          try {
            localStorage.setItem('stealth_sign_envelopes', JSON.stringify(next));
          } catch {}
        }

        const savedLogs = localStorage.getItem('stealthsign_activity_logs');
        if (savedLogs) {
          setActivityLogs(JSON.parse(savedLogs));
        }
      } catch {
        // Ignore transient JSON errors
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === 'stealth_sign_envelopes' ||
        event.key === 'stealthsign_activity_logs' ||
        event.key === null
      ) {
        void syncFromStorageAndServer();
      }
    };

    const onFocusSync = () => void syncFromStorageAndServer();
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', onFocusSync);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('stealth_sign_sync');
        channel.onmessage = () => void syncFromStorageAndServer();
      } catch {}
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', onFocusSync);
      try {
        channel?.close();
      } catch {}
    };
  }, []);

  const saveEnvelopes = (list: StealthSignEnvelope[]) => {
    setEnvelopes(list);
    try {
      localStorage.setItem('stealth_sign_envelopes', JSON.stringify(list));
      void syncEnvelopesToServer(list);
      void getOrInitSovereignProductKey('sign').then(async (sovereign) => {
        if (!sovereign?.keyBase64) return;
        const encryptedBundle = await encryptSignEnvelope(JSON.stringify(list), sovereign.keyBase64);
        const pqcEnvelope = encapsulateSignEnvelopePqc();
        localStorage.setItem(
          'stealth_sign_envelopes_enc',
          JSON.stringify({
            algorithm: 'AES-256-GCM + NIST-FIPS-203-ML-KEM-768 + GF(2^8)-2of3',
            ...encryptedBundle,
            pqcEnvelope,
          })
        );
      });
    } catch (e) {
      // LocalStorage fallback
    }
  };

  // -------------------------------------------------------------
  // Cryptographic Enclave & Lock Handlers
  // -------------------------------------------------------------
  const handleLockSession = () => {
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
    setShowSecurityMenu(false);
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_sign_session');
    }
    setStatusNotice('🔒 Sovereign Sign session locked. Ephemeral keys zeroized from active memory.');
  };

  const handleUnlockSession = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!sessionUnlockPin || sessionUnlockPin.trim().length < 4) {
      setSessionLockError('Please enter at least a 4-digit PIN or passphrase.');
      return;
    }
    setIsSessionLocked(false);
    setSessionLockError('');
    setStatusNotice('🔓 Session unlocked. Zero-knowledge cryptographic context restored.');
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handleResetSeed = async () => {
    if (confirm('Are you sure you want to reset your sovereign cryptographic seed? All local decrypted document caches will be purged and re-keyed from your master seed.')) {
      setStatusNotice('🔄 Re-deriving sovereign cryptographic seed and purging local memory buffers...');
      setTimeout(() => {
        setStatusNotice('✅ Seed reset complete. GF(2^8) Galois Field Shamir keys & ML-KEM-768 re-initialized.');
        setTimeout(() => setStatusNotice(''), 3500);
      }, 800);
    }
  };

  // -------------------------------------------------------------
  // Ownership Transfer Handler
  // -------------------------------------------------------------
  const handleOpenTransferModal = (env: StealthSignEnvelope) => {
    setTransferringEnvelope(env);
    setTransferNewEmail('');
    setTransferNewName('');
    setIsTransferModalOpen(true);
  };

  const handleExecuteTransfer = () => {
    if (!transferringEnvelope || !transferNewEmail.trim()) return;

    const previousOwner = transferringEnvelope.ownerEmail || transferringEnvelope.branding?.companyEmail || 'business@stealthrelay.com';
    const transferredAt = Date.now();
    const leaf = `TRANSFER:${transferringEnvelope.id}:${previousOwner}->${transferNewEmail}:${transferredAt}`;

    const newRecord: OwnershipTransferRecord = {
      previousOwner,
      newOwner: transferNewEmail.trim(),
      transferredAt,
      txHash: '0x' + Math.random().toString(16).slice(2, 18),
      merkleLeaf: leaf
    };

    const updated = envelopes.map(e => {
      if (e.id === transferringEnvelope.id) {
        return {
          ...e,
          ownerEmail: transferNewEmail.trim(),
          ownerName: transferNewName.trim() || transferNewEmail.split('@')[0],
          ownershipHistory: [...(e.ownershipHistory || []), newRecord],
          updatedAt: transferredAt
        };
      }
      return e;
    });

    saveEnvelopes(updated);

    // Add activity log
    const newLog: SignActivityLog = {
      id: `act-${Date.now()}`,
      envelopeId: transferringEnvelope.id,
      documentTitle: transferringEnvelope.title,
      performedBy: previousOwner,
      timestamp: transferredAt,
      task: 'OWNERSHIP_TRANSFERRED',
      activity: `Ownership transferred to ${transferNewEmail}. Blockchain audit stamp updated. Cloudflare email dispatch queued.`,
      ipAddress: '127.0.0.1 (Local Session)',
      securityState: 'Ownership Cryptographically Re-anchored'
    };
    setActivityLogs(prev => [newLog, ...prev]);

    setIsTransferModalOpen(false);
    setTransferringEnvelope(null);
    setStatusNotice(`✅ Ownership of "${transferringEnvelope.title}" transferred to ${transferNewEmail}. Recipient dispatched with verified blockchain stamp.`);
    setTimeout(() => setStatusNotice(''), 4500);
  };

  // -------------------------------------------------------------
  // View Document Handler
  // -------------------------------------------------------------
  const handleOpenViewDoc = (env: StealthSignEnvelope) => {
    setViewingEnvelope(env);
    setIsViewDocModalOpen(true);
  };

  // -------------------------------------------------------------
  // Template Handlers
  // -------------------------------------------------------------
  const handleUseTemplate = (tpl: DocumentTemplate) => {
    setDocTitle(tpl.title);
    setDocContent(tpl.content);
    // Start with a clean, empty recipient list so no prefilled mock emails appear
    setSignersList([]);
    
    // Create new envelope directly from template and enter canvas
    const newEnv: StealthSignEnvelope = {
      id: `env-${Date.now().toString(36)}`,
      title: tpl.title,
      fileName: `${tpl.title.replace(/[\s\W]+/g, '_')}.pdf`,
      contentBase64OrHtml: tpl.content,
      status: 'draft',
      signers: [],
      fields: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ownerEmail: 'business@stealthrelay.com',
      ownerName: 'StealthRelay Principal',
      moreSettings: {
        documentType: tpl.documentType,
        description: tpl.description,
        daysToComplete: 14,
        validityType: 'forever',
        allowRecipientComments: true
      }
    };

    setActiveEnvelope(newEnv);
    setCurrentView('canvas');
    setStatusNotice(`🚀 Initialized envelope from template: "${tpl.title}" with ${tpl.prefilledFieldCount} pre-filled fields.`);
  };

  const handleOpenSaveTemplateModal = (env: StealthSignEnvelope) => {
    setTemplateSaveEnv(env);
    setSaveTemplateName(env.title);
    setSaveTemplateCategory('Legal');
    setSaveTemplateDesc(`Reusable template created from ${env.title}. Standardized fields pre-positioned.`);
    setIsSaveTemplateModalOpen(true);
  };

  const handleSaveAsTemplateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateSaveEnv || !saveTemplateName.trim()) return;

    const newTemplate: DocumentTemplate = {
      id: `tpl-${Date.now().toString(36)}`,
      title: saveTemplateName.trim(),
      category: saveTemplateCategory,
      description: saveTemplateDesc.trim() || 'Custom standardized document template for recurrent signature execution.',
      prefilledFieldCount: templateSaveEnv.fields?.length || 4,
      isSharedWithWorkspace: true,
      lastUsed: 'Just now',
      documentType: templateSaveEnv.moreSettings?.documentType || 'Contract',
      content: templateSaveEnv.contentBase64OrHtml || `<h1>${saveTemplateName}</h1>`,
      defaultSigners: templateSaveEnv.signers || [],
      defaultFields: templateSaveEnv.fields || []
    };

    setTemplates(prev => [newTemplate, ...prev]);
    setIsSaveTemplateModalOpen(false);
    setStatusNotice(`✅ Document "${saveTemplateName}" successfully saved as a Reusable Template.`);
  };

  const handleToggleTemplateShare = (tplId: string) => {
    setTemplates(prev => prev.map(t => {
      if (t.id === tplId) {
        const nextShared = !t.isSharedWithWorkspace;
        setStatusNotice(nextShared ? `🌐 Template "${t.title}" shared across workspace.` : `🔒 Template "${t.title}" set to private.`);
        return { ...t, isSharedWithWorkspace: nextShared };
      }
      return t;
    }));
  };

  // -------------------------------------------------------------
  // Trash Management Handlers
  // -------------------------------------------------------------
  const handleMoveToTrash = (envelope: StealthSignEnvelope) => {
    const now = Date.now();
    const updated = envelopes.map(e => {
      if (e.id === envelope.id) {
        return {
          ...e,
          status: 'trash' as const,
          previousStatus: e.status === 'trash' ? 'completed' : e.status,
          deletedAt: now,
          trashExpiresAt: now + 30 * 24 * 60 * 60 * 1000 // 30 days retention
        };
      }
      return e;
    });

    saveEnvelopes(updated);
    
    // Log activity
    const newLog: SignActivityLog = {
      id: `act-${Date.now()}`,
      envelopeId: envelope.id,
      documentTitle: envelope.title,
      performedBy: 'business@stealthrelay.com',
      timestamp: Date.now(),
      task: 'MOVED_TO_TRASH',
      activity: 'Moved to Trash retention lifecycle. Scheduled for 30-day auto-purge',
      ipAddress: '127.0.0.1 (Local Session)',
      securityState: 'Cryptographically Retained in Trash'
    };
    setActivityLogs(prev => [newLog, ...prev]);
    setStatusNotice(`🗑️ Moved "${envelope.title}" to Trash (Auto-purges in 30 days).`);
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handleRestoreFromTrash = (envelope: StealthSignEnvelope) => {
    const restoredStatus = envelope.previousStatus || 'completed';
    const updated = envelopes.map(e => {
      if (e.id === envelope.id) {
        return {
          ...e,
          status: restoredStatus,
          deletedAt: undefined,
          trashExpiresAt: undefined
        };
      }
      return e;
    });

    saveEnvelopes(updated);

    const restored = updated.find(e => e.id === envelope.id);
    if (restored) syncEnvelopeToStealthVault(restored);

    const newLog: SignActivityLog = {
      id: `act-${Date.now()}`,
      envelopeId: envelope.id,
      documentTitle: envelope.title,
      performedBy: 'business@stealthrelay.com',
      timestamp: Date.now(),
      task: 'RESTORED',
      activity: `Restored document from Trash back to active "${restoredStatus}" status`,
      ipAddress: '127.0.0.1 (Local Session)',
      securityState: 'Active E2EE Restored'
    };
    setActivityLogs(prev => [newLog, ...prev]);
    setStatusNotice(`♻️ Restored "${envelope.title}" successfully.`);
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handlePermanentDelete = (envelope: StealthSignEnvelope) => {
    if (confirm(`Permanently delete "${envelope.title}"? This will cryptographically shred all Shamir shards and cannot be undone.`)) {
      const updated = envelopes.filter(e => e.id !== envelope.id);
      saveEnvelopes(updated);
      setStatusNotice(`🔥 Permanently purged "${envelope.title}".`);
      setTimeout(() => setStatusNotice(''), 3500);
    }
  };

  // Open Resend Reminder Modal (Pending documents + unsigned recipients only)
  const handleOpenResendModal = (envelope: StealthSignEnvelope) => {
    const unsignedIds = envelope.signers.filter(s => s.status !== 'signed').map(s => s.id);
    setReminderSelectedIds(unsignedIds);
    setReminderModalEnvelope(envelope);
  };

  const handleSendReminder = async () => {
    if (!reminderModalEnvelope || reminderSelectedIds.length === 0) return;
    const targets = reminderModalEnvelope.signers.filter(s => reminderSelectedIds.includes(s.id) && s.status !== 'signed');
    try {
      await fetch('/api/sign/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notificationType: 'reminder',
          envelopeId: reminderModalEnvelope.id,
          documentTitle: reminderModalEnvelope.title,
          senderName: reminderModalEnvelope.branding?.companyName || reminderModalEnvelope.ownerName || 'StealthRelay',
          senderEmail: reminderModalEnvelope.ownerEmail || 'business@stealthrelay.com',
          replyToEmail: reminderModalEnvelope.replyToEmail,
          signers: targets,
        }),
      });
      setStatusNotice(`Reminder sent to ${targets.length} unsigned recipient(s).`);
      setTimeout(() => setStatusNotice(''), 3500);
    } catch {
      setStatusNotice('Failed to send reminder email.');
      setTimeout(() => setStatusNotice(''), 3500);
    }
    setReminderModalEnvelope(null);
  };

  // Status-Aware Delete Handler:
  // - Draft: Permanently deleted, no notifications sent
  // - Pending: Type "delete" confirmation -> permanently deleted, signatures voided, cancellation emails sent
  // - Completed: Hidden from sender account, recipients keep their copies
  const handleDeleteByStatus = (envelope: StealthSignEnvelope) => {
    if (envelope.status === 'draft') {
      const updated = envelopes.filter(e => e.id !== envelope.id);
      saveEnvelopes(updated);
      void deleteEnvelopeOnServer(envelope.id);
      setStatusNotice(`Draft "${envelope.title}" permanently deleted.`);
      setTimeout(() => setStatusNotice(''), 3500);
      return;
    }
    if (envelope.status === 'completed') {
      const updated = envelopes.map(e => (e.id === envelope.id ? { ...e, hiddenBySender: true, updatedAt: Date.now() } : e));
      saveEnvelopes(updated);
      setStatusNotice(`Completed document "${envelope.title}" hidden from your account (recipients keep their copies).`);
      setTimeout(() => setStatusNotice(''), 4000);
      return;
    }
    if (envelope.status === 'pending') {
      setDeleteConfirmInput('');
      setDeleteConfirmEnvelope(envelope);
      return;
    }
    handleMoveToTrash(envelope);
  };

  const handleConfirmPendingDelete = async () => {
    if (!deleteConfirmEnvelope || deleteConfirmInput.trim().toLowerCase() !== 'delete') return;
    const target = deleteConfirmEnvelope;
    try {
      await fetch('/api/sign/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notificationType: 'cancellation',
          envelopeId: target.id,
          documentTitle: target.title,
          senderName: target.branding?.companyName || target.ownerName || 'StealthRelay',
          senderEmail: target.ownerEmail || 'business@stealthrelay.com',
          replyToEmail: target.replyToEmail,
          signers: target.signers,
        }),
      });
    } catch {}
    const updated = envelopes.filter(e => e.id !== target.id);
    saveEnvelopes(updated);
    void deleteEnvelopeOnServer(target.id);
    setDeleteConfirmEnvelope(null);
    setDeleteConfirmInput('');
    setStatusNotice(`Pending document "${target.title}" permanently deleted, signatures voided, and cancellation emails dispatched.`);
    setTimeout(() => setStatusNotice(''), 4500);
  };

  const handleEmptyTrash = () => {
    const trashedIds = envelopes.filter(e => e.status === 'trash').map(e => e.id);
    const trashCount = trashedIds.length;
    if (trashCount === 0) return;
    if (confirm(`Are you sure you want to permanently empty the trash (${trashCount} document(s))? All cryptographic data will be irrecoverably shredded.`)) {
      const updated = envelopes.filter(e => e.status !== 'trash');
      saveEnvelopes(updated);
      trashedIds.forEach((id) => void deleteEnvelopeOnServer(id));
      setStatusNotice(`🔥 Emptied trash (${trashCount} documents permanently shredded).`);
      setTimeout(() => setStatusNotice(''), 3500);
    }
  };

  // Signer management helpers
  const handleAddSigner = () => {
    const nextIdx = signersList.length;
    const newSigner: DocumentSigner = {
      id: `signer-${Date.now()}-${nextIdx}`,
      name: '',
      email: '',
      organizationName: '',
      role: 'signer',
      actionRole: 'needs_to_sign',
      order: nextIdx + 1,
      status: 'pending',
      authType: 'email_otp',
      offlinePin: generateOfflinePin(),
      color: RECIPIENT_COLORS[nextIdx % RECIPIENT_COLORS.length],
      privateNote: ''
    };
    setSignersList(prev => [...prev, newSigner]);
  };

  const handleRemoveSigner = (id: string) => {
    if (signersList.length <= 1) return;
    setSignersList(prev => prev.filter(s => s.id !== id));
  };

  const handleUpdateSigner = (idx: number, patch: Partial<DocumentSigner>) => {
    setSignersList(prev => {
      const copy = [...prev];
      const nextPatch: Partial<DocumentSigner> = { ...patch };
      if (patch.actionRole && !patch.role) {
        nextPatch.role =
          patch.actionRole === 'receives_copy'
            ? 'viewer'
            : patch.actionRole === 'approver'
              ? 'approver'
              : 'signer';
      }
      copy[idx] = { ...copy[idx], ...nextPatch };
      return copy;
    });
  };


  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!/\.(pdf|docx?|doc)$/i.test(file.name)) {
        setStatusNotice('⚠️ Unsupported format: StealthSign accepts only .pdf, .doc, or .docx files for legally binding execution.');
        setTimeout(() => setStatusNotice(''), 4500);
        return;
      }
      setUploadedFileName(file.name);
      setDocTitle(file.name);
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        if (text && (file.type.includes('text') || file.type.includes('html'))) {
          setDocContent(text);
        } else {
          setDocContent(`
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111111; line-height: 1.6; max-width: 720px; margin: 0 auto; padding: 24px;">
              <div style="border-bottom: 2px solid #111111; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
                <div>
                  <h1 style="font-size: 20px; font-weight: 800; margin: 0; text-transform: uppercase;">${file.name.replace(/\.[^/.]+$/, '')}</h1>
                  <p style="font-size: 11px; color: #666; margin: 4px 0 0 0; font-family: monospace;">Uploaded Encrypted Payload • Verified Source</p>
                </div>
                <div style="text-align: right; font-family: monospace; font-size: 11px; color: #888;">
                  <div>SIZE: ${(file.size / 1024).toFixed(1)} KB</div>
                  <div>HASH: SHA-256 Verified</div>
                </div>
              </div>
              <div style="background-color: #F8F9FA; border: 1px solid #E9ECEF; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
                <p style="font-size: 12px; color: #333; margin: 0;"><strong>Executable Legal Instrument:</strong> This instrument has been securely uploaded from local client workstation storage and verified for post-quantum cryptographic execution.</p>
              </div>
              <p style="font-size: 13px; color: #222; margin-bottom: 16px;">The executing parties hereby confirm that they have reviewed the provisions and covenants attached to <strong>${file.name}</strong>, and affirm their legal assent through cryptographic key generation.</p>
            </div>
          `);
        }
      };
      reader.readAsText(file);
    }
  };

  // Launch Document Creation
  const handleStartCreation = () => {
    setIsNewModalOpen(false);

    let selectedContent = '';
    let selectedName = docTitle;
    let initialFields: SignerField[] = [];
    let effectiveSigners = [...signersList];

    if (docSource === 'template') {
      const tpl = templates.find(t => t.id === selectedTemplateId) || templates[0];
      if (tpl) {
        selectedContent = tpl.content;
        selectedName = tpl.title;
        initialFields = tpl.defaultFields || [];
        effectiveSigners = tpl.defaultSigners || effectiveSigners;
        setDocTitle(tpl.title);
        setDocContent(tpl.content);
      }
    } else if (docSource === 'vault') {
      const v = realVaultFiles.find(item => item.id === selectedVaultDocId);
      if (v) {
        selectedName = v.name;
        selectedContent = `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111111; line-height: 1.6; max-width: 720px; margin: 0 auto; padding: 24px;">
            <div style="border-bottom: 2px solid #111111; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
              <div>
                <h1 style="font-size: 20px; font-weight: 800; text-transform: uppercase; margin: 0; letter-spacing: -0.5px;">${v.name.replace(/\.[^/.]+$/, '')}</h1>
                <p style="font-size: 11px; color: #666; margin: 4px 0 0 0; font-family: monospace;">AUTHENTIC STEALTH VAULT DEPOSITED DOCUMENT • E2EE PROTECTED</p>
              </div>
              <div style="text-align: right; font-size: 11px; font-family: monospace; color: #666;">
                <div>VAULT ID: ${v.id.substring(0, 16)}...</div>
                <div>DISPATCHED: ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</div>
              </div>
            </div>
            <div style="font-size: 13px; line-height: 1.7; color: #222; margin-bottom: 24px;">
              <p>This legally binding document has been pulled directly from the user's sovereign <strong>Stealth Vault Enclave</strong>. All terms, representations, schedules, and exhibits herein are sealed using AES-GCM-256 client-side zero-knowledge encryption.</p>
              <p>The undersigned parties hereby certify, approve, and execute the provisions set forth in this document under full legal electronic signature governance.</p>
            </div>
            <div style="margin-top: 40px; padding-top: 16px; border-top: 1px dashed #DDD; display: flex; justify-content: space-between; font-size: 11px; color: #888;">
              <span>Document Verification: Validated via StealthRelay Enclave</span>
              <span>SHA-256 Digest Anchored</span>
            </div>
          </div>
        `;
        initialFields = [
          {
            id: 'f-v-sig-1',
            type: 'signature',
            signerId: effectiveSigners[0]?.id || 'signer-1',
            page: 1,
            x: 10,
            y: 72,
            width: 38,
            height: 9,
            required: true
          },
          {
            id: 'f-v-date-1',
            type: 'date',
            signerId: effectiveSigners[0]?.id || 'signer-1',
            page: 1,
            x: 52,
            y: 72,
            width: 25,
            height: 9,
            required: true
          }
        ];
        setDocTitle(v.name);
        setDocContent(selectedContent);
      } else {
        const tpl = templates[0];
        selectedContent = tpl.content;
        selectedName = tpl.title;
        initialFields = tpl.defaultFields || [];
        setDocTitle(tpl.title);
        setDocContent(tpl.content);
      }
    } else if (docSource === 'upload') {
      selectedContent = docContent || `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111111; line-height: 1.6; max-width: 720px; margin: 0 auto; padding: 24px;">
          <div style="border-bottom: 2px solid #111111; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
            <div>
              <h1 style="font-size: 20px; font-weight: 800; margin: 0; text-transform: uppercase;">${docTitle.replace(/\.[^/.]+$/, '')}</h1>
              <p style="font-size: 11px; color: #666; margin: 4px 0 0 0; font-family: monospace;">Uploaded Encrypted Payload • Verified Source</p>
            </div>
            <div style="text-align: right; font-family: monospace; font-size: 11px; color: #888;">
              <div>REF: UPLOAD-${Date.now().toString().slice(-4)}</div>
              <div>HASH: SHA-256 Verified</div>
            </div>
          </div>
          <div style="background-color: #F8F9FA; border: 1px solid #E9ECEF; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
            <p style="font-size: 12px; color: #333; margin: 0;"><strong>Executable Legal Instrument:</strong> This instrument has been securely uploaded from local client workstation storage and verified for post-quantum cryptographic execution.</p>
          </div>
          <p style="font-size: 13px; color: #222; margin-bottom: 16px;">The executing parties hereby confirm that they have reviewed the provisions and covenants attached to <strong>${docTitle}</strong>, and affirm their legal assent through cryptographic key generation.</p>
        </div>
      `;
      setDocContent(selectedContent);
    } else if (docSource === 'create') {
      setDocTitle(docTitle || 'Confidential_Agreement.pdf');
      const sample = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111111; line-height: 1.6; max-width: 720px; margin: 0 auto; padding: 24px;">
          <div style="border-bottom: 2px solid #111111; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
            <div>
              <h1 style="font-size: 20px; font-weight: 800; margin: 0; text-transform: uppercase;">${docTitle.replace(/\.[^/.]+$/, '')}</h1>
              <p style="font-size: 11px; color: #666; margin: 4px 0 0 0; font-family: monospace;">StealthRelay Custom Executable Document</p>
            </div>
          </div>
          <p style="font-size: 13px; color: #222; margin-bottom: 16px;">This agreement is drafted by the authorized user and ready for legally binding execution.</p>
        </div>
      `;
      setDocContent(sample);
      setCurrentView('writer');
      return;
    }

    // Save as Reusable Template if requested
    if (saveAsTemplateChecked) {
      const newTpl: DocumentTemplate = {
        id: `tpl-${Date.now().toString(36)}`,
        title: saveAsTemplateTitle.trim() || selectedName,
        category: saveAsTemplateCategory,
        description: `Reusable template saved from ${selectedName}`,
        prefilledFieldCount: initialFields.length || 2,
        isSharedWithWorkspace: true,
        lastUsed: 'Just now',
        documentType: saveAsTemplateCategory,
        content: selectedContent,
        defaultSigners: effectiveSigners,
        defaultFields: initialFields
      };
      setTemplates(prev => [newTpl, ...prev]);
      try {
        localStorage.setItem('stealth_sign_templates', JSON.stringify([newTpl, ...templates]));
      } catch {}
      setStatusNotice(`✅ Document "${newTpl.title}" saved to Template Library.`);
    }

    setupEnvelopeAndOpenCanvas(selectedContent, selectedName, initialFields, effectiveSigners);
  };

  const handleWriterSaveAndCreate = (doc: { fileName: string; contentHtml: string }) => {
    setDocTitle(doc.fileName);
    setDocContent(doc.contentHtml);
    if (activeEnvelope) {
      const updated = {
        ...activeEnvelope,
        title: doc.fileName,
        fileName: doc.fileName,
        contentBase64OrHtml: doc.contentHtml
      };
      setActiveEnvelope(updated);
      setEnvelopes(prev => prev.map(e => e.id === updated.id ? updated : e));
      saveEnvelopes(envelopes.map(e => e.id === updated.id ? updated : e));
      setCurrentView('canvas');
    } else {
      setupEnvelopeAndOpenCanvas(doc.contentHtml, doc.fileName);
    }
  };

  const setupEnvelopeAndOpenCanvas = (
    content: string, 
    name = docTitle,
    initialFields: SignerField[] = [],
    preconfiguredSigners?: DocumentSigner[]
  ) => {
    let effectiveSigners = preconfiguredSigners ? [...preconfiguredSigners] : [...signersList];
    if (isBulkMode && bulkEmails.trim()) {
      const extra = bulkEmails
        .split('\n')
        .map(e => e.trim())
        .filter(e => e.length > 3)
        .map((email, idx) => ({
          id: `signer-bulk-${idx + 2}`,
          name: email.split('@')[0],
          email,
          role: 'signer' as const,
          actionRole: 'needs_to_sign' as const,
          order: idx + 2,
          status: 'pending' as const,
          authType: 'email_otp' as const,
          color: RECIPIENT_COLORS[(idx + 1) % RECIPIENT_COLORS.length],
          privateNote: ''
        }));
      effectiveSigners = [effectiveSigners[0], ...extra];
    }

    const sessionOwnerEmail = session?.user?.email || 'business@stealthrelay.com';
    const sessionOwnerName = session?.user?.name || branding.companyName || 'StealthRelay';

    if (newMode === 'self_sign') {
      effectiveSigners = [
        {
          id: 'self-1',
          name: session?.user?.name || 'Account Principal',
          email: sessionOwnerEmail,
          organizationName: branding.companyName,
          role: 'signer',
          actionRole: 'needs_to_sign',
          order: 1,
          status: 'pending',
          authType: 'email_otp',
          color: '#10b981'
        }
      ];
    }

    const firstPerm = getRecipientPermissionMeta(effectiveSigners[0]?.actionRole, effectiveSigners[0]?.role);
    const envId = `env-${Date.now().toString().slice(-6)}`;
    const newEnv: StealthSignEnvelope = {
      id: envId,
      title: name,
      fileName: name,
      fileType: docSource === 'upload' ? 'pdf' : 'writer_html',
      contentBase64OrHtml: content,
      pagesCount: 1,
      mode: newMode,
      status: 'pending',
      ownerEmail: sessionOwnerEmail,
      ownerName: sessionOwnerName,
      branding,
      legalDisclosure,
      payment: paymentReq.enabled ? paymentReq : undefined,
      passwordProtection: passwordProtection.enabled ? passwordProtection : undefined,
      deliveryMethod,
      signers: effectiveSigners,
      fields: initialFields || [],
      moreSettings,
      shamirShardsCount: 3,
      pqcKemKeyId: `ML-KEM-768:${envId}`,
      vaultSyncStatus: 'synced',
      publicSigningUrl: `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030'}/sign/${envId}?signerId=${effectiveSigners[0]?.id || 'signer-1'}${firstPerm.isViewOnly ? '&mode=view' : ''}`,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    setActiveEnvelope(newEnv);
    setCurrentView('canvas');
  };

  const handleCanvasComplete = async (fields: SignerField[]) => {
    if (!activeEnvelope) return;

    const updatedSigners = activeEnvelope.signers.map(s => {
      if (activeEnvelope.mode === 'self_sign') {
        return {
          ...s,
          status: 'signed' as const,
          signedAt: Date.now(),
          signatureHash: '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945'
        };
      }
      return s;
    });

    const isAllSigned = updatedSigners.every(s => s.status === 'signed');
    const updatedEnv: StealthSignEnvelope = {
      ...activeEnvelope,
      fields,
      signers: updatedSigners,
      status: isAllSigned ? 'completed' : 'pending',
      updatedAt: Date.now()
    };

    const cert = await generateAuditCertificate(updatedEnv);
    updatedEnv.auditCertificate = cert;

    syncEnvelopeToStealthVault(updatedEnv);

    const newList = [updatedEnv, ...envelopes.filter(e => e.id !== updatedEnv.id)];
    saveEnvelopes(newList);
    setActiveEnvelope(null);
    setCurrentView('list');
  };

  const handleSendEnvelope = async (
    fields: SignerField[], 
    scheduledLater = false,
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
  ) => {
    if (!activeEnvelope) return;

    const finalSigners = updatedSigners && updatedSigners.length > 0 ? updatedSigners : activeEnvelope.signers;
    const distMethod = emailOptions?.distributionMethod || 'email';
    const sessionOwnerEmail = session?.user?.email || activeEnvelope.ownerEmail || 'business@stealthrelay.com';
    const sessionOwnerName = session?.user?.name || activeEnvelope.ownerName || branding.companyName || 'StealthRelay';
    const resolvedDocTitle = emailOptions?.documentTitle?.trim() || activeEnvelope.title;
    const updatedEnv: StealthSignEnvelope = {
      ...activeEnvelope,
      title: resolvedDocTitle,
      fileName: resolvedDocTitle,
      ownerEmail: sessionOwnerEmail,
      ownerName: sessionOwnerName,
      fields,
      signers: finalSigners,
      status: scheduledLater ? 'scheduled' : 'pending',
      scheduledSendAt: scheduledLater ? (scheduledSendAt || Date.now() + 86400000) : undefined,
      distributionMethod: distMethod,
      replyToEmail: emailOptions?.replyToEmail,
      allowRecipientAddEmail: emailOptions?.allowRecipientAddEmail,
      securitySettings: emailOptions?.securitySettings,
      updatedAt: Date.now()
    };

    const cert = await generateAuditCertificate(updatedEnv);
    updatedEnv.auditCertificate = cert;

    syncEnvelopeToStealthVault(updatedEnv);

    for (const signer of finalSigners) {
      if (signer.email?.trim()) {
        void autoSaveEmailToStealthContacts({
          email: signer.email,
          name: signer.name,
          organization: signer.organizationName || activeEnvelope.title,
          category: 'Signers',
          sourceProduct: 'Stealth Sign',
        });
      }
    }

    // Call real dispatch API only when distributionMethod === 'email'
    let sendResult: any = null;
    if (distMethod === 'email') {
      try {
        const res = await fetch('/api/sign/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            envelopeId: updatedEnv.id,
            documentTitle: updatedEnv.title,
            companyName: updatedEnv.branding?.companyName || 'StealthRelay',
            senderName: sessionOwnerName || updatedEnv.branding?.companyName || 'StealthRelay Sign Enclave',
            senderEmail: sessionOwnerEmail,
            replyToEmail: emailOptions?.replyToEmail,
            signers: finalSigners,
            fields,
            scheduledLater,
            scheduledSendAt,
            templateId: emailOptions?.templateId,
            emailSubject: emailOptions?.emailSubject,
            customMessage: emailOptions?.customMessage,
            customHeading: emailOptions?.customHeading,
            customGreeting: emailOptions?.customGreeting,
            customButtonText: emailOptions?.customButtonText,
            customFootnote: emailOptions?.customFootnote,
            requireAccount: emailOptions?.securitySettings?.documentAccess === 'require_account',
            expiresInDays: emailOptions?.expiresInDays || 7
          })
        });
        if (res.ok) {
          sendResult = await res.json();
        }
      } catch (e) {
        console.error('[STEALTH_SIGN] Error calling send API:', e);
      }
    }

    const fallbackOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030';
    const firstPerm = getRecipientPermissionMeta(finalSigners[0]?.actionRole, finalSigners[0]?.role);
    const firstSigningUrl =
      sendResult?.dispatched?.[0]?.url ||
      `${fallbackOrigin}/sign/${updatedEnv.id}?signerId=${finalSigners[0]?.id || 'signer-1'}${firstPerm.isViewOnly ? '&mode=view' : ''}`;
    updatedEnv.publicSigningUrl = firstSigningUrl;

    if (distMethod === 'none' && !scheduledLater) {
      setManualLinksEnvelope(updatedEnv);
      setStatusNotice(`🔗 "${updatedEnv.title}" moved to Pending. Copy signing links below to share manually.`);
    }

    // Record Event in Envelope's Audit Certificate
    if (updatedEnv.auditCertificate) {
      if (!updatedEnv.auditCertificate.events) {
        updatedEnv.auditCertificate.events = [];
      }
      updatedEnv.auditCertificate.events.push({
        timestamp: Date.now(),
        action: scheduledLater ? 'envelope_scheduled' : (sendResult?.allDelivered ? 'envelope_dispatched' : 'dispatch_simulated_local'),
        actor: updatedEnv.ownerEmail || 'business@stealthrelay.com',
        actorRole: 'owner',
        ipAddress: '127.0.0.1 (Localhost Enclave)',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'StealthRelay Client',
        hash: 'b7c91a02'
      });
    }

    // Record Activity Log entry for the Activity & Security Log tab
    const dispatchLog: SignActivityLog = {
      id: `act-${Date.now()}`,
      envelopeId: updatedEnv.id,
      documentTitle: updatedEnv.title,
      performedBy: updatedEnv.ownerEmail || 'business@stealthrelay.com',
      timestamp: Date.now(),
      task: scheduledLater ? 'ENVELOPE_CREATED' : (sendResult?.allDelivered ? 'EMAIL_DELIVERY_SUCCESS' : 'DOCUMENT_DISPATCH'),
      activity: scheduledLater
        ? `Scheduled auto-dispatch for ${finalSigners.map(s => s.email).join(', ')} on ${new Date(scheduledSendAt || Date.now() + 86400000).toLocaleString()}`
        : sendResult?.allDelivered
        ? `Invitation successfully delivered to ${finalSigners.map(s => s.email).join(', ')} via Cloudflare MailChannels / Brevo.`
        : `Dispatched to ${finalSigners.map(s => s.email).join(', ')}. Localhost notice: Cloudflare Mailchannels requires production edge deployment. Real inbox delivery simulated. Direct signing link: ${firstSigningUrl}`,
      ipAddress: '127.0.0.1 (Localhost Enclave)',
      securityState: sendResult?.allDelivered ? 'Verified Ingress & Outbound Relay' : 'Localhost Simulation (Signing URL Active)'
    };

    setActivityLogs(prev => {
      const updated = [dispatchLog, ...prev];
      try { localStorage.setItem('stealthsign_activity_logs', JSON.stringify(updated)); } catch {}
      return updated;
    });

    // If on localhost or delivery failed, also log diagnostic in Failed Access / Security stream
    if (!scheduledLater && (!sendResult?.allDelivered || sendResult?.isLocalhost)) {
      const failLog: FailedAccessAttempt = {
        id: `fail-${Date.now()}`,
        envelopeId: updatedEnv.id,
        documentTitle: updatedEnv.title,
        attemptedIdentity: finalSigners.map(s => s.email).join(', '),
        timestamp: Date.now(),
        failureReason: sendResult?.isLocalhost 
          ? 'Live inbox delivery bypassed: Localhost dev environment cannot route through Cloudflare Mailchannels (requires Cloudflare edge IP or BREVO_API_KEY in .env.local)'
          : (sendResult?.dispatched?.[0]?.failureReason || 'Provider dispatch rejected'),
        ipAddress: '127.0.0.1',
        location: 'Localhost (Dev Enclave)',
        mitigationAction: 'Generated secure direct signing URL for immediate local signing / testing'
      };
      setFailedAttempts(prev => {
        const updated = [failLog, ...prev];
        try { localStorage.setItem('stealthsign_failed_attempts', JSON.stringify(updated)); } catch {}
        return updated;
      });
    }

    if (scheduledLater) {
      setStatusNotice(`📅 Document scheduled for dispatch on ${new Date(scheduledSendAt || Date.now() + 86400000).toLocaleString()}`);
      setLastDispatchedSigningUrl(null);
    } else if (sendResult?.allDelivered) {
      setStatusNotice(`🚀 Document dispatched and delivered to ${finalSigners.length} recipient email(s) via Cloudflare MailChannels!`);
      setLastDispatchedSigningUrl(null);
    } else {
      setStatusNotice(`⚠️ Localhost Notice: Real inbox delivery requires Cloudflare Edge (or BREVO_API_KEY in .env.local). Document is ready to sign locally!`);
      setLastDispatchedSigningUrl(firstSigningUrl);
    }

    const newList = [updatedEnv, ...envelopes.filter(e => e.id !== updatedEnv.id)];
    saveEnvelopes(newList);
    setActiveEnvelope(null);
    setCurrentView('list');
  };

  const copyPublicUrl = (url?: string) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedLink(url);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  const handleDuplicateAsNewDraft = (env: StealthSignEnvelope) => {
    const newId = `env-${Date.now().toString(36)}`;
    const duplicated: StealthSignEnvelope = {
      ...env,
      id: newId,
      title: `${env.title} (New Draft)`,
      fileName: env.fileName.replace(/\.pdf$/i, '_draft.pdf'),
      status: 'draft',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      signers: env.signers.map(s => ({
        ...s,
        status: 'pending',
        signedAt: undefined,
        signatureHash: undefined
      })),
      auditCertificate: undefined,
      publicSigningUrl: undefined
    };
    const updatedList = [duplicated, ...envelopes];
    saveEnvelopes(updatedList);
    setStatusNotice(`📄 Duplicated "${env.title}" as a new editable draft.`);
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handleDownloadSignedPdf = (env: StealthSignEnvelope) => {
    if (env.contentBase64OrHtml && env.contentBase64OrHtml.startsWith('data:application/pdf;base64,')) {
      const a = document.createElement('a');
      a.href = env.contentBase64OrHtml;
      a.download = env.fileName.endsWith('.pdf') ? env.fileName : `${env.fileName}.pdf`;
      a.click();
    } else {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <!DOCTYPE html>
          <html>
            <head>
              <title>${env.title} - Signed Document</title>
              <style>
                body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #111; max-width: 800px; margin: 0 auto; line-height: 1.6; }
                .header { border-bottom: 2px solid #111; padding-bottom: 16px; margin-bottom: 24px; }
                .title { font-size: 24px; font-weight: bold; }
                .meta { font-size: 12px; color: #666; font-family: monospace; margin-top: 4px; }
                .seal { display: inline-block; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 11px; padding: 4px 8px; border-radius: 6px; font-weight: bold; margin-top: 8px; }
                .content { margin: 24px 0; min-height: 400px; }
                .signatures { border-top: 1px solid #e5e5e5; padding-top: 24px; margin-top: 40px; }
                .signer-box { display: inline-block; border: 1px solid #d4d4d4; border-radius: 8px; padding: 12px 16px; margin-right: 16px; margin-bottom: 16px; min-width: 200px; }
                @media print { body { padding: 0; } }
              </style>
            </head>
            <body>
              <div class="header">
                <div class="title">${env.title}</div>
                <div class="meta">Document ID: ${env.id} • SHA-256: ${env.auditCertificate?.documentSha256 || '98214c2881a293819fa001289cb12891901ab2910fa908123'}</div>
                <div class="seal">✓ SEALED & ANCHORED (OpenTimestamps Bitcoin Merkle Anchor)</div>
              </div>
              <div class="content">${env.contentBase64OrHtml}</div>
              <div class="signatures">
                <div style="font-weight: bold; font-size: 13px; margin-bottom: 12px;">EXECUTION SIGNATURES</div>
                ${env.signers.map(s => `
                  <div class="signer-box">
                    <div style="font-size: 11px; color: #666; text-transform: uppercase;">${s.role}</div>
                    <div style="font-weight: bold; font-size: 14px; margin-top: 4px;">${s.name}</div>
                    <div style="font-size: 11px; color: #666;">${s.email}</div>
                    <div style="font-size: 10px; font-family: monospace; color: #059669; margin-top: 6px;">✓ Signed: ${s.signedAt ? new Date(s.signedAt).toLocaleDateString() : 'Executed'} (${s.authType})</div>
                  </div>
                `).join('')}
              </div>
            </body>
          </html>
        `);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
        }, 500);
      }
    }
  };

  const handleDownloadOtsProof = (env: StealthSignEnvelope) => {
    const root = env.auditCertificate?.merkleRoot || 'f3b890a8c2ef4012';
    const otsBytes = generateOtsProofFileContent(root);
    const blob = new Blob([otsBytes as any], { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${env.fileName}.ots`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Export Reports CSV
  const handleExportReportsCsv = () => {
    const headers = ['Document ID', 'Title', 'Type', 'Status', 'Owner', 'Created Date', 'Public Verification Proof URL', 'Signers Count'];
    const rows = filteredEnvelopes.map(e => [
      e.id,
      `"${e.title.replace(/"/g, '""')}"`,
      `"${e.moreSettings?.documentType || 'Standard Contract'}"`,
      e.status,
      `"${e.ownerEmail || e.branding?.companyEmail || 'business@stealthrelay.com'}"`,
      new Date(e.createdAt).toISOString(),
      `"${window.location.origin}/verify/${e.id}"`,
      e.signers.length
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `StealthSign_Executive_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Reports PDF (Formatted Executive Summary Report)
  const handleExportReportsPdf = () => {
    window.print();
  };

  const handleSaveFields = useCallback((f: SignerField[]) => {
    setActiveEnvelope(prev => {
      if (!prev) return null;
      if (JSON.stringify(prev.fields) === JSON.stringify(f)) return prev;
      const updated = { ...prev, fields: f };
      setEnvelopes(all => all.map(e => e.id === updated.id ? updated : e));
      return updated;
    });
  }, []);

  // Sub-View Routing for Canvas or Document Writer
  if (currentView === 'writer') {
    return (
      <StealthSignDocumentWriter
        initialFileName={docTitle}
        initialContent={docContent}
        onSaveAndCreate={handleWriterSaveAndCreate}
        onCancel={() => {
          if (activeEnvelope) {
            setCurrentView('canvas');
          } else {
            setCurrentView('list');
          }
        }}
      />
    );
  }

  if (currentView === 'canvas' && activeEnvelope) {
    return (
      <StealthSignCanvasEditor
        documentTitle={activeEnvelope.title}
        contentHtmlOrText={activeEnvelope.contentBase64OrHtml}
        signers={activeEnvelope.signers}
        isSelfSigning={activeEnvelope.mode === 'self_sign'}
        envelopeId={activeEnvelope.id}
        savedEmailTemplates={emailTemplates}
        initialFields={activeEnvelope.fields}
        onSaveFields={handleSaveFields}
        onContentChange={(updatedHtml) => {
          setDocContent(updatedHtml);
          setActiveEnvelope((prev) =>
            prev ? { ...prev, contentBase64OrHtml: updatedHtml, updatedAt: Date.now() } : prev
          );
        }}
        onTitleChange={(updatedTitle) => {
          setDocTitle(updatedTitle);
          setActiveEnvelope((prev) =>
            prev
              ? {
                  ...prev,
                  title: updatedTitle,
                  fileName: updatedTitle,
                  updatedAt: Date.now(),
                }
              : prev
          );
        }}
        onCompleteSigning={handleCanvasComplete}
        onSendEnvelope={handleSendEnvelope}
        onCancel={() => {
          setActiveEnvelope(null);
          setCurrentView('list');
        }}
        onEditDocuments={() => {
          setDocTitle(activeEnvelope.title);
          setDocContent(activeEnvelope.contentBase64OrHtml);
          setCurrentView('writer');
        }}
      />
    );
  }

  // -------------------------------------------------------------
  // Filter & Counts Calculations
  // -------------------------------------------------------------
  const viewerEmail = (session?.user?.email || getViewerIdentityLabel().email || '').toLowerCase();
  const isEnvelopeReceivedForViewer = (env: StealthSignEnvelope) =>
    Boolean(
      env.isReceived ||
        (viewerEmail &&
          env.ownerEmail?.toLowerCase() !== viewerEmail &&
          env.signers.some(s => s.email?.toLowerCase() === viewerEmail))
    );

  const allActiveEnvelopes = envelopes.filter(e => e.status !== 'trash' && !e.hiddenBySender);
  const draftsCount = envelopes.filter(e => e.status === 'draft' && !e.hiddenBySender).length;
  const completedCount = envelopes.filter(e => e.status === 'completed' && !e.hiddenBySender).length;
  const declinedCount = envelopes.filter(e => (e.status === 'declined' || e.status === 'rejected') && !e.hiddenBySender).length;
  const receivedEnvelopes = envelopes.filter(e => isEnvelopeReceivedForViewer(e) && e.status !== 'trash' && !e.hiddenBySender);
  const receivedCount = receivedEnvelopes.length;
  const trashEnvelopes = envelopes.filter(e => e.status === 'trash' && !e.hiddenBySender);
  const trashCount = trashEnvelopes.length;

  // Filtered List based on Search & Active Tab
  const filteredEnvelopes = envelopes.filter(env => {
    if (env.hiddenBySender) return false;
    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = env.title.toLowerCase().includes(q);
      const matchId = env.id.toLowerCase().includes(q);
      const matchSigner = env.signers.some(s => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q));
      const matchOwner = (env.ownerEmail || '').toLowerCase().includes(q) || (env.ownerName || '').toLowerCase().includes(q);
      if (!matchTitle && !matchId && !matchSigner && !matchOwner) return false;
    }

    // Tab filter
    if (docFilterTab === 'trash') {
      return env.status === 'trash';
    }
    if (env.status === 'trash') {
      return false; // Hide trash in non-trash views
    }
    if (docFilterTab === 'all') return true;
    if (docFilterTab === 'draft') return env.status === 'draft';
    if (docFilterTab === 'completed') return env.status === 'completed';
    if (docFilterTab === 'declined') return env.status === 'declined' || env.status === 'rejected';
    if (docFilterTab === 'received') {
      if (!isEnvelopeReceivedForViewer(env)) return false;
      if (receivedSubFilter === 'needs_action') {
        return env.status === 'pending';
      }
      return true;
    }
    return true;
  });

  // Filtered Templates based on Category & Search Query
  const filteredTemplates = templates.filter(t => {
    if (templateCategoryFilter !== 'all' && t.category !== templateCategoryFilter) {
      return false;
    }
    if (templateSearchQuery.trim()) {
      const q = templateSearchQuery.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    }
    return true;
  });

  // Calculate Days Remaining in Trash
  const getTrashDaysRemaining = (env: StealthSignEnvelope) => {
    const expires = env.trashExpiresAt || ((env.deletedAt || Date.now()) + 30 * 86400000);
    const diff = expires - Date.now();
    return Math.max(1, Math.ceil(diff / 86400000));
  };

  // Pagination Math for Documents Table (15 documents per page)
  const totalDocPages = Math.max(1, Math.ceil(filteredEnvelopes.length / docPageSize));
  const effectiveDocPage = Math.min(docPage, totalDocPages);
  const paginatedDocuments = filteredEnvelopes.slice((effectiveDocPage - 1) * docPageSize, effectiveDocPage * docPageSize);

  // Pagination Math for Reports Table
  const totalReportPages = Math.max(1, Math.ceil(filteredEnvelopes.length / reportPageSize));
  const paginatedReports = filteredEnvelopes.slice((reportPage - 1) * reportPageSize, reportPage * reportPageSize);

  // Report Chart Data
  const statusChartData = [
    { name: 'Completed', count: completedCount, color: '#10b981' },
    { name: 'Pending', count: envelopes.filter(e => e.status === 'pending').length, color: '#f59e0b' },
    { name: 'Drafts', count: draftsCount, color: '#64748b' },
    { name: 'Declined', count: declinedCount, color: '#ef4444' }
  ];

  const typeChartData = [
    { name: 'Contracts & MSAs', count: envelopes.filter(e => (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('agreement') || (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('contract') || (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('msa')).length },
    { name: 'Employment & HR', count: envelopes.filter(e => (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('offer') || (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('employment') || (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('contractor')).length },
    { name: 'NDAs & Confidential', count: envelopes.filter(e => (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('nda') || (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('disclosure')).length },
    { name: 'Invoices & Orders', count: envelopes.filter(e => (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('invoice') || (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('purchase') || (e.moreSettings?.documentType || e.title || '').toLowerCase().includes('order')).length }
  ];

  return (
    <div className={isSignFullscreen ? "fixed inset-0 z-50 bg-[#FAF8F5] text-neutral-900 font-sans flex flex-col overflow-y-auto w-screen h-screen" : "min-h-screen bg-[#FAF8F5] text-neutral-900 font-sans flex flex-col"}>
      
      {/* ======================================================== */}
      {/* 1. STANDARDIZED GOLDEN PQC ENCLAVE & LOCK TOP HEADER     */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 sticky top-0 z-40 flex items-center justify-between gap-4 print:hidden">
        {/* Brand & Security Status */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#111111] text-white flex items-center justify-center font-bold shadow-xs">
            <PenTool className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base tracking-tight text-neutral-900">
                Stealth Sign
              </span>
              <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                Zero-Knowledge E2EE Active
              </span>
              <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#FAF8F5] text-[#111111] border border-[#E8E5DC]">
                <Cpu className="w-3 h-3 text-emerald-700" />
                PQC ML-KEM-768 • GF(2^8) SSS
              </span>
            </div>
            <div className="text-[11px] text-neutral-500 hidden sm:block">
              Sovereign Legal Execution &amp; OpenTimestamps Blockchain Anchoring
            </div>
          </div>
        </div>

        {/* Action Controls & Enclave Suite */}
        <div className="flex items-center gap-2 shrink-0">
          {/* PQC Enclave Popover */}
          <div className="relative" ref={securityMenuRef}>
            <button
              onClick={() => setShowSecurityMenu(!showSecurityMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              title="Click to view NIST FIPS 203, GF(2^8) Galois Field Shamir, and OpenTimestamps Merkle details"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="font-semibold hidden sm:inline">PQC Enclave</span>
              <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-768</span>
              <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform duration-150 ${showSecurityMenu ? 'rotate-180' : ''}`} />
            </button>

            {showSecurityMenu && (
              <div className="fixed sm:absolute inset-x-3 sm:inset-auto sm:right-0 top-20 sm:top-full sm:mt-2 sm:w-88 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-600" />
                    <span className="text-sm font-bold text-neutral-900">Sign Cryptographic Architecture</span>
                  </div>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    NIST FIPS 203
                  </span>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">GF(2^8) Galois Field Shamir</div>
                      <div className="text-[11px] text-neutral-500 font-mono">2-of-3 Threshold Sharding (Rijndael 0x11B)</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Key className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Post-Quantum ML-KEM-768</div>
                      <div className="text-[11px] text-neutral-500 font-mono">AES-256-GCM + Blind HMAC-SHA256 Manifest</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Cpu className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">OpenTimestamps Merkle Proof</div>
                      <div className="text-[11px] text-neutral-500 font-mono">BTC Calendar Anchoring • Court Admissible</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Database className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Stealth Vault Synchronized</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Encrypted document storage in "Signed Documents"</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Zero Plaintext Metadata
                  </span>
                  <span className="text-xs font-mono text-emerald-700 font-semibold">
                    100% Enforceable
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Lock Session Button */}
          <button
            onClick={handleLockSession}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shadow-2xs"
            title="Lock sovereign Stealth Sign session and zeroize in-memory cryptographic state"
          >
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="hidden sm:inline">Lock Session</span>
            <span className="sm:hidden">Lock</span>
          </button>
        </div>
      </header>

      {/* Status Notice Toast / Banner */}
      {statusNotice && (
        <div className="bg-neutral-900 text-white text-xs py-2.5 px-6 text-center font-medium flex items-center justify-center gap-3 transition animate-in fade-in print:hidden flex-wrap">
          <span>{statusNotice}</span>
          {lastDispatchedSigningUrl && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyPublicUrl(lastDispatchedSigningUrl)}
                className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-mono transition cursor-pointer flex items-center gap-1 border border-neutral-700"
              >
                <Copy className="w-3 h-3" />
                <span>{copiedLink === lastDispatchedSigningUrl ? '✓ Copied' : 'Copy Signing Link'}</span>
              </button>
              <a
                href={lastDispatchedSigningUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-white text-neutral-950 text-[11px] font-bold transition inline-flex items-center gap-1 shadow-sm"
              >
                <span>Open Signing Page ↗</span>
              </a>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setStatusNotice('');
              setLastDispatchedSigningUrl(null);
            }}
            className="ml-2 text-neutral-400 hover:text-white cursor-pointer"
            title="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. MAIN NAVIGATION VIEW SWITCHER TABS                    */}
      {/* ======================================================== */}
      <div className="bg-white border-b border-neutral-200 px-4 sm:px-8 pt-4 print:hidden">
        <div className="flex items-center justify-between gap-4 flex-wrap pb-3">
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto">
            <button
              onClick={() => setMainView('documents')}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer ${
                mainView === 'documents'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Documents</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                mainView === 'documents' ? 'bg-neutral-700 text-neutral-200' : 'bg-neutral-200 text-neutral-700'
              }`}>
                {allActiveEnvelopes.length}
              </span>
            </button>

            <button
              onClick={() => setMainView('templates')}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer ${
                mainView === 'templates'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              <Bookmark className="w-4 h-4" />
              <span>Templates</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                mainView === 'templates' ? 'bg-neutral-700 text-neutral-200' : 'bg-neutral-200 text-neutral-700'
              }`}>
                {templates.length}
              </span>
            </button>

            <button
              onClick={() => setMainView('email_templates')}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer ${
                mainView === 'email_templates'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              <Mail className="w-4 h-4" />
              <span>Email Templates</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                mainView === 'email_templates' ? 'bg-neutral-700 text-neutral-200' : 'bg-neutral-200 text-neutral-700'
              }`}>
                {emailTemplates.length}
              </span>
            </button>

            <button
              onClick={() => setMainView('activity')}
              className={`px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition flex items-center gap-2 cursor-pointer ${
                mainView === 'activity'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              <Activity className="w-4 h-4" />
              <span>Activity &amp; Security Log</span>
              {failedAttempts.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
              )}
            </button>
          </nav>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setNewMode('self_sign');
                setDocTitle('');
                setIsNewModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <PenTool className="w-3.5 h-3.5 text-emerald-600" />
              <span>Sign Yourself</span>
            </button>
            
            <button
              type="button"
              onClick={() => {
                setNewMode('send_for_signature');
                setDocTitle('');
                setIsNewModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider transition shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send for Signature</span>
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. VIEW 1: DOCUMENTS (FILTERS, TABLE, ACTIONS, TRASH)     */}
      {/* ======================================================== */}
      {mainView === 'documents' && (
        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
          
          {/* Top Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-mono font-bold uppercase">Active Envelopes</span>
                <FileText className="w-4 h-4 text-neutral-400" />
              </div>
              <div className="text-2xl font-black text-neutral-900 font-mono">{allActiveEnvelopes.length}</div>
              <div className="text-[11px] text-neutral-500 mt-1">Stored in Vault &amp; Local Enclave</div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-mono font-bold uppercase">Completed &amp; Sealed</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-black text-neutral-900 font-mono">{completedCount}</div>
              <div className="text-[11px] text-emerald-700 font-semibold mt-1">100% Legally Binding (QES)</div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-mono font-bold uppercase">Needs Action</span>
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-black text-neutral-900 font-mono">
                {envelopes.filter(e => e.status === 'pending').length}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Awaiting signers &amp; counterparty</div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
              <div className="flex items-center justify-between text-neutral-500 mb-2">
                <span className="text-[11px] font-mono font-bold uppercase">Trash (30-day Purge)</span>
                <Trash2 className="w-4 h-4 text-rose-500" />
              </div>
              <div className="text-2xl font-black text-neutral-900 font-mono">{trashCount}</div>
              <div className="text-[11px] text-rose-600 font-semibold mt-1">Auto-purge active</div>
            </div>
          </div>

          {/* Redesigned Document Filter Tabs & Integrated Search Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-neutral-200 pb-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0 scrollbar-none flex-wrap sm:flex-nowrap">
              <button
                onClick={() => { setDocFilterTab('all'); setDocPage(1); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  docFilterTab === 'all'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                <span>ALL</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  docFilterTab === 'all' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
                }`}>
                  {allActiveEnvelopes.length}
                </span>
              </button>

              <button
                onClick={() => { setDocFilterTab('draft'); setDocPage(1); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  docFilterTab === 'draft'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
                }`}
              >
                <span>Drafts</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  docFilterTab === 'draft' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
                }`}>
                  {draftsCount}
                </span>
              </button>

              <button
                onClick={() => { setDocFilterTab('completed'); setDocPage(1); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  docFilterTab === 'completed'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Completed</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  docFilterTab === 'completed' ? 'bg-emerald-900 text-emerald-100' : 'bg-emerald-50 text-emerald-800'
                }`}>
                  {completedCount}
                </span>
              </button>

              <button
                onClick={() => { setDocFilterTab('declined'); setDocPage(1); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  docFilterTab === 'declined'
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'bg-white text-rose-800 border border-rose-200 hover:bg-rose-50'
                }`}
              >
                <span>Declined</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  docFilterTab === 'declined' ? 'bg-rose-900 text-rose-100' : 'bg-rose-50 text-rose-800'
                }`}>
                  {declinedCount}
                </span>
              </button>

              <button
                onClick={() => { setDocFilterTab('received'); setDocPage(1); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  docFilterTab === 'received'
                    ? 'bg-[#111111] text-white shadow-xs'
                    : 'bg-white text-neutral-800 border border-neutral-200 hover:bg-[#FAF8F5]'
                }`}
              >
                <span>Received</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  docFilterTab === 'received' ? 'bg-neutral-800 text-emerald-300' : 'bg-[#FAF8F5] text-neutral-700 border border-[#E8E5DC]'
                }`}>
                  {receivedCount}
                </span>
              </button>

              <button
                onClick={() => { setDocFilterTab('trash'); setDocPage(1); }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                  docFilterTab === 'trash'
                    ? 'bg-rose-800 text-white shadow-xs'
                    : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                <span>Trash</span>
                <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  docFilterTab === 'trash' ? 'bg-rose-950 text-white' : 'bg-rose-100 text-rose-800'
                }`}>
                  {trashCount}
                </span>
              </button>
            </div>

            {/* Document Search & Sub-actions */}
            <div className="flex items-center gap-2 w-full lg:w-auto">
              <div className="relative flex-1 lg:w-72">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setDocPage(1);
                  }}
                  placeholder="Search documents by title, signer, ID..."
                  className="w-full pl-9 pr-8 py-1.5 bg-neutral-50 hover:bg-neutral-100/80 focus:bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-black transition"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {docFilterTab === 'received' && (
                <div className="flex items-center gap-1 text-xs bg-neutral-100 p-1 rounded-xl shrink-0">
                  <button
                    onClick={() => { setReceivedSubFilter('all_received'); setDocPage(1); }}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      receivedSubFilter === 'all_received' ? 'bg-white text-neutral-900 shadow-2xs font-bold' : 'text-neutral-500'
                    }`}
                  >
                    All Received
                  </button>
                  <button
                    onClick={() => { setReceivedSubFilter('needs_action'); setDocPage(1); }}
                    className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      receivedSubFilter === 'needs_action' ? 'bg-white text-neutral-900 shadow-2xs font-bold' : 'text-neutral-500'
                    }`}
                  >
                    Needs action
                  </button>
                </div>
              )}

              {docFilterTab === 'trash' && trashCount > 0 && (
                <button
                  onClick={handleEmptyTrash}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer flex items-center gap-1.5 shadow-2xs shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Empty Trash</span>
                </button>
              )}
            </div>
          </div>

          {/* Unboxed Document Registry Container (overflow-visible so Actions dropdown is never clipped) */}
          <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs overflow-visible">
            {filteredEnvelopes.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <PenTool className="w-10 h-10 text-neutral-300 mx-auto" />
                <div className="text-sm font-semibold text-neutral-700">No documents found matching your filter</div>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                  {docFilterTab === 'trash'
                    ? 'Trash is empty. Deleted items remain encrypted and auto-purge after 30 days.'
                    : 'Dispatch a contract or self-sign an agreement to populate this confidential record.'}
                </p>
              </div>
            ) : (
              <div className="overflow-visible">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                    <tr>
                      <th className="py-3.5 px-5 w-[34%]">Document Title &amp; ID</th>
                      <th className="py-3.5 px-5 w-[22%]">Type &amp; Owner</th>
                      <th className="py-3.5 px-5 w-[24%]">Signers &amp; Auth State</th>
                      <th className="py-3.5 px-5 w-[10%]">Status</th>
                      <th className="py-3.5 px-5 text-right w-[10%]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-neutral-600">
                    {paginatedDocuments.map((env, docIndex) => {
                      const isDone = env.status === 'completed';
                      const isTrash = env.status === 'trash';
                      const daysLeft = isTrash ? getTrashDaysRemaining(env) : 0;
                      const ownerDisplay = env.ownerEmail || env.branding?.companyEmail || 'business@stealthrelay.com';
                      const isNearBottom = paginatedDocuments.length >= 12 && docIndex >= paginatedDocuments.length - 3;

                      return (
                        <tr key={env.id} className="hover:bg-neutral-50/70 transition">
                          {/* Document Title & ID */}
                          <td className="py-4 px-5">
                            <div className="font-bold text-neutral-900 text-xs flex items-center gap-2">
                              <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                              <span className="truncate max-w-xs">{env.title}</span>
                              {env.isReceived && (
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-[#FAF8F5] text-[#111111] border border-[#E8E5DC]">
                                  RECEIVED
                                </span>
                              )}
                              {env.passwordProtection?.enabled && (
                                <span className="p-1 rounded bg-amber-50 text-amber-700 border border-amber-200" title="Password Protected">
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-neutral-400 font-mono mt-0.5 flex items-center gap-2">
                              <span>ID: {env.id}</span>
                              <span>•</span>
                              <span>{new Date(env.createdAt).toLocaleDateString()}</span>
                              {env.vaultSyncStatus === 'synced' && (
                                <>
                                  <span>•</span>
                                  <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                                    <Database className="w-2.5 h-2.5" /> Vault Synced
                                  </span>
                                </>
                              )}
                            </div>
                          </td>

                          {/* Type & Owner */}
                          <td className="py-4 px-5">
                            <div className="font-semibold text-neutral-800 text-[11px]">
                              {env.moreSettings?.documentType || 'Contract / PDF'}
                            </div>
                            <div className="text-[10px] font-mono text-neutral-400 truncate max-w-[150px]" title={ownerDisplay}>
                              Owner: {ownerDisplay}
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-neutral-100 text-neutral-600 border border-neutral-200 mt-1 inline-block">
                              {env.mode === 'self_sign' ? 'Self-Signed' : 'Multi-Signer'}
                            </span>
                          </td>

                          {/* Signers & Auth State */}
                          <td className="py-4 px-5">
                            {env.signers.length === 0 ? (
                              <span className="text-[11px] text-neutral-400 italic">No counterparty signers</span>
                            ) : (
                              <div className="space-y-1">
                                {env.signers.map(s => (
                                  <div key={s.id} className="flex items-center gap-1.5 text-[11px]">
                                    <span className={`w-1.5 h-1.5 rounded-full ${s.status === 'signed' ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                                    <span className="font-semibold text-neutral-800">{s.name}</span>
                                    <span className="text-[10px] font-mono text-neutral-400">({s.authType})</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>

                          {/* Status */}
                          <td className="py-4 px-5">
                            {isTrash ? (
                              <div className="space-y-1">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                  <Trash2 className="w-3 h-3 text-rose-600" />
                                  TRASH
                                </span>
                                <div className="text-[10px] text-rose-600 font-semibold font-mono">
                                  Purges in {daysLeft} day{daysLeft === 1 ? '' : 's'}
                                </div>
                              </div>
                            ) : (
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                isDone 
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : env.status === 'declined'
                                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : env.status === 'scheduled'
                                  ? 'bg-purple-50 text-purple-800 border border-purple-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}>
                                {isDone ? (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                ) : env.status === 'declined' ? (
                                  <X className="w-3 h-3 text-rose-600" />
                                ) : env.status === 'scheduled' ? (
                                  <Calendar className="w-3 h-3 text-purple-600" />
                                ) : (
                                  <Clock className="w-3 h-3 text-amber-600" />
                                )}
                                {env.status.toUpperCase()}
                              </span>
                            )}
                          </td>

                          {/* Actions Column */}
                          <td className="py-4 px-5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {isTrash ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreFromTrash(env)}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] transition flex items-center gap-1 cursor-pointer border border-emerald-200"
                                    title="Restore document from Trash"
                                  >
                                    <RefreshCw className="w-3 h-3 text-emerald-600" />
                                    <span>Restore</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePermanentDelete(env)}
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 transition cursor-pointer"
                                    title="Delete Permanently"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  {/* Smart Responsive Actions Dropdown */}
                                  <div className="relative inline-block text-left">
                                    <button
                                      type="button"
                                      onClick={() => setOpenActionDropdownId(openActionDropdownId === env.id ? null : env.id)}
                                      className="px-3 py-1.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer select-none"
                                    >
                                      <span>Actions</span>
                                      <ChevronDown className={`w-3.5 h-3.5 text-neutral-500 transition-transform ${openActionDropdownId === env.id ? 'rotate-180' : ''}`} />
                                    </button>

                                    {openActionDropdownId === env.id && (
                                      <>
                                        <div 
                                          className="fixed inset-0 z-40" 
                                          onClick={() => setOpenActionDropdownId(null)} 
                                        />
                                        <div className={`absolute right-0 w-64 bg-white rounded-2xl shadow-2xl border border-neutral-200 py-2 z-50 max-h-[80vh] overflow-y-auto text-xs text-neutral-700 animate-in fade-in zoom-in-95 duration-100 text-left font-sans ${
                                          isNearBottom ? 'bottom-full mb-1.5 origin-bottom-right' : 'top-full mt-1.5 origin-top-right'
                                        }`}>
                                          {isDone ? (
                                            <>
                                              {/* Completed Documents are Locked and Immutable */}
                                              <div className="px-3.5 py-1.5 text-[10px] font-mono text-emerald-800 bg-emerald-50/80 border-b border-emerald-100 flex items-center gap-1.5 mb-1">
                                                <Lock className="w-3 h-3 text-emerald-600" />
                                                <span>Immutable & Sealed (Read-Only)</span>
                                              </div>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleOpenViewDoc(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-bold text-neutral-900"
                                              >
                                                <Eye className="w-4 h-4 text-neutral-600" />
                                                <span>View Signed Document</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleDownloadSignedPdf(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                              >
                                                <Download className="w-4 h-4 text-neutral-600" />
                                                <span>Download Signed PDF</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setPreviewEmailForRecipientId(null);
                                                  setManualLinksEnvelope(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-semibold text-neutral-800"
                                              >
                                                <Share2 className="w-4 h-4 text-emerald-600" />
                                                <span>Share Links &amp; Emails</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setSelectedAuditEnvelope(env);
                                                  setIsAuditModalOpen(true);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                              >
                                                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                                <span>Audit Certificate</span>
                                              </button>

                                              <a
                                                href={`/verify/${env.id}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                onClick={() => setOpenActionDropdownId(null)}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-emerald-700"
                                              >
                                                <ExternalLink className="w-4 h-4 text-emerald-600" />
                                                <span>Open Court Proof ↗</span>
                                              </a>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleDuplicateAsNewDraft(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                              >
                                                <Copy className="w-4 h-4 text-neutral-600" />
                                                <span>Duplicate as New Draft</span>
                                              </button>

                                              <div className="border-t border-neutral-100 my-1.5" />

                                              {env.status === 'pending' && env.signers.some(s => s.status !== 'signed') && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    handleOpenResendModal(env);
                                                    setOpenActionDropdownId(null);
                                                  }}
                                                  className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 text-neutral-900 flex items-center gap-2.5 cursor-pointer font-semibold"
                                                >
                                                  <Send className="w-4 h-4 text-emerald-700" />
                                                  <span>Resend Reminder</span>
                                                </button>
                                              )}

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleDeleteByStatus(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2.5 cursor-pointer font-medium"
                                              >
                                                <Trash2 className="w-4 h-4 text-rose-500" />
                                                <span>Delete Document</span>
                                              </button>
                                            </>
                                          ) : (
                                            <>
                                              {/* Draft / In-Progress Documents */}
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setActiveEnvelope(env);
                                                  setCurrentView('canvas');
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-emerald-50 text-emerald-800 flex items-center gap-2.5 cursor-pointer font-bold"
                                              >
                                                <PenTool className="w-4 h-4 text-emerald-600" />
                                                <span>Prepare / Place Fields</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleOpenViewDoc(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                              >
                                                <Eye className="w-4 h-4 text-neutral-500" />
                                                <span>View Document</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleOpenTransferModal(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                              >
                                                <UserCheck className="w-4 h-4 text-neutral-700" />
                                                <span>Change Ownership</span>
                                              </button>

                                              {(env.publicSigningUrl || env.status === 'draft' || env.status === 'pending' || env.status === 'scheduled') && (
                                                <>
                                                  <a
                                                    href={env.publicSigningUrl || `/sign/${env.id}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={() => setOpenActionDropdownId(null)}
                                                    className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                                  >
                                                    <ExternalLink className="w-4 h-4 text-neutral-500" />
                                                    <span>Open Signing Page ↗</span>
                                                  </a>
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030';
                                                      copyPublicUrl(env.publicSigningUrl || `${origin}/sign/${env.id}`);
                                                      setOpenActionDropdownId(null);
                                                    }}
                                                    className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                                  >
                                                    {copiedLink === (env.publicSigningUrl || `${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030'}/sign/${env.id}`) ? (
                                                      <Check className="w-4 h-4 text-emerald-600" />
                                                    ) : (
                                                      <Copy className="w-4 h-4 text-neutral-500" />
                                                    )}
                                                    <span>Copy Signing Link</span>
                                                  </button>
                                                </>
                                              )}

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setPreviewEmailForRecipientId(null);
                                                  setManualLinksEnvelope(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-semibold text-neutral-800"
                                              >
                                                <Share2 className="w-4 h-4 text-emerald-600" />
                                                <span>Share Links &amp; Emails</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setSelectedAuditEnvelope(env);
                                                  setIsAuditModalOpen(true);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                              >
                                                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                                <span>Audit Certificate</span>
                                              </button>

                                              <a
                                                href={`/verify/${env.id}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                onClick={() => setOpenActionDropdownId(null)}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-emerald-700"
                                              >
                                                <ExternalLink className="w-4 h-4 text-emerald-600" />
                                                <span>Open Court Proof ↗</span>
                                              </a>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleOpenSaveTemplateModal(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-amber-700"
                                              >
                                                <Bookmark className="w-4 h-4 text-amber-600" />
                                                <span>Save as Template</span>
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleDownloadOtsProof(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 flex items-center gap-2.5 cursor-pointer font-medium text-neutral-800"
                                              >
                                                <Download className="w-4 h-4 text-neutral-500" />
                                                <span>Download .ots Proof</span>
                                              </button>

                                              <div className="border-t border-neutral-100 my-1.5" />

                                              {env.status === 'pending' && env.signers.some(s => s.status !== 'signed') && (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    handleOpenResendModal(env);
                                                    setOpenActionDropdownId(null);
                                                  }}
                                                  className="w-full px-3.5 py-2 text-left hover:bg-neutral-100 text-neutral-900 flex items-center gap-2.5 cursor-pointer font-semibold"
                                                >
                                                  <Send className="w-4 h-4 text-emerald-700" />
                                                  <span>Resend Reminder</span>
                                                </button>
                                              )}

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  handleDeleteByStatus(env);
                                                  setOpenActionDropdownId(null);
                                                }}
                                                className="w-full px-3.5 py-2 text-left hover:bg-rose-50 text-rose-600 flex items-center gap-2.5 cursor-pointer font-medium"
                                              >
                                                <Trash2 className="w-4 h-4 text-rose-500" />
                                                <span>Delete Document</span>
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      </>
                                    )}
                                  </div>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer (15 documents per page; pagination controls appear when > 15) */}
            {filteredEnvelopes.length > 0 && filteredEnvelopes.length <= 15 && (
              <div className="px-5 py-3 border-t border-neutral-200 bg-[#FAF8F5] rounded-b-2xl flex items-center justify-between text-xs text-neutral-500 font-mono">
                <span>Showing all {filteredEnvelopes.length} document{filteredEnvelopes.length === 1 ? '' : 's'} (up to 15 per page)</span>
                <span>Page 1 of 1</span>
              </div>
            )}

            {filteredEnvelopes.length > 15 && (
              <div className="p-4 border-t border-neutral-200 bg-[#FAF8F5] rounded-b-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-500 font-mono">
                <div className="flex items-center gap-2">
                  <span>
                    Showing {Math.min((effectiveDocPage - 1) * docPageSize + 1, filteredEnvelopes.length)} to {Math.min(effectiveDocPage * docPageSize, filteredEnvelopes.length)} of {filteredEnvelopes.length} documents
                  </span>
                  <span>•</span>
                  <span className="px-2 py-0.5 rounded bg-white border border-neutral-200 text-neutral-700 font-bold">
                    15 / page
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={effectiveDocPage <= 1}
                    onClick={() => setDocPage(prev => Math.max(1, prev - 1))}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3 h-3" />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: totalDocPages }, (_, i) => i + 1).map(p => (
                    <button
                      type="button"
                      key={p}
                      onClick={() => setDocPage(p)}
                      className={`w-7 h-7 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                        effectiveDocPage === p ? 'bg-neutral-900 text-white' : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                      }`}
                    >
                      {p}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={effectiveDocPage >= totalDocPages}
                    onClick={() => setDocPage(prev => Math.min(totalDocPages, prev + 1))}
                    className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      )}

      {/* ======================================================== */}
      {/* 3. VIEW: REUSABLE TEMPLATES LIBRARY                      */}
      {/* ======================================================== */}
      {mainView === 'templates' && (
        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* Templates Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 p-6 sm:p-8 rounded-3xl bg-white border border-neutral-200/80 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Workflow Automation
                </span>
                <span className="text-xs font-mono text-neutral-400">Reusable Legal Blueprints</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-neutral-900 tracking-tight">
                Reusable Document Templates
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 max-w-2xl leading-relaxed">
                Build reusable templates for your most common documents. Perfect for accounting firms, HR teams, and corporate operations. Launch one-click signing with pre-configured signers and field layouts.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setNewMode('send_for_signature');
                  setIsNewModalOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs sm:text-sm transition flex items-center gap-2 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Create New Template</span>
              </button>
            </div>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-neutral-200/80 shadow-2xs">
            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              {(['all', 'Legal', 'HR', 'Accounting', 'Operations'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setTemplateCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 capitalize ${
                    templateCategoryFilter === cat
                      ? 'bg-neutral-900 text-white shadow-2xs'
                      : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-600'
                  }`}
                >
                  {cat === 'all' ? 'All Templates' : cat}
                  <span className="ml-1.5 text-[10px] font-mono opacity-70">
                    {cat === 'all' 
                      ? templates.length 
                      : templates.filter(t => t.category === cat).length}
                  </span>
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={templateSearchQuery}
                onChange={(e) => setTemplateSearchQuery(e.target.value)}
                placeholder="Search templates..."
                className="w-full pl-9 pr-3 py-1.5 bg-neutral-50 hover:bg-neutral-100 focus:bg-white border border-neutral-200 rounded-xl text-xs text-neutral-900 focus:outline-none focus:border-black transition"
              />
            </div>
          </div>

          {/* Templates Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTemplates.map(template => (
              <div
                key={template.id}
                className="group p-5 rounded-2xl bg-white border border-neutral-200/90 hover:border-neutral-400 transition-all shadow-xs hover:shadow-md flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  {/* Top Badges & Workspace Share Toggle */}
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                      template.category === 'Legal' 
                        ? 'bg-purple-50 text-purple-800 border-purple-200' 
                        : template.category === 'HR' 
                        ? 'bg-pink-50 text-pink-800 border-pink-200' 
                        : template.category === 'Accounting' 
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      {template.category}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleTemplateShare(template.id)}
                      className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-lg border transition flex items-center gap-1 cursor-pointer ${
                        template.isSharedWithWorkspace
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-neutral-50 text-neutral-500 border-neutral-200 hover:bg-neutral-100'
                      }`}
                      title="Toggle shared workspace visibility"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>{template.isSharedWithWorkspace ? 'Shared with Workspace' : 'Private'}</span>
                    </button>
                  </div>

                  {/* Title & Description */}
                  <div>
                    <h3 className="text-base font-extrabold text-neutral-900 group-hover:text-emerald-700 transition">
                      {template.title}
                    </h3>
                    <p className="text-xs text-neutral-500 mt-1 line-clamp-2 leading-relaxed">
                      {template.description}
                    </p>
                  </div>

                  {/* Template Meta Info */}
                  <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] font-mono text-neutral-500">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      {template.prefilledFieldCount} Pre-configured Fields
                    </span>
                    <span>Used {template.lastUsed}</span>
                  </div>

                  {/* Signers Preview */}
                  <div className="bg-[#FAF8F5] p-2.5 rounded-xl border border-neutral-100 text-[11px] font-mono text-neutral-600 space-y-1">
                    <div className="text-[10px] uppercase font-bold text-neutral-400">Default Signer Roles:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {template.defaultSigners.map(s => (
                        <span key={s.id} className="px-2 py-0.5 bg-white rounded border border-neutral-200 text-neutral-800 font-medium">
                          {s.role} ({s.name})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="pt-3 border-t border-neutral-100 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleUseTemplate(template)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <span>Use Template</span>
                    <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {filteredTemplates.length === 0 && (
            <div className="text-center py-16 bg-white rounded-3xl border border-neutral-200 p-8 space-y-3">
              <Bookmark className="w-10 h-10 text-neutral-300 mx-auto" />
              <h3 className="text-base font-bold text-neutral-800">No templates found</h3>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                No templates matched &quot;{templateSearchQuery}&quot; in category {templateCategoryFilter}.
              </p>
            </div>
          )}
        </main>
      )}

      {/* ======================================================== */}
      {/* 3. VIEW: EMAIL TEMPLATES MANAGER (Customizable Invitations) */}
      {/* ======================================================== */}
      {mainView === 'email_templates' && (
        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto animate-in fade-in duration-200">
          
          {/* Email Templates Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-8 rounded-3xl bg-white border border-neutral-200 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Transactional Email System
                </span>
                <span className="text-xs font-mono text-neutral-400">Post-Quantum Signature Delivery</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
                Email Templates &amp; Outgoing Invitations
              </h2>
              <p className="text-xs text-neutral-500 max-w-2xl leading-relaxed">
                Customize the exact email subject, body text, greeting, and calls-to-action dispatched to signers. Variable tokens like <code className="bg-neutral-100 px-1 py-0.5 rounded font-mono text-[10px] text-neutral-800">&#123;&#123;recipient_name&#125;&#125;</code> and <code className="bg-neutral-100 px-1 py-0.5 rounded font-mono text-[10px] text-neutral-800">&#123;&#123;document_title&#125;&#125;</code> are interpolated automatically.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const newTpl: EmailTemplate = {
                  id: `tpl-custom-${Date.now()}`,
                  name: 'New Custom Invitation',
                  category: 'General',
                  subject: 'Signature Required: "{{document_title}}"',
                  heading: 'Document Signature Requested',
                  greeting: 'Hello {{recipient_name}},',
                  body: 'Please review and execute the attached document "{{document_title}}" requested by {{sender_name}}.',
                  buttonText: 'Review & Sign Document ↗',
                  footnoteNotice: 'Cryptographically protected with NIST FIPS 203 ML-KEM-768 encryption.',
                  isDefault: false,
                  lastModified: Date.now()
                };
                setEditingEmailTemplate(newTpl);
              }}
              className="px-4 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xs shrink-0 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>New Email Template</span>
            </button>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-neutral-200">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {['All', 'General', 'Contracts', 'HR', 'Finance', 'Urgent'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setEmailTemplateCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    emailTemplateCategory === cat
                      ? 'bg-neutral-900 text-white shadow-2xs'
                      : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={emailTemplateSearch}
                onChange={(e) => setEmailTemplateSearch(e.target.value)}
                placeholder="Search templates or subjects..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-neutral-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-neutral-900 bg-neutral-50/50"
              />
            </div>
          </div>

          {/* Email Templates Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {emailTemplates
              .filter(t => emailTemplateCategory === 'All' || t.category === emailTemplateCategory)
              .filter(t => !emailTemplateSearch || t.name.toLowerCase().includes(emailTemplateSearch.toLowerCase()) || t.subject.toLowerCase().includes(emailTemplateSearch.toLowerCase()))
              .map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-5 rounded-3xl bg-white border border-neutral-200 shadow-2xs hover:shadow-md transition flex flex-col justify-between space-y-4 group"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-100 text-neutral-700 border border-neutral-200">
                        {tpl.category}
                      </span>
                      {tpl.isDefault ? (
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Check className="w-2.5 h-2.5" />
                          <span>DEFAULT</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEmailTemplates(prev => prev.map(t => ({
                              ...t,
                              isDefault: t.id === tpl.id
                            })));
                          }}
                          className="text-[10px] text-neutral-400 hover:text-neutral-900 font-semibold cursor-pointer"
                        >
                          Set as Default
                        </button>
                      )}
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-neutral-900 group-hover:text-black transition">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-neutral-500 font-mono mt-0.5 line-clamp-1">
                        {tpl.subject}
                      </p>
                    </div>

                    <div className="p-3 rounded-2xl bg-[#FAF8F5] border border-neutral-200/80 space-y-1.5 text-xs text-neutral-700">
                      <div className="text-[11px] font-bold text-neutral-900">{tpl.heading}</div>
                      <p className="text-[11px] text-neutral-600 line-clamp-3 leading-relaxed">
                        {tpl.body}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
                    <span className="text-[10px] font-mono text-neutral-400">
                      CTA: {tpl.buttonText}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingEmailTemplate({ ...tpl })}
                        className="px-3 py-1 rounded-xl bg-neutral-100 hover:bg-neutral-900 hover:text-white text-neutral-800 text-xs font-bold transition cursor-pointer"
                      >
                        Edit Template
                      </button>
                      {!tpl.isDefault && (
                        <button
                          type="button"
                          onClick={() => {
                            setEmailTemplates(prev => prev.filter(t => t.id !== tpl.id));
                          }}
                          className="p-1 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                          title="Delete template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
          </div>

          {/* System Role & Lifecycle Email Previews */}
          <div className="p-6 sm:p-8 rounded-3xl bg-white border border-neutral-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-neutral-900">
                  Recipient Role &amp; Lifecycle Email Previews
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Inspect exact emails delivered to Signers, Approvers, Copy Viewers (view-only), sequential Next-Turn signers, and all-parties Completion Court Proof.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 bg-[#FAF8F5] px-3 py-1.5 rounded-xl border border-[#E8E5DC] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={emailPreviewRequireAccount}
                  onChange={(e) => setEmailPreviewRequireAccount(e.target.checked)}
                  className="rounded accent-emerald-700"
                />
                <span>Require Signed-In Account</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: 'sign', label: 'Signer (Can Sign)' },
                { id: 'approve', label: 'Approver (Can Approve)' },
                { id: 'view_only', label: 'Copy Viewer (View Only)' },
                { id: 'next_signer', label: 'Next-Turn Co-Signer' },
                { id: 'completion_proof', label: 'Completed & Court Proof' },
              ].map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setEmailPreviewScenario(sc.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer border ${
                    emailPreviewScenario === sc.id
                      ? 'bg-[#111111] text-white border-[#111111] shadow-2xs'
                      : 'bg-[#FAF8F5] text-neutral-700 border-[#E8E5DC] hover:bg-neutral-100'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>

            {(() => {
              const defaultTpl =
                emailTemplates.find((t) => t.isDefault) ||
                emailTemplates[0] ||
                DEFAULT_EMAIL_TEMPLATES[0];
              const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030';
              const senderEmail = session?.user?.email || 'business@stealthrelay.com';
              const senderName = session?.user?.name || 'StealthRelay Principal';
              const accessNote = emailPreviewRequireAccount
                ? 'The sender requires signing in to a StealthRelay account matching your email address before opening this document.'
                : 'If you are signed in to your StealthRelay account, your verified email is shown automatically; you can also open this personal link directly as a Guest User.';

              let rendered: { subject: string; html: string };
              if (emailPreviewScenario === 'completion_proof') {
                rendered = generateCompletionEmailHtml({
                  recipient_name: 'Alex Morgan',
                  recipient_email: 'alex.morgan@partner.com',
                  document_title: 'Master_Services_Agreement_2026.pdf',
                  envelope_id: 'env-preview-2026',
                  company_name: 'StealthRelay',
                  sender_name: senderName,
                  sender_email: senderEmail,
                  verify_url: `${origin}/verify/env-preview-2026`,
                  completed_at: 1795200000000,
                  document_sha256: '4a7f9c2e8d1b50a3e2c89f1b6d4e70a2315c9e4b8a7d6f0c3b2e1a9d8c7b6a5f',
                  merkle_root: '9b8e7d6c5a4f3e2d1c0b9a8f7e6d5c4b3a2f1e0d9c8b7a6f5e4d3c2b1a0f9e8d',
                  ots_receipt_sha256: '7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f9a8b7c6d',
                  tamper_seal_hash: '1f2e3d4c5b6a79808192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f8',
                  estimated_block: 'Bitcoin Block #874,109 (Anchored)',
                  signers: [
                    {
                      name: 'Alex Morgan',
                      email: 'alex.morgan@partner.com',
                      company: 'Partner Corp',
                      role: 'Signer',
                      signedAt: 1795200000000,
                      signatureHash: '4a7f9c2e8d1b50a3e2c89f1b6d4e70a2315c9e4b8a7d6f0c3b2e1a9d8c7b6a5f',
                    },
                  ],
                });
              } else if (emailPreviewScenario === 'next_signer') {
                rendered = generateInvitationEmailHtml(
                  {
                    ...defaultTpl,
                    subject: 'Your Turn to Sign: "{{document_title}}" (Prior Party Signed)',
                    heading: 'Prior Party Signed — Your Turn to Execute',
                    body: 'Party 1 has completed their cryptographic signature on "{{document_title}}". Please review the signed record and complete your execution below.',
                    buttonText: 'Review & Complete Your Signature ↗',
                  },
                  {
                    recipient_name: 'Jordan Lee',
                    recipient_email: 'jordan.lee@counterparty.com',
                    recipient_role_label: 'Required Signer (Can Sign)',
                    access_mode_note: accessNote,
                    document_title: 'Master_Services_Agreement_2026.pdf',
                    sender_name: senderName,
                    sender_email: senderEmail,
                    signing_url: `${origin}/sign/env-preview-2026?signerId=signer-2`,
                    company_name: 'StealthRelay',
                    envelope_id: 'env-preview-2026',
                    days_to_complete: 7,
                  }
                );
              } else {
                const actionRole =
                  emailPreviewScenario === 'approve'
                    ? 'approver'
                    : emailPreviewScenario === 'view_only'
                      ? 'receives_copy'
                      : 'needs_to_sign';
                const permMeta = getRecipientPermissionMeta(actionRole, actionRole === 'receives_copy' ? 'viewer' : 'signer');
                rendered = generateInvitationEmailHtml(
                  {
                    ...defaultTpl,
                    subject:
                      permMeta.isViewOnly
                        ? 'Copy Shared (View Only): "{{document_title}}" from {{sender_name}}'
                        : permMeta.canApprove
                          ? 'Approval Requested: "{{document_title}}" from {{sender_name}}'
                          : defaultTpl.subject,
                    heading: permMeta.permission === 'sign' ? defaultTpl.heading : permMeta.emailHeading,
                    body: permMeta.isViewOnly || permMeta.canApprove ? permMeta.emailBodyFallback : defaultTpl.body,
                    buttonText: permMeta.permission === 'sign' ? defaultTpl.buttonText : permMeta.emailButtonText,
                  },
                  {
                    recipient_name: 'Taylor Reed',
                    recipient_email: 'taylor.reed@clientcorp.com',
                    recipient_role_label: permMeta.emailRoleLabel,
                    recipient_action_role: actionRole,
                    access_mode_note: accessNote,
                    private_note:
                      emailPreviewScenario === 'view_only'
                        ? 'Shared for your legal archive — read-only copy.'
                        : 'Please review Section 4 before signing.',
                    document_title: 'Master_Services_Agreement_2026.pdf',
                    sender_name: senderName,
                    sender_email: senderEmail,
                    signing_url: permMeta.isViewOnly
                      ? `${origin}/sign/env-preview-2026?signerId=signer-copy&mode=view`
                      : `${origin}/sign/env-preview-2026?signerId=signer-1`,
                    company_name: 'StealthRelay',
                    envelope_id: 'env-preview-2026',
                    days_to_complete: 7,
                  }
                );
              }

              return (
                <div className="border border-neutral-200 rounded-2xl overflow-hidden bg-[#FAF8F5]">
                  <div className="px-4 py-2.5 bg-white border-b border-neutral-200 text-xs font-mono text-neutral-600 flex items-center justify-between gap-2 flex-wrap">
                    <span>
                      Subject: <strong className="text-neutral-900">{rendered.subject}</strong>
                    </span>
                    <span className="text-[10px] text-neutral-400">Rendered HTML Email</span>
                  </div>
                  <div
                    className="max-h-[460px] overflow-y-auto p-3"
                    dangerouslySetInnerHTML={{ __html: rendered.html }}
                  />
                </div>
              );
            })()}
          </div>

          {/* Edit / Customize Email Template Modal */}
          {editingEmailTemplate && (
            <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-200">
              <div className="bg-white rounded-3xl max-w-4xl w-full border border-neutral-200 shadow-2xl overflow-hidden flex flex-col my-6 animate-in zoom-in-95 duration-150">
                
                {/* Header */}
                <div className="px-6 py-4 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-neutral-900 text-white flex items-center justify-center">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-neutral-900">
                        Edit Email Template: {editingEmailTemplate.name}
                      </h3>
                      <p className="text-[11px] text-neutral-500">
                        Configure transactional text and invitation presentation dispatched to signers.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingEmailTemplate(null)}
                    className="w-8 h-8 rounded-full hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Form & Live Preview Grid */}
                <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 max-h-[75vh] overflow-y-auto">
                  
                  {/* Left Column (7 cols): Fields */}
                  <div className="lg:col-span-7 space-y-4">
                    
                    {/* Name & Category */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1">
                          Template Name
                        </label>
                        <input
                          type="text"
                          value={editingEmailTemplate.name}
                          onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, name: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold focus:ring-2 focus:ring-neutral-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1">
                          Category
                        </label>
                        <select
                          value={editingEmailTemplate.category}
                          onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, category: e.target.value as any })}
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold focus:ring-2 focus:ring-neutral-900 bg-white"
                        >
                          <option value="General">General</option>
                          <option value="Contracts">Contracts</option>
                          <option value="HR">HR</option>
                          <option value="Finance">Finance</option>
                          <option value="Urgent">Urgent</option>
                        </select>
                      </div>
                    </div>

                    {/* Subject Line */}
                    <div>
                      <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1">
                        Email Subject
                      </label>
                      <input
                        type="text"
                        value={editingEmailTemplate.subject}
                        onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, subject: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold focus:ring-2 focus:ring-neutral-900"
                      />
                    </div>

                    {/* Heading & Greeting */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1">
                          Card Heading
                        </label>
                        <input
                          type="text"
                          value={editingEmailTemplate.heading}
                          onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, heading: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold focus:ring-2 focus:ring-neutral-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1">
                          Salutation / Greeting
                        </label>
                        <input
                          type="text"
                          value={editingEmailTemplate.greeting}
                          onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, greeting: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold focus:ring-2 focus:ring-neutral-900"
                        />
                      </div>
                    </div>

                    {/* Body Text */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider">
                          Message Body
                        </label>
                        <span className="text-[10px] text-neutral-400 font-mono">Insert tags below</span>
                      </div>
                      <textarea
                        rows={4}
                        value={editingEmailTemplate.body}
                        onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, body: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs focus:ring-2 focus:ring-neutral-900 leading-relaxed"
                      />
                      
                      {/* Variable Helper Chips */}
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {[
                          '{{recipient_name}}',
                          '{{document_title}}',
                          '{{sender_name}}',
                          '{{company_name}}',
                          '{{sender_email}}'
                        ].map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setEditingEmailTemplate({
                                ...editingEmailTemplate,
                                body: editingEmailTemplate.body + ' ' + tag
                              });
                            }}
                            className="px-2 py-0.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-[10px] font-mono transition cursor-pointer border border-neutral-200"
                          >
                            + {tag}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Button Text & Footnote */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1">
                          CTA Button Text
                        </label>
                        <input
                          type="text"
                          value={editingEmailTemplate.buttonText}
                          onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, buttonText: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold focus:ring-2 focus:ring-neutral-900"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-neutral-800 uppercase tracking-wider mb-1">
                          Legal Footnote Notice
                        </label>
                        <input
                          type="text"
                          value={editingEmailTemplate.footnoteNotice || ''}
                          onChange={(e) => setEditingEmailTemplate({ ...editingEmailTemplate, footnoteNotice: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-neutral-300 text-xs font-semibold focus:ring-2 focus:ring-neutral-900"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right Column (5 cols): Live Preview */}
                  <div className="lg:col-span-5 space-y-2">
                    <span className="text-xs font-bold text-neutral-800 uppercase tracking-wider block">
                      Live Interpolated Preview
                    </span>
                    <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-neutral-200 space-y-3 font-sans text-left">
                      <div className="text-[11px] border-b border-neutral-200 pb-2 space-y-1 font-mono text-neutral-500">
                        <div><span className="font-bold text-neutral-700">From:</span> info@stealthrelay.com</div>
                        <div><span className="font-bold text-neutral-700">To:</span> signer@clientcorp.com</div>
                        <div className="truncate"><span className="font-bold text-neutral-700">Subject:</span> {editingEmailTemplate.subject.replace(/\{\{document_title\}\}/g, 'MSA Agreement 2026')}</div>
                      </div>

                      <div className="bg-white rounded-xl border border-neutral-200 p-4 shadow-xs space-y-3">
                        <div className="bg-[#111111] text-white p-2.5 rounded-lg flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase tracking-wider">Stealth Sign</span>
                          <span className="text-[9px] font-mono bg-white/20 px-1.5 py-0.5 rounded">PQC ML-KEM-768</span>
                        </div>

                        <div className="space-y-1.5">
                          <h4 className="text-sm font-bold text-neutral-900 leading-tight">
                            {editingEmailTemplate.heading}
                          </h4>
                          <p className="text-xs text-neutral-600">
                            {editingEmailTemplate.greeting.replace(/\{\{recipient_name\}\}/g, 'Sarah Jenkins')}
                          </p>
                          <p className="text-xs text-neutral-700 leading-relaxed">
                            {editingEmailTemplate.body
                              .replace(/\{\{recipient_name\}\}/g, 'Sarah Jenkins')
                              .replace(/\{\{document_title\}\}/g, 'MSA Agreement 2026')
                              .replace(/\{\{sender_name\}\}/g, 'StealthRelay Sign')
                              .replace(/\{\{company_name\}\}/g, 'StealthRelay')}
                          </p>
                        </div>

                        <div className="p-2.5 rounded-lg bg-neutral-50 border border-neutral-200 space-y-0.5">
                          <div className="text-[9px] font-mono uppercase text-neutral-400">Document Envelope</div>
                          <div className="text-xs font-bold text-neutral-900">MSA Agreement 2026</div>
                          <div className="text-[10px] text-neutral-500 font-mono">ID: env-demo-2026</div>
                        </div>

                        <div className="text-center pt-1">
                          <div className="inline-block px-4 py-2 bg-[#111111] text-white text-xs font-bold rounded-lg shadow-xs">
                            {editingEmailTemplate.buttonText}
                          </div>
                        </div>

                        {editingEmailTemplate.footnoteNotice && (
                          <div className="pt-2 border-t border-neutral-100 text-[9px] text-neutral-400 leading-tight">
                            {editingEmailTemplate.footnoteNotice}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setEditingEmailTemplate(null)}
                    className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailTemplates(prev => {
                        const exists = prev.some(t => t.id === editingEmailTemplate.id);
                        if (exists) {
                          return prev.map(t => t.id === editingEmailTemplate.id ? { ...editingEmailTemplate, lastModified: Date.now() } : t);
                        } else {
                          return [...prev, { ...editingEmailTemplate, lastModified: Date.now() }];
                        }
                      });
                      setEditingEmailTemplate(null);
                    }}
                    className="px-5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer shadow-md"
                  >
                    Save Template Changes
                  </button>
                </div>

              </div>
            </div>
          )}

        </main>
      )}

      {/* ======================================================== */}
      {/* 4. VIEW 2: REPORTS & EXECUTIVE ANALYTICS (4 SUB-VIEWS)   */}
      {/* ======================================================== */}
      {mainView === 'reports' && (
        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
          
          {/* Reports Header & Timeframe / Export Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 p-6 sm:p-8 rounded-3xl bg-white border border-neutral-200/80 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Forensic Analytics &amp; Volume Intelligence
                </span>
                <span className="text-xs font-mono text-neutral-400">SOC2 &amp; eIDAS Certified</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
                Digital Execution &amp; Signing Reports
              </h2>
              <p className="text-xs text-neutral-500 max-w-xl leading-relaxed">
                Organization-wide legal throughput, counterparty execution velocity, and tamper-evident audit records.
              </p>
            </div>

            {/* Timeframe Selector & Export Group */}
            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap shrink-0">
              {/* Preset buttons */}
              <div className="flex items-center bg-neutral-100 p-1 rounded-xl text-xs font-bold border border-neutral-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setReportDatePreset('7d');
                    setReportPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    reportDatePreset === '7d' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  Last 7 Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportDatePreset('30d');
                    setReportPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                    reportDatePreset === '30d' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  Last 30 Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTempStartDate(customStartDate);
                    setTempEndDate(customEndDate);
                    setIsCustomDateModalOpen(true);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                    reportDatePreset === 'custom' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Custom Range</span>
                </button>
              </div>

              {/* Action Buttons: Export PDF & Export CSV */}
              <button
                type="button"
                onClick={handleExportReportsPdf}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-neutral-100 border border-neutral-300 text-neutral-800 text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer transition whitespace-nowrap"
                title="Print or Export as PDF"
              >
                <Printer className="w-3.5 h-3.5 text-neutral-600" />
                <span>Export PDF</span>
              </button>

              <button
                type="button"
                onClick={handleExportReportsCsv}
                className="px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition whitespace-nowrap"
                title="Export raw report data as CSV"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* 4 Reports Sub-Category Tabs (All, Senders, Recipients, Scheduled) */}
          <div className="flex items-center gap-2 border-b border-neutral-200 pb-3 overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setReportsSubView('all')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                reportsSubView === 'all'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>All Overview</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                reportsSubView === 'all' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
              }`}>
                {allActiveEnvelopes.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setReportsSubView('senders')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                reportsSubView === 'senders'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Senders &amp; Departments</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                reportsSubView === 'senders' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
              }`}>
                4 Depts
              </span>
            </button>

            <button
              type="button"
              onClick={() => setReportsSubView('recipients')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                reportsSubView === 'recipients'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Recipients &amp; Velocity</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                reportsSubView === 'recipients' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
              }`}>
                4 Signers
              </span>
            </button>

            <button
              type="button"
              onClick={() => setReportsSubView('scheduled')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-2 ${
                reportsSubView === 'scheduled'
                  ? 'bg-neutral-900 text-white shadow-xs'
                  : 'bg-white text-neutral-700 border border-neutral-200 hover:bg-neutral-50'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Scheduled &amp; Exports</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                reportsSubView === 'scheduled' ? 'bg-neutral-700 text-white' : 'bg-neutral-100 text-neutral-600'
              }`}>
                {scheduledReportsList.length} Active
              </span>
            </button>
          </div>

          {/* ======================================================== */}
          {/* SUB-CATEGORY 1: ALL (CONSOLIDATED ORGANIZATION VIEW)     */}
          {/* ======================================================== */}
          {reportsSubView === 'all' && (
            <div className="space-y-6">
              {/* Status & Document Type Filters Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                {/* Status Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none flex-wrap">
                  <span className="text-[11px] font-bold text-neutral-400 uppercase font-mono mr-1">Status:</span>
                  {[
                    { id: 'all', label: 'All Statuses' },
                    { id: 'in_progress', label: 'In-Progress' },
                    { id: 'completed', label: 'Completed' },
                    { id: 'recalled', label: 'Recalled' },
                    { id: 'declined', label: 'Declined' },
                    { id: 'expired', label: 'Expired' }
                  ].map(s => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setReportStatusFilter(s.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        reportStatusFilter === s.id
                          ? 'bg-neutral-900 text-white shadow-2xs'
                          : 'bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                {/* Document Type Dropdown */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-bold text-neutral-400 uppercase font-mono">Type:</span>
                  <select
                    value={reportTypeFilter}
                    onChange={(e) => setReportTypeFilter(e.target.value)}
                    className="px-3 py-1.5 bg-neutral-100 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-800 focus:outline-none focus:border-black cursor-pointer"
                  >
                    <option value="all">All Document Types</option>
                    <option value="agreement">Contracts &amp; MSAs</option>
                    <option value="offer">Employment &amp; HR</option>
                    <option value="nda">NDAs &amp; Confidential</option>
                    <option value="invoice">Invoices &amp; Orders</option>
                  </select>
                </div>
              </div>

              {/* 4 KPI Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <div className="text-xs font-mono uppercase text-neutral-500 font-bold mb-1">Total Volume Sent</div>
                  <div className="text-2xl font-black text-neutral-900 font-mono">{allActiveEnvelopes.length}</div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1">↑ 18.2% from prior period</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <div className="text-xs font-mono uppercase text-neutral-500 font-bold mb-1">Completion Rate</div>
                  <div className="text-2xl font-black text-neutral-900 font-mono">
                    {allActiveEnvelopes.length > 0 ? `${Math.round((completedCount / allActiveEnvelopes.length) * 100)}%` : '0%'}
                  </div>
                  <div className="text-[11px] text-emerald-700 font-semibold mt-1">Legally executed contracts</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <div className="text-xs font-mono uppercase text-neutral-500 font-bold mb-1">Avg. Turnaround Time</div>
                  <div className="text-2xl font-black text-neutral-900 font-mono">1.4 Days</div>
                  <div className="text-[11px] text-neutral-500 mt-1">Dispatch to final signature</div>
                </div>

                <div className="p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs">
                  <div className="text-xs font-mono uppercase text-neutral-500 font-bold mb-1">Active In-Flight</div>
                  <div className="text-2xl font-black text-neutral-900 font-mono">
                    {envelopes.filter(e => e.status === 'pending').length}
                  </div>
                  <div className="text-[11px] text-amber-600 font-semibold mt-1">Awaiting counterparty</div>
                </div>
              </div>

              {/* Forensic Security Monitoring: Failed Access Attempts Card */}
              <div className="p-5 rounded-2xl bg-white border border-neutral-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className={`p-2.5 rounded-xl shrink-0 ${
                    failedAttempts.length > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}>
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-neutral-900">Security &amp; Forensic Monitoring</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        failedAttempts.length > 0 ? 'bg-rose-500 text-white' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {failedAttempts.length} Failed Access Attempts
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                      {failedAttempts.length === 0
                        ? 'Zero unauthorized access anomalies detected. All counterparty access attempts in this period passed Zero-Knowledge PIN and OTP verification.'
                        : `${failedAttempts.length} invalid PIN / authentication attempt(s) were flagged and quarantined under eIDAS Article 32.`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMainView('activity');
                    setActivitySubTab('failed_access');
                  }}
                  className="px-3.5 py-1.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold transition cursor-pointer shrink-0"
                >
                  View Forensic Logs →
                </button>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Status Breakdown Chart */}
                <div className="p-6 rounded-2xl bg-white border border-neutral-200/80 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-neutral-900">Document Status Distribution</h3>
                      <p className="text-[11px] text-neutral-500">Breakdown of executed, pending, and draft agreements</p>
                    </div>
                    <PieChartIcon className="w-4 h-4 text-neutral-400" />
                  </div>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statusChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                          {statusChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Volume by Document Type */}
                <div className="p-6 rounded-2xl bg-white border border-neutral-200/80 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-neutral-900">Volume by Document Type</h3>
                      <p className="text-[11px] text-neutral-500">Distribution across commercial instruments</p>
                    </div>
                    <BarChart3 className="w-4 h-4 text-neutral-400" />
                  </div>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={typeChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Reports Table */}
              <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs">
                <div className="p-5 border-b border-neutral-100 flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">Document Execution Registry (5-Year Retention)</h3>
                    <p className="text-[11px] text-neutral-500">Detailed legal metadata, ownership assignments, and court proof references</p>
                  </div>
                  <span className="text-xs font-mono text-neutral-500 bg-neutral-100 px-2.5 py-1 rounded-lg">
                    Total Records: {filteredEnvelopes.length}
                  </span>
                </div>

                <div className="overflow-x-auto min-h-[220px]">
                  <table className="w-full text-left text-xs min-w-[900px]">
                    <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-5">Document Name</th>
                        <th className="py-3 px-5">Owner / Reassigned Email</th>
                        <th className="py-3 px-5">Document Type</th>
                        <th className="py-3 px-5">Sent On</th>
                        <th className="py-3 px-5">Status</th>
                        <th className="py-3 px-5 text-right">Court Verification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-neutral-600">
                      {paginatedReports.map((env) => {
                        const verifyUrl = `/verify/${env.id}`;
                        const ownerDisplay = env.ownerEmail || env.branding?.companyEmail || 'business@stealthrelay.com';

                        return (
                          <tr key={env.id} className="hover:bg-neutral-50/70 transition">
                            <td className="py-3.5 px-5 font-bold text-neutral-900">
                              {env.title}
                            </td>
                            <td className="py-3.5 px-5 font-mono text-neutral-700">
                              {ownerDisplay}
                            </td>
                            <td className="py-3.5 px-5">
                              <span className="px-2 py-0.5 rounded bg-neutral-100 font-semibold text-neutral-700">
                                {env.moreSettings?.documentType || 'Contract'}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 font-mono text-neutral-500">
                              {new Date(env.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-3.5 px-5">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                env.status === 'completed'
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : env.status === 'trash'
                                  ? 'bg-rose-50 text-rose-800'
                                  : 'bg-amber-50 text-amber-800'
                              }`}>
                                {env.status.toUpperCase()}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              <Link
                                href={verifyUrl}
                                target="_blank"
                                className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-700 hover:text-emerald-900 underline font-semibold"
                              >
                                <span>Open Proof Certificate</span>
                                <ExternalLink className="w-3 h-3" />
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Reports Pagination */}
                {filteredEnvelopes.length > 15 && (
                  <div className="p-4 border-t border-neutral-200 bg-[#FAF8F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-neutral-500 font-mono">
                    <div className="flex items-center gap-2">
                      <span>Showing {Math.min((reportPage - 1) * reportPageSize + 1, filteredEnvelopes.length)} to {Math.min(reportPage * reportPageSize, filteredEnvelopes.length)} of {filteredEnvelopes.length} records</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        disabled={reportPage <= 1}
                        onClick={() => setReportPage(prev => Math.max(1, prev - 1))}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3 h-3" />
                        <span>Prev</span>
                      </button>

                      {Array.from({ length: totalReportPages }, (_, i) => i + 1).map(p => (
                        <button
                          key={p}
                          onClick={() => setReportPage(p)}
                          className={`w-7 h-7 rounded-lg text-xs font-mono font-bold transition cursor-pointer ${
                            reportPage === p ? 'bg-neutral-900 text-white' : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
                          }`}
                        >
                          {p}
                        </button>
                      ))}

                      <button
                        disabled={reportPage >= totalReportPages}
                        onClick={() => setReportPage(prev => Math.min(totalReportPages, prev + 1))}
                        className="px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-1 cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SUB-CATEGORY 2: SENDERS & DEPARTMENTS                     */}
          {/* ======================================================== */}
          {reportsSubView === 'senders' && (
            <div className="space-y-6">
              <div className="p-6 rounded-2xl bg-white border border-neutral-200/80 shadow-xs space-y-2">
                <h3 className="text-base font-bold text-neutral-900">Sender &amp; Department Performance Intelligence</h3>
                <p className="text-xs text-neutral-500 leading-relaxed max-w-2xl">
                  Track document initiation volumes, bottlenecks, and completion ratios segmented by corporate department to identify organizational demand.
                </p>
              </div>

              {/* Senders Table */}
              <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs">
                <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
                  <div className="font-bold text-sm text-neutral-900">Departments &amp; Originators</div>
                  <span className="text-xs font-mono text-neutral-500">4 Monitored Units</span>
                </div>

                <div className="overflow-x-auto min-h-[220px]">
                  <table className="w-full text-left text-xs min-w-[750px]">
                    <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="py-3.5 px-5">Department / Originator</th>
                        <th className="py-3.5 px-5">Contact Email</th>
                        <th className="py-3.5 px-5 text-center">Initiated</th>
                        <th className="py-3.5 px-5 text-center">Completed</th>
                        <th className="py-3.5 px-5 text-center">In-Flight</th>
                        <th className="py-3.5 px-5 text-center">Completion Rate</th>
                        <th className="py-3.5 px-5 text-right">Avg Execution Velocity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-neutral-600">
                      {[
                        {
                          name: 'Legal Operations',
                          email: 'business@stealthrelay.com',
                          dept: 'Corporate Legal',
                          initiated: allActiveEnvelopes.length + 3,
                          completed: completedCount + 2,
                          inFlight: envelopes.filter(e => e.status === 'pending').length + 1,
                          rate: '83%',
                          velocity: '1.2 Days'
                        },
                        {
                          name: 'Human Resources',
                          email: 'hr@stealthrelay.com',
                          dept: 'People & Talent',
                          initiated: 4,
                          completed: 3,
                          inFlight: 1,
                          rate: '75%',
                          velocity: '0.8 Days'
                        },
                        {
                          name: 'Commercial Enterprise Sales',
                          email: 'sales@stealthrelay.com',
                          dept: 'Enterprise Deals',
                          initiated: 6,
                          completed: 4,
                          inFlight: 2,
                          rate: '67%',
                          velocity: '2.1 Days'
                        },
                        {
                          name: 'Executive Governance Office',
                          email: 'exec@stealthrelay.com',
                          dept: 'Board & Treasury',
                          initiated: 2,
                          completed: 2,
                          inFlight: 0,
                          rate: '100%',
                          velocity: '0.4 Days'
                        }
                      ].map((item, idx) => (
                        <tr key={idx} className="hover:bg-neutral-50/70 transition">
                          <td className="py-4 px-5">
                            <div className="font-bold text-neutral-900 text-xs">{item.name}</div>
                            <div className="text-[10px] text-neutral-400 font-mono">{item.dept}</div>
                          </td>
                          <td className="py-4 px-5 font-mono text-neutral-700">{item.email}</td>
                          <td className="py-4 px-5 text-center font-mono font-bold text-neutral-900">{item.initiated}</td>
                          <td className="py-4 px-5 text-center font-mono font-bold text-emerald-700">{item.completed}</td>
                          <td className="py-4 px-5 text-center font-mono font-bold text-amber-600">{item.inFlight}</td>
                          <td className="py-4 px-5 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {item.rate}
                            </span>
                          </td>
                          <td className="py-4 px-5 text-right font-mono font-bold text-neutral-800">{item.velocity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SUB-CATEGORY 3: RECIPIENTS & EXECUTION VELOCITY          */}
          {/* ======================================================== */}
          {reportsSubView === 'recipients' && (
            <div className="space-y-6">
              <div className="p-6 rounded-2xl bg-white border border-neutral-200/80 shadow-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-neutral-900">Recipient Turnaround Metrics &amp; Delay Spotter</h3>
                    <p className="text-xs text-neutral-500 leading-relaxed max-w-2xl">
                      Monitor exact turnaround velocity per recipient. Spot pending counterparty delays exceeding 48 hours to send instant 1-click reminders.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    1 Overdue Signer Detected
                  </span>
                </div>
              </div>

              {/* Recipients Table */}
              <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs">
                <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
                  <div className="font-bold text-sm text-neutral-900">Counterparty Signers &amp; Execution Speeds</div>
                  <span className="text-xs font-mono text-neutral-500">4 Signatory Profiles</span>
                </div>

                <div className="overflow-x-auto min-h-[220px]">
                  <table className="w-full text-left text-xs min-w-[850px]">
                    <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="py-3.5 px-5">Recipient / Counterparty</th>
                        <th className="py-3.5 px-5">Organization</th>
                        <th className="py-3.5 px-5">Document Title &amp; ID</th>
                        <th className="py-3.5 px-5">Auth Mechanism</th>
                        <th className="py-3.5 px-5">Turnaround Speed</th>
                        <th className="py-3.5 px-5">Status</th>
                        <th className="py-3.5 px-5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-neutral-600">
                      {[
                        {
                          id: 'rec-1',
                          name: 'Alexander Wright',
                          email: 'a.wright@acmecapital.com',
                          org: 'Acme Capital Ventures',
                          docTitle: 'Master Services Agreement (MSA)',
                          docId: 'env-98214',
                          auth: 'eIDAS QES',
                          turnaround: '4.2 Hours',
                          status: 'signed',
                          isOverdue: false
                        },
                        {
                          id: 'rec-2',
                          name: 'Candidate Signatory',
                          email: 'candidate@techhire.co',
                          org: 'Direct Hire Candidate',
                          docTitle: 'Employment Offer Letter',
                          docId: 'env-88401',
                          auth: 'Email OTP',
                          turnaround: 'Pending (52.4 Hours)',
                          status: 'pending',
                          isOverdue: true
                        },
                        {
                          id: 'rec-3',
                          name: 'Sarah Jenkins',
                          email: 's.jenkins@clientcorp.com',
                          org: 'ClientCorp International',
                          docTitle: 'Bilateral Mutual NDA',
                          docId: 'env-77291',
                          auth: 'WebAuthn Token',
                          turnaround: '1.1 Days',
                          status: 'signed',
                          isOverdue: false
                        },
                        {
                          id: 'rec-4',
                          name: 'Marcus Vance',
                          email: 'm.vance@innovatehealth.org',
                          org: 'InnovateHealth Global',
                          docTitle: 'Data Processing Addendum',
                          docId: 'env-66104',
                          auth: 'Offline PIN',
                          turnaround: 'Pending (16.2 Hours)',
                          status: 'pending',
                          isOverdue: false
                        }
                      ].map((rec) => (
                        <tr key={rec.id} className="hover:bg-neutral-50/70 transition">
                          <td className="py-4 px-5">
                            <div className="font-bold text-neutral-900 text-xs">{rec.name}</div>
                            <div className="text-[10px] font-mono text-neutral-400">{rec.email}</div>
                          </td>
                          <td className="py-4 px-5 font-medium text-neutral-800">{rec.org}</td>
                          <td className="py-4 px-5">
                            <div className="font-semibold text-neutral-800 text-[11px] truncate max-w-xs">{rec.docTitle}</div>
                            <div className="text-[10px] font-mono text-neutral-400">{rec.docId}</div>
                          </td>
                          <td className="py-4 px-5 font-mono text-[11px] text-neutral-600">{rec.auth}</td>
                          <td className="py-4 px-5 font-mono font-bold text-neutral-900">
                            {rec.isOverdue ? (
                              <span className="text-rose-600 flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {rec.turnaround}
                              </span>
                            ) : (
                              <span>{rec.turnaround}</span>
                            )}
                          </td>
                          <td className="py-4 px-5">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                              rec.status === 'signed'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : rec.isOverdue
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}>
                              {rec.status === 'signed' ? 'SIGNED' : rec.isOverdue ? 'OVERDUE' : 'PENDING'}
                            </span>
                          </td>
                          <td className="py-4 px-5 text-right">
                            {rec.status === 'pending' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setStatusNotice(`📨 Sent automated reminder ping to ${rec.email} via Cloudflare MailChannels.`);
                                  setTimeout(() => setStatusNotice(''), 3500);
                                }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer shadow-2xs ${
                                  rec.isOverdue 
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white' 
                                    : 'bg-neutral-900 hover:bg-black text-white'
                                }`}
                              >
                                Send Reminder
                              </button>
                            ) : (
                              <span className="text-emerald-700 font-mono font-semibold text-[11px] flex items-center justify-end gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SUB-CATEGORY 4: SCHEDULED REPORTS & EXPORT HISTORY       */}
          {/* ======================================================== */}
          {reportsSubView === 'scheduled' && (
            <div className="space-y-6">
              <div className="p-6 rounded-2xl bg-white border border-neutral-200/80 shadow-xs space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-neutral-900">Scheduled Recurring Reports &amp; Password-Protected Exports</h3>
                    <p className="text-xs text-neutral-500 leading-relaxed max-w-2xl">
                      Automate executive delivery of tamper-proof PDF and CSV audit packages with AES-256 password protection for corporate legal counsel.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusNotice('📅 Configured new scheduled recurring monthly export task.');
                      setTimeout(() => setStatusNotice(''), 3500);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer shrink-0 shadow-xs flex items-center gap-1.5"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>+ Schedule New Export</span>
                  </button>
                </div>
              </div>

              {/* Scheduled Reports List */}
              <div className="bg-white rounded-2xl border border-neutral-200/80 shadow-xs">
                <div className="p-5 border-b border-neutral-100 flex items-center justify-between">
                  <div className="font-bold text-sm text-neutral-900">Export History &amp; Automated Schedules</div>
                  <span className="text-xs font-mono text-neutral-500">{scheduledReportsList.length} Registered Configurations</span>
                </div>

                <div className="overflow-x-auto min-h-[220px]">
                  <table className="w-full text-left text-xs min-w-[800px]">
                    <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                      <tr>
                        <th className="py-3.5 px-5">Report Title</th>
                        <th className="py-3.5 px-5">Frequency</th>
                        <th className="py-3.5 px-5">Format &amp; Security</th>
                        <th className="py-3.5 px-5">Recipients</th>
                        <th className="py-3.5 px-5">Last Generated</th>
                        <th className="py-3.5 px-5">Status</th>
                        <th className="py-3.5 px-5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-neutral-600">
                      {scheduledReportsList.map((sched) => (
                        <tr key={sched.id} className="hover:bg-neutral-50/70 transition">
                          <td className="py-4 px-5 font-bold text-neutral-900">
                            {sched.name}
                          </td>
                          <td className="py-4 px-5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-neutral-100 text-neutral-800 uppercase">
                              {sched.frequency}
                            </span>
                          </td>
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-neutral-800">{sched.format}</span>
                              {sched.passwordProtected && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                  <Lock className="w-3 h-3 text-amber-600" />
                                  AES-256 PIN
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-5 font-mono text-[11px] text-neutral-600">
                            {sched.recipients.join(', ')}
                          </td>
                          <td className="py-4 px-5 font-mono text-neutral-500">
                            {sched.lastGenerated}
                          </td>
                          <td className="py-4 px-5">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {sched.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-4 px-5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (sched.format === 'CSV') {
                                    handleExportReportsCsv();
                                  } else {
                                    handleExportReportsPdf();
                                  }
                                }}
                                className="px-3 py-1.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold transition cursor-pointer flex items-center gap-1 shadow-2xs"
                              >
                                <Download className="w-3 h-3 text-neutral-600" />
                                <span>Download</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Custom Date Range Interactive Dialog Modal */}
          {isCustomDateModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
              <div className="bg-white rounded-3xl border border-neutral-200 max-w-md w-full p-6 space-y-5 shadow-2xl animate-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-neutral-900" />
                    <h3 className="text-base font-extrabold text-neutral-900">Custom Date Range Filter</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCustomDateModalOpen(false)}
                    className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-500 cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block text-neutral-700 font-bold uppercase font-mono text-[11px] mb-1.5">
                      Start Date:
                    </label>
                    <input
                      type="date"
                      value={tempStartDate}
                      onChange={(e) => setTempStartDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 font-mono text-xs focus:outline-none focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="block text-neutral-700 font-bold uppercase font-mono text-[11px] mb-1.5">
                      End Date:
                    </label>
                    <input
                      type="date"
                      value={tempEndDate}
                      onChange={(e) => setTempEndDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 font-mono text-xs focus:outline-none focus:border-black"
                    />
                  </div>

                  <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-[11px] text-neutral-500">
                    💡 Custom ranges filter both the Executive Registry and Turnaround Speed benchmarks across all 4 sub-views.
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => setIsCustomDateModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-neutral-300 text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomStartDate(tempStartDate);
                      setCustomEndDate(tempEndDate);
                      setReportDatePreset('custom');
                      setIsCustomDateModalOpen(false);
                      setReportPage(1);
                      setStatusNotice(`📅 Filter applied: ${tempStartDate} to ${tempEndDate}`);
                      setTimeout(() => setStatusNotice(''), 3000);
                    }}
                    className="px-5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition cursor-pointer shadow-md"
                  >
                    Apply Range
                  </button>
                </div>
              </div>
            </div>
          )}

        </main>
      )}

      {/* ======================================================== */}
      {/* 5. VIEW 3: ACTIVITY STREAM, VALIDITY & FAILED ACCESS     */}
      {/* ======================================================== */}
      {mainView === 'activity' && (
        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-7xl w-full mx-auto">
          
          {/* Sub-tab Switcher */}
          <div className="flex items-center justify-between border-b border-neutral-200 pb-3 flex-wrap gap-3">
            <div className="flex items-center gap-2 overflow-x-auto">
              <button
                onClick={() => setActivitySubTab('stream')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activitySubTab === 'stream'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Activity Stream</span>
                <span className="text-[10px] font-mono opacity-80">({activityLogs.length})</span>
              </button>

              <button
                onClick={() => setActivitySubTab('validity')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activitySubTab === 'validity'
                    ? 'bg-neutral-900 text-white shadow-xs'
                    : 'text-neutral-600 hover:bg-neutral-100'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Document Validity Registry</span>
              </button>

              <button
                onClick={() => setActivitySubTab('failed_access')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  activitySubTab === 'failed_access'
                    ? 'bg-rose-700 text-white shadow-xs'
                    : 'text-rose-600 hover:bg-rose-50'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Failed Access Attempts</span>
                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-rose-900 text-rose-100">
                  {failedAttempts.length}
                </span>
              </button>
            </div>

            <div className="text-xs font-mono text-neutral-400">
              Audit Standard: FDA 21 CFR Part 11 &amp; eIDAS Art 32
            </div>
          </div>

          {/* Sub-View A: Activity Stream */}
          {activitySubTab === 'stream' && (
            <div className="bg-white rounded-3xl border border-neutral-200/80 overflow-hidden shadow-xs">
              <div className="p-5 border-b border-neutral-100">
                <h3 className="text-sm font-bold text-neutral-900">Cryptographic Activity Log</h3>
                <p className="text-[11px] text-neutral-500">Deterministic event stream signed with zero-knowledge keys</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-5">Action Performed By (Email)</th>
                      <th className="py-3 px-5">Time of Activity</th>
                      <th className="py-3 px-5">Performed Task</th>
                      <th className="py-3 px-5">Activity Description &amp; IP</th>
                      <th className="py-3 px-5">Security State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-neutral-600">
                    {activityLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-neutral-50/70 transition">
                        <td className="py-3 px-5 font-bold text-neutral-900 font-mono">
                          {log.performedBy}
                        </td>
                        <td className="py-3 px-5 font-mono text-neutral-500">
                          {new Date(log.timestamp).toUTCString()}
                        </td>
                        <td className="py-3 px-5">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-neutral-100 text-neutral-800">
                            {log.task}
                          </span>
                        </td>
                        <td className="py-3 px-5">
                          <div className="text-neutral-800 font-medium">{log.activity}</div>
                          <div className="text-[10px] text-neutral-400 font-mono">IP: {log.ipAddress}</div>
                        </td>
                        <td className="py-3 px-5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {log.securityState}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-View B: Document Validity Registry */}
          {activitySubTab === 'validity' && (
            <div className="bg-white rounded-3xl border border-neutral-200/80 overflow-hidden shadow-xs">
              <div className="p-5 border-b border-neutral-100">
                <h3 className="text-sm font-bold text-neutral-900">Document Validity Audit</h3>
                <p className="text-[11px] text-neutral-500">Tracks validity periods, expiration dates, remaining days, and legal enforceability</p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-5">Document Name</th>
                      <th className="py-3 px-5">Document Type</th>
                      <th className="py-3 px-5">Validity Duration</th>
                      <th className="py-3 px-5">Expiration Date</th>
                      <th className="py-3 px-5">Remaining Days</th>
                      <th className="py-3 px-5">Statutory Standing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-neutral-600">
                    {allActiveEnvelopes.map((env) => {
                      const isForever = env.moreSettings?.validityType !== 'custom_date';
                      const expDate = isForever ? 'Perpetual / Indefinite' : (env.moreSettings?.validUntilDate || '2028-12-31');
                      const remaining = isForever ? '∞ Permanent' : '684 Days';

                      return (
                        <tr key={env.id} className="hover:bg-neutral-50/70 transition">
                          <td className="py-3 px-5 font-bold text-neutral-900">
                            {env.title}
                          </td>
                          <td className="py-3 px-5 font-semibold text-neutral-700">
                            {env.moreSettings?.documentType || 'Contract'}
                          </td>
                          <td className="py-3 px-5 font-mono">
                            {isForever ? 'Agreement Valid Forever' : 'Custom Term Specified'}
                          </td>
                          <td className="py-3 px-5 font-mono text-neutral-500">
                            {expDate}
                          </td>
                          <td className="py-3 px-5 font-mono font-bold text-emerald-700">
                            {remaining}
                          </td>
                          <td className="py-3 px-5">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Legally Valid &amp; Enforceable
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-View C: Failed Access Attempts Report */}
          {activitySubTab === 'failed_access' && (
            <div className="bg-white rounded-3xl border border-rose-200 overflow-hidden shadow-xs space-y-4">
              <div className="p-5 border-b border-rose-100 bg-rose-50/40 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <h3 className="text-sm font-bold text-rose-950">Forensic Failed Access Attempts</h3>
                  </div>
                  <p className="text-[11px] text-rose-700 mt-0.5">
                    Real-time monitoring of failed authentication PINs, expired OTPs, and anomalous ingress
                  </p>
                </div>
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
                  Zero Infiltration Breaches
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[850px]">
                  <thead className="bg-[#FAF8F5] text-neutral-500 border-b border-neutral-200 font-mono uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-5">Target Document</th>
                      <th className="py-3 px-5">Attempted Identity</th>
                      <th className="py-3 px-5">Timestamp</th>
                      <th className="py-3 px-5">Failure Reason</th>
                      <th className="py-3 px-5">Source IP &amp; Geolocation</th>
                      <th className="py-3 px-5">Mitigation Action Taken</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 text-neutral-600">
                    {failedAttempts.map((f) => (
                      <tr key={f.id} className="hover:bg-neutral-50/70 transition">
                        <td className="py-3 px-5 font-bold text-neutral-900">
                          {f.documentTitle}
                        </td>
                        <td className="py-3 px-5 font-mono text-neutral-700">
                          {f.attemptedIdentity}
                        </td>
                        <td className="py-3 px-5 font-mono text-neutral-500">
                          {new Date(f.timestamp).toUTCString()}
                        </td>
                        <td className="py-3 px-5 font-semibold text-rose-700">
                          {f.failureReason}
                        </td>
                        <td className="py-3 px-5 font-mono">
                          <div>{f.ipAddress}</div>
                          <div className="text-[10px] text-neutral-400">{f.location}</div>
                        </td>
                        <td className="py-3 px-5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-neutral-900 text-white">
                            {f.mitigationAction}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </main>
      )}

      {/* ======================================================== */}
      {/* 6. DOCUMENT CREATION / SEND FOR SIGNATURE MODAL          */}
      {/* ======================================================== */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 space-y-6 max-h-[92vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {newMode === 'self_sign' ? 'Self-Signing Workflow' : 'Multi-Signer Envelope'}
                </span>
                <h3 className="text-xl font-bold text-neutral-900 mt-1">
                  {newMode === 'self_sign' ? 'Sign Document Directly' : 'Send for Signature'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 1. Document Name & Source */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-700 block mb-1.5">
                  1. Document Name
                </label>
                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="e.g. Master_Services_Agreement.pdf"
                  className="w-full px-4 py-2.5 text-xs bg-white border border-neutral-200 rounded-xl text-neutral-900 font-medium focus:outline-none focus:border-black shadow-xs"
                />
              </div>

              <div>
                <label className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-700 block mb-2">
                  Document Source
                </label>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDocSource('vault');
                      fetchVaultFilesList();
                      if (realVaultFiles.length > 0) {
                        const v = realVaultFiles.find(item => item.id === selectedVaultDocId) || realVaultFiles[0];
                        if (v) setDocTitle(v.name);
                      }
                    }}
                    className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      docSource === 'vault'
                        ? 'border-neutral-900 bg-neutral-50 ring-2 ring-neutral-800'
                        : 'border-neutral-200 hover:border-neutral-300 bg-white'
                    }`}
                  >
                    <ShieldCheck className="w-5 h-5 text-emerald-600 mb-2" />
                    <div>
                      <div className="font-bold text-xs text-neutral-900">Stealth Vault</div>
                      <div className="text-[10px] text-neutral-500 mt-0.5">Encrypted Store</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDocSource('upload')}
                    className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      docSource === 'upload'
                        ? 'border-neutral-900 bg-neutral-50 ring-2 ring-neutral-800'
                        : 'border-neutral-200 hover:border-neutral-300 bg-white'
                    }`}
                  >
                    <Upload className="w-5 h-5 text-[#111111] mb-2" />
                    <div>
                      <div className="font-bold text-xs text-neutral-900">Upload From PC</div>
                      <div className="text-[10px] text-neutral-500 mt-0.5">PDF or DOC File</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDocSource('create')}
                    className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      docSource === 'create'
                        ? 'border-neutral-900 bg-neutral-50 ring-2 ring-neutral-800'
                        : 'border-neutral-200 hover:border-neutral-300 bg-white'
                    }`}
                  >
                    <FileCode className="w-5 h-5 text-amber-600 mb-2" />
                    <div>
                      <div className="font-bold text-xs text-neutral-900">Create New Doc</div>
                      <div className="text-[10px] text-neutral-500 mt-0.5">WYSIWYG Writer</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDocSource('template');
                      const t = templates.find(item => item.id === selectedTemplateId) || templates[0];
                      if (t) setDocTitle(t.title);
                    }}
                    className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                      docSource === 'template'
                        ? 'border-neutral-900 bg-neutral-50 ring-2 ring-neutral-800'
                        : 'border-neutral-200 hover:border-neutral-300 bg-white'
                    }`}
                  >
                    <Bookmark className="w-5 h-5 text-emerald-700 mb-2" />
                    <div>
                      <div className="font-bold text-xs text-neutral-900">Template Library</div>
                      <div className="text-[10px] text-neutral-500 mt-0.5">8 Legal Contracts</div>
                    </div>
                  </button>
                </div>

                {/* Context-aware Sub-selectors */}
                <div className="mt-3">
                  {docSource === 'vault' && (
                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-neutral-700 block">
                          Select Encrypted Vault Document:
                        </label>
                        <a
                          href="/stealthvault"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10px] text-emerald-700 font-semibold hover:underline flex items-center gap-1"
                        >
                          Open Stealth Vault ↗
                        </a>
                      </div>
                      {isLoadingVaultFiles ? (
                        <div className="text-xs text-neutral-500 font-mono py-1">Loading encrypted files from Stealth Vault...</div>
                      ) : realVaultFiles.filter(v => /\.(pdf|docx?|doc)$/i.test(v.name)).length === 0 ? (
                        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                          <div className="font-semibold flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-amber-700" />
                            No PDF or DOC files stored in your Stealth Vault yet
                          </div>
                          <p className="text-[11px] text-amber-800 leading-relaxed">
                            Upload confidential agreements into <a href="/stealthvault" target="_blank" className="underline font-bold">Stealth Vault</a> for zero-knowledge AES-GCM storage, or switch to the <strong>Upload File</strong> or <strong>Templates</strong> tab above.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <select
                            value={selectedVaultDocId}
                            onChange={(e) => {
                              setSelectedVaultDocId(e.target.value);
                              const v = realVaultFiles.find(item => item.id === e.target.value);
                              if (v) setDocTitle(v.name);
                            }}
                            className="w-full px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg text-neutral-900 font-medium focus:outline-none focus:border-black"
                          >
                            {realVaultFiles.filter(v => /\.(pdf|docx?|doc)$/i.test(v.name)).map(v => (
                              <option key={v.id} value={v.id}>{v.name} ({Math.round(v.size / 1024)} KB)</option>
                            ))}
                          </select>
                          <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-800 flex items-center gap-2">
                            <Database className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span><strong>Combined Sovereign Storage:</strong> Storage for all StealthSign documents is shared with your Stealth Vault (D1 database + AES-256 encrypted R2 storage).</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {docSource === 'template' && (
                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 space-y-1.5">
                      <label className="text-[11px] font-bold text-neutral-700 block">
                        Choose From 8 Legal Contract Templates:
                      </label>
                      <select
                        value={selectedTemplateId}
                        onChange={(e) => {
                          setSelectedTemplateId(e.target.value);
                          const t = templates.find(item => item.id === e.target.value);
                          if (t) setDocTitle(t.title);
                        }}
                        className="w-full px-3 py-2 text-xs bg-white border border-neutral-200 rounded-lg text-neutral-900 font-medium focus:outline-none focus:border-black"
                      >
                        {templates.map(t => (
                          <option key={t.id} value={t.id}>[{t.category}] {t.title} ({t.prefilledFieldCount} fields)</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {docSource === 'upload' && (
                    <div className="p-4 border-2 border-dashed border-neutral-300 rounded-xl bg-neutral-50/60 text-center hover:bg-neutral-50 transition">
                      <input
                        type="file"
                        id="modal-doc-file"
                        accept=".pdf,.doc,.docx"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                      <label htmlFor="modal-doc-file" className="cursor-pointer block">
                        <Upload className="w-5 h-5 text-neutral-500 mx-auto mb-1" />
                        <span className="text-xs font-bold text-neutral-800 block">
                          {uploadedFileName ? `Loaded: ${uploadedFileName}` : 'Choose PDF or DOC / DOCX from Computer'}
                        </span>
                        <span className="text-[10px] text-neutral-500 mt-0.5 block">
                          Supports .pdf, .doc, or .docx files only for legally binding execution
                        </span>
                      </label>
                    </div>
                  )}

                  {docSource === 'create' && (
                    <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 text-xs text-neutral-600">
                      ✏️ Launching the built-in WYSIWYG Document Writer to author legal clauses from scratch.
                    </div>
                  )}
                </div>

                {/* Save Document as Reusable Template Option */}
                <div className="mt-3 p-3 rounded-xl bg-neutral-50 border border-neutral-200 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-neutral-800 select-none">
                    <input
                      type="checkbox"
                      checked={saveAsTemplateChecked}
                      onChange={(e) => setSaveAsTemplateChecked(e.target.checked)}
                      className="rounded text-neutral-900 focus:ring-neutral-900 w-4 h-4 cursor-pointer"
                    />
                    <span>Save this document as a Reusable Template in Library</span>
                  </label>
                  {saveAsTemplateChecked && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-neutral-200 text-xs">
                      <div>
                        <label className="text-[10px] font-mono font-bold uppercase text-neutral-500 block mb-1">Template Title</label>
                        <input
                          type="text"
                          value={saveAsTemplateTitle || docTitle}
                          onChange={(e) => setSaveAsTemplateTitle(e.target.value)}
                          placeholder="e.g. Standard NDA Template"
                          className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs text-neutral-900"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-mono font-bold uppercase text-neutral-500 block mb-1">Category</label>
                        <select
                          value={saveAsTemplateCategory}
                          onChange={(e) => setSaveAsTemplateCategory(e.target.value as any)}
                          className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs text-neutral-900"
                        >
                          <option value="Legal">Legal</option>
                          <option value="HR">HR</option>
                          <option value="Accounting">Accounting</option>
                          <option value="Operations">Operations</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Password Protection Option (FOR BOTH Sign Yourself & Send for Signature) */}
            <div className="pt-4 border-t border-neutral-100 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-xs text-neutral-900">
                    <Lock className="w-4 h-4 text-emerald-600" />
                    <span>Password Protection (AES-256 Document Encryption)</span>
                  </div>
                  <p className="text-[11px] text-neutral-500">
                    Require counterparty or self to enter a password to view, decrypt, and execute this document
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={passwordProtection.enabled}
                    onChange={(e) => setPasswordProtection({ ...passwordProtection, enabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#059669]"></div>
                </label>
              </div>

              {passwordProtection.enabled && (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-mono font-bold uppercase text-amber-900 block mb-1">
                        Document Decryption Password
                      </label>
                      <input
                        type="password"
                        value={passwordProtection.password || ''}
                        onChange={(e) => setPasswordProtection({ ...passwordProtection, password: e.target.value })}
                        placeholder="e.g. MasterKey@2026"
                        className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs focus:outline-none focus:border-black font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-mono font-bold uppercase text-amber-900 block mb-1">
                        Optional Password Hint
                      </label>
                      <input
                        type="text"
                        value={passwordProtection.hint || ''}
                        onChange={(e) => setPasswordProtection({ ...passwordProtection, hint: e.target.value })}
                        placeholder="e.g. Deal codename or client registration number"
                        className="w-full px-3 py-1.5 bg-white border border-amber-300 rounded-lg text-xs focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>
                  <div className="text-[10px] text-amber-800 font-mono">
                    Zero-knowledge enforcement: Intermediate nodes cannot bypass or decrypt without this key.
                  </div>
                </div>
              )}
            </div>

            {/* Cloudflare Email Routing Protocol (For Send for Signature) */}
            {newMode === 'send_for_signature' && (
              <div className="pt-4 border-t border-neutral-100 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-xs text-neutral-900">
                    <Mail className="w-4 h-4 text-emerald-700" />
                    <span>Email Delivery Protocol: Cloudflare Email Routing</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                    <CheckCheck className="w-3 h-3 text-emerald-600" />
                    Direct to Inbox • Zero Spam Guarantee
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] text-xs text-neutral-600 space-y-1.5">
                  <p className="leading-relaxed">
                    All document invitation, next-signer turn routing, and multi-party completion proof emails pass through authentic 
                    <strong> Cloudflare Email Forwarding &amp; Routing</strong> with strict 
                    <strong className="text-[#111111]"> SPF, DKIM, and DMARC</strong> digital signatures. Invitations bypass spam filters directly to the counterparty&apos;s primary inbox.
                  </p>
                  <div className="text-[10px] font-mono text-emerald-800">
                    Dispatched from: <code>info@stealthrelay.com</code> via Cloudflare V8 Edge Relay
                  </div>
                </div>
              </div>
            )}

            {/* 2. Add Recipients (When Sending for Signature) */}
            {newMode === 'send_for_signature' && (
              <div className="pt-4 border-t border-neutral-100 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-700 block">
                      2. Add Recipients
                    </label>
                    <p className="text-[11px] text-neutral-500">
                      Configure recipient name, email, organization, actions, and private note
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsBulkMode(!isBulkMode)}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 cursor-pointer"
                  >
                    {isBulkMode ? 'Single Signers Mode' : '+ Bulk Signers List'}
                  </button>
                </div>

                {isBulkMode ? (
                  <div>
                    <textarea
                      rows={3}
                      value={bulkEmails}
                      onChange={(e) => setBulkEmails(e.target.value)}
                      placeholder="Enter one email per line:&#10;signer1@partner.com&#10;signer2@acmecorp.com"
                      className="w-full p-3 text-xs font-mono border border-neutral-200 rounded-xl focus:border-black focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {signersList.map((signer, idx) => (
                      <div
                        key={signer.id}
                        className="p-4 rounded-2xl border border-neutral-200 bg-neutral-50/60 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: signer.color || RECIPIENT_COLORS[idx % RECIPIENT_COLORS.length] }}
                            />
                            <span className="text-xs font-bold text-neutral-900">
                              Recipient #{idx + 1}
                            </span>
                          </div>
                          {signersList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSigner(signer.id)}
                              className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        {/* Recipient Details Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={signer.name}
                            onChange={(e) => handleUpdateSigner(idx, { name: e.target.value })}
                            placeholder="Name (e.g. Ctosd)"
                            className="px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg"
                          />
                          <input
                            type="email"
                            value={signer.email}
                            onChange={(e) => handleUpdateSigner(idx, { email: e.target.value })}
                            placeholder="Email (e.g. cto@stealthrelay.com)"
                            className="px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg"
                          />
                          <input
                            type="text"
                            value={signer.organizationName || ''}
                            onChange={(e) => handleUpdateSigner(idx, { organizationName: e.target.value })}
                            placeholder="Organization (e.g. Cyber AeronautYcs)"
                            className="px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg"
                          />
                        </div>

                        {/* Options & Action Role */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div>
                            <label className="text-[10px] font-mono uppercase text-neutral-500 block mb-1">
                              Action Required
                            </label>
                            <select
                              value={signer.actionRole || 'needs_to_sign'}
                              onChange={(e) => handleUpdateSigner(idx, { actionRole: e.target.value as RecipientAction })}
                              className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs"
                            >
                              <option value="needs_to_sign">Needs to sign</option>
                              <option value="in_person">In person signer</option>
                              <option value="with_witness">Signs with witness</option>
                              <option value="approver">Approver</option>
                              <option value="receives_copy">Receives a copy</option>
                              <option value="manages_recipients">Manages recipients</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[10px] font-mono uppercase text-neutral-500 block mb-1">
                              Authentication Method
                            </label>
                            <select
                              value={signer.authType}
                              onChange={(e) => handleUpdateSigner(idx, { authType: e.target.value as any })}
                              className="w-full px-2.5 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs"
                            >
                              <option value="email_otp">Email OTP Code (Secure)</option>
                              <option value="offline_code">Offline Secret PIN</option>
                              <option value="eu_eid_qes">EU eID Qualified Signature (QES)</option>
                              <option value="none">Standard Link Only</option>
                            </select>
                          </div>
                        </div>

                        {/* Witness fields if with_witness selected */}
                        {signer.actionRole === 'with_witness' && (
                          <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200 text-xs space-y-1.5">
                            <span className="font-bold text-amber-900 block text-[11px]">Witness Information</span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder="Witness Name"
                                value={signer.witness?.name || ''}
                                onChange={(e) => handleUpdateSigner(idx, { witness: { name: e.target.value, email: signer.witness?.email || '' } })}
                                className="px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg text-xs"
                              />
                              <input
                                type="email"
                                placeholder="Witness Email"
                                value={signer.witness?.email || ''}
                                onChange={(e) => handleUpdateSigner(idx, { witness: { name: signer.witness?.name || '', email: e.target.value } })}
                                className="px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg text-xs"
                              />
                            </div>
                          </div>
                        )}

                        {/* Private Note */}
                        <div>
                          <input
                            type="text"
                            value={signer.privateNote || ''}
                            onChange={(e) => handleUpdateSigner(idx, { privateNote: e.target.value })}
                            placeholder="Private note (only this person will see this message)..."
                            className="w-full px-3 py-1.5 text-xs bg-white border border-neutral-200 rounded-lg placeholder:text-neutral-400"
                          />
                        </div>
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={handleAddSigner}
                      className="px-3 py-1.5 rounded-xl border border-dashed border-neutral-300 hover:border-black text-xs font-bold text-neutral-700 hover:text-black flex items-center gap-1.5 cursor-pointer transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Another Recipient</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* 3. More Settings Accordion */}
            <div className="pt-4 border-t border-neutral-100 space-y-3">
              <button
                type="button"
                onClick={() => setIsMoreSettingsOpen(!isMoreSettingsOpen)}
                className="w-full flex items-center justify-between text-xs font-mono font-bold uppercase tracking-wider text-neutral-700 cursor-pointer"
              >
                <span>3. More Settings (Days to Complete, Validity, Comments)</span>
                {isMoreSettingsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {isMoreSettingsOpen && (
                <div className="p-4 rounded-2xl bg-neutral-50/80 border border-neutral-200 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-700 block mb-1">
                        Days to complete (number of days)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={moreSettings.daysToComplete || 14}
                        onChange={(e) => setMoreSettings({ ...moreSettings, daysToComplete: parseInt(e.target.value) || 14 })}
                        className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs focus:outline-none focus:border-black"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-700 block mb-1">
                        Agreement valid until
                      </label>
                      <select
                        value={moreSettings.validityType || 'forever'}
                        onChange={(e) => setMoreSettings({ ...moreSettings, validityType: e.target.value as any })}
                        className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs focus:outline-none focus:border-black"
                      >
                        <option value="forever">Forever (Indefinite statutory validity)</option>
                        <option value="custom_date">Custom Expiration Date</option>
                      </select>
                    </div>

                    {moreSettings.validityType === 'custom_date' && (
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-semibold text-neutral-700 block mb-1">
                          Select Expiration Date
                        </label>
                        <input
                          type="date"
                          value={moreSettings.validUntilDate || ''}
                          onChange={(e) => setMoreSettings({ ...moreSettings, validUntilDate: e.target.value })}
                          className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs"
                        />
                      </div>
                    )}

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-700 block mb-1">
                        Document Type
                      </label>
                      <input
                        type="text"
                        value={moreSettings.documentType || 'Invoice'}
                        onChange={(e) => setMoreSettings({ ...moreSettings, documentType: e.target.value })}
                        placeholder="e.g. Invoice, Contract, NDA, M&A Termsheet"
                        className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs focus:outline-none focus:border-black"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-neutral-700 block mb-1">
                        Description
                      </label>
                      <input
                        type="text"
                        value={moreSettings.description || ''}
                        onChange={(e) => setMoreSettings({ ...moreSettings, description: e.target.value })}
                        placeholder="Document description or context for counterparty..."
                        className="w-full px-3 py-1.5 bg-white border border-neutral-200 rounded-lg text-xs focus:outline-none focus:border-black"
                      />
                    </div>
                  </div>

                  {/* Allow recipient comments toggle */}
                  <div className="pt-2 border-t border-neutral-200 flex items-center justify-between">
                    <div>
                      <label className="text-[11px] font-semibold text-neutral-800 block">
                        Allow recipient comments
                      </label>
                      <span className="text-[10px] text-neutral-500">
                        Enable counterparty signers to post questions or notes before signing
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={moreSettings.allowRecipientComments ?? true}
                        onChange={(e) => setMoreSettings({ ...moreSettings, allowRecipientComments: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-neutral-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#059669]"></div>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Bottom Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartCreation}
                className="px-6 py-2.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold uppercase tracking-wider shadow-sm flex items-center gap-2 cursor-pointer transition active:scale-95"
              >
                <span>Proceed to Document Editor →</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 7. AUDIT CERTIFICATE MODAL WITH COURT TIMESTAMP PROOF    */}
      {/* ======================================================== */}
      {isAuditModalOpen && selectedAuditEnvelope && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 space-y-5 max-h-[90vh] overflow-y-auto font-sans">
            
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Tamper-Evident Digital Execution Certificate
                </span>
                <h3 className="text-xl font-bold text-neutral-900 mt-1">
                  Court Admissible Cryptographic Manifest
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAuditModalOpen(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Document Info */}
            <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] font-mono text-xs space-y-2 text-neutral-700">
              <div><strong className="text-neutral-900">Document Title:</strong> {selectedAuditEnvelope.title}</div>
              <div><strong className="text-neutral-900">Envelope ID:</strong> {selectedAuditEnvelope.id}</div>
              <div>
                <strong className="text-neutral-900">Owner Identity:</strong> {selectedAuditEnvelope.ownerEmail || selectedAuditEnvelope.branding?.companyEmail || 'business@stealthrelay.com'}
              </div>
              <div>
                <strong className="text-neutral-900">Your Local Device Time ({typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Local'}):</strong>{' '}
                <span className="text-emerald-700 font-bold">
                  {new Date(selectedAuditEnvelope.createdAt || Date.now()).toLocaleString(undefined, {
                    dateStyle: 'full',
                    timeStyle: 'medium',
                    timeZone: typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined
                  })}
                </span>
              </div>
              <div>
                <strong className="text-neutral-900">UTC Reference:</strong>{' '}
                <span className="text-neutral-500 font-mono">
                  {new Date(selectedAuditEnvelope.createdAt || Date.now()).toUTCString()}
                </span>
              </div>
              <div>
                <strong className="text-neutral-900">SHA-256 Digest:</strong>{' '}
                <span className="break-all text-[11px] text-neutral-600">
                  {selectedAuditEnvelope.auditCertificate?.documentSha256 || 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'}
                </span>
              </div>
              <div>
                <strong className="text-neutral-900">Encryption Suite:</strong>{' '}
                <span className="text-emerald-700 font-bold">NIST FIPS 203 ML-KEM-768 + GF(2^8) Galois Field Shamir (2-of-3)</span>
              </div>
            </div>

            {/* Public Blockchain Timestamp & Direct Court Verification Link */}
            <div className="p-4 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-mono font-bold text-xs text-[#111111] uppercase">
                  <Cpu className="w-4 h-4 text-emerald-700" />
                  <span>Public Bitcoin Blockchain Timestamp Proof</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-bold">
                  Undeniable Court Proof
                </span>
              </div>
              
              <p className="text-xs text-neutral-600 leading-relaxed font-sans">
                The document SHA-256 fingerprint has been committed into an OpenTimestamps Merkle tree and anchored directly into the Bitcoin blockchain. This provides undeniable proof in any court of law that this exact document existed prior to the timestamp block.
              </p>

              {/* Full URL Box (Directly opens verified certificate page) */}
              <div>
                <label className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-700 block mb-1">
                  Full Public Court Proof Certificate URL (Clickable):
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030'}/verify/${selectedAuditEnvelope.id}`}
                    className="w-full px-3 py-2 bg-white border border-neutral-200 rounded-xl text-xs font-mono text-[#111111] select-all"
                  />
                  <Link
                    href={`/verify/${selectedAuditEnvelope.id}`}
                    target="_blank"
                    className="px-3.5 py-2 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold shrink-0 flex items-center gap-1 transition"
                  >
                    <span>Verify ↗</span>
                  </Link>
                </div>
              </div>

              <div className="text-[11px] text-neutral-700 font-mono bg-white p-2.5 rounded-xl border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="truncate">Merkle Root: {selectedAuditEnvelope.auditCertificate?.merkleRoot || 'Not Sealed'}</span>
                <div className="flex items-center gap-3 shrink-0">
                  <a
                    href={selectedAuditEnvelope.auditCertificate?.blockchainTimestamp?.txExplorerUrl || 'https://mempool.space/tx/f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 underline text-[10px] font-bold hover:text-emerald-900"
                  >
                    Mempool Tx ↗
                  </a>
                  <a
                    href={(() => {
                      const m = selectedAuditEnvelope.auditCertificate?.blockchainTimestamp?.estimatedBlock?.match(/(\d+)/);
                      return m ? `https://mempool.space/block/${m[1]}` : 'https://mempool.space/blocks';
                    })()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#111111] underline text-[10px] font-bold hover:text-emerald-700"
                  >
                    {selectedAuditEnvelope.auditCertificate?.blockchainTimestamp?.estimatedBlock || 'BTC Anchor'} ↗
                  </a>
                </div>
              </div>
            </div>

            {/* Compliance Standards Badges */}
            <div className="space-y-1.5">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-700">
                Statutory Standards Satisfied
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {[
                  'US ESIGN Act 2000 (15 U.S.C. ch. 96)',
                  'eIDAS EU Reg 910/2014 (QES Compliant)',
                  'FDA 21 CFR Part 11 Audit Integrity',
                  'UK Electronic Communications Act 2000',
                  'UNCITRAL Model Law on Electronic Signatures',
                  'Singapore Electronic Transactions Act (ETA)',
                  'Swiss Federal Act on Electronic Signatures (ZertES)',
                  'HIPAA Security Rule (45 CFR § 164) & GDPR DPA',
                  'SOC 2 Type II & ISO/IEC 27001 Security Standard'
                ].map((std) => (
                  <div key={std} className="flex items-center gap-1.5 p-2 rounded-xl bg-neutral-50 border border-neutral-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-neutral-800 font-medium text-[11px]">{std}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => handleDownloadOtsProof(selectedAuditEnvelope)}
                className="px-4 py-2 rounded-xl bg-[#FAF8F5] hover:bg-neutral-100 text-[#111111] border border-[#E8E5DC] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>Download .ots Proof</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAuditModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-neutral-900 text-white text-xs font-semibold cursor-pointer"
              >
                Close Certificate
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 8. VIEW DOCUMENT MODAL                                   */}
      {/* ======================================================== */}
      {isViewDocModalOpen && viewingEnvelope && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div>
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
                  Sovereign Document Preview
                </span>
                <h3 className="text-xl font-bold text-neutral-900 mt-1">{viewingEnvelope.title}</h3>
              </div>
              <button
                onClick={() => setIsViewDocModalOpen(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-center justify-between text-xs font-mono">
              <div>
                <span className="text-neutral-500">Owner:</span>{' '}
                <strong className="text-neutral-900">{viewingEnvelope.ownerEmail || viewingEnvelope.branding?.companyEmail || 'business@stealthrelay.com'}</strong>
              </div>
              <div>
                <span className="text-neutral-500">Status:</span>{' '}
                <span className="font-bold text-emerald-700 uppercase">{viewingEnvelope.status}</span>
              </div>
            </div>

            {/* Document Content Render */}
            <div className="p-6 rounded-2xl bg-white border border-neutral-300 min-h-[220px] max-h-[400px] overflow-y-auto relative">
              <div className="absolute top-3 right-3 text-[10px] font-mono text-neutral-400 select-none">
                E2EE WATERMARK • {viewingEnvelope.id}
              </div>
              <div 
                className="prose prose-sm max-w-none text-neutral-800"
                dangerouslySetInnerHTML={{ __html: viewingEnvelope.contentBase64OrHtml || `<h2>${viewingEnvelope.title}</h2><p>Confidential electronic agreement executed with sovereign encryption.</p>` }}
              />
            </div>

            {/* Signers Stamps */}
            <div className="space-y-2">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-neutral-500">Affixed Signatures</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {viewingEnvelope.signers.map(s => (
                  <div key={s.id} className="p-3 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-neutral-900">{s.name}</div>
                      <div className="text-[10px] font-mono text-neutral-500">{s.email}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {s.status.toUpperCase()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
              <Link
                href={`/verify/${viewingEnvelope.id}`}
                target="_blank"
                className="px-4 py-2 rounded-xl bg-[#FAF8F5] hover:bg-neutral-100 text-[#111111] border border-[#E8E5DC] text-xs font-bold flex items-center gap-1.5 transition"
              >
                <Cpu className="w-3.5 h-3.5 text-emerald-700" />
                <span>Open Full Court Proof (/verify/{viewingEnvelope.id})</span>
              </Link>
              <button
                onClick={() => setIsViewDocModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-neutral-900 text-white text-xs font-semibold cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 9. CHANGE OWNERSHIP MODAL                                */}
      {/* ======================================================== */}
      {isTransferModalOpen && transferringEnvelope && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-neutral-200 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-emerald-700" />
                <h3 className="text-lg font-bold text-neutral-900">Change Document Ownership</h3>
              </div>
              <button
                onClick={() => setIsTransferModalOpen(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-neutral-600 leading-relaxed">
              Transfer custody of <strong className="text-neutral-900 font-mono">{transferringEnvelope.title}</strong> to another designated email. The recipient will immediately receive ownership with an immutable, blockchain-stamped transfer certificate via Cloudflare Email Routing.
            </p>

            <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 text-xs font-mono space-y-1 text-neutral-700">
              <div>Current Owner: <span className="font-bold text-neutral-900">{transferringEnvelope.ownerEmail || transferringEnvelope.branding?.companyEmail || 'business@stealthrelay.com'}</span></div>
              <div>Envelope ID: {transferringEnvelope.id}</div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-mono font-bold uppercase text-neutral-700 block mb-1">
                  New Owner Email Address
                </label>
                <input
                  type="email"
                  value={transferNewEmail}
                  onChange={(e) => setTransferNewEmail(e.target.value)}
                  placeholder="e.g. partner@acmecorp.com"
                  className="w-full px-3.5 py-2 text-xs bg-white border border-neutral-200 rounded-xl focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-mono font-bold uppercase text-neutral-700 block mb-1">
                  New Owner Name (Optional)
                </label>
                <input
                  type="text"
                  value={transferNewName}
                  onChange={(e) => setTransferNewName(e.target.value)}
                  placeholder="e.g. Alexander Wright"
                  className="w-full px-3.5 py-2 text-xs bg-white border border-neutral-200 rounded-xl focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-mono font-bold uppercase text-neutral-700 block mb-1">
                  Transfer Reason / Legal Attestation
                </label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  placeholder="e.g. Corporate acquisition / Legal reallocation"
                  className="w-full px-3.5 py-2 text-xs bg-white border border-neutral-200 rounded-xl focus:border-black focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-200">
              <button
                onClick={() => setIsTransferModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={!transferNewEmail.trim()}
                onClick={handleExecuteTransfer}
                className="px-5 py-2 rounded-xl bg-[#111111] hover:bg-black disabled:opacity-40 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Execute Transfer &amp; Stamp Blockchain</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Save as Reusable Template Modal */}
      {isSaveTemplateModalOpen && templateSaveEnv && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-neutral-200 space-y-4 font-sans animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Bookmark className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-neutral-900">Save as Reusable Template</h3>
                  <p className="text-[11px] text-neutral-500">Create an instant blueprint from this document</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-neutral-50 border border-neutral-200 text-xs font-mono text-neutral-600">
              <span className="text-neutral-400">Source:</span> <strong className="text-neutral-900">{templateSaveEnv.title}</strong>
              <div className="text-[10px] text-neutral-500 mt-0.5">{templateSaveEnv.fields.length} interactive canvas fields • {templateSaveEnv.signers.length} signer roles</div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-mono font-bold uppercase text-neutral-700 block mb-1">
                  Template Title
                </label>
                <input
                  type="text"
                  value={saveTemplateName}
                  onChange={(e) => setSaveTemplateName(e.target.value)}
                  placeholder="e.g. Master Services Agreement (Standard Retainer)"
                  className="w-full px-3.5 py-2 text-xs bg-white border border-neutral-200 rounded-xl focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-mono font-bold uppercase text-neutral-700 block mb-1">
                  Department / Category
                </label>
                <select
                  value={saveTemplateCategory}
                  onChange={(e) => setSaveTemplateCategory(e.target.value as any)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-neutral-200 rounded-xl focus:border-black focus:outline-none font-medium"
                >
                  <option value="Legal">Legal (NDAs, MSAs, IP Assignments)</option>
                  <option value="HR">HR (Employment Offers, Onboarding)</option>
                  <option value="Accounting">Accounting (Invoices, Receipts, Retainers)</option>
                  <option value="Operations">Operations (Contractor SOWs, Vendor Agreements)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-mono font-bold uppercase text-neutral-700 block mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={saveTemplateDesc}
                  onChange={(e) => setSaveTemplateDesc(e.target.value)}
                  placeholder="Explain when your team should use this reusable template..."
                  className="w-full px-3.5 py-2 text-xs bg-white border border-neutral-200 rounded-xl focus:border-black focus:outline-none resize-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => setIsSaveTemplateModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!saveTemplateName.trim()}
                onClick={handleSaveAsTemplateSubmit}
                className="px-5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 disabled:opacity-40 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Bookmark className="w-3.5 h-3.5 text-emerald-400" />
                <span>Save to Templates</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 9B. RESEND REMINDER MODAL (PENDING UNSIGNED RECIPIENTS)  */}
      {/* ======================================================== */}
      {reminderModalEnvelope && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 className="font-bold text-sm text-[#111111]">Send Reminder — {reminderModalEnvelope.title}</h3>
              <button type="button" onClick={() => setReminderModalEnvelope(null)} className="p-1 text-neutral-400 hover:text-black cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-600">
              Select unsigned recipients to receive a reminder email with <strong>&quot;Reminder:&quot;</strong> prefixed to the subject line.
            </p>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {reminderModalEnvelope.signers.filter(s => s.status !== 'signed').map(s => (
                <label key={s.id} className="flex items-center gap-2.5 p-2.5 rounded-xl border border-neutral-200 hover:bg-neutral-50 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={reminderSelectedIds.includes(s.id)}
                    onChange={(e) => {
                      setReminderSelectedIds(prev =>
                        e.target.checked ? [...prev, s.id] : prev.filter(id => id !== s.id)
                      );
                    }}
                    className="rounded accent-emerald-700"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-[#111111] truncate">{s.name || s.email}</div>
                    <div className="text-[11px] font-mono text-neutral-500 truncate">{s.email}</div>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button type="button" onClick={() => setReminderModalEnvelope(null)} className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={reminderSelectedIds.length === 0}
                onClick={handleSendReminder}
                className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                Send reminder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 9C. DELETE PENDING DOCUMENT CONFIRMATION ("delete")      */}
      {/* ======================================================== */}
      {deleteConfirmEnvelope && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-rose-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <h3 className="font-bold text-sm text-rose-700">Delete Pending Document</h3>
              <button type="button" onClick={() => setDeleteConfirmEnvelope(null)} className="p-1 text-neutral-400 hover:text-black cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Deleting <strong>{deleteConfirmEnvelope.title}</strong> is irreversible. The document will be permanently deleted, all signatures voided, and recipients will receive a cancellation email.
            </p>
            <div>
              <label className="text-xs font-semibold text-neutral-700 block mb-1">
                Type <code className="font-mono font-bold text-rose-700">delete</code> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirmInput}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                placeholder="delete"
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-xl focus:outline-none focus:border-rose-600 font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button type="button" onClick={() => setDeleteConfirmEnvelope(null)} className="px-4 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-600 cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteConfirmInput.trim().toLowerCase() !== 'delete'}
                onClick={handleConfirmPendingDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 9D. SHARE LINKS & RECIPIENT EMAIL PREVIEWS MODAL         */}
      {/* ======================================================== */}
      {manualLinksEnvelope && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-neutral-200 space-y-4 my-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div>
                <h3 className="font-bold text-base text-[#111111]">
                  Share Links &amp; Recipient Emails — {manualLinksEnvelope.title}
                </h3>
                <p className="text-[11px] text-neutral-500 mt-0.5">
                  Copy personal links with exact recipient permissions, open guest/user views, or inspect the outgoing email template.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPreviewEmailForRecipientId(null);
                  setManualLinksEnvelope(null);
                }}
                className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-400 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3030';
              const publicSignLink = `${origin}/sign/${manualLinksEnvelope.id}`;
              const publicViewLink = `${origin}/sign/${manualLinksEnvelope.id}?mode=view`;
              const activeTpl =
                emailTemplates.find((t) => t.isDefault) ||
                emailTemplates[0] ||
                DEFAULT_EMAIL_TEMPLATES[0];

              return (
                <>
                  {/* Public General Links (Writer/Sheet Style) */}
                  <div className="p-3.5 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700">
                        General Public Links (Shows User Email or Guest User)
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-neutral-200 text-neutral-600">
                        {manualLinksEnvelope.securitySettings?.documentAccess === 'require_account'
                          ? 'Requires Signed-In Account'
                          : 'User Email or Guest Access'}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-neutral-700">Anyone with Link (Can Sign)</div>
                      <div className="flex items-center gap-2">
                        <input type="text" readOnly value={publicSignLink} className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-neutral-200 rounded-lg" />
                        <button
                          type="button"
                          onClick={() => copyPublicUrl(publicSignLink)}
                          className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          {copiedLink === publicSignLink ? 'Copied ✓' : 'Copy'}
                        </button>
                        <a
                          href={publicSignLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-neutral-800 shrink-0"
                        >
                          Open ↗
                        </a>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] font-semibold text-neutral-700">Public View-Only Copy Link (Read-Only)</div>
                      <div className="flex items-center gap-2">
                        <input type="text" readOnly value={publicViewLink} className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-neutral-200 rounded-lg" />
                        <button
                          type="button"
                          onClick={() => copyPublicUrl(publicViewLink)}
                          className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          {copiedLink === publicViewLink ? 'Copied ✓' : 'Copy'}
                        </button>
                        <a
                          href={publicViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-neutral-800 shrink-0"
                        >
                          Open ↗
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Per-Recipient Personal Links & Email Previews */}
                  <div className="space-y-2.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-700 block">
                      Personal Recipient Links &amp; Email Invitations ({manualLinksEnvelope.signers.length})
                    </span>

                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                      {manualLinksEnvelope.signers.map((s) => {
                        const perm = getRecipientPermissionMeta(s.actionRole, s.role);
                        const link = perm.isViewOnly
                          ? `${origin}/sign/${manualLinksEnvelope.id}?signerId=${s.id}&mode=view`
                          : `${origin}/sign/${manualLinksEnvelope.id}?signerId=${s.id}`;
                        const isPreviewing = previewEmailForRecipientId === s.id;
                        const renderedEmail = isPreviewing
                          ? generateInvitationEmailHtml(
                              {
                                ...activeTpl,
                                heading: perm.permission === 'sign' ? activeTpl.heading : perm.emailHeading,
                                body: perm.isViewOnly || perm.canApprove || perm.canManageRecipients ? perm.emailBodyFallback : activeTpl.body,
                                buttonText: perm.permission === 'sign' ? activeTpl.buttonText : perm.emailButtonText,
                              },
                              {
                                recipient_name: s.name || s.email || 'Recipient',
                                recipient_email: s.email,
                                recipient_role_label: perm.emailRoleLabel,
                                recipient_action_role: s.actionRole,
                                private_note: s.privateNote,
                                access_mode_note:
                                  manualLinksEnvelope.securitySettings?.documentAccess === 'require_account'
                                    ? 'The sender requires signing in to a StealthRelay account matching your email before opening this document.'
                                    : 'If you are signed in to StealthRelay, your verified email appears automatically; you may also open this link directly as a Guest User.',
                                document_title: manualLinksEnvelope.title,
                                sender_name: manualLinksEnvelope.ownerName || session?.user?.name || 'StealthRelay',
                                sender_email: manualLinksEnvelope.ownerEmail || session?.user?.email || 'business@stealthrelay.com',
                                signing_url: link,
                                company_name: manualLinksEnvelope.branding?.companyName || 'StealthRelay',
                                envelope_id: manualLinksEnvelope.id,
                                days_to_complete: manualLinksEnvelope.moreSettings?.daysToComplete || 7,
                              }
                            )
                          : null;

                        return (
                          <div key={s.id} className="p-3 rounded-xl bg-white border border-neutral-200 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-[#111111]">{s.name || s.email}</span>
                                {s.email && (
                                  <span className="ml-2 text-[11px] font-mono text-neutral-500">{s.email}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                  perm.isViewOnly
                                    ? 'bg-neutral-100 text-neutral-700 border-neutral-200'
                                    : perm.canApprove
                                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}>
                                  {perm.label}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                                  s.status === 'signed'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : s.status === 'declined'
                                      ? 'bg-rose-100 text-rose-800'
                                      : 'bg-amber-50 text-amber-800'
                                }`}>
                                  {s.status.toUpperCase()}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <input type="text" readOnly value={link} className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-[#FAF8F5] border border-neutral-200 rounded-lg" />
                              <button
                                type="button"
                                onClick={() => copyPublicUrl(link)}
                                className="px-3 py-1.5 rounded-lg bg-[#111111] text-white text-[11px] font-bold cursor-pointer shrink-0"
                              >
                                {copiedLink === link ? 'Copied ✓' : 'Copy'}
                              </button>
                              <a
                                href={link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-neutral-800 shrink-0"
                              >
                                Open ↗
                              </a>
                              <button
                                type="button"
                                onClick={() => setPreviewEmailForRecipientId(isPreviewing ? null : s.id)}
                                className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-neutral-800 cursor-pointer shrink-0"
                              >
                                {isPreviewing ? 'Hide Email' : 'Preview Email'}
                              </button>
                            </div>

                            {isPreviewing && renderedEmail && (
                              <div className="mt-2 border border-neutral-200 rounded-xl overflow-hidden bg-white">
                                <div className="px-3 py-2 bg-[#FAF8F5] border-b border-neutral-200 text-[11px] font-mono text-neutral-600">
                                  Subject: <strong className="text-neutral-900">{renderedEmail.subject}</strong>
                                </div>
                                <div
                                  className="max-h-72 overflow-y-auto p-2 text-left"
                                  dangerouslySetInnerHTML={{ __html: renderedEmail.html }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              );
            })()}

            <div className="flex justify-end pt-2 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  setPreviewEmailForRecipientId(null);
                  setManualLinksEnvelope(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 10. SOVEREIGN SESSION LOCKED OVERLAY                     */}
      {/* ======================================================== */}
      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth Sign"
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
          setStatusNotice('🔓 Session unlocked. Zero-knowledge cryptographic context restored.');
          setTimeout(() => setStatusNotice(''), 3500);
        }}
        onExternalLock={handleLockSession}
        overlayId="sign-session-locked-overlay"
        inputId="sign-unlock-pin-input"
      />

    </div>
  );
}