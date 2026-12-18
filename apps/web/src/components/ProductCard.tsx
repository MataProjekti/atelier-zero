'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { ProductSummary } from '@atelier-zero/shared-types';
import { formatPrice } from '@/lib/format';
import { productCollection, productSku } from '@/features/catalog/CatalogQuery';

interface ProductCardProps {
  product: ProductSummary;
  index?: number;
  onQuickView?: (product: ProductSummary) => void;
  onConfigure?: (product: ProductSummary) => void;
  compact?: boolean;
}

export function ProductCard({ product, onQuickView, onConfigure, compact = false }: ProductCardProps) {
  const image = product.imageUrl || '/images/halo-floor-lamp.jpg';
  return (
    <article className="group relative flex flex-col">
      <Link href={`/product/${product.slug}`} className="relative block overflow-hidden bg-paper-deep" data-cursor="view" aria-label={product.name}>
        <div className={`relative w-full ${compact ? 'aspect-[4/5]' : 'aspect-[4/5]'}`}>
          <img
            src={image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-[1100ms] ease-architectural group-hover:scale-[1.045]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-graphite/35 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
          <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
            {product.configurable && (
              <span className="rounded-full bg-paper/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide2 text-graphite backdrop-blur-sm">3D Configurable</span>
            )}
            {!product.configurable && product.isFeatured && (
              <span className="rounded-full bg-paper/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide2 text-graphite backdrop-blur-sm">Studio piece</span>
            )}
          </div>
          <span className="absolute right-4 top-4 flex h-9 w-9 -translate-y-1 items-center justify-center rounded-full bg-paper text-graphite opacity-0 transition-all duration-400 ease-architectural group-hover:translate-y-0 group-hover:opacity-100">
            <ArrowUpRight className="h-4 w-4" />
          </span>
          {/* Hover actions */}
          <div className="absolute inset-x-3 bottom-3 flex translate-y-3 gap-2 opacity-0 transition-all duration-400 ease-architectural group-hover:translate-y-0 group-hover:opacity-100">
            {onQuickView && (
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  onQuickView(product);
                }}
                className="flex-1 border border-white/15 bg-paper/95 px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide2 text-graphite backdrop-blur-md transition hover:bg-paper"
              >
                Quick view
              </button>
            )}
            {product.configurable && onConfigure && (
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  onConfigure(product);
                }}
                className="flex-1 bg-graphite px-3 py-2.5 text-[10px] font-bold uppercase tracking-wide2 text-paper transition hover:bg-electric"
              >
                Configure
              </button>
            )}
          </div>
        </div>
      </Link>
      <div className="flex items-start justify-between gap-4 pt-4">
        <div className="min-w-0">
          <p className="text-[9px] font-semibold uppercase tracking-micro text-graphite/40">
            {productSku(product)} · {productCollection(product)}
          </p>
          <h3 className="mt-1.5 truncate text-[15px] font-medium tracking-[-0.02em]">
            <Link href={`/product/${product.slug}`} className="transition-colors hover:text-electric">
              {product.name}
            </Link>
          </h3>
          <p className="mt-1.5 line-clamp-1 text-[12px] leading-relaxed text-graphite/50">{product.description}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[13px] font-semibold tabular-nums">{formatPrice(product.basePrice, product.currency || 'EUR')}</p>
          {product.configurable && <p className="mt-1 text-[10px] text-graphite/40">from</p>}
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[4/5] w-full bg-paper-deep" />
      <div className="mt-4 h-2.5 w-24 rounded bg-paper-deep" />
      <div className="mt-3 h-4 w-2/3 rounded bg-paper-deep" />
      <div className="mt-3 h-3 w-1/3 rounded bg-paper-deep" />
    </div>
  );
}
