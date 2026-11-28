import { AutomationsPage } from '@/modules/automations';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Automations Engine - OllaiBooks',
};

export default function Page() {
  return <AutomationsPage />;
}
