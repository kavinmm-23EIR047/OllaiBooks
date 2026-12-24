// Run: npx tsx src/lib/__tests__/ai-bill-answer.check.ts
import assert from 'node:assert/strict';
import { billItems, billsAnswer, billStatus, topCustomers, topCustomersAnswer } from '../ai-bill-answer';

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

// Customers who paid the most, by period.
const now = new Date('2026-12-25T06:00:00.000Z');
const on = (date: string, customer: string, paid: number, total = paid, over = {}) => ({ number: '1', customer, date: `${date}T06:00:00.000Z`, total, paid, items: [{ name: 'Cake' }], ...over });
const paid = [on('2026-12-24', 'Ravi', 900), on('2026-12-24', 'ravi', 300), on('2026-12-24', 'Meena', 1000, 5000), on('2026-12-24', 'Walk-in customer', 9000), on('2026-12-25', 'Asha', 50), on('2026-11-10', 'Old', 7000), on('2026-12-24', 'Void', 99999, 99999, { status: 'void' })];
const ask = (question: string) => topCustomersAnswer(question, paid, now);
const yesterday = ask('like yesterday high paying customer')!;
assert.match(yesterday, /^Ravi paid the most yesterday \(24 Dec 2026\): ₹1,200\./);
assert.match(yesterday, /\| Ravi \| Cake \| 2 \| ₹1,200 \| ₹1,200 \|\n\| Meena \| Cake \| 1 \| ₹1,000 \| ₹5,000 \|/);
assert.match(yesterday, /1 walk-in bill has no customer name/);
assert.match(ask('hello can you help high paying customer name')!, /^Old paid the most in all saved bills: ₹7,000/);
assert.match(ask("today's top customer")!, /^Asha/);
assert.match(ask('best customers last month')!, /^Old/);
assert.equal(ask('top 1 customers this month')!.split('\n').filter(line => /^\| (Ravi|Meena|Asha)/.test(line)).length, 1);
assert.match(topCustomersAnswer('top customer yesterday', [on('2026-12-24', 'Walk-in', 5)], now)!, /^No bill yesterday/);
for (const other of ['highest unpaid customer', 'top products', 'who bought most in march', 'top customers in 2025', 'which customer visits most']) assert.equal(ask(other), null, other);
assert.equal(topCustomers(paid)[0].name, 'Old');
console.log('ai-bill-answer checks passed');
