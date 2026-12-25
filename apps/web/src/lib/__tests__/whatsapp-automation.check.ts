// Run: sucrase-node apps/web/src/lib/__tests__/whatsapp-automation.check.ts
import assert from 'node:assert/strict';
import { AUTO_OFF, checkAiDraft, mergeAuto, nextBill, planReminders, readAuto, rememberSend, seenSends, withinHours, type WhatsAppAuto } from '../whatsapp-automation';
import type { DueReminder } from '../whatsapp-messages';

const today = '2026-12-24';
const item = (ref: string, phone = '9876543210', over: Partial<DueReminder> = {}): DueReminder => ({
  kind: 'payment_reminder', ref, label: ref, customer: 'A', phone, dueDate: '2026-12-10', overdue: true, amountText: '₹1', vars: {}, ...over,
});
const auto = (over: Partial<WhatsAppAuto> = {}): WhatsAppAuto => ({ ...AUTO_OFF, reminders: true, everyDays: 2, maxReminders: 3, ...over });
const sent = (at: string, count = 1, phone = '919876543210') => ({ at: `${at}T12:00:00`, count, phone });
const plan = (due: DueReminder[], a: WhatsAppAuto) => planReminders(due, a, seenSends(a, []), today).map(d => [d.item.ref, d.action]);

assert.deepEqual(plan([item('a')], auto()), [['a', 'send']]);
// Every 2 days: yesterday waits, two days ago sends.
assert.deepEqual(plan([item('a')], auto({ history: { 'payment_reminder:a': sent('2026-12-23') } })), [['a', 'wait']]);
assert.deepEqual(plan([item('a')], auto({ history: { 'payment_reminder:a': sent('2026-12-22') } })), [['a', 'send']]);
assert.deepEqual(plan([item('a')], auto({ everyDays: 5, history: { 'payment_reminder:a': sent('2026-12-20') } })), [['a', 'wait']]);
assert.deepEqual(plan([item('a')], auto({ everyDays: 5, history: { 'payment_reminder:a': sent('2026-12-19') } })), [['a', 'send']]);
// Two bills, one customer: one message now, and the other bill has its turn next time.
assert.deepEqual(plan([item('a'), item('b')], auto()), [['a', 'send'], ['b', 'wait']]);
assert.deepEqual(plan([item('a'), item('b')], auto({ history: { 'payment_reminder:a': sent('2026-12-22') } })), [['b', 'send'], ['a', 'wait']]);
assert.deepEqual(plan([item('a'), item('b', '9000000001')], auto()), [['a', 'send'], ['b', 'send']]);
// Limits: maximum reached, STOP, billed today, bill sent today.
assert.deepEqual(plan([item('a')], auto({ history: { 'payment_reminder:a': sent('2026-12-01', 3) } })), [['a', 'stop']]);
assert.deepEqual(plan([item('a')], auto({ stopped: ['919876543210'] })), [['a', 'stop']]);
assert.deepEqual(plan([item('a', '9876543210', { billedOn: today })], auto()), [['a', 'wait']]);
assert.deepEqual(plan([item('a')], auto({ history: { 'bill:x': sent(today) } })), [['a', 'wait']]);

// This device's log and the shared history count as one, not twice.
const log = [{ id: '1', kind: 'payment_reminder', ref: 'a', label: '', customer: '', phone: '9876543210', at: '2026-12-23T10:00:00', status: 'sent' }] as any;
assert.equal(seenSends(auto({ history: { 'payment_reminder:a': sent('2026-12-20', 2) } }), log).get('payment_reminder:a')!.count, 2);

// Newest settings win across devices; sends are never forgotten.
const merged = mergeAuto(auto({ updatedAt: '2', reminders: false, history: { x: sent('2026-12-01') } }), auto({ updatedAt: '1', stopped: ['1'], history: { y: sent('2026-12-02') } }));
assert.deepEqual([merged.reminders, merged.stopped, Object.keys(merged.history).sort()], [false, ['1'], ['x', 'y']]);

// Old history goes, but not for a bill that is still unpaid: its limit must hold.
const kept = rememberSend(auto({ history: { old: sent('2026-01-01'), 'payment_reminder:due': sent('2026-01-01', 3) } }), { kind: 'bill', ref: 'n', phone: '9876543210', at: '2026-12-24T10:00:00.000Z', count: 1 }, new Set(['payment_reminder:due']));
assert.deepEqual(Object.keys(kept.history).sort(), ['bill:n', 'payment_reminder:due']);

// Bills: only new ones, once.
const now = new Date('2026-12-24T10:00:00.000Z');
const sale = (id: string, date: string, over = {}) => ({ id, number: id, date, customer: 'A', phone: '9876543210', total: 100, paid: 100, method: 'Cash', ...over });
const bills = auto({ bills: true, billsSince: '2026-12-24T08:00:00.000Z' });
const pick = (sales: any[], a = bills) => nextBill(sales, a, seenSends(a, []), now)?.id;
assert.equal(pick([sale('new', '2026-12-24T09:00:00.000Z')]), 'new');
assert.equal(pick([sale('before', '2026-12-24T07:00:00.000Z')]), undefined);
assert.equal(pick([sale('just-now', '2026-12-24T09:59:30.000Z')]), undefined);
assert.equal(pick([sale('void', '2026-12-24T09:00:00.000Z', { status: 'void' }), sale('nophone', '2026-12-24T09:00:00.000Z', { phone: '' })]), undefined);
assert.equal(pick([sale('new', '2026-12-24T09:00:00.000Z')], { ...bills, history: { 'bill:new': sent(today) } }), undefined);
assert.equal(pick([sale('new', '2026-12-24T09:00:00.000Z')], { ...bills, bills: false }), undefined);

assert.equal(withinHours(auto(), new Date(2026, 11, 24, 9, 59)), false);
assert.equal(withinHours(auto(), new Date(2026, 11, 24, 10, 0)), true);
assert.equal(withinHours(auto(), new Date(2026, 11, 24, 18, 0)), false);
assert.deepEqual([readAuto(null).reminders, readAuto({ everyDays: 0, reminders: 'yes' }).everyDays, readAuto({ reminders: 'yes' }).reminders], [false, 5, false]);

const words = ['customer', 'shop', 'bill_no', 'amount', 'due_date', 'upi'];
const draft = (text: string) => checkAiDraft('payment_reminder', text, words);
assert.ok('body' in draft('Hi {{customer}}, {{amount}} for {{bill_no}} is due.\nUPI: {{upi}}\n\nReply STOP to stop these messages.'));
assert.match((draft('{{amount}} for {{bill_no}}') as any).body, /Reply STOP/);
assert.match((draft('Pay ₹{{amount}} for {{bill_no}}') as any).body, /^Pay \{\{amount\}\} for/);
assert.ok('problem' in draft('Pay ₹500 {{amount}} for {{bill_no}}'));
assert.ok('problem' in draft('{{amount}} {{bill_no}} {{discount}}'));
assert.ok('problem' in draft('Please pay soon {{customer}}'));
assert.ok('problem' in draft('{{amount}} for {{bill_no}} to {{upi}}'));
console.log('whatsapp-automation checks passed');
