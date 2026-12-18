'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ProductListResponse, ProductSummary } from '@atelier-zero/shared-types';
import { api } from '@/lib/api';
import { FALLBACK_PRODUCTS } from '@/lib/catalog-fallback';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { QuickViewModal } from '@/features/catalog/QuickViewModal';
import { IntroScreen } from './IntroScreen';
import { HomeHero } from './HomeHero';
import {
  BrandStatement,
  CollectionsSection,
  ConfiguratorPromo,
  MaterialsSection,
  PhilosophySection,
} from './HomeSections';

const INTRO_KEY = 'az_intro_seen_v1';

export function HomeExperience() {
  const router = useRouter();
  const [showIntro, setShowIntro] = useState(false);
  const [introDone, setIntroDone] = useState(true);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickView, setQuickView] = useState<ProductSummary | null>(null);

  // Show the cinematic intro once per browser session.
  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(INTRO_KEY) === '1';
    } catch {
      seen = false;
    }
    if (!seen) {
      setIntroDone(false);
      setShowIntro(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<ProductListResponse>('/products?limit=24')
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

  const finishIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      // Session storage may be unavailable in private mode.
    }
    setShowIntro(false);
    setIntroDone(true);
  }, []);

  const onConfigure = useCallback(
    (product: ProductSummary) => {
      setQuickView(null);
      router.push(`/configurator?product=${product.slug}`);
    },
    [router],
  );

  return (
    <>
      <HomeHero introDone={introDone} />
      <PhilosophySection />
      <CollectionsSection products={products} loading={loading} onQuickView={setQuickView} onConfigure={onConfigure} />
      <MaterialsSection />
      <ConfiguratorPromo />
      <BrandStatement />
      <SiteFooter />
      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} onConfigure={(slug) => router.push(`/configurator?product=${slug}`)} />
      {showIntro && <IntroScreen onDone={finishIntro} />}
    </>
  );
}
