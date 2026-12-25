import { AlertCircle, BellRing, Bot, CheckCheck, FileText, MessageCircle, RefreshCw, Send, Smartphone, Sparkles, Users, WifiOff } from 'lucide-react';
import * as React from 'react';
import { PageTabs } from '@/components/pos/page-tabs';
import { ApiClient } from '@/lib/api-client';
import { dayLabel, localDate } from '@/lib/software-business';
import { dueReminders, previewTemplate, type WhatsAppKind, type WhatsAppLogEntry } from '@/lib/whatsapp-messages';
import { aiDraftPrompt, checkAiDraft, planReminders, seenSends, type ReminderDecision } from '@/lib/whatsapp-automation';
import { sectorWords } from '@/lib/whatsapp-customers';
import type { Pos } from '../use-offline-pos';
import type { WhatsAppConnection } from '../use-whatsapp';
import { WhatsAppPreview } from '../whatsapp-preview';
import { WhatsAppCustomers } from './whatsapp-customers';
import { WhatsAppAutomation } from './whatsapp-automation';

type View = 'connect' | 'auto' | 'reminders' | 'customers' | 'templates' | 'sent';
const PAGE = 50;

/** WhatsApp: link the shop's number, send reminders, edit messages and see what was sent. */
export function WhatsAppSection({ pos }: { pos: Pos }) {
  const { whatsapp, online, sales, contracts, shop, effectiveTaxEnabled, taxInclusive } = pos;
  const { connection } = whatsapp;
  const [view, setView] = React.useState<View>(connection.state === 'connected' ? 'reminders' : 'connect');
  const today = localDate(new Date());
  const due = React.useMemo(
    () => dueReminders({ sales, contracts, shopName: shop.name, upiId: shop.upiId, gstExtra: effectiveTaxEnabled && !taxInclusive, today }),
    [sales, contracts, shop.name, shop.upiId, effectiveTaxEnabled, taxInclusive, today],
  );
  const { auto } = pos.whatsappAuto;
  const plan = React.useMemo(() => planReminders(due, auto, seenSends(auto, whatsapp.log), today), [due, auto, whatsapp.log, today]);
  return (
    <section className="pos-section space-y-4">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow"><MessageCircle size={14} /> CUSTOMER MESSAGES</div>
          <h1>WhatsApp<span>.</span></h1>
          <p>Send bills and payment reminders from your shop’s own WhatsApp number.</p>
        </div>
        <span className={`pos-int-status ${connection.state === 'connected' ? 'ok' : connection.state === 'error' ? 'error' : 'warn'}`}>
          {connection.state === 'connected' ? `Connected${connection.phone ? ` · +${connection.phone}` : ''}` : 'Not connected'}
        </span>
      </div>
      <PageTabs ariaLabel="WhatsApp sections" value={view} onChange={setView} tabs={[
        { id: 'connect', label: 'Connection', icon: Smartphone },
        { id: 'auto', label: 'Automatic', icon: Bot },
        { id: 'reminders', label: 'Reminders', icon: BellRing, badge: due.filter(item => !whatsapp.remindedToday(item)).length, warn: true },
        { id: 'customers', label: 'Customers', icon: Users },
        { id: 'templates', label: 'Messages', icon: FileText },
        { id: 'sent', label: 'Sent', icon: CheckCheck },
      ]} />
      {!online && <div className="pos-int-alert warn"><WifiOff size={16} /> You’re offline. WhatsApp needs internet; billing keeps working.</div>}
      {connection.problem && <div className="pos-int-alert error"><AlertCircle size={16} /> {connection.problem}</div>}
      {view === 'connect' && <Connection pos={pos} />}
      {view === 'auto' && <WhatsAppAutomation pos={pos} plan={plan} />}
      {view === 'reminders' && <Reminders pos={pos} due={due} plan={auto.reminders ? plan : []} />}
      {view === 'customers' && <WhatsAppCustomers pos={pos} />}
      {view === 'templates' && <Templates pos={pos} />}
      {view === 'sent' && <Sent pos={pos} />}
    </section>
  );
}

function Connection({ pos }: { pos: Pos }) {
  const { whatsapp, online, notify } = pos;
  const { connection, refresh, setConnection } = whatsapp;
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const waiting = connection.state === 'qr' || connection.state === 'starting';

  // While linking, keep the code fresh: WhatsApp replaces it about every 20 seconds.
  React.useEffect(() => {
    if (!waiting || !online) return;
    let live = true;
    let timer = 0;
    const check = async () => {
      try {
        const next = await refresh(true);
        if (live && next) setError('');
        if (live && next?.state === 'connected') notify('success', 'WhatsApp connected', next.phone ? `+${next.phone}` : undefined);
      } catch (reason: any) { if (live) setError(reason?.message || 'Could not check the connection.'); }
      if (live) timer = window.setTimeout(() => void check(), 3000);
    };
    timer = window.setTimeout(() => void check(), 1000);
    return () => { live = false; window.clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- notify changes every render
  }, [waiting, online, refresh]);

  const run = async (path: 'connect' | 'disconnect', differentNumber = false) => {
    if (path === 'disconnect' && connection.state === 'connected' && !window.confirm('Disconnect this WhatsApp number? Bills and reminders stop until you scan again.')) return;
    setBusy(true); setError('');
    try { setConnection(await ApiClient.post<WhatsAppConnection>(`/whatsapp/${path}`, path === 'connect' ? { differentNumber } : undefined)); }
    catch (reason: any) { setError(reason?.message || 'WhatsApp did not answer. Try again.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      {error && <div role="alert" className="pos-int-alert error"><AlertCircle size={16} /> {error}</div>}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        {connection.state === 'connected' ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><b className="text-base text-slate-900">{connection.name || 'Your number is connected'}</b><p className="text-sm text-slate-600">{connection.phone ? `+${connection.phone}` : ''}</p></div>
            <button type="button" className="pos-secondary-action" disabled={busy || !online} onClick={() => void run('disconnect')}>{busy ? 'Disconnecting…' : 'Disconnect'}</button>
          </div>
        ) : waiting ? (
          <div className="flex flex-wrap items-center gap-6">
            <div className="flex h-64 w-64 items-center justify-center rounded-xl border border-slate-200 bg-white p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL that changes every few seconds */}
              {connection.qrCode ? <img src={connection.qrCode} alt="WhatsApp link QR code" className="h-full w-full" /> : <span role="status" className="text-sm text-slate-600">Getting the QR code…</span>}
            </div>
            <div className="min-w-[220px] flex-1">
              <b className="text-base text-slate-900">Scan with the shop’s phone</b>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
                <li>Open WhatsApp on that phone.</li>
                <li>Go to Settings, then Linked devices.</li>
                <li>Tap Link a device and scan this code.</li>
              </ol>
              <button type="button" className="pos-secondary-action mt-4" disabled={busy} onClick={() => void run('disconnect')}>Cancel</button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-xl"><b className="text-base text-slate-900">Connect your shop’s WhatsApp</b><p className="mt-1 text-sm text-slate-600">You’ll scan a QR code once. Bills then go out from your number, even when this phone is off.</p>{connection.linkedBefore && <p className="mt-2 text-sm font-semibold text-slate-800">Is it the number you used last time? Choose correctly: each number has its own daily message limit.</p>}</div>
            {connection.linkedBefore && <button type="button" className="pos-secondary-action" disabled={busy || !online} onClick={() => void run('connect', true)}>Different number</button>}
            <button type="button" className="pos-primary-action" disabled={busy || !online} onClick={() => void run('connect')}>{busy ? 'Connecting…' : connection.linkedBefore ? 'Same number' : 'Connect WhatsApp'}</button>
          </div>
        )}
      </div>
      {connection.state !== 'connected' && (
        <div className="pos-int-alert warn"><AlertCircle size={16} /><span><b>Use a separate number for billing.</b> This link is not an official WhatsApp service, and WhatsApp can block a number that sends automatically. Message only customers who agreed to it.</span></div>
      )}
    </div>
  );
}

function Reminders({ pos, due, plan }: { pos: Pos; due: ReturnType<typeof dueReminders>; plan: ReminderDecision[] }) {
  const decisions = new Map(plan.map(decision => [decision.item, decision]));
  const { whatsapp, online } = pos;
  const [limit, setLimit] = React.useState(PAGE);
  const canSend = whatsapp.connection.state === 'connected' && online;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <p className="border-b border-slate-100 px-4 py-3 text-sm text-slate-600">Payments due within 3 days and renewals within 7 days, plus anything overdue. Paid and cancelled bills leave this list by themselves.</p>
      {!due.length && <p className="px-4 py-10 text-center text-sm text-slate-500">Nobody needs a reminder today.</p>}
      <div className="divide-y divide-slate-100">
        {due.slice(0, limit).map(item => {
          const done = whatsapp.remindedToday(item);
          return (
            <div key={`${item.kind}:${item.ref}`} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{item.customer}</b><small className="text-xs text-slate-500">{item.label} · {item.phone}</small>{decisions.has(item) && <small className={`block text-xs ${decisions.get(item)!.action === 'stop' ? 'text-rose-700' : decisions.get(item)!.action === 'send' ? 'text-emerald-700' : 'text-slate-500'}`}>Automatic: {decisions.get(item)!.reason}</small>}</span>
              <span className="text-right text-sm tabular-nums"><b className="block text-slate-900">{item.amountText}</b><small className={item.overdue ? 'text-rose-700' : 'text-slate-500'}>{item.overdue ? 'Overdue since' : item.kind === 'renewal_reminder' ? 'Renews' : 'Due'} {dayLabel(item.dueDate)}</small></span>
              <button type="button" className="pos-secondary-action" disabled={!canSend || done || Boolean(whatsapp.sending)} onClick={() => void whatsapp.sendReminder(item)}>
                <Send size={14} /> {done ? 'Sent today' : whatsapp.sending === item.ref ? 'Sending…' : 'Send reminder'}
              </button>
            </div>
          );
        })}
      </div>
      {due.length > limit && <button type="button" className="pos-secondary-action m-4" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </div>
  );
}

type Template = { kind: WhatsAppKind; body: string; defaultBody: string; variables: string[] };
const TEMPLATE_NAMES: Record<WhatsAppKind, string> = { bill: 'Bill', payment_reminder: 'Payment reminder', renewal_reminder: 'Renewal reminder', offer: 'Offer', review: 'Review request', winback: 'Not seen lately', enquiry: 'Enquiry follow-up' };
const SAMPLE: Record<string, string> = { customer: 'Priya', bill_no: 'INV-101', date: '24 Dec 2026', total: '₹1,500', paid: '₹1,000', balance: '₹500', amount: '₹500', due_date: '27 Dec 2026', plan: 'Website AMC', offer: '10% off this weekend', details: 'On bills above ₹1,000', valid_until: '31 Dec 2026', review_link: 'https://g.page/r/your-shop/review', interest: 'Product they asked about' };

function Templates({ pos }: { pos: Pos }) {
  const { shop, online, notify, industry } = pos;
  const sampleFor = (kind: WhatsAppKind): Record<string, string> => ({
    ...SAMPLE, shop: shop.name, upi: shop.upiId || '',
    ...(kind === 'offer' || kind === 'review' || kind === 'winback' || kind === 'enquiry' ? { message: sectorWords(industry.key)[kind] } : {}),
  });
  const [templates, setTemplates] = React.useState<Template[]>([]);
  const [drafts, setDrafts] = React.useState<Partial<Record<WhatsAppKind, string>>>({});
  const [saving, setSaving] = React.useState('');
  const [writing, setWriting] = React.useState('');
  const [tone, setTone] = React.useState('friendly');
  const [language, setLanguage] = React.useState('English');
  const [error, setError] = React.useState('');
  React.useEffect(() => {
    if (!online) return;
    let live = true;
    ApiClient.get<Template[]>('/whatsapp/templates').then(list => { if (live) { setTemplates(list); setError(''); } })
      .catch((reason: any) => { if (live) setError(reason?.message || 'Could not load the messages.'); });
    return () => { live = false; };
  }, [online]);
  const writeWithAi = async (template: Template) => {
    setWriting(template.kind); setError('');
    try {
      const ask = async () => {
        const response = await fetch('/api/ai-assistant', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: aiDraftPrompt(template.kind, template.variables, tone, language) }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.answer) throw new Error('AI did not answer. Try again in a minute.');
        return checkAiDraft(template.kind, String(result.answer), template.variables);
      };
      let checked = await ask();
      if ('problem' in checked) checked = await ask();
      if ('problem' in checked) throw new Error(`The AI draft was not used: ${checked.problem}. Press Write with AI again.`);
      setDrafts(current => ({ ...current, [template.kind]: checked.body }));
    } catch (reason: any) { setError(reason?.message || 'AI did not answer. Try again.'); }
    finally { setWriting(''); }
  };
  const save = async (kind: WhatsAppKind, body: string) => {
    setSaving(kind); setError('');
    try {
      setTemplates(await ApiClient.put<Template[]>(`/whatsapp/templates/${kind}`, { body }));
      setDrafts(current => ({ ...current, [kind]: undefined }));
      notify('success', 'Message saved', TEMPLATE_NAMES[kind]);
    } catch (reason: any) { setError(reason?.message || 'Could not save the message.'); }
    finally { setSaving(''); }
  };
  return (
    <div className="space-y-4">
      {error && <div role="alert" className="pos-int-alert error"><AlertCircle size={16} /> {error}</div>}
      {!templates.length && !error && <p role="status" className="p-4 text-sm text-slate-600">Loading…</p>}
      {templates.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <p className="min-w-[220px] flex-1 text-sm text-slate-600"><b className="block text-slate-900">Write with AI</b>AI writes the wording. Amounts, dates and names always come from your bills. Check the preview, then save.</p>
          <label className="text-xs font-bold text-slate-700">Tone<select className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={tone} onChange={event => setTone(event.target.value)}><option value="friendly">Friendly</option><option value="short and professional">Professional</option><option value="firm but respectful">Firm</option></select></label>
          <label className="text-xs font-bold text-slate-700">Language<select className="mt-1 block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" value={language} onChange={event => setLanguage(event.target.value)}>{['English', 'Tamil', 'Hindi', 'Telugu', 'Malayalam', 'Kannada'].map(name => <option key={name}>{name}</option>)}</select></label>
        </div>
      )}
      {templates.map(template => {
        const body = drafts[template.kind] ?? template.body;
        return (
          <div key={template.kind} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:grid-cols-2">
            <div>
              <label className="text-sm font-bold text-slate-900" htmlFor={`wa-${template.kind}`}>{TEMPLATE_NAMES[template.kind]}</label>
              <textarea id={`wa-${template.kind}`} rows={9} maxLength={2000} value={body} onChange={event => setDrafts(current => ({ ...current, [template.kind]: event.target.value }))} className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900" />
              <p className="mt-1 text-xs text-slate-600">Put *stars* around bold text and _underscores_ around italic. Words you can use: {template.variables.map(name => `{{${name}}}`).join('  ')}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="pos-primary-action" disabled={!online || Boolean(saving) || !body.trim() || body === template.body} onClick={() => void save(template.kind, body)}>{saving === template.kind ? 'Saving…' : 'Save message'}</button>
                <button type="button" className="pos-secondary-action" disabled={!online || Boolean(writing)} onClick={() => void writeWithAi(template)}><Sparkles size={14} /> {writing === template.kind ? 'Writing…' : 'Write with AI'}</button>
                {body !== template.defaultBody && <button type="button" className="pos-secondary-action" onClick={() => setDrafts(current => ({ ...current, [template.kind]: template.defaultBody }))}>Use original text</button>}
              </div>
            </div>
            <div><span className="mb-2 block text-xs font-bold text-slate-600">What the customer sees</span><WhatsAppPreview kind={template.kind} shop={shop} vars={sampleFor(template.kind)} text={previewTemplate(body, sampleFor(template.kind))} /></div>
          </div>
        );
      })}
    </div>
  );
}

const STATUS: Record<WhatsAppLogEntry['status'], [string, string]> = {
  pending: ['Sending', 'text-slate-600'], sent: ['Sent', 'text-slate-600'], delivered: ['Delivered', 'text-emerald-700'], read: ['Read', 'text-blue-700'],
  failed: ['Failed', 'text-rose-700'], uncertain: ['Check the chat', 'text-amber-700'],
};

function Sent({ pos }: { pos: Pos }) {
  const { whatsapp, online } = pos;
  const { log, refreshLog } = whatsapp;
  const [limit, setLimit] = React.useState(PAGE);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const update = React.useCallback(async () => {
    setBusy(true); setError('');
    try { await refreshLog(); } catch (reason: any) { setError(reason?.message || 'Could not update the ticks.'); } finally { setBusy(false); }
  }, [refreshLog]);
  React.useEffect(() => { if (online) void update(); }, [online, update]);
  return (
    <div className="space-y-3">
      {error && <div role="alert" className="pos-int-alert error"><AlertCircle size={16} /> {error}</div>}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <p className="text-sm text-slate-600">Messages sent from this device.</p>
          <button type="button" className="pos-secondary-action" disabled={!online || busy} onClick={() => void update()}><RefreshCw size={14} className={busy ? 'animate-spin' : ''} /> Refresh</button>
        </div>
        {!log.length && <p className="px-4 py-10 text-center text-sm text-slate-500">Bills and reminders you send appear here.</p>}
        <div className="divide-y divide-slate-100">
          {log.slice(0, limit).map(entry => (
            <div key={entry.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1"><b className="block truncate text-slate-900">{entry.customer}</b><small className="text-xs text-slate-500">{TEMPLATE_NAMES[entry.kind]} · {entry.label} · {entry.phone}</small></span>
              <span className="text-right"><b className={STATUS[entry.status][1]}>{STATUS[entry.status][0]}</b><small className="block text-xs text-slate-500">{new Date(entry.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>
            </div>
          ))}
        </div>
      </div>
      {log.length > limit && <button type="button" className="pos-secondary-action" onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </div>
  );
}
