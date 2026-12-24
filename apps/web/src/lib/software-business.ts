/**
 * Money rules for software / IT service companies: what kind of work an invoice
 * is for, each part payment a client made, planned instalments, subscriptions
 * and maintenance contracts, and staff salary against that work.
 *
 * Pure functions only. Bills saved by older app versions have none of the new
 * fields, so everything here also works from just `paid`, `method` and `date`.
 */

export type WorkStream = 'service' | 'product' | 'subscription' | 'maintenance';

export const WORK_STREAMS: ReadonlyArray<{ id: WorkStream; label: string }> = [
  { id: 'service', label: 'Projects & services' },
  { id: 'product', label: 'Own product sales' },
  { id: 'subscription', label: 'Subscriptions' },
  { id: 'maintenance', label: 'Maintenance & support' },
];

export const streamLabel = (stream: WorkStream) => WORK_STREAMS.find(s => s.id === stream)!.label;

export const CLIENT_PAYMENT_METHODS = ['UPI', 'Bank transfer', 'Cash', 'Card', 'Cheque'] as const;

/** One payment received from a client against one invoice. */
export interface PaymentReceipt {
  id: string;
  /** Calendar date the money was received (YYYY-MM-DD). */
  date: string;
  amount: number;
  method: string;
  /** UTR, cheque number or similar. */
  reference?: string;
  note?: string;
  /** Who entered it in the app, and when. */
  recordedBy?: string;
  recordedAt?: string;
}

/** A planned part of the invoice total, e.g. "On delivery ₹30,000 by 15 Jan". */
export interface Instalment {
  id: string;
  label: string;
  amount: number;
  dueDate: string;
}

export interface LedgerSale {
  id: string;
  number: string;
  date: string;
  customer: string;
  phone: string;
  total: number;
  paid: number;
  method: string;
  paymentDate?: string;
  advanceAmount?: number;
  balanceDue?: number;
  payments?: Array<{ method: string; amount: number }>;
  receipts?: PaymentReceipt[];
  instalments?: Instalment[];
  workStream?: WorkStream;
  orderType?: string;
  status?: 'void';
  deletedAt?: string;
  items?: Array<{ contractId?: string; quantity: number }>;
}

export type BillingCycle = 'monthly' | 'quarterly' | 'half-yearly' | 'yearly';

export const BILLING_CYCLES: ReadonlyArray<{ id: BillingCycle; label: string; months: number }> = [
  { id: 'monthly', label: 'Monthly', months: 1 },
  { id: 'quarterly', label: 'Every 3 months', months: 3 },
  { id: 'half-yearly', label: 'Every 6 months', months: 6 },
  { id: 'yearly', label: 'Yearly', months: 12 },
];

const cycleMonths = (cycle: BillingCycle) => BILLING_CYCLES.find(c => c.id === cycle)?.months ?? 1;

/** A subscription or maintenance (AMC) agreement that is invoiced every cycle. */
export interface ServiceContract {
  id: string;
  kind: 'subscription' | 'maintenance';
  client: string;
  phone: string;
  gstin?: string;
  title: string;
  /** Price per cycle, before GST unless the shop's prices include GST. */
  amount: number;
  cycle: BillingCycle;
  /** Start of the first period counted from `billedBefore`. */
  firstDueDate: string;
  /** Periods already invoiced when firstDueDate was last set. */
  billedBefore: number;
  status: 'active' | 'paused' | 'ended';
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface SalaryLike {
  id: string;
  amount: number;
  paymentDate: string;
  workStream?: WorkStream;
  saleId?: string;
  deletedAt?: string;
}

const round2 = (n: number) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
const sum = (values: number[]) => round2(values.reduce((total, value) => total + (Number(value) || 0), 0));

/** Local calendar date (YYYY-MM-DD) of a date or timestamp. */
export function localDate(value: string | Date): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "24 Dec 2026" for a calendar date (YYYY-MM-DD) or timestamp. */
export function dayLabel(value: string): string {
  const day = localDate(value);
  return day ? new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : value || '—';
}

export const isLiveSale = (sale: { status?: string; deletedAt?: string }) => sale.status !== 'void' && !sale.deletedAt;

export function streamOfOrderType(orderType: string | undefined): WorkStream {
  const type = (orderType || '').toLowerCase();
  if (/subscri|renewal/.test(type)) return 'subscription';
  if (/mainten|support|amc/.test(type)) return 'maintenance';
  if (/product|licen/.test(type)) return 'product';
  return 'service';
}

export const streamOfSale = (sale: { workStream?: WorkStream; orderType?: string }) => sale.workStream || streamOfOrderType(sale.orderType);

/* ---------------------------- Part payments ---------------------------- */

/**
 * Every payment on a bill. The amounts always add up to `sale.paid`: a bill from
 * before payment history gets one entry, and a payment collected later by an
 * older app version (which only raises `paid`) shows as an extra entry.
 */
export function receiptsOf(sale: LedgerSale): PaymentReceipt[] {
  const paid = round2(sale.paid);
  const date = sale.paymentDate || localDate(sale.date);
  const recorded = Array.isArray(sale.receipts) ? sale.receipts : [];
  if (!recorded.length) {
    if (paid <= 0) return [];
    const parts = sale.payments || [];
    if (parts.length && Math.abs(sum(parts.map(p => p.amount)) - paid) < 0.01) {
      return parts.map((part, index) => ({ id: `${sale.id}:part-${index}`, date, amount: round2(part.amount), method: part.method }));
    }
    return [{ id: `${sale.id}:paid`, date, amount: paid, method: sale.method || 'Other' }];
  }
  const missing = round2(paid - sum(recorded.map(r => r.amount)));
  if (Math.abs(missing) < 0.01) return recorded;
  return [...recorded, {
    id: `${sale.id}:other`, date, amount: missing,
    method: (sale.method || '').split(' + ').pop() || 'Other',
    note: 'Recorded without payment details',
  }];
}

export const balanceOf = (sale: Pick<LedgerSale, 'total' | 'paid'>) => round2(Math.max(0, sale.total - sale.paid));

/** The bill with this payment history; paid, balance, method and date all follow from it. */
export function withReceipts<T extends LedgerSale>(sale: T, receipts: PaymentReceipt[]): T {
  const sorted = [...receipts].sort((a, b) => a.date.localeCompare(b.date));
  const paid = sum(sorted.map(r => r.amount));
  const byMethod = new Map<string, number>();
  for (const r of sorted) byMethod.set(r.method, round2((byMethod.get(r.method) || 0) + r.amount));
  const balanceDue = round2(Math.max(0, sale.total - paid));
  const next: T = {
    ...sale,
    receipts: sorted,
    paid,
    balanceDue,
    method: byMethod.size ? Array.from(byMethod.keys()).join(' + ') : 'Unpaid (Book)',
    ...(sale.advanceAmount === undefined && balanceDue <= 0 ? {} : { advanceAmount: paid }),
  };
  delete next.payments;
  delete next.paymentDate;
  if (byMethod.size > 1) next.payments = Array.from(byMethod, ([method, amount]) => ({ method, amount }));
  if (sorted.length) next.paymentDate = sorted[sorted.length - 1].date;
  return next;
}

/** Why a payment history can't be saved, or null when it is fine. */
export function receiptProblem(total: number, receipts: PaymentReceipt[], today: string): string | null {
  for (const r of receipts) {
    if (!(Number(r.amount) > 0)) return 'Every payment needs an amount above zero.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return 'Every payment needs the date it was received.';
    if (r.date > today) return 'A payment can’t be dated in the future. Add it as an instalment instead.';
  }
  if (sum(receipts.map(r => r.amount)) - round2(total) > 0.009) return 'The payments add up to more than the invoice total.';
  return null;
}

export function instalmentProblem(total: number, instalments: Instalment[]): string | null {
  if (!instalments.length) return null;
  if (instalments.some(i => !i.label.trim() || !(Number(i.amount) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(i.dueDate))) {
    return 'Every instalment needs a name, an amount and a due date.';
  }
  return Math.abs(sum(instalments.map(i => i.amount)) - round2(total)) < 0.01 ? null : 'The instalments must add up to the invoice total.';
}

export interface InstalmentStatus extends Instalment {
  paid: number;
  pending: number;
  state: 'paid' | 'part-paid' | 'overdue' | 'upcoming';
}

/** Money received settles the earliest instalment first. */
export function instalmentStatus(sale: LedgerSale, today: string): InstalmentStatus[] {
  let left = round2(sale.paid);
  return [...(sale.instalments || [])].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map(item => {
    const paid = round2(Math.min(left, item.amount));
    left = round2(left - paid);
    const pending = round2(item.amount - paid);
    const state = pending <= 0 ? 'paid' : item.dueDate < today ? 'overdue' : paid > 0 ? 'part-paid' : 'upcoming';
    return { ...item, paid, pending, state };
  });
}

export const overdueAmount = (sale: LedgerSale, today: string) =>
  sum(instalmentStatus(sale, today).filter(i => i.state === 'overdue').map(i => i.pending));

/* ---------------------------- Client accounts ---------------------------- */

export interface ClientAccount<T extends LedgerSale = LedgerSale> {
  key: string;
  name: string;
  phone: string;
  sales: T[];
  billed: number;
  received: number;
  pending: number;
  overdue: number;
  lastPayment: string;
}

const nameKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');
const phoneKey = (phone: string) => {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : '';
};

/**
 * One account per client. The phone number identifies a client; a bill without
 * one joins the client of the same name only when that name is not shared.
 */
export function buildClientAccounts<T extends LedgerSale>(sales: T[], today: string): ClientAccount<T>[] {
  const live = sales.filter(isLiveSale);
  const nameOf = (sale: T) => (typeof sale.customer === 'string' && sale.customer.trim()) || 'Walk-in customer';
  const phonesByName = new Map<string, Set<string>>();
  for (const sale of live) {
    const phone = phoneKey(sale.phone);
    if (!phone) continue;
    const key = nameKey(nameOf(sale));
    phonesByName.set(key, (phonesByName.get(key) || new Set()).add(phone));
  }
  const accounts = new Map<string, ClientAccount<T>>();
  for (const sale of [...live].sort((a, b) => b.date.localeCompare(a.date))) {
    const name = nameOf(sale);
    const known = phonesByName.get(nameKey(name));
    const phone = phoneKey(sale.phone) || (known?.size === 1 && !/^walk-?in/i.test(name) ? Array.from(known)[0] : '');
    const key = phone ? `p:${phone}` : `n:${nameKey(name)}`;
    let account = accounts.get(key);
    if (!account) {
      account = { key, name, phone: sale.phone || phone, sales: [], billed: 0, received: 0, pending: 0, overdue: 0, lastPayment: '' };
      accounts.set(key, account);
    }
    account.sales.push(sale);
    account.billed = round2(account.billed + sale.total);
    account.received = round2(account.received + sale.paid);
    account.pending = round2(account.pending + balanceOf(sale));
    account.overdue = round2(account.overdue + overdueAmount(sale, today));
    for (const r of receiptsOf(sale)) if (r.date > account.lastPayment) account.lastPayment = r.date;
  }
  return Array.from(accounts.values()).sort((a, b) => b.pending - a.pending || b.billed - a.billed);
}

/* ---------------------------- Business split ---------------------------- */

export interface StreamSummary {
  billed: number;
  received: number;
  /** Still to be collected today, whatever the period. */
  pending: number;
  salary: number;
  invoices: number;
}

/**
 * Billed (by invoice date), received (by payment date) and salary paid (by
 * payment date) for each kind of work, between two dates, both included.
 * Salary with no work chosen is returned separately, not spread as a guess.
 */
export function buildWorkSplit(sales: LedgerSale[], salaries: SalaryLike[], from: string, to: string) {
  const inside = (date: string) => date >= from && date <= to;
  const blank = (): StreamSummary => ({ billed: 0, received: 0, pending: 0, salary: 0, invoices: 0 });
  const streams: Record<WorkStream, StreamSummary> = { service: blank(), product: blank(), subscription: blank(), maintenance: blank() };
  const saleById = new Map(sales.map(sale => [sale.id, sale]));
  for (const sale of sales) {
    if (!isLiveSale(sale)) continue;
    const row = streams[streamOfSale(sale)];
    if (inside(localDate(sale.date))) {
      row.billed = round2(row.billed + sale.total);
      row.invoices += 1;
    }
    for (const r of receiptsOf(sale)) if (inside(r.date)) row.received = round2(row.received + r.amount);
    row.pending = round2(row.pending + balanceOf(sale));
  }
  let sharedSalary = 0;
  for (const pay of salaries) {
    if (pay.deletedAt || !inside(pay.paymentDate)) continue;
    const linked = pay.saleId ? saleById.get(pay.saleId) : undefined;
    const stream = linked ? streamOfSale(linked) : pay.workStream;
    if (stream) streams[stream].salary = round2(streams[stream].salary + pay.amount);
    else sharedSalary = round2(sharedSalary + pay.amount);
  }
  const rows = Object.values(streams);
  return {
    streams,
    sharedSalary,
    totals: {
      billed: sum(rows.map(r => r.billed)),
      received: sum(rows.map(r => r.received)),
      pending: sum(rows.map(r => r.pending)),
      salary: round2(sum(rows.map(r => r.salary)) + sharedSalary),
      invoices: rows.reduce((n, r) => n + r.invoices, 0),
    },
  };
}

/* ---------------------------- Contracts ---------------------------- */

/** Adds months to a date, keeping month ends valid (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = index - y * 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}

function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Periods invoiced per contract, from the bills themselves: cancelling a bill makes its period due again. */
export function billedPeriods(sales: LedgerSale[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const sale of sales) {
    if (!isLiveSale(sale)) continue;
    for (const item of sale.items || []) {
      if (item.contractId) counts.set(item.contractId, (counts.get(item.contractId) || 0) + (Number(item.quantity) || 0));
    }
  }
  return counts;
}

/** The next period to invoice: its first and last day. */
export function nextPeriod(contract: ServiceContract, billed: number): { from: string; to: string } {
  const months = cycleMonths(contract.cycle);
  const done = billed - contract.billedBefore;
  return {
    from: addMonths(contract.firstDueDate, done * months),
    to: dayBefore(addMonths(contract.firstDueDate, (done + 1) * months)),
  };
}

export const monthlyValue = (contract: Pick<ServiceContract, 'amount' | 'cycle'>) => round2(contract.amount / cycleMonths(contract.cycle));

/* ---------------------------- Two-device merge ---------------------------- */

/** Joins two copies of a list by id; the most recently changed copy of a record wins, deletions included. */
export function mergeLatest<T extends { id: string; createdAt: string; updatedAt?: string; deletedAt?: string }>(current: T[], incoming: unknown): T[] {
  if (!Array.isArray(incoming) || !incoming.length) return current;
  const changedAt = (r: T) => [r.createdAt, r.updatedAt, r.deletedAt].filter(Boolean).sort().pop() || '';
  const byId = new Map(current.map(r => [r.id, r]));
  let changed = false;
  for (const record of incoming as T[]) {
    if (!record?.id) continue;
    const mine = byId.get(record.id);
    if (mine && changedAt(mine) >= changedAt(record)) continue;
    byId.set(record.id, record);
    changed = true;
  }
  return changed ? Array.from(byId.values()).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : current;
}
