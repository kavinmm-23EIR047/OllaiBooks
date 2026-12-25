/** Staff, attendance, expenses and SOP checklists. Plain calculations: no screen or storage code. */
import type { SopFrequency } from './business-domains';
import { mergeLatest } from './software-business';

interface Saved { id: string; createdAt: string; updatedAt?: string; deletedAt?: string }

export interface StaffMember extends Saved {
  name: string;
  role?: string;
  phone?: string;
  payType: 'monthly' | 'daily';
  /** Rupees for a month, or for one day. */
  rate: number;
  joinedOn?: string;
  leftOn?: string;
}

/** P present, H half day, A absent, L paid leave. */
export type DayMark = 'P' | 'H' | 'A' | 'L';

/** One employee's month. The id is `${staffId}:${month}`, so two devices update the same record. */
export interface StaffMonth extends Saved {
  staffId: string;
  month: string;
  days: Record<string, DayMark>;
  bonus?: number;
  deduction?: number;
}

export interface Expense extends Saved {
  date: string;
  category: string;
  amount: number;
  method: string;
  note?: string;
}

export interface SopChecklist extends Saved {
  title: string;
  area: string;
  frequency: SopFrequency;
  steps: string[];
}

/** One day, week or month of a checklist. The id is `${sopId}:${period}`. */
export interface SopRun extends Saved {
  sopId: string;
  period: string;
  done: string[];
  doneBy?: string;
}

export interface BusinessBooks {
  staff: StaffMember[];
  staffMonths: StaffMonth[];
  expenses: Expense[];
  sops: SopChecklist[];
  sopRuns: SopRun[];
}

export const EMPTY_BOOKS: BusinessBooks = { staff: [], staffMonths: [], expenses: [], sops: [], sopRuns: [] };
const KEYS = ['staff', 'staffMonths', 'expenses', 'sops', 'sopRuns'] as const;

export const booksCount = (books: unknown): number => {
  const source = (books || {}) as Partial<Record<keyof BusinessBooks, unknown>>;
  return KEYS.reduce((sum, key) => sum + (Array.isArray(source[key]) ? (source[key] as unknown[]).length : 0), 0);
};

/** Joins two copies, newest record wins. Returns `current` itself when nothing is new, so no save follows. */
export function mergeBooks(current: BusinessBooks, incoming: unknown): BusinessBooks {
  if (!booksCount(incoming)) return current;
  const source = incoming as Partial<BusinessBooks>;
  const next = {
    staff: mergeLatest(current.staff, source.staff),
    staffMonths: mergeLatest(current.staffMonths, source.staffMonths),
    expenses: mergeLatest(current.expenses, source.expenses),
    sops: mergeLatest(current.sops, source.sops),
    sopRuns: mergeLatest(current.sopRuns, source.sopRuns),
  };
  return KEYS.every(key => next[key] === current[key]) ? current : next;
}

export const live = <T extends { deletedAt?: string }>(list: T[]) => list.filter(item => !item.deletedAt);
const round2 = (value: number) => Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
export const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const daysInMonth = (month: string) => new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();

export interface StaffPayment {
  staffId?: string;
  employeeName: string;
  amount: number;
  paymentDate: string;
  salaryMonth?: string;
  kind?: 'salary' | 'advance';
  deletedAt?: string;
}

export interface MonthPay {
  staff: StaffMember;
  employedDays: number;
  present: number;
  half: number;
  absent: number;
  leave: number;
  earned: number;
  paid: number;
  advance: number;
  /** Below zero means more was paid than earned. */
  balance: number;
}

/**
 * Salary for one month. Monthly staff: only absent and half days are cut (unmarked days are paid).
 * Daily staff: only marked present, half and paid-leave days are paid.
 */
export function monthPay(staff: StaffMember, month: string, record: StaffMonth | undefined, payments: StaffPayment[]): MonthPay {
  const total = daysInMonth(month);
  const first = staff.joinedOn && staff.joinedOn > `${month}-01` ? (staff.joinedOn.slice(0, 7) === month ? Number(staff.joinedOn.slice(8, 10)) : total + 1) : 1;
  const last = staff.leftOn && staff.leftOn < `${month}-${String(total).padStart(2, '0')}` ? (staff.leftOn.slice(0, 7) === month ? Number(staff.leftOn.slice(8, 10)) : 0) : total;
  const employedDays = Math.max(0, last - first + 1);
  const count: Record<DayMark, number> = { P: 0, H: 0, A: 0, L: 0 };
  for (const [day, mark] of Object.entries(record?.days || {})) {
    if (Number(day) >= first && Number(day) <= last && mark in count) count[mark] += 1;
  }
  const base = staff.payType === 'daily'
    ? staff.rate * (count.P + count.L + count.H / 2)
    : (staff.rate / total) * Math.max(0, employedDays - count.A - count.H / 2);
  const earned = round2(Math.max(0, base + (record?.bonus || 0) - (record?.deduction || 0)));
  const mine = payments.filter(payment => !payment.deletedAt
    && (payment.staffId ? payment.staffId === staff.id : sameText(payment.employeeName, staff.name))
    && (payment.salaryMonth || payment.paymentDate.slice(0, 7)) === month);
  const paid = round2(mine.reduce((sum, payment) => sum + payment.amount, 0));
  const advance = round2(mine.filter(payment => payment.kind === 'advance').reduce((sum, payment) => sum + payment.amount, 0));
  return { staff, employedDays, present: count.P, half: count.H, absent: count.A, leave: count.L, earned, paid, advance, balance: round2(earned - paid) };
}

export function payRegister(books: BusinessBooks, month: string, payments: StaffPayment[]): MonthPay[] {
  const records = new Map(live(books.staffMonths).filter(item => item.month === month).map(item => [item.staffId, item]));
  return live(books.staff)
    .map(staff => monthPay(staff, month, records.get(staff.id), payments))
    .filter(row => row.employedDays > 0 || row.paid > 0)
    .sort((a, b) => a.staff.name.localeCompare(b.staff.name));
}

/** The day, week (its Monday) or month a checklist is due for. */
export function sopPeriod(frequency: SopFrequency, today: string): string {
  if (frequency === 'monthly') return today.slice(0, 7);
  if (frequency === 'daily') return today;
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return `${date.toISOString().slice(0, 10)}-week`;
}

export interface SopStatus { sop: SopChecklist; period: string; run?: SopRun; done: number; complete: boolean }

export function sopStatus(books: BusinessBooks, today: string): SopStatus[] {
  const runs = new Map(live(books.sopRuns).map(run => [run.id, run]));
  const order: SopFrequency[] = ['daily', 'weekly', 'monthly'];
  return live(books.sops).map(sop => {
    const period = sopPeriod(sop.frequency, today);
    const run = runs.get(`${sop.id}:${period}`);
    const done = sop.steps.filter(step => run?.done.includes(step)).length;
    return { sop, period, run, done, complete: sop.steps.length > 0 && done === sop.steps.length };
  }).sort((a, b) => order.indexOf(a.sop.frequency) - order.indexOf(b.sop.frequency) || a.sop.createdAt.localeCompare(b.sop.createdAt));
}
