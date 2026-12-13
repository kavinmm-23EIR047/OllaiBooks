// Run: npx tsx src/lib/__tests__/old-bills-import.check.ts
import assert from 'node:assert/strict';
import { importWebsiteOrdersFromFile } from '../website-order-import';

const csv = [
  'Bill No,Bill Date,Party Name,Mobile No,Particulars,Qty,Sale Rate,Net Amount,Pay Mode',
  'BP/26-27/1530,05/12/2026,Ravi,9840000001,Masala Dosa,2,80,250,Cash',
  'BP/26-27/1530,05/12/2026,Ravi,9840000001,Filter Coffee,3,30,250,Cash',
  'BP/26-27/1531,06/12/2026,Walk-in,,Idli,4,15,60,UPI',
].join('\n');

(async () => {
  const r = await importWebsiteOrdersFromFile(new File([csv], 'billpos-export.csv', { type: 'text/csv' }));
  assert.equal(r.orders.length, 2, JSON.stringify(r.warnings));
  const a = r.orders.find((o) => o.orderNumber === 'BP/26-27/1530')!;
  assert.ok(a, r.orders.map((o) => o.orderNumber).join());
  assert.equal(a.items.length, 2);
  assert.equal(a.total, 250);
  assert.equal(a.customer.name, 'Ravi');
  assert.match(a.paymentMethod, /cash/i);
  assert.equal(new Date(a.orderDate).getMonth(), 11, `date read as ${a.orderDate} (dd/mm/yyyy)`);
  console.log('ok  old bills (BillPOS-style CSV) parse into bills with items, totals and dates');
})();
