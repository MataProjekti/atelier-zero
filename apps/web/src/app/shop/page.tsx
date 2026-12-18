import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ShopView } from '@/features/catalog/ShopView';

export const metadata: Metadata = {
  title: 'The Collection',
  description: 'Explore Atelier Zero lighting, furniture and objects — every piece made to order in Lisbon and configurable in 3D where marked.',
};

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="min-h-screen pt-40 text-center text-[11px] uppercase tracking-wide2 text-graphite/40">Opening the collection…</div>}>
      <ShopView />
    </Suspense>
  );
}
