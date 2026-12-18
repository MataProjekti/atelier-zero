import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ConfiguratorStudio } from '@/features/configurator/ConfiguratorStudio';

export const metadata: Metadata = {
  title: '3D Configurator',
  description: 'Compose your Atelier Zero piece in real-time 3D — materials, finishes, dimensions and lighting presets, priced live by the studio.',
};

export default function ConfiguratorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[80vh] flex-col items-center justify-center gap-4 pt-[var(--nav-height)]">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-graphite/20 border-t-electric" />
          <span className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">Preparing the studio configurator…</span>
        </div>
      }
    >
      <ConfiguratorStudio />
    </Suspense>
  );
}
