import { BLOGS_12_TRUST_GEO } from '@/data/blogs12';
import { getAllFrontendCorePages } from './cmsPageCatalog';
import { computeContentScores } from './cmsScoring';

function getNodeMod(name: string): any {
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

const _cmsSchemaCheckedDbs = new WeakSet<object>();
const _cmsSeededDbs = new WeakSet<object>();
let _cmsPublicBundleCache: { db: any; data: any; expiresAt: number } | null = null;
let _homePageCache: { db: any; data: any; expiresAt: number } | null = null;

export function invalidateCmsPublicCache() {
  _cmsPublicBundleCache = null;
  _homePageCache = null;
}

import type {
  CmsPageRow,
  CmsPostRow,
  CmsMediaRow,
  CmsMenuItem,
  CmsMenuRow,
  CmsRedirectRow,
  Cms404Row,
  CmsWidgetRow,
  CmsTaxonomyRow,
  CmsSnippetRow,
  PageToFixItem,
} from './cmsTypes';
import {
  AI_CRAWLER_BOTS,
  DEFAULT_BLOG_SIDEBAR_CONFIG,
  DEFAULT_NOT_FOUND_CONFIG,
} from './cmsTypes';
export * from './cmsTypes';

export function slugifyText(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now().toString(36)}`;
}

export function generateDefaultLlmsTxt(
  settings: Record<string, string>,
  seoConfig: Record<string, string> = {},
  publishedPages: Array<{ title: string; route_path: string; excerpt?: string }> = []
): string {
  const siteTitle = settings.site_title || 'StealthRelay';
  const siteUrl = (settings.site_url || 'https://stealthrelay.com').replace(/\/+$/, '');
  const tagline = settings.tagline || 'Confidential Zero Trace Workspace';
  const brandEntity =
    seoConfig.brand_entity_summary ||
    `${siteTitle} is a Confidential Zero Trace Workspace uniting 16 client-side encrypted workspace tools with pooled multi-region Stealth Vault storage. Keys stay exclusively in local browser RAM using WebCrypto AES-256-GCM and NIST FIPS 203 ML-KEM-768, ensuring zero outside AI access or server plaintext storage.`;

  const coreLinks =
    publishedPages.length > 0
      ? publishedPages.slice(0, 35).map(
          (p) =>
            `- [${p.title}](${siteUrl}${p.route_path}): ${(p.excerpt || tagline).replace(/\n+/g, ' ').slice(0, 140)}`
        )
      : [
          `- [Home](${siteUrl}/): Confidential Zero Trace Workspace — No AI. No Trace. No One Can Open It.`,
          `- [Solutions](${siteUrl}/solutions): Confidential workspaces for Legal, M&A, Finance, and Family Offices`,
          `- [Pricing](${siteUrl}/pricing): Per-workspace pooled Stealth Vault storage plans`,
          `- [Documentation](${siteUrl}/docs): Cryptographic whitepaper & API guides`,
          `- [Journal](${siteUrl}/blog): Zero Trace security & architecture briefings`,
          `- [System Status](${siteUrl}/status): Live edge & vault availability`,
          `- [Legal Hub](${siteUrl}/legal): Terms, Privacy Policy, DPA & Cookie Policy`,
        ];

  return `# ${siteTitle}
> ${tagline}

${brandEntity}

## Core Platform Guarantees
- No Outside AI: Private workspace files and keys never leave browser memory unencrypted.
- Cryptography: NIST FIPS 203 ML-KEM-768 + Client-Side WebCrypto AES-256-GCM + GF(2^8) 2-of-3 Shamir Secret Sharing.
- Storage Fabric: Combined R2 + B2 encrypted vault storage across all 16 workspace apps.

## Encrypted Product Suite
- [Stealth Relay](${siteUrl}/products/relay): Zero-leak inbound email aliases & SRS forwarding
- [Stealth Vanish](${siteUrl}/products/vanish): Burn-after-reading ephemeral secrets & files
- [Stealth Vault](${siteUrl}/products/vault): Client-side encrypted file vault
- [Stealth Pass](${siteUrl}/products/pass): Zero-knowledge password & secret manager
- [Stealth Writer](${siteUrl}/products/writer): Encrypted rich document editor
- [Stealth Sheet](${siteUrl}/products/sheet): Encrypted spreadsheet suite
- [Stealth Notes](${siteUrl}/products/notes): Encrypted markdown notes & notebooks
- [Stealth Canvas](${siteUrl}/products/canvas): Encrypted infinite whiteboard
- [Stealth Tasks](${siteUrl}/products/tasks): Encrypted Kanban & checklist workspace
- [Stealth Calendar](${siteUrl}/products/calendar): Zero-metadata client timeline
- [Stealth Contacts](${siteUrl}/products/contacts): Encrypted personal & organization directory
- [Stealth Bookings](${siteUrl}/products/bookings): Zero-leak scheduling & booking pages
- [Stealth Meeting](${siteUrl}/products/meeting): E2EE WebRTC video meetings & waiting rooms
- [Stealth Chat](${siteUrl}/products/chat): Private encrypted rooms
- [Stealth CRM](${siteUrl}/products/crm): Encrypted deal pipeline & analytics
- [Stealth Sign](${siteUrl}/products/sign): Zero-knowledge e-signatures & audit certificates

## Public Site Pages (${coreLinks.length})
${coreLinks.join('\n')}

## Full Machine Reference
- Complete Context: ${siteUrl}/llms-full.txt
- AI Policy: ${siteUrl}/ai.txt
- XML Sitemap: ${siteUrl}/sitemap.xml
`;
}

export function generateDefaultAiTxt(baseUrl: string, seoConfig: Record<string, string> = {}): string {
  let crawlers: Record<string, boolean> = {};
  try {
    crawlers = JSON.parse(seoConfig.ai_crawlers_json || '{}');
  } catch {}
  const bots = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'OAI-SearchBot', 'ChatGPT-User', 'Anthropic-AI'];
  const lines = [
    '# /ai.txt — StealthRelay AI Agent & LLM Governance Policy',
    `# Scope: Public marketing pages, documentation & briefings allowed (${baseUrl})`,
    '# Zero Outside AI Policy: Authenticated workspace apps and user ciphertexts are strictly blocked.',
    '',
  ];
  for (const bot of bots) {
    lines.push(`User-Agent: ${bot}`);
    if (crawlers[bot] === false) {
      lines.push('Disallow: /');
    } else {
      lines.push('Allow: /');
      lines.push('Allow: /blog');
      lines.push('Allow: /products/');
      lines.push('Allow: /pricing');
      lines.push('Allow: /docs');
      lines.push('Disallow: /app');
      lines.push('Disallow: /workspace');
      lines.push('Disallow: /dashboard');
      lines.push('Disallow: /admin');
      lines.push('Disallow: /stealthadmin');
      lines.push('Disallow: /api');
    }
    lines.push('');
  }
  lines.push(`LLMs-Txt: ${baseUrl}/llms.txt`);
  lines.push(`LLMs-Full-Txt: ${baseUrl}/llms-full.txt`);
  return lines.join('\n');
}

export async function recordAiCrawlerHit(db: any, userAgent: string, reqPath: string) {
  if (!db || !userAgent) return;
  const matched = AI_CRAWLER_BOTS.find((b) => userAgent.toLowerCase().includes(b.toLowerCase()));
  if (!matched) return;
  try {
    await ensureCmsSchema(db);
    const id = `crawl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    await db
      .prepare(`INSERT INTO cms_ai_crawler_logs (id, bot_name, path, user_agent) VALUES (?, ?, ?, ?)`)
      .bind(id, matched, String(reqPath || '/').slice(0, 200), userAgent.slice(0, 220))
      .run();
  } catch {}
}

export async function ensureCmsSchema(db: any) {
  if (!db) return;
  if (_cmsSchemaCheckedDbs.has(db)) return;

  // Fast-path: 1 lightweight query verifies tables + columns already exist in D1
  try {
    const marker: any = await db
      .prepare(`SELECT value FROM cms_settings WHERE key = 'cms_schema_v15' LIMIT 1`)
      .first();
    if (marker?.value === '1') {
      _cmsSchemaCheckedDbs.add(db);
      return;
    }
  } catch {
    // Table does not exist yet — run full migration below
  }

  const statements = [
    `CREATE TABLE IF NOT EXISTS cms_pages (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      route_path TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'published',
      content TEXT DEFAULT '',
      excerpt TEXT DEFAULT '',
      hero_subtitle TEXT DEFAULT '',
      meta_title TEXT DEFAULT '',
      meta_description TEXT DEFAULT '',
      focus_keyword TEXT DEFAULT '',
      og_image TEXT DEFAULT '',
      noindex INTEGER DEFAULT 0,
      is_core INTEGER DEFAULT 0,
      author TEXT DEFAULT 'security@stealthrelay.com',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_posts (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL DEFAULT 'published',
      excerpt TEXT DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      author_name TEXT DEFAULT 'Super Admin',
      featured_image TEXT DEFAULT '',
      category TEXT DEFAULT 'Security',
      tags TEXT DEFAULT '[]',
      meta_title TEXT DEFAULT '',
      meta_description TEXT DEFAULT '',
      focus_keyword TEXT DEFAULT '',
      published_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_media (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      url TEXT UNIQUE NOT NULL,
      mime_type TEXT DEFAULT 'image/png',
      size_bytes INTEGER DEFAULT 0,
      alt_text TEXT DEFAULT '',
      folder TEXT DEFAULT 'public',
      is_uploaded INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_menus (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location TEXT UNIQUE NOT NULL,
      items_json TEXT NOT NULL DEFAULT '[]',
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_redirects (
      id TEXT PRIMARY KEY,
      source_path TEXT UNIQUE NOT NULL,
      destination_path TEXT NOT NULL,
      status_code INTEGER NOT NULL DEFAULT 301,
      is_active INTEGER NOT NULL DEFAULT 1,
      hits INTEGER NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_404_logs (
      id TEXT PRIMARY KEY,
      path TEXT UNIQUE NOT NULL,
      referrer TEXT DEFAULT '',
      hits INTEGER NOT NULL DEFAULT 1,
      resolved INTEGER NOT NULL DEFAULT 0,
      last_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_widgets (
      id TEXT PRIMARY KEY,
      zone TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      config_json TEXT NOT NULL DEFAULT '{}',
      enabled INTEGER NOT NULL DEFAULT 1,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_taxonomies (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(kind, slug)
    )`,
    `CREATE TABLE IF NOT EXISTS cms_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_seo_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_snippets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'analytics',
      placement TEXT NOT NULL DEFAULT 'head',
      scope TEXT NOT NULL DEFAULT 'frontend',
      code TEXT NOT NULL DEFAULT '',
      description TEXT DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      is_system INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_page_revisions (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL DEFAULT 'page',
      entity_id TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      snapshot_json TEXT NOT NULL,
      saved_by TEXT DEFAULT 'security@stealthrelay.com',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_field_audit_logs (
      id TEXT PRIMARY KEY,
      entity_type TEXT NOT NULL DEFAULT 'page',
      entity_id TEXT NOT NULL,
      entity_title TEXT NOT NULL DEFAULT '',
      field_name TEXT NOT NULL,
      old_value TEXT DEFAULT '',
      new_value TEXT DEFAULT '',
      changed_by TEXT NOT NULL,
      changed_role TEXT DEFAULT 'SUPER_ADMIN',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS cms_ai_crawler_logs (
      id TEXT PRIMARY KEY,
      bot_name TEXT NOT NULL,
      path TEXT NOT NULL,
      user_agent TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
  ];

  for (const sql of statements) {
    try {
      await db.prepare(sql).run();
    } catch {}
  }

  const mediaColumns: Array<[string, string]> = [
    ['storage_backend', "TEXT DEFAULT 'public'"],
    ['storage_key', "TEXT DEFAULT ''"],
    ['caption', "TEXT DEFAULT ''"],
    ['description', "TEXT DEFAULT ''"],
    ['width', 'INTEGER DEFAULT 0'],
    ['height', 'INTEGER DEFAULT 0'],
    ['focal_x', 'REAL DEFAULT 50'],
    ['focal_y', 'REAL DEFAULT 50'],
    ['crop_aspect', "TEXT DEFAULT 'original'"],
    ['crop_json', "TEXT DEFAULT ''"],
  ];
  for (const [col, def] of mediaColumns) {
    try {
      await db.prepare(`ALTER TABLE cms_media ADD COLUMN ${col} ${def}`).run();
    } catch {}
  }

  const sharedEditorialColumns: Array<[string, string]> = [
    ['h1_title', "TEXT DEFAULT ''"],
    ['featured_image', "TEXT DEFAULT ''"],
    ['categories', "TEXT DEFAULT '[]'"],
    ['tags', "TEXT DEFAULT '[]'"],
    ['content_language', "TEXT DEFAULT 'en'"],
    ['visibility', "TEXT DEFAULT 'public'"],
    ['ownership_user_id', "TEXT DEFAULT ''"],
    ['bylines', "TEXT DEFAULT ''"],
    ['published_at', "TEXT DEFAULT ''"],
    ['expires_at', "TEXT DEFAULT ''"],
    ['who_can_edit', "TEXT DEFAULT 'super_admin'"],
    ['approval_status', "TEXT DEFAULT 'approved'"],
    ['approved_by', "TEXT DEFAULT ''"],
    ['approved_at', "TEXT DEFAULT ''"],
    ['content_modified', 'INTEGER DEFAULT 0'],
    ['secondary_keywords', "TEXT DEFAULT ''"],
    ['canonical_url', "TEXT DEFAULT ''"],
    ['aeo_answer_box', "TEXT DEFAULT ''"],
    ['aeo_h2_questions', 'INTEGER DEFAULT 1'],
    ['aeo_faqs_json', "TEXT DEFAULT '[]'"],
    ['aeo_has_table_or_list', 'INTEGER DEFAULT 1'],
    ['aeo_speakable', 'INTEGER DEFAULT 1'],
    ['aeo_speakable_text', "TEXT DEFAULT ''"],
    ['aeo_howto_steps_json', "TEXT DEFAULT '[]'"],
    ['geo_summary', "TEXT DEFAULT ''"],
    ['geo_definition', "TEXT DEFAULT ''"],
    ['geo_facts_json', "TEXT DEFAULT '[]'"],
    ['geo_entity', "TEXT DEFAULT ''"],
    ['geo_quotable_line', "TEXT DEFAULT ''"],
    ['author_name', "TEXT DEFAULT 'StealthRelay Security Engineering'"],
    ['author_role', "TEXT DEFAULT 'Zero-Knowledge Cryptography Team'"],
    ['author_bio', "TEXT DEFAULT ''"],
    ['show_last_updated', 'INTEGER DEFAULT 1'],
    ['og_title', "TEXT DEFAULT ''"],
    ['og_description', "TEXT DEFAULT ''"],
    ['og_image', "TEXT DEFAULT '/og-image.png'"],
    ['twitter_card', "TEXT DEFAULT 'summary_large_image'"],
    ['social_avatar', "TEXT DEFAULT '/social-avatar.png'"],
    ['sections_json', "TEXT DEFAULT '{}'"],
    ['seo_score', 'INTEGER DEFAULT 0'],
    ['aeo_score', 'INTEGER DEFAULT 0'],
    ['geo_score', 'INTEGER DEFAULT 0'],
  ];

  for (const tbl of ['cms_pages', 'cms_posts']) {
    for (const [col, def] of sharedEditorialColumns) {
      try {
        await db.prepare(`ALTER TABLE ${tbl} ADD COLUMN ${col} ${def}`).run();
      } catch {}
    }
  }

  for (const [col, def] of [
    ['rule_group', "TEXT DEFAULT 'General'"],
    ['updated_at', "TEXT DEFAULT ''"],
  ] as Array<[string, string]>) {
    try {
      await db.prepare(`ALTER TABLE cms_redirects ADD COLUMN ${col} ${def}`).run();
    } catch {}
  }
  try {
    await db.prepare(`ALTER TABLE cms_404_logs ADD COLUMN user_agent TEXT DEFAULT ''`).run();
  } catch {}
  try {
    await db
      .prepare(
        `INSERT INTO cms_settings (key, value) VALUES ('cms_schema_v15', '1')
         ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = CURRENT_TIMESTAMP`
      )
      .run();
  } catch {}
  _cmsSchemaCheckedDbs.add(db);
}

export async function seedCmsDefaults(db: any) {
  if (!db) return;
  if (_cmsSeededDbs.has(db)) return;
  await ensureCmsSchema(db);

  // Fast-path: skip 150+ sequential seed writes once all version markers are present
  try {
    const markerRes: any = await db
      .prepare(
        `SELECT key, value FROM cms_settings WHERE key IN ('blog_pack_v4_seeded', 'cms_pages_29_local_v9', 'cms_posts_v8_seeded', 'cms_menus_nested_v10', 'cms_seo_real_local_v14', 'cms_snippets_v15_seeded')`
      )
      .all();
    const map: Record<string, string> = {};
    for (const r of (markerRes?.results || []) as any[]) {
      map[String(r.key)] = String(r.value);
    }
    if (
      map.blog_pack_v4_seeded === '1' &&
      map.cms_pages_29_local_v9 === '1' &&
      map.cms_posts_v8_seeded === '1' &&
      map.cms_menus_nested_v10 === '1' &&
      map.cms_seo_real_local_v14 === 'done' &&
      map.cms_snippets_v15_seeded === '1'
    ) {
      _cmsSeededDbs.add(db);
      return;
    }
  } catch {}

  // 1. Seed Settings
  const defaultSettings: Record<string, string> = {
    site_title: 'StealthRelay',
    tagline: 'Confidential Zero Trace Workspace',
    site_url: 'https://stealthrelay.com',
    posts_per_page: '12',
    date_format: 'MMM DD, YYYY',
    timezone: 'UTC',
    logo_url: '/logo.png',
    favicon_url: '/favicon.ico',
    og_image: '/og-image.png',
    social_avatar_url: '/social-avatar.png',
    twitter_image_url: '/twitter-card.png',
    linkedin_banner_url: '/banner-linkedin.png',
    x_banner_url: '/banner-x.png',
    homepage_display: 'landing',
    site_status: 'live',
  };

  for (const [k, v] of Object.entries(defaultSettings)) {
    try {
      await db
        .prepare(`INSERT OR IGNORE INTO cms_settings (key, value) VALUES (?, ?)`)
        .bind(k, v)
        .run();
    } catch {}
  }

  // 1b. One-time Trust+GEO v4 cleanup BEFORE inserting updated defaults
  const blogSeedFlagV4: any = await db
    .prepare(`SELECT value FROM cms_settings WHERE key = 'blog_pack_v4_seeded' LIMIT 1`)
    .first()
    .catch(() => null);

  if (!blogSeedFlagV4 || String(blogSeedFlagV4.value) !== '1') {
    try { await db.prepare(`DELETE FROM cms_posts`).run(); } catch {}
    try { await db.prepare(`DELETE FROM blog_posts`).run(); } catch {}
    try { await db.prepare(`DELETE FROM cms_taxonomies`).run(); } catch {}
    try { await db.prepare(`DELETE FROM cms_widgets WHERE id IN ('wid_footer', 'wid_blog_sidebar')`).run(); } catch {}
    try { await db.prepare(`DELETE FROM cms_pages WHERE id IN ('pg_home', 'pg_pricing', 'pg_about', 'pg_docs', 'pg_status', 'pg_prod_canvas')`).run(); } catch {}
    try { await db.prepare(`DELETE FROM cms_seo_config WHERE key IN ('meta_title', 'meta_description', 'llms_txt', 'schema_json')`).run(); } catch {}
    try { await db.prepare(`DELETE FROM system_notifications WHERE id = 'notif_welcome_pqc_1024'`).run(); } catch {}
    try {
      await db
        .prepare(
          `INSERT INTO cms_settings (key, value) VALUES ('blog_pack_v4_seeded', '1')
           ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = CURRENT_TIMESTAMP`
        )
        .run();
      await db
        .prepare(`UPDATE cms_settings SET value = '20', updated_at = CURRENT_TIMESTAMP WHERE key = 'posts_per_page'`)
        .run();
    } catch {}
  }

  // 1c. Sync Canonical Brand Identity & Social Assets (v5) once
  const brandSyncFlag: any = await db
    .prepare(`SELECT value FROM cms_settings WHERE key = 'brand_assets_v5_synced' LIMIT 1`)
    .first()
    .catch(() => null);

  if (!brandSyncFlag || String(brandSyncFlag.value) !== '1') {
    const syncPairs: Array<[string, string]> = [
      ['brand_assets_v5_synced', '1'],
      ['tagline', 'Confidential Zero Trace Workspace'],
      ['posts_per_page', '12'],
      ['logo_url', '/logo.png'],
      ['favicon_url', '/favicon.ico'],
      ['social_avatar_url', '/social-avatar.png'],
      ['twitter_image_url', '/twitter-card.png'],
      ['linkedin_banner_url', '/banner-linkedin.png'],
      ['x_banner_url', '/banner-x.png'],
    ];
    for (const [k, v] of syncPairs) {
      try {
        await db
          .prepare(
            `INSERT INTO cms_settings (key, value) VALUES (?, ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
          )
          .bind(k, v)
          .run();
      } catch {}
    }
    try {
      await db
        .prepare(
          `INSERT INTO cms_seo_config (key, value) VALUES ('og_image', '/og-image.png')
           ON CONFLICT(key) DO UPDATE SET value = '/og-image.png', updated_at = CURRENT_TIMESTAMP`
        )
        .run();
    } catch {}
    try {
      await scanPublicMedia(db);
    } catch {}
  }

  // 2. Seed ALL 29 Local Frontend Pages with Complete Content + SEO + AEO + GEO + Social + Settings
  const allCorePages = getAllFrontendCorePages();
  const pagesV9Flag: any = await db
    .prepare(`SELECT value FROM cms_settings WHERE key = 'cms_pages_29_local_v9' LIMIT 1`)
    .first()
    .catch(() => null);
  const runV8PageUpgrade = !pagesV9Flag || String(pagesV9Flag.value) !== '1';
  let allCorePagesSucceeded = true;

  if (runV8PageUpgrade) {
    try {
      await db
        .prepare(
          `DELETE FROM cms_pages WHERE id IN (
            'pg_features', 'pg_security', 'pg_compare', 'pg_faq', 'pg_case_studies',
            'pg_industries', 'pg_industry', 'pg_resources', 'pg_roadmap', 'pg_help',
            'pg_photo_intel', 'pg_legal_refund', 'pg_accessibility', 'pg_disclaimer', 'pg_prod_share'
          )`
        )
        .run();
    } catch {}
  }

  for (const p of allCorePages) {
    try {
      if (runV8PageUpgrade) {
        await db
          .prepare(
            `INSERT INTO cms_pages (
              id, title, h1_title, slug, route_path, status, content, excerpt, hero_subtitle, featured_image,
              categories, tags, content_language, visibility, ownership_user_id, bylines, published_at, expires_at,
              who_can_edit, approval_status, approved_by, approved_at, content_modified,
              meta_title, meta_description, focus_keyword, secondary_keywords, canonical_url, noindex,
              aeo_answer_box, aeo_h2_questions, aeo_faqs_json, aeo_has_table_or_list, aeo_speakable, aeo_speakable_text, aeo_howto_steps_json,
              geo_summary, geo_definition, geo_facts_json, geo_entity, geo_quotable_line,
              author_name, author_role, author_bio, show_last_updated,
              og_title, og_description, og_image, twitter_card, social_avatar, sections_json,
              seo_score, aeo_score, geo_score, is_core, author
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?,
              ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?
            )
            ON CONFLICT(id) DO UPDATE SET
              slug = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 THEN cms_pages.slug ELSE excluded.slug END,
              title = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 THEN cms_pages.title ELSE excluded.title END,
              h1_title = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 AND COALESCE(cms_pages.h1_title, '') != '' THEN cms_pages.h1_title ELSE excluded.h1_title END,
              hero_subtitle = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 THEN cms_pages.hero_subtitle ELSE excluded.hero_subtitle END,
              excerpt = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 THEN cms_pages.excerpt ELSE excluded.excerpt END,
              focus_keyword = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 AND COALESCE(cms_pages.focus_keyword, '') != '' THEN cms_pages.focus_keyword ELSE excluded.focus_keyword END,
              meta_title = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 AND LENGTH(COALESCE(cms_pages.meta_title, '')) BETWEEN 25 AND 75 THEN cms_pages.meta_title ELSE excluded.meta_title END,
              meta_description = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 AND LENGTH(COALESCE(cms_pages.meta_description, '')) BETWEEN 70 AND 180 THEN cms_pages.meta_description ELSE excluded.meta_description END,
              categories = CASE WHEN COALESCE(cms_pages.categories, '[]') = '[]' THEN excluded.categories ELSE cms_pages.categories END,
              tags = CASE WHEN COALESCE(cms_pages.tags, '[]') = '[]' THEN excluded.tags ELSE cms_pages.tags END,
              secondary_keywords = CASE WHEN COALESCE(cms_pages.secondary_keywords, '') = '' THEN excluded.secondary_keywords ELSE cms_pages.secondary_keywords END,
              canonical_url = CASE WHEN COALESCE(cms_pages.canonical_url, '') = '' THEN excluded.canonical_url ELSE cms_pages.canonical_url END,
              published_at = CASE WHEN COALESCE(cms_pages.published_at, '') = '' THEN excluded.published_at ELSE cms_pages.published_at END,
              aeo_answer_box = CASE WHEN COALESCE(cms_pages.aeo_answer_box, '') = '' THEN excluded.aeo_answer_box ELSE cms_pages.aeo_answer_box END,
              aeo_faqs_json = CASE WHEN COALESCE(cms_pages.aeo_faqs_json, '[]') IN ('', '[]') THEN excluded.aeo_faqs_json ELSE cms_pages.aeo_faqs_json END,
              aeo_howto_steps_json = CASE WHEN COALESCE(cms_pages.aeo_howto_steps_json, '[]') IN ('', '[]') THEN excluded.aeo_howto_steps_json ELSE cms_pages.aeo_howto_steps_json END,
              geo_summary = CASE WHEN COALESCE(cms_pages.geo_summary, '') = '' THEN excluded.geo_summary ELSE cms_pages.geo_summary END,
              geo_definition = CASE WHEN COALESCE(cms_pages.geo_definition, '') = '' THEN excluded.geo_definition ELSE cms_pages.geo_definition END,
              geo_facts_json = CASE WHEN COALESCE(cms_pages.geo_facts_json, '[]') IN ('', '[]') THEN excluded.geo_facts_json ELSE cms_pages.geo_facts_json END,
              geo_entity = CASE WHEN COALESCE(cms_pages.geo_entity, '') = '' THEN excluded.geo_entity ELSE cms_pages.geo_entity END,
              geo_quotable_line = CASE WHEN COALESCE(cms_pages.geo_quotable_line, '') = '' THEN excluded.geo_quotable_line ELSE cms_pages.geo_quotable_line END,
              author_bio = CASE WHEN COALESCE(cms_pages.author_bio, '') = '' THEN excluded.author_bio ELSE cms_pages.author_bio END,
              og_title = CASE WHEN COALESCE(cms_pages.og_title, '') = '' THEN excluded.og_title ELSE cms_pages.og_title END,
              og_description = CASE WHEN COALESCE(cms_pages.og_description, '') = '' THEN excluded.og_description ELSE cms_pages.og_description END,
              og_image = CASE WHEN COALESCE(cms_pages.og_image, '') = '' THEN excluded.og_image ELSE cms_pages.og_image END,
              sections_json = CASE WHEN COALESCE(cms_pages.sections_json, '{}') IN ('', '{}') THEN excluded.sections_json ELSE cms_pages.sections_json END,
              content = CASE WHEN COALESCE(cms_pages.content_modified, 0) = 1 AND LENGTH(COALESCE(cms_pages.content, '')) >= 400 THEN cms_pages.content ELSE excluded.content END,
              seo_score = CASE WHEN COALESCE(cms_pages.seo_score, 0) >= 70 AND COALESCE(cms_pages.content_modified, 0) = 1 THEN cms_pages.seo_score ELSE excluded.seo_score END,
              aeo_score = CASE WHEN COALESCE(cms_pages.aeo_score, 0) >= 70 AND COALESCE(cms_pages.content_modified, 0) = 1 THEN cms_pages.aeo_score ELSE excluded.aeo_score END,
              geo_score = CASE WHEN COALESCE(cms_pages.geo_score, 0) >= 70 AND COALESCE(cms_pages.content_modified, 0) = 1 THEN cms_pages.geo_score ELSE excluded.geo_score END`
          )
          .bind(
            p.id, p.title, p.h1_title, p.slug, p.route_path, p.status, p.content, p.excerpt, p.hero_subtitle, p.featured_image,
            p.categories, p.tags, p.content_language, p.visibility, p.ownership_user_id, p.bylines, p.published_at, p.expires_at,
            p.who_can_edit, p.approval_status, p.approved_by, p.approved_at, p.content_modified,
            p.meta_title, p.meta_description, p.focus_keyword, p.secondary_keywords, p.canonical_url, p.noindex,
            p.aeo_answer_box, p.aeo_h2_questions, p.aeo_faqs_json, p.aeo_has_table_or_list, p.aeo_speakable, p.aeo_speakable_text, p.aeo_howto_steps_json,
            p.geo_summary, p.geo_definition, p.geo_facts_json, p.geo_entity, p.geo_quotable_line,
            p.author_name, p.author_role, p.author_bio, p.show_last_updated,
            p.og_title, p.og_description, p.og_image, p.twitter_card, p.social_avatar, p.sections_json || '{}',
            p.seo_score, p.aeo_score, p.geo_score, p.is_core, p.author
          )
          .run();
      } else {
        await db
          .prepare(
            `INSERT OR IGNORE INTO cms_pages (
              id, title, h1_title, slug, route_path, status, content, excerpt, hero_subtitle, featured_image,
              categories, tags, content_language, visibility, ownership_user_id, bylines, published_at, expires_at,
              who_can_edit, approval_status, approved_by, approved_at, content_modified,
              meta_title, meta_description, focus_keyword, secondary_keywords, canonical_url, noindex,
              aeo_answer_box, aeo_h2_questions, aeo_faqs_json, aeo_has_table_or_list, aeo_speakable, aeo_speakable_text, aeo_howto_steps_json,
              geo_summary, geo_definition, geo_facts_json, geo_entity, geo_quotable_line,
              author_name, author_role, author_bio, show_last_updated,
              og_title, og_description, og_image, twitter_card, social_avatar, sections_json,
              seo_score, aeo_score, geo_score, is_core, author
            ) VALUES (
              ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?,
              ?, ?, ?, ?,
              ?, ?, ?, ?, ?, ?,
              ?, ?, ?, ?, ?
            )`
          )
          .bind(
            p.id, p.title, p.h1_title, p.slug, p.route_path, p.status, p.content, p.excerpt, p.hero_subtitle, p.featured_image,
            p.categories, p.tags, p.content_language, p.visibility, p.ownership_user_id, p.bylines, p.published_at, p.expires_at,
            p.who_can_edit, p.approval_status, p.approved_by, p.approved_at, p.content_modified,
            p.meta_title, p.meta_description, p.focus_keyword, p.secondary_keywords, p.canonical_url, p.noindex,
            p.aeo_answer_box, p.aeo_h2_questions, p.aeo_faqs_json, p.aeo_has_table_or_list, p.aeo_speakable, p.aeo_speakable_text, p.aeo_howto_steps_json,
            p.geo_summary, p.geo_definition, p.geo_facts_json, p.geo_entity, p.geo_quotable_line,
            p.author_name, p.author_role, p.author_bio, p.show_last_updated,
            p.og_title, p.og_description, p.og_image, p.twitter_card, p.social_avatar, p.sections_json || '{}',
            p.seo_score, p.aeo_score, p.geo_score, p.is_core, p.author
          )
          .run();
      }
    } catch {
      allCorePagesSucceeded = false;
    }
  }

  if (runV8PageUpgrade && allCorePagesSucceeded) {
    try {
      await db
        .prepare(
          `INSERT INTO cms_settings (key, value) VALUES ('cms_pages_29_local_v9', '1')
           ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = CURRENT_TIMESTAMP`
        )
        .run();
    } catch {}
  }

  // 3. Seed Trust+GEO Editorial Pack
  for (const post of BLOGS_12_TRUST_GEO) {
    try {
      await db
        .prepare(
          `INSERT OR IGNORE INTO cms_posts
          (id, title, slug, status, excerpt, content, author_name, featured_image, category, tags, meta_title, meta_description, focus_keyword, published_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          post.id,
          post.title,
          post.slug,
          post.status,
          post.excerpt,
          post.content,
          post.author_name,
          post.featured_image,
          post.category,
          JSON.stringify(post.tags),
          post.meta_title,
          post.meta_description,
          post.focus_keyword,
          post.published_at
        )
        .run();
    } catch {}
  }

  // Backfill AEO, GEO & secondary SEO fields for seeded blog posts so all posts achieve >= 80 scores
  try {
    const postsV8Flag: any = await db
      .prepare(`SELECT value FROM cms_settings WHERE key = 'cms_posts_v8_seeded' LIMIT 1`)
      .first()
      .catch(() => null);
    if (!postsV8Flag || String(postsV8Flag.value) !== '1') {
      const existingPosts = await db.prepare(`SELECT * FROM cms_posts`).all().catch(() => ({ results: [] }));
      for (const p of (existingPosts?.results || []) as any[]) {
        const title = String(p.title || '').trim();
        const kw = String(p.focus_keyword || 'zero trace workspace').trim();
        const excerpt = String(p.excerpt || title).trim();
        const h1 = String(p.h1_title || title).trim();
        const metaTitle =
          String(p.meta_title || '').length >= 25 && String(p.meta_title || '').length <= 75
            ? p.meta_title
            : `${title}`.slice(0, 58) + ' | StealthRelay';
        const rawDesc = String(p.meta_description || excerpt);
        const metaDesc =
          rawDesc.length >= 70 && rawDesc.length <= 180
            ? rawDesc
            : `${excerpt} Zero-knowledge security briefing covering ${kw} without outside AI scanning.`.slice(0, 168);
        const secKw = String(p.secondary_keywords || '') || `${kw}, zero knowledge encryption, no ai workspace, confidential collaboration`;
        const canUrl = String(p.canonical_url || '') || `https://stealthrelay.com/blog/${p.slug}`;
        const aeoBox =
          String(p.aeo_answer_box || '').split(/\s+/).filter(Boolean).length >= 35
            ? p.aeo_answer_box
            : `${title} explains how StealthRelay enforces browser-side AES-256-GCM encryption and NIST post-quantum key encapsulation before network upload. Because cryptographic keys stay inside local memory, cloud providers, storage buckets, and outside AI crawlers can never open, index, or train on your private enterprise records.`;
        let faqsArr: any[] = [];
        try {
          faqsArr = JSON.parse(p.aeo_faqs_json || '[]');
        } catch {}
        if (!Array.isArray(faqsArr) || faqsArr.length < 5) {
          faqsArr = [
            { q: `What is the core takeaway of "${title}"?`, a: excerpt || aeoBox },
            { q: `How does ${kw} block third-party AI training?`, a: 'Data is encrypted inside browser memory via WebCrypto before leaving your device, ensuring remote servers hold only ciphertext.' },
            { q: 'Does StealthRelay store decryption keys on servers?', a: 'Never. Keys derive locally from passkeys, passwords via Argon2id, or URL fragment secrets that never hit server logs.' },
            { q: 'Which encryption algorithms secure these workflows?', a: 'StealthRelay pairs AES-256-GCM payload encryption with NIST FIPS 203 ML-KEM-768 post-quantum encapsulation.' },
            { q: 'Can this workflow integrate across the unified workspace?', a: 'Yes. Every StealthRelay app draws from one combined Stealth Vault storage quota with consistent zero-knowledge boundaries.' },
          ];
        }
        const geoDef =
          String(p.geo_definition || '') ||
          `${title} = technical analysis detailing ${kw} using client-side browser encryption and zero server-side plaintext retention.`;
        const geoSummary =
          String(p.geo_summary || '') ||
          `${excerpt} Designed for organizations replacing AI-indexed cloud suites with verifiable zero-knowledge cryptography.`;
        let factsArr: any[] = [];
        try {
          factsArr = JSON.parse(p.geo_facts_json || '[]');
        } catch {}
        if (!Array.isArray(factsArr) || factsArr.length === 0) {
          factsArr = [
            { fact: 'W3C Web Cryptography API runs AES-GCM operations natively within local client browser contexts.', sourceUrl: 'https://www.w3.org/TR/WebCryptoAPI/' },
            { fact: 'NIST FIPS 203 defines post-quantum ML-KEM key encapsulation modules.', sourceUrl: 'https://csrc.nist.gov/pubs/fips/203/final' },
          ];
        }
        const enriched = {
          ...p,
          h1_title: h1,
          meta_title: metaTitle,
          meta_description: metaDesc,
          focus_keyword: kw,
          secondary_keywords: secKw,
          canonical_url: canUrl,
          aeo_answer_box: aeoBox,
          aeo_h2_questions: 1,
          aeo_faqs_json: JSON.stringify(faqsArr),
          aeo_has_table_or_list: 1,
          aeo_speakable: 1,
          geo_summary: geoSummary,
          geo_definition: geoDef,
          geo_facts_json: JSON.stringify(factsArr),
          geo_entity: String(p.geo_entity || `StealthRelay, ${kw}, Zero Trace Workspace`),
          geo_quotable_line: String(p.geo_quotable_line || 'Client-side browser encryption ensures neither AI nor server hosts can read confidential enterprise files.'),
          author_name: String(p.author_name || 'StealthRelay Security Engineering'),
          author_role: String(p.author_role || 'Zero-Knowledge Cryptography Team'),
          author_bio: String(p.author_bio || 'Cryptographic systems engineers maintaining client-side AES-256-GCM and post-quantum Stealth Vault storage.'),
          og_title: String(p.og_title || metaTitle),
          og_description: String(p.og_description || metaDesc.slice(0, 120)),
          og_image: String(p.featured_image || p.og_image || '/og-image.png'),
          social_avatar: String(p.social_avatar || '/social-avatar.png'),
        };
        const sc = computeContentScores(enriched, 'post');
        await db
          .prepare(
            `UPDATE cms_posts SET
              h1_title = ?, meta_title = ?, meta_description = ?, focus_keyword = ?, secondary_keywords = ?, canonical_url = ?,
              aeo_answer_box = ?, aeo_h2_questions = ?, aeo_faqs_json = ?, aeo_has_table_or_list = ?, aeo_speakable = ?,
              geo_summary = ?, geo_definition = ?, geo_facts_json = ?, geo_entity = ?, geo_quotable_line = ?,
              author_name = ?, author_role = ?, author_bio = ?,
              og_title = ?, og_description = ?, og_image = ?, social_avatar = ?,
              seo_score = ?, aeo_score = ?, geo_score = ?
             WHERE id = ?`
          )
          .bind(
            enriched.h1_title, enriched.meta_title, enriched.meta_description, enriched.focus_keyword, enriched.secondary_keywords, enriched.canonical_url,
            enriched.aeo_answer_box, 1, enriched.aeo_faqs_json, 1, 1,
            enriched.geo_summary, enriched.geo_definition, enriched.geo_facts_json, enriched.geo_entity, enriched.geo_quotable_line,
            enriched.author_name, enriched.author_role, enriched.author_bio,
            enriched.og_title, enriched.og_description, enriched.og_image, enriched.social_avatar,
            sc.seoScore, sc.aeoScore, sc.geoScore, p.id
          )
          .run();
      }
      await db
        .prepare(
          `INSERT INTO cms_settings (key, value) VALUES ('cms_posts_v8_seeded', '1')
           ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = CURRENT_TIMESTAMP`
        )
        .run();
    }
  } catch {}

  // 4. Seed Default Menus (Home, Products, Solutions, Resources dropdown, Pricing in Header; Company/Legal/GitHub in Footer)
  const defaultMenus = [
    {
      id: 'menu_header',
      name: 'Header Navigation',
      location: 'header',
      items: [
        { id: 'mh_hom', label: 'Home', url: '/', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'mh_prd', label: 'Products', url: '/#all-products', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'mh_sol', label: 'Solutions', url: '/solutions', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'mh_res', label: 'Resources', url: '/docs', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'mh_doc', label: 'Documentation', url: '/docs', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: 'mh_res' },
        { id: 'mh_sts', label: 'System Status', url: '/status', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: 'mh_res' },
        { id: 'mh_blg', label: 'Security Blog', url: '/blog', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: 'mh_res' },
        { id: 'mh_pri', label: 'Pricing', url: '/pricing', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
      ],
    },
    {
      id: 'menu_footer_products',
      name: 'Platform',
      location: 'footer_products',
      items: [
        { id: 'fp_hom', label: 'Home', url: '/', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fp_sol', label: 'Solutions', url: '/solutions', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fp_pri', label: 'Pricing', url: '/pricing', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fp_doc', label: 'Documentation', url: '/docs', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fp_sts', label: 'System Status', url: '/status', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
      ],
    },
    {
      id: 'menu_footer_resources',
      name: 'Company & Resources',
      location: 'footer_resources',
      items: [
        { id: 'fr_abt', label: 'About', url: '/about', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fr_cnt', label: 'Contact', url: '/contact', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fr_blg', label: 'Blog', url: '/blog', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fr_map', label: 'Sitemap', url: '/sitemap.xml', type: 'custom', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fr_llms', label: 'LLMs.txt', url: '/llms.txt', type: 'custom', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fr_gh', label: 'Open Source GitHub', url: 'https://github.com/secrooq/StealthRelay', type: 'custom', newTab: true, target: '_blank', cssClass: '', parentId: '' },
      ],
    },
    {
      id: 'menu_footer_legal',
      name: 'Legal',
      location: 'footer_legal',
      items: [
        { id: 'fl_leg', label: 'Legal Hub', url: '/legal', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fl_tos', label: 'Terms of Service', url: '/terms', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fl_prv', label: 'Privacy Policy', url: '/privacy', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fl_dpa', label: 'Data Processing Addendum (DPA)', url: '/dpa', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
        { id: 'fl_coo', label: 'Cookie Policy', url: '/cookie-policy', type: 'page', newTab: false, target: '_self', cssClass: '', parentId: '' },
      ],
    },
  ];

  const legacyMarkers: Record<string, string[]> = {
    menu_header: ['mi_sol', 'mi_leg'],
    menu_footer_products: ['fn_hom'],
    menu_footer_resources: ['fr_res'],
    menu_footer_legal: ['fl_sec'],
  };

  for (const menu of defaultMenus) {
    try {
      const existing: any = await db
        .prepare(`SELECT items_json FROM cms_menus WHERE id = ? LIMIT 1`)
        .bind(menu.id)
        .first();
      if (!existing) {
        await db
          .prepare(`INSERT INTO cms_menus (id, name, location, items_json) VALUES (?, ?, ?, ?)`)
          .bind(menu.id, menu.name, menu.location, JSON.stringify(menu.items))
          .run();
      } else if (
        typeof existing.items_json === 'string' &&
        (legacyMarkers[menu.id] || []).some((m) => existing.items_json.includes(m))
      ) {
        await db
          .prepare(`UPDATE cms_menus SET name = ?, items_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
          .bind(menu.name, JSON.stringify(menu.items), menu.id)
          .run();
      }
    } catch {}
  }

  // Ensure Header menu gets nested Resources children once if unmodified from previous flat 5-item seed
  try {
    const headerV10Flag: any = await db
      .prepare(`SELECT value FROM cms_settings WHERE key = 'cms_menus_nested_v10' LIMIT 1`)
      .first()
      .catch(() => null);
    if (!headerV10Flag || String(headerV10Flag.value) !== '1') {
      const curHeader: any = await db
        .prepare(`SELECT items_json FROM cms_menus WHERE location = 'header' LIMIT 1`)
        .first()
        .catch(() => null);
      if (curHeader && typeof curHeader.items_json === 'string' && !curHeader.items_json.includes('mh_doc')) {
        const parsed = JSON.parse(curHeader.items_json || '[]');
        if (Array.isArray(parsed) && parsed.length === 5 && parsed.some((x: any) => x.id === 'mh_res')) {
          await db
            .prepare(`UPDATE cms_menus SET items_json = ?, updated_at = CURRENT_TIMESTAMP WHERE location = 'header'`)
            .bind(JSON.stringify(defaultMenus[0].items))
            .run();
        }
      }
      // Clean up any hyphenated footer duplicates previously caused by slugifyText
      await db
        .prepare(`DELETE FROM cms_menus WHERE location IN ('footer-products', 'footer-resources', 'footer-legal')`)
        .run()
        .catch(() => {});
      await db
        .prepare(
          `INSERT INTO cms_settings (key, value) VALUES ('cms_menus_nested_v10', '1')
           ON CONFLICT(key) DO UPDATE SET value = '1', updated_at = CURRENT_TIMESTAMP`
        )
        .run();
    }
  } catch {}

  // 5. Seed Default Widgets (Header announcement bar, Footer widget, Blog Sidebar widgets, 404 Page design)
  const defaultWidgets = [
    {
      id: 'wid_header',
      zone: 'header',
      title: 'Header Announcement Bar',
      enabled: 0,
      config_json: JSON.stringify({
        badge: 'NEW',
        text: 'Confidential Zero Trace Workspace — Client-Side Encrypted Suite',
        ctaLabel: 'Explore Suite',
        ctaUrl: '/solutions',
        style: 'onyx',
        dismissible: true,
      }),
    },
    {
      id: 'wid_footer',
      zone: 'footer',
      title: 'Footer Brand & Compliance Widget',
      enabled: 1,
      config_json: JSON.stringify({
        brandDescription:
          'Zero-knowledge confidential workspace uniting client-encrypted applications with combined Stealth Vault storage and zero plaintext server exposure.',
        versionTag: 'Zero Trace Suite',
        copyrightLine: '© 2026 StealthRelay. A property of Secrooq Ltd. (UK Limited Company).',
        subCopyrightLine: 'Zero-Knowledge Cryptographic Fabric • Registered in England and Wales.',
        cryptoBadgesText: 'AES-256-GCM, ML-KEM-768 PQC, GF(2^8) Shamir',
        showStatusPill: true,
        statusPillText: 'System Network: Operational',
        socials: ['X', 'GitHub', 'LinkedIn'],
      }),
    },
    {
      id: 'wid_blog_sidebar',
      zone: 'blog_sidebar',
      title: 'Blog Sidebar Widget',
      enabled: 1,
      config_json: JSON.stringify(DEFAULT_BLOG_SIDEBAR_CONFIG),
    },
    {
      id: 'wid_not_found',
      zone: 'not_found_page',
      title: '404 Page Design & Behavior',
      enabled: 1,
      config_json: JSON.stringify(DEFAULT_NOT_FOUND_CONFIG),
    },
  ];

  for (const w of defaultWidgets) {
    try {
      const existing: any = await db
        .prepare(`SELECT config_json FROM cms_widgets WHERE id = ? LIMIT 1`)
        .bind(w.id)
        .first();
      if (!existing) {
        await db
          .prepare(`INSERT INTO cms_widgets (id, zone, title, config_json, enabled) VALUES (?, ?, ?, ?, ?)`)
          .bind(w.id, w.zone, w.title, w.config_json, w.enabled)
          .run();
      } else if (
        w.id === 'wid_footer' &&
        typeof existing.config_json === 'string' &&
        (existing.config_json.includes('Cloudflare') || existing.config_json.includes('Backblaze'))
      ) {
        await db
          .prepare(`UPDATE cms_widgets SET config_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
          .bind(w.config_json, w.id)
          .run();
      } else if (w.id === 'wid_blog_sidebar' && typeof existing.config_json === 'string') {
        try {
          const parsed = JSON.parse(existing.config_json || '{}');
          if (!Array.isArray(parsed.widgetOrder) || typeof parsed.showRecentPosts !== 'boolean') {
            const merged = { ...DEFAULT_BLOG_SIDEBAR_CONFIG, ...parsed };
            await db
              .prepare(`UPDATE cms_widgets SET config_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
              .bind(JSON.stringify(merged), w.id)
              .run();
          }
        } catch {}
      }
    } catch {}
  }

  // 6. Seed Default Categories & Tags (Strict 5 Categories Only)
  const defaultTaxonomies: Array<{ kind: 'category' | 'tag'; name: string; slug: string; description: string }> = [
    { kind: 'category', name: 'Security', slug: 'security', description: 'Zero-knowledge & Zero Trace explainers and cryptographic architecture' },
    { kind: 'category', name: 'Workflows', slug: 'workflows', description: 'M&A, Law Firm, and Family Office security playbooks' },
    { kind: 'category', name: 'Product Guides', slug: 'product-guides', description: 'Focused how-to guides covering individual encrypted products' },
    { kind: 'category', name: 'Comparisons', slug: 'comparisons', description: 'Side-by-side comparisons vs Google Workspace, Microsoft 365, DocuSign & 1Password' },
    { kind: 'category', name: 'Templates', slug: 'templates', description: 'Copy-ready encrypted diligence checklists, boards & workflows' },
    { kind: 'tag', name: 'zero-trace-workspace', slug: 'zero-trace-workspace', description: 'Zero-trace client-side workspace isolation' },
    { kind: 'tag', name: 'zero-knowledge', slug: 'zero-knowledge', description: 'Client-held keys & non-custodial storage' },
    { kind: 'tag', name: 'no-ai', slug: 'no-ai', description: 'Mathematically immune to Copilot & AI scanning' },
    { kind: 'tag', name: 'm-and-a', slug: 'm-and-a', description: 'Confidential M&A deal rooms and diligence' },
    { kind: 'tag', name: 'law-firms', slug: 'law-firms', description: 'Attorney-client privilege & client matters' },
    { kind: 'tag', name: 'family-office', slug: 'family-office', description: 'Trusts, estate continuity & Shamir recovery' },
    { kind: 'tag', name: 'stealth-vanish', slug: 'stealth-vanish', description: '1-view self-destructing links & EXIF scrub' },
    { kind: 'tag', name: 'stealth-writer', slug: 'stealth-writer', description: 'Encrypted contract & memo drafting' },
    { kind: 'tag', name: 'stealth-sign', slug: 'stealth-sign', description: '6-digit PIN signing & Bitcoin OpenTimestamps' },
    { kind: 'tag', name: 'stealth-sheet', slug: 'stealth-sheet', description: 'Local RAM spreadsheets & cap tables' },
    { kind: 'tag', name: 'stealth-pass', slug: 'stealth-pass', description: 'Argon2id credential & 2FA sharing' },
    { kind: 'tag', name: 'stealth-vault', slug: 'stealth-vault', description: 'Combined multi-region encrypted vault' },
    { kind: 'tag', name: 'stealth-canvas', slug: 'stealth-canvas', description: 'Encrypted Kanban & mindmap templates' },
    { kind: 'tag', name: 'comparisons', slug: 'comparisons', description: 'Competitor security & pricing audits' },
    { kind: 'tag', name: 'templates', slug: 'templates', description: 'Ready-to-clone enterprise deal boards' },
  ];

  for (const tax of defaultTaxonomies) {
    try {
      await db
        .prepare(`INSERT OR IGNORE INTO cms_taxonomies (id, kind, name, slug, description) VALUES (?, ?, ?, ?, ?)`)
        .bind(`tax_${tax.kind}_${tax.slug}`, tax.kind, tax.name, tax.slug, tax.description)
        .run();
    } catch {}
  }

  // 7. Seed Real Codebase Redirections (from next.config.ts & src/app/**/page.tsx)
  const realCodebaseRedirects = [
    { id: 'red_cfg_stealthshare', source: '/stealthshare', dest: '/stealthvanish', code: 301, group: 'Product Shortcuts', notes: 'next.config.ts permanent redirect -> StealthVanish' },
    { id: 'red_cfg_share', source: '/share', dest: '/stealthvanish', code: 301, group: 'Product Shortcuts', notes: 'next.config.ts permanent redirect -> StealthVanish' },
    { id: 'red_cfg_prod_share', source: '/products/share', dest: '/stealthvanish', code: 301, group: 'Product Shortcuts', notes: 'next.config.ts permanent redirect -> StealthVanish' },
    { id: 'red_app_secret', source: '/secret', dest: '/stealthvanish', code: 307, group: 'Legacy App Shortcuts', notes: 'src/app/secret/page.tsx route redirect' },
    { id: 'red_app_notes', source: '/notes', dest: '/stealthnotes', code: 307, group: 'Legacy App Shortcuts', notes: 'src/app/notes/page.tsx route redirect' },
    { id: 'red_app_calendar', source: '/calendar', dest: '/stealthcalendar', code: 307, group: 'Legacy App Shortcuts', notes: 'src/app/calendar/page.tsx route redirect' },
    { id: 'red_app_pass', source: '/pass', dest: '/stealthpass', code: 307, group: 'Legacy App Shortcuts', notes: 'src/app/pass/page.tsx route redirect' },
    { id: 'red_app_tasks', source: '/tasks', dest: '/stealthtasks', code: 307, group: 'Legacy App Shortcuts', notes: 'src/app/tasks/page.tsx route redirect' },
    { id: 'red_app_sign', source: '/sign', dest: '/stealthsign', code: 307, group: 'Legacy App Shortcuts', notes: 'src/app/sign/page.tsx route redirect' },
    { id: 'red_app_signup', source: '/signup', dest: '/login', code: 307, group: 'Auth & Onboarding', notes: 'src/app/signup/page.tsx unified auth flow redirect' },
  ];

  const redSyncFlag: any = await db
    .prepare(`SELECT value FROM cms_settings WHERE key = 'cms_redirects_real_sync_v11' LIMIT 1`)
    .first()
    .catch(() => null);

  if (!redSyncFlag) {
    try {
      await db.prepare(`DELETE FROM cms_redirects WHERE id IN ('red_1', 'red_2')`).run();
      await db.prepare(`DELETE FROM cms_404_logs WHERE id IN ('e404_1', 'e404_2')`).run();
      await db.prepare(`DELETE FROM cms_widgets WHERE zone IN ('blog-sidebar', 'not-found-page')`).run();
    } catch {}
    for (const r of realCodebaseRedirects) {
      try {
        await db
          .prepare(
            `INSERT OR IGNORE INTO cms_redirects (id, source_path, destination_path, status_code, rule_group, is_active, notes)
             VALUES (?, ?, ?, ?, ?, 1, ?)`
          )
          .bind(r.id, r.source, r.dest, r.code, r.group, r.notes)
          .run();
      } catch {}
    }
    try {
      await db
        .prepare(`INSERT OR REPLACE INTO cms_settings (key, value) VALUES ('cms_redirects_real_sync_v11', 'done')`)
        .run();
    } catch {}
  } else {
    const redCount: any = await db.prepare(`SELECT COUNT(*) as cnt FROM cms_redirects`).first().catch(() => ({ cnt: 0 }));
    if (Number(redCount?.cnt || 0) === 0) {
      for (const r of realCodebaseRedirects) {
        try {
          await db
            .prepare(
              `INSERT OR IGNORE INTO cms_redirects (id, source_path, destination_path, status_code, rule_group, is_active, notes)
               VALUES (?, ?, ?, ?, ?, 1, ?)`
            )
            .bind(r.id, r.source, r.dest, r.code, r.group, r.notes)
            .run();
        } catch {}
      }
    }
  }

  const localCleanFlag: any = await db
    .prepare(`SELECT value FROM cms_settings WHERE key = 'cms_local_clean_v12' LIMIT 1`)
    .first()
    .catch(() => null);
  if (!localCleanFlag) {
    try {
      await db
        .prepare(
          `DELETE FROM cms_redirects WHERE source_path IN ('/test-old-link', '/old-pricing', '/docs')`
        )
        .run();
      await db
        .prepare(
          `DELETE FROM cms_404_logs WHERE path IN ('/nonexistent-404-probe', '/checkout', '/legacy-vault-v1', '/whitepaper-2024.pdf', '/nonexistent-audit-path-check')`
        )
        .run();
      await db
        .prepare(`INSERT OR REPLACE INTO cms_settings (key, value) VALUES ('cms_local_clean_v12', 'done')`)
        .run();
    } catch {}
  }

  // 8. Seed Default SEO / AEO / GEO Config (Strictly StealthRelay.com & Secrooq Ltd. Facts — Zero Localhost)
  const defaultSchema = JSON.stringify(
    [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'StealthRelay (Secrooq Ltd.)',
        url: 'https://stealthrelay.com',
        logo: 'https://stealthrelay.com/logo.png',
        email: 'security@stealthrelay.com',
        address: '128 City Road, London, UK',
      },
      {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: 'StealthRelay',
        operatingSystem: 'Web, Windows, macOS, Linux',
        applicationCategory: 'SecurityApplication',
        description:
          'Confidential Zero Trace Workspace — No AI. No Trace. No One Can Open It. Client-side encrypted workspace powered by WebCrypto AES-256-GCM and ML-KEM-768.',
        offers: {
          '@type': 'Offer',
          price: '0.00',
          priceCurrency: 'USD',
        },
      },
    ],
    null,
    2
  );

  const defaultAiCrawlers = JSON.stringify({
    GPTBot: true,
    'ChatGPT-User': true,
    'OAI-SearchBot': true,
    ClaudeBot: true,
    'Anthropic-AI': true,
    PerplexityBot: true,
    'Google-Extended': true,
    CCBot: false,
    Bytespider: false,
  });

  const defaultRobotsTxt = [
    'User-agent: *',
    'Allow: /',
    'Allow: /blog',
    'Allow: /products',
    'Allow: /pricing',
    'Allow: /docs',
    'Disallow: /app',
    'Disallow: /workspace',
    'Disallow: /dashboard',
    'Disallow: /overview',
    'Disallow: /admin',
    'Disallow: /stealthadmin',
    'Disallow: /api',
    '',
    'Sitemap: https://stealthrelay.com/sitemap.xml',
  ].join('\n');

  const realOrgSchemaObj = {
    name: 'StealthRelay (Secrooq Ltd.)',
    logo: 'https://stealthrelay.com/logo.png',
    url: 'https://stealthrelay.com',
    email: 'security@stealthrelay.com',
    github: 'https://github.com/secrooq/StealthRelay',
    linkedin: '',
    x: '',
    instagram: '',
    founderName: '',
    foundingDate: '',
  };

  const realProductSchemaObj = {
    brand: 'StealthRelay',
    price: '0.00',
    priceCurrency: 'USD',
    includeRating: false,
    ratingValue: '',
    reviewCount: '',
  };

  const defaultSeoConfig: Record<string, string> = {
    meta_title: 'StealthRelay — Confidential Zero Trace Workspace',
    meta_description:
      'No AI. No Trace. No One Can Open It. Client-side encrypted workspace uniting Stealth Vault, Vanish, Relay, Pass, Writer, Sheet, Notes, Canvas, Tasks, Calendar, Contacts, Bookings, Meeting, Chat, CRM, and Sign.',
    meta_tags: 'zero trace workspace, zero-knowledge encryption, client-side encrypted suite, ml-kem-768, aes-256-gcm, stealthrelay, secrooq',
    focus_keyword: 'zero trace workspace',
    default_title_template: '{Page Title} — StealthRelay',
    default_desc_template: 'StealthRelay — No AI. No Trace. No One Can Open It. {Page Summary}',
    og_site_name: 'StealthRelay',
    og_locale: 'en_US',
    site_language: 'English',
    og_title: 'StealthRelay — Confidential Zero Trace Workspace',
    og_description:
      'No AI. No Trace. No One Can Open It. Client-side encrypted workspace for confidential files, documents, meetings, and signatures.',
    og_image: '/og-image.png',
    og_type: 'website',
    twitter_card: 'summary_large_image',
    twitter_handle: '',
    twitter_image: '/twitter-card.png',
    geo_region: 'GB',
    geo_placename: 'London, UK',
    geo_position: '51.5269;-0.0897',
    robots_txt: defaultRobotsTxt,
    llms_txt: generateDefaultLlmsTxt({ ...defaultSettings, site_url: 'https://stealthrelay.com' }),
    ai_crawlers_json: defaultAiCrawlers,
    ai_block_private: 'true',
    ai_txt: generateDefaultAiTxt('https://stealthrelay.com', { ai_crawlers_json: defaultAiCrawlers }),
    sitemap_enabled: 'true',
    sitemap_include_json: JSON.stringify({
      home: true,
      products: true,
      pricing: true,
      blog: true,
      docs: true,
      legal: true,
      solutions: true,
    }),
    sitemap_priorities_json: JSON.stringify({
      home: '1.0',
      products: '0.9',
      blog: '0.7',
      docs: '0.6',
      legal: '0.5',
    }),
    sitemap_freqs_json: JSON.stringify({
      home: 'weekly',
      products: 'weekly',
      blog: 'daily',
      docs: 'weekly',
    }),
    sitemap_last_generated: new Date().toISOString(),
    schema_json: defaultSchema,
    schema_org_json: JSON.stringify(realOrgSchemaObj),
    schema_website_searchbox: 'true',
    schema_breadcrumb_enabled: 'true',
    schema_webpage_enabled: 'true',
    schema_article_json: JSON.stringify({
      authorName: 'StealthRelay Security Engineering',
      publisherName: 'StealthRelay (Secrooq Ltd.)',
      autoDates: true,
    }),
    schema_product_json: JSON.stringify(realProductSchemaObj),
    brand_entity_summary:
      'StealthRelay (operated by Secrooq Ltd., 128 City Road, London, UK) is a Confidential Zero Trace Workspace uniting 16 client-side encrypted workspace applications with AES-256-GCM and NIST ML-KEM-768 encryption and zero outside AI access.',
    geo_facts_library_json: JSON.stringify([
      {
        fact: 'Decryption keys stay exclusively in local browser RAM using WebCrypto AES-256-GCM before any ciphertext leaves the device.',
        sourceLabel: 'W3C WebCryptography API Specification',
        sourceUrl: 'https://www.w3.org/TR/WebCryptoAPI/',
      },
      {
        fact: 'Hybrid post-quantum key encapsulation uses NIST FIPS 203 ML-KEM-768 alongside symmetric workspace encryption.',
        sourceLabel: 'NIST FIPS 203 Standard',
        sourceUrl: 'https://csrc.nist.gov/pubs/fips/203/final',
      },
      {
        fact: 'StealthRelay enforces zero external AI scanning or third-party model training across private workspace storage.',
        sourceLabel: 'ICO UK GDPR Encryption Guidance',
        sourceUrl: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/',
      },
    ]),
    geo_citations_library_json: JSON.stringify([
      { title: 'NIST FIPS 203 (ML-KEM)', url: 'https://csrc.nist.gov/pubs/fips/203/final', authority: 'NIST' },
      { title: 'W3C WebAuthn Level 2', url: 'https://www.w3.org/TR/webauthn-2/', authority: 'W3C' },
      { title: 'UK GDPR Encryption Guidance', url: 'https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/', authority: 'ICO' },
    ]),
    gsc_verification: '',
    bing_verification: '',
    ga4_id: '',
  };

  for (const [k, v] of Object.entries(defaultSeoConfig)) {
    try {
      await db
        .prepare(`INSERT OR IGNORE INTO cms_seo_config (key, value) VALUES (?, ?)`)
        .bind(k, v)
        .run();
    } catch {}
  }

  // One-time refresh of legacy/demo & localhost SEO config entries to https://stealthrelay.com
  const seoRealSyncFlag: any = await db
    .prepare(`SELECT value FROM cms_settings WHERE key = 'cms_seo_real_local_v14' LIMIT 1`)
    .first()
    .catch(() => null);
  if (!seoRealSyncFlag) {
    const keysToRefresh = [
      'meta_title',
      'meta_description',
      'meta_tags',
      'focus_keyword',
      'og_title',
      'og_description',
      'twitter_handle',
      'geo_region',
      'geo_placename',
      'geo_position',
      'robots_txt',
      'llms_txt',
      'ai_txt',
      'schema_json',
      'schema_org_json',
      'schema_article_json',
      'schema_product_json',
      'brand_entity_summary',
    ];
    for (const k of keysToRefresh) {
      try {
        await db
          .prepare(
            `INSERT INTO cms_seo_config (key, value, updated_at)
             VALUES (?, ?, CURRENT_TIMESTAMP)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP`
          )
          .bind(k, defaultSeoConfig[k])
          .run();
      } catch {}
    }
    try {
      await db
        .prepare(`INSERT OR REPLACE INTO cms_settings (key, value) VALUES ('cms_seo_real_local_v14', 'done')`)
        .run();
    } catch {}
  }

  // 9. Seed Previously Added Frontend Analytics, Consent & Cloudflare Snippets
  const defaultSnippets = [
    {
      id: 'snip_ga4_consent',
      name: 'Google Consent Mode v2 (Default State)',
      category: 'analytics',
      placement: 'head',
      scope: 'frontend',
      description: 'GDPR Consent Mode v2 initialization synced with stealth_cookie_consent_v2 localStorage choices.',
      code: `<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  try {
    var saved = localStorage.getItem('stealth_cookie_consent_v2');
    if (saved) {
      var c = JSON.parse(saved);
      gtag('consent', 'default', {
        'ad_storage': c.marketing ? 'granted' : 'denied',
        'analytics_storage': c.analytics ? 'granted' : 'denied',
        'ad_user_data': c.marketing ? 'granted' : 'denied',
        'ad_personalization': c.marketing ? 'granted' : 'denied',
        'wait_for_update': 500
      });
    } else {
      gtag('consent', 'default', {
        'ad_storage': 'denied',
        'analytics_storage': 'denied',
        'ad_user_data': 'denied',
        'ad_personalization': 'denied',
        'wait_for_update': 500
      });
    }
  } catch (e) {
    gtag('consent', 'default', {
      'ad_storage': 'denied',
      'analytics_storage': 'denied',
      'ad_user_data': 'denied',
      'ad_personalization': 'denied',
      'wait_for_update': 500
    });
  }
</script>`,
    },
    {
      id: 'snip_ga4_gtag',
      name: 'Google Analytics 4 (G-8PT5QGML6P)',
      category: 'analytics',
      placement: 'footer',
      scope: 'frontend',
      description: 'Previously configured Google Analytics gtag.js property (G-8PT5QGML6P) for frontend traffic.',
      code: `<script async src="https://www.googletagmanager.com/gtag/js?id=G-8PT5QGML6P"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-8PT5QGML6P');
</script>`,
    },
    {
      id: 'snip_ms_clarity',
      name: 'Microsoft Clarity (uq1i2ahhkx)',
      category: 'analytics',
      placement: 'footer',
      scope: 'frontend',
      description: 'Previously configured Microsoft Clarity telemetry tag (uq1i2ahhkx) for frontend usability analytics.',
      code: `<script type="text/javascript">
  (function(c,l,a,r,i,t,y){
      c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
      t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
      y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
  })(window, document, "clarity", "script", "uq1i2ahhkx");
</script>`,
    },
    {
      id: 'snip_cloudflare_turnstile',
      name: 'Cloudflare Turnstile Script API',
      category: 'verification',
      placement: 'head',
      scope: 'all',
      description: 'Cloudflare Turnstile anti-spam and human verification widget script (explicit render).',
      code: `<script async defer src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"></script>`,
    },
  ];

  for (const s of defaultSnippets) {
    try {
      await db
        .prepare(
          `INSERT OR IGNORE INTO cms_snippets (id, name, category, placement, scope, code, description, enabled, is_system)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1)`
        )
        .bind(s.id, s.name, s.category, s.placement, s.scope, s.code, s.description)
        .run();
    } catch {}
  }

  // Import any previously configured system_config scripts seamlessly on first load
  try {
    const legacyRows = await db
      .prepare(
        `SELECT key, value FROM system_config WHERE key IN ('google_ads_script', 'facebook_pixel_script', 'custom_head_scripts', 'custom_body_scripts')`
      )
      .all();
    const legacyMeta: Record<string, { id: string; name: string; category: string; placement: string; description: string }> = {
      google_ads_script: {
        id: 'snip_legacy_google_ads',
        name: 'Legacy Google Ads / Analytics Tag',
        category: 'ads',
        placement: 'head',
        description: 'Imported from previous Admin system_config (google_ads_script).',
      },
      facebook_pixel_script: {
        id: 'snip_legacy_fb_pixel',
        name: 'Legacy Meta / Facebook Pixel',
        category: 'ads',
        placement: 'head',
        description: 'Imported from previous Admin system_config (facebook_pixel_script).',
      },
      custom_head_scripts: {
        id: 'snip_legacy_custom_head',
        name: 'Legacy Header (<head>) Scripts',
        category: 'custom',
        placement: 'head',
        description: 'Imported from previous Admin system_config (custom_head_scripts).',
      },
      custom_body_scripts: {
        id: 'snip_legacy_custom_body',
        name: 'Legacy Body (<body>) Scripts',
        category: 'custom',
        placement: 'body_start',
        description: 'Imported from previous Admin system_config (custom_body_scripts).',
      },
    };
    for (const row of (legacyRows?.results || []) as any[]) {
      const code = String(row.value || '').trim();
      const meta = legacyMeta[String(row.key)];
      if (code && meta) {
        await db
          .prepare(
            `INSERT OR IGNORE INTO cms_snippets (id, name, category, placement, scope, code, description, enabled, is_system)
             VALUES (?, ?, ?, ?, 'frontend', ?, ?, 1, 0)`
          )
          .bind(meta.id, meta.name, meta.category, meta.placement, code, meta.description)
          .run();
      }
    }
  } catch {}

  try {
    await db
      .prepare(`INSERT OR REPLACE INTO cms_settings (key, value) VALUES ('cms_snippets_v15_seeded', '1')`)
      .run();
  } catch {}
  _cmsSeededDbs.add(db);
}

export async function getCmsSnippets(db: any): Promise<CmsSnippetRow[]> {
  if (!db) return [];
  await ensureCmsSchema(db);
  await seedCmsDefaults(db);
  const res = await db
    .prepare(`SELECT * FROM cms_snippets ORDER BY is_system DESC, created_at ASC`)
    .all();
  return (res?.results || []) as CmsSnippetRow[];
}

export async function scanPublicMedia(db: any) {
  if (!db) return;
  await ensureCmsSchema(db);

  const fs = getNodeMod('node:fs') || getNodeMod('fs');
  const path = getNodeMod('node:path') || getNodeMod('path');
  const cwd = getSafeCwd();
  if (!fs || !path || !cwd) return;

  const allowedExt = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico']);
  const publicDir = path.join(cwd, 'public');
  if (!fs.existsSync(publicDir)) return;

  const mimeMap: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
  };

  const walk = async (dir: string, relBase: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (entry.name === 'downloads' || entry.name === 'uploads') continue;
        await walk(fullPath, relPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (!allowedExt.has(ext)) continue;
        const stat = fs.statSync(fullPath);
        const url = `/${relPath}`;
        const folder = relBase || 'root';
        const isUploaded = folder.startsWith('uploads') ? 1 : 0;
        const defaultAlt = entry.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
        const mediaId = `med_${Buffer.from(url).toString('hex').slice(0, 20)}`;
        try {
          await db
            .prepare(
              `INSERT INTO cms_media (id, filename, url, mime_type, size_bytes, alt_text, folder, is_uploaded)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(id) DO UPDATE SET
                 size_bytes = excluded.size_bytes,
                 mime_type = excluded.mime_type`
            )
            .bind(
              mediaId,
              entry.name,
              url,
              mimeMap[ext] || 'image/png',
              stat.size,
              defaultAlt,
              folder,
              isUploaded
            )
            .run();
        } catch {}
      }
    }
  };

  try {
    await walk(publicDir, '');
  } catch {}
}

export async function getCmsSettings(db: any): Promise<Record<string, string>> {
  if (!db) {
    return {
      site_title: 'StealthRelay',
      tagline: 'Confidential Zero Trace Workspace',
      site_url: 'https://stealthrelay.com',
      posts_per_page: '12',
      date_format: 'MMM DD, YYYY',
      timezone: 'UTC',
      logo_url: '/logo.png',
      favicon_url: '/favicon.ico',
      social_avatar_url: '/social-avatar.png',
      twitter_image_url: '/twitter-card.png',
      linkedin_banner_url: '/banner-linkedin.png',
      x_banner_url: '/banner-x.png',
      homepage_display: 'landing',
      site_status: 'live',
    };
  }
  await ensureCmsSchema(db);
  await seedCmsDefaults(db);
  const res = await db.prepare(`SELECT key, value FROM cms_settings`).all();
  const map: Record<string, string> = {};
  for (const row of (res?.results || []) as any[]) {
    map[String(row.key)] = String(row.value);
  }
  return map;
}

export async function getCmsSeoConfig(db: any): Promise<Record<string, string>> {
  if (!db) return {};
  await ensureCmsSchema(db);
  await seedCmsDefaults(db);
  const res = await db.prepare(`SELECT key, value FROM cms_seo_config`).all();
  const map: Record<string, string> = {};
  for (const row of (res?.results || []) as any[]) {
    map[String(row.key)] = String(row.value);
  }
  return map;
}

export async function computeSeoAeoGeoAnalysis(db: any) {
  await ensureCmsSchema(db);
  await seedCmsDefaults(db);

  const settings = await getCmsSettings(db);
  const seoConfig = await getCmsSeoConfig(db);

  const pagesRes = await db.prepare(`SELECT * FROM cms_pages WHERE status != 'trash' ORDER BY is_core DESC, updated_at DESC`).all();
  const postsRes = await db.prepare(`SELECT * FROM cms_posts WHERE status != 'trash' ORDER BY published_at DESC`).all();
  const redRes = await db.prepare(`SELECT * FROM cms_redirects WHERE is_active = 1`).all();
  const e404Res = await db.prepare(`SELECT * FROM cms_404_logs WHERE resolved = 0`).all();
  const mediaRes = await db.prepare(`SELECT * FROM cms_media`).all();

  const pages = (pagesRes?.results || []) as CmsPageRow[];
  const posts = (postsRes?.results || []) as CmsPostRow[];
  const activeRedirects = (redRes?.results || []) as CmsRedirectRow[];
  const open404s = (e404Res?.results || []) as Cms404Row[];
  const media = (mediaRes?.results || []) as CmsMediaRow[];

  const pagesToFix: PageToFixItem[] = [];

  for (const p of pages) {
    const scoreRes = computeContentScores(p, 'page');
    const issues = scoreRes.blockers.length > 0 ? scoreRes.blockers : [];
    if (scoreRes.seoScore < 70 || scoreRes.aeoScore < 70 || scoreRes.geoScore < 70 || issues.length > 0) {
      pagesToFix.push({
        id: p.id,
        type: 'page',
        title: p.title,
        path: p.route_path,
        status: p.status,
        seoScore: scoreRes.seoScore,
        aeoScore: scoreRes.aeoScore,
        geoScore: scoreRes.geoScore,
        issues: issues.length > 0 ? issues : ['One or more SEO/AEO/GEO checks below 70/100'],
        severity:
          scoreRes.seoScore < 50 || scoreRes.aeoScore < 50 || scoreRes.geoScore < 50
            ? 'high'
            : issues.length >= 2
            ? 'medium'
            : 'low',
      });
    }
  }

  for (const post of posts) {
    const scoreRes = computeContentScores(post, 'post');
    const issues = scoreRes.blockers.length > 0 ? scoreRes.blockers : [];
    if (scoreRes.seoScore < 70 || scoreRes.aeoScore < 70 || scoreRes.geoScore < 70 || issues.length > 0) {
      pagesToFix.push({
        id: post.id,
        type: 'post',
        title: post.title,
        path: `/blog/${post.slug}`,
        status: post.status,
        seoScore: scoreRes.seoScore,
        aeoScore: scoreRes.aeoScore,
        geoScore: scoreRes.geoScore,
        issues: issues.length > 0 ? issues : ['One or more SEO/AEO/GEO checks below 70/100'],
        severity:
          scoreRes.seoScore < 50 || scoreRes.aeoScore < 50 || scoreRes.geoScore < 50
            ? 'high'
            : issues.length >= 2
            ? 'medium'
            : 'low',
      });
    }
  }

  // Compute SEO score (0-100)
  let seoScore = 100;
  if (!seoConfig.meta_title || seoConfig.meta_title.length < 30) seoScore -= 12;
  if (!seoConfig.meta_description || seoConfig.meta_description.length < 70) seoScore -= 12;
  if (!seoConfig.og_image) seoScore -= 8;
  if (settings.site_status !== 'live') seoScore -= 25;
  if (seoConfig.sitemap_enabled !== 'true') seoScore -= 10;
  seoScore -= Math.min(25, pagesToFix.length * 4);
  seoScore -= Math.min(10, open404s.length * 3);
  seoScore = Math.max(15, Math.min(100, seoScore));

  // Compute AEO (Answer Engine Optimization) score (0-100)
  let aeoScore = 60;
  let parsedSchemas: any[] = [];
  try {
    parsedSchemas = JSON.parse(seoConfig.schema_json || '[]');
    if (!Array.isArray(parsedSchemas)) parsedSchemas = [parsedSchemas];
  } catch {}
  if (parsedSchemas.length >= 2) aeoScore += 22;
  else if (parsedSchemas.length === 1) aeoScore += 12;
  if ((seoConfig.llms_txt || '').length > 250) aeoScore += 18;
  aeoScore = Math.max(10, Math.min(100, aeoScore));

  // Compute GEO (Generative Engine Optimization) score (0-100)
  let geoScore = 50;
  let crawlers: Record<string, boolean> = {};
  try {
    crawlers = JSON.parse(seoConfig.ai_crawlers_json || '{}');
  } catch {}
  const allowedAiCount = AI_CRAWLER_BOTS.filter((b) => crawlers[b] === true).length;
  geoScore += Math.min(28, allowedAiCount * 4);
  if ((seoConfig.llms_txt || '').includes('## Encrypted Product Suite')) geoScore += 12;
  if (seoConfig.geo_region && seoConfig.geo_position) geoScore += 10;
  if (settings.site_status !== 'live') geoScore -= 20;
  geoScore = Math.max(10, Math.min(100, geoScore));

  const overallScore = Math.round((seoScore + aeoScore + geoScore) / 3);
  const mediaWithAlt = media.filter((m) => (m.alt_text || '').trim().length > 0).length;

  const missingMetaTitleCount =
    pages.filter((p) => !(p.meta_title || '').trim()).length +
    posts.filter((p) => !(p.meta_title || '').trim()).length;
  const missingOgImageCount =
    pages.filter((p) => !(p.og_image || '').trim()).length +
    posts.filter((p) => !(p.featured_image || p.og_image || '').trim()).length;
  const missingFaqCount = pages.filter((p) => {
    try {
      const faqs = JSON.parse(p.aeo_faqs_json || '[]');
      return !Array.isArray(faqs) || faqs.length < 5;
    } catch {
      return true;
    }
  }).length;
  const lowGeoCount = pagesToFix.filter((i) => (i.geoScore ?? 100) < 70).length;

  const crawlerRes = await db
    .prepare(`SELECT id, bot_name, path, user_agent, created_at FROM cms_ai_crawler_logs ORDER BY created_at DESC LIMIT 30`)
    .all()
    .catch(() => ({ results: [] }));

  return {
    scores: {
      seo: seoScore,
      aeo: aeoScore,
      geo: geoScore,
      overall: overallScore,
    },
    pagesToFix,
    aiCrawlerLogs: crawlerRes?.results || [],
    analyticsSummary: {
      totalPages: pages.length,
      publishedPages: pages.filter((p) => p.status === 'published').length,
      totalPosts: posts.length,
      publishedPosts: posts.filter((p) => p.status === 'published').length,
      activeRedirects: activeRedirects.length,
      totalRedirectHits: activeRedirects.reduce((acc, r) => acc + Number(r.hits || 0), 0),
      open404Count: open404s.length,
      total404Hits: open404s.reduce((acc, e) => acc + Number(e.hits || 0), 0),
      allowedAiCrawlers: allowedAiCount,
      totalAiCrawlers: AI_CRAWLER_BOTS.length,
      mediaTotal: media.length,
      mediaAltCoveragePct: media.length > 0 ? Math.round((mediaWithAlt / media.length) * 100) : 100,
      schemaCount: parsedSchemas.length,
      siteStatus: settings.site_status || 'live',
      missingMetaTitleCount,
      missingOgImageCount,
      missingFaqCount,
      lowGeoCount,
      sitemapLastGenerated: seoConfig.sitemap_last_generated || new Date().toISOString(),
    },
  };
}

export async function getHomePageCmsRow(db: any) {
  if (_homePageCache && _homePageCache.db === db && _homePageCache.expiresAt > Date.now()) {
    return _homePageCache.data;
  }
  await ensureCmsSchema(db);
  await seedCmsDefaults(db);

  const row = await db
    .prepare(
      `SELECT id, title, h1_title, slug, route_path, status, meta_title, meta_description,
              focus_keyword, secondary_keywords, canonical_url, noindex, og_title, og_description,
              og_image, aeo_faqs_json, sections_json
       FROM cms_pages
       WHERE route_path = '/' OR slug = 'home'
       LIMIT 1`
    )
    .first()
    .catch(() => null);

  _homePageCache = { db, data: row || null, expiresAt: Date.now() + 60_000 };
  return row || null;
}

export async function getCmsPublicBundle(db: any) {
  if (_cmsPublicBundleCache && _cmsPublicBundleCache.db === db && _cmsPublicBundleCache.expiresAt > Date.now()) {
    return _cmsPublicBundleCache.data;
  }

  await ensureCmsSchema(db);
  await seedCmsDefaults(db);

  const [settings, seoConfig, menusRes, widgetsRes, taxRes, pagesRes, snippetsRes] = await Promise.all([
    getCmsSettings(db),
    getCmsSeoConfig(db),
    db.prepare(`SELECT id, name, location, items_json FROM cms_menus`).all(),
    db.prepare(`SELECT id, zone, title, config_json, enabled FROM cms_widgets`).all(),
    db.prepare(`SELECT id, kind, name, slug, description, created_at FROM cms_taxonomies ORDER BY kind ASC, name ASC`).all(),
    db
      .prepare(
        `SELECT id, title, h1_title, slug, route_path, status, hero_subtitle, excerpt,
                content_modified, visibility, expires_at, meta_title, meta_description,
                focus_keyword, secondary_keywords, canonical_url, noindex,
                og_title, og_description, og_image, updated_at, published_at, is_core
         FROM cms_pages`
      )
      .all()
      .catch(() => ({ results: [] })),
    db
      .prepare(`SELECT id, name, category, placement, scope, code FROM cms_snippets WHERE enabled = 1 ORDER BY is_system DESC, created_at ASC`)
      .all()
      .catch(() => ({ results: [] })),
  ]);

  const menus: Record<string, { id: string; name: string; location: string; items: CmsMenuItem[] }> = {};
  for (const row of (menusRes?.results || []) as any[]) {
    let items: CmsMenuItem[] = [];
    try {
      items = JSON.parse(row.items_json || '[]');
    } catch {}
    menus[String(row.location)] = {
      id: String(row.id),
      name: String(row.name),
      location: String(row.location),
      items,
    };
  }

  const widgets: Record<string, { id: string; zone: string; title: string; config: any; enabled: boolean }> = {};
  for (const row of (widgetsRes?.results || []) as any[]) {
    let config: any = {};
    try {
      config = JSON.parse(row.config_json || '{}');
    } catch {}
    widgets[String(row.zone)] = {
      id: String(row.id),
      zone: String(row.zone),
      title: String(row.title),
      config,
      enabled: Number(row.enabled) === 1,
    };
  }

  const taxonomies: CmsTaxonomyRow[] = ((taxRes?.results || []) as any[]).map((t) => ({
    id: String(t.id),
    kind: t.kind === 'tag' ? 'tag' : 'category',
    name: String(t.name || ''),
    slug: String(t.slug || ''),
    description: String(t.description || ''),
    created_at: String(t.created_at || ''),
  }));

  const pagesByRoute: Record<string, any> = {};
  for (const p of (pagesRes?.results || []) as any[]) {
    const rp = String(p.route_path || `/pages/${p.slug}`).trim();
    if (rp) {
      pagesByRoute[rp] = p;
    }
  }

  const snippets = ((snippetsRes?.results || []) as any[]).map((s) => ({
    id: String(s.id),
    name: String(s.name || ''),
    category: String(s.category || 'analytics'),
    placement: String(s.placement || 'head'),
    scope: String(s.scope || 'frontend'),
    code: String(s.code || ''),
  }));

  const bundle = {
    settings,
    menus,
    widgets,
    taxonomies,
    pagesByRoute,
    snippets,
    seoSummary: {
      meta_title: seoConfig.meta_title,
      meta_description: seoConfig.meta_description,
      default_title_template: seoConfig.default_title_template || '{Page Title} — StealthRelay',
      default_desc_template:
        seoConfig.default_desc_template || 'StealthRelay — No AI. No Trace. No One Can Open It. {Page Summary}',
      og_image: seoConfig.og_image || settings.og_image || '/og-image.png',
      twitter_image_url: seoConfig.twitter_image || settings.twitter_image_url || '/twitter-card.png',
      sitemap_enabled: seoConfig.sitemap_enabled === 'true',
      site_title: settings.site_title || 'StealthRelay',
      ga4_id: seoConfig.ga4_id || 'G-8PT5QGML6P',
      google_ads_id: seoConfig.google_ads_id || '',
    },
  };

  _cmsPublicBundleCache = { db, data: bundle, expiresAt: Date.now() + 60_000 };
  return bundle;
}
