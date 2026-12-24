import { X } from 'lucide-react';
import { customerLabel, money } from '../pos-shared';
import { localDate } from '@/lib/software-business';
import type { Pos } from '../use-offline-pos';

/** Collect part or all of the balance due on a bill. */
export function CollectBalanceModal({ pos }: { pos: Pos }) {
  const {
    collectBalanceSale, setCollectBalanceSale, collectBalanceMethod, setCollectBalanceMethod,
    collectBalanceAmount, setCollectBalanceAmount, settlePreorderBalance,
    collectBalanceDate, setCollectBalanceDate, collectBalanceReference, setCollectBalanceReference,
  } = pos;
  if (!collectBalanceSale) return null;
  return (
    <div
      className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) setCollectBalanceSale(null); }}
    >
      <form
        onSubmit={settlePreorderBalance}
        role="dialog"
        aria-modal="true"
        aria-label="Collect balance"
        className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 text-xs"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Collect Balance</h3>
            <p className="text-slate-500">{collectBalanceSale.number} · {customerLabel(collectBalanceSale.customer)}</p>
          </div>
          <button type="button" onClick={() => setCollectBalanceSale(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
            <span className="block text-[10px] text-slate-500">Total</span>
            <b className="text-slate-900">{money(collectBalanceSale.total)}</b>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2">
            <span className="block text-[10px] text-emerald-700">Paid</span>
            <b className="text-emerald-700">{money(collectBalanceSale.paid)}</b>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2">
            <span className="block text-[10px] text-amber-700">Balance</span>
            <b className="text-amber-700">{money(collectBalanceSale.balanceDue ?? Math.max(0, collectBalanceSale.total - collectBalanceSale.paid))}</b>
          </div>
        </div>
        <label className="block space-y-1">
          <span className="font-bold text-slate-700">Amount to collect now (₹)</span>
          <input
            type="number"
            required
            min="0.01"
            step="0.01"
            max={collectBalanceSale.balanceDue ?? Math.max(0, collectBalanceSale.total - collectBalanceSale.paid)}
            value={collectBalanceAmount}
            onChange={e => setCollectBalanceAmount(e.target.value === '' ? '' : Number(e.target.value))}
            className="h-9 w-full rounded-lg border border-slate-300 px-3 font-bold text-slate-900"
          />
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {['UPI', 'Cash', 'Card', 'Bank transfer', 'Cheque'].map(m => (
            <button
              key={m}
              type="button"
              onClick={() => setCollectBalanceMethod(m)}
              className={`rounded-lg border py-2 font-bold ${collectBalanceMethod === m ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]' : 'border-slate-300 bg-white text-slate-700'}`}
            >
              {m}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Received on</span>
            <input type="date" required max={localDate(new Date())} value={collectBalanceDate} onChange={e => setCollectBalanceDate(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 px-2 text-slate-900" />
          </label>
          <label className="block space-y-1">
            <span className="font-bold text-slate-700">Reference</span>
            <input value={collectBalanceReference} onChange={e => setCollectBalanceReference(e.target.value)} placeholder="UTR / cheque no." className="h-9 w-full rounded-lg border border-slate-300 px-2 text-slate-900" />
          </label>
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onClick={() => setCollectBalanceSale(null)} className="rounded-lg border border-slate-300 px-3 py-2 font-bold text-slate-700">Cancel</button>
          <button type="submit" className="rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white hover:bg-[var(--brand-blue-hover)]">Collect & Update Bill</button>
        </div>
      </form>
    </div>
  );
}
