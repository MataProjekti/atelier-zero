'use client';

import { useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE } from '@/lib/motion';

interface IntroScreenProps {
  onDone: () => void;
}

const WORDS = ['Light', 'Form', 'Object'];

/**
 * Cinematic, skippable intro. It reveals three words, a counter and a progress rail,
 * then lifts away like a curtain. Any click, key or scroll skips it.
 */
export function IntroScreen({ onDone }: IntroScreenProps) {
  const [visible, setVisible] = useState(true);
  const [progress, setProgress] = useState(0);
  const done = useRef(false);
  const startTime = useRef<number>(0);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setVisible(false);
    window.setTimeout(onDone, 900);
  };

  useEffect(() => {
    startTime.current = performance.now();
    let raf = 0;
    const tick = () => {
      const elapsed = performance.now() - startTime.current;
      const next = Math.min(1, elapsed / 3600);
      setProgress(next);
      if (next >= 1) {
        window.setTimeout(finish, 150);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') finish();
    };
    const onWheel = () => finish();
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', onWheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!visible) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-[9900] flex flex-col justify-between overflow-hidden bg-graphite text-paper"
          exit={{ y: '-100%' }}
          transition={{ duration: 0.95, ease: EASE }}
        >
          {/* Blueprint grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.16]"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.35) 1px, transparent 1px)',
              backgroundSize: 'calc(100% / 6) 25%',
            }}
          />
          <motion.div
            className="pointer-events-none absolute -right-32 top-1/2 h-[70vh] w-[70vh] -translate-y-1/2 rounded-full bg-electric/25 blur-[140px]"
            animate={{ scale: [1, 1.25, 1], opacity: [0.5, 0.9, 0.5] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          />

          <div className="container-x relative flex items-center justify-between pt-7 text-[10px] font-semibold uppercase tracking-micro text-paper/50">
            <span>Atelier Zero — Lisbon</span>
            <span className="hidden sm:block">Est. 2016 · Architectural objects</span>
            <button
              type="button"
              onClick={finish}
              className="group flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-[10px] font-semibold uppercase tracking-wide2 text-paper transition hover:border-electric hover:bg-electric"
            >
              Skip intro <span className="text-paper/50 transition group-hover:text-paper">Esc</span>
            </button>
          </div>

          <div className="container-x relative flex flex-1 flex-col justify-center">
            <div className="overflow-hidden">
              <motion.p
                initial={{ y: '100%' }}
                animate={{ y: '0%' }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
                className="mb-5 text-[10px] font-semibold uppercase tracking-micro text-electric-soft"
              >
                A digital showroom · MMXXVI
              </motion.p>
            </div>
            <h1 className="text-[clamp(3.8rem,13vw,12.5rem)] font-medium leading-[0.82] tracking-[-0.065em]">
              {WORDS.map((word, index) => (
                <span key={word} className="block overflow-hidden pb-[0.06em]">
                  <motion.span
                    className="inline-block"
                    initial={{ y: '110%' }}
                    animate={{ y: '0%' }}
                    transition={{ duration: 1.05, ease: EASE, delay: 0.22 + index * 0.16 }}
                  >
                    {index === 1 ? <em className="serif font-normal italic text-electric-soft">{word}</em> : word}
                    {index === 2 && <span className="text-electric">.</span>}
                  </motion.span>
                </span>
              ))}
            </h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.85 }}
              className="mt-8 max-w-md text-[13px] leading-relaxed text-paper/55 md:text-sm"
            >
              Objects for considered interiors — drawn, machined and finished in our Lisbon atelier, composed by you in three dimensions.
            </motion.p>
          </div>

          <div className="container-x relative pb-7">
            <div className="flex items-end justify-between gap-6">
              <span className="serif text-5xl tabular-nums leading-none text-paper/80 md:text-6xl">
                {String(Math.round(progress * 100)).padStart(3, '0')}
              </span>
              <span className="max-w-[200px] text-right text-[10px] uppercase leading-relaxed tracking-wide2 text-paper/40">
                Entering the showroom
                <br />
                Scroll to skip
              </span>
            </div>
            <div className="mt-4 h-px w-full bg-white/15">
              <motion.div className="h-px origin-left bg-electric" style={{ transform: `scaleX(${progress})` }} />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Damped scroll progress (0→1) for the scroll-driven 3D section. */
export function useScrollProgress(ref: RefObject<HTMLElement | null>): MutableRefObject<number> {
  const progress = useRef(0);
  useEffect(() => {
    let raf = 0;
    let target = 0;
    const measure = () => {
      const element = ref.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const raw = total <= 0 ? 0 : -rect.top / total;
      target = Math.min(1, Math.max(0, raw));
    };
    const loop = () => {
      progress.current += (target - progress.current) * 0.1;
      if (Math.abs(target - progress.current) < 0.0005) progress.current = target;
      raf = requestAnimationFrame(loop);
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [ref]);
  return progress;
}
