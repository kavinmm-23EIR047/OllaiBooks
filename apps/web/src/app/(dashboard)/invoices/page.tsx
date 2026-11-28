import { InvoicesPage } from '@/modules/invoices';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Invoices & Billing - OllaiBooks',
};

export default function Page() {
  return <InvoicesPage />;
}
