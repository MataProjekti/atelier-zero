import type { ProductSummary } from '@atelier-zero/shared-types';

/**
 * Visual fallback used only when the API cannot be reached (e.g. static preview
 * before `npm run dev:api` starts). Live data always replaces this.
 */
function fallback(partial: Partial<ProductSummary> & Pick<ProductSummary, 'id' | 'name' | 'slug' | 'description' | 'basePrice' | 'imageUrl'> & { category: string; categorySlug: string; configurable?: boolean }): ProductSummary {
  const { category, categorySlug, configurable, ...rest } = partial;
  return {
    currency: 'EUR',
    modelUrl: null,
    gallery: [],
    isFeatured: false,
    leadTimeDays: 35,
    categories: [{ id: `cat-${categorySlug}`, name: category, slug: categorySlug }],
    configurable: configurable ?? false,
    inStock: false,
    variants: [],
    ...rest,
  };
}

export const FALLBACK_PRODUCTS: ProductSummary[] = [
  fallback({
    id: 'fallback-halo',
    name: 'Halo N°01 Floor Lamp',
    slug: 'halo-n01-floor-lamp',
    description: 'A tall, fluted column of light topped by a floating opaline shade.',
    basePrice: 1480,
    imageUrl: '/images/halo-floor-lamp.jpg',
    category: 'Lighting',
    categorySlug: 'lighting',
    configurable: true,
    isFeatured: true,
  }),
  fallback({
    id: 'fallback-orbit',
    name: 'Orbit N°02 Pendant',
    slug: 'orbit-n02-pendant',
    description: 'A suspended ring of light with an adjustable drop, designed to cluster over long tables.',
    basePrice: 980,
    imageUrl: '/images/orbit-pendant.jpg',
    category: 'Lighting',
    categorySlug: 'lighting',
    configurable: true,
    isFeatured: true,
  }),
  fallback({
    id: 'fallback-arc',
    name: 'Arc N°03 Table Lamp',
    slug: 'arc-n03-table-lamp',
    description: 'A compact table lamp with a hand-blown opal globe resting on a brushed aluminium stem.',
    basePrice: 640,
    imageUrl: '/images/arc-table-lamp.jpg',
    category: 'Lighting',
    categorySlug: 'lighting',
  }),
  fallback({
    id: 'fallback-meridian',
    name: 'Meridian N°04 Sconce',
    slug: 'meridian-n04-sconce',
    description: 'A vertical wall sconce in graphite steel, shaping two precise beams of light.',
    basePrice: 520,
    imageUrl: '/images/meridian-sconce.jpg',
    category: 'Lighting',
    categorySlug: 'lighting',
  }),
  fallback({
    id: 'fallback-monolith',
    name: 'Monolith Console',
    slug: 'monolith-console',
    description: 'A low, architectural console in solid timber, stone or blackened steel.',
    basePrice: 3200,
    imageUrl: '/images/monolith-console.jpg',
    category: 'Furniture',
    categorySlug: 'furniture',
    configurable: true,
    isFeatured: true,
  }),
  fallback({
    id: 'fallback-velo',
    name: 'Velo Lounge Chair',
    slug: 'velo-lounge-chair',
    description: 'A low lounge chair with a bent-steel frame and a tailored wool bouclé sling.',
    basePrice: 2450,
    imageUrl: '/images/velo-lounge-chair.jpg',
    category: 'Furniture',
    categorySlug: 'furniture',
    isFeatured: true,
  }),
  fallback({
    id: 'fallback-axis',
    name: 'Axis Mirror',
    slug: 'axis-mirror',
    description: 'A circular mirror held in a slim, hand-brushed steel frame, made to hang low.',
    basePrice: 890,
    imageUrl: '/images/axis-mirror.svg',
    category: 'Objects',
    categorySlug: 'objects',
  }),
];
