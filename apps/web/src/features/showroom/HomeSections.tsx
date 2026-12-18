'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Layers, Move3d, Palette, SlidersHorizontal } from 'lucide-react';
import type { ProductSummary } from '@atelier-zero/shared-types';
import { ScrollLamp } from '@/components/three/Viewer';
import { HorizontalCollections } from '@/features/catalog/HorizontalCollections';
import { ImageReveal, MaskReveal, Reveal } from '@/components/motion/Reveal';
import { cn } from '@/lib/format';
import { EASE, VIEWPORT } from '@/lib/motion';
import { useScrollProgress } from './IntroScreen';

/* ────────────────────────────────────────────────────────────────────────── */
/*  02 — Our philosophy                                                       */
/* ────────────────────────────────────────────────────────────────────────── */

const PRINCIPLES = [
  {
    index: '01',
    title: 'Material',
    body: 'We choose few materials and master them — brushed aluminium, solid walnut, steel, opal glass, stone.',
  },
  {
    index: '02',
    title: 'Geometry',
    body: 'Each curve is drawn until nothing can be removed. Proportion is the first detail.',
  },
  {
    index: '03',
    title: 'Everyday life',
    body: 'Objects are made for daily use — to hold light, to carry weight, to age well beside us.',
  },
];

export function PhilosophySection() {
  return (
    <section id="philosophy" className="relative overflow-hidden bg-paper py-24 md:py-36">
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-70"
        style={{ background: 'radial-gradient(70% 55% at 88% 12%, #fbfaf7 0%, transparent 62%)' }}
      />
      <div className="container-x">
        <div className="grid gap-16 lg:grid-cols-12 lg:gap-14">
          {/* Copy */}
          <div className="lg:col-span-6 xl:col-span-5">
            <Reveal>
              <p className="eyebrow">01 — Our philosophy</p>
            </Reveal>
            <h2 className="mt-7 text-[clamp(3rem,6.6vw,6.6rem)] font-medium leading-[0.85] tracking-[-0.056em]">
              <MaskReveal
                lines={[
                  'LESS, BUT',
                  <span key="line-2" className="serif font-normal italic">
                    NEVER ORDINARY.
                  </span>,
                ]}
              />
            </h2>

            <Reveal delay={0.12} className="mt-9 max-w-lg space-y-5 text-[15px] leading-relaxed text-graphite/65">
              <p>
                ATELIER ZERO explores the relationship between material, geometry and everyday life. We create objects that combine contemporary aesthetics, thoughtful engineering and timeless functionality.
              </p>
              <p>
                Every detail has a purpose. Every material tells a story. Every form is designed to exist beyond trends.
              </p>
            </Reveal>

            <div className="mt-11 border-t border-graphite/12">
              {PRINCIPLES.map((entry, index) => (
                <Reveal key={entry.index} delay={index * 0.05}>
                  <div className="group grid grid-cols-[44px_120px_1fr] items-baseline gap-4 border-b border-graphite/12 py-5 transition-colors duration-500 hover:border-electric/40 md:grid-cols-[52px_150px_1fr] md:gap-6">
                    <span className="text-[10px] font-bold tracking-wide2 text-graphite/35 transition-colors group-hover:text-electric">{entry.index}</span>
                    <h3 className="text-[15px] font-semibold tracking-[-0.02em]">{entry.title}</h3>
                    <p className="text-[12px] leading-relaxed text-graphite/55 md:text-[13px]">{entry.body}</p>
                  </div>
                </Reveal>
              ))}
            </div>

            <Reveal delay={0.15} className="mt-9">
              <Link href="/philosophy" className="btn-outline btn-sm">
                Discover our philosophy <ArrowRight />
              </Link>
            </Reveal>
          </div>

          {/* Asymmetric editorial images */}
          <div className="relative lg:col-span-6 lg:col-start-7 xl:col-span-7">
            <div className="relative ml-auto w-[82%] sm:w-[72%] lg:w-[78%]">
              <ImageReveal
                src="/images/editorial-studio.jpg"
                alt="Atelier Zero studio in Lisbon — worktable, prototypes and material samples"
                className="aspect-[4/5]"
                parallax={5}
              />
              <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-paper">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-micro text-paper/65">Atelier Zero · Rua da Boavista</p>
                  <p className="serif mt-1 text-2xl leading-none md:text-[28px]">Where the drawing meets the metal.</p>
                </div>
              </div>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-graphite/55 via-transparent to-transparent" />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 44 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={VIEWPORT}
              transition={{ duration: 1, ease: EASE, delay: 0.2 }}
              className="relative z-10 -mt-16 w-[52%] max-w-[260px] border-[10px] border-paper bg-paper shadow-lift sm:-mt-24 sm:ml-0 lg:absolute lg:-left-2 lg:bottom-[-3.5rem] lg:mt-0 lg:w-[44%]"
            >
              <ImageReveal
                src="/images/materials-craft.jpg"
                alt="Hands finishing a brushed metal component with wood and brass samples on the workbench"
                className="aspect-[4/5]"
                parallax={8}
              />
              <p className="py-3 text-[9px] font-semibold uppercase tracking-wide2 text-graphite/45">Brushing a Halo shade — sixteen passes, one direction</p>
            </motion.div>

            <div className="absolute -right-6 top-8 hidden h-24 w-24 items-center justify-center rounded-full border border-graphite/12 bg-paper/80 backdrop-blur-sm lg:flex">
              <span className="text-center text-[9px] font-bold uppercase leading-relaxed tracking-wide2 text-graphite/55">
                Est.
                <br />
                <span className="text-xl tracking-[-0.04em] text-graphite">2016</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  03 — Featured collection                                                  */
/* ────────────────────────────────────────────────────────────────────────── */

interface CollectionsSectionProps {
  products: ProductSummary[];
  loading: boolean;
  onQuickView: (product: ProductSummary) => void;
  onConfigure: (product: ProductSummary) => void;
}

export function CollectionsSection({ products, loading, onQuickView, onConfigure }: CollectionsSectionProps) {
  const featured = [...products].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  return (
    <section id="collections" className="relative overflow-hidden border-t border-graphite/10 bg-paper py-24 md:py-32">
      <div className="container-x">
        <Reveal className="flex flex-col justify-between gap-8 md:flex-row md:items-end">
          <div>
            <p className="eyebrow">02 — Featured collection · MMXXVI</p>
            <h2 className="mt-6 max-w-[13ch] text-[clamp(3rem,7.4vw,7.4rem)] font-medium leading-[0.85] tracking-[-0.055em]">
              <MaskReveal
                lines={[
                  'The quiet',
                  <span key="line-2">
                    <em className="serif font-normal italic">radical.</em>
                  </span>,
                ]}
              />
            </h2>
          </div>
          <div className="flex max-w-sm flex-col items-start gap-5 pb-1">
            <p className="text-[14px] leading-relaxed text-graphite/60">
              Seven pieces for the year ahead: architectural lights, a monolith console and a lounge chair. Fewer objects, resolved further — each one ready to configure in 3D.
            </p>
            <Link href="/shop" className="group inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide2">
              <span className="link-line">View every object</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </Link>
          </div>
        </Reveal>
      </div>

      <div className="mt-12 md:mt-16">
        {loading || featured.length === 0 ? (
          <div className="container-x grid gap-6 md:grid-cols-2">
            <div className="aspect-[4/3] animate-pulse bg-paper-deep" />
            <div className="hidden aspect-[4/3] animate-pulse bg-paper-deep md:block" />
          </div>
        ) : (
          <HorizontalCollections products={featured} onQuickView={onQuickView} onConfigure={onConfigure} />
        )}
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  04 — Material & craftsmanship                                             */
/* ────────────────────────────────────────────────────────────────────────── */

interface MaterialStudy {
  index: string;
  name: string;
  family: string;
  image?: string;
  fallback?: string;
  description: string;
  finishes: string[];
  spec: string;
}

const MATERIAL_STUDIES: MaterialStudy[] = [
  {
    index: '01',
    name: 'Brushed aluminium',
    family: 'Metal',
    image: '/images/materials/aluminium.jpg',
    description:
      'Marine-grade 5754, spun in Porto and brushed by hand in one direction before anodising. It reflects light softly and dulls gracefully over decades.',
    finishes: ['Anodised satin', 'Hand-brushed'],
    spec: '2.4 mm spun shell · 16 brushing passes',
  },
  {
    index: '02',
    name: 'Stainless steel',
    family: 'Metal',
    image: '/images/materials/steel.jpg',
    description:
      'Solid stainless steel, polished or blackened and waxed by hand. Machined to a 0.1 mm fit for collars, stems and hardware that carry the eye.',
    finishes: ['Mirror polished', 'Matte blackened'],
    spec: '0.1 mm machining tolerance',
  },
  {
    index: '03',
    name: 'Natural walnut',
    family: 'Wood',
    image: '/images/materials/walnut.jpg',
    description:
      'PEFC-certified European walnut, air-dried for eighteen months and cut from the heart of the log for a calm, straight figure. Oiled three times.',
    finishes: ['Hand-oiled', 'Satin lacquer'],
    spec: 'Air-dried 18 months · solid timber',
  },
  {
    index: '04',
    name: 'Premium glass',
    family: 'Glass',
    image: '/images/materials/opal.jpg',
    description:
      'Acid-etched opal glass and Belgian linen diffusers soften every diode into a continuous, glare-free glow — warm at the source, calm in the room.',
    finishes: ['Opal etched', 'Linen diffuser'],
    spec: 'Hand-blown · acid-etched',
  },
  {
    index: '05',
    name: 'Ceramic & stone',
    family: 'Ceramic',
    image: '/images/materials/travertine.jpg',
    fallback: 'linear-gradient(135deg,#e6dcc9 0%,#cbbfa8 38%,#b3a68c 68%,#d9cfbc 100%)',
    description:
      'Honed Roman travertine and sand-cast iron for bases and counterweights. Dense, quiet and weighted to stay exactly where you place it.',
    finishes: ['Honed travertine', 'Sand-cast iron'],
    spec: 'Natural open pores · hand-finished',
  },
];

export function MaterialsSection() {
  const [active, setActive] = useState(0);
  const current = MATERIAL_STUDIES[active];

  return (
    <section id="materials" className="relative overflow-hidden border-t border-graphite/10 bg-paper-deep py-24 md:py-32">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.4]"
        style={{ backgroundImage: 'linear-gradient(to right, rgba(27,28,31,0.07) 1px, transparent 1px)', backgroundSize: 'calc(100% / 12) 100%' }}
      />
      <div className="container-x relative">
        <Reveal className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow">03 — Material &amp; craftsmanship</p>
            <h2 className="mt-6 max-w-[13ch] text-[clamp(2.9rem,6.4vw,6.4rem)] font-medium leading-[0.85] tracking-[-0.055em]">
              <MaskReveal
                lines={[
                  'Matter, told',
                  <span key="line-2">
                    <em className="serif font-normal italic">honestly.</em>
                  </span>,
                ]}
              />
            </h2>
          </div>
          <p className="max-w-sm pb-1 text-[14px] leading-relaxed text-graphite/60">
            Five material families, chosen for how they age. Hover or tap a material to look closer — then carry it into the material samples we send before you commit.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Close-up preview */}
          <Reveal className="lg:col-span-7">
            <div className="relative aspect-[4/3] overflow-hidden bg-graphite sm:aspect-[16/11] lg:aspect-[4/3.3]">
              {MATERIAL_STUDIES.map((material, index) => (
                <motion.div
                  key={material.index}
                  className="absolute inset-0"
                  initial={false}
                  animate={{ opacity: index === active ? 1 : 0, scale: index === active ? 1 : 1.06 }}
                  transition={{ duration: 0.85, ease: EASE }}
                  aria-hidden={index !== active}
                >
                  {material.image ? (
                    <img src={material.image} alt={`${material.name} close-up`} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="noise-panel h-full w-full" style={{ background: material.fallback }} />
                  )}
                </motion.div>
              ))}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-graphite/80 via-graphite/10 to-graphite/20" />

              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-5 text-paper md:p-7">
                <span className="rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-wide2 backdrop-blur-md">
                  {current.family} · Close study
                </span>
                <span className="serif text-5xl leading-none text-paper/85 md:text-6xl">{current.index}</span>
              </div>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 text-paper md:p-8">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={current.index}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.45, ease: EASE }}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-micro text-electric-soft">{current.spec}</p>
                    <h3 className="mt-2 text-[clamp(2rem,4vw,3.4rem)] font-medium leading-[0.92] tracking-[-0.045em]">{current.name}</h3>
                    <p className="mt-3 max-w-xl text-[13px] leading-relaxed text-paper/70 md:text-[14px]">{current.description}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {current.finishes.map((finish) => (
                        <span key={finish} className="rounded-full border border-white/20 bg-white/[0.06] px-3 py-1 text-[9px] font-semibold uppercase tracking-wide2 text-paper/80 backdrop-blur-sm">
                          {finish}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4 text-[10px] uppercase tracking-wide2 text-graphite/45">
              <span className="inline-flex items-center gap-2">
                <Palette className="h-3.5 w-3.5 text-electric" /> Hover or tap to study a material
              </span>
              <span className="tabular-nums">
                {String(active + 1).padStart(2, '0')} / {String(MATERIAL_STUDIES.length).padStart(2, '0')}
              </span>
            </div>
          </Reveal>

          {/* Material list */}
          <div className="lg:col-span-5">
            <div className="border-t border-graphite/15">
              {MATERIAL_STUDIES.map((material, index) => {
                const isActive = index === active;
                return (
                  <button
                    key={material.index}
                    type="button"
                    onMouseEnter={() => setActive(index)}
                    onFocus={() => setActive(index)}
                    onClick={() => setActive(index)}
                    aria-pressed={isActive}
                    className={cn(
                      'group relative block w-full border-b border-graphite/15 py-5 text-left transition-colors duration-500 md:py-6',
                      isActive ? 'text-graphite' : 'text-graphite/45 hover:text-graphite/80',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute left-0 top-0 h-[2px] bg-electric transition-all duration-700 ease-architectural',
                        isActive ? 'w-full' : 'w-0',
                      )}
                    />
                    <span className="grid grid-cols-[38px_1fr_auto] items-center gap-3 md:grid-cols-[48px_1fr_auto] md:gap-4">
                      <span className={cn('text-[10px] font-bold tabular-nums tracking-wide2 transition-colors', isActive ? 'text-electric' : 'text-graphite/35')}>
                        {material.index}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[clamp(1.15rem,2vw,1.55rem)] font-medium leading-tight tracking-[-0.035em]">{material.name}</span>
                        <span className="mt-1 block text-[10px] uppercase tracking-wide2 text-graphite/40">{material.family} · {material.finishes.join(' / ')}</span>
                      </span>
                      <span
                        className={cn(
                          'flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-500',
                          isActive ? 'border-electric bg-electric text-white' : 'border-graphite/15 text-graphite/50 group-hover:border-graphite/40',
                        )}
                        aria-hidden
                      >
                        <ArrowUpRight className={cn('h-4 w-4 transition-transform duration-500', isActive && 'rotate-45')} />
                      </span>
                    </span>
                    <AnimatePresence initial={false}>
                      {isActive && (
                        <motion.span
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.4, ease: EASE }}
                          className="block overflow-hidden"
                        >
                          <span className="mt-3 block max-w-md pl-[50px] text-[12px] leading-relaxed text-graphite/55 md:pl-[64px] md:text-[13px]">
                            {material.description}
                          </span>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </button>
                );
              })}
            </div>

            <Reveal delay={0.1} className="mt-8 flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-[26ch] text-[12px] leading-relaxed text-graphite/50">
                Material samples are sent on request, at no charge, before you commit.
              </p>
              <Link href="/configurator" className="btn-primary btn-sm">
                Compose your piece <ArrowRight />
              </Link>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  05 — Designed to be experienced (3D configurator promo)                   */
/* ────────────────────────────────────────────────────────────────────────── */

const CONFIGURATOR_FEATURES = [
  { icon: Palette, label: 'Materials & finishes', text: 'Change any surface and watch the object respond.' },
  { icon: SlidersHorizontal, label: 'Proportion', text: 'Adjust height and width within studio bounds.' },
  { icon: Layers, label: 'Components', text: 'Add a diffuser, uplight or stone counterweight.' },
];

export function ConfiguratorPromo() {
  const sectionRef = useRef<HTMLElement>(null);
  const progressRef = useScrollProgress(sectionRef);

  return (
    <section ref={sectionRef} id="configurator-experience" className="relative h-[280vh] bg-[radial-gradient(100%_80%_at_68%_42%,#2a2d38_0%,#191b20_52%,#101114_100%)] text-paper" aria-label="Designed to be experienced — the 3D configurator">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {/* Blueprint grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: 'calc(100% / 6) 25%',
          }}
        />
        <div className="pointer-events-none absolute -left-40 top-1/3 h-[480px] w-[480px] rounded-full bg-electric/20 blur-[150px]" />

        {/* Scroll-driven 3D object */}
        <div className="absolute inset-0 top-[22%] md:left-[22%] md:top-0 lg:left-[28%]">
          <ScrollLamp progressRef={progressRef} />
        </div>

        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[#121418]/85 via-[#121418]/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#101114] via-[#101114]/70 to-transparent" />

        <div className="container-x pointer-events-none relative flex h-full flex-col justify-between pb-8 pt-[calc(var(--nav-height)+2.4rem)] md:pb-10 md:pt-[calc(var(--nav-height)+3rem)]">
          <div className="max-w-2xl">
            <p className="eyebrow text-paper/45">04 — Designed to be experienced</p>
            <h2 className="mt-6 text-[clamp(3rem,7vw,7.2rem)] font-medium leading-[0.84] tracking-[-0.055em]">
              <MaskReveal
                lines={[
                  'YOUR VISION.',
                  <span key="line-2">
                    <em className="serif font-normal italic text-electric-soft">YOUR OBJECT.</em>
                  </span>,
                ]}
              />
            </h2>
            <Reveal delay={0.15}>
              <p className="mt-6 max-w-md text-[14px] leading-relaxed text-paper/60 md:text-[15px]">
                Explore every detail. Experiment with materials. Create an object that reflects your own perspective.
              </p>
            </Reveal>
            <Reveal delay={0.22} className="pointer-events-auto mt-7 flex flex-wrap items-center gap-3">
              <Link href="/configurator" className="btn-electric btn-sm" data-cursor="configure">
                Enter the Configurator <ArrowRight />
              </Link>
              <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide2 text-paper/45">
                <Move3d className="h-3.5 w-3.5 text-electric-soft" /> Move your cursor · scroll to separate
              </span>
            </Reveal>
          </div>

          <div className="hidden gap-8 border-t border-white/10 pt-6 md:grid md:grid-cols-3 md:gap-6 lg:max-w-3xl">
            {CONFIGURATOR_FEATURES.map((feature, index) => (
              <Reveal key={feature.label} delay={index * 0.06}>
                <div className="flex items-start gap-3">
                  <feature.icon className="mt-0.5 h-4 w-4 shrink-0 text-electric-soft" strokeWidth={1.6} />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide2 text-paper/85">{feature.label}</p>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-paper/45">{feature.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────── */
/*  06 — Brand statement                                                      */
/* ────────────────────────────────────────────────────────────────────────── */

export function BrandStatement() {
  return (
    <section className="relative overflow-hidden bg-paper py-24 md:py-36" aria-label="Form follows feeling">
      <div className="container-x">
        <div className="relative border border-graphite/12 px-6 py-14 md:px-14 md:py-20 lg:px-20">
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.45]"
            style={{ background: 'radial-gradient(70% 90% at 85% 20%, rgba(31,75,255,0.07) 0%, transparent 60%)' }}
          />
          <div className="relative grid gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-8">
              <Reveal>
                <p className="eyebrow">05 — The atelier</p>
              </Reveal>
              <h2 className="mt-7 text-[clamp(3.2rem,9vw,9rem)] font-medium leading-[0.82] tracking-[-0.06em]">
                <MaskReveal
                  lines={[
                    'FORM FOLLOWS',
                    <span key="line-2">
                      <em className="serif font-normal italic">feeling</em>
                      <span className="text-electric">.</span>
                    </span>,
                  ]}
                />
              </h2>
            </div>
            <div className="flex flex-col justify-end lg:col-span-4">
              <Reveal delay={0.1}>
                <p className="text-[15px] leading-relaxed text-graphite/65">
                  A room is remembered by how it feels. We design objects that hold that feeling — quietly, precisely and for a long time.
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link href="/shop" className="btn-primary btn-sm">
                    Explore the collection <ArrowRight />
                  </Link>
                  <Link href="/contact" className="btn-outline btn-sm">
                    Talk to the studio
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>

          {/* Subtle orbit mark */}
          <div className="pointer-events-none absolute -right-16 -top-16 hidden h-56 w-56 opacity-40 lg:block" aria-hidden>
            <svg viewBox="0 0 200 200" className="h-full w-full">
              <g className="origin-center animate-[orbit-spin_50s_linear_infinite]">
                <ellipse cx="100" cy="100" rx="86" ry="32" fill="none" stroke="#111214" strokeOpacity="0.25" transform="rotate(-28 100 100)" />
                <circle cx="176" cy="70" r="2.5" fill="#1F4BFF" />
              </g>
              <g className="origin-center animate-[orbit-spin-reverse_36s_linear_infinite]">
                <ellipse cx="100" cy="100" rx="66" ry="24" fill="none" stroke="#111214" strokeOpacity="0.18" transform="rotate(30 100 100)" />
              </g>
              <circle cx="100" cy="100" r="30" fill="none" stroke="#111214" strokeOpacity="0.2" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
