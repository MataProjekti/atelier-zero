'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Building2,
  Copy,
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  Share2,
  Trash2,
  UserRound,
} from 'lucide-react';
import type {
  AddressDto,
  BusinessAccountDto,
  ConfigurationDto,
  OrderDto,
  UserDto,
  WishlistDto,
  WishlistItemDto,
} from '@atelier-zero/shared-types';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Badge, EmptyState, Spinner } from '@/components/ui';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { api, errorMessage } from '@/lib/api';
import {
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  cn,
  formatDate,
  formatPrice,
  titleCase,
} from '@/lib/format';
import { EASE } from '@/lib/motion';

const TABS = [
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'configurations', label: 'Configurations', icon: Bookmark },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'profile', label: 'Profile', icon: UserRound },
] as const;

type TabId = (typeof TABS)[number]['id'];

function statusTone(status: OrderDto['status']): 'green' | 'blue' | 'amber' | 'red' | 'neutral' {
  if (status === 'PAID' || status === 'PROCESSING' || status === 'DELIVERED') return 'green';
  if (status === 'SHIPPED') return 'blue';
  if (status === 'PENDING_PAYMENT' || status === 'PARTIALLY_REFUNDED') return 'amber';
  if (status === 'CANCELLED' || status === 'REFUNDED') return 'red';
  return 'neutral';
}

function roleLabel(role: UserDto['role']): string {
  if (role === 'ADMIN') return 'Studio admin';
  if (role === 'B2B') return 'B2B partner';
  return 'Private client';
}

export function AccountView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, logout } = useAuth();
  const { notify } = useToast();

  const tabParam = searchParams.get('tab') as TabId | null;
  const tab: TabId = TABS.some((entry) => entry.id === tabParam) ? (tabParam as TabId) : 'orders';

  const [orders, setOrders] = useState<OrderDto[] | null>(null);
  const [configs, setConfigs] = useState<ConfigurationDto[] | null>(null);
  const [wishlist, setWishlist] = useState<WishlistDto | null>(null);
  const [addresses, setAddresses] = useState<AddressDto[] | null>(null);
  const [business, setBusiness] = useState<BusinessAccountDto | null>(user?.businessAccount ?? null);
  const [loadingTab, setLoadingTab] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Address form
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [addressBusy, setAddressBusy] = useState(false);
  const [addressForm, setAddressForm] = useState({
    label: '',
    street: '',
    line2: '',
    city: '',
    postalCode: '',
    country: 'Portugal',
    isDefaultShipping: false,
    isDefaultBilling: false,
  });

  const setTab = (next: TabId) => {
    router.replace(`${pathname}?tab=${next}`, { scroll: false });
  };

  // Not signed in → go to login with a return path.
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/account?tab=${tab}`)}`);
    }
  }, [authLoading, user, tab, router]);

  useEffect(() => {
    if (user?.businessAccount) setBusiness(user.businessAccount);
  }, [user?.businessAccount]);

  const loadTab = useCallback(
    async (target: TabId) => {
      if (!user) return;
      setLoadingTab(true);
      try {
        if (target === 'orders') {
          const result = await api<OrderDto[]>('/orders');
          setOrders(Array.isArray(result) ? result : []);
        } else if (target === 'configurations') {
          const result = await api<ConfigurationDto[]>('/configurations');
          setConfigs(Array.isArray(result) ? result : []);
        } else if (target === 'wishlist') {
          const result = await api<WishlistDto>('/wishlist');
          setWishlist(result);
        } else if (target === 'addresses') {
          const result = await api<AddressDto[]>('/account/addresses');
          setAddresses(Array.isArray(result) ? result : []);
        } else if (target === 'profile' && user.role === 'B2B') {
          try {
            const account = await api<BusinessAccountDto | null>('/b2b/account');
            if (account) setBusiness(account);
          } catch {
            // Fall back to the business account embedded in the session user.
          }
        }
      } catch (error) {
        notify(errorMessage(error), 'error');
      } finally {
        setLoadingTab(false);
      }
    },
    [user, notify],
  );

  useEffect(() => {
    void loadTab(tab);
  }, [tab, loadTab]);

  const handleLogout = async () => {
    await logout();
    notify('You have been signed out.', 'info');
    router.push('/');
    router.refresh();
  };

  const copyShareLink = async (configurationId: string) => {
    const url = `${window.location.origin}/configurator?configuration=${configurationId}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Share link copied to clipboard.', 'success');
    } catch {
      notify(`Copy this link to share: ${url}`, 'info');
    }
  };

  const deleteConfiguration = async (configuration: ConfigurationDto) => {
    if (!window.confirm(`Delete "${configuration.name || configuration.productName || 'this composition'}"? This cannot be undone.`)) return;
    setBusyId(configuration.id);
    try {
      await api(`/configurations/${configuration.id}`, { method: 'DELETE' });
      setConfigs((current) => (current ?? []).filter((entry) => entry.id !== configuration.id));
      notify('Composition deleted.', 'info');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const removeWishlistItem = async (item: WishlistItemDto) => {
    setBusyId(item.productId);
    try {
      const result = await api<WishlistDto>(`/wishlist/items/${item.productId}`, { method: 'DELETE' });
      setWishlist(result);
      notify('Removed from your wishlist.', 'info');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const submitAddress = async (event: React.FormEvent) => {
    event.preventDefault();
    setAddressError(null);
    if (addressForm.street.trim().length < 3 || addressForm.city.trim().length < 2 || addressForm.country.trim().length < 2) {
      setAddressError('A street, city and country are required.');
      return;
    }
    setAddressBusy(true);
    try {
      const created = await api<AddressDto>('/account/addresses', {
        method: 'POST',
        body: {
          label: addressForm.label.trim() || null,
          street: addressForm.street.trim(),
          line2: addressForm.line2.trim() || null,
          city: addressForm.city.trim(),
          postalCode: addressForm.postalCode.trim() || null,
          country: addressForm.country.trim(),
          isDefaultShipping: addressForm.isDefaultShipping,
          isDefaultBilling: addressForm.isDefaultBilling,
        },
      });
      setAddresses((current) => {
        const rest = (current ?? []).filter((entry) => entry.id !== created.id);
        return created.isDefaultShipping
          ? [created, ...rest.map((entry) => ({ ...entry, isDefaultShipping: false }))]
          : [...rest, created];
      });
      setAddressForm({ label: '', street: '', line2: '', city: '', postalCode: '', country: 'Portugal', isDefaultShipping: false, isDefaultBilling: false });
      setShowAddressForm(false);
      notify('Address saved to your account.', 'success');
    } catch (error) {
      setAddressError(errorMessage(error));
    } finally {
      setAddressBusy(false);
    }
  };

  const deleteAddress = async (address: AddressDto) => {
    if (!window.confirm('Remove this address from your account?')) return;
    setBusyId(address.id);
    try {
      await api(`/account/addresses/${address.id}`, { method: 'DELETE' });
      setAddresses((current) => (current ?? []).filter((entry) => entry.id !== address.id));
      notify('Address removed.', 'info');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-[78vh] flex-col items-center justify-center gap-4 pt-[var(--nav-height)]">
        <Spinner className="h-6 w-6 text-electric" />
        <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">{authLoading ? 'Opening your account…' : 'Redirecting to sign in…'}</p>
      </div>
    );
  }

  const firstName = user.name?.split(' ')[0] || 'collector';
  const initial = (user.name || user.email).charAt(0).toUpperCase();

  return (
    <>
      <div className="container-x pb-24 pt-[calc(var(--nav-height)+2.6rem)] md:pb-32 md:pt-[calc(var(--nav-height)+3.8rem)]">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }}>
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Your account</p>
              <h1 className="mt-6 text-[clamp(2.8rem,6.4vw,6rem)] font-medium leading-[0.86] tracking-[-0.056em]">
                Good to see you, <em className="serif font-normal italic">{firstName}.</em>
              </h1>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-graphite/50">
                <span>{user.email}</span>
                <span className="hidden h-3 w-px bg-graphite/20 sm:block" />
                <Badge tone={user.role === 'ADMIN' ? 'blue' : user.role === 'B2B' ? 'green' : 'neutral'}>{roleLabel(user.role)}</Badge>
                <span>Member since {formatDate(user.createdAt)}</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {user.role === 'ADMIN' && (
                <Link href="/admin" className="btn-outline btn-sm">Studio admin <ArrowUpRight /></Link>
              )}
              {user.role === 'B2B' && (
                <Link href="/b2b" className="btn-outline btn-sm">Partner portal <ArrowUpRight /></Link>
              )}
              <button type="button" onClick={() => void handleLogout()} className="btn-outline btn-sm">
                <LogOut /> Sign out
              </button>
            </div>
          </div>

          {/* Profile summary strip */}
          <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-4 border-y border-graphite/10 py-5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-graphite text-[15px] font-semibold text-paper">{initial}</span>
              <div>
                <p className="text-[13px] font-semibold tracking-[-0.01em]">{user.name || 'Atelier Zero client'}</p>
                <p className="text-[11px] text-graphite/45">{user.phone || 'No phone on file'}</p>
              </div>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-x-8 gap-y-3 text-[11px] text-graphite/50">
              <span><span className="font-semibold tabular-nums text-graphite">{orders ? orders.length : '—'}</span> orders</span>
              <span><span className="font-semibold tabular-nums text-graphite">{configs ? configs.length : '—'}</span> saved compositions</span>
              <span><span className="font-semibold tabular-nums text-graphite">{wishlist ? wishlist.items.length : '—'}</span> wishlisted</span>
            </div>
          </div>
        </motion.div>

        {/* Tabs */}
        <div className="no-scrollbar mt-8 flex gap-1 overflow-x-auto border-b border-graphite/10">
          {TABS.map((entry) => {
            const active = tab === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => setTab(entry.id)}
                className={cn(
                  'relative flex shrink-0 items-center gap-2 px-4 pb-4 pt-2 text-[11px] font-semibold uppercase tracking-wide2 transition-colors first:pl-0',
                  active ? 'text-graphite' : 'text-graphite/40 hover:text-graphite/75',
                )}
              >
                <entry.icon className="h-3.5 w-3.5" strokeWidth={1.7} />
                {entry.label}
                {active && <span className="absolute inset-x-4 bottom-[-1px] h-[2px] bg-electric first:left-0" />}
              </button>
            );
          })}
        </div>

        <div className="mt-9">
          {loadingTab && (
            <div className="flex items-center gap-3 py-10 text-[11px] uppercase tracking-wide2 text-graphite/40">
              <Spinner className="h-4 w-4 text-electric" /> Loading {tab}…
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && orders && !loadingTab && (
            orders.length === 0 ? (
              <EmptyState
                title="No orders yet."
                description="When you commission a piece, it will appear here with live status, tracking and receipts."
                action={<Link href="/shop" className="btn-primary btn-sm">Explore the collection <ArrowRight /></Link>}
              />
            ) : (
              <div className="space-y-5">
                {orders.map((order) => (
                  <article key={order.id} className="border border-graphite/10 bg-white/40">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-graphite/10 p-5 md:px-7 md:py-5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <p className="text-[15px] font-semibold tracking-[-0.02em]">{order.orderNumber}</p>
                          <Badge tone={statusTone(order.status)}>{ORDER_STATUS_LABEL[order.status] ?? order.status}</Badge>
                          {order.payment && <Badge tone={order.payment.status === 'PAID' ? 'blue' : order.payment.status === 'REFUNDED' ? 'red' : 'neutral'}>{PAYMENT_STATUS_LABEL[order.payment.status] ?? order.payment.status}</Badge>}
                        </div>
                        <p className="mt-1.5 text-[11px] text-graphite/45">Placed {formatDate(order.createdAt)} · {order.items.length} {order.items.length === 1 ? 'piece' : 'pieces'}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[19px] font-medium tracking-[-0.035em] tabular-nums">{formatPrice(order.total, order.currency)}</p>
                        {order.trackingNumber && <p className="mt-1 text-[10px] uppercase tracking-wide2 text-graphite/40">Tracking {order.trackingNumber}</p>}
                      </div>
                    </div>
                    <div className="grid gap-6 p-5 md:grid-cols-[1.2fr_0.8fr] md:px-7 md:py-6">
                      <ul className="space-y-3">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex items-center gap-3.5">
                            <div className="h-[62px] w-[50px] shrink-0 overflow-hidden bg-paper-deep">
                              {item.productImageUrl ? (
                                <img src={item.productImageUrl} alt={item.productName} className="h-full w-full object-cover" />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <Link href={`/product/${item.productSlug}`} className="block truncate text-[13px] font-semibold transition hover:text-electric">{item.productName}</Link>
                              <p className="text-[10px] text-graphite/40">{item.sku} · Qty {item.quantity} · {formatPrice(item.unitPrice, order.currency)}</p>
                              {item.configurationSummary && <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-graphite/50">{item.configurationSummary}</p>}
                            </div>
                            <span className="shrink-0 text-[12px] font-semibold tabular-nums">{formatPrice(item.lineTotal, order.currency)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="border-t border-graphite/10 pt-4 text-[12px] leading-relaxed text-graphite/55 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                        <p className="label mb-2 text-graphite/35">Shipping to</p>
                        <p className="text-graphite">{order.shippingAddress.fullName}</p>
                        <p>{order.shippingAddress.street}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}</p>
                        <p>{order.shippingAddress.postalCode} {order.shippingAddress.city}, {order.shippingAddress.country}</p>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-graphite/45">
                          <span>Subtotal {formatPrice(order.subtotal, order.currency)}</span>
                          <span>Delivery {order.shipping === 0 ? 'complimentary' : formatPrice(order.shipping, order.currency)}</span>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )
          )}

          {tab === 'orders' && orders === null && !loadingTab && (
            <EmptyState title="Orders unavailable." description="We could not load your orders right now." action={<button type="button" onClick={() => void loadTab('orders')} className="btn-primary btn-sm">Try again</button>} />
          )}

          {/* CONFIGURATIONS */}
          {tab === 'configurations' && configs && !loadingTab && (
            configs.length === 0 ? (
              <EmptyState
                title="No saved compositions yet."
                description="Open the 3D configurator, compose a piece and press “Save to account” — it will live here with its own share link."
                action={<Link href="/configurator" className="btn-primary btn-sm">Open the configurator <ArrowRight /></Link>}
              />
            ) : (
              <div className="grid gap-6 md:grid-cols-2">
                {configs.map((configuration) => (
                  <article key={configuration.id} className="group flex flex-col border border-graphite/10 bg-white/40">
                    <div className="flex gap-5 p-5">
                      <Link href={`/configurator?configuration=${configuration.id}`} className="relative block h-[128px] w-[102px] shrink-0 overflow-hidden bg-paper-deep">
                        {configuration.productImageUrl ? (
                          <img src={configuration.productImageUrl} alt={configuration.productName ?? 'Saved composition'} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[8px] uppercase tracking-wide2 text-graphite/35">ATELIER ZERO</span>
                        )}
                        <span className="absolute left-1.5 top-1.5 bg-electric px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide2 text-white">3D</span>
                      </Link>
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-semibold uppercase tracking-micro text-graphite/40">{configuration.productName ?? 'Configuration'}</p>
                        <h3 className="mt-1.5 truncate text-[17px] font-medium tracking-[-0.025em]">{configuration.name || 'Custom configuration'}</h3>
                        <p className="mt-2 text-[20px] font-medium leading-none tracking-[-0.035em] tabular-nums">{formatPrice(configuration.calculatedPrice)}</p>
                        <p className="mt-2.5 text-[10px] uppercase tracking-wide2 text-graphite/40">Version {configuration.configurationVersion} · Updated {formatDate(configuration.updatedAt)}</p>
                      </div>
                    </div>
                    <div className="mt-auto grid grid-cols-[1fr_auto_auto] gap-2 border-t border-graphite/10 p-3.5">
                      <Link href={`/configurator?configuration=${configuration.id}`} className="btn-primary btn-sm w-full">
                        Open in 3D <ArrowRight />
                      </Link>
                      <button
                        type="button"
                        onClick={() => void copyShareLink(configuration.id)}
                        className="icon-btn border-graphite/12"
                        aria-label="Copy share link"
                        title="Copy share link"
                      >
                        <Share2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteConfiguration(configuration)}
                        disabled={busyId === configuration.id}
                        className="icon-btn border-graphite/12 hover:border-oxide/30 hover:text-oxide"
                        aria-label="Delete configuration"
                        title="Delete configuration"
                      >
                        {busyId === configuration.id ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )
          )}

          {/* WISHLIST */}
          {tab === 'wishlist' && wishlist && !loadingTab && (
            wishlist.items.length === 0 ? (
              <EmptyState
                title="Your wishlist is quiet."
                description="Tap the heart on any product page to keep it here for later."
                action={<Link href="/shop" className="btn-primary btn-sm">Browse the collection <ArrowRight /></Link>}
              />
            ) : (
              <div className="divide-y divide-graphite/10 border-y border-graphite/10">
                {wishlist.items.map((item) => {
                  const product = item.product;
                  return (
                    <div key={item.id} className="flex flex-col gap-5 py-5 sm:flex-row sm:items-center">
                      <Link href={`/product/${product.slug}`} className="relative block h-[118px] w-[94px] shrink-0 overflow-hidden bg-paper-deep">
                        {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover transition duration-700 hover:scale-105" /> : null}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-semibold uppercase tracking-micro text-graphite/40">{product.categories?.[0]?.name ?? 'Atelier Zero'}</p>
                        <h3 className="mt-1.5 text-[17px] font-medium tracking-[-0.025em]">
                          <Link href={`/product/${product.slug}`} className="transition hover:text-electric">{product.name}</Link>
                        </h3>
                        <p className="mt-1.5 max-w-xl text-[12px] leading-relaxed text-graphite/50">{product.description}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                          <span className="text-[14px] font-semibold tabular-nums">{formatPrice(product.basePrice, product.currency || 'EUR')}</span>
                          {product.configurable && <Badge tone="blue">3D configurable</Badge>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Link href={`/product/${product.slug}`} className="btn-primary btn-sm">
                          View <ArrowUpRight />
                        </Link>
                        {product.configurable && (
                          <Link href={`/configurator?product=${product.slug}`} className="btn-outline btn-sm">
                            Configure
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => void removeWishlistItem(item)}
                          disabled={busyId === item.productId}
                          className="icon-btn border-graphite/12 hover:border-oxide/30 hover:text-oxide"
                          aria-label={`Remove ${product.name} from wishlist`}
                        >
                          {busyId === item.productId ? <Spinner className="h-4 w-4" /> : <Heart className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* ADDRESSES */}
          {tab === 'addresses' && addresses && !loadingTab && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="max-w-lg text-[13px] leading-relaxed text-graphite/55">
                  Saved addresses appear as one-tap options at checkout. Your default shipping address is offered first.
                </p>
                <button type="button" onClick={() => setShowAddressForm((value) => !value)} className={cn('btn-sm', showAddressForm ? 'btn-outline' : 'btn-primary')}>
                  {showAddressForm ? 'Close' : <><Plus /> Add address</>}
                </button>
              </div>

              <AnimatePresence initial={false}>
                {showAddressForm && (
                  <motion.form
                    onSubmit={(event) => void submitAddress(event)}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.35, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <div className="mt-6 grid gap-5 border border-graphite/10 bg-white/45 p-5 sm:grid-cols-2 md:p-7">
                      <label className="block">
                        <span className="field-label">Label <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                        <input value={addressForm.label} onChange={(event) => setAddressForm({ ...addressForm, label: event.target.value })} placeholder="Home, Studio, Site…" className="input" />
                      </label>
                      <label className="block">
                        <span className="field-label">Country</span>
                        <input value={addressForm.country} onChange={(event) => setAddressForm({ ...addressForm, country: event.target.value })} placeholder="Portugal" className="input" />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="field-label">Street &amp; number</span>
                        <input value={addressForm.street} onChange={(event) => setAddressForm({ ...addressForm, street: event.target.value })} placeholder="Rua da Boavista 84, 3º" className="input" />
                      </label>
                      <label className="block sm:col-span-2">
                        <span className="field-label">Apartment, floor, notes <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                        <input value={addressForm.line2} onChange={(event) => setAddressForm({ ...addressForm, line2: event.target.value })} placeholder="3rd floor, lift available" className="input" />
                      </label>
                      <label className="block">
                        <span className="field-label">City</span>
                        <input value={addressForm.city} onChange={(event) => setAddressForm({ ...addressForm, city: event.target.value })} placeholder="Lisbon" className="input" />
                      </label>
                      <label className="block">
                        <span className="field-label">Postal code</span>
                        <input value={addressForm.postalCode} onChange={(event) => setAddressForm({ ...addressForm, postalCode: event.target.value })} placeholder="1200-066" className="input" />
                      </label>
                      <div className="flex flex-wrap gap-6 sm:col-span-2">
                        <label className="flex cursor-pointer items-center gap-2 text-[12px] text-graphite/60">
                          <input type="checkbox" checked={addressForm.isDefaultShipping} onChange={(event) => setAddressForm({ ...addressForm, isDefaultShipping: event.target.checked })} className="h-4 w-4 accent-electric" />
                          Default shipping address
                        </label>
                        <label className="flex cursor-pointer items-center gap-2 text-[12px] text-graphite/60">
                          <input type="checkbox" checked={addressForm.isDefaultBilling} onChange={(event) => setAddressForm({ ...addressForm, isDefaultBilling: event.target.checked })} className="h-4 w-4 accent-electric" />
                          Default billing address
                        </label>
                      </div>
                      {addressError && <p className="text-[12px] text-oxide sm:col-span-2" role="alert">{addressError}</p>}
                      <div className="sm:col-span-2">
                        <button type="submit" disabled={addressBusy} className="btn-primary btn-sm">
                          {addressBusy ? <Spinner /> : null}
                          {addressBusy ? 'Saving…' : 'Save address'}
                        </button>
                      </div>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {addresses.length === 0 ? (
                <EmptyState className="mt-8" title="No saved addresses." description="Add a shipping address now, or save one during checkout." />
              ) : (
                <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {addresses.map((address) => (
                    <article key={address.id} className="flex flex-col border border-graphite/10 bg-white/40 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[14px] font-semibold tracking-[-0.015em]">{address.label || 'Address'}</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {address.isDefaultShipping && <Badge tone="blue">Default shipping</Badge>}
                            {address.isDefaultBilling && <Badge>Default billing</Badge>}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteAddress(address)}
                          disabled={busyId === address.id}
                          className="icon-btn -mr-1 -mt-1 border-graphite/10 hover:border-oxide/30 hover:text-oxide"
                          aria-label="Delete address"
                        >
                          {busyId === address.id ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      <address className="mt-4 text-[13px] not-italic leading-relaxed text-graphite/60">
                        {address.street}
                        {address.line2 ? <><br />{address.line2}</> : null}
                        <br />
                        {address.postalCode ? `${address.postalCode} ` : ''}{address.city}
                        <br />
                        {address.country}
                      </address>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PROFILE */}
          {tab === 'profile' && !loadingTab && (
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="border border-graphite/10 bg-white/40 p-6 md:p-8">
                <p className="eyebrow">Personal details</p>
                <dl className="mt-6 space-y-4 text-[13px]">
                  <div className="flex justify-between gap-6 border-b border-graphite/10 pb-3">
                    <dt className="text-graphite/45">Name</dt>
                    <dd className="font-medium">{user.name || '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-6 border-b border-graphite/10 pb-3">
                    <dt className="text-graphite/45">Email</dt>
                    <dd className="font-medium">{user.email}</dd>
                  </div>
                  <div className="flex justify-between gap-6 border-b border-graphite/10 pb-3">
                    <dt className="text-graphite/45">Phone</dt>
                    <dd className="font-medium">{user.phone || '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-6 border-b border-graphite/10 pb-3">
                    <dt className="text-graphite/45">Account type</dt>
                    <dd className="font-medium">{roleLabel(user.role)}</dd>
                  </div>
                  <div className="flex justify-between gap-6">
                    <dt className="text-graphite/45">Member since</dt>
                    <dd className="font-medium">{formatDate(user.createdAt)}</dd>
                  </div>
                </dl>
                <div className="mt-7 flex flex-wrap gap-2.5">
                  <Link href="/shop" className="btn-outline btn-sm">Continue browsing <ArrowRight /></Link>
                  <button type="button" onClick={() => void handleLogout()} className="btn-outline btn-sm"><LogOut /> Sign out</button>
                </div>
              </div>

              {user.role === 'B2B' || business ? (
                <div className="border border-graphite/10 bg-graphite p-6 text-paper md:p-8">
                  <div className="flex items-center gap-2 text-electric-soft">
                    <Building2 className="h-4 w-4" />
                    <p className="label text-paper/50">Business account</p>
                  </div>
                  {business ? (
                    <>
                      <h2 className="mt-5 text-[28px] font-medium leading-[0.95] tracking-[-0.04em]">{business.companyName}</h2>
                      <dl className="mt-6 space-y-3 text-[12px]">
                        <div className="flex justify-between gap-4 border-b border-white/10 pb-2.5">
                          <dt className="text-paper/45">VAT number</dt>
                          <dd>{business.vatNumber || '—'}</dd>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-white/10 pb-2.5">
                          <dt className="text-paper/45">Partner status</dt>
                          <dd><span className={cn('rounded-full border px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide2', business.approvalStatus === 'APPROVED' ? 'border-emerald-300/30 text-emerald-200' : business.approvalStatus === 'REJECTED' ? 'border-red-300/30 text-red-200' : 'border-amber-300/30 text-amber-200')}>{titleCase(business.approvalStatus)}</span></dd>
                        </div>
                        <div className="flex justify-between gap-4 border-b border-white/10 pb-2.5">
                          <dt className="text-paper/45">Trade discount</dt>
                          <dd className="font-semibold tabular-nums">{Math.round(business.discountRate * 1000) / 10}%</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-paper/45">Price list</dt>
                          <dd>{titleCase(business.priceList)}</dd>
                        </div>
                      </dl>
                      {user.role === 'B2B' ? (
                        <Link href="/b2b" className="btn-light btn-sm mt-7">Open partner portal <ArrowUpRight /></Link>
                      ) : (
                        <p className="mt-6 text-[12px] leading-relaxed text-paper/50">Your application is with the studio. Partner tools unlock as soon as your account is approved.</p>
                      )}
                    </>
                  ) : (
                    <p className="mt-5 text-[13px] leading-relaxed text-paper/55">No business account is linked to this profile yet. Apply from the B2B studio page to unlock trade pricing, projects and PDF quotations.</p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col justify-between border border-graphite/10 bg-paper-deep/50 p-6 md:p-8">
                  <div>
                    <Building2 className="h-5 w-5 text-electric" strokeWidth={1.6} />
                    <h2 className="serif mt-5 text-[34px] leading-[0.98]">Design for a living?</h2>
                    <p className="mt-4 max-w-md text-[13px] leading-relaxed text-graphite/60">
                      Architects and interior designers can apply to the Atelier Zero B2B studio programme for trade pricing, project folders, PDF quotations and bespoke manufacturing.
                    </p>
                  </div>
                  <Link href="/b2b" className="btn-primary btn-sm mt-8 self-start">Explore the B2B programme <ArrowUpRight /></Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
