import { z } from 'zod';

const money = z.union([
  z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/),
  z.number().finite().nonnegative().max(9999999999),
]);

export const ConnectWebsiteSchema = z.object({
  name: z.string().trim().min(1).max(120),
  domain: z.string().trim().min(3).max(253).regex(/^[a-z0-9.-]+$/i),
  platform: z.enum(['CUSTOM', 'SHOPIFY', 'WOOCOMMERCE', 'WORDPRESS', 'MAGENTO', 'API']).default('CUSTOM'),
});

const text = (max: number) => z.string().trim().max(max);

const WebhookItemSchema = z.object({
  sku: text(80).optional(),
  productCode: text(80).optional(),
  code: text(80).optional(),
  name: text(200).optional(),
  productName: text(200).optional(),
  itemName: text(200).optional(),
  title: text(200).optional(),
  quantity: z.coerce.number().int().min(1).max(100000).optional(),
  qty: z.coerce.number().int().min(1).max(100000).optional(),
  unitPrice: money.optional(),
  price: money.optional(),
  sellingPrice: money.optional(),
  rate: money.optional(),
  amount: money.optional(),
  taxRate: z.coerce.number().finite().min(0).max(100).optional(),
  gstRate: z.coerce.number().finite().min(0).max(100).optional(),
  taxInclusive: z.boolean().optional(),
  hsnCode: text(24).optional(),
  variant: text(120).optional(),
  weight: text(80).optional(),
  note: text(500).optional(),
}).passthrough().refine(
  (item) => item.sku || item.productCode || item.code || item.name || item.productName || item.itemName || item.title,
  'Each item needs a name or a SKU',
);

/**
 * A website order or live status update. Supports OlaiBooks standard JSON,
 * raw e-commerce / MongoDB documents (`_id`, `address.*`, `gst`, `deliveryCharge`),
 * common aliases, custom Admin-mapped paths, and status-only updates.
 */
export const WebsiteOrderSchema = z.object({
  eventId: text(180).min(1).optional(),
  eventType: text(60).optional(),
  externalOrderId: z.union([text(180).min(1), z.number().int().nonnegative()]).transform(String).optional(),
  _id: z.any().optional(),
  id: z.union([text(180).min(1), z.number().int().nonnegative()]).transform(String).optional(),
  orderId: z.union([text(180).min(1), z.number().int().nonnegative()]).transform(String).optional(),
  orderNumber: z.union([text(80), z.number().int().nonnegative().transform(String)]).optional(),
  trackingCode: text(80).optional(),
  orderDate: text(60).optional(),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).default('INR'),
  orderStatus: text(40).optional(),
  status: text(40).optional(),
  customer: z.object({
    name: text(160).optional(),
    email: z.string().trim().email().max(254).optional().or(z.literal('')),
    phone: text(40).optional(),
    address: text(500).optional(),
    city: text(100).optional(),
    state: text(100).optional(),
    pincode: text(20).optional(),
    gstin: text(20).optional(),
  }).passthrough().optional(),
  address: z.record(z.any()).optional(),
  shippingAddress: z.union([text(500), z.record(z.any())]).optional(),
  items: z.array(WebhookItemSchema).max(200).optional(),
  subtotal: money.optional(),
  total: money.optional(),
  grandTotal: money.optional(),
  shipping: money.optional(),
  deliveryCharge: money.optional(),
  delivery_charge: money.optional(),
  shippingCharge: money.optional(),
  convenienceFee: money.optional(),
  convenience_fee: money.optional(),
  platformFee: money.optional(),
  handlingFee: money.optional(),
  discount: money.optional(),
  gst: z.union([money, text(120)]).optional(),
  taxInclusive: z.boolean().optional(),
  couponCode: text(60).optional(),
  paymentMethod: text(60).optional(),
  payment_method: text(60).optional(),
  paymentStatus: text(40).optional(),
  payment_status: text(40).optional(),
  isPaid: z.boolean().optional(),
  deliveryDate: text(60).optional(),
  deliverySlot: text(80).optional(),
  notes: text(2000).optional(),
}).passthrough().superRefine((data, ctx) => {
  const hasId = Boolean(data.externalOrderId || data._id || data.id || data.orderId || data.orderNumber || data.trackingCode);
  if (!hasId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['externalOrderId'],
      message: 'Provide an order identifier (externalOrderId, _id, id, or orderNumber).',
    });
  }
  const hasExplicitEmptyItems = Array.isArray(data.items) && data.items.length === 0;
  const hasItems = Array.isArray(data.items) && data.items.length > 0;
  const isStatusEvent = Boolean(
    data.orderStatus
    || data.status
    || data.paymentStatus
    || data.payment_status
    || data.isPaid !== undefined
    || (data.eventType && /status|update/i.test(data.eventType)),
  );
  if (hasExplicitEmptyItems || (!hasItems && !isStatusEvent && !hasId)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['items'],
      message: 'Provide at least one item or a status/paymentStatus update.',
    });
  } else if (!hasItems && !isStatusEvent) {
    // Allow custom root payloads (e.g. mapped `line_items` / `products` / `order.items`)
    const hasAltItems = Array.isArray((data as any).line_items)
      || Array.isArray((data as any).products)
      || Array.isArray((data as any).order?.items)
      || Array.isArray((data as any).data?.items);
    if (!hasAltItems) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['items'],
        message: 'Provide at least one item or a status/paymentStatus update.',
      });
    }
  }
});
