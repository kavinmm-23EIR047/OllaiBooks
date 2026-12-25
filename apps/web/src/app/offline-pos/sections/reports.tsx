import * as React from 'react';
import type { AuditBillRow } from '@/lib/audit-report';
import { ShoppingBag, Receipt } from 'lucide-react';
import { PageTabs } from '@/components/pos/page-tabs';
import { AuditBillReport } from '@/components/pos/audit-bill-report';
import { money } from '../pos-shared';
import { displayName } from '@/lib/display-name';
import { localDate } from '@/lib/software-business';
import type { Pos } from '../use-offline-pos';

/** Reports screen: sales report and purchase report. */
export function ReportsSection({ pos }: { pos: Pos }) {
  const {
    tab, setTab, reportSales: sales, purchases, printAuditReport, auditShop,
  } = pos;
  const salesAuditRows = React.useMemo<AuditBillRow[]>(() => tab === 'sales-report' ? sales.map(sale => ({
    date: localDate(sale.date) || sale.date,
    number: sale.number,
    party: sale.customer,
    partyGstin: sale.customerGstin || undefined,
    description: sale.items.map(item => `${displayName(item)} × ${item.quantity}`).join(', '),
    gst: sale.gst || 0,
    taxable: Math.round(((sale.total || 0) - (sale.gst || 0)) * 100) / 100,
    amount: sale.total,
    paid: sale.paid,
    method: sale.method,
    status: sale.status === 'void' ? `VOID · ${sale.voidReason || 'Cancelled'}` : sale.balanceDue ? 'Balance due' : 'Completed',
  })) : [], [sales, tab]);
  const purchaseAuditRows = React.useMemo<AuditBillRow[]>(() => tab === 'purchase-report' ? purchases.map(purchase => ({
    date: purchase.purchaseDate,
    number: purchase.billNumber || purchase.id,
    party: purchase.shopName,
    description: purchase.items.map(item => `${item.name} × ${item.qty}`).join(', '),
    amount: purchase.totalAmount,
    paid: purchase.paymentMethod === 'Credit' ? 0 : purchase.totalAmount,
    method: purchase.paymentMethod,
    status: purchase.paymentMethod === 'Credit' ? 'Credit' : 'Paid',
  })) : [], [purchases, tab]);
  return (
    <>
      {(tab === 'sales-report' || tab === 'purchase-report') && (
        <div className="mt-4">
          <PageTabs
            ariaLabel="Report type"
            value={tab as 'sales-report' | 'purchase-report'}
            onChange={setTab}
            tabs={[
              { id: 'sales-report', label: 'Sales report', icon: Receipt, badge: sales.length },
              { id: 'purchase-report', label: 'Purchase report', icon: ShoppingBag, badge: purchases.length },
            ]}
          />
        </div>
      )}

      {tab === 'sales-report' && (
        <AuditBillReport title="Sales Register" kind="sales" shop={auditShop} description="Every sales bill with GST, received and balance. Filter by financial year or dates, then download Excel or print a PDF." rows={salesAuditRows} money={money} onPrint={printAuditReport} />
      )}

      {tab === 'purchase-report' && (
        <AuditBillReport title="Purchase Register" kind="purchase" shop={auditShop} description="Every supplier bill with amount paid and credit outstanding. Filter by financial year or dates, then download Excel or print a PDF." rows={purchaseAuditRows} money={money} onPrint={printAuditReport} />
      )}
    </>
  );
}
