// Run: npx tsx src/lib/__tests__/failed-orders.check.ts
import assert from 'node:assert/strict';
import { isFailedWebsiteOrder as failed, paymentAfterUpdate, withoutRetried } from '../failed-orders';
import { buildOrderBook, filterOrderBook } from '../order-book';
import { buildOrdersCsv } from '../order-export';
import { normaliseOrders } from '../website-order-import';
import { nextFailedLead, outreachGroups, outreachVars, readOutreach } from '../whatsapp-customers';
import { mergeAuto, readAuto } from '../whatsapp-automation';

const cases: Array<[string, string, boolean]> = [
  ['CONFIRMED', 'FAILED', true], ['payment_failed', 'PENDING', true], ['PENDING', 'declined', true], ['CANCELLED', 'FAILED', true],
  ['PENDING', 'PENDING', false], ['CONFIRMED', 'PAID', false], ['failed', 'PAID', false], ['DELIVERED', 'FAILED', false],
  ['DELIVERY_FAILED', 'PENDING', false], ['CANCELLED', 'REFUNDED', false],
];
for (const [orderStatus, paymentStatus, expected] of cases) assert.equal(failed({ orderStatus, paymentStatus }), expected, `${orderStatus} ${paymentStatus}`);

const bad = { paymentStatus: 'FAILED', orderStatus: 'PENDING' };
assert.deepEqual([{ paymentStatus: 'PAID' }, { orderStatus: 'CONFIRMED' }, { orderStatus: 'CANCELLED' }].map(u => paymentAfterUpdate(bad, u)), ['PAID', 'PENDING', undefined]);
assert.equal(paymentAfterUpdate({ paymentStatus: 'PAID' }, { orderStatus: 'SHIPPED' }), undefined);

const at = (hour: string) => `2026-12-24T${hour}:00:00.000Z`;
const web = [
  { id: 'f', orderNumber: 'WEB-1', externalOrderId: '1', orderDate: at('05'), total: 900, customer: { name: 'F', phone: '9000000001' }, items: [{ name: 'Cake' }], ...bad },
  { id: 'ok', orderNumber: 'WEB-2', externalOrderId: '2', orderDate: at('06'), total: 100, customer: { name: 'O', phone: '9000000002' }, items: [], paymentStatus: 'PAID', orderStatus: 'CONFIRMED' },
];
// Tried again and paid under the same order id: only the good one stays.
assert.deepEqual(withoutRetried([...web, { ...web[1], id: 'f2', externalOrderId: '1' }]).map(o => o.id), ['ok', 'f2']);
assert.equal(withoutRetried(web).length, 2);

const book = buildOrderBook([{ id: 's', number: 'S', date: at('07'), total: 50, items: [] }], web);
const tab = (name: any) => filterOrderBook(book, { tab: name, query: '' }).map(o => `${o.serialNo}:${o.id}`);
assert.deepEqual([tab('all'), tab('website'), tab('shop'), tab('failed')], [['2:s', '1:ok'], ['1:ok'], ['2:s'], ['1:f']]);
assert.match(buildOrdersCsv(filterOrderBook(book, { tab: 'failed', query: '' })), /FAILED \(not a sale\)/);

const imported = normaliseOrders([
  { 'Order No': '1', Customer: 'A', Item: 'X', Qty: 1, Price: 10, Total: 10, 'Payment Status': 'unsuccessful', Status: 'pending' },
  { 'Order No': '2', Customer: 'B', Item: 'X', Qty: 1, Price: 10, Total: 10, 'Payment Status': 'paid', Status: 'delivered' },
], 'x.csv').orders;
assert.deepEqual(imported.map(o => failed(o)), [true, false]);

// Leads: no tick needed for the failed order itself; STOP, a "no", a later order and the 15-day gap all block it.
const today = '2026-12-24';
const lead = (over: any = {}) => outreachGroups({ sales: [], heldOrders: [], websiteOrders: web, category: 'bakery', seen: new Map(), stopped: [], today, ...over, settings: readOutreach(over.settings) }).enquiry;
const phone = '919000000001';
assert.deepEqual(lead().map(p => [p.phone, p.action, p.failedAt]), [[phone, 'send', at('05')]]);
assert.equal(lead({ stopped: [phone] })[0].action, 'blocked');
assert.equal(lead({ settings: { agreed: { [phone]: { yes: false, at: '1' } } } })[0].action, 'blocked');
assert.equal(lead({ seen: new Map([['enquiry:x', { at: '2026-12-20T10:00:00', phone }]]) })[0].action, 'wait');
assert.equal(lead({ websiteOrders: [web[0], { ...web[1], customer: web[0].customer }] }).length, 0);
assert.equal(lead({ sales: [{ id: 'b', number: 'b', date: at('08'), customer: 'F', phone: '9000000001', total: 1, paid: 1, method: 'Cash' }] }).length, 0);
// Cancelled orders and enquiries still need the tick.
assert.equal(lead({ websiteOrders: [{ ...web[0], orderDate: '2026-12-20T05:00:00Z', paymentStatus: 'PENDING', orderStatus: 'CANCELLED' }] })[0].action, 'blocked');

const next = (since: string, now: string) => nextFailedLead(lead(), since, new Date(now))?.phone;
assert.equal(next(at('04'), '2026-12-24T05:30:00Z'), undefined, 'gives time to try again');
assert.equal(next(at('04'), '2026-12-24T06:30:00Z'), phone);
assert.equal(next(at('06'), '2026-12-24T06:30:00Z'), undefined, 'failed before it was switched on');
assert.equal(next(at('04'), '2026-12-27T06:30:00Z'), undefined, 'too old');
assert.equal(next('', '2026-12-24T06:30:00Z'), undefined);
const vars = outreachVars('enquiry', lead()[0], readOutreach({ offer: '10% off' }), 'Shop', 'bakery', today);
assert.ok(/did not go through/.test(vars.message) && !vars.offer);
assert.deepEqual([readAuto({}).leads, mergeAuto({ leads: true, leadsSince: '1', updatedAt: '2' }, {}).leads], [false, true]);
console.log('failed-orders checks passed');
