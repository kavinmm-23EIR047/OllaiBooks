import { ClipboardCheck, Pencil, Plus, Trash2, X } from 'lucide-react';
import * as React from 'react';
import { sopTemplates, type SopFrequency } from '@/lib/business-domains';
import { live, sopStatus, type SopChecklist } from '@/lib/business-books';
import { dayLabel, localDate } from '@/lib/software-business';
import type { Pos } from '../use-offline-pos';

const FREQUENCY: Record<SopFrequency, string> = { daily: 'Every day', weekly: 'Every week', monthly: 'Every month' };
const field = 'mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900';
const periodLabel = (period: string) => (period.endsWith('-week') ? `Week of ${dayLabel(period.slice(0, 10))}` : period.length === 7 ? dayLabel(`${period}-01`).slice(3) : dayLabel(period));

/** Standard work checklists for the shop: what is due now, and what was done before. */
export function SopSection({ pos }: { pos: Pos }) {
  const { tab, books, bookActions, industry } = pos;
  const [doneBy, setDoneBy] = React.useState('');
  const [form, setForm] = React.useState<{ id?: string; title: string; area: string; frequency: SopFrequency; steps: string } | null>(null);
  const today = localDate(new Date());
  const rows = React.useMemo(() => sopStatus(books, today), [books, today]);
  const history = React.useMemo(() => {
    const names = new Map(books.sops.map(sop => [sop.id, sop]));
    return live(books.sopRuns).filter(run => run.done.length && names.has(run.sopId)).sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)).slice(0, 30).map(run => ({ run, sop: names.get(run.sopId)! }));
  }, [books]);
  if (tab !== 'sop') return null;

  const edit = (sop: SopChecklist) => setForm({ id: sop.id, title: sop.title, area: sop.area, frequency: sop.frequency, steps: sop.steps.join('\n') });
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const steps = Array.from(new Set(form.steps.split('\n').map(step => step.trim()).filter(Boolean)));
    if (!form.title.trim() || !steps.length) { pos.notify('warning', 'Checklist not complete', 'Enter a name and at least one step.'); return; }
    bookActions.saveSop({ ...(form.id ? { id: form.id } : {}), title: form.title.trim(), area: form.area.trim() || 'General', frequency: form.frequency, steps });
    setForm(null);
  };
  const finished = rows.filter(row => row.complete).length;

  return (
    <section className="pos-section space-y-4">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow"><ClipboardCheck size={14} /> DAILY WORK</div>
          <h1>SOP Checklists<span>.</span></h1>
          <p>{rows.length ? `${finished} of ${rows.length} checklists finished for now.` : 'Standard steps your staff follow every day, week and month.'}</p>
        </div>
        <button type="button" className="pos-primary-action" onClick={() => setForm({ title: '', area: '', frequency: 'daily', steps: '' })}><Plus size={15} /> New checklist</button>
      </div>

      {form && (
        <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between"><b className="text-sm text-slate-900">{form.id ? 'Edit checklist' : 'New checklist'}</b><button type="button" aria-label="Close" onClick={() => setForm(null)} className="p-1 text-slate-500"><X size={16} /></button></div>
          <div className="grid gap-3 text-xs font-bold text-slate-700 sm:grid-cols-3">
            <label>Name *<input required autoFocus maxLength={80} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="e.g. Open the shop" className={field} /></label>
            <label>Area<input maxLength={40} value={form.area} onChange={event => setForm({ ...form, area: event.target.value })} placeholder="e.g. Kitchen" className={field} /></label>
            <label>How often<select value={form.frequency} onChange={event => setForm({ ...form, frequency: event.target.value as SopFrequency })} className={field}>{(Object.keys(FREQUENCY) as SopFrequency[]).map(id => <option key={id} value={id}>{FREQUENCY[id]}</option>)}</select></label>
            <label className="sm:col-span-3">Steps * <span className="font-normal text-slate-500">(one on each line)</span><textarea required rows={5} value={form.steps} onChange={event => setForm({ ...form, steps: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-900" /></label>
          </div>
          <div className="mt-3 flex justify-end gap-2"><button type="button" className="pos-secondary-action" onClick={() => setForm(null)}>Cancel</button><button type="submit" className="pos-primary-action">Save checklist</button></div>
        </form>
      )}

      {!rows.length && !form && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
          <b className="block text-sm text-slate-900">No checklists yet</b>
          <p className="mt-1 text-sm text-slate-500">Start with ready checklists for {industry.title}, then change them to match your shop.</p>
          <button type="button" className="pos-primary-action mt-4" onClick={() => bookActions.addSopTemplates(sopTemplates(industry.key))}>Add ready checklists</button>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <label className="flex max-w-xs items-center gap-2 text-xs font-bold text-slate-700">Done by<input list="sop-staff" value={doneBy} onChange={event => setDoneBy(event.target.value)} placeholder="Staff name" className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900" /></label>
          <datalist id="sop-staff">{live(books.staff).map(staff => <option key={staff.id} value={staff.name} />)}</datalist>
          <div className="grid gap-3 lg:grid-cols-2">
            {rows.map(({ sop, period, run, done, complete }) => (
              <article key={sop.id} className={`rounded-xl border bg-white p-4 shadow-sm ${complete ? 'border-emerald-300' : 'border-slate-200'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div><b className="block text-sm text-slate-900">{sop.title}</b><span className="text-xs text-slate-500">{sop.area} · {FREQUENCY[sop.frequency]} · {periodLabel(period)}</span></div>
                  <div className="flex items-center">
                    <span className={`mr-1 text-xs font-bold tabular-nums ${complete ? 'text-emerald-700' : 'text-slate-600'}`}>{done}/{sop.steps.length}</span>
                    <button type="button" title="Edit checklist" aria-label={`Edit ${sop.title}`} onClick={() => edit(sop)} className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700"><Pencil size={14} /></button>
                    <button type="button" title="Delete checklist" aria-label={`Delete ${sop.title}`} onClick={() => { if (window.confirm(`Delete the checklist “${sop.title}”?`)) bookActions.deleteSop(sop.id); }} className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"><Trash2 size={14} /></button>
                  </div>
                </div>
                <ul className="mt-2 space-y-0.5">
                  {sop.steps.map(step => {
                    const checked = Boolean(run?.done.includes(step));
                    return <li key={step}><label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-1 py-1.5 text-sm hover:bg-slate-50"><input type="checkbox" checked={checked} onChange={() => bookActions.toggleSopStep(sop.id, period, step, doneBy.trim())} className="mt-0.5 h-4 w-4 accent-[var(--brand-blue)]" /><span className={checked ? 'text-slate-500 line-through' : 'text-slate-800'}>{step}</span></label></li>;
                  })}
                </ul>
                {run?.doneBy && done > 0 && <p className="mt-2 text-xs text-slate-500">Last updated by {run.doneBy}</p>}
              </article>
            ))}
          </div>
        </>
      )}

      {history.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-extrabold text-slate-900">Recent work</div>
          <ul className="divide-y divide-slate-100 text-sm">
            {history.map(({ run, sop }) => {
              const done = sop.steps.filter(step => run.done.includes(step)).length;
              return <li key={run.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"><span><b className="text-slate-900">{sop.title}</b> <span className="text-xs text-slate-500">{periodLabel(run.period)}{run.doneBy ? ` · ${run.doneBy}` : ''}</span></span><span className={`text-xs font-bold ${done === sop.steps.length ? 'text-emerald-700' : 'text-amber-700'}`}>{done === sop.steps.length ? 'Finished' : `${done} of ${sop.steps.length}`}</span></li>;
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
