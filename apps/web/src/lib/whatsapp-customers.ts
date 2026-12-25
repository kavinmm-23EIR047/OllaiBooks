import { isFailedWebsiteOrder } from './failed-orders';
import type { BusinessCategoryPreset } from './tenant-config';
import { isLiveSale, localDate, dayLabel, type LedgerSale } from './software-business';
import { whatsAppNumber, type OutreachKind } from './whatsapp-messages';

export const OUTREACH_KINDS: OutreachKind[] = ['offer', 'review', 'winback', 'enquiry'];
/** Days before the same customer may get another offer, review request or follow-up. */
export const OUTREACH_GAP_DAYS = 15;
/** Offers, review requests and follow-ups a shop may send in one day. */
export const OUTREACH_PER_DAY = 10;
const REVIEW_WITHIN_DAYS = 14;
const ENQUIRY_WITHIN_DAYS = 60;
/** A failed order is followed up by itself after an hour, so the customer can try again first, and within two days. */
const FAILED_AFTER_MS = 3_600_000;
const FAILED_WITHIN_MS = 48 * 3_600_000;
const FAILED_ORDER_MESSAGE = 'Your order on our website did not go through. Would you like us to help you complete it?';

export interface Enquiry { id: string; name: string; phone: string; interest: string; at: string; updatedAt: string; deleted?: boolean }

/** Kept in the shop details, so it follows the workspace to every device. */
export interface OutreachSettings {
  /** Who agreed to get offers and follow-ups, by phone number. */
  agreed: Record<string, { yes: boolean; at: string }>;
  enquiries: Enquiry[];
  offer: string;
  details: string;
  validUntil: string;
  reviewLink: string;
  updatedAt: string;
}

export function readOutreach(saved: unknown): OutreachSettings {
  const raw = (saved && typeof saved === 'object' ? saved : {}) as Partial<OutreachSettings>;
  return {
    agreed: raw.agreed && typeof raw.agreed === 'object' ? raw.agreed : {},
    enquiries: Array.isArray(raw.enquiries) ? raw.enquiries : [],
    offer: String(raw.offer || ''), details: String(raw.details || ''), validUntil: String(raw.validUntil || ''),
    reviewLink: String(raw.reviewLink || ''), updatedAt: String(raw.updatedAt || ''),
  };
}

/** Two devices' copies: for every customer, enquiry and setting the newest change wins. */
export function mergeOutreach(mine: unknown, theirs: unknown): OutreachSettings {
  const a = readOutreach(mine);
  const b = readOutreach(theirs);
  const agreed = { ...a.agreed };
  for (const [phone, other] of Object.entries(b.agreed)) if (!agreed[phone] || other.at > agreed[phone].at) agreed[phone] = other;
  const enquiries = new Map(a.enquiries.map(item => [item.id, item]));
  for (const other of b.enquiries) { const own = enquiries.get(other.id); if (!own || other.updatedAt > own.updatedAt) enquiries.set(other.id, other); }
  return { ...(b.updatedAt > a.updatedAt ? b : a), agreed, enquiries: Array.from(enquiries.values()) };
}

/** Only a web address that WhatsApp turns into a link. */
export const isReviewLink = (link: string) => /^https:\/\/[^\s/]+\.[^\s]+$/i.test(link.trim()) && link.trim().length <= 300;

interface SectorWords { quietDays: number; offer: string; review: string; winback: string; enquiry: string }
/** Wording and timing for each kind of business. Nothing here promises a discount or new stock. */
export const SECTORS: Record<BusinessCategoryPreset, SectorWords> = {
  bakery: { quietDays: 30, offer: 'Something sweet for you from our bakery.', review: 'We hope you enjoyed your order. How did it taste?', winback: 'It has been a while. Is there a birthday or celebration coming up? We would love to bake for you.', enquiry: 'Thank you for asking about our cakes and bakes. Shall we help you choose the flavour, size and date?' },
  boutique: { quietDays: 60, offer: 'A special offer from our store for you.', review: 'We hope you love your outfit. How was the fit and the service?', winback: 'It has been a while. We would love to help you pick your next outfit.', enquiry: 'Thank you for visiting us. Would you like help with the size, colour or fitting?' },
  restaurant: { quietDays: 30, offer: 'A special offer from our kitchen for you.', review: 'Thank you for dining with us. How were the food and the service?', winback: 'It has been a while. We would love to serve you again.', enquiry: 'Thank you for your interest. Shall we book a table or take your order?' },
  salon: { quietDays: 45, offer: 'A special offer from our salon for you.', review: 'Thank you for visiting us. How do you like the result?', winback: 'It may be time for your next visit. Shall we book a slot for you?', enquiry: 'Thank you for asking about our services. Shall we find a time that suits you?' },
  grocery: { quietDays: 21, offer: 'A special offer from our store for you.', review: 'Thank you for shopping with us. How were the items and the service?', winback: 'It has been a while. Send us your list and we will keep it ready.', enquiry: 'Thank you for your enquiry. Would you like us to keep it ready for you?' },
  electronics: { quietDays: 180, offer: 'A special offer from our store for you.', review: 'We hope everything is working well. How was your experience with us?', winback: 'It has been a while. Do you need an accessory, a service or an upgrade? We are here to help.', enquiry: 'Thank you for your interest. Do you have any question about the features, price or warranty?' },
  pharmacy: { quietDays: 45, offer: 'A special offer from our store for you.', review: 'Thank you for visiting us. How was our service?', winback: 'It has been a while. We are here whenever you need us.', enquiry: 'Thank you for your enquiry. Please call or visit us and we will be glad to help.' },
  software: { quietDays: 180, offer: 'A special offer on our services for you.', review: 'Thank you for working with us. How was your experience with our team?', winback: 'It has been a while. Is there something we can build, improve or support for you?', enquiry: 'Thank you for your enquiry. Shall we set up a short call to discuss what you need?' },
  general: { quietDays: 60, offer: 'A special offer for you.', review: 'Thank you for choosing us. How was your experience?', winback: 'It has been a while. We would love to serve you again.', enquiry: 'Thank you for your interest. Do you have any question we can answer?' },
};
export const sectorWords = (category: string): SectorWords => SECTORS[category as BusinessCategoryPreset] || SECTORS.general;

export interface OutreachCustomer {
  phone: string;
  name: string;
  /** Why this customer is in the group. */
  why: string;
  interest: string;
  /** Set for a failed website order: when it failed. */
  failedAt?: string;
  action: 'send' | 'wait' | 'blocked';
  reason: string;
}

interface Input {
  sales: LedgerSale[];
  heldOrders: Array<{ id: string; createdAt: string; customer: string; phone: string; items?: Array<{ name?: string }> }>;
  websiteOrders: any[];
  settings: OutreachSettings;
  category: string;
  /** Every earlier send: `kind:ref` with its time and number. */
  seen: Map<string, { at: string; phone: string }>;
  stopped: string[];
  today: string;
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
const isOutreachKey = (key: string) => OUTREACH_KINDS.some(kind => key.startsWith(`${kind}:`));

export const outreachSentToday = (seen: Input['seen'], today: string) =>
  Array.from(seen).filter(([key, sent]) => isOutreachKey(key) && localDate(sent.at) === today).length;

/** Sorts customers into the four groups and decides, with fixed rules, who may be messaged now. */
export function outreachGroups(input: Input): Record<OutreachKind, OutreachCustomer[]> {
  const { sales, heldOrders, websiteOrders, settings, category, seen, today } = input;
  const words = sectorWords(category);
  const stopped = new Set(input.stopped);

  const buyers = new Map<string, { name: string; last: string; bills: number }>();
  for (const sale of sales) {
    const phone = isLiveSale(sale) ? whatsAppNumber(sale.phone) : '';
    const day = phone && localDate(sale.date);
    if (!day) continue;
    const known = buyers.get(phone);
    if (!known) buyers.set(phone, { name: sale.customer, last: day, bills: 1 });
    else { known.bills += 1; if (day >= known.last) { known.last = day; known.name = sale.customer; } }
  }

  // Website orders that went through, so nobody is chased after a successful second try.
  const ordered = new Map<string, string>();
  const placedAt = (order: any) => order.orderDate || order.createdAt;
  for (const order of websiteOrders) {
    if (!order || isFailedWebsiteOrder(order) || /CANCEL|RETURN/i.test(String(order.orderStatus || ''))) continue;
    const phone = whatsAppNumber(String(order.customer?.phone || order.phone || ''));
    const day = phone && localDate(String(placedAt(order) || ''));
    if (day && day > (ordered.get(phone) || '')) ordered.set(phone, day);
  }

  // People who showed interest and have not bought since.
  const asked = new Map<string, { name: string; day: string; interest: string; why: string; failedAt?: string }>();
  const ask = (phoneText: unknown, name: unknown, at: unknown, interest: unknown, why: string, failedAt?: string) => {
    const phone = whatsAppNumber(String(phoneText || ''));
    const day = localDate(String(at || ''));
    if (!phone || !day || (buyers.get(phone)?.last || '') >= day || (ordered.get(phone) || '') >= day) return;
    const age = daysBetween(day, today);
    if (age < 0 || age > ENQUIRY_WITHIN_DAYS || (asked.get(phone)?.day || '') > day) return;
    asked.set(phone, { name: String(name || ''), day, interest: category === 'pharmacy' ? '' : String(interest || '').trim().slice(0, 120), why, failedAt });
  };
  for (const order of heldOrders) ask(order.phone, order.customer, order.createdAt, order.items?.[0]?.name, 'Bill on hold');
  for (const item of settings.enquiries) if (!item.deleted) ask(item.phone, item.name, item.at, item.interest, 'Enquiry');
  for (const order of websiteOrders) {
    const failed = isFailedWebsiteOrder(order);
    if (!failed && !/CANCEL/i.test(String(order?.orderStatus || ''))) continue;
    ask(order.customer?.phone || order.phone, order.customer?.name || order.customerName, placedAt(order), order.items?.[0]?.name || order.items?.[0]?.productName, failed ? 'Failed website order' : 'Cancelled website order', failed ? String(placedAt(order)) : undefined);
  }

  const lastOutreach = new Map<string, string>();
  const messagedToday = new Set<string>();
  seen.forEach((sent, key) => {
    const day = localDate(sent.at);
    if (day === today) messagedToday.add(sent.phone);
    if (isOutreachKey(key) && day > (lastOutreach.get(sent.phone) || '')) lastOutreach.set(sent.phone, day);
  });
  const decide = (phone: string, failed = false): Pick<OutreachCustomer, 'action' | 'reason'> => {
    if (stopped.has(phone)) return { action: 'blocked', reason: 'Replied STOP' };
    // A failed order may get one message about that order itself, unless the customer said no.
    const said = settings.agreed[phone];
    if (failed ? said?.yes === false : !said?.yes) return { action: 'blocked', reason: 'Tick “Agreed” first' };
    const last = lastOutreach.get(phone);
    const wait = last ? OUTREACH_GAP_DAYS - daysBetween(last, today) : 0;
    if (wait > 0) return { action: 'wait', reason: `Sent ${dayLabel(last!)}. Again in ${wait} day${wait === 1 ? '' : 's'}` };
    if (messagedToday.has(phone)) return { action: 'wait', reason: 'Got a message today' };
    return { action: 'send', reason: 'Ready' };
  };
  const row = (phone: string, name: string, why: string, interest = '', failedAt?: string): OutreachCustomer => ({ phone, name: name || 'Customer', why, interest, ...(failedAt ? { failedAt } : {}), ...decide(phone, Boolean(failedAt)) });

  const groups: Record<OutreachKind, OutreachCustomer[]> = { offer: [], review: [], winback: [], enquiry: [] };
  buyers.forEach((buyer, phone) => {
    const age = daysBetween(buyer.last, today);
    const why = `${buyer.bills} bill${buyer.bills === 1 ? '' : 's'} · last ${dayLabel(buyer.last)}`;
    groups.offer.push(row(phone, buyer.name, why));
    // Every recent buyer, happy or not: asking only happy customers breaks Google's review rules.
    if (age >= 1 && age <= REVIEW_WITHIN_DAYS) groups.review.push(row(phone, buyer.name, why));
    if (age >= words.quietDays) groups.winback.push(row(phone, buyer.name, why));
  });
  asked.forEach((person, phone) => {
    const why = `${person.why} ${dayLabel(person.day)}${person.interest ? ` · ${person.interest}` : ''}`;
    if (!buyers.has(phone)) groups.offer.push(row(phone, person.name, why));
    if (person.failedAt || daysBetween(person.day, today) >= 1) groups.enquiry.push(row(phone, person.name, why, person.interest, person.failedAt));
  });
  const order = { send: 0, blocked: 1, wait: 2 };
  for (const kind of OUTREACH_KINDS) groups[kind].sort((a, b) => order[a.action] - order[b.action] || a.name.localeCompare(b.name));
  return groups;
}

/** The next failed website order to follow up by itself: failed after this was switched on, one hour to two days ago. */
export function nextFailedLead(people: OutreachCustomer[], since: string, now: Date): OutreachCustomer | undefined {
  const start = Date.parse(since);
  if (!Number.isFinite(start)) return undefined;
  return people.filter(person => {
    const at = Date.parse(person.failedAt || '');
    const age = now.getTime() - at;
    return person.action === 'send' && at >= start && age >= FAILED_AFTER_MS && age <= FAILED_WITHIN_MS;
  }).sort((a, b) => Date.parse(a.failedAt!) - Date.parse(b.failedAt!))[0];
}

/** What still has to be filled in before this kind can be sent. */
export function outreachMissing(kind: OutreachKind, settings: OutreachSettings, today: string): string {
  if (kind === 'offer' && !settings.offer.trim()) return 'Write your offer first.';
  if (kind === 'offer' && settings.validUntil && settings.validUntil < today) return 'This offer has ended. Change the last date.';
  if (kind === 'review' && !isReviewLink(settings.reviewLink)) return 'Add your Google review link first. It starts with https://';
  return '';
}

export function outreachVars(kind: OutreachKind, person: Pick<OutreachCustomer, 'name' | 'interest' | 'failedAt'>, settings: OutreachSettings, shopName: string, category: string, today: string): Record<string, string> {
  // About a failed order the message stays on that order, without an offer.
  const live = !person.failedAt && settings.offer.trim() && (!settings.validUntil || settings.validUntil >= today);
  const until = live && settings.validUntil ? dayLabel(settings.validUntil) : '';
  return {
    customer: !person.name.trim() || /^walk-?in/i.test(person.name.trim()) ? 'Customer' : person.name.trim(),
    shop: shopName,
    message: person.failedAt && kind === 'enquiry' ? FAILED_ORDER_MESSAGE : sectorWords(category)[kind],
    ...(kind === 'review' ? { review_link: settings.reviewLink.trim() } : { offer: live ? settings.offer.trim() : '' }),
    ...(kind === 'offer' ? { details: settings.details.trim(), valid_until: until } : {}),
    ...(kind === 'enquiry' ? { interest: person.interest } : {}),
  };
}
