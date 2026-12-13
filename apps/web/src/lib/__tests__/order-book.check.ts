// Run: npx tsx src/lib/__tests__/order-book.check.ts
import assert from 'node:assert/strict';
import { buildOrderBook, filterOrderBook } from '../order-book';

const shop = [
  { id: 's1', number: 'INV-261213-001', date: '2026-12-13T04:00:00.000Z', customer: 'A', total: 100, items: [] },
  { id: 's2', number: 'INV-261213-002', date: '2026-12-13T09:00:00.000Z', customer: 'B', total: 200, items: [], websiteOrderId: 'w2' },
  { id: 's3', number: 'INV-261213-003', date: '2026-12-13T11:00:00.000Z', customer: 'C', total: 50, items: [], websiteOrderId: 'w3', status: 'void' },
];
const web = [
  { id: 'w1', orderNumber: 'WEB-1001', orderDate: '2026-12-13T06:00:00.000Z', customer: { name: 'W1' }, total: 300, items: [], website: { name: 'Cake Site' } },
  { id: 'w2', orderNumber: 'WEB-1002', orderDate: '2026-12-13T08:00:00.000Z', customer: { name: 'W2' }, total: 200, items: [], website: { name: 'Cake Site' } },
  { id: 'w3', orderNumber: 'WEB-1003', orderDate: '2026-12-13T10:00:00.000Z', customer: { name: 'W3' }, total: 50, items: [] },
];
// The same website order fetched twice must not show twice either.
const book = buildOrderBook(shop, [...web, web[0]]);
const rows = book.map((e) => `${e.serialNo}:${e.orderNumber}`);
assert.deepEqual(rows, ['5:INV-261213-003', '4:WEB-1003', '3:INV-261213-002', '2:WEB-1001', '1:INV-261213-001'], rows.join(' '));
assert.equal(book.find((e) => e.id === 's2')!.sourceLabel, 'Website → billed (Cake Site)', 'billed website order shown once, as the bill');
assert.ok(!book.some((e) => e.id === 'w2'), 'w2 not duplicated');
assert.ok(book.some((e) => e.id === 'w3'), 'cancelled bill keeps its website order visible');
const filtered = filterOrderBook(book, { tab: 'website', query: '' });
assert.deepEqual(filtered.map((e) => e.serialNo), [4, 2], 'S.No stays the same when filtering');
console.log('ok  order book: single time-ordered S.No, no duplicates, stable under filters');

// Imported shop orders go to the Shop tab, not Website, and say so when billed.
{
  const shopImport = { id: 'imp-shop-7', orderNumber: '7', orderDate: '2026-12-13T05:00:00.000Z', customer: { name: 'Walk-in customer' }, total: 90, items: [], website: { name: 'Shop · imported' }, channel: 'shop' };
  const billed = { id: 's9', number: 'INV-9', date: '2026-12-13T12:00:00.000Z', customer: 'D', total: 80, items: [], websiteOrderId: 'imp-shop-8' };
  const shopImport2 = { ...shopImport, id: 'imp-shop-8', orderNumber: '8' };
  const b = buildOrderBook([billed], [...web, shopImport, shopImport2]);
  assert.deepEqual(filterOrderBook(b, { tab: 'shop', query: '' }).map((e) => e.id).sort(), ['imp-shop-7', 's9']);
  assert.ok(!filterOrderBook(b, { tab: 'website', query: '' }).some((e) => e.id.startsWith('imp-shop')), 'shop imports never on Website tab');
  assert.equal(b.find((e) => e.id === 's9')!.sourceLabel, 'Shop import → billed');
  assert.equal(b.find((e) => e.id === 'imp-shop-7')!.source, 'website', 'record type unchanged, so order actions still work');
  console.log('ok  order book: imported shop orders sit under Shop');
}
