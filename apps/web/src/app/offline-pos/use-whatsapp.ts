import * as React from 'react';
import { ApiClient } from '@/lib/api-client';
import { buildBillPdf } from '@/lib/bill-pdf';
import type { PrintableSale } from '@/lib/print-documents';
import { loadEncryptedCache, saveEncryptedCache } from '@/lib/offline-pos-storage';
import { localDate } from '@/lib/software-business';
import { billVars, earlierSends, whatsAppNumber, type DueReminder, type WhatsAppKind, type WhatsAppLogEntry } from '@/lib/whatsapp-messages';
import { drawWhatsAppCard } from '@/lib/whatsapp-card';
import { readAuto, sendKey } from '@/lib/whatsapp-automation';
import type { Shop } from './pos-shared';
import { recordSend, recordStop } from './use-whatsapp-auto';

export interface WhatsAppConnection {
  enabled: boolean;
  state: 'off' | 'disconnected' | 'starting' | 'qr' | 'connected' | 'error';
  phone?: string;
  name?: string;
  qrCode?: string;
  problem?: string;
  /** A number was linked here before, so ask whether this is the same one. */
  linkedBefore?: boolean;
}

const OFF: WhatsAppConnection = { enabled: false, state: 'off' };
const LOG_NAME = 'whatsapp-log';
const LOG_LIMIT = 500;

export type SendResult = { ok: true } | { ok: false; code?: string; status?: number; message: string };

/** True only for the "unknown field: image" answer, which comes before any message is sent. */
export const isCardRefused = (reason: any) => reason?.status === 400 && /unrecognized key/i.test(String(reason?.message || '')) && /'image'/.test(String(reason?.message || ''));

/** WhatsApp for the open workspace: connection, sending, and what this device sent. Hidden unless the server has it switched on. */
export function useWhatsApp({ tenantId, ready, online, shop, setShop, unpaidRefs, notify }: {
  tenantId: string; ready: boolean; online: boolean; shop: Shop;
  setShop: React.Dispatch<React.SetStateAction<Shop>>;
  /** Reminder keys still waiting for payment: their count is kept. */
  unpaidRefs: () => Set<string>;
  notify: (kind: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}) {
  const [connection, setConnection] = React.useState<WhatsAppConnection>(OFF);
  const [log, setLog] = React.useState<WhatsAppLogEntry[]>([]);
  const [sending, setSending] = React.useState<string | null>(null);
  const logRef = React.useRef<WhatsAppLogEntry[]>([]);
  const logReady = React.useRef(false);
  const shopRef = React.useRef(shop);
  shopRef.current = shop;
  const sendingRef = React.useRef(false);
  const tenantRef = React.useRef(tenantId);
  tenantRef.current = tenantId;

  const saveLog = React.useCallback((next: WhatsAppLogEntry[], forTenant: string) => {
    if (tenantRef.current !== forTenant) return;
    logRef.current = next.slice(0, LOG_LIMIT);
    setLog(logRef.current);
    void saveEncryptedCache(LOG_NAME, logRef.current, forTenant).catch(() => undefined);
  }, []);

  /** Managers may ask for the QR code too; others only see whether it is connected. */
  const refresh = React.useCallback(async (withQr = false): Promise<WhatsAppConnection | null> => {
    const forTenant = tenantRef.current;
    const next = await ApiClient.get<WhatsAppConnection>(withQr ? '/whatsapp/connection' : '/whatsapp/status');
    if (tenantRef.current !== forTenant) return null;
    setConnection(next?.enabled ? next : OFF);
    return next;
  }, []);

  React.useEffect(() => {
    setConnection(OFF); setLog([]); logRef.current = []; logReady.current = false;
    if (!ready || !tenantId) return;
    let live = true;
    void loadEncryptedCache<WhatsAppLogEntry[]>(LOG_NAME, [], tenantId).then(saved => {
      if (!live) return;
      if (Array.isArray(saved)) { logRef.current = saved; setLog(saved); }
      logReady.current = true;
    }).catch(() => undefined);
    return () => { live = false; };
  }, [tenantId, ready]);

  React.useEffect(() => {
    if (!ready || !tenantId || !online) return;
    // An older API or an offline sign-in has no WhatsApp: the feature simply stays hidden.
    void refresh().catch(() => undefined);
  }, [tenantId, ready, online, refresh]);

  const post = async (kind: WhatsAppKind, item: { ref: string; label: string; customer: string; phone: string; vars: Record<string, string> }, pdf?: { filename: string; base64: string } | null): Promise<SendResult> => {
    const forTenant = tenantRef.current;
    const attempt = Math.min(99, Math.max(earlierSends(logRef.current, kind, item.ref).length, readAuto(shopRef.current.whatsappAuto).history[sendKey(kind, item.ref)]?.count || 0));
    const remember = () => {
      if (tenantRef.current === forTenant) recordSend(setShop, { kind, ref: item.ref, phone: item.phone, at: entry.at, count: attempt + 1 }, unpaidRefs());
    };
    const entry: WhatsAppLogEntry = {
      id: `${Date.now()}-${kind}-${item.ref}`, kind, ref: item.ref, label: item.label, customer: item.customer, phone: item.phone, at: new Date().toISOString(), status: 'sent',
    };
    try {
      // The PDF is the bill's own header; everything else gets the shop's card on top.
      const card = pdf ? null : await drawWhatsAppCard(kind, item.vars, shopRef.current);
      const body = { ref: item.ref, attempt, phone: item.phone, vars: item.vars };
      const request = (extra: { image?: string }) => (kind === 'bill'
        ? ApiClient.post<{ messageId: string }>('/whatsapp/send-bill', { ...body, ...extra, ...(pdf ? { pdf } : {}) })
        : ApiClient.post<{ messageId: string }>('/whatsapp/send-reminder', { ...body, ...extra, kind }));
      // An API that is not updated yet refuses the card before sending anything: send the text alone.
      const result = card
        ? await request({ image: card.slice(card.indexOf(',') + 1) }).catch(reason => { if (isCardRefused(reason)) return request({}); throw reason; })
        : await request({});
      saveLog([{ ...entry, messageId: result.messageId }, ...logRef.current], forTenant);
      remember();
      return { ok: true };
    } catch (reason: any) {
      if (reason?.code === 'SEND_UNCERTAIN') { saveLog([{ ...entry, status: 'uncertain' }, ...logRef.current], forTenant); remember(); }
      if (reason?.code === 'OPTED_OUT' && tenantRef.current === forTenant) recordStop(setShop, item.phone);
      return { ok: false, code: reason?.code, status: reason?.status, message: reason?.message || 'Try again.' };
    }
  };

  const send = async (...args: Parameters<typeof post>) => {
    const result = await post(...args);
    if (!result.ok) notify('error', result.code === 'SEND_UNCERTAIN' ? 'WhatsApp message not confirmed' : 'WhatsApp message not sent', result.message);
    return result.ok;
  };

  /** Automatic send: no pop-ups, the caller decides what to do with a failure. */
  const deliver = async (...args: Parameters<typeof post>): Promise<SendResult> => {
    let result: SendResult = { ok: false, code: 'BUSY', status: 429, message: 'Another message is being sent.' };
    await once(args[1].ref, async () => { result = await post(...args); });
    return result;
  };

  /** One send at a time, so quick double taps cannot start a second one. */
  const once = async (ref: string, work: () => Promise<void>) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(ref);
    try { await work(); } finally { sendingRef.current = false; setSending(null); }
  };

  const sendBill = (sale: PrintableSale) => once(sale.id, async () => {
    if (!whatsAppNumber(sale.phone)) { notify('warning', 'No WhatsApp number on this bill', 'Add a 10-digit mobile number to the bill first.'); return; }
    if (earlierSends(logRef.current, 'bill', sale.id).length && !window.confirm(`Bill ${sale.number} was already sent on WhatsApp. Send it again?`)) return;
    const pdf = await buildBillPdf(sale, shop).catch(() => null);
    if (await send('bill', { ref: sale.id, label: sale.number, customer: sale.customer, phone: sale.phone || '', vars: billVars(sale, shop.name) }, pdf)) {
      notify('success', 'Bill sent on WhatsApp', pdf ? `${sale.number} · ${sale.phone}` : `${sale.number} · sent without the PDF, because the PDF supports English letters only.`);
    }
  });

  const remindedToday = (item: Pick<DueReminder, 'kind' | 'ref'>) =>
    earlierSends(log, item.kind, item.ref).some(entry => entry.status !== 'failed' && localDate(entry.at) === localDate(new Date()));

  const sendReminder = (item: DueReminder) => once(item.ref, async () => {
    if (remindedToday(item)) return;
    if (await send(item.kind, item)) notify('success', 'Reminder sent', `${item.customer} · ${item.label}`);
  });

  /** Updates ticks (delivered, read) for recent messages. */
  const refreshLog = React.useCallback(async () => {
    const forTenant = tenantRef.current;
    const weekAgo = Date.now() - 7 * 86400000;
    const open = logRef.current.filter(entry => entry.messageId && !['read', 'failed'].includes(entry.status) && new Date(entry.at).getTime() > weekAgo).slice(0, 200);
    if (!open.length) return;
    const since = Math.min(...open.map(entry => new Date(entry.at).getTime())) - 300000;
    const { statuses } = await ApiClient.post<{ statuses: Record<string, string> }>('/whatsapp/message-status', { ids: open.map(entry => entry.messageId), since });
    const known = ['pending', 'sent', 'delivered', 'read', 'failed'];
    saveLog(logRef.current.map(entry => {
      const status = entry.messageId ? statuses[entry.messageId] : undefined;
      return status && known.includes(status) ? { ...entry, status: status as WhatsAppLogEntry['status'] } : entry;
    }), forTenant);
  }, [saveLog]);

  return { connection, setConnection, refresh, log, refreshLog, sending, sendBill, sendReminder, remindedToday, deliver, isLogReady: () => logReady.current, isSending: () => sendingRef.current, currentLog: () => logRef.current };
}
