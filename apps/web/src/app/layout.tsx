import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/manrope';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@/styles/globals.css';
import { Providers } from '@/components/providers/Providers';
import { CustomCursor } from '@/components/CustomCursor';
import { Navbar } from '@/components/layout/Navbar';
import { CartDrawer } from '@/components/layout/CartDrawer';

export const metadata: Metadata = {
  title: {
    default: 'ATELIER ZERO — Light, Form, Object',
    template: '%s — ATELIER ZERO',
  },
  description:
    'ATELIER ZERO is a Lisbon design studio and atelier for architectural lighting, furniture and interior objects. Configure every piece in 3D and commission it directly from the studio.',
  applicationName: 'ATELIER ZERO',
  keywords: ['designer lighting', 'architectural lighting', 'furniture', '3D configurator', 'Lisbon design studio', 'luxury interiors'],
  openGraph: {
    title: 'ATELIER ZERO — Light, Form, Object',
    description: 'A digital showroom and atelier for architectural lighting, furniture and objects. Configure in 3D.',
    type: 'website',
    siteName: 'ATELIER ZERO',
  },
};

export const viewport: Viewport = {
  themeColor: '#F2EFE7',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <CustomCursor />
          <Navbar />
          <main className="min-h-screen">{children}</main>
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
