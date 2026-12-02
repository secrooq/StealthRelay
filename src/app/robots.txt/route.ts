import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { AI_CRAWLER_BOTS, getCmsSeoConfig, getCmsSettings, recordAiCrawlerHit } from '@/lib/cmsDb';
import { resolveSiteOrigin } from '@/lib/agentContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  let baseUrl = resolveSiteOrigin(req);
  let siteStatus = 'live';
  let sitemapEnabled = true;
  let aiCrawlers: Record<string, boolean> = {};
  let blockPrivateForAi = true;

  try {
    const db = getDb();
    await recordAiCrawlerHit(db, req.headers.get('user-agent') || '', '/robots.txt');
    const settings = await getCmsSettings(db);
    const seoConfig = await getCmsSeoConfig(db);
    const isLocal = baseUrl.startsWith('http://localhost') || baseUrl.startsWith('http://127.0.0.1');
    baseUrl = (
      settings.site_url && !settings.site_url.includes('localhost') && !settings.site_url.includes('127.0.0.1')
        ? settings.site_url
        : !isLocal && baseUrl
        ? baseUrl
        : 'https://stealthrelay.com'
    ).replace(/\/+$/, '');
    siteStatus = settings.site_status || 'live';
    sitemapEnabled = seoConfig.sitemap_enabled !== 'false';
    blockPrivateForAi = seoConfig.ai_block_private !== 'false';
    try {
      aiCrawlers = JSON.parse(seoConfig.ai_crawlers_json || '{}');
    } catch {}
  } catch {
    try {
      const origin = new URL(req.url).origin;
      if (origin && origin !== 'null') baseUrl = origin;
    } catch {}
  }

  if (siteStatus === 'noindex' || siteStatus === 'staging') {
    const body = [
      'User-agent: *',
      'Disallow: /',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n');
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  }

  const lines: string[] = [
    '# Robots.txt & Content Signals Policy for StealthRelay',
    '# See https://contentsignals.org/ and https://llmstxt.org/',
    '',
    'User-agent: *',
    'Allow: /',
    'Allow: /blog',
    'Allow: /products',
    'Allow: /pricing',
    'Disallow: /app',
    'Disallow: /workspace',
    'Disallow: /api/',
    'Disallow: /admin/',
    'Disallow: /stealthadmin/',
    'Disallow: /overview/',
    'Disallow: /dashboard/',
    'Disallow: /vault/',
    'Disallow: /relay/',
    'Disallow: /settings/',
    'Content-Signal: ai-train=yes, search=yes, ai-input=yes',
    '',
    '# AI Crawlers & Retrieval Agents (Public Documentation & Product Pages Allowed)',
  ];

  const defaultExplicitAiBots = [
    'GPTBot',
    'ChatGPT-User',
    'OAI-SearchBot',
    'Google-Extended',
    'Anthropic-AI',
    'ClaudeBot',
    'Claude-Web',
    'Claude-SearchBot',
    'CCBot',
    'PerplexityBot',
    'Cohere-ai',
  ];

  const mergedBots = Array.from(new Set([...defaultExplicitAiBots, ...AI_CRAWLER_BOTS]));
  for (const bot of mergedBots) {
    const blocked = aiCrawlers[bot] === false;
    lines.push(`User-agent: ${bot}`);
    if (blocked) {
      lines.push('Disallow: /');
    } else {
      lines.push('Allow: /');
      if (blockPrivateForAi) {
        lines.push('Disallow: /app');
        lines.push('Disallow: /workspace');
        lines.push('Disallow: /dashboard/');
        lines.push('Disallow: /overview/');
        lines.push('Disallow: /api/');
        lines.push('Disallow: /admin/');
        lines.push('Disallow: /stealthadmin/');
      }
      lines.push('Content-Signal: ai-train=yes, search=yes, ai-input=yes');
    }
    lines.push('');
  }

  lines.push('# AI-Friendly Content & Protocol Discovery Locations');
  lines.push(`# - ${baseUrl}/llms.txt`);
  lines.push(`# - ${baseUrl}/llms-full.txt`);
  lines.push(`# - ${baseUrl}/.well-known/search?q={query}`);
  lines.push(`# - ${baseUrl}/.well-known/api-catalog`);
  lines.push(`# - ${baseUrl}/.well-known/ai-catalog.json`);
  lines.push(`# - ${baseUrl}/.well-known/mcp/server-card.json`);
  lines.push(`# - ${baseUrl}/.well-known/agent-skills/index.json`);
  lines.push(`# - ${baseUrl}/openapi.json`);
  lines.push('');

  if (sitemapEnabled) {
    lines.push(`Sitemap: ${baseUrl}/sitemap.xml`);
  }

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
