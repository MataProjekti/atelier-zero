import type { Metadata } from 'next';
import { B2bPortal } from '@/features/b2b/B2bPortal';

export const metadata: Metadata = {
  title: 'B2B Studio Programme',
  description: 'Trade pricing, project folders, PDF quotations and bespoke manufacturing for architects and interior designers — the Atelier Zero B2B studio programme.',
};

export default function B2bPage() {
  return <B2bPortal />;
}
