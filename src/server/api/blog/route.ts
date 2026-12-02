import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureCmsSchema, seedCmsDefaults, slugifyText } from '@/lib/cmsDb';
import { logger } from '@/lib/logger';


// GET - List published posts from cms_posts + legacy blog_posts (with optional ?category= and ?tag=)
export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    if (!db) {
      return NextResponse.json([]);
    }

    await ensureCmsSchema(db);
    await seedCmsDefaults(db);

    const categoryFilter = req.nextUrl.searchParams.get('category')?.trim().toLowerCase() || '';
    const tagFilter = req.nextUrl.searchParams.get('tag')?.trim().toLowerCase() || '';

    const cmsRes = await db
      .prepare(
        `SELECT id, title, slug, excerpt, content, author_name, featured_image, category, tags, published_at
         FROM cms_posts
         WHERE status = 'published'
         ORDER BY published_at DESC`
      )
      .all()
      .catch(() => ({ results: [] }));

    let legacyRows: any[] = [];
    try {
      const res = await db
        .prepare(
          'SELECT id, title, slug, excerpt, author_name, published_at FROM blog_posts WHERE is_published = 1 ORDER BY published_at DESC'
        )
        .all();
      legacyRows = res.results || [];
    } catch {}

    const seenSlugs = new Set<string>();
    const combined: any[] = [];

    for (const row of (cmsRes?.results || []) as any[]) {
      let parsedTags: string[] = [];
      try {
        parsedTags = JSON.parse(row.tags || '[]');
      } catch {}
      seenSlugs.add(row.slug);
      combined.push({
        id: row.id,
        title: row.title,
        slug: row.slug,
        excerpt: row.excerpt,
        author_name: row.author_name || 'Super Admin',
        featured_image: row.featured_image || '',
        category: row.category || 'Security',
        tags: parsedTags,
        published_at: row.published_at,
      });
    }

    for (const row of legacyRows) {
      if (seenSlugs.has(row.slug)) continue;
      combined.push({
        ...row,
        category: 'Security',
        tags: [],
        featured_image: '',
      });
    }

    const filtered = combined.filter((p) => {
      if (categoryFilter && String(p.category || '').toLowerCase() !== categoryFilter) {
        return false;
      }
      if (tagFilter) {
        const tagList = Array.isArray(p.tags) ? p.tags.map((t: string) => t.toLowerCase()) : [];
        if (!tagList.includes(tagFilter)) return false;
      }
      return true;
    });

    return NextResponse.json(filtered);
  } catch (error: any) {
    logger.error('Blog fetch failure:', error);
    return NextResponse.json([]);
  }
}

// POST - Admin Post Ingestion
export async function POST(req: NextRequest) {
  try {
    const adminToken = (process.env.BLOG_ADMIN_TOKEN || '').trim();
    const provided = (req.headers.get('x-blog-admin-token') || '').trim();
    if (!adminToken || provided !== adminToken) {
      return NextResponse.json({ error: 'Unauthorized: BLOG_ADMIN_TOKEN required in self-hosted mode.' }, { status: 403 });
    }

    const { title, content, excerpt, author_name, category = 'Security', tags = [], featured_image = '', status = 'published' } = await req.json();
    if (!title || !content) {
      return NextResponse.json({ error: 'Title and content mandatory.' }, { status: 400 });
    }

    const slug = `${slugifyText(title)}-${Math.floor(Math.random() * 1000)}`;
    const id = `post_${Date.now().toString(36)}`;
    const db = getDb();
    if (!db) {
      return NextResponse.json({ error: 'Database unavailable' }, { status: 503 });
    }
    await ensureCmsSchema(db);

    await db
      .prepare(
        `INSERT INTO cms_posts (id, title, slug, status, excerpt, content, author_name, featured_image, category, tags, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`
      )
      .bind(
        id,
        title,
        slug,
        status,
        excerpt || '',
        content,
        author_name || 'Super Admin',
        featured_image || '',
        category,
        JSON.stringify(Array.isArray(tags) ? tags : [])
      )
      .run();

    return NextResponse.json({ success: true, slug, id });
  } catch (error: any) {
    return NextResponse.json({ error: 'Insertion failed: ' + error.message }, { status: 500 });
  }
}
