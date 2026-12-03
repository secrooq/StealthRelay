'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft, Loader2, Search, Scale, Ban } from 'lucide-react';
import { DEFAULT_NOT_FOUND_CONFIG, type CmsNotFoundDesignConfig } from '@/lib/cmsTypes';

export default function GlobalNotFound() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [specialStatus, setSpecialStatus] = useState<number | null>(null);
  const [design, setDesign] = useState<CmsNotFoundDesignConfig>(DEFAULT_NOT_FOUND_CONFIG);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let active = true;
    const runCheck = async () => {
      try {
        const [redirRes, cmsRes] = await Promise.all([
          fetch(`/api/cms/public?checkRedirect=${encodeURIComponent(pathname)}`, { cache: 'no-store' }),
          fetch('/api/cms/public', { cache: 'no-store' }),
        ]);

        if (cmsRes.ok) {
          const cmsData = await cmsRes.json();
          const nfCfg = cmsData?.widgets?.not_found_page?.config;
          if (active && nfCfg) {
            setDesign({ ...DEFAULT_NOT_FOUND_CONFIG, ...nfCfg });
          }
        }

        if (redirRes.ok) {
          const data = await redirRes.json();
          const code = Number(data?.redirect?.status_code || 0);
          if (data?.redirect) {
            if (code === 410 || code === 451) {
              if (active) setSpecialStatus(code);
              return;
            }
            if (data.redirect.destination_path) {
              window.location.replace(data.redirect.destination_path);
              return;
            }
          }
        }

        await fetch('/api/cms/public', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'log_404',
            path: pathname,
            referrer: typeof document !== 'undefined' ? document.referrer : '',
          }),
        });
      } catch {
      } finally {
        if (active) setChecking(false);
      }
    };
    void runCheck();
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    router.push(`/blog?q=${encodeURIComponent(q)}`);
  };

  if (checking) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-neutral-600 font-mono text-xs gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-black" />
        <span>Verifying route &amp; redirection rules...</span>
      </div>
    );
  }

  if (specialStatus === 410 || specialStatus === 451) {
    const isGone = specialStatus === 410;
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-6 py-16 bg-[#FCFCFA]">
        <div
          data-testid={`cms-status-${specialStatus}`}
          className="max-w-lg w-full bg-white border border-neutral-200 rounded-3xl p-8 text-center shadow-sm space-y-4"
        >
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 text-neutral-900 flex items-center justify-center mx-auto">
            {isGone ? <Ban className="w-6 h-6 text-rose-600" /> : <Scale className="w-6 h-6 text-amber-600" />}
          </div>
          <div className="font-mono text-xs uppercase tracking-widest text-neutral-500 font-bold">
            {isGone ? 'HTTP 410 • Content Permanently Deleted' : 'HTTP 451 • Unavailable For Legal Reasons'}
          </div>
          <h1 className="text-2xl font-black text-[#111111] tracking-tight">
            {isGone ? 'This resource has been permanently retired' : 'Access restricted under applicable policy'}
          </h1>
          <p className="text-xs text-neutral-500 font-mono break-all">Path: {pathname}</p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-black transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return Home</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isDark = design.theme === 'dark';
  const isMinimal = design.theme === 'minimal';

  return (
    <div
      data-testid="cms-404-page"
      data-theme={design.theme}
      className={`min-h-[72vh] flex items-center justify-center px-6 py-16 ${
        isDark ? 'bg-[#0E0E10] text-white' : 'bg-[#FCFCFA] text-[#111111]'
      }`}
    >
      <div
        className={`w-full ${isMinimal ? 'max-w-lg text-left' : 'max-w-xl text-center'} ${
          isDark
            ? 'bg-[#18181B] border border-neutral-800 text-white'
            : isMinimal
            ? 'bg-transparent border-l-2 border-neutral-900 pl-6 py-2'
            : 'bg-white border border-neutral-200 shadow-sm'
        } ${isMinimal ? '' : 'rounded-3xl p-8 sm:p-10'} space-y-5`}
      >
        {!isMinimal && (
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${
              isDark ? 'bg-white/10 text-white' : 'bg-neutral-100 text-neutral-900'
            }`}
          >
            <ShieldAlert className="w-6 h-6" />
          </div>
        )}

        <div
          className={`font-mono text-xs uppercase tracking-widest font-bold ${
            isDark ? 'text-emerald-400' : 'text-neutral-400'
          }`}
        >
          {design.badgeText}
        </div>

        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{design.headline}</h1>

        {design.message && (
          <p className={`text-sm leading-relaxed ${isDark ? 'text-neutral-300' : 'text-neutral-600'}`}>
            {design.message}
          </p>
        )}

        <p className={`text-xs font-mono break-all ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
          Requested path: {pathname}
        </p>

        {design.showSearchBox && (
          <form onSubmit={handleSearch} className="max-w-md mx-auto flex gap-2 pt-1">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search StealthRelay documentation & blog..."
                className={`w-full pl-9 pr-3 py-2.5 rounded-xl text-xs border focus:outline-none ${
                  isDark
                    ? 'bg-black/50 border-neutral-700 text-white placeholder:text-neutral-500'
                    : 'bg-[#FCFCFA] border-neutral-200 text-[#111111]'
                }`}
              />
            </div>
            <button
              type="submit"
              className={`px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                isDark ? 'bg-white text-black hover:bg-neutral-200' : 'bg-[#111111] text-white hover:bg-black'
              }`}
            >
              Search
            </button>
          </form>
        )}

        <div className={`pt-2 flex flex-wrap items-center gap-3 ${isMinimal ? 'justify-start' : 'justify-center'}`}>
          {design.primaryCtaLabel && (
            <Link
              href={design.primaryCtaUrl || '/'}
              className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold transition ${
                isDark ? 'bg-white text-black hover:bg-neutral-200' : 'bg-[#111111] text-white hover:bg-black'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{design.primaryCtaLabel}</span>
            </Link>
          )}
          {design.secondaryCtaLabel && (
            <Link
              href={design.secondaryCtaUrl || '/solutions'}
              className={`px-5 py-2.5 rounded-xl border text-xs font-bold transition ${
                isDark
                  ? 'border-neutral-700 text-neutral-200 hover:bg-white/10'
                  : 'border-neutral-200 text-[#111111] hover:bg-neutral-50'
              }`}
            >
              {design.secondaryCtaLabel}
            </Link>
          )}
        </div>

        {design.showQuickLinks && (
          <div
            className={`pt-4 border-t flex flex-wrap gap-4 text-[11px] font-mono ${
              isMinimal ? 'justify-start' : 'justify-center'
            } ${isDark ? 'border-neutral-800 text-neutral-400' : 'border-neutral-100 text-neutral-500'}`}
          >
            <Link href="/pricing" className="hover:underline">
              Pricing
            </Link>
            <Link href="/docs" className="hover:underline">
              Documentation
            </Link>
            <Link href="/blog" className="hover:underline">
              Journal
            </Link>
            <Link href="/contact" className="hover:underline">
              Helpdesk
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
