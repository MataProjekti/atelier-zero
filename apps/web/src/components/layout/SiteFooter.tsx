'use client';

import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { Wordmark } from './Navbar';
import { EASE, VIEWPORT } from '@/lib/motion';

const EXPLORE = [
  { label: 'Collection', href: '/shop' },
  { label: 'Configurator', href: '/configurator' },
  { label: 'Our Philosophy', href: '/philosophy' },
  { label: 'Contact', href: '/contact' },
];

const FOLLOW = [
  { label: 'Instagram', href: 'https://www.instagram.com/', external: true },
  { label: 'Pinterest', href: 'https://www.pinterest.com/', external: true },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/', external: true },
  { label: 'Email', href: 'mailto:studio@atelierzero.studio', external: false },
];

function FooterLink({ href, label, external }: { href: string; label: string; external: boolean }) {
  const className = 'group inline-flex items-center gap-1.5 text-[13px] text-paper/65 transition-colors duration-300 hover:text-paper';
  const content = (
    <>
      <span className="link-line">{label}</span>
      <ArrowUpRight className="h-3 w-3 -translate-x-1 opacity-0 transition-all duration-300 ease-architectural group-hover:translate-x-0 group-hover:opacity-100 group-hover:text-electric-soft" />
    </>
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {content}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {content}
    </Link>
  );
}

/** Subtle orbital signature — concentric rings and a travelling point. */
function OrbitSignature() {
  return (
    <div aria-hidden className="pointer-events-none relative h-44 w-44 shrink-0 opacity-80 md:h-56 md:w-56">
      <svg viewBox="0 0 220 220" className="h-full w-full">
        <defs>
          <linearGradient id="az-orbit-metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
            <stop offset="45%" stopColor="#b5bac1" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        <g className="origin-center animate-[orbit-spin_46s_linear_infinite]">
          <ellipse cx="110" cy="110" rx="96" ry="38" fill="none" stroke="url(#az-orbit-metal)" strokeWidth="1" transform="rotate(-24 110 110)" />
          <circle cx="196" cy="82" r="3" fill="#1F4BFF" />
        </g>
        <g className="origin-center animate-[orbit-spin-reverse_34s_linear_infinite]">
          <ellipse cx="110" cy="110" rx="78" ry="30" fill="none" stroke="url(#az-orbit-metal)" strokeWidth="1" transform="rotate(32 110 110)" />
          <circle cx="48" cy="140" r="2" fill="#ffffff" fillOpacity="0.7" />
        </g>
        <g className="origin-center animate-[orbit-spin_24s_linear_infinite]">
          <ellipse cx="110" cy="110" rx="58" ry="22" fill="none" stroke="url(#az-orbit-metal)" strokeWidth="1" transform="rotate(-64 110 110)" />
        </g>
        <circle cx="110" cy="110" r="34" fill="none" stroke="url(#az-orbit-metal)" strokeWidth="1" />
        <circle cx="110" cy="110" r="21" fill="url(#az-orbit-metal)" opacity="0.85" />
        <circle cx="110" cy="110" r="21" fill="none" stroke="#ffffff" strokeOpacity="0.12" />
        <circle cx="110" cy="76" r="1.5" fill="#1F4BFF" />
      </svg>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/5 bg-graphite text-paper">
      <div className="pointer-events-none absolute -left-40 top-0 h-[420px] w-[420px] rounded-full bg-electric/[0.14] blur-[150px]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px)',
          backgroundSize: 'calc(100% / 6) 100%',
        }}
      />

      <div className="container-x relative">
        <motion.div
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT}
          transition={{ duration: 0.9, ease: EASE }}
          className="grid gap-12 pb-14 pt-16 md:pt-24 lg:grid-cols-[1.15fr_0.7fr_0.55fr] lg:gap-16"
        >
          {/* Left — identity and statement */}
          <div className="flex flex-col items-start">
            <Link href="/" aria-label="ATELIER ZERO — home" className="group inline-flex">
              <Wordmark light className="text-[17px]" />
            </Link>
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-paper/60">
              A Lisbon atelier for lighting, furniture and objects. Every piece is drawn, machined and finished by hand — and made to order for the room it will live in.
            </p>
            <p className="serif mt-7 max-w-[22ch] text-[clamp(1.7rem,3vw,2.5rem)] leading-[1.02] text-paper/90">
              Form follows <em className="italic text-electric-soft">feeling.</em>
            </p>
            <Link
              href="/contact"
              className="group mt-8 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide2 text-paper/70 transition hover:text-paper"
            >
              <span className="link-line">Begin a project</span>
              <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-electric-soft" />
            </Link>
          </div>

          {/* Center — site links */}
          <nav aria-label="Footer explore">
            <p className="label mb-6 text-paper/35">Explore</p>
            <ul className="space-y-4">
              {EXPLORE.map((link) => (
                <li key={link.href}>
                  <FooterLink href={link.href} label={link.label} external={false} />
                </li>
              ))}
              <li className="pt-3">
                <Link href="/b2b" className="link-line inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide2 text-paper/40 transition hover:text-paper">
                  For architects &amp; designers
                </Link>
              </li>
            </ul>
          </nav>

          {/* Right — social */}
          <nav aria-label="Footer follow">
            <p className="label mb-6 text-paper/35">Follow</p>
            <ul className="space-y-4">
              {FOLLOW.map((link) => (
                <li key={link.label}>
                  <FooterLink href={link.href} label={link.label} external={link.external} />
                </li>
              ))}
            </ul>
          </nav>
        </motion.div>

        {/* Signature strip with orbital mark */}
        <div className="relative flex items-center justify-between gap-8 border-t border-white/10 py-10 md:py-12">
          <div className="flex flex-col gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-micro text-paper/35">Atelier Zero · Rua da Boavista · Lisbon</p>
            <p className="hidden max-w-md text-[12px] leading-relaxed text-paper/40 sm:block">
              Studio visits by appointment. Material samples sent on request, at no charge.
            </p>
          </div>
          <OrbitSignature />
        </div>

        {/* Bottom bar */}
        <div className="flex flex-col gap-4 border-t border-white/10 py-6 text-[10px] uppercase tracking-wide2 text-paper/40 md:flex-row md:items-center md:justify-between">
          <span>© ATELIER ZERO 2026</span>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-2">
            <Link href="/privacy" className="link-line transition hover:text-paper">
              Privacy Policy
            </Link>
            <Link href="/terms" className="link-line transition hover:text-paper">
              Terms &amp; Conditions
            </Link>
            <Link href="/admin" className="link-line transition hover:text-paper">
              Studio admin
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
