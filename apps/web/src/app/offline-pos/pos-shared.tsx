import type { OutreachSettings } from '@/lib/whatsapp-customers';
import type { WhatsAppAuto } from '@/lib/whatsapp-automation';
import * as React from 'react';
import {
  Package, ShoppingBag, ShoppingCart, Building2, Laptop, Shirt, Coffee, Tag, Layers, Smartphone,
} from 'lucide-react';
import { resolveTenantAppConfig, type TenantAppConfig } from '@/lib/tenant-config';
import type { CalendarEventKind } from '@/components/pos/business-calendar';
import type { BillSeries } from '@/lib/bill-series';
import type { InventoryItem } from '@/lib/inventory';
import type { GstRegistrationType } from '@/lib/print-documents';
import { streamOfOrderType, type Instalment, type PaymentReceipt, type WorkStream } from '@/lib/software-business';
import type { RecipePart } from '@/lib/profit';
import type { ChoiceGroup, ItemOption, PaymentPart } from './restaurant-tools';

/** Types, constants and helpers shared by the offline POS hook, screens and popups. */
export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  isArchived?: boolean;
  tracksStock?: boolean;
  emoji: string;
  color: string;
  hsn?: string;
  stockUnit?: string;
  purchaseDate?: string;
  purchasePrice?: number;
  weight?: string;
  extra?: string;
  purchaseBill?: { name: string; type: string; dataUrl: string };
  stockMovements?: Array<{ id: string; date: string; direction: 'IN' | 'OUT'; quantity: number; reason: string }>;
  /** Choose-one options that set the price, e.g. 500g / 1kg or Half / Full. */
  variants?: ItemOption[];
  /** What the choose-one options are, e.g. Weight, Flavour, Colour. */
  variantLabel?: string;
  /** https link to a product photo (shown when online; icon otherwise). */
  imageUrl?: string;
  /** Optional extras that add to the price, e.g. Cheese +20. */
  addons?: ItemOption[];
  /** Stock used to make or sell one unit. */
  recipe?: RecipePart[];
  /** Extra pick-one groups added to the price, e.g. Flavour (priced by weight) and Colour. */
  choices?: ChoiceGroup[];
}

export interface LineItem {
  productId: string;
  /** Set for lines with a variant / add-ons / note, so they don't merge with plain lines. */
  lineId?: string;
  name: string;
  quantity: number;
  price: number;
  hsn?: string;
  unit?: string;
  variant?: string;
  variantName?: string;
  weight?: string;
  addons?: ItemOption[];
  /** Kitchen note, printed on the KOT. */
  note?: string;
  /** Cost of one unit when the bill was made. */
  cost?: number;
  /** Quantity already sent to the kitchen (running tables print only the new items). */
  kotQty?: number;
  /** Subscription / maintenance agreement this line bills one period of. */
  contractId?: string;
}

export interface Sale {
  id: string;
  number: string;
  date: string;
  orderDate?: string;
  deliveryDate?: string;
  deliveryAddress?: string;
  customer: string;
  phone: string;
  items: LineItem[];
  subtotal: number;
  discount: number;
  taxRate: number;
  gst: number;
  deliveryCharge?: number;
  convenienceFee?: number;
  total: number;
  paid: number;
  /** Calendar date when the latest payment was collected. */
  paymentDate?: string;
  advanceAmount?: number;
  balanceDue?: number;
  method: string;
  note: string;
  pickup: string;
  orderType?: string;
  tableNumber?: string;
  placeOfSupply?: string;
  isInterstate?: boolean;
  /** Prices on this bill included GST. */
  taxInclusive?: boolean;
  customerGstin?: string;
  customerAddress?: string;
  customisationDescription?: string;
  customisationCharge?: number;
  customisationImage?: string;
  sync: 'pending' | 'synced';
  syncedAt?: string;
  filePath?: string;
  websiteOrderId?: string;
  /** Split payment parts, e.g. Cash ₹200 + UPI ₹150. */
  payments?: PaymentPart[];
  /** Every payment received on this bill (read it with receiptsOf: older bills have none). */
  receipts?: PaymentReceipt[];
  /** Agreed instalments for a client who pays in parts. */
  instalments?: Instalment[];
  /** Software companies: the kind of work this invoice is for. */
  workStream?: WorkStream;
  /** Cancelled bills stay in history for audit but are excluded from sales totals. */
  status?: 'void';
  voidReason?: string;
  voidedAt?: string;
  /** Deleted by the user: hidden from order lists; kept (as cancelled) for the audit trail and the bill number. */
  deletedAt?: string;
}

export interface HeldOrder {
  id: string;
  /** Counter number, 1, 2, 3… Never shared by two bills on hold. Older saved bills get one when they load. */
  no?: number;
  label: string;
  createdAt: string;
  orderType: string;
  tableNumber?: string;
  customer: string;
  phone: string;
  note: string;
  deliveryDate?: string;
  deliveryAddress?: string;
  customisationDescription?: string;
  customisationCharge?: number;
  customisationImage?: string;
  advanceAmount?: number | '';
  items: LineItem[];
  discount: number;
  discountMode?: 'flat' | 'percent';
  websiteOrderId?: string;
}

/** Every held bill gets its own number and the list is in number order. Numbers already given out do not change. */
export function numberHeldOrders(list: HeldOrder[]): HeldOrder[] {
  const byAge = [...list].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const taken = new Set<number>();
  const keeps = new Set(byAge.filter(order => {
    if (!order.no || taken.has(order.no)) return false;
    taken.add(order.no);
    return true;
  }));
  let last = Math.max(0, ...Array.from(taken));
  return byAge.map(order => {
    if (keeps.has(order)) return order;
    last += 1;
    return { ...order, no: last, label: order.label.replace(/#\d+$/, `#${last}`) };
  }).sort((a, b) => a.no! - b.no!);
}

export interface SalaryPayment {
  id: string;
  employeeName: string;
  staffId?: string;
  /** Empty = salary. An advance is also cut from the month it is given for. */
  kind?: 'salary' | 'advance';
  role?: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  note?: string;
  /** Month the salary is for (YYYY-MM); it is often paid in the next month. */
  salaryMonth?: string;
  /** Work the salary was for. Empty = shared / office. */
  workStream?: WorkStream;
  /** Client invoice (project) the salary was for. */
  saleId?: string;
  createdAt: string;
  deletedAt?: string;
}

export interface PendingWebsiteUpdate {
  id: string;
  orderId: string;
  orderStatus?: 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  paymentStatus?: 'PENDING' | 'PAID';
  generateInvoice?: boolean;
  deleteOrder?: boolean;
  /** Shop bill number to use for the cloud invoice (one series for shop + website). */
  invoiceNumber?: string;
  createdAt: string;
}

export interface PosReminder {
  id: string;
  title: string;
  startsAt: string;
  note?: string;
  /** Calendar: type of entry and whether it is pinned as an important date */
  kind?: CalendarEventKind;
  important?: boolean;
  allDay?: boolean;
}

export interface Shop {
  name: string;
  phone: string;
  address: string;
  gstin: string;
  businessType: string;
  state?: string;
  city?: string;
  postalCode?: string;
  logo?: string;
  email?: string;
  upiId?: string;
  bankDetails?: string;
  terms?: string;
  footerNote?: string;
  fssai?: string;
  gstRegistration?: GstRegistrationType;
  /** Item prices already include GST (MRP-style); GST is taken out of the price instead of added on top. */
  taxInclusive?: boolean;
  /** Hide CGST/SGST breakup on printed bills and show "(Inclusive of GST)" under the total. */
  hideGstBreakup?: boolean;
  brandColor?: string;
  secondaryColor?: string;
  /** Authorised signatory signature (data:image PNG), printed on A4 invoices */
  signatureImage?: string;
  appAccentColor?: string;
  appSurfaceColor?: string;
  appSidebarColor?: string;
  /** Scrollbar look: theme colour (default), grey, or hidden. */
  appScrollbar?: 'theme' | 'grey' | 'hidden';
  /** Number of tables on the floor (restaurant mode). */
  tableCount?: number;
  /** Storage choice: 'local' keeps everything on this device only; 'cloud' mirrors compressed data to Setting Cloud. */
  cloudStorage?: 'local' | 'cloud';
  /** 'auto': compressed copy syncs automatically whenever online. 'manual': device only until "Sync now". */
  cloudSync?: 'auto' | 'manual';
  /** Ask for the customer's name and mobile on every bill. Off: a counter bill can be saved without them. */
  requireCustomer?: boolean;
  /** Bill number format; restarts at 1 every 1 April. Default INV/{FY}/{N}. */
  billSeries?: BillSeries;
  /** Automatic WhatsApp bills and reminders. */
  whatsappAuto?: WhatsAppAuto;
  /** Offers, reviews, enquiries and who agreed to get them. */
  whatsappCustomers?: OutreachSettings;
  [key: string]: unknown;
}


export const STORAGE_CONSENT_KEY = 'olaibooks:storage-consent';
export const LEGACY_STORAGE_CONSENT_KEY = 'ollaibooks:storage-consent';

/** True when this app can write backup/invoice files to the device's folders. */
/**
 * Older versions added supplier-bill lines to Products (category "Purchases").
 * Those are raw materials/parts/tools, so move them into Inventory once.
 */
export function moveLegacyPurchaseProducts(products: Product[], inventory: InventoryItem[]) {
  const isLegacy = (p: Product) => p.category === 'Purchases' && p.emoji === 'icon:bag';
  const legacy = products.filter(isLegacy);
  if (!legacy.length) return { products, inventory, count: 0 };
  const now = new Date().toISOString();
  const next = [...inventory];
  for (const p of legacy) {
    const movements = (p.stockMovements || []).map(m => ({ ...m }));
    const idx = next.findIndex(item => item.name.trim().toLowerCase() === p.name.trim().toLowerCase());
    if (idx >= 0) {
      next[idx] = { ...next[idx], stock: next[idx].stock + (Number(p.stock) || 0), movements: [...next[idx].movements, ...movements], updatedAt: now };
    } else {
      next.push({
        id: p.id,
        name: p.name,
        kind: 'material',
        unit: p.stockUnit || 'pcs',
        stock: Number(p.stock) || 0,
        lastRate: Number(p.purchasePrice) || 0,
        ...(p.purchaseDate ? { lastPurchaseDate: p.purchaseDate } : {}),
        movements,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  return { products: products.filter(p => !isLegacy(p)), inventory: next, count: legacy.length };
}

export function canWriteDeviceFiles() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.electronAPI?.isElectron) || Boolean(window.Capacitor?.Plugins?.Filesystem);
}

export function safeHex(val: string | undefined, fallback: string) {
  return val && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : fallback;
}

export function mixHex(hex: string, target: string, weight: number) {
  const a = safeHex(hex, '#0066ff').slice(1);
  const b = safeHex(target, '#ffffff').slice(1);
  const mix = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - weight) + parseInt(b.slice(i, i + 2), 16) * weight);
  return `#${[mix(0), mix(2), mix(4)].map(n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('')}`;
}

// App theme: two contrasting colours chosen in Settings.
// Main colour = buttons, active tabs, highlights. Contrast colour = sidebar.
export const BRAND_ACCENT = '#0066ff';
export const BRAND_SURFACE = '#f1f5f9';
export const BRAND_SIDEBAR = '#ffffff';

export const APP_THEME_PRESETS: Array<{ name: string; accent: string; sidebar: string }> = [
  { name: 'Classic Blue', accent: '#0066ff', sidebar: '#ffffff' },
  { name: 'Midnight', accent: '#3b82f6', sidebar: '#0f172a' },
  { name: 'Chocolate', accent: '#b45309', sidebar: '#3b2417' },
  { name: 'Emerald', accent: '#059669', sidebar: '#052e2b' },
  { name: 'Royal', accent: '#7c3aed', sidebar: '#1e1b4b' },
  { name: 'Ruby', accent: '#e11d48', sidebar: '#fff1f2' },
];

/** Relative luminance (0 dark → 1 light) of a hex colour. */
export function luminance(hex: string): number {
  const h = safeHex(hex, '#ffffff').slice(1);
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The colour, darkened or lightened only as far as needed to read easily on every given background (WCAG 4.5:1). */
export function readableOn(color: string, ...backgrounds: string[]): string {
  const ratio = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const target = luminance(backgrounds[0]) < 0.18 ? '#ffffff' : '#000000';
  for (let step = 0; step < 20; step += 1) {
    const next = mixHex(color, target, step / 20);
    if (backgrounds.every(background => ratio(next, background) >= 4.6)) return next;
  }
  return target;
}

export function buildAppThemeVars(theme?: { accent?: string; sidebar?: string }): React.CSSProperties {
  const accent = safeHex(theme?.accent || '', BRAND_ACCENT);
  const sidebar = safeHex(theme?.sidebar || '', BRAND_SIDEBAR);
  // White text reads better than black below this lightness.
  const darkSidebar = luminance(sidebar) < 0.18;
  // White text on the accent, and accent text on white, must both be easy to read.
  const accentInk = readableOn(accent, '#ffffff');
  // Page background is a soft tint of the theme so sidebar and page match:
  // a light sidebar colour tints the page; with a dark sidebar the accent does.
  const isDefaultSidebar = sidebar.toLowerCase() === BRAND_SIDEBAR;
  const tintSource = darkSidebar || isDefaultSidebar ? accentInk : sidebar;
  const page = isDefaultSidebar ? '#f5f6f8' : mixHex(tintSource, '#ffffff', darkSidebar ? 0.94 : 0.62);
  // Text is a deep shade of the accent instead of plain slate, so the whole
  // page reads as one palette while staying high-contrast on white.
  const ink = mixHex(accentInk, '#0b1220', 0.82);
  const muted = mixHex(accentInk, '#475569', 0.80);
  const soft = mixHex(accentInk, '#ffffff', 0.90);
  const sidebarHover = darkSidebar ? mixHex(sidebar, '#ffffff', 0.10) : mixHex(sidebar, '#ffffff', 0.55);
  const sidebarCard = darkSidebar ? mixHex(sidebar, '#ffffff', 0.08) : mixHex(sidebar, '#ffffff', 0.7);
  const onSidebar = (color: string) => readableOn(color, sidebar, sidebarHover, sidebarCard);
  return {
    '--brand-blue': accentInk,
    '--brand-blue-hover': readableOn(mixHex(accentInk, '#000000', 0.18), soft),
    '--brand-blue-soft': soft,
    '--brand-blue-border': mixHex(accentInk, '#ffffff', 0.70),
    '--silver': page,
    '--silver-soft': mixHex(page, '#ffffff', 0.55),
    '--line': mixHex(page, '#64748b', 0.18),
    '--line-soft': mixHex(page, '#94a3b8', 0.15),
    '--ink': ink,
    '--muted': readableOn(muted, '#ffffff', page, soft),
    '--sidebar-bg': sidebar,
    '--sidebar-ink': onSidebar(darkSidebar ? '#f8fafc' : mixHex(sidebar, '#0b1220', 0.9)),
    '--sidebar-muted': onSidebar(darkSidebar ? mixHex(sidebar, '#ffffff', 0.78) : mixHex(sidebar, '#1e293b', 0.78)),
    '--sidebar-faint': onSidebar(darkSidebar ? mixHex(sidebar, '#ffffff', 0.6) : mixHex(sidebar, '#475569', 0.7)),
    '--sidebar-hover': sidebarHover,
    '--sidebar-card': sidebarCard,
    '--sidebar-line': darkSidebar ? mixHex(sidebar, '#ffffff', 0.16) : mixHex(sidebar, '#0f172a', 0.12),
    // Active item: solid main colour with white text — clearly visible on any sidebar.
    '--sidebar-active-bg': accentInk,
    '--sidebar-active-ink': '#ffffff',
  } as React.CSSProperties;
}

/** Short, readable order number: "WEB-3750dd6e-e366-…" → "WEB-3750DD6E" (full number in the tooltip). */
export function shortOrderNumber(value: string): string {
  const n = String(value || '');
  const uuid = /^([A-Za-z]+-)?([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.exec(n);
  if (uuid) return `${uuid[1] || ''}${uuid[2].toUpperCase()}`;
  return n.length > 22 ? `${n.slice(0, 20)}…` : n;
}

/** Badge colour for a website order status. */
export function webStatusClass(status: string): string {
  if (status === 'DELIVERED') return 'pos-status-chip done';
  if (status === 'CANCELLED' || status === 'RETURNED') return 'pos-status-chip bad';
  if (status === 'PENDING') return 'pos-status-chip wait';
  return 'pos-status-chip info';
}

export const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/;

/** Keeps only non-negative integer digits (strips letters, symbols, signs, and decimals). */
export function sanitizeIntDigits(raw: string): string {
  const beforeDecimal = String(raw || '').split('.')[0] || '';
  const digits = beforeDecimal.replace(/\D/g, '');
  if (!digits) return '';
  return String(parseInt(digits, 10));
}

export function blockNonIntKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key.length === 1 && !/^\d$/.test(event.key)) {
    event.preventDefault();
  }
}

/** Name and state of the last customer billed with this mobile number. */
export function findCustomerByPhone(sales: Sale[], phone: string): { name: string; state: string } | undefined {
  const digits = phone.replace(/\D/g, '').slice(-10);
  if (digits.length < 10) return undefined;
  for (const sale of sales) {
    if (!sale.phone || !String(sale.phone).replace(/\D/g, '').endsWith(digits)) continue;
    const name = customerLabel(sale.customer).trim();
    if (name && !/^walk-?in/i.test(name)) return { name, state: sale.placeOfSupply || '' };
  }
  return undefined;
}

export function customerLabel(value: unknown): string {
  if (typeof value === 'string') return value || 'Walk-in customer';
  if (value && typeof value === 'object' && 'name' in value) {
    return String((value as { name?: unknown }).name || 'Walk-in customer');
  }
  return 'Walk-in customer';
}

/** Resize and compress an uploaded image into a compact data URL, safe for offline storage and printing. */
export async function compressImageFile(
  file: File,
  options: { maxPx: number; mimeType: 'image/png' | 'image/jpeg'; quality?: number; maxMb: number; label: string },
): Promise<string> {
  if (!/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) {
    throw new Error('Please choose a PNG, JPG, WebP or SVG image.');
  }
  if (file.size > options.maxMb * 1024 * 1024) {
    throw new Error(`${options.label} must be ${options.maxMb} MB or smaller.`);
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read the ${options.label.toLowerCase()} file.`));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('That image could not be opened.'));
    el.src = dataUrl;
  });
  const max = options.maxPx;
  const scale = Math.min(1, max / Math.max(img.naturalWidth || max, img.naturalHeight || max));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((img.naturalWidth || max) * scale));
  canvas.height = Math.max(1, Math.round((img.naturalHeight || max) * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(options.mimeType, options.quality);
}

export async function resizeLogo(file: File): Promise<string> {
  return compressImageFile(file, { maxPx: 320, mimeType: 'image/png', maxMb: 4, label: 'Logo' });
}

export async function resizeSignature(file: File): Promise<string> {
  return compressImageFile(file, { maxPx: 420, mimeType: 'image/png', maxMb: 4, label: 'Signature' });
}

export async function resizeCustomisationImage(file: File): Promise<string> {
  return compressImageFile(file, {
    maxPx: 480,
    mimeType: 'image/jpeg',
    quality: 0.78,
    maxMb: 6,
    label: 'Customisation image',
  });
}

export interface WorkspaceItem {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  appConfig?: TenantAppConfig | null;
}

export const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const csvCell = (value: unknown) => {
  let text = String(value ?? '');
  if (/^[\s]*[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

export const dateLabel = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

export const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto
  ? crypto.randomUUID()
  : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/** Accounts set up earlier saved a shorter list of invoice types: add any kind of work it lacks. */
function withAllWorkTypes(saved: string[] | undefined, defaults: string[]) {
  const own = saved?.length ? saved : defaults;
  const covered = new Set(own.map(streamOfOrderType));
  return [...own, ...defaults.filter(type => !covered.has(streamOfOrderType(type)))];
}

export function getIndustryProfile(businessType: string, adminConfig?: TenantAppConfig | null) {
  const { config, preset, hasAdminOverride } = resolveTenantAppConfig(adminConfig, businessType);
  return {
    ...preset,
    key: preset.id,
    title: hasAdminOverride ? (config.categoryLabel || preset.title) : (businessType.trim() || preset.title),
    catalogTitle: config.labels?.catalogTitle || preset.catalogTitle,
    dateLabel: config.labels?.dateLabel || preset.dateLabel,
    notesLabel: config.labels?.notesLabel || preset.notesLabel,
    notesPlaceholder: config.labels?.notesPlaceholder || preset.notesPlaceholder,
    orderTypes: preset.id === 'software'
      ? withAllWorkTypes(config.labels?.orderTypes, preset.orderTypes)
      : config.labels?.orderTypes?.length ? config.labels.orderTypes : preset.orderTypes,
    features: config.features,
    extraCategories: config.labels?.extraCategories || [],
    hiddenCategories: config.labels?.hiddenCategories || [],
    hasAdminOverride,
  };
}

// Category Icon Helper for Multi-Tenant Businesses
export function getCategoryIcon(cat: string) {
  const c = (cat || '').toLowerCase();
  if (c === 'all items') return <Layers size={13} className="text-[var(--brand-blue)]" />;
  if (c.includes('electron') || c.includes('tech') || c.includes('hardware') || c.includes('mobile')) return <Laptop size={13} className="text-sky-600" />;
  if (c.includes('apparel') || c.includes('cloth') || c.includes('fashion') || c.includes('shirt')) return <Shirt size={13} className="text-indigo-600" />;
  if (c.includes('beverage') || c.includes('coffee') || c.includes('drink') || c.includes('tea')) return <Coffee size={13} className="text-amber-600" />;
  if (c.includes('food') || c.includes('grocer') || c.includes('supermarket')) return <ShoppingCart size={13} className="text-emerald-600" />;
  if (c.includes('service') || c.includes('consult')) return <Building2 size={13} className="text-purple-600" />;
  if (c.includes('retail') || c.includes('confectionery')) return <ShoppingBag size={13} className="text-[var(--brand-blue)]" />;
  return <Tag size={13} className="text-slate-500" />;
}

export function ProductPhoto({ src, fallback }: { src: string; fallback: React.ReactNode }) {
  const [failed, setFailed] = React.useState(false);
  if (failed) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="pos-product-photo" src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

// Product Art Renderer with Multi-Tenant Lucide Icons
export function renderProductCardArt(p: Product) {
  if (p.imageUrl && /^https:\/\//i.test(p.imageUrl)) {
    return <ProductPhoto src={p.imageUrl} fallback={renderProductIcon(p)} />;
  }
  return renderProductIcon(p);
}

export function renderProductIcon(p: Product) {
  const name = (p.name || '').toLowerCase();
  const cat = (p.category || '').toLowerCase();

  if (name.includes('mouse') || name.includes('cable') || name.includes('phone') || name.includes('laptop') || name.includes('keyboard') || cat.includes('electron')) {
    return <Laptop size={32} className="text-[var(--brand-blue)]" />;
  }
  if (name.includes('shirt') || name.includes('cloth') || name.includes('pant') || name.includes('t-shirt') || cat.includes('apparel')) {
    return <Shirt size={32} className="text-indigo-600" />;
  }
  if (name.includes('coffee') || name.includes('tea') || name.includes('cider') || name.includes('juice') || cat.includes('beverage')) {
    return <Coffee size={32} className="text-amber-600" />;
  }
  if (name.includes('grocer') || name.includes('organic') || cat.includes('grocery')) {
    return <ShoppingCart size={32} className="text-emerald-600" />;
  }
  if (cat.includes('services') || name.includes('consulting')) {
    return <Building2 size={26} className="text-purple-600" />;
  }
  if (cat.includes('confectionery') || cat.includes('gourmet')) {
    return <ShoppingBag size={26} className="text-purple-600" />;
  }
  const iconKey = p.emoji || '';
  if (iconKey === 'icon:laptop' || iconKey === '💻') return <Laptop size={26} className="text-[var(--brand-blue)]" />;
  if (iconKey === 'icon:phone' || iconKey === '📱') return <Smartphone size={26} className="text-indigo-600" />;
  if (iconKey === 'icon:shirt' || iconKey === '👕') return <Shirt size={26} className="text-rose-600" />;
  if (iconKey === 'icon:bag' || iconKey === '🛒') return <ShoppingBag size={26} className="text-emerald-600" />;
  if (iconKey === 'icon:coffee' || iconKey === '☕') return <Coffee size={26} className="text-amber-600" />;
  if (iconKey === 'icon:layers' || iconKey === '💼') return <Layers size={26} className="text-purple-600" />;
  if (iconKey === 'icon:tag' || iconKey === '🏷️') return <Tag size={26} className="text-sky-600" />;
  return <Package size={26} className="text-slate-600" />;
}
