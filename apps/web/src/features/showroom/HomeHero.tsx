'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, ArrowRight, Move3d } from 'lucide-react';
import { HeroScene } from '@/components/three/Viewer';
import type { HeroRotation } from '@/components/three/HeroScene';
import { useScrollProgress } from './IntroScreen';

interface HomeHeroProps {
  introDone: boolean;
}

const META = [
  { value: 'Lisbon', label: 'Atelier & workshop' },
  { value: 'Est. 2016', label: 'Made to order' },
  { value: 'Real-time 3D', label: 'Configure every piece' },
];

export function HomeHero({ introDone }: HomeHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const progressRef = useScrollProgress(heroRef);
  const rotationRef = useRef<HeroRotation>({ yaw: 0, pitch: 0 });
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!introDone || !heroRef.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.to('.hero-copy', {
        yPercent: -14,
        opacity: 0.02,
        ease: 'none',
        scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 0.4 },
      });
      gsap.to('.hero-canvas', {
        yPercent: 8,
        scale: 1.04,
        ease: 'none',
        scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 0.5 },
      });
      gsap.to('.hero-veil', {
        opacity: 1,
        ease: 'none',
        scrollTrigger: { trigger: heroRef.current, start: '55% top', end: 'bottom top', scrub: 0.3 },
      });
    }, heroRef);
    return () => ctx.revert();
  }, [introDone]);

  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, yaw: rotationRef.current.yaw, pitch: rotationRef.current.pitch };
    setDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    rotationRef.current = {
      yaw: clamp(drag.current.yaw + dx * 0.006, -1.15, 1.15),
      pitch: clamp(drag.current.pitch + dy * 0.004, -0.3, 0.3),
    };
  };
  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  return (
    <section
      ref={heroRef}
      className="relative h-[100svh] min-h-[680px] overflow-hidden bg-[radial-gradient(115%_95%_at_68%_42%,#fbfaf7_0%,#f2efe7_46%,#e5e0d5_100%)]"
      aria-label="Atelier Zero showroom"
    >
      {/* 3D centerpiece — responds to pointer movement, scroll and drag rotation */}
      <div
        className="hero-canvas absolute inset-0 top-[16%] md:left-[18%] md:top-0 lg:left-[24%]"
        data-cursor="drag"
        style={{ touchAction: 'pan-y' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
      >
        <HeroScene progressRef={progressRef} rotationRef={rotationRef} />
      </div>
      <div className="hero-veil pointer-events-none absolute inset-0 bg-paper opacity-0" />

      {/* Soft vignette edges so type stays legible above the object */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-paper/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-paper/90 via-paper/30 to-transparent md:hidden" />

      <div className="container-x pointer-events-none relative flex h-full flex-col justify-between pb-7 pt-[calc(var(--nav-height)+2rem)] md:pb-10 md:pt-[calc(var(--nav-height)+2.8rem)]">
        <div className="hero-copy" style={{ opacity: introDone ? undefined : 0, transition: 'opacity 1s cubic-bezier(0.22,1,0.36,1) 0.25s' }}>
          <div className="flex items-start justify-between gap-6">
            <p className="eyebrow">Lisbon · Atelier for light &amp; form</p>
            <p className="hidden max-w-[200px] text-right text-[10px] uppercase leading-relaxed tracking-wide2 text-graphite/45 lg:block">
              A digital showroom
              <br />
              of architectural objects
            </p>
          </div>

          <h1 className="mt-8 text-[clamp(3.3rem,8.6vw,9.2rem)] font-medium leading-[0.82] tracking-[-0.058em] text-graphite md:mt-10">
            {introDone ? (
              <span className="block">
                {[
                  { text: 'DESIGN', serif: false },
                  { text: 'BEYOND', serif: true },
                  { text: 'FORM', serif: false },
                ].map((line, index) => (
                  <span key={line.text} className="block overflow-hidden pb-[0.05em]">
                    <span
                      className="hero-line block"
                      style={{ animation: 'hero-line-up 1.05s cubic-bezier(0.22,1,0.36,1) both', animationDelay: `${0.12 + index * 0.12}s` }}
                    >
                      {line.serif ? (
                        <em className="serif font-normal italic">{line.text.toLowerCase()}</em>
                      ) : (
                        line.text
                      )}
                      {index === 2 && <span className="text-electric">.</span>}
                    </span>
                  </span>
                ))}
              </span>
            ) : (
              <>
                DESIGN
                <br />
                <em className="serif font-normal italic">beyond</em>
                <br />
                FORM<span className="text-electric">.</span>
              </>
            )}
          </h1>

          <p
            className="mt-7 max-w-sm text-[14px] leading-relaxed text-graphite/65 md:text-[15px]"
            style={{ opacity: introDone ? undefined : 0, transition: 'opacity 1s cubic-bezier(0.22,1,0.36,1) 0.55s' }}
          >
            Objects shaped by material, intention and the art of living.
          </p>
        </div>

        <div className="flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <div
            className="hero-copy pointer-events-auto"
            style={{ opacity: introDone ? undefined : 0, transition: 'opacity 1s cubic-bezier(0.22,1,0.36,1) 0.68s' }}
          >
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/shop" className="btn-primary btn-sm" data-cursor="explore">
                Explore Collection <ArrowRight />
              </Link>
              <Link href="/philosophy" className="btn-outline btn-sm">
                Discover Our Philosophy
              </Link>
            </div>
          </div>

          <dl
            className="hero-copy hidden items-end gap-10 border-t border-graphite/15 pt-5 md:flex"
            style={{ opacity: introDone ? undefined : 0, transition: 'opacity 1s cubic-bezier(0.22,1,0.36,1) 0.82s' }}
          >
            {META.map((item) => (
              <div key={item.label}>
                <dt className="text-[10px] uppercase tracking-wide2 text-graphite/45">{item.label}</dt>
                <dd className="mt-1.5 text-[18px] font-medium leading-none tracking-[-0.03em]">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Drag hint */}
        <div
          className="hero-copy pointer-events-none absolute bottom-[96px] left-1/2 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-graphite/12 bg-paper/60 px-3.5 py-2 text-[9px] font-semibold uppercase tracking-wide2 text-graphite/50 backdrop-blur-md lg:flex"
          style={{ opacity: introDone ? undefined : 0, transition: 'opacity 1s 1s' }}
        >
          <Move3d className="h-3.5 w-3.5 text-electric" />
          {dragging ? 'Release to let it settle' : 'Drag to rotate · scroll to explore'}
          <span className="mx-0.5 h-3 w-px bg-graphite/15" aria-hidden />
          <a href="#philosophy" className="inline-flex items-center gap-1.5 transition hover:text-electric" aria-label="Scroll to our philosophy">
            Scroll <ArrowDown className="h-3 w-3 animate-[scroll-cue_1.9s_ease-in-out_infinite]" />
          </a>
        </div>
      </div>
    </section>
  );
}
