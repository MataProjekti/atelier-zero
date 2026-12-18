import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Talk to the ATELIER ZERO studio about a commission, an order or a project. The studio replies within 48 hours.',
};

export default function ContactLayout({ children }: { children: ReactNode }) {
  return children;
}
