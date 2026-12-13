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

/**
 * A website order. Only an order id and at least one item are required, so
 * every order placed on the website reaches the bill book. Items match a
 * product by SKU, then by name; anything else is kept as sent and flagged
 * "Not in products". Unknown extra fields are kept and shown in the app.
 */
export const WebsiteOrderSchema = z.object({
  eventId: text(180).min(1).optional(),
  externalOrderId: z.union([text(180).min(1), z.number().int().nonnegative()]).transform(String),
  orderNumber: text(80).optional(),
  orderDate: text(40).optional(),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/).default('INR'),
  customer: z.object({
    name: text(160).optional(),
    email: z.string().trim().email().max(254).optional().or(z.literal('')),
    phone: text(40).optional(),
    address: text(500).optional(),
    city: text(100).optional(),
    state: text(100).optional(),
    pincode: text(20).optional(),
    gstin: text(20).optional(),
  }).passthrough().default({}),
  shippingAddress: text(500).optional(),
  items: z.array(z.object({
    sku: text(80).optional(),
    name: text(200).optional(),
    quantity: z.coerce.number().int().min(1).max(100000).default(1),
    unitPrice: money.optional(),
    taxRate: z.coerce.number().finite().min(0).max(100).optional(),
    taxInclusive: z.boolean().optional(),
    hsnCode: text(24).optional(),
    variant: text(120).optional(),
    note: text(500).optional(),
  }).passthrough().refine((item) => item.sku || item.name, 'Each item needs a name or a SKU')).min(1).max(200),
  shipping: money.optional(),
  convenienceFee: money.optional(),
  platformFee: money.optional(),
  handlingFee: money.optional(),
  discount: money.optional(),
  taxInclusive: z.boolean().optional(),
  couponCode: text(60).optional(),
  paymentMethod: text(60).optional(),
  paymentStatus: text(40).optional(),
  deliveryDate: text(40).optional(),
  deliverySlot: text(80).optional(),
  notes: text(2000).optional(),
}).passthrough();
