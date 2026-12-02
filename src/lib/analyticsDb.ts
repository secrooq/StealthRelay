/**
 * Lightweight local telemetry & public edge blocklist lookup for self-hosted builds.
 */

export async function ensureAnalyticsTables(db: any) {
  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS site_page_views (
        id TEXT PRIMARY KEY,
        path TEXT NOT NULL,
        visitor_id TEXT DEFAULT '',
        ip_address TEXT DEFAULT '127.0.0.1',
        country TEXT DEFAULT 'LOCAL',
        user_agent TEXT DEFAULT '',
        referrer TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run()
    .catch(() => {});

  await db
    .prepare(`CREATE INDEX IF NOT EXISTS idx_site_page_views_path ON site_page_views(path)`)
    .run()
    .catch(() => {});

  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS blocked_ips (
        id TEXT PRIMARY KEY,
        ip_address TEXT NOT NULL UNIQUE,
        reason TEXT DEFAULT '',
        blocked_by TEXT DEFAULT 'system',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run()
    .catch(() => {});

  await db
    .prepare(`
      CREATE TABLE IF NOT EXISTS system_error_logs (
        id TEXT PRIMARY KEY,
        source TEXT DEFAULT 'runtime',
        path TEXT DEFAULT '',
        message TEXT NOT NULL,
        severity TEXT DEFAULT 'ERROR',
        ip_address TEXT DEFAULT '',
        resolved INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `)
    .run()
    .catch(() => {});
}

export function extractClientIpAndCountry(request: Request): { ipAddress: string; country: string; userAgent: string } {
  const h = request.headers;
  const rawIp =
    h.get('cf-connecting-ip') ||
    h.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    h.get('x-real-ip') ||
    '127.0.0.1';
  const ipAddress = String(rawIp || '127.0.0.1').slice(0, 64);
  const country = String(h.get('cf-ipcountry') || (ipAddress === '127.0.0.1' || ipAddress === '::1' ? 'LOCAL' : 'UNKNOWN'))
    .toUpperCase()
    .slice(0, 12);
  const userAgent = String(h.get('user-agent') || '').slice(0, 240);
  return { ipAddress, country, userAgent };
}

export async function isIpBlocked(db: any, ipAddress: string): Promise<boolean> {
  if (!ipAddress) return false;
  try {
    const row = await db
      .prepare(`SELECT id FROM blocked_ips WHERE ip_address = ? LIMIT 1`)
      .bind(ipAddress)
      .first();
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function recordPageView(
  db: any,
  params: {
    path: string;
    visitorId?: string;
    ipAddress: string;
    country: string;
    userAgent: string;
    referrer?: string;
  }
) {
  await ensureAnalyticsTables(db);
  const cleanPath = (params.path || '/').startsWith('/') ? params.path : `/${params.path}`;
  if (cleanPath.startsWith('/_next/') || cleanPath.startsWith('/api/')) return;
  const id = `pv_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
  await db
    .prepare(`
      INSERT INTO site_page_views (id, path, visitor_id, ip_address, country, user_agent, referrer, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `)
    .bind(
      id,
      cleanPath.slice(0, 250),
      String(params.visitorId || '').slice(0, 64),
      params.ipAddress,
      params.country,
      params.userAgent,
      String(params.referrer || '').slice(0, 300)
    )
    .run();
}
