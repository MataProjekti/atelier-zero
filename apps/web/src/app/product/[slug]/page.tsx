import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { ProductDetailView } from '@/features/catalog/ProductDetailView';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const title = slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
  return {
    title,
    description: `Discover ${title} by Atelier Zero — made to order in Lisbon.`,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  return (
    <>
      <ProductDetailView slug={slug} />
      <SiteFooter />
    </>
  );
}
