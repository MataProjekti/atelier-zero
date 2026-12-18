import type { ProductSummary } from '@atelier-zero/shared-types';

export function productCategorySlugs(product: ProductSummary): string[] {
  return (product.categories ?? []).map((category) => category.slug.toLowerCase());
}

export function productCollection(product: ProductSummary): string {
  return product.categories?.[0]?.name ?? 'Atelier Zero';
}

export function productSku(product: ProductSummary): string {
  return product.variants?.[0]?.sku ?? `AZ-${product.slug.slice(0, 6).toUpperCase()}`;
}

export const PRICE_BANDS = [
  { id: 'all', label: 'All prices', min: 0, max: Infinity },
  { id: 'under-500', label: 'Under €500', min: 0, max: 500 },
  { id: '500-1500', label: '€500 – €1,500', min: 500, max: 1500 },
  { id: 'over-1500', label: 'Over €1,500', min: 1500, max: Infinity },
] as const;

export const SORTS = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-asc', label: 'Price · low to high' },
  { id: 'price-desc', label: 'Price · high to low' },
  { id: 'name', label: 'Alphabetical' },
] as const;

export type PriceBandId = (typeof PRICE_BANDS)[number]['id'];
export type SortId = (typeof SORTS)[number]['id'];

export function filterAndSortProducts(
  products: ProductSummary[],
  options: { category?: string | null; band?: PriceBandId; material?: string | null; sort?: SortId },
): ProductSummary[] {
  const { category, band = 'all', material, sort = 'featured' } = options;
  const range = PRICE_BANDS.find((entry) => entry.id === band) ?? PRICE_BANDS[0];
  const filtered = products.filter((product) => {
    if (category && category !== 'all' && !productCategorySlugs(product).includes(category)) return false;
    if (product.basePrice < range.min || product.basePrice >= range.max) return false;
    if (material) {
      const haystack = `${product.name} ${product.description ?? ''} ${(product.materialNames ?? []).join(' ')}`.toLowerCase();
      if (!haystack.includes(material.toLowerCase())) return false;
    }
    return true;
  });
  const sorted = [...filtered];
  switch (sort) {
    case 'price-asc':
      sorted.sort((a, b) => a.basePrice - b.basePrice);
      break;
    case 'price-desc':
      sorted.sort((a, b) => b.basePrice - a.basePrice);
      break;
    case 'name':
      sorted.sort((a, b) => a.name.localeCompare(b.name));
      break;
    default:
      sorted.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.basePrice - b.basePrice);
  }
  return sorted;
}
