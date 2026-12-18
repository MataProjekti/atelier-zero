'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, CreditCard, Lock, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import type { AddressDto, CheckoutRequest, CheckoutResponse, OrderAddress } from '@atelier-zero/shared-types';
import { useAuth } from '@/components/providers/AuthProvider';
import { useCart } from '@/components/providers/CartProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { EmptyState, Spinner } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { cn, formatPrice } from '@/lib/format';
import { EASE } from '@/lib/motion';

interface FormState {
  email: string;
  fullName: string;
  street: string;
  line2: string;
  city: string;
  postalCode: string;
  country: string;
  phone: string;
}

const EMPTY_FORM: FormState = {
  email: '',
  fullName: '',
  street: '',
  line2: '',
  city: '',
  postalCode: '',
  country: 'Portugal',
  phone: '',
};

function makeIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `chk_${crypto.randomUUID()}`;
  } catch {
    // Fall through to the time-based key.
  }
  return `chk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function CheckoutView() {
  const router = useRouter();
  const { user } = useAuth();
  const { cart, loading: cartLoading, refresh } = useCart();
  const { notify } = useToast();

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saveAddress, setSaveAddress] = useState(true);
  const [addresses, setAddresses] = useState<AddressDto[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [order, setOrder] = useState<CheckoutResponse | null>(null);
  const [paying, setPaying] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const idempotencyRef = useRef<string>('');

  const items = cart?.items ?? [];
  const cartSignature = `${cart?.id ?? 'none'}:${items.map((item) => `${item.id}x${item.quantity}`).join(',')}`;

  // Prefill identity from the signed-in user.
  useEffect(() => {
    if (!user) return;
    setForm((previous) => ({
      ...previous,
      email: previous.email || user.email,
      fullName: previous.fullName || user.name || '',
      phone: previous.phone || user.phone || '',
    }));
  }, [user]);

  // Saved addresses for signed-in clients.
  useEffect(() => {
    if (!user) {
      setAddresses([]);
      return;
    }
    let cancelled = false;
    api<AddressDto[]>('/account/addresses')
      .then((result) => {
        if (!cancelled) setAddresses(Array.isArray(result) ? result : []);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user]);

  // A new idempotency key whenever the cart composition changes.
  useEffect(() => {
    idempotencyRef.current = '';
  }, [cartSignature]);

  // Reservation countdown while on the payment step.
  useEffect(() => {
    if (!order) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [order]);

  const subtotal = cart?.subtotal ?? 0;
  const shipping = subtotal >= 1500 || items.length === 0 ? 0 : 60;
  const total = subtotal + shipping;
  const hasStockIssue = items.some((item) => item.availability === 'OUT_OF_STOCK');

  const applyAddress = (addressId: string) => {
    setSelectedAddress(addressId);
    const address = addresses.find((entry) => entry.id === addressId);
    if (!address) return;
    setForm((previous) => ({
      ...previous,
      street: address.street,
      line2: address.line2 ?? '',
      city: address.city,
      postalCode: address.postalCode ?? '',
      country: address.country,
      fullName: previous.fullName || user?.name || '',
      phone: previous.phone || user?.phone || '',
    }));
  };

  const update = (key: keyof FormState, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    if (formError) setFormError(null);
  };

  const validate = (): string | null => {
    const email = user ? user.email : form.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address so we can send your order confirmation.';
    if (form.fullName.trim().length < 2) return 'Enter the full name for delivery.';
    if (form.street.trim().length < 3) return 'Enter a street address and number.';
    if (form.city.trim().length < 2) return 'Enter a city.';
    if (form.postalCode.trim().length < 2) return 'Enter a postal code.';
    if (form.country.trim().length < 2) return 'Enter a country.';
    return null;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || !cart || items.length === 0) return;
    const problem = validate();
    if (problem) {
      setFormError(problem);
      return;
    }
    if (hasStockIssue) {
      setFormError('One or more pieces are no longer available. Update your cart to continue.');
      return;
    }
    if (!idempotencyRef.current) idempotencyRef.current = makeIdempotencyKey();

    const address: OrderAddress = {
      fullName: form.fullName.trim(),
      street: form.street.trim(),
      line2: form.line2.trim() || null,
      city: form.city.trim(),
      postalCode: form.postalCode.trim(),
      country: form.country.trim(),
      phone: form.phone.trim() || null,
    };
    const payload: CheckoutRequest = {
      ...(user ? {} : { email: form.email.trim() }),
      shippingAddress: address,
      billingAddress: address,
      saveAddress: saveAddress && Boolean(user),
      idempotencyKey: idempotencyRef.current,
    };

    setSubmitting(true);
    setFormError(null);
    try {
      const response = await api<CheckoutResponse>('/checkout', {
        method: 'POST',
        body: payload,
        headers: { 'idempotency-key': idempotencyRef.current },
      });
      try {
        window.sessionStorage.setItem(
          `az_checkout_${response.orderId}`,
          JSON.stringify({ orderToken: response.orderToken ?? null, orderNumber: response.orderNumber }),
        );
      } catch {
        // Private mode: order detail can still be fetched when signed in.
      }
      void refresh();
      if (response.checkoutUrl) {
        window.location.href = response.checkoutUrl;
        return;
      }
      setOrder(response);
      setNow(Date.now());
    } catch (error) {
      const message = errorMessage(error);
      setFormError(message);
      notify(message, 'error');
      void refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDemoPayment = async () => {
    if (!order || paying) return;
    setPaying(true);
    try {
      await api('/checkout/demo-confirm', {
        method: 'POST',
        body: { orderId: order.orderId, token: order.orderToken ?? undefined },
      });
      await refresh();
      router.push(`/checkout/success?order=${encodeURIComponent(order.orderId)}&number=${encodeURIComponent(order.orderNumber)}`);
    } catch (error) {
      notify(errorMessage(error), 'error');
      setPaying(false);
    }
  };

  /* ── Payment step ─────────────────────────────────────────────────────── */
  if (order) {
    const remaining = order.reservationExpiresAt ? new Date(order.reservationExpiresAt).getTime() - now : 0;
    return (
      <div className="container-x pb-24 pt-[calc(var(--nav-height)+2.6rem)]">
        <motion.div initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mx-auto max-w-2xl">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-graphite text-paper"><Check className="h-3 w-3" /></span>
            Details saved
            <span className="h-px w-6 bg-graphite/20" />
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-electric text-white">2</span>
            Payment
          </div>

          <div className="mt-8 border border-graphite/12 bg-white/45 p-7 md:p-10">
            <p className="eyebrow">Secure payment · Demo mode</p>
            <h1 className="mt-6 text-[clamp(2.4rem,5vw,4.2rem)] font-medium leading-[0.88] tracking-[-0.052em]">
              One last step to <em className="serif font-normal italic">confirm.</em>
            </h1>
            <p className="mt-5 max-w-lg text-[14px] leading-relaxed text-graphite/60">
              Your pieces are reserved and the order is created as <span className="font-semibold text-graphite">{order.orderNumber}</span>. Stripe test keys are not configured on this server, so payment runs in the built-in demo simulator — no card is charged.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="border border-graphite/10 bg-paper px-5 py-4">
                <p className="label text-graphite/40">Amount due</p>
                <p className="mt-2 text-[30px] font-medium leading-none tracking-[-0.045em] tabular-nums">{formatPrice(order.total, order.currency)}</p>
              </div>
              <div className="border border-graphite/10 bg-paper px-5 py-4">
                <p className="label text-graphite/40">Reservation held for</p>
                <p className={cn('mt-2 text-[30px] font-medium leading-none tracking-[-0.045em] tabular-nums', remaining <= 0 && 'text-oxide')}>
                  {remaining <= 0 ? 'Expired' : formatCountdown(remaining)}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2.5 text-[12px] leading-relaxed text-graphite/55">
              <p className="flex items-start gap-2.5"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-electric" /> Stock is reserved exclusively for this order until the timer ends.</p>
              <p className="flex items-start gap-2.5"><Truck className="mt-0.5 h-4 w-4 shrink-0 text-electric" /> White-glove delivery is arranged by the studio after payment clears.</p>
              <p className="flex items-start gap-2.5"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-electric" /> In production, this step redirects to a Stripe Checkout Session and is confirmed by a signed webhook.</p>
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => void confirmDemoPayment()} disabled={paying || remaining <= 0} className="btn-electric flex-1 py-3.5 disabled:cursor-not-allowed">
                {paying ? <Spinner /> : <CreditCard />}
                {paying ? 'Confirming payment…' : `Pay ${formatPrice(order.total, order.currency)} now`}
              </button>
              <Link href={`/checkout/cancel?orderId=${encodeURIComponent(order.orderId)}`} className="btn-outline py-3.5">
                Cancel
              </Link>
            </div>
            <p className="mt-4 text-center text-[10px] uppercase tracking-wide2 text-graphite/35">Demo simulator · idempotent confirmation · no real charge</p>
          </div>
        </motion.div>
      </div>
    );
  }

  /* ── Loading / empty ──────────────────────────────────────────────────── */
  if (cartLoading && !cart) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 pt-[var(--nav-height)]">
        <Spinner className="h-6 w-6 text-electric" />
        <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">Loading your selection…</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container-x pb-28 pt-[calc(var(--nav-height)+3.5rem)]">
        <p className="eyebrow">Checkout</p>
        <h1 className="display mt-6 max-w-[12ch] text-[clamp(3rem,8vw,7rem)]">
          Nothing to <em className="serif font-normal italic">check out.</em>
        </h1>
        <p className="mt-6 max-w-md text-[15px] leading-relaxed text-graphite/60">
          Your selection is empty. Explore the collection or compose a piece in the 3D configurator, then return here to complete your order.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/shop" className="btn-primary">Explore the collection <ArrowRight /></Link>
          <Link href="/configurator" className="btn-outline">Open the configurator</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-x pb-24 pt-[calc(var(--nav-height)+2.2rem)] md:pb-32">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Checkout</p>
          <h1 className="mt-5 text-[clamp(2.8rem,6vw,5.6rem)] font-medium leading-[0.86] tracking-[-0.055em]">
            Complete your <em className="serif font-normal italic">order.</em>
          </h1>
        </div>
        <Link href="/shop" className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/50 transition hover:text-graphite">
          <ArrowLeft className="h-3.5 w-3.5" /> Continue browsing
        </Link>
      </div>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14">
        {/* Form */}
        <motion.form
          onSubmit={(event) => void submit(event)}
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE }}
          noValidate
        >
          {!user && (
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-graphite/10 bg-paper-deep/50 px-4 py-3 text-[12px] text-graphite/55">
              <span>Checking out as a guest. You can track this order with the private link we send after payment.</span>
              <Link href="/login?next=%2Fcheckout" className="link-line text-[10px] font-semibold uppercase tracking-wide2 text-graphite">Sign in</Link>
            </div>
          )}

          <section>
            <div className="flex items-baseline gap-3 border-b border-graphite/10 pb-3">
              <span className="text-[10px] font-bold tracking-wide2 text-electric">01</span>
              <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Contact</h2>
            </div>
            <div className="mt-5 grid gap-5">
              <label className="block">
                <span className="field-label">Email address</span>
                <input
                  type="email"
                  autoComplete="email"
                  value={user ? user.email : form.email}
                  onChange={(event) => update('email', event.target.value)}
                  disabled={Boolean(user)}
                  placeholder="you@studio.com"
                  className="input disabled:cursor-not-allowed disabled:opacity-60"
                />
              </label>
              <label className="block">
                <span className="field-label">Phone <span className="normal-case tracking-normal text-graphite/35">(optional — for delivery scheduling)</span></span>
                <input type="tel" autoComplete="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="+351 …" className="input" />
              </label>
            </div>
          </section>

          <section className="mt-10">
            <div className="flex items-baseline gap-3 border-b border-graphite/10 pb-3">
              <span className="text-[10px] font-bold tracking-wide2 text-electric">02</span>
              <h2 className="text-[15px] font-semibold tracking-[-0.02em]">Shipping address</h2>
            </div>

            {addresses.length > 0 && (
              <div className="mt-5">
                <p className="field-label">Saved addresses</p>
                <div className="flex flex-wrap gap-2">
                  {addresses.map((address) => (
                    <button
                      key={address.id}
                      type="button"
                      onClick={() => applyAddress(address.id)}
                      className={cn('chip', selectedAddress === address.id && 'border-graphite bg-graphite text-paper hover:border-graphite')}
                    >
                      {address.label || address.city} · {address.street}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="field-label">Full name</span>
                <input autoComplete="name" value={form.fullName} onChange={(event) => update('fullName', event.target.value)} placeholder="Inês Carvalho" className="input" />
              </label>
              <label className="block sm:col-span-2">
                <span className="field-label">Street &amp; number</span>
                <input autoComplete="address-line1" value={form.street} onChange={(event) => update('street', event.target.value)} placeholder="Rua da Boavista 84, 3º" className="input" />
              </label>
              <label className="block sm:col-span-2">
                <span className="field-label">Apartment, floor, delivery notes <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                <input autoComplete="address-line2" value={form.line2} onChange={(event) => update('line2', event.target.value)} placeholder="3rd floor, lift available" className="input" />
              </label>
              <label className="block">
                <span className="field-label">City</span>
                <input autoComplete="address-level2" value={form.city} onChange={(event) => update('city', event.target.value)} placeholder="Lisbon" className="input" />
              </label>
              <label className="block">
                <span className="field-label">Postal code</span>
                <input autoComplete="postal-code" value={form.postalCode} onChange={(event) => update('postalCode', event.target.value)} placeholder="1200-066" className="input" />
              </label>
              <label className="block sm:col-span-2">
                <span className="field-label">Country</span>
                <input autoComplete="country-name" value={form.country} onChange={(event) => update('country', event.target.value)} placeholder="Portugal" className="input" />
              </label>
            </div>

            {user && (
              <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-[12px] text-graphite/60">
                <input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} className="mt-0.5 h-4 w-4 accent-electric" />
                Save this address to my account for future orders.
              </label>
            )}
          </section>

          {formError && (
            <div className="mt-7 border border-oxide/25 bg-oxide/[0.05] px-4 py-3 text-[12px] leading-relaxed text-oxide" role="alert">
              {formError}
            </div>
          )}
          {hasStockIssue && (
            <div className="mt-7 border border-oxide/25 bg-oxide/[0.05] px-4 py-3 text-[12px] leading-relaxed text-oxide" role="alert">
              One or more pieces in your selection are unavailable. Remove them in the cart to continue.
            </div>
          )}

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <button type="submit" disabled={submitting || hasStockIssue} className="btn-electric min-w-[260px] py-3.5 disabled:cursor-not-allowed">
              {submitting ? <Spinner /> : <Lock />}
              {submitting ? 'Reserving your pieces…' : `Continue to payment — ${formatPrice(total, cart?.currency || 'EUR')}`}
            </button>
            <p className="max-w-[220px] text-[10px] leading-relaxed text-graphite/40">
              Tax included. Stock is reserved for 30 minutes while you complete payment.
            </p>
          </div>
        </motion.form>

        {/* Summary */}
        <motion.aside
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
          className="border border-graphite/10 bg-paper-deep/40 p-5 md:p-6 lg:sticky lg:top-[calc(var(--nav-height)+1.5rem)]"
        >
          <div className="flex items-baseline justify-between gap-3">
            <p className="eyebrow">Order summary</p>
            <span className="text-[10px] uppercase tracking-wide2 text-graphite/40">{cart?.itemCount ?? 0} {cart?.itemCount === 1 ? 'piece' : 'pieces'}</span>
          </div>

          <ul className="mt-5 divide-y divide-graphite/10">
            {items.map((item) => (
              <li key={item.id} className="flex gap-4 py-4 first:pt-0">
                <div className="relative h-[92px] w-[72px] shrink-0 overflow-hidden bg-paper">
                  {item.productImageUrl ? (
                    <img src={item.productImageUrl} alt={item.productName} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[8px] uppercase tracking-wide2 text-graphite/35">ATELIER</span>
                  )}
                  {item.configurationId && <span className="absolute left-1 top-1 bg-electric px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide2 text-white">3D</span>}
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">{item.productName}</p>
                    <p className="shrink-0 text-[13px] font-semibold tabular-nums">{formatPrice(item.lineTotal, cart?.currency || 'EUR')}</p>
                  </div>
                  <p className="mt-0.5 text-[10px] text-graphite/40">
                    {item.variantName !== 'Standard' ? item.variantName : item.sku} · Qty {item.quantity}
                  </p>
                  {item.configurationSummary && <p className="mt-1.5 line-clamp-3 text-[10px] leading-relaxed text-graphite/50">{item.configurationSummary}</p>}
                  {item.availability === 'OUT_OF_STOCK' && <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide2 text-oxide">Unavailable</p>}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-2 space-y-2 border-t border-graphite/10 pt-4 text-[13px]">
            <div className="flex justify-between text-graphite/55">
              <span>Subtotal</span>
              <span className="tabular-nums text-graphite">{formatPrice(subtotal, cart?.currency || 'EUR')}</span>
            </div>
            <div className="flex justify-between text-graphite/55">
              <span>White-glove delivery</span>
              <span className="tabular-nums text-graphite">{shipping === 0 ? 'Complimentary' : formatPrice(shipping, cart?.currency || 'EUR')}</span>
            </div>
            <div className="flex justify-between text-graphite/55">
              <span>Taxes</span>
              <span className="text-graphite">Included</span>
            </div>
            <div className="flex items-baseline justify-between border-t border-graphite/10 pt-3">
              <span className="text-[14px] font-semibold">Total</span>
              <span className="text-[24px] font-medium tracking-[-0.04em] tabular-nums">{formatPrice(total, cart?.currency || 'EUR')}</span>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2.5 border-t border-graphite/10 pt-4 text-[11px] leading-relaxed text-graphite/45">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-electric" />
            <span>Secure checkout. In production, payments are processed by Stripe and confirmed by signed webhook. This local server uses the built-in demo simulator until Stripe test keys are set.</span>
          </div>
        </motion.aside>
      </div>
    </div>
  );
}
