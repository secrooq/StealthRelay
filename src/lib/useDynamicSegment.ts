'use client';

import { useParams, usePathname } from 'next/navigation';

/**
 * Resolves a trailing dynamic URL segment (`[id]` or `[slug]`) cleanly under both
 * native dynamic routes and static-shell middleware rewrites.
 */
export function useDynamicSegment(key: string, fallback = ''): string {
  const params = useParams();
  const pathname = usePathname();
  const raw = params?.[key];
  if (typeof raw === 'string' && raw) return decodeURIComponent(raw);
  if (Array.isArray(raw) && raw[0]) return decodeURIComponent(raw[0]);
  const segs = (pathname || '').split('/').filter(Boolean);
  const last = segs[segs.length - 1] || '';
  if (!last || last === 'view') return fallback;
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}
