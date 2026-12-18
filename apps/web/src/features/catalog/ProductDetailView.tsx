'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Heart, Minus, Plus, ShieldCheck, ShoppingBag, Sparkles, Truck } from 'lucide-react';
import type { ProductDetail, ProductListResponse, ProductSummary, WishlistDto } from '@atelier-zero/shared-types';
import { Accordion } from '@/components/ui/Accordion';
import { Badge, EmptyState, Spinner } from '@/components/ui';
import { ProductCard } from '@/components/ProductCard';
import { QuickViewModal } from '@/features/catalog/QuickViewModal';
import { productCollection, productSku } from '@/features/catalog/CatalogQuery';
import { useAuth } from '@/components/providers/AuthProvider';
import { useCart } from '@/components/providers/CartProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { api, errorMessage } from '@/lib/api';
import { FALLBACK_PRODUCTS } from '@/lib/catalog-fallback';
import { cn, formatPrice } from '@/lib/format';
import { EASE, VIEWPORT } from '@/lib/motion';

interface ProductDetailViewProps {
  slug: string;
}

export function ProductDetailView({ slug }: ProductDetailViewProps) {
  const router = useRouter();
  const { user } = useAuth();
  const { addItem } = useCart();
  const { notify } = useToast();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [quickView, setQuickView] = useState<ProductSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setProduct(null);
    api<ProductDetail>(`/products/${encodeURIComponent(slug)}`)
      .then((result) => {
        if (cancelled) return;
        setProduct(result);
        const first = result.variants?.find((entry) => entry.isDefault) ?? result.variants?.[0];
        setVariantId(first?.id ?? null);
      })
      .catch(async () => {
        if (cancelled) return;
        // Offline visual fallback: use the local snapshot and its first product detail route if available.
        const fallback = FALLBACK_PRODUCTS.find((entry) => entry.slug === slug);
        if (fallback) {
          setProduct({
            ...fallback,
            story: null,
            specs: {},
            dimensionRules: [],
            options: [],
            compatibilityRules: [],
          });
        } else {
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    api<ProductListResponse>('/products?limit=24')
      .then((result) => {
        if (cancelled) return;
        const items = result?.items ?? [];
        setRelated(items.filter((entry) => entry.slug !== slug).slice(0, 3));
      })
      .catch(() => {
        if (!cancelled) setRelated(FALLBACK_PRODUCTS.filter((entry) => entry.slug !== slug).slice(0, 3));
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!user || !product) {
      setWishlisted(false);
      return;
    }
    let cancelled = false;
    api<WishlistDto>('/wishlist')
      .then((wishlist) => {
        if (!cancelled) setWishlisted(Boolean(wishlist.items?.some((item) => item.productId === product.id)));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user, product]);

  const variant = useMemo(() => product?.variants?.find((entry) => entry.id === variantId) ?? product?.variants?.[0] ?? null, [product, variantId]);

  if (loading) {
    return (
      <div className="container-x grid gap-10 pb-24 pt-[calc(var(--nav-height)+3rem)] lg:grid-cols-2">
        <div className="aspect-[4/5] animate-pulse bg-paper-deep" />
        <div className="space-y-5">
          <div className="h-3 w-28 animate-pulse rounded bg-paper-deep" />
          <div className="h-16 w-4/5 animate-pulse rounded bg-paper-deep" />
          <div className="h-4 w-24 animate-pulse rounded bg-paper-deep" />
          <div className="h-24 w-full animate-pulse rounded bg-paper-deep" />
          <div className="h-12 w-56 animate-pulse rounded-full bg-paper-deep" />
        </div>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="container-x flex min-h-[80vh] flex-col justify-center pb-24 pt-[calc(var(--nav-height)+3rem)]">
        <p className="eyebrow">Object not found</p>
        <h1 className="display mt-6 max-w-[12ch] text-[clamp(3rem,8vw,7rem)]">
          This piece has <em className="serif font-normal italic">left the room.</em>
        </h1>
        <p className="mt-6 max-w-md text-[15px] leading-relaxed text-graphite/60">
          It may have been archived from the collection, or the link could be mistyped. Browse the full collection to find its successor.
        </p>
        <div className="mt-8">
          <Link href="/shop" className="btn-primary">
            <ArrowLeft /> View the collection
          </Link>
        </div>
      </div>
    );
  }

  const price = product.basePrice + (variant?.priceModifier ?? 0);
  const available = variant ? variant.availableStock ?? variant.stock ?? 0 : 0;
  const maxQty = Math.min(10, Math.max(1, available));
  const image = product.imageUrl || '/images/halo-floor-lamp.jpg';
  const specs = Object.entries(product.specs ?? {});
  const optionSummary = (product.options ?? []).map((option) => `${option.label}: ${option.values.map((value) => value.label).join(', ')}`);

  const addToBag = async () => {
    if (!variant) return;
    setAdding(true);
    const result = await addItem({ variantId: variant.id, quantity });
    setAdding(false);
    if (result) {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 2200);
    }
  };

  const toggleWishlist = async () => {
    if (!user) {
      notify('Sign in to keep a wishlist across your visits.', 'info');
      router.push(`/login?next=/product/${product.slug}`);
      return;
    }
    setWishlistBusy(true);
    try {
      if (wishlisted) {
        await api(`/wishlist/items/${product.id}`, { method: 'DELETE' });
        setWishlisted(false);
        notify('Removed from your wishlist.', 'info');
      } else {
        await api('/wishlist/items', { method: 'POST', body: { productId: product.id } });
        setWishlisted(true);
        notify('Saved to your wishlist.', 'success');
      }
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setWishlistBusy(false);
    }
  };

  return (
    <>
      <div className="container-x pb-24 pt-[calc(var(--nav-height)+1.8rem)] md:pb-32">
        <nav className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40" aria-label="Breadcrumb">
          <Link href="/" className="transition hover:text-graphite">Showroom</Link>
          <span>/</span>
          <Link href="/shop" className="transition hover:text-graphite">Collection</Link>
          <span>/</span>
          <span className="text-graphite">{product.name}</span>
        </nav>

        <div className="mt-6 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          {/* Gallery */}
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
            <div className="relative aspect-[4/5] overflow-hidden bg-paper-deep lg:sticky lg:top-[calc(var(--nav-height)+1.5rem)]">
              <img src={image} alt={product.name} className="h-full w-full object-cover" />
              <div className="absolute left-5 top-5 flex flex-wrap gap-2">
                <span className="rounded-full bg-paper/90 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wide2 backdrop-blur-sm">{productCollection(product)}</span>
                {product.configurable && <span className="rounded-full bg-electric px-3 py-1.5 text-[9px] font-bold uppercase tracking-wide2 text-white">Configure in 3D</span>}
              </div>
              {product.story && (
                <div className="absolute inset-x-0 bottom-0 hidden bg-gradient-to-t from-graphite/75 via-graphite/25 to-transparent p-7 pt-20 text-paper lg:block">
                  <p className="serif max-w-[24ch] text-2xl leading-[1.05]">{product.story}</p>
                </div>
              )}
            </div>
            {product.gallery && product.gallery.length > 0 && (
              <div className="mt-3 grid grid-cols-4 gap-3">
                {product.gallery.slice(0, 4).map((source, index) => (
                  <div key={`${source}-${index}`} className="relative aspect-square overflow-hidden bg-paper-deep">
                    <img src={source} alt={`${product.name} detail ${index + 1}`} className="h-full w-full object-cover transition duration-700 hover:scale-105" />
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* Details */}
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 }} className="lg:pt-2">
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/45">{productSku(product)} · {productCollection(product)}</p>
                <h1 className="mt-3 text-[clamp(2.4rem,4.8vw,4.4rem)] font-medium leading-[0.9] tracking-[-0.052em]">{product.name}</h1>
              </div>
              <button
                type="button"
                onClick={() => void toggleWishlist()}
                disabled={wishlistBusy}
                className={cn('icon-btn mt-1 shrink-0 border-graphite/15', wishlisted && 'border-electric bg-electric text-white hover:border-electric hover:bg-electric')}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                aria-pressed={wishlisted}
              >
                {wishlistBusy ? <Spinner className="h-4 w-4" /> : <Heart className={cn('h-4 w-4', wishlisted && 'fill-current')} />}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap items-end gap-x-4 gap-y-2">
              <p className="text-[28px] font-semibold leading-none tracking-[-0.04em] tabular-nums">{formatPrice(price, product.currency || 'EUR')}</p>
              {product.configurable && <span className="text-[11px] uppercase tracking-wide2 text-graphite/40">Base price · final price set in configurator</span>}
              <span className="text-[11px] text-graphite/40">incl. taxes</span>
            </div>

            <p className="mt-6 text-[15px] leading-relaxed text-graphite/65">{product.description}</p>
            {product.story && <p className="mt-4 border-l-2 border-electric/40 pl-4 text-[13px] italic leading-relaxed text-graphite/55">{product.story}</p>}

            {product.configurable ? (
              <div className="mt-8 border border-graphite/12 bg-paper-deep/50 p-6">
                <div className="flex items-center gap-2 text-electric">
                  <Sparkles className="h-4 w-4" />
                  <p className="text-[10px] font-bold uppercase tracking-wide2">Made to your specification</p>
                </div>
                <p className="mt-3 text-[13px] leading-relaxed text-graphite/65">
                  Open the 3D configurator to choose materials, finishes, dimensions and lighting presets. The studio server prices and validates every combination in real time — then add your composition to the cart.
                </p>
                {optionSummary.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-[12px] leading-relaxed text-graphite/55">
                    {optionSummary.slice(0, 4).map((line) => (
                      <li key={line} className="flex gap-2">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-electric" />
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
                <Link href={`/configurator?product=${product.slug}`} className="btn-electric mt-6 w-full" data-cursor="configure">
                  Configure in 3D <ArrowRight />
                </Link>
                <p className="mt-3 text-center text-[10px] uppercase tracking-wide2 text-graphite/40">Live price · saved to your account · unique share link</p>
              </div>
            ) : (
              <div className="mt-8">
                {product.variants && product.variants.length > 1 && (
                  <div>
                    <p className="field-label">Variant</p>
                    <div className="flex flex-wrap gap-2">
                      {product.variants.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setVariantId(entry.id);
                            setQuantity(1);
                          }}
                          className={cn('chip', variantId === entry.id ? 'border-graphite bg-graphite text-paper hover:border-graphite' : '')}
                        >
                          {entry.name}
                          {entry.priceModifier !== 0 && <span className="opacity-60">{entry.priceModifier > 0 ? '+' : ''}{formatPrice(entry.priceModifier, product.currency || 'EUR')}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center border border-graphite/20">
                    <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="flex h-[46px] w-[46px] items-center justify-center text-graphite/60 transition hover:bg-paper-deep" aria-label="Decrease quantity">
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                    <button type="button" onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))} disabled={quantity >= maxQty} className="flex h-[46px] w-[46px] items-center justify-center text-graphite/60 transition hover:bg-paper-deep disabled:opacity-30" aria-label="Increase quantity">
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button type="button" onClick={() => void addToBag()} disabled={available <= 0 || adding || added || !variant} className="btn-primary min-w-[220px] flex-1 py-3.5">
                    {adding ? <Spinner /> : added ? <Check /> : <ShoppingBag />}
                    {added ? 'Added to selection' : available <= 0 ? 'Currently unavailable' : 'Add to selection'}
                  </button>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[11px]">
                  {available > 0 ? (
                    <>
                      <span className={cn('h-1.5 w-1.5 rounded-full', available <= 4 ? 'bg-amber-500' : 'bg-emerald-600')} />
                      <span className="text-graphite/55">{available <= 4 ? `Only ${available} available — atelier slots are limited` : 'In stock · ready for atelier scheduling'}</span>
                    </>
                  ) : (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-oxide" />
                      <span className="text-oxide">Out of stock — contact the studio for the next edition</span>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="mt-8 grid grid-cols-3 gap-4 border-y border-graphite/10 py-5">
              {[
                { icon: Truck, title: 'White-glove delivery', text: 'Complimentary over €1,500' },
                { icon: ShieldCheck, title: '10-year guarantee', text: 'Parts and craft' },
                { icon: Sparkles, title: 'Made to order', text: product.leadTimeDays ? `${product.leadTimeDays} days in Lisbon` : 'In our Lisbon atelier' },
              ].map((entry) => (
                <div key={entry.title} className="flex flex-col gap-2">
                  <entry.icon className="h-4 w-4 text-electric" strokeWidth={1.6} />
                  <p className="text-[11px] font-semibold leading-tight tracking-[-0.01em]">{entry.title}</p>
                  <p className="text-[10px] leading-snug text-graphite/45">{entry.text}</p>
                </div>
              ))}
            </div>

            <Accordion
              className="mt-2"
              defaultOpenId="specs"
              items={[
                ...(specs.length > 0
                  ? [
                      {
                        id: 'specs',
                        title: 'Dimensions & specifications',
                        content: (
                          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                            {specs.map(([key, value]) => (
                              <div key={key} className="flex justify-between gap-4 border-b border-graphite/5 py-1.5">
                                <dt className="text-graphite/45">{key}</dt>
                                <dd className="text-right text-graphite">{value}</dd>
                              </div>
                            ))}
                          </dl>
                        ),
                      },
                    ]
                  : []),
                {
                  id: 'materials',
                  title: 'Materials & finish',
                  content: (
                    <div className="space-y-2">
                      {optionSummary.length > 0 ? (
                        optionSummary.map((line) => <p key={line}>{line}</p>)
                      ) : (
                        <p>Brushed aluminium, solid walnut, hand-cast brass and opal glass — selected for how they age. Material samples are sent on request at no charge.</p>
                      )}
                      <p>Every piece is finished and inspected by hand in our Lisbon atelier. Natural variation in timber grain and brushed metal is part of the piece.</p>
                    </div>
                  ),
                },
                {
                  id: 'delivery',
                  title: 'Delivery, lead time & returns',
                  content: (
                    <div className="space-y-2">
                      <p>Each object is made to order. Current lead time is {product.leadTimeDays || 42} days, plus transit. White-glove delivery is complimentary for orders over €1,500; below that a fixed contribution applies at checkout.</p>
                      <p>Configured pieces are made specifically for you. If something is not right, contact the studio within 14 days of delivery and we will repair, refinish or replace it.</p>
                    </div>
                  ),
                },
                {
                  id: 'care',
                  title: 'Care & guarantee',
                  content: (
                    <p>Dust with a soft dry cloth. For walnut, re-oil once a year with a natural hardwax oil; for brushed metal, wipe along the grain. Every piece carries a 10-year guarantee covering structure, finish and spare parts.</p>
                  ),
                },
              ]}
            />
          </motion.div>
        </div>

        {related.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT}
            transition={{ duration: 0.8, ease: EASE }}
            className="mt-24 md:mt-32"
          >
            <div className="flex items-end justify-between gap-6">
              <div>
                <p className="eyebrow">Continue the composition</p>
                <h2 className="mt-4 text-[clamp(2rem,4vw,3.6rem)] font-medium leading-[0.9] tracking-[-0.05em]">
                  Complete the <em className="serif font-normal italic">room.</em>
                </h2>
              </div>
              <Link href="/shop" className="hidden items-center gap-2 text-[11px] font-semibold uppercase tracking-wide2 sm:inline-flex">
                <span className="link-line">All objects</span> <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((entry) => (
                <ProductCard key={entry.id} product={entry} onQuickView={setQuickView} onConfigure={(item) => router.push(`/configurator?product=${item.slug}`)} />
              ))}
            </div>
          </motion.section>
        )}

        <div className="mt-20 flex items-center justify-between gap-4 border-t border-graphite/10 pt-6">
          <Link href="/shop" className="group inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide2">
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            <span className="link-line">Back to the collection</span>
          </Link>
          <Link href="/configurator" className="btn-outline btn-sm">
            Open the 3D configurator <ArrowRight />
          </Link>
        </div>
      </div>

      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} onConfigure={(nextSlug) => router.push(`/configurator?product=${nextSlug}`)} />
    </>
  );
}
