'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import TrialBanner from '@/components/TrialBanner';
import NavMenu from '@/components/NavMenu';
import DashboardBottomNav from '@/components/DashboardBottomNav';
import CookieConsent from '@/components/CookieConsent';
import AnalyticsSnippetLoader from '@/components/AnalyticsSnippetLoader';
import Link from 'next/link';
import { ExternalLink, X } from 'lucide-react';
import { StealthMark } from '@/components/StealthMark';
import { CmsPageStatusAndOverlay } from '@/components/CmsPageFrontendOverlay';

export default function LayoutShell({
  children,
  initialCmsBundle,
}: {
  children: React.ReactNode;
  initialCmsBundle?: any;
}) {
  const pathname = usePathname();
  const [cmsBundle, setCmsBundle] = useState<any | null>(() => {
    if (initialCmsBundle) return initialCmsBundle;
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem('stealth_cms_public_v1');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.data && parsed?.expiresAt > Date.now()) {
            return parsed.data;
          }
        }
      } catch {}
    }
    return null;
  });
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);

  useEffect(() => {
    const loadPublicCms = (bustCache = false) => {
      fetch('/api/cms/public', bustCache ? { cache: 'no-store' } : undefined)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && !data.error) {
            setCmsBundle(data);
            try {
              sessionStorage.setItem(
                'stealth_cms_public_v1',
                JSON.stringify({ data, expiresAt: Date.now() + 120_000 })
              );
            } catch {}
          }
        })
        .catch(() => {});
    };
    if (!initialCmsBundle) {
      // Skip immediate duplicate network hit if sessionStorage cache is still fresh
      let hasFreshCache = false;
      try {
        const raw = sessionStorage.getItem('stealth_cms_public_v1');
        if (raw && JSON.parse(raw)?.expiresAt > Date.now()) {
          hasFreshCache = true;
        }
      } catch {}
      if (!hasFreshCache) {
        loadPublicCms(false);
      }
    }
    const handleCmsUpdated = () => {
      try {
        sessionStorage.removeItem('stealth_cms_public_v1');
      } catch {}
      loadPublicCms(true);
    };
    window.addEventListener('stealth-cms-updated', handleCmsUpdated);
    return () => window.removeEventListener('stealth-cms-updated', handleCmsUpdated);
  }, [initialCmsBundle]);

  // Lightweight first-party route view tracking deferred after critical paint
  useEffect(() => {
    if (!pathname || pathname.startsWith('/_next')) return;
    const timer = window.setTimeout(() => {
      try {
        let visitorId = sessionStorage.getItem('stealth_vid') || '';
        if (!visitorId) {
          visitorId = typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
            : `v_${Date.now()}`;
          sessionStorage.setItem('stealth_vid', visitorId);
        }
        fetch('/api/cms/public', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            action: 'track_pageview',
            path: pathname,
            visitorId,
            referrer: typeof document !== 'undefined' ? document.referrer : '',
          }),
        }).catch(() => {});
      } catch {}
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  // App workspace routes that render their own full-width studio layout
  const isWorkspaceRoute =
    pathname === '/overview' ||
    pathname.startsWith('/overview/') ||
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/workspace' ||
    pathname.startsWith('/workspace/') ||
    pathname === '/settings' ||
    pathname.startsWith('/settings/') ||
    pathname === '/secret' ||
    pathname.startsWith('/secret/') ||
    pathname === '/share' ||
    pathname.startsWith('/share/') ||
    pathname === '/vault' ||
    pathname.startsWith('/vault/') ||
    pathname === '/relay' ||
    pathname.startsWith('/relay/') ||
    pathname === '/stealthrelay' ||
    pathname.startsWith('/stealthrelay/') ||
    pathname === '/stealthvanish' ||
    pathname.startsWith('/stealthvanish/') ||
    pathname === '/stealthvault' ||
    pathname.startsWith('/stealthvault/') ||
    pathname === '/stealthmeeting' ||
    pathname.startsWith('/stealthmeeting/') ||
    pathname === '/meeting' ||
    pathname.startsWith('/meeting/') ||
    pathname === '/products' ||
    pathname === '/stealthpass' ||
    pathname.startsWith('/stealthpass/') ||
    pathname === '/pass' ||
    pathname.startsWith('/pass/') ||
    pathname === '/stealthnotes' ||
    pathname.startsWith('/stealthnotes/') ||
    pathname === '/stealthcanvas' ||
    pathname.startsWith('/stealthcanvas/') ||
    pathname === '/canvas' ||
    pathname.startsWith('/canvas/') ||
    pathname === '/stealthwriter' ||
    pathname.startsWith('/stealthwriter/') ||
    pathname === '/writer' ||
    pathname.startsWith('/writer/') ||
    pathname === '/stealthsheet' ||
    pathname.startsWith('/stealthsheet/') ||
    pathname === '/sheet' ||
    pathname.startsWith('/sheet/') ||
    pathname === '/notes' ||
    pathname.startsWith('/notes/') ||
    pathname === '/stealthtasks' ||
    pathname.startsWith('/stealthtasks/') ||
    pathname === '/tasks' ||
    pathname.startsWith('/tasks/') ||
    pathname === '/stealthcalendar' ||
    pathname.startsWith('/stealthcalendar/') ||
    pathname === '/calendar' ||
    pathname.startsWith('/calendar/') ||
    pathname === '/stealthcontacts' ||
    pathname.startsWith('/stealthcontacts/') ||
    pathname === '/contacts' ||
    pathname.startsWith('/contacts/') ||
    pathname === '/stealthchat' ||
    pathname.startsWith('/stealthchat/') ||
    pathname === '/chat' ||
    pathname.startsWith('/chat/') ||
    pathname === '/stealthcrm' ||
    pathname.startsWith('/stealthcrm/') ||
    pathname === '/crm' ||
    pathname.startsWith('/crm/') ||
    pathname === '/stealthsign' ||
    pathname.startsWith('/stealthsign/') ||
    pathname === '/sign' ||
    pathname.startsWith('/sign/') ||
    pathname === '/stealthbookings' ||
    pathname.startsWith('/stealthbookings/') ||
    pathname === '/bookings' ||
    pathname.startsWith('/bookings/') ||
    pathname === '/book' ||
    pathname.startsWith('/book/') ||
    pathname === '/stealthadmin' ||
    pathname.startsWith('/stealthadmin/') ||
    pathname === '/s' ||
    pathname.startsWith('/s/') ||
    pathname === '/v' ||
    pathname.startsWith('/v/') ||
    pathname === '/login' ||
    pathname.startsWith('/login/') ||
    pathname === '/admin/login' ||
    pathname.startsWith('/admin/login/') ||
    pathname === '/embed' ||
    pathname.startsWith('/embed/');

  if (isWorkspaceRoute) {
    return (
      <div className="min-h-screen w-full bg-white text-[#111111] flex flex-col antialiased selection:bg-neutral-900 selection:text-white font-sans">
        {children}
      </div>
    );
  }

  const siteSettings = cmsBundle?.settings || {};
  const headerWidget = cmsBundle?.widgets?.header;
  const headerConfig = headerWidget?.config || {};
  const footerWidget = cmsBundle?.widgets?.footer;
  const footerConfig = footerWidget?.config || {};
  const showFooterBrandWidget = footerWidget ? footerWidget.enabled !== false : true;
  const siteTitle = siteSettings.site_title || 'StealthRelay';
  const siteStatus = siteSettings.site_status || 'live';

  const headerStyle =
    headerConfig.style === 'emerald'
      ? 'bg-emerald-950 text-emerald-50 border-b border-emerald-800'
      : headerConfig.style === 'amber'
      ? 'bg-amber-950 text-amber-50 border-b border-amber-800'
      : 'bg-[#111111] text-white border-b border-neutral-800';

  const headerCtaClass =
    headerConfig.style === 'emerald'
      ? 'bg-emerald-400 text-emerald-950 hover:bg-emerald-300'
      : headerConfig.style === 'amber'
      ? 'bg-amber-300 text-amber-950 hover:bg-amber-200'
      : 'bg-white text-[#111111] hover:bg-neutral-200';

  return (
    <div className="min-h-screen flex flex-col bg-[#FCFCFA] text-[#111111] antialiased selection:bg-neutral-900 selection:text-white font-sans">
      {headerWidget?.enabled && !announcementDismissed && (headerConfig.text || headerConfig.ctaLabel) && (
        <div
          data-testid="cms-header-announcement"
          className={`relative px-4 py-2 text-xs ${headerStyle}`}
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-2.5 pr-6 text-center">
            {headerConfig.badge && (
              <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-mono font-bold uppercase tracking-wider">
                {headerConfig.badge}
              </span>
            )}
            {headerConfig.text && <span className="font-medium leading-snug">{headerConfig.text}</span>}
            {headerConfig.ctaLabel && (
              <Link
                href={headerConfig.ctaUrl || '/pricing'}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition ${headerCtaClass}`}
              >
                <span>{headerConfig.ctaLabel}</span>
              </Link>
            )}
          </div>
          {headerConfig.dismissible !== false && (
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => setAnnouncementDismissed(true)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-white/15 cursor-pointer opacity-80 hover:opacity-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {siteStatus === 'staging' && (
        <div
          id="cms-staging-banner"
          className="bg-amber-950 text-amber-200 border-b border-amber-700/50 px-4 py-1.5 text-center text-[11px] font-mono uppercase tracking-wider"
        >
          Staging Environment Active — Search Engine Indexing Disabled by Super Admin
        </div>
      )}

      <TrialBanner />

      {/* Crisp Cryptographic Console Header */}
      <header className="sticky top-0 z-50 w-full border-b border-[#E5E7EB] bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 gap-4">
          <Link href="/" className="hidden md:flex items-center gap-2 group shrink-0">
            {siteSettings.logo_url &&
            siteSettings.logo_url !== '/icon-192.png' &&
            siteSettings.logo_url !== '/logo.png' &&
            siteSettings.logo_url !== '/logo.svg' &&
            siteSettings.logo_url !== '/mark.svg' &&
            siteSettings.logo_url !== '/icon.svg' ? (
              <img
                src={siteSettings.logo_url}
                alt={siteTitle}
                className="h-8 w-auto max-w-[170px] object-contain"
              />
            ) : (
              <>
                <StealthMark className="w-6 h-6 text-[#111111] group-hover:scale-105 transition-transform duration-200" />
                <span className="font-sans font-extrabold tracking-tight text-[15px] text-[#111111]">
                  {siteTitle}
                </span>
              </>
            )}
          </Link>
          <NavMenu dynamicHeaderItems={cmsBundle?.menus?.header?.items} />
        </div>
      </header>

      <main className="flex-1 flex flex-col w-full">
        {children}
        <Suspense fallback={null}>
          <CmsPageStatusAndOverlay
            pageData={cmsBundle?.pagesByRoute?.[pathname] || null}
            seoSummary={cmsBundle?.seoSummary || null}
          />
        </Suspense>
      </main>

      {/* Crisp Footer: Platform, Resources, Company & Legal (About, Contact, Legal, GitHub placed here) */}
      <footer className="border-t border-[#E5E7EB] bg-[#F9FAFB] py-12 sm:py-16 relative overflow-hidden text-slate-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 mb-12">
            {/* Footer Brand & Compliance Widget Column */}
            {showFooterBrandWidget && (
              <div data-testid="cms-footer-brand-widget" className="sm:col-span-2 lg:col-span-4">
                <div className="flex items-center gap-2.5 mb-3.5">
                  {siteSettings.logo_url &&
                  siteSettings.logo_url !== '/icon-192.png' &&
                  siteSettings.logo_url !== '/logo.png' &&
                  siteSettings.logo_url !== '/logo.svg' &&
                  siteSettings.logo_url !== '/mark.svg' &&
                  siteSettings.logo_url !== '/icon.svg' ? (
                    <img
                      src={siteSettings.logo_url}
                      alt={siteTitle}
                      className="h-7 w-auto max-w-[160px] object-contain"
                    />
                  ) : (
                    <>
                      <StealthMark className="w-5 h-5 text-[#111111]" />
                      <span className="font-sans font-extrabold tracking-tight text-sm text-[#111111]">
                        {siteTitle}
                      </span>
                    </>
                  )}
                  <span className="text-[11px] font-mono text-slate-500 uppercase">
                    {footerConfig.versionTag && !footerConfig.versionTag.includes('16-App') ? footerConfig.versionTag : 'Zero Trace Suite'}
                  </span>
                </div>
                <p className="text-slate-600 text-sm leading-relaxed max-w-md font-sans mb-5">
                  {footerConfig.brandDescription && !footerConfig.brandDescription.includes('16 ')
                    ? footerConfig.brandDescription
                    : 'Zero-knowledge confidential workspace uniting client-encrypted applications with combined Stealth Vault storage and zero plaintext server exposure.'}
                </p>
                <div className="flex items-center gap-2 flex-wrap">
                  {(String(footerConfig.cryptoBadgesText || 'AES-256-GCM, ML-KEM-768 PQC, GF(2^8) Shamir'))
                    .split(',')
                    .map((b) => b.trim())
                    .filter(Boolean)
                    .map((badgeLabel) => (
                      <span
                        key={badgeLabel}
                        className="px-2.5 py-1 rounded-lg border border-[#E5E7EB] bg-white text-[11px] font-mono text-slate-700 font-semibold"
                      >
                        {badgeLabel}
                      </span>
                    ))}
                </div>
                {Array.isArray(footerConfig.socials) && footerConfig.socials.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap mt-3">
                    {footerConfig.socials.map((soc: string) => (
                      <span
                        key={soc}
                        className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-mono text-slate-600 font-semibold"
                      >
                        {soc}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Dynamic CMS Footer Navigation Menus (Platform, Company & Resources, Legal + Custom Footer Menus) */}
            {(() => {
              const allMenusMap = cmsBundle?.menus || {};
              const footerMenus = Object.values(allMenusMap)
                .filter((m: any) => m && m.location && m.location !== 'header')
                .sort((a: any, b: any) => {
                  const rank = (loc: string) =>
                    loc === 'footer_products'
                      ? 0
                      : loc === 'footer_resources'
                      ? 1
                      : loc === 'footer_legal'
                      ? 2
                      : 3;
                  return rank(a.location) - rank(b.location);
                }) as Array<{ id: string; name: string; location: string; items: any[] }>;

              const resolvedFooterMenus =
                footerMenus.length > 0
                  ? footerMenus
                  : [
                      {
                        id: 'menu_footer_products',
                        name: 'Platform',
                        location: 'footer_products',
                        items: [
                          { id: 'fp_hom', label: 'Home', url: '/' },
                          { id: 'fp_sol', label: 'Solutions', url: '/solutions' },
                          { id: 'fp_pri', label: 'Pricing', url: '/pricing' },
                          { id: 'fp_doc', label: 'Documentation', url: '/docs' },
                          { id: 'fp_sts', label: 'System Status', url: '/status' },
                        ],
                      },
                      {
                        id: 'menu_footer_resources',
                        name: 'Company & Resources',
                        location: 'footer_resources',
                        items: [
                          { id: 'fr_abt', label: 'About', url: '/about' },
                          { id: 'fr_cnt', label: 'Contact', url: '/contact' },
                          { id: 'fr_blg', label: 'Blog', url: '/blog' },
                          { id: 'fr_map', label: 'Sitemap', url: '/sitemap.xml' },
                          { id: 'fr_llms', label: 'LLMs.txt', url: '/llms.txt' },
                          {
                            id: 'fr_gh',
                            label: 'Open Source GitHub',
                            url: 'https://github.com/secrooq/StealthRelay',
                            target: '_blank',
                            newTab: true,
                          },
                        ],
                      },
                      {
                        id: 'menu_footer_legal',
                        name: 'Legal',
                        location: 'footer_legal',
                        items: [
                          { id: 'fl_leg', label: 'Legal Hub', url: '/legal' },
                          { id: 'fl_tos', label: 'Terms of Service', url: '/terms' },
                          { id: 'fl_prv', label: 'Privacy Policy', url: '/privacy' },
                          { id: 'fl_dpa', label: 'Data Processing Addendum (DPA)', url: '/dpa' },
                          { id: 'fl_coo', label: 'Cookie Policy', url: '/cookie-policy' },
                        ],
                      },
                    ];

              return (
                <div
                  data-testid="footer-menus-grid"
                  className={`sm:col-span-2 ${showFooterBrandWidget ? 'lg:col-span-8' : 'lg:col-span-12'} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8`}
                >
                  {resolvedFooterMenus.map((menu) => (
                    <div key={menu.location} data-footer-menu={menu.location}>
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-900 mb-4">
                        {menu.name}
                      </h4>
                      <ul className="space-y-2.5 text-xs text-slate-600 font-medium">
                        {(Array.isArray(menu.items) ? menu.items : []).map((it: any, idx: number) => {
                          const openNewTab = it.target === '_blank' || Boolean(it.newTab);
                          const urlStr = String(it.url || '');
                          const isStaticFile = urlStr.endsWith('.xml') || urlStr.endsWith('.txt');
                          const isExternal = openNewTab || urlStr.startsWith('http') || isStaticFile;
                          const indentClass = it.parentId ? 'pl-3 border-l border-slate-200' : '';
                          const customCss = it.cssClass || '';
                          return (
                            <li key={it.id || idx} className={indentClass}>
                              {isExternal ? (
                                <a
                                  href={it.url}
                                  target={openNewTab ? '_blank' : undefined}
                                  rel={openNewTab ? 'noopener noreferrer' : undefined}
                                  className={`inline-flex items-center gap-1.5 hover:text-black transition ${customCss}`}
                                >
                                  <span>{it.label}</span>
                                  {openNewTab && <ExternalLink className="w-3 h-3 text-slate-400" />}
                                </a>
                              ) : (
                                <Link
                                  href={it.url || '/'}
                                  className={`hover:text-black transition ${customCss}`}
                                >
                                  {it.label}
                                </Link>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="pt-6 border-t border-[#E5E7EB] flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-mono text-slate-500">
            <div className="flex flex-col gap-1 text-left">
              <p>
                {footerConfig.copyrightLine ||
                  '© 2026 StealthRelay. A property of Secrooq Ltd. (UK Limited Company).'}
              </p>
              <p className="text-[11px] text-slate-400">
                {footerConfig.subCopyrightLine ||
                  'Zero-Knowledge Cryptographic Fabric • Registered in England and Wales.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href="/sitemap.xml"
                className="text-slate-500 hover:text-black transition"
              >
                Sitemap
              </a>
              <a
                href="/llms.txt"
                className="text-slate-500 hover:text-black transition"
              >
                LLMs.txt
              </a>
              <a
                href="/llms-full.txt"
                className="text-slate-500 hover:text-black transition"
              >
                LLMs-Full
              </a>
              {footerConfig.showStatusPill !== false && (
                <Link
                  href="/status"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium hover:bg-emerald-100 transition"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  {footerConfig.statusPillText || 'System Network: Operational'}
                </Link>
              )}
              <span className="text-slate-400">AES-256-GCM • ML-KEM-1024</span>
            </div>
          </div>
        </div>
      </footer>

      <AnalyticsSnippetLoader
        googleAdsId={cmsBundle?.seoSummary?.google_ads_id}
        snippets={cmsBundle?.snippets || []}
      />
      <CookieConsent />
      <DashboardBottomNav />
    </div>
  );
}
