import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { generateDefaultAiTxt, getCmsSeoConfig, getCmsSettings, recordAiCrawlerHit } from '@/lib/cmsDb';
import { resolveSiteOrigin } from '@/lib/agentContent';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const reqOrigin = resolveSiteOrigin(req);
  const isLocal = reqOrigin.startsWith('http://localhost') || reqOrigin.startsWith('http://127.0.0.1');
  const fallbackOrigin = !isLocal && reqOrigin ? reqOrigin : 'https://stealthrelay.com';

  try {
    const db = getDb();
    await recordAiCrawlerHit(db, req.headers.get('user-agent') || '', '/ai.txt');
    const [settings, seoConfig] = await Promise.all([getCmsSettings(db), getCmsSeoConfig(db)]);
    const baseUrl = (
      settings.site_url && !settings.site_url.includes('localhost') && !settings.site_url.includes('127.0.0.1')
        ? settings.site_url
        : fallbackOrigin
    ).replace(/\/+$/, '');
    const savedAiTxt = seoConfig.ai_txt && !seoConfig.ai_txt.includes('localhost') ? seoConfig.ai_txt : '';
    const body = savedAiTxt || generateDefaultAiTxt(baseUrl, seoConfig);

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch {
    return new NextResponse(generateDefaultAiTxt(fallbackOrigin), {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
