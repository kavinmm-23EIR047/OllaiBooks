import { localDate, dayLabel, isLiveSale, balanceOf, instalmentStatus, billedPeriods, nextPeriod, type LedgerSale, type ServiceContract } from './software-business';

/** Messages a customer did not ask for: only to people who agreed. */
export type OutreachKind = 'offer' | 'review' | 'winback' | 'enquiry';
export type WhatsAppKind = 'bill' | 'payment_reminder' | 'renewal_reminder' | OutreachKind;

/** One message this device asked WhatsApp to send. */
export interface WhatsAppLogEntry {
  id: string;
  kind: WhatsAppKind;
  /** Bill id, `bill:instalment` or `agreement:period`. */
  ref: string;
  label: string;
  customer: string;
  phone: string;
  at: string;
  messageId?: string;
  /** `uncertain`: WhatsApp did not confirm, so it may or may not have arrived. */
  status: 'pending' | 'sent' | 'delivered' | 'read' | 'failed' | 'uncertain';
}

/** Number for a wa.me link or a send: digits with country code, or '' when it cannot be a mobile number. */
export function whatsAppNumber(input: string | undefined): string {
  const text = input || '';
  const digits = text.replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`;
  if (/^0[6-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return digits;
  return /^\s*\+/.test(text) && /^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith('91') ? digits : '';
}

const rupees = (amount: number) => `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const greeting = (name: string) => (!name.trim() || /^walk-?in/i.test(name.trim()) ? 'Customer' : name.trim());

export function billVars(sale: Pick<LedgerSale, 'number' | 'date' | 'customer' | 'total' | 'paid'>, shopName: string): Record<string, string> {
  const total = Math.round(Number(sale.total || 0));
  const balance = Math.round(balanceOf(sale));
  return {
    customer: greeting(sale.customer),
    shop: shopName,
    bill_no: sale.number,
    date: dayLabel(localDate(sale.date)),
    total: rupees(total),
    paid: rupees(Math.max(0, total - balance)),
    balance: balance > 0 ? rupees(balance) : '',
  };
}

export interface DueReminder {
  kind: 'payment_reminder' | 'renewal_reminder';
  ref: string;
  label: string;
  customer: string;
  phone: string;
  dueDate: string;
  overdue: boolean;
  /** Day the bill was made. */
  billedOn?: string;
  amountText: string;
  vars: Record<string, string>;
}

const DAYS_BEFORE_PAYMENT = 3;
const DAYS_BEFORE_RENEWAL = 7;

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Who should be reminded today, worked out from the bills themselves each time, so a
 * customer who has paid, or whose bill was cancelled, is never on the list.
 */
export function dueReminders(input: {
  sales: Array<LedgerSale & { deliveryDate?: string }>;
  contracts: ServiceContract[];
  shopName: string;
  upiId?: string;
  /** GST is added on top of agreement prices. */
  gstExtra: boolean;
  today: string;
}): DueReminder[] {
  const { sales, contracts, shopName, today, gstExtra } = input;
  const upi = input.upiId || '';
  const list: DueReminder[] = [];

  for (const sale of sales) {
    if (!isLiveSale(sale) || balanceOf(sale) < 1 || !whatsAppNumber(sale.phone)) continue;
    const parts = sale.instalments?.length
      ? instalmentStatus(sale, today).filter(i => i.pending >= 1).map(i => ({ ref: `${sale.id}:${i.id}`, dueDate: i.dueDate, amount: i.pending, label: `${sale.number} · ${i.label}` }))
      : [{ ref: sale.id, dueDate: localDate(sale.deliveryDate || sale.date), amount: balanceOf(sale), label: sale.number }];
    for (const part of parts) {
      if (part.dueDate > addDays(today, DAYS_BEFORE_PAYMENT)) continue;
      const amountText = rupees(part.amount);
      list.push({
        kind: 'payment_reminder', ref: part.ref, label: part.label, customer: sale.customer, phone: sale.phone || '',
        dueDate: part.dueDate, overdue: part.dueDate < today, billedOn: localDate(sale.date), amountText,
        vars: { customer: greeting(sale.customer), shop: shopName, bill_no: sale.number, amount: amountText, due_date: dayLabel(part.dueDate), upi },
      });
    }
  }

  const periods = billedPeriods(sales);
  for (const contract of contracts) {
    if (contract.deletedAt || contract.status !== 'active' || !whatsAppNumber(contract.phone)) continue;
    const dueDate = nextPeriod(contract, periods.get(contract.id) || 0).from;
    if (dueDate > addDays(today, DAYS_BEFORE_RENEWAL)) continue;
    const amountText = `${rupees(contract.amount)}${gstExtra ? ' + GST' : ''}`;
    list.push({
      kind: 'renewal_reminder', ref: `${contract.id}:${dueDate}`, label: contract.title, customer: contract.client, phone: contract.phone,
      dueDate, overdue: dueDate < today, amountText,
      vars: { customer: greeting(contract.client), shop: shopName, plan: contract.title, amount: amountText, due_date: dayLabel(dueDate), upi },
    });
  }
  return list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** Earlier sends of the same thing; its length is the next attempt number. Failed sends count too: their key may be used up. */
export const earlierSends = (log: WhatsAppLogEntry[], kind: WhatsAppKind, ref: string) => log.filter(entry => entry.kind === kind && entry.ref === ref);

/** Fills a template the way the server does, for the preview. */
export function previewTemplate(body: string, vars: Record<string, string>): string {
  return body.split('\n').flatMap(line => {
    const names = (line.match(/\{\{\s*\w+\s*\}\}/g) || []).map(word => word.replace(/[{}\s]/g, ''));
    if (names.length && names.every(name => !vars[name]?.trim())) return [];
    return [line.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => vars[name]?.trim() || '')];
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
