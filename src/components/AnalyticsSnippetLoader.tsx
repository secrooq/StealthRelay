'use client';

import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    clarity?: (...args: any[]) => void;
  }
}

interface CmsSnippet {
  id: string;
  name?: string;
  category?: string;
  placement?: string;
  scope?: string;
  code: string;
}

const CORE_SYSTEM_SNIPPETS = new Set([
  'snip_ga4_consent',
  'snip_ga4_gtag',
  'snip_cloudflare_turnstile',
]);

/**
 * Configures CMS-managed Google Ads (AW-...) IDs and active public snippets
 * while honoring Google Consent Mode v2 signals set in <head> and CookieConsent.
 */
export default function AnalyticsSnippetLoader({
  googleAdsId,
  snippets = [],
}: {
  googleAdsId?: string;
  snippets?: CmsSnippet[];
}) {
  const configuredAdsRef = useRef<Set<string>>(new Set());
  const injectedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const cleanAdsId = String(googleAdsId || '').trim();
    if (!cleanAdsId || configuredAdsRef.current.has(cleanAdsId)) return;
    if (!/^AW-[A-Z0-9_-]{4,24}$/i.test(cleanAdsId)) return;

    configuredAdsRef.current.add(cleanAdsId);
    window.dataLayer = window.dataLayer || [];
    window.gtag =
      window.gtag ||
      function gtagShim(...args: any[]) {
        window.dataLayer?.push(args);
      };

    if (!document.querySelector(`script[data-stealth-ads="${cleanAdsId}"]`)) {
      const s = document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanAdsId)}`;
      s.setAttribute('data-stealth-ads', cleanAdsId);
      document.head.appendChild(s);
    }

    window.gtag('config', cleanAdsId);
  }, [googleAdsId]);

  useEffect(() => {
    if (!Array.isArray(snippets) || snippets.length === 0) return;

    for (const snip of snippets) {
      if (!snip?.id || CORE_SYSTEM_SNIPPETS.has(snip.id)) continue;
      if (snip.scope && snip.scope !== 'frontend' && snip.scope !== 'all') continue;
      if (injectedIdsRef.current.has(snip.id)) continue;

      const rawCode = String(snip.code || '').trim();
      if (!rawCode) continue;

      // Never inject un-configured placeholder snippets
      if (rawCode.includes('AW-XXXXXXXXX') || rawCode.includes('G-XXXXXXXXXX')) continue;

      injectedIdsRef.current.add(snip.id);

      try {
        const container = document.createElement('div');
        container.innerHTML = rawCode;
        const scripts = container.querySelectorAll('script');
        scripts.forEach((orig) => {
          const el = document.createElement('script');
          if (orig.src) {
            el.src = orig.src;
            el.async = true;
          } else if (orig.textContent) {
            el.textContent = orig.textContent;
          }
          el.setAttribute('data-cms-snippet', snip.id);
          const target = snip.placement === 'head' ? document.head : document.body;
          target.appendChild(el);
        });
      } catch {
        // Ignore malformed custom admin snippet
      }
    }
  }, [snippets]);

  return null;
}
