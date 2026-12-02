'use client';

import { Suspense, useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Terminal,
  ArrowRight,
  Loader2,
  Clock,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-react';
import { BLOGS_12_TRUST_GEO } from '@/data/blogs12';

const BLOGS_PER_PAGE = 12;

function estimateReadMinutes(text: string): number {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(4, Math.ceil(words / 210));
}

function BlogPageInner() {
  const searchParams = useSearchParams();
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>(() => searchParams?.get('category') || '');
  const [selectedTag, setSelectedTag] = useState<string>(() => searchParams?.get('tag') || '');
  const [searchQuery, setSearchQuery] = useState<string>(() => searchParams?.get('q') || '');
  const [cmsCategories, setCmsCategories] = useState<string[]>([]);
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    const qParam = searchParams?.get('q') || '';
    const catParam = searchParams?.get('category') || '';
    const tagParam = searchParams?.get('tag') || '';
    if (qParam) setSearchQuery(qParam);
    if (catParam) setSelectedCategory(catParam);
    if (tagParam) setSelectedTag(tagParam);
    if (qParam || catParam || tagParam) setPage(1);
  }, [searchParams]);

  useEffect(() => {
    const loadPostsAndCategories = async () => {
      try {
        const [blogRes, cmsRes] = await Promise.all([
          fetch('/api/blog'),
          fetch('/api/cms/public'),
        ]);

        if (cmsRes.ok) {
          const cmsData = await cmsRes.json();
          const allTax = Array.isArray(cmsData?.taxonomies) ? cmsData.taxonomies : [];
          setCmsCategories(
            allTax
              .filter((t: any) => t.kind === 'category' && t.name)
              .map((t: any) => String(t.name).trim())
          );
        }

        if (blogRes.ok) {
          const data = await blogRes.json();
          if (Array.isArray(data) && data.length > 0) {
            setPosts(data);
          } else {
            setPosts(BLOGS_12_TRUST_GEO);
          }
        } else {
          setPosts(BLOGS_12_TRUST_GEO);
        }
      } catch (error) {
        console.error('Failed to load blog posts, using static trust pack:', error);
        setPosts(BLOGS_12_TRUST_GEO);
      } finally {
        setLoading(false);
      }
    };
    void loadPostsAndCategories();
  }, []);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(cmsCategories);
    for (const post of posts) {
      if (post?.category) set.add(String(post.category).trim());
    }
    return Array.from(set).filter(Boolean).sort();
  }, [cmsCategories, posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const tagNeedle = selectedTag.trim().toLowerCase();
    return posts.filter((post) => {
      if (
        selectedCategory &&
        String(post.category || '').toLowerCase() !== selectedCategory.toLowerCase()
      ) {
        return false;
      }
      if (tagNeedle) {
        let tagsArr: string[] = [];
        try {
          tagsArr = Array.isArray(post.tags) ? post.tags : JSON.parse(post.tags || '[]');
        } catch {}
        const hasTag = tagsArr.some((t) => String(t || '').toLowerCase() === tagNeedle);
        if (!hasTag) return false;
      }
      if (q) {
        const haystack = [post.title, post.excerpt, post.category]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [posts, selectedCategory, selectedTag, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / BLOGS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * BLOGS_PER_PAGE;
  const visiblePosts = filteredPosts.slice(startIdx, startIdx + BLOGS_PER_PAGE);

  const hasFilters = Boolean(selectedCategory || selectedTag || searchQuery.trim());

  const resetAllFilters = () => {
    setSelectedCategory('');
    setSelectedTag('');
    setSearchQuery('');
    setPage(1);
  };

  return (
    <div className="w-full min-h-screen bg-[#FCFCFA] text-[#111111] py-14 px-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 border-b border-neutral-200 pb-8 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-emerald-700 uppercase tracking-widest mb-2">
              <Terminal className="w-4 h-4" /> Zero Trace Trust &amp; Architecture Library
            </div>
            <h1 className="text-4xl md:text-5xl font-black text-[#111111] tracking-tight">
              StealthRelay Journal
            </h1>
          </div>
          <p className="text-neutral-600 text-xs md:text-sm max-w-md leading-relaxed">
            Direct answers, product how-tos, vendor comparisons, and M&amp;A, Legal, and Family Office playbooks—engineered with zero outside AI.
          </p>
        </div>

        {/* Search + Categories Dropdown Bar */}
        <div className="mb-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3 max-w-2xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-testid="blog-search-input"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search articles, guides, or topics..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs text-[#111111] focus:outline-none focus:border-neutral-900 transition shadow-2xs"
              />
            </div>

            <div className="relative min-w-[200px]">
              <select
                data-testid="blog-category-select"
                aria-label="Filter by category"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setPage(1);
                }}
                className="w-full appearance-none pl-4 pr-9 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs font-semibold text-[#111111] focus:outline-none focus:border-neutral-900 transition cursor-pointer shadow-2xs"
              >
                <option value="">All Categories</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-500 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>

            {selectedTag && (
              <button
                type="button"
                onClick={() => {
                  setSelectedTag('');
                  setPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-300 bg-[#FAF8F5] text-xs font-mono font-bold text-[#111111] hover:border-black cursor-pointer"
              >
                <span>#{selectedTag}</span>
                <X className="w-3 h-3" />
              </button>
            )}

            {hasFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-neutral-200 bg-white text-xs font-bold text-neutral-700 hover:border-neutral-400 hover:text-black cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <span className="text-xs font-mono text-neutral-500">
            {filteredPosts.length === 0
              ? '0 articles'
              : `Showing ${startIdx + 1}–${Math.min(startIdx + BLOGS_PER_PAGE, filteredPosts.length)} of ${filteredPosts.length} articles`}
          </span>
        </div>

        {/* 3-Column Blog Grid */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 border border-neutral-200 bg-white rounded-2xl shadow-2xs">
            <Loader2 className="w-7 h-7 text-[#111111] animate-spin mb-3" />
            <span className="text-xs font-mono text-neutral-500 uppercase tracking-widest">
              Loading Briefings...
            </span>
          </div>
        ) : visiblePosts.length === 0 ? (
          <div className="text-center text-neutral-500 py-16 border border-dashed border-neutral-300 rounded-2xl bg-white text-sm space-y-3">
            <p>No articles match your search or category filter.</p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold hover:bg-black transition cursor-pointer"
            >
              Show All Articles
            </button>
          </div>
        ) : (
          <div
            data-testid="blog-grid-3col"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {visiblePosts.map((post) => {
              const seedMatch = BLOGS_12_TRUST_GEO.find((b) => b.slug === post.slug);
              const readMins = estimateReadMinutes(
                post.content || seedMatch?.content || post.excerpt || ''
              );
              return (
                <Link
                  key={post.slug || String(post.id)}
                  href={`/blog/${post.slug}`}
                  data-blog-post-slug={post.slug}
                  className="group rounded-2xl border border-neutral-200 bg-white hover:border-black transition-all duration-200 overflow-hidden flex flex-col shadow-2xs"
                >
                  {post.featured_image && (
                    <div className="h-44 w-full bg-[#FAF8F5] overflow-hidden border-b border-neutral-100">
                      <img
                        src={post.featured_image}
                        alt={post.title}
                        className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                  )}
                  <div className="p-6 flex-grow flex flex-col">
                    <div className="flex items-center justify-between text-[11px] text-neutral-500 font-mono mb-3 gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-800 font-semibold truncate">
                        {post.category || 'Explainers'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 shrink-0">
                        <Clock className="w-3 h-3" />
                        {readMins} min &bull;{' '}
                        {new Date(post.published_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-[#111111] group-hover:underline mb-2 leading-snug">
                      {post.title}
                    </h2>
                    <p className="text-neutral-600 text-xs leading-relaxed line-clamp-3 flex-grow">
                      {post.excerpt || 'Answer-first guide, operational breakdown, and FAQ inside.'}
                    </p>
                    <div className="pt-4 mt-4 border-t border-neutral-100 flex justify-between items-center text-xs font-bold text-[#111111]">
                      <span className="text-[11px] font-medium text-neutral-500 truncate pr-2">
                        {post.author_name || 'Super Admin'}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        Read Guide{' '}
                        <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Pagination (12 blogs per page) */}
        {totalPages > 1 && (
          <div
            data-testid="blog-pagination"
            className="flex flex-wrap items-center justify-between gap-4 pt-10 mt-10 border-t border-neutral-200"
          >
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold hover:border-neutral-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => {
                    setPage(pageNum);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`w-8 h-8 rounded-xl text-xs font-mono font-bold border transition cursor-pointer ${
                    pageNum === safePage
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  {pageNum}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-neutral-200 bg-white text-xs font-bold hover:border-neutral-400 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BlogPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FCFCFA] flex items-center justify-center p-10 text-xs font-mono text-neutral-500">
          Loading StealthRelay Journal...
        </div>
      }
    >
      <BlogPageInner />
    </Suspense>
  );
}
