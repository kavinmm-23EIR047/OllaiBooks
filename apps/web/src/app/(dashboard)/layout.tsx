import { redirect } from 'next/navigation';

/**
 * Web-based CRM dashboard is not implemented yet; route visitors directly
 * to the live browser Offline POS workspace.
 */
export default function DashboardLayout() {
  redirect('/web-offline');
}
