'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { ProductSummary } from '@atelier-zero/shared-types';
import { formatPrice } from '@/lib/format';
import { productCollection, productSku } from './CatalogQuery';

interface HorizontalCollectionsProps {
  products: ProductSummary[];
  onQuickView: (product: ProductSummary) => void;
  onConfigure: (product: ProductSummary) => void;
}

/**
 * Horizontal, drag-scrollable collection gallery.
 * Product media links directly to the product page; quick view and configurator
 * stay one click away. On desktop the page scroll is locked while dragging.
 */
export function HorizontalCollections({ products, onQuickView, onConfigure }: HorizontalCollectionsProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ startX: 0, scrollLeft: 0, moved: false });
  const [progress, setProgress] = useState(0);

  const updateProgress = useCallback(() => {
    const element = trackRef.current;
    if (!element) return;
    const max = element.scrollWidth - element.clientWidth;
    setProgress(max <= 0 ? 0 : element.scrollLeft / max);
  }, []);

  useEffect(() => {
    updateProgress();
    const element = trackRef.current;
    if (!element) return;
    element.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    return () => {
      element.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, [updateProgress, products.length]);

  const scrollBy = (direction: number) => {
    const element = trackRef.current;
    if (!element) return;
    const card = element.querySelector<HTMLElement>('[data-card]');
    const amount = card ? card.offsetWidth + 24 : element.clientWidth * 0.8;
    element.scrollBy({ left: direction * amount, behavior: 'smooth' });
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = trackRef.current;
    if (!element || event.pointerType === 'touch') return;
    const target = event.target as HTMLElement;
    if (target.closest('a, button')) return;
    setDragging(true);
    drag.current = { startX: event.clientX, scrollLeft: element.scrollLeft, moved: false };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const element = trackRef.current;
    if (!element || !dragging) return;
    const delta = event.clientX - drag.current.startX;
    if (Math.abs(delta) > 5) drag.current.moved = true;
    element.scrollLeft = drag.current.scrollLeft - delta;
  };
  const endDrag = () => setDragging(false);

  return (
    <div className="relative">
      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onPointerCancel={endDrag}
        className={`no-scrollbar -mx-5 flex snap-x snap-mandatory gap-6 overflow-x-auto px-5 pb-4 md:-mx-10 md:px-10 xl:-mx-16 xl:px-16 ${
          dragging ? 'cursor-grabbing select-none' : 'cursor-grab'
        }`}
        data-cursor="drag"
      >
        {products.map((product, index) => {
          const image = product.imageUrl || '/images/halo-floor-lamp.jpg';
          return (
            <article key={product.id} data-card className="group w-[86vw] shrink-0 snap-start sm:w-[56vw] lg:w-[44vw] xl:w-[38vw]">
              <div className="relative overflow-hidden bg-paper-deep">
                <Link
                  href={`/product/${product.slug}`}
                  aria-label={`View ${product.name}`}
                  className="relative block aspect-[4/3] overflow-hidden"
                  data-cursor="view"
                >
                  <img
                    src={image}
                    alt={product.name}
                    draggable={false}
                    loading="lazy"
                    className="h-full w-full object-cover transition-[transform,filter] duration-[1400ms] ease-architectural group-hover:scale-[1.07] group-hover:brightness-[1.04]"
                  />
                  {/* Hover wash + editorial framing lines */}
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-graphite/70 via-graphite/5 to-transparent transition-opacity duration-700 group-hover:from-graphite/80" />
                  <span className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100">
                    <span className="absolute inset-4 border border-white/20 md:inset-5" />
                  </span>
                  <span className="absolute left-5 top-5 flex flex-wrap gap-2">
                    <span className="rounded-full bg-paper/90 px-3 py-1 text-[9px] font-bold uppercase tracking-wide2 text-graphite backdrop-blur-sm">
                      {String(index + 1).padStart(2, '0')} · {productCollection(product)}
                    </span>
                    {product.configurable && (
                      <span className="rounded-full bg-electric px-3 py-1 text-[9px] font-bold uppercase tracking-wide2 text-white">Configure in 3D</span>
                    )}
                  </span>

                  {/* Title block slides up on hover */}
                  <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 text-paper md:p-6">
                    <span className="block">
                      <span className="block text-[9px] font-semibold uppercase tracking-micro text-paper/65">{productSku(product)}</span>
                      <span className="mt-1.5 block text-[clamp(1.5rem,2.6vw,2.3rem)] font-medium leading-[0.95] tracking-[-0.04em]">{product.name}</span>
                      <span className="mt-2 block translate-y-1 text-[12px] text-paper/70 opacity-80 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                        {product.configurable ? 'From ' : ''}
                        {formatPrice(product.basePrice, product.currency || 'EUR')}
                      </span>
                    </span>
                    <span className="flex h-11 w-11 shrink-0 translate-y-1 items-center justify-center rounded-full bg-paper text-graphite opacity-0 transition-all duration-500 ease-architectural group-hover:translate-y-0 group-hover:opacity-100">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </span>
                </Link>

                {/* Actions — always reachable, never drag-starting */}
                <div className="absolute right-4 top-4 flex gap-2 md:right-5 md:top-5">
                  <button
                    type="button"
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={() => onQuickView(product)}
                    className="border border-paper/25 bg-graphite/30 px-3 py-2 text-[10px] font-bold uppercase tracking-wide2 text-paper backdrop-blur-md transition hover:bg-paper hover:text-graphite md:px-3.5 md:py-2.5"
                  >
                    Quick view
                  </button>
                  {product.configurable && (
                    <button
                      type="button"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={() => onConfigure(product)}
                      className="bg-paper px-3 py-2 text-[10px] font-bold uppercase tracking-wide2 text-graphite transition hover:bg-electric hover:text-white md:px-3.5 md:py-2.5"
                    >
                      Configure
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-start justify-between gap-6 pt-4">
                <p className="line-clamp-2 max-w-[52ch] text-[13px] leading-relaxed text-graphite/55">{product.description}</p>
                <Link href={`/product/${product.slug}`} className="group/link hidden shrink-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide2 sm:inline-flex">
                  <span className="link-line">View object</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5" />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {/* Controls */}
      <div className="container-x mt-6 flex items-center justify-between gap-6">
        <div className="flex flex-1 items-center gap-4">
          <div className="h-px flex-1 bg-graphite/10">
            <div className="h-px bg-electric transition-[width] duration-200" style={{ width: `${Math.max(8, progress * 100)}%` }} />
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40 tabular-nums">
            {String(Math.round(progress * Math.max(0, products.length - 1)) + 1).padStart(2, '0')} / {String(products.length).padStart(2, '0')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => scrollBy(-1)} className="icon-btn border-graphite/15" aria-label="Previous collection piece" data-cursor="hide">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => scrollBy(1)} className="icon-btn border-graphite/15" aria-label="Next collection piece" data-cursor="hide">
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
