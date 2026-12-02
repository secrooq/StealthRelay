import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCmsSeoConfig, getCmsSettings, recordAiCrawlerHit } from '@/lib/cmsDb';
import { buildLlmsFullTxt, estimateMarkdownTokens, resolveSiteOrigin } from '@/lib/agentContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  let settings: Record<string, string> = {};
  let seoConfig: Record<string, string> = {};
  let publishedPages: Array<{ title: string; route_path: string; excerpt?: string }> = [];
  let publishedPosts: Array<{ title: string; slug: string; excerpt?: string }> = [];

  try {
    const db = getDb();
    await recordAiCrawlerHit(db, req.headers.get('user-agent') || '', '/llms-full.txt');
    const [s, seo, pgRes, postRes] = await Promise.all([
      getCmsSettings(db),
      getCmsSeoConfig(db),
      db
        .prepare(`SELECT title, route_path, hero_subtitle, excerpt FROM cms_pages WHERE status = 'published' AND noindex = 0`)
        .all()
        .catch(() => ({ results: [] })),
      db
        .prepare(`SELECT title, slug, excerpt FROM cms_posts WHERE status = 'published' ORDER BY published_at DESC LIMIT 30`)
        .all()
        .catch(() => ({ results: [] })),
    ]);
    settings = s;
    seoConfig = seo;
    publishedPages = ((pgRes?.results || []) as any[]).map((r) => ({
      title: String(r.title || ''),
      route_path: String(r.route_path || '/'),
      excerpt: String(r.hero_subtitle || r.excerpt || ''),
    }));
    publishedPosts = ((postRes?.results || []) as any[]).map((r) => ({
      title: String(r.title || ''),
      slug: String(r.slug || ''),
      excerpt: String(r.excerpt || ''),
    }));
  } catch {}

  const reqOrigin = resolveSiteOrigin(req);
  const isLocal = reqOrigin.startsWith('http://localhost') || reqOrigin.startsWith('http://127.0.0.1');
  const canonicalUrl =
    settings.site_url && !settings.site_url.includes('localhost') && !settings.site_url.includes('127.0.0.1')
      ? settings.site_url
      : !isLocal && reqOrigin
      ? reqOrigin
      : 'https://stealthrelay.com';
  const baseUrl = canonicalUrl.replace(/\/+$/, '');
  const body = buildLlmsFullTxt(baseUrl, settings, seoConfig, publishedPages, publishedPosts);
  const tokens = estimateMarkdownTokens(body);

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'x-markdown-tokens': String(tokens),
      'Content-Signal': 'ai-train=yes, search=yes, ai-input=yes',
      'Cache-Control': 'no-store, max-age=0',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
