'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '@/components/providers/CartProvider';
import { formatPrice } from '@/lib/format';
import { drawerMotion } from '@/lib/motion';
import { Spinner } from '@/components/ui';

export function CartDrawer() {
  const { cart, isOpen, setOpen, updateItem, removeItem, loading } = useCart();
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [isOpen, setOpen]);

  const items = cart?.items ?? [];
  const hasStockIssue = items.some((item) => item.availability === 'OUT_OF_STOCK');
  const shipping = (cart?.subtotal ?? 0) >= 1500 || items.length === 0 ? 0 : 60;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9600] flex justify-end">
          <motion.button
            type="button"
            aria-label="Close cart"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full bg-graphite/50 backdrop-blur-[3px]"
          />
          <motion.aside
            {...drawerMotion}
            role="dialog"
            aria-modal="true"
            aria-label="Your selection"
            className="relative z-10 flex h-full w-full max-w-[460px] flex-col border-l border-graphite/10 bg-paper shadow-drawer"
          >
            <div className="flex items-center justify-between border-b border-graphite/10 px-6 py-5">
              <div className="flex items-baseline gap-3">
                <h2 className="text-lg font-medium tracking-[-0.03em]">Your selection</h2>
                <span className="text-[11px] tabular-nums text-graphite/45">
                  {cart?.itemCount ?? 0} {cart?.itemCount === 1 ? 'piece' : 'pieces'}
                </span>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="icon-btn -mr-2" aria-label="Close cart" data-cursor="close">
                <X className="h-4 w-4" />
              </button>
            </div>

            {items.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-graphite/15 text-graphite/45">
                  <ShoppingBag className="h-6 w-6" strokeWidth={1.4} />
                </span>
                <p className="serif mt-6 text-4xl">Nothing selected yet.</p>
                <p className="mt-3 max-w-[260px] text-sm leading-relaxed text-graphite/55">
                  Explore the collection, or compose your own fixture in the 3D configurator.
                </p>
                <div className="mt-7 flex flex-col gap-2.5">
                  <Link href="/shop" onClick={() => setOpen(false)} className="btn-primary btn-sm">
                    Explore the collection <ArrowRight />
                  </Link>
                  <Link href="/configurator" onClick={() => setOpen(false)} className="btn-outline btn-sm">
                    Open the configurator
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="no-scrollbar flex-1 overflow-y-auto px-6 py-5">
                  <ul className="divide-y divide-graphite/10">
                    {items.map((item) => (
                      <li key={item.id} className="flex gap-4 py-5 first:pt-0">
                        <Link href={`/product/${item.productSlug}`} onClick={() => setOpen(false)} className="relative block h-[112px] w-[88px] shrink-0 overflow-hidden bg-paper-deep">
                          {item.productImageUrl ? (
                            <img src={item.productImageUrl} alt={item.productName} className="h-full w-full object-cover transition duration-700 hover:scale-105" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[9px] uppercase tracking-wide2 text-graphite/35">ATELIER</span>
                          )}
                          {item.configurationId && (
                            <span className="absolute left-1.5 top-1.5 bg-electric px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide2 text-white">3D</span>
                          )}
                        </Link>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <Link href={`/product/${item.productSlug}`} onClick={() => setOpen(false)} className="block truncate text-sm font-semibold tracking-[-0.01em] hover:text-electric">
                                {item.productName}
                              </Link>
                              <p className="mt-0.5 text-[11px] text-graphite/45">{item.variantName !== 'Standard' ? item.variantName : item.sku}</p>
                            </div>
                            <button type="button" onClick={() => void removeItem(item.id)} className="text-graphite/35 transition hover:text-oxide" aria-label={`Remove ${item.productName}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {item.configurationSummary && (
                            <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-graphite/55">{item.configurationSummary}</p>
                          )}
                          {item.availability === 'OUT_OF_STOCK' && (
                            <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide2 text-oxide">Unavailable — remove to continue</p>
                          )}
                          {item.availability === 'LOW_STOCK' && (
                            <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide2 text-amber-700">Only {item.availableStock} available</p>
                          )}
                          <div className="mt-auto flex items-end justify-between pt-3">
                            <div className="inline-flex items-center border border-graphite/15">
                              <button
                                type="button"
                                className="flex h-8 w-8 items-center justify-center text-graphite/60 transition hover:bg-graphite hover:text-paper disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-graphite/60"
                                onClick={() => void updateItem(item.id, item.quantity - 1)}
                                disabled={item.quantity <= 1 || loading}
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-8 text-center text-xs font-semibold tabular-nums">
                                {loading ? <Spinner className="h-3 w-3" /> : item.quantity}
                              </span>
                              <button
                                type="button"
                                className="flex h-8 w-8 items-center justify-center text-graphite/60 transition hover:bg-graphite hover:text-paper disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-graphite/60"
                                onClick={() => void updateItem(item.id, item.quantity + 1)}
                                disabled={item.quantity >= Math.min(10, item.availableStock) || loading}
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="text-sm font-semibold tabular-nums">{formatPrice(item.lineTotal, cart?.currency)}</span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-graphite/10 bg-paper-deep/50 px-6 pb-6 pt-5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-graphite/60">Subtotal</span>
                    <span className="text-lg font-semibold tabular-nums">{formatPrice(cart?.subtotal ?? 0, cart?.currency)}</span>
                  </div>
                  <p className="mt-1.5 flex items-center justify-between text-[11px] text-graphite/50">
                    <span>White-glove delivery</span>
                    <span>{shipping === 0 ? 'Complimentary' : formatPrice(shipping, cart?.currency)}</span>
                  </p>
                  {hasStockIssue && (
                    <p className="mt-3 border border-oxide/20 bg-oxide/5 px-3 py-2 text-[11px] leading-relaxed text-oxide">
                      One or more pieces are unavailable. Remove them to continue to checkout.
                    </p>
                  )}
                  <Link
                    href={hasStockIssue ? '#' : '/checkout'}
                    onClick={(event) => {
                      if (hasStockIssue) event.preventDefault();
                      else setOpen(false);
                    }}
                    aria-disabled={hasStockIssue}
                    className={`btn-electric mt-5 w-full ${hasStockIssue ? 'pointer-events-none opacity-40' : ''}`}
                  >
                    Continue to checkout <ArrowRight />
                  </Link>
                  <p className="mt-3 text-center text-[10px] leading-relaxed text-graphite/40">
                    Taxes included. Every piece is made to order in our Lisbon studio.
                  </p>
                </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
