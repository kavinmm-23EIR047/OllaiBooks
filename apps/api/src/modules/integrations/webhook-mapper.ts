export interface WebhookFieldMapping {
  externalOrderId?: string;
  orderNumber?: string;
  orderDate?: string;
  orderStatus?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  customerCity?: string;
  customerState?: string;
  customerPincode?: string;
  itemsPath?: string;
  itemSku?: string;
  itemName?: string;
  itemVariant?: string;
  itemQty?: string;
  itemPrice?: string;
  subtotal?: string;
  deliveryCharge?: string;
  convenienceFee?: string;
  discount?: string;
  gst?: string;
  total?: string;
  deliveryDate?: string;
  deliverySlot?: string;
  notes?: string;
}

export interface WebhookBillingRules {
  defaultGstRate?: number;
  taxInclusiveByDefault?: boolean;
  convenienceFeePercent?: number;
  flatConvenienceFee?: number;
  roundConvenienceFee?: boolean;
  defaultPaymentStatus?: string;
  defaultPaymentMethod?: string;
}

export interface TenantWebhookConfig {
  preset?: 'standard' | 'mongodb-ecommerce' | 'custom';
  fieldMap?: WebhookFieldMapping;
  billingRules?: WebhookBillingRules;
}

export interface MappedWebhookItem {
  sku?: string;
  name?: string;
  variant?: string;
  quantity: number;
  unitPrice?: string | number;
  taxRate?: number;
  taxInclusive?: boolean;
  hsnCode?: string;
  note?: string;
}

export interface MappedWebhookOrder {
  eventId?: string;
  eventType?: string;
  externalOrderId: string;
  orderNumber?: string;
  orderDate?: string;
  currency: string;
  orderStatus?: unknown;
  paymentStatus?: unknown;
  paymentMethod?: string;
  isPaid?: boolean;
  customer: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    gstin?: string;
  };
  shippingAddress?: string;
  items: MappedWebhookItem[];
  subtotal?: number;
  total?: number;
  deliveryCharge?: number;
  convenienceFee?: number;
  discount?: number;
  gstAmount?: number;
  taxInclusive?: boolean;
  inferredTaxRate?: number;
  deliveryDate?: string;
  deliverySlot?: string;
  notes?: string;
  couponCode?: string;
  billingRules: WebhookBillingRules;
}

/** Reads dot paths with optional `a | b` fallback and `a + b + c` string concatenation. */
export function readMappedPath(source: any, pathSpec?: string): unknown {
  if (!source || typeof source !== 'object' || !pathSpec || !pathSpec.trim()) return undefined;
  const spec = pathSpec.trim();
  if (spec.includes('+')) {
    const joined = spec
      .split('+')
      .map((part) => readMappedPath(source, part.trim()))
      .map((v) => (v === undefined || v === null ? '' : String(v).trim()))
      .filter(Boolean)
      .join(', ');
    return joined || undefined;
  }
  const alternatives = spec.split('|').map((s) => s.trim()).filter(Boolean);
  for (const alt of alternatives) {
    let cur: any = source;
    for (const seg of alt.split('.')) {
      if (cur === null || cur === undefined || typeof cur !== 'object') {
        cur = undefined;
        break;
      }
      cur = cur[seg];
    }
    if (cur !== undefined && cur !== null && cur !== '') return cur;
  }
  return undefined;
}

function toFiniteNumber(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : undefined;
  const cleaned = String(value).replace(/[^0-9.-]/g, '');
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function firstValue(...candidates: unknown[]): unknown {
  for (const item of candidates) {
    if (item !== undefined && item !== null && String(item).trim() !== '') return item;
  }
  return undefined;
}

function unwrapMongoId(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string' || typeof val === 'number') return String(val).trim();
  if (typeof val === 'object' && '$oid' in (val as any)) return String((val as any).$oid).trim();
  return '';
}

function unwrapDate(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val.trim() || undefined;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object' && '$date' in (val as any)) return String((val as any).$date).trim() || undefined;
  return undefined;
}

/** "failed", "payment_failed", "declined"… A failed delivery is a real order, not a failed one. */
export function saysFailed(value: unknown): boolean {
  const text = String(value || '');
  return /fail|declined|unsuccessful|abandoned/i.test(text) && !/deliver|shipment|dispatch/i.test(text);
}

/**
 * Normalizes any website webhook JSON (OlaiBooks standard, raw MongoDB store order,
 * WooCommerce/Shopify payload, or custom admin-configured dot paths) into one clean shape.
 */
export function mapIncomingWebhookOrder(
  raw: Record<string, any>,
  rawTenantAppConfig?: any,
): MappedWebhookOrder {
  const payload = raw && typeof raw === 'object' ? raw : {};
  const webhookConfig: TenantWebhookConfig =
    rawTenantAppConfig && typeof rawTenantAppConfig === 'object' && rawTenantAppConfig.webhook
      ? rawTenantAppConfig.webhook
      : {};
  const map: WebhookFieldMapping = webhookConfig.fieldMap || {};
  const rules: WebhookBillingRules = webhookConfig.billingRules || {};

  const addrObj = payload.address && typeof payload.address === 'object' ? payload.address : {};
  const custObj = payload.customer && typeof payload.customer === 'object' ? payload.customer : {};

  const rawExt = firstValue(
    unwrapMongoId(readMappedPath(payload, map.externalOrderId)),
    payload.externalOrderId,
    unwrapMongoId(payload._id),
    payload.orderId,
    payload.id,
    payload.orderNumber,
    payload.trackingCode,
  );
  const externalOrderId = String(rawExt ?? '').trim();

  const rawOrderNo = firstValue(
    readMappedPath(payload, map.orderNumber),
    payload.orderNumber,
    payload.order_number,
    payload.orderNo,
    payload.trackingCode,
  );
  const orderNumber = rawOrderNo !== undefined ? String(rawOrderNo).trim() : undefined;

  const autoAddr = [addrObj.houseNo, addrObj.street, addrObj.landmark].filter(Boolean).join(', ');
  const customerAddressVal = firstValue(
    readMappedPath(payload, map.customerAddress),
    custObj.address,
    autoAddr,
    typeof payload.shippingAddress === 'string' ? payload.shippingAddress : undefined,
    payload.shippingAddress?.address1,
  );

  const rawItemsContainer = readMappedPath(payload, map.itemsPath);
  const itemsSource = Array.isArray(rawItemsContainer)
    ? rawItemsContainer
    : Array.isArray(payload.items)
      ? payload.items
      : Array.isArray(payload.line_items)
        ? payload.line_items
        : Array.isArray(payload.products)
          ? payload.products
          : [];

  const items: MappedWebhookItem[] = itemsSource.map((item: any) => {
    const sku = firstValue(readMappedPath(item, map.itemSku), item?.sku, item?.productCode, item?.code);
    const name = firstValue(readMappedPath(item, map.itemName), item?.name, item?.productName, item?.title, item?.itemName);
    const variant = firstValue(readMappedPath(item, map.itemVariant), item?.variant, item?.weight, item?.size);
    const qtyRaw = firstValue(readMappedPath(item, map.itemQty), item?.quantity, item?.qty);
    const qtyNum = Math.max(1, Math.round(toFiniteNumber(qtyRaw) || 1));
    const unitRaw = firstValue(
      readMappedPath(item, map.itemPrice),
      item?.unitPrice,
      item?.price,
      item?.sellingPrice,
      item?.rate,
      item?.amount,
    );
    const unitNum = toFiniteNumber(unitRaw);
    const taxRateNum = toFiniteNumber(item?.taxRate ?? item?.gstRate);
    return {
      ...(sku !== undefined ? { sku: String(sku).trim() } : {}),
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(variant !== undefined ? { variant: String(variant).trim() } : {}),
      quantity: qtyNum,
      ...(unitNum !== undefined ? { unitPrice: unitNum } : {}),
      ...(taxRateNum !== undefined ? { taxRate: taxRateNum } : {}),
      ...(item?.taxInclusive !== undefined ? { taxInclusive: Boolean(item.taxInclusive) } : {}),
      ...(item?.hsnCode || item?.hsn ? { hsnCode: String(item.hsnCode || item.hsn).trim() } : {}),
      ...(item?.note ? { note: String(item.note).trim() } : {}),
    };
  });

  const gstMapped = firstValue(
    readMappedPath(payload, map.gst),
    payload.gst,
    payload.taxTotal,
    payload.tax,
  );
  let gstAmount: number | undefined;
  let inferredInclusive: boolean | undefined = payload.taxInclusive !== undefined ? Boolean(payload.taxInclusive) : undefined;
  let inferredTaxRate: number | undefined;
  if (typeof gstMapped === 'number') {
    gstAmount = toFiniteNumber(gstMapped);
  } else if (typeof gstMapped === 'string') {
    if (/inclusive|included/i.test(gstMapped)) inferredInclusive = true;
    const pctMatch = gstMapped.match(/(\d+(?:\.\d+)?)\s*%/);
    if (pctMatch) inferredTaxRate = Number(pctMatch[1]);
    if (/^\s*\d+(?:\.\d+)?\s*$/.test(gstMapped)) gstAmount = Number(gstMapped);
  }
  if (inferredInclusive === undefined && rules.taxInclusiveByDefault !== undefined) {
    inferredInclusive = Boolean(rules.taxInclusiveByDefault);
  }
  if (inferredTaxRate === undefined && rules.defaultGstRate !== undefined && Number.isFinite(Number(rules.defaultGstRate))) {
    inferredTaxRate = Number(rules.defaultGstRate);
  }

  const deliveryCharge = toFiniteNumber(firstValue(
    readMappedPath(payload, map.deliveryCharge),
    payload.shipping,
    payload.deliveryCharge,
    payload.delivery_charge,
    payload.shippingCharge,
    payload.shipping_charge,
  ));
  const convenienceFee = toFiniteNumber(firstValue(
    readMappedPath(payload, map.convenienceFee),
    payload.convenienceFee,
    payload.convenience_fee,
    payload.platformFee,
    payload.platform_fee,
    payload.handlingFee,
    payload.handling_fee,
  ));
  const subtotal = toFiniteNumber(firstValue(readMappedPath(payload, map.subtotal), payload.subtotal));
  const total = toFiniteNumber(firstValue(readMappedPath(payload, map.total), payload.total, payload.grandTotal));
  const discount = toFiniteNumber(firstValue(readMappedPath(payload, map.discount), payload.discount, payload.discountTotal));

  const paymentStatusRaw = firstValue(
    readMappedPath(payload, map.paymentStatus),
    payload.paymentStatus,
    payload.payment_status,
  );
  const paymentMethodRaw = firstValue(
    readMappedPath(payload, map.paymentMethod),
    payload.paymentMethod,
    payload.payment_method,
  );
  const orderStatusRaw = firstValue(
    readMappedPath(payload, map.orderStatus),
    payload.orderStatus,
    payload.status,
  );

  const deliveryDateRaw = firstValue(
    unwrapDate(readMappedPath(payload, map.deliveryDate)),
    unwrapDate(payload.deliveryDate),
  );
  const orderDateRaw = firstValue(
    unwrapDate(readMappedPath(payload, map.orderDate)),
    unwrapDate(payload.orderDate),
    unwrapDate(payload.createdAt),
  );
  const deliverySlotRaw = firstValue(
    readMappedPath(payload, map.deliverySlot),
    payload.deliverySlot,
    payload.delivery_slot,
    payload.timeSlot,
  );
  const notesRaw = firstValue(
    readMappedPath(payload, map.notes),
    payload.notes,
    payload.giftMessage,
  );

  return {
    ...(payload.eventId ? { eventId: String(payload.eventId).trim() } : {}),
    ...(payload.eventType ? { eventType: String(payload.eventType).trim() } : {}),
    externalOrderId,
    ...(orderNumber ? { orderNumber } : {}),
    ...(orderDateRaw ? { orderDate: String(orderDateRaw) } : {}),
    currency: String(payload.currency || 'INR').trim().toUpperCase().slice(0, 3) || 'INR',
    orderStatus: orderStatusRaw,
    // The shop's default (often PAID) must never turn a failed order into a paid one.
    paymentStatus: paymentStatusRaw ?? (saysFailed(orderStatusRaw) ? 'FAILED' : rules.defaultPaymentStatus),
    ...(paymentMethodRaw !== undefined
      ? { paymentMethod: String(paymentMethodRaw).trim() }
      : rules.defaultPaymentMethod
        ? { paymentMethod: rules.defaultPaymentMethod }
        : {}),
    ...(payload.isPaid !== undefined ? { isPaid: Boolean(payload.isPaid) } : {}),
    customer: {
      name: String(firstValue(readMappedPath(payload, map.customerName), custObj.name, addrObj.fullName, addrObj.name, 'Website customer')).trim(),
      phone: firstValue(readMappedPath(payload, map.customerPhone), custObj.phone, addrObj.phone, payload.phone)
        ? String(firstValue(readMappedPath(payload, map.customerPhone), custObj.phone, addrObj.phone, payload.phone)).trim()
        : undefined,
      email: firstValue(readMappedPath(payload, map.customerEmail), custObj.email, addrObj.email, payload.email)
        ? String(firstValue(readMappedPath(payload, map.customerEmail), custObj.email, addrObj.email, payload.email)).trim()
        : undefined,
      address: customerAddressVal ? String(customerAddressVal).trim() : undefined,
      city: firstValue(readMappedPath(payload, map.customerCity), custObj.city, addrObj.city)
        ? String(firstValue(readMappedPath(payload, map.customerCity), custObj.city, addrObj.city)).trim()
        : undefined,
      state: firstValue(readMappedPath(payload, map.customerState), custObj.state, addrObj.state)
        ? String(firstValue(readMappedPath(payload, map.customerState), custObj.state, addrObj.state)).trim()
        : undefined,
      pincode: firstValue(readMappedPath(payload, map.customerPincode), custObj.pincode, addrObj.pincode)
        ? String(firstValue(readMappedPath(payload, map.customerPincode), custObj.pincode, addrObj.pincode)).trim()
        : undefined,
      ...(custObj.gstin ? { gstin: String(custObj.gstin).trim() } : {}),
    },
    ...(customerAddressVal ? { shippingAddress: String(customerAddressVal).trim() } : {}),
    items,
    ...(subtotal !== undefined ? { subtotal } : {}),
    ...(total !== undefined ? { total } : {}),
    ...(deliveryCharge !== undefined ? { deliveryCharge } : {}),
    ...(convenienceFee !== undefined ? { convenienceFee } : {}),
    ...(discount !== undefined ? { discount } : {}),
    ...(gstAmount !== undefined ? { gstAmount } : {}),
    ...(inferredInclusive !== undefined ? { taxInclusive: inferredInclusive } : {}),
    ...(inferredTaxRate !== undefined ? { inferredTaxRate } : {}),
    ...(deliveryDateRaw ? { deliveryDate: String(deliveryDateRaw) } : {}),
    ...(deliverySlotRaw ? { deliverySlot: String(deliverySlotRaw).trim() } : {}),
    ...(notesRaw ? { notes: String(notesRaw).trim() } : {}),
    ...(payload.couponCode ? { couponCode: String(payload.couponCode).trim() } : {}),
    billingRules: rules,
  };
}
