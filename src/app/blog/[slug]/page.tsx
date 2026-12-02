import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, CheckCircle2, HelpCircle } from 'lucide-react';
import { getDb } from '@/lib/db';
import { ensureCmsSchema, seedCmsDefaults, slugifyText, DEFAULT_BLOG_SIDEBAR_CONFIG, type CmsBlogSidebarConfig } from '@/lib/cmsDb';
import { BLOGS_12_TRUST_GEO } from '@/data/blogs12';
import BlogSidebarWidgets, { type SidebarTaxonomyCount, type SidebarRecentPost } from '@/components/BlogSidebarWidgets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ParsedSection {
  id: string;
  heading: string;
  blocks: string[];
}

interface FaqEntry {
  question: string;
  answer: string;
}

async function fetchBlogPostBySlug(slug: string) {
  try {
    const db = getDb();
    if (db) {
      await ensureCmsSchema(db);
      await seedCmsDefaults(db);
      const cmsPost = await db
        .prepare(
          `SELECT id, title, slug, excerpt, content, author_name, featured_image, category, tags, meta_title, meta_description, focus_keyword, published_at
           FROM cms_posts WHERE slug = ? AND status = 'published' LIMIT 1`
        )
        .bind(slug)
        .first();
      if (cmsPost) return cmsPost;
    }
  } catch (dbErr) {
    console.warn('[BLOG_DYNAMIC_RENDER] DB query fallback:', dbErr);
  }
  return BLOGS_12_TRUST_GEO.find((p) => p.slug === slug) || null;
}

async function fetchBlogSidebarData(): Promise<{
  widgetEnabled: boolean;
  sidebarConfig: CmsBlogSidebarConfig;
  categories: SidebarTaxonomyCount[];
  tags: SidebarTaxonomyCount[];
  recentPosts: SidebarRecentPost[];
}> {
  let widgetEnabled = true;
  let sidebarConfig: CmsBlogSidebarConfig = { ...DEFAULT_BLOG_SIDEBAR_CONFIG };
  let allPosts: any[] = BLOGS_12_TRUST_GEO;
  let dbTaxonomies: Array<{ kind: string; name: string; slug: string }> = [];

  try {
    const db = getDb();
    if (db) {
      await ensureCmsSchema(db);
      await seedCmsDefaults(db);

      const widRow: any = await db
        .prepare(`SELECT enabled, config_json FROM cms_widgets WHERE zone = 'blog_sidebar' LIMIT 1`)
        .first()
        .catch(() => null);
      if (widRow) {
        widgetEnabled = Number(widRow.enabled) === 1;
        try {
          sidebarConfig = { ...DEFAULT_BLOG_SIDEBAR_CONFIG, ...JSON.parse(widRow.config_json || '{}') };
        } catch {}
      }

      const postsRes = await db
        .prepare(
          `SELECT id, title, slug, category, tags, published_at
           FROM cms_posts WHERE status = 'published'
           ORDER BY published_at DESC`
        )
        .all()
        .catch(() => ({ results: [] }));
      if (Array.isArray(postsRes?.results) && postsRes.results.length > 0) {
        allPosts = postsRes.results;
      }

      const taxRes = await db
        .prepare(`SELECT kind, name, slug FROM cms_taxonomies ORDER BY kind ASC, name ASC`)
        .all()
        .catch(() => ({ results: [] }));
      if (Array.isArray(taxRes?.results)) {
        dbTaxonomies = taxRes.results;
      }
    }
  } catch {}

  const catCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();

  for (const t of dbTaxonomies) {
    if (t.kind === 'category' && t.name) catCounts.set(t.name, 0);
    if (t.kind === 'tag' && t.name) tagCounts.set(t.name, 0);
  }

  const recentPosts: SidebarRecentPost[] = [];
  for (const p of allPosts) {
    const catName = String(p.category || '').trim();
    if (catName) {
      catCounts.set(catName, (catCounts.get(catName) || 0) + 1);
    }
    let tagsList: string[] = [];
    try {
      tagsList = Array.isArray(p.tags) ? p.tags : JSON.parse(p.tags || '[]');
    } catch {}
    for (const tg of tagsList) {
      const cleanTag = String(tg || '').trim();
      if (cleanTag) tagCounts.set(cleanTag, (tagCounts.get(cleanTag) || 0) + 1);
    }
    recentPosts.push({
      id: String(p.id || p.slug),
      title: String(p.title || ''),
      slug: String(p.slug || ''),
      category: catName || 'Security',
      published_at: String(p.published_at || ''),
    });
  }

  const categories: SidebarTaxonomyCount[] = Array.from(catCounts.entries())
    .map(([name, count]) => ({ name, slug: slugifyText(name), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const tags: SidebarTaxonomyCount[] = Array.from(tagCounts.entries())
    .map(([name, count]) => ({ name, slug: slugifyText(name), count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return { widgetEnabled, sidebarConfig, categories, tags, recentPosts };
}

function estimateReadMinutes(text: string): number {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(4, Math.ceil(words / 210));
}

function renderInlineFormatted(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((token, idx) => {
    if (!token) return null;
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#111111]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#F3F1EC] border border-[#E5E2D9] font-mono text-[13px] text-[#111111]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = linkMatch[2].startsWith('/') || linkMatch[2].startsWith('https://') ? linkMatch[2] : '#';
      return (
        <Link key={idx} href={href} className="underline underline-offset-4 text-[#111111] font-medium hover:text-emerald-700">
          {linkMatch[1]}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function parseArticleSections(rawContent: string): {
  introBlocks: string[];
  sections: ParsedSection[];
  faqs: FaqEntry[];
} {
  const lines = String(rawContent || '').split('\n');
  const introBlocks: string[] = [];
  const sections: ParsedSection[] = [];
  let currentSection: ParsedSection | null = null;
  let buffer: string[] = [];

  const flushBuffer = () => {
    const chunk = buffer.join('\n').trim();
    buffer = [];
    if (!chunk) return;
    if (currentSection) {
      currentSection.blocks.push(chunk);
    } else {
      introBlocks.push(chunk);
    }
  };

  for (const line of lines) {
    if (line.startsWith('## ')) {
      flushBuffer();
      const heading = line.slice(3).trim();
      currentSection = {
        id: slugifyText(heading),
        heading,
        blocks: [],
      };
      sections.push(currentSection);
    } else if (line.trim() === '') {
      flushBuffer();
    } else {
      buffer.push(line);
    }
  }
  flushBuffer();

  const faqs: FaqEntry[] = [];
  const faqSection = sections.find((s) => s.heading.toLowerCase().includes('frequently asked'));
  if (faqSection) {
    for (let i = 0; i < faqSection.blocks.length; i++) {
      const blk = faqSection.blocks[i].trim();
      if (blk.startsWith('### ')) {
        const qLines = blk.split('\n');
        const question = qLines[0].slice(4).trim();
        let answer = qLines.slice(1).join(' ').trim();
        if (!answer && i + 1 < faqSection.blocks.length && !faqSection.blocks[i + 1].trim().startsWith('### ')) {
          answer = faqSection.blocks[i + 1].trim();
        }
        if (question && answer) {
          faqs.push({ question, answer });
        }
      }
    }
  }

  return { introBlocks, sections, faqs };
}

function renderMarkdownBlock(block: string, keyPrefix: string, isFaqSection: boolean) {
  const trimmed = block.trim();
  if (!trimmed) return null;

  // Definition Box or Quotable Callout (Blockquote)
  if (trimmed.startsWith('> ')) {
    const quoteText = trimmed
      .split('\n')
      .map((line) => line.replace(/^>\s?/, '').trim())
      .join(' ');
    const isDefinition = /^(\*\*)?definition/i.test(quoteText);
    if (isDefinition) {
      return (
        <div
          key={keyPrefix}
          className="my-5 rounded-2xl bg-[#F4F9F6] border border-emerald-200 border-l-4 border-l-emerald-700 p-5 space-y-1.5"
        >
          <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-800">
            Definition // GEO Citation Block
          </div>
          <p className="text-[15px] sm:text-[16px] text-[#111111] leading-[1.65] font-medium">
            {renderInlineFormatted(quoteText.replace(/^(\*\*Definition:\*\*|Definition:)\s*/i, ''))}
          </p>
        </div>
      );
    }
    return (
      <blockquote
        key={keyPrefix}
        className="my-5 rounded-2xl bg-white border border-[#E5E2D9] border-l-4 border-l-[#111111] px-6 py-5 text-[17px] sm:text-lg font-medium text-[#111111] leading-relaxed"
      >
        {renderInlineFormatted(quoteText)}
      </blockquote>
    );
  }

  // Markdown Table
  const rows = trimmed.split('\n').map((r) => r.trim());
  if (rows.length >= 2 && rows[0].startsWith('|') && rows[1].includes('---')) {
    const parseCells = (row: string) =>
      row
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
    const headers = parseCells(rows[0]);
    const bodyRows = rows.slice(2).map(parseCells);
    return (
      <div key={keyPrefix} className="my-6 overflow-x-auto rounded-2xl border border-[#E5E2D9] bg-white">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="bg-[#FAF8F5] border-b border-[#E5E2D9] text-xs font-mono uppercase tracking-wider text-[#111111]">
            <tr>
              {headers.map((h, i) => (
                <th key={i} className="px-4 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE6] text-neutral-700">
            {bodyRows.map((cells, rIdx) => (
              <tr key={rIdx} className="hover:bg-[#FCFCFA]">
                {cells.map((cell, cIdx) => (
                  <td key={cIdx} className={`px-4 py-3 leading-relaxed ${cIdx === 0 ? 'font-medium text-[#111111]' : ''}`}>
                    {renderInlineFormatted(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // H3 inside or outside FAQ
  if (trimmed.startsWith('### ')) {
    const lines = trimmed.split('\n');
    const title = lines[0].slice(4).trim();
    const rest = lines.slice(1).join('\n').trim();
    if (isFaqSection) {
      return (
        <div key={keyPrefix} className="pt-4 pb-2 border-b border-[#EFECE6] last:border-b-0">
          <h3 className="text-base sm:text-lg font-semibold text-[#111111] flex items-start gap-2 mb-1.5">
            <HelpCircle className="w-4 h-4 text-emerald-700 shrink-0 mt-1" />
            <span>{title}</span>
          </h3>
          {rest && <p className="text-[15px] text-neutral-700 leading-relaxed pl-6">{renderInlineFormatted(rest)}</p>}
        </div>
      );
    }
    return (
      <div key={keyPrefix} className="space-y-2 pt-3">
        <h3 className="text-lg sm:text-xl font-semibold text-[#111111] tracking-tight">{title}</h3>
        {rest && <p className="text-[16px] text-neutral-700 leading-[1.75]">{renderInlineFormatted(rest)}</p>}
      </div>
    );
  }

  // Bullet or Numbered Lists (including optional intro line above list)
  const blockLines = trimmed.split('\n');
  const firstListIdx = blockLines.findIndex((l) => /^(- |\* |\d+\. )/.test(l.trim()));
  if (firstListIdx !== -1) {
    const preLines = blockLines.slice(0, firstListIdx).join(' ').trim();
    const listLines = blockLines.slice(firstListIdx);
    const isOrdered = /^\d+\. /.test(listLines[0].trim());
    return (
      <div key={keyPrefix} className="space-y-3 my-2">
        {preLines && <p className="text-[16px] text-neutral-700 leading-[1.75]">{renderInlineFormatted(preLines)}</p>}
        {isOrdered ? (
          <ol className="space-y-2.5 pl-5 list-decimal text-[15px] sm:text-[16px] text-neutral-700 leading-[1.7]">
            {listLines.map((item, idx) => (
              <li key={idx}>{renderInlineFormatted(item.trim().replace(/^\d+\.\s+/, ''))}</li>
            ))}
          </ol>
        ) : (
          <ul className="space-y-2.5 text-[15px] sm:text-[16px] text-neutral-700 leading-[1.7]">
            {listLines.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-1.5" />
                <span>{renderInlineFormatted(item.trim().replace(/^[-*]\s+/, ''))}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <p key={keyPrefix} className="text-[16px] text-neutral-700 leading-[1.78]">
      {renderInlineFormatted(trimmed)}
    </p>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post: any = await fetchBlogPostBySlug(slug);
  if (!post) return { title: 'Article Not Found | StealthRelay Journal' };
  return {
    title: post.meta_title || `${post.title} | StealthRelay Journal`,
    description: post.meta_description || post.excerpt || post.title,
    keywords: post.focus_keyword || undefined,
    openGraph: post.featured_image ? { images: [{ url: post.featured_image }] } : undefined,
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    const [post, sidebarData] = await Promise.all([
      fetchBlogPostBySlug(slug),
      fetchBlogSidebarData(),
    ]);

    if (!post) {
      notFound();
    }

    const seedMeta = BLOGS_12_TRUST_GEO.find((b) => b.slug === slug);
    const contentBody = String(post.content || 'Full briefing content unavailable.');
    const readMinutes = estimateReadMinutes(contentBody);

    let formattedDate = 'Nov 23, 2026';
    try {
      if (post.published_at) {
        formattedDate = new Date(post.published_at).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
      }
    } catch {}

    let parsedTags: string[] = [];
    try {
      parsedTags = Array.isArray(post.tags) ? post.tags : JSON.parse(post.tags || '[]');
    } catch {}

    const { introBlocks, sections, faqs } = parseArticleSections(contentBody);

    const primaryCtaLabel = seedMeta?.ctaLabel || 'Launch Free Workspace';
    const primaryCtaHref = seedMeta?.ctaHref || '/signup';
    const secondaryCtaLabel = seedMeta?.secondaryCtaLabel || 'Compare Plans';
    const secondaryCtaHref = seedMeta?.secondaryCtaHref || '/pricing';

    const articleSchema = {
      '@context': 'https://schema.org',
      '@type': 'TechArticle',
      headline: post.title,
      description: post.meta_description || post.excerpt || post.title,
      author: {
        '@type': 'Person',
        name: post.author_name || 'StealthRelay Security Engineering',
      },
      publisher: {
        '@type': 'Organization',
        name: 'StealthRelay (Secrooq Ltd.)',
        url: 'https://stealthrelay.com',
      },
      datePublished: post.published_at || new Date().toISOString(),
      keywords: [post.focus_keyword, ...parsedTags].filter(Boolean).join(', '),
      image: post.featured_image ? `https://stealthrelay.com${post.featured_image}` : undefined,
    };

    const faqSchema =
      faqs.length > 0
        ? {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqs.map((faq) => ({
              '@type': 'Question',
              name: faq.question.replace(/^\d+\.\s*/, ''),
              acceptedAnswer: {
                '@type': 'Answer',
                text: faq.answer,
              },
            })),
          }
        : null;

    return (
      <div className="w-full min-h-screen bg-[#FCFCFA] text-[#111111] selection:bg-black selection:text-white">
        {/* Top Row matching x.ai News Article style */}
        <div className="max-w-5xl mx-auto px-6 pt-10 pb-8 flex items-center justify-between text-xs text-neutral-500">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 hover:text-[#111111] font-medium transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to blog</span>
          </Link>
          <div className="flex items-center gap-2 font-mono">
            <span>{formattedDate}</span>
            <span>&bull;</span>
            <span>{readMinutes} min read</span>
          </div>
        </div>

        {/* Centered x.ai Editorial Hero Header */}
        <header className="max-w-3xl mx-auto px-6 pb-12 text-center">
          {post.category && (
            <div className="mb-4">
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#E8E5DC] text-[11px] font-mono font-semibold text-neutral-700 uppercase tracking-wider">
                {post.category}
              </span>
            </div>
          )}

          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#111111] leading-[1.12] mb-4">
            {post.title}
          </h1>

          <div className="text-xs sm:text-sm text-neutral-500 font-medium mb-4">
            By {post.author_name || 'Super Admin'}
          </div>

          {post.excerpt && (
            <p className="text-base sm:text-lg text-neutral-600 max-w-2xl mx-auto leading-relaxed mb-7">
              {post.excerpt}
            </p>
          )}

          {/* Dual Pill CTAs matching x.ai article header */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={primaryCtaHref}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#111111] hover:bg-black text-white text-sm font-medium transition shadow-xs"
            >
              <span>{primaryCtaLabel}</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
            <Link
              href={secondaryCtaHref}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#EFECE6] hover:bg-[#E5E1D8] text-[#111111] text-sm font-medium transition"
            >
              <span>{secondaryCtaLabel}</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
        </header>

        {/* Main 2-Column Editorial Layout with Right Sticky Outline + Live CMS Sidebar Widgets */}
        <div className="max-w-6xl mx-auto px-6 pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Primary Reading Column */}
          <article className="lg:col-span-8 min-w-0 space-y-6">
            {post.featured_image && (
              <div className="mb-10 rounded-2xl overflow-hidden border border-[#E5E2D9] bg-white shadow-sm">
                <img
                  src={post.featured_image}
                  alt={post.focus_keyword ? `${post.title} — ${post.focus_keyword}` : post.title}
                  className="w-full max-h-[460px] object-cover object-top"
                />
              </div>
            )}

            {introBlocks.map((blk, idx) => renderMarkdownBlock(blk, `intro_${idx}`, false))}

            {sections.map((section) => {
              const isQuickAnswer = section.heading.toLowerCase() === 'quick answer';
              const isFaqSection = section.heading.toLowerCase().includes('frequently asked');

              if (isQuickAnswer) {
                return (
                  <section
                    key={section.id}
                    id={section.id}
                    className="scroll-mt-24 rounded-2xl bg-[#FAF8F5] border border-[#E8E5DC] p-6 sm:p-7 space-y-3 my-4"
                  >
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-700">
                      Direct Answer // AEO Summary
                    </div>
                    {section.blocks.map((blk, bIdx) =>
                      renderMarkdownBlock(blk, `${section.id}_${bIdx}`, false)
                    )}
                  </section>
                );
              }

              return (
                <section
                  key={section.id}
                  id={section.id}
                  className={`scroll-mt-24 space-y-4 ${isFaqSection ? 'pt-6 border-t border-[#E5E2D9]' : 'pt-4'}`}
                >
                  <h2 className="text-2xl sm:text-[26px] font-semibold tracking-tight text-[#111111]">
                    {section.heading}
                  </h2>
                  <div className={isFaqSection ? 'rounded-2xl bg-white border border-[#E5E2D9] p-6 space-y-2' : 'space-y-4'}>
                    {section.blocks.map((blk, bIdx) =>
                      renderMarkdownBlock(blk, `${section.id}_${bIdx}`, isFaqSection)
                    )}
                  </div>
                </section>
              );
            })}

            {/* Tags & Bottom CTA Card */}
            <footer className="pt-8 mt-10 border-t border-[#E5E2D9] space-y-6">
              {parsedTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-neutral-400 mr-1">Topics:</span>
                  {parsedTags.map((tag) => (
                    <Link
                      key={tag}
                      href={`/blog?tag=${encodeURIComponent(tag)}`}
                      className="px-2.5 py-1 rounded-full bg-white border border-[#E5E2D9] text-[11px] font-mono text-neutral-600 hover:border-black transition"
                    >
                      #{tag}
                    </Link>
                  ))}
                </div>
              )}

              <div className="rounded-3xl bg-[#111111] text-white p-7 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                    Full Encrypted Workspace Included &bull; Zero Outside AI
                  </div>
                  <h3 className="text-xl font-semibold tracking-tight">
                    Try it in your workspace
                  </h3>
                  <p className="text-xs sm:text-sm text-neutral-300">
                    Start free (1 workspace, 2 GB) or upgrade teams from $15/mo yearly across every encrypted workspace app.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5 shrink-0">
                  <Link
                    href={primaryCtaHref}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-white text-[#111111] text-xs font-semibold hover:bg-neutral-100 transition"
                  >
                    <span>{primaryCtaLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/blog"
                    className="inline-flex items-center px-4 py-2.5 rounded-full border border-white/25 text-white text-xs font-medium hover:bg-white/10 transition"
                  >
                    All Briefings
                  </Link>
                </div>
              </div>
            </footer>
          </article>

          {/* Right-Hand Sticky Outline & Connected CMS Blog Sidebar Widgets */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 border-t lg:border-t-0 lg:border-l border-[#E8E5DC] pt-8 lg:pt-0 lg:pl-6 space-y-6">
            <div className="space-y-3">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-400">
                In This Briefing
              </div>
              <div className="text-xs font-semibold text-[#111111] leading-snug mb-2">
                {post.title}
              </div>
              <nav aria-label="Article Sections" className="space-y-2">
                {sections.map((sec) => (
                  <a
                    key={sec.id}
                    href={`#${sec.id}`}
                    className="block text-xs text-neutral-500 hover:text-[#111111] transition leading-snug"
                  >
                    {sec.heading}
                  </a>
                ))}
              </nav>
            </div>

            <BlogSidebarWidgets
              config={sidebarData.sidebarConfig}
              enabled={sidebarData.widgetEnabled}
              categories={sidebarData.categories}
              tags={sidebarData.tags}
              recentPosts={sidebarData.recentPosts}
              currentSlug={slug}
            />
          </aside>
        </div>

        {/* Structured Schema Markup for AEO & GEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
        />
        {faqSchema && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
          />
        )}
      </div>
    );
  } catch (globalErr) {
    console.error('[BLOG_CRITICAL_ERROR] Fatal render crash:', globalErr);
    return (
      <div className="min-h-screen bg-[#FCFCFA] flex items-center justify-center p-6 text-rose-700 font-mono text-xs text-center">
        Failed to render article. Please return to the blog index.
      </div>
    );
  }
}
