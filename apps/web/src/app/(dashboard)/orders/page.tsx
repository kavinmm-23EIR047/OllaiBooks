import { OrdersPage } from '@/modules/orders';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Orders Inbox - OllaiBooks',
};

export default function Page() {
  return <OrdersPage />;
}
