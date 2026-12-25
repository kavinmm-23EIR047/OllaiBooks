/**
 * Import website orders from a file (JSON, Excel .xlsx, or CSV) — works offline.
 *
 * Accepts exports from Shopify, WooCommerce, custom websites or a hand-made
 * sheet. Columns are detected by name; rows that share an order number are
 * grouped into one order (Shopify exports one row per line item).
 */
import { strFromU8, unzipSync } from 'fflate';
import { saysFailed } from './failed-orders';

export interface ImportedWebsiteOrder {
  id: string;
  imported: true;
  importedAt: string;
  importFile: string;
  orderNumber: string;
  orderDate: string;
  deliveryDate?: string;
  customer: { name: string; phone?: string; email?: string; address?: string; city?: string; state?: string };
  items: Array<{ name: string; quantity: number; unitPrice: number; sku?: string; note?: string }>;
  total: number;
  shipping?: number;
  paymentStatus: 'PAID' | 'PENDING' | 'REFUNDED' | 'FAILED';
  orderStatus: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  paymentMethod: string;
  notes?: string;
  source: 'Imported';
  orderSource?: 'shop' | 'website';
  website: { name: string };
}

export interface ImportResult {
  orders: ImportedWebsiteOrder[];
  rowsRead: number;
  warnings: string[];
  detectedColumns: string[];
}

type Row = Record<string, unknown>;

/* ---------------------------- file readers ---------------------------- */

function parseCsv(text: string): Row[] {
  const clean = text.replace(/^﻿/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] || '';
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';'
    : (firstLine.match(/\t/g) || []).length > (firstLine.match(/,/g) || []).length ? '\t' : ',';
  const rows: string[][] = [];
  let cell = '';
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((value) => value.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((value) => value.trim() !== '')) rows.push(row);
  return toObjects(rows);
}

function toObjects(rows: unknown[][]): Row[] {
  // Header = first row that has at least two non-empty cells
  const headerIndex = rows.findIndex((r) => r.filter((v) => String(v ?? '').trim()).length >= 2);
  if (headerIndex < 0) return [];
  const headers = rows[headerIndex].map((h, i) => String(h ?? '').trim() || `Column ${i + 1}`);
  return rows.slice(headerIndex + 1)
    .filter((r) => r.some((v) => String(v ?? '').trim() !== ''))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
}

function colIndex(ref: string) {
  const letters = ref.replace(/\d+/g, '');
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function parseXlsx(bytes: Uint8Array): Row[] {
  const files = unzipSync(bytes);
  const read = (path: string) => (files[path] ? strFromU8(files[path]) : '');
  const xml = (text: string) => new DOMParser().parseFromString(text, 'application/xml');

  const shared: string[] = [];
  const ss = read('xl/sharedStrings.xml');
  if (ss) {
    xml(ss).querySelectorAll('si').forEach((si) => {
      shared.push(Array.from(si.getElementsByTagName('t')).map((t) => t.textContent || '').join(''));
    });
  }

  // First sheet in workbook order
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = read('xl/workbook.xml');
  const rels = read('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const firstSheet = xml(wb).getElementsByTagName('sheet')[0];
    const rid = firstSheet?.getAttribute('r:id') || firstSheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const rel = Array.from(xml(rels).getElementsByTagName('Relationship')).find((r) => r.getAttribute('Id') === rid);
    const target = rel?.getAttribute('Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  const sheet = read(sheetPath);
  if (!sheet) throw new Error('This Excel file has no readable sheet.');

  // Cells styled as dates come through as serial numbers
  const dateStyles = new Set<number>();
  const styles = read('xl/styles.xml');
  if (styles) {
    const doc = xml(styles);
    const customDate = new Set(Array.from(doc.getElementsByTagName('numFmt'))
      .filter((f) => /[dmy]/i.test(f.getAttribute('formatCode') || '') && !/[#0]/.test(f.getAttribute('formatCode') || ''))
      .map((f) => Number(f.getAttribute('numFmtId'))));
    const xfs = doc.getElementsByTagName('cellXfs')[0];
    Array.from(xfs?.getElementsByTagName('xf') || []).forEach((xf, index) => {
      const id = Number(xf.getAttribute('numFmtId'));
      if ((id >= 14 && id <= 22) || customDate.has(id)) dateStyles.add(index);
    });
  }

  const grid: unknown[][] = [];
  xml(sheet).querySelectorAll('sheetData > row').forEach((rowEl) => {
    const values: unknown[] = [];
    rowEl.querySelectorAll('c').forEach((c) => {
      const ref = c.getAttribute('r') || '';
      const type = c.getAttribute('t');
      const style = Number(c.getAttribute('s') || -1);
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      let value: unknown = v;
      if (type === 's') value = shared[Number(v)] ?? '';
      else if (type === 'inlineStr') value = Array.from(c.getElementsByTagName('t')).map((t) => t.textContent || '').join('');
      else if (type === 'b') value = v === '1';
      else if (v !== '' && !Number.isNaN(Number(v))) {
        const n = Number(v);
        value = dateStyles.has(style) ? new Date(Math.round((n - 25569) * 86400000)).toISOString() : n;
      }
      values[ref ? colIndex(ref) : values.length] = value;
    });
    grid.push(values);
  });
  return toObjects(grid);
}

function flattenJson(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];
  if (data && typeof data === 'object') {
    for (const key of ['orders', 'items', 'data', 'results', 'records']) {
      const value = (data as Record<string, unknown>)[key];
      if (Array.isArray(value)) return value as Row[];
    }
    return [data as Row];
  }
  return [];
}

export async function readOrderFile(file: File): Promise<Row[]> {
  const name = file.name.toLowerCase();
  if (file.size > 15 * 1024 * 1024) throw new Error('File is larger than 15 MB. Export a smaller date range.');
  if (name.endsWith('.json')) {
    try { return flattenJson(JSON.parse(await file.text())); }
    catch { throw new Error('This JSON file could not be read. Check that it is valid JSON.'); }
  }
  if (name.endsWith('.xlsx')) return parseXlsx(new Uint8Array(await file.arrayBuffer()));
  if (name.endsWith('.xls')) throw new Error('Old .xls files are not supported. In Excel choose File → Save As → Excel Workbook (.xlsx) or CSV.');
  if (name.endsWith('.csv') || name.endsWith('.tsv') || name.endsWith('.txt')) return parseCsv(await file.text());
  throw new Error('Choose a .json, .xlsx or .csv file.');
}

/* ---------------------------- normalising ---------------------------- */

const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const ALIASES: Record<string, string[]> = {
  orderNumber: ['ordernumber', 'orderno', 'ordernum', 'orderid', 'order', 'invoiceno', 'invoicenumber', 'billno', 'number', 'id', 'externalorderid', 'billnumber', 'billnum', 'invno', 'vchno', 'voucherno', 'receiptno', 'billid'],
  date: ['orderdate', 'date', 'dateiso', 'orderdateiso', 'createdat', 'created', 'datecreated', 'paidat', 'ordertime', 'placedat', 'billdate', 'invoicedate', 'vchdate', 'voucherdate', 'billdatetime'],
  deliveryDate: ['deliverydate', 'deliveryon', 'requireddate', 'pickupdate', 'eventdate'],
  customer: ['customername', 'customer', 'billingname', 'shippingname', 'fullname', 'buyer', 'buyername', 'clientname', 'name', 'partyname', 'party'],
  firstName: ['billingfirstname', 'firstname', 'shippingfirstname'],
  lastName: ['billinglastname', 'lastname', 'shippinglastname'],
  phone: ['phone', 'mobile', 'phonenumber', 'mobilenumber', 'billingphone', 'shippingphone', 'contact', 'contactnumber', 'whatsapp', 'mobileno', 'phoneno', 'contactno'],
  email: ['email', 'customeremail', 'billingemail', 'emailaddress'],
  address: ['address', 'deliveryaddress', 'shippingaddress', 'shippingaddress1', 'shippingstreet', 'billingaddress1', 'billingaddress', 'address1', 'street'],
  city: ['city', 'shippingcity', 'billingcity', 'town'],
  state: ['state', 'shippingprovince', 'shippingstate', 'billingstate', 'billingprovince', 'province', 'region'],
  itemName: ['lineitemname', 'itemname', 'productname', 'item', 'product', 'title', 'items', 'products', 'description', 'particulars', 'itemdescription', 'productdescription', 'itemsbreakdown', 'itembreakdown', 'itemdetails', 'lineitems'],
  qty: ['lineitemquantity', 'quantity', 'qty', 'units', 'itemquantity', 'nos', 'pcs'],
  price: ['lineitemprice', 'unitprice', 'price', 'rate', 'itemprice', 'itemcost', 'salerate', 'sellingprice', 'salesrate'],
  sku: ['lineitemsku', 'sku', 'productcode', 'itemcode', 'code'],
  total: ['total', 'ordertotal', 'grandtotal', 'grandtotalinr', 'grandtotalrs', 'totalamountinr', 'amountinr', 'totalamount', 'amount', 'amountpaid', 'nettotal', 'totalinr', 'billamount', 'netamount', 'invoiceamount', 'billtotal', 'netpayable'],
  shipping: ['shipping', 'shippingcharge', 'deliverycharge', 'deliveryfee', 'shippingtotal'],
  paymentStatus: ['paymentstatus', 'financialstatus', 'paid', 'payment'],
  orderStatus: ['orderstatus', 'fulfillmentstatus', 'status', 'deliverystatus'],
  orderSource: ['ordersource', 'saleschannel', 'channel', 'source', 'billtype'],
  paymentMethod: ['paymentmethod', 'paymentgateway', 'gateway', 'paymentmode', 'paymenttype', 'paidvia', 'paymode', 'modeofpayment', 'paidby'],
  note: ['notes', 'note', 'message', 'instructions', 'specialinstructions', 'customernote', 'cakemessage', 'remarks'],
};

function pickColumns(headers: string[], rows: Row[]) {
  const map: Record<string, string> = {};
  const used = new Set<string>();
  // Shopify exports the order number in a column called "Name" (#1001)
  const nameHeader = headers.find((h) => key(h) === 'name');
  const hasOrderColumn = headers.some((h) => ALIASES.orderNumber.includes(key(h)));
  if (nameHeader && !hasOrderColumn && rows.slice(0, 20).every((r) => /^#?\d+$/.test(text(r[nameHeader])) || !text(r[nameHeader]))) {
    map.orderNumber = nameHeader;
    used.add(nameHeader);
  }
  const byKey = new Map(headers.map((h) => [key(h), h]));
  for (const [field, aliases] of Object.entries(ALIASES)) {
    if (map[field]) continue;
    for (const alias of aliases) {
      const header = byKey.get(alias);
      if (header && !used.has(header)) { map[field] = header; used.add(header); break; }
    }
  }
  return map;
}

function text(value: unknown) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return '';
  return String(value).trim();
}

function money(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const n = Number(String(value ?? '').replace(/[₹,\s]|INR|Rs\.?/gi, ''));
  return Number.isFinite(n) ? n : 0;
}

function toIsoDate(value: unknown): string {
  const raw = text(value);
  if (!raw) return '';
  // DD/MM/YYYY or DD-MM-YYYY (Indian), optional time
  const dmy = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (dmy) {
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    const d = new Date(year, Number(dmy[2]) - 1, Number(dmy[1]), Number(dmy[4] || 0), Number(dmy[5] || 0));
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

/** Calendar day (YYYY-MM-DD) in local time — never shifted by the UTC conversion. */
function toLocalYmd(value: unknown): string {
  const iso = toIsoDate(value);
  if (!iso) return '';
  const raw = text(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function paymentStatusOf(value: string): ImportedWebsiteOrder['paymentStatus'] {
  if (saysFailed(value)) return 'FAILED';
  if (/refund/i.test(value)) return 'REFUNDED';
  if (/^(paid|yes|true|success|successful|completed?|captured|settled)$/i.test(value.trim()) || /\bpaid\b|captured|success/i.test(value)) return /unpaid|not paid/i.test(value) ? 'PENDING' : 'PAID';
  return 'PENDING';
}

function orderStatusOf(value: string): ImportedWebsiteOrder['orderStatus'] {
  if (/cancel|refund|fail|void/i.test(value)) return 'CANCELLED';
  if (/deliver|fulfil|complete|picked/i.test(value)) return 'DELIVERED';
  if (/ship|dispatch|out for/i.test(value)) return 'SHIPPED';
  if (/process|prepar|baking|kitchen/i.test(value)) return 'PROCESSING';
  if (/confirm|accept/i.test(value)) return 'CONFIRMED';
  return 'PENDING';
}

function orderSourceOf(value: string): 'shop' | 'website' | undefined {
  const v = value.trim();
  if (!v) return undefined;
  if (/^(shop|pos|store|counter|offline|walk.?in|in.?store|retail|dine.?in|takeaway)$/i.test(v) || /\b(shop|pos|store|counter|walk.?in)\b/i.test(v)) return 'shop';
  if (/^(web|website|online|shopify|woo|woocommerce|ecom|ecommerce)$/i.test(v) || /\b(web|website|online|shopify|woo)\b/i.test(v)) return 'website';
  return undefined;
}

/** OlaiBooks export: "BLACK FOREST (Qty 1 @ ₹475); BROWNIE (Qty 2 @ ₹75)" */
const QTY_AT_PRICE = /^(.*?)\s*\(\s*qty\s*([\d.]+)\s*@\s*(?:₹|rs\.?|inr)?\s*([\d.,]+)\s*\)\s*$/i;

/** "Truffle cake x2, Brownie × 1" → items */
function splitItemList(value: string): Array<{ name: string; quantity: number; unitPrice?: number }> {
  if (/\(\s*qty\s*[\d.]+\s*@/i.test(value)) {
    // Names may contain commas, so split only on ; | and new lines
    return value.split(/\s*[;\n|]\s*/).map((part) => part.trim()).filter(Boolean).map((part) => {
      const m = part.match(QTY_AT_PRICE);
      return m ? { name: m[1].trim(), quantity: Number(m[2]) || 1, unitPrice: money(m[3]) } : { name: part, quantity: 1 };
    });
  }
  return value.split(/\s*[,;\n|]\s*/).map((part) => part.trim()).filter(Boolean).map((part) => {
    const m = part.match(/^(.*?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*$/i) || part.match(/^(\d+(?:\.\d+)?)\s*[x×*]\s*(.*)$/i);
    if (!m) return { name: part, quantity: 1 };
    return /^\d/.test(m[1]) && !/^\d/.test(m[2]) ? { name: m[2].trim(), quantity: Number(m[1]) } : { name: m[1].trim(), quantity: Number(m[2]) };
  });
}

export function importIdFor(orderNumber: string) {
  return `imp-${key(orderNumber) || 'order'}`;
}

/**
 * Duplicate key for imported shop bills. Shop bill numbers restart every
 * financial year, so the number alone is not unique: bill 3036 of 13-Dec-2026
 * is a different bill from an older 3036. Match on number + order day.
 */
export function shopImportKey(orderNumber: string, date?: string) {
  return `${key(String(orderNumber || '')) || 'order'}|${String(date || '').slice(0, 10)}`;
}

/** Nested JSON order (has an items / line_items array) → flat rows */
function expandNested(row: Row): Row[] {
  const lines = (row.line_items || row.lineItems || row.items || row.products || row.order_items) as unknown;
  if (!Array.isArray(lines) || !lines.length || typeof lines[0] !== 'object') return [row];
  const billing = (row.billing || row.billing_address || row.customer || {}) as Record<string, unknown>;
  const shipping = (row.shipping || row.shipping_address || {}) as Record<string, unknown>;
  const customerName = text(billing.name) || [text(billing.first_name), text(billing.last_name)].filter(Boolean).join(' ') || text(row.customer_name) || text((row.customer as any)?.name);
  const base: Row = {
    orderNumber: text(row.order_number) || text(row.orderNumber) || text(row.number) || text(row.name) || text(row.id),
    date: row.date_created || row.created_at || row.createdAt || row.orderDate || row.date,
    deliveryDate: row.delivery_date || row.deliveryDate,
    customer: customerName,
    phone: text(billing.phone) || text(shipping.phone) || text(row.phone),
    email: text(billing.email) || text(row.email),
    address: [text(shipping.address1 || shipping.address_1 || shipping.address || billing.address1 || billing.address_1 || billing.address), text(shipping.address2 || shipping.address_2)].filter(Boolean).join(', '),
    city: text(shipping.city || billing.city),
    state: text(shipping.province || shipping.state || billing.province || billing.state),
    total: row.total || row.total_price || row.grandTotal || row.amount,
    shipping: row.shipping_total || row.shipping || row.deliveryCharge,
    paymentStatus: row.financial_status || row.payment_status || row.paymentStatus || (row.date_paid ? 'paid' : row.status),
    orderStatus: row.fulfillment_status || row.status || row.orderStatus,
    paymentMethod: row.payment_method_title || row.payment_method || row.gateway || row.paymentMethod,
    note: row.customer_note || row.note || row.notes,
  };
  return lines.map((line: any) => ({
    ...base,
    itemName: text(line.name) || text(line.title) || text(line.product_name),
    qty: line.quantity ?? line.qty ?? 1,
    price: line.price ?? line.unitPrice ?? line.rate ?? '',
    sku: text(line.sku),
  }));
}

export function normaliseOrders(input: Row[], fileName: string): ImportResult {
  const warnings: string[] = [];
  const rows = input.flatMap((row) => (row && typeof row === 'object' ? expandNested(row) : []));
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const columns = pickColumns(headers, rows);
  const get = (row: Row, field: string) => (columns[field] ? row[columns[field]] : undefined);

  if (!columns.itemName && !columns.total) {
    return { orders: [], rowsRead: rows.length, warnings: ['Could not find item or total columns. Add headers such as “Order No, Date, Customer, Phone, Item, Qty, Price, Total”.'], detectedColumns: Object.keys(columns) };
  }

  const now = new Date().toISOString();
  const groups = new Map<string, ImportedWebsiteOrder>();
  let autoNumber = 0;
  for (const row of rows) {
    let orderNumber = text(get(row, 'orderNumber')).replace(/^#/, '');
    if (!orderNumber) { autoNumber += 1; orderNumber = `${fileName.replace(/\.[^.]+$/, '')}-${autoNumber}`; }
    const id = importIdFor(orderNumber);
    let order = groups.get(id);
    if (!order) {
      const name = text(get(row, 'customer')) || [text(get(row, 'firstName')), text(get(row, 'lastName'))].filter(Boolean).join(' ') || 'Website customer';
      const date = toIsoDate(get(row, 'date'));
      if (!date) warnings.push(`Order ${orderNumber}: no readable date, used today.`);
      order = {
        id,
        imported: true,
        importedAt: now,
        importFile: fileName,
        orderNumber,
        orderDate: date || now,
        deliveryDate: toLocalYmd(get(row, 'deliveryDate')) || undefined,
        customer: {
          name,
          phone: text(get(row, 'phone')).replace(/^'/, '') || undefined,
          email: text(get(row, 'email')) || undefined,
          address: text(get(row, 'address')) || undefined,
          city: text(get(row, 'city')) || undefined,
          state: text(get(row, 'state')) || undefined,
        },
        items: [],
        total: 0,
        shipping: money(get(row, 'shipping')) || undefined,
        // No payment column (e.g. OlaiBooks export): a completed / synced bill counts as paid
        paymentStatus: columns.paymentStatus
          ? paymentStatusOf(text(get(row, 'paymentStatus')))
          : /^(synced|paid|completed?|closed|done)$/i.test(text(get(row, 'orderStatus'))) ? 'PAID' : 'PENDING',
        orderStatus: orderStatusOf(text(get(row, 'orderStatus'))),
        paymentMethod: text(get(row, 'paymentMethod')) || 'Online',
        notes: text(get(row, 'note')) || undefined,
        source: 'Imported',
        orderSource: orderSourceOf(text(get(row, 'orderSource'))),
        website: { name: 'Imported' },
      };
      if (order.paymentStatus === 'PENDING' && saysFailed(get(row, 'orderStatus'))) order.paymentStatus = 'FAILED';
      groups.set(id, order);
    }
    const rowTotal = money(get(row, 'total'));
    if (rowTotal > order.total) order.total = rowTotal;
    const itemText = text(get(row, 'itemName'));
    if (itemText) {
      const qty = money(get(row, 'qty'));
      const price = money(get(row, 'price'));
      const parsed: Array<{ name: string; quantity: number; unitPrice?: number }> = columns.qty ? [{ name: itemText, quantity: qty > 0 ? qty : 1 }] : splitItemList(itemText);
      for (const item of parsed) {
        order.items.push({ name: item.name, quantity: item.quantity, unitPrice: item.unitPrice ?? (parsed.length === 1 ? price : 0), sku: text(get(row, 'sku')) || undefined });
      }
    }
  }

  const orders = Array.from(groups.values()).map((order) => {
    const itemsSum = order.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    if (!order.total) order.total = Math.round((itemsSum + (order.shipping || 0)) * 100) / 100;
    if (!order.items.length) order.items = [{ name: 'Website order', quantity: 1, unitPrice: order.total }];
    // Spread the total over items without prices so invoices still add up
    const unpriced = order.items.filter((item) => !item.unitPrice);
    if (unpriced.length && order.total > itemsSum) {
      const remaining = order.total - itemsSum - (order.shipping || 0);
      const units = unpriced.reduce((sum, item) => sum + item.quantity, 0) || 1;
      unpriced.forEach((item) => { item.unitPrice = Math.max(0, Math.round((remaining / units) * 100) / 100); });
    }
    return order;
  }).filter((order) => order.total > 0 || order.items.some((item) => item.unitPrice > 0));

  if (!orders.length) warnings.push('No orders with an amount were found in this file.');
  return { orders, rowsRead: rows.length, warnings: warnings.slice(0, 20), detectedColumns: Object.entries(columns).map(([field, header]) => `${field} ← ${header}`) };
}

/** Placeholder item names written when a file had no item column (or by an older export). */
const PLACEHOLDER_ITEMS = /^(website order|shop bill|shop sale|imported order|order)$/i;
const PLACEHOLDER_CUSTOMERS = /^(website customer|walk-?in customer|customer)$/i;

/**
 * Re-label placeholder item / customer names to match where the orders are going,
 * so shop bills never show "Website order" and vice versa.
 */
export function relabelForTarget(order: ImportedWebsiteOrder, target: 'shop' | 'website'): ImportedWebsiteOrder {
  const itemLabel = target === 'shop' ? 'Shop bill' : 'Website order';
  const customerLabel = target === 'shop' ? 'Walk-in customer' : 'Website customer';
  const items = order.items.map((item) => (PLACEHOLDER_ITEMS.test(item.name.trim()) ? { ...item, name: itemLabel } : item));
  const name = PLACEHOLDER_CUSTOMERS.test(order.customer.name.trim()) ? customerLabel : order.customer.name;
  return { ...order, items, customer: { ...order.customer, name }, orderSource: target };
}

export async function importWebsiteOrdersFromFile(file: File): Promise<ImportResult> {
  const rows = await readOrderFile(file);
  return normaliseOrders(rows, file.name);
}
