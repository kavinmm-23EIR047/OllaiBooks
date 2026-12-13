export type OrderBookSource = 'shop' | 'website';
export type OrderBookTab = 'all' | OrderBookSource;

export type OrderBookEntry = {
  id: string;
  /** What the record is: 'shop' = a bill (Sale), 'website' = an order not billed yet. */
  source: OrderBookSource;
  /** Where the customer ordered; decides the Shop / Website tab. An imported shop order is source 'website', channel 'shop'. */
  channel: OrderBookSource;
  sourceLabel: string;
  orderNumber: string;
  date: string;
  customerName: string;
  customerPhone: string;
  total: number;
  paymentStatus: string;
  paymentMethod: string;
  items: Array<{ name: string; quantity: number; price?: number; sku?: string }>;
  raw: any;
  /** One running number across shop and website orders, oldest = 1. Stays the same when filtering. */
  serialNo: number;
  /** For a shop bill made from a website order: that website order (shown as one row, not two). */
  linkedWebsiteOrder?: any;
};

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
    const fromShopImport = linkedWebsiteOrder?.channel === 'shop';
    entries.set(`shop:${id}`, {
      id,
      source: 'shop',
      channel: 'shop',
      sourceLabel: !order.websiteOrderId ? 'Shop / POS'
        : fromShopImport ? 'Shop import → billed'
        : `Website → billed${linkedWebsiteOrder?.website?.name ? ` (${linkedWebsiteOrder.website.name})` : ''}`,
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
    entries.set(`website:${id}`, {
      id,
      source: 'website',
      channel: order.channel === 'shop' ? 'shop' : 'website',
      sourceLabel: String(order.website?.name || order.source || 'Website'),
      orderNumber: String(order.orderNumber || id),
      date: String(order.orderDate || order.createdAt || ''),
      customerName: String(order.customer?.name || 'Website customer'),
      customerPhone: String(order.customer?.phone || order.customer?.mobile || ''),
      total: Number(order.total) || 0,
      paymentStatus: String(order.paymentStatus || 'PENDING').toUpperCase(),
      paymentMethod: String(order.paymentMethod || order.payment?.method || 'Online'),
      items: Array.isArray(order.items) ? order.items : [],
      raw: order,
    });
  }

  // Oldest first for numbering; ties keep a fixed order so numbers never jump.
  const chronological = Array.from(entries.values()).sort((a, b) =>
    toDateNumber(a.date) - toDateNumber(b.date)
    || a.source.localeCompare(b.source)
    || a.orderNumber.localeCompare(b.orderNumber, undefined, { numeric: true })
    || a.id.localeCompare(b.id));
  return chronological.map((entry, index) => ({ ...entry, serialNo: index + 1 })).reverse();
}

export function filterOrderBook(
  entries: OrderBookEntry[],
  options: { tab: OrderBookTab; query: string; status?: string },
) {
  const query = options.query.trim().toLocaleLowerCase();
  return entries.filter((entry) => {
    if (options.tab !== 'all' && entry.channel !== options.tab) return false;
    if (options.status && options.status !== 'ALL' && entry.paymentStatus !== options.status) return false;
    if (!query) return true;
    const haystack = `${entry.orderNumber} ${entry.customerName} ${entry.customerPhone} ${entry.sourceLabel} ${entry.raw?.orderType || ''} ${entry.raw?.deliveryDate || ''} ${entry.raw?.deliveryAddress || ''} ${entry.raw?.customisationDescription || ''} ${entry.items.map(item => item.name).join(' ')}`.toLocaleLowerCase();
    return haystack.includes(query);
  });
}
