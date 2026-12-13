import { CustomersPage } from '@/modules/customers';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Customer Directory - OlaiBooks',
};

export default function Page() {
  return <CustomersPage />;
}
