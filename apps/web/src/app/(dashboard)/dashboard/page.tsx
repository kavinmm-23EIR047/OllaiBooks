import { DashboardPage } from '@/modules/dashboard';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard Overview - OllaiBooks',
};

export default function Page() {
  return <DashboardPage />;
}
