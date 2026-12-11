import { SettingsPage } from '@/modules/settings';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Settings & GST - OlaiBooks',
};

export default function Page() {
  return <SettingsPage />;
}
