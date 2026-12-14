/**
 * Bill numbering by Indian financial year (1 April – 31 March).
 *
 * - The series restarts at 1 every 1 April (GST Rule 46: unique per FY).
 * - The format can be copied from another billing software's last bill, so
 *   numbering continues where it stopped ("BP/24-25/01532" → "BP/24-25/01533").
 *
 * Tokens: {FY} 25-26 · {FY/} 25/26 · {FY4} 2526 · {FYL} 2025-26 · {FYL/} 2025/26 · {N} running number
 */

export interface BillSeries {
  format: string;
  /** Minimum digits for {N}, zero-padded (1 = no padding). */
  pad: number;
  /** When true (default), restarts at 1 every 1 April (Indian FY). When false, continues sequentially across years. */
  resetOnApril1?: boolean;
  /** Continue an old series: in financial year `startFy` (or always if resetOnApril1 is false) the next number is `startNext`. */
  startFy?: number;
  startNext?: number;
}

export const DEFAULT_BILL_SERIES: BillSeries = { format: 'INV/{FY}/{N}', pad: 1, resetOnApril1: true };

/** Start year of the financial year containing `date` (local time): Dec 2026 → 2026, Feb 2027 → 2026. */
export function financialYearStart(date: Date): number {
  return date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
}

export function financialYearLabel(fy: number): string {
  return `${fy}-${String((fy + 1) % 100).padStart(2, '0')}`;
}

function applyYear(format: string, fy: number): string {
  const a = String(fy % 100).padStart(2, '0');
  const b = String((fy + 1) % 100).padStart(2, '0');
  return format
    .replace(/\{FYL\/\}/g, `${fy}/${b}`)
    .replace(/\{FYL\}/g, `${fy}-${b}`)
    .replace(/\{FY4\}/g, `${a}${b}`)
    .replace(/\{FY\/\}/g, `${a}/${b}`)
    .replace(/\{FY\}/g, `${a}-${b}`);
}

export function formatBillNumber(series: BillSeries, fy: number, n: number): string {
  return applyYear(series.format, fy).replace(/\{N\}/g, String(n).padStart(Math.max(1, series.pad || 1), '0'));
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The running number of a bill in this series and year, or null if it isn't one. */
export function billSequenceOf(series: BillSeries, fy: number, billNumber: string): number | null {
  const parts = applyYear(series.format, fy).split('{N}').map(escapeRe);
  const m = String(billNumber || '').trim().match(new RegExp(`^${parts.join('(\\d+)')}$`));
  return m ? Number(m[1]) : null;
}

/**
 * The next bill number for `date`. When `resetOnApril1` is true (default),
 * only bills dated in the same financial year count, so the series restarts at
 * 1 on 1 April. When `resetOnApril1` is false, numbering continues sequentially
 * across financial years without resetting on 1 April.
 */
export function nextBillNumber(series: BillSeries, existing: ReadonlyArray<{ number: string; date: string }>, date = new Date()): string {
  const fy = financialYearStart(date);
  const resetYearly = series.resetOnApril1 !== false;
  let max = 0;
  for (const bill of existing) {
    const billDate = new Date(bill.date);
    if (Number.isNaN(billDate.getTime())) continue;
    const billFy = financialYearStart(billDate);
    if (resetYearly && billFy !== fy) continue;
    const seq = billSequenceOf(series, billFy, bill.number) ?? (resetYearly ? null : billSequenceOf(series, fy, bill.number));
    if (seq !== null && seq > max) max = seq;
  }
  const floor = series.startNext
    ? (resetYearly ? (series.startFy === fy ? series.startNext : 1) : (!series.startFy || fy >= series.startFy ? series.startNext : 1))
    : 1;
  return formatBillNumber(series, fy, Math.max(max + 1, floor));
}

/**
 * Builds a series from the last bill printed by another software so the next
 * bill continues it. A financial year inside the number (2025-26, 2025/26,
 * 25-26, 25/26, 2526) becomes a year token, so it rolls over on 1 April; the
 * last digit group is the running number.
 */
export function seriesFromLastBill(
  lastBill: string,
  today = new Date(),
  options?: { resetOnApril1?: boolean },
): { series: BillSeries; next: string; fyFound: boolean } | { error: string } {
  const raw = String(lastBill || '').trim();
  const num = raw.match(/(\d+)(\D*)$/);
  if (!raw || !num || num.index === undefined) return { error: 'Enter the last bill number exactly as printed, e.g. BP/24-25/1532.' };
  const head = raw.slice(0, num.index);
  const seq = Number(num[1]);
  const pad = num[1].length > 1 && num[1].startsWith('0') ? num[1].length : 1;

  const yearPatterns: Array<{ re: RegExp; token: (sep: string) => string; long: boolean }> = [
    { re: /(20\d{2})([-/])(\d{2})(?!\d)/, token: (sep) => (sep === '/' ? '{FYL/}' : '{FYL}'), long: true },
    { re: /(?<!\d)(\d{2})([-/])(\d{2})(?!\d)/, token: (sep) => (sep === '/' ? '{FY/}' : '{FY}'), long: false },
    { re: /(?<!\d)(\d{2})()(\d{2})(?!\d)/, token: () => '{FY4}', long: false },
  ];
  let format = head;
  let fy: number | null = null;
  for (const p of yearPatterns) {
    const m = head.match(p.re);
    if (!m) continue;
    const startYear = p.long ? Number(m[1]) : 2000 + Number(m[1]);
    if ((startYear + 1) % 100 !== Number(m[3])) continue;
    format = head.replace(m[0], p.token(m[2]));
    fy = startYear;
    break;
  }
  const series: BillSeries = {
    format: `${format}{N}${num[2]}`,
    pad,
    resetOnApril1: options?.resetOnApril1 !== false,
    startFy: fy ?? financialYearStart(today),
    startNext: seq + 1,
  };
  return { series, next: nextBillNumber(series, [], today), fyFound: fy !== null };
}
