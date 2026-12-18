import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteFooter } from '@/components/layout/SiteFooter';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How ATELIER ZERO collects, uses and protects your personal data.',
};

const SECTIONS = [
  {
    title: 'What we collect',
    body: 'We collect the details you give us when you create an account, place an order, configure an object or contact the studio: name, email, delivery and billing address, phone number and company details for trade accounts. We also keep a record of your orders, saved configurations and wishlist.',
  },
  {
    title: 'How we use it',
    body: 'Your data is used to prepare and deliver your order, confirm configuration prices, answer studio requests and keep your account working. With your consent we send studio dispatches about new collections and private previews. You can unsubscribe at any time.',
  },
  {
    title: 'Payments',
    body: 'Card payments are processed by our payment provider (Stripe in live mode). Card details never reach our servers. In demonstration mode, no real payment is taken.',
  },
  {
    title: 'Cookies and local storage',
    body: 'We use strictly necessary cookies and browser storage to keep you signed in, remember your cart and remember that you have already seen the showroom intro. We do not use advertising trackers.',
  },
  {
    title: 'Sharing and retention',
    body: 'We share data only with the providers needed to run the atelier: hosting, payment, delivery and email. We keep order records as long as required by tax and consumer law. Saved configurations stay in your account until you remove them.',
  },
  {
    title: 'Your rights',
    body: 'You can ask for a copy of your data, correct it, or ask us to delete your account. Write to studio@atelierzero.studio and we will reply within 30 days. If you are in the EU, you may also contact your local data protection authority.',
  },
];

export default function PrivacyPage() {
  return (
    <>
      <section className="bg-paper pb-20 pt-[calc(var(--nav-height)+3rem)] md:pb-28 md:pt-[calc(var(--nav-height)+5rem)]">
        <div className="container-x">
          <nav className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40" aria-label="Breadcrumb">
            <Link href="/" className="transition hover:text-graphite">Home</Link>
            <span>/</span>
            <span className="text-graphite">Privacy Policy</span>
          </nav>
          <p className="eyebrow mt-10">Legal</p>
          <h1 className="mt-6 max-w-[14ch] text-[clamp(2.8rem,6.6vw,6.4rem)] font-medium leading-[0.86] tracking-[-0.055em]">
            Privacy <em className="serif font-normal italic">Policy</em>
          </h1>
          <p className="mt-6 max-w-xl text-[14px] leading-relaxed text-graphite/60">
            Last updated: January 2026. ATELIER ZERO, Lda., Rua da Boavista, 1200-067 Lisbon, Portugal, is the controller of the personal data described here.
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
            Questions about privacy?{' '}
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
