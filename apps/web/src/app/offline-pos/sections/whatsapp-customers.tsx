import { AlertCircle, Gift, HelpCircle, Plus, Send, Square, Star, Trash2, UserRoundCheck } from 'lucide-react';
import * as React from 'react';
import { localDate } from '@/lib/software-business';
import { seenSends } from '@/lib/whatsapp-automation';
import {
  OUTREACH_GAP_DAYS, OUTREACH_PER_DAY, outreachGroups, outreachMissing, outreachSentToday, outreachVars, readOutreach, sectorWords, type OutreachCustomer, type OutreachSettings,
} from '@/lib/whatsapp-customers';
import { whatsAppNumber, type OutreachKind } from '@/lib/whatsapp-messages';
import type { Pos } from '../use-offline-pos';

const PAGE = 50;
const GAP_MS = 60_000;
const FIELD = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900';
const KINDS: Array<{ id: OutreachKind; label: string; icon: typeof Gift }> = [
  { id: 'offer', label: 'Offers', icon: Gift },
  { id: 'review', label: 'Ask for a review', icon: Star },
  { id: 'enquiry', label: 'Asked, didn’t buy', icon: HelpCircle },
  { id: 'winback', label: 'Not seen lately', icon: UserRoundCheck },
];

/** Offers, review requests and follow-ups, only to customers who agreed to get them. */
export function WhatsAppCustomers({ pos }: { pos: Pos }) {
  const { whatsapp, whatsappAuto, sales, heldOrders, websiteOrders, shop, setShop, industry, online, notify } = pos;
  const [kind, setKind] = React.useState<OutreachKind>('offer');
  const [limit, setLimit] = React.useState(PAGE);
  const [search, setSearch] = React.useState('');
  const [queue, setQueue] = React.useState<{ kind: OutreachKind; phones: string[]; total: number } | null>(null);
  const settings = React.useMemo(() => readOutreach(shop.whatsappCustomers), [shop.whatsappCustomers]);
  const today = localDate(new Date());
  const { auto } = whatsappAuto;
  const seen = React.useMemo(() => seenSends(auto, whatsapp.log), [auto, whatsapp.log]);
  const groups = React.useMemo(
    () => outreachGroups({ sales, heldOrders, websiteOrders, settings, category: industry.key, seen, stopped: auto.stopped, today }),
    [sales, heldOrders, websiteOrders, settings, industry.key, seen, auto.stopped, today],
  );
  const left = Math.max(0, OUTREACH_PER_DAY - outreachSentToday(seen, today));
  const missing = outreachMissing(kind, settings, today);
  const rows = groups[kind].filter(person => !search.trim() || `${person.name} ${person.phone}`.toLowerCase().includes(search.trim().toLowerCase()));
  const ready = groups[kind].filter(person => person.action === 'send');
  const canSend = whatsapp.connection.state === 'connected' && online && !missing && left > 0;

  const update = (change: (current: OutreachSettings) => Partial<OutreachSettings>) =>
    setShop(prev => { const current = readOutreach(prev.whatsappCustomers); return { ...prev, whatsappCustomers: { ...current, ...change(current) } }; });
  const setting = (change: Partial<OutreachSettings>) => update(() => ({ ...change, updatedAt: new Date().toISOString() }));
  const agree = (phone: string, yes: boolean) => update(current => ({ agreed: { ...current.agreed, [phone]: { yes, at: new Date().toISOString() } } }));

  const sendTo = async (which: OutreachKind, person: OutreachCustomer) => {
    const result = await whatsapp.deliver(which, {
      ref: `${person.phone}:${today}`, label: KINDS.find(item => item.id === which)!.label, customer: person.name, phone: `+${person.phone}`,
      vars: outreachVars(which, person, settings, shop.name, industry.key, today),
    });
    if (!result.ok) notify(result.code === 'OPTED_OUT' ? 'info' : 'error', result.code === 'OPTED_OUT' ? `${person.name} replied STOP` : 'WhatsApp message not sent', result.message);
    return result;
  };

  // The queue reads the newest rules before every message, so a STOP or a removed tick counts at once.
  const latest = React.useRef({ groups, left, sendTo, canSend });
  latest.current = { groups, left, sendTo, canSend };
  React.useEffect(() => {
    if (!queue) return;
    if (!queue.phones.length) { setQueue(null); return; }
    let live = true;
    const timer = window.setTimeout(async () => {
      const now = latest.current;
      const [phone, ...rest] = queue.phones;
      const person = now.groups[queue.kind].find(item => item.phone === phone && item.action === 'send');
      if (!now.canSend) { setQueue(null); return; }
      if (person) {
        const result = await now.sendTo(queue.kind, person);
        // Anything but a problem with this one customer ends the round.
        if (live && !result.ok && result.code !== 'OPTED_OUT' && result.status !== 400) { setQueue(null); return; }
      }
      if (live) setQueue({ ...queue, phones: rest });
    }, queue.phones.length === queue.total ? 0 : GAP_MS);
    return () => { live = false; window.clearTimeout(timer); };
  }, [queue]);

  const startQueue = () => {
    const phones = ready.slice(0, left).map(person => person.phone);
    if (!phones.length || !window.confirm(`Send “${KINDS.find(item => item.id === kind)!.label}” to ${phones.length} real customer${phones.length === 1 ? '' : 's'}?\n\nOne message goes out each minute. Keep this tab open.`)) return;
    setQueue({ kind, phones, total: phones.length });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Message type">
        {KINDS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={kind === id} disabled={Boolean(queue)} onClick={() => { setKind(id); setLimit(PAGE); }}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60 ${kind === id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'}`}>
            <Icon size={15} /> {label} <span className="tabular-nums opacity-70">{groups[id].length}</span>
          </button>
        ))}
      </div>

      {kind === 'offer' && (
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-[2fr_2fr_1fr]">
          <label className="text-xs font-bold text-slate-700">Your offer<input className={FIELD} maxLength={80} value={settings.offer} placeholder="10% off this weekend" onChange={event => setting({ offer: event.target.value })} /></label>
          <label className="text-xs font-bold text-slate-700">Details (optional)<input className={FIELD} maxLength={200} value={settings.details} placeholder="On bills above ₹1,000" onChange={event => setting({ details: event.target.value })} /></label>
          <label className="text-xs font-bold text-slate-700">Last date<input type="date" className={FIELD} value={settings.validUntil} onChange={event => setting({ validUntil: event.target.value })} /></label>
        </div>
      )}
      {kind === 'review' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <label className="text-xs font-bold text-slate-700">Google review link<input type="url" className={FIELD} maxLength={300} value={settings.reviewLink} placeholder="https://g.page/r/…/review" onChange={event => setting({ reviewLink: event.target.value })} /></label>
          <p className="mt-2 text-xs text-slate-600">In your Google Business Profile, choose Ask for reviews and copy the link. Customers who bought 1 to 14 days ago are listed here.</p>
        </div>
      )}
      {kind === 'enquiry' && <AddEnquiry pos={pos} settings={settings} update={update} />}
      {kind === 'winback' && <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Customers with no bill for {sectorWords(industry.key).quietDays} days or more. The number of days fits your type of business.</p>}

      {missing && <div className="pos-int-alert warn"><AlertCircle size={16} /> {missing}</div>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3">
          <input type="search" aria-label="Search customers" placeholder="Search name or number" value={search} onChange={event => setSearch(event.target.value)} className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
          <span className="text-xs text-slate-600">{left} of {OUTREACH_PER_DAY} left today</span>
          {queue ? (
            <button type="button" className="pos-secondary-action" onClick={() => setQueue(null)}><Square size={14} /> Stop · {queue.total - queue.phones.length} of {queue.total} done</button>
          ) : (
            <button type="button" className="pos-primary-action" disabled={!canSend || !ready.length || Boolean(whatsapp.sending)} onClick={startQueue}><Send size={14} /> Send to {Math.min(left, ready.length)} ready</button>
          )}
        </div>
        {!rows.length && <p className="px-4 py-10 text-center text-sm text-slate-500">{search ? 'No customer matches.' : 'Nobody in this group now.'}</p>}
        <div className="divide-y divide-slate-100">
          {rows.slice(0, limit).map(person => (
            <div key={person.phone} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{person.name}</b><small className="text-xs text-slate-500">+{person.phone} · {person.why}</small></span>
              <small className={`text-xs ${person.action === 'send' ? 'text-emerald-700' : 'text-slate-500'}`}>{person.reason}</small>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" className="h-4 w-4" checked={Boolean(settings.agreed[person.phone]?.yes)} onChange={event => agree(person.phone, event.target.checked)} /> Agreed</label>
              <button type="button" className="pos-secondary-action" disabled={!canSend || person.action !== 'send' || Boolean(queue) || Boolean(whatsapp.sending)}
                onClick={() => void sendTo(kind, person).then(result => { if (result.ok) notify('success', 'Sent on WhatsApp', person.name); })}><Send size={14} /> Send</button>
            </div>
          ))}
        </div>
      </div>
      {rows.length > limit && <button type="button" className="pos-secondary-action" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
      <div className="pos-int-alert warn"><AlertCircle size={16} /><span>Tick “Agreed” only when the customer said yes to such messages. A failed website order can get one message about that order without the tick. Promotions are the most common reason WhatsApp blocks a number, so each customer gets at most one in {OUTREACH_GAP_DAYS} days.</span></div>
    </div>
  );
}

function AddEnquiry({ pos, settings, update }: { pos: Pos; settings: OutreachSettings; update: (change: (current: OutreachSettings) => Partial<OutreachSettings>) => void }) {
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [interest, setInterest] = React.useState('');
  const [agreed, setAgreed] = React.useState(false);
  const number = whatsAppNumber(phone);
  const today = localDate(new Date());
  const fresh = settings.enquiries.filter(item => !item.deleted).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  const add = (event: React.FormEvent) => {
    event.preventDefault();
    if (!number) return;
    const at = new Date().toISOString();
    update(current => ({
      enquiries: [...current.enquiries.filter(item => whatsAppNumber(item.phone) !== number || item.deleted), { id: `${Date.now().toString(36)}-${number.slice(-4)}`, name: name.trim(), phone: phone.trim(), interest: interest.trim(), at: today, updatedAt: at }].slice(-1000),
      ...(agreed ? { agreed: { ...current.agreed, [number]: { yes: true, at } } } : {}),
    }));
    pos.notify('success', 'Enquiry saved', 'You can follow up from tomorrow.');
    setName(''); setPhone(''); setInterest(''); setAgreed(false);
  };
  return (
    <form onSubmit={add} className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">Someone looked or asked but didn’t buy? Add them here. Bills on hold and failed or cancelled website orders are added by themselves, and anyone who buys later leaves the list.</p>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <label className="text-xs font-bold text-slate-700">Name<input className={FIELD} maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
        <label className="text-xs font-bold text-slate-700">Mobile number<input className={FIELD} inputMode="tel" maxLength={20} value={phone} onChange={event => setPhone(event.target.value)} /></label>
        <label className="text-xs font-bold text-slate-700">Interested in<input className={FIELD} maxLength={120} value={interest} onChange={event => setInterest(event.target.value)} /></label>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700"><input type="checkbox" className="h-4 w-4" checked={agreed} onChange={event => setAgreed(event.target.checked)} /> Agreed to WhatsApp messages</label>
        <button type="submit" className="pos-secondary-action" disabled={!number}><Plus size={14} /> Add enquiry</button>
      </div>
      {fresh.length > 0 && <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3">{fresh.map(item => (
        <li key={item.id} className="flex items-center gap-2 text-xs text-slate-600"><span className="min-w-0 flex-1 truncate">{item.name || 'Customer'} · {item.phone}{item.interest ? ` · ${item.interest}` : ''}</span>
          <button type="button" aria-label={`Remove enquiry from ${item.name || item.phone}`} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-700" onClick={() => update(current => ({ enquiries: current.enquiries.map(other => other.id === item.id ? { ...other, deleted: true, updatedAt: new Date().toISOString() } : other) }))}><Trash2 size={14} /></button></li>
      ))}</ul>}
    </form>
  );
}
