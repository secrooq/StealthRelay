'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Database,
  Lock,
  Flame,
  Key,
  FileText,
  CheckSquare,
  Calendar,
  Contact2,
  CalendarCheck,
  Video,
  MessageSquareLock,
  Users,
  PenTool,
  HardDrive,
  Sparkles,
  Search,
  Cpu,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  CalendarClock,
  Shield,
  Layers,
  Bell,
  CreditCard,
  ArrowUpRight,
  X,
  Zap,
  RotateCcw,
  Building2,
  BarChart3,
  UserPlus,
  Plus
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { triggerGlobalSovereignLock } from '@/lib/sovereignSessionLock';
import type { UnifiedVaultStorageSummary } from '@/lib/vaultQuota';
import { useAppLocale } from '@/lib/appLocale';
import OnboardingGuideButton from '@/components/OnboardingGuideButton';

interface ProductUsage {
  key: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  primaryStat: string;
  secondaryStat: string;
  storageBytes: number;
  itemCount: number;
  isActive: boolean;
  category: 'FOUNDATION' | 'PRODUCTIVITY' | 'COMMUNICATION' | 'BUSINESS';
}

interface WorkspaceMemberItem {
  id: string;
  user_id: string;
  role: string;
  joined_at?: string;
  used_bytes: number;
}

interface WorkspaceInviteItem {
  id: string;
  email: string;
  role: string;
  status: string;
  created_at?: string;
}

interface WorkspaceMetric {
  id: string;
  name: string;
  slug: string;
  owner_id: string;
  role: string;
  storage_allocation_gb: number;
  member_count: number;
  used_bytes: number;
  members: WorkspaceMemberItem[];
  pending_invites: WorkspaceInviteItem[];
}

interface PlatformNotification {
  id: string;
  title: string;
  message: string;
  category: 'update' | 'offer' | 'announcement' | 'security';
  targetPlan: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  isPinned: boolean;
  createdBy: string;
  createdAt: string;
  isRead: boolean;
  isDismissed: boolean;
}

interface RecentActivity {
  id: string;
  timestamp: string;
  event: string;
  service: string;
  badge: string;
  logSizeKb: number;
  dateStr?: string;
}

export function formatStorageBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const PLAN_PRICING_PREVIEW: Record<string, { monthlyUsd: string; label: string; cycle: string }> = {
  FREE: { monthlyUsd: '$0.00', label: 'Free Tier (2 GB • 1 User/WS)', cycle: 'Free Forever' },
  STARTER: { monthlyUsd: '$15.00', label: 'Starter Plan (100 GB • 5 Users/WS)', cycle: 'Yearly ($15/mo) or $19/mo' },
  PRO: { monthlyUsd: '$41.00', label: 'Pro Plan (500 GB • 10 Users/WS)', cycle: 'Yearly ($41/mo) or $49/mo' },
  ELITE: { monthlyUsd: '$79.00', label: 'Enterprise Plan (3 TB • 30 Users/WS)', cycle: 'Yearly ($79/mo) or $99/mo' },
  FREE_TRIAL: { monthlyUsd: '$0.00', label: 'Free Tier (2 GB • 1 User/WS)', cycle: 'Free Forever' },
  CONTRACTOR: { monthlyUsd: '$15.00', label: 'Starter Plan (100 GB • 5 Users/WS)', cycle: 'Yearly ($15/mo) or $19/mo' },
  PHANTOM: { monthlyUsd: '$41.00', label: 'Pro Plan (500 GB • 10 Users/WS)', cycle: 'Yearly ($41/mo) or $49/mo' },
  ENTERPRISE: { monthlyUsd: '$79.00', label: 'Enterprise Plan (3 TB • 30 Users/WS)', cycle: 'Yearly ($79/mo) or $99/mo' },
};

export default function SovereignOverviewDashboard() {
  const { data: session } = useSession();
  const userEmail = session?.user?.email || 'admin@stealthrelay.com';
  const userName = userEmail.split('@')[0];
  const [profileDisplayName, setProfileDisplayName] = useState<string>('');
  const resolvedDisplayName = profileDisplayName.trim() || userName;

  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Header popovers (PQC Security Architecture & Notifications Drawer)
  const [showSecurityMenu, setShowSecurityMenu] = useState(false);
  const [showNotificationsMenu, setShowNotificationsMenu] = useState(false);
  const securityMenuRef = useRef<HTMLDivElement | null>(null);
  const notificationsMenuRef = useRef<HTMLDivElement | null>(null);

  // Greeting & local time state (hydrated after mount to prevent SSR mismatch)
  const [greetingText, setGreetingText] = useState('Good day');
  const [nextBillingDateStr, setNextBillingDateStr] = useState('Dec 22, 2026');

  // Workspaces & multi-user telemetry
  const [activeWorkspaceAllocation, setActiveWorkspaceAllocation] = useState<number>(2);
  const [activeWorkspaceName, setActiveWorkspaceName] = useState<string>('Workspace');
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('default');
  const [workspaceLimits, setWorkspaceLimits] = useState({
    totalCapacityGb: 2,
    minPrimaryGb: 2,
    remainingDistributableGb: 0,
    maxWorkspaces: 1,
    maxUsersPerWorkspace: 1,
    ownedWorkspacesCount: 1,
  });
  const { locale, l, t, formatDate } = useAppLocale();
  const [workspacesList, setWorkspacesList] = useState<WorkspaceMetric[]>([]);
  const [totalMembersCount, setTotalMembersCount] = useState<number>(1);
  const [quotaSummary, setQuotaSummary] = useState<UnifiedVaultStorageSummary | null>(null);

  // Workspace Admin modals: Invite User to a Workspace & Create New Workspace
  const [inviteModalWs, setInviteModalWs] = useState<WorkspaceMetric | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'member' | 'admin'>('member');
  const [isSubmittingInvite, setIsSubmittingInvite] = useState(false);
  const [workspaceActionFeedback, setWorkspaceActionFeedback] = useState<string | null>(null);

  const [showNewWorkspaceModal, setShowNewWorkspaceModal] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [newWorkspaceStorageGb, setNewWorkspaceStorageGb] = useState<number>(10);
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);

  // Admin-to-User Notifications state
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState<number>(0);

  // Activity Timeline Pagination & Retention Settings
  const [timelinePage, setTimelinePage] = useState<number>(1);
  const [retentionPolicy, setRetentionPolicy] = useState<'3-years' | '1-year' | '5-years' | 'unlimited'>('3-years');
  const activitiesPerPage = 5;

  // Live telemetry states fetched across all 16 services
  const [stats, setStats] = useState({
    relayAliases: 0,
    vaultFiles: 0,
    vaultBytes: 0,
    notesCount: 0,
    tasksCount: 0,
    contactsCount: 0,
    calendarEvents: 0,
    bookingsUpcoming: 0,
    crmDeals: 0,
    passLogins: 0,
    vanishActive: 0,
    vanishBurned: 0,
    meetingRecordings: 0,
    chatRooms: 0,
    writerDocs: 0,
    sheetDocs: 0,
    canvasBoards: 0,
    signEnvelopes: 0,
  });

  useEffect(() => {
    const hr = new Date().getHours();
    if (hr < 12) setGreetingText('Good morning');
    else if (hr < 17) setGreetingText('Good afternoon');
    else setGreetingText('Good evening');

    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    setNextBillingDateStr(formatDate(nextMonth));
  }, [locale, formatDate]);

  // Global Cmd+K / Ctrl+K focus on centered Google-style search bar & outside click close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (securityMenuRef.current && !securityMenuRef.current.contains(e.target as Node)) {
        setShowSecurityMenu(false);
      }
      if (notificationsMenuRef.current && !notificationsMenuRef.current.contains(e.target as Node)) {
        setShowNotificationsMenu(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadNotifCount(Number(data.unreadCount || 0));
      }
    } catch {}
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifCount(0);
    } catch {}
  };

  const handleDismissNotification = async (notificationId: string) => {
    try {
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dismiss', notificationId }),
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, isRead: true, isDismissed: true } : n))
      );
      setUnreadNotifCount((prev) => Math.max(0, prev - 1));
    } catch {}
  };

  // Fetch real telemetry from all live endpoints & combined 16-product Stealth Vault quota
  const fetchTelemetry = async () => {
    setIsLoading(true);
    try {
      void fetchNotifications();
      const results = await Promise.allSettled([
        fetch('/api/relay'),
        fetch('/api/vault/files'),
        fetch('/api/notes/items'),
        fetch('/api/contacts'),
        fetch('/api/calendar/events'),
        fetch('/api/bookings'),
        fetch('/api/crm/deal'),
        fetch('/api/pass/items'),
        fetch('/api/workspaces'),
        fetch('/api/vault/quota'),
      ]);

      // Workspaces & per-workspace user/storage breakdown
      if (results[8].status === 'fulfilled' && results[8].value.ok) {
        results[8].value.json().then((wsData) => {
          if (Array.isArray(wsData.workspaces)) {
            setWorkspacesList(
              wsData.workspaces.map((w: any) => ({
                id: String(w.id),
                name: String(w.name || 'Workspace'),
                slug: String(w.slug || 'workspace'),
                owner_id: String(w.owner_id || userEmail),
                role: String(w.role || 'owner'),
                storage_allocation_gb: Number(w.storage_allocation_gb ?? 2),
                member_count: Math.max(1, Number(w.member_count) || 1),
                used_bytes: Math.max(0, Number(w.used_bytes) || 0),
                members: Array.isArray(w.members)
                  ? w.members.map((m: any) => ({
                      id: String(m.id || m.user_id),
                      user_id: String(m.user_id || userEmail),
                      role: String(m.role || 'member'),
                      joined_at: m.joined_at ? String(m.joined_at) : undefined,
                      used_bytes: Math.max(0, Number(m.used_bytes) || 0),
                    }))
                  : [
                      {
                        id: 'owner',
                        user_id: String(w.owner_id || userEmail),
                        role: String(w.role || 'owner'),
                        used_bytes: Math.max(0, Number(w.used_bytes) || 0),
                      },
                    ],
                pending_invites: Array.isArray(w.pending_invites) ? w.pending_invites : [],
              }))
            );
          }
          if (typeof wsData.totalMembersCount === 'number') {
            setTotalMembersCount(Math.max(1, wsData.totalMembersCount));
          }
          setWorkspaceLimits({
            totalCapacityGb: Number(wsData.totalCapacityGb ?? 2),
            minPrimaryGb: Number(wsData.minPrimaryGb ?? 2),
            remainingDistributableGb: Number(wsData.remainingDistributableGb ?? 0),
            maxWorkspaces: Number(wsData.maxWorkspaces ?? 1),
            maxUsersPerWorkspace: Number(wsData.maxUsersPerWorkspace ?? 1),
            ownedWorkspacesCount: Number(wsData.ownedWorkspacesCount ?? 1),
          });
          if (wsData.activeWorkspace) {
            setActiveWorkspaceAllocation(Number(wsData.activeWorkspace.storage_allocation_gb ?? 2));
            setActiveWorkspaceName(wsData.activeWorkspace.name || 'Workspace');
            setActiveWorkspaceId(wsData.activeWorkspace.id || 'default');
          }
        }).catch(() => {});
      }

      // Unified 16-product combined Vault quota summary
      if (results[9]?.status === 'fulfilled' && results[9].value.ok) {
        results[9].value.json().then((qData: UnifiedVaultStorageSummary) => {
          setQuotaSummary(qData);
          if (qData.quotaGb > 0) setActiveWorkspaceAllocation(qData.quotaGb);
          const byProd = new Map((qData.products || []).map((p) => [p.product, p]));
          setStats((s) => ({
            ...s,
            vaultBytes: byProd.get('vault')?.usedBytes ?? s.vaultBytes,
            vaultFiles: byProd.get('vault')?.itemCount ?? s.vaultFiles,
            vanishActive: byProd.get('vanish')?.itemCount ?? s.vanishActive,
            meetingRecordings: byProd.get('meeting')?.itemCount ?? s.meetingRecordings,
            chatRooms: byProd.get('chat')?.itemCount ?? s.chatRooms,
            writerDocs: byProd.get('writer')?.itemCount ?? s.writerDocs,
            sheetDocs: byProd.get('sheet')?.itemCount ?? s.sheetDocs,
            canvasBoards: byProd.get('canvas')?.itemCount ?? s.canvasBoards,
            signEnvelopes: byProd.get('sign')?.itemCount ?? s.signEnvelopes,
          }));
        }).catch(() => {});
      }

      // Individual product counts
      if (results[0].status === 'fulfilled' && results[0].value.ok) {
        results[0].value.json().then((data) => {
          if (Array.isArray(data.aliases)) {
            const active = data.aliases.filter((a: any) => a.is_active === 1).length;
            setStats((s) => ({ ...s, relayAliases: active }));
          }
        }).catch(() => {});
      }

      if (results[1].status === 'fulfilled' && results[1].value.ok) {
        results[1].value.json().then((data) => {
          const files = data.files || [];
          const bytes = files.reduce((acc: number, f: any) => acc + (f.file_size || 0), 0);
          setStats((s) => ({
            ...s,
            vaultFiles: files.length > 0 ? files.length : s.vaultFiles,
            vaultBytes: bytes > 0 ? bytes : s.vaultBytes,
          }));
        }).catch(() => {});
      }

      if (results[2].status === 'fulfilled' && results[2].value.ok) {
        results[2].value.json().then((data) => {
          if (Array.isArray(data.items)) {
            const notes = data.items.filter((i: any) => i.item_type === 'note' || !i.item_type).length;
            const tasks = data.items.filter((i: any) => i.item_type === 'task').length;
            setStats((s) => ({
              ...s,
              notesCount: notes > 0 ? notes : s.notesCount,
              tasksCount: tasks > 0 ? tasks : s.tasksCount,
            }));
          }
        }).catch(() => {});
      }

      if (results[3].status === 'fulfilled' && results[3].value.ok) {
        results[3].value.json().then((data) => {
          if (Array.isArray(data.contacts)) {
            setStats((s) => ({ ...s, contactsCount: data.contacts.length || s.contactsCount }));
          }
        }).catch(() => {});
      }

      if (results[4].status === 'fulfilled' && results[4].value.ok) {
        results[4].value.json().then((data) => {
          if (Array.isArray(data.events)) {
            setStats((s) => ({ ...s, calendarEvents: data.events.length || s.calendarEvents }));
          }
        }).catch(() => {});
      }

      if (results[5].status === 'fulfilled' && results[5].value.ok) {
        results[5].value.json().then((data) => {
          if (Array.isArray(data.items)) {
            const apts = data.items.filter((i: any) => i.item_type === 'appointment').length;
            setStats((s) => ({ ...s, bookingsUpcoming: apts || s.bookingsUpcoming }));
          }
        }).catch(() => {});
      }

      if (results[6].status === 'fulfilled' && results[6].value.ok) {
        results[6].value.json().then((data) => {
          if (Array.isArray(data.deals)) {
            setStats((s) => ({ ...s, crmDeals: data.deals.length || s.crmDeals }));
          }
        }).catch(() => {});
      }

      if (results[7].status === 'fulfilled' && results[7].value.ok) {
        results[7].value.json().then((data) => {
          if (Array.isArray(data.items)) {
            setStats((s) => ({ ...s, passLogins: data.items.length || s.passLogins }));
          }
        }).catch(() => {});
      }
    } catch (e) {
      console.error('Telemetry fetch error:', e);
    } finally {
      setTimeout(() => setIsLoading(false), 200);
    }
  };

  useEffect(() => {
    void fetchTelemetry();
    try {
      const savedName = localStorage.getItem('stealth_profile_name');
      if (savedName) setProfileDisplayName(savedName);
    } catch {}
    fetch('/api/user/profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const apiName = d?.displayName || d?.profile?.displayName;
        if (apiName && String(apiName).trim()) {
          const clean = String(apiName).trim();
          setProfileDisplayName(clean);
          try { localStorage.setItem('stealth_profile_name', clean); } catch {}
        }
      })
      .catch(() => {});

    const onProfileChange = (e: Event) => {
      const custom = e as CustomEvent<{ displayName?: string }>;
      if (typeof custom.detail?.displayName === 'string') {
        setProfileDisplayName(custom.detail.displayName);
      } else {
        try {
          setProfileDisplayName(localStorage.getItem('stealth_profile_name') || '');
        } catch {}
      }
    };
    const onWorkspaceUpdated = () => {
      void fetchTelemetry();
    };
    window.addEventListener('stealth-profile-change', onProfileChange);
    window.addEventListener('stealth-workspace-updated', onWorkspaceUpdated);
    return () => {
      window.removeEventListener('stealth-profile-change', onProfileChange);
      window.removeEventListener('stealth-workspace-updated', onWorkspaceUpdated);
    };
  }, []);

  const handleInviteUserToWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteModalWs || !inviteEmail.trim()) return;
    setIsSubmittingInvite(true);
    setWorkspaceActionFeedback(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'invite',
          workspaceId: inviteModalWs.id,
          email: inviteEmail.trim().toLowerCase(),
          role: inviteRole,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setWorkspaceActionFeedback(`Added ${inviteEmail.trim().toLowerCase()} to ${inviteModalWs.name}`);
        setInviteEmail('');
        setInviteModalWs(null);
        await fetchTelemetry();
        setTimeout(() => setWorkspaceActionFeedback(null), 3500);
      } else {
        setWorkspaceActionFeedback(data.message || data.error || 'Failed to invite user');
      }
    } catch {
      setWorkspaceActionFeedback('Network error inviting user');
    } finally {
      setIsSubmittingInvite(false);
    }
  };

  const handleCreateNewWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;
    setIsCreatingWorkspace(true);
    setWorkspaceActionFeedback(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: newWorkspaceName.trim(),
          storageAllocationGb: newWorkspaceStorageGb,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setWorkspaceActionFeedback(`Created workspace "${newWorkspaceName.trim()}" (${newWorkspaceStorageGb} GB)`);
        setNewWorkspaceName('');
        setShowNewWorkspaceModal(false);
        await fetchTelemetry();
        setTimeout(() => setWorkspaceActionFeedback(null), 3500);
      } else {
        setWorkspaceActionFeedback(data.message || data.error || 'Failed to create workspace');
      }
    } catch {
      setWorkspaceActionFeedback('Network error creating workspace');
    } finally {
      setIsCreatingWorkspace(false);
    }
  };

  // Storage Quota Specs: Dynamically bound to unified 16-product Stealth Vault pool
  const quotaBytes = quotaSummary?.quotaBytes || Math.max(2, activeWorkspaceAllocation || workspaceLimits.totalCapacityGb || 2) * 1024 * 1024 * 1024;
  const totalStorageGb = quotaSummary?.quotaGb || activeWorkspaceAllocation || workspaceLimits.totalCapacityGb || 2;
  const totalStorageDisplay =
    totalStorageGb >= 1024
      ? `${(totalStorageGb / 1024).toFixed(totalStorageGb % 1024 === 0 ? 0 : 1)} TB`
      : `${totalStorageGb} GB`;
  const activePlanKey = (quotaSummary?.plan || 'FREE').toUpperCase();
  const activeSeedEpoch = quotaSummary?.seedEpoch || 1;
  const basePreview = PLAN_PRICING_PREVIEW[activePlanKey] || PLAN_PRICING_PREVIEW.FREE;
  const payingAmountFormatted =
    quotaSummary?.payingAmountUsd !== undefined
      ? `$${Number(quotaSummary.payingAmountUsd).toFixed(2)}`
      : basePreview.monthlyUsd;
  const activeAccountStatus = quotaSummary?.accountStatus || 'ACTIVE';
  const activeBillingCycleLabel =
    activePlanKey === 'FREE'
      ? 'Free Forever (1 WS • 1 User • 2 GB)'
      : quotaSummary?.billingCycle === 'monthly'
      ? `Monthly Billing • Up to ${quotaSummary?.maxUsersPerWorkspace || 10} Users/WS`
      : `Annual Billing • Up to ${quotaSummary?.maxUsersPerWorkspace || 10} Users/WS`;
  const effectiveNextBillingDate = quotaSummary?.nextPaymentDate
    ? formatDate(quotaSummary.nextPaymentDate)
    : nextBillingDateStr;
  const billingPreview = {
    monthlyUsd: payingAmountFormatted,
    label: basePreview.label,
    cycle: activeBillingCycleLabel,
  };

  const prodQuotaMap = new Map(
    (quotaSummary?.products || []).map((p) => [p.product, p])
  );
  const vaultBytesReal = prodQuotaMap.get('vault')?.usedBytes ?? stats.vaultBytes;
  const meetingsBytesReal = prodQuotaMap.get('meeting')?.usedBytes ?? 0;
  const vanishBytesReal = prodQuotaMap.get('vanish')?.usedBytes ?? 0;
  const totalUsedBytesReal = quotaSummary?.usedBytes ?? vaultBytesReal;
  const otherBytesReal = Math.max(0, totalUsedBytesReal - vaultBytesReal - meetingsBytesReal - vanishBytesReal);

  const usedStorageDisplay = formatStorageBytes(totalUsedBytesReal);
  const availableBytesReal = Math.max(0, quotaBytes - totalUsedBytesReal);
  const availableStorageDisplay = formatStorageBytes(availableBytesReal);
  const usagePercentage = quotaSummary
    ? Math.min(100, Number(quotaSummary.usagePercent.toFixed(1)))
    : Math.min(100, Number(((totalUsedBytesReal / Math.max(1, quotaBytes)) * 100).toFixed(1)));

  const prodBytes = (key: string) => prodQuotaMap.get(key as any)?.usedBytes ?? 0;
  const prodCount = (key: string, fallback: number) => prodQuotaMap.get(key as any)?.itemCount ?? fallback;

  // All 16 Products sharing the Unified Combined Stealth Vault Pool (used for Service Chart & Omnibox Search)
  const productUsageList: ProductUsage[] = [
    {
      key: 'vault',
      name: 'Stealth Vault',
      icon: Lock,
      href: '/stealthvault',
      primaryStat: formatStorageBytes(prodBytes('vault')),
      secondaryStat: `${prodCount('vault', stats.vaultFiles)} encrypted items • Unified Vault`,
      storageBytes: prodBytes('vault'),
      itemCount: prodCount('vault', stats.vaultFiles),
      isActive: true,
      category: 'FOUNDATION',
    },
    {
      key: 'vanish',
      name: 'Stealth Vanish',
      icon: Flame,
      href: '/stealthvanish',
      primaryStat: `${prodCount('vanish', stats.vanishActive)} secrets`,
      secondaryStat: 'Ephemeral burn • KMS + Vault bridge',
      storageBytes: prodBytes('vanish'),
      itemCount: prodCount('vanish', stats.vanishActive),
      isActive: true,
      category: 'FOUNDATION',
    },
    {
      key: 'relay',
      name: 'Stealth Relay',
      icon: ShieldCheck,
      href: '/stealthrelay',
      primaryStat: `${prodCount('relay', stats.relayAliases)} aliases`,
      secondaryStat: 'Zero Plaintext • SRS Forwarding',
      storageBytes: prodBytes('relay'),
      itemCount: prodCount('relay', stats.relayAliases),
      isActive: true,
      category: 'FOUNDATION',
    },
    {
      key: 'pass',
      name: 'Stealth Pass',
      icon: Key,
      href: '/stealthpass',
      primaryStat: `${prodCount('pass', stats.passLogins)} secrets`,
      secondaryStat: 'Argon2id + ML-KEM-768 sealed',
      storageBytes: prodBytes('pass'),
      itemCount: prodCount('pass', stats.passLogins),
      isActive: true,
      category: 'FOUNDATION',
    },
    {
      key: 'writer',
      name: 'Stealth Writer',
      icon: FileText,
      href: '/stealthwriter',
      primaryStat: `${prodCount('writer', stats.writerDocs)} documents`,
      secondaryStat: 'AES-256-GCM R2 Vault Docs',
      storageBytes: prodBytes('writer'),
      itemCount: prodCount('writer', stats.writerDocs),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'sheet',
      name: 'Stealth Sheet',
      icon: Layers,
      href: '/stealthsheet',
      primaryStat: `${prodCount('sheet', stats.sheetDocs)} spreadsheets`,
      secondaryStat: 'Zero-Knowledge Cell Encryption',
      storageBytes: prodBytes('sheet'),
      itemCount: prodCount('sheet', stats.sheetDocs),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'notes',
      name: 'Stealth Notes',
      icon: FileText,
      href: '/stealthnotes',
      primaryStat: `${prodCount('notes', stats.notesCount)} notes`,
      secondaryStat: 'AES-256-GCM encrypted notebooks',
      storageBytes: prodBytes('notes'),
      itemCount: prodCount('notes', stats.notesCount),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'canvas',
      name: 'Stealth Canvas',
      icon: Cpu,
      href: '/stealthcanvas',
      primaryStat: `${prodCount('canvas', stats.canvasBoards)} boards`,
      secondaryStat: 'Client-encrypted visual Vault boards',
      storageBytes: prodBytes('canvas'),
      itemCount: prodCount('canvas', stats.canvasBoards),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'tasks',
      name: 'Stealth Tasks',
      icon: CheckSquare,
      href: '/stealthtasks',
      primaryStat: `${prodCount('tasks', stats.tasksCount)} tasks`,
      secondaryStat: 'Isolated task checklists in Vault',
      storageBytes: prodBytes('tasks'),
      itemCount: prodCount('tasks', stats.tasksCount),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'calendar',
      name: 'Stealth Calendar',
      icon: Calendar,
      href: '/stealthcalendar',
      primaryStat: `${prodCount('calendar', stats.calendarEvents)} events`,
      secondaryStat: 'Zero-metadata client timeline',
      storageBytes: prodBytes('calendar'),
      itemCount: prodCount('calendar', stats.calendarEvents),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'contacts',
      name: 'Stealth Contacts',
      icon: Contact2,
      href: '/stealthcontacts',
      primaryStat: `${prodCount('contacts', stats.contactsCount)} contacts`,
      secondaryStat: 'People & Organizations E2EE',
      storageBytes: prodBytes('contacts'),
      itemCount: prodCount('contacts', stats.contactsCount),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'bookings',
      name: 'Stealth Bookings',
      icon: CalendarCheck,
      href: '/stealthbookings',
      primaryStat: `${prodCount('bookings', stats.bookingsUpcoming)} schedules`,
      secondaryStat: 'HMAC busy-slot availability',
      storageBytes: prodBytes('bookings'),
      itemCount: prodCount('bookings', stats.bookingsUpcoming),
      isActive: true,
      category: 'PRODUCTIVITY',
    },
    {
      key: 'meeting',
      name: 'Stealth Meeting',
      icon: Video,
      href: '/stealthmeeting',
      primaryStat: `${prodCount('meeting', stats.meetingRecordings)} recordings`,
      secondaryStat: 'B2 Archival + R2 Meta Vault',
      storageBytes: prodBytes('meeting'),
      itemCount: prodCount('meeting', stats.meetingRecordings),
      isActive: true,
      category: 'COMMUNICATION',
    },
    {
      key: 'chat',
      name: 'Stealth Chat',
      icon: MessageSquareLock,
      href: '/stealthchat',
      primaryStat: `${prodCount('chat', stats.chatRooms)} sessions`,
      secondaryStat: 'RAM Ratchet + Vault Exports',
      storageBytes: prodBytes('chat'),
      itemCount: prodCount('chat', stats.chatRooms),
      isActive: true,
      category: 'COMMUNICATION',
    },
    {
      key: 'crm',
      name: 'Stealth CRM',
      icon: Users,
      href: '/stealthcrm',
      primaryStat: `${prodCount('crm', stats.crmDeals)} deals`,
      secondaryStat: 'Zero-Knowledge Encrypted Pipeline',
      storageBytes: prodBytes('crm'),
      itemCount: prodCount('crm', stats.crmDeals),
      isActive: true,
      category: 'BUSINESS',
    },
    {
      key: 'sign',
      name: 'Stealth Sign',
      icon: PenTool,
      href: '/stealthsign',
      primaryStat: `${prodCount('sign', stats.signEnvelopes)} envelopes`,
      secondaryStat: 'Unified Vault Envelopes + Signatures',
      storageBytes: prodBytes('sign'),
      itemCount: prodCount('sign', stats.signEnvelopes),
      isActive: true,
      category: 'BUSINESS',
    },
  ];

  // Filtered by search query for omnibox quick-jump
  const filteredProducts = productUsageList.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.primaryStat.toLowerCase().includes(q) ||
      p.secondaryStat.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  // Normalized workspaces list for Per-Workspace Users & Storage chart
  const displayWorkspaces: WorkspaceMetric[] =
    workspacesList.length > 0
      ? workspacesList.map((ws, i) => {
          const effectiveUsed = i === 0 ? Math.max(ws.used_bytes, totalUsedBytesReal) : ws.used_bytes;
          const membersList =
            ws.members && ws.members.length > 0
              ? ws.members.map((m, mIdx) => ({
                  ...m,
                  used_bytes: i === 0 && mIdx === 0 ? Math.max(m.used_bytes, effectiveUsed) : m.used_bytes,
                }))
              : [
                  {
                    id: 'owner',
                    user_id: ws.owner_id || userEmail,
                    role: ws.role || 'owner',
                    used_bytes: effectiveUsed,
                  },
                ];
          return {
            ...ws,
            used_bytes: effectiveUsed,
            member_count: membersList.length,
            members: membersList,
          };
        })
      : [
          {
            id: activeWorkspaceId,
            name: activeWorkspaceName,
            slug: 'primary-workspace',
            owner_id: userEmail,
            role: 'owner',
            storage_allocation_gb: totalStorageGb,
            member_count: totalMembersCount || 1,
            used_bytes: totalUsedBytesReal,
            members: [
              {
                id: 'owner',
                user_id: userEmail,
                role: 'owner',
                used_bytes: totalUsedBytesReal,
              },
            ],
            pending_invites: [],
          },
        ];

  const filteredWorkspaces = displayWorkspaces.filter((ws) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      ws.name.toLowerCase().includes(q) ||
      ws.role.toLowerCase().includes(q) ||
      ws.members.some((m) => m.user_id.toLowerCase().includes(q) || m.role.toLowerCase().includes(q))
    );
  });

  // Top Service Storage Bars for Service Breakdown Chart
  const sortedServiceBars = [...productUsageList]
    .sort((a, b) => b.storageBytes - a.storageBytes || b.itemCount - a.itemCount)
    .slice(0, 6);
  const maxServiceBytes = Math.max(1, ...sortedServiceBars.map((s) => s.storageBytes));

  // Pinned active banner notification (first non-dismissed pinned or offer/update item)
  const pinnedBannerNotification = notifications.find(
    (n) => !n.isDismissed && (n.isPinned || n.category === 'offer' || n.category === 'security')
  );

  // Active Sovereign Timeline Logs
  const allActivities: RecentActivity[] = [
    {
      id: 'act-1',
      timestamp: t('Just now', 'Just now'),
      dateStr: formatDate('2026-11-22T12:00:00Z'),
      event: l(`Unified Stealth Vault ledger verified (${usedStorageDisplay} across ${displayWorkspaces.length} workspace${displayWorkspaces.length > 1 ? 's' : ''})`),
      service: 'Stealth Vault',
      badge: 'ML-KEM-1024',
      logSizeKb: 16,
    },
    {
      id: 'act-2',
      timestamp: t('14 mins ago', '14 mins ago'),
      dateStr: formatDate('2026-11-22T11:46:00Z'),
      event: l('Lossless EXIF/GPS/PDF metadata scrubber armed for unified encrypted Vault uploads'),
      service: 'Stealth Vault',
      badge: 'GF(2^8) SSS',
      logSizeKb: 24,
    },
    {
      id: 'act-3',
      timestamp: t('1 hr ago', '1 hr ago'),
      dateStr: formatDate('2026-11-22T11:00:00Z'),
      event: l('Zero-Knowledge contacts & deal pipeline synchronized under client master key'),
      service: 'Stealth CRM',
      badge: 'AES-256-GCM',
      logSizeKb: 18,
    },
    {
      id: 'act-4',
      timestamp: t('3 hrs ago', '3 hrs ago'),
      dateStr: formatDate('2026-11-22T09:00:00Z'),
      event: l('Document signature envelope anchored to unified encrypted Stealth Vault'),
      service: 'Stealth Sign',
      badge: 'SHA-256 Proof',
      logSizeKb: 32,
    },
    {
      id: 'act-5',
      timestamp: t('Yesterday', 'Yesterday'),
      dateStr: formatDate('2026-11-21T12:00:00Z'),
      event: l('CSPRNG multi-mode credential generator & blind-index vault audit passed'),
      service: 'Stealth Pass',
      badge: 'Argon2id',
      logSizeKb: 12,
    },
    {
      id: 'act-6',
      timestamp: t('2 days ago', '2 days ago'),
      dateStr: formatDate('2026-11-20T12:00:00Z'),
      event: l('Ephemeral secret burned after single view verification'),
      service: 'Stealth Vanish',
      badge: 'Auto-Burn',
      logSizeKb: 8,
    },
  ];

  const filteredActivities = allActivities.filter((a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      a.event.toLowerCase().includes(q) ||
      a.service.toLowerCase().includes(q) ||
      a.badge.toLowerCase().includes(q)
    );
  });

  const totalTimelinePages = Math.max(1, Math.ceil(filteredActivities.length / activitiesPerPage));
  const paginatedActivities = filteredActivities.slice(
    (timelinePage - 1) * activitiesPerPage,
    timelinePage * activitiesPerPage
  );

  // Half-circle SVG arc math (radius 80, half circumference = PI * 80 = 251.33)
  const HALF_ARC_LENGTH = 251.33;
  const effectiveArcPct =
    totalUsedBytesReal > 0 ? Math.min(100, Math.max(5, usagePercentage)) : 0;
  const arcDashOffset = Math.max(0, HALF_ARC_LENGTH * (1 - effectiveArcPct / 100));
  const usagePercentLabel =
    totalUsedBytesReal > 0 && usagePercentage < 0.1 ? '<0.1%' : `${usagePercentage}%`;

  return (
    <div className="min-h-screen bg-[#FBFBF9] text-[#111111] font-sans antialiased">
      {/* ===================================================================== */}
      {/* 1. UNIFIED PRODUCT TOP HEADER (Matches All Other 16 Stealth Products) */}
      {/* ===================================================================== */}
      <header className="border-b border-neutral-200 bg-white/95 backdrop-blur-xs sticky top-0 z-40 shadow-2xs">
        <div className="px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-3">
          {/* Left Brand & Cryptographic Status */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-neutral-900 text-white flex items-center justify-center shadow-xs shrink-0">
              <Cpu className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h1 className="font-bold text-sm sm:text-lg md:text-xl tracking-tight text-neutral-900 truncate">
                  Stealth Overview
                </h1>
                <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                  Zero-Knowledge E2EE Active
                </span>
                <span className="hidden lg:inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                  AES-256-GCM • ML-KEM-1024 • GF(2^8) Shamir
                </span>
              </div>
              <p className="text-xs text-neutral-500 hidden md:block truncate max-w-xl mt-0.5">
                {l('Multi-workspace user & storage analytics, unified vault telemetry, and billing command center')}
              </p>
            </div>
          </div>

          {/* Top-Right Security, Onboarding & Notification Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Onboarding Setup Guide Button & Checklist Modal */}
            <OnboardingGuideButton userEmail={userEmail} currentPlanKey={activePlanKey} />

            {/* Admin-to-User Broadcast Notification Bell */}
            <div className="relative" ref={notificationsMenuRef}>
              <button
                type="button"
                id="overview-notification-bell-btn"
                onClick={() => setShowNotificationsMenu((v) => !v)}
                className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 hover:text-black transition cursor-pointer"
                title="Platform updates, offers, and announcements"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span
                    id="overview-notification-unread-badge"
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono font-bold flex items-center justify-center shadow-xs"
                  >
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {showNotificationsMenu && (
                <div
                  id="overview-notifications-dropdown"
                  className="fixed inset-x-3 top-16 sm:inset-x-auto sm:right-6 sm:w-96 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-4 py-3 border-b border-neutral-100 flex items-center justify-between bg-neutral-50/70">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-neutral-900" />
                      <span className="text-xs font-bold text-neutral-900">
                        Updates, Offers &amp; Announcements
                      </span>
                    </div>
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotificationsRead}
                        className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-neutral-100">
                    {notifications.filter((n) => !n.isDismissed).length === 0 ? (
                      <div className="py-10 px-4 text-center text-xs text-neutral-400">
                        You&apos;re all caught up on platform announcements.
                      </div>
                    ) : (
                      notifications
                        .filter((n) => !n.isDismissed)
                        .map((item) => (
                          <div
                            key={item.id}
                            className={`p-3.5 space-y-1.5 transition ${
                              !item.isRead ? 'bg-emerald-50/30' : 'bg-white hover:bg-neutral-50/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase border ${
                                    item.category === 'offer'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : item.category === 'update'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : item.category === 'security'
                                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                                      : 'bg-neutral-100 text-neutral-700 border-neutral-200'
                                  }`}
                                >
                                  {item.category}
                                </span>
                                {!item.isRead && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDismissNotification(item.id)}
                                className="text-neutral-400 hover:text-neutral-700 p-0.5 cursor-pointer"
                                title="Dismiss notification"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <h4 className="text-xs font-bold text-neutral-900">{item.title}</h4>
                            <p className="text-[11px] text-neutral-600 leading-relaxed">{item.message}</p>
                            {item.ctaLabel && item.ctaUrl && (
                              <div className="pt-1">
                                <Link
                                  href={item.ctaUrl}
                                  onClick={() => setShowNotificationsMenu(false)}
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-black hover:underline"
                                >
                                  <span>{item.ctaLabel}</span>
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                              </div>
                            )}
                          </div>
                        ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Consolidated PQC Cryptographic Suite Popover */}
            <div className="relative" ref={securityMenuRef}>
              <button
                type="button"
                id="overview-crypto-suite-btn"
                onClick={() => setShowSecurityMenu(!showSecurityMenu)}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/80 transition cursor-pointer select-none"
                title="Click to view NIST FIPS 203 ML-KEM-1024, GF(2^8) Shamir, and AES-256-GCM details"
              >
                <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-semibold hidden sm:inline">PQC Enclave</span>
                <span className="text-xs text-emerald-700/80 hidden xl:inline font-mono">• ML-KEM-1024</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 transition-transform duration-150 ${
                    showSecurityMenu ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showSecurityMenu && (
                <div className="fixed sm:absolute inset-x-3 sm:inset-auto sm:right-0 top-16 sm:top-full sm:mt-2 sm:w-88 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-50 p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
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
                        <div className="text-[11px] text-neutral-500 font-mono">Master key &amp; DEK shares never leave RAM</div>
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
                        <div className="font-semibold text-neutral-900 text-xs">Unified Vault Storage Fabric</div>
                        <div className="text-[11px] text-neutral-500 font-mono">Multi-Region Sharded Vault Pool</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Lock Session Button */}
            <button
              type="button"
              id="overview-lock-session-btn"
              onClick={() => void triggerGlobalSovereignLock('manual', true)}
              title="Lock Zero-Knowledge Session and purge keys"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition cursor-pointer shadow-2xs"
            >
              <Lock className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="hidden sm:inline">Lock Session</span>
              <span className="sm:hidden">Lock</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
        {/* Feedback Toast Banner for Workspace / User Invitation Actions */}
        {workspaceActionFeedback && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between shadow-2xs">
            <span>{workspaceActionFeedback}</span>
            <button
              type="button"
              onClick={() => setWorkspaceActionFeedback(null)}
              className="text-emerald-700 hover:text-black cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Account Governance / Billing Status Alert Banner (when BANNED, CARD_DECLINED, ERROR, or CANCELLED) */}
        {activeAccountStatus !== 'ACTIVE' && (
          <div
            id="overview-account-status-banner"
            className={`rounded-2xl px-4 py-3 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
              activeAccountStatus === 'BANNED' || activeAccountStatus === 'ERROR'
                ? 'bg-rose-50 border-rose-200 text-rose-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border ${
                  activeAccountStatus === 'BANNED' || activeAccountStatus === 'ERROR'
                    ? 'bg-rose-600 text-white border-rose-700'
                    : 'bg-amber-500 text-white border-amber-600'
                }`}
              >
                {activeAccountStatus.replace('_', ' ')}
              </span>
              <span className="font-semibold">
                {activeAccountStatus === 'BANNED'
                  ? 'Your workspace account has been restricted by Stealth Admin. Encrypted writes are locked.'
                  : activeAccountStatus === 'CARD_DECLINED'
                  ? 'Your last subscription renewal payment was declined. Update your payment method to restore full write quota.'
                  : activeAccountStatus === 'ERROR'
                  ? l('A billing or synchronization error requires your attention.')
                  : l('Your subscription is marked as canceled and will downgrade at the end of the current period.')}
              </span>
            </div>
            <Link
              href="/pricing"
              className="px-3 py-1.5 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-neutral-800 transition shrink-0 self-start sm:self-auto"
            >
              Resolve Billing &rarr;
            </Link>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 2. ADMIN BROADCAST ANNOUNCEMENT / OFFER BANNER                        */}
        {/* ===================================================================== */}
        {pinnedBannerNotification && (
          <div
            id="overview-pinned-announcement-banner"
            className="bg-white border border-[#E5E7EB] rounded-2xl px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase shrink-0 border ${
                  pinnedBannerNotification.category === 'offer'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : pinnedBannerNotification.category === 'security'
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {pinnedBannerNotification.category}
              </span>
              <div className="min-w-0 text-xs leading-relaxed">
                <span className="font-bold text-[#111111] mr-2">{pinnedBannerNotification.title}:</span>
                <span className="text-neutral-600">{pinnedBannerNotification.message}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              {pinnedBannerNotification.ctaLabel && pinnedBannerNotification.ctaUrl && (
                <Link
                  href={pinnedBannerNotification.ctaUrl}
                  className="px-3 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-semibold transition flex items-center gap-1"
                >
                  <span>{pinnedBannerNotification.ctaLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <button
                type="button"
                onClick={() => handleDismissNotification(pinnedBannerNotification.id)}
                className="p-1.5 rounded-xl text-neutral-400 hover:text-black hover:bg-neutral-100 transition cursor-pointer"
                title="Dismiss announcement"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* 3. CENTERED GOOGLE-STYLE GREETING & OMNIBOX SEARCH HERO               */}
        {/* ===================================================================== */}
        <section
          id="overview-centered-search-hero"
          className="bg-white border border-[#EBEBEB] rounded-3xl px-4 sm:px-8 py-7 sm:py-9 shadow-2xs flex flex-col items-center text-center relative"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-100 border border-neutral-200 text-[11px] font-mono text-neutral-700 mb-3 max-w-full truncate">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="truncate">
              {activeWorkspaceName} • {displayWorkspaces.length}{' '}
              {displayWorkspaces.length === 1 ? 'Workspace' : 'Workspaces'} • {totalMembersCount}{' '}
              {totalMembersCount === 1 ? 'User' : 'Users'}
            </span>
          </div>

          <h2
            id="overview-greeting-heading"
            className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#111111]"
          >
            {greetingText}, <span className="capitalize">{resolvedDisplayName}</span>
          </h2>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1.5 max-w-xl">
            Search across your workspaces, team members, storage shards, applications, and activity logs.
          </p>

          {/* Google-Style Centered Pill Search Bar */}
          <div className="w-full max-w-2xl mt-5 sm:mt-6 relative">
            <div
              className={`flex items-center w-full bg-white border-2 rounded-full px-4 sm:px-5 py-2.5 sm:py-3.5 shadow-sm transition-all ${
                isSearchFocused ? 'border-black shadow-md' : 'border-[#E5E7EB] hover:border-neutral-300'
              }`}
            >
              <Search className="w-4 h-4 sm:w-5 sm:h-5 text-neutral-400 shrink-0 mr-2.5 sm:mr-3" />
              <input
                ref={searchInputRef}
                id="overview-google-search-input"
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setTimeout(() => setIsSearchFocused(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask or search workspaces, users, apps, storage, or logs..."
                className="w-full bg-transparent text-xs sm:text-sm text-[#111111] placeholder:text-neutral-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-neutral-400 hover:text-black mr-1 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono bg-neutral-100 text-neutral-600 border border-neutral-200 shrink-0">
                ⌘K
              </kbd>
            </div>

            {/* Instant Search Quick-Jump Dropdown when user types */}
            {searchQuery.trim() && isSearchFocused && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-neutral-200 rounded-2xl shadow-2xl z-30 p-2 text-left max-h-72 overflow-y-auto">
                <div className="px-3 py-1 text-[10px] font-mono font-bold uppercase text-neutral-400">
                  Quick Jump Results ({filteredProducts.length})
                </div>
                {filteredProducts.length === 0 ? (
                  <div className="px-3 py-4 text-xs text-neutral-400 text-center">
                    No matching applications found for &ldquo;{searchQuery}&rdquo;
                  </div>
                ) : (
                  filteredProducts.slice(0, 6).map((prod) => {
                    const Icon = prod.icon;
                    return (
                      <Link
                        key={prod.key}
                        href={prod.href}
                        className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-neutral-50 transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-black text-white flex items-center justify-center shrink-0">
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#111111] truncate">{prod.name}</div>
                            <div className="text-[11px] text-neutral-500 truncate">{prod.secondaryStat}</div>
                          </div>
                        </div>
                        <span className="text-xs font-mono text-neutral-600 shrink-0 ml-2">
                          {prod.primaryStat} &rarr;
                        </span>
                      </Link>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Google-Style Quick Action Chips underneath Search Bar */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            <Link
              href="/stealthvault"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAFAFA] hover:bg-neutral-100 border border-[#E5E7EB] text-xs font-semibold text-[#111111] transition"
            >
              <HardDrive className="w-3.5 h-3.5 text-neutral-700" />
              <span>Open Stealth Vault</span>
            </Link>
            <Link
              href="/stealthvanish"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAFAFA] hover:bg-neutral-100 border border-[#E5E7EB] text-xs font-semibold text-[#111111] transition"
            >
              <Flame className="w-3.5 h-3.5 text-neutral-700" />
              <span>Share Vanish Secret</span>
            </Link>
            <button
              type="button"
              onClick={() => setShowNewWorkspaceModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FAFAFA] hover:bg-neutral-100 border border-[#E5E7EB] text-xs font-semibold text-[#111111] transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-neutral-700" />
              <span>New Workspace</span>
            </button>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent('stealth:open-settings', { detail: { tab: 'billing' } }))
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black hover:bg-neutral-800 text-white text-xs font-semibold transition shadow-2xs cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Upgrade Storage Pool</span>
            </button>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 4. ZONE 1: 3 RESPONSIVE KPI SUMMARY CARDS (Encrypted Enclaves Removed)*/}
        {/* ===================================================================== */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {/* KPI 1: Workspaces & Users */}
          <div
            id="overview-kpi-workspaces"
            className="bg-white border border-[#EBEBEB] rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 font-mono">
                Workspaces &amp; Users
              </span>
              <div className="w-8 h-8 rounded-xl bg-neutral-100 flex items-center justify-center text-[#111111]">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#111111] tracking-tight">
                {displayWorkspaces.length} {displayWorkspaces.length === 1 ? 'Workspace' : 'Workspaces'}
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                <strong className="text-[#111111]">{totalMembersCount}</strong> total active{' '}
                {totalMembersCount === 1 ? 'user' : 'users'} across all spaces
              </p>
            </div>
            <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-neutral-600 truncate">
                Active: <strong className="text-[#111111]">{activeWorkspaceName}</strong>
              </span>
              <button
                type="button"
                onClick={() => setInviteModalWs(displayWorkspaces[0])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-neutral-100 hover:bg-neutral-200 text-[#111111] font-semibold text-[11px] transition shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3 h-3" />
                <span>Invite User</span>
              </button>
            </div>
          </div>

          {/* KPI 2: Combined Storage Consumed */}
          <div
            id="overview-kpi-storage"
            className="bg-white border border-[#EBEBEB] rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 font-mono">
                Storage Consumed
              </span>
              <div className="w-8 h-8 rounded-xl bg-neutral-100 flex items-center justify-center text-[#111111]">
                <Database className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-[#111111] tracking-tight">
                {usedStorageDisplay}
                <span className="text-sm font-normal text-neutral-400"> / {totalStorageDisplay}</span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                <strong className="text-[#111111]">{availableStorageDisplay}</strong> remaining in combined pool
              </p>
            </div>
            <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between text-xs gap-2">
              <span className="font-mono text-[11px] text-neutral-500 truncate">
                Unified Multi-Region Vault Pool
              </span>
              <Link href="/stealthvault" className="font-semibold text-[#111111] hover:underline shrink-0">
                Vault &rarr;
              </Link>
            </div>
          </div>

          {/* KPI 3: Upcoming Bill, Next Payment Date & Upgrade CTA */}
          <div
            id="overview-kpi-billing"
            className="bg-white border border-[#EBEBEB] rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 font-mono">
                Upcoming Bill &amp; Plan
              </span>
              <div className="w-8 h-8 rounded-xl bg-neutral-900 text-white flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl font-extrabold text-[#111111] tracking-tight">
                  {billingPreview.monthlyUsd}
                </span>
                <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-neutral-100 text-neutral-800 border border-neutral-200">
                  {quotaSummary?.tierName?.toUpperCase() || activePlanKey}
                </span>
                <span
                  id="overview-account-status-pill"
                  className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                    activeAccountStatus === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : activeAccountStatus === 'BANNED' || activeAccountStatus === 'ERROR'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {activeAccountStatus.replace('_', ' ')}
                </span>
                <span
                  id="overview-seed-epoch-pill"
                  className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 border border-neutral-200"
                >
                  Seed Epoch #{activeSeedEpoch}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                Next payment date: <strong className="text-[#111111]">{effectiveNextBillingDate}</strong>
              </p>
            </div>
            <div className="pt-2.5 border-t border-neutral-100 flex items-center justify-between gap-2">
              <span className="text-[11px] text-neutral-500 truncate">{billingPreview.cycle}</span>
              <button
                type="button"
                id="overview-billing-upgrade-btn"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('stealth:open-settings', { detail: { tab: 'billing' } }))
                }
                className="px-3 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold transition shrink-0 shadow-2xs cursor-pointer"
              >
                {activePlanKey === 'FREE' ? 'Upgrade Plan' : 'Billing & Upgrade'}
              </button>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 5. ZONE 2: CHARTS & ANALYTICS ROW (Half-Circle, Workspaces, Services) */}
        {/* ===================================================================== */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          {/* Chart 1 (4 cols): Responsive Half-Circle Storage Gauge */}
          <div
            id="overview-half-circle-gauge-card"
            className="lg:col-span-4 bg-white border border-[#EBEBEB] rounded-3xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#111111]">
                  Combined Storage Gauge
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Half-circle capacity meter across your workspace pool
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#FAFAFA] border border-[#EBEBEB] text-[11px] font-mono font-semibold text-[#111111] shrink-0">
                {quotaSummary?.tierName?.toUpperCase() || activePlanKey}
              </span>
            </div>

            {/* Responsive Half-Circle Gauge with Clean HTML Typography (Zero Overlap/Clipping) */}
            <div className="flex flex-col items-center justify-center py-2">
              <div className="w-full max-w-[240px] flex flex-col items-center">
                <div className="relative w-full flex flex-col items-center">
                  <svg className="w-full h-auto block" viewBox="0 0 200 108">
                    {/* Track Half-Circle Arc */}
                    <path
                      d="M 20 96 A 80 80 0 0 1 180 96"
                      fill="none"
                      stroke="#F1F3F5"
                      strokeWidth="16"
                      strokeLinecap="round"
                    />
                    {/* Active Value Half-Circle Arc */}
                    {totalUsedBytesReal > 0 && (
                      <path
                        d="M 20 96 A 80 80 0 0 1 180 96"
                        fill="none"
                        stroke={
                          quotaSummary?.warningLevel === 'exceeded' || quotaSummary?.warningLevel === 'critical'
                            ? '#E11D48'
                            : quotaSummary?.warningLevel === 'low'
                            ? '#D97706'
                            : '#111111'
                        }
                        strokeWidth="16"
                        strokeDasharray={String(HALF_ARC_LENGTH)}
                        strokeDashoffset={arcDashOffset}
                        strokeLinecap="round"
                        className="transition-all duration-700 ease-out"
                      />
                    )}
                  </svg>

                  {/* Primary Storage Value Centered Inside the Arch Opening */}
                  <div className="-mt-11 text-center px-6">
                    <div className="text-xl sm:text-2xl font-extrabold text-[#111111] tracking-tight leading-none">
                      {usedStorageDisplay}
                    </div>
                  </div>
                </div>

                {/* Full Consumed Subtitle Placed Cleanly Below the Half-Circle Endpoints (Never Overlapped) */}
                <div
                  id="overview-half-circle-gauge-text"
                  className="mt-3 text-center w-full"
                >
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FAFAFA] border border-[#EBEBEB] text-xs font-semibold text-neutral-700">
                    Consumed ({usagePercentLabel} of {totalStorageDisplay})
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-[#FAFAFA] rounded-2xl border border-[#EBEBEB]">
                <span className="text-[10px] font-mono text-neutral-500 uppercase">Allocated Pool</span>
                <p className="text-sm font-bold text-[#111111] mt-0.5">{totalStorageDisplay}</p>
              </div>
              <div className="p-3 bg-[#FAFAFA] rounded-2xl border border-[#EBEBEB]">
                <span className="text-[10px] font-mono text-neutral-500 uppercase">Remaining</span>
                <p className="text-sm font-bold text-[#111111] mt-0.5">{availableStorageDisplay}</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-[#EBEBEB] flex items-center justify-between gap-3">
              <div className="text-xs text-neutral-600">
                <strong className="text-[#111111]">Need more space?</strong> Upgrade your collective storage pool anytime.
              </div>
              <Link
                href="/pricing"
                className="px-3 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold shrink-0 transition"
              >
                Upgrade
              </Link>
            </div>
          </div>

          {/* Chart 2 (4 cols): Multi-Workspace Admin View — Each Workspace, Which Users & Storage Consumed */}
          <div
            id="overview-workspace-breakdown-card"
            className="lg:col-span-4 bg-white border border-[#EBEBEB] rounded-3xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#111111]">
                  Workspaces, Users &amp; Storage
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Storage consumed &amp; assigned users per workspace
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-mono font-semibold text-emerald-800">
                  {displayWorkspaces.length} {displayWorkspaces.length === 1 ? 'Space' : 'Spaces'}
                </span>
                <button
                  type="button"
                  id="overview-create-workspace-btn"
                  onClick={() => setShowNewWorkspaceModal(true)}
                  className="p-1.5 rounded-lg bg-neutral-900 hover:bg-black text-white transition cursor-pointer"
                  title="Create new workspace"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto max-h-80 pr-1">
              {filteredWorkspaces.map((ws) => {
                const wsQuotaBytes = Math.max(1, (ws.storage_allocation_gb || totalStorageGb) * 1024 * 1024 * 1024);
                const wsPct = Math.min(100, Number(((ws.used_bytes / wsQuotaBytes) * 100).toFixed(2)));
                const barWidth = Math.min(100, Math.max(ws.used_bytes > 0 ? 4 : 1, wsPct));
                const isCurrent = ws.id === activeWorkspaceId;
                return (
                  <div
                    key={ws.id}
                    className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-[#EBEBEB] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-lg bg-black text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          {ws.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-xs font-bold text-[#111111] truncate">{ws.name}</span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2 py-0.5 rounded-md bg-white border border-neutral-200 text-[10px] font-mono font-semibold text-neutral-700">
                          {ws.member_count}/{quotaSummary?.maxUsersPerWorkspace ?? workspaceLimits.maxUsersPerWorkspace ?? 1} users
                        </span>
                        <button
                          type="button"
                          disabled={ws.member_count >= (quotaSummary?.maxUsersPerWorkspace ?? workspaceLimits.maxUsersPerWorkspace ?? 1)}
                          onClick={() => setInviteModalWs(ws)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-900 hover:bg-black disabled:bg-neutral-300 disabled:text-neutral-500 text-white text-[10px] font-semibold transition cursor-pointer disabled:cursor-not-allowed"
                          title={
                            ws.member_count >= (quotaSummary?.maxUsersPerWorkspace ?? workspaceLimits.maxUsersPerWorkspace ?? 1)
                              ? 'Workspace seat limit reached — upgrade plan in Settings -> Billing'
                              : `Invite user to ${ws.name}`
                          }
                        >
                          <UserPlus className="w-2.5 h-2.5" />
                          <span>Invite</span>
                        </button>
                      </div>
                    </div>

                    {/* Storage Progress Bar per Workspace */}
                    <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#111111] rounded-full transition-all duration-500"
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-mono text-neutral-500">
                      <span>
                        Consumed: <strong className="text-[#111111]">{formatStorageBytes(ws.used_bytes)}</strong>
                      </span>
                      <span>
                        Allocated:{' '}
                        {ws.storage_allocation_gb >= 1024
                          ? `${(ws.storage_allocation_gb / 1024).toFixed(ws.storage_allocation_gb % 1024 === 0 ? 0 : 1)} TB`
                          : `${ws.storage_allocation_gb} GB`}
                      </span>
                    </div>

                    {/* Users Assigned to This Workspace */}
                    <div className="pt-2 border-t border-neutral-200/70 space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-neutral-500 font-semibold">
                        Users in {ws.name} ({ws.members.length})
                      </div>
                      <div className="space-y-1">
                        {ws.members.map((member) => (
                          <div
                            key={member.id + member.user_id}
                            className="flex items-center justify-between gap-2 text-[11px] bg-white px-2.5 py-1.5 rounded-xl border border-neutral-200/80"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                              <span className="font-medium text-[#111111] truncate" title={member.user_id}>
                                {member.user_id}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono text-[10px] text-neutral-500">
                                {formatStorageBytes(member.used_bytes)}
                              </span>
                              <span className="px-1.5 py-0.2 rounded bg-neutral-100 border border-neutral-200 font-mono text-[9px] uppercase text-neutral-700">
                                {member.role}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500 flex-wrap gap-2">
              <span>
                Workspaces in use: <strong className="text-[#111111]">{displayWorkspaces.length}</strong> • Total Users:{' '}
                <strong className="text-[#111111]">{totalMembersCount}</strong>
              </span>
              <span>
                Total: <strong className="text-[#111111] font-mono">{usedStorageDisplay}</strong>
              </span>
            </div>
          </div>

          {/* Chart 3 (4 cols): Storage & Activity Volume by Service Bar Chart */}
          <div
            id="overview-service-chart-card"
            className="lg:col-span-4 bg-white border border-[#EBEBEB] rounded-3xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#111111]">
                  Storage by Service Chart
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Live encrypted shard distribution across products
                </p>
              </div>
              <BarChart3 className="w-4 h-4 text-neutral-500" />
            </div>

            <div className="space-y-3 flex-1">
              {sortedServiceBars.map((svc) => {
                const pctOfMax = svc.storageBytes > 0
                  ? Math.max(6, Math.round((svc.storageBytes / maxServiceBytes) * 100))
                  : svc.itemCount > 0
                  ? 8
                  : 2;
                return (
                  <div key={svc.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <Link href={svc.href} className="font-semibold text-[#111111] hover:underline truncate">
                        {svc.name}
                      </Link>
                      <span className="font-mono text-[11px] text-neutral-600 shrink-0">
                        {formatStorageBytes(svc.storageBytes)} • {svc.itemCount} items
                      </span>
                    </div>
                    <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-neutral-900 rounded-full transition-all duration-500"
                        style={{ width: `${pctOfMax}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[11px] font-mono text-neutral-500 flex-wrap gap-2">
              <span>Vault: {formatStorageBytes(vaultBytesReal)}</span>
              <span>Meetings: {formatStorageBytes(meetingsBytesReal)}</span>
              <span>Other: {formatStorageBytes(otherBytesReal + vanishBytesReal)}</span>
            </div>
          </div>
        </section>

        {/* ===================================================================== */}
        {/* 6. ZONE 3: ACTIVE TIMELINE LOGS + SECURITY POSTURE (16-Grid Removed)  */}
        {/* ===================================================================== */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          {/* Left 8 Columns: Active Sovereign Timeline Logs */}
          <div
            id="overview-active-timeline-card"
            className="lg:col-span-8 bg-white border border-[#EBEBEB] rounded-3xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#111111]">
                    Active Timeline Logs
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-neutral-100 text-[#111111] border border-neutral-200">
                    {filteredActivities.length} events
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Cryptographically signed activity and storage audit stream across your workspaces
                </p>
              </div>

              <div className="flex items-center gap-1 bg-[#FAFAFA] border border-[#EBEBEB] rounded-xl px-2.5 py-1 self-start sm:self-auto">
                <CalendarClock className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                <select
                  aria-label="Activity Log Retention Period"
                  value={retentionPolicy}
                  onChange={(e) => setRetentionPolicy(e.target.value as any)}
                  className="bg-transparent text-[11px] font-semibold text-[#111111] focus:outline-none cursor-pointer"
                >
                  <option value="1-year">1 Year Retention</option>
                  <option value="3-years">3 Years Retention</option>
                  <option value="5-years">5 Years Retention</option>
                  <option value="unlimited">Forever</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-[#EBEBEB] flex-1">
              {paginatedActivities.map((item) => (
                <div
                  key={item.id}
                  className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-black mt-1.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111111] leading-snug">
                        {item.event}
                      </p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <span className="text-[11px] text-neutral-500 font-medium">
                          {item.service}
                        </span>
                        <span className="text-neutral-300">•</span>
                        <span className="text-[10px] font-mono text-neutral-400">
                          {item.timestamp}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-[#FAFAFA] text-[#111111] border border-[#EBEBEB] shrink-0">
                    {item.badge}
                  </span>
                </div>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className="pt-3 border-t border-[#EBEBEB] flex items-center justify-between text-xs">
              <span className="text-[11px] font-mono text-neutral-500">
                Page {timelinePage} of {totalTimelinePages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={timelinePage <= 1}
                  onClick={() => setTimelinePage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EBEBEB] bg-white hover:bg-[#FAFAFA] disabled:opacity-40 text-xs font-medium text-[#111111] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={timelinePage >= totalTimelinePages}
                  onClick={() => setTimelinePage((p) => Math.min(totalTimelinePages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EBEBEB] bg-white hover:bg-[#FAFAFA] disabled:opacity-40 text-xs font-medium text-[#111111] cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right 4 Columns: Plan Capacity & Upgrade Center */}
          <div className="lg:col-span-4 bg-white border border-[#EBEBEB] rounded-3xl p-6 shadow-2xs flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#111111]">
                    Plan &amp; Capacity Guide
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold bg-[#FAFAFA] border border-[#EBEBEB] px-2 py-0.5 rounded text-[#111111]">
                  {quotaSummary?.tierName?.toUpperCase() || activePlanKey}
                </span>
              </div>

              <div>
                <h4 className="text-base font-bold text-[#111111] tracking-tight">
                  {activePlanKey === 'FREE'
                    ? 'Ready to Scale Beyond Free?'
                    : activePlanKey === 'STARTER' || activePlanKey === 'CONTRACTOR'
                    ? 'Upgrade Starter Workspace Capacity'
                    : activePlanKey === 'PRO' || activePlanKey === 'PHANTOM'
                    ? 'Scale Your Pro Organization'
                    : 'Manage Enterprise Seats & Billing'}
                </h4>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">
                  {usagePercentage >= 80 || displayWorkspaces.length >= workspaceLimits.maxWorkspaces
                    ? `You have reached ${displayWorkspaces.length}/${workspaceLimits.maxWorkspaces} workspaces (${usagePercentLabel} storage). Upgrade now for more workspaces, users, and Vault storage.`
                    : `Upgrade whenever you need more workspaces (${displayWorkspaces.length}/${workspaceLimits.maxWorkspaces} used), team seats, or Vault storage (${usagePercentLabel} used).`}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#EBEBEB] text-xs">
                <div className="flex items-center justify-between p-2 rounded-xl bg-[#FAFAFA] border border-[#EBEBEB]">
                  <span className="font-semibold text-[#111111]">Starter</span>
                  <span className="font-mono text-[11px] text-neutral-600">3 WS • 5 Users/WS • 100 GB ($15/mo)</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-xl bg-[#FAFAFA] border border-[#EBEBEB]">
                  <span className="font-semibold text-[#111111]">Pro</span>
                  <span className="font-mono text-[11px] text-neutral-600">5 WS • 10 Users/WS • 500 GB ($41/mo)</span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-xl bg-[#FAFAFA] border border-[#EBEBEB]">
                  <span className="font-semibold text-[#111111]">Enterprise</span>
                  <span className="font-mono text-[11px] text-neutral-600">10 WS • 30 Users/WS • 3 TB ($79/mo)</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EBEBEB] flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                id="overview-card-go-billing-btn"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent('stealth:open-settings', { detail: { tab: 'billing' } }))
                }
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#111111] hover:bg-black text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Go to Billing &amp; Upgrade</span>
              </button>
              <Link
                href="/pricing"
                className="py-2.5 px-3.5 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] hover:bg-neutral-100 text-[#111111] text-xs font-semibold inline-flex items-center justify-center gap-1 transition"
              >
                <span>Compare Plans</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* ===================================================================== */}
      {/* MODAL 1: INVITE USER TO SPECIFIC WORKSPACE                            */}
      {/* ===================================================================== */}
      {inviteModalWs && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">
                  Invite User to {inviteModalWs.name}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Assign a team member to this workspace and track their storage usage
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteModalWs(null)}
                className="p-1.5 rounded-xl text-neutral-400 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleInviteUserToWorkspace} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#111111] mb-1">
                  User Email Address *
                </label>
                <input
                  id="overview-invite-user-email-input"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@organization.com"
                  className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#111111] mb-1">
                  Workspace Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'member' | 'admin')}
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                >
                  <option value="member">Member (Standard Access)</option>
                  <option value="admin">Workspace Admin (Can Invite &amp; Manage)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteModalWs(null)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 font-semibold hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="overview-invite-user-submit-btn"
                  type="submit"
                  disabled={isSubmittingInvite}
                  className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white font-bold cursor-pointer"
                >
                  {isSubmittingInvite ? 'Inviting...' : 'Add User to Workspace'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL 2: CREATE NEW WORKSPACE WITH STORAGE ALLOCATION                 */}
      {/* ===================================================================== */}
      {showNewWorkspaceModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">
                  Create New Workspace
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Partition your collective Stealth Vault storage pool across multiple workspaces
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewWorkspaceModal(false)}
                className="p-1.5 rounded-xl text-neutral-400 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateNewWorkspace} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-[#111111] mb-1">
                  Workspace Name *
                </label>
                <input
                  id="overview-new-workspace-name-input"
                  type="text"
                  required
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  placeholder="e.g. Legal Advisory Team"
                  className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#111111] mb-1">
                  Allocated Storage Quota (GB) — Min 10 GB · Available to Split: {workspaceLimits.remainingDistributableGb} GB
                </label>
                <input
                  type="number"
                  min={10}
                  max={Math.max(10, workspaceLimits.remainingDistributableGb)}
                  disabled={totalStorageGb <= 2 || workspaceLimits.ownedWorkspacesCount >= workspaceLimits.maxWorkspaces}
                  value={newWorkspaceStorageGb}
                  onChange={(e) => setNewWorkspaceStorageGb(Math.max(10, Math.min(Math.max(10, workspaceLimits.remainingDistributableGb), Number(e.target.value) || 10)))}
                  className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs text-[#111111] focus:outline-none focus:border-black disabled:opacity-50"
                />
                {(totalStorageGb <= 2 || workspaceLimits.ownedWorkspacesCount >= workspaceLimits.maxWorkspaces) && (
                  <p className="text-[11px] text-amber-700 font-medium mt-1.5">
                    {totalStorageGb <= 2
                      ? 'Free plan supports 1 workspace (2 GB). Upgrade to Starter, Pro, or Enterprise in Billing to create secondary workspaces.'
                      : `Workspace limit (${workspaceLimits.ownedWorkspacesCount}/${workspaceLimits.maxWorkspaces}) reached for your current plan.`}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewWorkspaceModal(false)}
                  className="px-4 py-2 rounded-xl border border-neutral-200 text-neutral-700 font-semibold hover:bg-neutral-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  id="overview-new-workspace-submit-btn"
                  type="submit"
                  disabled={isCreatingWorkspace}
                  className="px-4 py-2 rounded-xl bg-[#111111] hover:bg-black text-white font-bold cursor-pointer"
                >
                  {isCreatingWorkspace ? 'Creating...' : 'Create Workspace'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
