'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Lightbulb,
  Moon,
  Move,
  RotateCcw,
  Share2,
  ShoppingBag,
  Sun,
} from 'lucide-react';
import type {
  ConfigurationDimensions,
  ConfigurationDto,
  ConfigurationSelection,
  LightingPreset,
  ProductDetail,
  ProductListResponse,
  ProductSummary,
} from '@atelier-zero/shared-types';
import {
  calculateConfigurationPrice,
  defaultDimensions,
  defaultSelection,
} from '@atelier-zero/shared-validation';
import { ConfiguratorViewer } from '@/components/three/Viewer';
import { LIGHTING_CONFIG, MATERIAL_PRESETS } from '@/components/three/materials';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/components/providers/AuthProvider';
import { useCart } from '@/components/providers/CartProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { api, errorMessage } from '@/lib/api';
import { FALLBACK_PRODUCTS } from '@/lib/catalog-fallback';
import { cn, formatPrice } from '@/lib/format';
import { EASE } from '@/lib/motion';

const LIGHTING_ICONS: Record<LightingPreset, typeof Sun> = {
  studio: Sun,
  warm: Lightbulb,
  dramatic: Moon,
};

const LIGHTING_ORDER: LightingPreset[] = ['studio', 'warm', 'dramatic'];

function deltaLabel(amount: number, currency: string): string {
  if (amount === 0) return 'Included';
  if (amount > 0) return `+${formatPrice(amount, currency)}`;
  return `−${formatPrice(Math.abs(amount), currency)}`;
}

function valueSwatch(modelKey: string | null, swatch: string | null): string {
  if (swatch) return swatch;
  if (modelKey && MATERIAL_PRESETS[modelKey]?.color) return MATERIAL_PRESETS[modelKey].color as string;
  return '#C9CDD2';
}

type ValuesMap = Record<string, string | string[] | null>;

export function ConfiguratorStudio() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { addItem } = useCart();
  const { notify } = useToast();

  const productParam = searchParams.get('product');
  const configParam = searchParams.get('configuration') ?? searchParams.get('c');

  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [values, setValues] = useState<ValuesMap>({});
  const [dimensions, setDimensions] = useState<ConfigurationDimensions>({});
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('studio');

  const [configId, setConfigId] = useState<string | null>(null);
  const [editToken, setEditToken] = useState<string | null>(null);
  const [owned, setOwned] = useState(false);
  const [sharedNotice, setSharedNotice] = useState(false);
  const [configuration, setConfiguration] = useState<ConfigurationDto | null>(null);
  const [configName, setConfigName] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [synced, setSynced] = useState(false);
  const [adding, setAdding] = useState(false);
  const [savingAccount, setSavingAccount] = useState(false);
  const [savedToAccount, setSavedToAccount] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [viewerReady, setViewerReady] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [activeOption, setActiveOption] = useState<string | null>(null);

  const stateRef = useRef({
    product: null as ProductDetail | null,
    values: {} as ValuesMap,
    dimensions: {} as ConfigurationDimensions,
    lightingPreset: 'studio' as LightingPreset,
    configId: null as string | null,
    editToken: null as string | null,
    owned: false,
    configName: '',
  });
  const skipNextSyncRef = useRef(false);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const generationRef = useRef(0);
  const userRef = useRef(user);
  userRef.current = user;

  useEffect(() => {
    stateRef.current = {
      ...stateRef.current,
      product,
      values,
      dimensions,
      lightingPreset,
      configId,
      editToken,
      owned,
      configName,
    };
  }, [product, values, dimensions, lightingPreset, configId, editToken, owned, configName]);

  /* ── Initialise from URL (product slug or shared configuration id) ─────── */
  useEffect(() => {
    if (authLoading) return;
    // Our own replaceState() updates the query string after a sync; never re-initialise for that.
    if (configParam && stateRef.current.owned && stateRef.current.configId === configParam) return;
    const generation = ++generationRef.current;
    let cancelled = false;
    queueRef.current = Promise.resolve();

    async function init() {
      setLoading(true);
      setLoadError(null);
      setServerError(null);
      setConfiguration(null);
      setConfigId(null);
      setEditToken(null);
      setOwned(false);
      setSharedNotice(false);
      setSavedToAccount(false);
      setShareCopied(false);
      setConfigName('');
      setViewerReady(false);
      setActiveOption(null);
      setProducts([]);

      try {
        let list: ProductSummary[] = [];
        try {
          const response = await api<ProductListResponse>('/products?limit=48');
          list = response?.items ?? [];
        } catch {
          list = FALLBACK_PRODUCTS;
        }
        if (cancelled || generation !== generationRef.current) return;
        setProducts(list);

        let loadedConfig: ConfigurationDto | null = null;
        let slug = productParam ?? '';
        if (configParam) {
          loadedConfig = await api<ConfigurationDto>(`/configurations/${encodeURIComponent(configParam)}`);
          if (!slug) {
            slug = loadedConfig.productSlug ?? list.find((entry) => entry.id === loadedConfig!.productId)?.slug ?? '';
          }
        }
        if (!slug) {
          slug = list.find((entry) => entry.configurable)?.slug ?? list[0]?.slug ?? 'halo-n01-floor-lamp';
        }

        const detail = await api<ProductDetail>(`/products/${encodeURIComponent(slug)}`);
        if (cancelled || generation !== generationRef.current) return;
        if (!detail.configurable || !detail.options?.length) {
          throw new Error('This piece is not configurable — it is available as a finished object.');
        }

        const defaults = defaultSelection(detail.options);
        const defaultDims = defaultDimensions(detail.dimensionRules ?? []);
        const baseValues: ValuesMap = loadedConfig
          ? { ...defaults.values, ...(loadedConfig.selections?.values ?? {}) }
          : defaults.values;
        const baseDims: ConfigurationDimensions = loadedConfig
          ? { ...defaultDims, ...(loadedConfig.dimensions ?? {}) }
          : defaultDims;
        const baseLighting: LightingPreset = loadedConfig?.selections?.lightingPreset ?? 'studio';

        skipNextSyncRef.current = true;
        setProduct(detail);
        setValues(baseValues);
        setDimensions(baseDims);
        setLightingPreset(baseLighting);

        if (loadedConfig) {
          const currentUser = userRef.current;
          const isOwner = Boolean(currentUser && loadedConfig.userId === currentUser.id);
          const token = loadedConfig.editToken ?? null;
          setConfiguration(loadedConfig);
          setConfigId(loadedConfig.id);
          setSynced(true);
          setConfigName(loadedConfig.name && loadedConfig.name !== 'Custom configuration' ? loadedConfig.name : '');
          if (isOwner) {
            setOwned(true);
            setEditToken(null);
            setSavedToAccount(true);
          } else if (token) {
            setOwned(true);
            setEditToken(token);
          } else {
            setOwned(false);
            setEditToken(null);
            setSharedNotice(true);
          }
        }
      } catch (error) {
        if (!cancelled && generation === generationRef.current) setLoadError(errorMessage(error));
      } finally {
        if (!cancelled && generation === generationRef.current) setLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [productParam, configParam, authLoading, reloadKey]);

  /* ── Authoritative sync: create once, then calculate (PATCH-equivalent) ── */
  const syncNow = useCallback(async (): Promise<ConfigurationDto | null> => {
    const generation = generationRef.current;
    const task = queueRef.current.then(async () => {
      const snapshot = stateRef.current;
      if (!snapshot.product || generation !== generationRef.current) return null;
      setSaving(true);
      try {
        const selections: ConfigurationSelection = {
          values: snapshot.values,
          lightingPreset: snapshot.lightingPreset,
        };
        let result: ConfigurationDto;
        if (!snapshot.configId || !snapshot.owned) {
          result = await api<ConfigurationDto>('/configurations', {
            method: 'POST',
            body: {
              productId: snapshot.product.id,
              ...(snapshot.configName.trim() ? { name: snapshot.configName.trim() } : {}),
              selections,
              dimensions: snapshot.dimensions,
            },
          });
          stateRef.current = {
            ...stateRef.current,
            configId: result.id,
            editToken: result.editToken ?? stateRef.current.editToken,
            owned: true,
          };
          if (generation !== generationRef.current) return null;
          setConfigId(result.id);
          setEditToken(result.editToken ?? null);
          setOwned(true);
          setSharedNotice(false);
        } else {
          result = await api<ConfigurationDto>(`/configurations/${encodeURIComponent(snapshot.configId)}/calculate`, {
            method: 'POST',
            body: { selections, dimensions: snapshot.dimensions },
            headers: snapshot.editToken ? { 'x-config-token': snapshot.editToken } : undefined,
          });
        }
        if (generation !== generationRef.current) return null;
        setConfiguration(result);
        setServerError(null);
        setSynced(true);
        const params = new URLSearchParams(window.location.search);
        params.delete('product');
        params.delete('c');
        params.set('configuration', result.id);
        window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
        return result;
      } catch (error) {
        if (generation === generationRef.current) setServerError(errorMessage(error));
        return null;
      } finally {
        if (generation === generationRef.current) setSaving(false);
      }
    });
    queueRef.current = task.catch(() => null);
    return task;
  }, []);

  /* ── Debounced auto-save + recalculation after every change ─────────────── */
  useEffect(() => {
    if (loading || !product) return;
    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }
    const generation = generationRef.current;
    setSynced(false);
    setServerError(null);
    const timer = window.setTimeout(() => {
      void syncNow().then(() => {
        if (generation === generationRef.current) {
          // `synced` is set by syncNow on success; this hook only exists to debounce.
        }
      });
    }, 750);
    return () => window.clearTimeout(timer);
  }, [values, dimensions, lightingPreset, product, loading, syncNow]);

  const localBreakdown = useMemo(() => {
    if (!product) return null;
    return calculateConfigurationPrice(
      product,
      { values, lightingPreset },
      dimensions,
      product.currency || 'EUR',
    );
  }, [product, values, lightingPreset, dimensions]);

  const currency = product?.currency || 'EUR';
  const displayPrice = synced && configuration ? configuration.calculatedPrice : localBreakdown?.total ?? 0;
  const errors = serverError ? [serverError] : localBreakdown?.errors ?? [];
  const isValid = Boolean(localBreakdown?.valid) && !serverError;
  const isDark = lightingPreset === 'dramatic';
  const configurableProducts = useMemo(() => {
    const list = products.filter((entry) => entry.configurable);
    if (product && !list.some((entry) => entry.id === product.id)) {
      return [{ ...product } as ProductSummary, ...list];
    }
    return list;
  }, [products, product]);

  /* ── Handlers ───────────────────────────────────────────────────────────── */
  const chooseProduct = (slug: string) => {
    if (slug === product?.slug && !configId) return;
    router.push(`/configurator?product=${encodeURIComponent(slug)}`);
  };

  const focusOption = useCallback((optionKey: string) => {
    setActiveOption(optionKey);
    window.setTimeout(() => {
      document.getElementById(`option-${optionKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }, []);

  const setSingle = (optionKey: string, valueKey: string) => {
    setValues((previous) => ({ ...previous, [optionKey]: valueKey }));
    setActiveOption(optionKey);
    setSavedToAccount(false);
  };

  const toggleComponent = (optionKey: string, valueKey: string) => {
    setValues((previous) => {
      const current = Array.isArray(previous[optionKey]) ? (previous[optionKey] as string[]) : [];
      const next = current.includes(valueKey) ? current.filter((entry) => entry !== valueKey) : [...current, valueKey];
      return { ...previous, [optionKey]: next };
    });
    setActiveOption(optionKey);
    setSavedToAccount(false);
  };

  const setDimension = (key: string, value: number) => {
    setDimensions((previous) => ({ ...previous, [key]: value }));
    setSavedToAccount(false);
  };

  const resetComposition = () => {
    if (!product) return;
    const defaults = defaultSelection(product.options);
    skipNextSyncRef.current = false;
    setValues(defaults.values);
    setDimensions(defaultDimensions(product.dimensionRules ?? []));
    setLightingPreset('studio');
    setActiveOption(null);
    notify('Composition reset to standard specification.', 'info');
  };

  const handleAddToCart = async () => {
    if (!product) return;
    if (!isValid) {
      notify(errors[0] ?? 'Resolve the highlighted details before adding to cart.', 'error');
      return;
    }
    setAdding(true);
    const result = await syncNow();
    if (!result) {
      setAdding(false);
      notify('The studio could not validate this composition. Check the details and try again.', 'error');
      return;
    }
    const token = stateRef.current.editToken;
    await addItem({ configurationId: result.id, quantity: 1 }, { configToken: token, openDrawer: true });
    setAdding(false);
  };

  const handleShare = async () => {
    const result = await syncNow();
    if (!result) {
      notify('The composition needs to be valid before it can be shared.', 'error');
      return;
    }
    const url = `${window.location.origin}/configurator?configuration=${result.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      notify('Share link copied to clipboard.', 'success');
      window.setTimeout(() => setShareCopied(false), 2600);
    } catch {
      notify(`Copy this link to share: ${url}`, 'info');
    }
  };

  const handleSaveToAccount = async () => {
    setSavingAccount(true);
    try {
      const result = await syncNow();
      if (!result) {
        notify('The composition needs to be valid before it can be saved.', 'error');
        return;
      }
      if (!userRef.current) {
        notify('Sign in or create an account to save this composition.', 'info');
        router.push(`/login?next=${encodeURIComponent(`/configurator?configuration=${result.id}`)}`);
        return;
      }
      const copy = await api<ConfigurationDto>(`/configurations/${encodeURIComponent(result.id)}/save`, {
        method: 'POST',
        body: { name: configName.trim() || `${product?.name ?? 'Atelier Zero'} — custom` },
      });
      stateRef.current = {
        ...stateRef.current,
        configId: copy.id,
        editToken: copy.editToken ?? null,
        owned: true,
      };
      setConfiguration(copy);
      setConfigId(copy.id);
      setEditToken(copy.editToken ?? null);
      setOwned(true);
      setSavedToAccount(true);
      setSharedNotice(false);
      const params = new URLSearchParams(window.location.search);
      params.delete('product');
      params.delete('c');
      params.set('configuration', copy.id);
      window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
      notify('Saved to your account library.', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSavingAccount(false);
    }
  };

  const shareUrl = configId && typeof window !== 'undefined' ? `${window.location.origin}/configurator?configuration=${configId}` : null;

  /* ── Render ─────────────────────────────────────────────────────────────── */
  if (loading) {
    return (
      <section className="container-x flex min-h-[80vh] flex-col items-center justify-center gap-4 pt-[var(--nav-height)]">
        <Spinner className="h-6 w-6 text-electric" />
        <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">Preparing the studio configurator…</p>
      </section>
    );
  }

  if (loadError || !product) {
    return (
      <>
        <section className="container-x flex min-h-[78vh] flex-col justify-center pb-20 pt-[calc(var(--nav-height)+3rem)]">
          <p className="eyebrow">Configurator</p>
          <h1 className="display mt-6 max-w-[13ch] text-[clamp(2.8rem,7vw,6.4rem)]">
            The studio is <em className="serif font-normal italic">not available.</em>
          </h1>
          <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-graphite/60">
            {loadError ?? 'This piece could not be loaded.'} Start the API and database, or return to the collection to keep browsing.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="btn-primary">
              Try again
            </button>
            <Link href="/shop" className="btn-outline">
              View the collection
            </Link>
            <Link href="/configurator" className="btn-outline">
              Open the Halo configurator
            </Link>
          </div>
        </section>
        <SiteFooter />
      </>
    );
  }

  const lighting = LIGHTING_CONFIG[lightingPreset] ?? LIGHTING_CONFIG.studio;
  const optionLines = localBreakdown?.optionLines ?? [];
  const dimensionLines = localBreakdown?.dimensionLines ?? [];
  const rules = product.dimensionRules ?? [];

  return (
    <>
      <section className="relative bg-paper pt-[var(--nav-height)]" aria-label="3D product configurator">
        <div className="grid lg:h-[calc(100svh-var(--nav-height))] lg:min-h-[680px] lg:grid-cols-[330px_minmax(0,1fr)_320px] xl:grid-cols-[360px_minmax(0,1fr)_350px]">
          {/* ── Left: options ────────────────────────────────────────────── */}
          <aside className="order-2 border-t border-graphite/10 bg-paper lg:order-1 lg:h-full lg:overflow-y-auto lg:border-r lg:border-t-0">
            <div className="space-y-7 p-5 md:p-6">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <p className="eyebrow">Compose</p>
                  <Link href={`/product/${product.slug}`} className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/45 transition hover:text-electric">
                    Product details <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
                <h2 className="mt-4 text-[26px] font-medium leading-[0.95] tracking-[-0.045em]">{product.name}</h2>
                <p className="mt-2 text-[11px] leading-relaxed text-graphite/45">
                  Select a material, finish or proportion. Drag to rotate, scroll to zoom, and click a part of the object to inspect or customise it. The studio server confirms every price.
                </p>

                {configurableProducts.length > 1 && (
                  <div className="mt-5">
                    <p className="field-label">Piece</p>
                    <div className="flex flex-wrap gap-2">
                      {configurableProducts.map((entry) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => chooseProduct(entry.slug)}
                          className={cn('chip', entry.slug === product.slug && 'border-graphite bg-graphite text-paper hover:border-graphite')}
                        >
                          {entry.name.replace(/ N°\d+/, '')}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {sharedNotice && (
                <div className="border border-electric/25 bg-electric/[0.05] px-3.5 py-3 text-[11px] leading-relaxed text-graphite/70">
                  <span className="font-semibold text-electric">Shared composition.</span> Change anything and your version is saved as a new configuration — the original stays untouched.
                </div>
              )}

              {/* Options */}
              {product.options
                .slice()
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((option) => {
                  const isComponent = option.multiple || option.optionType === 'COMPONENT';
                  const raw = values[option.key];
                  const selectedKeys = Array.isArray(raw) ? raw : typeof raw === 'string' ? [raw] : [];
                  const selectedLabel = selectedKeys
                    .map((key) => option.values.find((entry) => entry.key === key)?.label)
                    .filter(Boolean)
                    .join(' + ');
                  return (
                    <div
                      key={option.id}
                      id={`option-${option.key}`}
                      className={cn(
                        'scroll-mt-28 border-t border-graphite/10 pt-5 transition-all duration-500',
                        activeOption === option.key && '-ml-3 border-l-2 border-l-electric border-t-transparent pl-3',
                      )}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <p className="field-label mb-0">{option.label}</p>
                        <span className="truncate text-[10px] font-medium text-graphite/45">{selectedLabel || 'None'}</span>
                      </div>
                      {option.description && <p className="mt-1.5 text-[11px] leading-relaxed text-graphite/40">{option.description}</p>}

                      {isComponent ? (
                        <div className="mt-3 space-y-2">
                          {option.values.map((value) => {
                            const active = selectedKeys.includes(value.key);
                            return (
                              <button
                                key={value.id}
                                type="button"
                                onClick={() => toggleComponent(option.key, value.key)}
                                aria-pressed={active}
                                className={cn(
                                  'flex w-full items-center gap-3 border px-3 py-2.5 text-left transition-all duration-300',
                                  active ? 'border-graphite bg-graphite text-paper' : 'border-graphite/12 hover:border-graphite/40',
                                )}
                              >
                                <span
                                  className={cn(
                                    'flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[2px] border transition',
                                    active ? 'border-electric bg-electric text-white' : 'border-graphite/25',
                                  )}
                                >
                                  {active && <Check className="h-3 w-3" />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-[12px] font-semibold tracking-[-0.01em]">{value.label}</span>
                                </span>
                                <span className={cn('shrink-0 text-[10px] tabular-nums', active ? 'text-paper/55' : 'text-graphite/40')}>
                                  {deltaLabel(value.priceModifier, currency)}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className={cn('mt-3 grid gap-2', option.values.length > 4 ? 'grid-cols-2' : 'grid-cols-2')}>
                          {option.values.map((value) => {
                            const active = selectedKeys.includes(value.key);
                            return (
                              <button
                                key={value.id}
                                type="button"
                                onClick={() => setSingle(option.key, value.key)}
                                aria-pressed={active}
                                className={cn(
                                  'flex items-center gap-2.5 border px-2.5 py-2.5 text-left transition-all duration-300',
                                  active
                                    ? 'border-graphite bg-graphite text-paper shadow-[0_10px_25px_-16px_rgba(17,18,20,0.7)]'
                                    : 'border-graphite/12 hover:border-graphite/40',
                                )}
                              >
                                <span
                                  className={cn(
                                    'h-5 w-5 shrink-0 rounded-full border shadow-inner transition-transform duration-300',
                                    active ? 'scale-110 border-white/30' : 'border-graphite/15',
                                  )}
                                  style={{ background: valueSwatch(value.modelKey, value.swatch) }}
                                  aria-hidden
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[11px] font-semibold tracking-[-0.01em]">{value.label}</span>
                                  <span className={cn('block text-[9px] tabular-nums', active ? 'text-paper/50' : 'text-graphite/40')}>
                                    {deltaLabel(value.priceModifier, currency)}
                                  </span>
                                </span>
                                {active && <Check className="h-3 w-3 shrink-0 text-electric-soft" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

              {/* Dimensions */}
              {rules.length > 0 && (
                <div className="border-t border-graphite/10 pt-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="field-label mb-0">Dimensions</p>
                    <span className="text-[10px] text-graphite/40">Made to your measure</span>
                  </div>
                  <div className="mt-4 space-y-5">
                    {rules.map((rule) => {
                      const value = dimensions[rule.key] ?? rule.defaultValue;
                      const line = dimensionLines.find((entry) => entry.key === rule.key);
                      return (
                        <div key={rule.key}>
                          <div className="flex items-baseline justify-between gap-3">
                            <label htmlFor={`dim-${rule.key}`} className="text-[12px] font-semibold tracking-[-0.01em]">
                              {rule.label}
                            </label>
                            <span className="text-[13px] font-semibold tabular-nums">
                              {value}
                              <span className="ml-1 text-[10px] font-normal text-graphite/40">{rule.unit}</span>
                              {line && line.amount !== 0 && (
                                <span className="ml-2 text-[10px] font-medium text-electric">{deltaLabel(line.amount, currency)}</span>
                              )}
                            </span>
                          </div>
                          <input
                            id={`dim-${rule.key}`}
                            type="range"
                            min={rule.min}
                            max={rule.max}
                            step={rule.step}
                            value={value}
                            onChange={(event) => setDimension(rule.key, Number(event.target.value))}
                            className="az-range mt-3 w-full cursor-pointer"
                            style={{ ['--fill' as string]: `${((value - rule.min) / Math.max(1, rule.max - rule.min)) * 100}%` }}
                            aria-label={rule.label}
                          />
                          <div className="mt-1.5 flex justify-between text-[9px] uppercase tracking-wide2 text-graphite/35 tabular-nums">
                            <span>{rule.min}</span>
                            <span>Standard {rule.defaultValue}</span>
                            <span>{rule.max}</span>
                          </div>
                          {rule.pricePerStep !== 0 && (
                            <p className="mt-1 text-[10px] text-graphite/40">
                              {deltaLabel(rule.pricePerStep, currency)} per {rule.step} {rule.unit}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="border-t border-graphite/10 pt-5">
                <button type="button" onClick={resetComposition} className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/50 transition hover:text-graphite">
                  <RotateCcw className="h-3.5 w-3.5" /> Reset to standard specification
                </button>
              </div>
            </div>
          </aside>

          {/* ── Center: live 3D viewer ───────────────────────────────────── */}
          <div className={cn('relative order-1 h-[54vh] min-h-[380px] overflow-hidden transition-colors duration-700 lg:order-2 lg:h-full', lighting.wrapperClass)}>
            <div className="absolute inset-0">
              {viewerReady ? null : (
                <div className="absolute inset-0 z-[5] flex items-center justify-center">
                  <div className="flex flex-col items-center gap-3">
                    <Spinner className={cn('h-6 w-6', isDark ? 'text-paper' : 'text-graphite')} />
                    <span className={cn('text-[9px] font-semibold uppercase tracking-micro', isDark ? 'text-paper/50' : 'text-graphite/40')}>Assembling in 3D</span>
                  </div>
                </div>
              )}
              <ConfiguratorViewer
                key={product.id}
                product={product}
                selections={{ values, lightingPreset }}
                dimensions={dimensions}
                lightingPreset={lightingPreset}
                onReady={() => setViewerReady(true)}
                onSelectOption={focusOption}
              />
            </div>

            {/* Viewer overlays */}
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4 md:p-5">
              <div
                className={cn(
                  'flex items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wide2 backdrop-blur-md',
                  isDark ? 'border-white/15 bg-black/30 text-paper/80' : 'border-graphite/10 bg-paper/75 text-graphite/70',
                )}
              >
                {saving ? <Spinner className="h-3 w-3" /> : <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-electric opacity-60" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-electric" /></span>}
                {saving ? 'Syncing with studio' : synced ? 'Price confirmed by studio' : 'Updating price'}
              </div>
              <div
                className={cn(
                  'hidden items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wide2 backdrop-blur-md sm:flex',
                  isDark ? 'border-white/15 bg-black/30 text-paper/70' : 'border-graphite/10 bg-paper/75 text-graphite/60',
                )}
              >
                <Move className="h-3 w-3" /> Drag to rotate · scroll to zoom · click a part to inspect
              </div>
            </div>

            <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center gap-3 p-4 md:p-5">
              {!synced && !saving && !errors.length && (
                <span className={cn('text-[9px] font-semibold uppercase tracking-wide2', isDark ? 'text-paper/45' : 'text-graphite/40')}>Confirming studio price…</span>
              )}
              <div
                className={cn(
                  'pointer-events-auto flex items-center gap-1 rounded-full border p-1 backdrop-blur-xl',
                  isDark ? 'border-white/15 bg-black/40' : 'border-graphite/10 bg-paper/80',
                )}
                role="group"
                aria-label="Lighting preset"
              >
                {LIGHTING_ORDER.map((preset) => {
                  const Icon = LIGHTING_ICONS[preset];
                  const active = lightingPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setLightingPreset(preset);
                        setSavedToAccount(false);
                      }}
                      aria-pressed={active}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[10px] font-semibold uppercase tracking-wide2 transition-all duration-300',
                        active
                          ? 'bg-graphite text-paper shadow-[0_8px_20px_-10px_rgba(17,18,20,0.7)]'
                          : isDark
                            ? 'text-paper/60 hover:text-paper'
                            : 'text-graphite/50 hover:text-graphite',
                        active && isDark && 'bg-paper text-graphite',
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" /> {LIGHTING_CONFIG[preset].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Right: summary ───────────────────────────────────────────── */}
          <aside className="order-3 border-t border-graphite/10 bg-paper lg:h-full lg:overflow-y-auto lg:border-l lg:border-t-0">
            <div className="flex min-h-full flex-col p-5 md:p-6">
              <div>
                <p className="eyebrow">Your composition</p>
                <p className="serif mt-4 text-[30px] leading-[0.95] tracking-[-0.01em]">{product.name}</p>
                <input
                  type="text"
                  value={configName}
                  onChange={(event) => {
                    setConfigName(event.target.value);
                    setSavedToAccount(false);
                  }}
                  maxLength={90}
                  placeholder="Name this composition (optional)"
                  aria-label="Composition name"
                  className="mt-4 w-full border-b border-graphite/15 bg-transparent pb-2 text-[12px] text-graphite placeholder:text-graphite/35 transition focus:border-electric focus:outline-none"
                />
              </div>

              <div className="mt-6 border-t border-graphite/10 pt-5">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-micro text-graphite/45">Studio price</p>
                    <p className="mt-2 text-[38px] font-medium leading-none tracking-[-0.05em] tabular-nums">{formatPrice(displayPrice, currency)}</p>
                  </div>
                  <span className="pb-1 text-[10px] tabular-nums text-graphite/40">
                    {configuration && synced ? `v${configuration.configurationVersion}` : 'incl. taxes'}
                  </span>
                </div>
                <p className="mt-2 text-[10px] uppercase tracking-wide2 text-graphite/40">Incl. taxes · made to order in Lisbon</p>
              </div>

              {/* Price breakdown */}
              <div className="mt-5 max-h-[230px] overflow-y-auto pr-1 text-[12px]">
                <div className="flex justify-between gap-3 py-1.5 text-graphite/55">
                  <span>Base specification</span>
                  <span className="tabular-nums text-graphite">{formatPrice(localBreakdown?.basePrice ?? product.basePrice, currency)}</span>
                </div>
                {optionLines.map((line) => (
                  <div key={`${line.optionKey}-${line.valueId}`} className="flex justify-between gap-3 py-1.5 text-graphite/55">
                    <span className="min-w-0 truncate">
                      {line.optionLabel}: <span className="text-graphite/80">{line.valueLabel}</span>
                    </span>
                    <span className={cn('shrink-0 tabular-nums', line.amount < 0 ? 'text-electric' : 'text-graphite')}>{deltaLabel(line.amount, currency)}</span>
                  </div>
                ))}
                {dimensionLines.map((line) => (
                  <div key={line.key} className="flex justify-between gap-3 py-1.5 text-graphite/55">
                    <span className="min-w-0 truncate">
                      {line.label}: <span className="text-graphite/80">{line.value} {line.unit}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-graphite">{line.amount === 0 ? 'Standard' : deltaLabel(line.amount, currency)}</span>
                  </div>
                ))}
                <div className="mt-1 flex justify-between gap-3 border-t border-graphite/10 pt-3 text-[13px] font-semibold">
                  <span>Total</span>
                  <span className="tabular-nums">{formatPrice(displayPrice, currency)}</span>
                </div>
              </div>

              {errors.length > 0 && (
                <div className="mt-4 border border-oxide/25 bg-oxide/[0.05] px-3.5 py-3 text-[11px] leading-relaxed text-oxide" role="alert">
                  <p className="font-semibold uppercase tracking-wide2">This combination is not available</p>
                  <ul className="mt-1.5 space-y-1">
                    {errors.map((message) => (
                      <li key={message}>{message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-auto space-y-2.5 pt-7">
                <button
                  type="button"
                  onClick={() => void handleAddToCart()}
                  disabled={adding || !isValid || saving}
                  className="btn-electric w-full py-3.5 disabled:cursor-not-allowed"
                  data-cursor="add"
                >
                  {adding || saving ? <Spinner /> : <ShoppingBag />}
                  {adding ? 'Adding…' : saving ? 'Confirming price…' : `Add to cart — ${formatPrice(displayPrice, currency)}`}
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleSaveToAccount()}
                    disabled={savingAccount || saving || !isValid}
                    className="btn-outline btn-sm w-full disabled:cursor-not-allowed"
                  >
                    {savingAccount ? <Spinner /> : savedToAccount ? <BookmarkCheck /> : <Bookmark />}
                    {savedToAccount ? 'In your library' : 'Save to account'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShare()}
                    disabled={saving || !isValid}
                    className="btn-outline btn-sm w-full disabled:cursor-not-allowed"
                  >
                    {shareCopied ? <Check /> : <Share2 />}
                    {shareCopied ? 'Copied' : 'Share'}
                  </button>
                </div>

                {shareUrl && (
                  <div className="flex items-center gap-2 border border-graphite/10 bg-paper-deep/60 px-3 py-2">
                    <span className="text-[9px] font-bold uppercase tracking-wide2 text-graphite/40">Link</span>
                    <input
                      readOnly
                      value={shareUrl}
                      onFocus={(event) => event.currentTarget.select()}
                      aria-label="Share link for this configuration"
                      className="w-full min-w-0 bg-transparent text-[10px] text-graphite/60 focus:outline-none"
                    />
                  </div>
                )}

                <p className="pt-1 text-center text-[10px] leading-relaxed text-graphite/40">
                  {sharedNotice
                    ? 'Your first change creates your own copy of this composition.'
                    : 'Every configuration is validated and priced by the atelier server before it reaches your cart.'}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
