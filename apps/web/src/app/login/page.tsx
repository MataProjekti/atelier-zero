import { Suspense } from 'react';
import type { Metadata } from 'next';
import { LoginView } from '@/features/auth/LoginView';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your Atelier Zero account to track orders, keep 3D compositions and manage trade pricing.',
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[70vh] items-center justify-center pt-[var(--nav-height)] text-[10px] uppercase tracking-micro text-graphite/40">Opening account access…</div>}>
      <LoginView />
    </Suspense>
  );
}
