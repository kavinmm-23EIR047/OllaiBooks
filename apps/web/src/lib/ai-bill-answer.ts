import { calendarDate, formatInr, isFinancialSale, offsetCalendarDate, saleBalance, type BillingSaleLike } from './ai-billing-context';
import { displayName } from './display-name';

type BillSale = BillingSaleLike & { number?: unknown; customer?: unknown; items?: Array<Parameters<typeof displayName>[0]> };

const MAX_ROWS = 20;
const cell = (value: unknown) => String(value ?? '').replace(/[|\s]+/g, ' ').trim();
const plain = (value: unknown) => String(value ?? '').toLowerCase().replace(/[\s!-/:-@[-`{-~₹’‘“”–—]+/g, ' ').trim();
/** ₹8,000 for whole rupees, so a table fits on a phone. */
const rupees = (value: unknown) => formatInr(value).replace(/\.00$/, '');
const day = (value: unknown) => {
  const date = calendarDate(value);
  return date ? new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-';
};

/** The project or product names on a bill, short enough for one table cell. */
export function billItems(sale: BillSale): string {
  const names = Array.from(new Set((sale.items || []).map(item => cell(displayName(item))).filter(Boolean)));
  return names.length ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2} more` : ''}` : '-';
}

export function billStatus(sale: BillSale): 'Paid' | 'Part paid' | 'Unpaid' {
  if (saleBalance(sale) <= 0) return 'Paid';
  return Number(sale.paid) > 0 ? 'Part paid' : 'Unpaid';
}

/**
 * Answers "Prem unpaid bills" or "show unpaid bills" from the saved bills themselves, as a table.
 * Returns null for any other question, which then goes to the AI.
 */
export function billsAnswer(question: string, sales: BillSale[]): string | null {
  const asked = ` ${plain(question)} `;
  const wantsDue = /\b(unpaid|due|dues|pending|balance|balances|outstanding|owe|owes|not paid)\b/.test(asked);
  if (!wantsDue && !/\b(bill|bills|invoice|invoices)\b/.test(asked)) return null;
  // Dates, comparisons, supplier bills and writing tasks need more than a list of bills.
  if (/\d|\b(today|yesterday|week|month|year|last|latest|highest|average|why|write|draft|send|message|remind|reminder|purchase|purchases|supplier|supplier s|vendor|stock|create|make|how to)\b/.test(asked)) return null;

  const live = sales.filter(isFinancialSale);
  const names = Array.from(new Set(live.map(sale => plain(sale.customer)))).filter(name => name.length >= 3 && asked.includes(` ${name} `));
  // "Prem Kumar" also contains "Prem": keep the longest name only.
  const matched = names.filter(name => !names.some(other => other !== name && ` ${other} `.includes(` ${name} `)));
  if (matched.length > 1) return null;
  const customer = matched[0];
  // Without a known customer, only a plain request for all unpaid bills is answered here.
  if (!customer && !/^ (please |show |list |give |me |all |the |my |what |which |are |is |unpaid |pending |due |outstanding |bills? |invoices? |customers? )+$/.test(asked)) return null;
  if (!customer && !wantsDue) return null;

  const theirs = live.filter(sale => !customer || plain(sale.customer) === customer);
  const unpaid = theirs.filter(sale => saleBalance(sale) > 0);
  const rows = (wantsDue ? unpaid : theirs).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const due = unpaid.reduce((sum, sale) => sum + saleBalance(sale), 0);
  const who = customer ? cell(theirs[0]?.customer) : '';
  const count = `${unpaid.length} unpaid bill${unpaid.length === 1 ? '' : 's'}`;
  if (!unpaid.length && wantsDue) return who ? `${who} has no unpaid bills.` : 'There are no unpaid bills.';

  const head = ['Bill', ...(customer ? [] : ['Customer']), 'Project / product', 'Total', 'Balance', 'Status', 'Date'];
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [
    wantsDue ? `${who ? `${who} has` : 'You have'} ${count}.` : `${who} has ${theirs.length} bill${theirs.length === 1 ? '' : 's'}, ${unpaid.length} unpaid.`,
    '',
    line(head),
    line(head.map(() => '---')),
    ...rows.slice(0, MAX_ROWS).map(sale => line([
      cell(sale.number), ...(customer ? [] : [cell(sale.customer) || 'Walk-in']), billItems(sale), rupees(sale.total), rupees(saleBalance(sale)), billStatus(sale), day(sale.date),
    ])),
    '',
    ...(rows.length > MAX_ROWS ? [`Showing the newest ${MAX_ROWS} of ${rows.length} bills.`] : []),
    `Total due: ${rupees(due)}`,
  ].join('\n');
}

export interface TopCustomer { name: string; bills: number; paid: number; billed: number; items: string }
const isNamed = (value: unknown) => { const name = plain(value); return Boolean(name) && !/^(walk in|walkin|customer|cash|website customer|guest)( customer)?$/.test(name); };

/** Named customers who paid the most, for bills whose YYYY-MM-DD date passes `inPeriod`. */
export function topCustomers(sales: BillSale[], inPeriod: (date: string) => boolean = () => true, limit = 5): TopCustomer[] {
  const groups = new Map<string, { name: string; sales: BillSale[] }>();
  for (const sale of sales) {
    if (!isFinancialSale(sale) || !isNamed(sale.customer) || !inPeriod(calendarDate(sale.date))) continue;
    const key = plain(sale.customer);
    const group = groups.get(key) || { name: cell(sale.customer), sales: [] };
    group.sales.push(sale);
    groups.set(key, group);
  }
  const sum = (list: BillSale[], field: 'paid' | 'total') => Math.round(list.reduce((n, sale) => n + (Number(sale[field]) || 0), 0) * 100) / 100;
  return Array.from(groups.values())
    .map(group => ({ name: group.name, bills: group.sales.length, paid: sum(group.sales, 'paid'), billed: sum(group.sales, 'total'), items: billItems({ items: group.sales.flatMap(sale => sale.items || []) }) }))
    .sort((a, b) => b.paid - a.paid || b.billed - a.billed)
    .slice(0, limit);
}

/** Answers "yesterday high paying customer" or "top 5 customers this month" from the saved bills. */
export function topCustomersAnswer(question: string, sales: BillSale[], now = new Date()): string | null {
  const asked = ` ${plain(question)} `;
  if (!/\b(customers?|clients?|buyers?|who)\b/.test(asked) || !/\b(top|best|high|higher|highest|biggest|largest|most|maximum|max)\b/.test(asked)) return null;
  if (/\b(unpaid|due|dues|pending|balance|outstanding|owes?|products?|items?|suppliers?|vendors?|purchases?|orders?|write|draft|send|message|why|how|visits?|often|frequent|not)\b/.test(asked)) return null;
  const limit = Number((asked.match(/\b(?:top|best|highest) (\d{1,2})\b/) || [])[1]) || 5;
  // Any other number, date or period is left to the AI.
  if (/\d/.test(asked.replace(/\b(?:top|best|highest) \d{1,2}\b/, '')) || /\b(weeks?|years?|quarter|days?|jan\w*|feb\w*|march|april|may|june|july|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\b/.test(asked)) return null;

  const today = calendarDate(now.toISOString());
  const yesterday = offsetCalendarDate(today, -1);
  const lastMonth = offsetCalendarDate(`${today.slice(0, 7)}-01`, -1).slice(0, 7);
  const [label, inPeriod]: [string, (date: string) => boolean] = /\b(yesterday|yesterdays)\b/.test(asked) ? [`yesterday (${day(yesterday)})`, date => date === yesterday]
    : /\b(today|todays)\b/.test(asked) ? [`today (${day(today)})`, date => date === today]
      : /\b(last|previous) month\b/.test(asked) ? ['last month', date => date.slice(0, 7) === lastMonth]
        : /\bmonth\b/.test(asked) ? ['this month', date => date.slice(0, 7) === today.slice(0, 7)]
          : ['in all saved bills', () => true];
  const top = topCustomers(sales, inPeriod, Math.min(MAX_ROWS, Math.max(1, limit)));
  const unnamed = sales.filter(sale => isFinancialSale(sale) && !isNamed(sale.customer) && inPeriod(calendarDate(sale.date)));
  const note = unnamed.length ? `${unnamed.length} walk-in bill${unnamed.length === 1 ? ' has' : 's have'} no customer name, so ${unnamed.length === 1 ? 'it is' : 'they are'} not listed.` : '';
  if (!top.length) return [unnamed.length ? `No bill ${label} has a customer name.` : `There are no bills ${label}.`, note].filter(Boolean).join('\n');
  return [
    `${top[0].name} paid the most ${label}: ${rupees(top[0].paid)}.`, '',
    '| Customer | Project / product | Bills | Paid | Billed |', '| --- | --- | --- | --- | --- |',
    ...top.map(row => `| ${row.name} | ${row.items} | ${row.bills} | ${rupees(row.paid)} | ${rupees(row.billed)} |`),
    ...(note ? ['', note] : []),
  ].join('\n');
}

/** Every question that can be answered exactly from the saved bills; null sends it to the AI. */
export const savedBillsAnswer = (question: string, sales: BillSale[]) => topCustomersAnswer(question, sales) ?? billsAnswer(question, sales);
