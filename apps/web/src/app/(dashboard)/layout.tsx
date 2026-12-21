import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Business workspace',
  robots: { index: false, follow: false },
};

/**
 * Web-based CRM dashboard is not implemented yet; route visitors directly
 * to the live browser Offline POS workspace.
 */
export default function DashboardLayout() {
  redirect('/web-offline');
}
