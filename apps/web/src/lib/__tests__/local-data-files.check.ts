// Run: npx tsx src/lib/__tests__/local-data-files.check.ts
import assert from 'node:assert/strict';
import { buildLocalDataFiles, LOCAL_DATA_FILE_NAMES } from '../local-data-files';

const files = buildLocalDataFiles({
  sales: [{ number: 'B-001', date: '2026-12-13T10:30:00.000Z', customer: '=HYPERLINK("x")', phone: '98400', items: [{ name: 'Masala Dosa, large', quantity: 2, price: 80 }], subtotal: 160, discount: 0, gst: 8, total: 168, paid: 168, method: 'UPI' }],
  products: [{ name: 'Masala Dosa', category: 'Tiffin', price: 80, stock: 0 }],
  purchases: [],
  inventory: [],
});
assert.deepEqual(Object.keys(files).sort(), [...LOCAL_DATA_FILE_NAMES].sort());
assert.ok(files['Sales Bills.csv'].startsWith('\uFEFFBill No,'));
assert.match(files['Sales Bills.csv'], /"'=HYPERLINK\(""x""\)"/, 'formula neutralised and quoted');
assert.match(files['Sales Items.csv'], /"Masala Dosa, large",.*,2,pcs,80\.00,160\.00,OK/);
assert.match(files['Customers.csv'], /98400,,1,168\.00/);
console.log('ok  local data CSVs');
