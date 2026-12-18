'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/format';

type CursorState = { hover: boolean; label: string | null };

const LABELS: Record<string, string> = {
  view: 'View',
  configure: 'Configure',
  drag: 'Drag',
  add: 'Add',
  explore: 'Explore',
  close: 'Close',
};

export function CustomCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<CursorState>({ hover: false, label: null });
  const [visible, setVisible] = useState(false);
  const [pressed, setPressed] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setState({ hover: false, label: null });
  }, [pathname]);

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches;
    if (!fine) return;

    const root = document.documentElement;
    root.classList.add('az-cursor');
    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let ringX = targetX;
    let ringY = targetY;
    let dotX = targetX;
    let dotY = targetY;
    let raf = 0;

    const onMove = (event: MouseEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      setVisible(true);
    };
    const onLeave = () => setVisible(false);
    const onEnter = () => setVisible(true);
    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);

    const onOver = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target || typeof target.closest !== 'function') return;
      const interactive = target.closest(
        '[data-cursor], a, button, canvas, [role="button"], input, textarea, select, label, summary',
      ) as Element | null;
      if (!interactive) {
        setState({ hover: false, label: null });
        return;
      }
      const tag = interactive.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        setState({ hover: false, label: null });
        return;
      }
      const attr = interactive.getAttribute('data-cursor');
      if (attr === 'hide') {
        setState({ hover: false, label: null });
        return;
      }
      if (attr && LABELS[attr]) {
        setState({ hover: true, label: LABELS[attr] });
        return;
      }
      if (tag === 'canvas') {
        setState({ hover: true, label: 'Drag' });
        return;
      }
      setState({ hover: true, label: null });
    };

    const tick = () => {
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;
      dotX += (targetX - dotX) * 0.62;
      dotY += (targetY - dotY) * 0.62;
      if (ringRef.current) ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      if (dotRef.current) dotRef.current.style.transform = `translate3d(${dotX}px, ${dotY}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    document.addEventListener('mouseenter', onEnter);
    document.addEventListener('mouseover', onOver, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    raf = requestAnimationFrame(tick);

    return () => {
      root.classList.remove('az-cursor');
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('mouseenter', onEnter);
      document.removeEventListener('mouseover', onOver);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[9999] hidden md:block" style={{ opacity: visible ? 1 : 0, transition: 'opacity 0.25s ease' }}>
      <div ref={ringRef} className="absolute left-0 top-0 will-change-transform">
        <div
          className={cn(
            'flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition-all duration-300 ease-architectural',
            state.label
              ? 'h-[76px] w-[76px] border border-transparent bg-electric text-white shadow-[0_18px_40px_-16px_rgba(31,75,255,0.75)]'
              : state.hover
                ? 'h-12 w-12 border border-graphite/40 bg-electric/10'
                : 'h-8 w-8 border border-graphite/50',
            pressed && 'scale-90',
          )}
        >
          {state.label && <span className="text-[9px] font-bold uppercase tracking-wide2">{state.label}</span>}
        </div>
      </div>
      <div ref={dotRef} className="absolute left-0 top-0 will-change-transform">
        <div className={cn('h-1.5 w-1.5 rounded-full transition-colors duration-300', state.label ? 'bg-white' : 'bg-electric')} />
      </div>
    </div>
  );
}
