import { WhatsAppPage } from '@/modules/whatsapp';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'WhatsApp AI - OllaiBooks',
};

export default function Page() {
  return <WhatsAppPage />;
}
