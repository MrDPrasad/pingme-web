'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Carousel({
  items,
  ariaLabel,
  autoPlayMs = 5000,
  renderItem,
}: {
  items: unknown[];
  ariaLabel: string;
  autoPlayMs?: number;
  renderItem: (index: number) => React.ReactNode;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = items.length;

  useEffect(() => {
    if (count <= 1 || paused || autoPlayMs <= 0) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      const next = (activeIdx + 1) % count;
      scrollToIndex(next);
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [activeIdx, count, paused, autoPlayMs]);

  function scrollToIndex(idx: number) {
    const el = trackRef.current;
    if (!el) return;
    const child = el.children[idx] as HTMLElement | undefined;
    if (!child) return;
    el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
    setActiveIdx(idx);
  }

  function handleScroll() {
    const el = trackRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== activeIdx && idx >= 0 && idx < count) {
      setActiveIdx(idx);
    }
  }

  if (count === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      className="relative"
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth gap-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((_, idx) => (
          <div key={idx} className="w-full shrink-0 snap-start">
            {renderItem(idx)}
          </div>
        ))}
      </div>

      {count > 1 && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label={`${ariaLabel} slides`}>
            {items.map((_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={idx === activeIdx}
                aria-label={`Go to slide ${idx + 1}`}
                onClick={() => scrollToIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === activeIdx ? 'w-6 bg-black' : 'w-2 bg-neutral-300'
                }`}
              />
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => scrollToIndex((activeIdx - 1 + count) % count)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-black hover-surface"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => scrollToIndex((activeIdx + 1) % count)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-black hover-surface"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
