'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams, useRouter } from 'next/navigation';
import { dismissSovereignLockWithoutPin, getSovereignLockdownState, triggerGlobalSovereignLock } from '@/lib/sovereignSessionLock';
import SovereignLockModal from '@/components/SovereignLockModal';
import { StealthMark } from '@/components/StealthMark';
import { 
  LayoutGrid, 
  Layers, 
  Mail, 
  Inbox, 
  Globe, 
  Link2, 
  SlidersHorizontal, 
  Archive, 
  ShieldCheck, 
  CreditCard, 
  ChevronRight, 
  Menu, 
  X, 
  Lock, 
  LogOut, 
  User, 
  ShieldAlert,
  MoreHorizontal,
  ChevronDown,
  Check,
  Plus,
  Flame,
  Key,
  FileText,
  FileEdit,
  CheckSquare,
  Calendar,
  Contact2,
  CalendarCheck,
  Video,
  MessageSquareLock,
  Users,
  PenTool,
  Clock,
  Download,
  Smartphone
} from 'lucide-react';

import { useSession, signOut } from 'next-auth/react';
import AccountSettingsModal, { SettingsNavTab } from '@/components/AccountSettingsModal';
import { useAppLocale, localizeText } from '@/lib/appLocale';

interface AppWorkspaceShellProps {
  children: React.ReactNode;
  viewBadge?: string;
  aliasCount?: number;
  vaultCount?: number;
  noPadding?: boolean;
}

interface NavItem {
  name: string;
  subtitle?: string;
  productKey?: string;
  href: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  activeMatch: (pathname: string, searchParams: URLSearchParams) => boolean;
}

interface NavCategory {
  id: string;
  title: string;
  subtitle: string;
  items: NavItem[];
}

// In-memory persistent cache to avoid refetching on every tab navigation
let cachedWorkspaces: Array<{ id: string; name: string; slug: string; owner_id: string; role: string }> | null = null;
let cachedActiveWorkspace: { id: string; name: string; slug: string; role: string } | null = null;
let cachedActiveAliasesCount: number | null = null;

function AppWorkspaceShellInner({
  children,
  viewBadge,
  aliasCount = 0,
  vaultCount = 0,
  noPadding = false
}: AppWorkspaceShellProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { data: session } = useSession();
  const { locale, l } = useAppLocale();
  const shellRootRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = shellRootRef.current;
    if (!root) return;
    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE']);
    const applyLocalizationToNode = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parentTag = node.parentElement?.tagName;
        if (!parentTag || SKIP_TAGS.has(parentTag)) return;
        const orig = node.nodeValue;
        if (!orig || !orig.trim()) return;
        const localized = localizeText(orig, locale);
        if (localized !== orig) {
          node.nodeValue = localized;
        }
        return;
      }
      const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      let current = walker.nextNode();
      while (current) {
        const parentTag = current.parentElement?.tagName;
        if (parentTag && !SKIP_TAGS.has(parentTag)) {
          const orig = current.nodeValue;
          if (orig && orig.trim()) {
            const localized = localizeText(orig, locale);
            if (localized !== orig) {
              current.nodeValue = localized;
            }
          }
        }
        current = walker.nextNode();
      }
    };

    applyLocalizationToNode(root);
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          applyLocalizationToNode(m.target);
        } else {
          m.addedNodes.forEach((n) => applyLocalizationToNode(n));
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [locale]);

  const [activeAliasesCount, setActiveAliasesCount] = useState<number>(() => cachedActiveAliasesCount ?? aliasCount);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isMobileWorkspaceSheetOpen, setIsMobileWorkspaceSheetOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [canPwaInstall, setCanPwaInstall] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ((window as any).__stealthPwaInstallPrompt) setCanPwaInstall(true);
    const onInstallable = () => setCanPwaInstall(true);
    window.addEventListener('stealth-pwa-installable', onInstallable);
    return () => window.removeEventListener('stealth-pwa-installable', onInstallable);
  }, []);

  const handleTriggerPwaInstall = async () => {
    const promptEvt = (window as any).__stealthPwaInstallPrompt;
    if (!promptEvt) return;
    promptEvt.prompt();
    try {
      await promptEvt.userChoice;
    } catch {}
    (window as any).__stealthPwaInstallPrompt = null;
    setCanPwaInstall(false);
  };

  // Multi-tenant Workspace state (instantly restored from cache if available)
  const [workspaces, setWorkspaces] = useState<Array<{ id: string; name: string; slug: string; owner_id: string; role: string; storage_allocation_gb?: number }>>(() => cachedWorkspaces || []);
  const [activeWorkspace, setActiveWorkspace] = useState<{ id: string; name: string; slug: string; role: string; storage_allocation_gb?: number } | null>(() => cachedActiveWorkspace || null);
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [showCreateWsModal, setShowCreateWsModal] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsStorageAllocation, setNewWsStorageAllocation] = useState<number>(10);
  const [unallocatedPoolGb, setUnallocatedPoolGb] = useState<number>(0);
  const [wsPlanMeta, setWsPlanMeta] = useState({
    totalCapacityGb: 2,
    minPrimaryGb: 2,
    remainingDistributableGb: 0,
    maxWorkspaces: 1,
    ownedWorkspacesCount: 1,
    tierName: 'Free',
  });
  const [createWsError, setCreateWsError] = useState<string | null>(null);
  const [isCreatingWs, setIsCreatingWs] = useState(false);

  // Astrys/Meta Account Settings Popup state
  const [showAccountSettingsModal, setShowAccountSettingsModal] = useState(false);
  const [accountSettingsTab, setAccountSettingsTab] = useState<SettingsNavTab>('profile');

  useEffect(() => {
    const onOpenSettings = (evt: Event) => {
      const detail = (evt as CustomEvent<{ tab?: SettingsNavTab; focusLockPin?: boolean }>).detail;
      if (detail?.tab) setAccountSettingsTab(detail.tab);
      setShowAccountSettingsModal(true);
      if (detail?.focusLockPin) {
        setTimeout(() => {
          document
            .getElementById('settings-session-unlock-pin-box')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          document.getElementById('settings-custom-lock-pin-input')?.focus();
        }, 250);
      }
    };
    window.addEventListener('stealth:open-settings', onOpenSettings);
    return () => window.removeEventListener('stealth:open-settings', onOpenSettings);
  }, []);

  // Global Sovereign Lock Modal state (unified across Overview and sidebar Lock Session)
  const [isGlobalLocked, setIsGlobalLocked] = useState(false);
  const [globalUnlockPin, setGlobalUnlockPin] = useState('');
  const [globalLockError, setGlobalLockError] = useState('');

  // Only Overview / Dashboard / Settings use the shell-level lock modal; all 16 products render their own
  const isShellOnlyRoute = pathname === '/overview' || pathname === '/dashboard' || pathname === '/settings';

  useEffect(() => {
    if (isShellOnlyRoute && getSovereignLockdownState().isLocked) {
      setIsGlobalLocked(true);
    }
  }, [isShellOnlyRoute]);

  // Collapsible categories state for 4 sections (Foundation, Productivity, Communication, Business)
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [localClock, setLocalClock] = useState<{ timeStr: string; dateStr: string; tzStr: string } | null>(null);

  useEffect(() => {
    const updateClock = () => {
      try {
        const now = new Date();
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const offsetMin = -now.getTimezoneOffset();
        const sign = offsetMin >= 0 ? '+' : '-';
        const absH = Math.floor(Math.abs(offsetMin) / 60);
        const absM = Math.abs(offsetMin) % 60;
        const gmt = `GMT${sign}${absH}${absM > 0 ? ':' + String(absM).padStart(2, '0') : ''}`;
        const timeStr = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const dateStr = now.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric' });
        setLocalClock({ timeStr, dateStr, tzStr: `${tz} (${gmt})` });
      } catch {}
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, [locale]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('stealth_sidebar_collapsed_categories');
      if (saved) setCollapsedCategories(JSON.parse(saved));
    } catch {}
  }, []);

  const toggleCategory = (categoryId: string) => {
    setCollapsedCategories((prev) => {
      const updated = { ...prev, [categoryId]: !prev[categoryId] };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('stealth_sidebar_collapsed_categories', JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });
  };

  // Usage active indicators: green dot ONLY on the currently active tab, grey on all others
  const activeProductKeys = React.useMemo(() => {
    const keys = new Set<string>();
    if (pathname.startsWith('/stealthrelay') || pathname.startsWith('/relay') || pathname === '/dashboard') keys.add('relay');
    if (pathname.startsWith('/stealthvanish') || pathname.startsWith('/stealthshare') || pathname.startsWith('/share') || pathname.startsWith('/secret')) keys.add('vanish');
    if (pathname.startsWith('/stealthvault') || pathname.startsWith('/vault')) keys.add('vault');
    if (pathname.startsWith('/stealthpass') || pathname.startsWith('/pass')) keys.add('pass');
    if (pathname.startsWith('/stealthwriter') || pathname.startsWith('/writer')) keys.add('writer');
    if (pathname.startsWith('/stealthsheet') || pathname.startsWith('/sheet')) keys.add('sheet');
    if (pathname.startsWith('/stealthnotes') || pathname.startsWith('/notes')) keys.add('notes');
    if (pathname.startsWith('/stealthcanvas') || pathname.startsWith('/canvas')) keys.add('canvas');
    if (pathname.startsWith('/stealthtasks') || pathname.startsWith('/tasks')) keys.add('tasks');
    if (pathname.startsWith('/stealthcalendar') || pathname.startsWith('/calendar')) keys.add('calendar');
    if (pathname.startsWith('/stealthcontacts') || pathname.startsWith('/contacts')) keys.add('contacts');
    if (pathname.startsWith('/stealthbookings') || pathname.startsWith('/bookings')) keys.add('bookings');
    if (pathname.startsWith('/stealthmeeting') || pathname.startsWith('/meeting')) keys.add('meeting');
    if (pathname.startsWith('/stealthchat') || pathname.startsWith('/chat')) keys.add('chat');
    if (pathname.startsWith('/stealthcrm') || pathname.startsWith('/crm')) keys.add('crm');
    if (pathname.startsWith('/stealthsign') || pathname.startsWith('/sign')) keys.add('sign');
    return keys;
  }, [pathname]);

  const fetchWorkspaces = async (force = false) => {
    if (!force && cachedWorkspaces && cachedWorkspaces.length > 0) return;
    try {
      const res = await fetch('/api/workspaces');
      if (res.ok) {
        const data = await res.json();
        const wsList = data.workspaces || [];
        const activeWs = data.activeWorkspace || (wsList.length > 0 ? wsList[0] : null);
        cachedWorkspaces = wsList;
        cachedActiveWorkspace = activeWs;
        setWorkspaces(wsList);
        setActiveWorkspace(activeWs);
        if (typeof data.unallocatedStorageGb === 'number') {
          setUnallocatedPoolGb(data.unallocatedStorageGb);
        }
        setWsPlanMeta({
          totalCapacityGb: Number(data.totalCapacityGb ?? 2),
          minPrimaryGb: Number(data.minPrimaryGb ?? 2),
          remainingDistributableGb: Number(data.remainingDistributableGb ?? 0),
          maxWorkspaces: Number(data.maxWorkspaces ?? 1),
          ownedWorkspacesCount: Number(data.ownedWorkspacesCount ?? 1),
          tierName: String(data.tierName || 'Free'),
        });
      }
    } catch {}
  };

  useEffect(() => {
    fetchWorkspaces();
    const onWorkspaceUpdated = () => {
      cachedWorkspaces = null;
      cachedActiveWorkspace = null;
      void fetchWorkspaces(true);
    };
    window.addEventListener('stealth-workspace-updated', onWorkspaceUpdated);
    return () => window.removeEventListener('stealth-workspace-updated', onWorkspaceUpdated);
  }, []);

  const handleSwitchWorkspace = async (wsId: string) => {
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'switch', workspaceId: wsId })
      });
      if (res.ok) {
        setIsWorkspaceMenuOpen(false);
        await fetchWorkspaces();
        window.location.reload();
      }
    } catch {}
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    setIsCreatingWs(true);
    setCreateWsError(null);
    try {
      const res = await fetch('/api/workspaces', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          action: 'create', 
          name: newWsName.trim(),
          storageAllocationGb: Number(newWsStorageAllocation) || 10
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setShowCreateWsModal(false);
        setNewWsName('');
        await fetchWorkspaces(true);
        window.dispatchEvent(new Event('stealth-workspace-updated'));
        window.location.reload();
      } else {
        setCreateWsError(data.message || data.error || 'Could not create workspace.');
      }
    } catch {
      setCreateWsError('Network error creating workspace.');
    } finally {
      setIsCreatingWs(false);
    }
  };

  useEffect(() => {
    if (aliasCount > 0) {
      setActiveAliasesCount(aliasCount);
    }
  }, [aliasCount]);

  useEffect(() => {
    const fetchActiveCount = async () => {
      if (cachedActiveAliasesCount !== null) return;
      try {
        const res = await fetch('/api/relay');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.aliases)) {
            const activeOnly = data.aliases.filter((a: any) => a.is_active === 1).length;
            cachedActiveAliasesCount = activeOnly;
            setActiveAliasesCount(activeOnly);
          }
        }
      } catch {}
    };

    fetchActiveCount();

    const handleSync = (e: any) => {
      if (typeof e.detail === 'number') {
        cachedActiveAliasesCount = e.detail;
        setActiveAliasesCount(e.detail);
      } else {
        cachedActiveAliasesCount = null;
        fetchActiveCount();
      }
    };

    window.addEventListener('relay:alias-updated', handleSync);
    return () => window.removeEventListener('relay:alias-updated', handleSync);
  }, []);

  // Close mobile drawer on navigation
  useEffect(() => {
    setIsMobileDrawerOpen(false);
  }, [pathname, searchParams]);

  const userEmail = session?.user?.email || 'admin@stealthrelay.com';
  const initial = userEmail.charAt(0).toUpperCase();
  const defaultFallbackName = `${userEmail.split('@')[0]}'s Workspace`;

  const handleLockSession = () => {
    setGlobalUnlockPin('');
    setGlobalLockError('');
    setIsGlobalLocked(true);
    void triggerGlobalSovereignLock('manual', true);
  };

  // Grouped Product Categories: 4 structured sections
  const navCategories: NavCategory[] = [
    {
      id: 'foundation',
      title: 'FOUNDATION',
      subtitle: 'security first',
      items: [
        {
          name: 'Stealth Relay',
          productKey: 'relay',
          href: '/stealthrelay',
          icon: ShieldCheck,
          activeMatch: (p) => p.startsWith('/stealthrelay') || p.startsWith('/relay')
        },
        {
          name: 'Stealth Vanish',
          productKey: 'vanish',
          href: '/stealthvanish',
          icon: Flame,
          activeMatch: (p) => p.startsWith('/stealthvanish') || p.startsWith('/stealthshare') || p.startsWith('/share') || p.startsWith('/secret') || p.startsWith('/vanish')
        },
        {
          name: 'Stealth Vault',
          productKey: 'vault',
          href: '/stealthvault',
          icon: Lock,
          activeMatch: (p) => p.startsWith('/stealthvault') || p.startsWith('/vault')
        },
        {
          name: 'Stealth Pass',
          productKey: 'pass',
          href: '/stealthpass',
          icon: Key,
          activeMatch: (p) => p.startsWith('/stealthpass') || p.startsWith('/pass')
        }
      ]
    },
    {
      id: 'productivity',
      title: 'PRODUCTIVITY',
      subtitle: 'daily work',
      items: [
        {
          name: 'Stealth Writer',
          productKey: 'writer',
          href: '/stealthwriter',
          icon: FileEdit,
          activeMatch: (p) => p.startsWith('/stealthwriter') || p.startsWith('/writer')
        },
        {
          name: 'Stealth Sheet',
          productKey: 'sheet',
          href: '/stealthsheet',
          icon: LayoutGrid,
          activeMatch: (p) => p.startsWith('/stealthsheet') || p.startsWith('/sheet')
        },
        {
          name: 'Stealth Notes',
          productKey: 'notes',
          href: '/stealthnotes',
          icon: FileText,
          activeMatch: (p) => p.startsWith('/stealthnotes') || p.startsWith('/notes')
        },
        {
          name: 'Stealth Canvas',
          productKey: 'canvas',
          href: '/stealthcanvas',
          icon: Layers,
          activeMatch: (p) => p.startsWith('/stealthcanvas') || p.startsWith('/canvas')
        },
        {
          name: 'Stealth Tasks',
          productKey: 'tasks',
          href: '/stealthtasks',
          icon: CheckSquare,
          activeMatch: (p) => p.startsWith('/stealthtasks') || p.startsWith('/tasks')
        },
        {
          name: 'Stealth Calendar',
          productKey: 'calendar',
          href: '/stealthcalendar',
          icon: Calendar,
          activeMatch: (p) => p.startsWith('/stealthcalendar') || p.startsWith('/calendar')
        },
        {
          name: 'Stealth Contacts',
          productKey: 'contacts',
          href: '/stealthcontacts',
          icon: Contact2,
          activeMatch: (p) => p.startsWith('/stealthcontacts') || p.startsWith('/contacts')
        },
        {
          name: 'Stealth Bookings',
          productKey: 'bookings',
          href: '/stealthbookings',
          icon: CalendarCheck,
          activeMatch: (p) => p.startsWith('/stealthbookings') || p.startsWith('/bookings')
        }
      ]
    },
    {
      id: 'communication',
      title: 'COMMUNICATION',
      subtitle: 'people',
      items: [
        {
          name: 'Stealth Meeting',
          productKey: 'meeting',
          href: '/stealthmeeting',
          icon: Video,
          activeMatch: (p) => p.startsWith('/stealthmeeting') || p.startsWith('/meeting')
        },
        {
          name: 'Stealth Chat',
          productKey: 'chat',
          href: '/stealthchat',
          icon: MessageSquareLock,
          activeMatch: (p) => p.startsWith('/stealthchat') || p.startsWith('/chat')
        }
      ]
    },
    {
      id: 'business',
      title: 'BUSINESS',
      subtitle: 'growth',
      items: [
        {
          name: 'Stealth CRM',
          productKey: 'crm',
          href: '/stealthcrm',
          icon: Users,
          activeMatch: (p) => p.startsWith('/stealthcrm') || p.startsWith('/crm')
        },
        {
          name: 'Stealth Sign',
          productKey: 'sign',
          href: '/stealthsign',
          icon: PenTool,
          activeMatch: (p) => p.startsWith('/stealthsign') || p.startsWith('/sign')
        }
      ]
    }
  ];

  // Flat list for quick mobile and tablet iterations
  const navTabs: NavItem[] = navCategories.flatMap((c) => c.items);


  return (
    <div ref={shellRootRef} data-workspace-shell="true" className="min-h-screen w-full bg-white text-[#222222] flex flex-col antialiased font-sans">
      {/* Main Container: Sidebar + Content */}
      <div className="flex-1 flex flex-col lg:flex-row w-full">
      
      {/* ======================================================== */}
      {/* DESKTOP SIDEBAR: Sleek 280px - 320px Sticky Border-R     */}
      {/* ======================================================== */}
      <aside className="hidden lg:flex w-72 xl:w-80 shrink-0 border-r border-[#EBEBEB] bg-white h-screen sticky top-0 flex-col justify-between p-4 xl:p-5 z-30 select-none overflow-y-auto">
        
        <div className="space-y-6">
          {/* Brand Logo Header with Global PQC Enclave ML-KEM-768 Badge */}
          <div className="flex items-center justify-between px-2 py-1">
            <Link href="/stealthrelay" className="flex items-center gap-3 group">
              <div className="w-8 h-8 rounded-lg bg-black text-white flex items-center justify-center font-bold text-sm shadow-xs transition-transform group-hover:scale-105">
                <StealthMark className="w-4 h-4 text-white" />
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-[17px] tracking-tight text-[#222222] leading-tight">
                  Stealth Relay
                </span>
              </div>
            </Link>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs select-none shrink-0 whitespace-nowrap" title="Post-Quantum Lattice-Based Key Encapsulation Active">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span>PQC</span>
              <span className="text-emerald-700 font-mono hidden xl:inline">ML-KEM-768</span>
            </span>
          </div>

          {/* Workspace Switcher Selector */}
          <div className="relative px-1">
            <button
              type="button"
              onClick={() => setIsWorkspaceMenuOpen(!isWorkspaceMenuOpen)}
              className="w-full flex items-center justify-between p-2.5 rounded-xl border border-[#EBEBEB] bg-[#FAFAFA] hover:bg-[#F3F4F6] transition cursor-pointer text-left group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-6 h-6 rounded-lg bg-neutral-900 text-white font-bold text-[11px] flex items-center justify-center shrink-0">
                  {((activeWorkspace?.name || defaultFallbackName).charAt(0)).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111111] truncate leading-tight">
                    {activeWorkspace?.name || defaultFallbackName}
                  </p>
                  <p className="text-[10px] text-[#717171] uppercase tracking-wider font-mono mt-0.5">
                    {activeWorkspace?.role || 'owner'} • {workspaces.length || 1} space{workspaces.length > 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              <ChevronDown className={`w-3.5 h-3.5 text-[#717171] transition-transform ${isWorkspaceMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown Menu */}
            {isWorkspaceMenuOpen && (
              <div className="absolute left-1 right-1 top-full mt-1 bg-white border border-[#EBEBEB] rounded-2xl shadow-xl z-50 p-1.5 space-y-1">
                <div className="px-2.5 py-1 text-[10px] font-bold text-[#717171] uppercase tracking-wider">
                  Workspaces
                </div>
                <div className="max-h-48 overflow-y-auto space-y-0.5">
                  {workspaces.map((ws) => {
                    const isCurrent = ws.id === activeWorkspace?.id;
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => handleSwitchWorkspace(ws.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition cursor-pointer text-left ${
                          isCurrent ? 'bg-[#F3F4F6] font-semibold text-black' : 'text-[#374151] hover:bg-[#FAFAFA]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-5 h-5 rounded-md bg-neutral-200 text-neutral-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                            {ws.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="truncate">{ws.name}</span>
                        </div>
                        {isCurrent && <Check className="w-3.5 h-3.5 text-[#008A05] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1 border-t border-[#EBEBEB]">
                  <button
                    type="button"
                    onClick={() => {
                      setIsWorkspaceMenuOpen(false);
                      setShowCreateWsModal(true);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 text-xs font-semibold text-[#111111] hover:bg-[#FAFAFA] rounded-xl transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create new workspace</span>
                  </button>
                </div>
              </div>
            )}

            {/* Live Browser Timezone Clock directly under Workspace Switcher */}
            <div
              id="sidebar-local-timezone-clock"
              className="mt-2 px-2.5 py-2 rounded-xl border border-[#EBEBEB] bg-white flex items-center justify-between gap-2 shadow-2xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-bold text-[#111111] leading-tight">
                    {localClock ? localClock.timeStr : '--:--:--'}
                  </div>
                  <div className="text-[9px] font-mono text-[#717171] truncate mt-0.5">
                    {localClock ? localClock.tzStr : 'Local Timezone'}
                  </div>
                </div>
              </div>
              <span className="text-[10px] font-medium text-[#555555] bg-[#FAFAFA] px-2 py-0.5 rounded-md border border-[#EBEBEB] shrink-0">
                {localClock ? localClock.dateStr : 'Today'}
              </span>
            </div>
          </div>

          {/* Dedicated Overview Page Link */}
          <div className="pt-1 pb-1">
              <Link
                href="/overview"
                prefetch={true}
                onMouseEnter={() => router.prefetch('/overview')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] transition-all font-medium ${
                  pathname === '/overview' || pathname === '/dashboard'
                    ? 'bg-[#111111] text-white shadow-xs'
                    : 'text-[#555555] hover:text-[#111111] hover:bg-[#F7F7F7]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <LayoutGrid className={`w-4 h-4 shrink-0 ${pathname === '/overview' || pathname === '/dashboard' ? 'text-white' : 'text-[#717171]'}`} />
                  <span className="whitespace-nowrap font-medium">Overview</span>
                </div>
                <span
                  className={`text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded-md border shrink-0 ml-1.5 ${
                    pathname === '/overview' || pathname === '/dashboard'
                      ? 'bg-neutral-800 text-neutral-200 border-neutral-700'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  Global
                </span>
              </Link>
            </div>

            {/* 4 PRODUCT SECTIONS: FOUNDATION, PRODUCTIVITY, COMMUNICATION, BUSINESS */}
            <div className="space-y-4 pt-1">
              {navCategories.map((category, catIndex) => {
                const isCollapsed = !!collapsedCategories[category.id];
                const hasActiveProduct = category.items.some((item) => item.activeMatch(pathname, searchParams));

                return (
                  <div key={category.id} className="space-y-1">
                    {/* Section Divider (if not first section) */}
                    {catIndex > 0 && (
                      <div className="pt-2 mb-2 border-t border-[#EBEBEB]" />
                    )}

                    {/* Section Header with Collapsible Chevron */}
                    <button
                      type="button"
                      onClick={() => toggleCategory(category.id)}
                      className="w-full flex items-center justify-between px-1 py-1 rounded-lg hover:bg-[#F7F7F7] transition cursor-pointer select-none group text-left"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] font-bold text-[#8A8884] uppercase tracking-wider group-hover:text-[#111111] transition-colors">
                          {category.title}
                        </span>
                        <span className="text-[10px] text-[#A3A29E] font-normal lowercase tracking-normal">
                          ({category.subtitle})
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        {isCollapsed && hasActiveProduct && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Active product inside" />
                        )}
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-[#8A8884] group-hover:text-[#111111] transition-transform duration-200 ${
                            isCollapsed ? '-rotate-90' : 'rotate-0'
                          }`}
                        />
                      </div>
                    </button>

                    {/* Collapsible Items List */}
                    {!isCollapsed && (
                      <nav className="space-y-0.5 pt-0.5">
                        {category.items.map((item) => {
                          const isSelected = item.activeMatch(pathname, searchParams);
                          const IconComponent = item.icon;
                          const isProductActive = item.productKey ? activeProductKeys.has(item.productKey) : false;

                          return (
                            <Link
                              key={item.name}
                              href={item.href}
                              prefetch={true}
                              onMouseEnter={() => router.prefetch(item.href)}
                              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[13px] transition-all font-medium group ${
                                isSelected
                                  ? 'bg-[#111111] text-white shadow-xs'
                                  : 'text-[#555555] hover:text-[#111111] hover:bg-[#F7F7F7]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <IconComponent className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-[#717171] group-hover:text-[#111111]'}`} />
                                <div className="flex items-center gap-1.5 min-w-0 truncate">
                                  <span className="truncate font-medium">{item.name}</span>
                                  {item.subtitle && (
                                    <span className={`text-[10px] font-mono shrink-0 ${isSelected ? 'text-neutral-300' : 'text-[#8A8884]'}`}>
                                      ({item.subtitle})
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Green usage dot if active, gray if empty */}
                              <div className="flex items-center gap-1.5 shrink-0 ml-1.5">
                                <span
                                  className={`w-2 h-2 rounded-full transition-colors ${
                                    isProductActive
                                      ? 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]'
                                      : 'bg-neutral-300'
                                  }`}
                                  title={isProductActive ? `${item.name}: Active usage detected` : `${item.name}: Empty`}
                                />
                              </div>
                            </Link>
                          );
                        })}
                      </nav>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Plan Status & Direct Billing Upgrade Card */}
            <div className="p-3 bg-[#F9FAFB] rounded-xl border border-[#E5E7EB] space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#111111]">
                <div className="flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{wsPlanMeta.tierName} Plan</span>
                </div>
                <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                  {wsPlanMeta.ownedWorkspacesCount}/{wsPlanMeta.maxWorkspaces} WS
                </span>
              </div>
              <div className="text-[10px] text-[#6B7280] leading-snug">
                {wsPlanMeta.tierName === 'Free'
                  ? 'Need more workspaces or 100 GB+ storage? Upgrade to Starter (3 WS), Pro (5 WS), or Enterprise (10 WS).'
                  : wsPlanMeta.tierName === 'Starter'
                  ? 'Scale to Pro (5 WS · 500 GB) or add extra workspace seats in Billing.'
                  : wsPlanMeta.tierName === 'Pro'
                  ? 'Scale to Enterprise (10 WS · 3 TB) or add more seats in Billing.'
                  : 'Add extra seats or manage Stripe invoices in Billing.'}
              </div>
              <button
                type="button"
                id="sidebar-upgrade-billing-btn"
                onClick={() => {
                  setAccountSettingsTab('billing');
                  setShowAccountSettingsModal(true);
                }}
                className="w-full py-1.5 px-2.5 rounded-lg bg-[#111111] hover:bg-black text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <span>{wsPlanMeta.tierName === 'Free' ? 'Upgrade Plan' : 'Upgrade / Billing'}</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
        </div>


        {/* Bottom Profile Footer: Direct User Account Bar */}
        <div className="pt-3 border-t border-[#EBEBEB] relative">
          <div 
            onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
            className="flex items-center justify-between p-2 rounded-[10px] hover:bg-[#F7F7F7] transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-[#F0F0F0] text-[#222222] font-semibold text-xs flex items-center justify-center shrink-0">
                {initial}
              </div>
              <div className="min-w-0 text-left">
                <p className="text-[13px] font-semibold text-[#222222] truncate leading-tight">
                  {userEmail}
                </p>
                <p className="text-[11px] text-[#717171] truncate leading-tight mt-0.5">
                  {wsPlanMeta.tierName} • {wsPlanMeta.totalCapacityGb >= 1024 ? `${wsPlanMeta.totalCapacityGb / 1024} TB` : `${wsPlanMeta.totalCapacityGb} GB`} • {activeAliasesCount} {activeAliasesCount === 1 ? 'alias' : 'aliases'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#717171] shrink-0" />
          </div>

          {/* Profile Popover / Dropdown */}
          {isProfileMenuOpen && (
            <div className="absolute bottom-16 left-2 right-2 bg-white rounded-2xl shadow-xl border border-[#EBEBEB] p-2 space-y-1 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
              <button
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  setAccountSettingsTab('profile');
                  setShowAccountSettingsModal(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#222222] hover:bg-[#F7F7F7] transition-colors text-left cursor-pointer"
              >
                <User className="w-4 h-4 text-[#717171]" />
                <span>Account Settings</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  handleLockSession();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#222222] hover:bg-[#F7F7F7] transition-colors text-left cursor-pointer"
              >
                <Lock className="w-4 h-4 text-[#717171]" />
                <span>Lock Session</span>
              </button>

              <div className="border-t border-[#EBEBEB] my-1" />

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#C13515] hover:bg-rose-50 transition-colors text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#C13515]" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ======================================================== */}
      {/* TABLET HORIZONTAL PILL BAR: (768px - 1023px)             */}
      {/* ======================================================== */}
      <div className="hidden md:flex lg:hidden w-full overflow-x-auto no-scrollbar py-3 px-6 border-b border-[#EBEBEB] bg-white gap-2 sticky top-0 z-40 items-center justify-between">
        <Link href="/stealthrelay" className="flex items-center gap-2 font-bold text-base text-[#222222] shrink-0 mr-4">
          <div className="w-6 h-6 rounded-md bg-black text-white flex items-center justify-center font-bold text-xs">
            SR
          </div>
          <span>Stealth Relay</span>
        </Link>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <Link
            href="/overview"
            prefetch={true}
            onMouseEnter={() => router.prefetch('/overview')}
            className={`px-3.5 py-1.5 rounded-full text-xs shrink-0 transition-colors ${
              pathname === '/overview' || pathname === '/dashboard'
                ? 'bg-[#111111] text-white font-semibold shadow-2xs' 
                : 'text-[#717171] hover:text-[#222222]'
            }`}
          >
            Overview
          </Link>
          {navTabs.map((item) => {
            const isSelected = item.activeMatch(pathname, searchParams);
            return (
              <Link
                key={item.name}
                href={item.href}
                prefetch={true}
                onMouseEnter={() => router.prefetch(item.href)}
                className={`px-3.5 py-1.5 rounded-full text-xs shrink-0 transition-colors ${
                  isSelected 
                    ? 'bg-[#111111] text-white font-semibold shadow-2xs' 
                    : 'text-[#717171] hover:text-[#222222]'
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </div>
      </div>

      {/* ======================================================== */}
      {/* NATIVE PWA MOBILE TOP BAR: (320px - 767px)               */}
      {/* ======================================================== */}
      <header className="flex md:hidden h-14 items-center justify-between px-3.5 border-b border-[#EBEBEB] bg-white/95 backdrop-blur-md sticky top-0 z-40 gap-2 pt-safe">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="p-2 -ml-1 text-[#111111] hover:bg-[#F7F7F7] active:scale-95 rounded-xl transition cursor-pointer shrink-0"
            aria-label="Open App Menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/overview" className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-[#111111] text-white flex items-center justify-center shrink-0">
              <StealthMark className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-sm text-[#111111] truncate">
              {(() => {
                if (pathname === '/overview' || pathname === '/dashboard') return 'Overview';
                if (pathname.startsWith('/workspace')) return 'Workspaces';
                if (pathname.startsWith('/settings')) return 'Settings';
                for (const c of navCategories) {
                  for (const it of c.items) {
                    if (it.activeMatch(pathname, searchParams)) return it.name;
                  }
                }
                return 'Stealth Relay';
              })()}
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* 1-Tap Mobile Workspace Switcher Pill */}
          <button
            type="button"
            onClick={() => setIsMobileWorkspaceSheetOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[#E5E2D9] bg-[#FAF8F5] hover:bg-[#F1EFE9] text-[11px] font-semibold text-[#111111] max-w-[130px] active:scale-95 transition cursor-pointer"
            aria-label="Switch Workspace"
          >
            <span className="w-4 h-4 rounded-full bg-[#111111] text-white text-[9px] font-bold flex items-center justify-center shrink-0">
              {((activeWorkspace?.name || defaultFallbackName).charAt(0)).toUpperCase()}
            </span>
            <span className="truncate">{activeWorkspace?.name || defaultFallbackName}</span>
            <ChevronDown className="w-3 h-3 text-slate-500 shrink-0" />
          </button>

          <button
            type="button"
            onClick={handleLockSession}
            title="Lock Session"
            aria-label="Lock Session"
            className="p-2 rounded-full hover:bg-[#F7F7F7] text-[#555555] active:scale-95 transition cursor-pointer"
          >
            <Lock className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ======================================================== */}
      {/* MAIN CONTENT AREA: 100% Full Width across PC & Devices    */}
      {/* ======================================================== */}
      <main className={`flex-1 min-w-0 bg-white w-full ${noPadding ? 'p-0 flex flex-col pb-16 md:pb-0' : 'pb-24 md:pb-12'}`}>
        {noPadding ? (
          children
        ) : (
          <div className="w-full px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6 sm:py-8 lg:py-10">
            {children}
          </div>
        )}
      </main>
      </div>

      {/* ======================================================== */}
      {/* NATIVE PWA 5-TAB BOTTOM NAVIGATION BAR (Mobile)          */}
      {/* ======================================================== */}
      <nav
        aria-label="Mobile Workspace Navigation"
        className="flex md:hidden fixed bottom-0 left-0 right-0 h-[66px] bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] z-50 items-center justify-around px-2 pb-safe select-none shadow-[0_-4px_20px_rgba(0,0,0,0.04)]"
      >
        <Link
          href="/overview"
          prefetch={true}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl transition active:scale-95 ${
            pathname === '/overview' || pathname === '/dashboard' ? 'text-[#111111] font-bold' : 'text-[#717171]'
          }`}
        >
          <LayoutGrid className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">Overview</span>
        </Link>

        <Link
          href="/stealthvault"
          prefetch={true}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl transition active:scale-95 ${
            pathname.startsWith('/stealthvault') || pathname.startsWith('/vault') ? 'text-[#111111] font-bold' : 'text-[#717171]'
          }`}
        >
          <Lock className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">Vault</span>
        </Link>

        <Link
          href="/stealthrelay"
          prefetch={true}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl transition active:scale-95 ${
            pathname.startsWith('/stealthrelay') || pathname.startsWith('/relay') ? 'text-[#111111] font-bold' : 'text-[#717171]'
          }`}
        >
          <ShieldCheck className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">Relay</span>
        </Link>

        <Link
          href="/stealthchat"
          prefetch={true}
          className={`flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl transition active:scale-95 ${
            pathname.startsWith('/stealthchat') || pathname.startsWith('/chat') ? 'text-[#111111] font-bold' : 'text-[#717171]'
          }`}
        >
          <MessageSquareLock className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">Chat</span>
        </Link>

        <button
          type="button"
          onClick={() => setIsMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center flex-1 py-1.5 rounded-xl text-[#717171] hover:text-[#111111] active:scale-95 transition cursor-pointer"
          aria-label="Open All Apps Launcher"
        >
          <Layers className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">All Apps</span>
        </button>
      </nav>

      {/* ======================================================== */}
      {/* MOBILE WORKSPACE SWITCHER BOTTOM SHEET                   */}
      {/* ======================================================== */}
      {isMobileWorkspaceSheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setIsMobileWorkspaceSheetOpen(false)}
          />
          <div className="relative bg-white rounded-t-3xl p-5 shadow-2xl space-y-4 max-h-[75vh] overflow-y-auto z-10 pb-safe">
            <div className="w-10 h-1 rounded-full bg-neutral-300 mx-auto -mt-1" />
            <div className="flex items-center justify-between pb-2 border-b border-[#EBEBEB]">
              <div>
                <h3 className="text-sm font-extrabold text-[#111111]">Switch Workspace</h3>
                <p className="text-[11px] text-[#717171]">
                  {workspaces.length || 1} encrypted space{workspaces.length > 1 ? 's' : ''} connected
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileWorkspaceSheetOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F7F7F7] text-[#717171] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {(workspaces.length > 0
                ? workspaces
                : [{ id: 'default', name: defaultFallbackName, role: 'owner', owner_id: '', slug: 'default' }]
              ).map((ws) => {
                const isCurrent = ws.id === activeWorkspace?.id || (workspaces.length === 0 && ws.id === 'default');
                return (
                  <button
                    key={ws.id}
                    type="button"
                    onClick={() => {
                      if (ws.id !== 'default') handleSwitchWorkspace(ws.id);
                      setIsMobileWorkspaceSheetOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs transition cursor-pointer text-left border ${
                      isCurrent
                        ? 'bg-[#FAF8F5] border-[#111111] font-bold text-[#111111]'
                        : 'bg-white border-[#EBEBEB] text-[#374151] hover:bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-xl bg-[#111111] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {ws.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate">{ws.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 uppercase">
                          {ws.role || 'owner'}
                        </div>
                      </div>
                    </div>
                    {isCurrent && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-[#EBEBEB]">
              <button
                type="button"
                onClick={() => {
                  setIsMobileWorkspaceSheetOpen(false);
                  setShowCreateWsModal(true);
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Workspace</span>
              </button>
              <Link
                href="/workspace"
                onClick={() => setIsMobileWorkspaceSheetOpen(false)}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-[#EBEBEB] bg-white text-xs font-semibold text-[#111111]"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Manage Team</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MOBILE "ALL 16 APPS" NATIVE APP LAUNCHER SHEET           */}
      {/* ======================================================== */}
      {isMobileDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs animate-in fade-in"
            onClick={() => setIsMobileDrawerOpen(false)}
          />
          <div className="relative bg-white rounded-t-3xl p-5 shadow-2xl space-y-4 max-h-[86vh] overflow-y-auto z-10 animate-in slide-in-from-bottom duration-200 pb-safe">
            <div className="w-10 h-1 rounded-full bg-neutral-300 mx-auto -mt-1" />
            <div className="flex items-center justify-between pb-3 border-b border-[#EBEBEB]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#111111] text-white font-semibold text-xs flex items-center justify-center shrink-0">
                  {initial}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#111111] truncate">{userEmail}</p>
                  <p className="text-[10px] font-mono text-[#717171] truncate">
                    {activeWorkspace?.name || defaultFallbackName} • Zero Trace Active
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#F7F7F7] text-[#717171] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {canPwaInstall && (
              <button
                type="button"
                onClick={handleTriggerPwaInstall}
                className="w-full flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-emerald-700" />
                  <span>Install StealthRelay Native App (PWA)</span>
                </span>
                <Download className="w-4 h-4 text-emerald-700" />
              </button>
            )}

            {/* Dedicated Overview Link in Mobile Drawer */}
            <div className="pb-1">
              <Link
                href="/overview"
                prefetch={true}
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center justify-between p-3 rounded-2xl text-xs font-bold transition-colors ${
                  pathname === '/overview' || pathname === '/dashboard'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#111111] bg-[#FAF8F5] border border-[#E8E5DC] hover:bg-[#EBEBEB]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4 text-emerald-500" />
                  <span>Stealth Overview &amp; Storage</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Global
                </span>
              </Link>
            </div>

            {/* 4 Grouped Product Sections in Mobile Launcher */}
            <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
              {navCategories.map((category, catIdx) => (
                <div key={category.id} className="space-y-1.5">
                  {catIdx > 0 && <div className="border-t border-[#EBEBEB] pt-2" />}
                  <div className="flex items-center gap-1.5 px-1">
                    <span className="text-[10px] font-bold text-[#8A8884] uppercase tracking-wider">
                      {category.title}
                    </span>
                    <span className="text-[10px] text-[#A3A29E] lowercase font-normal">
                      ({category.subtitle})
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {category.items.map((item) => {
                      const isSelected = item.activeMatch(pathname, searchParams);
                      const Icon = item.icon;
                      const isProductActive = item.productKey ? activeProductKeys.has(item.productKey) : false;

                      return (
                        <Link
                          key={item.name}
                          href={item.href}
                          prefetch={true}
                          onClick={() => setIsMobileDrawerOpen(false)}
                          className={`flex items-center justify-between p-2.5 rounded-xl text-xs font-semibold transition-colors border ${
                            isSelected
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'text-[#222222] bg-[#FCFCFA] border-[#EBEBEB] hover:bg-[#F7F7F7]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : 'text-[#555555]'}`} />
                            <span className="truncate">{item.name}</span>
                          </div>
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ml-1 ${
                              isProductActive ? 'bg-emerald-500' : 'bg-neutral-300'
                            }`}
                          />
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EBEBEB]">
              <button
                type="button"
                onClick={() => {
                  setIsMobileDrawerOpen(false);
                  setIsMobileWorkspaceSheetOpen(true);
                }}
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl text-xs font-semibold text-[#222222] bg-[#FAF8F5] border border-[#E5E2D9] cursor-pointer"
              >
                <Layers className="w-4 h-4 text-[#555555]" />
                <span>Switch Space</span>
              </button>

              <Link
                href="/workspace"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl text-xs font-semibold text-[#222222] bg-[#FAF8F5] border border-[#E5E2D9]"
              >
                <Users className="w-4 h-4 text-[#555555]" />
                <span>Workspace &amp; Team</span>
              </Link>

              <Link
                href="/settings"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl text-xs font-semibold text-[#222222] bg-[#FAF8F5] border border-[#E5E2D9]"
              >
                <User className="w-4 h-4 text-[#555555]" />
                <span>Account Settings</span>
              </Link>

              <Link
                href="/settings?tab=billing"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="flex items-center justify-center gap-2 p-2.5 rounded-xl text-xs font-semibold text-[#222222] bg-[#FAF8F5] border border-[#E5E2D9]"
              >
                <CreditCard className="w-4 h-4 text-[#555555]" />
                <span>Billing &amp; Plan</span>
              </Link>
            </div>

            <div className="pt-2 border-t border-[#EBEBEB] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileDrawerOpen(false);
                  handleLockSession();
                }}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl border border-[#EBEBEB] text-xs font-semibold text-[#222222] hover:bg-[#F7F7F7] cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>Lock Session</span>
              </button>

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-50 text-[#C13515] text-xs font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Create Workspace Modal */}
      {showCreateWsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-[#EBEBEB] space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[#111111]">Create Workspace</h3>
                <p className="text-xs text-[#717171] mt-0.5">
                  e.g., &ldquo;Engineering Workspace&rdquo; or &ldquo;Stealth Ops&rdquo;
                </p>

              </div>
              <button
                type="button"
                onClick={() => setShowCreateWsModal(false)}
                className="text-[#717171] hover:text-black p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateWorkspace} className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-[#111111] block mb-1">
                  Workspace Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Workspace name..."
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded-xl px-3.5 py-2.5 text-xs text-[#111111] focus:outline-hidden focus:border-black"
                  autoFocus
                />
              </div>

              {/* Storage Allocation Slider / Input (Enforced by Plan Pool & 50%/10GB Rules) */}
              {wsPlanMeta.totalCapacityGb <= 2 || wsPlanMeta.ownedWorkspacesCount >= wsPlanMeta.maxWorkspaces ? (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900 space-y-2">
                  <div className="font-semibold">
                    {wsPlanMeta.totalCapacityGb <= 2
                      ? 'Free Plan supports 1 Workspace (2 GB).'
                      : `Your ${wsPlanMeta.tierName} plan limit (${wsPlanMeta.ownedWorkspacesCount}/${wsPlanMeta.maxWorkspaces} workspaces) has been reached.`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateWsModal(false);
                      setAccountSettingsTab('billing');
                      setShowAccountSettingsModal(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-black text-white text-xs font-semibold cursor-pointer"
                  >
                    Upgrade Plan in Billing
                  </button>
                </div>
              ) : (
                <div className="bg-[#FAFAFA] p-3 rounded-2xl border border-[#EBEBEB] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#111111]">Storage Allocation</span>
                    <span className="font-mono font-bold text-xs bg-neutral-200/80 px-2 py-0.5 rounded-lg text-black">
                      {newWsStorageAllocation} GB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={Math.max(10, wsPlanMeta.remainingDistributableGb)}
                    step={5}
                    value={Math.min(Math.max(10, newWsStorageAllocation), Math.max(10, wsPlanMeta.remainingDistributableGb))}
                    onChange={(e) => setNewWsStorageAllocation(Number(e.target.value))}
                    className="w-full accent-black cursor-pointer"
                  />
                  <div className="flex items-center justify-between text-[10px] text-neutral-500">
                    <span>Min: 10 GB</span>
                    <span>
                      Total pool: {wsPlanMeta.totalCapacityGb >= 1024 ? `${wsPlanMeta.totalCapacityGb / 1024} TB` : `${wsPlanMeta.totalCapacityGb} GB`}
                    </span>
                    <span>
                      Available to split: {wsPlanMeta.remainingDistributableGb} GB
                    </span>
                  </div>
                  <p className="text-[10px] text-neutral-400 leading-tight">
                    Primary workspace must keep at least 50% ({wsPlanMeta.minPrimaryGb} GB). Vault &amp; product data remain strictly partitioned.
                  </p>
                </div>
              )}

              {createWsError && (
                <p className="text-[11px] text-rose-600 font-medium">{createWsError}</p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setCreateWsError(null);
                    setShowCreateWsModal(false);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-[#717171] hover:text-black cursor-pointer"
                >
                  Cancel
                </button>
                {wsPlanMeta.totalCapacityGb > 2 && wsPlanMeta.ownedWorkspacesCount < wsPlanMeta.maxWorkspaces && (
                  <button
                    type="submit"
                    disabled={isCreatingWs || !newWsName.trim()}
                    className="px-5 py-2 bg-black hover:bg-neutral-800 text-white text-xs font-semibold rounded-xl transition cursor-pointer disabled:opacity-50"
                  >
                    {isCreatingWs ? 'Creating...' : 'Create'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Settings Popup Modal */}
      <AccountSettingsModal
        isOpen={showAccountSettingsModal}
        onClose={() => setShowAccountSettingsModal(false)}
        initialTab={accountSettingsTab}
        activeWorkspace={activeWorkspace}
      />

      {isShellOnlyRoute && (
        <SovereignLockModal
          isOpen={isGlobalLocked}
          productName="Stealth Workspace"
          pinValue={globalUnlockPin}
          onPinChange={(val) => {
            setGlobalUnlockPin(val);
            if (globalLockError) setGlobalLockError('');
          }}
          error={globalLockError}
          onUnlock={async (e) => {
            e.preventDefault();
            await dismissSovereignLockWithoutPin();
            setIsGlobalLocked(false);
            setGlobalUnlockPin('');
            setGlobalLockError('');
          }}
          onBypass={async () => {
            await dismissSovereignLockWithoutPin();
            setIsGlobalLocked(false);
            setGlobalUnlockPin('');
            setGlobalLockError('');
          }}
          onExternalLock={() => setIsGlobalLocked(true)}
          overlayId="global-session-locked-overlay"
          inputId="global-unlock-pin-input"
          submitButtonId="global-unlock-submit-btn"
        />
      )}

    </div>
  );
}

export default function AppWorkspaceShell(props: AppWorkspaceShellProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <AppWorkspaceShellInner {...props} />
    </Suspense>
  );
}
