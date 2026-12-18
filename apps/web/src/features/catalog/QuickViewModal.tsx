'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Check, Minus, Plus, ShoppingBag } from 'lucide-react';
import type { ProductSummary } from '@atelier-zero/shared-types';
import { Modal, Spinner } from '@/components/ui';
import { useCart } from '@/components/providers/CartProvider';
import { formatPrice } from '@/lib/format';
import { productCollection, productSku } from './CatalogQuery';

interface QuickViewModalProps {
  product: ProductSummary | null;
  onClose: () => void;
  onConfigure?: (slug: string) => void;
}

export function QuickViewModal({ product, onClose, onConfigure }: QuickViewModalProps) {
  const { addItem } = useCart();
  const [variantId, setVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const first = product?.variants?.find((entry) => entry.isDefault) ?? product?.variants?.[0];
    setVariantId(first?.id ?? null);
    setQuantity(1);
    setAdded(false);
  }, [product]);

  if (!product) return null;

  const variant = product.variants?.find((entry) => entry.id === variantId) ?? product.variants?.[0];
  const price = (product.basePrice ?? 0) + (variant?.priceModifier ?? 0);
  const available = variant ? variant.availableStock ?? variant.stock ?? 0 : 0;
  const maxQty = Math.min(10, Math.max(1, available));
  const canAdd = !product.configurable && Boolean(variant) && available > 0;

  const addToBag = async () => {
    if (!variant) return;
    setAdding(true);
    const result = await addItem({ variantId: variant.id, quantity });
    setAdding(false);
    if (result) {
      setAdded(true);
      window.setTimeout(() => onClose(), 650);
    }
  };

  return (
    <Modal open={Boolean(product)} onClose={onClose} title={product.name} eyebrow={`${productSku(product)} · ${productCollection(product)}`} size="lg">
      <div className="grid gap-8 md:grid-cols-[0.9fr_1.1fr] md:gap-10">
        <div className="relative aspect-[4/5] overflow-hidden bg-paper-deep">
          <img src={product.imageUrl || '/images/halo-floor-lamp.jpg'} alt={product.name} className="h-full w-full object-cover" />
          {product.configurable && (
            <span className="absolute left-4 top-4 rounded-full bg-paper/90 px-3 py-1 text-[9px] font-bold uppercase tracking-wide2">3D configurable</span>
          )}
        </div>
        <div className="flex flex-col">
          <p className="text-[15px] leading-relaxed text-graphite/65">{product.description}</p>
          <div className="mt-6 flex items-baseline gap-2">
            <span className="text-2xl font-semibold tracking-[-0.03em] tabular-nums">{formatPrice(price, product.currency || 'EUR')}</span>
            <span className="text-[11px] text-graphite/45">incl. taxes</span>
          </div>

          {!product.configurable ? (
            <>
              {product.variants && product.variants.length > 1 && (
                <div className="mt-7">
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
                        className={`chip ${variantId === entry.id ? 'border-graphite bg-graphite text-paper' : ''}`}
                      >
                        {entry.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center border border-graphite/15">
                  <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="flex h-11 w-11 items-center justify-center text-graphite/60 transition hover:bg-paper-deep" aria-label="Decrease quantity">
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-9 text-center text-sm font-semibold tabular-nums">{quantity}</span>
                  <button type="button" onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))} disabled={quantity >= maxQty} className="flex h-11 w-11 items-center justify-center text-graphite/60 transition hover:bg-paper-deep disabled:opacity-30" aria-label="Increase quantity">
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button type="button" onClick={() => void addToBag()} disabled={!canAdd || adding || added} className="btn-primary flex-1 disabled:cursor-not-allowed disabled:opacity-40">
                  {adding ? <Spinner /> : added ? <Check /> : <ShoppingBag />}
                  {added ? 'Added to selection' : available <= 0 ? 'Currently unavailable' : 'Add to selection'}
                </button>
              </div>
              {available > 0 && available <= 4 && (
                <p className="mt-3 text-[11px] font-medium text-amber-700">Only {available} left in this edition — atelier slots are limited.</p>
              )}
            </>
          ) : (
            <div className="mt-7 border border-electric/20 bg-electric/[0.04] p-5">
              <p className="text-[10px] font-bold uppercase tracking-wide2 text-electric">Compose it in 3D</p>
              <p className="mt-2 text-[13px] leading-relaxed text-graphite/65">
                This piece is made to order. Choose material, finish, dimensions and lighting in the configurator — pricing updates live and every detail is validated by our studio.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onConfigure?.(product.slug);
                }}
                className="btn-electric btn-sm mt-5"
              >
                Open configurator <ArrowRight />
              </button>
            </div>
          )}

          <div className="mt-8 space-y-2 border-t border-graphite/10 pt-5 text-[12px] text-graphite/55">
            <p className="flex justify-between gap-4"><span>Lead time</span><span className="text-graphite">{product.leadTimeDays ? `${product.leadTimeDays} days, made to order` : '6–8 weeks, made to order'}</span></p>
            <p className="flex justify-between gap-4"><span>Delivery</span><span className="text-graphite">White-glove, complimentary over €1,500</span></p>
            <p className="flex justify-between gap-4"><span>Guarantee</span><span className="text-graphite">10 years, parts and craft</span></p>
          </div>
          <Link href={`/product/${product.slug}`} className="group mt-6 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide2" onClick={onClose}>
            <span className="link-line">View full details</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </Modal>
  );
}
