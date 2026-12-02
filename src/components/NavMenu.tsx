'use client';

import Link from 'next/link';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import {
  Database,
  Lock,
  ChevronDown,
  Menu,
  X,
  LogOut,
  Shield,
  User,
  ArrowRight,
  LayoutGrid,
  BookOpen,
  Activity,
  Newspaper,
  Wrench,
  Sparkles,
  Mail,
  Flame,
  KeyRound,
  FileText,
  Table2,
  NotebookPen,
  PenTool,
  CheckSquare,
  Calendar,
  Users,
  CalendarClock,
  Video,
  MessageSquare,
  Briefcase,
  FileSignature,
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { StealthMark } from '@/components/StealthMark';
import {
  ALL_16_SOVEREIGN_PRODUCTS,
  PRODUCT_CATEGORIES,
  type SovereignProductMeta,
} from '@/data/products16';

const PRODUCT_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  relay: Mail,
  vanish: Flame,
  vault: Database,
  pass: KeyRound,
  writer: FileText,
  sheet: Table2,
  notes: NotebookPen,
  canvas: PenTool,
  tasks: CheckSquare,
  calendar: Calendar,
  contacts: Users,
  bookings: CalendarClock,
  meeting: Video,
  chat: MessageSquare,
  crm: Briefcase,
  sign: FileSignature,
};

export interface DynamicNavItem {
  id?: string;
  label: string;
  url: string;
  type?: 'page' | 'custom';
  newTab?: boolean;
  target?: '_self' | '_blank';
  cssClass?: string;
  parentId?: string;
}

const DEFAULT_HEADER_NAV_ITEMS: DynamicNavItem[] = [
  { id: 'mh_hom', label: 'Home', url: '/', target: '_self' },
  { id: 'mh_prd', label: 'Products', url: '/#all-products', target: '_self' },
  { id: 'mh_sol', label: 'Solutions', url: '/solutions', target: '_self' },
  { id: 'mh_res', label: 'Resources', url: '/docs', target: '_self' },
  { id: 'mh_doc', label: 'Documentation', url: '/docs', target: '_self', parentId: 'mh_res' },
  { id: 'mh_sts', label: 'System Status', url: '/status', target: '_self', parentId: 'mh_res' },
  { id: 'mh_blg', label: 'Security Blog', url: '/blog', target: '_self', parentId: 'mh_res' },
  { id: 'mh_pri', label: 'Pricing', url: '/pricing', target: '_self' },
];

export default function NavMenu({
  dynamicHeaderItems,
}: {
  dynamicHeaderItems?: DynamicNavItem[];
}) {
  const { data: session, status } = useSession();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mobileAccordion, setMobileAccordion] = useState<string | null>('products');
  const [openDesktopMenu, setOpenDesktopMenu] = useState<string | null>(null);
  const [hoveredProduct, setHoveredProduct] = useState<SovereignProductMeta>(ALL_16_SOVEREIGN_PRODUCTS[0]);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pathname = usePathname();
  const [subPlan, setSubPlan] = useState<string | null>(null);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  // Close menus cleanly on route transitions
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setOpenDesktopMenu(null);
  }, [pathname]);

  const handleSignOut = async () => {
    sessionStorage.removeItem('stealth_vault_key');
    await signOut({ callbackUrl: '/' });
  };

  useEffect(() => {
    if (status === 'authenticated') {
      fetch('/api/user/subscription')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.plan) setSubPlan(data.plan);
        })
        .catch(() => {});
    }
  }, [status]);

  useEffect(() => {
    document.body.style.overflow = isMobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  const openMenu = (which: string) => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    setOpenDesktopMenu(which);
  };

  const scheduleCloseMenu = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      setOpenDesktopMenu(null);
    }, 150);
  };

  const isSignedIn = status === 'authenticated';
  const isProductsActive = pathname.startsWith('/products');

  const resolvedHeaderItems: DynamicNavItem[] =
    Array.isArray(dynamicHeaderItems) && dynamicHeaderItems.length > 0
      ? dynamicHeaderItems
      : DEFAULT_HEADER_NAV_ITEMS;
  const topLevelNavItems = resolvedHeaderItems.filter((it) => !it.parentId);
  const getChildren = (parentId?: string) =>
    parentId ? resolvedHeaderItems.filter((it) => it.parentId === parentId) : [];

  return (
    <div className="w-full flex-1 md:flex-initial flex items-center justify-between">
      {/* ======================================================== */}
      {/* SMOOTH MOBILE HEADER BAR (<768px)                        */}
      {/* ======================================================== */}
      <div className="flex md:hidden items-center justify-between w-full h-16 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 -ml-2 text-slate-800 hover:text-black rounded-xl hover:bg-[#FAF8F5] active:scale-95 transition focus:outline-none shrink-0 cursor-pointer"
            aria-label="Toggle Navigation Menu"
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link href="/" className="flex items-center gap-2 group min-w-0">
            <StealthMark className="w-5 h-5 text-[#111111] shrink-0" />
            <span className="font-sans font-extrabold tracking-tight text-sm text-[#111111] truncate">
              StealthRelay
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isSignedIn ? (
            <Link
              href="/overview"
              className="px-3.5 py-1.5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold whitespace-nowrap shadow-xs transition active:scale-95"
            >
              Console
            </Link>
          ) : (
            <Link
              href="/signup"
              className="px-3.5 py-1.5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold whitespace-nowrap shadow-xs transition active:scale-95"
            >
              Try for free
            </Link>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* DESKTOP CENTER NAVIGATION (CMS-DRIVEN HEADER MENU)       */}
      {/* ======================================================== */}
      <nav
        aria-label="Primary Frontend Navigation"
        className="hidden md:flex items-center gap-1 lg:gap-1.5 flex-1 justify-center px-3"
      >
        {topLevelNavItems.map((item, navIdx) => {
          const itemKey = item.id || `${item.label}_${navIdx}`;
          const isProductsMega = item.url === '/#all-products' || item.id === 'mh_prd';
          const childItems = getChildren(item.id);
          const openNewTab = item.target === '_blank' || Boolean(item.newTab);
          const extraClass = item.cssClass || '';
          const isExactActive =
            item.url === '/'
              ? pathname === '/'
              : Boolean(
                  item.url &&
                    item.url.startsWith('/') &&
                    (pathname === item.url || pathname.startsWith(`${item.url}/`))
                );

          if (isProductsMega) {
            return (
              <div
                key={itemKey}
                className="relative"
                onMouseEnter={() => openMenu('products')}
                onMouseLeave={scheduleCloseMenu}
              >
                <button
                  type="button"
                  data-testid="nav-products-trigger"
                  onClick={() =>
                    setOpenDesktopMenu(openDesktopMenu === 'products' ? null : 'products')
                  }
                  aria-expanded={openDesktopMenu === 'products'}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                    isProductsActive || openDesktopMenu === 'products'
                      ? 'bg-[#FAF8F5] text-[#111111] border border-[#E5E2D9]'
                      : 'text-slate-600 hover:text-black hover:bg-[#FAF8F5] border border-transparent'
                  } ${extraClass}`}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      openDesktopMenu === 'products' ? 'rotate-180 text-black' : ''
                    }`}
                  />
                </button>

                {openDesktopMenu === 'products' && (
                  <div
                    data-testid="products-mega-menu"
                    className="fixed left-0 right-0 top-16 z-50 pt-0"
                  >
              {/* Invisible hover bridge across border gap */}
              <div className="h-2 -mt-2 w-full bg-transparent" />
              <div className="w-full bg-white border-t border-b border-[#E5E7EB] shadow-xl">
                <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-12 gap-8 items-start">
                  {/* Left 8 Cols: Category Columns Listing All 16 Products */}
                  <div className="col-span-8 grid grid-cols-3 gap-8">
                    {/* Column 1: Foundation */}
                    {(['foundation'] as const).map((catKey) => {
                      const cat = PRODUCT_CATEGORIES.find((c) => c.key === catKey)!;
                      const items = ALL_16_SOVEREIGN_PRODUCTS.filter((p) => p.category === catKey);
                      return (
                        <div key={cat.key} className="space-y-3">
                          <div className="text-xs font-bold text-[#111111] tracking-tight px-1">
                            {cat.label}
                          </div>
                          <div className="space-y-1">
                            {items.map((prod) => {
                              const Icon = PRODUCT_ICON_MAP[prod.id] || Shield;
                              const isActiveHover = hoveredProduct.id === prod.id;
                              return (
                                <Link
                                  key={prod.id}
                                  href={prod.productHref}
                                  onMouseEnter={() => setHoveredProduct(prod)}
                                  onFocus={() => setHoveredProduct(prod)}
                                  onClick={() => setOpenDesktopMenu(null)}
                                  className={`flex items-center gap-3 px-2 py-2 rounded-xl transition ${
                                    isActiveHover
                                      ? 'bg-[#FAF8F5] text-black'
                                      : 'text-slate-700 hover:bg-[#FAF8F5] hover:text-black'
                                  }`}
                                >
                                  <span className="w-7 h-7 rounded-lg bg-[#FAF8F5] border border-[#E8E5DC] flex items-center justify-center shrink-0">
                                    <Icon className="w-3.5 h-3.5 text-[#111111]" />
                                  </span>
                                  <span className="text-[13px] font-medium truncate">
                                    {prod.title}
                                  </span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Column 2: Productivity */}
                    {(['productivity'] as const).map((catKey) => {
                      const cat = PRODUCT_CATEGORIES.find((c) => c.key === catKey)!;
                      const items = ALL_16_SOVEREIGN_PRODUCTS.filter((p) => p.category === catKey);
                      return (
                        <div key={cat.key} className="space-y-3">
                          <div className="text-xs font-bold text-[#111111] tracking-tight px-1">
                            {cat.label}
                          </div>
                          <div className="space-y-1">
                            {items.map((prod) => {
                              const Icon = PRODUCT_ICON_MAP[prod.id] || Shield;
                              const isActiveHover = hoveredProduct.id === prod.id;
                              return (
                                <Link
                                  key={prod.id}
                                  href={prod.productHref}
                                  onMouseEnter={() => setHoveredProduct(prod)}
                                  onFocus={() => setHoveredProduct(prod)}
                                  onClick={() => setOpenDesktopMenu(null)}
                                  className={`flex items-center gap-3 px-2 py-2 rounded-xl transition ${
                                    isActiveHover
                                      ? 'bg-[#FAF8F5] text-black'
                                      : 'text-slate-700 hover:bg-[#FAF8F5] hover:text-black'
                                  }`}
                                >
                                  <span className="w-7 h-7 rounded-lg bg-[#FAF8F5] border border-[#E8E5DC] flex items-center justify-center shrink-0">
                                    <Icon className="w-3.5 h-3.5 text-[#111111]" />
                                  </span>
                                  <span className="text-[13px] font-medium truncate">
                                    {prod.title}
                                  </span>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}

                    {/* Column 3: Communication & Business */}
                    <div className="space-y-6">
                      {(['communication', 'business'] as const).map((catKey) => {
                        const cat = PRODUCT_CATEGORIES.find((c) => c.key === catKey)!;
                        const items = ALL_16_SOVEREIGN_PRODUCTS.filter((p) => p.category === catKey);
                        return (
                          <div key={cat.key} className="space-y-3">
                            <div className="text-xs font-bold text-[#111111] tracking-tight px-1">
                              {cat.label}
                            </div>
                            <div className="space-y-1">
                              {items.map((prod) => {
                                const Icon = PRODUCT_ICON_MAP[prod.id] || Shield;
                                const isActiveHover = hoveredProduct.id === prod.id;
                                return (
                                  <Link
                                    key={prod.id}
                                    href={prod.productHref}
                                    onMouseEnter={() => setHoveredProduct(prod)}
                                    onFocus={() => setHoveredProduct(prod)}
                                    onClick={() => setOpenDesktopMenu(null)}
                                    className={`flex items-center gap-3 px-2 py-2 rounded-xl transition ${
                                      isActiveHover
                                        ? 'bg-[#FAF8F5] text-black'
                                        : 'text-slate-700 hover:bg-[#FAF8F5] hover:text-black'
                                    }`}
                                  >
                                    <span className="w-7 h-7 rounded-lg bg-[#FAF8F5] border border-[#E8E5DC] flex items-center justify-center shrink-0">
                                      <Icon className="w-3.5 h-3.5 text-[#111111]" />
                                    </span>
                                    <span className="text-[13px] font-medium truncate">
                                      {prod.title}
                                    </span>
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right 4 Cols: Featured Product Card */}
                  <div className="col-span-4">
                    <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] p-4 space-y-3">
                      <div className="aspect-16/10 w-full rounded-xl overflow-hidden border border-[#E5E2D9] bg-white">
                        <img
                          src={hoveredProduct.img}
                          alt={hoveredProduct.title}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-[#111111]">
                            {hoveredProduct.title}
                          </h4>
                          <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            {hoveredProduct.badge}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {hoveredProduct.desc}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-[#E8E5DC] flex items-center justify-between gap-2">
                        <Link
                          href={hoveredProduct.productHref}
                          onClick={() => setOpenDesktopMenu(null)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-black hover:underline"
                        >
                          <span>Explore {hoveredProduct.title}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={hoveredProduct.href}
                          onClick={() => setOpenDesktopMenu(null)}
                          className="px-3.5 py-1.5 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold transition"
                        >
                          Launch App
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
            );
          }

          if (childItems.length > 0) {
            const hasActiveChild = childItems.some(
              (c) => pathname === c.url || (c.url.startsWith('/') && pathname.startsWith(`${c.url}/`))
            );
            return (
              <div
                key={itemKey}
                className="relative"
                onMouseEnter={() => openMenu(itemKey)}
                onMouseLeave={scheduleCloseMenu}
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenDesktopMenu(openDesktopMenu === itemKey ? null : itemKey)
                  }
                  aria-expanded={openDesktopMenu === itemKey}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                    hasActiveChild || openDesktopMenu === itemKey
                      ? 'bg-[#FAF8F5] text-[#111111] border border-[#E5E2D9]'
                      : 'text-slate-600 hover:text-black hover:bg-[#FAF8F5] border border-transparent'
                  } ${extraClass}`}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                      openDesktopMenu === itemKey ? 'rotate-180 text-black' : ''
                    }`}
                  />
                </button>

                {openDesktopMenu === itemKey && (
                  <div className="absolute left-1/2 -translate-x-1/2 top-full pt-2.5 z-50 w-72">
                    <div className="bg-white border border-[#E5E7EB] rounded-2xl shadow-2xl p-2 space-y-1">
                      {childItems.map((child, cIdx) => {
                        const cNewTab = child.target === '_blank' || Boolean(child.newTab);
                        const cKey = child.id || `${child.label}_${cIdx}`;
                        const ChildIcon =
                          child.url === '/docs'
                            ? BookOpen
                            : child.url === '/status'
                            ? Activity
                            : child.url === '/blog'
                            ? Newspaper
                            : ArrowRight;
                        const inner = (
                          <div className="flex items-start gap-3">
                            <ChildIcon
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                child.url === '/status' ? 'text-emerald-600' : 'text-[#111111]'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-[#111111]">{child.label}</span>
                                {child.url === '/status' && (
                                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[9px] font-mono font-bold text-emerald-700">
                                    Live
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );

                        return cNewTab || child.url.startsWith('http') ? (
                          <a
                            key={cKey}
                            href={child.url}
                            target={cNewTab ? '_blank' : undefined}
                            rel={cNewTab ? 'noopener noreferrer' : undefined}
                            onClick={() => setOpenDesktopMenu(null)}
                            className={`block px-3 py-2.5 rounded-xl hover:bg-[#FAF8F5] transition ${child.cssClass || ''}`}
                          >
                            {inner}
                          </a>
                        ) : (
                          <Link
                            key={cKey}
                            href={child.url}
                            onClick={() => setOpenDesktopMenu(null)}
                            className={`block px-3 py-2.5 rounded-xl hover:bg-[#FAF8F5] transition ${child.cssClass || ''}`}
                          >
                            {inner}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          }

          if (openNewTab || item.url.startsWith('http')) {
            return (
              <a
                key={itemKey}
                href={item.url}
                target={openNewTab ? '_blank' : undefined}
                rel={openNewTab ? 'noopener noreferrer' : undefined}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-colors text-slate-600 hover:text-black hover:bg-[#FAF8F5] border border-transparent ${extraClass}`}
              >
                {item.label}
              </a>
            );
          }

          return (
            <Link
              key={itemKey}
              href={item.url}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-colors ${
                isExactActive
                  ? 'bg-[#FAF8F5] text-[#111111] border border-[#E5E2D9]'
                  : 'text-slate-600 hover:text-black hover:bg-[#FAF8F5] border border-transparent'
              } ${extraClass}`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* ======================================================== */}
      {/* SMOOTH MOBILE NAVIGATION SHEET (<768px, x.ai inspired)   */}
      {/* ======================================================== */}
      {isMobileMenuOpen &&
        mounted &&
        createPortal(
          <div className="md:hidden fixed inset-0 z-[99] bg-white flex flex-col justify-between animate-in fade-in duration-150">
            {/* Top Mobile Sheet Bar */}
            <div className="flex items-center justify-between px-4 h-16 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-md shrink-0">
              <Link
                href="/"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-2"
              >
                <div className="w-7 h-7 bg-[#111111] rounded-lg flex items-center justify-center">
                  <StealthMark className="w-3.5 h-3.5 text-white" />
                </div>
                <span className="font-sans font-black uppercase tracking-tight text-xs text-[#111111]">
                  StealthRelay
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 -mr-1 text-slate-700 hover:text-black rounded-xl hover:bg-[#FAF8F5] transition cursor-pointer"
                aria-label="Close Navigation Menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Mobile Nav Items (CMS Driven) */}
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-2">
              {topLevelNavItems.map((item, navIdx) => {
                const itemKey = item.id || `${item.label}_${navIdx}`;
                const isProductsMega = item.url === '/#all-products' || item.id === 'mh_prd';
                const childItems = getChildren(item.id);
                const openNewTab = item.target === '_blank' || Boolean(item.newTab);
                const isExactActive =
                  item.url === '/'
                    ? pathname === '/'
                    : Boolean(item.url?.startsWith('/') && (pathname === item.url || pathname.startsWith(`${item.url}/`)));

                if (isProductsMega) {
                  return (
                    <div key={itemKey} className="rounded-2xl border border-[#EAE7DF] bg-[#FCFCFA] overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setMobileAccordion(mobileAccordion === 'products' ? null : 'products')
                        }
                        className="w-full flex items-center justify-between px-4 py-3.5 text-base font-bold text-[#111111] cursor-pointer"
                      >
                        <span>{item.label}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                            mobileAccordion === 'products' ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {mobileAccordion === 'products' && (
                        <div className="px-3 pb-3 space-y-3 border-t border-[#EAE7DF] pt-3 bg-white">
                          {PRODUCT_CATEGORIES.map((cat) => {
                            const items = ALL_16_SOVEREIGN_PRODUCTS.filter(
                              (p) => p.category === cat.key
                            );
                            return (
                              <div key={cat.key} className="space-y-1.5">
                                <div className="px-2 font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
                                  {cat.label} ({items.length})
                                </div>
                                <div className="grid grid-cols-2 gap-1.5">
                                  {items.map((prod) => (
                                    <Link
                                      key={prod.id}
                                      href={prod.productHref}
                                      onClick={() => setIsMobileMenuOpen(false)}
                                      className="p-2.5 rounded-xl border border-[#EAE7DF] bg-[#FAF8F5]/70 hover:bg-[#FAF8F5] transition"
                                    >
                                      <div className="text-xs font-bold text-[#111111] truncate">
                                        {prod.title}
                                      </div>
                                      <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                        {prod.badge}
                                      </div>
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                if (childItems.length > 0) {
                  return (
                    <div key={itemKey} className="rounded-2xl border border-[#EAE7DF] bg-[#FCFCFA] overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          setMobileAccordion(mobileAccordion === itemKey ? null : itemKey)
                        }
                        className="w-full flex items-center justify-between px-4 py-3.5 text-base font-bold text-[#111111] cursor-pointer"
                      >
                        <span>{item.label}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                            mobileAccordion === itemKey ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {mobileAccordion === itemKey && (
                        <div className="px-3 pb-3 space-y-1 border-t border-[#EAE7DF] pt-2 bg-white">
                          {childItems.map((child, cIdx) => {
                            const cNewTab = child.target === '_blank' || Boolean(child.newTab);
                            const ChildIcon =
                              child.url === '/docs'
                                ? BookOpen
                                : child.url === '/status'
                                ? Activity
                                : child.url === '/blog'
                                ? Newspaper
                                : ArrowRight;
                            return cNewTab || child.url.startsWith('http') ? (
                              <a
                                key={child.id || cIdx}
                                href={child.url}
                                target={cNewTab ? '_blank' : undefined}
                                rel={cNewTab ? 'noopener noreferrer' : undefined}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-[#111111] hover:bg-[#FAF8F5] ${child.cssClass || ''}`}
                              >
                                <span>{child.label}</span>
                                <ChildIcon className="w-4 h-4 text-slate-400" />
                              </a>
                            ) : (
                              <Link
                                key={child.id || cIdx}
                                href={child.url}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-[#111111] hover:bg-[#FAF8F5] ${child.cssClass || ''}`}
                              >
                                <span>{child.label}</span>
                                <ChildIcon className={`w-4 h-4 ${child.url === '/status' ? 'text-emerald-600' : 'text-slate-400'}`} />
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                return openNewTab || item.url.startsWith('http') ? (
                  <a
                    key={itemKey}
                    href={item.url}
                    target={openNewTab ? '_blank' : undefined}
                    rel={openNewTab ? 'noopener noreferrer' : undefined}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-4 py-3.5 rounded-2xl text-base font-bold transition text-[#111111] hover:bg-[#FAF8F5] ${item.cssClass || ''}`}
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </a>
                ) : (
                  <Link
                    key={itemKey}
                    href={item.url}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-4 py-3.5 rounded-2xl text-base font-bold transition ${
                      isExactActive
                        ? 'bg-[#FAF8F5] text-[#111111] border border-[#E5E2D9]'
                        : 'text-[#111111] hover:bg-[#FAF8F5]'
                    } ${item.cssClass || ''}`}
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                  </Link>
                );
              })}
            </div>

            {/* Bottom Mobile CTA Dock */}
            <div className="p-4 border-t border-[#E5E7EB] bg-[#F9FAFB] space-y-2.5 pb-safe">
              {isSignedIn ? (
                <>
                  <Link
                    href="/overview"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="w-full block py-3 text-center bg-[#111111] hover:bg-black text-white font-bold text-sm rounded-full shadow-xs transition"
                  >
                    Open Workspace
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      handleSignOut();
                    }}
                    className="w-full py-2.5 text-center border border-[#E5E7EB] bg-white text-rose-700 font-semibold text-sm rounded-full hover:bg-rose-50 transition cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    href="/login"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="py-3 text-center bg-white border border-[#E5E7EB] text-slate-900 font-bold text-sm rounded-full hover:bg-slate-50 transition"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="py-3 text-center bg-[#111111] hover:bg-black text-white font-bold text-sm rounded-full shadow-xs transition"
                  >
                    Try for free
                  </Link>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* ======================================================== */}
      {/* DESKTOP RIGHT ACTIONS ("Try for free" pill CTA)          */}
      {/* ======================================================== */}
      <div className="hidden md:flex items-center gap-2.5 min-w-[180px] justify-end relative shrink-0">
        {isSignedIn ? (
          <div className="flex items-center gap-2.5">
            <Link
              href="/overview"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] hover:bg-black text-white text-xs font-bold transition shadow-xs whitespace-nowrap"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                className="flex items-center gap-1.5 px-2 py-1 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#FAF8F5] text-xs font-medium text-slate-800 hover:text-black transition focus:outline-none cursor-pointer"
                aria-label="Account Menu"
              >
                <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-[#111111] font-bold text-xs">
                  {session?.user?.email ? session.user.email.charAt(0).toUpperCase() : 'U'}
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isUserDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsUserDropdownOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-[#E5E7EB] bg-white shadow-xl z-50 text-xs text-left p-2">
                    <div className="px-3 py-2.5 border-b border-[#E5E7EB] mb-1">
                      <span className="text-slate-400 block text-[10px] uppercase font-mono">
                        Signed in as
                      </span>
                      <span className="text-slate-900 font-bold block truncate">
                        {session?.user?.email}
                      </span>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                        PLAN: {subPlan || 'ACTIVE'}
                      </span>
                    </div>

                    <Link
                      href="/overview"
                      onClick={() => setIsUserDropdownOpen(false)}
                      className="flex items-center justify-between px-3 py-2 hover:bg-slate-50 rounded-xl text-slate-700 hover:text-black transition"
                    >
                      <span className="font-medium">Stealth Overview</span>
                      <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
                    </Link>

                    <Link
                      href="/stealthvault"
                      onClick={() => setIsUserDropdownOpen(false)}
                      className="flex items-center justify-between px-3 py-2 hover:bg-slate-50 rounded-xl text-slate-700 hover:text-black transition"
                    >
                      <span className="font-medium">Stealth Vault</span>
                      <Database className="w-3.5 h-3.5 text-slate-400" />
                    </Link>

                    <Link
                      href="/settings"
                      onClick={() => setIsUserDropdownOpen(false)}
                      className="flex items-center justify-between px-3 py-2 hover:bg-slate-50 rounded-xl text-slate-700 hover:text-black transition"
                    >
                      <span className="font-medium">Account Settings</span>
                      <User className="w-3.5 h-3.5 text-slate-400" />
                    </Link>

                    <button
                      type="button"
                      id="nav-user-lock-session-btn"
                      onClick={() => {
                        setIsUserDropdownOpen(false);
                        if (typeof window !== 'undefined') {
                          sessionStorage.removeItem('stealth_vault_key');
                          sessionStorage.removeItem('stealth_vault_session');
                          window.location.reload();
                        }
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 hover:text-black rounded-xl transition font-medium flex items-center justify-between cursor-pointer"
                    >
                      <span>Lock Vault Session</span>
                      <Lock className="w-3.5 h-3.5 text-slate-400" />
                    </button>

                    <div className="border-t border-[#E5E7EB] my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsUserDropdownOpen(false);
                        handleSignOut();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-rose-50 text-rose-700 rounded-xl transition font-medium flex items-center justify-between cursor-pointer"
                    >
                      <span>Sign Out</span>
                      <LogOut className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex gap-2.5 items-center">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#FAF8F5] text-xs font-semibold text-slate-800 hover:text-black transition whitespace-nowrap"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111111] hover:bg-black text-white text-xs font-bold rounded-full transition shadow-xs whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Try for free</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
