'use client';

import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { EASE } from '@/lib/motion';

export default function Template({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Cinematic curtain sweep on every route change */}
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[9250] origin-bottom bg-graphite"
        initial={{ scaleY: 1 }}
        animate={{ scaleY: 0 }}
        transition={{ duration: 0.72, ease: EASE }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-[9260] h-[2px] origin-left bg-electric"
        initial={{ scaleX: 1, opacity: 1 }}
        animate={{ scaleX: 0, opacity: 1 }}
        transition={{ duration: 0.9, ease: EASE }}
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE, delay: 0.14 }}
      >
        {children}
      </motion.div>
    </>
  );
}
