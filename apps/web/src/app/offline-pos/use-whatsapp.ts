import * as React from 'react';
import { ApiClient } from '@/lib/api-client';
import { buildBillPdf } from '@/lib/bill-pdf';
import type { PrintableSale } from '@/lib/print-documents';
import { loadEncryptedCache, saveEncryptedCache } from '@/lib/offline-pos-storage';
import { localDate } from '@/lib/software-business';
import { billVars, earlierSends, whatsAppNumber, type DueReminder, type WhatsAppKind, type WhatsAppLogEntry } from '@/lib/whatsapp-messages';
import type { Shop } from './pos-shared';

export interface WhatsAppConnection {
  enabled: boolean;
  state: 'off' | 'disconnected' | 'starting' | 'qr' | 'connected' | 'error';
  phone?: string;
  name?: string;
  qrCode?: string;
  problem?: string;
}

const OFF: WhatsAppConnection = { enabled: false, state: 'off' };
const LOG_NAME = 'whatsapp-log';
const LOG_LIMIT = 500;

/** WhatsApp for the open workspace: connection, sending, and what this device sent. Hidden unless the server has it switched on. */
export function useWhatsApp({ tenantId, ready, online, shop, notify }: {
  tenantId: string; ready: boolean; online: boolean; shop: Shop;
  notify: (kind: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}) {
  const [connection, setConnection] = React.useState<WhatsAppConnection>(OFF);
  const [log, setLog] = React.useState<WhatsAppLogEntry[]>([]);
  const [sending, setSending] = React.useState<string | null>(null);
  const logRef = React.useRef<WhatsAppLogEntry[]>([]);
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
    setConnection(OFF); setLog([]); logRef.current = [];
    if (!ready || !tenantId) return;
    let live = true;
    void loadEncryptedCache<WhatsAppLogEntry[]>(LOG_NAME, [], tenantId).then(saved => {
      if (live && Array.isArray(saved)) { logRef.current = saved; setLog(saved); }
    });
    return () => { live = false; };
  }, [tenantId, ready]);

  React.useEffect(() => {
    if (!ready || !tenantId || !online) return;
    // An older API or an offline sign-in has no WhatsApp: the feature simply stays hidden.
    void refresh().catch(() => undefined);
  }, [tenantId, ready, online, refresh]);

  const send = async (kind: WhatsAppKind, item: { ref: string; label: string; customer: string; phone: string; vars: Record<string, string> }, pdf?: { filename: string; base64: string } | null) => {
    const forTenant = tenantRef.current;
    const attempt = Math.min(99, earlierSends(logRef.current, kind, item.ref).length);
    const entry: WhatsAppLogEntry = {
      id: `${Date.now()}-${kind}-${item.ref}`, kind, ref: item.ref, label: item.label, customer: item.customer, phone: item.phone, at: new Date().toISOString(), status: 'sent',
    };
    try {
      const body = { ref: item.ref, attempt, phone: item.phone, vars: item.vars };
      const result = kind === 'bill'
        ? await ApiClient.post<{ messageId: string }>('/whatsapp/send-bill', { ...body, ...(pdf ? { pdf } : {}) })
        : await ApiClient.post<{ messageId: string }>('/whatsapp/send-reminder', { ...body, kind });
      saveLog([{ ...entry, messageId: result.messageId }, ...logRef.current], forTenant);
      return true;
    } catch (reason: any) {
      if (reason?.code === 'SEND_UNCERTAIN') saveLog([{ ...entry, status: 'uncertain' }, ...logRef.current], forTenant);
      notify('error', reason?.code === 'SEND_UNCERTAIN' ? 'WhatsApp message not confirmed' : 'WhatsApp message not sent', reason?.message || 'Try again.');
      return false;
    }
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
      notify('success', 'Bill sent on WhatsApp', pdf ? `${sale.number} · ${sale.phone}` : `${sale.number} · sent as text, because the PDF supports English letters only.`);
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

  return { connection, setConnection, refresh, log, refreshLog, sending, sendBill, sendReminder, remindedToday };
}
