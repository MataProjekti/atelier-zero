'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { EASE, VIEWPORT } from '@/lib/motion';
import { cn } from '@/lib/format';

/** Fade-and-rise reveal for blocks. */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 28,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT}
      transition={{ duration: 0.85, ease: EASE, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Masked line reveal — each line rises from behind a clipping edge.
 * Pass `lines` for automatic line-by-line masks, or `children` for a single line.
 */
export function MaskReveal({
  lines,
  children,
  className,
  lineClassName,
  delay = 0,
  stagger = 0.09,
}: {
  lines?: ReactNode[];
  children?: ReactNode;
  className?: string;
  lineClassName?: string;
  delay?: number;
  stagger?: number;
}) {
  const items = lines ?? [children];
  return (
    <span className={cn('block', className)}>
      {items.map((line, index) => (
        <motion.span
          key={index}
          className={cn('block overflow-hidden pb-[0.06em]', lineClassName)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT}
        >
          <motion.span
            className="block will-change-transform"
            variants={{
              hidden: { y: '110%' },
              show: { y: '0%', transition: { duration: 1, ease: EASE, delay: delay + index * stagger } },
            }}
          >
            {line}
          </motion.span>
        </motion.span>
      ))}
    </span>
  );
}

/** Image that scales down gently while its container reveals. */
export function ImageReveal({
  src,
  alt,
  className,
  imgClassName,
  parallax = 0,
}: {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  parallax?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [`-${parallax}%`, `${parallax}%`]);

  return (
    <motion.div
      ref={ref}
      initial={{ clipPath: 'inset(8% 4% 8% 4%)', opacity: 0.4 }}
      whileInView={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 1.2, ease: EASE }}
      className={cn('relative overflow-hidden bg-paper-deep', className)}
    >
      <motion.img
        src={src}
        alt={alt}
        loading="lazy"
        style={reduce || parallax === 0 ? undefined : { y, scale: 1 + parallax / 45 }}
        className={cn('h-full w-full object-cover', imgClassName)}
      />
    </motion.div>
  );
}

