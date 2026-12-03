'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, FolderOpen, Tag, FileText, ArrowUpRight } from 'lucide-react';
import type { CmsBlogSidebarConfig, BlogSidebarWidgetKey } from '@/lib/cmsTypes';

export interface SidebarTaxonomyCount {
  name: string;
  slug: string;
  count: number;
}

export interface SidebarRecentPost {
  id: string;
  title: string;
  slug: string;
  category: string;
  published_at: string;
}

interface BlogSidebarWidgetsProps {
  config: CmsBlogSidebarConfig;
  enabled: boolean;
  categories: SidebarTaxonomyCount[];
  tags: SidebarTaxonomyCount[];
  recentPosts: SidebarRecentPost[];
  currentSlug: string;
}

export default function BlogSidebarWidgets({
  config,
  enabled,
  categories,
  tags,
  recentPosts,
  currentSlug,
}: BlogSidebarWidgetsProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');

  if (!enabled) return null;

  const order: BlogSidebarWidgetKey[] =
    Array.isArray(config.widgetOrder) && config.widgetOrder.length > 0
      ? config.widgetOrder
      : ['search', 'categories', 'tags', 'recent_posts', 'about_cta'];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (clean) {
      router.push(`/blog?q=${encodeURIComponent(clean)}`);
    } else {
      router.push('/blog');
    }
  };

  return (
    <div data-testid="single-blog-sidebar-widgets" className="space-y-5 pt-4 border-t border-[#E8E5DC]">
      {order.map((key) => {
        if (key === 'search' && config.showSearch) {
          return (
            <section
              key="search"
              data-blog-widget="search"
              className="rounded-2xl border border-[#E5E2D9] bg-white p-4 space-y-2.5"
            >
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-neutral-700" />
                <span>{config.searchTitle || 'Search Briefings'}</span>
              </h3>
              <form onSubmit={handleSearch} className="flex gap-1.5">
                <input
                  type="text"
                  data-testid="blog-sidebar-search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={config.searchPlaceholder || 'Search articles...'}
                  className="w-full min-w-0 rounded-xl border border-[#E5E2D9] bg-[#FCFCFA] px-3 py-2 text-xs text-[#111111] focus:outline-none focus:border-black"
                />
                <button
                  type="submit"
                  className="px-3 py-2 rounded-xl bg-[#111111] text-white text-[11px] font-semibold hover:bg-black transition cursor-pointer shrink-0"
                >
                  Go
                </button>
              </form>
            </section>
          );
        }

        if (key === 'categories' && config.showCategories && categories.length > 0) {
          return (
            <section
              key="categories"
              data-blog-widget="categories"
              className="rounded-2xl border border-[#E5E2D9] bg-white p-4 space-y-2.5"
            >
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <FolderOpen className="w-3.5 h-3.5 text-neutral-700" />
                <span>{config.categoriesTitle || 'Categories'}</span>
              </h3>
              <ul className="space-y-1.5">
                {categories.map((cat) => (
                  <li key={cat.slug || cat.name}>
                    <Link
                      href={`/blog?category=${encodeURIComponent(cat.name)}`}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-neutral-700 hover:bg-[#FAF8F5] hover:text-[#111111] transition font-medium"
                    >
                      <span className="truncate">{cat.name}</span>
                      {config.showCategoryCounts && (
                        <span className="text-[10px] font-mono text-neutral-400 shrink-0 ml-2">
                          {cat.count}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        }

        if (key === 'tags' && config.showTags && tags.length > 0) {
          return (
            <section
              key="tags"
              data-blog-widget="tags"
              className="rounded-2xl border border-[#E5E2D9] bg-white p-4 space-y-2.5"
            >
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-neutral-700" />
                <span>{config.tagsTitle || 'Tags'}</span>
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {tags.slice(0, 16).map((tag) => (
                  <Link
                    key={tag.slug || tag.name}
                    href={`/blog?tag=${encodeURIComponent(tag.name)}`}
                    className="px-2 py-1 rounded-lg bg-[#FAF8F5] border border-[#E5E2D9] text-[10px] font-mono text-neutral-700 hover:border-black hover:text-black transition"
                  >
                    #{tag.name}
                    {config.showTagCounts && tag.count > 0 ? ` (${tag.count})` : ''}
                  </Link>
                ))}
              </div>
            </section>
          );
        }

        if (key === 'recent_posts' && config.showRecentPosts && recentPosts.length > 0) {
          const limit = Math.max(1, Math.min(12, Number(config.recentPostsCount || 5)));
          const filteredRecent = recentPosts.filter((p) => p.slug !== currentSlug).slice(0, limit);
          if (filteredRecent.length === 0) return null;
          return (
            <section
              key="recent_posts"
              data-blog-widget="recent_posts"
              className="rounded-2xl border border-[#E5E2D9] bg-white p-4 space-y-3"
            >
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-neutral-700" />
                <span>{config.recentPostsTitle || 'Recent Posts'}</span>
              </h3>
              <ul className="space-y-2.5">
                {filteredRecent.map((rp) => (
                  <li key={rp.slug} className="border-b border-[#F3F1EC] last:border-b-0 pb-2 last:pb-0">
                    <Link
                      href={`/blog/${rp.slug}`}
                      className="block text-xs font-semibold text-[#111111] hover:underline leading-snug line-clamp-2"
                    >
                      {rp.title}
                    </Link>
                    <div className="text-[10px] font-mono text-neutral-400 mt-0.5">
                      {rp.category || 'Security'}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        }

        if (key === 'about_cta' && config.showAboutCta && (config.aboutTitle || config.aboutText || config.ctaLabel)) {
          return (
            <section
              key="about_cta"
              data-blog-widget="about_cta"
              className="rounded-2xl bg-[#111111] text-white p-4 space-y-2.5"
            >
              {config.aboutTitle && (
                <h3 className="text-xs font-bold tracking-tight">{config.aboutTitle}</h3>
              )}
              {config.aboutText && (
                <p className="text-[11px] text-neutral-300 leading-relaxed">{config.aboutText}</p>
              )}
              {config.ctaLabel && (
                <Link
                  href={config.ctaUrl || '/pricing'}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-[#111111] text-[11px] font-semibold hover:bg-neutral-100 transition"
                >
                  <span>{config.ctaLabel}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              )}
            </section>
          );
        }

        return null;
      })}
    </div>
  );
}
