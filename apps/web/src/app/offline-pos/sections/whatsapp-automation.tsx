import { AlertCircle, Bot, CheckCircle2, Monitor } from 'lucide-react';
import * as React from 'react';
import type { ReminderDecision, WhatsAppAuto } from '@/lib/whatsapp-automation';
import type { Pos } from '../use-offline-pos';

const hourLabel = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`;
const FIELD = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900';

/** Automatic bills and reminders: on/off, how often, and what will happen today. */
export function WhatsAppAutomation({ pos, plan }: { pos: Pos; plan: ReminderDecision[] }) {
  const { auto, mine, note, saveSettings } = pos.whatsappAuto;
  const connected = pos.whatsapp.connection.state === 'connected';
  const [draft, setDraft] = React.useState<WhatsAppAuto>(auto);
  React.useEffect(() => setDraft(auto), [auto.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps -- not on every send
  const change = (part: Partial<WhatsAppAuto>) => setDraft(current => ({ ...current, ...part }));
  const on = auto.reminders || auto.bills || auto.leads;
  const count = (action: ReminderDecision['action']) => plan.filter(item => item.action === action).length;
  const dirty = (['reminders', 'bills', 'leads', 'everyDays', 'maxReminders', 'fromHour', 'toHour'] as const).some(key => draft[key] !== auto[key]);

  const save = () => {
    const starting = (draft.reminders && !auto.reminders) || (draft.bills && !auto.bills) || (draft.leads && !auto.leads) || (!mine && (draft.reminders || draft.bills || draft.leads));
    if (starting && !window.confirm([
      'Start automatic WhatsApp messages?',
      draft.reminders ? `Reminders: customers with money due get one every ${draft.everyDays} day(s), ${hourLabel(draft.fromHour)} to ${hourLabel(draft.toHour)}, starting now if it is within these hours.` : '',
      draft.bills ? 'Bills: every new bill with a mobile number is sent about a minute after you make it.' : '',
      draft.leads ? 'Failed website orders: the customer gets one message about an hour later. Your website must tell customers that you may message them on WhatsApp about their order.' : '',
      'These go to real customers without asking you each time.',
    ].filter(Boolean).join('\n\n'))) return;
    saveSettings({ reminders: draft.reminders, bills: draft.bills, leads: draft.leads, everyDays: draft.everyDays, maxReminders: draft.maxReminders, fromHour: draft.fromHour, toHour: Math.max(draft.fromHour + 1, draft.toHour) });
    pos.notify('success', draft.reminders || draft.bills || draft.leads ? 'Automatic messages saved' : 'Automatic messages are off');
  };

  return (
    <div className="space-y-4">
      {on && mine && !note && connected && <div className="pos-int-alert ok"><CheckCircle2 size={16} /> Running on this device. Keep OlaiBooks open: nothing is sent while it is closed.</div>}
      {on && mine && note && <div role="status" className="pos-int-alert warn"><AlertCircle size={16} /> {note}</div>}
      {on && mine && !connected && !note && <div className="pos-int-alert warn"><AlertCircle size={16} /> Waiting for WhatsApp. Link your number in Connection.</div>}
      {on && !mine && <div className="pos-int-alert warn"><Monitor size={16} /> <span>Another device or browser sends the messages. Press “Send from this device” to move it here.</span></div>}

      <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={draft.bills} onChange={event => change({ bills: event.target.checked })} />
          <span><b className="text-sm text-slate-900">Send new bills automatically</b><small className="block text-xs text-slate-600">With the PDF, about a minute after the bill is made. Older bills are never sent.</small></span>
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={draft.reminders} onChange={event => change({ reminders: event.target.checked })} />
          <span><b className="text-sm text-slate-900">Send payment and renewal reminders automatically</b><small className="block text-xs text-slate-600">Stops by itself when the bill is paid or cancelled, or the customer replies STOP.</small></span>
        </label>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={draft.leads} onChange={event => change({ leads: event.target.checked })} />
          <span><b className="text-sm text-slate-900">Follow up failed website orders automatically</b><small className="block text-xs text-slate-600">One message about an hour after the payment fails, if the customer has not ordered or bought since. Orders that failed before you switch this on are not messaged.</small></span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-bold text-slate-700">Remind every
            <select className={FIELD} value={draft.everyDays} onChange={event => change({ everyDays: Number(event.target.value) })}>
              {Array.from(new Set([1, 2, 3, 5, 7, 10, 15, 30, draft.everyDays])).sort((a, b) => a - b).map(days => <option key={days} value={days}>{days === 1 ? '1 day' : `${days} days`}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">Stop after
            <select className={FIELD} value={draft.maxReminders} onChange={event => change({ maxReminders: Number(event.target.value) })}>
              {Array.from(new Set([1, 2, 3, 5, 10, draft.maxReminders])).sort((a, b) => a - b).map(times => <option key={times} value={times}>{times === 1 ? '1 reminder' : `${times} reminders`} per bill</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">Send from
            <select className={FIELD} value={draft.fromHour} onChange={event => { const fromHour = Number(event.target.value); change({ fromHour, toHour: Math.max(fromHour + 1, draft.toHour) }); }}>
              {Array.from({ length: 15 }, (_, i) => i + 7).map(hour => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold text-slate-700">Until
            <select className={FIELD} value={draft.toHour} onChange={event => change({ toHour: Number(event.target.value) })}>
              {Array.from({ length: 15 }, (_, i) => i + 8).filter(hour => hour > draft.fromHour).map(hour => <option key={hour} value={hour}>{hourLabel(hour)}</option>)}
            </select>
          </label>
        </div>
        <button type="button" className="pos-primary-action" disabled={!dirty && (mine || !on)} onClick={save}>{on && !mine ? 'Send from this device' : 'Save'}</button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <b className="flex items-center gap-2 text-sm text-slate-900"><Bot size={16} /> {auto.reminders ? 'Reminders today' : 'If reminders were on today'}</b>
        <p className="mt-2 text-sm text-slate-700">{count('send')} to send · {count('wait')} waiting · {count('stop')} stopped</p>
        <p className="mt-1 text-xs text-slate-600">A customer gets one reminder at a time, even with several unpaid bills. Open Reminders to see the reason for each one.</p>
      </div>
      <div className="pos-int-alert warn"><AlertCircle size={16} /><span>Message only customers who agreed to it. Automatic sending makes a WhatsApp block more likely, so use a separate number.</span></div>
    </div>
  );
}
