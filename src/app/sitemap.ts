import { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { getDb } from '@/lib/db';
import { ensureCmsSchema, getCmsSeoConfig, getCmsSettings, seedCmsDefaults } from '@/lib/cmsDb';
import { resolveHeaderOrigin } from '@/lib/agentContent';
import { BLOGS_12_TRUST_GEO } from '@/data/blogs12';

function getBuiltin(name: string): any {
  try {
    if (typeof process !== 'undefined' && typeof (process as any).getBuiltinModule === 'function') {
      return (process as any).getBuiltinModule(name);
    }
  } catch {}
  return null;
}

function getSafeCwd(): string {
  try {
    if (typeof process !== 'undefined' && typeof process.cwd === 'function') {
      return process.cwd();
    }
  } catch {}
  return '';
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Exact private paths that must NOT be indexed in public sitemap
const PRIVATE_EXACT_ROUTES = new Set([
  '/dashboard',
  '/overview',
  '/workspace',
  '/settings',
  '/trial',
  '/login',
  '/signup',
  '/recover',
  '/secret',
  '/share',
  '/read',
  '/calendar',
  '/notes',
  '/pass',
  '/relay',
  '/tasks',
  '/vault',
  '/pricing/checkout-simulator',
  '/pricing/portal-simulator',
]);

// Prefixes of routes that must NEVER be indexed
const PRIVATE_ROUTE_PREFIXES = [
  '/api',
  '/admin',
  '/stealthadmin',
  '/stealth',
  '/chat',
  '/book',
  '/embed',
  '/meeting',
  '/sign',
];

function isPrivateRoute(route: string): boolean {
  if (PRIVATE_EXACT_ROUTES.has(route)) return true;
  return PRIVATE_ROUTE_PREFIXES.some(prefix => route === prefix || route.startsWith(`${prefix}/`) || (prefix === '/stealth' && route.startsWith('/stealth')));
}

// Verified list of the 29 local frontend pages
const FALLBACK_FRONTEND_ROUTES: string[] = [
  '',
  '/about',
  '/blog',
  '/contact',
  '/cookie-policy',
  '/docs',
  '/dpa',
  '/legal',
  '/pricing',
  '/privacy',
  '/products/bookings',
  '/products/calendar',
  '/products/canvas',
  '/products/chat',
  '/products/contacts',
  '/products/crm',
  '/products/meeting',
  '/products/notes',
  '/products/pass',
  '/products/relay',
  '/products/sheet',
  '/products/sign',
  '/products/tasks',
  '/products/vanish',
  '/products/vault',
  '/products/writer',
  '/solutions',
  '/status',
  '/terms',
];

function discoverFrontendRoutes(): string[] {
  try {
    const fs = getBuiltin('node:fs') || getBuiltin('fs');
    const path = getBuiltin('node:path') || getBuiltin('path');
    const cwd = getSafeCwd();
    if (!fs || !path || !cwd) {
      return FALLBACK_FRONTEND_ROUTES;
    }
    const appDir = path.join(cwd, 'src', 'app');
    if (!fs.existsSync(appDir)) {
      return FALLBACK_FRONTEND_ROUTES;
    }

    const discoveredRoutes: string[] = [''];

    const scanDirectory = (currentDir: string, currentRoute: string) => {
      const entries = fs.readdirSync(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;

        const name = entry.name;

        // Skip Next.js route groups (parentheses), private folders (_), dynamic segments ([param])
        if (
          name.startsWith('(') ||
          name.startsWith('_') ||
          name.startsWith('[') ||
          name.startsWith('@')
        ) {
          continue;
        }

        const subDir = path.join(currentDir, name);
        const subRoute = `${currentRoute}/${name}`;

        // Check if this route is private/behind auth
        if (isPrivateRoute(subRoute)) {
          continue;
        }

        // If page.tsx exists in this directory, it's an accessible public route
        if (fs.existsSync(path.join(subDir, 'page.tsx'))) {
          discoveredRoutes.push(subRoute);
        }

        // Recursively inspect nested subdirectories
        scanDirectory(subDir, subRoute);
      }
    };

    scanDirectory(appDir, '');
    return Array.from(new Set(discoveredRoutes)).sort();
  } catch (err) {
    console.warn('[SITEMAP] File system auto-discovery fallback triggered:', err);
    return FALLBACK_FRONTEND_ROUTES;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let reqOrigin = '';
  try {
    reqOrigin = resolveHeaderOrigin(await headers());
  } catch {}
  const isLocalReq = reqOrigin.startsWith('http://localhost') || reqOrigin.startsWith('http://127.0.0.1');
  let baseUrl = !isLocalReq && reqOrigin ? reqOrigin.replace(/\/+$/, '') : 'https://stealthrelay.com';
  let cmsPageRoutes: string[] = [];
  let cmsBlogSlugs: string[] = [];
  const noindexRoutes = new Set<string>();
  let includeCfg: Record<string, boolean> = {
    home: true,
    products: true,
    pricing: true,
    blog: true,
    docs: true,
    legal: true,
    solutions: true,
  };
  let prioritiesCfg: Record<string, string> = {
    home: '1.0',
    products: '0.9',
    blog: '0.7',
    docs: '0.6',
    legal: '0.5',
  };
  let freqsCfg: Record<string, string> = {
    home: 'weekly',
    products: 'weekly',
    blog: 'daily',
    docs: 'weekly',
  };

  try {
    const db = getDb();
    await ensureCmsSchema(db);
    await seedCmsDefaults(db);
    const settings = await getCmsSettings(db);
    const seoConfig = await getCmsSeoConfig(db);

    if (settings.site_status === 'noindex' || settings.site_status === 'staging' || seoConfig.sitemap_enabled === 'false') {
      return [];
    }

    if (settings.site_url && !settings.site_url.includes('localhost') && !settings.site_url.includes('127.0.0.1')) {
      baseUrl = settings.site_url.replace(/\/+$/, '');
    }

    try {
      if (seoConfig.sitemap_include_json) includeCfg = { ...includeCfg, ...JSON.parse(seoConfig.sitemap_include_json) };
    } catch {}
    try {
      if (seoConfig.sitemap_priorities_json) prioritiesCfg = { ...prioritiesCfg, ...JSON.parse(seoConfig.sitemap_priorities_json) };
    } catch {}
    try {
      if (seoConfig.sitemap_freqs_json) freqsCfg = { ...freqsCfg, ...JSON.parse(seoConfig.sitemap_freqs_json) };
    } catch {}

    const pgRes = await db
      .prepare(`SELECT route_path, status, noindex FROM cms_pages`)
      .all();
    for (const pg of (pgRes?.results || []) as any[]) {
      const rp = String(pg.route_path || '');
      if (pg.status !== 'published' || Number(pg.noindex) === 1) {
        noindexRoutes.add(rp === '/' ? '' : rp);
      } else {
        cmsPageRoutes.push(rp === '/' ? '' : rp);
      }
    }

    const postRes = await db
      .prepare(`SELECT slug FROM cms_posts WHERE status = 'published'`)
      .all();
    cmsBlogSlugs = ((postRes?.results || []) as any[]).map((r) => String(r.slug)).filter(Boolean);
  } catch {}

  const matchesInclude = (route: string): boolean => {
    if (route === '') return includeCfg.home !== false;
    if (route.startsWith('/products/')) return includeCfg.products !== false;
    if (route === '/pricing') return includeCfg.pricing !== false;
    if (route === '/blog') return includeCfg.blog !== false;
    if (route === '/docs' || route === '/status') return includeCfg.docs !== false;
    if (route === '/solutions' || route === '/about' || route === '/contact') return includeCfg.solutions !== false;
    if (['/legal', '/terms', '/privacy', '/dpa', '/cookie-policy'].includes(route)) return includeCfg.legal !== false;
    return true;
  };

  // Use published local CMS routes when seeded; fallback strictly to local 29 routes
  const frontendRoutes = (cmsPageRoutes.length > 0 ? Array.from(new Set(cmsPageRoutes)) : FALLBACK_FRONTEND_ROUTES).filter(
    (r) => !noindexRoutes.has(r) && !isPrivateRoute(r === '' ? '/' : r) && matchesInclude(r)
  );

  // Strictly local blog posts from cms_posts + local src/data/blogs12.ts (never external/stale slugs)
  const localSeedSlugs = includeCfg.blog !== false ? BLOGS_12_TRUST_GEO.map((b) => b.slug) : [];
  const allBlogSlugs = includeCfg.blog !== false ? Array.from(new Set([...cmsBlogSlugs, ...localSeedSlugs])) : [];

  const staticSitemap = frontendRoutes.map((route) => {
    let priority = 0.8;
    let changeFrequency: 'daily' | 'weekly' | 'monthly' = 'weekly';

    if (route === '') {
      priority = Number(prioritiesCfg.home || 1.0) || 1.0;
      changeFrequency = (freqsCfg.home as any) || 'weekly';
    } else if (route.startsWith('/products/') || route === '/pricing' || route === '/solutions') {
      priority = Number(prioritiesCfg.products || 0.9) || 0.9;
      changeFrequency = (freqsCfg.products as any) || 'weekly';
    } else if (route === '/docs' || route === '/status') {
      priority = Number(prioritiesCfg.docs || 0.6) || 0.6;
      changeFrequency = (freqsCfg.docs as any) || 'weekly';
    } else if (route === '/blog') {
      priority = Number(prioritiesCfg.blog || 0.7) || 0.7;
      changeFrequency = (freqsCfg.blog as any) || 'daily';
    } else if (route.startsWith('/legal') || route === '/terms' || route === '/privacy' || route === '/dpa' || route === '/cookie-policy') {
      priority = Number(prioritiesCfg.legal || 0.5) || 0.5;
      changeFrequency = 'monthly';
    }

    return {
      url: `${baseUrl}${route}`,
      lastModified: new Date().toISOString().split('T')[0],
      changeFrequency,
      priority,
    };
  });

  const blogPriority = Number(prioritiesCfg.blog || 0.7) || 0.7;
  const blogFreq = (freqsCfg.blog as any) || 'daily';
  const blogSitemap = allBlogSlugs.map((slug) => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified: new Date().toISOString().split('T')[0],
    changeFrequency: blogFreq,
    priority: blogPriority,
  }));

  return [...staticSitemap, ...blogSitemap];
}
