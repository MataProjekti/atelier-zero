import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { CheckoutSuccess } from '@/features/checkout/CheckoutSuccess';

export const metadata: Metadata = {
  title: 'Order confirmed',
  robots: { index: false, follow: false },
};

export default function CheckoutSuccessPage() {
  return (
    <>
      <Suspense fallback={<div className="min-h-[70vh] pt-40 text-center text-[11px] uppercase tracking-wide2 text-graphite/40">Confirming your order…</div>}>
        <CheckoutSuccess />
      </Suspense>
      <SiteFooter />
    </>
  );
}
