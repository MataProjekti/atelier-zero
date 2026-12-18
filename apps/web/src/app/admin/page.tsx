import type { Metadata } from 'next';
import { AdminDashboard } from '@/features/admin/AdminDashboard';

export const metadata: Metadata = {
  title: 'Studio Admin',
  description: 'Atelier Zero studio operations: catalogue, inventory, orders, refunds and B2B partner approvals.',
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
