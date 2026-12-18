'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  Check,
  Lock,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminStats,
  AdminUserDto,
  BusinessAccountDto,
  CategoryDto,
  ConfigurationDto,
  OrderDto,
  OrderStatus,
  ProductDetail,
  Role,
} from '@atelier-zero/shared-types';
import { ORDER_STATUSES } from '@atelier-zero/shared-types';
import { Badge, EmptyState, Spinner } from '@/components/ui';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { api, errorMessage } from '@/lib/api';
import {
  ORDER_STATUS_LABEL,
  PAYMENT_STATUS_LABEL,
  cn,
  formatDate,
  formatDateTime,
  formatPrice,
  titleCase,
} from '@/lib/format';
import { EASE } from '@/lib/motion';

type AdminProductDto = ProductDetail & {
  createdAt: string;
  updatedAt: string;
  totalStock: number;
};

type TabId = 'overview' | 'orders' | 'products' | 'partners' | 'customers';

const TABS: { id: TabId; label: string; icon: typeof BarChart3 }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'products', label: 'Products & inventory', icon: Package },
  { id: 'partners', label: 'B2B partners', icon: Building2 },
  { id: 'customers', label: 'Customers', icon: Users },
];

const IMAGE_PRESETS = [
  '/images/halo-floor-lamp.jpg',
  '/images/orbit-pendant.jpg',
  '/images/arc-table-lamp.jpg',
  '/images/meridian-sconce.jpg',
  '/images/monolith-console.jpg',
  '/images/velo-lounge-chair.jpg',
  '/images/axis-mirror.svg',
];
const MODEL_PRESETS = ['/models/lamp.glb', '/models/pendant.glb', '/models/console.glb', '/models/table-lamp.glb', '/models/sconce.glb', '/models/chair.glb', '/models/mirror.glb'];

const EMPTY_PRODUCT_FORM = {
  name: '',
  description: '',
  basePrice: '',
  sku: '',
  imageUrl: '/images/halo-floor-lamp.jpg',
  modelUrl: '',
  leadTimeDays: '42',
  stock: '5',
  isFeatured: false,
  categoryId: '',
};

function orderTone(status: OrderStatus): 'green' | 'blue' | 'amber' | 'red' | 'neutral' {
  if (status === 'PAID' || status === 'PROCESSING' || status === 'DELIVERED') return 'green';
  if (status === 'SHIPPED') return 'blue';
  if (status === 'PENDING_PAYMENT' || status === 'PARTIALLY_REFUNDED') return 'amber';
  if (status === 'CANCELLED' || status === 'REFUNDED') return 'red';
  return 'neutral';
}

export function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const { notify } = useToast();

  const [tab, setTab] = useState<TabId>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [products, setProducts] = useState<AdminProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [partners, setPartners] = useState<BusinessAccountDto[]>([]);
  const [customers, setCustomers] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>({});
  const [showProductForm, setShowProductForm] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [productFormError, setProductFormError] = useState<string | null>(null);

  const isAdmin = Boolean(user && user.role === 'ADMIN');

  const loadTab = useCallback(
    async (target: TabId) => {
      if (!user || user.role !== 'ADMIN') return;
      setLoading(true);
      setError(null);
      try {
        if (target === 'overview') {
          setStats(await api<AdminStats>('/admin/stats'));
        } else if (target === 'orders') {
          const result = await api<OrderDto[]>('/admin/orders');
          setOrders(Array.isArray(result) ? result : []);
        } else if (target === 'products') {
          const [list, cats] = await Promise.all([
            api<AdminProductDto[]>('/admin/products'),
            api<CategoryDto[]>('/admin/categories').catch(() => [] as CategoryDto[]),
          ]);
          const safeList = Array.isArray(list) ? list : [];
          setProducts(safeList);
          setCategories(Array.isArray(cats) ? cats : []);
          const drafts: Record<string, string> = {};
          safeList.forEach((product) => product.variants.forEach((variant) => { drafts[variant.id] = String(variant.stock ?? 0); }));
          setStockDrafts(drafts);
        } else if (target === 'partners') {
          const list = await api<BusinessAccountDto[]>('/admin/b2b/accounts');
          const safeList = Array.isArray(list) ? list : [];
          setPartners(safeList);
          const drafts: Record<string, string> = {};
          safeList.forEach((account) => { drafts[account.id] = String(Math.round(account.discountRate * 1000) / 10); });
          setDiscountDrafts(drafts);
        } else if (target === 'customers') {
          const result = await api<AdminUserDto[]>('/admin/users');
          setCustomers(Array.isArray(result) ? result : []);
        }
      } catch (reason) {
        setError(errorMessage(reason));
      } finally {
        setLoading(false);
      }
    },
    [user],
  );

  useEffect(() => {
    if (isAdmin) void loadTab(tab);
  }, [tab, isAdmin, loadTab]);

  /* ── Order actions ─────────────────────────────────────────────────────── */
  const updateOrderStatus = async (order: OrderDto, status: OrderStatus) => {
    setBusy(`order-${order.id}`);
    try {
      const updated = await api<OrderDto>(`/admin/orders/${order.id}/status`, { method: 'PATCH', body: { status } });
      setOrders((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      notify(`${order.orderNumber} moved to ${ORDER_STATUS_LABEL[status] ?? status}.`, 'success');
    } catch (reason) {
      notify(errorMessage(reason), 'error');
    } finally {
      setBusy(null);
    }
  };

  const refundOrder = async (order: OrderDto) => {
    const paid = order.payment?.amount ?? order.total;
    const refunded = order.payment?.refundedAmount ?? 0;
    const remaining = Math.round((paid - refunded) * 100) / 100;
    const raw = window.prompt(
      `Refund for ${order.orderNumber}.\nRemaining refundable: ${formatPrice(remaining, order.currency)}.\nEnter an amount, or leave empty for a full refund.`,
      '',
    );
    if (raw === null) return;
    const amount = raw.trim() === '' ? undefined : Number(raw.replace(',', '.'));
    if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) {
      notify('Enter a valid refund amount greater than zero.', 'error');
      return;
    }
    setBusy(`refund-${order.id}`);
    try {
      const result = await api<{ order: OrderDto }>(`/admin/orders/${order.id}/refund`, {
        method: 'POST',
        body: amount === undefined ? {} : { amount },
      });
      if (result.order) setOrders((previous) => previous.map((entry) => (entry.id === result.order.id ? result.order : entry)));
      else await loadTab('orders');
      notify(`Refund issued for ${order.orderNumber}.`, 'success');
    } catch (reason) {
      notify(errorMessage(reason), 'error');
    } finally {
      setBusy(null);
    }
  };

  /* ── Product & inventory actions ───────────────────────────────────────── */
  const saveStock = async (product: AdminProductDto, variantId: string) => {
    const raw = stockDrafts[variantId];
    const quantity = Number(raw);
    if (raw === undefined || raw === '' || !Number.isInteger(quantity) || quantity < 0) {
      notify('Stock must be a whole number of zero or more.', 'error');
      return;
    }
    setBusy(`stock-${variantId}`);
    try {
      const result = await api<{ quantity: number; reservedQuantity: number; available: number; variantId: string }>(`/admin/inventory/${variantId}`, {
        method: 'PATCH',
        body: { quantity },
      });
      setProducts((previous) =>
        previous.map((entry) =>
          entry.id !== product.id
            ? entry
            : {
                ...entry,
                totalStock: entry.variants.reduce((sum, variant) => sum + (variant.id === variantId ? result.quantity : variant.stock ?? 0), 0),
                variants: entry.variants.map((variant) =>
                  variant.id === variantId
                    ? { ...variant, stock: result.quantity, availableStock: Math.max(0, result.quantity - result.reservedQuantity) }
                    : variant,
                ),
              },
        ),
      );
      setStockDrafts((previous) => ({ ...previous, [variantId]: String(result.quantity) }));
      notify(`${product.name} · ${result.quantity} in stock (${result.reservedQuantity} reserved).`, 'success');
    } catch (reason) {
      notify(errorMessage(reason), 'error');
    } finally {
      setBusy(null);
    }
  };

  const archiveProduct = async (product: AdminProductDto) => {
    const restoring = Boolean(product.isArchived);
    if (!window.confirm(restoring ? `Restore "${product.name}" to the live catalogue?` : `Archive "${product.name}"? It will disappear from the storefront.`)) return;
    setBusy(`archive-${product.id}`);
    try {
      const updated = await api<AdminProductDto>(restoring ? `/admin/products/${product.id}` : `/admin/products/${product.id}`, {
        method: restoring ? 'PATCH' : 'DELETE',
        body: restoring ? { isArchived: false } : undefined,
      });
      setProducts((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      notify(restoring ? `${product.name} restored.` : `${product.name} archived.`, 'success');
    } catch (reason) {
      notify(errorMessage(reason), 'error');
    } finally {
      setBusy(null);
    }
  };

  const createProduct = async (event: React.FormEvent) => {
    event.preventDefault();
    setProductFormError(null);
    if (productForm.name.trim().length < 2) return setProductFormError('Enter a product name.');
    if (productForm.description.trim().length < 10) return setProductFormError('Description must be at least 10 characters.');
    const basePrice = Number(productForm.basePrice);
    if (!Number.isFinite(basePrice) || basePrice <= 0) return setProductFormError('Enter a base price greater than zero.');
    const leadTimeDays = Number(productForm.leadTimeDays);
    const stock = Number(productForm.stock);
    if (!Number.isInteger(leadTimeDays) || leadTimeDays < 1 || leadTimeDays > 365) return setProductFormError('Lead time must be between 1 and 365 days.');
    if (!Number.isInteger(stock) || stock < 0) return setProductFormError('Initial stock must be a whole number.');
    const sku = productForm.sku.trim();
    if (sku && sku.length < 3) return setProductFormError('SKU must be at least 3 characters, or leave it blank.');

    setBusy('create-product');
    try {
      const created = await api<AdminProductDto>('/admin/products', {
        method: 'POST',
        body: {
          name: productForm.name.trim(),
          description: productForm.description.trim(),
          basePrice,
          currency: 'EUR',
          sku: sku || undefined,
          imageUrl: productForm.imageUrl.trim() || null,
          modelUrl: productForm.modelUrl.trim() || null,
          leadTimeDays,
          stock,
          isFeatured: productForm.isFeatured,
          categoryIds: productForm.categoryId ? [productForm.categoryId] : [],
        },
      });
      setProducts((previous) => [created, ...previous]);
      setStockDrafts((previous) => {
        const next = { ...previous };
        created.variants.forEach((variant) => { next[variant.id] = String(variant.stock ?? 0); });
        return next;
      });
      setProductForm(EMPTY_PRODUCT_FORM);
      setShowProductForm(false);
      notify(`${created.name} added to the catalogue.`, 'success');
    } catch (reason) {
      setProductFormError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  };

  /* ── Partner actions ───────────────────────────────────────────────────── */
  const reviewPartner = async (account: BusinessAccountDto, approvalStatus: 'APPROVED' | 'REJECTED' | 'PENDING') => {
    setBusy(`partner-${account.id}`);
    try {
      const updated = await api<BusinessAccountDto>(`/admin/b2b/accounts/${account.id}`, { method: 'PATCH', body: { approvalStatus } });
      setPartners((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      setDiscountDrafts((previous) => ({ ...previous, [updated.id]: String(Math.round(updated.discountRate * 1000) / 10) }));
      notify(`${account.companyName} set to ${titleCase(approvalStatus)}.`, 'success');
    } catch (reason) {
      notify(errorMessage(reason), 'error');
    } finally {
      setBusy(null);
    }
  };

  const savePartnerDiscount = async (account: BusinessAccountDto) => {
    const percent = Number(discountDrafts[account.id]);
    if (!Number.isFinite(percent) || percent < 0 || percent > 50) {
      notify('Discount must be between 0% and 50%.', 'error');
      return;
    }
    setBusy(`discount-${account.id}`);
    try {
      const updated = await api<BusinessAccountDto>(`/admin/b2b/accounts/${account.id}`, {
        method: 'PATCH',
        body: { discountRate: Math.round(percent * 10) / 1000 },
      });
      setPartners((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      setDiscountDrafts((previous) => ({ ...previous, [updated.id]: String(Math.round(updated.discountRate * 1000) / 10) }));
      notify(`${account.companyName}: trade discount set to ${Math.round(updated.discountRate * 1000) / 10}%.`, 'success');
    } catch (reason) {
      notify(errorMessage(reason), 'error');
    } finally {
      setBusy(null);
    }
  };

  /* ── Customer role action ──────────────────────────────────────────────── */
  const updateRole = async (customer: AdminUserDto, role: Role) => {
    setBusy(`user-${customer.id}`);
    try {
      const updated = await api<AdminUserDto>(`/admin/users/${customer.id}/role`, { method: 'PATCH', body: { role } });
      setCustomers((previous) => previous.map((entry) => (entry.id === updated.id ? updated : entry)));
      notify(`${updated.email} is now ${titleCase(role)}.`, 'success');
    } catch (reason) {
      notify(errorMessage(reason), 'error');
    } finally {
      setBusy(null);
    }
  };

  /* ── Gates ─────────────────────────────────────────────────────────────── */
  if (authLoading) {
    return (
      <div className="flex min-h-[78vh] flex-col items-center justify-center gap-4 pt-[var(--nav-height)]">
        <Spinner className="h-6 w-6 text-electric" />
        <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">Checking studio access…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <section className="container-x flex min-h-[80vh] flex-col justify-center pb-24 pt-[calc(var(--nav-height)+3rem)]">
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-graphite/15 text-graphite/60">
          <Lock className="h-5 w-5" strokeWidth={1.6} />
        </span>
        <p className="eyebrow mt-7">Studio admin</p>
        <h1 className="mt-6 max-w-[13ch] text-[clamp(3rem,7.4vw,7rem)] font-medium leading-[0.85] tracking-[-0.058em]">
          {user ? 'This room is for the studio team.' : 'Operations, behind the curtain.'}
        </h1>
        <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-graphite/60">
          {user
            ? `You are signed in as ${user.email}. The admin dashboard needs a studio admin account — sign in with the admin credentials to continue.`
            : 'Sign in with a studio admin account to manage the catalogue, inventory, orders, refunds and B2B partner approvals.'}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link href={user ? `/login?next=%2Fadmin` : '/login?next=%2Fadmin'} className="btn-primary">
            Sign in as studio admin
          </Link>
          <Link href="/" className="btn-outline">Back to the showroom</Link>
        </div>
        <div className="mt-8 max-w-md border border-graphite/10 bg-paper-deep/50 px-4 py-3">
          <p className="label text-graphite/40">Seeded admin account</p>
          <p className="mt-2 font-mono text-[12px] text-graphite/70">admin@atelierzero.studio · Admin123!</p>
        </div>
      </section>
    );
  }

  const maxRevenue = stats ? Math.max(1, ...stats.revenueByDay.map((entry) => entry.revenue)) : 1;

  return (
    <div className="container-x pb-24 pt-[calc(var(--nav-height)+2.4rem)] md:pb-32 md:pt-[calc(var(--nav-height)+3.2rem)]">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, ease: EASE }} className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="eyebrow">Studio admin · {user?.email}</p>
          <h1 className="mt-5 text-[clamp(2.8rem,6vw,5.6rem)] font-medium leading-[0.86] tracking-[-0.056em]">
            Operations<span className="text-electric">.</span>
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={() => void loadTab(tab)} disabled={loading} className="btn-outline btn-sm">
            {loading ? <Spinner /> : <RefreshCw />} Refresh
          </button>
          <Link href="/" className="btn-primary btn-sm">View storefront</Link>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="no-scrollbar mt-9 flex gap-1 overflow-x-auto border-b border-graphite/10">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setTab(entry.id)}
            className={cn(
              'relative flex shrink-0 items-center gap-2 px-4 pb-4 pt-2 text-[11px] font-semibold uppercase tracking-wide2 transition-colors first:pl-0',
              tab === entry.id ? 'text-graphite' : 'text-graphite/40 hover:text-graphite/75',
            )}
          >
            <entry.icon className="h-3.5 w-3.5" strokeWidth={1.7} />
            {entry.label}
            {tab === entry.id && <span className="absolute inset-x-4 bottom-[-1px] h-[2px] bg-electric first:left-0" />}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {loading && !stats && tab === 'overview' && (
          <div className="flex items-center gap-3 py-16 text-[11px] uppercase tracking-wide2 text-graphite/40"><Spinner className="h-4 w-4 text-electric" /> Loading studio metrics…</div>
        )}
        {error && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border border-oxide/25 bg-oxide/[0.05] px-4 py-3 text-[12px] text-oxide" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => void loadTab(tab)} className="btn-outline btn-sm">Try again</button>
          </div>
        )}

        {/* ── OVERVIEW ─────────────────────────────────────────────────────── */}
        {tab === 'overview' && stats && (
          <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              {[
                { label: 'Paid revenue', value: formatPrice(stats.revenue), note: `${stats.paidOrderCount} paid orders` },
                { label: 'All orders', value: String(stats.orderCount), note: 'Including pending & cancelled' },
                { label: 'Average order', value: formatPrice(stats.averageOrderValue), note: 'Across paid orders' },
                { label: 'Customers', value: String(stats.customerCount), note: 'Registered accounts' },
                { label: 'Low stock', value: String(stats.lowStockCount), note: 'Variants at or below threshold', alert: stats.lowStockCount > 0 },
                { label: 'Pending B2B', value: String(stats.pendingB2bCount), note: 'Applications awaiting review', alert: stats.pendingB2bCount > 0 },
              ].map((card) => (
                <div key={card.label} className={cn('border bg-white/45 p-5', card.alert ? 'border-amber-600/30' : 'border-graphite/10')}>
                  <p className="label text-graphite/40">{card.label}</p>
                  <p className="mt-3 text-[clamp(1.7rem,2.6vw,2.4rem)] font-medium leading-none tracking-[-0.045em] tabular-nums">{card.value}</p>
                  <p className="mt-2.5 text-[10px] leading-snug text-graphite/40">{card.note}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
              {/* Revenue chart */}
              <div className="border border-graphite/10 bg-white/45 p-5 md:p-7">
                <div className="flex items-baseline justify-between gap-4">
                  <div>
                    <p className="eyebrow">Revenue by day</p>
                    <p className="mt-2 text-[11px] text-graphite/40">Paid orders · last {stats.revenueByDay.length} days</p>
                  </div>
                  <p className="text-[12px] font-semibold tabular-nums">{formatPrice(stats.revenue)}</p>
                </div>
                {stats.revenueByDay.length === 0 ? (
                  <p className="py-12 text-center text-[12px] text-graphite/40">No paid orders in this period yet.</p>
                ) : (
                  <div className="mt-7 flex h-[220px] items-end gap-1.5 sm:gap-3">
                    {stats.revenueByDay.map((entry) => {
                      const height = Math.max(3, Math.round((entry.revenue / maxRevenue) * 100));
                      return (
                        <div key={entry.date} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                          <div className="relative flex w-full flex-1 items-end">
                            <div
                              className="w-full bg-graphite/85 transition-colors duration-300 group-hover:bg-electric"
                              style={{ height: `${height}%` }}
                              title={`${entry.date}: ${formatPrice(entry.revenue)} · ${entry.orders} orders`}
                            />
                            <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap bg-graphite px-2 py-1 text-[9px] font-semibold text-paper group-hover:block">
                              {formatPrice(entry.revenue)}
                            </span>
                          </div>
                          <span className="w-full truncate text-center text-[8px] uppercase tracking-wide2 text-graphite/35">{entry.date.slice(5)}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Orders by status */}
              <div className="border border-graphite/10 bg-white/45 p-5 md:p-7">
                <p className="eyebrow">Orders by status</p>
                <ul className="mt-6 space-y-3.5">
                  {stats.ordersByStatus.length === 0 && <li className="text-[12px] text-graphite/40">No orders yet.</li>}
                  {stats.ordersByStatus.map((entry) => (
                    <li key={entry.status} className="flex items-center justify-between gap-4 text-[12px]">
                      <span className="flex items-center gap-2.5 text-graphite/65">
                        <span className={cn('h-1.5 w-1.5 rounded-full', entry.status === 'PAID' || entry.status === 'DELIVERED' ? 'bg-emerald-600' : entry.status === 'CANCELLED' || entry.status === 'REFUNDED' ? 'bg-oxide' : entry.status === 'PENDING_PAYMENT' || entry.status === 'PARTIALLY_REFUNDED' ? 'bg-amber-500' : 'bg-electric')} />
                        {ORDER_STATUS_LABEL[entry.status] ?? entry.status}
                      </span>
                      <span className="font-semibold tabular-nums">{entry.count}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-7 border-t border-graphite/10 pt-5">
                  <p className="label text-graphite/40">Low stock watch</p>
                  {stats.lowStock.length === 0 ? (
                    <p className="mt-3 text-[12px] text-graphite/40">Every variant is comfortably in stock.</p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {stats.lowStock.slice(0, 5).map((entry) => (
                        <li key={entry.variantId} className="flex items-center justify-between gap-3 text-[12px]">
                          <span className="min-w-0 truncate text-graphite/65">{entry.productName} <span className="text-graphite/35">· {entry.sku}</span></span>
                          <span className="shrink-0 font-semibold tabular-nums text-amber-700">{entry.available} left</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="border border-graphite/10 bg-white/45 p-5 md:p-7">
                <p className="eyebrow">Top objects by revenue</p>
                {stats.topProducts.length === 0 ? (
                  <p className="mt-6 text-[12px] text-graphite/40">No paid sales yet.</p>
                ) : (
                  <ul className="mt-6 space-y-4">
                    {stats.topProducts.map((entry, index) => (
                      <li key={entry.productId} className="flex items-center gap-4">
                        <span className="w-5 shrink-0 text-[10px] font-bold tracking-wide2 text-graphite/30">0{index + 1}</span>
                        <div className="h-[52px] w-[42px] shrink-0 overflow-hidden bg-paper-deep">
                          {entry.imageUrl ? <img src={entry.imageUrl} alt={entry.name} className="h-full w-full object-cover" /> : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold tracking-[-0.01em]">{entry.name}</p>
                          <p className="mt-0.5 text-[10px] uppercase tracking-wide2 text-graphite/40">{entry.unitsSold} {entry.unitsSold === 1 ? 'unit' : 'units'} sold</p>
                        </div>
                        <span className="shrink-0 text-[13px] font-semibold tabular-nums">{formatPrice(entry.revenue)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border border-graphite/10 bg-white/45 p-5 md:p-7">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="eyebrow">Recent orders</p>
                  <button type="button" onClick={() => setTab('orders')} className="link-line text-[10px] font-semibold uppercase tracking-wide2 text-graphite/50">All orders</button>
                </div>
                {stats.recentOrders.length === 0 ? (
                  <p className="mt-6 text-[12px] text-graphite/40">No orders yet.</p>
                ) : (
                  <div className="mt-5 overflow-x-auto">
                    <table className="table-base min-w-[420px]">
                      <thead>
                        <tr>
                          <th className="pt-2">Order</th>
                          <th className="pt-2">Status</th>
                          <th className="pt-2 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stats.recentOrders.slice(0, 6).map((order) => (
                          <tr key={order.id}>
                            <td>
                              <p className="text-[12px] font-semibold">{order.orderNumber}</p>
                              <p className="mt-0.5 text-[10px] text-graphite/40">{formatDateTime(order.createdAt)}</p>
                            </td>
                            <td><Badge tone={orderTone(order.status)}>{ORDER_STATUS_LABEL[order.status] ?? order.status}</Badge></td>
                            <td className="text-right text-[12px] font-semibold tabular-nums">{formatPrice(order.total, order.currency)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── ORDERS ───────────────────────────────────────────────────────── */}
        {tab === 'orders' && (
          <div className="border border-graphite/10 bg-white/45">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-graphite/10 px-5 py-4 md:px-7">
              <p className="text-[14px] font-semibold tracking-[-0.02em]">All orders <span className="ml-1 font-normal text-graphite/40">({orders.length})</span></p>
              <p className="text-[10px] uppercase tracking-wide2 text-graphite/35">Status changes follow the fulfilment workflow · refunds release stock</p>
            </div>
            {orders.length === 0 ? (
              <EmptyState className="border-0" title="No orders yet." description="Orders placed through checkout appear here for fulfilment and refunds." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base min-w-[980px]">
                  <thead>
                    <tr>
                      <th className="px-5 pt-4 md:px-7">Order</th>
                      <th className="px-3 pt-4">Customer</th>
                      <th className="px-3 pt-4">Placed</th>
                      <th className="px-3 pt-4">Payment</th>
                      <th className="px-3 pt-4">Status</th>
                      <th className="px-3 pt-4 text-right">Total</th>
                      <th className="px-5 pt-4 text-right md:px-7">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => {
                      const refundable = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'PARTIALLY_REFUNDED'].includes(order.status);
                      return (
                        <tr key={order.id}>
                          <td className="px-5 md:px-7">
                            <p className="text-[12px] font-semibold">{order.orderNumber}</p>
                            <p className="mt-0.5 text-[10px] text-graphite/40">{order.items.length} {order.items.length === 1 ? 'item' : 'items'}{order.trackingNumber ? ` · ${order.trackingNumber}` : ''}</p>
                          </td>
                          <td className="px-3">
                            <p className="max-w-[190px] truncate text-[12px] text-graphite/70">{order.email}</p>
                            <p className="mt-0.5 max-w-[190px] truncate text-[10px] text-graphite/40">{order.shippingAddress.city}, {order.shippingAddress.country}</p>
                          </td>
                          <td className="whitespace-nowrap px-3 text-[11px] text-graphite/55">{formatDateTime(order.createdAt)}</td>
                          <td className="px-3">
                            {order.payment ? (
                              <>
                                <Badge tone={order.payment.status === 'PAID' ? 'blue' : order.payment.status === 'REFUNDED' ? 'red' : order.payment.status === 'PARTIALLY_REFUNDED' ? 'amber' : 'neutral'}>
                                  {PAYMENT_STATUS_LABEL[order.payment.status] ?? order.payment.status}
                                </Badge>
                                {order.payment.refundedAmount > 0 && <p className="mt-1 text-[10px] tabular-nums text-graphite/40">−{formatPrice(order.payment.refundedAmount, order.currency)} refunded</p>}
                              </>
                            ) : (
                              <span className="text-[11px] text-graphite/35">—</span>
                            )}
                          </td>
                          <td className="px-3">
                            <select
                              value={order.status}
                              onChange={(event) => void updateOrderStatus(order, event.target.value as OrderStatus)}
                              disabled={busy === `order-${order.id}`}
                              aria-label={`Status for ${order.orderNumber}`}
                              className="h-9 cursor-pointer rounded-full border border-graphite/15 bg-transparent px-3 text-[10px] font-semibold uppercase tracking-wide2 focus:border-electric focus:outline-none disabled:opacity-40"
                            >
                              {ORDER_STATUSES.map((status) => (
                                <option key={status} value={status}>{ORDER_STATUS_LABEL[status] ?? status}</option>
                              ))}
                            </select>
                          </td>
                          <td className="whitespace-nowrap px-3 text-right text-[13px] font-semibold tabular-nums">
                            {formatPrice(order.total, order.currency)}
                            {order.shipping > 0 && <p className="mt-0.5 text-[9px] font-normal uppercase tracking-wide2 text-graphite/35">incl. {formatPrice(order.shipping, order.currency)} delivery</p>}
                          </td>
                          <td className="px-5 text-right md:px-7">
                            {refundable && (
                              <button type="button" onClick={() => void refundOrder(order)} disabled={busy === `refund-${order.id}`} className="btn-outline btn-sm">
                                {busy === `refund-${order.id}` ? <Spinner /> : <RotateCcw />} Refund
                              </button>
                            )}
                            {!refundable && order.status === 'PENDING_PAYMENT' && <span className="text-[10px] uppercase tracking-wide2 text-graphite/35">Awaiting payment</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── PRODUCTS & INVENTORY ─────────────────────────────────────────── */}
        {tab === 'products' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-xl text-[13px] leading-relaxed text-graphite/55">
                Create products, adjust live stock per variant, and archive pieces from the storefront. Stock changes respect reservations already held by checkouts.
              </p>
              <button type="button" onClick={() => setShowProductForm((value) => !value)} className={cn('btn-sm', showProductForm ? 'btn-outline' : 'btn-primary')}>
                {showProductForm ? 'Close' : <><Plus /> New product</>}
              </button>
            </div>

            {showProductForm && (
              <motion.form
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                onSubmit={(event) => void createProduct(event)}
                className="mt-6 border border-graphite/12 bg-white/45 p-5 md:p-7"
              >
                <p className="eyebrow">Add a product</p>
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="block lg:col-span-2">
                    <span className="field-label">Name</span>
                    <input value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} placeholder="Solstice Floor Light" className="input" />
                  </label>
                  <label className="block">
                    <span className="field-label">SKU <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                    <input value={productForm.sku} onChange={(event) => setProductForm({ ...productForm, sku: event.target.value })} placeholder="AZ-SOL-01" className="input" />
                  </label>
                  <label className="block sm:col-span-2 lg:col-span-3">
                    <span className="field-label">Description</span>
                    <textarea value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} rows={2} placeholder="A calm, columnar floor light in brushed aluminium and solid oak…" className="input resize-none" />
                  </label>
                  <label className="block">
                    <span className="field-label">Base price (EUR)</span>
                    <input type="number" min={0} step="0.01" value={productForm.basePrice} onChange={(event) => setProductForm({ ...productForm, basePrice: event.target.value })} placeholder="1680" className="input" />
                  </label>
                  <label className="block">
                    <span className="field-label">Initial stock</span>
                    <input type="number" min={0} step="1" value={productForm.stock} onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })} className="input" />
                  </label>
                  <label className="block">
                    <span className="field-label">Lead time (days)</span>
                    <input type="number" min={1} max={365} step="1" value={productForm.leadTimeDays} onChange={(event) => setProductForm({ ...productForm, leadTimeDays: event.target.value })} className="input" />
                  </label>
                  <label className="block">
                    <span className="field-label">Category</span>
                    <select value={productForm.categoryId} onChange={(event) => setProductForm({ ...productForm, categoryId: event.target.value })} className="input">
                      <option value="">Uncategorised</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="field-label">Image path or URL</span>
                    <input list="admin-image-presets" value={productForm.imageUrl} onChange={(event) => setProductForm({ ...productForm, imageUrl: event.target.value })} placeholder="/images/…" className="input" />
                    <datalist id="admin-image-presets">
                      {IMAGE_PRESETS.map((preset) => <option key={preset} value={preset} />)}
                    </datalist>
                  </label>
                  <label className="block">
                    <span className="field-label">3D model path <span className="normal-case tracking-normal text-graphite/35">(optional)</span></span>
                    <input list="admin-model-presets" value={productForm.modelUrl} onChange={(event) => setProductForm({ ...productForm, modelUrl: event.target.value })} placeholder="/models/…" className="input" />
                    <datalist id="admin-model-presets">
                      {MODEL_PRESETS.map((preset) => <option key={preset} value={preset} />)}
                    </datalist>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5 text-[12px] text-graphite/60 sm:col-span-2 lg:col-span-3">
                    <input type="checkbox" checked={productForm.isFeatured} onChange={(event) => setProductForm({ ...productForm, isFeatured: event.target.checked })} className="h-4 w-4 accent-electric" />
                    Feature this object on the homepage and collection sorts.
                  </label>
                </div>
                {productFormError && <p className="mt-5 border border-oxide/25 bg-oxide/[0.05] px-4 py-3 text-[12px] text-oxide" role="alert">{productFormError}</p>}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button type="submit" disabled={busy === 'create-product'} className="btn-electric btn-sm">
                    {busy === 'create-product' ? <Spinner /> : <Plus />}
                    {busy === 'create-product' ? 'Creating…' : 'Create product'}
                  </button>
                  <button type="button" onClick={() => { setProductForm(EMPTY_PRODUCT_FORM); setProductFormError(null); setShowProductForm(false); }} className="btn-outline btn-sm">Cancel</button>
                  <span className="text-[10px] uppercase tracking-wide2 text-graphite/35">A default variant and inventory record are created automatically</span>
                </div>
              </motion.form>
            )}

            {products.length === 0 && !loading ? (
              <EmptyState className="mt-8" title="No products found." description="Add the first product to open the catalogue." />
            ) : (
              <div className="mt-7 space-y-4">
                {products.map((product) => (
                  <article key={product.id} className={cn('border bg-white/45', product.isArchived ? 'border-graphite/10 opacity-70' : 'border-graphite/10')}>
                    <div className="flex flex-col gap-5 p-5 md:flex-row md:items-start md:p-6">
                      <div className="h-[112px] w-[90px] shrink-0 overflow-hidden bg-paper-deep">
                        {product.imageUrl ? <img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" /> : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[17px] font-medium tracking-[-0.03em]">{product.name}</h3>
                          {product.configurable && <Badge tone="blue">3D configurable</Badge>}
                          {product.isFeatured && <Badge>Featured</Badge>}
                          {product.isArchived && <Badge tone="red">Archived</Badge>}
                        </div>
                        <p className="mt-1.5 text-[10px] uppercase tracking-wide2 text-graphite/40">
                          /{product.slug} · {product.categories.map((category) => category.name).join(', ') || 'Uncategorised'} · Lead {product.leadTimeDays} days
                        </p>
                        <p className="mt-2.5 max-w-2xl text-[12px] leading-relaxed text-graphite/55">{product.description}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-6 md:flex-col md:items-end md:gap-3">
                        <div className="text-right">
                          <p className="text-[18px] font-medium leading-none tracking-[-0.035em] tabular-nums">{formatPrice(product.basePrice, product.currency || 'EUR')}</p>
                          <p className="mt-1.5 text-[10px] uppercase tracking-wide2 text-graphite/40">{product.totalStock} in stock · {product.variants.length} {product.variants.length === 1 ? 'variant' : 'variants'}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void archiveProduct(product)}
                          disabled={busy === `archive-${product.id}`}
                          className={cn('btn-outline btn-sm', !product.isArchived && 'hover:border-oxide hover:bg-oxide hover:text-white')}
                        >
                          {busy === `archive-${product.id}` ? <Spinner /> : product.isArchived ? <RotateCcw /> : <Trash2 />}
                          {product.isArchived ? 'Restore' : 'Archive'}
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-graphite/10 bg-paper/40 px-5 py-4 md:px-6">
                      <div className="grid gap-3">
                        {product.variants.map((variant) => (
                          <div key={variant.id} className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[12px] font-semibold tracking-[-0.01em]">
                                {variant.name} <span className="ml-1 font-mono text-[10px] font-normal text-graphite/40">{variant.sku}</span>
                                {variant.isDefault && <span className="ml-2 text-[9px] uppercase tracking-wide2 text-electric">Default</span>}
                              </p>
                              <p className="mt-0.5 text-[10px] text-graphite/40">
                                On hand {variant.stock ?? 0}
                                {typeof variant.availableStock === 'number' ? ` · Available ${variant.availableStock}` : ''}
                                {typeof variant.lowStockThreshold === 'number' ? ` · Low-stock alert at ${variant.lowStockThreshold}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="text-[9px] font-semibold uppercase tracking-wide2 text-graphite/35" htmlFor={`stock-${variant.id}`}>Stock</label>
                              <input
                                id={`stock-${variant.id}`}
                                type="number"
                                min={0}
                                step={1}
                                value={stockDrafts[variant.id] ?? String(variant.stock ?? 0)}
                                onChange={(event) => setStockDrafts((previous) => ({ ...previous, [variant.id]: event.target.value }))}
                                className="input h-9 w-24 py-0 text-center text-[12px] tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => void saveStock(product, variant.id)}
                                disabled={busy === `stock-${variant.id}` || String(variant.stock ?? 0) === stockDrafts[variant.id]}
                                className="btn-primary btn-sm disabled:cursor-not-allowed"
                              >
                                {busy === `stock-${variant.id}` ? <Spinner /> : <Check />} Save
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── B2B PARTNERS ─────────────────────────────────────────────────── */}
        {tab === 'partners' && (
          <div className="border border-graphite/10 bg-white/45">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-graphite/10 px-5 py-4 md:px-7">
              <p className="text-[14px] font-semibold tracking-[-0.02em]">Business accounts <span className="ml-1 font-normal text-graphite/40">({partners.length})</span></p>
              <p className="text-[10px] uppercase tracking-wide2 text-graphite/35">Approval upgrades the account to the partner role · discount 0–50%</p>
            </div>
            {partners.length === 0 ? (
              <EmptyState className="border-0" title="No business accounts yet." description="Applications submitted through the B2B studio page arrive here for review." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base min-w-[860px]">
                  <thead>
                    <tr>
                      <th className="px-5 pt-4 md:px-7">Company</th>
                      <th className="px-3 pt-4">Status</th>
                      <th className="px-3 pt-4">Trade discount</th>
                      <th className="px-5 pt-4 text-right md:px-7">Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {partners.map((account) => (
                      <tr key={account.id}>
                        <td className="px-5 md:px-7">
                          <p className="text-[13px] font-semibold tracking-[-0.01em]">{account.companyName}</p>
                          <p className="mt-0.5 text-[11px] text-graphite/45">{account.contactName || '—'} · {account.user?.email || '—'}</p>
                          <p className="mt-0.5 text-[10px] text-graphite/35">VAT {account.vatNumber || '—'} · Applied {formatDate(account.createdAt)}</p>
                        </td>
                        <td className="px-3">
                          <Badge tone={account.approvalStatus === 'APPROVED' ? 'green' : account.approvalStatus === 'REJECTED' ? 'red' : 'amber'}>{titleCase(account.approvalStatus)}</Badge>
                        </td>
                        <td className="px-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              max={50}
                              step={0.5}
                              value={discountDrafts[account.id] ?? String(Math.round(account.discountRate * 1000) / 10)}
                              onChange={(event) => setDiscountDrafts((previous) => ({ ...previous, [account.id]: event.target.value }))}
                              aria-label={`Discount percent for ${account.companyName}`}
                              className="input h-9 w-20 py-0 text-center text-[12px] tabular-nums"
                            />
                            <span className="text-[11px] text-graphite/45">%</span>
                            <button type="button" onClick={() => void savePartnerDiscount(account)} disabled={busy === `discount-${account.id}`} className="btn-outline btn-sm">
                              {busy === `discount-${account.id}` ? <Spinner /> : <Check />} Save
                            </button>
                          </div>
                        </td>
                        <td className="px-5 text-right md:px-7">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {account.approvalStatus !== 'APPROVED' && (
                              <button type="button" onClick={() => void reviewPartner(account, 'APPROVED')} disabled={busy === `partner-${account.id}`} className="btn-primary btn-sm">
                                {busy === `partner-${account.id}` ? <Spinner /> : <Check />} Approve
                              </button>
                            )}
                            {account.approvalStatus !== 'REJECTED' && (
                              <button type="button" onClick={() => void reviewPartner(account, 'REJECTED')} disabled={busy === `partner-${account.id}`} className="btn-outline btn-sm">
                                <X /> Reject
                              </button>
                            )}
                            {account.approvalStatus !== 'PENDING' && (
                              <button type="button" onClick={() => void reviewPartner(account, 'PENDING')} disabled={busy === `partner-${account.id}`} className="btn-outline btn-sm">
                                Reopen
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── CUSTOMERS ────────────────────────────────────────────────────── */}
        {tab === 'customers' && (
          <div className="border border-graphite/10 bg-white/45">
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-graphite/10 px-5 py-4 md:px-7">
              <p className="text-[14px] font-semibold tracking-[-0.02em]">Accounts <span className="ml-1 font-normal text-graphite/40">({customers.length})</span></p>
              <p className="text-[10px] uppercase tracking-wide2 text-graphite/35">Role changes take effect immediately on the user&apos;s next request</p>
            </div>
            {customers.length === 0 ? (
              <EmptyState className="border-0" title="No customers yet." description="Registered accounts appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base min-w-[760px]">
                  <thead>
                    <tr>
                      <th className="px-5 pt-4 md:px-7">Customer</th>
                      <th className="px-3 pt-4 text-right">Orders</th>
                      <th className="px-3 pt-4 text-right">Total spent</th>
                      <th className="px-3 pt-4">Joined</th>
                      <th className="px-5 pt-4 text-right md:px-7">Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.id}>
                        <td className="px-5 md:px-7">
                          <p className="text-[13px] font-semibold tracking-[-0.01em]">{customer.name || '—'} {customer.id === user?.id && <span className="ml-1 text-[9px] uppercase tracking-wide2 text-electric">You</span>}</p>
                          <p className="mt-0.5 text-[11px] text-graphite/45">{customer.email}</p>
                          {customer.businessAccount && <p className="mt-0.5 text-[10px] text-graphite/35">{customer.businessAccount.companyName} · {titleCase(customer.businessAccount.approvalStatus)}</p>}
                        </td>
                        <td className="px-3 text-right text-[12px] tabular-nums">{customer.orderCount}</td>
                        <td className="px-3 text-right text-[12px] font-semibold tabular-nums">{formatPrice(customer.totalSpent)}</td>
                        <td className="whitespace-nowrap px-3 text-[11px] text-graphite/50">{formatDate(customer.createdAt)}</td>
                        <td className="px-5 text-right md:px-7">
                          <select
                            value={customer.role}
                            onChange={(event) => void updateRole(customer, event.target.value as Role)}
                            disabled={busy === `user-${customer.id}`}
                            aria-label={`Role for ${customer.email}`}
                            className="h-9 cursor-pointer rounded-full border border-graphite/15 bg-transparent px-3 text-[10px] font-semibold uppercase tracking-wide2 focus:border-electric focus:outline-none disabled:opacity-40"
                          >
                            <option value="CUSTOMER">Private client</option>
                            <option value="B2B">B2B partner</option>
                            <option value="ADMIN">Studio admin</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
