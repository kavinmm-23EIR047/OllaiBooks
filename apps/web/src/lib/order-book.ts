import { isFailedWebsiteOrder } from './failed-orders';

export type OrderBookSource = 'shop' | 'website';
/** 'failed' lists failed website orders; every other tab leaves them out. */
export type OrderBookTab = 'all' | 'failed' | OrderBookSource;
export type OrderBookDateScope = 'current-financial-year' | 'previous-financial-year' | 'last-and-current-month' | 'current-month' | 'last-month' | 'last-7-days' | 'all';

export type OrderBookEntry = {
  id: string;
  source: OrderBookSource;
  sourceLabel: string;
  orderNumber: string;
  date: string;
  customerName: string;
  customerPhone: string;
  total: number;
  paymentStatus: string;
  paymentMethod: string;
  items: Array<{ name: string; quantity: number; price?: number; sku?: string; variantName?: string; variant?: string; weight?: string }>;
  raw: any;
  /** One running number across shop and website orders, oldest = 1. Stays the same when filtering. */
  serialNo: number;
  /** For a shop bill made from a website order: that website order (shown as one row, not two). */
  linkedWebsiteOrder?: any;
  /** Payment or checkout failed on the website: a lead, never a sale. */
  failed?: boolean;
};

const NUMERIC_COLLATOR = new Intl.Collator(undefined, { numeric: true });

function toDateNumber(value: unknown) {
  const timestamp = new Date(String(value || '')).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

/**
 * One list of shop and website orders: de-duplicated, numbered in time order
 * (S.No 1 = oldest) and returned newest first.
 */
export function buildOrderBook(shopOrders: any[], websiteOrders: any[]): OrderBookEntry[] {
  const entries = new Map<string, Omit<OrderBookEntry, 'serialNo'>>();
  const websiteById = new Map<string, any>();
  for (const order of websiteOrders) if (order?.id) websiteById.set(String(order.id), order);
  // A website order billed in POS is the same order: keep only the bill.
  const billedWebsiteIds = new Set<string>();
  for (const order of shopOrders) {
    if (order?.websiteOrderId && order.status !== 'void') billedWebsiteIds.add(String(order.websiteOrderId));
  }

  for (const order of shopOrders) {
    if (!order?.id) continue;
    const id = String(order.id);
    const total = Number(order.total) || 0;
    const paid = Number(order.paid ?? total) || 0;
    const balance = Math.max(0, Number(order.balanceDue ?? total - paid));
    const paymentStatus = balance > 0.01 ? 'ADVANCE / BAL DUE' : order.sync === 'synced' ? 'SYNCED' : 'SAVED ON DEVICE';
    const customerName = typeof order.customer === 'string'
      ? (order.customer || 'Walk-in customer')
      : String(order.customer?.name || 'Walk-in customer');
    const customerPhone = String(order.phone || (typeof order.customer === 'object' ? order.customer?.phone : '') || '');
    const linkedWebsiteOrder = order.websiteOrderId ? websiteById.get(String(order.websiteOrderId)) : undefined;
    entries.set(`shop:${id}`, {
      id,
      source: 'shop',
      sourceLabel: order.websiteOrderId ? `Website → billed${linkedWebsiteOrder?.website?.name ? ` (${linkedWebsiteOrder.website.name})` : ''}` : 'Shop / POS',
      ...(linkedWebsiteOrder ? { linkedWebsiteOrder } : {}),
      orderNumber: String(order.number || id),
      date: String(order.date || ''),
      customerName,
      customerPhone,
      total,
      paymentStatus,
      paymentMethod: String(order.method || '—'),
      items: Array.isArray(order.items) ? order.items : [],
      raw: { ...order, customer: customerName, phone: customerPhone, orderNumber: order.number, orderDate: order.date, source: 'Shop / POS' },
    });
  }

  for (const order of websiteOrders) {
    if (!order?.id) continue;
    const id = String(order.id);
    if (billedWebsiteIds.has(id)) continue;
    const failed = isFailedWebsiteOrder(order);
    entries.set(`website:${id}`, {
      id,
      source: 'website',
      sourceLabel: String(order.website?.name || order.source || 'Website'),
      orderNumber: String(order.orderNumber || id),
      date: String(order.orderDate || order.createdAt || ''),
      customerName: String(order.customer?.name || 'Website customer'),
      customerPhone: String(order.customer?.phone || order.customer?.mobile || ''),
      total: Number(order.total) || 0,
      paymentStatus: failed ? 'FAILED' : String(order.paymentStatus || 'PENDING').toUpperCase(),
      ...(failed ? { failed } : {}),
      paymentMethod: String(order.paymentMethod || order.payment?.method || 'Online'),
      items: Array.isArray(order.items) ? order.items : [],
      raw: order,
    });
  }

  // Oldest first for numbering; ties keep a fixed order so numbers never jump.
  // Dates are parsed once and one collator is reused: sorting 16k+ bills with
  // per-comparison Date parsing / localeCompare options froze the app on every save.
  const keyed = Array.from(entries.values(), (entry) => ({ entry, ts: toDateNumber(entry.date) }));
  keyed.sort((a, b) =>
    a.ts - b.ts
    || (a.entry.source < b.entry.source ? -1 : a.entry.source > b.entry.source ? 1 : 0)
    || NUMERIC_COLLATOR.compare(a.entry.orderNumber, b.entry.orderNumber)
    || (a.entry.id < b.entry.id ? -1 : a.entry.id > b.entry.id ? 1 : 0));
  // Failed orders are numbered on their own, so they leave no gaps in the real list.
  let real = 0;
  let failed = 0;
  return keyed.map(({ entry }) => ({ ...entry, serialNo: entry.failed ? ++failed : ++real })).reverse();
}

export function getOrderDateBounds(scope: OrderBookDateScope, referenceDate = new Date()): { startMs: number; endMs: number } | null {
  if (scope === 'all') return null;
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  if (scope === 'current-financial-year' || scope === 'previous-financial-year') {
    const startYear = year - (month < 3 ? 1 : 0) - (scope === 'previous-financial-year' ? 1 : 0);
    return { startMs: new Date(startYear, 3, 1).getTime(), endMs: new Date(startYear + 1, 3, 1).getTime() - 1 };
  }
  if (scope === 'last-and-current-month') {
    return {
      startMs: new Date(year, month - 1, 1, 0, 0, 0, 0).getTime(),
      endMs: new Date(year, month + 1, 0, 23, 59, 59, 999).getTime(),
    };
  }
  if (scope === 'current-month') {
    return {
      startMs: new Date(year, month, 1, 0, 0, 0, 0).getTime(),
      endMs: new Date(year, month + 1, 0, 23, 59, 59, 999).getTime(),
    };
  }
  if (scope === 'last-month') {
    return {
      startMs: new Date(year, month - 1, 1, 0, 0, 0, 0).getTime(),
      endMs: new Date(year, month, 0, 23, 59, 59, 999).getTime(),
    };
  }
  return {
    startMs: new Date(year, month, referenceDate.getDate() - 6, 0, 0, 0, 0).getTime(),
    endMs: new Date(year, month, referenceDate.getDate(), 23, 59, 59, 999).getTime(),
  };
}

export function formatRecentMonthsRange(referenceDate = new Date()): string {
  const prev = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1);
  const curr = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
  const fmt = (d: Date, withYear: boolean) =>
    d.toLocaleDateString('en-IN', { month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
  return prev.getFullYear() === curr.getFullYear()
    ? `${fmt(prev, false)} & ${fmt(curr, true)}`
    : `${fmt(prev, true)} & ${fmt(curr, true)}`;
}

/** Lower-cased search text per entry, built once (entries are rebuilt when orders change). */
const SEARCH_TEXT = new WeakMap<OrderBookEntry, string>();
const ENTRY_TS = new WeakMap<OrderBookEntry, number>();

export function filterOrderBook(
  entries: OrderBookEntry[],
  options: { tab: OrderBookTab; query: string; status?: string; dateScope?: OrderBookDateScope; referenceDate?: Date },
) {
  const query = options.query.trim().toLocaleLowerCase();
  const bounds = options.dateScope ? getOrderDateBounds(options.dateScope, options.referenceDate) : null;
  return entries.filter((entry) => {
    if (Boolean(entry.failed) !== (options.tab === 'failed')) return false;
    if ((options.tab === 'shop' || options.tab === 'website') && entry.source !== options.tab) return false;
    if (options.status && options.status !== 'ALL' && entry.paymentStatus !== options.status) return false;
    if (bounds) {
      let ts = ENTRY_TS.get(entry);
      if (ts === undefined) { ts = toDateNumber(entry.date); ENTRY_TS.set(entry, ts); }
      if (!ts || ts < bounds.startMs || ts > bounds.endMs) return false;
    }
    if (!query) return true;
    let haystack = SEARCH_TEXT.get(entry);
    if (haystack === undefined) {
      haystack = `${entry.orderNumber} ${entry.customerName} ${entry.customerPhone} ${entry.sourceLabel} ${entry.raw?.orderType || ''} ${entry.raw?.deliveryDate || ''} ${entry.raw?.deliveryAddress || ''} ${entry.raw?.customisationDescription || ''} ${entry.items.map(item => `${item.name} ${item.variantName || item.variant || item.weight || ''}`).join(' ')}`.toLocaleLowerCase();
      SEARCH_TEXT.set(entry, haystack);
    }
    return haystack.includes(query);
  });
}
