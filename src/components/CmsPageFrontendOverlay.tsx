'use client';

import React, { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Lock, ShieldAlert } from 'lucide-react';
import { safeJsonParseArray } from '@/lib/cmsScoring';

interface CmsPageFrontendOverlayProps {
  pageData: any | null;
  seoSummary?: Record<string, any> | null;
}

export function CmsPageStatusAndOverlay({ pageData, seoSummary }: CmsPageFrontendOverlayProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { status: authStatus } = useSession();

  const isPreview = searchParams?.get('preview') === '1';

  // Apply Global + Per-Page Inheritance Rule cleanly on client routes
  useEffect(() => {
    if (!pageData || typeof document === 'undefined') return;
    const titleTpl = seoSummary?.default_title_template || '{Page Title} — StealthRelay';
    const descTpl =
      seoSummary?.default_desc_template || 'StealthRelay — No AI. No Trace. No One Can Open It. {Page Summary}';
    const resolvedTitle =
      (pageData.meta_title || '').trim() ||
      (pageData.title ? titleTpl.replace('{Page Title}', String(pageData.title)) : seoSummary?.meta_title || '');
    const pageSummaryText = String(pageData.excerpt || pageData.hero_subtitle || '').trim();
    const resolvedDesc =
      (pageData.meta_description || '').trim() ||
      (pageSummaryText
        ? descTpl.replace('{Page Summary}', pageSummaryText)
        : seoSummary?.meta_description || '');
    const resolvedOgImage = (pageData.og_image || '').trim() || seoSummary?.og_image || '/og-image.png';

    if (resolvedTitle) {
      document.title = String(resolvedTitle);
    }

    const upsertMeta = (attr: 'name' | 'property', key: string, value: string) => {
      if (!value) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    if (resolvedDesc) upsertMeta('name', 'description', String(resolvedDesc));
    const kws = [pageData.focus_keyword, pageData.secondary_keywords].filter(Boolean).join(', ');
    if (kws) upsertMeta('name', 'keywords', kws);
    if (pageData.og_title || resolvedTitle) upsertMeta('property', 'og:title', String(pageData.og_title || resolvedTitle));
    if (pageData.og_description || resolvedDesc) upsertMeta('property', 'og:description', String(pageData.og_description || resolvedDesc));
    if (resolvedOgImage) upsertMeta('property', 'og:image', String(resolvedOgImage));
    if (pageData.canonical_url) {
      let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'canonical';
        document.head.appendChild(link);
      }
      link.href = String(pageData.canonical_url);
    }

    if (Number(pageData.content_modified) === 1 && pathname && pathname !== '/' && !pathname.startsWith('/pages/')) {
      const targetH1 = String(pageData.h1_title || pageData.title || '').trim();
      const mainEl = document.querySelector('main');
      const firstH1 = mainEl?.querySelector('h1');
      if (firstH1 && targetH1 && firstH1.textContent !== targetH1) {
        firstH1.textContent = targetH1;
      }
    }
  }, [pageData, seoSummary, pathname]);

  if (!pageData || pathname?.startsWith('/pages/')) {
    return null;
  }

  const isExpired =
    Boolean(pageData.expires_at) &&
    !isNaN(Date.parse(pageData.expires_at)) &&
    new Date(pageData.expires_at).getTime() < Date.now();

  const isUnpublished = pageData.status !== 'published' || isExpired;

  // Enforce Draft / Review / Trash / Expired gate cleanly on frontend
  if (isUnpublished && !isPreview) {
    return (
      <div className="fixed inset-0 z-40 bg-[#FCFCFA] flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white border border-[#EBEBEB] rounded-3xl p-8 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-black text-[#111111]">
            {isExpired ? 'Campaign Page Expired' : 'Page Currently Unavailable'}
          </h1>
          <p className="text-xs text-neutral-600 leading-relaxed">
            {isExpired
              ? 'This page has passed its scheduled campaign expiration date.'
              : `This route (${pageData.route_path}) is currently set to ${String(pageData.status || 'draft').toUpperCase()} by site administration.`}
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-black text-white text-xs font-bold"
          >
            Return to Homepage
          </Link>
        </div>
      </div>
    );
  }

  // Enforce Logged-in Only visibility
  if (pageData.visibility === 'logged_in' && authStatus === 'unauthenticated' && !isPreview) {
    return (
      <div className="fixed inset-0 z-40 bg-[#FCFCFA] flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white border border-[#EBEBEB] rounded-3xl p-8 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-neutral-100 border border-[#EBEBEB] text-[#111111] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-black text-[#111111]">Sign In Required</h1>
          <p className="text-xs text-neutral-600 leading-relaxed">
            This page is restricted to signed-in StealthRelay workspace members.
          </p>
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(pathname || '/')}`}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-black text-white text-xs font-bold"
          >
            Sign In to View
          </Link>
        </div>
      </div>
    );
  }

  const faqs = safeJsonParseArray<{ q: string; a: string }>(pageData.aeo_faqs_json).filter((f) => f.q && f.a);
  const faqSchema =
    faqs.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: faqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        }
      : null;

  if (!faqSchema) return null;

  // Render invisible JSON-LD schema only — never inject extra visible card sections onto existing pages
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
    />
  );
}
