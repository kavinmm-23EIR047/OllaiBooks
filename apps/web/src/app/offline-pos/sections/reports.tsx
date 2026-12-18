import { ShoppingBag, Receipt } from 'lucide-react';
import { PageTabs } from '@/components/pos/page-tabs';
import { AuditBillReport } from '@/components/pos/audit-bill-report';
import { money } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Reports screen: sales report and purchase report. */
export function ReportsSection({ pos }: { pos: Pos }) {
  const {
    tab, setTab, salesAuditRows, purchaseAuditRows, printAuditReport, auditShop,
  } = pos;
  return (
    <>
      {(tab === 'sales-report' || tab === 'purchase-report') && (
        <div className="mt-4">
          <PageTabs
            ariaLabel="Report type"
            value={tab as 'sales-report' | 'purchase-report'}
            onChange={setTab}
            tabs={[
              { id: 'sales-report', label: 'Sales report', icon: Receipt, badge: salesAuditRows.length },
              { id: 'purchase-report', label: 'Purchase report', icon: ShoppingBag, badge: purchaseAuditRows.length },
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
