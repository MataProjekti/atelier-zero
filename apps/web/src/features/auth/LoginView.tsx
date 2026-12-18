'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { Spinner } from '@/components/ui';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { cn } from '@/lib/format';
import { EASE } from '@/lib/motion';
import type { Role } from '@atelier-zero/shared-types';

const DEMO_ACCOUNTS: { label: string; email: string; password: string; role: string }[] = [
  { label: 'Private client', email: 'client@atelierzero.studio', password: 'Client123!', role: 'Orders, wishlist, saved compositions' },
  { label: 'B2B partner', email: 'studio@northlight.archi', password: 'Studio123!', role: 'Trade pricing, projects, quotes' },
  { label: 'Studio admin', email: 'admin@atelierzero.studio', password: 'Admin123!', role: 'Catalog, inventory, orders, refunds' },
];

const BENEFITS = [
  { icon: Truck, title: 'Track every order', text: 'From Lisbon atelier to white-glove delivery.' },
  { icon: Sparkles, title: 'Keep your 3D compositions', text: 'Reopen, refine and share every configuration.' },
  { icon: ShieldCheck, title: 'Trade studio access', text: 'Architects and designers unlock partner pricing.' },
];

function roleHome(role: Role): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'B2B') return '/b2b';
  return '/account';
}

function safeNext(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  return value;
}

export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = safeNext(searchParams.get('next'));
  const { user, loading: authLoading, login, register } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in → go where the visitor was headed.
  useEffect(() => {
    if (authLoading || !user || busy) return;
    router.replace(nextParam || roleHome(user.role));
  }, [authLoading, user, busy, nextParam, router]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Your password must be at least 8 characters.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Tell us your name so the studio knows who it is writing to.');
      return;
    }
    setBusy(true);
    try {
      const result = mode === 'login'
        ? await login(email.trim(), password)
        : await register({ name: name.trim(), email: email.trim(), password });
      notify(mode === 'login' ? `Welcome back${result.name ? `, ${result.name.split(' ')[0]}` : ''}.` : 'Your account is ready. Welcome to Atelier Zero.', 'success');
      router.replace(nextParam || roleHome(result.role));
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'We could not complete that request. Please try again.');
      setBusy(false);
    }
  };

  const fillDemo = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode('login');
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  return (
    <>
      <div className="grid min-h-[100svh] pt-[var(--nav-height)] lg:grid-cols-[0.95fr_1.05fr]">
        {/* Editorial panel */}
        <div className="relative hidden overflow-hidden bg-graphite text-paper lg:block">
          <img src="/images/editorial-studio.jpg" alt="Atelier Zero studio in Lisbon" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-t from-graphite via-graphite/70 to-graphite/30" />
          <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
            <p className="eyebrow text-paper/50">Client &amp; partner access</p>
            <div>
              <h2 className="max-w-[10ch] text-[clamp(3.4rem,5.8vw,6rem)] font-medium leading-[0.86] tracking-[-0.055em]">
                Objects for considered <em className="serif font-normal italic text-electric-soft">interiors.</em>
              </h2>
              <div className="mt-10 grid gap-5">
                {BENEFITS.map((benefit) => (
                  <div key={benefit.title} className="flex items-start gap-3.5">
                    <benefit.icon className="mt-0.5 h-4 w-4 shrink-0 text-electric-soft" strokeWidth={1.6} />
                    <div>
                      <p className="text-[13px] font-semibold tracking-[-0.01em]">{benefit.title}</p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-paper/50">{benefit.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <p className="max-w-xs text-[11px] leading-relaxed text-paper/40">
              One account for private clients, architects and interior designers. Studio admin access is granted by the Atelier Zero team.
            </p>
          </div>
        </div>

        {/* Form panel */}
        <div className="flex flex-col justify-center bg-paper px-5 py-14 sm:px-10 lg:px-14 xl:px-24">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="mx-auto w-full max-w-[440px]"
          >
            <p className="eyebrow">{mode === 'login' ? 'Welcome back' : 'Join the atelier'}</p>
            <h1 className="mt-6 text-[clamp(2.6rem,4.6vw,4rem)] font-medium leading-[0.88] tracking-[-0.052em]">
              {mode === 'login' ? (
                <>Sign in to your <em className="serif font-normal italic">account.</em></>
              ) : (
                <>Create your <em className="serif font-normal italic">account.</em></>
              )}
            </h1>
            <p className="mt-4 text-[13px] leading-relaxed text-graphite/55">
              {mode === 'login'
                ? 'Your orders, wishlist, saved compositions and trade pricing — in one place.'
                : 'Save 3D compositions, follow every order and check out faster next time. Architects can apply to the B2B studio programme inside.'}
            </p>

            <div className="mt-8 flex rounded-full border border-graphite/12 bg-paper-deep/50 p-1 text-[10px] font-semibold uppercase tracking-wide2">
              {(['login', 'register'] as const).map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => {
                    setMode(entry);
                    setError(null);
                  }}
                  className={cn(
                    'flex-1 rounded-full px-4 py-2.5 transition-all duration-300',
                    mode === entry ? 'bg-graphite text-paper shadow-[0_8px_20px_-12px_rgba(17,18,20,0.8)]' : 'text-graphite/50 hover:text-graphite',
                  )}
                >
                  {entry === 'login' ? 'Sign in' : 'Create account'}
                </button>
              ))}
            </div>

            <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-5" noValidate>
              {mode === 'register' && (
                <label className="block">
                  <span className="field-label">Full name</span>
                  <input type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Inês Carvalho" className="input" />
                </label>
              )}
              <label className="block">
                <span className="field-label">Email address</span>
                <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@studio.com" className="input" />
              </label>
              <label className="block">
                <span className="field-label">Password</span>
                <input
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'register' ? 'At least 8 characters' : '••••••••'}
                  className="input"
                />
              </label>

              {error && (
                <div className="border border-oxide/25 bg-oxide/[0.05] px-4 py-3 text-[12px] leading-relaxed text-oxide" role="alert">
                  {error}
                </div>
              )}

              <button type="submit" disabled={busy} className="btn-primary w-full py-3.5">
                {busy ? <Spinner /> : null}
                {busy ? 'One moment…' : mode === 'login' ? 'Sign in' : 'Create my account'}
                {!busy && <ArrowRight />}
              </button>
            </form>

            <p className="mt-5 text-center text-[12px] text-graphite/50">
              {mode === 'login' ? 'New to Atelier Zero? ' : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'register' : 'login');
                  setError(null);
                }}
                className="link-line font-semibold text-graphite"
              >
                {mode === 'login' ? 'Create an account' : 'Sign in instead'}
              </button>
            </p>

            <div className="mt-9 border-t border-graphite/10 pt-5">
              <div className="flex items-center justify-between gap-3">
                <p className="label text-graphite/40">Demo accounts · click to fill</p>
                <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-wide2 text-graphite/35"><Check className="h-3 w-3 text-electric" /> Local seed data</span>
              </div>
              <div className="mt-3 grid gap-2">
                {DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => fillDemo(account)}
                    className="group flex items-center justify-between gap-4 border border-graphite/10 bg-white/40 px-3.5 py-2.5 text-left transition hover:border-graphite/35 hover:bg-white/70"
                  >
                    <span className="min-w-0">
                      <span className="block text-[11px] font-semibold tracking-[-0.01em]">{account.label} <span className="font-normal text-graphite/40">· {account.email}</span></span>
                      <span className="mt-0.5 block text-[10px] text-graphite/40">{account.role}</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-graphite/30 transition group-hover:text-electric" />
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-graphite/35">
                Demo passwords: Client123! · Studio123! · Admin123! — seeded for local development only.
              </p>
            </div>

            <div className="mt-8 flex items-center justify-between gap-4 text-[10px] font-semibold uppercase tracking-wide2 text-graphite/40">
              <Link href="/" className="link-line transition hover:text-graphite">Back to showroom</Link>
              <Link href="/b2b" className="link-line transition hover:text-graphite">B2B studio programme</Link>
            </div>
          </motion.div>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
