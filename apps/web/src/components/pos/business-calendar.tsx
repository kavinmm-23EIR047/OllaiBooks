'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, Eye, Pin, PinOff, Plus, Receipt, Star, Trash2, Truck } from 'lucide-react';

export type CalendarEventKind = 'important' | 'event' | 'festival' | 'supplier' | 'reminder';

export interface CalendarEvent {
  id: string;
  title: string;
  startsAt: string;
  note?: string;
  kind?: CalendarEventKind;
  important?: boolean;
  allDay?: boolean;
}

export interface CalendarDelivery {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  title: string;
  subtitle?: string;
  balanceDue?: number;
  total?: number;
  itemCount?: number;
  source: 'shop' | 'website';
}

const KIND_LABEL: Record<CalendarEventKind, string> = {
  important: 'Important',
  event: 'Event / order booking',
  festival: 'Festival / holiday',
  supplier: 'Supplier / payment',
  reminder: 'Reminder',
};

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function ymd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayOf(iso: string) {
  // Event times are stored as ISO; show them on the local calendar day
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : ymd(new Date(iso));
}

export function BusinessCalendar({
  events,
  deliveries,
  money,
  onAdd,
  onDelete,
  onTogglePin,
  onOpenDelivery,
  onOpenBill,
}: {
  events: CalendarEvent[];
  deliveries: CalendarDelivery[];
  money: (n: number) => string;
  onAdd: (event: CalendarEvent) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onOpenDelivery?: (delivery: CalendarDelivery) => void;
  onOpenBill?: (delivery: CalendarDelivery) => void;
}) {
  const today = ymd(new Date());
  const [month, setMonth] = React.useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selected, setSelected] = React.useState(today);
  const [form, setForm] = React.useState({ title: '', time: '', kind: 'important' as CalendarEventKind, note: '', pinned: true });

  const eventsByDay = React.useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) {
      const key = dayOf(e.startsAt);
      map.set(key, [...(map.get(key) || []), e]);
    }
    return map;
  }, [events]);

  const deliveriesByDay = React.useMemo(() => {
    const map = new Map<string, CalendarDelivery[]>();
    for (const d of deliveries) map.set(d.date, [...(map.get(d.date) || []), d]);
    return map;
  }, [deliveries]);

  // 6-week grid starting on Monday
  const cells = React.useMemo(() => {
    const first = new Date(month);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - offset);
    return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  }, [month]);

  const pinnedUpcoming = events
    .filter((e) => (e.important || e.kind === 'important') && dayOf(e.startsAt) >= today)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, 8);

  const dayEvents = (eventsByDay.get(selected) || []).slice().sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const dayDeliveries = deliveriesByDay.get(selected) || [];
  const selectedLabel = new Date(`${selected}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const [y, m, d] = selected.split('-').map(Number);
    const [hh, mm] = (form.time || '09:00').split(':').map(Number);
    onAdd({
      id: '',
      title: form.title.trim(),
      startsAt: new Date(y, m - 1, d, hh || 0, mm || 0).toISOString(),
      note: form.note.trim() || undefined,
      kind: form.kind,
      important: form.pinned || form.kind === 'important',
      allDay: !form.time,
    });
    setForm({ title: '', time: '', kind: form.kind, note: '', pinned: form.pinned });
  };

  return (
    <div className="pos-cal">
      <div className="pos-data-card pos-cal-month">
        <div className="pos-cal-head">
          <button type="button" className="pos-row-action" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
          <h2>{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2>
          <button type="button" className="pos-row-action" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
          <button type="button" className="pos-secondary-action ml-auto" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(today); }}>Today</button>
        </div>
        <div className="pos-cal-legend">
          <span><i className="pin" /> Pinned / important</span>
          <span><i className="del" /> Deliveries</span>
          <span><i className="evt" /> Events &amp; reminders</span>
        </div>
        <div className="pos-cal-grid" role="grid">
          {WEEKDAYS.map((d) => <div key={d} className="pos-cal-wd">{d}</div>)}
          {cells.map((date) => {
            const key = ymd(date);
            const dayE = eventsByDay.get(key) || [];
            const dayD = deliveriesByDay.get(key) || [];
            const pinned = dayE.filter((e) => e.important || e.kind === 'important');
            const inMonth = date.getMonth() === month.getMonth();
            return (
              <button
                key={key}
                type="button"
                role="gridcell"
                aria-selected={key === selected}
                aria-label={`${date.toDateString()}: ${dayD.length} deliveries, ${dayE.length} events`}
                className={`pos-cal-day${inMonth ? '' : ' out'}${key === today ? ' today' : ''}${key === selected ? ' sel' : ''}${pinned.length ? ' pinned' : ''}`}
                onClick={() => setSelected(key)}
              >
                <span className="num">{date.getDate()}</span>
                <span className="chips">
                  {pinned.slice(0, 1).map((e) => <em key={e.id} className="pin" title={e.title}>{e.title}</em>)}
                  {dayD.length > 0 && <em className="del">{dayD.length} deliver{dayD.length === 1 ? 'y' : 'ies'}</em>}
                  {dayE.length - pinned.slice(0, 1).length > 0 && <em className="evt">+{dayE.length - pinned.slice(0, 1).length}</em>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pos-cal-side">
        <div className="pos-data-card pos-cal-day-card">
          <div className="pos-data-heading"><div><h2>{selected === today ? 'Today' : selectedLabel}</h2><span>{selected === today ? selectedLabel : `${dayDeliveries.length} deliveries · ${dayEvents.length} events`}</span></div></div>
          <div className="space-y-3 p-4 pt-0 text-xs">
            {dayDeliveries.length > 0 && (
              <div className="space-y-1.5">
                <b className="pos-cal-sub"><Truck size={13} /> Deliveries</b>
                {dayDeliveries.map((d) => (
                  <div key={d.id} className="pos-cal-delivery">
                    <button type="button" className="pos-cal-item del w-full text-left" onClick={() => onOpenDelivery?.(d)} title="Open full order details">
                      <div className="min-w-0">
                        <b>{d.title}</b>
                        <small>{[d.source === 'website' ? 'Website order' : 'Shop pre-order', d.itemCount ? `${d.itemCount} item${d.itemCount === 1 ? '' : 's'}` : '', d.total ? money(d.total) : ''].filter(Boolean).join(' · ')}</small>
                        {d.subtitle && <small>{d.subtitle}</small>}
                      </div>
                      {d.balanceDue ? <span className="due">Due {money(d.balanceDue)}</span> : <span className="ok">Paid</span>}
                    </button>
                    <div className="pos-cal-delivery-actions">
                      <button type="button" onClick={() => onOpenDelivery?.(d)}><Eye size={13} /> Order details</button>
                      <button type="button" onClick={() => onOpenBill?.(d)}><Receipt size={13} /> Bill</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-1.5">
              <b className="pos-cal-sub"><Star size={13} /> Events</b>
              {dayEvents.length ? dayEvents.map((e) => {
                const pinned = e.important || e.kind === 'important';
                return (
                  <div key={e.id} className={`pos-cal-item ${pinned ? 'pin' : 'evt'}`}>
                    <div className="min-w-0">
                      <b>{e.title}</b>
                      <small>{e.allDay ? 'All day' : new Date(e.startsAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}{e.kind ? ` · ${KIND_LABEL[e.kind]}` : ''}{e.note ? ` · ${e.note}` : ''}</small>
                    </div>
                    <div className="flex flex-none gap-1">
                      <button type="button" className="pos-row-action" title={pinned ? 'Unpin' : 'Pin as important'} aria-label={pinned ? `Unpin ${e.title}` : `Pin ${e.title}`} onClick={() => onTogglePin(e.id)}>{pinned ? <PinOff size={14} /> : <Pin size={14} />}</button>
                      <button type="button" className="pos-row-action" title="Delete" aria-label={`Delete ${e.title}`} onClick={() => onDelete(e.id)}><Trash2 size={14} /></button>
                    </div>
                  </div>
                );
              }) : <p className="text-slate-500">Nothing planned. Add an event below.</p>}
            </div>

            <form onSubmit={add} className="pos-cal-form">
              <b className="pos-cal-sub"><Plus size={13} /> Add to {selected === today ? 'today' : new Date(`${selected}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</b>
              <input required maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Diwali bulk order, supplier payment, wedding cake" />
              <div className="grid grid-cols-2 gap-2">
                <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as CalendarEventKind })}>
                  {(Object.keys(KIND_LABEL) as CalendarEventKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                </select>
                <input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} aria-label="Time (optional)" />
              </div>
              <input maxLength={240} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note (optional)" />
              <label className="flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={form.pinned || form.kind === 'important'} disabled={form.kind === 'important'} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
                <Pin size={13} /> Pin as important date
              </label>
              <button type="submit" className="pos-primary-action justify-center"><Plus size={14} /> Save to calendar</button>
            </form>
          </div>
        </div>

        <div className="pos-data-card">
          <div className="pos-data-heading"><div><h2>Pinned dates</h2><span>Upcoming important days</span></div><Pin size={18} /></div>
          <div className="space-y-1.5 p-4 pt-0 text-xs">
            {pinnedUpcoming.length ? pinnedUpcoming.map((e) => (
              <button key={e.id} type="button" className="pos-cal-item pin w-full text-left" onClick={() => { const d = new Date(e.startsAt); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(dayOf(e.startsAt)); }}>
                <div className="min-w-0"><b>{e.title}</b><small>{new Date(e.startsAt).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}{e.note ? ` · ${e.note}` : ''}</small></div>
              </button>
            )) : <p className="text-slate-500">No pinned dates yet. Pin festivals, bulk orders and payment due dates so you never miss them.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
