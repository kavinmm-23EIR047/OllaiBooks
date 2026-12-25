// Run: sucrase-node apps/web/src/lib/__tests__/whatsapp-customers.check.ts
import assert from 'node:assert/strict';
import { mergeOutreach, outreachGroups, outreachMissing, outreachSentToday, outreachVars, readOutreach, SECTORS } from '../whatsapp-customers';

const today = '2026-12-24';
const sale = (id: string, phone: string, date: string, over = {}) => ({ id, number: id, date, customer: id, phone, total: 100, paid: 100, method: 'Cash', ...over });
const yes = (...phones: string[]) => Object.fromEntries(phones.map(phone => [`91${phone}`, { yes: true, at: '1' }]));
const run = (over: any = {}) => outreachGroups({ sales: [], heldOrders: [], websiteOrders: [], category: 'boutique', seen: new Map(), stopped: [], today, ...over, settings: readOutreach(over.settings) });
const list = (rows: any[]) => rows.map(r => [r.phone.slice(-1), r.action]);
const [p1, p2, p3] = ['9000000001', '9000000002', '9000000003'];

// Nobody is messaged without having agreed; STOP beats agreed.
const sales = [sale('new', p1, '2026-12-20'), sale('old', p2, '2026-09-01'), sale('old2', p1, '2026-09-01'), sale('void', p3, '2026-12-20', { status: 'void' })];
assert.deepEqual(list(run({ sales }).offer), [['1', 'blocked'], ['2', 'blocked']]);
const agreed = { agreed: yes(p1, p2) };
assert.deepEqual(list(run({ sales, settings: agreed }).offer), [['1', 'send'], ['2', 'send']]);
assert.deepEqual(list(run({ sales, settings: agreed, stopped: [`91${p1}`] }).review), [['1', 'blocked']]);
// Recent buyers are asked for a review; only customers whose latest bill is old are won back.
assert.deepEqual([list(run({ sales, settings: agreed }).review), list(run({ sales, settings: agreed }).winback)], [[['1', 'send']], [['2', 'send']]]);
// The quiet period depends on the business.
const month = [sale('m', p1, '2026-11-20')];
assert.equal(run({ sales: month, category: 'restaurant' }).winback.length, 1);
assert.equal(run({ sales: month, category: 'electronics' }).winback.length, 0);

// Looked but did not buy: held bill, cancelled web order, enquiry. Someone who bought afterwards is left out.
const looked = {
  heldOrders: [{ id: 'h', createdAt: '2026-12-20', customer: 'H', phone: p1, items: [{ name: 'Saree' }] }],
  websiteOrders: [{ orderStatus: 'CANCELLED', customer: { name: 'W', phone: p2 }, createdAt: '2026-12-19' }, { orderStatus: 'DELIVERED', customer: { phone: '9000000009' }, createdAt: '2026-12-19' }],
  settings: { enquiries: [{ id: 'e', name: 'E', phone: p3, interest: 'Gown', at: '2026-12-18', updatedAt: '1' }] },
};
assert.deepEqual(run(looked).enquiry.map(r => r.name).sort(), ['E', 'H', 'W']);
assert.deepEqual(run({ ...looked, sales: [sale('b', p3, '2026-12-21')] }).enquiry.map(r => r.name).sort(), ['H', 'W']);
assert.equal(run({ ...looked, category: 'pharmacy' }).enquiry.some(r => r.interest || /Gown|Saree/.test(r.why)), false);

// One such message in 15 days, of any kind; none on a day with another message.
const seen = (key: string, at: string) => new Map([[key, { at: `${at}T10:00:00`, phone: `91${p1}` }]]);
assert.equal(run({ sales, settings: agreed, seen: seen('review:x', '2026-12-15') }).offer.find(r => r.phone.endsWith('1'))!.action, 'wait');
assert.equal(run({ sales, settings: agreed, seen: seen('review:x', '2026-12-09') }).offer.find(r => r.phone.endsWith('1'))!.action, 'send');
assert.equal(run({ sales, settings: agreed, seen: seen('payment_reminder:x', '2026-12-22') }).offer.find(r => r.phone.endsWith('1'))!.action, 'send');
assert.equal(run({ sales, settings: agreed, seen: seen('bill:x', today) }).offer.find(r => r.phone.endsWith('1'))!.action, 'wait');
assert.equal(outreachSentToday(new Map([['offer:a', { at: `${today}T10:00:00`, phone: '1' }], ['bill:a', { at: `${today}T10:00:00`, phone: '1' }]]), today), 1);

assert.ok(outreachMissing('offer', readOutreach({}), today) && outreachMissing('offer', readOutreach({ offer: 'x', validUntil: '2026-12-01' }), today));
assert.ok(outreachMissing('review', readOutreach({ reviewLink: 'javascript:alert(1)' }), today));
assert.equal(outreachMissing('review', readOutreach({ reviewLink: 'https://g.page/r/abc/review' }), today), '');
// An ended offer is not mentioned in follow-ups.
assert.equal(outreachVars('winback', { name: 'A', interest: '' }, readOutreach({ offer: '10% off', validUntil: '2026-12-01' }), 'S', 'salon', today).offer, '');

const merged = mergeOutreach({ agreed: { a: { yes: false, at: '2' } }, offer: 'new', updatedAt: '2' }, { agreed: { a: { yes: true, at: '1' }, b: { yes: true, at: '1' } }, offer: 'old', updatedAt: '1' });
assert.deepEqual([merged.agreed.a.yes, merged.agreed.b.yes, merged.offer], [false, true, 'new']);
for (const words of Object.values(SECTORS)) assert.equal(/\d|%|free|discount/i.test(words.offer + words.review + words.winback + words.enquiry), false);
console.log('whatsapp-customers checks passed');
