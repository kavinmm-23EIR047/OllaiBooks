import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './offline-pos.css';
import './billing.css';
import './pos-theme.css';
import './dashboard.css';

export const metadata: Metadata = {
  title: 'OlaiBooks',
  description: 'Multi-tenant offline billing, stock tracking, Excel import/export, and instant receipts across Windows, Mac, Android, and iOS.',
  robots: { index: false, follow: false },
};

export default function OfflinePosLayout({ children }: { children: ReactNode }) {
  return children;
}
