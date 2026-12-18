'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, SlidersHorizontal, X } from 'lucide-react';
import type { ProductListResponse, ProductSummary } from '@atelier-zero/shared-types';
import { api } from '@/lib/api';
import { FALLBACK_PRODUCTS } from '@/lib/catalog-fallback';
import { cn } from '@/lib/format';
import { EASE } from '@/lib/motion';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { ProductCard, ProductCardSkeleton } from '@/components/ProductCard';
import { EmptyState } from '@/components/ui';
import { QuickViewModal } from './QuickViewModal';
import {
  PRICE_BANDS,
  SORTS,
  filterAndSortProducts,
  productCategorySlugs,
  type PriceBandId,
  type SortId,
} from './CatalogQuery';

const CATEGORIES = [
  { id: 'all', label: 'All objects' },
  { id: 'lighting', label: 'Lighting' },
  { id: 'furniture', label: 'Furniture' },
  { id: 'objects', label: 'Objects' },
];

export function ShopView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickView, setQuickView] = useState<ProductSummary | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const category = searchParams.get('category') || 'all';
  const band = (searchParams.get('band') as PriceBandId) || 'all';
  const sort = (searchParams.get('sort') as SortId) || 'featured';
  const material = searchParams.get('material') || '';

  useEffect(() => {
    let cancelled = false;
    api<ProductListResponse>('/products?limit=48')
      .then((result) => {
        const items = result?.items ?? [];
        if (!cancelled) setProducts(items.length > 0 ? items : FALLBACK_PRODUCTS);
      })
      .catch(() => {
        if (!cancelled) setProducts(FALLBACK_PRODUCTS);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const isDefault = !value || value === 'all' || (key === 'sort' && value === 'featured') || (key === 'category' && value === 'all');
    if (isDefault) params.delete(key);
    else params.set(key, value);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const filtered = useMemo(
    () => filterAndSortProducts(products, { category, band, material: material || null, sort }),
    [products, category, band, material, sort],
  );

  const materials = useMemo(() => {
    const set = new Set<string>();
    products.forEach((product) => (product.materialNames ?? []).forEach((name) => set.add(name)));
    return [...set].sort();
  }, [products]);

  const activeFilters = [category !== 'all', band !== 'all', Boolean(material)].filter(Boolean).length;
  const clearAll = () => router.replace(pathname, { scroll: false });

  const categoryCount = (id: string) => (id === 'all' ? products.length : products.filter((product) => productCategorySlugs(product).includes(id)).length);

  return (
    <>
      <section className="relative overflow-hidden pb-8 pt-[calc(var(--nav-height)+2.8rem)] md:pb-12 md:pt-[calc(var(--nav-height)+4rem)]">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-60"
          style={{
            background: 'radial-gradient(90% 70% at 82% 0%, #fbfaf7 0%, transparent 60%), linear-gradient(180deg, #eeeae1 0%, #f2efe7 60%)',
          }}
        />
        <div className="container-x">
          <nav className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40" aria-label="Breadcrumb">
            <Link href="/" className="transition hover:text-graphite">Showroom</Link>
            <span>/</span>
            <span className="text-graphite">Collection</span>
          </nav>
          <div className="mt-8 flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <p className="eyebrow">Every object, one atelier</p>
              <h1 className="mt-5 text-[clamp(3.1rem,8vw,8rem)] font-medium leading-[0.84] tracking-[-0.058em]">
                The collection<span className="text-electric">.</span>
                <br />
                <em className="serif font-normal italic">Resolved</em> in full.
              </h1>
            </div>
            <p className="max-w-sm pb-1 text-[14px] leading-relaxed text-graphite/60">
              Lighting, furniture and objects for considered interiors. Each piece is made to order in Lisbon — and the configurable ones are composed by you, in 3D.
            </p>
          </div>
        </div>
      </section>

      {/* Sticky filter bar */}
      <div className="sticky top-[var(--nav-height)] z-40 border-y border-graphite/10 bg-paper/90 backdrop-blur-xl">
        <div className="container-x flex h-[62px] items-center justify-between gap-4">
          <div className="no-scrollbar flex h-full items-center gap-1 overflow-x-auto">
            {CATEGORIES.map((entry) => {
              const active = category === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setParam('category', entry.id)}
                  className={cn(
                    'relative flex h-full shrink-0 items-center gap-2 px-3 text-[11px] font-semibold uppercase tracking-wide2 transition-colors first:pl-0 md:px-5',
                    active ? 'text-graphite' : 'text-graphite/40 hover:text-graphite/75',
                  )}
                >
                  {entry.label}
                  <span className="text-[9px] font-bold tabular-nums text-graphite/30">{String(categoryCount(entry.id)).padStart(2, '0')}</span>
                  {active && <span className="absolute inset-x-3 bottom-0 h-[2px] bg-electric first:left-0 md:inset-x-5" />}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label="Sort objects"
              value={sort}
              onChange={(event) => setParam('sort', event.target.value)}
              className="hidden h-9 cursor-pointer rounded-full border border-graphite/15 bg-transparent px-4 text-[10px] font-semibold uppercase tracking-wide2 text-graphite focus:border-electric focus:outline-none sm:block"
            >
              {SORTS.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.label}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setFiltersOpen((value) => !value)}
              className={cn('chip h-9', filtersOpen || activeFilters > 0 ? 'border-graphite bg-graphite text-paper hover:border-graphite' : '')}
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal className="h-3 w-3" /> Filters {activeFilters > 0 && <span className="text-electric-soft">{activeFilters}</span>}
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {filtersOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="overflow-hidden border-t border-graphite/10 bg-paper"
            >
              <div className="container-x grid gap-6 py-6 sm:grid-cols-3">
                <div>
                  <p className="field-label">Price</p>
                  <div className="flex flex-wrap gap-2">
                    {PRICE_BANDS.map((entry) => (
                      <button key={entry.id} type="button" onClick={() => setParam('band', entry.id)} className={cn('chip', band === entry.id && 'border-graphite bg-graphite text-paper')}>
                        {entry.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="field-label">Sort</p>
                  <select
                    aria-label="Sort objects"
                    value={sort}
                    onChange={(event) => setParam('sort', event.target.value)}
                    className="input h-[38px] py-0 text-[12px] sm:hidden"
                  >
                    {SORTS.map((entry) => (
                      <option key={entry.id} value={entry.id}>{entry.label}</option>
                    ))}
                  </select>
                  <div className="hidden flex-wrap gap-2 sm:flex">
                    {SORTS.map((entry) => (
                      <button key={entry.id} type="button" onClick={() => setParam('sort', entry.id)} className={cn('chip', sort === entry.id && 'border-graphite bg-graphite text-paper')}>
                        {entry.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="field-label">Material</p>
                  {materials.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {materials.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setParam('material', material === name ? '' : name)}
                          className={cn('chip', material === name && 'border-graphite bg-graphite text-paper')}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[12px] text-graphite/40">Material filters appear with the live catalogue.</p>
                  )}
                </div>
                {activeFilters > 0 && (
                  <div className="sm:col-span-3">
                    <button type="button" onClick={clearAll} className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide2 text-electric">
                      <X className="h-3 w-3" /> Clear all filters
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <section className="container-x pb-24 pt-8 md:pb-32 md:pt-12">
        <div className="mb-8 flex items-center justify-between gap-4 text-[11px] text-graphite/45">
          <span className="tabular-nums">
            {loading ? 'Loading objects…' : `${String(filtered.length).padStart(2, '0')} ${filtered.length === 1 ? 'object' : 'objects'}`}
            {category !== 'all' && !loading ? ` in ${CATEGORIES.find((entry) => entry.id === category)?.label ?? category}` : ''}
          </span>
          {activeFilters > 0 && (
            <button type="button" onClick={clearAll} className="link-line inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/55 hover:text-graphite">
              Reset
            </button>
          )}
        </div>

        {loading ? (
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No objects match these filters."
            description="Loosen a filter, or clear them to see the full collection — seven pieces, each made to order."
            action={
              <button type="button" onClick={clearAll} className="btn-primary btn-sm">
                Clear filters <ArrowRight />
              </button>
            }
          />
        ) : (
          <motion.div layout className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((product, index) => (
                <motion.div
                  key={product.id}
                  layout
                  initial={{ opacity: 0, y: 22 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ duration: 0.55, ease: EASE, delay: Math.min(index * 0.04, 0.24) }}
                >
                  <ProductCard product={product} onQuickView={setQuickView} onConfigure={(entry) => router.push(`/configurator?product=${entry.slug}`)} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}

        <div className="mt-20 flex flex-col items-start justify-between gap-6 border-t border-graphite/10 pt-8 md:flex-row md:items-center">
          <div>
            <p className="eyebrow">Need something resolved for your space?</p>
            <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-graphite/60">
              Our studio works with architects and private clients on editions, finishes and one-off commissions. Tell us about the room — we will answer within 48 hours.
            </p>
          </div>
          <Link href="/b2b" className="btn-primary btn-sm shrink-0">
            Start a project <ArrowRight />
          </Link>
        </div>
      </section>

      <SiteFooter />
      <QuickViewModal
        product={quickView}
        onClose={() => setQuickView(null)}
        onConfigure={(slug) => router.push(`/configurator?product=${slug}`)}
      />
    </>
  );
}
