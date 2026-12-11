import { WhatsAppPage } from '@/modules/whatsapp';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'WhatsApp AI - OlaiBooks',
};

export default function Page() {
  return <WhatsAppPage />;
}
