import { CalendarCheck, CalendarDays, HandCoins, Plus, Trash2, Users, Wallet } from 'lucide-react';
import * as React from 'react';
import { WORK_STREAMS, dayLabel, isLiveSale, localDate, streamLabel, streamOfSale, type WorkStream } from '@/lib/software-business';
import { money, type SalaryPayment } from '../pos-shared';
import { PageTabs } from '@/components/pos/page-tabs';
import { live, payRegister, sameText } from '@/lib/business-books';
import type { Pos } from '../use-offline-pos';
import { AttendanceView, PayRegisterView, StaffView } from './salary-staff';
import { ask } from '@/components/ui/ask';

const today = () => localDate(new Date());

/** Staff, attendance, salary payable and the salary payment register. */
export function SalarySection({ pos }: { pos: Pos }) {
  const { tab, sales, saveSalaryPayment, deleteSalaryPayment, industry, books } = pos;
  const isSoftware = industry.key === 'software';
  const [view, setView] = React.useState<'pay' | 'attendance' | 'staff' | 'payments'>(() => (live(books.staff).length ? 'pay' : pos.salaryPayments.length ? 'payments' : 'staff'));
  const [kind, setKind] = React.useState<'salary' | 'advance'>('salary');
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
  const staff = live(books.staff);
  const unpaid = payRegister(books, month, pos.salaryPayments).reduce((sum, row) => sum + Math.max(0, row.balance), 0);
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
    const member = staff.find(item => sameText(item.name, cleanName));
    await saveSalaryPayment({ ...(member ? { staffId: member.id } : {}), ...(kind === 'advance' ? { kind } : {}), ...(salaryMonth ? { salaryMonth } : {}), ...(work ? { workStream: work } : {}), ...(project ? { saleId: project.id } : {}), employeeName: cleanName, role: role.trim() || member?.role || undefined, amount: Math.round(numericAmount * 100) / 100, paymentDate, paymentMethod, note: note.trim() || undefined });
    setEmployeeName('');
    setRole('');
    setAmount('');
    setNote('');
  };

  return (
    <section className="pos-section space-y-4">
      <div className="pos-page-heading">
        <div>
          <h1>Staff &amp; Salary</h1>
          <p>Mark attendance, see what each employee has earned, and record what you paid.</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4"><span className="text-xs font-bold text-blue-700">Paid this month</span><b className="mt-1 block text-xl text-blue-950">{money(monthTotal)}</b></div>
        <div className="rounded-xl border border-slate-200 bg-white p-4"><span className="text-xs font-bold text-slate-500">Employees</span><b className="mt-1 block text-xl text-slate-900">{staff.length}</b></div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><span className="text-xs font-bold text-emerald-700">Still to pay for this month</span><b className="mt-1 block text-xl text-emerald-950">{staff.length ? money(unpaid) : '—'}</b></div>
      </div>

      <PageTabs ariaLabel="Staff views" value={view} onChange={setView} tabs={[
        { id: 'pay', label: 'Salary', icon: Wallet },
        { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
        { id: 'payments', label: 'Payments', icon: HandCoins, badge: salaryPayments.length },
        { id: 'staff', label: 'Employees', icon: Users, badge: staff.length },
      ]} />

      {view === 'pay' && <PayRegisterView pos={pos} onAddStaff={() => setView('staff')} onPay={(row, forMonth) => {
        setEmployeeName(row.staff.name); setRole(row.staff.role || ''); setAmount(row.balance > 0 ? row.balance : ''); setSalaryMonth(forMonth); setKind('salary'); setView('payments');
      }} />}
      {view === 'attendance' && <AttendanceView pos={pos} onAddStaff={() => setView('staff')} />}
      {view === 'staff' && <StaffView pos={pos} />}
      {view === 'payments' && <>

      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900"><Plus size={16} className="text-[var(--brand-blue)]" /> Record salary payment</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-bold text-slate-700">Employee name *<input required list="salary-staff" value={employeeName} onChange={event => setEmployeeName(event.target.value)} placeholder="e.g. Arun Kumar" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700">Role / designation<input value={role} onChange={event => setRole(event.target.value)} placeholder="e.g. Developer" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700">Salary amount (₹) *<input required type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value === '' ? '' : Number(event.target.value))} placeholder="0" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700"><span className="inline-flex items-center gap-1"><CalendarDays size={13} /> Payment date *</span><input required type="date" max={today()} value={paymentDate} onChange={event => setPaymentDate(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <label className="text-xs font-bold text-slate-700">Payment method<select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"><option>Bank transfer</option><option>UPI</option><option>Cash</option><option>Cheque</option></select></label>
          <label className="text-xs font-bold text-slate-700">Note<input value={note} onChange={event => setNote(event.target.value)} placeholder="Optional note" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
        </div>
        <datalist id="salary-staff">{staff.map(item => <option key={item.id} value={item.name}>{item.role}</option>)}</datalist>
        <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-bold text-slate-700">Type<select value={kind} onChange={event => setKind(event.target.value as 'salary' | 'advance')} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"><option value="salary">Salary</option><option value="advance">Advance</option></select></label>
          <label className="text-xs font-bold text-slate-700">Salary for month<input type="month" value={salaryMonth} onChange={event => setSalaryMonth(event.target.value)} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          {isSoftware && <>
          <label className="text-xs font-bold text-slate-700">Client project (invoice no.)<input list="salary-projects" value={invoiceNumber} onChange={event => setInvoiceNumber(event.target.value)} placeholder="Optional" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-900" /></label>
          <datalist id="salary-projects">{projects.slice(0, 200).map(sale => <option key={sale.id} value={sale.number}>{sale.customer}</option>)}</datalist>
          <label className="text-xs font-bold text-slate-700">Work done<select disabled={Boolean(invoiceNumber.trim())} value={workStream} onChange={event => setWorkStream(event.target.value as WorkStream | '')} className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 disabled:opacity-60"><option value="">Shared / office</option>{WORK_STREAMS.map(stream => <option key={stream.id} value={stream.id}>{stream.label}</option>)}</select></label>
          </>}
        </div>
        {isSoftware && <p className="mt-2 text-xs text-slate-500">If one salary covers several projects, save one entry for each project’s share. Totals appear in Client Accounts → Business split.</p>}
        <div className="mt-3 flex justify-end"><button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--brand-blue-hover)]"><Plus size={14} /> Save salary payment</button></div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-4 py-3 text-sm font-extrabold text-slate-900">Salary payment history</div>
        {salaryPayments.length === 0 ? <p className="px-4 py-10 text-center text-sm text-slate-500">No salary payments recorded yet.</p> : (
          <div className="divide-y divide-slate-100">
            {salaryPayments.map((payment: SalaryPayment) => (
              <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div><b className="block text-sm text-slate-900">{payment.employeeName}</b><span className="text-xs text-slate-500">{payment.kind === 'advance' ? 'Advance · ' : ''}{payment.role || 'Staff'}{payment.salaryMonth ? ` · for ${dayLabel(`${payment.salaryMonth}-01`).slice(3)}` : ''}{!isSoftware && !payment.saleId ? '' : ' · '}{!isSoftware && !payment.saleId ? '' : payment.saleId && saleById.get(payment.saleId) ? `${saleById.get(payment.saleId)!.number} ${saleById.get(payment.saleId)!.customer}` : payment.workStream ? streamLabel(payment.workStream) : 'Shared / office'} · paid {dayLabel(payment.paymentDate)} · {payment.paymentMethod}{payment.note ? ` · ${payment.note}` : ''}</span></div>
                <div className="flex items-center gap-3"><b className="text-sm tabular-nums text-slate-900">{money(payment.amount)}</b><button type="button" title="Delete salary payment" onClick={async () => { if (await ask('Delete this salary payment?', { text: `${payment.employeeName} · ${money(payment.amount)}`, yes: 'Delete payment', danger: true })) void deleteSalaryPayment(payment.id); }} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15} /></button></div>
              </div>
            ))}
          </div>
        )}
      </div>
      </>}
    </section>
  );
}
