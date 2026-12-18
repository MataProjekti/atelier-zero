'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, X } from 'lucide-react';
import { cn } from '@/lib/format';
import { EASE } from '@/lib/motion';

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)} aria-hidden />;
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'blue' | 'green' | 'red' | 'amber' | 'dark'; className?: string }) {
  const tones: Record<string, string> = {
    neutral: 'border-graphite/15 text-graphite/65 bg-transparent',
    blue: 'border-electric/25 bg-electric/10 text-electric',
    green: 'border-emerald-700/20 bg-emerald-700/10 text-emerald-800',
    red: 'border-oxide/25 bg-oxide/10 text-oxide',
    amber: 'border-amber-700/25 bg-amber-600/10 text-amber-800',
    dark: 'border-graphite bg-graphite text-paper',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-semibold uppercase tracking-wide2', tones[tone], className)}>
      {children}
    </span>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  className,
  dark = false,
}: {
  label?: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
  dark?: boolean;
}) {
  return (
    <label className={cn('block', className)}>
      {label && <span className={cn('field-label', dark && 'text-paper/50')}>{label}</span>}
      {children}
      {hint && !error && <span className={cn('mt-1.5 block text-[11px] leading-relaxed', dark ? 'text-paper/45' : 'text-graphite/45')}>{hint}</span>}
      {error && <span className="mt-1.5 block text-[11px] font-medium text-oxide">{error}</span>}
    </label>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center border border-dashed border-graphite/15 px-6 py-16 text-center', className)}>
      <p className="serif text-3xl text-graphite">{title}</p>
      {description && <p className="mt-3 max-w-sm text-sm leading-relaxed text-graphite/55">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} className={cn('group inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide2', className)}>
      <span className="link-line">{children}</span>
      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </a>
  );
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  const widths = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[9500] flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.button
            type="button"
            aria-label="Close dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            className="absolute inset-0 h-full w-full bg-graphite/55 backdrop-blur-[3px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title || eyebrow || 'Dialog'}
            initial={{ opacity: 0, y: 34, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.985 }}
            transition={{ duration: 0.45, ease: EASE }}
            className={cn(
              'relative z-10 max-h-[92vh] w-full overflow-y-auto border border-graphite/10 bg-paper shadow-lift',
              widths[size],
            )}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-6 border-b border-graphite/10 bg-paper/95 px-6 py-5 backdrop-blur-md md:px-8">
              <div>
                {eyebrow && <p className="label mb-2 text-electric">{eyebrow}</p>}
                {title && <h2 className="text-xl font-medium tracking-[-0.03em] md:text-2xl">{title}</h2>}
              </div>
              <button type="button" onClick={onClose} className="icon-btn -mr-2 -mt-1 shrink-0" aria-label="Close dialog" data-cursor="close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 py-6 md:px-8 md:py-8">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
