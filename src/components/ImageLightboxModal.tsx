'use client';

import React, { useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import { X, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';

export interface LightboxGalleryItem {
  src: string;
  alt?: string;
  label?: string;
}

export interface LightboxProps {
  isOpen: boolean;
  onClose: () => void;
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  gallery?: LightboxGalleryItem[];
  initialIndex?: number;
}

export default function ImageLightboxModal({
  isOpen,
  onClose,
  src,
  alt,
  title,
  subtitle,
  gallery,
  initialIndex = 0,
}: LightboxProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [activeIndex, setActiveIndex] = React.useState(initialIndex);

  const items: LightboxGalleryItem[] =
    gallery && gallery.length > 0
      ? gallery
      : [{ src, alt, label: title || 'Product View' }];

  useEffect(() => {
    if (isOpen) {
      setActiveIndex(initialIndex);
      setTimeout(() => {
        const target = itemRefs.current[initialIndex];
        if (target && initialIndex > 0) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    }
  }, [isOpen, initialIndex]);

  const scrollToIndex = useCallback(
    (idx: number) => {
      const clamped = (idx + items.length) % items.length;
      setActiveIndex(clamped);
      const target = itemRefs.current[clamped];
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [items.length]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (items.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (items.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    },
    [onClose, items.length, activeIndex, scrollToIndex]
  );

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen || !items[0]?.src) return null;

  const currentItem = items[activeIndex] || items[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt || 'Image Preview'}
      onClick={onClose}
      className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200 cursor-zoom-out select-none"
    >
      {/* Top Controls Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white px-2 cursor-default"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-sm sm:text-base text-white tracking-tight truncate">
                {title || alt}
              </h3>
              {items.length > 1 && (
                <span className="px-2 py-0.5 rounded-full bg-white/10 border border-white/15 font-mono text-[10px] text-emerald-300 font-semibold">
                  {items.length} Views • Scroll to inspect
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-[11px] sm:text-xs text-neutral-400 font-mono truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {items.length > 1 && (
            <div className="hidden sm:flex items-center gap-1 bg-white/10 border border-white/15 rounded-lg p-0.5">
              {items.map((it, idx) => (
                <button
                  key={it.src + idx}
                  type="button"
                  onClick={() => scrollToIndex(idx)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition cursor-pointer ${
                    activeIndex === idx
                      ? 'bg-white text-black'
                      : 'text-neutral-300 hover:text-white'
                  }`}
                >
                  {idx + 1}. {it.label || `View ${idx + 1}`}
                </button>
              ))}
            </div>
          )}

          <a
            href={currentItem.src}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-mono transition border border-white/10"
            title="Open in new tab"
            onClick={(e) => e.stopPropagation()}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Raw Asset</span>
          </a>
          <button
            onClick={onClose}
            type="button"
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-bold font-mono transition cursor-pointer shadow-lg"
            title="Close Preview (ESC)"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Close (Esc)</span>
          </button>
        </div>
      </div>

      {/* Scrollable Main Gallery Container */}
      <div
        ref={scrollContainerRef}
        onClick={(e) => e.stopPropagation()}
        className="relative max-w-6xl max-h-[82vh] w-full rounded-2xl bg-[#0F0F11]/95 border border-white/10 shadow-2xl overflow-y-auto p-3 sm:p-5 space-y-6 cursor-default"
      >
        {items.map((item, idx) => (
          <div
            key={item.src + idx}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            className="space-y-2.5"
          >
            {items.length > 1 && (
              <div className="flex items-center justify-between px-1">
                <span className="font-mono text-xs font-bold text-neutral-300 uppercase tracking-wider">
                  0{idx + 1} // {item.label || `View ${idx + 1}`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollToIndex(idx - 1)}
                    className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToIndex(idx + 1)}
                    className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            <div className="relative w-full aspect-16/10 rounded-xl overflow-hidden bg-white border border-white/10">
              <Image
                src={item.src}
                alt={item.alt || alt}
                fill
                unoptimized
                sizes="(max-width: 1280px) 100vw, 1200px"
                className="object-contain"
                priority
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 text-center text-neutral-400 text-xs font-mono">
        {items.length > 1
          ? 'Scroll vertically inside viewer to compare all views • Click outside or press ESC to close'
          : 'Click outside or press ESC to return'}
      </div>
    </div>
  );
}
