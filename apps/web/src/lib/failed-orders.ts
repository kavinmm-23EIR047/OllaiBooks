/**
 * Website orders whose payment or checkout failed. They are kept and shown, but they are
 * not sales: no revenue, dues, deliveries or order counts. They are only WhatsApp leads.
 */
/** "failed", "payment_failed", "declined"… A failed delivery is a real order, not a failed one. */
export const saysFailed = (value: unknown) => {
  const text = String(value || '');
  return /fail|declined|unsuccessful|abandoned/i.test(text) && !/deliver|shipment|dispatch/i.test(text);
};
const upper = (value: unknown) => String(value || '').trim().toUpperCase();
const LIVE = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

export function isFailedWebsiteOrder(order: any): boolean {
  const payment = upper(order?.paymentStatus);
  const status = upper(order?.orderStatus);
  // The shop already handed it over: it is a real order whatever the payment said.
  if (status === 'SHIPPED' || status === 'DELIVERED') return false;
  return saysFailed(payment) || (saysFailed(status) && !['PAID', 'PARTIALLY_PAID', 'REFUNDED'].includes(payment));
}

/** The payment status after a website update. An accepted order is no longer a failed one. */
export function paymentAfterUpdate(existing: any, update: any): string | undefined {
  if (update?.paymentStatus) return update.paymentStatus;
  return isFailedWebsiteOrder(existing) && LIVE.includes(upper(update?.orderStatus)) ? 'PENDING' : undefined;
}

/** When the customer tried again and the same order went through, the failed copy is left out. */
export function withoutRetried<T>(orders: T[]): T[] {
  if (!orders.some(isFailedWebsiteOrder)) return orders;
  const key = (order: any) => (order?.externalOrderId ? `${order.websiteId || order.website?.id || ''}:${order.externalOrderId}` : '');
  const placed = new Set(orders.filter(order => !isFailedWebsiteOrder(order)).map(key).filter(Boolean));
  return orders.filter(order => !isFailedWebsiteOrder(order) || !placed.has(key(order)));
}
