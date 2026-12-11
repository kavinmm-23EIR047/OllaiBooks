import { OrdersPage } from '@/modules/orders';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Orders Inbox - OlaiBooks',
};

export default function Page() {
  return <OrdersPage />;
}
