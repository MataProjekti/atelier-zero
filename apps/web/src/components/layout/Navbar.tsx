'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useCart } from '@/components/providers/CartProvider';
import { cn } from '@/lib/format';
import { EASE } from '@/lib/motion';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Collection' },
  { href: '/configurator', label: 'Configurator' },
  { href: '/philosophy', label: 'Our Philosophy' },
  { href: '/contact', label: 'Contact' },
];

export function Wordmark({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-baseline gap-[3px] text-[15px] font-extrabold leading-none tracking-[-0.035em]', light ? 'text-paper' : 'text-graphite', className)}>
      ATELIER ZERO
      <span className="inline-block h-[5px] w-[5px] translate-y-[-1px] rounded-full bg-electric" aria-hidden />
    </span>
  );
}

function NavLink({
  href,
  label,
  active,
  onClick,
}: {
  href: string;
  label: string;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative inline-flex h-4 items-start overflow-hidden text-[11px] font-semibold uppercase leading-none tracking-wide2 transition-colors duration-300',
        active ? 'text-graphite' : 'text-graphite/55 hover:text-graphite',
      )}
    >
      <span className="flex flex-col transition-transform duration-[550ms] ease-architectural group-hover:-translate-y-1/2">
        <span className="flex h-4 shrink-0 items-center whitespace-nowrap">{label}</span>
        <span className="flex h-4 shrink-0 items-center whitespace-nowrap text-electric" aria-hidden>
          {label}
        </span>
      </span>
      <span
        aria-hidden
        className={cn(
          'absolute -bottom-[7px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-electric transition-all duration-500 ease-architectural',
          active ? 'scale-100 opacity-100' : 'scale-0 opacity-0 group-hover:scale-100 group-hover:opacity-60',
        )}
      />
    </Link>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const isHome = pathname === '/';
  const { user } = useAuth();
  const { cart, setOpen } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lastScroll = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      const goingDown = y > lastScroll.current + 4;
      const goingUp = y < lastScroll.current - 4;
      if (goingDown && y > 160) setHidden(true);
      else if (goingUp || y <= 160) setHidden(false);
      lastScroll.current = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const accountHref = user ? (user.role === 'ADMIN' ? '/admin' : user.role === 'B2B' ? '/b2b' : '/account') : '/login';
  const count = cart?.itemCount ?? 0;
  const solid = scrolled || !isHome || menuOpen;

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-[9000] transition-[transform,background-color,border-color,backdrop-filter] duration-700 ease-architectural',
          hidden && !menuOpen ? '-translate-y-full' : 'translate-y-0',
          solid ? 'border-b border-graphite/10 bg-paper/80 backdrop-blur-xl' : 'border-b border-transparent bg-transparent',
        )}
      >
        <div className="container-x flex h-[var(--nav-height)] items-center justify-between gap-6">
          <Link href="/" aria-label="ATELIER ZERO — home" className="relative z-10 shrink-0">
            <Wordmark />
          </Link>

          <nav className="hidden items-center gap-9 lg:flex" aria-label="Primary">
            {LINKS.map((link) => {
              const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return <NavLink key={link.href} href={link.href} label={link.label} active={active} />;
            })}
          </nav>

          <div className="flex items-center gap-1">
            {user?.role === 'ADMIN' && (
              <Link
                href="/admin"
                className="mr-1 hidden rounded-full border border-electric/25 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wide2 text-electric transition hover:bg-electric hover:text-white xl:inline-flex"
              >
                Admin
              </Link>
            )}
            <Link
              href={accountHref}
              className="icon-btn"
              aria-label={user ? 'Your account' : 'Sign in'}
              title={user ? user.name || user.email : 'Sign in'}
            >
              <UserRound className="h-[18px] w-[18px]" strokeWidth={1.6} />
              {user && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-electric" />}
            </Link>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="group relative inline-flex h-10 items-center gap-2 rounded-full px-2.5 text-[11px] font-semibold uppercase tracking-wide2 text-graphite/70 transition-all duration-300 hover:bg-graphite/[0.05] hover:text-graphite active:scale-95"
              aria-label={`Open cart, ${count} item${count === 1 ? '' : 's'}`}
              title="Your selection"
              data-cursor="hide"
            >
              <span className="relative inline-flex h-7 w-7 items-center justify-center">
                <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} />
                {count > 0 && (
                  <span
                    key={count}
                    className="absolute -right-1.5 -top-1 flex h-[17px] min-w-[17px] animate-[badge-pop_0.45s_cubic-bezier(0.22,1,0.36,1)] items-center justify-center rounded-full bg-electric px-1 text-[9px] font-bold leading-none text-white"
                  >
                    {count > 99 ? '99+' : count}
                  </span>
                )}
              </span>
              <span className="hidden xl:inline">Cart</span>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="icon-btn lg:hidden"
              aria-label="Open menu"
              aria-expanded={menuOpen}
            >
              <Menu className="h-5 w-5" strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.35, delay: 0.2 } }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-[9100] flex flex-col bg-graphite text-paper lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage: 'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
                backgroundSize: 'calc(100% / 4) 25%',
              }}
            />
            <div className="pointer-events-none absolute -right-24 top-1/4 h-72 w-72 rounded-full bg-electric/25 blur-[110px]" />

            <div className="container-x relative flex h-[var(--nav-height)] items-center justify-between">
              <Wordmark light />
              <motion.button
                type="button"
                onClick={() => setMenuOpen(false)}
                initial={{ opacity: 0, rotate: -30 }}
                animate={{ opacity: 1, rotate: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
                className="icon-btn text-paper hover:border-white/20 hover:bg-white/10"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </motion.button>
            </div>

            <motion.nav
              className="container-x relative flex flex-1 flex-col justify-center gap-0.5 pb-6"
              aria-label="Mobile"
              initial="closed"
              animate="open"
              exit="closed"
              variants={{ open: { transition: { staggerChildren: 0.055, delayChildren: 0.08 } }, closed: { transition: { staggerChildren: 0.03, staggerDirection: -1 } } }}
            >
              {LINKS.map((link, index) => {
                const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
                return (
                  <motion.div
                    key={link.href}
                    variants={{
                      open: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
                      closed: { opacity: 0, y: 26, transition: { duration: 0.3, ease: EASE } },
                    }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className="group flex items-baseline justify-between border-b border-white/10 py-4"
                    >
                      <span className="flex items-baseline gap-3">
                        <span className="text-[10px] font-bold tabular-nums tracking-wide2 text-paper/30">0{index + 1}</span>
                        <span className={cn('text-[clamp(2rem,8.4vw,3.4rem)] font-medium leading-none tracking-[-0.045em] transition-colors', active ? 'text-paper' : 'text-paper/80 group-hover:text-electric-soft')}>
                          {link.label}
                        </span>
                      </span>
                      <ArrowUpRight className="h-5 w-5 translate-y-1 text-paper/35 transition duration-300 group-hover:translate-x-1 group-hover:-translate-y-0 group-hover:text-electric" />
                    </Link>
                  </motion.div>
                );
              })}
              <motion.div
                variants={{
                  open: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
                  closed: { opacity: 0, y: 20, transition: { duration: 0.3 } },
                }}
                className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 text-[10px] font-semibold uppercase tracking-wide2 text-paper/50"
              >
                <Link href="/b2b" onClick={() => setMenuOpen(false)} className="link-line text-paper/80 hover:text-paper">
                  For architects &amp; designers
                </Link>
                <Link href={accountHref} onClick={() => setMenuOpen(false)} className="link-line text-paper/80 hover:text-paper">
                  {user ? (user.role === 'ADMIN' ? 'Admin' : user.role === 'B2B' ? 'Partner portal' : 'My account') : 'Sign in'}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setOpen(true);
                  }}
                  className="inline-flex items-center gap-2 text-paper/80 hover:text-paper"
                >
                  Cart
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-electric px-1.5 text-[9px] font-bold text-white">{count}</span>
                </button>
              </motion.div>
            </motion.nav>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { delay: 0.45, duration: 0.5 } }}
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
              className="container-x relative flex items-center justify-between gap-4 border-t border-white/10 py-5 text-[10px] uppercase tracking-micro text-paper/40"
            >
              <span>Lisbon · Est. 2016</span>
              <a href="mailto:studio@atelierzero.studio" className="normal-case tracking-wide2 hover:text-paper">
                studio@atelierzero.studio
              </a>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
