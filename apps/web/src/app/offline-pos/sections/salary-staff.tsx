import { Pencil, Plus, Trash2 } from 'lucide-react';
import * as React from 'react';
import { live, monthPay, payRegister, sameText, type DayMark, type MonthPay } from '@/lib/business-books';
import { dayLabel, localDate } from '@/lib/software-business';
import { money, roundMoney } from '../pos-shared';
import type { Pos } from '../use-offline-pos';
import { ask } from '@/components/ui/ask';

const field = 'mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900';
const cell = 'px-3 py-2.5 text-right tabular-nums';
const MARKS: Array<{ id: DayMark; label: string; active: string }> = [
  { id: 'P', label: 'Present', active: 'border-emerald-600 bg-emerald-600 text-white' },
  { id: 'H', label: 'Half day', active: 'border-amber-600 bg-amber-600 text-white' },
  { id: 'A', label: 'Absent', active: 'border-rose-600 bg-rose-600 text-white' },
  { id: 'L', label: 'Paid leave', active: 'border-blue-600 bg-blue-600 text-white' },
];

function NoStaff({ onAddStaff }: { onAddStaff: () => void }) {
  return <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500"><b className="block text-slate-900">Add your employees first</b>Then attendance and salary are worked out for each month.<br /><button type="button" className="pos-primary-action mt-4" onClick={onAddStaff}><Plus size={14} /> Add employee</button></div>;
}

/** A money box that saves when the cashier leaves it, so typing does not save every digit. */
function ExtraInput({ label, value, onSave }: { label: string; value: number; onSave: (value: number) => void }) {
  const [text, setText] = React.useState(value ? String(value) : '');
  React.useEffect(() => { setText(value ? String(value) : ''); }, [value]);
  return <input aria-label={label} type="number" min="0" step="1" value={text} placeholder="0" onChange={event => setText(event.target.value)} onBlur={() => { const next = roundMoney(Math.max(0, Number(text) || 0)); if (next !== value) onSave(next); }} className="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 text-right text-xs text-slate-900" />;
}

/** What each employee earned in a month, what was paid, and what is left. */
export function PayRegisterView({ pos, onPay, onAddStaff }: { pos: Pos; onPay: (row: MonthPay, month: string) => void; onAddStaff: () => void }) {
  const { books, salaryPayments, bookActions } = pos;
  const thisMonth = localDate(new Date()).slice(0, 7);
  const [month, setMonth] = React.useState(thisMonth);
  const rows = React.useMemo(() => (month ? payRegister(books, month, salaryPayments) : []), [books, month, salaryPayments]);
  const extras = new Map(books.staffMonths.filter(item => item.month === month).map(item => [item.staffId, item]));
  if (!live(books.staff).length) return <NoStaff onAddStaff={onAddStaff} />;
  const sum = (key: 'earned' | 'paid' | 'balance') => roundMoney(rows.reduce((total, row) => total + row[key], 0));
  return (
    <div className="space-y-3">
      <label className="text-xs font-bold text-slate-700">Month <input type="month" value={month} max={thisMonth} onChange={event => setMonth(event.target.value)} className="ml-1 h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal text-slate-900" /></label>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="pos-card-table w-full min-w-[760px] text-sm">
          <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="px-3 py-2.5 text-left">Employee</th><th className="px-3 py-2.5 text-left">Attendance</th><th className={cell}>Bonus</th><th className={cell}>Deduction</th><th className={cell}>Salary</th><th className={cell}>Paid</th><th className={cell}>Balance</th><th className={cell}>Action</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(row => (
              <tr key={row.staff.id}>
                <td className="px-3 py-2.5"><b className="block text-slate-900">{row.staff.name}</b><span className="text-xs text-slate-500">{money(row.staff.rate)} {row.staff.payType === 'daily' ? 'a day' : 'a month'}</span></td>
                <td className="px-3 py-2.5 text-xs text-slate-600">{row.staff.payType === 'daily' ? `${row.present} present · ` : ''}{row.absent} absent · {row.half} half{row.leave ? ` · ${row.leave} leave` : ''}</td>
                <td className={cell}><ExtraInput label={`Bonus for ${row.staff.name}`} value={extras.get(row.staff.id)?.bonus || 0} onSave={bonus => bookActions.setMonthExtra(row.staff.id, month, { bonus })} /></td>
                <td className={cell}><ExtraInput label={`Deduction for ${row.staff.name}`} value={extras.get(row.staff.id)?.deduction || 0} onSave={deduction => bookActions.setMonthExtra(row.staff.id, month, { deduction })} /></td>
                <td className={cell}>{money(row.earned)}</td>
                <td className={cell}>{money(row.paid)}{row.advance > 0 && <span className="block text-xs text-slate-500">{money(row.advance)} advance</span>}</td>
                <td className={`${cell} font-bold ${row.balance > 0 ? 'text-amber-800' : row.balance < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{row.balance < 0 ? `${money(-row.balance)} extra paid` : row.balance === 0 ? 'Paid' : money(row.balance)}</td>
                <td className={cell}><button type="button" className="pos-secondary-action" onClick={() => onPay(row, month)}>Pay</button></td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="border-t border-slate-300 bg-slate-50 font-bold"><td className="px-3 py-2.5" colSpan={4}>Total</td><td className={cell}>{money(sum('earned'))}</td><td className={cell}>{money(sum('paid'))}</td><td className={cell}>{sum('balance') < 0 ? '−' : ''}{money(Math.abs(sum('balance')))}</td><td /></tr></tfoot>
        </table>
      </div>
      <p className="text-xs text-slate-500">Monthly staff get the full month’s salary, less absent days and half days. Daily staff are paid only for days marked present, half day or paid leave.</p>
    </div>
  );
}

export function AttendanceView({ pos, onAddStaff }: { pos: Pos; onAddStaff: () => void }) {
  const { books, bookActions } = pos;
  const today = localDate(new Date());
  const [date, setDate] = React.useState(today);
  const staff = live(books.staff).filter(item => (!item.joinedOn || item.joinedOn <= date) && (!item.leftOn || item.leftOn >= date)).sort((a, b) => a.name.localeCompare(b.name));
  if (!live(books.staff).length) return <NoStaff onAddStaff={onAddStaff} />;
  const months = new Map(books.staffMonths.filter(item => item.month === date.slice(0, 7)).map(item => [item.staffId, item]));
  const day = date.slice(8, 10);
  const unmarked = staff.filter(item => !months.get(item.id)?.days[day]).map(item => item.id);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-bold text-slate-700">Date <input type="date" value={date} max={today} onChange={event => { if (event.target.value) setDate(event.target.value); }} className="ml-1 h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm font-normal text-slate-900" /></label>
        <button type="button" className="pos-secondary-action" disabled={!unmarked.length} onClick={() => bookActions.markDay(unmarked, date, 'P')}>Mark the rest present ({unmarked.length})</button>
      </div>
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
        {!staff.length && <p className="px-4 py-8 text-center text-sm text-slate-500">No employee was working on {dayLabel(date)}.</p>}
        {staff.map(item => {
          const record = months.get(item.id);
          const mark = record?.days[day];
          const row = monthPay(item, date.slice(0, 7), record, []);
          return (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div><b className="block text-sm text-slate-900">{item.name}</b><span className="text-xs text-slate-500">This month: {row.present} present, {row.half} half, {row.absent} absent, {row.leave} leave</span></div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Attendance for ${item.name}`}>
                {MARKS.map(option => <button key={option.id} type="button" aria-pressed={mark === option.id} onClick={() => bookActions.markDay([item.id], date, mark === option.id ? null : option.id)} className={`rounded-lg border px-3 py-2 text-xs font-bold ${mark === option.id ? option.active : 'border-slate-300 bg-white text-slate-700 hover:border-slate-500'}`}>{option.label}</button>)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const EMPTY = { id: '', name: '', role: '', phone: '', payType: 'monthly' as 'monthly' | 'daily', rate: '', joinedOn: '', leftOn: '' };

export function StaffView({ pos }: { pos: Pos }) {
  const { books, bookActions, notify } = pos;
  const [form, setForm] = React.useState(EMPTY);
  const staff = live(books.staff).sort((a, b) => a.name.localeCompare(b.name));
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const name = form.name.trim();
    const rate = roundMoney(Number(form.rate));
    if (!name || !(rate > 0)) { notify('warning', 'Employee not saved', 'Enter a name and a salary above zero.'); return; }
    if (staff.some(item => item.id !== form.id && sameText(item.name, name))) { notify('warning', 'Name already used', `Another employee is called ${name}. Add an initial to tell them apart.`); return; }
    if (form.joinedOn && form.leftOn && form.leftOn < form.joinedOn) { notify('warning', 'Check the dates', 'The leaving date is before the joining date.'); return; }
    bookActions.saveStaff({ ...(form.id ? { id: form.id } : {}), name, role: form.role.trim() || undefined, phone: form.phone.trim() || undefined, payType: form.payType, rate, joinedOn: form.joinedOn || undefined, leftOn: form.leftOn || undefined });
    setForm(EMPTY);
  };
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <b className="text-sm text-slate-900">{form.id ? 'Edit employee' : 'Add employee'}</b>
        <div className="mt-3 grid gap-3 text-xs font-bold text-slate-700 sm:grid-cols-2 lg:grid-cols-4">
          <label>Name *<input required maxLength={80} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={field} /></label>
          <label>Role<input maxLength={60} value={form.role} onChange={event => setForm({ ...form, role: event.target.value })} placeholder="e.g. Baker, cashier" className={field} /></label>
          <label>Phone<input inputMode="tel" maxLength={15} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} className={field} /></label>
          <label>Paid<select value={form.payType} onChange={event => setForm({ ...form, payType: event.target.value as 'monthly' | 'daily' })} className={field}><option value="monthly">Every month</option><option value="daily">By the day</option></select></label>
          <label>{form.payType === 'daily' ? 'Pay for one day (₹) *' : 'Monthly salary (₹) *'}<input required type="number" min="1" step="0.01" value={form.rate} onChange={event => setForm({ ...form, rate: event.target.value })} className={field} /></label>
          <label>Joined on<input type="date" value={form.joinedOn} onChange={event => setForm({ ...form, joinedOn: event.target.value })} className={field} /></label>
          <label>Left on<input type="date" value={form.leftOn} onChange={event => setForm({ ...form, leftOn: event.target.value })} className={field} /></label>
        </div>
        <div className="mt-3 flex justify-end gap-2">{form.id && <button type="button" className="pos-secondary-action" onClick={() => setForm(EMPTY)}>Cancel</button>}<button type="submit" className="pos-primary-action"><Plus size={14} /> {form.id ? 'Save changes' : 'Add employee'}</button></div>
      </form>
      {staff.length > 0 && (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
          {staff.map(item => (
            <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div><b className="block text-sm text-slate-900">{item.name}</b><span className="text-xs text-slate-500">{[item.role, item.phone, `${money(item.rate)} ${item.payType === 'daily' ? 'a day' : 'a month'}`, item.joinedOn && `joined ${dayLabel(item.joinedOn)}`, item.leftOn && `left ${dayLabel(item.leftOn)}`].filter(Boolean).join(' · ')}</span></div>
              <div className="flex">
                <button type="button" aria-label={`Edit ${item.name}`} onClick={() => setForm({ id: item.id, name: item.name, role: item.role || '', phone: item.phone || '', payType: item.payType, rate: String(item.rate), joinedOn: item.joinedOn || '', leftOn: item.leftOn || '' })} className="rounded-lg p-2 text-slate-400 hover:text-slate-700"><Pencil size={15} /></button>
                <button type="button" aria-label={`Remove ${item.name}`} onClick={async () => { if (await ask(`Remove ${item.name}?`, { text: 'If they left the job, set “Left on” instead, so earlier months stay correct.', yes: 'Remove', danger: true })) bookActions.removeStaff(item.id); }} className="rounded-lg p-2 text-slate-400 hover:text-rose-600"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
