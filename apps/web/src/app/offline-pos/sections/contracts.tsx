import { CalendarClock, Pencil, Plus, ReceiptText, Trash2, X } from 'lucide-react';
import * as React from 'react';
import {
  BILLING_CYCLES, billedPeriods, localDate, monthlyValue, nextPeriod, type BillingCycle, type ServiceContract,
} from '@/lib/software-business';
import { GSTIN_PATTERN, money, roundMoney } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

const dayLabel = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const FIELD = 'mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900';
const LABEL = 'text-xs font-bold text-slate-700';

type Draft = { id?: string; kind: ServiceContract['kind']; client: string; phone: string; gstin: string; title: string; amount: number | ''; cycle: BillingCycle; nextDue: string; status: ServiceContract['status'] };

/** Subscriptions and maintenance (AMC) agreements: what is due and one-tap invoicing. */
export function ContractsSection({ pos }: { pos: Pos }) {
  const { contracts, sales, saveContract, deleteContract, billContract, notify } = pos;
  const today = localDate(new Date());
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const periods = React.useMemo(() => billedPeriods(sales), [sales]);
  const rows = React.useMemo(() => contracts.filter(c => !c.deletedAt)
    .map(contract => ({ contract, billed: periods.get(contract.id) || 0, next: nextPeriod(contract, periods.get(contract.id) || 0) }))
    .sort((a, b) => Number(b.contract.status === 'active') - Number(a.contract.status === 'active') || a.next.from.localeCompare(b.next.from)), [contracts, periods]);
  const active = rows.filter(r => r.contract.status === 'active');
  const due = active.filter(r => r.next.from <= today);
  const monthly = (kind: ServiceContract['kind']) => roundMoney(active.filter(r => r.contract.kind === kind).reduce((sum, r) => sum + monthlyValue(r.contract), 0));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const client = draft.client.trim();
    const title = draft.title.trim();
    const gstin = draft.gstin.trim().toUpperCase();
    const amount = roundMoney(Number(draft.amount) || 0);
    if (!client || !title || amount <= 0 || !draft.nextDue) return;
    if (gstin && !GSTIN_PATTERN.test(gstin)) { notify('warning', 'Check the client GSTIN', 'A GSTIN has 15 characters, like 33ABCDE1234F1Z5.'); return; }
    const existing = rows.find(r => r.contract.id === draft.id);
    // Same date and cycle: keep counting from the original start, so month-end dates don't drift.
    const keepStart = existing && existing.next.from === draft.nextDue && existing.contract.cycle === draft.cycle;
    saveContract({
      id: draft.id, kind: draft.kind, client, phone: draft.phone.trim(), gstin: gstin || undefined, title, amount, cycle: draft.cycle, status: draft.status,
      firstDueDate: keepStart ? existing.contract.firstDueDate : draft.nextDue,
      billedBefore: keepStart ? existing.contract.billedBefore : existing?.billed || 0,
    });
    setDraft(null);
  };
  const edit = ({ contract: c, next }: typeof rows[number]) => setDraft({ id: c.id, kind: c.kind, client: c.client, phone: c.phone, gstin: c.gstin || '', title: c.title, amount: c.amount, cycle: c.cycle, nextDue: next.from, status: c.status });
  const patch = (change: Partial<Draft>) => setDraft(current => current && { ...current, ...change });

  return (
    <section className="pos-section space-y-4">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow"><CalendarClock size={14} /> REPEAT BILLING</div>
          <h1>Subscriptions &amp; AMC<span>.</span></h1>
          <p>Product subscriptions and maintenance agreements, with the next invoice date for each client.</p>
        </div>
        <button type="button" className="pos-primary-action" onClick={() => setDraft({ kind: 'subscription', client: '', phone: '', gstin: '', title: '', amount: '', cycle: 'monthly', nextDue: today, status: 'active' })}><Plus size={16} /> Add agreement</button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          ['Active agreements', String(active.length)],
          ['To invoice now', `${due.length} · ${money(due.reduce((sum, r) => sum + r.contract.amount, 0))}`],
          ['Subscriptions per month', money(monthly('subscription'))],
          ['Maintenance per month', money(monthly('maintenance'))],
        ] as const).map(([label, value]) => <div key={label} className="rounded-xl border border-slate-200 bg-white p-4"><span className="text-xs font-bold text-slate-500">{label}</span><b className="mt-1 block text-xl tabular-nums text-slate-900">{value}</b></div>)}
      </div>

      {draft && (
        <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between"><b className="text-sm text-slate-900">{draft.id ? 'Edit agreement' : 'New agreement'}</b><button type="button" aria-label="Close" onClick={() => setDraft(null)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={16} /></button></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className={LABEL}>Type<select value={draft.kind} onChange={e => patch({ kind: e.target.value as Draft['kind'] })} className={FIELD}><option value="subscription">Subscription</option><option value="maintenance">Maintenance / AMC</option></select></label>
            <label className={LABEL}>Client name *<input required value={draft.client} onChange={e => patch({ client: e.target.value })} className={FIELD} /></label>
            <label className={LABEL}>Client phone<input inputMode="tel" value={draft.phone} onChange={e => patch({ phone: e.target.value })} className={FIELD} /></label>
            <label className={LABEL}>Product or service *<input required value={draft.title} onChange={e => patch({ title: e.target.value })} placeholder="e.g. CRM yearly plan" className={FIELD} /></label>
            <label className={LABEL}>Amount per cycle (₹) *<input required type="number" min="0.01" step="0.01" value={draft.amount} onChange={e => patch({ amount: e.target.value === '' ? '' : Number(e.target.value) })} className={FIELD} /></label>
            <label className={LABEL}>Billed<select value={draft.cycle} onChange={e => patch({ cycle: e.target.value as BillingCycle })} className={FIELD}>{BILLING_CYCLES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
            <label className={LABEL}>Next invoice date *<input required type="date" value={draft.nextDue} onChange={e => patch({ nextDue: e.target.value })} className={FIELD} /></label>
            <label className={LABEL}>Client GSTIN<input value={draft.gstin} onChange={e => patch({ gstin: e.target.value })} className={FIELD} /></label>
            <label className={LABEL}>Status<select value={draft.status} onChange={e => patch({ status: e.target.value as Draft['status'] })} className={FIELD}><option value="active">Active</option><option value="paused">Paused</option><option value="ended">Ended</option></select></label>
          </div>
          <div className="mt-3 flex justify-end"><button type="submit" className="pos-primary-action">Save agreement</button></div>
        </form>
      )}

      <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {!rows.length && <p className="px-4 py-10 text-center text-sm text-slate-500">No agreements yet. Add one to see when each client’s next invoice is due.</p>}
        {rows.map(row => {
          const { contract: c, next, billed } = row;
          const isDue = c.status === 'active' && next.from <= today;
          return (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <b className="block text-sm text-slate-900">{c.client} · {c.title}</b>
                <span className="text-xs text-slate-500">{c.kind === 'subscription' ? 'Subscription' : 'Maintenance / AMC'} · {BILLING_CYCLES.find(b => b.id === c.cycle)?.label} · {billed} invoiced</span>
              </div>
              <div className="text-right"><b className="block text-sm tabular-nums text-slate-900">{money(c.amount)}</b><span className={`text-xs ${isDue ? 'font-bold text-rose-700' : 'text-slate-500'}`}>{c.status === 'active' ? `${isDue ? 'Invoice due' : 'Next invoice'} ${dayLabel(next.from)}` : c.status === 'paused' ? 'Paused' : 'Ended'}</span></div>
              <div className="flex items-center gap-1">
                {c.status === 'active' && <button type="button" className={isDue ? 'pos-primary-action' : 'pos-secondary-action'} onClick={() => billContract(c)}><ReceiptText size={14} /> Create invoice</button>}
                <button type="button" aria-label={`Edit ${c.title}`} onClick={() => edit(row)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><Pencil size={15} /></button>
                <button type="button" aria-label={`Delete ${c.title}`} onClick={() => { if (window.confirm(`Delete the agreement “${c.title}” for ${c.client}? Its invoices are kept.`)) deleteContract(c.id); }} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 size={15} /></button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
