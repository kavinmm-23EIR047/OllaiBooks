'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, Pin, PinOff, Plus, Trash2, X } from 'lucide-react';
import { t, useLanguage } from '@/app/offline-pos/language';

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

function ymd(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function dayOf(iso: string) {
  // Event times are stored as ISO; show them on the local calendar day
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : ymd(new Date(iso));
}

const isPinned = (event: CalendarEvent) => Boolean(event.important || event.kind === 'important');
const EMPTY_FORM = { title: '', time: '', kind: 'reminder' as CalendarEventKind, note: '', pinned: true };

/** Month at the top, the chosen day under it, then what comes next. */
export function BusinessCalendar({ events, deliveries, money, onAdd, onDelete, onTogglePin, onOpenDelivery, onOpenBill, onFormOpen }: {
  events: CalendarEvent[];
  deliveries: CalendarDelivery[];
  money: (n: number) => string;
  onAdd: (event: CalendarEvent) => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onOpenDelivery?: (delivery: CalendarDelivery) => void;
  onOpenBill?: (delivery: CalendarDelivery) => void;
  onFormOpen?: (open: boolean) => void;
}) {
  const locale = `${useLanguage()}-IN`;
  const today = ymd(new Date());
  const [month, setMonth] = React.useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selected, setSelected] = React.useState(today);
  const [adding, setAdding] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const openForm = (open: boolean) => { setAdding(open); onFormOpen?.(open); if (!open) setForm(EMPTY_FORM); };

  const eventsByDay = React.useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const e of events) map.set(dayOf(e.startsAt), [...(map.get(dayOf(e.startsAt)) || []), e]);
    return map;
  }, [events]);
  const deliveriesByDay = React.useMemo(() => {
    const map = new Map<string, CalendarDelivery[]>();
    for (const d of deliveries) map.set(d.date, [...(map.get(d.date) || []), d]);
    return map;
  }, [deliveries]);

  // Whole weeks from Monday, only as many as the month needs.
  const cells = React.useMemo(() => {
    const offset = (month.getDay() + 6) % 7;
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - offset + i));
  }, [month]);

  const next = React.useMemo(() => [
    ...deliveries.filter(d => d.date > today).map(d => ({ key: `d:${d.id}`, day: d.date, title: d.title, tone: 'del' })),
    ...events.filter(e => dayOf(e.startsAt) > today).map(e => ({ key: `e:${e.id}`, day: dayOf(e.startsAt), title: e.title, tone: isPinned(e) ? 'pin' : 'evt' })),
  ].sort((a, b) => a.day.localeCompare(b.day)).slice(0, 5), [deliveries, events, today]);

  const dayEvents = (eventsByDay.get(selected) || []).slice().sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const dayDeliveries = deliveriesByDay.get(selected) || [];
  const label = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00`).toLocaleDateString(locale, options);
  const goTo = (day: string) => { const d = new Date(`${day}T00:00:00`); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(day); };
  const turn = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));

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
    openForm(false);
  };

  return (
    <div className="db-card cal">
      <header>
        <h2>{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</h2>
        {(selected !== today || month.getMonth() !== new Date().getMonth()) && <button type="button" onClick={() => goTo(today)}>{t('Today')}</button>}
        <button type="button" className="icon" aria-label="Previous month" onClick={() => turn(-1)}><ChevronLeft size={18} /></button>
        <button type="button" className="icon" aria-label="Next month" onClick={() => turn(1)}><ChevronRight size={18} /></button>
      </header>
      <div className="cal-grid">
        {cells.slice(0, 7).map(date => <span key={date.getDay()}>{date.toLocaleDateString(locale, { weekday: 'narrow' })}</span>)}
        {cells.map(date => {
          const key = ymd(date);
          const list = eventsByDay.get(key) || [];
          const due = deliveriesByDay.get(key)?.length || 0;
          const pinned = list.some(isPinned);
          return (
            <button
              key={key} type="button" aria-pressed={key === selected}
              aria-label={`${date.toDateString()}: ${due} deliveries, ${list.length} events`}
              className={`${date.getMonth() === month.getMonth() ? '' : 'out'}${key === today ? ' today' : ''}${key === selected ? ' sel' : ''}`}
              onClick={() => { if (adding) openForm(false); setSelected(key); }}
            >
              {date.getDate()}
              <i>{pinned && <em className="pin" />}{due > 0 && <em className="del" />}{list.some(e => !isPinned(e)) && <em className="evt" />}</i>
            </button>
          );
        })}
      </div>
      <p className="cal-key"><span><em className="del" />{t('Delivery')}</span><span><em className="pin" />{t('Important')}</span><span><em className="evt" />{t('Reminder')}</span></p>

      <div className="cal-day">
        <h3>{selected === today ? `${t('Today')}, ` : ''}{label(selected, { weekday: selected === today ? undefined : 'short', day: 'numeric', month: 'long' })}</h3>
        <button type="button" className={adding ? 'pos-secondary-action' : 'pos-primary-action'} aria-expanded={adding} onClick={() => openForm(!adding)}>{adding ? <><X size={14} /> {t('Cancel')}</> : <><Plus size={14} /> {t('Add reminder')}</>}</button>
      </div>
      {adding && (
        <form onSubmit={add} className="cal-form">
          <label>{t('What is it?')}<input required autoFocus maxLength={100} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="Wedding cake for Priya" /></label>
          <div>
            <label>{t('Type')}<select value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value as CalendarEventKind })}>{(Object.keys(KIND_LABEL) as CalendarEventKind[]).map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</select></label>
            <label>{t('Time')}<input type="time" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} /></label>
          </div>
          <label>{t('Note')}<input maxLength={240} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={form.pinned || form.kind === 'important'} disabled={form.kind === 'important'} onChange={e => setForm({ ...form, pinned: e.target.checked })} /> {t('Mark as important')}</label>
          <button type="submit" className="pos-primary-action">{t('Save')}</button>
        </form>
      )}
      <ul className="cal-list">
        {dayDeliveries.map(d => (
          <li key={d.id} className="del">
            <span><b>{d.title}</b><small>{[d.source === 'website' ? 'Website order' : 'Shop pre-order', d.itemCount ? `${d.itemCount} item${d.itemCount === 1 ? '' : 's'}` : '', d.total ? money(d.total) : ''].filter(Boolean).join(' · ')}</small>{d.subtitle && <small>{d.subtitle}</small>}</span>
            <mark className={d.balanceDue ? 'due' : ''}>{d.balanceDue ? `Due ${money(d.balanceDue)}` : 'Paid'}</mark>
            <div><button type="button" onClick={() => onOpenDelivery?.(d)}>Order details</button><button type="button" onClick={() => onOpenBill?.(d)}>{t('View bill')}</button></div>
          </li>
        ))}
        {dayEvents.map(e => (
          <li key={e.id} className={isPinned(e) ? 'pin' : 'evt'}>
            <span><b>{e.title}</b><small>{[e.allDay ? '' : new Date(e.startsAt).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }), e.kind && e.kind !== 'reminder' ? KIND_LABEL[e.kind] : '', e.note].filter(Boolean).join(' · ') || 'All day'}</small></span>
            <button type="button" className="icon" title={isPinned(e) ? 'Not important' : 'Mark as important'} aria-label={isPinned(e) ? `Unpin ${e.title}` : `Pin ${e.title}`} onClick={() => onTogglePin(e.id)}>{isPinned(e) ? <PinOff size={15} /> : <Pin size={15} />}</button>
            <button type="button" className="icon" title="Delete" aria-label={`Delete ${e.title}`} onClick={() => onDelete(e.id)}><Trash2 size={15} /></button>
          </li>
        ))}
        {!dayDeliveries.length && !dayEvents.length && !adding && <li className="none">{t('Nothing planned for this day.')}</li>}
      </ul>

      {next.length > 0 && (
        <>
          <h3 className="cal-next">{t('Coming up')}</h3>
          <ul className="cal-soon">
            {next.map(item => (
              <li key={item.key}><button type="button" onClick={() => goTo(item.day)}><em className={item.tone} /><span>{item.title}</span><small>{label(item.day, { day: 'numeric', month: 'short' })}</small></button></li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
