// Run: npx tsx src/lib/__tests__/ai-bill-answer.check.ts
import assert from 'node:assert/strict';
import { billItems, billsAnswer, billStatus } from '../ai-bill-answer';

const sale = (number: string, customer: string, name: string, total: number, paid: number, over = {}) => ({ number, customer, date: `2026-12-0${number}T06:00:00.000Z`, total, paid, items: [{ name }], ...over });
const sales = [
  sale('8', 'Prem', 'Cake shop website', 8000, 0), sale('7', 'Prem', 'Billing app', 7000, 2000), sale('2', 'Prem', 'Logo | design', 10000, 10000),
  sale('3', 'Prem', 'Cancelled work', 999, 0, { status: 'void' }), sale('4', 'Prem Kumar', 'CRM', 500, 0), sale('5', 'Iniya', 'Hosting', 100, 100),
];
const rows = (text: string | null) => (text || '').split('\n').filter(line => /^\| \d/.test(line));

const due = billsAnswer('Prem unpaid bills?', sales)!;
assert.match(due, /^Prem has 2 unpaid bills\./);
assert.deepEqual(rows(due), ['| 8 | Cake shop website | ₹8,000 | ₹8,000 | Unpaid | 08 Dec 2026 |', '| 7 | Billing app | ₹7,000 | ₹5,000 | Part paid | 07 Dec 2026 |']);
assert.match(due, /Total due: ₹13,000$/);
const all = billsAnswer('show bills of prem', sales)!;
assert.match(all, /^Prem has 3 bills, 2 unpaid\./);
assert.match(all, /\| 2 \| Logo design \| ₹10,000 \| ₹0 \| Paid \|/);
assert.match(billsAnswer('prem kumar pending', sales)!, /^Prem Kumar has 1 unpaid bill\./);
assert.equal(billsAnswer('unpaid bills of Iniya', sales), 'Iniya has no unpaid bills.');
assert.equal(rows(billsAnswer('Show all unpaid bills', sales)).length, 3);
assert.match(billsAnswer('unpaid bills', sales)!, /\| Bill \| Customer \| Project \/ product/);
// Everything else still goes to the AI.
for (const other of ['bill amount today', 'write a reminder for Prem unpaid bill', 'which product sells most', 'compare Prem and Iniya bills', 'unpaid bills of Ravi', 'purchase bills pending', 'how many bills in December 2026']) assert.equal(billsAnswer(other, sales), null, other);
assert.equal(billItems({ items: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] }), 'A, B +1 more');
assert.deepEqual([billItems({}), billStatus({ total: 5, paid: 5 })], ['-', 'Paid']);
console.log('ai-bill-answer checks passed');
