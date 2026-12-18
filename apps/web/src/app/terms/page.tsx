import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/SiteFooter';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description: 'Terms and conditions for buying made-to-order ATELIER ZERO objects and using this website.',
};

const SECTIONS = [
  {
    title: 'Made to order',
    body: 'Every ATELIER ZERO piece is made to order in our Lisbon atelier. Small variations in timber grain, brushed metal and stone are part of the material and not a defect. Lead times shown on each product page run from order confirmation.',
  },
  {
    title: 'Prices and configurations',
    body: 'Prices are shown in euros and include VAT where applicable. The final price of a configured object is calculated and validated by the atelier server when you add it to the cart. If a configuration cannot be made, the configurator explains why before checkout.',
  },
  {
    title: 'Orders and payment',
    body: 'An order is confirmed once payment is received. Stock and configuration slots are reserved for 30 minutes while checkout is open. We accept card payments through our payment provider. You will receive an order confirmation by email.',
  },
  {
    title: 'Delivery',
    body: 'White-glove delivery is complimentary for orders over €1,500. Below that amount a fixed contribution of €60 applies at checkout. The studio will contact you to arrange a delivery window once your piece is finished and inspected.',
  },
  {
    title: 'Returns, repairs and guarantee',
    body: 'Configured pieces are made specifically for you. If something is not right on arrival, contact the studio within 14 days and we will repair, refinish or replace the piece. Every object carries a 10-year guarantee covering structure, finish and spare parts.',
  },
  {
    title: 'Trade accounts',
    body: 'Architects and interior designers may apply for a B2B account. Trade pricing and project quotes apply only after approval and are valid until the date shown on each quotation.',
  },
  {
    title: 'Website use',
    body: 'All text, images, 3D models and designs on this website belong to ATELIER ZERO. You may share configuration links for personal and project use. You may not copy the models or images for commercial use without written permission.',
  },
];

export default function TermsPage() {
  return (
    <>
      <section className="bg-paper pb-20 pt-[calc(var(--nav-height)+3rem)] md:pb-28 md:pt-[calc(var(--nav-height)+5rem)]">
        <div className="container-x">
          <nav className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40" aria-label="Breadcrumb">
            <Link href="/" className="transition hover:text-graphite">Home</Link>
            <span>/</span>
            <span className="text-graphite">Terms &amp; Conditions</span>
          </nav>
          <p className="eyebrow mt-10">Legal</p>
          <h1 className="mt-6 max-w-[16ch] text-[clamp(2.8rem,6.6vw,6.4rem)] font-medium leading-[0.86] tracking-[-0.055em]">
            Terms &amp; <em className="serif font-normal italic">Conditions</em>
          </h1>
          <p className="mt-6 max-w-xl text-[14px] leading-relaxed text-graphite/60">
            Last updated: January 2026. These terms apply to all orders placed with ATELIER ZERO, Lda., Rua da Boavista, 1200-067 Lisbon, Portugal.
          </p>

          <div className="mt-12 max-w-3xl border-t border-graphite/15">
            {SECTIONS.map((section, index) => (
              <section key={section.title} className="grid gap-3 border-b border-graphite/12 py-7 md:grid-cols-[56px_1fr] md:gap-6">
                <span className="text-[10px] font-bold tracking-wide2 text-electric">0{index + 1}</span>
                <div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.02em]">{section.title}</h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-graphite/60">{section.body}</p>
                </div>
              </section>
            ))}
          </div>
          <p className="mt-8 text-[13px] text-graphite/55">
            Need to clarify a term?{' '}
            <a href="mailto:studio@atelierzero.studio" className="link-line font-medium text-graphite">
              studio@atelierzero.studio
            </a>
          </p>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
