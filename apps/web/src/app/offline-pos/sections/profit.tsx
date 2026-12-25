import { AlertTriangle, CheckCircle2, Plus, Receipt, ShieldCheck, Trash2, TrendingUp } from 'lucide-react';
import * as React from 'react';
import { PageTabs } from '@/components/pos/page-tabs';
import { financialYearStart } from '@/lib/bill-series';
import { live } from '@/lib/business-books';
import { EXPENSE_CATEGORIES } from '@/lib/business-domains';
import { auditFindings, profitReport, type CostBasis } from '@/lib/profit';
import { addMonths, dayLabel, localDate } from '@/lib/software-business';
import { money, roundMoney } from '../pos-shared';
import type { Pos } from '../use-offline-pos';
import { ask } from '@/components/ui/ask';

const field = 'mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900';
const cell = 'px-3 py-2.5 text-right tabular-nums';

/** Profit for a period, shop expenses, and checks for mistakes or losses. */
export function ProfitSection({ pos }: { pos: Pos }) {
  const { tab, reportSales: sales, products, inventory, purchases, salaryPayments, books, bookActions } = pos;
  const today = localDate(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const periods = [
    { label: 'Today', from: today, to: today },
    { label: 'This month', from: monthStart, to: today },
    { label: 'Last month', from: addMonths(monthStart, -1), to: localDate(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 0)) },
    { label: 'This financial year', from: `${financialYearStart(new Date())}-04-01`, to: today },
  ];
  const [view, setView] = React.useState<'profit' | 'expenses' | 'audit'>('profit');
  const [from, setFrom] = React.useState(monthStart);
  const [to, setTo] = React.useState(today);
  const [chosen, setChosen] = React.useState<CostBasis | undefined>();
  const [allItems, setAllItems] = React.useState(false);
  const open = tab === 'profit';
  const input = React.useMemo(() => ({ sales, products, inventory, purchases, salaryPayments, books }), [sales, products, inventory, purchases, salaryPayments, books]);
  const report = React.useMemo(() => (open ? profitReport(input, from, to || today, chosen) : null), [open, input, from, to, today, chosen]);
  const findings = React.useMemo(() => (open ? auditFindings(input, from, to || today, today, money) : []), [open, input, from, to, today]);
  if (!open || !report) return null;

  const line = (label: string, value: number, note?: string, strong?: boolean) => (
    <div className={`flex items-baseline justify-between gap-3 px-4 py-2.5 ${strong ? 'bg-slate-50 font-bold text-slate-900' : 'text-slate-700'}`}>
      <span>{label}{note && <span className="block text-xs font-normal text-slate-500">{note}</span>}</span>
      <span className={`tabular-nums ${strong && value < 0 ? 'text-rose-700' : ''}`}>{value < 0 ? `−${money(-value)}` : money(value)}</span>
    </div>
  );
  const shownItems = allItems ? report.items : report.items.slice(0, 15);

  return (
    <section className="pos-section space-y-4">
      <div className="pos-page-heading">
        <div>
          <h1>Profit &amp; Audit</h1>
          <p>What you really earned after item cost, expenses and salary, and what needs checking.</p>
        </div>
      </div>
      <PageTabs ariaLabel="Profit views" value={view} onChange={setView} tabs={[
        { id: 'profit', label: 'Profit', icon: TrendingUp },
        { id: 'expenses', label: 'Expenses', icon: Receipt },
        { id: 'audit', label: 'Audit checks', icon: ShieldCheck, badge: findings.length, warn: true },
      ]} />

      <div className="flex flex-wrap items-center gap-2">
        {periods.map(period => <button key={period.label} type="button" aria-pressed={from === period.from && to === period.to} className={`pos-chip ${from === period.from && to === period.to ? 'active' : ''}`} onClick={() => { setFrom(period.from); setTo(period.to); }}>{period.label}</button>)}
        <label className="text-xs font-bold text-slate-600">From <input type="date" value={from} max={to || today} onChange={event => setFrom(event.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-normal text-slate-900" /></label>
        <label className="text-xs font-bold text-slate-600">To <input type="date" value={to} min={from} max={today} onChange={event => setTo(event.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs font-normal text-slate-900" /></label>
      </div>

      {view === 'profit' && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white text-sm shadow-sm">
            <div className={`px-4 py-4 ${report.net < 0 ? 'bg-rose-50' : 'bg-emerald-50'}`}>
              <span className="text-xs font-bold text-slate-600">{report.net < 0 ? 'Net loss' : 'Net profit'}</span>
              <b className={`block text-2xl tabular-nums ${report.net < 0 ? 'text-rose-800' : 'text-emerald-900'}`}>{money(Math.abs(report.net))}</b>
              <span className="text-xs text-slate-600">{report.bills} bill{report.bills === 1 ? '' : 's'}{report.sales > 0 ? ` · ${Math.round((report.net / report.sales) * 100)}% of sales` : ''}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {line('Sales', report.sales, report.gst > 0 ? `Without ${money(report.gst)} GST` : undefined)}
              {line(report.basis === 'items' ? 'Cost of items sold' : 'Supplier purchases', -report.goodsCost, report.basis === 'items' ? `Cost known for ${report.costKnown}% of sales` : 'Everything bought in this period')}
              {report.wastage > 0 && line('Wastage', -report.wastage)}
              {line('Gross profit', report.gross, undefined, true)}
              {line('Expenses', -report.expenses)}
              {line('Salaries paid', -report.salaries)}
              {line(report.net < 0 ? 'Net loss' : 'Net profit', report.net, undefined, true)}
            </div>
            <div className="border-t border-slate-100 p-4">
              <span className="block text-xs font-bold text-slate-700">Work out goods cost from</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button type="button" aria-pressed={report.basis === 'items'} className={`pos-chip ${report.basis === 'items' ? 'active' : ''}`} onClick={() => setChosen('items')}>Item cost</button>
                <button type="button" aria-pressed={report.basis === 'purchases'} className={`pos-chip ${report.basis === 'purchases' ? 'active' : ''}`} onClick={() => setChosen('purchases')}>Supplier bills</button>
              </div>
              {report.basis === 'items' && report.costKnown < 100 && report.bills > 0 && <p className="mt-2 text-xs text-amber-800">Some items have no cost, so profit looks higher than it is. Add a recipe or purchase cost in {pos.navItems.find(item => item.id === 'products')?.label || 'Products'}.</p>}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-4 py-3 text-sm font-extrabold text-slate-900">Profit by item</div>
            {!report.items.length ? <p className="px-4 py-10 text-center text-sm text-slate-500">Add a recipe or purchase cost to your items to see their profit.</p> : (
              <div className="overflow-x-auto">
                <table className="pos-card-table w-full text-sm">
                  <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="px-3 py-2.5 text-left">Item</th><th className={cell}>Sold</th><th className={cell}>Sales</th><th className={cell}>Cost</th><th className={cell}>Profit</th><th className={cell}>Margin</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {shownItems.map((item, index) => <tr key={`${item.name}-${index}`}><td className="px-3 py-2.5 font-semibold text-slate-900">{item.name}</td><td className={cell}>{item.quantity}</td><td className={cell}>{money(item.sales)}</td><td className={cell}>{money(item.cost)}</td><td className={`${cell} font-bold ${item.profit < 0 ? 'text-rose-700' : 'text-emerald-800'}`}>{item.profit < 0 ? '−' : ''}{money(Math.abs(item.profit))}</td><td className={cell}>{item.margin}%</td></tr>)}
                  </tbody>
                </table>
              </div>
            )}
            {report.items.length > 15 && <button type="button" className="pos-secondary-action m-3" onClick={() => setAllItems(!allItems)}>{allItems ? 'Show top 15' : `Show all ${report.items.length}`}</button>}
          </div>
        </div>
      )}

      {view === 'expenses' && <Expenses pos={pos} from={from} to={to || today} today={today} total={report.expenses} byCategory={report.expensesByCategory} save={bookActions.saveExpense} remove={bookActions.deleteExpense} />}

      {view === 'audit' && (
        !findings.length ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-8 text-center text-sm text-emerald-900"><CheckCircle2 className="mx-auto mb-2" size={22} /><b className="block">Nothing to check</b>No problems found in bills, stock or salary for these dates.</div>
        ) : (
          <div className="space-y-3">
            {findings.map(finding => (
              <details key={finding.id} className={`rounded-xl border bg-white shadow-sm ${finding.level === 'high' ? 'border-rose-200' : 'border-amber-200'}`}>
                <summary className="flex cursor-pointer items-start gap-3 px-4 py-3 text-sm"><AlertTriangle size={16} className={`mt-0.5 shrink-0 ${finding.level === 'high' ? 'text-rose-600' : 'text-amber-600'}`} /><span><b className="block text-slate-900">{finding.title}</b><span className="text-xs text-slate-600">{finding.detail}</span></span></summary>
                <ul className="space-y-1 border-t border-slate-100 px-4 py-3 text-xs text-slate-700">{finding.examples.slice(0, 50).map((example, index) => <li key={index}>{example}</li>)}{finding.examples.length > 50 && <li className="text-slate-500">and {finding.examples.length - 50} more</li>}</ul>
              </details>
            ))}
          </div>
        )
      )}
    </section>
  );
}

function Expenses({ pos, from, to, today, total, byCategory, save, remove }: {
  pos: Pos; from: string; to: string; today: string; total: number;
  byCategory: Array<{ category: string; amount: number }>;
  save: Pos['bookActions']['saveExpense']; remove: Pos['bookActions']['deleteExpense'];
}) {
  const [form, setForm] = React.useState({ date: today, category: 'Rent', amount: '', method: 'Cash', note: '' });
  const list = React.useMemo(() => live(pos.books.expenses).filter(item => item.date >= from && item.date <= to).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [pos.books.expenses, from, to]);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = roundMoney(Number(form.amount));
    if (!(amount > 0) || !form.date || form.date > today) { pos.notify('warning', 'Check the expense', 'Enter an amount and a date that is not in the future.'); return; }
    save({ date: form.date, category: form.category, amount, method: form.method, ...(form.note.trim() ? { note: form.note.trim() } : {}) });
    setForm({ ...form, amount: '', note: '' });
  };
  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 text-xs font-bold text-slate-700 sm:grid-cols-2 lg:grid-cols-5">
          <label>Expense<select value={form.category} onChange={event => setForm({ ...form, category: event.target.value })} className={field}>{EXPENSE_CATEGORIES.map(item => <option key={item}>{item}</option>)}</select></label>
          <label>Amount (₹) *<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={event => setForm({ ...form, amount: event.target.value })} className={field} /></label>
          <label>Date *<input required type="date" max={today} value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} className={field} /></label>
          <label>Paid by<select value={form.method} onChange={event => setForm({ ...form, method: event.target.value })} className={field}><option>Cash</option><option>UPI</option><option>Bank transfer</option><option>Card</option></select></label>
          <label>Note<input maxLength={120} value={form.note} onChange={event => setForm({ ...form, note: event.target.value })} placeholder="Optional" className={field} /></label>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><p className="text-xs text-slate-500">Enter supplier bills in Purchases and salaries in Staff &amp; Salary, not here.</p><button type="submit" className="pos-primary-action"><Plus size={14} /> Save expense</button></div>
      </form>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 text-sm"><b className="text-slate-900">Expenses</b><b className="tabular-nums text-slate-900">{money(total)}</b></div>
        {byCategory.length > 1 && <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-600">{byCategory.map(item => `${item.category} ${money(item.amount)}`).join(' · ')}</p>}
        {!list.length ? <p className="px-4 py-10 text-center text-sm text-slate-500">No expenses in these dates.</p> : (
          <ul className="divide-y divide-slate-100">{list.map(item => <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-2.5"><span><b className="block text-sm text-slate-900">{item.category}</b><span className="text-xs text-slate-500">{dayLabel(item.date)} · {item.method}{item.note ? ` · ${item.note}` : ''}</span></span><span className="flex items-center gap-2"><b className="text-sm tabular-nums text-slate-900">{money(item.amount)}</b><button type="button" aria-label={`Delete ${item.category} expense`} onClick={async () => { if (await ask(`Delete ${item.category} ${money(item.amount)}?`, { text: 'It will no longer count as an expense.', yes: 'Delete expense', danger: true })) remove(item.id); }} className="rounded-lg p-2 text-slate-400 hover:text-rose-600"><Trash2 size={15} /></button></span></li>)}</ul>
        )}
      </div>
    </div>
  );
}
