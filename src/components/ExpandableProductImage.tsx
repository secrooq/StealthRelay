'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Maximize2, ChevronLeft, ChevronRight } from 'lucide-react';
import ImageLightboxModal, { type LightboxGalleryItem } from './ImageLightboxModal';

interface ExpandableProductImageProps {
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  gallery?: LightboxGalleryItem[];
  aspectClass?: string;
  className?: string;
  priority?: boolean;
  isHeroShowcase?: boolean;
}

export default function ExpandableProductImage({
  src,
  alt,
  title,
  subtitle,
  badge,
  gallery,
  aspectClass,
  className = '',
  priority = false,
  isHeroShowcase = false,
}: ExpandableProductImageProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const items: LightboxGalleryItem[] =
    gallery && gallery.length > 0
      ? gallery
      : [{ src, alt, label: title || 'Overview' }];
  const hasMultiple = items.length > 1;
  const activeItem = items[activeIndex] || items[0];

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  if (isHeroShowcase) {
    return (
      <>
        <div
          onClick={() => setIsOpen(true)}
          className={`relative ${aspectClass || 'aspect-16/10 sm:aspect-16/9.5'} w-full rounded-2xl overflow-hidden border border-[#E5E2D9] bg-white cursor-zoom-in group/img transition shadow-2xs hover:shadow-md ${className}`}
          title="Click to zoom and scroll through full resolution views"
        >
          <Image
            src={activeItem.src}
            alt={activeItem.alt || alt}
            fill
            priority={priority}
            sizes="(max-width: 1200px) 100vw, 1200px"
            className="object-cover object-top group-hover/img:scale-[1.015] transition duration-300"
          />

          <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10 pointer-events-none">
            {hasMultiple && (
              <span className="px-2 py-1 rounded-md bg-black/80 text-white font-mono text-[10px] font-bold shadow-2xs">
                {activeIndex + 1}/{items.length}
                {activeItem.label ? ` • ${activeItem.label}` : ''}
              </span>
            )}
            {badge && (
              <span className="px-2.5 py-1 rounded-md bg-white/95 backdrop-blur-xs border border-[#E8E5DC] font-mono text-[11px] font-bold text-[#111111] shadow-2xs">
                {badge}
              </span>
            )}
          </div>

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous screenshot"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 hover:bg-white border border-[#E5E2D9] shadow-md flex items-center justify-center text-[#111111] transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next screenshot"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 hover:bg-white border border-[#E5E2D9] shadow-md flex items-center justify-center text-[#111111] transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-xs"
              >
                {items.map((it, idx) => (
                  <button
                    key={it.src + idx}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`View screenshot ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      activeIndex === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
            </>
          )}

          <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/15 transition-colors flex items-center justify-center pointer-events-none">
            <span className="opacity-0 group-hover/img:opacity-100 transition-opacity bg-black/85 text-white text-xs font-mono px-3.5 py-2 rounded-full flex items-center gap-2 shadow-xl backdrop-blur-xs">
              <Maximize2 className="w-4 h-4 text-white" />
              {hasMultiple ? 'Click to Zoom & Scroll Both Views' : 'Click to Zoom Full Image'}
            </span>
          </div>
        </div>

        <ImageLightboxModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          src={activeItem.src}
          alt={activeItem.alt || alt}
          title={title || alt}
          subtitle={subtitle}
          gallery={items}
          initialIndex={activeIndex}
        />
      </>
    );
  }

  return (
    <>
      <div
        onClick={() => setIsOpen(true)}
        className={`relative ${aspectClass || 'aspect-16/10'} rounded-xl overflow-hidden mb-5 border border-[#E8E5DC] bg-white cursor-zoom-in group/img transition shadow-2xs hover:shadow-md ${className}`}
        title="Click to view full-resolution image"
      >
        <Image
          src={activeItem.src}
          alt={activeItem.alt || alt}
          fill
          priority={priority}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover object-top group-hover/img:scale-102 transition duration-300"
        />

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1 z-10 pointer-events-none">
          {hasMultiple && (
            <span className="px-1.5 py-0.5 rounded-md bg-black/80 text-white font-mono text-[10px] font-bold">
              {activeIndex + 1}/{items.length}
            </span>
          )}
          {badge && (
            <span className="px-2.5 py-1 rounded-md bg-white/95 backdrop-blur-xs border border-[#E8E5DC] font-mono text-[11px] font-bold text-[#111111] shadow-2xs">
              {badge}
            </span>
          )}
        </div>

        {hasMultiple && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous view"
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 border border-[#E5E2D9] shadow-sm flex items-center justify-center text-[#111111] opacity-90 sm:opacity-0 sm:group-hover/img:opacity-100 transition cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next view"
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 border border-[#E5E2D9] shadow-sm flex items-center justify-center text-[#111111] opacity-90 sm:opacity-0 sm:group-hover/img:opacity-100 transition cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/20 transition-colors flex items-center justify-center pointer-events-none">
          <span className="opacity-0 group-hover/img:opacity-100 transition-opacity bg-black/85 text-white text-[11px] font-mono px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-lg backdrop-blur-xs">
            <Maximize2 className="w-3.5 h-3.5 text-white" />
            {hasMultiple ? 'Scroll 2 Views' : 'Click to Zoom'}
          </span>
        </div>
      </div>

      <ImageLightboxModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        src={activeItem.src}
        alt={activeItem.alt || alt}
        title={title || alt}
        subtitle={subtitle}
        gallery={items}
        initialIndex={activeIndex}
      />
    </>
  );
}
