import { isLiveSale, localDate, dayLabel, type LedgerSale } from './software-business';
import { whatsAppNumber, type DueReminder, type WhatsAppKind, type WhatsAppLogEntry } from './whatsapp-messages';

/** Automatic WhatsApp settings. Kept in the shop details, so they follow the workspace to every device. */
export interface WhatsAppAuto {
  reminders: boolean;
  bills: boolean;
  /** Follow up failed website orders. */
  leads: boolean;
  /** Days between two reminders to the same customer. */
  everyDays: number;
  /** Reminders for one bill before a person should call instead. */
  maxReminders: number;
  /** Reminders go out from this hour until (not including) `toHour`. */
  fromHour: number;
  toHour: number;
  /** The one device that sends. Two devices sending would message a customer twice. */
  runner: string;
  /** Only bills made after this moment are sent, never old ones. */
  billsSince: string;
  /** Only website orders that failed after this moment are followed up. */
  leadsSince: string;
  /** Customers who replied STOP. */
  stopped: string[];
  /** What was already sent, by `kind:ref`. */
  history: Record<string, { at: string; count: number; phone: string }>;
  /** Last change of a setting (not of the history). */
  updatedAt: string;
}

export const AUTO_OFF: WhatsAppAuto = {
  reminders: false, bills: false, leads: false, everyDays: 5, maxReminders: 5, fromHour: 10, toHour: 18, runner: '', billsSince: '', leadsSince: '', stopped: [], history: {}, updatedAt: '',
};

const whole = (value: unknown, min: number, max: number, fallback: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min ? Math.min(max, n) : fallback;
};

/** Saved settings made safe to use, whatever was stored. */
export function readAuto(saved: unknown): WhatsAppAuto {
  const raw = (saved && typeof saved === 'object' ? saved : {}) as Partial<WhatsAppAuto>;
  const fromHour = whole(raw.fromHour, 0, 22, AUTO_OFF.fromHour);
  return {
    reminders: raw.reminders === true,
    bills: raw.bills === true,
    leads: raw.leads === true,
    everyDays: whole(raw.everyDays, 1, 60, AUTO_OFF.everyDays),
    maxReminders: whole(raw.maxReminders, 1, 20, AUTO_OFF.maxReminders),
    fromHour,
    toHour: Math.max(fromHour + 1, whole(raw.toHour, 1, 23, AUTO_OFF.toHour)),
    runner: String(raw.runner || ''),
    billsSince: String(raw.billsSince || ''),
    leadsSince: String(raw.leadsSince || ''),
    stopped: Array.isArray(raw.stopped) ? raw.stopped.map(String) : [],
    history: raw.history && typeof raw.history === 'object' ? raw.history : {},
    updatedAt: String(raw.updatedAt || ''),
  };
}

/** Two devices' copies: the newest settings win, and nothing already sent is forgotten. */
export function mergeAuto(mine: unknown, theirs: unknown): WhatsAppAuto {
  const a = readAuto(mine);
  const b = readAuto(theirs);
  const history = { ...a.history };
  for (const [key, other] of Object.entries(b.history)) {
    const own = history[key];
    history[key] = own ? { phone: own.phone, at: own.at > other.at ? own.at : other.at, count: Math.max(own.count, other.count) } : other;
  }
  return { ...(b.updatedAt > a.updatedAt ? b : a), history, stopped: Array.from(new Set([...a.stopped, ...b.stopped])) };
}

export const sendKey = (kind: WhatsAppKind, ref: string) => `${kind}:${ref}`;

/** Adds a send to the history. Old entries go, except for bills still waiting for payment. */
export function rememberSend(auto: WhatsAppAuto, sent: { kind: WhatsAppKind; ref: string; phone: string; at: string; count: number }, stillDue: Set<string>): WhatsAppAuto {
  const key = sendKey(sent.kind, sent.ref);
  const cutoff = new Date(Date.parse(sent.at) - 120 * 86400000).toISOString();
  const history = Object.fromEntries(Object.entries(auto.history).filter(([k, v]) => v.at >= cutoff || stillDue.has(k)));
  history[key] = { at: sent.at, phone: whatsAppNumber(sent.phone), count: Math.max(sent.count, history[key]?.count || 0) };
  return { ...auto, history };
}

type Seen = Map<string, { at: string; count: number; phone: string }>;

/** Everything sent, from the shared history and this device's own log together. */
export function seenSends(auto: WhatsAppAuto, log: WhatsAppLogEntry[]): Seen {
  const own: Seen = new Map();
  for (const entry of log) {
    const key = sendKey(entry.kind, entry.ref);
    const known = own.get(key);
    own.set(key, { phone: whatsAppNumber(entry.phone), at: known && known.at > entry.at ? known.at : entry.at, count: (known?.count || 0) + 1 });
  }
  for (const [key, shared] of Object.entries(auto.history)) {
    const known = own.get(key);
    own.set(key, known ? { phone: known.phone, at: known.at > shared.at ? known.at : shared.at, count: Math.max(known.count, shared.count) } : shared);
  }
  return own;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface ReminderDecision {
  item: DueReminder;
  action: 'send' | 'wait' | 'stop';
  /** Said to the shop owner in plain words. */
  reason: string;
  sentCount: number;
}

/**
 * Decides every reminder with fixed rules, in this order:
 * 1. The customer replied STOP: never.
 * 2. The bill had its maximum number of reminders: stop, a person should call.
 * 3. The bill was made today: not yet.
 * 4. The customer was reminded less than `everyDays` ago (for any bill), or got a bill today: wait.
 * 5. Otherwise send, one message per customer, starting with the bill reminded longest ago.
 * Paid and cancelled bills never reach this point (see dueReminders).
 */
export function planReminders(due: DueReminder[], auto: WhatsAppAuto, seen: Seen, today: string): ReminderDecision[] {
  const stopped = new Set(auto.stopped);
  const lastReminder = new Map<string, string>();
  const messagedToday = new Set<string>();
  seen.forEach((sent, key) => {
    const day = localDate(sent.at);
    if (day === today) messagedToday.add(sent.phone);
    if (/^(payment|renewal)_reminder:/.test(key) && day > (lastReminder.get(sent.phone) || '')) lastReminder.set(sent.phone, day);
  });
  const last = (item: DueReminder) => seen.get(sendKey(item.kind, item.ref))?.at || '';
  const chosen = new Set<string>();
  return [...due].sort((a, b) => last(a).localeCompare(last(b)) || a.dueDate.localeCompare(b.dueDate)).map(item => {
    const phone = whatsAppNumber(item.phone);
    const sentCount = seen.get(sendKey(item.kind, item.ref))?.count || 0;
    const decide = (action: ReminderDecision['action'], reason: string): ReminderDecision => ({ item, action, reason, sentCount });
    if (stopped.has(phone)) return decide('stop', 'Customer replied STOP');
    if (sentCount >= auto.maxReminders) return decide('stop', `${sentCount} reminder${sentCount === 1 ? '' : 's'} sent. Call the customer`);
    if (item.billedOn === today) return decide('wait', `Billed today. From ${dayLabel(addDays(today, 1))}`);
    const previous = lastReminder.get(phone);
    const next = previous ? addDays(previous, auto.everyDays) : '';
    if (next > today) return decide('wait', `Next on ${dayLabel(next)}`);
    if (messagedToday.has(phone)) return decide('wait', `Got a message today. From ${dayLabel(addDays(today, 1))}`);
    if (chosen.has(phone)) return decide('wait', `Another bill goes first. From ${dayLabel(addDays(today, auto.everyDays))}`);
    chosen.add(phone);
    return decide('send', 'Goes out today');
  });
}

export const withinHours = (auto: WhatsAppAuto, now: Date) => now.getHours() >= auto.fromHour && now.getHours() < auto.toHour;

/** The next new bill to send: made after automation was switched on, one minute to one day old, never sent before. */
export function nextBill<T extends LedgerSale>(sales: T[], auto: WhatsAppAuto, seen: Seen, now: Date): T | undefined {
  const since = Date.parse(auto.billsSince);
  if (!auto.bills || !Number.isFinite(since)) return undefined;
  return sales.filter(sale => {
    const made = Date.parse(sale.date);
    const age = now.getTime() - made;
    const phone = whatsAppNumber(sale.phone);
    return made >= since && age >= 60_000 && age < 86_400_000 && isLiveSale(sale) && sale.total > 0
      && phone && !auto.stopped.includes(phone) && !seen.has(sendKey('bill', sale.id));
  }).sort((a, b) => a.date.localeCompare(b.date))[0];
}

const MUST_HAVE: Record<WhatsAppKind, string[]> = { bill: ['bill_no', 'total'], payment_reminder: ['amount', 'bill_no'], renewal_reminder: ['plan', 'amount'],
  offer: ['offer'], review: ['review_link'], winback: ['message'], enquiry: ['message'],
};
/** These can be empty, and a line is only left out when everything on it is empty. */
const OWN_LINE = ['upi', 'balance', 'offer', 'details', 'valid_until', 'interest', 'review_link'];
const STOP_LINE = 'Reply STOP to stop these messages.';

/** The request for a draft. Holds no customer names, numbers or amounts. */
export function aiDraftPrompt(kind: WhatsAppKind, variables: string[], tone: string, language: string): string {
  const purpose = { bill: 'sending a customer their bill', payment_reminder: 'reminding a customer about a pending payment', renewal_reminder: 'telling a customer that their plan renews soon',
    offer: 'telling a customer about an offer', review: 'asking a customer for an honest review, good or bad', winback: 'inviting back a customer who has not visited for a while', enquiry: 'following up with someone who asked about a product but did not buy' }[kind];
  return [
    `Write one WhatsApp message template for ${purpose}. Tone: ${tone}, always polite and never threatening. Language: ${language}.`,
    `Use these placeholders exactly as written, in double curly braces: ${variables.map(name => `{{${name}}}`).join(' ')}.`,
    `It must contain ${MUST_HAVE[kind].map(name => `{{${name}}}`).join(' and ')}.`,
    ...OWN_LINE.filter(name => variables.includes(name)).map(name => `Put {{${name}}} on a separate line of its own with a short label, never inside a sentence.`),
    'Amounts already include the rupee sign, so do not add ₹ or Rs.',
    'Do not write any real amount, number, date, name or link. Under 80 words.',
    `End with this line in English: ${STOP_LINE}`,
    'Answer with the message only.',
  ].join('\n');
}

/** Checks an AI draft before the owner sees it, so a wrong placeholder or an invented amount is never saved. */
export function checkAiDraft(kind: WhatsAppKind, answer: string, variables: string[]): { body: string } | { problem: string } {
  let body = answer.trim().replace(/^["'“”]+|["'“”]+$/g, '').trim();
  // Amounts come with their own rupee sign.
  body = body.replace(/(?:₹|\bRs\.?|\bINR)\s*(?=\{\{)/gi, '').replace(/(\}\})\s*(?:ரூ\.?|रु\.?|रुपये|Rs\.?(?![a-z]))/gi, '$1');
  const words = (text: string) => (text.match(/\{\{[^}]*\}\}/g) || []).map(word => word.replace(/[{}]/g, '').trim());
  const used = words(body);
  if (used.some(name => !variables.includes(name)) || /[{}]/.test(body.replace(/\{\{[^{}]*\}\}/g, ''))) return { problem: 'it used a word that is not available' };
  if (MUST_HAVE[kind].some(name => !used.includes(name))) return { problem: 'it left out something the message needs' };
  if (/\d|https?:|www\./i.test(body)) return { problem: 'it made up a number or a link' };
  if (body.split('\n').some(line => { const on = words(line); return on.length > 1 && on.some(name => OWN_LINE.includes(name)); })) return { problem: 'the layout would break when a value is empty' };
  if (!/\bSTOP\b/.test(body)) body = `${body}\n\n${STOP_LINE}`;
  return body.length <= 2000 ? { body } : { problem: 'it was too long' };
}
