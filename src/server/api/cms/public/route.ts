import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureCmsSchema, getCmsPublicBundle, seedCmsDefaults } from '@/lib/cmsDb';
import { extractClientIpAndCountry, isIpBlocked, recordPageView, ensureAnalyticsTables } from '@/lib/analyticsDb';


export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const checkRedirect = req.nextUrl.searchParams.get('checkRedirect');
    if (checkRedirect !== null) {
      await ensureCmsSchema(db);
      const normalized = ('/' + String(checkRedirect).replace(/^\/+/, '')).replace(/\/+$/, '') || '/';
      const row: any = await db
        .prepare(
          `SELECT id, destination_path, status_code, rule_group FROM cms_redirects
           WHERE is_active = 1 AND (source_path = ? OR source_path = ?)
           LIMIT 1`
        )
        .bind(normalized, `${normalized}/`)
        .first();

      if (row) {
        try {
          await db
            .prepare(`UPDATE cms_redirects SET hits = COALESCE(hits, 0) + 1 WHERE id = ?`)
            .bind(row.id)
            .run();
        } catch {}
        return NextResponse.json({
          redirect: {
            destination_path: row.destination_path,
            status_code: Number(row.status_code || 301),
            rule_group: row.rule_group || 'General',
          },
        });
      }
      return NextResponse.json({ redirect: null });
    }

    const bundle = await getCmsPublicBundle(db);
    return NextResponse.json(bundle, {
      headers: {
        'Cache-Control': 'public, max-age=30, s-maxage=120, stale-while-revalidate=300',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Failed to load public CMS config' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.action === 'log_404') {
      const rawPath = String(body.path || '').trim();
      if (!rawPath || rawPath.startsWith('/_next/') || rawPath.startsWith('/api/')) {
        return NextResponse.json({ ignored: true });
      }
      const cleanPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
      const referrer = String(body.referrer || '').slice(0, 300);
      const userAgent = String(req.headers.get('user-agent') || body.userAgent || '').slice(0, 180);
      const db = getDb();
      await ensureCmsSchema(db);

      try {
        const nfWidget: any = await db
          .prepare(`SELECT config_json FROM cms_widgets WHERE zone = 'not_found_page' LIMIT 1`)
          .first();
        if (nfWidget?.config_json) {
          const parsed = JSON.parse(nfWidget.config_json);
          if (parsed && parsed.autoLog404 === false) {
            return NextResponse.json({ ignored: true, reason: '404 logging disabled' });
          }
        }
      } catch {}

      const existing404: any = await db
        .prepare(`SELECT id FROM cms_404_logs WHERE path = ? LIMIT 1`)
        .bind(cleanPath)
        .first()
        .catch(() => null);

      if (existing404?.id) {
        await db
          .prepare(
            `UPDATE cms_404_logs
             SET hits = COALESCE(hits, 0) + 1,
                 referrer = CASE WHEN ? != '' THEN ? ELSE referrer END,
                 user_agent = CASE WHEN ? != '' THEN ? ELSE user_agent END,
                 resolved = 0,
                 last_seen_at = CURRENT_TIMESTAMP
             WHERE id = ?`
          )
          .bind(referrer, referrer, userAgent, userAgent, existing404.id)
          .run();
      } else {
        const id = `e404_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        await db
          .prepare(
            `INSERT INTO cms_404_logs (id, path, referrer, user_agent, hits, resolved, last_seen_at)
             VALUES (?, ?, ?, ?, 1, 0, CURRENT_TIMESTAMP)`
          )
          .bind(id, cleanPath, referrer, userAgent)
          .run();
      }

      return NextResponse.json({ logged: true, path: cleanPath });
    }

    if (body?.action === 'track_pageview') {
      const db = getDb();
      await ensureAnalyticsTables(db);
      const { ipAddress, country, userAgent } = extractClientIpAndCountry(req);
      const blocked = await isIpBlocked(db, ipAddress);
      if (blocked) {
        return NextResponse.json({ blocked: true, error: 'IP blocked by WAF policy' }, { status: 403 });
      }
      await recordPageView(db, {
        path: String(body.path || '/'),
        visitorId: String(body.visitorId || ''),
        ipAddress,
        country,
        userAgent,
        referrer: String(body.referrer || ''),
      });
      return NextResponse.json({ logged: true, blocked: false });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'CMS public log failed' }, { status: 500 });
  }
}
