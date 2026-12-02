import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCmsSeoConfig, getCmsSettings, generateDefaultLlmsTxt, recordAiCrawlerHit } from '@/lib/cmsDb';
import { resolveSiteOrigin } from '@/lib/agentContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const reqOrigin = resolveSiteOrigin(req);
  const isLocal = reqOrigin.startsWith('http://localhost') || reqOrigin.startsWith('http://127.0.0.1');
  const fallbackOrigin = !isLocal && reqOrigin ? reqOrigin : 'https://stealthrelay.com';

  try {
    const db = getDb();
    await recordAiCrawlerHit(db, req.headers.get('user-agent') || '', '/llms.txt');
    const settings = await getCmsSettings(db);
    const seoConfig = await getCmsSeoConfig(db);
    const pgRes = await db
      .prepare(`SELECT title, route_path, hero_subtitle, excerpt FROM cms_pages WHERE status = 'published' AND noindex = 0`)
      .all()
      .catch(() => ({ results: [] }));
    const publishedPages = ((pgRes?.results || []) as any[]).map((r) => ({
      title: String(r.title || ''),
      route_path: String(r.route_path || '/'),
      excerpt: String(r.hero_subtitle || r.excerpt || ''),
    }));
    const canonicalSiteUrl =
      settings.site_url && !settings.site_url.includes('localhost') && !settings.site_url.includes('127.0.0.1')
        ? settings.site_url
        : fallbackOrigin;
    const effectiveSettings = { ...settings, site_url: canonicalSiteUrl };
    const savedLlms = seoConfig.llms_txt && !seoConfig.llms_txt.includes('localhost') ? seoConfig.llms_txt : '';
    const body = savedLlms || generateDefaultLlmsTxt(effectiveSettings, seoConfig, publishedPages);

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch {
    const fallback = generateDefaultLlmsTxt({
      site_title: 'StealthRelay',
      site_url: fallbackOrigin,
      tagline: 'Confidential Zero Trace Workspace',
    });
    return new NextResponse(fallback, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
