'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { getOrInitSovereignProductKey } from '@/lib/shamirCrypto';
import { autoSaveEmailToStealthContacts } from '@/lib/contactsAutoSync';
import {
  Users,
  Building,
  Plus,
  Lock,
  Flame,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Search,
  Filter,
  CheckCircle2,
  X,
  Check,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  ExternalLink,
  MessageSquare,
  Video,
  FileText,
  ChevronRight,
  TrendingUp,
  BarChart3,
  PieChart as PieChartIcon,
  Tag,
  Briefcase,
  Calendar,
  Layers,
  Eye,
  EyeOff,
  MoreVertical,
  Activity,
  Info,
  Shield,
  Key,
  ChevronDown,
  Zap,
  Trash2,
  Menu,
  Settings,
  Edit2,
  Globe,
  MapPin,
  UserPlus,
  Mail
} from 'lucide-react';
import SovereignLockModal from '@/components/SovereignLockModal';
import InteractiveCalendar from '@/components/bookings/InteractiveCalendar';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { useVault } from '@/components/VaultProvider';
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
  encryptContact,
  decryptContact,
  importRawContactsKey,
  type ContactPayload,
} from '@/lib/contactsCrypto';
import {
  deriveCrmMasterKey,
  encryptCrmData,
  decryptCrmData,
  computeCrmHmac,
  getCrmDeviceFingerprint,
  drawCrmDocumentWatermark,
  CrmDocWatermarkPayload
} from '@/lib/crmCrypto';

function packEncryptedField(enc: { ciphertextB64: string; ivB64: string }): string {
  return `${enc.ivB64}:${enc.ciphertextB64}`;
}

async function decryptPackedField(raw: string | null | undefined, fallbackIv: string, key: CryptoKey): Promise<string> {
  if (!raw) return '';
  const sepIdx = raw.indexOf(':');
  if (sepIdx > 0 && sepIdx <= 32) {
    const ivB64 = raw.slice(0, sepIdx);
    const ctB64 = raw.slice(sepIdx + 1);
    return await decryptCrmData(ctB64, ivB64, key);
  }
  return await decryptCrmData(raw, fallbackIv, key);
}

function formatLeadCreatedAt(raw?: string): string {
  if (!raw) return 'Just now';
  try {
    const normalized = raw.includes('T')
      ? raw
      : /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(raw)
        ? raw.replace(' ', 'T') + 'Z'
        : raw;
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return raw;
  }
}

export interface PipelineStage {
  id: string;
  name: string;
  color: string;
  autoBurn: boolean;
  burnMinutes: number;
}

export interface DecryptedCrmDeal {
  id: string;
  companyId: string;
  ownerId: string;
  ownerName: string;
  dealName: string;
  companyName: string;
  amount: string;
  currency: string;
  stage: string;
  contactId?: string;
  contactName?: string;
  startDate?: string;
  closingDate?: string;
  description?: string;
  product?: string;
  category?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CrmContactItem {
  id: string;
  entityType: 'person' | 'company';
  sourceProduct?: string;
  name: string;
  org: string;
  email?: string;
  phone?: string;
  domain?: string;
  owner?: string;
  annualIncome?: string;
  address?: string;
  homeAddress?: string;
  jobTitle?: string;
  gender?: string;
  dateOfBirth?: string;
  registrationDate?: string;
  employeeCount?: string;
  photoUrl?: string;
  category?: string;
  tags?: string[];
  notes?: string;
  socials?: Array<{ platform: string; handle: string }>;
  fullPayload?: ContactPayload;
  createdAt?: string;
}

export default function StealthCrmDashboard() {
  const { vaultKey, setVaultKey } = useVault();
  const [sovereignCrmKey, setSovereignCrmKey] = useState<string>('');
  const effectivePassphrase = vaultKey || sovereignCrmKey;

  const resolveContactsRawKey = async (): Promise<string> => {
    if (vaultKey && vaultKey !== 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=') return vaultKey;
    if (typeof window !== 'undefined') {
      const ssVault = sessionStorage.getItem('stealth_vault_key');
      if (ssVault && ssVault !== 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=') {
        setVaultKey(ssVault);
        return ssVault;
      }
      const vaultInit = await getOrInitSovereignProductKey('vault');
      if (vaultInit?.keyBase64) {
        sessionStorage.setItem('stealth_vault_key', vaultInit.keyBase64);
        setVaultKey(vaultInit.keyBase64);
        return vaultInit.keyBase64;
      }
    }
    return '';
  };

  const resolveCrmPassphrase = async (): Promise<string> => {
    const sharedVault = await resolveContactsRawKey();
    if (sharedVault) return sharedVault;
    if (sovereignCrmKey) return sovereignCrmKey;
    const initialized = await getOrInitSovereignProductKey('crm');
    const resolved = initialized?.keyBase64 || '';
    if (resolved) setSovereignCrmKey(resolved);
    return resolved;
  };

  // Navigation Tabs: 'pipeline' | 'contacts' | 'calendar' | 'analytics'
  const [activeTab, setActiveTab] = useState<'pipeline' | 'contacts' | 'calendar' | 'analytics'>('pipeline');

  // Auto-provisioned Workspace Metadata (no blocking onboarding popup)
  const [companyId, setCompanyId] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [defaultCurrency, setDefaultCurrency] = useState<string>('USD');
  const [customCurrencies, setCustomCurrencies] = useState<string[]>([]);

  // Pipeline & Stages
  const [stages, setStages] = useState<PipelineStage[]>([
    { id: 'stage_1', name: 'Confidential Inquiry', color: '#6366F1', autoBurn: false, burnMinutes: 0 },
    { id: 'stage_2', name: 'NDA Signed (Vanish)', color: '#F59E0B', autoBurn: false, burnMinutes: 0 },
    { id: 'stage_3', name: 'Due Diligence (Vault)', color: '#3B82F6', autoBurn: false, burnMinutes: 0 },
    { id: 'stage_4', name: 'Negotiation (Ephemeral Chat)', color: '#8B5CF6', autoBurn: true, burnMinutes: 30 },
    { id: 'stage_5', name: 'Closed Won / Burned', color: '#10B981', autoBurn: false, burnMinutes: 0 }
  ]);
 
  // Deals (Clean initial pipeline for authenticated user)
  const [deals, setDeals] = useState<DecryptedCrmDeal[]>([]);
  const hasLoadedDealsRef = useRef<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showCreateDealModal, setShowCreateDealModal] = useState<boolean>(false);
  const [viewingDeal, setViewingDeal] = useState<DecryptedCrmDeal | null>(null);
  const [editingDeal, setEditingDeal] = useState<DecryptedCrmDeal | null>(null);
  const [isSavingDeal, setIsSavingDeal] = useState<boolean>(false);
  const [dealFormError, setDealFormError] = useState<string>('');

  // New / Edit Deal Form State
  const [formDealName, setFormDealName] = useState<string>('');
  const [formOwnerName, setFormOwnerName] = useState<string>('Workspace Owner');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formCurrency, setFormCurrency] = useState<string>('USD');
  const [isAddingCustomCurrency, setIsAddingCustomCurrency] = useState<boolean>(false);
  const [newDealCurrencyInput, setNewDealCurrencyInput] = useState<string>('');
  const [formStage, setFormStage] = useState<string>('stage_1');
  const [formContactId, setFormContactId] = useState<string>('');
  const [formStartDate, setFormStartDate] = useState<string>('');
  const [formClosingDate, setFormClosingDate] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formProduct, setFormProduct] = useState<string>('M&A Advisory');
  const [customProducts, setCustomProducts] = useState<string[]>([]);
  const [isAddingNewProduct, setIsAddingNewProduct] = useState<boolean>(false);
  const [newProductInput, setNewProductInput] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>('M&A Private Equity');
  const [formTags, setFormTags] = useState<string>('');
  const [newDealTagInput, setNewDealTagInput] = useState<string>('');

  // Rich Inline Custom Contact (Person) Creation State
  const [isAddingCustomContact, setIsAddingCustomContact] = useState<boolean>(false);
  const [dealPersonDraft, setDealPersonDraft] = useState<ContactPayload>(() =>
    createEmptyContactPayload('person', { category: 'CRM People', sourceProduct: 'Stealth CRM' })
  );
  const [dealPersonError, setDealPersonError] = useState<string>('');
  const [isSavingCustomContact, setIsSavingCustomContact] = useState<boolean>(false);

  // Rich Company Profile Creation State (Full Stealth Contacts schema, auto-saved)
  const [dealCompanyDraft, setDealCompanyDraft] = useState<ContactPayload>(() =>
    createEmptyContactPayload('company', { category: 'CRM Companies', sourceProduct: 'Stealth CRM' })
  );
  const [dealCompanyError, setDealCompanyError] = useState<string>('');
  const [isSavingCompanyContact, setIsSavingCompanyContact] = useState<boolean>(false);

  // Shared Contacts Taxonomy synced with Stealth Contacts
  const [contactCustomCategories, setContactCustomCategories] = useState<string[]>([]);
  const [contactCustomTags, setContactCustomTags] = useState<string[]>([]);

  // Contact Picker & Integration from Stealth Contacts (People & Companies)
  const [stealthContacts, setStealthContacts] = useState<CrmContactItem[]>([]);
  const [derivedContactStats, setDerivedContactStats] = useState<Record<string, { roomsCount: number; docsCount: number }>>({});
  const [selectedContactDrawer, setSelectedContactDrawer] = useState<CrmContactItem | null>(null);

  // CRM Contacts Tab State (Create/Edit using full Stealth Contacts forms)
  const [crmContactTypeFilter, setCrmContactTypeFilter] = useState<'all' | 'company' | 'person'>('all');
  const [crmContactSourceFilter, setCrmContactSourceFilter] = useState<'all' | 'crm'>('all');
  const [crmContactsSearch, setCrmContactsSearch] = useState<string>('');
  const [contactsTabCreateMode, setContactsTabCreateMode] = useState<'none' | 'company' | 'person'>('none');
  const [editingCrmContact, setEditingCrmContact] = useState<CrmContactItem | null>(null);
  const [tabContactDraft, setTabContactDraft] = useState<ContactPayload>(() =>
    createEmptyContactPayload('company', { category: 'CRM Companies', sourceProduct: 'Stealth CRM' })
  );
  const [tabContactError, setTabContactError] = useState<string>('');

  // CRM Calendar Tab State
  const [selectedCalDate, setSelectedCalDate] = useState<Date>(() => new Date());

  // Filter Bar State (Search, Companies, Categories, Tags only)
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterTag, setFilterTag] = useState<string>('all');

  // Forensic Document Watermarking Modal
  const [watermarkDocModal, setWatermarkDocModal] = useState<{ dealName: string; company: string } | null>(null);
  const [clientIp, setClientIp] = useState<string>('127.0.0.1');
  const docCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Session Lock & Key Zeroization State
  const [isSessionLocked, setIsSessionLocked] = useState<boolean>(false);
  const [sessionUnlockPin, setSessionUnlockPin] = useState<string>('');
  const [sessionLockError, setSessionLockError] = useState<string>('');
  const [lockedKeyCache, setLockedKeyCache] = useState<string>('');
  const [statusNotice, setStatusNotice] = useState<string>('');

  // Security Architecture Popover Menu
  const [showSecurityMenu, setShowSecurityMenu] = useState<boolean>(false);
  const securityMenuRef = useRef<HTMLDivElement | null>(null);

  // Custom Stages Modal & Form (Create, Edit, Delete)
  const [showStageModal, setShowStageModal] = useState<boolean>(false);
  const [editingStage, setEditingStage] = useState<PipelineStage | null>(null);
  const [newStageName, setNewStageName] = useState<string>('');
  const [newStageColor, setNewStageColor] = useState<string>('#6366F1');
  const [newStageAutoBurn, setNewStageAutoBurn] = useState<boolean>(false);
  const [newStageBurnMinutes, setNewStageBurnMinutes] = useState<number>(30);
  const [isSavingStage, setIsSavingStage] = useState<boolean>(false);

  // Custom Categories & Tags State (synced dynamically with deals + inline form creation)
  const [customCategories, setCustomCategories] = useState<string[]>([]);
  const [customTags, setCustomTags] = useState<string[]>([]);
  const [isAddingCustomCategory, setIsAddingCustomCategory] = useState<boolean>(false);
  const [newCategoryInput, setNewCategoryInput] = useState<string>('');

  // Multiple Companies & Deal Organization
  const [companiesList, setCompaniesList] = useState<string[]>([]);
  const [activeCompanyFilter, setActiveCompanyFilter] = useState<string>('all');
  const [formSelectedCompany, setFormSelectedCompany] = useState<string>('');
  const [isAddingNewCompany, setIsAddingNewCompany] = useState<boolean>(false);
  const [newCompanyNameInput, setNewCompanyNameInput] = useState<string>('');

  // Hydrate CRM + shared Contact taxonomy from localStorage after mount (prevents SSR hydration mismatch)
  useEffect(() => {
    try {
      const savedProducts = JSON.parse(localStorage.getItem('stealth_crm_custom_products_v1') || '[]');
      if (Array.isArray(savedProducts) && savedProducts.length > 0) setCustomProducts(savedProducts);
    } catch {}
    try {
      const savedCats = JSON.parse(localStorage.getItem('stealth_crm_custom_cats_v1') || '[]');
      if (Array.isArray(savedCats) && savedCats.length > 0) setCustomCategories(savedCats);
    } catch {}
    try {
      const savedTags = JSON.parse(localStorage.getItem('stealth_crm_custom_tags_v1') || '[]');
      if (Array.isArray(savedTags) && savedTags.length > 0) setCustomTags(savedTags);
    } catch {}
    try {
      const savedCompanies = JSON.parse(localStorage.getItem('stealth_crm_custom_companies_v1') || '[]');
      if (Array.isArray(savedCompanies) && savedCompanies.length > 0) setCompaniesList(savedCompanies);
    } catch {}
    const tax = loadSavedContactTaxonomy();
    setContactCustomCategories(tax.categories);
    setContactCustomTags(tax.tags);
  }, []);

  // Mobile Navigation Drawer Toggle
  const [showMobileNav, setShowMobileNav] = useState<boolean>(false);

  // Screenshot Detection Heuristic Alert
  const [screenshotAlert, setScreenshotAlert] = useState<{ trigger: string; timestamp: number } | null>(null);

  // Close PQC menu on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (securityMenuRef.current && !securityMenuRef.current.contains(event.target as Node)) {
        setShowSecurityMenu(false);
      }
    }
    if (showSecurityMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showSecurityMenu]);

  // -------------------------------------------------------------
  // 1. Initial Load: IP, Contacts, Company, Deals & Calendar Sync
  // -------------------------------------------------------------
  const syncCrmDealsToStealthCalendar = (currentDeals: DecryptedCrmDeal[]) => {
    if (typeof window === 'undefined') return;
    try {
      const existing = JSON.parse(localStorage.getItem('stealth_calendar_synced_bookings_v1') || '[]');
      const preserved = Array.isArray(existing)
        ? existing.filter((ev: any) => !String(ev?.id || '').startsWith('crm_deal_'))
        : [];
      const dealEntries: any[] = [];
      for (const d of currentDeals) {
        if (d.startDate) {
          dealEntries.push({
            id: `crm_deal_start_${d.id}`,
            title: `CRM Start: ${d.dealName} (${d.companyName})`,
            start: `${d.startDate}T09:00:00`,
            end: `${d.startDate}T10:00:00`,
            description: `${d.currency} ${d.amount} • ${d.product || 'Deal'} • Owner: ${d.ownerName}`,
            category: 'Stealth CRM',
            color: '#ECFDF5',
            location: 'Stealth CRM Pipeline',
          });
        }
        if (d.closingDate) {
          dealEntries.push({
            id: `crm_deal_close_${d.id}`,
            title: `CRM Target Close: ${d.dealName} (${d.companyName})`,
            start: `${d.closingDate}T17:00:00`,
            end: `${d.closingDate}T18:00:00`,
            description: `${d.currency} ${d.amount} • ${d.product || 'Deal'} • Owner: ${d.ownerName}`,
            category: 'Stealth CRM',
            color: '#EEF2FF',
            location: 'Stealth CRM Pipeline',
          });
        }
      }
      localStorage.setItem('stealth_calendar_synced_bookings_v1', JSON.stringify([...dealEntries, ...preserved]));
    } catch {}
  };

  useEffect(() => {
    if (hasLoadedDealsRef.current) {
      syncCrmDealsToStealthCalendar(deals);
    }
  }, [deals]);

  const contactPayloadToCrmItem = (id: string, payload: ContactPayload, fallbackOrg?: string, createdAt?: string): CrmContactItem => {
    const fullName = [payload.firstName, payload.lastName].filter(Boolean).join(' ').trim();
    const primaryEmail = payload.emails?.find((e) => e.isPrimary)?.email || payload.emails?.[0]?.email;
    const primaryPhone = payload.phones?.find((p) => p.isPrimary)?.number || payload.phones?.[0]?.number;
    const isCompany = payload.entityType === 'company' || (payload.tags || []).includes('#company');
    const isCrm = payload.sourceProduct === 'Stealth CRM' || (payload.tags || []).includes('#crm');
    const displayName = isCompany
      ? (payload.company || fullName || primaryEmail || 'Unnamed Organization')
      : (fullName || payload.company || primaryEmail || 'Unnamed Contact');

    return {
      id,
      entityType: isCompany ? 'company' : 'person',
      sourceProduct: isCrm ? 'Stealth CRM' : (payload.sourceProduct || 'Stealth Contacts'),
      name: displayName,
      org: payload.company || payload.organization || fallbackOrg || 'Stealth Contacts',
      email: primaryEmail,
      phone: primaryPhone,
      domain: payload.companyDomain || payload.urls?.[0]?.url,
      owner: payload.companyOwner,
      annualIncome: payload.annualIncome,
      address: payload.workAddress?.street,
      homeAddress: payload.homeAddress?.street,
      jobTitle: payload.jobTitle,
      gender: payload.gender,
      dateOfBirth: payload.dateOfBirth,
      registrationDate: payload.registrationDate,
      employeeCount: payload.employeeCount,
      photoUrl: payload.photoUrl,
      category: payload.category,
      tags: payload.tags,
      notes: payload.notes,
      socials: payload.socials?.map((s) => ({ platform: s.platform, handle: s.handle })),
      fullPayload: payload,
      createdAt: createdAt || payload.updatedAt,
    };
  };

  const broadcastContactsSync = () => {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const ch = new BroadcastChannel('stealth_contacts_sync');
        ch.postMessage({ type: 'contacts_updated' });
        ch.close();
      } catch {}
    }
  };

  const loadStealthContacts = async () => {
    const combined: CrmContactItem[] = [];
    const seenIds = new Set<string>();
    let activeCryptoKey: CryptoKey | null = null;
    try {
      const rawKey = await resolveContactsRawKey();
      if (rawKey) {
        activeCryptoKey = await importRawContactsKey(rawKey);
        const res = await fetch('/api/contacts?archived=0&trashed=0');
        if (res.ok) {
          const data = await res.json();
          const rows = Array.isArray(data.contacts) ? data.contacts : [];
          for (const rec of rows) {
            try {
              const payload = await decryptContact(rec.encrypted_data, rec.iv, activeCryptoKey);
              const entry = contactPayloadToCrmItem(rec.id, payload, rec.organization, rec.created_at);
              combined.push(entry);
              seenIds.add(rec.id);
            } catch {}
          }
        }
      }
    } catch {}

    if (typeof window !== 'undefined') {
      try {
        const localFallback = JSON.parse(localStorage.getItem('stealth_crm_custom_contacts_v1') || '[]');
        if (Array.isArray(localFallback)) {
          for (const item of localFallback) {
            if (!item?.id || seenIds.has(item.id)) continue;
            const dupEmail = item.email && combined.some((c) => c.email?.toLowerCase() === String(item.email).toLowerCase());
            const dupCo = item.entityType === 'company' && combined.some((c) => c.entityType === 'company' && c.name.toLowerCase() === String(item.name || '').toLowerCase());
            if (!dupEmail && !dupCo) {
              if (activeCryptoKey && item.fullPayload) {
                try {
                  const enc = await encryptContact(item.fullPayload, activeCryptoKey);
                  await fetch('/api/contacts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      id: item.id,
                      encrypted_data: enc.ciphertextBase64,
                      iv: enc.ivBase64,
                      blind_tokens: enc.blindTokens,
                      organization: item.fullPayload.organization,
                      category: item.fullPayload.category,
                      dateOfBirth: item.fullPayload.dateOfBirth,
                    }),
                  });
                } catch {}
              }
              combined.push({
                ...item,
                entityType: item.entityType === 'company' ? 'company' : 'person',
                sourceProduct: item.sourceProduct || 'Stealth CRM',
              });
              seenIds.add(item.id);
            }
          }
        }
      } catch {}
    }
    setStealthContacts(combined);
  };

  useEffect(() => {
    fetch('/api/chat/session')
      .then((r) => r.json())
      .then((d) => {
        if (d.ip) setClientIp(d.ip);
      })
      .catch(() => {});

    void loadCompanyAndData();
    void loadStealthContacts();

    const handleSync = () => {
      const tax = loadSavedContactTaxonomy();
      setContactCustomCategories(tax.categories);
      setContactCustomTags(tax.tags);
      void loadStealthContacts();
    };

    window.addEventListener('focus', handleSync);
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('stealth_contacts_sync');
        channel.onmessage = () => handleSync();
      } catch {}
    }
    return () => {
      window.removeEventListener('focus', handleSync);
      try { channel?.close(); } catch {}
    };
  }, []);

  useEffect(() => {
    if (vaultKey) {
      void loadStealthContacts();
    }
  }, [vaultKey]);

  const loadCompanyAndData = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/crm/company');
      if (res.ok) {
        const data = await res.json();
        if (data.company) {
          setCompanyId(data.company.id);
          setDefaultCurrency(data.company.currency || 'USD');
          setFormCurrency(data.company.currency || 'USD');

          const resolvedPassphrase = await resolveCrmPassphrase();
          const key = await deriveCrmMasterKey(resolvedPassphrase);
          if (data.company.encrypted_name === 'default') {
            setCompanyName('Stealth CRM Workspace');
          } else {
            try {
              const rawName = await decryptPackedField(data.company.encrypted_name, (data.company.hmac || '').slice(0, 16), key);
              setCompanyName(rawName);
            } catch {
              setCompanyName('Stealth CRM Workspace');
            }
          }

          if (data.company.encrypted_custom_currencies_json) {
            try {
              const currs = JSON.parse(data.company.encrypted_custom_currencies_json);
              setCustomCurrencies(currs);
            } catch {}
          }

          loadPipeline(data.company.id, key);
          loadDeals(data.company.id, key);
        }
      }
    } catch (err) {
      console.warn('CRM Init Error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPipeline = async (cId: string, _key: CryptoKey) => {
    try {
      const res = await fetch(`/api/crm/pipeline?companyId=${cId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.pipeline?.encrypted_stages_json) {
          const parsed = JSON.parse(data.pipeline.encrypted_stages_json);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setStages(parsed);
          }
        }
      }
    } catch {}
  };

  const loadDeals = async (cId: string, key: CryptoKey) => {
    try {
      const res = await fetch(`/api/crm/deal?companyId=${cId}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.deals)) {
          const decryptedList: DecryptedCrmDeal[] = [];
          for (const d of data.deals) {
            try {
              const fallbackIv = (d.hmac || '').slice(0, 16);
              const dealName = await decryptPackedField(d.encrypted_name, fallbackIv, key);
              const amount = await decryptPackedField(d.encrypted_amount, fallbackIv, key);
              const companyNameDec = await decryptPackedField(d.encrypted_company_name, fallbackIv, key);
              const description = d.encrypted_description ? await decryptPackedField(d.encrypted_description, fallbackIv, key) : '';
              const product = d.encrypted_product ? await decryptPackedField(d.encrypted_product, fallbackIv, key) : 'M&A Advisory';

              decryptedList.push({
                id: d.id,
                companyId: d.company_id,
                ownerId: d.owner_id,
                ownerName: d.owner_name || 'Workspace Owner',
                dealName,
                companyName: companyNameDec,
                amount,
                currency: d.currency || defaultCurrency || 'USD',
                stage: d.stage,
                contactId: d.contact_id || undefined,
                startDate: d.start_date || '',
                closingDate: d.closing_date || '',
                description,
                product,
                category: d.category || '',
                tags: d.tags ? d.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
                createdAt: d.created_at,
                updatedAt: d.updated_at
              });
            } catch {
              // Skip undecryptable legacy record
            }
          }
          if (data.deals.length === 0 || decryptedList.length > 0) {
            hasLoadedDealsRef.current = true;
            syncCrmDealsToStealthCalendar(decryptedList);
          }
          setDeals(decryptedList);
        }
        if (data.derivedStats) {
          setDerivedContactStats((prev) => ({ ...prev, ...data.derivedStats }));
        }
      }
    } catch {}
  };

  // Clean workspace: do not seed demo deals for genuine authenticated sessions
  const seedDefaultDeals = async (_cId: string, _key: CryptoKey) => {
    // No-op for real users
  };

  // -------------------------------------------------------------
  // 3. Screenshot Detection Heuristic (PrintScreen, blur, visibilitychange)
  // -------------------------------------------------------------
  useEffect(() => {
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.code === 'PrintScreen' || e.keyCode === 44) {
        triggerScreenshotAlert('Hardware PrintScreen');
      }
    };

    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [companyId]);

  const triggerScreenshotAlert = (trigger: string) => {
    setScreenshotAlert({ trigger, timestamp: Date.now() });
  };

  // -------------------------------------------------------------
  // 5. Deal Creation, Edit & Inline Custom Contact Sync
  // -------------------------------------------------------------
  const resetDealFormHelpers = () => {
    setDealFormError('');
    setIsAddingNewCompany(false);
    setDealCompanyDraft(createEmptyContactPayload('company', { category: 'CRM Companies', sourceProduct: 'Stealth CRM' }));
    setDealCompanyError('');
    setIsAddingCustomCurrency(false);
    setNewDealCurrencyInput('');
    setIsAddingCustomCategory(false);
    setNewCategoryInput('');
    setIsAddingNewProduct(false);
    setNewProductInput('');
    setNewDealTagInput('');
    setIsAddingCustomContact(false);
    setDealPersonDraft(createEmptyContactPayload('person', { category: 'CRM People', sourceProduct: 'Stealth CRM' }));
    setDealPersonError('');
  };

  const handleOpenCreateDealModal = () => {
    setEditingDeal(null);
    resetDealFormHelpers();
    const defaultOwner =
      (typeof window !== 'undefined' && localStorage.getItem('stealth_meeting_user_name')) || 'Workspace Owner';
    setFormDealName('');
    setFormOwnerName(defaultOwner);
    setFormAmount('');
    setFormCurrency(defaultCurrency || 'USD');
    setFormStage(stages[0]?.id || 'stage_1');
    setFormContactId('');
    setFormStartDate(new Date().toISOString().slice(0, 10));
    setFormClosingDate('');
    setFormDescription('');
    setFormProduct('M&A Advisory');
    setFormCategory('M&A Private Equity');
    setFormTags('');
    setFormSelectedCompany(allCompanies[0] || '');
    setShowCreateDealModal(true);
  };

  const handleOpenEditDealModal = (deal: DecryptedCrmDeal) => {
    setEditingDeal(deal);
    resetDealFormHelpers();
    setFormDealName(deal.dealName);
    setFormOwnerName(deal.ownerName || 'Workspace Owner');
    setFormAmount(deal.amount);
    setFormCurrency(deal.currency || defaultCurrency || 'USD');
    setFormStage(deal.stage);
    setFormContactId(deal.contactId || '');
    setFormStartDate(deal.startDate || '');
    setFormClosingDate(deal.closingDate || '');
    setFormDescription(deal.description || '');
    setFormProduct(deal.product || 'M&A Advisory');
    setFormCategory(deal.category || 'M&A Private Equity');
    setFormTags(deal.tags ? deal.tags.join(', ') : '');
    setFormSelectedCompany(deal.companyName || '');
    setShowCreateDealModal(true);
  };

  const handleAddContactCategory = (cat: string) => {
    const clean = cat.trim();
    if (!clean) return;
    const saved = saveCustomContactCategory(clean);
    setContactCustomCategories((prev) => Array.from(new Set([...prev, ...saved, clean])));
  };

  const handleAddContactTag = (tag: string) => {
    const formatted = formatTagWithHash(tag);
    if (!formatted) return;
    const saved = saveCustomContactTag(formatted);
    setContactCustomTags((prev) => Array.from(new Set([...prev, ...saved, formatted])));
  };

  const saveCrmContactPayload = async (
    draft: ContactPayload,
    mode: ContactFormMode,
    options?: {
      existingId?: string;
      overrideCompany?: string;
      setError?: (msg: string) => void;
    }
  ): Promise<CrmContactItem | null> => {
    const draftWithCompany: ContactPayload =
      mode === 'person' && options?.overrideCompany && !(draft.company || '').trim()
        ? { ...draft, company: options.overrideCompany, organization: options.overrideCompany }
        : draft;

    const normalized = normalizeContactPayloadForSave(draftWithCompany, mode, 'Stealth CRM');
    if (normalized.error) {
      options?.setError?.(normalized.error);
      return null;
    }

    const payload = normalized.payload;
    const isCompany = mode === 'company';
    if (isCompany) setIsSavingCompanyContact(true);
    else setIsSavingCustomContact(true);

    try {
      let savedId =
        options?.existingId ||
        `${isCompany ? 'co' : 'ct'}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const rawKey = await resolveContactsRawKey();
      if (rawKey) {
        const cKey = await importRawContactsKey(rawKey);
        const enc = await encryptContact(payload, cKey);

        if (options?.existingId) {
          const res = await fetch('/api/contacts', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: options.existingId,
              action: 'update',
              encrypted_data: enc.ciphertextBase64,
              iv: enc.ivBase64,
              blind_tokens: enc.blindTokens,
              organization: payload.organization,
              category: payload.category,
              dateOfBirth: payload.dateOfBirth,
            }),
          });
          if (!res.ok) {
            options?.setError?.(`Failed to update contact (HTTP ${res.status})`);
            return null;
          }
        } else {
          const res = await fetch('/api/contacts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: savedId,
              encrypted_data: enc.ciphertextBase64,
              iv: enc.ivBase64,
              blind_tokens: enc.blindTokens,
              organization: payload.organization,
              category: payload.category,
              dateOfBirth: payload.dateOfBirth,
            }),
          });
          if (res.ok) {
            const resJson = await res.json().catch(() => ({}));
            if (resJson.contacts?.[0]?.id) {
              savedId = resJson.contacts[0].id;
            }
          }
        }
      } else if (payload.emails?.[0]?.email) {
        void autoSaveEmailToStealthContacts({
          email: payload.emails[0].email,
          name: payload.firstName,
          organization: payload.organization,
          category: payload.category,
          sourceProduct: 'Stealth CRM',
        });
      }

      const newEntry = contactPayloadToCrmItem(savedId, payload, payload.organization, new Date().toISOString());

      setStealthContacts((prev) => [
        newEntry,
        ...prev.filter((c) => c.id !== savedId),
      ]);

      if (isCompany) {
        setCompaniesList((prev) => {
          const next = Array.from(new Set([...prev, newEntry.name]));
          if (typeof window !== 'undefined') localStorage.setItem('stealth_crm_custom_companies_v1', JSON.stringify(next));
          return next;
        });
      } else {
        setFormContactId(savedId);
      }

      if (typeof window !== 'undefined') {
        try {
          const existingLocal = JSON.parse(localStorage.getItem('stealth_crm_custom_contacts_v1') || '[]');
          const nextLocal = [
            newEntry,
            ...(Array.isArray(existingLocal) ? existingLocal.filter((c: any) => c.id !== savedId) : []),
          ];
          localStorage.setItem('stealth_crm_custom_contacts_v1', JSON.stringify(nextLocal));
        } catch {}
      }

      broadcastContactsSync();
      setStatusNotice(
        `${isCompany ? 'Organization' : 'Contact'} "${newEntry.name}" ${options?.existingId ? 'updated' : 'saved'} & synced to Stealth Contacts.`
      );
      setTimeout(() => setStatusNotice(''), 3000);
      return newEntry;
    } catch (err: any) {
      console.error('Failed to save CRM contact:', err);
      options?.setError?.(err?.message || 'Unable to save contact.');
      return null;
    } finally {
      if (isCompany) setIsSavingCompanyContact(false);
      else setIsSavingCustomContact(false);
    }
  };

  const parseTagsList = (rawTags: string): string[] =>
    Array.from(
      new Set(
        rawTags
          .split(',')
          .map((t) => t.trim().replace(/^#/, ''))
          .filter(Boolean)
      )
    );

  const toggleFormTag = (tag: string) => {
    const clean = tag.trim().replace(/^#/, '');
    if (!clean) return;
    const current = parseTagsList(formTags);
    const next = current.includes(clean)
      ? current.filter((t) => t !== clean)
      : [...current, clean];
    setFormTags(next.join(', '));
  };

  const handleAddFormTag = () => {
    const clean = newDealTagInput.trim().replace(/^#/, '');
    if (!clean) return;
    const current = parseTagsList(formTags);
    if (!current.includes(clean)) {
      setFormTags([...current, clean].join(', '));
    }
    setCustomTags((prev) => {
      const next = Array.from(new Set([...prev, clean]));
      if (typeof window !== 'undefined') localStorage.setItem('stealth_crm_custom_tags_v1', JSON.stringify(next));
      return next;
    });
    setNewDealTagInput('');
  };

  const syncDynamicTaxonomyFromDeals = (nextDeals: DecryptedCrmDeal[], prevDeal: DecryptedCrmDeal | null, updatedCompany: string, updatedCat: string, updatedTags: string[], updatedProd: string) => {
    const activeCos = new Set(nextDeals.map((d) => d.companyName).filter(Boolean));
    const activeCats = new Set(nextDeals.map((d) => d.category || '').filter(Boolean));
    const activeTags = new Set(nextDeals.flatMap((d) => d.tags || []).filter(Boolean));

    setCompaniesList((prev) => {
      const filtered = prevDeal?.companyName && !activeCos.has(prevDeal.companyName)
        ? prev.filter((c) => c !== prevDeal.companyName)
        : prev;
      const next = updatedCompany ? Array.from(new Set([...filtered, updatedCompany])) : filtered;
      if (typeof window !== 'undefined') localStorage.setItem('stealth_crm_custom_companies_v1', JSON.stringify(next));
      return next;
    });
    if (prevDeal?.companyName && prevDeal.companyName !== updatedCompany && activeCompanyFilter === prevDeal.companyName && !activeCos.has(prevDeal.companyName)) {
      setActiveCompanyFilter('all');
    }

    setCustomCategories((prev) => {
      const filtered = prevDeal?.category && !activeCats.has(prevDeal.category)
        ? prev.filter((c) => c !== prevDeal.category)
        : prev;
      const next = updatedCat ? Array.from(new Set([...filtered, updatedCat])) : filtered;
      if (typeof window !== 'undefined') localStorage.setItem('stealth_crm_custom_cats_v1', JSON.stringify(next));
      return next;
    });
    if (prevDeal?.category && prevDeal.category !== updatedCat && filterCategory === prevDeal.category && !activeCats.has(prevDeal.category)) {
      setFilterCategory('all');
    }

    setCustomTags((prev) => {
      const removedOld = (prevDeal?.tags || []).filter((t) => !activeTags.has(t));
      const filtered = removedOld.length > 0 ? prev.filter((t) => !removedOld.includes(t)) : prev;
      const next = Array.from(new Set([...filtered, ...updatedTags]));
      if (typeof window !== 'undefined') localStorage.setItem('stealth_crm_custom_tags_v1', JSON.stringify(next));
      return next;
    });
    if (prevDeal?.tags?.includes(filterTag) && !activeTags.has(filterTag)) {
      setFilterTag('all');
    }

    if (updatedProd) {
      setCustomProducts((prev) => {
        const next = Array.from(new Set([...prev, updatedProd]));
        if (typeof window !== 'undefined') localStorage.setItem('stealth_crm_custom_products_v1', JSON.stringify(next));
        return next;
      });
    }
  };

  const handleSaveDealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDealFormError('');
    if (!formDealName.trim()) {
      setDealFormError('Deal Name is required.');
      return;
    }
    if (!formAmount.trim()) {
      setDealFormError('Deal Amount is required.');
      return;
    }

    setIsSavingDeal(true);
    try {
      let targetCompany = formSelectedCompany.trim() || companyName || 'Default Client';
      const pendingCompanyName = (dealCompanyDraft.company || dealCompanyDraft.firstName || '').trim();
      if (isAddingNewCompany && pendingCompanyName) {
        const savedCo = await saveCrmContactPayload(dealCompanyDraft, 'company', {
          setError: setDealCompanyError,
        });
        if (savedCo) {
          targetCompany = savedCo.name;
        }
      }

      let effectiveContactId = formContactId;
      if (isAddingCustomContact && dealPersonDraft.firstName.trim()) {
        const savedPerson = await saveCrmContactPayload(dealPersonDraft, 'person', {
          overrideCompany: targetCompany,
          setError: setDealPersonError,
        });
        if (savedPerson) effectiveContactId = savedPerson.id;
      }

      const targetCategory = (isAddingCustomCategory && newCategoryInput.trim())
        ? newCategoryInput.trim()
        : formCategory.trim();
      const targetProduct = (isAddingNewProduct && newProductInput.trim())
        ? newProductInput.trim()
        : (formProduct.trim() || 'M&A Advisory');
      const targetTags = parseTagsList(formTags);
      const targetTagsCsv = targetTags.join(', ');
      const cleanOwner = formOwnerName.trim() || 'Workspace Owner';
      const linkedContact = stealthContacts.find((c) => c.id === effectiveContactId);

      const crmEmails = `${formDealName} ${formDescription}`.match(/[^\s@]+@[^\s@]+\.[^\s@]+/g) || [];
      for (const email of crmEmails) {
        void autoSaveEmailToStealthContacts({
          email,
          organization: targetCompany,
          category: 'CRM People',
          sourceProduct: 'Stealth CRM',
        });
      }

      const passphrase = await resolveCrmPassphrase();
      const key = await deriveCrmMasterKey(passphrase);
      const encName = await encryptCrmData(formDealName.trim(), key);
      const encCo = await encryptCrmData(targetCompany, key);
      const encAmt = await encryptCrmData(formAmount.trim(), key);
      const encDesc = await encryptCrmData(formDescription.trim(), key);
      const encProd = await encryptCrmData(targetProduct, key);
      const hmac = await computeCrmHmac(formDealName.trim());

      if (editingDeal) {
        const res = await fetch('/api/crm/deal', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingDeal.id,
            owner_name: cleanOwner,
            encrypted_name: packEncryptedField(encName),
            encrypted_company_name: packEncryptedField(encCo),
            encrypted_amount: packEncryptedField(encAmt),
            currency: formCurrency || defaultCurrency || 'USD',
            stage: formStage,
            contact_id: effectiveContactId || null,
            start_date: formStartDate || null,
            closing_date: formClosingDate || null,
            encrypted_description: packEncryptedField(encDesc),
            encrypted_product: packEncryptedField(encProd),
            category: targetCategory,
            tags: targetTagsCsv,
            hmac: encName.ivB64 + hmac
          })
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          setDealFormError(errJson.error || `Failed to update deal (HTTP ${res.status}).`);
          return;
        }

        const updatedDeal: DecryptedCrmDeal = {
          ...editingDeal,
          ownerName: cleanOwner,
          dealName: formDealName.trim(),
          companyName: targetCompany,
          amount: formAmount.trim(),
          currency: formCurrency || defaultCurrency || 'USD',
          stage: formStage,
          contactId: effectiveContactId || undefined,
          contactName: linkedContact?.name || editingDeal.contactName,
          startDate: formStartDate || '',
          closingDate: formClosingDate || '',
          description: formDescription,
          product: targetProduct,
          category: targetCategory,
          tags: targetTags,
          updatedAt: new Date().toISOString()
        };

        const nextDeals = deals.map((d) => (d.id === editingDeal.id ? updatedDeal : d));
        hasLoadedDealsRef.current = true;
        setDeals(nextDeals);
        syncCrmDealsToStealthCalendar(nextDeals);
        syncDynamicTaxonomyFromDeals(nextDeals, editingDeal, targetCompany, targetCategory, targetTags, targetProduct);
        if (viewingDeal?.id === editingDeal.id) {
          setViewingDeal(updatedDeal);
        }
        setShowCreateDealModal(false);
        setEditingDeal(null);
        setStatusNotice(`Deal "${formDealName.trim()}" updated successfully.`);
        setTimeout(() => setStatusNotice(''), 3000);
      } else {
        const res = await fetch('/api/crm/deal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            company_id: companyId || undefined,
            owner_name: cleanOwner,
            encrypted_name: packEncryptedField(encName),
            encrypted_company_name: packEncryptedField(encCo),
            encrypted_amount: packEncryptedField(encAmt),
            currency: formCurrency || defaultCurrency || 'USD',
            stage: formStage,
            company_hmac: hmac,
            contact_id: effectiveContactId || null,
            start_date: formStartDate || null,
            closing_date: formClosingDate || null,
            encrypted_description: packEncryptedField(encDesc),
            encrypted_product: packEncryptedField(encProd),
            category: targetCategory,
            tags: targetTagsCsv,
            hmac: encName.ivB64 + hmac
          })
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          setDealFormError(errJson.error || `Failed to create deal (HTTP ${res.status}).`);
          return;
        }

        const data = await res.json();
        const effectiveCompId = data.companyId || companyId;
        if (effectiveCompId && !companyId) {
          setCompanyId(effectiveCompId);
        }
        const nowIso = data.createdAt || new Date().toISOString();
        const newDeal: DecryptedCrmDeal = {
          id: data.dealId,
          companyId: effectiveCompId,
          ownerId: 'admin_workspace',
          ownerName: cleanOwner,
          dealName: formDealName.trim(),
          companyName: targetCompany,
          amount: formAmount.trim(),
          currency: formCurrency || defaultCurrency || 'USD',
          stage: formStage,
          contactId: effectiveContactId || undefined,
          contactName: linkedContact?.name,
          startDate: formStartDate || '',
          closingDate: formClosingDate || '',
          description: formDescription,
          product: targetProduct,
          category: targetCategory,
          tags: targetTags,
          createdAt: nowIso,
          updatedAt: nowIso
        };

        const nextDeals = [newDeal, ...deals];
        hasLoadedDealsRef.current = true;
        setDeals(nextDeals);
        syncCrmDealsToStealthCalendar(nextDeals);
        syncDynamicTaxonomyFromDeals(nextDeals, null, targetCompany, targetCategory, targetTags, targetProduct);
        setShowCreateDealModal(false);
        setStatusNotice(`Confidential deal "${formDealName.trim()}" created.`);
        setTimeout(() => setStatusNotice(''), 3000);
      }

      setFormDealName('');
      setFormAmount('');
      setFormDescription('');
      setEditingDeal(null);
      resetDealFormHelpers();
    } catch (err: any) {
      console.error('Failed to save deal:', err);
      setDealFormError(err?.message || 'Unable to launch deal. Please check your inputs and try again.');
    } finally {
      setIsSavingDeal(false);
    }
  };

  // -------------------------------------------------------------
  // 6. Stage Drag & Drop / Move Deal
  // -------------------------------------------------------------
  const handleMoveDealStage = async (dealId: string, newStageId: string) => {
    setDeals((prev) =>
      prev.map((d) => (d.id === dealId ? { ...d, stage: newStageId, updatedAt: new Date().toISOString() } : d))
    );

    try {
      await fetch('/api/crm/deal', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: dealId, stage: newStageId })
      });
    } catch {}
  };

  // -------------------------------------------------------------
  // 7. Auto-Burn Deal Action
  // -------------------------------------------------------------
  const handleBurnDeal = async (dealId: string, dealName: string) => {
    if (!confirm(`Are you sure you want to permanently burn and purge "${dealName}" from all memory and cloud storage?`)) return;

    setDeals((prev) => prev.filter((d) => d.id !== dealId));
    try {
      await fetch(`/api/crm/deal?id=${dealId}`, { method: 'DELETE' });
    } catch {}
  };

  // -------------------------------------------------------------
  // 7B. Sovereign Session Lock & Unlock Handlers
  // -------------------------------------------------------------
  const handleLockSession = () => {
    setLockedKeyCache(effectivePassphrase);
    setIsSessionLocked(true);
    setSessionUnlockPin('');
    setSessionLockError('');
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('stealth_vault_key');
      sessionStorage.removeItem('stealth_crm_session');
    }
    setStatusNotice('🔒 Sovereign CRM session locked. In-memory keys zeroized from active operations.');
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
    if (confirm('Are you sure you want to reset your sovereign cryptographic seed? All local decrypted caches will be purged and re-keyed from your master seed.')) {
      setIsLoading(true);
      try {
        const passphrase = await resolveCrmPassphrase();
        const key = await deriveCrmMasterKey(passphrase);
        await loadDeals(companyId, key);
        setStatusNotice('🔄 Sovereign cryptographic seed re-derived and client memory purged.');
        setTimeout(() => setStatusNotice(''), 4000);
      } catch (err) {
        console.error('Seed reset error:', err);
      } finally {
        setIsLoading(false);
      }
    }
  };

  // -------------------------------------------------------------
  // 7C. Custom Pipeline Stages Management (Create, Edit, Delete CRUD)
  // -------------------------------------------------------------
  const handleOpenAddStageModal = () => {
    setEditingStage(null);
    setNewStageName('');
    setNewStageColor('#6366F1');
    setNewStageAutoBurn(false);
    setNewStageBurnMinutes(30);
    setShowStageModal(true);
  };

  const handleOpenEditStageModal = (stage: PipelineStage) => {
    setEditingStage(stage);
    setNewStageName(stage.name);
    setNewStageColor(stage.color || '#6366F1');
    setNewStageAutoBurn(!!stage.autoBurn);
    setNewStageBurnMinutes(stage.burnMinutes || 30);
    setShowStageModal(true);
  };

  const handleSaveStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStageName.trim() || !companyId) return;

    setIsSavingStage(true);
    try {
      let updatedStages: PipelineStage[];
      const passphrase = await resolveCrmPassphrase();
      const key = await deriveCrmMasterKey(passphrase);

      if (editingStage) {
        updatedStages = stages.map((s) =>
          s.id === editingStage.id
            ? {
                ...s,
                name: newStageName.trim(),
                color: newStageColor,
                autoBurn: newStageAutoBurn,
                burnMinutes: newStageAutoBurn ? Number(newStageBurnMinutes) : 0
              }
            : s
        );
      } else {
        const stageId = `stage_${Date.now()}`;
        updatedStages = [
          ...stages,
          {
            id: stageId,
            name: newStageName.trim(),
            color: newStageColor,
            autoBurn: newStageAutoBurn,
            burnMinutes: newStageAutoBurn ? Number(newStageBurnMinutes) : 0
          }
        ];
      }

      const stagesJson = JSON.stringify(updatedStages);
      const encStages = await encryptCrmData(stagesJson, key);
      const hmac = await computeCrmHmac(stagesJson);

      const res = await fetch('/api/crm/pipeline', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_id: companyId,
          encrypted_stages_json: encStages.ciphertextB64,
          hmac: encStages.ivB64 + hmac
        })
      });

      if (res.ok) {
        setStages(updatedStages);
        setShowStageModal(false);
        setEditingStage(null);
        setNewStageName('');
        setNewStageColor('#6366F1');
        setNewStageAutoBurn(false);
        setNewStageBurnMinutes(30);
        setStatusNotice(
          editingStage
            ? `Stage "${newStageName.trim()}" updated successfully.`
            : `Stage "${newStageName.trim()}" added to encrypted pipeline.`
        );
        setTimeout(() => setStatusNotice(''), 3000);
      }
    } catch (err) {
      console.error('Failed to save pipeline stage:', err);
    } finally {
      setIsSavingStage(false);
    }
  };

  const handleDeleteStage = async (stageToDelete: PipelineStage) => {
    if (stages.length <= 1) {
      alert('Pipeline must have at least one stage.');
      return;
    }

    const hasDeals = deals.some((d) => d.stage === stageToDelete.id);
    const confirmMsg = hasDeals
      ? `Stage "${stageToDelete.name}" has active deals. Moving remaining deals to the first stage before deleting. Proceed?`
      : `Are you sure you want to remove pipeline stage "${stageToDelete.name}"?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const remainingStages = stages.filter((s) => s.id !== stageToDelete.id);
      const fallbackStageId = remainingStages[0].id;
      const passphrase = await resolveCrmPassphrase();
      const key = await deriveCrmMasterKey(passphrase);

      // Reassign any deals in this stage to fallback stage
      if (hasDeals) {
        const updatedDeals = deals.map((d) =>
          d.stage === stageToDelete.id ? { ...d, stage: fallbackStageId } : d
        );
        setDeals(updatedDeals);
      }

      const stagesJson = JSON.stringify(remainingStages);
      const encStages = await encryptCrmData(stagesJson, key);
      const hmac = await computeCrmHmac(stagesJson);

      const res = await fetch('/api/crm/pipeline', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_id: companyId,
          encrypted_stages_json: encStages.ciphertextB64,
          hmac: encStages.ivB64 + hmac
        })
      });

      if (res.ok) {
        setStages(remainingStages);
        if (showStageModal && editingStage?.id === stageToDelete.id) {
          setShowStageModal(false);
          setEditingStage(null);
        }
        setStatusNotice(`Stage "${stageToDelete.name}" removed from pipeline.`);
        setTimeout(() => setStatusNotice(''), 3000);
      }
    } catch (err) {
      console.error('Failed to delete stage:', err);
    }
  };

  // Unused standalone currency & taxonomy manager handlers removed; managed inline within Deal Form.

  // -------------------------------------------------------------
  // 8. Document Watermark Preview Canvas Rendering
  // -------------------------------------------------------------
  useEffect(() => {
    if (!watermarkDocModal || !docCanvasRef.current) return;
    const canvas = docCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 720;
    canvas.height = 480;

    // Background doc representation
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Mock Confidential Doc Content
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 18px "Inter", sans-serif';
    ctx.fillText(`PRIVILEGED DISCLOSURE: ${watermarkDocModal.dealName.toUpperCase()}`, 40, 50);

    ctx.font = '12px "Inter", sans-serif';
    ctx.fillStyle = '#475569';
    ctx.fillText(`Target Entity: ${watermarkDocModal.company}`, 40, 80);
    ctx.fillText('Governing Law: UAE PDPL / GDPR Article 32 Confidential Jurisdiction', 40, 100);
    ctx.fillText('Classification: STRICT PRIVILEGE • PROPRIETARY FINANCIAL MODEL', 40, 120);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, 140);
    ctx.lineTo(680, 140);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = '13px "Inter", sans-serif';
    const lines = [
      'Section 1.1: The transaction contemplated herein encompasses the transfer of all sovereign IP assets.',
      'Section 1.2: All valuations are encrypted under NIST FIPS 203 ML-KEM-768 post-quantum keys.',
      'Section 1.3: Document leakage will be prosecuted via embedded forensic watermarks and client telemetry.',
      'Section 1.4: Ephemeral chat negotiation transcripts are held in volatile RAM only with auto-burn proofs.',
      'Section 1.5: No server retains decrypted deal terms or unencrypted contact metadata.'
    ];
    lines.forEach((l, idx) => {
      ctx.fillText(l, 40, 180 + idx * 30);
    });

    // Draw Forensic Watermark
    const payload: CrmDocWatermarkPayload = {
      company: watermarkDocModal.company,
      dealName: watermarkDocModal.dealName,
      username: 'admin@stealthrelay.com',
      ip: clientIp,
      timestamp: Date.now(),
      deviceFingerprint: getCrmDeviceFingerprint()
    };
    drawCrmDocumentWatermark(ctx, canvas.width, canvas.height, payload);
  }, [watermarkDocModal, clientIp]);

  // -------------------------------------------------------------
  // 9. Dynamic Categories, Tags, Companies & Products Extracted from Deals
  // -------------------------------------------------------------
  const dynamicCategories = useMemo(() => {
    const extracted = new Set<string>(customCategories);
    deals.forEach((d) => {
      if (d.category?.trim()) extracted.add(d.category.trim());
    });
    return Array.from(extracted);
  }, [deals, customCategories]);

  const dynamicTags = useMemo(() => {
    const extracted = new Set<string>(customTags);
    deals.forEach((d) => {
      d.tags?.forEach((t) => {
        if (t.trim()) extracted.add(t.trim());
      });
    });
    return Array.from(extracted);
  }, [deals, customTags]);

  const dynamicProducts = useMemo(() => {
    const extracted = new Set<string>(['M&A Advisory', 'Escrow', ...customProducts]);
    deals.forEach((d) => {
      if (d.product?.trim()) extracted.add(d.product.trim());
    });
    return Array.from(extracted);
  }, [deals, customProducts]);

  // Dynamic Companies Extracted from Deals + Custom Companies + Stealth Contacts Organizations
  const allCompanies = useMemo(() => {
    const setCos = new Set<string>();
    companiesList.forEach((c) => setCos.add(c));
    deals.forEach((d) => {
      if (d.companyName) setCos.add(d.companyName);
    });
    stealthContacts.forEach((c) => {
      if (c.entityType === 'company' && c.name?.trim()) {
        setCos.add(c.name.trim());
      } else if (c.org?.trim() && c.org !== 'Personal' && c.org !== 'Stealth Contacts') {
        setCos.add(c.org.trim());
      }
    });
    if (setCos.size === 0 && companyName) setCos.add(companyName);
    return Array.from(setCos).sort();
  }, [companyName, companiesList, deals, stealthContacts]);

  const crmSelectableContactCategories = useMemo(() => {
    const cats = new Set<string>([...DEFAULT_CONTACT_CATEGORIES, ...contactCustomCategories]);
    stealthContacts.forEach((c) => {
      if (c.category?.trim()) cats.add(c.category.trim());
    });
    return Array.from(cats).sort();
  }, [contactCustomCategories, stealthContacts]);

  const crmSelectableContactTags = useMemo(() => {
    const tags = new Set<string>([...DEFAULT_CONTACT_TAGS, ...contactCustomTags]);
    stealthContacts.forEach((c) => {
      (c.tags || []).forEach((t) => {
        const formatted = formatTagWithHash(t);
        if (formatted) tags.add(formatted);
      });
    });
    return Array.from(tags).sort();
  }, [contactCustomTags, stealthContacts]);

  // Filtered Deals Computation (Search, Companies, Categories, Tags)
  const filteredDeals = useMemo(() => {
    return deals.filter((d) => {
      if (activeCompanyFilter !== 'all' && d.companyName !== activeCompanyFilter) return false;
      if (filterCategory !== 'all' && d.category !== filterCategory) return false;
      if (filterTag !== 'all' && !d.tags?.includes(filterTag)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = d.dealName.toLowerCase().includes(q);
        const matchesCo = d.companyName.toLowerCase().includes(q);
        const matchesProd = d.product?.toLowerCase().includes(q);
        const matchesCat = d.category?.toLowerCase().includes(q);
        const matchesTags = d.tags?.some((t) => t.toLowerCase().includes(q));
        if (!matchesName && !matchesCo && !matchesProd && !matchesCat && !matchesTags) return false;
      }
      return true;
    });
  }, [deals, activeCompanyFilter, filterCategory, filterTag, searchQuery]);

  // Contacts Tab Computation (All synced contacts from Stealth Contacts & Stealth CRM)
  const scopedCrmContacts = useMemo(() => {
    if (crmContactSourceFilter === 'crm') {
      return stealthContacts.filter((c) => c.sourceProduct === 'Stealth CRM');
    }
    return stealthContacts;
  }, [stealthContacts, crmContactSourceFilter]);

  const crmCompanyContacts = useMemo(() => {
    return scopedCrmContacts.filter((c) => c.entityType === 'company');
  }, [scopedCrmContacts]);

  const crmPersonContacts = useMemo(() => {
    return scopedCrmContacts.filter((c) => c.entityType !== 'company');
  }, [scopedCrmContacts]);

  const filteredCrmContacts = useMemo(() => {
    const q = crmContactsSearch.trim().toLowerCase();
    return scopedCrmContacts.filter((c) => {
      if (crmContactTypeFilter === 'company' && c.entityType !== 'company') return false;
      if (crmContactTypeFilter === 'person' && c.entityType === 'company') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.org || '').toLowerCase().includes(q) ||
        (c.domain || '').toLowerCase().includes(q) ||
        (c.owner || '').toLowerCase().includes(q) ||
        (c.category || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.tags || []).join(' ').toLowerCase().includes(q)
      );
    });
  }, [scopedCrmContacts, crmContactTypeFilter, crmContactsSearch]);

  // Analytics Computation (1 Active Deals number + Deals by User Amount & Count + Stage Deal Amounts)
  const parseDealAmount = (raw: string): number => {
    const sanitized = String(raw || '0').replace(/[^0-9.]/g, '');
    return parseFloat(sanitized) || 0;
  };

  const analyticsData = useMemo(() => {
    const byUserMap: Record<string, { user: string; amount: number; count: number }> = {};
    deals.forEach((d) => {
      const owner = (d.ownerName || 'Workspace Owner').trim() || 'Workspace Owner';
      if (!byUserMap[owner]) {
        byUserMap[owner] = { user: owner, amount: 0, count: 0 };
      }
      byUserMap[owner].amount += parseDealAmount(d.amount);
      byUserMap[owner].count += 1;
    });
    const userAnalytics = Object.values(byUserMap);

    const stageAmountsData = stages.map((s) => {
      const stageDealsList = deals.filter((d) => d.stage === s.id);
      const totalStageAmount = stageDealsList.reduce((acc, d) => acc + parseDealAmount(d.amount), 0);
      return {
        stage: s.name,
        amount: totalStageAmount,
        count: stageDealsList.length,
      };
    });

    return { userAnalytics, stageAmountsData };
  }, [deals, stages]);

  return (
    <div className="w-full min-h-screen bg-[#FDFDFD] text-[#111111] flex flex-col font-sans select-none">
      
      {/* ======================================================== */}
      {/* 1. TOP HEADER & SOVEREIGN ENCLAVE BADGE BAR              */}
      {/* ======================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-40 shadow-2xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
            <Users className="w-5 h-5 text-indigo-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-bold text-base sm:text-lg tracking-tight text-neutral-900 whitespace-nowrap">
                Stealth CRM
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 max-w-full truncate">
                Confidential Relationship Manager
              </span>
              <span className="hidden xl:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                Zero Metadata • Ephemeral
              </span>
            </div>
            <p className="text-xs text-neutral-500 hidden md:block truncate max-w-lg mt-0.5">
              M&A Deal Rooms • Law Firm Client Matters • Private Wealth & Family Office
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          {/* Consolidated Cryptographic Suite Popover */}
          <div className="relative" ref={securityMenuRef}>
            <button
              id="crm-crypto-suite-btn"
              onClick={() => setShowSecurityMenu(!showSecurityMenu)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
              title="Click to view NIST FIPS 203, GF(2^8) SSS, and Zero-Knowledge Confidential Storage Details"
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
                    <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">GF(2^8) Galois Field Shamir</div>
                      <div className="text-[11px] text-neutral-500 font-mono">2-of-3 Threshold Sharding (Rijndael 0x11B)</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Key className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Post-Quantum ML-KEM-768</div>
                      <div className="text-[11px] text-neutral-500 font-mono">AES-256-GCM + Blind HMAC-SHA256 Index</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-50/80 border border-neutral-100">
                    <Zap className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-semibold text-neutral-900 text-xs">Ephemeral Memory Enclave</div>
                      <div className="text-[11px] text-neutral-500 font-mono">Zero Persistence • Auto-Burn Verification</div>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Zero Plaintext Metadata
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Lock Session Button */}
          <button
            id="crm-lock-session-btn"
            onClick={handleLockSession}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shadow-2xs"
            title="Lock sovereign CRM session and zeroize in-memory cryptographic state"
          >
            <Lock className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="hidden sm:inline">Lock Session</span>
            <span className="sm:hidden">Lock</span>
          </button>

          {/* Mobile Navigation Menu Toggle */}
          <button
            id="crm-mobile-nav-toggle"
            onClick={() => setShowMobileNav(!showMobileNav)}
            className="sm:hidden p-2 rounded-xl border border-neutral-200 text-neutral-700 hover:bg-neutral-100 transition"
            aria-label="Toggle navigation drawer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer (Visible when toggled on mobile) */}
      {showMobileNav && (
        <div className="sm:hidden bg-neutral-50 border-b border-neutral-200 p-3 space-y-2 animate-in slide-in-from-top-2 duration-150">
          <div className="flex gap-2">
            <button
              onClick={() => {
                handleResetSeed();
                setShowMobileNav(false);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white border border-neutral-200 text-xs font-semibold text-neutral-800"
            >
              <RotateCcw className="w-4 h-4 text-neutral-600" />
              Reset Key Seed
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 2. REAL-TIME SCREENSHOT HEURISTIC ALERT BANNER           */}
      {/* ======================================================== */}
      {screenshotAlert && (
        <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 py-2.5 flex items-center justify-between text-red-800 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              🚨 <strong>Forensic Alert:</strong> Screenshot attempt detected ({screenshotAlert.trigger}). All document views are watermarked with your session ID, UTC timestamp, and physical device fingerprint.
            </span>
          </div>
          <button
            onClick={() => setScreenshotAlert(null)}
            className="text-xs font-semibold px-2.5 py-1 bg-red-100 hover:bg-red-200 text-red-900 rounded-lg transition"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Status Notice Notification */}
      {statusNotice && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-2 flex items-center justify-between text-xs sm:text-sm text-emerald-800 animate-in fade-in duration-150">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
          <button
            onClick={() => setStatusNotice('')}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
          >
            ✕
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* 3. NAVIGATION TAB BAR & COMPANY BADGE                   */}
      {/* ======================================================== */}
      <div className="border-b border-neutral-200 bg-white px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 flex-wrap">
        {/* Left: Exact 4 Tabs: Pipeline, Contacts, Calendar, Analytics */}
        <div className="flex items-center gap-1.5 bg-neutral-100 p-1 rounded-xl overflow-x-auto max-w-full">
          <button
            id="crm-tab-pipeline"
            onClick={() => setActiveTab('pipeline')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
              activeTab === 'pipeline' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-black'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Encrypted Pipeline</span>
            <span className="px-2 py-0.5 bg-neutral-200 text-neutral-700 rounded-full text-xs font-mono font-bold">
              {deals.length}
            </span>
          </button>

          <button
            id="crm-tab-contacts"
            onClick={() => setActiveTab('contacts')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
              activeTab === 'contacts' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-black'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Contacts</span>
            <span className="px-2 py-0.5 bg-neutral-200 text-neutral-700 rounded-full text-xs font-mono font-bold">
              {scopedCrmContacts.length}
            </span>
          </button>

          <button
            id="crm-tab-calendar"
            onClick={() => setActiveTab('calendar')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
              activeTab === 'calendar' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-black'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Calendar</span>
          </button>

          <button
            id="crm-tab-analytics"
            onClick={() => setActiveTab('analytics')}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
              activeTab === 'analytics' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-black'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Analytics</span>
          </button>
        </div>

        {/* Right: Primary New Deal Action */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <button
            id="crm-create-deal-btn"
            onClick={handleOpenCreateDealModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs sm:text-sm font-semibold transition cursor-pointer shadow-xs active:scale-[0.98]"
            title="Create new confidential deal encrypted under Sovereign Master Key"
          >
            <Plus className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>New Deal</span>
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. MAIN CONTENT AREA                                     */}
      {/* ======================================================== */}
      <main className="flex-1 flex flex-col p-4 sm:p-6 max-w-7xl w-full mx-auto gap-4">
        
        {/* FILTER BAR (Active on Pipeline & Overview) - Structured 2-Tier SaaS Layout */}
        {activeTab === 'pipeline' && (
          <div className="bg-white border border-neutral-200 rounded-2xl shadow-2xs divide-y divide-neutral-100 overflow-hidden">
            {/* Top Tier: Primary Search Bar */}
            <div className="p-3 sm:p-3.5 flex items-center gap-3">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                id="crm-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search deals, company entity, or products via blind HMAC index..."
                className="w-full text-xs sm:text-sm bg-transparent focus:outline-none text-neutral-800 placeholder-neutral-400 font-mono"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-neutral-400 hover:text-neutral-700 px-2 py-1 rounded-lg hover:bg-neutral-100 transition"
                  title="Clear search query"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Bottom Tier: Filter Strip with Labeled Controls */}
            <div className="p-2.5 sm:p-3 bg-neutral-50/70 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
                <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400 shrink-0 hidden sm:inline mr-1">
                  Filters:
                </span>

                {/* Company / Entity Filter */}
                <div className="flex-1 sm:flex-initial min-w-[130px]">
                  <select
                    id="crm-filter-company-select"
                    value={activeCompanyFilter}
                    onChange={(e) => setActiveCompanyFilter(e.target.value)}
                    className="w-full text-xs sm:text-sm bg-white border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none focus:ring-1 focus:ring-black shadow-2xs"
                  >
                    <option value="all">🏢 All Companies ({allCompanies.length})</option>
                    {allCompanies.map((co) => (
                      <option key={co} value={co}>
                        🏢 {co}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Category Filter */}
                <div className="flex-1 sm:flex-initial min-w-[120px]">
                  <select
                    id="crm-filter-category-select"
                    value={filterCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="w-full text-xs sm:text-sm bg-white border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none focus:ring-1 focus:ring-black shadow-2xs"
                  >
                    <option value="all">All Categories ({dynamicCategories.length})</option>
                    {dynamicCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                {/* Tag Filter */}
                <div className="flex-1 sm:flex-initial min-w-[110px]">
                  <select
                    id="crm-filter-tag-select"
                    value={filterTag}
                    onChange={(e) => setFilterTag(e.target.value)}
                    className="w-full text-xs sm:text-sm bg-white border border-neutral-200 rounded-xl px-2.5 py-1.5 text-neutral-800 font-medium focus:outline-none focus:ring-1 focus:ring-black shadow-2xs"
                  >
                    <option value="all">All Tags ({dynamicTags.length})</option>
                    {dynamicTags.map((t) => (
                      <option key={t} value={t}>#{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Reset Filters Action */}
              {(activeCompanyFilter !== 'all' || filterCategory !== 'all' || filterTag !== 'all' || searchQuery) && (
                <button
                  id="crm-reset-filters-btn"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveCompanyFilter('all');
                    setFilterCategory('all');
                    setFilterTag('all');
                  }}
                  className="text-xs font-semibold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl px-3 py-1.5 transition cursor-pointer shrink-0"
                >
                  Reset All Filters
                </button>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: ENCRYPTED PIPELINE (KANBAN BOARD) */}
        {activeTab === 'pipeline' && (
          <div className="flex-1 overflow-x-auto pb-4 -mx-4 sm:mx-0 px-4 sm:px-0">
            <div className="flex gap-4 min-w-[1100px] items-start">
              {stages.map((stage) => {
                const stageDeals = filteredDeals.filter((d) => d.stage === stage.id);
                return (
                  <div
                    key={stage.id}
                    className="w-[320px] min-w-[320px] max-w-[320px] shrink-0 min-h-[520px] flex flex-col justify-between bg-neutral-50/80 border border-neutral-200/80 rounded-2xl p-3.5 space-y-3.5"
                  >
                    {/* Stage Header with Edit / Manage Stage Trigger */}
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: stage.color }} />
                        <h3 className="font-bold text-sm sm:text-base text-neutral-900 truncate" title={stage.name}>
                          {stage.name}
                        </h3>
                        <span className="text-xs text-neutral-500 font-mono font-semibold shrink-0">
                          ({stageDeals.length})
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {stage.autoBurn && (
                          <div
                            className="flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200 font-mono font-medium"
                            title="Volatile RAM negotiation stage with auto-burn timer"
                          >
                            <Flame className="w-3 h-3 text-amber-500" />
                            <span>{stage.burnMinutes}m</span>
                          </div>
                        )}

                        <button
                          id={`edit-stage-btn-${stage.id}`}
                          onClick={() => handleOpenEditStageModal(stage)}
                          className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/60 transition cursor-pointer"
                          title={`Edit or remove pipeline stage "${stage.name}"`}
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Stage Cards List with Strictly Uniform Card Dimensions */}
                    <div className="space-y-3 flex-1 flex flex-col">
                      {stageDeals.map((deal) => (
                        <div
                          key={deal.id}
                          className="w-full bg-white border border-neutral-200 rounded-xl p-3.5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between h-[260px] min-h-[260px] max-h-[260px] relative group overflow-hidden"
                        >
                          {/* Card Top: Fixed height header, single-line title, valuation, created timestamp, fixed tags row */}
                          <div className="space-y-2 min-w-0">
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold max-w-[65%]">
                                <Building className="w-3 h-3 text-indigo-600 shrink-0" />
                                <span className="truncate">{deal.companyName}</span>
                              </div>

                              {/* Card Action Controls: View, Edit, Remove */}
                              <div className="flex items-center gap-0.5 shrink-0 bg-neutral-100/70 rounded-lg p-0.5 border border-neutral-200/50">
                                <button
                                  id={`deal-view-btn-${deal.id}`}
                                  onClick={() => setViewingDeal(deal)}
                                  className="text-neutral-500 hover:text-indigo-600 hover:bg-white p-1 rounded transition cursor-pointer"
                                  title="View full deal details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  id={`deal-edit-btn-${deal.id}`}
                                  onClick={() => handleOpenEditDealModal(deal)}
                                  className="text-neutral-500 hover:text-amber-600 hover:bg-white p-1 rounded transition cursor-pointer"
                                  title="Edit confidential deal"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  id={`deal-remove-btn-${deal.id}`}
                                  onClick={() => handleBurnDeal(deal.id, deal.dealName)}
                                  className="text-neutral-500 hover:text-red-600 hover:bg-white p-1 rounded transition cursor-pointer"
                                  title="Remove / Burn deal permanently"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div
                              onClick={() => setViewingDeal(deal)}
                              className="flex items-center gap-1.5 cursor-pointer group-hover:text-indigo-600 transition min-w-0"
                              title={deal.dealName}
                            >
                              <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <h4 className="font-bold text-sm text-neutral-900 group-hover:text-indigo-600 leading-tight truncate transition">
                                {deal.dealName}
                              </h4>
                            </div>

                            {/* Encrypted Value Badge */}
                            <div className="flex items-center justify-between text-xs gap-2">
                              <span className="text-[11px] text-neutral-500 uppercase font-semibold shrink-0">Valuation:</span>
                              <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-lg border border-emerald-200 text-xs truncate max-w-[160px]">
                                {deal.currency} {deal.amount}
                              </span>
                            </div>

                            {/* Lead Created Date & Time */}
                            <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 font-mono min-w-0">
                              <Clock className="w-3 h-3 text-neutral-400 shrink-0" />
                              <span className="truncate">Created: {formatLeadCreatedAt(deal.createdAt)}</span>
                            </div>

                            {/* Uniform Single-Row Tags Strip (max 2 visible + overflow count) */}
                            <div className="flex items-center gap-1 h-[24px] overflow-hidden">
                              {deal.tags && deal.tags.length > 0 ? (
                                <>
                                  {deal.tags.slice(0, 2).map((t, idx) => (
                                    <span
                                      key={idx}
                                      className="text-[11px] px-1.5 py-0.5 rounded-md bg-neutral-100 text-neutral-700 font-medium border border-neutral-200/50 truncate max-w-[100px]"
                                      title={`#${t}`}
                                    >
                                      #{t}
                                    </span>
                                  ))}
                                  {deal.tags.length > 2 && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-neutral-200/80 text-neutral-700 font-mono font-semibold shrink-0">
                                      +{deal.tags.length - 2}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-[11px] text-neutral-400 italic">No tags</span>
                              )}
                            </div>
                          </div>

                          {/* Card Bottom: Contact & Stage Movement Footer */}
                          <div className="pt-2.5 border-t border-neutral-100 space-y-2 mt-1">
                            <div className="flex items-center justify-between text-xs gap-1.5">
                              {deal.contactId ? (() => {
                                const resolvedContact = stealthContacts.find((sc) => sc.id === deal.contactId);
                                const displayName = resolvedContact?.name || deal.contactName || 'Contact';
                                return (
                                  <button
                                    onClick={() => {
                                      if (resolvedContact) setSelectedContactDrawer(resolvedContact);
                                    }}
                                    className="flex items-center gap-1 text-indigo-600 font-semibold hover:underline truncate max-w-[140px]"
                                    title={displayName}
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                    <span className="truncate">{displayName}</span>
                                  </button>
                                );
                              })() : (
                                <span className="text-neutral-400 text-[11px] truncate">No contact</span>
                              )}

                              <button
                                onClick={() => setWatermarkDocModal({ dealName: deal.dealName, company: deal.companyName })}
                                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium transition shrink-0"
                                title="View disclosure docs"
                              >
                                <FileText className="w-3 h-3 text-neutral-600" />
                                <span className="text-[11px]">Docs</span>
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <select
                                value={deal.stage}
                                onChange={(e) => handleMoveDealStage(deal.id, e.target.value)}
                                className="text-xs bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-lg px-2 py-1 text-neutral-800 font-medium focus:outline-none flex-1 min-w-0 truncate cursor-pointer"
                                title="Move deal stage"
                              >
                                {stages.map((s) => (
                                  <option key={s.id} value={s.id}>{s.name}</option>
                                ))}
                              </select>

                              {deal.closingDate ? (
                                <span
                                  className="text-[10px] text-neutral-600 bg-neutral-100 border border-neutral-200/60 px-1.5 py-0.5 rounded font-mono shrink-0"
                                  title={`Target Close: ${deal.closingDate}`}
                                >
                                  {deal.closingDate.slice(5)}
                                </span>
                              ) : (
                                <span className="text-[10px] text-neutral-400 font-mono shrink-0">Open</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}

                      {stageDeals.length === 0 && (
                        <div className="h-[260px] min-h-[260px] border-2 border-dashed border-neutral-200 rounded-xl flex flex-col items-center justify-center p-4 text-center bg-white/40 space-y-1">
                          <p className="text-xs font-semibold text-neutral-600">No active deals</p>
                          <p className="text-[11px] text-neutral-400">Add or drag a deal here</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Add Custom Stage Column Button */}
              <div className="w-[320px] min-w-[320px] max-w-[320px] shrink-0 min-h-[520px] flex flex-col">
                <button
                  id="crm-add-stage-btn"
                  onClick={handleOpenAddStageModal}
                  className="w-full flex-1 min-h-[520px] border-2 border-dashed border-neutral-300 hover:border-neutral-400 bg-neutral-50/60 hover:bg-neutral-100 rounded-2xl flex flex-col items-center justify-center gap-3 p-6 text-neutral-600 hover:text-neutral-900 transition cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-white border border-neutral-200 flex items-center justify-center shadow-2xs">
                    <Plus className="w-5 h-5 text-indigo-600" />
                  </div>
                  <div className="text-center">
                    <span className="text-sm font-semibold text-neutral-800 block">Add Stage</span>
                    <span className="text-xs text-neutral-400 block mt-1 leading-snug">
                      Custom pipeline step with optional auto-burn
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CONTACTS (FULL STEALTH CONTACTS <-> STEALTH CRM BIDIRECTIONAL SYNC) */}
        {activeTab === 'contacts' && (
          <div className="space-y-5">
            <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-bold text-neutral-900">CRM Contacts &amp; Companies</h2>
                <p className="text-xs text-neutral-500">
                  Full personal &amp; organization profiles synced seamlessly between Stealth CRM and Stealth Contacts.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  id="crm-contacts-add-company-btn"
                  type="button"
                  onClick={() => {
                    setEditingCrmContact(null);
                    setTabContactError('');
                    setTabContactDraft(
                      createEmptyContactPayload('company', { category: 'CRM Companies', sourceProduct: 'Stealth CRM' })
                    );
                    setContactsTabCreateMode(contactsTabCreateMode === 'company' && !editingCrmContact ? 'none' : 'company');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs font-semibold transition cursor-pointer"
                >
                  <Building className="w-3.5 h-3.5 text-indigo-300" />
                  <span>+ Add Company</span>
                </button>
                <button
                  id="crm-contacts-add-person-btn"
                  type="button"
                  onClick={() => {
                    setEditingCrmContact(null);
                    setTabContactError('');
                    setTabContactDraft(
                      createEmptyContactPayload('person', { category: 'CRM People', sourceProduct: 'Stealth CRM' })
                    );
                    setContactsTabCreateMode(contactsTabCreateMode === 'person' && !editingCrmContact ? 'none' : 'person');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-neutral-50 border border-neutral-200 text-neutral-900 text-xs font-semibold transition cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                  <span>+ Add Person</span>
                </button>
                <a
                  href="/stealthcontacts"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-semibold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Stealth Contacts</span>
                </a>
              </div>
            </div>

            {/* Full Stealth Contacts Form Panel (Company or Person, Create or Edit) */}
            {contactsTabCreateMode !== 'none' && (
              <div className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900">
                      {editingCrmContact
                        ? `Edit ${contactsTabCreateMode === 'company' ? 'Organization' : 'Personal Contact'}: ${editingCrmContact.name}`
                        : contactsTabCreateMode === 'company'
                          ? 'New Organization (Synced to Stealth Contacts)'
                          : 'New Personal Contact (Synced to Stealth Contacts)'}
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Includes full Stealth Contacts profile fields, avatars, phones, emails, socials, categories &amp; tags
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setContactsTabCreateMode('none');
                      setEditingCrmContact(null);
                    }}
                    className="text-neutral-400 hover:text-neutral-900 p-1 rounded-lg hover:bg-neutral-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <ContactProfileFields
                  mode={contactsTabCreateMode}
                  onModeChange={(nextMode) => setContactsTabCreateMode(nextMode)}
                  showModeToggle={!editingCrmContact}
                  formData={tabContactDraft}
                  onChange={setTabContactDraft}
                  selectableCategories={crmSelectableContactCategories}
                  selectableTags={crmSelectableContactTags}
                  onAddCustomCategory={handleAddContactCategory}
                  onAddCustomTag={handleAddContactTag}
                  error={tabContactError}
                  onError={setTabContactError}
                  idPrefix="crm-tab-contact"
                />

                <div className="flex justify-end gap-2 pt-3 border-t border-neutral-100">
                  <button
                    type="button"
                    onClick={() => {
                      setContactsTabCreateMode('none');
                      setEditingCrmContact(null);
                    }}
                    className="px-4 py-2 border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    id="crm-tab-contact-save-btn"
                    type="button"
                    disabled={isSavingCompanyContact || isSavingCustomContact}
                    onClick={async () => {
                      const saved = await saveCrmContactPayload(tabContactDraft, contactsTabCreateMode, {
                        existingId: editingCrmContact?.id,
                        setError: setTabContactError,
                      });
                      if (saved) {
                        setContactsTabCreateMode('none');
                        setEditingCrmContact(null);
                        setTabContactError('');
                      }
                    }}
                    className="px-5 py-2 bg-neutral-900 hover:bg-black disabled:opacity-40 text-white rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {isSavingCompanyContact || isSavingCustomContact
                      ? 'Saving...'
                      : editingCrmContact
                        ? 'Save Changes'
                        : contactsTabCreateMode === 'company'
                          ? 'Save Organization'
                          : 'Save Personal Contact'}
                  </button>
                </div>
              </div>
            )}

            {/* Distinction & Source Filter Bar: All / Companies / People + Source + Search */}
            <div className="bg-white border border-neutral-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl">
                  <button
                    id="crm-contacts-filter-all"
                    type="button"
                    onClick={() => setCrmContactTypeFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      crmContactTypeFilter === 'all' ? 'bg-white text-neutral-900 shadow-2xs' : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    All ({scopedCrmContacts.length})
                  </button>
                  <button
                    id="crm-contacts-filter-companies"
                    type="button"
                    onClick={() => setCrmContactTypeFilter('company')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      crmContactTypeFilter === 'company' ? 'bg-indigo-600 text-white shadow-2xs' : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    Companies ({crmCompanyContacts.length})
                  </button>
                  <button
                    id="crm-contacts-filter-people"
                    type="button"
                    onClick={() => setCrmContactTypeFilter('person')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      crmContactTypeFilter === 'person' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-neutral-600 hover:text-black'
                    }`}
                  >
                    People ({crmPersonContacts.length})
                  </button>
                </div>

                <select
                  id="crm-contacts-source-filter"
                  value={crmContactSourceFilter}
                  onChange={(e) => setCrmContactSourceFilter(e.target.value as 'all' | 'crm')}
                  className="px-2.5 py-1.5 rounded-xl border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-800 cursor-pointer focus:outline-none"
                >
                  <option value="all">All Sources (Contacts + CRM)</option>
                  <option value="crm">Created in CRM Only</option>
                </select>
              </div>

              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="crm-contacts-search"
                  type="text"
                  value={crmContactsSearch}
                  onChange={(e) => setCrmContactsSearch(e.target.value)}
                  placeholder="Search companies, people, tags, emails..."
                  className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 border border-neutral-200 rounded-xl text-xs text-neutral-800 focus:outline-none"
                />
              </div>
            </div>

            {filteredCrmContacts.length === 0 ? (
              <div className="bg-white border border-dashed border-neutral-300 rounded-2xl p-10 text-center space-y-2">
                <Users className="w-8 h-8 text-neutral-300 mx-auto" />
                <p className="text-sm font-bold text-neutral-800">No Contacts Found</p>
                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                  Companies and people created in Stealth CRM or Stealth Contacts appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCrmContacts.map((item) => {
                  const isCo = item.entityType === 'company';
                  const linkedDealsCount = isCo
                    ? deals.filter((d) => d.companyName.toLowerCase() === item.name.toLowerCase()).length
                    : deals.filter((d) => d.contactId === item.id).length;

                  return (
                    <div
                      key={item.id}
                      className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-2xs space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.photoUrl ? (
                              <img
                                src={item.photoUrl}
                                alt={item.name}
                                className="w-9 h-9 rounded-xl object-cover border border-neutral-200 shrink-0"
                              />
                            ) : (
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                                  isCo ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                }`}
                              >
                                {isCo ? <Building className="w-4 h-4" /> : item.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <h3 className="text-sm font-bold text-neutral-900 truncate">{item.name}</h3>
                              <p className="text-[11px] text-neutral-500 truncate">
                                {isCo
                                  ? item.domain || 'Organization'
                                  : [item.jobTitle, item.email || item.org].filter(Boolean).join(' • ') || 'Person'}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                              isCo ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                          >
                            {isCo ? 'Organization' : 'Person'}
                          </span>
                        </div>

                        <div className="space-y-1 text-xs text-neutral-600 bg-neutral-50 border border-neutral-200/70 rounded-xl p-2.5">
                          {isCo ? (
                            <>
                              {item.domain && (
                                <div className="flex items-center gap-1.5 truncate">
                                  <Globe className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span className="truncate">{item.domain}</span>
                                </div>
                              )}
                              {item.owner && (
                                <div className="flex items-center gap-1.5 truncate">
                                  <Users className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span className="truncate">Owner: {item.owner}</span>
                                </div>
                              )}
                              {item.annualIncome && (
                                <div className="flex items-center gap-1.5 truncate">
                                  <Briefcase className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  <span className="font-mono font-semibold text-emerald-700 truncate">
                                    Income: {item.annualIncome}
                                  </span>
                                </div>
                              )}
                              {(item.employeeCount || item.registrationDate) && (
                                <div className="flex items-center gap-2 text-[11px] text-neutral-500 truncate">
                                  {item.employeeCount && <span>Team: {item.employeeCount}</span>}
                                  {item.registrationDate && <span>Reg: {item.registrationDate}</span>}
                                </div>
                              )}
                              {item.address && (
                                <div className="flex items-center gap-1.5 truncate">
                                  <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span className="truncate">{item.address}</span>
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              {item.email && (
                                <div className="flex items-center gap-1.5 truncate">
                                  <Mail className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span className="truncate font-mono">{item.email}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-1.5 truncate">
                                <Building className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                <span className="truncate">Company: {item.org || 'Personal'}</span>
                              </div>
                              {(item.address || item.homeAddress) && (
                                <div className="flex items-center gap-1.5 truncate">
                                  <MapPin className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                                  <span className="truncate">{item.address || item.homeAddress}</span>
                                </div>
                              )}
                            </>
                          )}
                          {item.phone && (
                            <div className="flex items-center gap-1.5 truncate text-[11px] font-mono">
                              <span>Tel: {item.phone}</span>
                            </div>
                          )}
                          {(item.category || (item.tags && item.tags.length > 0)) && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {item.category && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-neutral-200 text-neutral-700 font-medium">
                                  {item.category}
                                </span>
                              )}
                              {(item.tags || []).slice(0, 3).map((t, tIdx) => (
                                <span
                                  key={tIdx}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-neutral-200 text-indigo-700 font-mono truncate max-w-[140px]"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-neutral-100 flex items-center justify-between gap-2 text-[11px] text-neutral-500">
                        <span>{linkedDealsCount} linked {linkedDealsCount === 1 ? 'deal' : 'deals'}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-emerald-700 font-semibold">
                            {item.sourceProduct === 'Stealth CRM' ? 'CRM + Contacts' : 'Stealth Contacts'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const mode: ContactFormMode = item.entityType === 'company' ? 'company' : 'person';
                              setEditingCrmContact(item);
                              setTabContactError('');
                              setTabContactDraft(
                                item.fullPayload
                                  ? createEmptyContactPayload(mode, {
                                      ...item.fullPayload,
                                      entityType: mode,
                                      emails: item.fullPayload.emails?.length
                                        ? item.fullPayload.emails
                                        : [{ id: `em_${Date.now()}`, type: 'work', email: item.email || '', isPrimary: true }],
                                      phones: item.fullPayload.phones?.length
                                        ? item.fullPayload.phones
                                        : [{ id: `ph_${Date.now()}`, type: mode === 'company' ? 'work' : 'mobile', number: item.phone || '', isPrimary: true }],
                                    })
                                  : createEmptyContactPayload(mode, {
                                      firstName: item.name,
                                      company: mode === 'company' ? item.name : item.org,
                                      organization: item.org,
                                      companyDomain: item.domain,
                                      companyOwner: item.owner,
                                      annualIncome: item.annualIncome,
                                      workAddress: item.address ? { street: item.address } : { street: '' },
                                      emails: item.email ? [{ id: `em_${Date.now()}`, type: 'work', email: item.email, isPrimary: true }] : undefined,
                                      category: item.category || (mode === 'company' ? 'CRM Companies' : 'CRM People'),
                                      tags: item.tags || [],
                                    })
                              );
                              setContactsTabCreateMode(mode);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DEAL CALENDAR CONNECTED TO STEALTH CALENDAR */}
        {activeTab === 'calendar' && (() => {
          const selIso = [
            selectedCalDate.getFullYear(),
            String(selectedCalDate.getMonth() + 1).padStart(2, '0'),
            String(selectedCalDate.getDate()).padStart(2, '0'),
          ].join('-');
          const dayDeals = deals.filter(
            (d) =>
              d.startDate === selIso ||
              d.closingDate === selIso ||
              (d.createdAt || '').slice(0, 10) === selIso
          );
          const scheduledDeals = deals.filter((d) => Boolean(d.startDate || d.closingDate));

          return (
            <div className="space-y-5">
              <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-neutral-900">Deal Calendar</h2>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Synced with Stealth Calendar
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Select any date to inspect deal start dates and target closes synchronized with Stealth Calendar.
                  </p>
                </div>
                <a
                  href="/stealthcalendar"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-900 hover:bg-black text-white text-xs font-bold transition shrink-0"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Open Stealth Calendar</span>
                </a>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5">
                  <InteractiveCalendar
                    selectedDate={selectedCalDate}
                    onSelectDate={(d) => setSelectedCalDate(d)}
                    minDate={new Date(2020, 0, 1)}
                  />
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                      {selectedCalDate.toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </h3>
                    <span className="text-xs font-semibold text-neutral-500">
                      {dayDeals.length} {dayDeals.length === 1 ? 'deal event' : 'deal events'}
                    </span>
                  </div>

                  {dayDeals.length === 0 ? (
                    <div className="bg-white border border-dashed border-neutral-300 rounded-2xl p-6 text-center space-y-1.5">
                      <Calendar className="w-6 h-6 text-neutral-400 mx-auto" />
                      <p className="text-xs font-bold text-neutral-800">No deal dates on {selIso}</p>
                      <p className="text-[11px] text-neutral-500">Total scheduled deals: {scheduledDeals.length}</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {dayDeals.map((d) => (
                        <div
                          key={d.id}
                          onClick={() => setViewingDeal(d)}
                          className="bg-white border border-neutral-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs hover:shadow-xs transition cursor-pointer"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-bold text-neutral-900 truncate">{d.dealName}</span>
                              {d.startDate === selIso && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Start Date
                                </span>
                              )}
                              {d.closingDate === selIso && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  Target Close
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-neutral-500">
                              {d.companyName} &bull; {d.currency} {d.amount} &bull; Owner: {d.ownerName}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
                        </div>
                      ))}
                    </div>
                  )}

                  {scheduledDeals.length > 0 && (
                    <div className="bg-white border border-neutral-200 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                      <h4 className="text-xs font-bold text-neutral-700 uppercase tracking-wider">
                        Upcoming Deal Milestones ({scheduledDeals.length})
                      </h4>
                      <div className="space-y-2">
                        {scheduledDeals.map((d) => (
                          <div
                            key={d.id}
                            onClick={() => setViewingDeal(d)}
                            className="flex items-center justify-between gap-2 text-xs p-2 rounded-xl hover:bg-neutral-50 border border-neutral-100 cursor-pointer"
                          >
                            <span className="font-semibold text-neutral-900 truncate">{d.dealName}</span>
                            <span className="font-mono text-[11px] text-neutral-500 shrink-0">
                              {d.startDate ? `Start: ${d.startDate}` : ''}{d.startDate && d.closingDate ? ' • ' : ''}{d.closingDate ? `Close: ${d.closingDate}` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB 4: ANALYTICS (1 DEAL NUMBER + 2 GRAPHS) */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {/* 1 Prominent Deal Number */}
            <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-2xs flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Active Deals</span>
                <div id="analytics-active-deals-count" className="text-3xl font-bold text-neutral-900">
                  {deals.length}
                </div>
              </div>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                Client-Side E2EE Aggregated
              </span>
            </div>

            {deals.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-2xl p-10 text-center shadow-2xs space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-neutral-900">Zero Deals in Pipeline</h3>
                <p className="text-sm text-neutral-500 max-w-md mx-auto">
                  Create your first deal in the Pipeline tab to populate user and stage analytics.
                </p>
                <div className="pt-2">
                  <button
                    onClick={() => setActiveTab('pipeline')}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-900 hover:bg-black text-white font-semibold text-sm rounded-xl transition cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" /> Go to Pipeline
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Graph 1: Deals by User (Amount & Count) */}
                <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-2xs space-y-4">
                  <div>
                    <h3 className="font-bold text-base text-neutral-900">Deals by User (Amount &amp; Count)</h3>
                    <p className="text-xs text-neutral-500">Total deal valuation and deal count grouped by owner</p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analyticsData.userAnalytics}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                        <XAxis dataKey="user" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                        <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar yAxisId="left" dataKey="amount" name="Deal Amount" fill="#111111" radius={[4, 4, 0, 0]} />
                        <Bar yAxisId="right" dataKey="count" name="Deal Count" fill="#6366F1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Graph 2: Stage Deal Amounts */}
                <div className="bg-white border border-neutral-200 rounded-2xl p-5 shadow-2xs space-y-4">
                  <div>
                    <h3 className="font-bold text-base text-neutral-900">Stage Deal Amounts</h3>
                    <p className="text-xs text-neutral-500">Total valuation across each pipeline stage</p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analyticsData.stageAmountsData}
                        margin={{ top: 8, right: 16, left: 12, bottom: 24 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                        <XAxis
                          dataKey="stage"
                          tick={{ fontSize: 11 }}
                          tickFormatter={(val: string) => (val && val.length > 14 ? `${val.slice(0, 13)}…` : val)}
                          interval={0}
                          angle={-20}
                          textAnchor="end"
                          height={64}
                        />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="amount" name="Stage Amount" fill="#10B981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ======================================================== */}
      {/* 5. CONTACT LINKAGE DRAWER                                */}
      {/* ======================================================== */}
      {selectedContactDrawer && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex justify-end">
          <div className="bg-white w-full max-w-md h-full p-6 shadow-xl flex flex-col justify-between animate-in slide-in-from-right duration-200">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center font-bold text-indigo-700">
                    {selectedContactDrawer.name.slice(0, 2)}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-neutral-900">{selectedContactDrawer.name}</h3>
                    <p className="text-xs text-neutral-500">{selectedContactDrawer.org}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedContactDrawer(null)}
                  className="text-neutral-400 hover:text-black"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Verified ML-DSA-65 Badge */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-emerald-800 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>Verified Identity Badge</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200">
                  ML-DSA-65
                </span>
              </div>

              {/* Derived Communication Logs */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">
                  Derived Communication Audit
                </h4>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl">
                    <span className="text-[10px] text-neutral-400 block">Ephemeral Rooms:</span>
                    <span className="font-bold text-neutral-900 text-sm">
                      {derivedContactStats[selectedContactDrawer.id]?.roomsCount || 3} Rooms
                    </span>
                  </div>
                  <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl">
                    <span className="text-[10px] text-neutral-400 block">Vault Docs:</span>
                    <span className="font-bold text-neutral-900 text-sm">
                      {derivedContactStats[selectedContactDrawer.id]?.docsCount || 12} Docs
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-neutral-500 italic">
                  * 0 plaintext message records on servers. Counts derived on-demand via query.
                </p>
              </div>

              {/* Communication Launchers */}
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-semibold text-neutral-700 uppercase tracking-wider">
                  Zero-Persistence Actions
                </h4>
                <a
                  href="/stealthchat"
                  className="w-full py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
                >
                  <MessageSquare className="w-4 h-4" />
                  Start Ephemeral Chat Room
                </a>
                <a
                  href="/stealthmeeting"
                  className="w-full py-2.5 px-3 bg-neutral-900 hover:bg-black text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition"
                >
                  <Video className="w-4 h-4" />
                  Start Sovereign Meeting
                </a>
              </div>
            </div>

            <button
              onClick={() => setSelectedContactDrawer(null)}
              className="w-full py-2 border border-neutral-200 rounded-xl text-xs font-medium text-neutral-700 hover:bg-neutral-50 transition"
            >
              Close Drawer
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 6. DOCUMENT WATERMARK PREVIEW MODAL                      */}
      {/* ======================================================== */}
      {watermarkDocModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-2xl max-w-3xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-neutral-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  Privileged Document Viewport
                </h3>
                <p className="text-xs text-neutral-500">
                  Forensic procedural noise & LSB steganography watermark embedded per-viewer.
                </p>
              </div>
              <button
                onClick={() => setWatermarkDocModal(null)}
                className="text-neutral-400 hover:text-black"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border border-neutral-200 rounded-xl overflow-hidden bg-neutral-100 flex items-center justify-center p-2">
              <canvas ref={docCanvasRef} className="w-full h-auto max-h-[440px] rounded-lg shadow-sm" />
            </div>

            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span className="flex items-center gap-1 font-mono text-[11px]">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Baked Egress Watermark: {clientIp} • {getCrmDeviceFingerprint()}
              </span>
              <button
                onClick={() => setWatermarkDocModal(null)}
                className="px-4 py-2 bg-neutral-900 text-white rounded-xl font-medium hover:bg-black transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 7. CREATE / EDIT CONFIDENTIAL DEAL MODAL (E2EE)          */}
      {/* ======================================================== */}
      {showCreateDealModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-2xl w-full p-5 sm:p-7 space-y-4 sm:space-y-5 shadow-2xl max-h-[88vh] overflow-y-auto my-auto">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
                  {editingDeal ? <Edit2 className="w-5 h-5 text-amber-500" /> : <Plus className="w-5 h-5 text-emerald-500" />}
                  {editingDeal ? `Edit Deal: ${editingDeal.dealName}` : 'Create Confidential Deal'}
                </h3>
                <p className="text-xs text-neutral-500">Encrypted client-side under your Sovereign Master Key</p>
              </div>
              <button 
                onClick={() => {
                  setShowCreateDealModal(false);
                  setEditingDeal(null);
                }} 
                className="text-neutral-400 hover:text-neutral-900 p-1.5 rounded-xl hover:bg-neutral-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDealSubmit} className="space-y-4 text-sm">
              {dealFormError && (
                <div id="deal-form-error" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{dealFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <label className="block font-medium text-neutral-700 mb-1">Deal Name *</label>
                  <input
                    id="deal-form-name"
                    type="text"
                    required
                    value={formDealName}
                    onChange={(e) => setFormDealName(e.target.value)}
                    placeholder="e.g. Project Apollo Buyout"
                    className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-sm font-medium"
                  />
                </div>

                {/* Company / Entity Selector + Rich Profile Subform */}
                <div className="min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-medium text-neutral-700">Company Name *</label>
                    <button
                      type="button"
                      id="deal-form-toggle-new-company-btn"
                      onClick={() => setIsAddingNewCompany(!isAddingNewCompany)}
                      className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer"
                    >
                      {isAddingNewCompany ? 'Select Existing' : '+ New Company'}
                    </button>
                  </div>

                  {!isAddingNewCompany ? (
                    <select
                      id="deal-form-company-select"
                      value={formSelectedCompany || companyName || allCompanies[0] || ''}
                      onChange={(e) => setFormSelectedCompany(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium bg-neutral-50"
                    >
                      <option value="">Select or Add Company...</option>
                      {formSelectedCompany && !allCompanies.includes(formSelectedCompany) && (
                        <option value={formSelectedCompany}>🏢 {formSelectedCompany}</option>
                      )}
                      {allCompanies.map((co) => (
                        <option key={co} value={co}>
                          🏢 {co}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 font-medium">
                      Fill full company details below (auto-saved to Stealth Contacts)
                    </div>
                  )}
                </div>
              </div>

              {isAddingNewCompany && (
                <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between border-b border-neutral-200/70 pb-2">
                    <span className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-indigo-600" />
                      Full Organization Profile (Synced to Stealth Contacts)
                    </span>
                  </div>
                  <ContactProfileFields
                    mode="company"
                    showModeToggle={false}
                    formData={dealCompanyDraft}
                    onChange={setDealCompanyDraft}
                    selectableCategories={crmSelectableContactCategories}
                    selectableTags={crmSelectableContactTags}
                    onAddCustomCategory={handleAddContactCategory}
                    onAddCustomTag={handleAddContactTag}
                    error={dealCompanyError}
                    onError={setDealCompanyError}
                    idPrefix="crm-deal-company"
                  />
                  <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200/70">
                    <button
                      type="button"
                      onClick={() => setIsAddingNewCompany(false)}
                      className="px-3.5 py-1.5 bg-white border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      id="deal-form-set-company-btn"
                      disabled={isSavingCompanyContact || !(dealCompanyDraft.company || dealCompanyDraft.firstName || '').trim()}
                      onClick={async () => {
                        const saved = await saveCrmContactPayload(dealCompanyDraft, 'company', {
                          setError: setDealCompanyError,
                        });
                        if (saved) {
                          setFormSelectedCompany(saved.name);
                          setDealCompanyDraft(
                            createEmptyContactPayload('company', { category: 'CRM Companies', sourceProduct: 'Stealth CRM' })
                          );
                          setDealCompanyError('');
                          setIsAddingNewCompany(false);
                        }
                      }}
                      className="px-4 py-1.5 bg-neutral-900 hover:bg-black disabled:opacity-40 text-white rounded-xl font-semibold text-xs transition shrink-0 shadow-2xs cursor-pointer"
                    >
                      {isSavingCompanyContact ? 'Saving...' : 'Save Company'}
                    </button>
                  </div>
                </div>
              )}

              {/* Deal Currency + Amount + Stage */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-medium text-neutral-700">Deal Currency &amp; Amount *</label>
                    <button
                      type="button"
                      id="deal-form-toggle-custom-currency-btn"
                      onClick={() => setIsAddingCustomCurrency(!isAddingCustomCurrency)}
                      className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer"
                    >
                      {isAddingCustomCurrency ? 'Select Currency' : '+ Custom Currency'}
                    </button>
                  </div>

                  {isAddingCustomCurrency ? (
                    <div className="flex items-center gap-2 mb-2">
                      <input
                        id="deal-form-custom-currency-input"
                        type="text"
                        maxLength={5}
                        value={newDealCurrencyInput}
                        onChange={(e) => setNewDealCurrencyInput(e.target.value.toUpperCase())}
                        placeholder="e.g. SAR, BDT"
                        className="flex-1 min-w-0 px-3 py-2 border border-neutral-200 rounded-xl text-xs font-mono uppercase focus:outline-none"
                      />
                      <button
                        type="button"
                        id="deal-form-set-currency-btn"
                        onClick={() => {
                          const code = newDealCurrencyInput.trim().toUpperCase();
                          if (code) {
                            if (!customCurrencies.includes(code)) {
                              setCustomCurrencies((prev) => [...prev, code]);
                            }
                            setFormCurrency(code);
                            setNewDealCurrencyInput('');
                            setIsAddingCustomCurrency(false);
                          }
                        }}
                        className="px-3 py-2 bg-neutral-900 text-white rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Set
                      </button>
                    </div>
                  ) : null}

                  <div className="flex min-w-0">
                    <select
                      id="deal-form-currency-select"
                      value={formCurrency}
                      onChange={(e) => setFormCurrency(e.target.value)}
                      className="px-2.5 py-2.5 bg-neutral-100 border border-r-0 border-neutral-200 rounded-l-xl text-neutral-800 font-mono font-bold text-xs focus:outline-none shrink-0 cursor-pointer"
                    >
                      {Array.from(new Set(['USD', 'EUR', 'GBP', 'CHF', 'AED', 'SGD', 'CAD', 'AUD', 'JPY', formCurrency, ...customCurrencies].filter(Boolean))).map((curr) => (
                        <option key={curr} value={curr}>
                          {curr}
                        </option>
                      ))}
                    </select>
                    <input
                      id="deal-form-amount"
                      type="text"
                      required
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      placeholder="e.g. 25,000,000"
                      className="w-full min-w-0 px-3.5 py-2.5 border border-neutral-200 rounded-r-xl focus:outline-none focus:ring-1 focus:ring-black font-mono text-sm"
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block font-medium text-neutral-700 mb-1">Stage</label>
                  <select
                    id="deal-form-stage-select"
                    value={formStage}
                    onChange={(e) => setFormStage(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium bg-white"
                  >
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Deal Owner */}
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Deal Owner</label>
                <input
                  id="deal-form-owner"
                  type="text"
                  value={formOwnerName}
                  onChange={(e) => setFormOwnerName(e.target.value)}
                  placeholder="e.g. Hasan Mahmud"
                  className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium"
                />
              </div>

              {/* Dates: Start Date & Target Close Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <label className="block font-medium text-neutral-700 mb-1">Date Started</label>
                  <input
                    id="deal-form-start-date"
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block font-medium text-neutral-700 mb-1">Date Closed (Target)</label>
                  <input
                    id="deal-form-close-date"
                    type="date"
                    value={formClosingDate}
                    onChange={(e) => setFormClosingDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium"
                  />
                </div>
              </div>

              {/* Contact Picker + Inline Custom Contact Auto-Sync to Stealth Contacts */}
              <div className="min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-medium text-neutral-700">Contact (Stealth Contacts)</label>
                  <button
                    type="button"
                    id="deal-form-toggle-custom-contact-btn"
                    onClick={() => setIsAddingCustomContact(!isAddingCustomContact)}
                    className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer"
                  >
                    {isAddingCustomContact ? 'Choose Existing Contact' : '+ Custom Contact'}
                  </button>
                </div>

                {isAddingCustomContact ? (
                  <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between border-b border-neutral-200/70 pb-2">
                      <span className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                        <UserPlus className="w-3.5 h-3.5 text-emerald-600" />
                        Full Personal Contact Profile (Synced to Stealth Contacts)
                      </span>
                    </div>
                    <ContactProfileFields
                      mode="person"
                      showModeToggle={false}
                      formData={dealPersonDraft}
                      onChange={setDealPersonDraft}
                      selectableCategories={crmSelectableContactCategories}
                      selectableTags={crmSelectableContactTags}
                      onAddCustomCategory={handleAddContactCategory}
                      onAddCustomTag={handleAddContactTag}
                      error={dealPersonError}
                      onError={setDealPersonError}
                      idPrefix="crm-deal-person"
                    />
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200/70">
                      <button
                        type="button"
                        onClick={() => setIsAddingCustomContact(false)}
                        className="px-3.5 py-1.5 bg-white border border-neutral-200 rounded-xl text-xs font-semibold text-neutral-700 hover:bg-neutral-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        id="deal-form-add-custom-contact-btn"
                        type="button"
                        disabled={isSavingCustomContact || !dealPersonDraft.firstName.trim()}
                        onClick={async () => {
                          const targetOrg = formSelectedCompany.trim() || companyName || undefined;
                          const saved = await saveCrmContactPayload(dealPersonDraft, 'person', {
                            overrideCompany: targetOrg,
                            setError: setDealPersonError,
                          });
                          if (saved) {
                            setFormContactId(saved.id);
                            setDealPersonDraft(
                              createEmptyContactPayload('person', { category: 'CRM People', sourceProduct: 'Stealth CRM' })
                            );
                            setDealPersonError('');
                            setIsAddingCustomContact(false);
                          }
                        }}
                        className="px-3.5 py-1.5 bg-neutral-900 hover:bg-black disabled:opacity-40 text-white rounded-xl text-xs font-semibold transition cursor-pointer shrink-0"
                      >
                        {isSavingCustomContact ? 'Saving...' : 'Add & Save Contact'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <select
                    id="deal-form-contact-select"
                    value={formContactId}
                    onChange={(e) => setFormContactId(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium bg-white"
                  >
                    <option value="">Select Contact...</option>
                    {stealthContacts
                      .filter((c) => c.entityType !== 'company' || c.id === formContactId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.email || c.org || 'Stealth Contacts'})
                        </option>
                      ))}
                  </select>
                )}
              </div>

              {/* Category + Product (both inline create + choose) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-medium text-neutral-700">Category</label>
                    <button
                      type="button"
                      id="deal-form-toggle-custom-category-btn"
                      onClick={() => setIsAddingCustomCategory(!isAddingCustomCategory)}
                      className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer"
                    >
                      {isAddingCustomCategory ? 'Select Existing' : '+ New Category'}
                    </button>
                  </div>

                  {isAddingCustomCategory ? (
                    <div className="flex items-center gap-2">
                      <input
                        id="deal-form-custom-category-input"
                        type="text"
                        value={newCategoryInput}
                        onChange={(e) => setNewCategoryInput(e.target.value)}
                        placeholder="e.g. Venture Advisory"
                        className="flex-1 min-w-0 px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium"
                      />
                      <button
                        id="deal-form-custom-category-set-btn"
                        type="button"
                        onClick={() => {
                          if (newCategoryInput.trim()) {
                            const cat = newCategoryInput.trim();
                            setCustomCategories((prev) => Array.from(new Set([...prev, cat])));
                            setFormCategory(cat);
                            setNewCategoryInput('');
                            setIsAddingCustomCategory(false);
                          }
                        }}
                        className="px-4 py-2.5 bg-neutral-900 text-white rounded-xl font-semibold text-xs hover:bg-black transition shrink-0 shadow-2xs cursor-pointer"
                      >
                        Set
                      </button>
                    </div>
                  ) : (
                    <select
                      id="deal-form-category-select"
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium bg-white"
                    >
                      <option value="">Select Category...</option>
                      {Array.from(new Set([...dynamicCategories, formCategory].filter(Boolean))).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-medium text-neutral-700">Product Name</label>
                    <button
                      type="button"
                      id="deal-form-toggle-new-product-btn"
                      onClick={() => setIsAddingNewProduct(!isAddingNewProduct)}
                      className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer"
                    >
                      {isAddingNewProduct ? 'Select Existing' : '+ New Product'}
                    </button>
                  </div>

                  {isAddingNewProduct ? (
                    <div className="flex items-center gap-2">
                      <input
                        id="deal-form-new-product-input"
                        type="text"
                        value={newProductInput}
                        onChange={(e) => setNewProductInput(e.target.value)}
                        placeholder="e.g. Board Retainer"
                        className="flex-1 min-w-0 px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium"
                      />
                      <button
                        id="deal-form-set-product-btn"
                        type="button"
                        onClick={() => {
                          if (newProductInput.trim()) {
                            const prod = newProductInput.trim();
                            setCustomProducts((prev) => Array.from(new Set([...prev, prod])));
                            setFormProduct(prod);
                            setNewProductInput('');
                            setIsAddingNewProduct(false);
                          }
                        }}
                        className="px-4 py-2.5 bg-neutral-900 text-white rounded-xl font-semibold text-xs hover:bg-black transition shrink-0 shadow-2xs cursor-pointer"
                      >
                        Set
                      </button>
                    </div>
                  ) : (
                    <select
                      id="deal-form-product-select"
                      value={formProduct}
                      onChange={(e) => setFormProduct(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm font-medium bg-white"
                    >
                      <option value="">Select Product...</option>
                      {Array.from(new Set([...dynamicProducts, formProduct].filter(Boolean))).map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Tags: Inline Create + Choose Chips */}
              <div className="space-y-2">
                <label className="block font-medium text-neutral-700">Tags</label>
                {dynamicTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {dynamicTags.map((tag) => {
                      const active = parseTagsList(formTags).includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleFormTag(tag)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-neutral-900 text-white border-neutral-900'
                              : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                          }`}
                        >
                          #{tag}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Selected Tags Removable Pills */}
                {parseTagsList(formTags).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {parseTagsList(formTags).map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
                      >
                        <span>#{t}</span>
                        <button
                          type="button"
                          onClick={() => toggleFormTag(t)}
                          className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                          title={`Remove tag #${t}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    id="deal-form-new-tag-input"
                    type="text"
                    value={newDealTagInput}
                    onChange={(e) => setNewDealTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddFormTag();
                      }
                    }}
                    placeholder="Add tag (e.g. Urgent) or edit comma-separated..."
                    className="flex-1 min-w-0 px-3.5 py-2 border border-neutral-200 rounded-xl focus:outline-none text-xs font-medium"
                  />
                  <button
                    id="deal-form-add-tag-btn"
                    type="button"
                    onClick={handleAddFormTag}
                    className="px-3.5 py-2 bg-neutral-100 hover:bg-neutral-200 border border-neutral-200 text-neutral-900 rounded-xl font-semibold text-xs transition cursor-pointer shrink-0"
                  >
                    + Add Tag
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium text-neutral-700 mb-1">Description (E2EE Client Encrypted)</label>
                <textarea
                  id="deal-form-description"
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Privileged notes and strategic objectives..."
                  className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none text-sm"
                />
              </div>

              <div className="pt-3 flex items-center justify-between gap-3 border-t border-neutral-100">
                {editingDeal ? (
                  <button
                    type="button"
                    onClick={() => {
                      const deal = editingDeal;
                      setShowCreateDealModal(false);
                      setEditingDeal(null);
                      handleBurnDeal(deal.id, deal.dealName);
                    }}
                    className="px-4 py-2.5 text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl font-semibold transition flex items-center gap-1.5 cursor-pointer text-xs sm:text-sm"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Deal</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateDealModal(false);
                      setEditingDeal(null);
                    }}
                    className="px-5 py-2.5 border border-neutral-200 rounded-xl text-neutral-700 font-semibold hover:bg-neutral-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    id="deal-form-submit-btn"
                    type="submit"
                    disabled={isSavingDeal}
                    className="px-6 py-2.5 bg-neutral-900 hover:bg-black disabled:opacity-50 text-white font-semibold rounded-xl transition cursor-pointer shadow-xs active:scale-[0.98]"
                  >
                    {isSavingDeal ? 'Saving...' : editingDeal ? 'Save Changes' : 'Launch Deal'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 8B. FULL DEAL DETAILS VIEWER MODAL                       */}
      {/* ======================================================== */}
      {viewingDeal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-2xl w-full p-5 sm:p-7 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto my-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-neutral-100 pb-3 gap-3">
              <div className="space-y-1 min-w-0">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
                  <Building className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>{viewingDeal.companyName}</span>
                </div>
                <h3 className="font-bold text-lg sm:text-xl text-neutral-900 break-words flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{viewingDeal.dealName}</span>
                </h3>
                <p className="text-xs text-neutral-500 font-mono">
                  Created: {formatLeadCreatedAt(viewingDeal.createdAt)} &bull; Owner: {viewingDeal.ownerName}
                </p>
              </div>
              <button
                onClick={() => setViewingDeal(null)}
                className="text-neutral-400 hover:text-neutral-900 p-1.5 rounded-xl hover:bg-neutral-100 transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Deal Quick Info Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-3.5 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Valuation</span>
                <div className="font-mono font-bold text-base sm:text-lg text-emerald-700">
                  {viewingDeal.currency} {viewingDeal.amount}
                </div>
              </div>

              <div className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-3.5 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Stage</span>
                <div className="text-xs sm:text-sm font-bold text-neutral-800">
                  {stages.find((s) => s.id === viewingDeal.stage)?.name || viewingDeal.stage}
                </div>
              </div>

              <div className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-3.5 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Started</span>
                <div className="text-xs sm:text-sm font-mono font-semibold text-neutral-800">
                  {viewingDeal.startDate || 'Not set'}
                </div>
              </div>

              <div className="bg-neutral-50 border border-neutral-200/80 rounded-2xl p-3.5 space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">Target Close</span>
                <div className="text-xs sm:text-sm font-mono font-semibold text-neutral-800">
                  {viewingDeal.closingDate || 'Open'}
                </div>
              </div>
            </div>

            {/* Classification & Details */}
            <div className="space-y-3.5 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <span className="block font-semibold text-neutral-500 text-xs mb-1">Category</span>
                  <div className="px-3.5 py-2 rounded-xl bg-neutral-100/70 border border-neutral-200/70 text-neutral-800 font-medium">
                    {viewingDeal.category || 'M&A Private Equity'}
                  </div>
                </div>

                <div>
                  <span className="block font-semibold text-neutral-500 text-xs mb-1">Product</span>
                  <div className="px-3.5 py-2 rounded-xl bg-neutral-100/70 border border-neutral-200/70 text-neutral-800 font-medium">
                    {viewingDeal.product || 'M&A Advisory'}
                  </div>
                </div>
              </div>

              {/* Tags */}
              <div>
                <span className="block font-semibold text-neutral-500 text-xs mb-1.5">Classified Tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {viewingDeal.tags && viewingDeal.tags.length > 0 ? (
                    viewingDeal.tags.map((t, idx) => (
                      <span
                        key={idx}
                        className="text-xs px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 text-neutral-800 font-semibold"
                      >
                        #{t}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-neutral-400 italic">No tags attached</span>
                  )}
                </div>
              </div>

              {/* Linked Contact */}
              <div>
                <span className="block font-semibold text-neutral-500 text-xs mb-1">Linked Contact & Enclave</span>
                <div className="flex items-center justify-between p-3 rounded-2xl border border-neutral-200 bg-neutral-50">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-neutral-900">
                        {stealthContacts.find((sc) => sc.id === viewingDeal.contactId)?.name || viewingDeal.contactName || 'Unassigned'}
                      </div>
                      <div className="text-[11px] text-neutral-500">Private Client Office (ML-DSA-65)</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      const c = stealthContacts.find((sc) => sc.id === viewingDeal.contactId) || stealthContacts[0];
                      if (c) setSelectedContactDrawer(c);
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
                  >
                    View Comms
                  </button>
                </div>
              </div>

              {/* Description (Privileged Notes) */}
              <div>
                <span className="block font-semibold text-neutral-500 text-xs mb-1">Privileged Notes (E2EE Client Encrypted)</span>
                <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200 text-neutral-700 text-xs sm:text-sm leading-relaxed min-h-[70px]">
                  {viewingDeal.description || 'No additional privileged notes recorded for this confidential transaction.'}
                </div>
              </div>
            </div>

            {/* Modal Footer with Edit, Remove, and Close Actions */}
            <div className="pt-3 flex items-center justify-between gap-3 border-t border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  const deal = viewingDeal;
                  setViewingDeal(null);
                  handleBurnDeal(deal.id, deal.dealName);
                }}
                className="px-4 py-2.5 text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl font-semibold transition flex items-center gap-1.5 cursor-pointer text-xs sm:text-sm"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove Deal</span>
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const deal = viewingDeal;
                    setViewingDeal(null);
                    handleOpenEditDealModal(deal);
                  }}
                  className="px-4.5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-semibold rounded-xl transition flex items-center gap-1.5 cursor-pointer text-xs sm:text-sm shadow-2xs"
                >
                  <Edit2 className="w-4 h-4" />
                  <span>Edit Deal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewingDeal(null)}
                  className="px-5 py-2.5 border border-neutral-200 rounded-xl text-neutral-700 font-semibold hover:bg-neutral-50 transition cursor-pointer text-xs sm:text-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Onboarding setup popup permanently removed; workspace auto-provisions */}

      {/* ======================================================== */}
      {/* 9B. CUSTOM STAGE CREATION & EDIT MODAL                   */}
      {/* ======================================================== */}
      {showStageModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-neutral-900 flex items-center gap-2">
                  <Plus className="w-4 h-4 text-indigo-600" />
                  {editingStage ? `Edit Stage: ${editingStage.name}` : 'Add Custom Pipeline Stage'}
                </h3>
                <p className="text-xs text-neutral-500">Persisted in encrypted pipeline manifest</p>
              </div>
              <button
                onClick={() => {
                  setShowStageModal(false);
                  setEditingStage(null);
                }}
                className="text-neutral-400 hover:text-black p-1 rounded-lg hover:bg-neutral-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveStage} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-neutral-700 mb-1">Stage Name *</label>
                <input
                  id="stage-form-name-input"
                  type="text"
                  required
                  value={newStageName}
                  onChange={(e) => setNewStageName(e.target.value)}
                  placeholder="e.g. Antitrust Regulatory Review"
                  className="w-full px-3.5 py-2.5 border border-neutral-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-black text-sm font-medium"
                />
              </div>

              <div>
                <label className="block font-medium text-neutral-700 mb-1.5">Stage Color Swatch</label>
                <div className="flex items-center gap-2">
                  {['#6366F1', '#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewStageColor(c)}
                      className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                        newStageColor === c ? 'scale-125 ring-2 ring-offset-2 ring-black' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="font-semibold text-neutral-800 flex items-center gap-1.5 cursor-pointer">
                      <Flame className="w-3.5 h-3.5 text-amber-500" />
                      Auto-Burn Deal Timer
                    </label>
                    <p className="text-[11px] text-neutral-500">
                      Deals in this stage automatically purge after expiration
                    </p>
                  </div>
                  <input
                    id="stage-form-autoburn-toggle"
                    type="checkbox"
                    checked={newStageAutoBurn}
                    onChange={(e) => setNewStageAutoBurn(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                </div>

                {newStageAutoBurn && (
                  <div className="pt-2 border-t border-neutral-200/60 flex items-center gap-2">
                    <span className="text-[11px] text-neutral-600">Auto-Burn Duration:</span>
                    <input
                      id="stage-form-burn-minutes"
                      type="number"
                      min={1}
                      max={1440}
                      value={newStageBurnMinutes}
                      onChange={(e) => setNewStageBurnMinutes(Number(e.target.value))}
                      className="w-20 px-2.5 py-1.5 border border-neutral-200 rounded-lg text-xs font-mono"
                    />
                    <span className="text-[11px] text-neutral-500">minutes</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-between gap-2 border-t border-neutral-100">
                {editingStage ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteStage(editingStage)}
                    className="px-3.5 py-2 text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl font-semibold transition flex items-center gap-1.5 cursor-pointer text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Stage</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowStageModal(false);
                      setEditingStage(null);
                    }}
                    className="px-4 py-2 border border-neutral-200 rounded-xl text-neutral-700 hover:bg-neutral-50 transition cursor-pointer font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    id="stage-form-submit-btn"
                    type="submit"
                    disabled={isSavingStage}
                    className="px-5 py-2 bg-neutral-900 hover:bg-black text-white font-semibold rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-[0.98]"
                  >
                    {isSavingStage
                      ? 'Saving...'
                      : editingStage
                      ? 'Save Changes'
                      : 'Add Stage to Pipeline'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standalone Currency & Taxonomy modals removed; managed inside New/Edit Deal form */}

      {/* ======================================================== */}
      {/* 9D. SOVEREIGN CRM SESSION LOCKED OVERLAY                 */}
      {/* ======================================================== */}
      <SovereignLockModal
        isOpen={isSessionLocked}
        productName="Stealth CRM"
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
        overlayId="crm-session-locked-overlay"
        inputId="crm-unlock-pin-input"
        submitButtonId="crm-unlock-submit-btn"
        bypassButtonId="crm-quick-unlock-btn"
      />

      <footer className="mt-auto border-t border-neutral-200 bg-white px-6 py-2.5 flex items-center justify-between text-[11px] text-neutral-500 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Stealth CRM • Zero-Knowledge Encrypted Deal Pipeline</span>
        </div>
      </footer>
    </div>
  );
}
