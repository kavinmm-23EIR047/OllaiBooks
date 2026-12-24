import { calendarDate, formatInr, isFinancialSale, saleBalance, type BillingSaleLike } from './ai-billing-context';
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
