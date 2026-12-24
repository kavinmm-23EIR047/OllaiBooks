import { Check, Plus, Trash2, X } from 'lucide-react';
import * as React from 'react';
import {
  CLIENT_PAYMENT_METHODS, instalmentProblem, localDate, receiptProblem, receiptsOf,
  type Instalment, type PaymentReceipt,
} from '@/lib/software-business';
import { makeId, money, roundMoney, type Sale } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

const FIELD = 'h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none focus:border-[var(--brand-blue)]';
const ADD = 'inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50';

/** Every payment a client made on one bill, and the instalments still agreed. */
export function EditPaymentModal({ pos }: { pos: Pos }) {
  return pos.editPaymentSale ? <PaymentLedger key={pos.editPaymentSale.id} pos={pos} sale={pos.editPaymentSale} /> : null;
}

function PaymentLedger({ pos, sale }: { pos: Pos; sale: Sale }) {
  const { setEditPaymentSale, saveEditedPayment } = pos;
  const today = localDate(new Date());
  const [receipts, setReceipts] = React.useState<PaymentReceipt[]>(() => receiptsOf(sale));
  const [plan, setPlan] = React.useState<Instalment[]>(() => sale.instalments || []);
  const [saving, setSaving] = React.useState(false);
  const paid = roundMoney(receipts.reduce((sum, r) => sum + (Number(r.amount) || 0), 0));
  const balance = roundMoney(Math.max(0, sale.total - paid));
  const planned = roundMoney(plan.reduce((sum, i) => sum + (Number(i.amount) || 0), 0));
  const problem = receiptProblem(sale.total, receipts, today) || instalmentProblem(sale.total, plan);
  const patchReceipt = (id: string, patch: Partial<PaymentReceipt>) => setReceipts(list => list.map(r => r.id === id ? { ...r, ...patch } : r));
  const patchPlan = (id: string, patch: Partial<Instalment>) => setPlan(list => list.map(i => i.id === id ? { ...i, ...patch } : i));
  const close = () => setEditPaymentSale(null);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (problem || saving) return;
    setSaving(true);
    try { await saveEditedPayment(sale.id, receipts, plan); }
    catch (error) { pos.notify('error', 'Payments weren’t saved', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="pos-modal-overlay fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" role="presentation">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label={`Payments ${sale.number}`} className="max-h-[90dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">Payments &amp; instalments</h3>
            <p className="text-xs text-slate-500">{sale.number} · {sale.customer || 'Walk-in customer'}</p>
          </div>
          <button type="button" onClick={close} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close"><X size={17} /></button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2"><span className="block text-slate-500">Invoice total</span><b>{money(sale.total)}</b></div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2"><span className="block text-emerald-700">Received</span><b className="text-emerald-700">{money(paid)}</b></div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2"><span className="block text-amber-700">Pending</span><b className="text-amber-700">{money(balance)}</b></div>
        </div>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-extrabold text-slate-900">Payments received</h4>
            <button type="button" className={ADD} disabled={balance <= 0} onClick={() => setReceipts(list => [...list, { id: makeId(), date: today, amount: balance, method: 'UPI' }])}><Plus size={13} /> Add payment</button>
          </div>
          {receipts.length === 0 && <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-500">Nothing received yet.</p>}
          {receipts.map(r => (
            <div key={r.id} className="grid grid-cols-2 items-center gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[130px_100px_120px_1fr_32px]">
              <input aria-label="Received on" type="date" max={today} required value={r.date} onChange={e => patchReceipt(r.id, { date: e.target.value })} className={FIELD} />
              <input aria-label="Amount" type="number" min="0.01" step="0.01" required value={r.amount || ''} onChange={e => patchReceipt(r.id, { amount: Number(e.target.value) })} className={`${FIELD} text-right font-bold`} />
              <select aria-label="Payment method" value={r.method} onChange={e => patchReceipt(r.id, { method: e.target.value })} className={FIELD}>
                {Array.from(new Set([...CLIENT_PAYMENT_METHODS, r.method])).map(m => <option key={m}>{m}</option>)}
              </select>
              <input aria-label="Reference" value={r.reference || ''} onChange={e => patchReceipt(r.id, { reference: e.target.value || undefined })} placeholder="UTR / cheque no." className={FIELD} />
              <button type="button" aria-label="Remove payment" onClick={() => setReceipts(list => list.filter(item => item.id !== r.id))} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button>
              {r.recordedBy && r.recordedAt && <small className="col-span-full text-slate-500">Entered by {r.recordedBy} · {new Date(r.recordedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>}
            </div>
          ))}
        </section>

        <section className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">Instalment plan <small className="font-normal text-slate-500">optional</small></h4>
              <p className="text-xs text-slate-500">What the client agreed to pay and by when. Payments settle the earliest one first.</p>
            </div>
            <button type="button" className={ADD} onClick={() => setPlan(list => [...list, { id: makeId(), label: `Instalment ${list.length + 1}`, amount: roundMoney(Math.max(0, sale.total - planned)), dueDate: '' }])}><Plus size={13} /> Add</button>
          </div>
          {plan.map(i => (
            <div key={i.id} className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[1fr_110px_140px_32px]">
              <input aria-label="Instalment name" required value={i.label} onChange={e => patchPlan(i.id, { label: e.target.value })} className={FIELD} />
              <input aria-label="Instalment amount" type="number" min="0.01" step="0.01" required value={i.amount || ''} onChange={e => patchPlan(i.id, { amount: Number(e.target.value) })} className={`${FIELD} text-right font-bold`} />
              <input aria-label="Due date" type="date" required value={i.dueDate} onChange={e => patchPlan(i.id, { dueDate: e.target.value })} className={FIELD} />
              <button type="button" aria-label="Remove instalment" onClick={() => setPlan(list => list.filter(item => item.id !== i.id))} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={14} /></button>
            </div>
          ))}
          {plan.length > 0 && <p className="text-right text-xs text-slate-500">Planned {money(planned)} of {money(sale.total)}</p>}
        </section>

        {problem && <p role="alert" className="rounded-lg bg-amber-50 p-2.5 text-xs font-bold text-amber-800">{problem}</p>}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={close} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700">Cancel</button>
          <button type="submit" disabled={Boolean(problem) || saving} className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--brand-blue-hover)] disabled:opacity-50"><Check size={14} /> Save</button>
        </div>
      </form>
    </div>
  );
}
