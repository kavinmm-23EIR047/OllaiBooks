/** Shared, deterministic billing calculations used by the POS AI snapshot. */

export type BillingSaleLike = {
  date?: unknown;
  total?: unknown;
  paid?: unknown;
  balanceDue?: unknown;
  status?: unknown;
  deletedAt?: unknown;
};

export type DailyBillingTotal = {
  date: string;
  bills: number;
  billed: number;
  received: number;
  outstanding: number;
};

const round2 = (value: unknown) => Math.round((Number(value) || 0) * 100) / 100;

/** Returns YYYY-MM-DD without allowing locale-specific date formatting to leak in. */
export function calendarDate(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';

  // Timestamps are saved in UTC: move them to India time so a bill made before 5:30 am keeps its own day.
  if (/^\d{4}-\d{2}-\d{2}T.*Z$/.test(raw)) {
    const at = Date.parse(raw);
    if (!Number.isNaN(at)) return new Date(at + 330 * 60_000).toISOString().slice(0, 10);
  }

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const indian = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (indian) {
    return `${indian[3]}-${indian[2].padStart(2, '0')}-${indian[1].padStart(2, '0')}`;
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString().slice(0, 10);
}

export function isFinancialSale(sale: BillingSaleLike): boolean {
  return sale.status !== 'void' && !sale.deletedAt;
}

export function saleBalance(sale: BillingSaleLike): number {
  const total = round2(sale.total);
  const paid = round2(sale.paid);
  return round2(Math.max(0, Number(sale.balanceDue ?? total - paid) || 0));
}

export function buildDailyBillingTotals(sales: BillingSaleLike[]): DailyBillingTotal[] {
  const byDate = new Map<string, DailyBillingTotal>();
  for (const sale of sales) {
    if (!isFinancialSale(sale)) continue;
    const date = calendarDate(sale.date);
    if (!date) continue;
    const current = byDate.get(date) || { date, bills: 0, billed: 0, received: 0, outstanding: 0 };
    current.bills += 1;
    current.billed = round2(current.billed + round2(sale.total));
    current.received = round2(current.received + round2(sale.paid));
    current.outstanding = round2(current.outstanding + saleBalance(sale));
    byDate.set(date, current);
  }
  return Array.from(byDate.values()).sort((a, b) => b.date.localeCompare(a.date));
}

export function offsetCalendarDate(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return '';
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function formatInr(value: unknown): string {
  return `₹${round2(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
