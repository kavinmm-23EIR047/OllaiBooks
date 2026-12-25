import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '../offline-pos/offline-pos.css';
import '../offline-pos/billing.css';
import '../offline-pos/pos-theme.css';
import '../offline-pos/dashboard.css';

export const metadata: Metadata = {
  title: 'Web Offline POS - OlaiBooks',
  description: 'Browser POS counter to preview and run offline billing, preorder sales, stock, and order tabs directly on the web.',
  robots: { index: false, follow: false },
};

export default function WebOfflineLayout({ children }: { children: ReactNode }) {
  return children;
}
