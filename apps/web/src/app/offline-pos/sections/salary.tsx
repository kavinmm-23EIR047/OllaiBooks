import { CalendarDays, HandCoins, Plus, Trash2 } from 'lucide-react';
import * as React from 'react';
import { WORK_STREAMS, dayLabel, isLiveSale, localDate, streamLabel, streamOfSale, type WorkStream } from '@/lib/software-business';
import { money, type SalaryPayment } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

const today = () => localDate(new Date());

/** Employee salary and wage payment register. */
export function SalarySection({ pos }: { pos: Pos }) {
  const { tab, sales, saveSalaryPayment, deleteSalaryPayment } = pos;
  const salaryPayments = React.useMemo(() => pos.salaryPayments.filter(payment => !payment.deletedAt).sort((a, b) => b.paymentDate.localeCompare(a.paymentDate)), [pos.salaryPayments]);
  const saleById = React.useMemo(() => new Map(sales.map(sale => [sale.id, sale])), [sales]);
  const projects = React.useMemo(() => sales.filter(isLiveSale), [sales]);
  const [salaryMonth, setSalaryMonth] = React.useState(() => today().slice(0, 7));
  const [workStream, setWorkStream] = React.useState<WorkStream | ''>('');
  const [invoiceNumber, setInvoiceNumber] = React.useState('');
  const [employeeName, setEmployeeName] = React.useState('');
  const [role, setRole] = React.useState('');
  const [amount, setAmount] = React.useState<number | ''>('');
  const [paymentDate, setPaymentDate] = React.useState(today);
  const [paymentMethod, setPaymentMethod] = React.useState('Bank transfer');
  const [note, setNote] = React.useState('');
  if (tab !== 'salary') return null;

  const month = today().slice(0, 7);
  const monthTotal = salaryPayments.filter(payment => payment.paymentDate.startsWith(month)).reduce((sum, payment) => sum + payment.amount, 0);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanName = employeeName.trim();
    const numericAmount = Number(amount);
    if (!cleanName || !Number.isFinite(numericAmount) || numericAmount <= 0 || !paymentDate) return;
    if (paymentDate > today()) { pos.notify('warning', 'Check the payment date', 'A salary payment can’t be dated in the future.'); return; }
    const project = invoiceNumber.trim() ? projects.find(sale => sale.number.toLowerCase() === invoiceNumber.trim().toLowerCase()) : undefined;
    if (invoiceNumber.trim() && !project) { pos.notify('warning', 'Invoice not found', 'Choose a client invoice from the list, or leave it empty.'); return; }
    const work = project ? streamOfSale(project) : workStream;
    await saveSalaryPayment({ ...(salaryMonth ? { salaryMonth } : {}), ...(work ? { workStream: work } : {}), ...(project ? { saleId: project.id } : {}), employeeName: cleanName, role: role.trim() || undefined, amount: Math.round(numericAmount * 100) / 100, paymentDate, paymentMethod, note: note.trim() || undefined });
    setEmployeeName('');
    setRole('');
    setAmount('');
    setNote('');
  };

  return (
    <section className="pos-section space-y-4">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow"><HandCoins size={14} /> PAYROLL &amp; STAFF</div>
          <h1>Salary Payments<span>.</span></h1>
          <p>Record employee salary payments with the amount, date and payment method.</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4"><span className="text-xs font-bold text-blue-700">This month</span><b className="mt-1 block text-xl text-blue-950">{money(monthTotal)}</b></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><span className="text-xs font-bold text-slate-500">Payments recorded</span><b className="mt-1 block text-xl text-slate-900">{salaryPayments.length}</b></div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><span className="text-xs font-bold text-emerald-700">Latest payment</span><b className="mt-1 block text-xl text-emerald-950">{salaryPayments[0] ? money(salaryPayments[0].amount) : '—'}</b></div>
      </div>

      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900"><Plus size={16} className="text-[var(--brand-blue)]" /> Record salary payment</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-bold text-slate-700">Employee name *<input required value={employeeName} onChange={event => setEmployeeName(event.target.value)} placeholder="e.g. Arun Kumar" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700">Role / designation<input value={role} onChange={event => setRole(event.target.value)} placeholder="e.g. Developer" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700">Salary amount (₹) *<input required type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value === '' ? '' : Number(event.target.value))} placeholder="0" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700"><span className="inline-flex items-center gap-1"><CalendarDays size={13} /> Payment date *</span><input required type="date" max={today()} value={paymentDate} onChange={event => setPaymentDate(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700">Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"><option>Bank transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option></select></label>
          <label className="text-xs font-bold text-slate-700">Note<input value={note} onChange={event => setNote(event.target.value)} placeholder="Optional note" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
        </div>
        <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-bold text-slate-700">Salary for month<input type="month" value={salaryMonth} onChange={event => setSalaryMonth(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700">Client project (invoice no.)<input list="salary-projects" value={invoiceNumber} onChange={event => setInvoiceNumber(event.target.value)} placeholder="Optional" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <datalist id="salary-projects">{projects.slice(0, 200).map(sale => <option key={sale.id} value={sale.number}>{sale.customer}</option>)}</datalist>
          <label className="text-xs font-bold text-slate-700">Work done<select disabled={Boolean(invoiceNumber.trim())} value={workStream} onChange={event => setWorkStream(event.target.value as WorkStream | '')} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 disabled:opacity-60"><option value="">Shared / office</option>{WORK_STREAMS.map(stream => <option key={stream.id} value={stream.id}>{stream.label}</option>)}</select></label>
        </div>
        <p className="mt-2 text-xs text-slate-500">If one salary covers several projects, save one entry for each project’s share. Totals appear in Client Accounts → Business split.</p>
        <div className="mt-3 flex justify-end"><button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--brand-blue-hover)]"><Plus size={14} /> Save salary payment</button></div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-3 text-sm font-extrabold text-slate-900">Salary payment history</div>
        {salaryPayments.length === 0 ? <p className="px-4 py-10 text-center text-sm text-slate-500">No salary payments recorded yet.</p> : (
          <div className="divide-y divide-slate-100">
            {salaryPayments.map((payment: SalaryPayment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div><b className="block text-sm text-slate-900">{payment.employeeName}</b><span className="text-xs text-slate-500">{payment.role || 'Staff'}{payment.salaryMonth ? ` · for ${dayLabel(`${payment.salaryMonth}-01`).slice(3)}` : ''} · {payment.saleId && saleById.get(payment.saleId) ? `${saleById.get(payment.saleId)!.number} ${saleById.get(payment.saleId)!.customer}` : payment.workStream ? streamLabel(payment.workStream) : 'Shared / office'} · paid {dayLabel(payment.paymentDate)} · {payment.paymentMethod}{payment.note ? ` · ${payment.note}` : ''}</span></div>
                <div className="flex items-center gap-3"><b className="text-sm tabular-nums text-slate-900">{money(payment.amount)}</b><button type="button" title="Delete salary payment" onClick={() => { if (window.confirm(`Delete salary payment for ${payment.employeeName}?`)) void deleteSalaryPayment(payment.id); }} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15} /></button></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
