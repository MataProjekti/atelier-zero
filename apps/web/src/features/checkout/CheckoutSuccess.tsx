'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, Package, Sparkles, Truck } from 'lucide-react';
import type { OrderDto } from '@atelier-zero/shared-types';
import { Badge, Spinner } from '@/components/ui';
import { useAuth } from '@/components/providers/AuthProvider';
import { api, errorMessage } from '@/lib/api';
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL, formatDate, formatPrice } from '@/lib/format';
import { EASE } from '@/lib/motion';

const STEPS = [
  { title: 'Order confirmed', text: 'Payment received. Your pieces are scheduled into the atelier.', icon: Check },
  { title: 'In the atelier', text: 'Machining, hand-finishing and 48-hour light soak.', icon: Sparkles },
  { title: 'White-glove delivery', text: 'Our team books a delivery window and installs each piece.', icon: Truck },
];

export function CheckoutSuccess() {
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const orderId = searchParams.get('order') ?? searchParams.get('orderId') ?? '';
  const number = searchParams.get('number') ?? '';
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(Boolean(orderId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!orderId) {
      setLoading(false);
      setError('No order reference was provided.');
      return;
    }
    let cancelled = false;
    let token: string | undefined;
    try {
      const raw = window.sessionStorage.getItem(`az_checkout_${orderId}`);
      if (raw) token = (JSON.parse(raw) as { orderToken?: string }).orderToken ?? undefined;
    } catch {
      token = undefined;
    }
    setLoading(true);
    api<OrderDto>(`/orders/${encodeURIComponent(orderId)}`, {
      headers: token ? { 'x-order-token': token } : undefined,
    })
      .then((result) => {
        if (!cancelled) {
          setOrder(result);
          setError(null);
        }
      })
      .catch((reason) => {
        if (!cancelled) setError(errorMessage(reason));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, authLoading, user?.id]);

  return (
    <div className="container-x pb-24 pt-[calc(var(--nav-height)+2.8rem)] md:pb-32 md:pt-[calc(var(--nav-height)+4rem)]">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-electric text-white">
            <Check className="h-4 w-4" />
          </span>
          <p className="eyebrow">Order confirmed</p>
        </div>
        <h1 className="mt-7 max-w-[13ch] text-[clamp(3rem,8vw,8rem)] font-medium leading-[0.84] tracking-[-0.058em]">
          Thank you. It is in our <em className="serif font-normal italic">hands.</em>
        </h1>
        <p className="mt-7 max-w-xl text-[15px] leading-relaxed text-graphite/60">
          {order
            ? `Order ${order.orderNumber} is confirmed and ${order.email} has received a receipt. Every piece is made to order in Lisbon — we will write when it enters the atelier and again when a delivery window is ready.`
            : 'Your order has been received. A receipt is on its way to your inbox, and the studio will write when your pieces enter the atelier.'}
        </p>
      </motion.div>

      <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}>
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-4 border border-graphite/10 bg-white/40 py-20">
              <Spinner className="h-6 w-6 text-electric" />
              <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">Retrieving your order…</p>
            </div>
          ) : order ? (
            <div className="border border-graphite/10 bg-white/40">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-graphite/10 p-6 md:p-7">
                <div>
                  <p className="label text-graphite/40">Order</p>
                  <p className="mt-2 text-[22px] font-medium tracking-[-0.03em]">{order.orderNumber}</p>
                  <p className="mt-1 text-[11px] text-graphite/45">Placed {formatDate(order.createdAt)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={order.status === 'CANCELLED' ? 'red' : 'green'}>{ORDER_STATUS_LABEL[order.status] ?? order.status}</Badge>
                  {order.payment && <Badge tone={order.payment.status === 'PAID' ? 'blue' : 'neutral'}>{PAYMENT_STATUS_LABEL[order.payment.status] ?? order.payment.status}</Badge>}
                </div>
              </div>

              <ul className="divide-y divide-graphite/10 px-6 md:px-7">
                {order.items.map((item) => (
                  <li key={item.id} className="flex gap-4 py-5">
                    <div className="relative h-[96px] w-[76px] shrink-0 overflow-hidden bg-paper-deep">
                      {item.productImageUrl ? (
                        <img src={item.productImageUrl} alt={item.productName} className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[8px] uppercase tracking-wide2 text-graphite/35">ATELIER</span>
                      )}
                      {item.configurationId && <span className="absolute left-1 top-1 bg-electric px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide2 text-white">3D</span>}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <Link href={`/product/${item.productSlug}`} className="truncate text-[14px] font-semibold tracking-[-0.01em] transition hover:text-electric">
                          {item.productName}
                        </Link>
                        <span className="shrink-0 text-[13px] font-semibold tabular-nums">{formatPrice(item.lineTotal, order.currency)}</span>
                      </div>
                      <p className="mt-0.5 text-[10px] text-graphite/40">{item.sku} · Qty {item.quantity}</p>
                      {item.configurationSummary && <p className="mt-2 text-[11px] leading-relaxed text-graphite/55">{item.configurationSummary}</p>}
                      {item.configurationVersion && <p className="mt-1 text-[9px] uppercase tracking-wide2 text-graphite/35">Configuration v{item.configurationVersion}</p>}
                    </div>
                  </li>
                ))}
              </ul>

              <div className="grid gap-6 border-t border-graphite/10 p-6 sm:grid-cols-2 md:p-7">
                <div>
                  <p className="label text-graphite/40">Deliver to</p>
                  <address className="mt-3 text-[13px] not-italic leading-relaxed text-graphite/65">
                    {order.shippingAddress.fullName}
                    <br />
                    {order.shippingAddress.street}
                    {order.shippingAddress.line2 ? <><br />{order.shippingAddress.line2}</> : null}
                    <br />
                    {order.shippingAddress.postalCode} {order.shippingAddress.city}
                    <br />
                    {order.shippingAddress.country}
                    {order.shippingAddress.phone ? <><br />{order.shippingAddress.phone}</> : null}
                  </address>
                </div>
                <div className="sm:text-right">
                  <p className="label text-graphite/40">Summary</p>
                  <div className="mt-3 space-y-1.5 text-[13px] text-graphite/55">
                    <p className="flex justify-between gap-6 sm:justify-end"><span>Subtotal</span><span className="tabular-nums text-graphite">{formatPrice(order.subtotal, order.currency)}</span></p>
                    <p className="flex justify-between gap-6 sm:justify-end"><span>Delivery</span><span className="tabular-nums text-graphite">{order.shipping === 0 ? 'Complimentary' : formatPrice(order.shipping, order.currency)}</span></p>
                    <p className="flex justify-between gap-6 border-t border-graphite/10 pt-2 sm:justify-end">
                      <span className="font-semibold text-graphite">Total paid</span>
                      <span className="text-[17px] font-semibold tabular-nums text-graphite">{formatPrice(order.total, order.currency)}</span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-graphite/10 bg-white/40 p-7">
              <p className="text-[15px] font-semibold tracking-[-0.02em]">Your order is confirmed{number ? ` — ${number}` : ''}.</p>
              <p className="mt-3 text-[13px] leading-relaxed text-graphite/55">
                We could not retrieve the full order summary on this device ({error ?? 'no order reference'}). Your confirmation email contains every detail, and signed-in orders are always available in your account.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href={user ? '/account?tab=orders' : '/login?next=%2Faccount%3Ftab%3Dorders'} className="btn-primary btn-sm">
                  View my orders <ArrowRight />
                </Link>
              </div>
            </div>
          )}

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="border-t border-graphite/12 pt-4">
                <div className="flex items-center gap-2">
                  <step.icon className={index === 0 ? 'h-4 w-4 text-electric' : 'h-4 w-4 text-graphite/35'} strokeWidth={1.7} />
                  <p className="text-[10px] font-bold uppercase tracking-wide2 text-graphite/40">0{index + 1}</p>
                </div>
                <p className="mt-2 text-[13px] font-semibold tracking-[-0.01em]">{step.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-graphite/45">{step.text}</p>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.aside
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.2 }}
          className="border border-graphite/10 bg-paper-deep/40 p-6 md:p-8"
        >
          <Package className="h-5 w-5 text-electric" strokeWidth={1.6} />
          <h2 className="serif mt-5 text-[34px] leading-[0.98] tracking-[-0.01em]">What happens next.</h2>
          <ul className="mt-6 space-y-4 text-[13px] leading-relaxed text-graphite/60">
            <li className="flex gap-3"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-electric" />A receipt and order summary arrive by email immediately.</li>
            <li className="flex gap-3"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-electric" />The atelier schedules your pieces within two working days and confirms the lead time.</li>
            <li className="flex gap-3"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-electric" />Before dispatch we send a delivery window; white-glove install is included on configured and large pieces.</li>
            <li className="flex gap-3"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-electric" />Keep the order link in your confirmation email to track status, or sign in to see it under your account.</li>
          </ul>
          <div className="mt-8 flex flex-col gap-2.5">
            {user && (
              <Link href="/account?tab=orders" className="btn-primary btn-sm w-full">
                Track in your account <ArrowUpRight />
              </Link>
            )}
            <Link href="/shop" className="btn-outline btn-sm w-full">
              Continue exploring <ArrowRight />
            </Link>
            <Link href="/configurator" className="btn-outline btn-sm w-full">
              Compose another piece
            </Link>
          </div>
          <p className="mt-6 border-t border-graphite/10 pt-4 text-[11px] leading-relaxed text-graphite/45">
            Questions about this order? Write to <a href="mailto:studio@atelierzero.studio" className="link-line text-graphite">studio@atelierzero.studio</a> with your order number.
          </p>
        </motion.aside>
      </div>
    </div>
  );
}
