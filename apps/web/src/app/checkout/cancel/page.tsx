import { Suspense } from 'react';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { CheckoutCancel } from '@/features/checkout/CheckoutCancel';

export const metadata: Metadata = {
  title: 'Payment cancelled',
  robots: { index: false, follow: false },
};

export default function CheckoutCancelPage() {
  return (
    <>
      <Suspense fallback={<div className="min-h-[70vh] pt-40 text-center text-[11px] uppercase tracking-wide2 text-graphite/40">Loading…</div>}>
        <CheckoutCancel />
      </Suspense>
      <SiteFooter />
    </>
  );
}
