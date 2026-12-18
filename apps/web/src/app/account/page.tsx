import { Suspense } from 'react';
import type { Metadata } from 'next';
import { AccountView } from '@/features/account/AccountView';

export const metadata: Metadata = {
  title: 'Your Account',
  description: 'Track orders, reopen saved 3D compositions, manage your wishlist and saved addresses.',
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="flex min-h-[70vh] items-center justify-center pt-[var(--nav-height)] text-[10px] uppercase tracking-micro text-graphite/40">Opening your account…</div>}>
      <AccountView />
    </Suspense>
  );
}
