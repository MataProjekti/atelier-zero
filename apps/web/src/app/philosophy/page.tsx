import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { ImageReveal, MaskReveal, Reveal } from '@/components/motion/Reveal';

export const metadata: Metadata = {
  title: 'Our Philosophy',
  description: 'ATELIER ZERO explores the relationship between material, geometry and everyday life. Objects designed to exist beyond trends.',
};

const PILLARS = [
  {
    index: '01',
    title: 'Material',
    lead: 'Few materials, mastered deeply.',
    body: 'We specify five families — brushed aluminium, stainless steel, solid walnut, opal glass and stone — and work them until we know how each one behaves under light, over time and in the hand. Every surface is finished by a person, not a process alone.',
  },
  {
    index: '02',
    title: 'Geometry',
    lead: 'Nothing left to remove.',
    body: 'A form is drawn, prototyped at full scale and drawn again. Curves are resolved so the eye moves without interruption. Proportion is the first detail and the last thing we adjust.',
  },
  {
    index: '03',
    title: 'Everyday life',
    lead: 'Made to be used, not only seen.',
    body: 'A lamp must shape light before it decorates a room. A console must steady a space before it holds anything. Objects earn their place by working quietly, every day, for decades.',
  },
];

const PROCESS = [
  { step: 'Draw', text: 'Full-scale drawings and 1:1 paper mock-ups before any material is cut.' },
  { step: 'Make', text: 'Prototype in the workshop, then refine until the hand and the eye agree.' },
  { step: 'Finish', text: 'Hand-finishing, a 48-hour light soak and a signed inspection card.' },
];

export default function PhilosophyPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-paper pb-16 pt-[calc(var(--nav-height)+3rem)] md:pb-24 md:pt-[calc(var(--nav-height)+5rem)]">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-70"
          style={{ background: 'radial-gradient(70% 60% at 80% 0%, #fbfaf7 0%, transparent 62%)' }}
        />
        <div className="container-x">
          <nav className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40" aria-label="Breadcrumb">
            <Link href="/" className="transition hover:text-graphite">Home</Link>
            <span>/</span>
            <span className="text-graphite">Our Philosophy</span>
          </nav>

          <div className="mt-8 grid gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-8">
              <p className="eyebrow">Our philosophy</p>
              <h1 className="mt-7 text-[clamp(3rem,8.6vw,8.6rem)] font-medium leading-[0.83] tracking-[-0.058em]">
                <MaskReveal
                  lines={[
                    'LESS, BUT',
                    <span key="line-2" className="serif font-normal italic">NEVER ORDINARY.</span>,
                  ]}
                />
              </h1>
            </div>
            <div className="flex flex-col justify-end lg:col-span-4">
              <Reveal delay={0.12} className="space-y-5 text-[15px] leading-relaxed text-graphite/65">
                <p>
                  ATELIER ZERO explores the relationship between material, geometry and everyday life. We create objects that combine contemporary aesthetics, thoughtful engineering and timeless functionality.
                </p>
                <p>
                  Every detail has a purpose. Every material tells a story. Every form is designed to exist beyond trends.
                </p>
              </Reveal>
            </div>
          </div>

          <div className="mt-14 grid gap-4 md:mt-20 md:grid-cols-12 md:gap-6">
            <ImageReveal
              src="/images/editorial-studio.jpg"
              alt="The Atelier Zero studio in Lisbon"
              className="aspect-[4/3] md:col-span-8 md:aspect-[16/9]"
              parallax={5}
            />
            <ImageReveal
              src="/images/materials-craft.jpg"
              alt="Hands finishing a brushed metal component"
              className="aspect-[4/3] md:col-span-4 md:aspect-auto"
              parallax={8}
            />
          </div>
        </div>
      </section>

      <section className="border-t border-graphite/10 bg-paper py-20 md:py-28">
        <div className="container-x">
          <Reveal>
            <p className="eyebrow">Three convictions</p>
          </Reveal>
          <div className="mt-10 grid gap-10 lg:grid-cols-3 lg:gap-8">
            {PILLARS.map((pillar, index) => (
              <Reveal key={pillar.index} delay={index * 0.08}>
                <article className="flex h-full flex-col border-t border-graphite/15 pt-6">
                  <span className="text-[10px] font-bold tracking-wide2 text-electric">{pillar.index}</span>
                  <h2 className="mt-5 text-[clamp(2rem,3.4vw,3rem)] font-medium leading-[0.95] tracking-[-0.045em]">{pillar.title}</h2>
                  <p className="serif mt-3 text-[22px] leading-tight text-graphite/80">{pillar.lead}</p>
                  <p className="mt-4 text-[14px] leading-relaxed text-graphite/60">{pillar.body}</p>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-paper-deep py-20 md:py-28">
        <div className="container-x grid gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="lg:col-span-5">
            <p className="eyebrow">From drawing to room</p>
            <h2 className="mt-6 text-[clamp(2.6rem,5.4vw,5.4rem)] font-medium leading-[0.86] tracking-[-0.052em]">
              Where the drawing meets the <em className="serif font-normal italic">metal.</em>
            </h2>
            <p className="mt-6 max-w-md text-[14px] leading-relaxed text-graphite/60">
              Atelier Zero began in a former tile workshop above the Tejo, with one conviction: an object earns its place in a room by doing one thing exceptionally. We work in small series and to order, and every piece passes through the same hands.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/shop" className="btn-primary btn-sm">
                Explore the collection <ArrowRight />
              </Link>
              <Link href="/contact" className="btn-outline btn-sm">
                Visit the atelier
              </Link>
            </div>
          </Reveal>
          <div className="lg:col-span-7">
            <div className="border-t border-graphite/15">
              {PROCESS.map((entry, index) => (
                <Reveal key={entry.step} delay={index * 0.06}>
                  <div className="grid grid-cols-[44px_1fr] items-baseline gap-4 border-b border-graphite/15 py-6 md:grid-cols-[56px_160px_1fr] md:gap-6">
                    <span className="text-[10px] font-bold tracking-wide2 text-electric">0{index + 1}</span>
                    <h3 className="text-[17px] font-semibold tracking-[-0.02em]">{entry.step}</h3>
                    <p className="col-start-2 text-[13px] leading-relaxed text-graphite/55 md:col-start-3">{entry.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
            <Reveal delay={0.1} className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {[
                { value: '2016', label: 'Founded in Lisbon' },
                { value: '14', label: 'People in the atelier' },
                { value: '22', label: 'Countries served' },
                { value: '10 yr', label: 'Atelier guarantee' },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="text-[clamp(1.9rem,3.2vw,2.8rem)] font-medium leading-none tracking-[-0.05em] tabular-nums">{stat.value}</p>
                  <p className="mt-2 text-[10px] uppercase leading-snug tracking-wide2 text-graphite/45">{stat.label}</p>
                </div>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      <section className="bg-paper py-20 md:py-28">
        <div className="container-x">
          <Reveal className="flex flex-col justify-between gap-6 border-t border-graphite/12 pt-10 md:flex-row md:items-end">
            <div>
              <p className="eyebrow">Carry it further</p>
              <p className="serif mt-4 max-w-[22ch] text-[clamp(2rem,4vw,3.4rem)] leading-[1.02]">
                Compose an object around your own room.
              </p>
            </div>
            <Link href="/configurator" className="btn-electric btn-sm shrink-0" data-cursor="configure">
              Enter the configurator <ArrowUpRight />
            </Link>
          </Reveal>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
