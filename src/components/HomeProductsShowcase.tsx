'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, Shield, Layers, MessageSquare, Briefcase } from 'lucide-react';
import ExpandableProductImage from '@/components/ExpandableProductImage';
import {
  ALL_16_SOVEREIGN_PRODUCTS,
  PRODUCT_CATEGORIES,
  type ProductCategoryKey,
} from '@/data/products16';

const CATEGORY_ICONS: Record<ProductCategoryKey, React.ComponentType<{ className?: string }>> = {
  foundation: Shield,
  productivity: Layers,
  communication: MessageSquare,
  business: Briefcase,
};

export default function HomeProductsShowcase() {
  const [activeCategory, setActiveCategory] = useState<'all' | ProductCategoryKey>('all');

  const visibleCategories =
    activeCategory === 'all'
      ? PRODUCT_CATEGORIES
      : PRODUCT_CATEGORIES.filter((cat) => cat.key === activeCategory);

  return (
    <div id="all-products">
      {/* Category Filter Tabs */}
      <div
        className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 mb-12"
        role="tablist"
        aria-label="Filter sovereign products by category"
      >
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          aria-pressed={activeCategory === 'all'}
          className={`px-4 py-2 rounded-full text-xs font-mono font-bold uppercase tracking-wider transition cursor-pointer border ${
            activeCategory === 'all'
              ? 'bg-[#111111] text-white border-[#111111] shadow-xs'
              : 'bg-[#FAF8F5] text-slate-700 border-[#E5E2D9] hover:border-[#111111]'
          }`}
        >
          All Categories ({ALL_16_SOVEREIGN_PRODUCTS.length})
        </button>

        {PRODUCT_CATEGORIES.map((cat) => {
          const count = ALL_16_SOVEREIGN_PRODUCTS.filter((p) => p.category === cat.key).length;
          const isSelected = activeCategory === cat.key;
          const CatIcon = CATEGORY_ICONS[cat.key];
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              aria-pressed={isSelected}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-mono font-bold uppercase tracking-wider transition cursor-pointer border ${
                isSelected
                  ? 'bg-[#111111] text-white border-[#111111] shadow-xs'
                  : 'bg-[#FAF8F5] text-slate-700 border-[#E5E2D9] hover:border-[#111111]'
              }`}
            >
              <CatIcon className="w-3.5 h-3.5" />
              <span>
                {cat.label} ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Categorized Sections */}
      <div className="space-y-14 sm:space-y-16">
        {visibleCategories.map((cat, catIdx) => {
          const items = ALL_16_SOVEREIGN_PRODUCTS.filter((p) => p.category === cat.key);
          const CatIcon = CATEGORY_ICONS[cat.key];
          const gridCols =
            activeCategory !== 'all' && items.length >= 4
              ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5'
              : cat.gridClass;

          return (
            <div key={cat.key} className="space-y-6">
              {/* Category Header Banner */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#EAE7DF]">
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-[#E5E2D9] flex items-center justify-center text-[#111111] shrink-0">
                    <CatIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-500">
                        0{catIdx + 1} // {cat.shortLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-mono text-[10px] font-bold uppercase">
                        {items.length} Apps
                      </span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-extrabold text-[#111111] tracking-tight mt-0.5">
                      {cat.label} Suite
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                      {cat.subtitle}
                    </p>
                  </div>
                </div>
              </div>

              {/* Symmetrical Responsive Grid */}
              <div className={`grid ${gridCols}`}>
                {items.map((p) => (
                  <article
                    key={p.id}
                    className="bg-[#FAF8F5] border border-[#E8E5DC] rounded-2xl p-5 flex flex-col justify-between hover:border-[#111111] transition shadow-2xs group"
                  >
                    <div>
                      <ExpandableProductImage
                        src={p.img}
                        alt={`${p.title} zero-knowledge application interface`}
                        title={p.title}
                        subtitle={`${p.categoryLabel} • ${p.badge}`}
                        badge={p.badge}
                        gallery={p.gallery}
                      />

                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <Link href={p.productHref} className="hover:underline min-w-0">
                          <h4 className="font-extrabold text-base text-[#111111] group-hover:text-black tracking-tight truncate">
                            {p.title}
                          </h4>
                        </Link>
                        <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider shrink-0">
                          {p.categoryLabel}
                        </span>
                      </div>

                      <p className="text-xs sm:text-[13px] font-bold text-slate-800 mb-2 leading-snug">
                        {p.tagline}
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed mb-4">
                        {p.desc}
                      </p>
                    </div>

                    <div className="pt-3.5 border-t border-[#E8E5DC] flex items-center justify-between gap-2">
                      <Link
                        href={p.productHref}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-black hover:underline"
                      >
                        <span>Explore</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        href={p.href}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#111111] hover:underline"
                      >
                        <span>Launch</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
