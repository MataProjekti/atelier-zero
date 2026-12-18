'use client';

import dynamic from 'next/dynamic';
import type { ConfiguratorViewerProps } from './ConfiguratorViewer';

function ViewerSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center" aria-label="Loading 3D object">
      <div className="flex flex-col items-center gap-4">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-graphite/20 border-t-electric" />
        <span className="text-[10px] font-semibold uppercase tracking-micro text-graphite/40">Assembling in 3D</span>
      </div>
    </div>
  );
}

export const ConfiguratorViewer = dynamic<ConfiguratorViewerProps>(
  () => import('./ConfiguratorViewer'),
  { ssr: false, loading: () => <ViewerSkeleton /> },
);

export const HeroScene = dynamic(() => import('./HeroScene'), {
  ssr: false,
  loading: () => <div className="h-full w-full" />,
});

export const ScrollLamp = dynamic(() => import('./ScrollLamp'), {
  ssr: false,
  loading: () => <div className="h-full w-full" />,
});

export type { ConfiguratorViewerProps };
