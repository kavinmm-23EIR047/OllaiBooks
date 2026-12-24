import { detectGstState, numberToIndianWords } from './gst-utils';
import { capitalizeFirst } from './text-case';
import { displayName } from './display-name';

/**
 * OlaiBooks print engine — Indian GST invoices (Rule 46, CGST Rules 2017),
 * thermal receipts and kitchen order tickets (KOT). Works fully offline:
 * every document is a self-contained HTML page with inline CSS.
 */

export type InvoiceTemplateId = 'thermal' | 'classic-gst' | 'modern-gst';
export type ThermalPaperWidth = '80mm' | '58mm';
export type GstRegistrationType = 'regular' | 'composition' | 'unregistered';

export interface PrintableShop {
  name: string;
  phone: string;
  address: string;
  gstin?: string;
  state?: string;
  businessType?: string;
  /** data:image/... URL (PNG/JPEG/WebP/SVG), resized on upload */
  logo?: string;
  email?: string;
  upiId?: string;
  bankDetails?: string;
  terms?: string;
  footerNote?: string;
  fssai?: string;
  gstRegistration?: GstRegistrationType;
  /** When true, bills hide CGST/SGST breakup and show "(Inclusive of GST)" under the total. */
  hideGstBreakup?: boolean;
  brandColor?: string;
  secondaryColor?: string;
  /** data:image PNG of the authorised signatory's signature (A4 invoices) */
  signatureImage?: string;
}

export interface PrintableSale {
  id: string;
  number: string;
  date: string;
  orderDate?: string;
  deliveryDate?: string;
  deliveryAddress?: string;
  customer: string;
  phone?: string;
  customerGstin?: string;
  customerAddress?: string;
  customisationDescription?: string;
  customisationCharge?: number;
  customisationImage?: string;
  items: Array<{ productId?: string; name: string; quantity: number; price: number; hsn?: string; unit?: string; note?: string; variant?: string; variantName?: string; weight?: string; addons?: Array<{ name: string; price?: number }> }>;
  subtotal: number;
  discount: number;
  taxRate: number;
  gst: number;
  deliveryCharge?: number;
  convenienceFee?: number;
  total: number;
  paid: number;
  advanceAmount?: number;
  balanceDue?: number;
  method: string;
  note?: string;
  pickup?: string;
  orderType?: string;
  receipts?: Array<{ date: string; amount: number; method: string; reference?: string }>;
  /** Set on client invoices of software companies. */
  workStream?: string;
  tableNumber?: string;
  placeOfSupply?: string;
  isInterstate?: boolean;
  /** Item prices on this bill include GST: tax is taken out of each line, not added. */
  taxInclusive?: boolean;
  gstNote?: string;
  sync?: 'pending' | 'synced';
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[character]!));
}

function formatInr(amount: number) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function num(amount: number) {
  return Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

function formatRate(rate: number) {
  return `${Number(rate.toFixed(2))}%`;
}

export function safeDataImage(image?: string) {
  if (!image || typeof image !== 'string') return '';
  return /^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(image) ? image : '';
}

function safeLogo(logo?: string) {
  return safeDataImage(logo);
}

function safeCustomerName(customer: unknown): string {
  if (typeof customer === 'string') return customer || 'Walk-in customer';
  if (customer && typeof customer === 'object' && 'name' in customer) {
    return String((customer as { name?: unknown }).name || 'Walk-in customer');
  }
  return 'Walk-in customer';
}

function saleBalanceDue(sale: PrintableSale): number {
  return round2(sale.balanceDue ?? Math.max(0, Number(sale.total || 0) - Number(sale.paid || 0)));
}

function isPreorderSale(sale: PrintableSale): boolean {
  // A part-paid client invoice is an invoice, not a booking.
  if (sale.workStream) return false;
  return Boolean(
    /preorder|pre-order/i.test(sale.orderType || '') ||
      sale.deliveryDate ||
      sale.customisationDescription ||
      sale.customisationImage ||
      sale.advanceAmount !== undefined ||
      saleBalanceDue(sale) > 0.01,
  );
}

function safeColor(color?: string) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color : '#0052cc';
}

/** Date-only values ("2026-12-08") are calendar days, not UTC midnight. */
function parseDate(date: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(date);
}

function isDateOnly(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''));
}

function formatDate(date: string) {
  return parseDate(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatTime(date: string) {
  return isDateOnly(date) ? '' : parseDate(date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function resolveSupplierState(shop: PrintableShop) {
  return (shop.state ? detectGstState(shop.state) : null) || detectGstState(shop.gstin) || detectGstState(shop.address);
}

export function resolvePlaceOfSupply(sale: PrintableSale, shop: PrintableShop): string {
  if (sale.placeOfSupply) {
    const detected = detectGstState(sale.placeOfSupply);
    return detected ? `${detected.name} (${detected.code})` : sale.placeOfSupply;
  }
  if (sale.customerGstin) {
    const fromGstin = detectGstState(sale.customerGstin);
    if (fromGstin) return `${fromGstin.name} (${fromGstin.code})`;
  }
  const shopDetected = resolveSupplierState(shop);
  return shopDetected ? `${shopDetected.name} (${shopDetected.code})` : 'Local counter sale';
}

/** What document title the law expects for this seller + sale. */
export function documentKind(sale: PrintableSale, shop: PrintableShop) {
  if (shop.gstRegistration === 'composition') {
    return {
      title: 'BILL OF SUPPLY',
      taxable: false,
      declaration: 'Composition taxable person, not eligible to collect tax on supplies.',
    };
  }
  if (!shop.gstin || shop.gstRegistration === 'unregistered' || sale.taxRate <= 0) {
    return {
      title: shop.gstin ? 'BILL OF SUPPLY' : 'CASH MEMO',
      taxable: false,
      declaration: shop.gstin ? 'Supply exempt from / not liable to GST.' : 'Seller is not registered under GST.',
    };
  }
  return {
    title: 'TAX INVOICE',
    taxable: true,
    declaration: 'We declare that this invoice shows the actual price of the goods/services described and that all particulars are true and correct.',
  };
}

/* ------------------------------------------------------------------ */
/* GST computation — line level, discount pro-rated, rounding reconciled */
/* ------------------------------------------------------------------ */

/**
 * A cart line keeps everything in its name, e.g. "Simple square (2kg, Black Forest, Blue) + Candles".
 * Bills print the item on its own line and what was picked under it:
 *   Simple square
 *   (2kg, Black Forest, Blue)
 *   + Candles
 * Names start with a capital letter. A line without picks prints as saved.
 */
export function splitItemName(item: { name?: string; variant?: string; variantName?: string; weight?: string; addons?: Array<{ name?: string }> }): { title: string; details: string[] } {
  const name = displayName(item);
  const endsWith = (text: string, tail: string) => text.toLowerCase().endsWith(tail.toLowerCase());
  let title = name;
  const details: string[] = [];
  const addonNames = (Array.isArray(item.addons) ? item.addons : []).map((a) => String(a?.name || '').trim()).filter(Boolean);
  const addonText = addonNames.map((n) => `+ ${n}`).join(' ');
  const addonsInName = Boolean(addonText) && endsWith(title, ` ${addonText}`);
  if (addonsInName) title = title.slice(0, title.length - addonText.length - 1).trim();
  // The shared formatter keeps a selected variant/weight in the item title.
  // Add-ons remain a separate detail line when they are stored in the name.
  if (addonsInName) details.push(addonNames.map((n) => `+ ${capitalizeFirst(n)}`).join(' '));
  return { title: capitalizeFirst(title || name), details };
}

export interface GstLine {
  index: number;
  name: string;
  /** Item name for the bill, and the picks / add-ons printed under it (see splitItemName). */
  title: string;
  details: string[];
  hsn: string;
  unit: string;
  note?: string;
  quantity: number;
  rate: number;
  gross: number;
  discount: number;
  taxable: number;
  taxRate: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface GstBreakup {
  lines: GstLine[];
  hsnSummary: Array<{ hsn: string; taxRate: number; taxable: number; cgst: number; sgst: number; igst: number; tax: number }>;
  rateSummary: Array<{ taxRate: number; taxable: number; cgst: number; sgst: number; igst: number }>;
  totals: { gross: number; discount: number; taxable: number; cgst: number; sgst: number; igst: number; tax: number };
}

export function computeGstBreakup(sale: PrintableSale): GstBreakup {
  const baseItems = Array.isArray(sale.items) ? sale.items : [];
  const customCharge = Math.max(0, Math.round(Number(sale.customisationCharge || 0)));
  const items = customCharge > 0
    ? [
        ...baseItems,
        {
          name: sale.customisationDescription
            ? `Customisation Charge (${sale.customisationDescription.slice(0, 48)})`
            : 'Customisation Charge',
          quantity: 1,
          price: customCharge,
          unit: 'Job',
        },
      ]
    : baseItems;
  const gross = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0);
  const discount = Math.min(gross, Math.max(0, Number(sale.discount || 0)));
  const taxRate = Math.max(0, Number(sale.taxRate || 0));
  const interstate = Boolean(sale.isInterstate);
  const inclusive = Boolean(sale.taxInclusive);

  let discountLeft = round2(discount);
  let taxLeft = round2(Number(sale.gst || 0));
  let cgstLeft = round2(Number(sale.gst || 0) / 2);

  const lines: GstLine[] = items.map((item, idx) => {
    const isLast = idx === items.length - 1;
    const lineGross = round2(Number(item.price || 0) * Number(item.quantity || 0));
    const lineDiscount = isLast ? discountLeft : round2(gross ? (discount * lineGross) / gross : 0);
    discountLeft = round2(discountLeft - lineDiscount);
    const net = round2(lineGross - lineDiscount);
    const tax = isLast ? taxLeft : round2(inclusive ? (net * taxRate) / (100 + taxRate) : (net * taxRate) / 100);
    const taxable = inclusive ? round2(net - tax) : net;
    taxLeft = round2(taxLeft - tax);
    const cgst = interstate ? 0 : (isLast ? cgstLeft : round2(tax / 2));
    cgstLeft = round2(cgstLeft - cgst);
    const sgst = interstate ? 0 : round2(tax - cgst);
    const igst = interstate ? tax : 0;
    return {
      index: idx + 1,
      name: item.name,
      ...splitItemName(item),
      hsn: item.hsn || '',
      unit: item.unit || 'Nos',
      note: item.note,
      quantity: Number(item.quantity || 0),
      rate: Number(item.price || 0),
      gross: lineGross,
      discount: lineDiscount,
      taxable,
      taxRate,
      cgst,
      sgst,
      igst,
      total: round2(taxable + tax),
    };
  });

  const hsnMap = new Map<string, GstBreakup['hsnSummary'][number]>();
  const rateMap = new Map<number, GstBreakup['rateSummary'][number]>();
  lines.forEach((line) => {
    const key = `${line.hsn || '—'}|${line.taxRate}`;
    const h = hsnMap.get(key) || { hsn: line.hsn || '—', taxRate: line.taxRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 };
    h.taxable = round2(h.taxable + line.taxable);
    h.cgst = round2(h.cgst + line.cgst);
    h.sgst = round2(h.sgst + line.sgst);
    h.igst = round2(h.igst + line.igst);
    h.tax = round2(h.cgst + h.sgst + h.igst);
    hsnMap.set(key, h);
    const r = rateMap.get(line.taxRate) || { taxRate: line.taxRate, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    r.taxable = round2(r.taxable + line.taxable);
    r.cgst = round2(r.cgst + line.cgst);
    r.sgst = round2(r.sgst + line.sgst);
    r.igst = round2(r.igst + line.igst);
    rateMap.set(line.taxRate, r);
  });

  const sum = (key: keyof GstLine) => round2(lines.reduce((s, l) => s + Number(l[key] || 0), 0));
  const cgst = sum('cgst');
  const sgst = sum('sgst');
  const igst = sum('igst');
  return {
    lines,
    hsnSummary: Array.from(hsnMap.values()),
    rateSummary: Array.from(rateMap.values()),
    totals: { gross: round2(gross), discount: round2(discount), taxable: sum('taxable'), cgst, sgst, igst, tax: round2(cgst + sgst + igst) },
  };
}

/* ------------------------------------------------------------------ */
/* Shared fragments                                                    */
/* ------------------------------------------------------------------ */

const AUTO_PRINT_SCRIPT = '<script>window.onload=()=>{try{if(!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())){window.onafterprint=()=>setTimeout(()=>window.close(),150);window.focus();setTimeout(()=>window.print(),150);}}catch(e){}};</script>';
const POPUP_TOOLBAR_CSS = '.ob-print-bar{position:sticky;top:0;z-index:99;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;background:#0f172a;color:#fff;font:600 12px/1.2 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;border-bottom:1px solid #1e293b}.ob-print-bar-actions{display:flex;flex-wrap:wrap;gap:8px}.ob-print-btn{appearance:none;border:1px solid rgba(255,255,255,.22);background:#1e293b;color:#fff;border-radius:8px;padding:7px 12px;font:inherit;cursor:pointer}.ob-print-btn.primary{background:#0066ff;border-color:#0066ff}@media print{.ob-print-bar{display:none !important}}';

function wrapDocument(title: string, css: string, body: string, autoPrint: boolean, showToolbar = false) {
  const toolbar = showToolbar
    ? `<div class="ob-print-bar"><span>${escapeHtml(title)}</span><div class="ob-print-bar-actions"><button type="button" class="ob-print-btn primary" onclick="window.print()">Print / Save PDF</button><button type="button" class="ob-print-btn" onclick="window.close()">Close</button></div></div>`
    : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)}</title><style>${showToolbar ? POPUP_TOOLBAR_CSS : ''}${css}</style></head><body>${toolbar}${body}${autoPrint ? AUTO_PRINT_SCRIPT : ''}</body></html>`;
}

type InvoiceViewerHandler = (request: { html: string; title: string; sale?: PrintableSale; kind: 'bill' | 'kot' | 'kot-and-bill' }) => void;
let registeredViewerHandler: InvoiceViewerHandler | null = null;

export function registerInvoiceViewer(handler: InvoiceViewerHandler | null) {
  registeredViewerHandler = handler;
}

function openPrintPopup(html: string, width = 420, height = 720, meta?: { title: string; sale?: PrintableSale; kind: 'bill' | 'kot' | 'kot-and-bill' }) {
  const isMobileOrNative = typeof window !== 'undefined' && (
    Boolean((window as any).Capacitor?.isNativePlatform?.()) || window.innerWidth <= 768
  );
  if (isMobileOrNative && registeredViewerHandler && meta) {
    registeredViewerHandler({ html, title: meta.title, sale: meta.sale, kind: meta.kind });
    return;
  }
  const printWindow = window.open('', '_blank', `width=${width},height=${height}`);
  if (!printWindow) {
    if (registeredViewerHandler && meta) {
      registeredViewerHandler({ html, title: meta.title, sale: meta.sale, kind: meta.kind });
      return;
    }
    throw new Error('Your browser blocked the print window. Allow pop-ups for OlaiBooks and try again.');
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}

function supplierStateLine(shop: PrintableShop) {
  const st = resolveSupplierState(shop);
  return st ? `${st.name} · State Code ${st.code}` : '';
}

/* ------------------------------------------------------------------ */
/* KOT — Kitchen Order Ticket                                          */
/* ------------------------------------------------------------------ */

function kotNumberFrom(orderNumber: string) {
  const digits = String(orderNumber).replace(/\D/g, '');
  return digits.slice(-3) || '001';
}

function buildKotSectionHtml(order: any, shopName?: string) {
  const orderNumber = order.orderNumber || order.number || 'Offline order';
  const kotNo = kotNumberFrom(orderNumber);
  // order.date is the real timestamp; orderDate is only the calendar day.
  const when = order.date || order.orderDate || new Date().toISOString();
  const customerName = typeof order.customer === 'string' ? order.customer : (order.customer?.name || 'Walk-in');
  const sourceLabel = order.website?.name || order.orderType || order.source || 'Counter';
  const baseItems = Array.isArray(order.items) ? order.items : [];
  // A custom-only pre-order (no catalogue items) still has one job to make.
  const items = baseItems.length
    ? baseItems
    : (order.customisationDescription || order.customisationImage || Number(order.customisationCharge || 0) > 0)
      ? [{ name: 'Custom order', quantity: 1, note: order.customisationDescription ? 'As per customisation below' : '' }]
      : [];
  const totalQty = items.reduce((s: number, i: any) => s + Number(i.quantity || 0), 0);

  const rows = items.map((item: any) => {
    const { title, details } = splitItemName(item);
    const subParts = [
      item.note ? `Note: ${escapeHtml(item.note)}` : '',
    ].filter(Boolean);
    return `
      <tr>
        <td>
          <div class="item-name">${escapeHtml(title)}</div>
          ${details.map((d) => `<div class="item-opt">${escapeHtml(d)}</div>`).join('')}
          ${subParts.length ? `<div class="item-sub">${subParts.join(' · ')}</div>` : ''}
        </td>
        <td class="right"><b>${escapeHtml(item.quantity)} ×</b></td>
      </tr>
    `;
  }).join('');

  const deliveryDate = order.deliveryDate || order.pickup || '';
  const deliveryAddr = order.deliveryAddress || order.customerAddress || '';
  const customDesc = order.customisationDescription || '';
  // The reference image is not printed (it wastes thermal paper and prints
  // poorly); the owner sees it in the app under Orders → Order details.
  const hasDesignImage = Boolean(order.customisationImage);
  const orderType = order.orderType && !/^counter/i.test(order.orderType) ? order.orderType : '';

  return `
    <div class="receipt">
      <header>
        <h1>${escapeHtml(shopName || 'KITCHEN ORDER')}</h1>
        <div class="doc-title">KOT · #${escapeHtml(kotNo)}${order.kotTitle ? ` · ${escapeHtml(order.kotTitle)}` : ''}</div>
      </header>
      <div class="meta">
        <div><span>Bill</span><b>${escapeHtml(orderNumber)}</b></div>
        <div><span>Booked</span><span>${escapeHtml(formatDate(when))}${formatTime(when) ? ` ${escapeHtml(formatTime(when))}` : ''}</span></div>
        ${deliveryDate ? `<div><span>Delivery</span><b>${escapeHtml(formatDate(deliveryDate))}</b></div>` : ''}
        <div><span>Customer</span><span>${escapeHtml(customerName)}</span></div>
        ${orderType || order.tableNumber || order.website?.name ? `<div><span>Order</span><span>${escapeHtml(order.website?.name || orderType || sourceLabel)}${order.tableNumber ? ` · Table ${escapeHtml(order.tableNumber)}` : ''}</span></div>` : ''}
      </div>
      <table class="items">
        <thead><tr><th>Item</th><th class="right">Qty</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="2">No items listed.</td></tr>'}</tbody>
      </table>
      <div class="totals">
        <div class="grand"><span>TOTAL QTY</span><span>${escapeHtml(totalQty)}</span></div>
      </div>
      ${customDesc || hasDesignImage ? `<div class="kot-note"><b>CUSTOMISATION</b>${customDesc ? escapeHtml(customDesc) : ''}${hasDesignImage ? `<div class="tiny">Reference design: see order in app</div>` : ''}</div>` : ''}
      ${order.note ? `<div class="words">Note: ${escapeHtml(order.note)}</div>` : ''}
      ${deliveryAddr ? `<div class="words">Deliver to: ${escapeHtml(deliveryAddr)}</div>` : ''}
    </div>
  `;
}

/* ------------------------------------------------------------------ */
/* Thermal receipt (58mm / 80mm)                                       */
/* ------------------------------------------------------------------ */

function receiptDate(date: string) {
  const d = parseDate(date);
  if (Number.isNaN(d.getTime())) return '';
  const month = d.toLocaleDateString('en-IN', { month: 'short' });
  return `${String(d.getDate()).padStart(2, '0')}/${month}/${d.getFullYear()}`;
}

function receiptTime(date: string) {
  if (isDateOnly(date)) return '';
  const d = parseDate(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function buildThermalReceiptBodyHtml(sale: PrintableSale, shop: PrintableShop) {
  const kind = documentKind(sale, shop);
  const breakup = computeGstBreakup(sale);
  const placeOfSupply = resolvePlaceOfSupply(sale, shop);
  const logo = safeLogo(shop.logo);
  const title = kind.title === 'CASH MEMO' ? 'CASH BILL' : kind.title;
  const simpleGst = Boolean(shop.hideGstBreakup);
  const t = breakup.totals;
  const totalQty = breakup.lines.reduce((acc, line) => acc + Number(line.quantity || 0), 0);
  const displayTotal = Math.round(Number(sale.total || 0));

  const rows = breakup.lines.map((line, i) => `
    <tr>
      <td class="c-no">${i + 1}</td>
      <td class="c-name">${escapeHtml(line.title)}${line.details.map((d) => `<div class="item-opt">${escapeHtml(d)}</div>`).join('')}${line.note ? `<div class="item-sub">“${escapeHtml(line.note)}”</div>` : ''}${line.hsn ? `<div class="item-sub">HSN ${escapeHtml(line.hsn)}</div>` : ''}</td>
      <td class="c-qty">${escapeHtml(Number(line.quantity.toFixed(3)))}</td>
      <td class="c-num">${num(line.rate)}</td>
      <td class="c-num">${num(line.gross)}</td>
    </tr>
  `).join('');

  const taxTable = !simpleGst && kind.taxable && t.tax > 0 ? `
    <table class="tax-mini">
      <thead><tr><th>GST%</th><th class="right">Taxable</th>${sale.isInterstate ? '<th class="right">IGST</th>' : '<th class="right">CGST</th><th class="right">SGST</th>'}</tr></thead>
      <tbody>${breakup.rateSummary.map((r) => `<tr><td>${formatRate(r.taxRate)}</td><td class="right">${num(r.taxable)}</td>${sale.isInterstate ? `<td class="right">${num(r.igst)}</td>` : `<td class="right">${num(r.cgst)}</td><td class="right">${num(r.sgst)}</td>`}</tr>`).join('')}</tbody>
    </table>` : '';

  const halfRate = formatRate(sale.taxRate / 2);
  const address = sale.deliveryAddress || sale.customerAddress || '';
  const roundedSale = { ...sale, total: displayTotal };
  const balanceDue = saleBalanceDue(roundedSale);
  const preorder = isPreorderSale(roundedSale);
  const customer = safeCustomerName(sale.customer);
  const billDate = sale.orderDate || sale.date;
  const time = receiptTime(sale.date);

  return `
    <div class="receipt">
      <header>
        ${logo ? `<img class="logo" src="${logo}" alt="">` : ''}
        ${logo ? '' : `<h1>${escapeHtml(shop.name)}</h1>`}
        ${shop.address ? `<p class="addr">${escapeHtml(shop.address)}</p>` : ''}
        ${shop.phone ? `<p>MOB-${escapeHtml(shop.phone)}</p>` : ''}
      </header>
      <div class="title-rule"><span>${title}</span></div>
      <div class="inv-row">
        <div class="inv-no">Inv.No. : <b>${escapeHtml(sale.number)}</b></div>
        <div class="inv-date"><span>${preorder ? 'Booked' : 'Date'} : ${escapeHtml(receiptDate(billDate))}</span>${time ? `<span>Time : ${escapeHtml(time)}</span>` : ''}</div>
      </div>
      <div class="meta">
        ${sale.deliveryDate ? `<div><span>Delivery Date</span><b>${escapeHtml(receiptDate(sale.deliveryDate))}</b></div>` : ''}
        ${customer !== 'Walk-in customer' ? `<div><span>Customer</span><span>${escapeHtml(customer)}</span></div>` : ''}
        ${sale.phone ? `<div><span>Mobile</span><span>${escapeHtml(sale.phone)}</span></div>` : ''}
        ${address ? `<div><span>Address</span><span>${escapeHtml(address)}</span></div>` : ''}
        ${sale.customerGstin ? `<div><span>Cust. GSTIN</span><span>${escapeHtml(sale.customerGstin)}</span></div>` : ''}
        ${!simpleGst && kind.taxable ? `<div><span>Place of Supply</span><span>${escapeHtml(placeOfSupply)}</span></div>` : ''}
        ${sale.orderType ? `<div><span>Order</span><b>${escapeHtml(sale.orderType)}${sale.tableNumber ? ` · Table ${escapeHtml(sale.tableNumber)}` : ''}</b></div>` : ''}
      </div>
      <table class="items">
        <thead><tr><th class="c-no">No</th><th class="c-name">NAME OF PRODUCT</th><th class="c-qty">QTY</th><th class="c-num">RATE</th><th class="c-num">T AMT</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="2">Total</td><td class="c-qty">${escapeHtml(Number(totalQty.toFixed(3)))}</td><td></td><td class="c-num">${num(t.gross)}</td></tr></tfoot>
      </table>
      <div class="summary-head">:::: SUMMARY ::::</div>
      <div class="totals">
        ${t.discount ? `<div><span>Less Discount</span><span>−${num(t.discount)}</span></div>` : ''}
        ${!simpleGst && (t.discount || (sale.taxInclusive && t.tax > 0)) ? `<div><span>Taxable Value</span><span>${num(t.taxable)}</span></div>` : ''}
        ${!simpleGst && kind.taxable && sale.taxRate > 0 ? (sale.isInterstate
          ? `<div><span>IGST @ ${formatRate(sale.taxRate)}</span><span>${num(t.igst)}</span></div>`
          : `<div><span>CGST @ ${halfRate}</span><span>${num(t.cgst)}</span></div><div><span>SGST @ ${halfRate}</span><span>${num(t.sgst)}</span></div>`) : ''}
        ${Number(sale.deliveryCharge || 0) > 0 ? `<div><span>Delivery Charge</span><span>${num(Number(sale.deliveryCharge || 0))}</span></div>` : ''}
        ${Number(sale.convenienceFee || 0) > 0 ? `<div><span>Convenience Fee</span><span>${num(Number(sale.convenienceFee || 0))}</span></div>` : ''}
      </div>
      <div class="grand">Bill Amount : ${num(displayTotal)}</div>
      ${sale.gstNote ? `<div class="inc-gst">GST: ${escapeHtml(sale.gstNote)}</div>` : simpleGst ? '<div class="inc-gst">(Inclusive of GST)</div>' : ''}
      <p class="words">${escapeHtml(numberToIndianWords(displayTotal))}</p>
      <div class="stars"></div>
      <div class="pay">
        ${preorder ? (balanceDue > 0 ? `
          <div><span>Advance Paid (${escapeHtml(sale.method)})</span><span>${num(sale.paid)}</span></div>
          <div><span>Balance Due</span><span>${num(balanceDue)}</span></div>
        ` : `
          <div><span>Paid (${escapeHtml(sale.method)})</span><span>${num(sale.paid || sale.total)}</span></div>
          <div><span>Balance Due</span><span>0.00</span></div>
        `) : sale.workStream ? `
          <div><span>Received (${escapeHtml(sale.method)})</span><span>${num(sale.paid)}</span></div>
          <div><span>Balance Due</span><span>${num(balanceDue)}</span></div>
        ` : `
          <div><span>Paid via</span><span>${escapeHtml(sale.method)}</span></div>
        `}
      </div>
      <div class="stars"></div>
      ${taxTable}
      ${sale.customisationDescription && sale.customisationDescription.length > 48 ? `
        <div class="kot-note" style="margin-top:6px">
          <b>CUSTOMISATION DETAILS</b>
          <div>${escapeHtml(sale.customisationDescription)}</div>
        </div>
      ` : ''}
      ${simpleGst || kind.taxable ? '' : `<p class="small center">${escapeHtml(kind.declaration)}</p>`}
      ${sale.pickup && sale.pickup !== sale.deliveryDate ? `<p class="small">Pickup: ${escapeHtml(sale.pickup)}</p>` : ''}
      ${sale.note ? `<p class="small">Note: ${escapeHtml(sale.note)}</p>` : ''}
      ${shop.upiId ? `<p class="small center">UPI: ${escapeHtml(shop.upiId)}</p>` : ''}
      <footer>
        <p class="thanks">${escapeHtml(shop.footerNote || 'Thank you, Visit again..')}</p>
        <p class="powered">Powered by OlaiBooks</p>
      </footer>
    </div>
  `;
}

function getThermalBaseCss(paperWidth: ThermalPaperWidth) {
  const maxWidth = paperWidth === '58mm' ? '50mm' : '72mm';
  const fontSize = paperWidth === '58mm' ? '11.5px' : '13.5px';
  // Thermal heads print grey/thin strokes faintly: everything is pure black,
  // semi-bold sans-serif, solid rules, no italics or grey text.
  return `
    @page{size:${paperWidth} auto;margin:2.5mm}
    *{box-sizing:border-box;color:#000}
    body{font:600 ${fontSize}/1.4 "Segoe UI",Arial,Helvetica,sans-serif;color:#000;margin:0 auto;max-width:${maxWidth};background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-font-smoothing:none;text-rendering:geometricPrecision;font-variant-numeric:tabular-nums}
    b,.strong{font-weight:700}
    p{margin:1px 0}
    .right{text-align:right;white-space:nowrap}.center{text-align:center}
    .small{font-size:.92em}
    .receipt{line-height:1.3}
    header{text-align:center;padding:1px 0 4px}
    header .logo{max-width:60%;max-height:52px;object-fit:contain;filter:grayscale(1) contrast(1.6);margin:0 auto 3px;display:block}
    header h1{font-size:1.45em;margin:0 0 3px;text-transform:uppercase;letter-spacing:.5px;font-weight:700;line-height:1.15}
    header p{font-size:.95em;text-transform:uppercase}
    .title-rule{display:flex;align-items:center;gap:6px;margin:1px 0 3px}
    .title-rule::before,.title-rule::after{content:"";flex:1;border-top:1.5px solid #000}
    .title-rule span{font-weight:700;font-size:1.1em;letter-spacing:1px}
    .inv-row{padding:1px 0 4px;border-bottom:1.5px solid #000}
    .inv-no{overflow-wrap:anywhere}
    .inv-no b{font-weight:700}
    .inv-date{display:flex;justify-content:space-between;gap:8px;white-space:nowrap}
    .meta{padding:2px 0}
    .meta:empty{display:none}
    .meta div{display:flex;justify-content:space-between;gap:6px}
    .meta span:last-child,.meta b{text-align:right}
    table{width:100%;border-collapse:collapse}
    .items{margin:2px 0 4px;border-top:1.5px solid #000}
    .items th{font-weight:700;font-size:.9em;padding:4px 0;border-bottom:1.5px solid #000;text-align:left}
    .items td{padding:3px 0;vertical-align:top}
    .items tbody tr:last-child td{border-bottom:1.5px solid #000}
    .items tfoot td{padding:4px 0;font-weight:700;border-bottom:1.5px solid #000}
    .items{font-size:.95em}
    .c-no{width:1.4em}
    .c-name{padding-right:4px !important;overflow-wrap:break-word;word-break:normal;hyphens:none}
    .c-qty{text-align:center !important;white-space:nowrap;padding:3px 2px !important}
    .c-num{text-align:right !important;white-space:nowrap;padding-left:3px !important}
    .item-sub{font-size:.88em}
    .item-opt{font-size:.92em;line-height:1.3}
    .summary-head{text-align:center;font-weight:700;letter-spacing:1px;margin:3px 0 1px}
    .totals{padding:2px 0 4px;border-bottom:1.5px solid #000}
    .totals div,.pay div{display:flex;justify-content:flex-end;gap:10px;margin:2px 0}
    .totals div span:last-child,.pay div span:last-child{min-width:5.5em;text-align:right}
    .grand{text-align:right;font-weight:700;font-size:1.55em;font-family:"Times New Roman",Times,serif;margin:4px 0 1px}
    .inc-gst{text-align:right;font-size:.9em;font-weight:700;margin:0 0 3px}
    .words{font-size:.95em;margin:1px 0 4px}
    .stars{height:0;border-top:1.5px dashed #000;margin:3px 0}
    .pay div{justify-content:space-between}
    .tax-mini{margin:6px 0;font-size:.85em;border:1.5px solid #000}
    .tax-mini th,.tax-mini td{padding:2px 3px}
    .tax-mini th{border-bottom:1.5px solid #000;text-align:left}
    footer{text-align:center;margin-top:6px}
    .thanks{font-weight:700;font-size:1.05em}
    .powered{margin-top:5px;font-size:.78em;font-weight:600}
    .page-break{page-break-after:always;break-after:page;margin-bottom:14px;padding-bottom:10px;border-bottom:2px dashed #000}
    /* KOT */
    .kot{font-family:Arial,Helvetica,sans-serif}
    .kot-head{text-align:center;border-bottom:2px solid #000;padding-bottom:5px}
    .kot-shop{font-size:.9em;font-weight:700;text-transform:uppercase}
    .kot-title{font-size:1.15em;font-weight:900;letter-spacing:1.5px}
    .kot-token{display:flex;gap:6px;margin:6px 0}
    .kot-token div{flex:1;border:2px solid #000;text-align:center;padding:3px 0}
    .kot-token span{display:block;font-size:.72em;letter-spacing:1px}
    .kot-token b{font-size:1.9em;line-height:1.05}
    .kot-token b.sm{font-size:1.05em;line-height:1.9}
    .kot-meta{border-bottom:1.5px dashed #000;padding-bottom:5px}
    .kot-meta div{display:flex;justify-content:space-between;gap:6px;font-size:.9em}
    .kot-items{margin:5px 0}
    .kot-items th{text-align:left;font-size:.75em;border-bottom:2px solid #000;padding:3px 0}
    .kot-items td{padding:5px 0;border-bottom:1px dashed #000;vertical-align:top}
    .kq{width:38px;font-size:1.5em;font-weight:900}
    .kn{font-size:1.15em;font-weight:700}
    .kn small{display:block;font-size:.72em;font-weight:600}
    .kot-count{text-align:right;font-weight:700;font-size:.9em}
    .kot-note{margin-top:6px;border:1.5px solid #000;padding:5px;font-size:.95em}
    .kot-note b{display:block;font-size:.72em;letter-spacing:1px}
    .kot-foot{margin-top:8px;text-align:center;font-size:.75em;border-top:1.5px dashed #000;padding-top:4px}
    @media screen{body{padding:10px 0}}
  `;
}

/* ------------------------------------------------------------------ */
/* A4 GST invoices                                                     */
/* ------------------------------------------------------------------ */

function safeHexColor(value: string | undefined, fallback: string) {
  return value && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim() : fallback;
}

type DocKind = ReturnType<typeof documentKind>;

/**
 * Clean Indian-standard A4 invoice (Rule 46 of CGST Rules): one framed sheet —
 * seller header, invoice meta, buyer, item table with HSN + GST split, totals,
 * amount in words, HSN tax summary, bank/UPI, terms, declaration and signature.
 * `variant` only changes the header styling.
 */
function buildStandardGstInvoiceHtml(
  sale: PrintableSale,
  shop: PrintableShop,
  variant: 'classic' | 'modern',
  autoPrint: boolean,
  showToolbar = false,
) {
  const kind: DocKind = documentKind(sale, shop);
  const breakup = computeGstBreakup(sale);
  const t = breakup.totals;
  const inter = Boolean(sale.isInterstate);
  const simpleGst = Boolean(shop.hideGstBreakup);
  // Show the GST split whenever tax was actually charged, so every number on the page adds up.
  const showTax = !simpleGst && t.tax > 0;
  const showDiscount = t.discount > 0;
  const logo = safeLogo(shop.logo);
  const signature = safeDataImage(shop.signatureImage);
  const primary = safeHexColor(shop.brandColor, '#1d4ed8');
  const secondary = safeHexColor(shop.secondaryColor, '#475569');
  const stateLine = supplierStateLine(shop);
  const pos = resolvePlaceOfSupply(sale, shop);
  const displayTotal = Math.round(Number(sale.total || 0));
  const roundedSale = { ...sale, total: displayTotal };
  const preorder = isPreorderSale(roundedSale);
  const balance = saleBalanceDue(roundedSale);
  const initial = escapeHtml((shop.name || 'S').trim().charAt(0).toUpperCase());
  const buyerState = sale.customerGstin
    ? detectGstState(sale.customerGstin)
    : (sale.placeOfSupply ? detectGstState(sale.placeOfSupply) : null);
  const buyerAddress = sale.customerAddress || sale.deliveryAddress || '';
  const shipAddress = sale.deliveryAddress && sale.deliveryAddress !== buyerAddress ? sale.deliveryAddress : '';
  const modern = variant === 'modern';

  /* ---------- items ---------- */
  const taxHead = showTax
    ? (inter
      ? '<th class="r w-amt">IGST</th>'
      : '<th class="r w-amt">CGST</th><th class="r w-amt">SGST</th>')
    : '';
  const itemRows = breakup.lines.map((l) => `
      <tr>
        <td class="c">${l.index}</td>
        <td class="desc"><b>${escapeHtml(l.title)}</b>${l.details.map((d) => `<div class="opt">${escapeHtml(d)}</div>`).join('')}${l.note ? `<div class="mut">${escapeHtml(l.note)}</div>` : ''}</td>
        <td class="c">${escapeHtml(l.hsn || '—')}</td>
        <td class="r">${escapeHtml(l.quantity)} <span class="mut">${escapeHtml(l.unit)}</span></td>
        <td class="r">${num(l.rate)}</td>
        ${showDiscount ? `<td class="r">${num(l.discount)}</td>` : ''}
        ${!simpleGst ? `<td class="r">${num(l.taxable)}</td>` : ''}
        ${showTax ? `<td class="c">${formatRate(l.taxRate)}</td>` : ''}
        ${showTax ? (inter ? `<td class="r">${num(l.igst)}</td>` : `<td class="r">${num(l.cgst)}</td><td class="r">${num(l.sgst)}</td>`) : ''}
        <td class="r"><b>${num(simpleGst ? l.gross : l.total)}</b></td>
      </tr>`).join('');
  const qtyTotal = breakup.lines.reduce((s, l) => s + l.quantity, 0);
  const itemsTable = `
    <table class="items">
      <thead><tr>
        <th class="c w-sn">S.No</th>
        <th>Description of Goods / Services</th>
        <th class="c w-hsn">HSN/SAC</th>
        <th class="r w-qty">Qty</th>
        <th class="r w-rate">Rate (₹)</th>
        ${showDiscount ? '<th class="r w-rate">Disc. (₹)</th>' : ''}
        ${!simpleGst ? '<th class="r w-amt">Taxable Value (₹)</th>' : ''}
        ${showTax ? '<th class="c w-gst">GST %</th>' : ''}
        ${taxHead}
        <th class="r w-amt">Amount (₹)</th>
      </tr></thead>
      <tbody>${itemRows}</tbody>
      <tfoot><tr>
        <td></td><td class="r">Total</td><td></td>
        <td class="r">${qtyTotal}</td><td></td>
        ${showDiscount ? `<td class="r">${num(t.discount)}</td>` : ''}
        ${!simpleGst ? `<td class="r">${num(t.taxable)}</td>` : ''}
        ${showTax ? '<td></td>' : ''}
        ${showTax ? (inter ? `<td class="r">${num(t.igst)}</td>` : `<td class="r">${num(t.cgst)}</td><td class="r">${num(t.sgst)}</td>`) : ''}
        <td class="r">${num(simpleGst ? t.gross - t.discount : t.taxable + t.tax)}</td>
      </tr></tfoot>
    </table>`;

  /* ---------- HSN summary ---------- */
  const hsnTable = showTax ? `
    <table class="hsn">
      <thead><tr>
        <th>HSN/SAC</th><th class="r">Taxable Value</th>
        ${inter ? '<th class="c">IGST Rate</th><th class="r">IGST Amt</th>' : '<th class="c">CGST Rate</th><th class="r">CGST Amt</th><th class="c">SGST Rate</th><th class="r">SGST Amt</th>'}
        <th class="r">Total Tax</th>
      </tr></thead>
      <tbody>${breakup.hsnSummary.map((h) => `
        <tr><td>${escapeHtml(h.hsn)}</td><td class="r">${num(h.taxable)}</td>
        ${inter ? `<td class="c">${formatRate(h.taxRate)}</td><td class="r">${num(h.igst)}</td>`
          : `<td class="c">${formatRate(h.taxRate / 2)}</td><td class="r">${num(h.cgst)}</td><td class="c">${formatRate(h.taxRate / 2)}</td><td class="r">${num(h.sgst)}</td>`}
        <td class="r">${num(h.tax)}</td></tr>`).join('')}
      </tbody>
      <tfoot><tr><td class="r">Total</td><td class="r">${num(t.taxable)}</td>
        ${inter ? `<td></td><td class="r">${num(t.igst)}</td>` : `<td></td><td class="r">${num(t.cgst)}</td><td></td><td class="r">${num(t.sgst)}</td>`}
        <td class="r">${num(t.tax)}</td></tr></tfoot>
    </table>` : '';

  /* ---------- totals ---------- */
  const totalRows = [
    !simpleGst ? `<div><span>Taxable Amount</span><span>${formatInr(t.taxable)}</span></div>` : '',
    showTax ? (inter
      ? `<div><span>IGST @ ${formatRate(sale.taxRate)}</span><span>${formatInr(t.igst)}</span></div>`
      : `<div><span>CGST @ ${formatRate(sale.taxRate / 2)}</span><span>${formatInr(t.cgst)}</span></div><div><span>SGST @ ${formatRate(sale.taxRate / 2)}</span><span>${formatInr(t.sgst)}</span></div>`) : '',
    Number(sale.deliveryCharge || 0) > 0 ? `<div><span>Delivery Charge</span><span>${formatInr(Number(sale.deliveryCharge || 0))}</span></div>` : '',
    Number(sale.convenienceFee || 0) > 0 ? `<div><span>Convenience Fee</span><span>${formatInr(Number(sale.convenienceFee || 0))}</span></div>` : '',
    `<div class="grand"><span>${preorder ? 'Order Total' : 'Grand Total'}</span><span>${formatInr(displayTotal)}</span></div>`,
    simpleGst ? `<div class="mut" style="justify-content:flex-end;font-weight:600;margin-top:-2px">(Inclusive of GST)</div>` : '',
    `<div><span>${preorder ? 'Advance Paid' : 'Received'} (${escapeHtml(sale.method)})</span><span>${formatInr(sale.paid)}</span></div>`,
    ...(sale.receipts && sale.receipts.length > 1 ? sale.receipts.map((r) => `<div class="mut"><span>${escapeHtml(formatDate(r.date))} · ${escapeHtml(r.method)}${r.reference ? ` · ${escapeHtml(r.reference)}` : ''}</span><span>${formatInr(r.amount)}</span></div>`) : []),
    balance > 0.004 ? `<div class="due"><span>Balance Due</span><span>${formatInr(balance)}</span></div>` : '',
  ].filter(Boolean).join('');

  const meta = [
    ['Invoice No.', `<b>${escapeHtml(sale.number)}</b>`],
    [preorder ? 'Booking Date' : 'Invoice Date', escapeHtml(formatDate(sale.orderDate || sale.date))],
    sale.deliveryDate ? ['Delivery Date', `<b>${escapeHtml(formatDate(sale.deliveryDate))}</b>`] : null,
    ['Place of Supply', escapeHtml(pos)],
    kind.taxable ? ['Reverse Charge', 'No'] : null,
    ['Payment Mode', escapeHtml(sale.method)],
    sale.orderType ? ['Order Type', `${escapeHtml(sale.orderType)}${sale.tableNumber ? ` · Table ${escapeHtml(sale.tableNumber)}` : ''}`] : null,
  ].filter(Boolean) as Array<[string, string]>;

  const css = `
    @page{size:A4;margin:9mm}
    *{box-sizing:border-box}
    html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    body{margin:0;background:#eef1f5;color:#111827;font:11.5px/1.45 "Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
    .sheet{max-width:800px;margin:16px auto;background:#fff;border:1px solid #111827}
    @media print{body{background:#fff}.sheet{margin:0;max-width:none}}
    b{font-weight:600}
    .r{text-align:right;white-space:nowrap}.c{text-align:center}
    .mut{color:#6b7280;font-size:10px;font-weight:400}
    .opt{font-size:10.5px;font-weight:500;color:#111827}
    table{width:100%;border-collapse:collapse}
    .title{display:flex;justify-content:space-between;align-items:center;padding:6px 12px;border-bottom:1px solid #111827;font-size:9.5px;letter-spacing:.6px;text-transform:uppercase;color:#4b5563}
    .title h2{margin:0;font-size:15px;letter-spacing:2px;color:${primary};font-weight:700}
    .seller{display:grid;grid-template-columns:${logo ? '64px ' : ''}minmax(0,1fr) 290px;border-bottom:1px solid #111827}
    .seller .logo{padding:12px 0 12px 12px}
    .seller .logo img,.seller .logo span{width:56px;height:56px;border-radius:8px;object-fit:contain;display:grid;place-items:center;font-size:24px;font-weight:700;color:${primary};border:1px solid #d1d5db}
    .seller .who{padding:12px}
    .seller h1{margin:0 0 3px;font-size:19px;line-height:1.2;font-weight:700;color:#111827}
    .seller p{margin:1px 0;color:#374151}
    .seller .gst{margin-top:4px;color:#111827}
    .meta{border-left:1px solid #111827;padding:8px 12px;display:flex;flex-direction:column;justify-content:center}
    .meta div{display:flex;justify-content:space-between;gap:10px;padding:2px 0;border-bottom:1px dotted #d1d5db}
    .meta div:last-child{border-bottom:0}
    .meta span:first-child{color:#6b7280}
    .meta span:last-child{text-align:right}
    ${modern ? `.title{background:${primary};color:#fff;border-bottom-color:${primary}}.title h2{color:#fff}.seller{background:#f8fafc}` : ''}
    .party{display:grid;grid-template-columns:${shipAddress ? '1fr 1fr' : '1fr'};border-bottom:1px solid #111827}
    .party>div{padding:9px 12px}
    .party>div+div{border-left:1px solid #111827}
    .label{font-size:9px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;color:${secondary};margin-bottom:3px}
    .party p{margin:1px 0}
    .party .name{font-size:13px;font-weight:700}
    .items th,.items td,.hsn th,.hsn td{border:1px solid #9ca3af;padding:6px 7px;vertical-align:top}
    .items{border-left:0;border-right:0}
    .items tr>*:first-child{border-left:0}.items tr>*:last-child{border-right:0}
    .items th,.hsn th{background:#f3f4f6;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.3px;color:#111827;vertical-align:middle;border-top:0}
    ${modern ? `.items thead th{background:${primary};color:#fff;border-color:${primary}}` : `.items thead th{border-bottom:2px solid ${primary}}`}
    .items td.desc{min-width:150px}
    .items tbody tr:last-child td{padding-bottom:22px}
    .items tfoot td,.hsn tfoot td{font-weight:700;background:#f9fafb;border-top:1.5px solid #111827}
    .w-sn{width:34px}.w-hsn{width:70px}.w-qty{width:62px}.w-rate{width:72px}.w-gst{width:50px}.w-amt{width:82px}
    .mid{display:grid;grid-template-columns:minmax(0,1fr) 270px;border-top:1px solid #111827;border-bottom:1px solid #111827}
    .mid>div{padding:9px 12px}
    .mid>div+div{border-left:1px solid #111827;padding:6px 12px}
    .words b{display:block;font-size:11.5px;margin-bottom:8px}
    .pay p{margin:1px 0;white-space:pre-line}
    .totals div{display:flex;justify-content:space-between;gap:10px;padding:3px 0}
    .totals .grand{margin:4px -12px;padding:7px 12px;border-top:1px solid #111827;border-bottom:1px solid #111827;font-size:14px;font-weight:700;background:${modern ? primary : '#f3f4f6'};color:${modern ? '#fff' : '#111827'}}
    .totals .due{color:#b45309;font-weight:700}
    .hsn-wrap{padding:8px 12px;border-bottom:1px solid #111827}
    .hsn{font-size:10.5px}
    .foot{display:grid;grid-template-columns:minmax(0,1fr) 240px}
    .foot>div{padding:9px 12px}
    .foot>div+div{border-left:1px solid #111827;text-align:center;display:flex;flex-direction:column;justify-content:space-between;min-height:118px}
    .terms p{margin:1px 0;white-space:pre-line;color:#374151;font-size:10.5px}
    .decl{margin-top:6px;font-size:10px;color:#4b5563}
    .sig img{max-width:180px;max-height:58px;object-fit:contain;margin:4px auto}
    .sig .space{height:50px}
    .sig .line{border-top:1px solid #111827;padding-top:3px;font-size:10.5px;font-weight:600}
    .cg{text-align:center;font-size:9.5px;color:#6b7280;padding:6px 12px;border-top:1px solid #111827}
    .table-scroll{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}
    @media screen and (max-width:640px){
      .sheet{margin:0;border-left:0;border-right:0}
      .seller,.party,.mid,.foot{grid-template-columns:1fr !important}
      .seller .logo{padding-bottom:0}
      .meta,.party>div+div,.mid>div+div,.foot>div+div{border-left:0 !important;border-top:1px solid #111827}
      .items th,.items td,.hsn th,.hsn td{padding:5px;font-size:10px}
    }
  `;

  const body = `<div class="sheet">
    <div class="title">
      <span>${kind.taxable ? 'Original for Recipient' : 'Customer Copy'}</span>
      <h2>${kind.title}</h2>
      <span>${kind.taxable ? 'Sec. 31, CGST Act' : '&nbsp;'}</span>
    </div>
    <div class="seller">
      ${logo ? `<div class="logo"><img src="${logo}" alt=""></div>` : ''}
      <div class="who">
        <h1>${escapeHtml(shop.name)}</h1>
        ${shop.address ? `<p>${escapeHtml(shop.address)}</p>` : ''}
        ${shop.phone || shop.email ? `<p>${[shop.phone ? `Ph: ${escapeHtml(shop.phone)}` : '', shop.email ? `Email: ${escapeHtml(shop.email)}` : ''].filter(Boolean).join(' &nbsp;|&nbsp; ')}</p>` : ''}
        ${shop.gstin ? `<p class="gst"><b>GSTIN: ${escapeHtml(shop.gstin)}</b>${stateLine ? ` &nbsp;|&nbsp; ${escapeHtml(stateLine)}` : ''}</p>` : (stateLine ? `<p class="gst">${escapeHtml(stateLine)}</p>` : '')}
        ${shop.fssai ? `<p>FSSAI Lic. No: ${escapeHtml(shop.fssai)}</p>` : ''}
      </div>
      <div class="meta">${meta.map(([k, v]) => `<div><span>${k}</span><span>${v}</span></div>`).join('')}</div>
    </div>
    <div class="party">
      <div>
        <div class="label">Bill To</div>
        <p class="name">${escapeHtml(safeCustomerName(sale.customer))}</p>
        ${buyerAddress ? `<p>${escapeHtml(buyerAddress)}</p>` : ''}
        ${sale.phone ? `<p>Mobile: ${escapeHtml(sale.phone)}</p>` : ''}
        <p>GSTIN: <b>${escapeHtml(sale.customerGstin || 'Unregistered (B2C)')}</b>${buyerState ? ` &nbsp;|&nbsp; State: ${escapeHtml(buyerState.name)} (${escapeHtml(buyerState.code)})` : ''}</p>
      </div>
      ${shipAddress ? `<div><div class="label">Ship To / Delivery</div><p>${escapeHtml(shipAddress)}</p>${sale.deliveryDate ? `<p>Delivery on <b>${escapeHtml(formatDate(sale.deliveryDate))}</b></p>` : ''}</div>` : ''}
    </div>
    <div class="table-scroll">${itemsTable}</div>
    <div class="mid">
      <div>
        <div class="words"><div class="label">Amount in Words</div><b>INR ${escapeHtml(numberToIndianWords(displayTotal))}</b></div>
        ${shop.bankDetails || shop.upiId ? `<div class="pay"><div class="label">Bank / Payment Details</div>${shop.bankDetails ? `<p>${escapeHtml(shop.bankDetails)}</p>` : ''}${shop.upiId ? `<p>UPI: <b>${escapeHtml(shop.upiId)}</b></p>` : ''}</div>` : ''}
      </div>
      <div class="totals">${totalRows}</div>
    </div>
    ${hsnTable ? `<div class="hsn-wrap"><div class="label">Tax Summary (HSN/SAC-wise)</div><div class="table-scroll">${hsnTable}</div></div>` : ''}
    <div class="foot">
      <div class="terms">
        <div class="label">Terms &amp; Conditions</div>
        <p>${escapeHtml(shop.terms || '1. Goods once sold will not be taken back or exchanged.\n2. All disputes are subject to local jurisdiction only.')}</p>
        ${sale.note ? `<p><b>Note:</b> ${escapeHtml(sale.note)}</p>` : ''}
        <div class="decl"><b>Declaration:</b> ${escapeHtml(kind.declaration)}</div>
      </div>
      <div class="sig">
        <div style="font-size:10.5px">For <b>${escapeHtml(shop.name)}</b></div>
        ${signature ? `<img src="${signature}" alt="Signature">` : '<div class="space"></div>'}
        <div class="line">Authorised Signatory</div>
      </div>
    </div>
    <div class="cg">${escapeHtml(shop.footerNote || 'Thank you for your business!')} &nbsp;·&nbsp; This is a computer-generated invoice.</div>
  </div>`;
  return wrapDocument(`${kind.title} ${sale.number}`, css, body, autoPrint, showToolbar);
}

function buildClassicGstInvoiceHtml(sale: PrintableSale, shop: PrintableShop, autoPrint: boolean, showToolbar = false) {
  return buildStandardGstInvoiceHtml(sale, shop, 'classic', autoPrint, showToolbar);
}

function buildModernGstInvoiceHtml(sale: PrintableSale, shop: PrintableShop, autoPrint: boolean, showToolbar = false) {
  return buildStandardGstInvoiceHtml(sale, shop, 'modern', autoPrint, showToolbar);
}

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export function buildInvoiceHtml(
  sale: PrintableSale,
  shop: PrintableShop,
  options?: { template?: InvoiceTemplateId; paperWidth?: ThermalPaperWidth; autoPrint?: boolean; showToolbar?: boolean },
) {
  const template = options?.template || 'thermal';
  const autoPrint = options?.autoPrint ?? true;
  const showToolbar = options?.showToolbar ?? false;
  if (template === 'classic-gst') return buildClassicGstInvoiceHtml(sale, shop, autoPrint, showToolbar);
  if (template === 'modern-gst') return buildModernGstInvoiceHtml(sale, shop, autoPrint, showToolbar);
  const paperWidth = options?.paperWidth || '80mm';
  return wrapDocument(sale.number, getThermalBaseCss(paperWidth), buildThermalReceiptBodyHtml(sale, shop), autoPrint, showToolbar);
}

export function buildKotHtml(order: any, options?: { paperWidth?: ThermalPaperWidth; shopName?: string; autoPrint?: boolean; showToolbar?: boolean }) {
  const orderNumber = order.orderNumber || order.number || 'Offline order';
  return wrapDocument(`KOT ${orderNumber}`, getThermalBaseCss(options?.paperWidth || '80mm'), buildKotSectionHtml(order, options?.shopName), options?.autoPrint ?? true, options?.showToolbar ?? false);
}

/** Prints a report (e.g. day-end) using the thermal receipt layout. */
/** Opens an A4 report (audit register etc.) with the Print / Save PDF toolbar. */
export function printA4ReportDocument(title: string, css: string, bodyHtml: string) {
  openPrintPopup(wrapDocument(title, css, bodyHtml, false, true), 1180, 820, { title, kind: 'bill' });
}

export function printReportDocument(title: string, bodyHtml: string, options?: { paperWidth?: ThermalPaperWidth }) {
  openPrintPopup(wrapDocument(title, getThermalBaseCss(options?.paperWidth || '80mm'), bodyHtml, true, true), 420, 760, { title, kind: 'bill' });
}

export function printKitchenOrderTicket(
  order: any,
  options?: { paperWidth?: ThermalPaperWidth; shopName?: string },
) {
  const orderNumber = order.orderNumber || order.number || 'Offline order';
  const sale = order?.items && order?.number ? (order as PrintableSale) : websiteOrderToPrintableSale(order);
  openPrintPopup(
    buildKotHtml(order, { ...options, showToolbar: true }),
    420,
    700,
    { title: `KOT · ${orderNumber}`, sale, kind: 'kot' },
  );
}

export function printInvoiceDocument(
  sale: PrintableSale,
  shop: PrintableShop,
  options?: { template?: InvoiceTemplateId; paperWidth?: ThermalPaperWidth },
) {
  const template = options?.template || 'thermal';
  const html = buildInvoiceHtml(sale, shop, { ...options, autoPrint: true, showToolbar: true });
  const meta = { title: `Bill ${sale.number}`, sale, kind: 'bill' as const };
  if (template === 'thermal') openPrintPopup(html, 420, 760, meta);
  else openPrintPopup(html, 900, 960, meta);
}

export function printKotAndBill(
  sale: PrintableSale,
  shop: PrintableShop,
  options?: { paperWidth?: ThermalPaperWidth },
) {
  const paperWidth = options?.paperWidth || '80mm';
  const html = wrapDocument(
    `KOT + Bill ${sale.number}`,
    getThermalBaseCss(paperWidth),
    `<div class="page-break">${buildKotSectionHtml(sale, shop.name)}</div>${buildThermalReceiptBodyHtml(sale, shop)}`,
    true,
    true,
  );
  openPrintPopup(html, 420, 800, { title: `KOT + Bill ${sale.number}`, sale, kind: 'kot-and-bill' });
}

/** Converts a backend/website Order object into a PrintableSale for thermal/GST invoice rendering. */
export function websiteOrderToPrintableSale(order: any): PrintableSale {
  const raw = (order?.rawPayload && typeof order.rawPayload === 'object' ? order.rawPayload : {}) as Record<string, any>;
  const sentCustomer = (raw.customer && typeof raw.customer === 'object' ? raw.customer : {}) as Record<string, any>;
  const rawPayloadItems = Array.isArray(raw.items) ? raw.items : [];
  const gst = Number(order?.taxTotal ?? order?.gst ?? 0);
  const isTaxInclusive = Boolean(gst > 0 && (raw.taxInclusive || rawPayloadItems.some((it: any) => it?.taxInclusive)));
  const items = Array.isArray(order?.items)
    ? order.items.map((item: any, idx: number) => {
        const qty = Math.max(1, Number(item.quantity || 1));
        const preTaxUnit = Number(item.unitPrice ?? item.price ?? 0);
        const inclusiveLineTotal = item.total !== undefined && Number(item.total) > 0
          ? Number(item.total)
          : round2(preTaxUnit * qty + Number(item.taxAmount ?? 0));
        return {
          productId: item.productId || item.id,
          name: String(item.name || 'Item'),
          quantity: Number(item.quantity || 1),
          price: isTaxInclusive ? round2(inclusiveLineTotal / qty) : preTaxUnit,
          hsn: item.hsn || item.hsnCode || item.product?.hsnCode || rawPayloadItems[idx]?.hsnCode || '',
          unit: item.unit || 'pcs',
          note: item.note,
          variantName: item.variantName || item.variant,
          weight: item.weight,
        };
      })
    : [];
  const subtotal = Number(order?.subtotal ?? items.reduce((s: number, i: any) => s + i.price * i.quantity, 0));
  const discount = Number(order?.discountTotal ?? order?.discount ?? 0);
  const totalShipping = Number(order?.shippingTotal ?? raw.shippingTotal ?? 0);
  const convenienceFee = round2(Number(
    order?.convenienceFee ?? raw.convenienceFee ?? raw.convenience_fee ?? raw.platformFee ?? raw.platform_fee ?? raw.handlingFee ?? raw.handling_fee ?? 0,
  ));
  const rawDelivery = order?.deliveryCharge ?? raw.shipping ?? raw.deliveryCharge ?? raw.delivery_charge ?? raw.shippingCharge ?? raw.shipping_charge;
  const explicitDelivery = rawDelivery !== undefined && rawDelivery !== null ? Number(rawDelivery) : NaN;
  const deliveryCharge = Number.isFinite(explicitDelivery)
    ? round2(explicitDelivery)
    : round2(Math.max(0, totalShipping - convenienceFee));
  const total = Number(
    order?.total ?? round2(Math.max(0, (order?.subtotal !== undefined ? subtotal + gst : (isTaxInclusive ? subtotal : subtotal + gst)) - discount + deliveryCharge + convenienceFee)),
  );
  const taxable = Math.max(0, subtotal - discount);
  const rawItems = Array.isArray(order?.items) ? order.items : [];
  const inferredRate = taxable > 0 && gst > 0 ? round2((gst / taxable) * 100) : Number(rawItems[0]?.taxRate ?? 0);
  const paymentStatus = String(
    order?.paymentStatus || raw.paymentStatus || raw.payment_status || (raw.isPaid || raw.is_paid ? 'PAID' : '') || order?.invoice?.status || '',
  ).toUpperCase();
  const invoicePaid = Number(order?.invoice?.paidAmount ?? 0);
  const paid = invoicePaid > 0 ? round2(invoicePaid) : (paymentStatus === 'PAID' || paymentStatus === 'CAPTURED' || paymentStatus === 'SUCCESS' ? total : 0);
  const address = [
    sentCustomer.address || order?.customer?.billingStreet || order?.customer?.address,
    sentCustomer.city || order?.customer?.billingCity,
    sentCustomer.state || order?.customer?.billingState,
    sentCustomer.pincode || order?.customer?.billingPostalCode,
  ].filter(Boolean).join(', ');
  return {
    id: String(order?.id || ''),
    number: String(order?.invoice?.invoiceNumber || order?.orderNumber || order?.number || 'WEB-ORDER'),
    date: String(order?.orderDate || order?.createdAt || new Date().toISOString()),
    deliveryDate: raw.deliveryDate ? String(raw.deliveryDate) : undefined,
    deliveryAddress: raw.shippingAddress ? String(raw.shippingAddress) : address || undefined,
    customer: String(order?.customer?.name || sentCustomer.name || order?.customerName || 'Website customer'),
    phone: String(order?.customer?.phone || sentCustomer.phone || order?.customer?.mobile || order?.customerPhone || ''),
    customerAddress: address,
    customerGstin: String(order?.customer?.gstin || sentCustomer.gstin || ''),
    items,
    subtotal,
    discount,
    taxRate: inferredRate,
    gst,
    taxInclusive: isTaxInclusive,
    ...(gst === 0 && (typeof raw.gst === 'string' && raw.gst.trim() || isTaxInclusive)
      ? { gstNote: typeof raw.gst === 'string' && raw.gst.trim() ? raw.gst.trim() : 'Inclusive on product price' }
      : {}),
    deliveryCharge,
    convenienceFee,
    total,
    paid,
    method: String(raw.paymentMethod || order?.paymentMethod || (paid >= total && total > 0 ? 'Online' : 'Pending')),
    orderType: String(order?.website?.name || 'Website order'),
    note: raw.notes ? String(raw.notes) : (order?.orderStatus ? `Website status: ${order.orderStatus}` : undefined),
    sync: 'synced',
  };
}

/** Formats a clean WhatsApp / Share bill summary string for mobile & desktop sharing. */
export function buildInvoiceShareText(sale: PrintableSale, shop: PrintableShop): string {
  const lines = (sale.items || []).map((item) => `• ${displayName(item)} × ${item.quantity} = ${formatInr(item.quantity * item.price)}`);
  const address = sale.deliveryAddress || sale.customerAddress;
  const balance = saleBalanceDue(sale);
  const preorder = isPreorderSale(sale);
  return [
    `*${shop.name}*`,
    shop.gstin ? `GSTIN: ${shop.gstin}` : '',
    `Bill No: *${sale.number}*${sale.orderType ? ` (${sale.orderType})` : ''}`,
    `Date: ${formatDate(sale.orderDate || sale.date)} ${formatTime(sale.date)}`,
    sale.deliveryDate ? `Delivery Date: *${formatDate(sale.deliveryDate)}*` : '',
    `Customer: ${safeCustomerName(sale.customer)}${sale.phone ? ` (${sale.phone})` : ''}`,
    address ? `Address: ${address}` : '',
    sale.customisationDescription ? `Customisation: ${sale.customisationDescription}` : '',
    sale.customisationCharge ? `Customisation Charge: ${formatInr(Math.round(sale.customisationCharge))}` : '',
    '',
    ...lines,
    '',
    sale.discount > 0 ? `Discount: -${formatInr(sale.discount)}` : '',
    !shop.hideGstBreakup && sale.gst > 0 ? `Tax (GST${sale.taxInclusive ? ' incl.' : ''}): ${formatInr(sale.gst)}` : '',
    Number(sale.deliveryCharge || 0) > 0 ? `Delivery Charge: ${formatInr(Number(sale.deliveryCharge || 0))}` : '',
    Number(sale.convenienceFee || 0) > 0 ? `Convenience Fee: ${formatInr(Number(sale.convenienceFee || 0))}` : '',
    `*Total: ${formatInr(sale.total)}${shop.hideGstBreakup ? ' (Inclusive of GST)' : ''}*`,
    preorder ? `Advance Paid (${sale.method}): ${formatInr(sale.paid)}` : sale.workStream ? `Received (${sale.method}): ${formatInr(sale.paid)}` : `Payment: ${sale.method}`,
    preorder || (sale.workStream && balance > 0) ? `*Balance Due: ${formatInr(balance)}*` : '',
    shop.upiId ? `UPI ID: ${shop.upiId}` : '',
    '',
    shop.footerNote || 'Thank you for your business!',
  ].filter(Boolean).join('\n');
}

/** Demo sale used for live template previews in settings. */
export function buildSampleSale(taxRate = 5, interstate = false): PrintableSale {
  const items = [
    { name: 'Masala Dosa', quantity: 2, price: 90, hsn: '996331', unit: 'Plate' },
    { name: 'Filter Coffee', quantity: 2, price: 40, hsn: '996331', unit: 'Cup' },
    { name: 'Gulab Jamun (2 pc)', quantity: 1, price: 60, hsn: '996331', unit: 'Bowl' },
  ];
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const discount = 20;
  const gst = round2(((subtotal - discount) * taxRate) / 100);
  const total = round2(subtotal - discount + gst);
  return {
    id: 'preview', number: 'INV-PREVIEW-001', date: new Date().toISOString(), customer: 'Priya Raman', phone: '98400 12345',
    items, subtotal, discount, taxRate, gst, total, paid: total, method: 'UPI', orderType: 'Dine-in', tableNumber: '4',
    isInterstate: interstate, note: '', sync: 'pending',
  };
}
