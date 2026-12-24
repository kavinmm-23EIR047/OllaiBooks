// Run: sucrase-node apps/web/src/lib/__tests__/whatsapp-messages.check.ts
import assert from 'node:assert/strict';
import type { LedgerSale, ServiceContract } from '../software-business';
import { billVars, dueReminders, earlierSends, previewTemplate, whatsAppNumber } from '../whatsapp-messages';

const sale = (over: Partial<LedgerSale>): LedgerSale => ({
  id: 's1', number: 'INV/1', date: '2026-12-01T06:00:00.000Z', customer: 'Acme', phone: '9876543210', total: 1000, paid: 0, method: 'Cash', ...over,
});
const contract: ServiceContract = {
  id: 'c1', kind: 'maintenance', client: 'Acme', phone: '9876543210', title: 'Website AMC', amount: 5000, cycle: 'yearly', firstDueDate: '2026-12-28', billedBefore: 0,
  status: 'active', createdAt: '2026-01-01', updatedAt: '2026-01-01',
};
const due = (sales: LedgerSale[], contracts: ServiceContract[] = [], gstExtra = false) => dueReminders({ sales, contracts, shopName: 'Shop', upiId: 'a@upi', gstExtra, today: '2026-12-24' });

assert.equal(whatsAppNumber('98765 43210'), '919876543210');
assert.equal(whatsAppNumber('+91-98765-43210'), '919876543210');
assert.equal(whatsAppNumber('12345'), '');
assert.equal(whatsAppNumber(undefined), '');

// Paid, cancelled, deleted and phone-less bills are never reminded.
assert.equal(due([sale({ paid: 1000 }), sale({ status: 'void' }), sale({ deletedAt: '2026-12-02' }), sale({ phone: '' })]).length, 0);
const [one] = due([sale({ paid: 400 })]);
assert.equal(one.amountText, '₹600');
assert.equal(one.overdue, true);

// Instalments: money received settles the earliest first; far ones wait.
const parts = due([sale({ paid: 300, instalments: [
  { id: 'a', label: 'Advance', amount: 300, dueDate: '2026-12-01' }, { id: 'b', label: 'Delivery', amount: 300, dueDate: '2026-12-26' }, { id: 'c', label: 'Final', amount: 400, dueDate: '2027-01-30' },
] })]);
assert.deepEqual(parts.map(p => [p.ref, p.amountText, p.overdue]), [['s1:b', '₹300', false]]);

// Renewals: within 7 days, with GST stated when it is added on top; once billed, the next one is a year away.
assert.equal(due([], [contract], true)[0].amountText, '₹5,000 + GST');
assert.equal(due([], [{ ...contract, status: 'paused' }]).length, 0);
assert.equal(due([sale({ paid: 1000, items: [{ contractId: 'c1', quantity: 1 }] })], [contract]).length, 0);

assert.equal(billVars(sale({ paid: 1000 }), 'Shop').balance, '');
assert.equal(billVars(sale({ customer: 'Walk-in customer' }), 'Shop').customer, 'Customer');
assert.equal(previewTemplate('Hi {{customer}}\nBalance: {{balance}}\n\nBye', { customer: 'Priya', balance: '' }), 'Hi Priya\n\nBye');
assert.equal(earlierSends([{ kind: 'bill', ref: 's1' } as any, { kind: 'bill', ref: 's2' } as any], 'bill', 's1').length, 1);
console.log('whatsapp-messages checks passed');
