import * as React from 'react';
import { buildBillPdf } from '@/lib/bill-pdf';
import { localDate, type ServiceContract } from '@/lib/software-business';
import { mergeAuto, nextBill, planReminders, readAuto, rememberSend, seenSends, sendKey, withinHours, type WhatsAppAuto } from '@/lib/whatsapp-automation';
import { mergeOutreach, nextFailedLead, OUTREACH_PER_DAY, outreachGroups, outreachSentToday, outreachVars, readOutreach } from '@/lib/whatsapp-customers';
import { billVars, dueReminders, whatsAppNumber } from '@/lib/whatsapp-messages';
import type { HeldOrder, Sale, Shop } from './pos-shared';
import type { useWhatsApp } from './use-whatsapp';

const DEVICE_KEY = 'olaibooks:device-id';
/** One message a minute at most. */
const EVERY_MS = 60_000;
const FRESH_MS = 10 * 60_000;
/** Website orders are fetched every 30 seconds while online. */
const FRESH_ORDERS_MS = 3 * 60_000;

function deviceId(): string {
  try {
    const saved = localStorage.getItem(DEVICE_KEY);
    if (saved) return saved;
    const made = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_KEY, made);
    return made;
  } catch { return ''; }
}

/**
 * Sends new bills, due reminders and failed-order follow-ups by themselves while OlaiBooks is open on the chosen
 * device. Who gets what is decided by the fixed rules in lib/whatsapp-automation.
 */
export function useWhatsAppAuto({ whatsapp, tenantId, ready, online, shop, setShop, sales, contracts, gstExtra, heldOrders, websiteOrders, websiteOrdersSavedAt, category, freshen }: {
  whatsapp: ReturnType<typeof useWhatsApp>;
  tenantId: string; ready: boolean; online: boolean; shop: Shop;
  setShop: React.Dispatch<React.SetStateAction<Shop>>;
  sales: Sale[]; contracts: ServiceContract[]; gstExtra: boolean;
  heldOrders: HeldOrder[]; websiteOrders: any[]; websiteOrdersSavedAt: string | null; category: string;
  /** Brings in payments recorded on other devices. False when that could not be done. */
  freshen: () => Promise<boolean>;
}) {
  const auto = React.useMemo(() => readAuto(shop.whatsappAuto), [shop.whatsappAuto]);
  const [device, setDevice] = React.useState('');
  const [note, setNote] = React.useState('');
  React.useEffect(() => setDevice(deviceId()), []);
  const mine = Boolean(device) && auto.runner === device;
  const running = ready && mine && whatsapp.connection.enabled && (auto.reminders || auto.bills || auto.leads);

  /** Saves settings; the device that saves them becomes the one that sends. */
  const saveSettings = (change: Partial<WhatsAppAuto>) => {
    setShop(prev => {
      const current = readAuto(prev.whatsappAuto);
      const next = { ...current, ...change, runner: device, updatedAt: new Date().toISOString() };
      // Switching bills on starts from now: earlier bills are never sent.
      if (next.bills && !current.bills) next.billsSince = next.updatedAt;
      if (next.leads && !current.leads) next.leadsSince = next.updatedAt;
      return { ...prev, whatsappAuto: readAuto(next) };
    });
    setNote('');
  };

  const latest = { whatsapp, tenantId, online, shop, sales, contracts, gstExtra, heldOrders, websiteOrders, websiteOrdersSavedAt, category, freshen, auto };
  const ref = React.useRef(latest);
  ref.current = latest;

  React.useEffect(() => {
    if (!running) return;
    let live = true;
    let timer = 0;
    let pausedUntil = 0;
    let freshAt = 0;
    let leadsPausedUntil = 0;
    const failed = new Map<string, string>();
    const pause = (minutes: number, why: string) => { pausedUntil = Date.now() + minutes * 60_000; setNote(why); };

    const deliver = async (kind: Parameters<typeof whatsapp.deliver>[0], item: Parameters<typeof whatsapp.deliver>[1], pdf?: Parameters<typeof whatsapp.deliver>[2]) => {
      const result = await ref.current.whatsapp.deliver(kind, item, pdf);
      if (!live) return;
      if (result.ok || result.code === 'SEND_UNCERTAIN') { setNote(''); return; }
      if (result.code === 'OPTED_OUT') return;
      // A wrong number or refused message must not hold up everyone else: skip it until tomorrow.
      if (result.status === 400) { failed.set(sendKey(kind, item.ref), localDate(new Date())); return; }
      // The limit for new chats must not hold up bills and reminders to known customers.
      if (kind === 'enquiry' && result.status === 429) { leadsPausedUntil = Date.now() + 60 * 60_000; setNote(`Failed-order follow-ups are waiting: ${result.message}`); return; }
      pause(result.status === 429 ? 30 : 10, result.message);
      void ref.current.whatsapp.refresh().catch(() => undefined);
    };

    /** One message to a customer whose website order failed. True when this round is used up. */
    const followUp = async (seen: ReturnType<typeof seenSends>, today: string, now: Date, skipped: (key: string) => boolean) => {
      const { sales: s, heldOrders: held, websiteOrders: web, websiteOrdersSavedAt: savedAt, shop: sh, category: sector, auto: rules } = ref.current;
      if (outreachSentToday(seen, today) >= OUTREACH_PER_DAY) return false;
      const settings = readOutreach(sh.whatsappCustomers);
      const people = outreachGroups({ sales: s, heldOrders: held, websiteOrders: web, settings, category: sector, seen, stopped: rules.stopped, today }).enquiry;
      const person = nextFailedLead(people.filter(item => !skipped(sendKey('enquiry', `${item.phone}:${today}`))), rules.leadsSince, now);
      if (!person) return false;
      // The customer may have paid on a second try: only act on orders checked just now.
      if (Date.now() - Date.parse(savedAt || '') < FRESH_ORDERS_MS) {
        if (Date.now() - freshAt <= FRESH_MS) {
          await deliver('enquiry', { ref: `${person.phone}:${today}`, label: 'Failed website order', customer: person.name, phone: `+${person.phone}`, vars: outreachVars('enquiry', person, settings, sh.name, sector, today) });
          return true;
        }
        if (await ref.current.freshen()) { freshAt = Date.now(); return true; }
      }
      setNote('Failed-order follow-ups are waiting: the latest website orders could not be checked.');
      return false;
    };

    const tick = async () => {
      const now = new Date();
      const today = localDate(now);
      const { whatsapp: wa, online: isOnline, auto: rules, shop: store, sales: bills } = ref.current;
      if (!isOnline || !wa.isLogReady() || wa.isSending() || now.getTime() < pausedUntil) return;
      if (wa.connection.state !== 'connected') {
        pause(5, 'WhatsApp is not connected. Open Connection and link your number.');
        await wa.refresh().catch(() => undefined);
        return;
      }
      const seen = seenSends(rules, wa.currentLog());
      const skipped = (key: string) => failed.get(key) === today;

      const bill = nextBill(bills.filter(sale => !skipped(sendKey('bill', sale.id))), rules, seen, now);
      if (bill) {
        const pdf = await buildBillPdf(bill, store).catch(() => null);
        if (live) await deliver('bill', { ref: bill.id, label: bill.number, customer: bill.customer, phone: bill.phone, vars: billVars(bill, store.name) }, pdf);
        return;
      }
      if (!withinHours(rules, now)) return;
      if (rules.leads && now.getTime() >= leadsPausedUntil && await followUp(seen, today, now, skipped)) return;
      if (!rules.reminders) return;
      const next = () => {
        const { sales: s, contracts: c, shop: sh, gstExtra: gst } = ref.current;
        const due = dueReminders({ sales: s, contracts: c, shopName: sh.name, upiId: sh.upiId, gstExtra: gst, today });
        return planReminders(due.filter(item => !skipped(sendKey(item.kind, item.ref))), rules, seen, today).find(plan => plan.action === 'send');
      };
      const plan = next();
      if (!plan) return;
      // A payment may have been recorded on another device: check before asking anyone to pay.
      if (Date.now() - freshAt > FRESH_MS) {
        if (await ref.current.freshen()) freshAt = Date.now();
        else setNote('Reminders are waiting: the latest payments could not be checked.');
        return;
      }
      await deliver(plan.item.kind, plan.item);
    };

    const loop = async () => {
      try { await tick(); } catch { /* the next round tries again */ }
      if (live) timer = window.setTimeout(() => void loop(), EVERY_MS);
    };
    timer = window.setTimeout(() => void loop(), EVERY_MS);
    return () => { live = false; window.clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the loop reads the latest values from the ref
  }, [running, tenantId]);

  return { auto, mine, running, note, saveSettings };
}

/** The customer replied STOP: nothing more goes to this number. */
export function recordStop(setShop: React.Dispatch<React.SetStateAction<Shop>>, phoneText: string) {
  const phone = whatsAppNumber(phoneText);
  setShop(prev => {
    const current = readAuto(prev.whatsappAuto);
    return !phone || current.stopped.includes(phone) ? prev : { ...prev, whatsappAuto: { ...current, stopped: [...current.stopped, phone] } };
  });
}

/** Used by every send, manual or automatic, so both follow the same history. */
export function recordSend(setShop: React.Dispatch<React.SetStateAction<Shop>>, sent: Parameters<typeof rememberSend>[1], stillDue: Set<string>) {
  setShop(prev => ({ ...prev, whatsappAuto: rememberSend(readAuto(prev.whatsappAuto), sent, stillDue) }));
}

/** Shop details from the cloud: WhatsApp settings and lists are merged, never replaced. */
export function withMergedAuto<T extends Record<string, unknown>>(incoming: T, mine: Shop): T {
  return {
    ...incoming,
    ...(incoming.whatsappAuto && mine.whatsappAuto ? { whatsappAuto: mergeAuto(mine.whatsappAuto, incoming.whatsappAuto) } : {}),
    ...(incoming.whatsappCustomers && mine.whatsappCustomers ? { whatsappCustomers: mergeOutreach(mine.whatsappCustomers, incoming.whatsappCustomers) } : {}),
  };
}
