/**
 * What the AI assistant can answer and do from the shop's own records, without the internet:
 * profit, expenses, salary, attendance, stock, checklists, and starting a bill.
 * Anything not understood here returns null and goes to the AI service.
 */
import { formatInr, offsetCalendarDate } from './ai-billing-context';
import { live, payRegister, sopStatus, type DayMark, type StaffMember } from './business-books';
import { expiryState, isLowStock, type InventoryItem } from './inventory';
import { auditFindings, profitReport, type ProfitInput } from './profit';

export interface AiProduct { id: string; name: string; price: number; isArchived?: boolean; stockUnit?: string; variants?: Array<{ name: string; price: number }>; choices?: unknown[] }
export interface AiFeatures { profit: boolean; salary: boolean; sop: boolean; inventory: boolean; billing: boolean }

const rupees = (value: number) => (value < 0 ? '−' : '') + formatInr(Math.abs(value)).replace(/\.00$/, '');
const plain = (value: unknown) => String(value ?? '').toLowerCase().replace(/₹/g, ' ').replace(/[\s!-$&-\-/:-@[-`{-~‘’“”–—]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
const cell = (value: unknown) => String(value ?? '').replace(/[|\s]+/g, ' ').trim();
const table = (head: string[], rows: string[][]) => [head, head.map(() => '---'), ...rows].map(row => `| ${row.join(' | ')} |`);
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const has = (text: string, phrase: string) => Boolean(phrase) && ` ${text} `.includes(` ${phrase} `);

/** Today, yesterday, this month or last month. Null when another period is asked for. */
function periodOf(asked: string, today: string): { label: string; from: string; to: string } | null {
  const monthStart = `${today.slice(0, 7)}-01`;
  const lastEnd = offsetCalendarDate(monthStart, -1);
  if (/\byesterday/.test(asked)) { const day = offsetCalendarDate(today, -1); return { label: 'yesterday', from: day, to: day }; }
  if (/\btoday/.test(asked)) return { label: 'today', from: today, to: today };
  if (/\b(last|previous) month\b/.test(asked)) return { label: 'last month', from: `${lastEnd.slice(0, 7)}-01`, to: lastEnd };
  if (/\d|\b(weeks?|years?|quarter|days|jan\w*|feb\w*|march|april|june|july|aug\w*|sept?\w*|oct\w*|nov\w*|dec\w*)\b/.test(asked)) return null;
  return { label: 'this month', from: monthStart, to: today };
}

export function businessAnswer(question: string, data: ProfitInput, today: string, features: AiFeatures): string | null {
  const asked = plain(question);
  if (/\b(write|draft|send|message|why|how to|suggest|improve|increase|reduce)\b/.test(asked)) return null;

  if (features.salary && /\b(absent|attendance|half day|on leave|present)\b/.test(asked)) {
    const day = /\byesterday\b/.test(asked) ? offsetCalendarDate(today, -1) : /\d|\b(month|week|year)\b/.test(asked) ? '' : today;
    if (!day) return null;
    const staff = live(data.books.staff).filter(item => (!item.joinedOn || item.joinedOn <= day) && (!item.leftOn || item.leftOn >= day));
    if (!staff.length) return 'No employees are added yet. Add them in Staff & Salary.';
    const marks = new Map(live(data.books.staffMonths).filter(item => item.month === day.slice(0, 7)).map(item => [item.staffId, item.days[day.slice(8, 10)]]));
    const list = (mark?: DayMark) => staff.filter(item => marks.get(item.id) === mark).map(item => cell(item.name)).join(', ');
    return [`Attendance ${day === today ? 'today' : 'yesterday'}`, '', ...([['Present', 'P'], ['Half day', 'H'], ['Absent', 'A'], ['Paid leave', 'L'], ['Not marked', undefined]] as Array<[string, DayMark | undefined]>).map(([label, mark]) => [label, list(mark)]).filter(row => row[1]).map(row => `${row[0]}: ${row[1]}`)].join('\n');
  }

  if (features.salary && /\b(salary|salaries|payroll|wages)\b/.test(asked)) {
    const period = periodOf(asked, today);
    if (!period || !/month/.test(period.label)) return null;
    const all = payRegister(data.books, period.from.slice(0, 7), data.salaryPayments);
    if (!all.length) return 'No employees are added yet. Add them in Staff & Salary to see what is due.';
    const named = all.filter(row => has(asked, plain(row.staff.name)));
    const rows = named.length ? named : all;
    return [`Salary ${period.label}`, '', ...table(['Employee', 'Earned', 'Paid', 'Balance'], rows.map(row => [cell(row.staff.name), rupees(row.earned), rupees(row.paid), rupees(row.balance)])), '', `Still to pay: ${rupees(rows.reduce((sum, row) => sum + Math.max(0, row.balance), 0))}`].join('\n');
  }

  if (features.profit && /\b(profit|loss|net income|earnings)\b/.test(asked) && !/\b(item|items|product|products|customer|bill)\b/.test(asked)) {
    const period = periodOf(asked, today);
    if (!period) return null;
    const report = profitReport(data, period.from, period.to);
    return [
      `${report.net < 0 ? 'Loss' : 'Profit'} ${period.label}: ${rupees(Math.abs(report.net))}`, '',
      `Sales without GST: ${rupees(report.sales)}`,
      `${report.basis === 'items' ? 'Cost of items sold' : 'Supplier purchases'}: ${rupees(report.goodsCost)}`,
      ...(report.wastage > 0 ? [`Wastage: ${rupees(report.wastage)}`] : []),
      `Expenses: ${rupees(report.expenses)}`,
      `Salaries paid: ${rupees(report.salaries)}`,
      ...(report.basis === 'items' && report.costKnown < 100 && report.bills ? ['', `Item cost is known for only ${report.costKnown}% of sales, so the real profit is lower.`] : []),
    ].join('\n');
  }

  if (features.profit && /\b(expense|expenses|spending)\b/.test(asked)) {
    const period = periodOf(asked, today);
    if (!period) return null;
    const report = profitReport(data, period.from, period.to);
    if (!report.expenses) return `No expenses are saved for ${period.label}.`;
    return [`Expenses ${period.label}: ${rupees(report.expenses)}`, '', ...table(['Expense', 'Amount'], report.expensesByCategory.map(item => [cell(item.category), rupees(item.amount)]))].join('\n');
  }

  if (features.inventory && /\b(expiry|expired|expiring|expires)\b/.test(asked)) {
    const rows = data.inventory.flatMap(item => (item.batches || []).filter(batch => expiryState(batch.expiry, today) !== 'ok').map(batch => ({ item, batch }))).sort((a, b) => a.batch.expiry!.localeCompare(b.batch.expiry!));
    if (!rows.length) return 'No stock with an expiry date is expired or expiring in the next 30 days.';
    return ['Expired or expiring within 30 days', '', ...table(['Item', 'Batch', 'Quantity', 'Expiry'], rows.slice(0, 20).map(({ item, batch }) => [cell(item.name), cell(batch.batchNo) || '-', `${batch.quantity} ${cell(item.unit)}`, `${batch.expiry!.split('-').reverse().join('-')}${expiryState(batch.expiry, today) === 'expired' ? ' (expired)' : ''}`]))].join('\n');
  }

  if (features.inventory && /\b(low|short|finished|reorder|out of) (?:on )?(?:stock|items?|materials?)\b|\bstock (?:is )?low\b/.test(asked)) {
    const rows = data.inventory.filter(isLowStock);
    if (!rows.length) return 'No stock item is below its low-stock level.';
    return [`${rows.length} stock item${rows.length === 1 ? ' is' : 's are'} low`, '', ...table(['Item', 'Left', 'Alert at'], rows.slice(0, 20).map(item => [cell(item.name), `${item.stock} ${cell(item.unit)}`, `${item.lowStockAt} ${cell(item.unit)}`]))].join('\n');
  }

  if (features.sop && /\b(sop|sops|checklist|checklists)\b/.test(asked)) {
    const rows = sopStatus(data.books, today);
    if (!rows.length) return 'No checklists are added yet. Open SOP Checklists to add the ready ones.';
    return [`${rows.filter(row => row.complete).length} of ${rows.length} checklists are finished`, '', ...table(['Checklist', 'When', 'Done'], rows.map(row => [cell(row.sop.title), row.sop.frequency, `${row.done} of ${row.sop.steps.length}`]))].join('\n');
  }

  if (features.profit && /\b(audit|mistakes?|anything wrong|suspicious|missing bills?)\b/.test(asked)) {
    const period = periodOf(asked, today);
    if (!period) return null;
    const found = auditFindings(data, period.from, period.to, today, rupees);
    if (!found.length) return `Nothing to check for ${period.label}. Bills, stock and salary look fine.`;
    return [`${found.length} thing${found.length === 1 ? '' : 's'} to check for ${period.label}`, '', ...found.map(item => `- ${item.title}. ${item.detail}`), '', 'Open Profit & Audit → Audit checks for the full list.'].join('\n');
  }
  return null;
}

export interface AiBillLine { productId: string; name: string; quantity: number; price: number; variant?: string }

export type AiAction =
  | { type: 'expense'; category: string; amount: number; date: string; method: string; note: string }
  | { type: 'salary'; staff: StaffMember; amount: number; advance: boolean; method: string; date: string }
  | { type: 'attendance'; staff: StaffMember[]; date: string; mark: DayMark }
  | { type: 'stock'; item: InventoryItem; direction: 'IN' | 'OUT'; quantity: number; waste: boolean }
  | { type: 'bill'; lines: AiBillLine[]; customer: string; phone: string };

/** `action` is missing when the request was understood but something must be corrected first. */
export interface AiCommand { reply: string; action?: AiAction }

const EXPENSE_WORDS: Array<[RegExp, string]> = [
  [/\b(rent)\b/, 'Rent'], [/\b(electric\w*|current bill|eb bill|power)\b/, 'Electricity'], [/\b(gas|petrol|diesel|fuel|cylinder)\b/, 'Gas & fuel'],
  [/\b(transport|auto|delivery|courier|travel|bus|taxi)\b/, 'Transport'], [/\b(pack\w*|boxes|covers|bags)\b/, 'Packaging'], [/\b(repair\w*|service|maintenance)\b/, 'Repairs'],
  [/\b(ads?|advert\w*|marketing|poster|banner)\b/, 'Marketing'], [/\b(phone|recharge|internet|wifi|software)\b/, 'Phone & software'], [/\b(tea|coffee|food|lunch|snacks|milk)\b/, 'Food & tea'],
];

const methodOf = (text: string, fallback: string) => (/\b(upi|gpay|phonepe|paytm)\b/.test(text) ? 'UPI' : /\b(bank|neft|imps)\b/.test(text) ? 'Bank transfer' : /\bcash\b/.test(text) ? 'Cash' : fallback);
const NUMBER = /\d+(?:\.\d+)?/;

/** Items whose name is in the text; the longest name wins, so "Dark chocolate" beats "Chocolate". */
function named<T extends { name: string }>(text: string, items: T[]): T[] {
  const found = items.filter(item => has(text, plain(item.name)));
  return found.filter(item => !found.some(other => other !== item && plain(other.name) !== plain(item.name) && has(plain(other.name), plain(item.name))));
}

/** Matches "1kg" and "1 kg", but not the "5kg" in "1.5kg". */
const optionPattern = (name: string) => new RegExp(`(^|\\s)${plain(name).split(' ').map(escape).join('\\s*').replace(/(\d)(?=[a-z])/g, '$1\\s*')}(?=\\s|$)`);

function parseBillLine(raw: string, products: AiProduct[]): AiBillLine | string {
  const text = plain(raw);
  let left = text;
  const live = products.filter(product => !product.isArchived);
  let product = named(text, live)[0];
  if (!product) {
    const words = text.replace(/\b\d+(?:\.\d+)?\s*(?:kgs?|g|gm|gms|ml|l|pcs?|nos|x)?\b/g, ' ').split(' ').filter(word => word.length > 2);
    const close = words.length ? live.filter(item => words.every(word => plain(item.name).split(' ').some(part => part === word || `${part}s` === word || part === `${word}s`))) : [];
    if (close.length > 1) return `“${raw.trim()}” matches more than one item: ${close.slice(0, 5).map(item => cell(item.name)).join(', ')}. Use the full name.`;
    product = close[0];
  }
  if (!product) return `“${raw.trim()}” is not in your products.`;
  left = has(left, plain(product.name)) ? left.replace(plain(product.name), ' ') : left;
  let price = product.price;
  let variant: string | undefined;
  if (product.variants?.length) {
    const option = [...product.variants].sort((x, y) => y.name.length - x.name.length).find(item => optionPattern(item.name).test(left));
    if (!option) return `Which ${cell(product.name)}? Say one of: ${product.variants.map(item => `${cell(item.name)} (${rupees(item.price)})`).join(', ')}.`;
    variant = option.name;
    price = option.price;
    left = left.replace(optionPattern(option.name), ' ');
  }
  const amount = left.match(/(\d+(?:\.\d+)?)\s*(kgs?|gms?|g|x|nos|pcs?|pieces?)?\b/);
  let quantity = amount ? Number(amount[1]) : 1;
  const soldByKg = product.stockUnit?.toLowerCase() === 'kg';
  if (amount && /^(g|gms?)$/.test(amount[2] || '')) {
    if (!soldByKg) return `${cell(product.name)} is not sold by weight. Say how many.`;
    quantity /= 1000;
  } else if (amount && /^kg/.test(amount[2] || '') && !soldByKg) return `${cell(product.name)} is not sold by weight. Say how many.`;
  if (!(quantity > 0) || quantity > 10000 || (!soldByKg && !Number.isInteger(quantity))) return `Check the quantity of ${cell(product.name)}.`;
  return { productId: product.id, name: variant ? `${product.name} (${variant})` : product.name, quantity, price, ...(variant ? { variant } : {}) };
}

/** Understands "add expense 500 for petrol", "Ravi absent today", "used 2 kg sugar", "bill 2 brownie for Prem 9876543210". */
export function businessCommand(input: string, data: ProfitInput, products: AiProduct[], today: string, features: AiFeatures): AiCommand | null {
  const text = plain(input.replace(/(\d),(?=\d{2,3}\b)/g, '$1'));
  if (!text || /\?\s*$/.test(input) || /^(what|how|who|which|why|when|where|show|list|is|are|did|does|do|was|were|tell|give me)\b/.test(text)) return null;
  const date = /\byesterday\b/.test(text) ? offsetCalendarDate(today, -1) : today;
  const when = date === today ? 'today' : 'yesterday';

  const bill = input.match(/^\s*(?:please\s+)?(?:(?:make|create|start|add|new)\s+(?:a\s+|new\s+)?)?(?:bill|invoice)\s*(?:for\s+)?[:-]?\s+(.+)$/i);
  if (features.billing && bill) {
    let body = bill[1].trim();
    const phone = body.match(/(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})\b/);
    if (phone) body = body.replace(phone[0], ' ').trim();
    const forWho = body.match(/^(.*)\s+(?:for|to)\s+([^\d,]+)$/i);
    const customer = forWho ? forWho[2].trim() : '';
    if (forWho) body = forWho[1];
    const parts = body.split(/\s*(?:,|&|\+|\band\b)\s*/i).filter(part => part.trim());
    const parsed = parts.map(part => parseBillLine(part, products));
    const lines = parsed.filter((line): line is AiBillLine => typeof line !== 'string');
    const problems = parsed.filter((line): line is string => typeof line === 'string');
    // Nothing recognised and no quantity: it is a question about bills, not a new bill.
    if (!lines.length && !NUMBER.test(body) && problems.every(problem => problem.includes('is not in your products'))) return null;
    if (problems.length) return { reply: problems.join('\n') };
    if (!lines.length) return null;
    const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    return {
      reply: [`Bill${customer ? ` for ${cell(customer)}` : ''}${phone ? ` · ${phone[1].replace(/\D/g, '')}` : ''}`, '', ...table(['Item', 'Qty', 'Price', 'Amount'], lines.map(line => [cell(line.name), String(line.quantity), rupees(line.price), rupees(line.price * line.quantity)])), '', `Items total: ${rupees(total)}`, 'Open this in New Bill? You can check GST and payment there before saving.'].join('\n'),
      action: { type: 'bill', lines, customer, phone: phone ? phone[1].replace(/\D/g, '') : '' },
    };
  }

  const amounts = text.match(/\d+(?:\.\d+)?/g) || [];
  const amount = Number(amounts[0]);
  const activeStaff = live(data.books.staff).filter(item => !item.leftOn || item.leftOn >= date);
  if (features.salary) {
    const staff = named(text, activeStaff);
    const mark: DayMark | null = /\bhalf day\b/.test(text) ? 'H' : /\babsent\b/.test(text) ? 'A' : /\b(paid leave|on leave)\b/.test(text) ? 'L' : /\bpresent\b/.test(text) ? 'P' : null;
    if (mark && !amounts.length && !/\b(not|wasn t|isn t)\b/.test(text)) {
      const chosen = staff.length ? staff : mark === 'P' && /\b(all|everyone)\b/.test(text) ? activeStaff : [];
      if (chosen.length) {
        const label = { P: 'present', H: 'half day', A: 'absent', L: 'on paid leave' }[mark];
        return { reply: `Mark ${chosen.map(item => cell(item.name)).join(', ')} ${label} ${when}?`, action: { type: 'attendance', staff: chosen, date, mark } };
      }
    }
    if (amounts.length === 1 && staff.length === 1 && /\b(paid|pay|gave|give|given|salary|advance|wages?)\b/.test(text) && amount > 0) {
      const advance = /\badvance\b/.test(text);
      const method = methodOf(text, 'Cash');
      return { reply: `Save ${advance ? 'salary advance' : 'salary payment'} of ${rupees(amount)} to ${cell(staff[0].name)}, ${method}, ${when}?`, action: { type: 'salary', staff: staff[0], amount, advance, method, date } };
    }
    if (amounts.length && /\b(salary|wages|advance)\b/.test(text) && /\b(paid|pay|gave|give|record|save)\b/.test(text) && !staff.length) {
      return { reply: 'I could not find that employee. Add them in Staff & Salary first, or use the exact name.' };
    }
  }

  if (features.profit && amounts.length === 1 && amount > 0 && (/\bexpenses?\b/.test(text) || /^(i )?(spent|spend)\b/.test(text))) {
    const category = EXPENSE_WORDS.find(([pattern]) => pattern.test(text))?.[1] || 'Other';
    const method = methodOf(text, 'Cash');
    const note = text.replace(amounts[0], ' ').replace(/\b(please|add|save|record|new|an?|the|expenses?|i|spent|spend|rs|inr|rupees?|for|on|of|today|yesterday|cash|upi|gpay|bank|by|in|as)\b/g, ' ').replace(/\s+/g, ' ').trim();
    return { reply: `Save expense of ${rupees(amount)}: ${category}${note ? ` (${note})` : ''}, ${method}, ${when}?`, action: { type: 'expense', category, amount, date, method, note } };
  }

  if (features.inventory && amounts.length === 1 && amount > 0) {
    const waste = /\b(waste|wasted|wastage|spoiled|expired|thrown|broken|damaged)\b/.test(text);
    const out = waste || /\b(used|use)\b/.test(text);
    if (out || (/\b(add|added|received|bought)\b/.test(text) && /\bstock\b/.test(text))) {
      const items = named(text, data.inventory);
      if (items.length !== 1) return items.length ? { reply: `Which item: ${items.map(item => cell(item.name)).join(' or ')}?` } : null;
      const item = items[0];
      const unit = (text.replace(plain(item.name), ' ').match(/\d+(?:\.\d+)?\s*(kgs?|gms?|g|ltrs?|litres?|l|ml)\b/) || [])[1] || '';
      const scale = (value: string): [string, number] | null => (/^k/.test(value) ? ['g', 1000] : /^g/.test(value) ? ['g', 1] : /^ml/.test(value) ? ['ml', 1] : /^l/.test(value) ? ['ml', 1000] : null);
      const said = scale(unit);
      const kept = scale(plain(item.unit));
      if (said && (!kept || kept[0] !== said[0])) return { reply: `${cell(item.name)} is counted in ${cell(item.unit)}. Say the quantity in ${cell(item.unit)}.` };
      const quantity = said && kept ? Math.round((amount * said[1] / kept[1]) * 1000) / 1000 : amount;
      if (!(quantity > 0)) return { reply: `Check the quantity of ${cell(item.name)}.` };
      if (out && quantity > item.stock) return { reply: `Only ${item.stock} ${cell(item.unit)} of ${cell(item.name)} is in stock.` };
      return { reply: `${waste ? 'Record wastage of' : out ? 'Record use of' : 'Add'} ${quantity} ${cell(item.unit)} ${cell(item.name)}${out ? '' : ' to stock'}?`, action: { type: 'stock', item, direction: out ? 'OUT' : 'IN', quantity, waste } };
    }
  }
  return null;
}
