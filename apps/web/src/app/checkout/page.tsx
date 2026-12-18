import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { CheckoutView } from '@/features/checkout/CheckoutView';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Complete your Atelier Zero order with reserved stock and secure payment.',
};

export default function CheckoutPage() {
  return (
    <>
      <CheckoutView />
      <SiteFooter />
    </>
  );
}
