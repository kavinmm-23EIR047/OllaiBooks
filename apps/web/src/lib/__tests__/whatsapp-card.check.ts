// Run: sucrase-node apps/web/src/lib/__tests__/whatsapp-card.check.ts
import assert from 'node:assert/strict';
import { cardText, formatWhatsApp, inkOn } from '../whatsapp-card';

assert.deepEqual(cardText('payment_reminder', { amount: '₹500', bill_no: 'INV/1', due_date: '', upi: '' }).rows, [['Bill no.', 'INV/1']]);
assert.equal(cardText('payment_reminder', { amount: '₹500', upi: 'a@upi' }).footer, 'Pay by UPI: a@upi');
assert.deepEqual(cardText('bill', { total: '₹5', balance: '' }).rows, [['Status', 'Paid in full']]);
assert.deepEqual(cardText('bill', { total: '₹5', balance: '₹2' }).rows, [['Balance', '₹2']]);
assert.deepEqual([inkOn('#0066ff'), inkOn('#ffd400'), inkOn('bad')], ['#ffffff', '#0f172a', '#ffffff']);
assert.deepEqual(formatWhatsApp('Bill: *INV/1* due'), [{ text: 'Bill: ' }, { text: 'INV/1', style: 'bold' }, { text: ' due' }]);
assert.deepEqual(formatWhatsApp('_Reply STOP._'), [{ text: 'Reply STOP.', style: 'italic' }]);
assert.deepEqual(formatWhatsApp('my_shop_name 2 * 3'), [{ text: 'my_shop_name 2 * 3' }]);
console.log('whatsapp-card checks passed');
