import { IntegrationsPage } from '@/modules/integrations';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Website Integrations - OllaiBooks',
};

export default function Page() {
  return <IntegrationsPage />;
}
