import * as React from 'react';
import type { AuditAction } from '@/lib/audit-trail';
import type { SopTemplate } from '@/lib/business-domains';
import type { BusinessBooks, DayMark, Expense, SopChecklist, StaffMember, StaffMonth } from '@/lib/business-books';
import { localDate } from '@/lib/software-business';
import { makeId, money } from './pos-shared';

type Fields<T> = Omit<T, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & { id?: string };

interface Input {
  books: BusinessBooks;
  setBooks: React.Dispatch<React.SetStateAction<BusinessBooks>>;
  recordAudit: (action: AuditAction, summary: string, extra?: { ref?: string; amount?: number }) => void;
  notify: (type: 'success' | 'warning' | 'error' | 'info', title: string, detail?: string) => void;
}

type SavedRecord = { id: string; createdAt: string; updatedAt?: string; deletedAt?: string };

/** Replaces the record with the same id, or adds it. */
const put = <T extends SavedRecord>(list: T[], record: T): T[] =>
  (list.some(item => item.id === record.id) ? list.map(item => (item.id === record.id ? record : item)) : [record, ...list]);

/** Changes to staff, attendance, expenses and SOP checklists. Deleted records are marked, so other devices drop them too. */
export function useBusinessBooks({ books, setBooks, recordAudit, notify }: Input) {
  const stamp = <T extends SavedRecord>(existing: T | undefined, input: Omit<T, 'id' | 'createdAt'> & { id?: string }): T => {
    const at = new Date().toISOString();
    return { ...existing, ...input, id: existing?.id || input.id || makeId(), createdAt: existing?.createdAt || at, updatedAt: at } as T;
  };
  const drop = (key: 'staff' | 'expenses' | 'sops', id: string) => {
    const at = new Date().toISOString();
    setBooks(current => ({ ...current, [key]: (current[key] as SavedRecord[]).map(item => (item.id === id ? { ...item, deletedAt: at, updatedAt: at } : item)) }));
  };

  const saveStaff = (input: Fields<StaffMember>) => {
    const record = stamp<StaffMember>(books.staff.find(item => item.id === input.id), input);
    setBooks(current => ({ ...current, staff: put(current.staff, record) }));
    recordAudit('staff.saved', `${record.name} · ${money(record.rate)} ${record.payType === 'daily' ? 'per day' : 'per month'}`, { ref: record.id, amount: record.rate });
    notify('success', input.id ? 'Employee updated' : 'Employee added', record.name);
  };

  const removeStaff = (id: string) => {
    const target = books.staff.find(item => item.id === id);
    if (!target) return;
    drop('staff', id);
    recordAudit('staff.deleted', `${target.name} removed`, { ref: id });
    notify('info', 'Employee removed', 'Their salary payments are kept.');
  };

  const changeMonth = (staffId: string, month: string, change: (record: StaffMonth) => Partial<StaffMonth>) => {
    const id = `${staffId}:${month}`;
    setBooks(current => {
      const existing = current.staffMonths.find(item => item.id === id);
      const base = existing || { id, staffId, month, days: {}, createdAt: new Date().toISOString() };
      return { ...current, staffMonths: put(current.staffMonths, stamp<StaffMonth>(existing, { ...base, ...change(base) })) };
    });
  };

  /** Marks one day for these employees; null clears the mark. */
  const markDay = (staffIds: string[], date: string, mark: DayMark | null) => {
    const day = date.slice(8, 10);
    for (const staffId of staffIds) {
      changeMonth(staffId, date.slice(0, 7), record => {
        const days = { ...record.days };
        if (mark) days[day] = mark; else delete days[day];
        return { days };
      });
    }
    // Today's marks are routine; changing an earlier day affects pay, so it goes to the audit trail.
    if (date < localDate(new Date())) {
      const names = staffIds.map(id => books.staff.find(item => item.id === id)?.name).filter(Boolean).join(', ');
      recordAudit('attendance.marked', `${names} · ${date} · ${mark || 'cleared'}`);
    }
  };

  const setMonthExtra = (staffId: string, month: string, extra: { bonus?: number; deduction?: number }) => {
    changeMonth(staffId, month, () => extra);
    const name = books.staff.find(item => item.id === staffId)?.name || '';
    recordAudit('staff.saved', `${name} · ${month} · ${Object.entries(extra).map(([key, value]) => `${key} ${money(value || 0)}`).join(', ')}`, { ref: staffId });
  };

  const saveExpense = (input: Fields<Expense>) => {
    const record = stamp<Expense>(books.expenses.find(item => item.id === input.id), input);
    setBooks(current => ({ ...current, expenses: put(current.expenses, record) }));
    recordAudit('expense.saved', `${record.category} ${money(record.amount)} on ${record.date}${record.note ? ` · ${record.note}` : ''}`, { ref: record.id, amount: record.amount });
    notify('success', 'Expense saved', `${record.category} · ${money(record.amount)}`);
  };

  const deleteExpense = (id: string) => {
    const target = books.expenses.find(item => item.id === id);
    if (!target) return;
    drop('expenses', id);
    recordAudit('expense.deleted', `${target.category} ${money(target.amount)} on ${target.date}`, { ref: id, amount: target.amount });
    notify('info', 'Expense deleted', `${target.category} · ${money(target.amount)}`);
  };

  const saveSop = (input: Fields<SopChecklist>) => {
    const record = stamp<SopChecklist>(books.sops.find(item => item.id === input.id), input);
    setBooks(current => ({ ...current, sops: put(current.sops, record) }));
    recordAudit('sop.saved', `${record.title} · ${record.frequency} · ${record.steps.length} steps`, { ref: record.id });
    notify('success', 'Checklist saved', record.title);
  };

  const addSopTemplates = (templates: SopTemplate[]) => {
    const at = Date.now();
    const records = templates.map((template, index): SopChecklist => ({ ...template, id: makeId(), createdAt: new Date(at + index).toISOString() }));
    setBooks(current => ({ ...current, sops: [...records, ...current.sops] }));
    recordAudit('sop.saved', `Added ${records.length} starter checklists`);
    notify('success', `${records.length} checklists added`, 'Edit or delete any of them to match your shop.');
  };

  const deleteSop = (id: string) => {
    const target = books.sops.find(item => item.id === id);
    if (!target) return;
    drop('sops', id);
    recordAudit('sop.deleted', target.title, { ref: id });
    notify('info', 'Checklist deleted', target.title);
  };

  const toggleSopStep = (sopId: string, period: string, step: string, doneBy: string) => {
    const id = `${sopId}:${period}`;
    setBooks(current => {
      const existing = current.sopRuns.find(run => run.id === id);
      const before = existing?.done || [];
      const done = before.includes(step) ? before.filter(item => item !== step) : [...before, step];
      return { ...current, sopRuns: put(current.sopRuns, stamp(existing, { id, sopId, period, done, ...(doneBy ? { doneBy } : {}) })) };
    });
  };

  return { saveStaff, removeStaff, markDay, setMonthExtra, saveExpense, deleteExpense, saveSop, addSopTemplates, deleteSop, toggleSopStep };
}

export type BookActions = ReturnType<typeof useBusinessBooks>;
