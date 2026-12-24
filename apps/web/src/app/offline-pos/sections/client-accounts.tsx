import { ChevronDown, ChevronRight, Download, PieChart, Users } from 'lucide-react';
import * as React from 'react';
import { PageTabs } from '@/components/pos/page-tabs';
import { financialYearStart } from '@/lib/bill-series';
import {
  WORK_STREAMS, balanceOf, buildClientAccounts, buildWorkSplit, instalmentStatus, localDate,
  overdueAmount, receiptsOf, streamLabel, streamOfSale,
} from '@/lib/software-business';
import { csvCell, money, roundMoney } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

const dayLabel = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const PAGE = 50;

/** Software companies: who paid what, when, and which kind of work earned it. */
export function ClientAccountsSection({ pos }: { pos: Pos }) {
  const [view, setView] = React.useState<'clients' | 'split'>('clients');
  return (
    <section className="pos-section space-y-4">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow"><Users size={14} /> CLIENT MONEY</div>
          <h1>Client Accounts<span>.</span></h1>
          <p>Every part payment by client and invoice, and what each kind of work brought in.</p>
        </div>
      </div>
      <PageTabs ariaLabel="Client accounts view" value={view} onChange={setView} tabs={[
        { id: 'clients', label: 'Clients', icon: Users },
        { id: 'split', label: 'Business split', icon: PieChart },
      ]} />
      {view === 'clients' ? <Clients pos={pos} /> : <WorkSplit pos={pos} />}
    </section>
  );
}

function Tile({ label, value, tone = 'text-slate-900' }: { label: string; value: string; tone?: string }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4"><span className="text-xs font-bold text-slate-500">{label}</span><b className={`mt-1 block text-xl tabular-nums ${tone}`}>{value}</b></div>;
}

function Clients({ pos }: { pos: Pos }) {
  const { sales, setEditPaymentSale, setCollectBalanceSale, setCollectBalanceAmount, setCollectBalanceMethod, activeTenantId, download } = pos;
  const today = localDate(new Date());
  const [query, setQuery] = React.useState('');
  const [pendingOnly, setPendingOnly] = React.useState(false);
  const [open, setOpen] = React.useState('');
  const [limit, setLimit] = React.useState(PAGE);
  const accounts = React.useMemo(() => buildClientAccounts(sales, today), [sales, today]);
  const total = (pick: (a: typeof accounts[number]) => number) => roundMoney(accounts.reduce((sum, a) => sum + pick(a), 0));
  const needle = query.trim().toLowerCase();
  const shown = accounts.filter(a => (!pendingOnly || a.pending > 0)
    && (!needle || a.name.toLowerCase().includes(needle) || a.phone.includes(needle) || a.sales.some(s => s.number.toLowerCase().includes(needle))));

  const exportPayments = () => {
    const rows: unknown[][] = [['Client', 'Phone', 'Invoice', 'Invoice date', 'Work', 'Invoice total', 'Payment date', 'Amount received', 'Method', 'Reference', 'Entered by', 'Invoice balance']];
    for (const a of shown) for (const s of a.sales) {
      const base = [a.name, a.phone, s.number, localDate(s.date), streamLabel(streamOfSale(s)), s.total];
      const receipts = receiptsOf(s);
      if (!receipts.length) rows.push([...base, '', 0, '', '', '', balanceOf(s)]);
      for (const r of receipts) rows.push([...base, r.date, r.amount, r.method, r.reference || '', r.recordedBy || '', balanceOf(s)]);
    }
    download(`olaibooks-client-payments-${activeTenantId}-${today}.csv`, `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`, 'text/csv;charset=utf-8');
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Billed" value={money(total(a => a.billed))} />
        <Tile label="Received" value={money(total(a => a.received))} tone="text-emerald-700" />
        <Tile label="Pending" value={money(total(a => a.pending))} tone="text-amber-700" />
        <Tile label="Overdue instalments" value={money(total(a => a.overdue))} tone="text-rose-700" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label="Search clients" value={query} onChange={e => { setQuery(e.target.value); setLimit(PAGE); }} placeholder="Search client, phone or invoice" className="h-10 min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm" />
        <label className="inline-flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={pendingOnly} onChange={e => setPendingOnly(e.target.checked)} /> Pending only</label>
        <button type="button" className="pos-secondary-action" disabled={!shown.length} onClick={exportPayments}><Download size={14} /> Export payments</button>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {!shown.length && <p className="px-4 py-10 text-center text-sm text-slate-500">{accounts.length ? 'No client matches this search.' : 'Clients appear here after the first invoice.'}</p>}
        <div className="divide-y divide-slate-100">
          {shown.slice(0, limit).map(a => (
            <div key={a.key}>
              <button type="button" aria-expanded={open === a.key} onClick={() => setOpen(open === a.key ? '' : a.key)} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                {open === a.key ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{a.name}</b><small className="text-xs text-slate-500">{a.phone || 'No phone'} · {a.sales.length} invoice{a.sales.length === 1 ? '' : 's'} · last payment {dayLabel(a.lastPayment)}</small></span>
                <span className="text-right text-xs tabular-nums text-slate-500">Received {money(a.received)} of {money(a.billed)}
                  <b className={`block text-sm ${a.pending > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>{a.pending > 0 ? `${money(a.pending)} pending` : 'Fully paid'}</b>
                  {a.overdue > 0 && <b className="block text-rose-700">{money(a.overdue)} overdue</b>}
                </span>
              </button>
              {open === a.key && (
                <div className="space-y-2 bg-slate-50 px-4 py-3">
                  {a.sales.map(s => {
                    const balance = balanceOf(s);
                    const late = overdueAmount(s, today);
                    return (
                      <div key={s.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span><b className="text-sm text-slate-900">{s.number}</b> <span className="text-slate-500">{dayLabel(localDate(s.date))} · {streamLabel(streamOfSale(s))}</span></span>
                          <b className="tabular-nums text-slate-900">{money(s.total)}</b>
                        </div>
                        <div className="mt-2 space-y-1 border-l-2 border-emerald-200 pl-3">
                          {receiptsOf(s).map(r => <div key={r.id} className="flex justify-between gap-3 text-slate-600"><span>{dayLabel(r.date)} · {r.method}{r.reference ? ` · ${r.reference}` : ''}{r.note ? ` · ${r.note}` : ''}</span><span className="tabular-nums">{money(r.amount)}</span></div>)}
                          {s.paid <= 0 && <span className="text-slate-500">No payment yet</span>}
                        </div>
                        {instalmentStatus(s, today).filter(i => i.state !== 'paid').map(i => <div key={i.id} className={`mt-1 flex justify-between gap-3 pl-3 ${i.state === 'overdue' ? 'font-bold text-rose-700' : 'text-slate-500'}`}><span>{i.label} · due {dayLabel(i.dueDate)}</span><span className="tabular-nums">{money(i.pending)}</span></div>)}
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                          <b className={balance > 0 ? 'text-amber-700' : 'text-emerald-700'}>{balance > 0 ? `${money(balance)} pending${late > 0 ? ` · ${money(late)} overdue` : ''}` : 'Fully paid'}</b>
                          <span className="flex gap-2">
                            <button type="button" className="pos-secondary-action" onClick={() => setEditPaymentSale(s)}>Payments &amp; instalments</button>
                            {balance > 0 && <button type="button" className="pos-primary-action" onClick={() => { setCollectBalanceSale(s); setCollectBalanceAmount(balance); setCollectBalanceMethod('UPI'); }}>Collect</button>}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      {shown.length > limit && <button type="button" className="pos-secondary-action" onClick={() => setLimit(limit + PAGE)}>Show more ({shown.length - limit})</button>}
    </>
  );
}

function WorkSplit({ pos }: { pos: Pos }) {
  const { sales, salaryPayments } = pos;
  const today = localDate(new Date());
  const monthStart = `${today.slice(0, 7)}-01`;
  const yearStart = `${financialYearStart(new Date())}-04-01`;
  const [from, setFrom] = React.useState(monthStart);
  const [to, setTo] = React.useState(today);
  const split = React.useMemo(() => buildWorkSplit(sales, salaryPayments, from, to || '9999-12-31'), [sales, salaryPayments, from, to]);
  const left = (received: number, salary: number) => {
    const value = roundMoney(received - salary);
    return <b className={value < 0 ? 'text-rose-700' : 'text-emerald-700'}>{money(value)}</b>;
  };
  const cell = 'whitespace-nowrap px-4 py-3 text-right tabular-nums';
  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className={`pos-chip ${from === monthStart && to === today ? 'active' : ''}`} onClick={() => { setFrom(monthStart); setTo(today); }}>This month</button>
        <button type="button" className={`pos-chip ${from === yearStart && to === today ? 'active' : ''}`} onClick={() => { setFrom(yearStart); setTo(today); }}>This financial year</button>
        <button type="button" className={`pos-chip ${!from ? 'active' : ''}`} onClick={() => { setFrom(''); setTo(''); }}>All time</button>
        <input aria-label="From date" type="date" value={from} onChange={e => setFrom(e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2" />
        <span className="text-slate-500">to</span>
        <input aria-label="To date" type="date" value={to} onChange={e => setTo(e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2" />
      </div>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="px-4 py-3 text-left">Work</th><th className={cell}>Invoices</th><th className={cell}>Billed</th><th className={cell}>Received</th><th className={cell}>Salary paid</th><th className={cell}>Received less salary</th><th className={cell}>Pending today</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {WORK_STREAMS.map(({ id, label }) => {
              const row = split.streams[id];
              return <tr key={id}><td className="px-4 py-3 font-bold text-slate-900">{label}</td><td className={cell}>{row.invoices}</td><td className={cell}>{money(row.billed)}</td><td className={cell}>{money(row.received)}</td><td className={cell}>{money(row.salary)}</td><td className={cell}>{left(row.received, row.salary)}</td><td className={cell}>{money(row.pending)}</td></tr>;
            })}
            <tr><td className="px-4 py-3 text-slate-600">Shared / office salary</td><td className={cell}>—</td><td className={cell}>—</td><td className={cell}>—</td><td className={cell}>{money(split.sharedSalary)}</td><td className={cell}>{left(0, split.sharedSalary)}</td><td className={cell}>—</td></tr>
          </tbody>
          <tfoot><tr className="border-t border-slate-300 bg-slate-50 font-bold"><td className="px-4 py-3">Total</td><td className={cell}>{split.totals.invoices}</td><td className={cell}>{money(split.totals.billed)}</td><td className={cell}>{money(split.totals.received)}</td><td className={cell}>{money(split.totals.salary)}</td><td className={cell}>{left(split.totals.received, split.totals.salary)}</td><td className={cell}>{money(split.totals.pending)}</td></tr></tfoot>
        </table>
      </div>
      <p className="text-xs text-slate-500">Billed counts on the invoice date, received on the payment date. Amounts include the GST you collected, and only salary is subtracted, so this is not your profit.</p>
    </>
  );
}
