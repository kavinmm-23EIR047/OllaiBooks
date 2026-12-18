// Run: npx tsx src/lib/__tests__/order-book.check.ts
import assert from 'node:assert/strict';
import { buildOrderBook, filterOrderBook, getOrderDateBounds } from '../order-book';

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

// Date scope filtering: last month + current month only
const multiMonthShop = [
  { id: 'oct', number: 'INV/26-27/1', date: '2026-10-31T18:00:00.000Z', customer: 'Oct', total: 10, items: [] },
  { id: 'nov', number: 'INV/26-27/2', date: '2026-11-05T10:00:00.000Z', customer: 'Nov', total: 20, items: [] },
  { id: 'dec', number: 'INV/26-27/3', date: '2026-12-14T10:00:00.000Z', customer: 'Dec', total: 30, items: [] },
];
const multiBook = buildOrderBook(multiMonthShop, []);
const refDec = new Date(2026, 11, 14, 12, 0, 0);
const recentOnly = filterOrderBook(multiBook, { tab: 'all', query: '', dateScope: 'last-and-current-month', referenceDate: refDec });
assert.deepEqual(recentOnly.map((e) => e.id), ['dec', 'nov'], 'shows last month and current month only');
const janRef = new Date(2027, 0, 5, 12, 0, 0);
const janRecent = filterOrderBook(multiBook, { tab: 'all', query: '', dateScope: 'last-and-current-month', referenceDate: janRef });
assert.deepEqual(janRecent.map((e) => e.id), ['dec'], 'handles year rollover (Jan -> Dec & Jan)');
console.log('ok  order book: single time-ordered S.No, no duplicates, stable under filters & recent-month window');

// Financial years run from April 1 through March 31.
const fy = getOrderDateBounds('current-financial-year', new Date(2026, 0, 5))!;
assert.equal(fy.startMs, new Date(2025, 3, 1).getTime());
assert.equal(fy.endMs, new Date(2026, 3, 1).getTime() - 1);
const prev = getOrderDateBounds('previous-financial-year', new Date(2026, 3, 1))!;
assert.equal(prev.startMs, new Date(2025, 3, 1).getTime());
assert.equal(prev.endMs, new Date(2026, 3, 1).getTime() - 1);
console.log('ok  financial-year boundaries');
