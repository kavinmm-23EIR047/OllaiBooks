// Run: sucrase-node apps/web/src/lib/__tests__/software-business.check.ts
import assert from 'node:assert/strict';
import { calendarDate } from '../ai-billing-context';
import { dayLabel, localDate } from '../software-business';
import {
  addMonths, billedPeriods, buildClientAccounts, buildWorkSplit, instalmentProblem, instalmentStatus,
  mergeLatest, nextPeriod, receiptProblem, receiptsOf, streamOfOrderType, withReceipts,
  type LedgerSale, type ServiceContract,
} from '../software-business';

const sale = (over: Partial<LedgerSale>): LedgerSale => ({
  id: 's1', number: 'INV/1', date: '2026-12-01T06:00:00.000Z', customer: 'Acme', phone: '9876543210',
  total: 100000, paid: 0, method: 'Unpaid (Book)', orderType: 'Project invoice', ...over,
});
const total = (list: Array<{ amount: number }>) => list.reduce((n, r) => n + r.amount, 0);

// Kind of work, including the order types live shops already use.
assert.equal(streamOfOrderType('Project invoice'), 'service');
assert.equal(streamOfOrderType('Product sale'), 'product');
assert.equal(streamOfOrderType('Subscription renewal'), 'subscription');
assert.equal(streamOfOrderType('Support / maintenance'), 'maintenance');
assert.equal(streamOfOrderType(undefined), 'service');

// Bills from before payment history still add up.
assert.deepEqual(receiptsOf(sale({})), []);
assert.equal(total(receiptsOf(sale({ paid: 400, method: 'UPI' }))), 400);
assert.equal(receiptsOf(sale({ paid: 300, method: 'Split', payments: [{ method: 'Cash', amount: 100 }, { method: 'UPI', amount: 200 }] })).length, 2);
// Stale split parts (balance collected later by an old version) must not under-report.
assert.equal(total(receiptsOf(sale({ paid: 500, method: 'Split + Cash', payments: [{ method: 'Cash', amount: 100 }, { method: 'UPI', amount: 200 }] }))), 500);

// Part payments keep their own dates and methods.
const first = { id: 'a', date: '2026-12-01', amount: 25000, method: 'UPI' };
const second = { id: 'b', date: '2026-12-20', amount: 30000, method: 'Bank transfer', reference: 'UTR1' };
const split = withReceipts(sale({ advanceAmount: 0 }), [second, first]);
assert.equal(split.paid, 55000);
assert.equal(split.balanceDue, 45000);
assert.equal(split.paymentDate, '2026-12-20');
assert.equal(split.method, 'UPI + Bank transfer');
assert.deepEqual(split.payments, [{ method: 'UPI', amount: 25000 }, { method: 'Bank transfer', amount: 30000 }]);
assert.deepEqual(split.receipts!.map(r => r.id), ['a', 'b']);
// An older app version raises `paid` but not the history: the difference is shown, not lost.
assert.equal(total(receiptsOf({ ...split, paid: 60000, method: 'UPI + Bank transfer + Cash' })), 60000);
const cleared = withReceipts(split, []);
assert.equal(cleared.paid, 0);
assert.equal(cleared.payments, undefined);
assert.equal(cleared.paymentDate, undefined);

assert.equal(receiptProblem(100000, [first, second], '2026-12-24'), null);
assert.ok(receiptProblem(50000, [first, second], '2026-12-24'), 'more than the total');
assert.ok(receiptProblem(100000, [{ ...first, date: '2027-01-01' }], '2026-12-24'), 'future date');
assert.ok(receiptProblem(100000, [{ ...first, amount: 0 }], '2026-12-24'), 'zero');

// Instalments: money settles the earliest first.
const plan = [
  { id: '1', label: 'Advance', amount: 40000, dueDate: '2026-12-01' },
  { id: '2', label: 'Beta', amount: 30000, dueDate: '2026-12-15' },
  { id: '3', label: 'Go live', amount: 30000, dueDate: '2027-01-15' },
];
assert.equal(instalmentProblem(100000, plan), null);
assert.ok(instalmentProblem(90000, plan));
const states = instalmentStatus({ ...split, instalments: plan }, '2026-12-24');
assert.deepEqual(states.map(s => [s.state, s.pending]), [['paid', 0], ['overdue', 15000], ['upcoming', 30000]]);

// Clients: phone identifies; same name with different phones stays apart; cancelled bills are ignored.
const accounts = buildClientAccounts([
  split,
  sale({ id: 's2', phone: '+91 98765 43210', customer: 'Acme Ltd', total: 500, paid: 500 }),
  sale({ id: 's3', phone: '', customer: 'acme', total: 100 }),
  sale({ id: 's4', phone: '9000000001', customer: 'Zen', total: 10 }),
  sale({ id: 's5', phone: '9000000002', customer: 'Zen', total: 20 }),
  sale({ id: 's6', total: 9999, status: 'void' }),
], '2026-12-24');
assert.equal(accounts.length, 3);
assert.deepEqual([accounts[0].billed, accounts[0].received, accounts[0].pending], [100600, 55500, 45100]);

// Split by work: received counts on the payment date, salary follows its invoice.
const report = buildWorkSplit([split, sale({ id: 'm', orderType: 'Support / maintenance', total: 1000, paid: 1000, date: '2026-11-05T06:00:00.000Z', method: 'UPI' })], [
  { id: 'p1', amount: 8000, paymentDate: '2026-12-10', saleId: 's1', workStream: 'product' },
  { id: 'p2', amount: 2000, paymentDate: '2026-12-10', workStream: 'maintenance' },
  { id: 'p3', amount: 500, paymentDate: '2026-12-10' },
  { id: 'p4', amount: 700, paymentDate: '2026-12-10', deletedAt: 'x' },
], '2026-12-10', '2026-12-31');
assert.equal(report.streams.service.billed, 0);
assert.equal(report.streams.service.received, 30000);
assert.equal(report.streams.service.pending, 45000);
assert.equal(report.streams.service.salary, 8000);
assert.equal(report.streams.maintenance.salary, 2000);
assert.equal(report.streams.maintenance.received, 0);
assert.equal(report.sharedSalary, 500);
assert.equal(report.totals.salary, 10500);

// Contracts: the next period follows the invoices, and month ends don't drift.
assert.equal(addMonths('2027-01-31', 1), '2027-02-28');
assert.equal(addMonths('2027-01-31', 2), '2027-03-31');
assert.equal(addMonths('2026-12-15', 1), '2027-01-15');
assert.equal(addMonths('2027-01-15', -1), '2026-12-15');
const contract: ServiceContract = {
  id: 'c', kind: 'maintenance', client: 'Acme', phone: '', title: 'AMC', amount: 1200, cycle: 'monthly',
  firstDueDate: '2027-01-31', billedBefore: 0, status: 'active', createdAt: '1', updatedAt: '1',
};
const bill = sale({ id: 'x', items: [{ contractId: 'c', quantity: 1 }] });
assert.deepEqual(nextPeriod(contract, 0), { from: '2027-01-31', to: '2027-02-27' });
assert.deepEqual(nextPeriod(contract, billedPeriods([bill]).get('c')!), { from: '2027-02-28', to: '2027-03-30' });
assert.equal(billedPeriods([{ ...bill, status: 'void' }]).get('c'), undefined);

// Merge: newest change wins, a deletion is not undone by an old copy, no-op keeps the array.
const mine = [{ id: 'a', createdAt: '2026-01-01', deletedAt: '2026-02-01' }, { id: 'b', createdAt: '2026-01-01' }];
assert.equal(mergeLatest(mine, [{ id: 'a', createdAt: '2026-01-01' }]), mine);
assert.equal(mergeLatest(mine, undefined), mine);
assert.equal(mergeLatest(mine, [{ id: 'b', createdAt: '2026-01-01', deletedAt: '2026-03-01' }]).find(r => r.id === 'b')!.deletedAt, '2026-03-01');

console.log('software-business checks passed');

// A bill made at 1 am India time belongs to that day, not to the UTC day before.
if (new Date().getTimezoneOffset() === -330) {
  assert.equal(localDate('2026-12-23T19:30:00.000Z'), '2026-12-24');
}
assert.equal(calendarDate('2026-12-23T19:30:00.000Z'), '2026-12-24');
assert.equal(calendarDate('2026-12-23T10:00:00.000Z'), '2026-12-23');
assert.equal(calendarDate('2026-12-24'), '2026-12-24');
assert.equal(dayLabel('2026-12-24'), '24 Dec 2026');
assert.equal(dayLabel(''), '—');
console.log('date checks passed');
