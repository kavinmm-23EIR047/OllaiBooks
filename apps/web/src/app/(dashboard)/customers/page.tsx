import { CustomersPage } from '@/modules/customers';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Customer Directory - OllaiBooks',
};

export default function Page() {
  return <CustomersPage />;
}
