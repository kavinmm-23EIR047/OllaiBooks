import readXlsxFile from 'read-excel-file/browser';
import { formatCellValue, normalizeHeader, parseCsvRecords, parseNumberValue } from './catalog-import';
import { localDate } from './software-business';

export type PurchaseEntryMethod = 'upload' | 'manual';
export type PurchasePaymentMethod = 'UPI' | 'Cash' | 'Card' | 'Bank' | 'Credit';

export interface PurchaseItem {
  id: string;
  name: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
  matchedProductId?: string;
  /** Fields the vision model returned as null (unreadable on the bill). */
  unreadable?: {
    name?: boolean;
    qty?: boolean;
    rate?: boolean;
    amount?: boolean;
  };
}

export interface PurchaseRecord {
  id: string;
  entryMethod: PurchaseEntryMethod;
  shopName: string;
  billNumber?: string;
  purchaseDate: string;
  createdAt: string;
  paymentMethod: PurchasePaymentMethod;
  totalAmount: number;
  items: PurchaseItem[];
  notes?: string;
  billFileName?: string;
  billPreviewUrl?: string;
  addedToStock?: boolean;
}

/**
 * Figures PRINTED on the bill (never derived from the extracted rows). The
 * PASS check compares the rows against these, so a misread can't verify itself.
 */
export interface PrintedBillSummary {
  total: number;
  itemCount?: number;
  qtyTotal?: number;
  roundOff?: number | null;
  /** Tax printed below the rows and added to them. */
  taxAdded?: number;
  source: 'ocr' | 'ai' | 'spreadsheet';
}

export const BILL_MATH_TOLERANCE = 0.05;

export type BillVerification =
  | { status: 'pass'; reasons: string[]; failedRowIds: string[]; rowErrors: Record<string, string[]> }
  | { status: 'fail'; reasons: string[]; failedRowIds: string[]; rowErrors: Record<string, string[]> }
  | { status: 'unverified'; reasons: string[]; failedRowIds: string[]; rowErrors: Record<string, string[]> };

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Validates a single row: readable fields and qty × rate = amount within 0.05. */
export function validatePurchaseRow(
  item: Partial<Pick<PurchaseItem, 'name' | 'qty' | 'rate' | 'amount' | 'unreadable'>>,
): string[] {
  const errors: string[] = [];
  const u = item.unreadable;
  if (u?.name || !(item.name || '').trim()) errors.push('Product name is missing or unreadable.');
  if (u?.qty || !(Number(item.qty) > 0)) errors.push('Qty is missing or unreadable.');
  if (u?.rate || item.rate === undefined || !Number.isFinite(Number(item.rate)) || Number(item.rate) < 0) {
    errors.push('Rate is missing or unreadable.');
  }
  if (u?.amount || item.amount === undefined || !Number.isFinite(Number(item.amount)) || Number(item.amount) < 0) {
    errors.push('Amount is missing or unreadable.');
  }
  if (!u?.qty && !u?.rate && !u?.amount && Number(item.qty) > 0 && Number.isFinite(Number(item.rate)) && Number.isFinite(Number(item.amount))) {
    const expected = round2(Number(item.qty) * Number(item.rate));
    if (Math.abs(expected - Number(item.amount)) > BILL_MATH_TOLERANCE) {
      errors.push(`${item.qty} × ${Number(item.rate).toFixed(2)} = ${expected.toFixed(2)} ≠ ${Number(item.amount).toFixed(2)}`);
    }
  }
  return errors;
}

/** Checks extracted rows against row math and the totals printed on the bill (0.05 tolerance). */
export function verifyAgainstPrinted(
  items: Array<Partial<Pick<PurchaseItem, 'id' | 'name' | 'qty' | 'rate' | 'amount' | 'unreadable'>>>,
  printed: PrintedBillSummary | null | undefined,
): BillVerification {
  const rows = items.filter((it) => (it.name || '').trim() || it.unreadable?.name || it.unreadable?.qty || it.unreadable?.rate || it.unreadable?.amount);
  const failedRowIds: string[] = [];
  const rowErrors: Record<string, string[]> = {};
  const reasons: string[] = [];

  rows.forEach((it, idx) => {
    // Only check qty × rate = amount when rate is provided (legacy callers may omit rate).
    const hasRate = it.rate !== undefined || Boolean(it.unreadable?.rate);
    const errs = hasRate
      ? validatePurchaseRow(it)
      : (!(it.name || '').trim() ? ['Product name is missing.'] : []);
    if (errs.length) {
      const key = it.id || `row-${idx}`;
      failedRowIds.push(key);
      rowErrors[key] = errs;
      reasons.push(`Row ${idx + 1}${it.name?.trim() ? ` (${it.name.trim()})` : ''}: ${errs.join(' ')}`);
    }
  });

  if (!printed || !(printed.total > 0)) {
    reasons.push('No printed bill total was found, so the rows cannot be checked. Compare them with the bill yourself.');
    return { status: failedRowIds.length ? 'fail' : 'unverified', reasons, failedRowIds, rowErrors };
  }

  const sum = round2(rows.reduce((s, it) => s + (it.unreadable?.amount ? 0 : (Number(it.amount) || 0)), 0));
  const qty = Math.round(rows.reduce((s, it) => s + (it.unreadable?.qty ? 0 : (Number(it.qty) || 0)), 0) * 1000) / 1000;
  const roundOff = round2(Number(printed.roundOff ?? 0) || 0);
  const tax = round2(Number(printed.taxAdded) || 0);
  const computedTotal = round2(sum + tax + roundOff);

  if (printed.itemCount !== undefined && rows.length !== printed.itemCount) {
    reasons.push(`Bill lists ${printed.itemCount} items, ${rows.length} were read.`);
  }
  if (printed.qtyTotal !== undefined && Math.abs(qty - printed.qtyTotal) > BILL_MATH_TOLERANCE) {
    reasons.push(`Bill quantity is ${printed.qtyTotal}, rows add up to ${qty}.`);
  }
  if (Math.abs(computedTotal - printed.total) > BILL_MATH_TOLERANCE) {
    reasons.push(
      roundOff || tax
        ? `Items (₹${sum.toFixed(2)})${tax ? ` + tax (₹${tax.toFixed(2)})` : ''} + round-off (${roundOff >= 0 ? '+' : ''}₹${roundOff.toFixed(2)}) = ₹${computedTotal.toFixed(2)}, bill total is ₹${printed.total.toFixed(2)}.`
        : `Rows add up to ₹${sum.toFixed(2)}, bill total is ₹${printed.total.toFixed(2)}.`,
    );
  }
  return reasons.length
    ? { status: 'fail', reasons, failedRowIds, rowErrors }
    : { status: 'pass', reasons: [], failedRowIds: [], rowErrors: {} };
}

/**
 * A size in the product name ("Figaro Olive Oil 200ml") is the PACK size, not
 * the unit: one bottle bought is 1 pcs, not 1 ml. Only loose goods sold by a
 * fractional weight keep a weight/volume unit.
 */
export function normalizePackUnit(name: string, qty: number, unit: string): string {
  const u = (unit || '').trim() || 'pcs';
  const hasPackSize = /(?:^|[\s\-(])\d+(?:\.\d+)?\s*(?:kgs?|gms?|g|ml|ltrs?|l)\b/i.test(name);
  if (hasPackSize && Number.isInteger(Number(qty)) && /^(?:kgs?|gms?|g|ml|ltrs?|l)$/i.test(u)) return 'pcs';
  return u;
}

export interface ExtractedPurchaseBill {
  shopName: string;
  billNumber: string;
  purchaseDate: string;
  totalAmount: number;
  /** Totals printed on the bill; null when none could be read. */
  printed: PrintedBillSummary | null;
  paymentMethod?: PurchasePaymentMethod;
  items: PurchaseItem[];
  sourceLabel: string;
  billFileName: string;
  billPreviewUrl?: string;
  extractedText?: string;
  warnings: string[];
}

function makeItemId(idx: number): string {
  return `pitem-${Date.now().toString(36)}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
}

function todayIso(): string {
  return new Date().toLocaleDateString('en-CA');
}

function normalizeBillDate(raw: string | undefined): string {
  if (!raw || !raw.trim()) return todayIso();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? todayIso() : localDate(parsed);
}

const SKIP_SHOP_LINE = /^(?:tax\s*invoice|invoice|bill\s*of\s*supply|retail\s*invoice|cash\s*memo|credit\s*bill|estimate|quotation|original|duplicate|page\s*\d+|gstin|gst\s*no|cin\b|fssai|pan\s*no|tin\b|cst\b|dl\s*no|regd|phone|mobile|tel|fax|email|www\.|http|date|bill\s*no|bill\s*dt|vou\.?\s*no|cashier|inv(?:oice)?\s*no|to:|bill\s*to|ship\s*to|customer|sl\.?\s*no|s\.?\s*no|sr\.?\s*no|hsn\b|sac\b|particulars|description|item|qty|rate|n\/?rate|value|amount)/i;
const SUPPLIER_LABEL = /^(?:supplier|vendor|seller|sold\s*by|from|shop\s*name|store\s*name|store|merchant|company)\s*[:\-]\s*(.+)$/i;
const TOTAL_LINE_PATTERN = /(?:grand\s*total|net\s*amount|net\s*payable|amount\s*payable|total\s*amount|bill\s*amount|invoice\s*total|final\s*amount|total\s*due|total\s*(?:₹|rs|inr)|^total\b)/i;
const ALT_TOTAL_LINE_PATTERN = /(?:^items?\s*[:\-]?\s*\d+\b.*?\bqty\b|(?:card|cash|upi|net|bank)\s*(?:payment|paid)\s*[:\-]|^T\s*[:\-])/i;
const ITEM_HEADER_PATTERN = /(?:item|description|particulars|product|goods|material)/i;
const TABLE_HEADER_RIGHT = /(?:qty|quantity|n\/?rate|rate|price|value|amount|total)/i;
const NOISE_ITEM_PATTERN = /^(?:\d+\)\s*)?(?:targeta|tarjeta|canvi|cambio|change|efectivo|entregat|entregado|iva\b|vat\b|articles?\b|items?\s*[:\-]|no\.?\s*of\s*items|ticket|factura|pagat|pagado|payment|paid|you\s*saved|savings|total|grand\s*total|sub\s*total|subtotal|taxable|cgst|sgst|igst|utgst|cess|gst\s*breakup|gst|tax|discount|round\s*off|rounding|balance|advance|cash|upi|card\s*payment|card|bank|net\s*payable|amount\s*received|amount\s*in\s*words|authorized|signatory|thank\s*you|terms|gstin|cin|fssai|phone|mobile|address|vou\.?\s*no|cashier)/i;
const TAX_GROUP_LINE = /\b(?:cgst|sgst|igst|utgst|cess)\b.*?%|\bgst\s*breakup\b|\bamount\s*received\b/i;
const FOOTER_STOP_PATTERN = /^(?:items?\s*[:\-]?\s*\d+\b.*?\bqty\b|gst\s*breakup|amount\s*received|tax\s*summary|grand\s*total|net\s*payable|net\s*amount|card\s*payment)/i;
const TAX_ID_LINE = /\b(?:cin|gstin|fssai|pan)\b|\b[LU]\d{4,}[A-Z]{2,3}\d+/i;
const PREFERRED_SHOP_WORD = /\b(?:ltd|limited|pvt|llp|supermart|supermarts|mart|dmart|store|stores|traders|enterprises|agencies|supermarket|bazar|bazaar|bakery|sweets|pharma|medicals|foods|emporium|corp|company)\b/i;
const ADDRESS_LINE_WORD = /\b(?:road|street|lane|nagar|colony|compound|multiplex|motera|sabarmati|complex|floor|near|opp|sector|phase|pin|ahmedabad|india|gujarat|maharashtra|karnataka|tamil\s*nadu|delhi)\b/i;

function extractNumbers(text: string): number[] {
  const cleaned = text.replace(/(?:inr|rs\.?|₹)/gi, ' ');
  const matches = cleaned.match(/\d[\d,]*(?:\.\d+)?/g) || [];
  return matches
    .map((m) => Number(m.replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n >= 0);
}

/** Large chains whose printed header is often a logo OCR can't read. */
const KNOWN_CHAINS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /\bavenue\s*super\s*marts?\b|\bd[\s-]?mart\b/i, name: 'DMart (Avenue Supermarts Ltd)' },
  { pattern: /\breliance\s*(?:smart|fresh|retail)\b/i, name: 'Reliance Retail' },
  { pattern: /\bspencer'?s\s*retail\b/i, name: "Spencer's Retail" },
  { pattern: /\bmore\s*retail\b/i, name: 'More Retail' },
  { pattern: /\bstar\s*bazaar\b|\btrent\s*hypermarket\b/i, name: 'Star Bazaar (Trent Hypermarket)' },
];

function detectShopName(lines: string[], fileName: string): string {
  const joined = lines.join('\n');
  for (const chain of KNOWN_CHAINS) {
    if (chain.pattern.test(joined)) return chain.name;
  }
  const tableIdx = lines.findIndex((line) => ITEM_HEADER_PATTERN.test(line) && TABLE_HEADER_RIGHT.test(line));
  const headerSlice = lines.slice(0, tableIdx > 0 ? Math.min(tableIdx, 20) : 16);

  for (const line of headerSlice) {
    const labeled = line.match(SUPPLIER_LABEL);
    if (labeled?.[1]?.trim() && !TAX_ID_LINE.test(labeled[1])) {
      return labeled[1].trim().slice(0, 80);
    }
  }

  const candidates: string[] = [];
  for (const line of headerSlice) {
    const clean = line.replace(/^M\/s\.?\s*/i, '').trim();
    if (clean.length < 4 || clean.length > 75) continue;
    if (SKIP_SHOP_LINE.test(clean) || TAX_ID_LINE.test(clean)) continue;
    if (/^\d[\d\s\-+/().]{4,}$/.test(clean)) continue;
    if (/\b\d{6}\b/.test(clean)) continue;
    if ((clean.match(/[a-zA-Z]/g) || []).length < 4) continue;
    // Address lines ("City Gold Multiplex Compound") are never the supplier.
    if (ADDRESS_LINE_WORD.test(clean) && !PREFERRED_SHOP_WORD.test(clean)) continue;
    candidates.push(clean);
  }

  const preferred = candidates.find((c) => PREFERRED_SHOP_WORD.test(c));
  if (preferred) return preferred;
  // The registered company name (… Ltd / Pvt Ltd) is often printed in the footer.
  const legalName = lines.find((l) => /\b(?:pvt\.?\s*)?ltd\.?\b|\blimited\b|\bllp\b/i.test(l)
    && !TAX_ID_LINE.test(l) && l.length <= 75 && (l.match(/[a-zA-Z]/g) || []).length >= 6);
  if (legalName) return legalName.replace(/^(?:regd\.?\s*office|registered\s*office)\s*[:\-]?\s*/i, '').trim();
  if (candidates.length) return candidates[0];

  return '';
}

function detectPaymentMethod(lines: string[]): PurchasePaymentMethod | undefined {
  const text = lines.join('\n');
  if (/\b(?:card\s*(?:payment|paid|no)|credit\s*card|debit\s*card|visa|master\s*card|rupay|\bpos\s*txn)\b/i.test(text)) return 'Card';
  if (/\b(?:upi|gpay|google\s*pay|phone\s*pe|phonepe|paytm|bhim)\b/i.test(text)) return 'UPI';
  if (/\b(?:neft|rtgs|imps|bank\s*transfer)\b/i.test(text)) return 'Bank';
  if (/\bcredit\s*(?:bill|sale|a\/c)\b/i.test(text)) return 'Credit';
  if (/\bcash\s*(?:paid|payment|received|tendered|amount)\b|^cash\s*[:\-]?\s*\d/im.test(text)) return 'Cash';
  return undefined;
}

/**
 * Reads the summary the bill PRINTS (e.g. DMart "Items: 12 Qty: 13 1095.85").
 * Returns null when it isn't there — never falls back to summing the rows.
 */
function detectPrintedSummary(lines: string[]): PrintedBillSummary | null {
  let itemCount: number | undefined;
  let qtyTotal: number | undefined;
  let total = 0;
  for (const line of lines) {
    const combined = line.match(/\bitems?\s*[:\-]?\s*(\d{1,3})\b[^\d]{0,12}?\bqty\s*[:\-]?\s*(\d{1,4}(?:\.\d{1,3})?)\b(?:[^\d]{0,12}(\d[\d,]*\.\d{2})\b)?/i);
    if (combined) {
      itemCount = Number(combined[1]);
      qtyTotal = Number(combined[2]);
      if (combined[3]) total = Number(combined[3].replace(/,/g, ''));
      continue;
    }
    const count = line.match(/\b(?:no\.?\s*of\s*items|total\s*items|item\s*count)\s*[:\-]?\s*(\d{1,3})\b/i);
    if (count) itemCount = Number(count[1]);
    const qty = line.match(/\b(?:total\s*qty|total\s*quantity|qty\s*total)\s*[:\-]?\s*(\d{1,4}(?:\.\d{1,3})?)\b/i);
    if (qty) qtyTotal = Number(qty[1]);
  }
  if (!(total > 0)) total = detectTotalAmount(lines);
  if (!(total > 0)) return null;
  return { total: round2(total), ...(itemCount ? { itemCount } : {}), ...(qtyTotal ? { qtyTotal } : {}), source: 'ocr' };
}

function cleanBillLine(raw: string): string {
  return raw
    .replace(/\|+/g, '  ')
    .replace(/[“”"'`~_^]/g, ' ')
    .replace(/\b([A-Za-z]):([A-Za-z]{2,})/g, '$1 $2')
    .replace(/(?:¥|R\$|₹)\s*/g, '₹')
    .replace(/(\d)\s*\.\s*(\d{2})\b/g, '$1.$2')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The printed bill total, or 0 when none is printed (never the rows' sum). */
function detectTotalAmount(lines: string[]): number {
  let candidate = 0;
  let altCandidate = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (TOTAL_LINE_PATTERN.test(line)) {
      if (/sub\s*total|subtotal|before\s*tax|taxable|total\s*(?:qty|quantity|items|pcs)/i.test(line)) continue;
      let nums = extractNumbers(line);
      if (!nums.length && lines[i + 1]) {
        nums = extractNumbers(lines[i + 1]);
      }
      if (nums.length) {
        const last = nums[nums.length - 1];
        if (last > 0) candidate = last;
      }
      continue;
    }

    if (ALT_TOTAL_LINE_PATTERN.test(line)) {
      const decimals = line.match(/\d[\d,]*\.\d{2}\b/g);
      const picked = decimals?.length ? Number(decimals[decimals.length - 1].replace(/,/g, '')) : 0;
      if (Number.isFinite(picked) && picked > 0) {
        altCandidate = picked;
      }
    }
  }
  const best = candidate > 0 ? candidate : altCandidate;
  return best > 0 ? round2(best) : 0;
}

const KNOWN_UNIT_TOKEN = /^(kg|g|gm|gms|l|ltr|ml|pcs|pc|nos|box|pack|pkt|tin|bag|dozen|doz|btl)$/i;

interface TailNumToken {
  tokenIdx: number;
  value: number;
  hasDecimal: boolean;
}

function resolveTailColumns(tailValues: TailNumToken[], inTable: boolean): {
  qty: number;
  rate: number;
  amount: number;
  consumedCount: number;
} | null {
  if (!tailValues.length) return null;

  if (tailValues.length >= 3) {
    const q = tailValues[tailValues.length - 3].value;
    const r = tailValues[tailValues.length - 2].value;
    const a = tailValues[tailValues.length - 1].value;
    if (
      q > 0 &&
      q <= 1000 &&
      a > 0 &&
      r > 0 &&
      (Math.abs(q * r - a) <= Math.max(0.75, a * 0.1) || (q <= 100 && (tailValues.length === 3 || tailValues[0].value > 1000)))
    ) {
      return { qty: q, rate: r, amount: a, consumedCount: 3 };
    }
  }

  if (tailValues.length >= 2) {
    const n0 = tailValues[tailValues.length - 2];
    const n1 = tailValues[tailValues.length - 1];
    if (n1.value > 0 && n0.value > 10000 && n1.value <= 10000) {
      return { qty: 1, rate: n1.value, amount: n1.value, consumedCount: 1 };
    }
    if (Math.abs(n0.value - n1.value) <= 0.01 && n1.value > 0) {
      return { qty: 1, rate: n0.value, amount: n1.value, consumedCount: 2 };
    }
    if (
      !n0.hasDecimal &&
      Number.isInteger(n0.value) &&
      n0.value > 0 &&
      n0.value <= 50 &&
      n1.value >= n0.value * 1.5
    ) {
      return {
        qty: n0.value,
        rate: Math.round((n1.value / n0.value) * 100) / 100,
        amount: n1.value,
        consumedCount: 2,
      };
    }
    if (n0.value > 0 && n1.value > 0) {
      return { qty: 1, rate: n0.value, amount: n1.value, consumedCount: 2 };
    }
  }

  const single = tailValues[tailValues.length - 1].value;
  if (single <= 0 || single > 1000000) return null;
  if (!inTable && Number.isInteger(single) && single >= 10000) return null;
  return { qty: 1, rate: single, amount: single, consumedCount: 1 };
}

/** Strict "code name qty rate value" row, e.g. "0713 Safal Green Peas 1kg 1 155.00 155.00". */
const STRICT_ROW = /^(?:\d{1,3}[.)]?\s+)?(?:(\d{4,8})\s+)?(.*?[A-Za-z]{2,}.*?)\s+(\d{1,4}(?:\.\d{1,3})?)\s+(?:₹)?(\d[\d,]*\.\d{2})\s+(?:₹)?(\d[\d,]*\.\d{2})$/;

function parseStrictRow(line: string, index: number): PurchaseItem | null {
  const m = line.match(STRICT_ROW);
  if (!m) return null;
  const name = m[2].replace(/^\d{4,8}\s+/, '').trim();
  const qty = Number(m[3]);
  const rate = Number(m[4].replace(/,/g, ''));
  const amount = Number(m[5].replace(/,/g, ''));
  if (!(qty > 0) || !(amount > 0) || NOISE_ITEM_PATTERN.test(name)) return null;
  // qty × rate must equal value (allow ±1 for per-unit rounding/discounts).
  if (Math.abs(qty * rate - amount) > Math.max(1, amount * 0.02)) return null;
  return { id: makeItemId(index), name, qty, unit: normalizePackUnit(name, qty, 'pcs'), rate, amount };
}

function parseTabularPurchaseLine(line: string, index: number, inTable = false): PurchaseItem | null {
  const strict = parseStrictRow(line.trim(), index);
  if (strict) return strict;
  const trimmed = line.trim();
  if (!trimmed || NOISE_ITEM_PATTERN.test(trimmed) || TAX_GROUP_LINE.test(trimmed) || TAX_ID_LINE.test(trimmed)) {
    return null;
  }

  const withoutSerial = trimmed.replace(/^\d{1,3}[.)]?\s+/, '');
  if (!withoutSerial || NOISE_ITEM_PATTERN.test(withoutSerial) || TAX_GROUP_LINE.test(withoutSerial)) return null;
  if (/^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}/.test(withoutSerial)) return null;
  if (ADDRESS_LINE_WORD.test(withoutSerial) && !inTable) return null;

  const tokens = withoutSerial.split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return null;

  let splitIdx = tokens.length;
  let unit = 'pcs';
  const tailRaw: TailNumToken[] = [];

  for (let i = tokens.length - 1; i >= 1 && tailRaw.length < 4; i--) {
    const tok = tokens[i].replace(/[,]/g, '');
    const prevStripped = tokens[i - 1].replace(/^(?:inr|rs\.?|₹)/i, '').replace(/[,]/g, '');
    if (KNOWN_UNIT_TOKEN.test(tok) && i === splitIdx - 1 && /^\d+(?:\.\d{1,2})?$/.test(prevStripped)) {
      unit = tok.toLowerCase();
      splitIdx = i;
      continue;
    }
    if (
      tailRaw.length >= 1 &&
      i - 1 >= 1 &&
      tok.length <= 2 &&
      /^(?:[a-z]|[^0-9A-Za-z]{1,2})$/.test(tok) &&
      /^\d+(?:\.\d{1,2})?$/.test(prevStripped)
    ) {
      splitIdx = i;
      continue;
    }
    const strippedCurrency = tok.replace(/^(?:inr|rs\.?|₹)/i, '');
    if (/^\d+(?:\.\d{1,2})?$/.test(strippedCurrency) && !tokens[i - 1].endsWith('-')) {
      tailRaw.unshift({ tokenIdx: i, value: Number(strippedCurrency), hasDecimal: strippedCurrency.includes('.') });
      splitIdx = i;
      continue;
    }
    break;
  }

  if (!tailRaw.length) return null;
  const resolved = resolveTailColumns(tailRaw, inTable);
  if (!resolved) return null;

  const firstUsedIdx = tailRaw[tailRaw.length - resolved.consumedCount].tokenIdx;
  const nameTokens = tokens.slice(0, firstUsedIdx);
  const rawName = nameTokens.join(' ').trim();
  const name = rawName.replace(/^\d{4,8}\s+/, '').replace(/\b\d{4,8}$/, '').trim() || rawName;
  if (name.length < 2 || !/[a-zA-Z]{2,}/.test(name) || NOISE_ITEM_PATTERN.test(name)) return null;

  // Inside a product table a lone whole number with no decimals is the QTY
  // column; the rate/value columns were split off by OCR. Never treat it as
  // a price ("Uttam Maida 1kg 2" is qty 2, not ₹2).
  if (inTable && resolved.consumedCount === 1 && !tailRaw[tailRaw.length - 1].hasDecimal && tailRaw[tailRaw.length - 1].value <= 99) {
    return null;
  }

  let { qty, rate, amount } = resolved;
  if (amount <= 0 && rate <= 0) return null;
  if (amount <= 0) amount = Math.round(qty * rate * 100) / 100;
  if (rate <= 0 && qty > 0) rate = Math.round((amount / qty) * 100) / 100;
  unit = normalizePackUnit(name, qty, unit);

  return { id: makeItemId(index), name, qty, unit, rate, amount };
}

/**
 * A table row whose prices were split onto a later line by OCR: returns the
 * name and qty ("Uttam Maida 1kg 2" → qty 2), or qty undefined for a bare name.
 */
function parsePricelessRow(line: string): { name: string; qty?: number } | null {
  const trimmed = line.trim().replace(/^\d{1,3}[.)]\s+/, '');
  if (!trimmed || NOISE_ITEM_PATTERN.test(trimmed) || TAX_GROUP_LINE.test(trimmed) || TAX_ID_LINE.test(trimmed)) return null;
  const m = trimmed.match(/^(?:\d{4,8}\s+)?(.*?[A-Za-z]{3,}.*?)(?:\s+(\d{1,3}))?$/);
  if (!m) return null;
  const name = m[1].trim();
  if (name.length < 3 || NOISE_ITEM_PATTERN.test(name) || ITEM_JUNK_NAME.test(name)) return null;
  if (/\d+\.\d{2}\b/.test(name)) return null;
  return { name, ...(m[2] ? { qty: Number(m[2]) } : {}) };
}

/** A numbers-only line: "155.00 155.00", "2 42.00 84.00" or "1 99.00 99.00". */
function parsePriceOnlyLine(line: string): { qty?: number; rate?: number; amount: number } | null {
  const t = line.trim().replace(/₹/g, '');
  if (!/^[\d.,\s]+$/.test(t)) return null;
  const nums = t.split(/\s+/).filter(Boolean).map((s) => ({ v: Number(s.replace(/,/g, '')), dec: s.includes('.') }));
  if (!nums.length || nums.some((n) => !Number.isFinite(n.v))) return null;
  const decimals = nums.filter((n) => n.dec);
  if (!decimals.length) return null;
  const amount = decimals[decimals.length - 1].v;
  const rate = decimals.length >= 2 ? decimals[decimals.length - 2].v : undefined;
  const lead = nums[0];
  const qty = !lead.dec && nums.length >= 3 ? lead.v : undefined;
  return { amount, ...(rate !== undefined ? { rate } : {}), ...(qty !== undefined ? { qty } : {}) };
}

export function cleanShopName(raw: string): string {
  return raw
    .replace(/^[^A-Za-z0-9]+/, '')
    .replace(/[^A-Za-z0-9).]+$/, '')
    .replace(/\s*[*#»«•·]+\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const ITEM_JUNK_NAME = /^(?:\W*)(?:total|sub\s*total|subtotal|grand\s*total|net\s*(?:amount|payable)|amount\s*(?:paid|received|due)|balance|change|cash|card|upi|paytm|gpay|phonepe|targeta|tarjeta|canvi|cambio|efectivo|payment|paid|round\s*off|rounding|discount|savings?|you\s*saved|tax|vat|iva|gst|cgst|sgst|igst|cess|items?\b|articles?\b|qty\b|ticket|invoice|bill\s*no|date|time|tel|phone|mobile|gstin|fssai|thank)/i;

/**
 * Removes rows that are not products (payment, tax, totals, counts) and, when
 * the rows still add up to more than the bill total, drops the one or two
 * rows whose removal makes them match exactly. Used for offline OCR and AI.
 */
export function reconcilePurchaseItems(items: PurchaseItem[], billTotal: number): { items: PurchaseItem[]; removed: string[] } {
  const removed: string[] = [];
  let rows = items.filter((item) => {
    const junk = ITEM_JUNK_NAME.test(item.name.trim()) || !/[A-Za-z]{2,}/.test(item.name);
    if (junk) removed.push(item.name);
    return !junk;
  });
  const sumOf = (list: PurchaseItem[]) => Math.round(list.reduce((s, it) => s + (Number(it.amount) || 0), 0) * 100) / 100;
  const tol = Math.max(0.05, billTotal * 0.002);
  if (billTotal > 0 && rows.length > 1) {
    // A row equal to the whole bill total is the TOTAL / payment line.
    const totalLike = rows.filter((r) => Math.abs(r.amount - billTotal) <= tol);
    if (totalLike.length && sumOf(rows) > billTotal + tol) {
      totalLike.forEach((r) => removed.push(r.name));
      rows = rows.filter((r) => !totalLike.includes(r));
    }
    let excess = sumOf(rows) - billTotal;
    if (excess > tol) {
      const one = rows.findIndex((r) => Math.abs(r.amount - excess) <= tol);
      if (one >= 0) {
        removed.push(rows[one].name);
        rows = rows.filter((_, i) => i !== one);
      } else if (rows.length <= 60) {
        outer: for (let a = 0; a < rows.length; a++) {
          for (let b = a + 1; b < rows.length; b++) {
            if (Math.abs(rows[a].amount + rows[b].amount - excess) <= tol) {
              removed.push(rows[a].name, rows[b].name);
              rows = rows.filter((_, i) => i !== a && i !== b);
              break outer;
            }
          }
        }
      }
      excess = sumOf(rows) - billTotal;
    }
  }
  return { items: rows, removed };
}

export function parsePurchaseTextHeuristic(rawLines: string[], fileName: string): {
  shopName: string;
  billNumber: string;
  purchaseDate: string;
  totalAmount: number;
  printed: PrintedBillSummary | null;
  paymentMethod?: PurchasePaymentMethod;
  items: PurchaseItem[];
} {
  const lines = rawLines.map(cleanBillLine).filter(Boolean);
  // Rows whose rate/value OCR put on a later numbers-only line, oldest first.
  const priceless: Array<{ name: string; qty?: number; index: number }> = [];
  const joined = lines.join('\n');
  const billNoMatch = joined.match(/(?:invoice\s*no|bill\s*no|inv\s*no|receipt\s*no|ref\s*no)\.?\s*[:#\-]?\s*([A-Z0-9\-\/]{2,30})/i);
  const labelledDate = joined.match(/(?:bill\s*dt|bill\s*date|inv(?:oice)?\s*date|date|fecha|data)\s*[:\-]?\s*(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})/i)
    || joined.match(/\b(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4})\b/);
  const dateMatch = labelledDate || joined.match(/(?:bill\s*dt|bill\s*date|inv\s*date|date)?\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}[\s\-][A-Za-z]{3,9}[\s\-]\d{2,4})/i);

  const items: PurchaseItem[] = [];
  let inTable = false;
  let sawTableHeader = false;
  let pendingMulti: { qty: number; rate: number } | null = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!inTable && ITEM_HEADER_PATTERN.test(line) && TABLE_HEADER_RIGHT.test(line)) {
      // Discard any address/header false positives collected before the product table header
      items.length = 0;
      inTable = true;
      sawTableHeader = true;
      continue;
    }
    if (inTable && (TOTAL_LINE_PATTERN.test(line) || FOOTER_STOP_PATTERN.test(line))) {
      inTable = false;
      break;
    }
    if (!sawTableHeader && FOOTER_STOP_PATTERN.test(line)) {
      break;
    }
    // Receipts without a column header: everything after TOTAL is payment,
    // tax and footer text, never products.
    if (!sawTableHeader && items.length && TOTAL_LINE_PATTERN.test(line) && !/sub\s*total|subtotal/i.test(line)) {
      break;
    }
    // Multi-buy detail such as "6 x ( 0.45)" belongs to the item next to it.
    const multi = line.match(/^(\d{1,3})\s*[x×*]\s*\(?\s*(\d+(?:[.,]\d{1,2}))\s*\)?$/i);
    if (multi) {
      const q = Number(multi[1]);
      const r = Number(multi[2].replace(',', '.'));
      const prev = items[items.length - 1];
      if (prev && Math.abs(q * r - prev.amount) <= 0.02) {
        prev.qty = q;
        prev.rate = r;
      } else {
        pendingMulti = { qty: q, rate: r };
      }
      continue;
    }
    if (TAX_GROUP_LINE.test(line)) {
      continue;
    }

    // Two-line thermal receipt pattern: Line 1 = product name, Line 2 = "2 x 120.00 = 240.00" or "2 pcs 120 240"
    const nextLine = lines[i + 1];
    if (
      nextLine &&
      !NOISE_ITEM_PATTERN.test(line) &&
      !SKIP_SHOP_LINE.test(line) &&
      !TAX_ID_LINE.test(line) &&
      /[a-zA-Z]{2,}/.test(line) &&
      !/\d+(?:\.\d{2})$/.test(line) &&
      /^\d+(?:\.\d+)?\s*(?:[a-zA-Z]{1,6}\s*)?(?:x|×|\*|@)\s*\d[\d,]*(?:\.\d+)?/i.test(nextLine)
    ) {
      const nums = extractNumbers(nextLine).filter((n) => n < 1000000000);
      if (nums.length >= 2) {
        const unitMatch = nextLine.match(/\b(kg|g|gm|gms|l|ltr|ml|pcs|pc|nos|box|pack|pkt|tin|bag|dozen|doz|btl)\b/i);
        const qty = nums[0] > 0 ? nums[0] : 1;
        const rate = nums[1];
        const amount = nums.length >= 3 ? nums[nums.length - 1] : Math.round(qty * rate * 100) / 100;
        items.push({
          id: makeItemId(i),
          name: line.replace(/^\d{1,3}[.)]?\s+/, '').trim(),
          qty,
          unit: unitMatch?.[1]?.toLowerCase() || 'pcs',
          rate,
          amount,
        });
        i++;
        continue;
      }
    }

    // Prices split off by OCR: give them to the oldest row still waiting.
    if (inTable && priceless.length) {
      const prices = parsePriceOnlyLine(line);
      if (prices) {
        const row = priceless.shift()!;
        const qty = prices.qty ?? row.qty ?? (prices.rate ? Math.round(prices.amount / prices.rate) || 1 : 1);
        const rate = prices.rate ?? round2(prices.amount / qty);
        items.push({ id: makeItemId(row.index), name: row.name, qty, unit: normalizePackUnit(row.name, qty, 'pcs'), rate, amount: prices.amount });
        continue;
      }
    }

    const parsed = parseTabularPurchaseLine(line, i, inTable);
    if (!parsed && inTable) {
      const waiting = parsePricelessRow(line);
      if (waiting) {
        priceless.push({ ...waiting, index: i });
        continue;
      }
    }
    if (parsed && pendingMulti && Math.abs(pendingMulti.qty * pendingMulti.rate - parsed.amount) <= 0.02) {
      parsed.qty = pendingMulti.qty;
      parsed.rate = pendingMulti.rate;
    }
    if (parsed) pendingMulti = null;
    if (parsed && (inTable || items.length < 40)) {
      if (inTable || !/\b(?:gst|gstin|cin|fssai|pin|phone|mobile|tel|date|cgst|sgst|igst)\b/i.test(line)) {
        items.push(parsed);
      }
    }
  }

  const shopName = cleanShopName(detectShopName(lines, fileName));
  const printed = detectPrintedSummary(lines);
  const paymentMethod = detectPaymentMethod(lines);

  return {
    shopName,
    billNumber: billNoMatch?.[1]?.trim() || '',
    purchaseDate: normalizeBillDate(dateMatch?.[1]),
    totalAmount: printed?.total ?? 0,
    printed,
    ...(paymentMethod ? { paymentMethod } : {}),
    items,
  };
}

/**
 * Where the paper starts and ends, from the bright share of each row or column.
 * Printed lines (dashes, table rules, dark headings) are dark too, so they never end the paper:
 * down the page it runs from the first bright part to the last, across it small gaps are bridged.
 */
export function paperSpan(fractions: number[], wholeLength = false, min = 0.45): [number, number] | null {
  const smallest = fractions.length * 0.01;
  const maxGap = wholeLength ? Infinity : fractions.length * 0.04;
  const spans: Array<[number, number]> = [];
  for (let i = 0; i < fractions.length; i++) {
    if (fractions[i] < min) continue;
    const start = i;
    while (i < fractions.length && fractions[i] >= min) i++;
    if (i - start < smallest) continue;
    const last = spans[spans.length - 1];
    if (last && start - last[1] <= maxGap) last[1] = i;
    else spans.push([start, i]);
  }
  return spans.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0] || null;
}

/**
 * Crops a photo to the bright bill paper. Phone photos of thermal receipts are
 * often a narrow strip on a dark table; OCR reads far better once the
 * background is gone and the paper is scaled up.
 */
export function cropToBillPaper(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  try {
    const sampleW = Math.min(480, sourceCanvas.width);
    const ratio = sampleW / Math.max(1, sourceCanvas.width);
    const sampleH = Math.max(1, Math.round(sourceCanvas.height * ratio));
    const small = document.createElement('canvas');
    small.width = sampleW;
    small.height = sampleH;
    const sctx = small.getContext('2d', { willReadFrequently: true });
    if (!sctx) return sourceCanvas;
    sctx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);
    const data = sctx.getImageData(0, 0, sampleW, sampleH).data;
    const gray = new Uint8Array(sampleW * sampleH);
    const hist = new Uint32Array(256);
    for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
      const g = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      gray[p] = g;
      hist[g]++;
    }
    // Otsu threshold separates paper (bright) from background.
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let wB = 0, sumB = 0, best = -1, threshold = 150;
    for (let i = 0; i < 256; i++) {
      wB += hist[i];
      if (!wB) continue;
      const wF = gray.length - wB;
      if (!wF) break;
      sumB += i * hist[i];
      const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2;
      if (between > best) { best = between; threshold = i; }
    }
    const colFrac: number[] = [];
    for (let x = 0; x < sampleW; x++) {
      let bright = 0;
      for (let y = 0; y < sampleH; y++) if (gray[y * sampleW + x] >= threshold) bright++;
      colFrac.push(bright / sampleH);
    }
    const cols = paperSpan(colFrac);
    if (!cols) return sourceCanvas;
    const rowFrac: number[] = [];
    for (let y = 0; y < sampleH; y++) {
      let bright = 0;
      for (let x = cols[0]; x < cols[1]; x++) if (gray[y * sampleW + x] >= threshold) bright++;
      rowFrac.push(bright / Math.max(1, cols[1] - cols[0]));
    }
    const rows = paperSpan(rowFrac, true) || [0, sampleH];
    const padX = Math.round((cols[1] - cols[0]) * 0.03);
    const padY = Math.round((rows[1] - rows[0]) * 0.02);
    const x0 = Math.max(0, cols[0] - padX), x1 = Math.min(sampleW, cols[1] + padX);
    const y0 = Math.max(0, rows[0] - padY), y1 = Math.min(sampleH, rows[1] + padY);
    const areaShare = ((x1 - x0) * (y1 - y0)) / (sampleW * sampleH);
    // Only crop when a clear paper region was found and it is not the whole photo.
    if (areaShare > 0.88 || areaShare < 0.08 || (x1 - x0) < sampleW * 0.15) return sourceCanvas;
    const out = document.createElement('canvas');
    out.width = Math.round((x1 - x0) / ratio);
    out.height = Math.round((y1 - y0) / ratio);
    const octx = out.getContext('2d');
    if (!octx) return sourceCanvas;
    octx.drawImage(sourceCanvas, x0 / ratio, y0 / ratio, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  } catch {
    return sourceCanvas;
  }
}

function buildEnhancedOcrCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const minW = 1500;
  const maxW = 2200;
  const targetWidth = sourceCanvas.width < minW
    ? Math.min(maxW, Math.round(sourceCanvas.width * Math.min(2.5, minW / Math.max(1, sourceCanvas.width))))
    : Math.min(maxW, sourceCanvas.width);
  const scale = targetWidth / Math.max(1, sourceCanvas.width);

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sourceCanvas.width * scale));
  canvas.height = Math.max(1, Math.round(sourceCanvas.height * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sourceCanvas, 0, 0, canvas.width, canvas.height);

  try {
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;
    const hist = new Uint32Array(256);
    const lum = new Uint8Array(data.length / 4);
    const xStart = Math.floor(canvas.width * 0.15);
    const xEnd = Math.ceil(canvas.width * 0.85);
    const yStart = Math.floor(canvas.height * 0.12);
    const yEnd = Math.ceil(canvas.height * 0.88);
    let sampleCount = 0;

    for (let y = 0, p = 0; y < canvas.height; y++) {
      const inY = y >= yStart && y < yEnd;
      for (let x = 0; x < canvas.width; x++, p++) {
        const i = p * 4;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        // Bill print is black/grey. Strongly coloured ink (red "PAID" /
        // seal stamps, blue pen) is dropped to paper white so OCR doesn't
        // read it as, or over, the printed digits.
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        const gray = chroma > 70 ? 255 : Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
        lum[p] = gray;
        if (inY && x >= xStart && x < xEnd) {
          hist[gray]++;
          sampleCount++;
        }
      }
    }

    const totalSamples = Math.max(1, sampleCount);
    let low = 0;
    let high = 255;
    let acc = 0;
    for (let v = 0; v < 256; v++) {
      acc += hist[v];
      if (acc >= totalSamples * 0.02) { low = v; break; }
    }
    acc = 0;
    for (let v = 255; v >= 0; v--) {
      acc += hist[v];
      if (acc >= totalSamples * 0.04) { high = v; break; }
    }
    low = Math.min(low, 90);
    const span = Math.max(32, high - low);

    for (let i = 0, p = 0; i < data.length; i += 4, p++) {
      const stretched = Math.min(1, Math.max(0, (lum[p] - low) / span));
      // Smooth contrast boost without hard clipping light grey digits on thermal paper
      const crisp = Math.round(Math.pow(stretched, 1.08) * 255);
      data[i] = crisp;
      data[i + 1] = crisp;
      data[i + 2] = crisp;
      data[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    /* keep scaled canvas if imageData read fails */
  }
  return canvas;
}

function buildThresholdOcrCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = sourceCanvas.width;
  canvas.height = sourceCanvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas;
  ctx.drawImage(sourceCanvas, 0, 0);
  try {
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = image.data;
    const histogram = new Uint32Array(256);
    const gray = new Uint8Array(data.length / 4);
    for (let p = 0, i = 0; i < data.length; p++, i += 4) {
      const value = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      gray[p] = value;
      histogram[value]++;
    }
    // Otsu thresholding gives thermal receipts a clean second pass without
    // replacing the grayscale pass that protects faint ink and stamps.
    const total = gray.length;
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * histogram[i];
    let backgroundWeight = 0;
    let backgroundSum = 0;
    let bestVariance = -1;
    let threshold = 160;
    for (let i = 0; i < 256; i++) {
      backgroundWeight += histogram[i];
      if (!backgroundWeight) continue;
      const foregroundWeight = total - backgroundWeight;
      if (!foregroundWeight) break;
      backgroundSum += i * histogram[i];
      const meanBackground = backgroundSum / backgroundWeight;
      const meanForeground = (sum - backgroundSum) / foregroundWeight;
      const variance = backgroundWeight * foregroundWeight * (meanBackground - meanForeground) ** 2;
      if (variance > bestVariance) { bestVariance = variance; threshold = i; }
    }
    for (let p = 0, i = 0; i < data.length; p++, i += 4) {
      const value = gray[p] < threshold ? 0 : 255;
      data[i] = value; data[i + 1] = value; data[i + 2] = value; data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  } catch {
    return sourceCanvas;
  }
  return canvas;
}

interface OcrWordLike { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } }

/** Groups OCR words into printed rows by vertical position, left to right. */
function rebuildRowsFromWords(blocks: unknown): string[] {
  const words: OcrWordLike[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const n = node as Record<string, unknown>;
    if (Array.isArray(n.words)) {
      for (const w of n.words as OcrWordLike[]) if (w?.text?.trim() && w.bbox) words.push(w);
      return;
    }
    for (const key of ['paragraphs', 'lines']) if (Array.isArray(n[key])) (n[key] as unknown[]).forEach(walk);
  };
  if (Array.isArray(blocks)) blocks.forEach(walk);
  if (!words.length) return [];

  const heights = words.map((w) => w.bbox.y1 - w.bbox.y0).sort((a, b) => a - b);
  const medianH = Math.max(4, heights[Math.floor(heights.length / 2)]);
  const sorted = [...words].sort((a, b) => (a.bbox.y0 + a.bbox.y1) - (b.bbox.y0 + b.bbox.y1));
  const rows: Array<{ cy: number; words: OcrWordLike[] }> = [];
  for (const w of sorted) {
    const cy = (w.bbox.y0 + w.bbox.y1) / 2;
    const row = rows[rows.length - 1];
    if (row && Math.abs(row.cy - cy) <= medianH * 0.55) {
      row.words.push(w);
      row.cy = (row.cy * (row.words.length - 1) + cy) / row.words.length;
    } else {
      rows.push({ cy, words: [w] });
    }
  }
  return rows.map((r) => r.words.sort((a, b) => a.bbox.x0 - b.bbox.x0).map((w) => w.text.trim()).join(' '));
}

async function runOfflineBillOcr(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (status: string, progress?: number) => void,
): Promise<string[]> {
  onProgress?.('Enhancing bill image clarity…', 0.05);
  const enhanced = buildEnhancedOcrCanvas(sourceCanvas);
  const thresholded = buildThresholdOcrCanvas(enhanced);
  onProgress?.('Loading offline OCR engine…', 0.12);

  const tesseract = await import('tesseract.js');
  const worker = await tesseract.createWorker('eng', tesseract.OEM.LSTM_ONLY, {
    workerPath: '/tesseract/worker.min.js',
    corePath: '/tesseract/core/tesseract-core-simd-lstm.wasm.js',
    langPath: '/tesseract/lang',
    workerBlobURL: false,
    gzip: true,
    logger: (msg) => {
      if (!msg?.status) return;
      if (msg.status === 'recognizing text') {
        const pct = Math.round((msg.progress || 0) * 100);
        onProgress?.(`Reading bill text offline (${pct}%)…`, msg.progress || 0);
      } else {
        onProgress?.(`${msg.status}…`, msg.progress || 0);
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: tesseract.PSM.AUTO,
      preserve_interword_spaces: '1',
      user_defined_dpi: '300',
    });
    const candidates: Array<{ text: string; score: number }> = [];
    const variants = [enhanced, thresholded];
    for (let index = 0; index < variants.length; index++) {
      const image = variants[index];
      // Pass 2 reads the page as one block so each bill row stays on one line
      // (sparse-text mode scattered qty / name / amount onto separate lines).
      await worker.setParameters({ tessedit_pageseg_mode: index === 0 ? tesseract.PSM.AUTO : tesseract.PSM.SINGLE_BLOCK });
      const result = await worker.recognize(image, { rotateAuto: true }, { text: true, blocks: true });
      // Rebuild rows from word positions: Tesseract reads table columns as
      // separate blocks, which split "name qty" from "rate value".
      const rowLines = rebuildRowsFromWords(result?.data?.blocks);
      const sourceLines = rowLines.length >= 3 ? rowLines : String(result?.data?.text || '').split(/\r?\n/);
      const text = sourceLines.map(cleanBillLine).filter(Boolean).join('\n');
      const lines = text.split('\n');
      const markers = (text.match(/\b(?:qty|quantity|rate|amount|total|invoice|bill|gst|date)\b/gi) || []).length;
      const digits = (text.match(/\d/g) || []).length;
      const confidence = Number(result?.data?.confidence || 0);
      // Prefer the pass that yields more clean item rows whose sum matches the total.
      const parsed = parsePurchaseTextHeuristic(lines, 'bill');
      // Only a match against the PRINTED total/count earns the bonus.
      const totalMatches = verifyAgainstPrinted(parsed.items, parsed.printed).status === 'pass';
      const score = confidence + Math.min(lines.length, 45) * 0.45 + Math.min(markers, 8) * 1.5 + Math.min(digits, 80) * 0.08
        + Math.min(parsed.items.length, 40) * 2.5 + (totalMatches ? 25 : 0);
      candidates.push({ text, score });
      onProgress?.(`Checking OCR pass ${index + 1} of 2…`, 0.45 + index * 0.2);
    }
    return candidates.sort((a, b) => b.score - a.score)[0]?.text.split('\n').filter(Boolean) || [];
  } finally {
    await worker.terminate().catch(() => undefined);
  }
}

async function loadImageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not load image file.'));
      el.src = bitmapUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.drawImage(img, 0, 0);
    return canvas;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

async function compressCanvasToJpeg(canvas: HTMLCanvasElement, maxWidth = 1400, quality = 0.92, minW = 1150): Promise<string> {
  const scale = canvas.width > maxWidth
    ? maxWidth / canvas.width
    : canvas.width < minW
      ? Math.min(2, minW / Math.max(1, canvas.width))
      : 1;
  const target = document.createElement('canvas');
  target.width = Math.max(1, Math.round(canvas.width * scale));
  target.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = target.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, target.width, target.height);
  return target.toDataURL('image/jpeg', quality);
}

interface AiExtractedItem {
  name: string | null;
  qty: number | null;
  unit: string | null;
  rate: number | null;
  amount: number | null;
}

interface AiExtractedPurchaseResponse {
  shop_name?: string | null;
  bill_no?: string | null;
  date?: string | null;
  items?: AiExtractedItem[];
  item_count?: number | null;
  total_qty?: number | null;
  round_off?: number | null;
  tax_added?: number | null;
  bill_total?: number | null;
  payment_mode?: PurchasePaymentMethod | null;
  provider?: string;
}

type AiExtractionResult = { data: AiExtractedPurchaseResponse | null; reason?: string; status?: number };

async function postAiExtraction(url: string, payload: unknown): Promise<AiExtractionResult> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(95000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      extracted?: boolean;
      provider?: string;
      reason?: string;
      data?: Record<string, unknown>;
    };
    if (!res.ok) {
      return {
        data: null,
        status: res.status,
        reason: json?.reason || `Vision AI service returned HTTP ${res.status}.`,
      };
    }
    if (!json?.extracted || !json.data) {
      return { data: null, status: res.status, reason: json?.reason || 'Vision AI could not read this bill.' };
    }
    return { data: { ...(json.data as AiExtractedPurchaseResponse), provider: json.provider }, status: res.status };
  } catch (error) {
    const timedOut = error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError');
    return { data: null, reason: timedOut ? 'Vision AI request timed out. Please retry.' : 'Could not reach the Vision AI server.' };
  }
}

/** The bill AI sleeps when unused and needs up to a minute to wake, so start it before a bill is chosen. */
export function wakeBillAi(): void {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  void fetch('/api/purchase-extract').catch(() => undefined);
}

async function requestAiPurchaseExtraction(payload: {
  imageDataUrl?: string;
  pdfDataUrl?: string;
  fileName: string;
}): Promise<AiExtractionResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { data: null, reason: 'You are offline. Connect to the internet to scan bills with Vision AI, or enter manually.' };
  }
  const local = await postAiExtraction('/api/purchase-extract', payload);
  if (local.data) return local;
  const remote = (process.env.NEXT_PUBLIC_PURCHASE_AI_URL || '').trim();
  if (remote && /not configured|reached|404/i.test(local.reason || '')) {
    const hosted = await postAiExtraction(remote, payload);
    if (hosted.data) return hosted;
    return hosted;
  }
  return local;
}

async function compressForVisionApi(canvas: HTMLCanvasElement): Promise<string> {
  // Keep receipts sharp enough to read small decimals while staying under the 8 MB limit.
  const isTall = canvas.height > canvas.width * 1.6;
  const maxWidth = isTall ? 1500 : 1900;
  for (const quality of [0.92, 0.85, 0.76, 0.65]) {
    // Never enlarged: our bill AI does that better itself, and misread small photos enlarged here.
    const url = await compressCanvasToJpeg(canvas, maxWidth, quality, 0);
    if (url && url.length <= 5_500_000) return url;
  }
  return compressCanvasToJpeg(canvas, 1200, 0.7, 0);
}

const MAX_PDF_BYTES = 3_000_000; // hosting limits the request body to about 4.5 MB

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(`data:application/pdf;base64,${String(reader.result).split(',')[1] || ''}`);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const SHOP_COLS = ['shopname', 'supplier', 'suppliername', 'vendor', 'vendorname', 'seller', 'store', 'from'];
const ITEM_COLS = ['name', 'product', 'productname', 'item', 'itemname', 'description', 'particulars', 'material'];
const QTY_COLS = ['qty', 'quantity', 'count', 'units'];
const UNIT_COLS = ['unit', 'uom'];
const RATE_COLS = ['rate', 'purchaseprice', 'costprice', 'cost', 'unitprice', 'price'];
const AMOUNT_COLS = ['amount', 'linetotal', 'total', 'totalamount', 'netamount'];
const DATE_COLS = ['purchasedate', 'date', 'billdate', 'invoicedate'];
const BILL_NO_COLS = ['billno', 'billnumber', 'invoiceno', 'invoicenumber', 'ref'];

function firstCol(record: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (record[k]?.trim()) return record[k].trim();
  }
  return '';
}

function mapSpreadsheetRecordsToPurchase(records: Record<string, string>[], fileName: string): ExtractedPurchaseBill {
  let shopName = '';
  let billNumber = '';
  let purchaseDate = '';
  let explicitTotal = 0;
  const items: PurchaseItem[] = [];

  records.forEach((rec, idx) => {
    const candidateShop = firstCol(rec, SHOP_COLS);
    if (!shopName && candidateShop) shopName = candidateShop;
    const candidateBill = firstCol(rec, BILL_NO_COLS);
    if (!billNumber && candidateBill) billNumber = candidateBill;
    const candidateDate = firstCol(rec, DATE_COLS);
    if (!purchaseDate && candidateDate) purchaseDate = normalizeBillDate(candidateDate);

    const name = firstCol(rec, ITEM_COLS);
    if (!name) return;
    if (/^(?:grand\s*total|net\s*amount|total\s*amount|total)$/i.test(name)) {
      const t = parseNumberValue(firstCol(rec, AMOUNT_COLS) || firstCol(rec, RATE_COLS), 0);
      if (t > 0) explicitTotal = t;
      return;
    }

    const qty = Math.max(0.001, parseNumberValue(firstCol(rec, QTY_COLS), 1));
    const unit = firstCol(rec, UNIT_COLS) || 'pcs';
    const rateInput = parseNumberValue(firstCol(rec, RATE_COLS), 0);
    const amountInput = parseNumberValue(firstCol(rec, AMOUNT_COLS), 0);
    const amount = amountInput > 0 ? amountInput : Math.round(qty * rateInput * 100) / 100;
    const rate = rateInput > 0 ? rateInput : (qty > 0 ? Math.round((amount / qty) * 100) / 100 : 0);
    items.push({ id: makeItemId(idx), name, qty, unit: normalizePackUnit(name, qty, unit), rate, amount });
  });

  return {
    shopName: shopName || fileName.replace(/\.[^.]+$/, ''),
    billNumber,
    purchaseDate: purchaseDate || todayIso(),
    totalAmount: explicitTotal,
    printed: explicitTotal > 0 ? { total: round2(explicitTotal), source: 'spreadsheet' } : null,
    items,
    sourceLabel: 'Spreadsheet parser',
    billFileName: fileName,
    warnings: items.length ? [] : ['No product rows matched automatically — verify columns or add items manually.'],
  };
}

function mapVisionResponseToPurchase(
  ai: AiExtractedPurchaseResponse,
  fileName: string,
  previewUrl?: string,
): ExtractedPurchaseBill {
  const items: PurchaseItem[] = (ai.items || []).map((item, idx) => {
    const unreadable = {
      ...(item.name === null ? { name: true } : {}),
      ...(item.qty === null ? { qty: true } : {}),
      ...(item.rate === null ? { rate: true } : {}),
      ...(item.amount === null ? { amount: true } : {}),
    };
    const hasUnreadable = Object.keys(unreadable).length > 0;
    const qty = item.qty ?? 0;
    const name = item.name ?? '';
    return {
      id: makeItemId(idx),
      name,
      qty,
      unit: item.unit ? normalizePackUnit(name, qty || 1, item.unit) : 'pcs',
      rate: item.rate ?? 0,
      amount: item.amount ?? 0,
      ...(hasUnreadable ? { unreadable } : {}),
    };
  });

  const printed: PrintedBillSummary | null = ai.bill_total !== null && ai.bill_total !== undefined && ai.bill_total > 0
    ? {
      total: round2(ai.bill_total),
      ...(ai.tax_added ? { taxAdded: ai.tax_added } : {}),
      ...(ai.item_count !== null && ai.item_count !== undefined ? { itemCount: ai.item_count } : {}),
      ...(ai.total_qty !== null && ai.total_qty !== undefined ? { qtyTotal: ai.total_qty } : {}),
      ...(ai.round_off !== null && ai.round_off !== undefined ? { roundOff: ai.round_off } : { roundOff: null }),
      source: 'ai',
    }
    : null;

  const check = verifyAgainstPrinted(items, printed);
  return {
    shopName: ai.shop_name ? cleanShopName(ai.shop_name) : '',
    billNumber: ai.bill_no || '',
    purchaseDate: ai.date ? normalizeBillDate(ai.date) : '',
    totalAmount: printed?.total ?? 0,
    printed,
    ...(ai.payment_mode ? { paymentMethod: ai.payment_mode } : {}),
    items,
    sourceLabel: `Vision AI (${ai.provider || 'NVIDIA NIM'})`,
    billFileName: fileName,
    ...(previewUrl ? { billPreviewUrl: previewUrl } : {}),
    warnings: extractionWarnings(ai.shop_name || '', items, ai.date || '', check.reasons),
  };
}

function extractionWarnings(shopName: string, items: PurchaseItem[], date: string, fallback: string[] = [], rawText = ''): string[] {
  const warnings = [...fallback];
  if (!shopName) warnings.push('Supplier name was not detected. Check it against the bill.');
  const hasBillDateText = /\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}\b/i.test(rawText);
  if (!date || (date === todayIso() && !hasBillDateText)) warnings.push('Bill date was not clearly detected. Confirm the purchase date.');
  if (!items.length) warnings.push('No product rows were detected. Add the items manually before saving.');
  return Array.from(new Set(warnings));
}

async function extractPdfLinesAndFallbackCanvas(file: File): Promise<{
  lines: string[];
  fallbackCanvases: Array<{ pageNum: number; canvas: HTMLCanvasElement }>;
  fallbackImageUrl: string;
  pageCount: number;
}> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const buffer = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data: buffer }).promise;
  const lines: string[] = [];
  const fallbackCanvases: Array<{ pageNum: number; canvas: HTMLCanvasElement }> = [];

  for (let pageNum = 1; pageNum <= Math.min(pdf.numPages, 6); pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const runs: Array<{ str: string; x: number; y: number }> = [];
    const firstLineIndex = lines.length;

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const transform = item.transform as number[];
      runs.push({ str: item.str.trim(), x: transform[4] || 0, y: transform[5] || 0 });
    }
    runs.sort((a, b) => (Math.abs(b.y - a.y) > 3.5 ? b.y - a.y : a.x - b.x));

    const groups: Array<Array<{ str: string; x: number; y: number }>> = [];
    for (const run of runs) {
      const current = groups[groups.length - 1];
      if (!current || Math.abs(current[0].y - run.y) > 3.5) groups.push([run]);
      else current.push(run);
    }
    for (const g of groups) {
      g.sort((a, b) => a.x - b.x);
      const lineText = g.map((r) => r.str).join(' ').replace(/\s+/g, ' ').trim();
      if (lineText) lines.push(lineText);
    }
    // Scanned PDFs can mix selectable text and image-only pages. Render every
    // page that lacks usable text instead of silently OCRing only page one.
    if (lines.length - firstLineIndex < 4 && typeof document !== 'undefined') {
      const viewport = page.getViewport({ scale: 2.25 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise;
        fallbackCanvases.push({ pageNum, canvas });
      }
    }
  }

  let fallbackImageUrl = '';
  if (fallbackCanvases.length) fallbackImageUrl = await compressCanvasToJpeg(fallbackCanvases[0].canvas, 1800, 0.88);

  return { lines, fallbackCanvases, fallbackImageUrl, pageCount: pdf.numPages };
}

export async function extractPurchaseFromFile(
  file: File,
  onProgress?: (status: string, progress?: number) => void,
): Promise<ExtractedPurchaseBill> {
  const lower = file.name.toLowerCase();

  // 1. Excel / CSV
  if (lower.endsWith('.xlsx') || file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
    onProgress?.('Reading Excel purchase bill…', 0.4);
    const sheets = await readXlsxFile(file);
    for (const sheet of sheets) {
      const rows = sheet.data.map((r) => r.map(formatCellValue));
      const headerIdx = rows.findIndex((r) => r.map(normalizeHeader).some((h) => ITEM_COLS.includes(h)));
      if (headerIdx < 0) continue;
      const preHeaderShop = rows.slice(0, headerIdx).flat().find((cell) => cell.length > 2 && !SKIP_SHOP_LINE.test(cell)) || '';
      const headers = rows[headerIdx].map(normalizeHeader);
      const records: Record<string, string>[] = [];
      for (let i = headerIdx + 1; i < rows.length; i++) {
        const rec: Record<string, string> = {};
        headers.forEach((h, idx) => { if (h) rec[h] = rows[i][idx] || ''; });
        if (Object.values(rec).some(Boolean)) records.push(rec);
      }
      const mapped = mapSpreadsheetRecordsToPurchase(records, file.name);
      if (preHeaderShop && mapped.shopName === file.name.replace(/\.[^.]+$/, '')) mapped.shopName = preHeaderShop;
      return mapped;
    }
    throw new Error('Could not find product columns (Product/Item, Qty, Amount) in this Excel file.');
  }

  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || file.type === 'text/csv') {
    onProgress?.('Reading CSV purchase bill…', 0.4);
    const records = parseCsvRecords(await file.text());
    return mapSpreadsheetRecordsToPurchase(records, file.name);
  }

  // 2. Photo bill → send directly to Vision AI (no Tesseract OCR, no silent fallback).
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(lower)) {
    const sourceCanvas = await loadImageToCanvas(file);
    onProgress?.('Preparing bill image…', 0.15);
    const billCanvas = cropToBillPaper(sourceCanvas);
    const previewUrl = await compressCanvasToJpeg(billCanvas, 1800, 0.88);
    const aiImageUrl = await compressForVisionApi(billCanvas);

    onProgress?.('Reading bill with Vision AI…', 0.45);
    const aiResult = await requestAiPurchaseExtraction({
      imageDataUrl: aiImageUrl,
      fileName: file.name,
    });
    if (!aiResult.data) {
      const err = new Error(aiResult.reason || 'Vision AI failed to read this bill image.') as Error & { previewUrl?: string };
      err.previewUrl = previewUrl;
      throw err;
    }
    return mapVisionResponseToPurchase(aiResult.data, file.name, previewUrl);
  }

  // 3. PDF bill: scanned pages go directly to Vision AI; selectable-text PDFs use structured PDF text.
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    onProgress?.('Reading PDF bill…', 0.2);
    const { lines, fallbackCanvases, fallbackImageUrl, pageCount } = await extractPdfLinesAndFallbackCanvas(file);

    if (fallbackCanvases.length && fallbackImageUrl) {
      onProgress?.('Reading scanned PDF page with Vision AI…', 0.5);
      const aiImageUrl = await compressForVisionApi(fallbackCanvases[0].canvas);
      const aiResult = await requestAiPurchaseExtraction({
        imageDataUrl: aiImageUrl,
        fileName: file.name,
      });
      if (!aiResult.data) {
        const err = new Error(aiResult.reason || 'Vision AI failed to read this scanned PDF.') as Error & { previewUrl?: string };
        err.previewUrl = fallbackImageUrl;
        throw err;
      }
      const mapped = mapVisionResponseToPurchase(aiResult.data, file.name, fallbackImageUrl);
      if (pageCount > 1) {
        mapped.warnings.push(`This PDF has ${pageCount} pages; only the first scanned page was sent to Vision AI.`);
      }
      return mapped;
    }

    const heuristic = parsePurchaseTextHeuristic(lines, file.name);
    const offlineItems = reconcilePurchaseItems(heuristic.items, heuristic.printed?.total ?? 0).items;
    const check = verifyAgainstPrinted(offlineItems, heuristic.printed);

    // The quick text parser is enough when the bill adds up; otherwise ask the bill AI.
    if (check.status !== 'pass' && file.size <= MAX_PDF_BYTES) {
      onProgress?.('Checking the PDF with Bill AI…', 0.6);
      const aiResult = await requestAiPurchaseExtraction({ pdfDataUrl: await fileToDataUrl(file), fileName: file.name });
      if (aiResult.data?.items?.length) {
        const mapped = mapVisionResponseToPurchase(aiResult.data, file.name);
        mapped.extractedText = lines.join('\n');
        return mapped;
      }
    }

    return {
      shopName: heuristic.shopName,
      billNumber: heuristic.billNumber,
      purchaseDate: heuristic.purchaseDate,
      totalAmount: heuristic.printed?.total ?? 0,
      printed: heuristic.printed,
      ...(heuristic.paymentMethod ? { paymentMethod: heuristic.paymentMethod } : {}),
      items: offlineItems,
      sourceLabel: 'PDF Text Parser',
      billFileName: file.name,
      extractedText: lines.join('\n'),
      warnings: extractionWarnings(heuristic.shopName, offlineItems, heuristic.purchaseDate, check.reasons, lines.join('\n')),
    };
  }

  throw new Error('Upload a supplier bill Photo (JPG/PNG), PDF, Excel (.xlsx), or CSV file.');
}

function escapeCsvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildPurchasesCsv(purchases: PurchaseRecord[]): string {
  const header = ['Purchase Date', 'Shop / Supplier', 'Bill No', 'Method', 'Payment Mode', 'Total Amount (INR)', 'Products Purchased', 'Added to Stock', 'Notes'];
  const rows = purchases.map((p) => [
    p.purchaseDate,
    p.shopName,
    p.billNumber || '',
    p.entryMethod === 'upload' ? 'Bill Upload' : 'Manual',
    p.paymentMethod,
    p.totalAmount.toFixed(2),
    p.items.map((it) => `${it.name} (${it.qty} ${it.unit} x ${it.rate} = ${it.amount})`).join('; '),
    p.addedToStock ? 'Yes' : 'No',
    p.notes || '',
  ].map(escapeCsvCell).join(','));
  return [header.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}
