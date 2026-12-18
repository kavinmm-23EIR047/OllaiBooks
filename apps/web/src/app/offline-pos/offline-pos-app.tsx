'use client';

import * as React from 'react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { useRouter } from 'next/navigation';
import {
  Activity, Archive, ArchiveRestore, ArrowDownToLine, ArrowUpFromLine, BadgeIndianRupee, Banknote,
  Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Cloud, CloudOff, Download, Globe, LogOut,
  FileSpreadsheet, IndianRupee, Menu, Minus, Package, PauseCircle, Plus, Printer,
  Search, Settings2, ShoppingBag, ShoppingCart, Sparkles, Trash2, Wifi, WifiOff, X,
  Building2, Upload, FileText, CheckCircle2, AlertCircle, RefreshCw,
  QrCode, CreditCard, Laptop, Shirt, Coffee, Tag, Boxes, Layers, Store,
  Smartphone, User, Clock, Receipt, ShieldCheck, Pencil, Calculator,
  ExternalLink, Copy, Monitor, Share2, Database, Lock, KeyRound, Eye, Calendar, MapPin, Image as ImageIcon
} from 'lucide-react';
import { ApiClient } from '@/lib/api-client';
import { capitalizeFirst } from '@/lib/text-case';
import {
  clearPosSession,
  getPosSessionMode,
  signOutPosSession,
  canAutoUpgradeToOnline,
  upgradeOfflineSessionToOnline,
  applyServerSubscription,
  applyServerWorkspaceConfig,
  revokeWorkspaceAccess,
  checkLocalSubscription,
} from '@/lib/offline-auth';
import {
  resolveTenantAppConfig,
  type TenantAppConfig,
} from '@/lib/tenant-config';
import {
  loadOfflinePosData,
  requestPersistentStorage,
  saveOfflinePosData,
  unblockOfflinePosData,
  isOfflineVaultEncrypted,
  getOfflinePinHash,
  setOfflineCounterPin,
  verifyOfflineCounterPin,
  saveEncryptedCache,
  loadEncryptedCache,
  type OfflineStorageMode,
  type StoragePersistence,
} from '@/lib/offline-pos-storage';
import { getOfflineCache, clearOfflineCache } from '@/lib/offline-invoices';
import {
  parseCatalogImportFile,
  type CatalogImportParseResult,
  type ParsedCatalogRow,
} from '@/lib/catalog-import';
import { buildOrderBook, filterOrderBook, formatRecentMonthsRange, type OrderBookDateScope, type OrderBookTab } from '@/lib/order-book';
import { buildOrdersCsv, exportOrdersPdfReport, scopeReportTitle } from '@/lib/order-export';
import { type PurchaseRecord } from '@/lib/purchase-bill';
import { PurchasesPanel } from '@/components/pos/purchases-panel';
import { WebsiteOrderDetails } from '@/components/pos/website-order-details';
import { InventoryPanel } from '@/components/pos/inventory-panel';
import { PageTabs } from '@/components/pos/page-tabs';
import { CardTableLabels } from '@/components/pos/card-table-labels';
import { PermissionsCenter } from '@/components/pos/permissions-center';
import { requestPermission } from '@/lib/device-permissions';
import { MonitorSmartphone } from 'lucide-react';
import { BusinessCalendar, type CalendarDelivery, type CalendarEventKind } from '@/components/pos/business-calendar';
import { IntegrationsPanel } from '@/components/pos/integrations-panel';
import { WebsiteOrderImportModal } from '@/components/pos/website-order-import-modal';
import { importWebsiteOrdersFromFile, shopImportKey, type ImportedWebsiteOrder } from '@/lib/website-order-import';
import { DEFAULT_BILL_SERIES, billSequenceOf, financialYearLabel, financialYearStart, nextBillNumber, seriesFromLastBill, type BillSeries } from '@/lib/bill-series';
import { applyPurchaseToInventory, reversePurchaseFromInventory, type InventoryItem } from '@/lib/inventory';
import { AuditBillReport, type AuditBillRow } from '@/components/pos/audit-bill-report';
import { restoreJsonFromLocalArchive } from '@/lib/local-backup';
import { buildBackupOffThread, type BuiltBackup } from '@/lib/backup-builder';
import {
  printKitchenOrderTicket,
  printInvoiceDocument,
  printKotAndBill,
  printReportDocument,
  printA4ReportDocument,
  buildKotHtml,
  registerInvoiceViewer,
  websiteOrderToPrintableSale,
  buildInvoiceShareText,
  type PrintableSale,
  type InvoiceTemplateId,
  type ThermalPaperWidth,
} from '@/lib/print-documents';
import { buildInvoiceHtml, buildSampleSale, type GstRegistrationType } from '@/lib/print-documents';
import { buildAuditReportHtml } from '@/lib/audit-report';
import { INDIAN_GST_STATES, detectGstState, isInterstateGst } from '@/lib/gst-utils';
import { appendAudit, verifyAuditChain, auditSeverity, AUDIT_LABELS, type AuditEntry, type AuditAction } from '@/lib/audit-trail';
import { useToasts, ToastStack } from '@/components/ui/pos-toast';
import {
  getDesktopBridge, isAndroidApp, nativePlatformLabel,
  saveMobileDocumentFile, listMobileDocumentFiles, shareMobileDocumentOrText,
  SUPPORT, safeSegment, type DesktopPaths, type CloudDbStatus, type MobileSavedFile,
} from '@/lib/native-app';
import { formatAppVersionLabel, useCurrentAppVersion } from '@/lib/app-version';
import { downloadPlatformInstaller, fetchFreshNativeDownloads } from '@/lib/native-download-client';
import {
  ItemOptionsModal, SplitPaymentEditor, TablesBoard, DayEndReportModal, BILLING_SHORTCUTS,
  useKeyboardShortcuts, lineKeyOf, splitRemaining, describePayments, billItemName,
  playNewOrderChime, OptionRowsEditor, optionRowsFrom, optionsFromRows,
  ChoiceGroupsEditor, choiceDraftsFrom, choicesFromDrafts, choiceDraftProblems, lowestPrice, hasPriceOptions,
  formatChoiceGroup, type ChoiceDraft, type ChoiceGroup,
  type ConfiguredItem, type ItemOption, type OptionRow, type PaymentPart, type RunningTable,
} from './restaurant-tools';
import { Ban, LayoutGrid, MoreHorizontal, Palette, PenLine, Plug } from 'lucide-react';
import {
  OfflineCounterIllustration, SyncCloudIllustration, EmptyCartIllustration,
  AuditShieldIllustration, LogoUploadIllustration,
} from '@/components/illustrations/pos-illustrations';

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
  addons?: ItemOption[];
  /** Kitchen note, printed on the KOT. */
  note?: string;
  /** Quantity already sent to the kitchen (running tables print only the new items). */
  kotQty?: number;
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
  /** Cancelled bills stay in history for audit but are excluded from sales totals. */
  status?: 'void';
  voidReason?: string;
  voidedAt?: string;
  /** Deleted by the user: hidden from order lists; kept (as cancelled) for the audit trail and the bill number. */
  deletedAt?: string;
}

interface HeldOrder {
  id: string;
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

interface PendingWebsiteUpdate {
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

interface PosReminder {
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
  /** Bill number format; restarts at 1 every 1 April. Default INV/{FY}/{N}. */
  billSeries?: BillSeries;
  [key: string]: unknown;
}


const STORAGE_CONSENT_KEY = 'olaibooks:storage-consent';
const LEGACY_STORAGE_CONSENT_KEY = 'ollaibooks:storage-consent';

/** True when this app can write backup/invoice files to the device's folders. */
/**
 * Older versions added supplier-bill lines to Products (category "Purchases").
 * Those are raw materials/parts/tools, so move them into Inventory once.
 */
function moveLegacyPurchaseProducts(products: Product[], inventory: InventoryItem[]) {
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

function canWriteDeviceFiles() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.electronAPI?.isElectron) || Boolean(window.Capacitor?.Plugins?.Filesystem);
}

function safeHex(val: string | undefined, fallback: string) {
  return val && /^#[0-9a-fA-F]{6}$/.test(val.trim()) ? val.trim() : fallback;
}

function mixHex(hex: string, target: string, weight: number) {
  const a = safeHex(hex, '#0066ff').slice(1);
  const b = safeHex(target, '#ffffff').slice(1);
  const mix = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - weight) + parseInt(b.slice(i, i + 2), 16) * weight);
  return `#${[mix(0), mix(2), mix(4)].map(n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('')}`;
}

// App theme: two contrasting colours chosen in Settings.
// Main colour = buttons, active tabs, highlights. Contrast colour = sidebar.
const BRAND_ACCENT = '#0066ff';
const BRAND_SURFACE = '#f1f5f9';
const BRAND_SIDEBAR = '#ffffff';

export const APP_THEME_PRESETS: Array<{ name: string; accent: string; sidebar: string }> = [
  { name: 'Classic Blue', accent: '#0066ff', sidebar: '#ffffff' },
  { name: 'Midnight', accent: '#3b82f6', sidebar: '#0f172a' },
  { name: 'Chocolate', accent: '#b45309', sidebar: '#3b2417' },
  { name: 'Emerald', accent: '#059669', sidebar: '#052e2b' },
  { name: 'Royal', accent: '#7c3aed', sidebar: '#1e1b4b' },
  { name: 'Ruby', accent: '#e11d48', sidebar: '#fff1f2' },
];

/** Relative luminance (0 dark → 1 light) of a hex colour. */
function luminance(hex: string): number {
  const h = safeHex(hex, '#ffffff').slice(1);
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function buildAppThemeVars(theme?: { accent?: string; sidebar?: string }): React.CSSProperties {
  const accent = safeHex(theme?.accent || '', BRAND_ACCENT);
  const sidebar = safeHex(theme?.sidebar || '', BRAND_SIDEBAR);
  const darkSidebar = luminance(sidebar) < 0.35;
  // Keep the accent readable on white buttons/text: darken very light picks.
  const accentInk = luminance(accent) > 0.45 ? mixHex(accent, '#000000', 0.35) : accent;
  // Page background is a soft tint of the theme so sidebar and page match:
  // a light sidebar colour tints the page; with a dark sidebar the accent does.
  const isDefaultSidebar = sidebar.toLowerCase() === BRAND_SIDEBAR;
  const tintSource = darkSidebar || isDefaultSidebar ? accentInk : sidebar;
  const page = isDefaultSidebar ? mixHex(BRAND_SURFACE, accentInk, 0.03) : mixHex(tintSource, '#ffffff', darkSidebar ? 0.94 : 0.62);
  // Text is a deep shade of the accent instead of plain slate, so the whole
  // page reads as one palette while staying high-contrast on white.
  const ink = mixHex(accentInk, '#0b1220', 0.82);
  const muted = mixHex(accentInk, '#475569', 0.80);
  return {
    '--brand-blue': accentInk,
    '--brand-blue-hover': mixHex(accentInk, '#000000', 0.18),
    '--brand-blue-soft': mixHex(accentInk, '#ffffff', 0.90),
    '--brand-blue-border': mixHex(accentInk, '#ffffff', 0.70),
    '--silver': page,
    '--silver-soft': mixHex(page, '#ffffff', 0.55),
    '--line': mixHex(page, '#64748b', 0.28),
    '--line-soft': mixHex(page, '#94a3b8', 0.22),
    '--ink': ink,
    '--muted': muted,
    '--sidebar-bg': sidebar,
    '--sidebar-ink': darkSidebar ? '#f8fafc' : mixHex(sidebar, '#0b1220', 0.9),
    '--sidebar-muted': darkSidebar ? mixHex(sidebar, '#ffffff', 0.72) : mixHex(sidebar, '#1e293b', 0.78),
    '--sidebar-faint': darkSidebar ? mixHex(sidebar, '#ffffff', 0.5) : mixHex(sidebar, '#475569', 0.7),
    '--sidebar-hover': darkSidebar ? mixHex(sidebar, '#ffffff', 0.10) : mixHex(sidebar, '#ffffff', 0.55),
    '--sidebar-card': darkSidebar ? mixHex(sidebar, '#ffffff', 0.08) : mixHex(sidebar, '#ffffff', 0.7),
    '--sidebar-line': darkSidebar ? mixHex(sidebar, '#ffffff', 0.16) : mixHex(sidebar, '#0f172a', 0.12),
    // Active item: solid main colour with white text — clearly visible on any sidebar.
    '--sidebar-active-bg': accentInk,
    '--sidebar-active-ink': '#ffffff',
  } as React.CSSProperties;
}

/** Short, readable order number: "WEB-3750dd6e-e366-…" → "WEB-3750DD6E" (full number in the tooltip). */
function shortOrderNumber(value: string): string {
  const n = String(value || '');
  const uuid = /^([A-Za-z]+-)?([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.exec(n);
  if (uuid) return `${uuid[1] || ''}${uuid[2].toUpperCase()}`;
  return n.length > 22 ? `${n.slice(0, 20)}…` : n;
}

/** Badge colour for a website order status. */
function webStatusClass(status: string): string {
  if (status === 'DELIVERED') return 'pos-status-chip done';
  if (status === 'CANCELLED' || status === 'RETURNED') return 'pos-status-chip bad';
  if (status === 'PENDING') return 'pos-status-chip wait';
  return 'pos-status-chip info';
}

const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/;

/** Keeps only non-negative integer digits (strips letters, symbols, signs, and decimals). */
function sanitizeIntDigits(raw: string): string {
  const beforeDecimal = String(raw || '').split('.')[0] || '';
  const digits = beforeDecimal.replace(/\D/g, '');
  if (!digits) return '';
  return String(parseInt(digits, 10));
}

function blockNonIntKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key.length === 1 && !/^\d$/.test(event.key)) {
    event.preventDefault();
  }
}

function customerLabel(value: unknown): string {
  if (typeof value === 'string') return value || 'Walk-in customer';
  if (value && typeof value === 'object' && 'name' in value) {
    return String((value as { name?: unknown }).name || 'Walk-in customer');
  }
  return 'Walk-in customer';
}

/** Resize and compress an uploaded image into a compact data URL, safe for offline storage and printing. */
async function compressImageFile(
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

async function resizeLogo(file: File): Promise<string> {
  return compressImageFile(file, { maxPx: 320, mimeType: 'image/png', maxMb: 4, label: 'Logo' });
}

async function resizeSignature(file: File): Promise<string> {
  return compressImageFile(file, { maxPx: 420, mimeType: 'image/png', maxMb: 4, label: 'Signature' });
}

async function resizeCustomisationImage(file: File): Promise<string> {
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

const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const money = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const csvCell = (value: unknown) => {
  let text = String(value ?? '');
  if (/^[\s]*[=+@\-\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};

const dateLabel = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

const makeId = () => typeof crypto !== 'undefined' && 'randomUUID' in crypto
  ? crypto.randomUUID()
  : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function getIndustryProfile(businessType: string, adminConfig?: TenantAppConfig | null) {
  const { config, preset, hasAdminOverride } = resolveTenantAppConfig(adminConfig, businessType);
  return {
    ...preset,
    key: preset.id,
    title: hasAdminOverride ? (config.categoryLabel || preset.title) : (businessType.trim() || preset.title),
    catalogTitle: config.labels?.catalogTitle || preset.catalogTitle,
    dateLabel: config.labels?.dateLabel || preset.dateLabel,
    notesLabel: config.labels?.notesLabel || preset.notesLabel,
    notesPlaceholder: config.labels?.notesPlaceholder || preset.notesPlaceholder,
    orderTypes: config.labels?.orderTypes?.length ? config.labels.orderTypes : preset.orderTypes,
    features: config.features,
    extraCategories: config.labels?.extraCategories || [],
    hiddenCategories: config.labels?.hiddenCategories || [],
    hasAdminOverride,
  };
}

// Category Icon Helper for Multi-Tenant Businesses
function getCategoryIcon(cat: string) {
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

function ProductPhoto({ src, fallback }: { src: string; fallback: React.ReactNode }) {
  const [failed, setFailed] = React.useState(false);
  if (failed) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="pos-product-photo" src={src} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

// Product Art Renderer with Multi-Tenant Lucide Icons
function renderProductCardArt(p: Product) {
  if (p.imageUrl && /^https:\/\//i.test(p.imageUrl)) {
    return <ProductPhoto src={p.imageUrl} fallback={renderProductIcon(p)} />;
  }
  return renderProductIcon(p);
}

function renderProductIcon(p: Product) {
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

export function OfflinePosApp({ webMode = false }: { webMode?: boolean }) {
  const router = useRouter();
  const currentRoute = webMode ? '/web-offline' : '/offline-pos';
  const encodedRoute = encodeURIComponent(currentRoute);

  // Multi-tenant workspaces state
  const [workspaces, setWorkspaces] = React.useState<WorkspaceItem[]>([]);
  const [activeTenantId, setActiveTenantId] = React.useState<string>('default');
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = React.useState(false);

  // Business Profile / Shop state
  const [shop, setShop] = React.useState<Shop>({
    name: 'Enterprise Store',
    phone: '+91 96007 32162',
    address: '100 Innovation Boulevard, Bengaluru',
    gstin: '29ABCDE1234F1Z5',
    businessType: 'Retail & E-Commerce',
  });
  const activeWorkspace = React.useMemo(
    () => workspaces.find(w => w.tenantId === activeTenantId) || workspaces[0],
    [workspaces, activeTenantId],
  );
  const industry = React.useMemo(
    () => getIndustryProfile(shop.businessType, activeWorkspace?.appConfig),
    [shop.businessType, activeWorkspace?.appConfig],
  );
  const features = industry.features;

  // POS Inventory, Cart & Sales
  const [products, setProducts] = React.useState<Product[]>([]);
  const [sales, setSales] = React.useState<Sale[]>([]);
  const [heldOrders, setHeldOrders] = React.useState<HeldOrder[]>([]);
  const [pendingWebsiteUpdates, setPendingWebsiteUpdates] = React.useState<PendingWebsiteUpdate[]>([]);
  const [remoteWebsiteOrders, setWebsiteOrders] = React.useState<any[]>([]);
  const [websiteOrdersRevision, setWebsiteOrdersRevision] = React.useState(0);
  const [deletedWebsiteOrderIds, setDeletedWebsiteOrderIds] = React.useState<string[]>([]);
  const [websiteOrdersLoadedFor, setWebsiteOrdersLoadedFor] = React.useState<string | null>(null);
  // Orders imported from a JSON / Excel / CSV file. Kept apart from the live webhook copy
  // and stored encrypted on this device + customer Setting Cloud DB.
  const [importedWebsiteOrders, setImportedWebsiteOrders] = React.useState<ImportedWebsiteOrder[]>([]);
  const [importedLoadedFor, setImportedLoadedFor] = React.useState<string | null>(null);
  const remoteWebsiteOrdersRef = React.useRef<any[]>(remoteWebsiteOrders);
  remoteWebsiteOrdersRef.current = remoteWebsiteOrders;
  const importedWebsiteOrdersRef = React.useRef<ImportedWebsiteOrder[]>(importedWebsiteOrders);
  importedWebsiteOrdersRef.current = importedWebsiteOrders;
  const deletedWebsiteOrderIdsRef = React.useRef<string[]>(deletedWebsiteOrderIds);
  deletedWebsiteOrderIdsRef.current = deletedWebsiteOrderIds;
  const [orderImportOpen, setOrderImportOpen] = React.useState(false);
  const enrichWebsiteOrder = React.useCallback((order: any, catalog: Product[]) => {
    if (!order || typeof order !== 'object') return order;
    const raw = (order.rawPayload && typeof order.rawPayload === 'object' ? order.rawPayload : {}) as Record<string, any>;
    const rawItems = Array.isArray(raw.items) ? raw.items : [];
    const items = Array.isArray(order.items) ? order.items : [];

    const norm = (s: unknown) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const resolveProduct = (item: any, rawItem: any): { product?: Product; variantPrice?: number } => {
      if (!catalog.length) return {};
      const sku = String(item?.sku || rawItem?.sku || '').trim().toLowerCase();
      const prodId = String(item?.productId || rawItem?.productId || '').trim().toLowerCase();
      const rawName = String(item?.name || rawItem?.productName || rawItem?.name || rawItem?.title || '').trim().toLowerCase();
      const variantHint = String(item?.variant || rawItem?.variant || rawItem?.weight || '').trim().toLowerCase();

      let matched = catalog.find(p =>
        (prodId && p.id.toLowerCase() === prodId)
        || (sku && (String((p as any).sku || '').toLowerCase() === sku || String(p.hsn || '').toLowerCase() === sku)),
      );
      if (!matched && rawName) {
        matched = catalog.find(p => p.name.trim().toLowerCase() === rawName);
      }
      if (!matched && (sku || rawName)) {
        const hayTokens = new Set([...norm(sku).split(' '), ...norm(rawName).split(' ')].filter(Boolean));
        let bestScore = 0;
        for (const p of catalog) {
          const pTokens = norm(p.name).split(' ').filter(t => t.length >= 3);
          if (!pTokens.length) continue;
          if (pTokens.every(t => hayTokens.has(t))) {
            const score = pTokens.join(' ').length;
            if (score > bestScore) { bestScore = score; matched = p; }
          }
        }
      }
      if (!matched) return {};
      if (Array.isArray(matched.variants) && matched.variants.length) {
        const weightHay = `${variantHint} ${sku} ${rawName}`.toLowerCase();
        const variant = matched.variants.find(v => v?.name && weightHay.includes(v.name.toLowerCase().replace(/\s+/g, '')))
          || matched.variants.find(v => v?.name && weightHay.includes(v.name.toLowerCase()));
        if (variant && Number(variant.price) > 0) return { product: matched, variantPrice: Number(variant.price) };
      }
      return { product: matched, variantPrice: Number(matched.price) > 0 ? Number(matched.price) : undefined };
    };

    let enrichedFromCatalog = false;
    const mappedItems = items.map((item: any, idx: number) => {
      const rawItem = rawItems[idx] || {};
      const qty = Math.max(1, Number(item?.quantity || rawItem?.quantity || 1));
      const existingUnit = Number(item?.unitPrice ?? item?.price ?? item?.rate ?? rawItem?.unitPrice ?? rawItem?.price ?? rawItem?.rate ?? 0);
      const { product, variantPrice } = resolveProduct(item, rawItem);
      const unitPrice = existingUnit > 0 ? existingUnit : (variantPrice || 0);
      if (existingUnit <= 0 && unitPrice > 0) enrichedFromCatalog = true;
      const itemName = String(item?.name || rawItem?.productName || rawItem?.name || rawItem?.title || '').trim();
      const skuVal = String(item?.sku || rawItem?.sku || '').trim();
      const resolvedName = product && (!itemName || (skuVal && itemName.toLowerCase() === skuVal.toLowerCase()))
        ? (item?.variant || rawItem?.weight ? `${product.name} (${item?.variant || rawItem?.weight})` : product.name)
        : (itemName || product?.name || 'Item');
      const existingTotal = Number(item?.total ?? item?.amount ?? rawItem?.total ?? rawItem?.amount ?? 0);
      const total = existingTotal > 0 ? existingTotal : Math.round((unitPrice * qty + Number(item?.taxAmount ?? 0)) * 100) / 100;
      return {
        ...item,
        name: resolvedName,
        sku: skuVal || item?.sku,
        hsn: item?.hsn || item?.hsnCode || rawItem?.hsnCode || product?.hsn || '',
        unitPrice,
        total,
      };
    });

    const billingRules = {
      ...((activeWorkspace?.appConfig?.webhook?.billingRules) || {}),
      ...((raw._webhookBillingRules && typeof raw._webhookBillingRules === 'object') ? raw._webhookBillingRules : {}),
    } as Record<string, any>;

    let convenienceFee = Math.round(Number(
      order.convenienceFee ?? raw.convenienceFee ?? raw.convenience_fee ?? raw.platformFee ?? raw.platform_fee ?? raw.handlingFee ?? raw.handling_fee ?? 0,
    ) * 100) / 100;
    const explicitDeliveryRaw = order.deliveryCharge ?? raw.shipping ?? raw.deliveryCharge ?? raw.delivery_charge ?? raw.shippingCharge ?? raw.shipping_charge;
    const rawShippingTotal = Number(order.shippingTotal ?? raw.shippingTotal ?? 0) || 0;
    const deliveryCharge = explicitDeliveryRaw !== undefined && explicitDeliveryRaw !== null
      ? Math.round((Number(explicitDeliveryRaw) || 0) * 100) / 100
      : Math.round(Math.max(0, rawShippingTotal - convenienceFee) * 100) / 100;

    let subtotal = Number(order.subtotal ?? raw.subtotal ?? 0) || 0;
    let taxTotal = Number(order.taxTotal ?? order.gst ?? raw.taxTotal ?? (typeof raw.gst === 'number' ? raw.gst : 0) ?? 0) || 0;
    const discountTotal = Number(order.discountTotal ?? order.discount ?? raw.discountTotal ?? raw.discount ?? 0) || 0;
    const isTaxInclusive = Boolean(
      raw.taxInclusive
      || billingRules.taxInclusiveByDefault
      || (typeof raw.gst === 'string' && /inclusive/i.test(raw.gst))
      || rawItems.some((it: any) => it?.taxInclusive)
      || mappedItems.some((it: any) => it?.taxInclusive),
    );

    if ((subtotal <= 0 || enrichedFromCatalog) && mappedItems.length) {
      const itemsGross = Math.round(mappedItems.reduce((s: number, it: any) => s + Number(it.unitPrice || 0) * Math.max(1, Number(it.quantity || 1)), 0) * 100) / 100;
      if (itemsGross > 0 && subtotal <= 0) {
        const rate = Number(mappedItems[0]?.taxRate ?? raw.taxRate ?? billingRules.defaultGstRate ?? (taxTotal > 0 ? 5 : 0)) || 0;
        if (isTaxInclusive && rate > 0) {
          subtotal = Math.round((itemsGross / (1 + rate / 100)) * 100) / 100;
          taxTotal = Math.round((itemsGross - subtotal) * 100) / 100;
        } else {
          subtotal = itemsGross;
          if (!isTaxInclusive && taxTotal <= 0 && rate > 0) taxTotal = Math.round((subtotal * (rate / 100)) * 100) / 100;
        }
      }
    }

    const itemsGrossAfter = Math.round((subtotal + taxTotal) * 100) / 100;
    if (convenienceFee <= 0 && itemsGrossAfter > 0) {
      let fallbackFee = 0;
      if (Number(billingRules.convenienceFeePercent || 0) > 0) {
        const pctFee = itemsGrossAfter * (Number(billingRules.convenienceFeePercent) / 100);
        fallbackFee += billingRules.roundConvenienceFee === false ? pctFee : Math.round(pctFee);
      }
      if (Number(billingRules.flatConvenienceFee || 0) > 0) {
        fallbackFee += Number(billingRules.flatConvenienceFee);
      }
      if (fallbackFee > 0) convenienceFee = Math.round(fallbackFee * 100) / 100;
    }
    const shippingTotal = rawShippingTotal > 0 && !(convenienceFee > 0 && rawShippingTotal <= deliveryCharge + 0.01)
      ? rawShippingTotal
      : Math.round((deliveryCharge + convenienceFee) * 100) / 100;

    const computedTotal = Math.round(Math.max(0, subtotal + taxTotal - discountTotal + deliveryCharge + convenienceFee) * 100) / 100;
    const existingTotal = Number(order.total ?? raw.total ?? raw.grandTotal ?? 0) || 0;
    const total = existingTotal > 0 && !(enrichedFromCatalog && existingTotal <= shippingTotal + 0.01) && Math.abs(existingTotal - (subtotal + taxTotal + deliveryCharge)) > 0.01
      ? existingTotal
      : computedTotal;

    const rawPayStatus = String(
      order.paymentStatus && order.paymentStatus !== 'PENDING'
        ? order.paymentStatus
        : (raw.paymentStatus || raw.payment_status || (raw.isPaid || raw.is_paid ? 'PAID' : '') || billingRules.defaultPaymentStatus || order.paymentStatus || 'PENDING'),
    ).toUpperCase();
    const paymentStatus = rawPayStatus;
    const paymentMethod = String(
      order.paymentMethod || raw.paymentMethod || raw.payment_method || billingRules.defaultPaymentMethod || (paymentStatus === 'PAID' ? 'ONLINE' : ''),
    ).trim();
    const deliverySlot = String(
      order.deliverySlot || raw.deliverySlot || raw.delivery_slot || raw.timeSlot || raw.slot || '',
    ).trim();

    const cleanOrderRef = String(raw.orderNumber || raw.order_number || raw.orderNo || raw.invoiceNumber || '').trim();
    let orderNumber = String(order.orderNumber || '').trim();
    if ((!orderNumber || /^WEB-[0-9a-f]{8}-[0-9a-f]{4}-/i.test(orderNumber)) && cleanOrderRef) {
      orderNumber = cleanOrderRef.toUpperCase().startsWith('WEB-') ? cleanOrderRef : `WEB-${cleanOrderRef}`;
    }

    return {
      ...order,
      ...(orderNumber ? { orderNumber } : {}),
      items: mappedItems,
      subtotal,
      taxTotal,
      shippingTotal,
      deliveryCharge,
      convenienceFee,
      discountTotal,
      total,
      paymentStatus,
      ...(paymentMethod ? { paymentMethod } : {}),
      ...(deliverySlot ? { deliverySlot } : {}),
      rawPayload: {
        ...raw,
        ...(convenienceFee > 0 ? { convenienceFee } : {}),
        ...(deliveryCharge > 0 ? { deliveryCharge } : {}),
        ...(deliverySlot ? { deliverySlot } : {}),
        ...(paymentMethod ? { paymentMethod } : {}),
        ...(isTaxInclusive ? { taxInclusive: true } : {}),
        paymentStatus,
      },
    };
  }, [activeWorkspace?.appConfig]);

  const websiteOrders = React.useMemo(() => {
    const remoteIds = new Set(remoteWebsiteOrders.map(o => String(o.id)));
    return [...remoteWebsiteOrders, ...importedWebsiteOrders.filter(o => !remoteIds.has(o.id))]
      .map(o => enrichWebsiteOrder(o, products));
  }, [remoteWebsiteOrders, importedWebsiteOrders, products, enrichWebsiteOrder]);
  const [orderBookTab, setOrderBookTab] = React.useState<OrderBookTab>('all');
  const [orderSearch, setOrderSearch] = React.useState('');
  const [orderDateScope, setOrderDateScope] = React.useState<OrderBookDateScope>('last-and-current-month');
  const [reminders, setReminders] = React.useState<PosReminder[]>([]);
  const [reminderTitle, setReminderTitle] = React.useState('');
  const [reminderDate, setReminderDate] = React.useState('');
  const [reminderNote, setReminderNote] = React.useState('');
  const [cart, setCart] = React.useState<LineItem[]>([]);
  const [query, setQuery] = React.useState('');
  const [category, setCategory] = React.useState('All items');
  const [tab, setTab] = React.useState<'dashboard' | 'billing' | 'website-orders' | 'shop-orders' | 'all-orders' | 'purchases' | 'inventory' | 'sales-report' | 'purchase-report' | 'products' | 'settings' | 'integrations' | 'help'>('dashboard');
  const [purchases, setPurchases] = React.useState<PurchaseRecord[]>([]);
  // Raw materials, parts & tools (from purchase bills) — kept separate from sellable products
  const [inventory, setInventory] = React.useState<InventoryItem[]>([]);

  // Fast Checkout form fields
  const [customer, setCustomer] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [note, setNote] = React.useState('');
  const [pickup, setPickup] = React.useState('');
  const [orderType, setOrderType] = React.useState('Counter sale');
  const [tableNumber, setTableNumber] = React.useState('');
  const [customerState, setCustomerState] = React.useState('');
  const [customerGstin, setCustomerGstin] = React.useState('');
  const [customerAddress, setCustomerAddress] = React.useState('');
  const todayIsoDate = React.useMemo(() => new Date().toLocaleDateString('en-CA'), []);
  const [deliveryDate, setDeliveryDate] = React.useState('');
  const [customisationDescription, setCustomisationDescription] = React.useState('');
  const [customisationCharge, setCustomisationCharge] = React.useState('');
  const [customisationImage, setCustomisationImage] = React.useState('');
  const [advanceAmount, setAdvanceAmount] = React.useState<number | ''>('');
  const [collectBalanceSale, setCollectBalanceSale] = React.useState<Sale | null>(null);
  // Order details window (owner view): items, customisation design, payment.
  const [orderDetails, setOrderDetails] = React.useState<Sale | null>(null);
  const [websiteOrderDetails, setWebsiteOrderDetails] = React.useState<any | null>(null);
  const [oldLastBill, setOldLastBill] = React.useState('');
  const [billFormatInput, setBillFormatInput] = React.useState(DEFAULT_BILL_SERIES.format);
  const [billStartNextInput, setBillStartNextInput] = React.useState('');
  const [importingOldBills, setImportingOldBills] = React.useState(false);
  // Billing: customer fields fold away unless needed (opens automatically for preorders).
  const [customerOpen, setCustomerOpen] = React.useState(false);
  const [checkoutOpen, setCheckoutOpen] = React.useState(false);
  const [checkoutStep, setCheckoutStep] = React.useState<'customer' | 'delivery' | 'payment'>('payment');
  const [orderDetailsTab, setOrderDetailsTab] = React.useState<'items' | 'custom' | 'payment'>('items');
  const openOrderDetails = (sale: Sale) => {
    setOrderDetails(sale);
    setOrderDetailsTab(sale.customisationImage || sale.customisationDescription ? 'custom' : 'items');
  };
  const [collectBalanceMethod, setCollectBalanceMethod] = React.useState('UPI');
  const [collectBalanceAmount, setCollectBalanceAmount] = React.useState<number | ''>('');
  const [method, setMethod] = React.useState('UPI');
  const [discount, setDiscount] = React.useState(0);
  const [discountMode, setDiscountMode] = React.useState<'flat' | 'percent'>('flat');
  const [cashTendered, setCashTendered] = React.useState<number | ''>('');
  const [splitParts, setSplitParts] = React.useState<PaymentPart[]>([]);
  const [optionsProduct, setOptionsProduct] = React.useState<Product | null>(null);
  const [showTables, setShowTables] = React.useState(false);
  const [dayEndOpen, setDayEndOpen] = React.useState(false);
  const [billingWebsiteOrderId, setBillingWebsiteOrderId] = React.useState<string | null>(null);
  const [billingWebsiteOrderNumber, setBillingWebsiteOrderNumber] = React.useState<string | null>(null);
  const [taxEnabled, setTaxEnabled] = React.useState(true);
  const [taxRate, setTaxRate] = React.useState(5);

  // App Health & Telemetry
  const [online, setOnline] = React.useState(true);
  const [posSessionMode, setPosSessionMode] = React.useState<'online' | 'offline' | null>(null);
  const [ready, setReady] = React.useState(false);
  const [loadedTenantId, setLoadedTenantId] = React.useState<string | null>(null);
  const [authReady, setAuthReady] = React.useState(false);
  const { toasts, notify, dismiss: dismissToast, legacyToast: setToast } = useToasts();
  const [auditLog, setAuditLog] = React.useState<AuditEntry[]>([]);
  const [auditFilter, setAuditFilter] = React.useState<'all' | 'sale' | 'sync' | 'stock' | 'settings'>('all');
  const [showTemplatePreview, setShowTemplatePreview] = React.useState(false);
  const [mobileMenu, setMobileMenu] = React.useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileCartOpen, setMobileCartOpen] = React.useState(false);
  const [storageMode, setStorageMode] = React.useState<OfflineStorageMode>('indexeddb');
  // True when saved data exists on this device but could not be opened; saving is paused to protect it.
  const [storageLocked, setStorageLocked] = React.useState(false);
  const [storagePersistence, setStoragePersistence] = React.useState<StoragePersistence | 'checking'>('checking');
  // One-time "Allow" on this device: protected storage + automatic backup files.
  const [storageConsent, setStorageConsent] = React.useState<'granted' | 'later' | null>(() => {
    if (typeof window === 'undefined') return null;
    try { const v = localStorage.getItem(STORAGE_CONSENT_KEY) ?? localStorage.getItem(LEGACY_STORAGE_CONSENT_KEY); return v === 'granted' || v === 'later' ? v : null; } catch { return null; }
  });
  const [installEnvironment, setInstallEnvironment] = React.useState<'checking' | 'installed' | 'ios-browser' | 'browser'>('checking');
  const [installPrompt, setInstallPrompt] = React.useState<(Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }) | null>(null);
  const [calculatorOpen, setCalculatorOpen] = React.useState(false);
  const [calculatorDisplay, setCalculatorDisplay] = React.useState('0');
  const [calculatorAccumulator, setCalculatorAccumulator] = React.useState<number | null>(null);
  const [calculatorOperator, setCalculatorOperator] = React.useState<string | null>(null);
  const [calculatorReplaceDisplay, setCalculatorReplaceDisplay] = React.useState(false);
  const [calculatorHistory, setCalculatorHistory] = React.useState('');
  const saleInProgress = React.useRef(false);
  // Keep UI scale locked at default 100% (clear any previously saved zoom factor).
  React.useEffect(() => {
    try { localStorage.removeItem('olaibooks:zoom-percent:v1'); } catch {}
    const docStyle = document.documentElement.style as CSSStyleDeclaration & { zoom?: string };
    if (docStyle.zoom) docStyle.zoom = '';
  }, []);
  // Scrollbars follow the theme. The page scrollbar belongs to <html>, so the
  // setting is put there (and removed when the POS closes).
  React.useEffect(() => {
    const root = document.documentElement;
    const accent = safeHex(shop.appAccentColor || '', BRAND_ACCENT);
    const ink = luminance(accent) > 0.45 ? mixHex(accent, '#000000', 0.35) : accent;
    root.dataset.posScroll = shop.appScrollbar || 'theme';
    root.style.setProperty('--pos-scroll-thumb', mixHex(ink, '#ffffff', 0.35));
    root.style.setProperty('--pos-scroll-thumb-hover', ink);
    root.style.setProperty('--pos-scroll-track', mixHex(ink, '#ffffff', 0.93));
    return () => {
      delete root.dataset.posScroll;
      ['--pos-scroll-thumb', '--pos-scroll-thumb-hover', '--pos-scroll-track'].forEach(v => root.style.removeProperty(v));
    };
  }, [shop.appAccentColor, shop.appScrollbar]);
  // Bill-number queue: every bill (counter, website, imported order) takes the
  // next number from the latest bills plus numbers already handed out, so two
  // bills saved at the same moment can never share a number.
  const salesRef = React.useRef<Sale[]>(sales);
  salesRef.current = sales;
  const pendingWebsiteUpdatesRef = React.useRef<PendingWebsiteUpdate[]>(pendingWebsiteUpdates);
  pendingWebsiteUpdatesRef.current = pendingWebsiteUpdates;
  /** Shop bill number already made for each website / imported order. */
  const billNumberByWebsiteOrder = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sales) if (s.websiteOrderId && s.status !== 'void' && !map.has(s.websiteOrderId)) map.set(s.websiteOrderId, s.number);
    return map;
  }, [sales]);
  /**
   * Imported shop bills removed for good on this device, still to be deleted
   * from the cloud copy. Kept per workspace until a cloud sync confirms, so
   * the next cloud download cannot bring them back.
   */
  const purgedSaleIdsRef = React.useRef<Set<string>>(new Set());
  const purgedSalesKey = (tenant: string) => `ob-purged-sales:${tenant}`;
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(purgedSalesKey(activeTenantId));
      purgedSaleIdsRef.current = new Set(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      purgedSaleIdsRef.current = new Set();
    }
  }, [activeTenantId]);
  const savePurgedSaleIds = (tenant: string) => {
    try {
      if (purgedSaleIdsRef.current.size) localStorage.setItem(purgedSalesKey(tenant), JSON.stringify(Array.from(purgedSaleIdsRef.current)));
      else localStorage.removeItem(purgedSalesKey(tenant));
    } catch { /* storage full: the ids stay in memory for this session */ }
  };
  const issuedBillNumbers = React.useRef<Array<{ number: string; date: string }>>([]);
  const allocateBillNumber = (at: Date) => {
    const number = nextBillNumber(shop.billSeries || DEFAULT_BILL_SERIES, [...salesRef.current, ...issuedBillNumbers.current], at);
    issuedBillNumbers.current.push({ number, date: at.toISOString() });
    return number;
  };
  /** Gives a number back when its bill could not be saved, so the series has no gap. */
  const releaseBillNumber = (number: string) => {
    issuedBillNumbers.current = issuedBillNumbers.current.filter(n => n.number !== number);
  };
  const tenantLoadGeneration = React.useRef(0);
  const workspacesRef = React.useRef(workspaces);
  workspacesRef.current = workspaces;
  const [savingSale, setSavingSale] = React.useState(false);
  const [syncingSales, setSyncingSales] = React.useState(false);
  const [syncMessage, setSyncMessage] = React.useState('Bills sync to the cloud on their own whenever you’re online.');
  const [lastSyncedAt, setLastSyncedAt] = React.useState<string | null>(null);
  const [lastBackupAt, setLastBackupAt] = React.useState<string | null>(null);
  const [cloudBackupAt, setCloudBackupAt] = React.useState<string | null>(null);
  const [cloudBackupError, setCloudBackupError] = React.useState<string | null>(null);
  const [localBackupError, setLocalBackupError] = React.useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = React.useState<'idle' | 'backup' | 'restore'>('idle');
  const [desktopPaths, setDesktopPaths] = React.useState<DesktopPaths | null>(null);
  // Optional cloud copy in the shop's own Postgres (Neon etc.). Desktop only.
  const [cloudDb, setCloudDb] = React.useState<CloudDbStatus | null>(null);
  const [cloudDbInput, setCloudDbInput] = React.useState('');
  const [cloudDbBusy, setCloudDbBusy] = React.useState<'idle' | 'connect' | 'sync' | 'restore'>('idle');
  const currentAppVersion = useCurrentAppVersion();
  const [checkingForUpdate, setCheckingForUpdate] = React.useState(false);
  const [account, setAccount] = React.useState<{ email?: string; name?: string; mode?: string } | null>(null);
  const [syncAttempt, setSyncAttempt] = React.useState(0);

  // Modals state
  const [addProductModalOpen, setAddProductModalOpen] = React.useState(false);
  const [importExcelModalOpen, setImportExcelModalOpen] = React.useState(false);
  const [importPreview, setImportPreview] = React.useState<CatalogImportParseResult | null>(null);
  /** Import option: remove every product that is not in the file (catalogue = file). */
  const [importReplaceAll, setImportReplaceAll] = React.useState(false);
  const [importParsing, setImportParsing] = React.useState(false);
  const [importError, setImportError] = React.useState('');
  const [exportingOrdersPdf, setExportingOrdersPdf] = React.useState(false);
  const [completedSale, setCompletedSale] = React.useState<Sale | null>(null);
  const [invoiceTemplate, setInvoiceTemplate] = React.useState<InvoiceTemplateId>('thermal');
  const [paperWidth, setPaperWidth] = React.useState<ThermalPaperWidth>('80mm');
  const [autoPrintOnComplete, setAutoPrintOnComplete] = React.useState<'none' | 'bill' | 'kot-and-bill'>('none');
  const [vaultEncrypted, setVaultEncrypted] = React.useState(false);
  const [hasCounterPin, setHasCounterPin] = React.useState(false);
  const [counterLocked, setCounterLocked] = React.useState(false);
  const [pinInput, setPinInput] = React.useState('');
  const [pinError, setPinError] = React.useState('');
  const [newPinInput, setNewPinInput] = React.useState('');
  const [mobileSavedFiles, setMobileSavedFiles] = React.useState<MobileSavedFile[]>([]);
  const [invoiceViewer, setInvoiceViewer] = React.useState<{
    sale: PrintableSale;
    mode: InvoiceTemplateId | 'kot' | 'kot-and-bill';
    title: string;
  } | null>(null);
  const [workingWebsiteOrderId, setWorkingWebsiteOrderId] = React.useState<string | null>(null);

  // Refresh keeps you on the same page: the open tab lives in the URL hash.
  const tabRestored = React.useRef(false);
  React.useEffect(() => {
    const valid = ['dashboard', 'billing', 'website-orders', 'shop-orders', 'all-orders', 'purchases', 'inventory', 'sales-report', 'purchase-report', 'products', 'settings', 'integrations', 'help'] as const;
    const fromHash = window.location.hash.replace(/^#/, '');
    const saved = (valid as readonly string[]).includes(fromHash) ? fromHash : window.sessionStorage.getItem('ob:pos-tab') || '';
    if ((valid as readonly string[]).includes(saved)) {
      const next = saved as typeof valid[number];
      setTab(next);
      if (next === 'website-orders' || next === 'shop-orders' || next === 'all-orders') {
        setOrderBookTab(next === 'website-orders' ? 'website' : next === 'shop-orders' ? 'shop' : 'all');
      }
    }
    tabRestored.current = true;
  }, []);
  React.useEffect(() => {
    if (!tabRestored.current) return;
    try {
      window.sessionStorage.setItem('ob:pos-tab', tab);
      if (window.location.hash.replace(/^#/, '') !== tab) window.history.replaceState(window.history.state, '', `#${tab}`);
    } catch { /* storage blocked: ignore */ }
  }, [tab]);

  const openOrderTab = React.useCallback((nextTab: 'website-orders' | 'shop-orders' | 'all-orders') => {
    setTab(nextTab);
    setOrderBookTab(nextTab === 'website-orders' ? 'website' : nextTab === 'shop-orders' ? 'shop' : 'all');
  }, []);

  const refreshMobileFiles = React.useCallback(async () => {
    if (!isAndroidApp()) return;
    const [backups, invoices] = await Promise.all([
      listMobileDocumentFiles(shop.name, 'Backups'),
      listMobileDocumentFiles(shop.name, 'Invoices'),
    ]);
    setMobileSavedFiles([...backups.slice(0, 8), ...invoices.slice(0, 8)]);
  }, [shop.name]);

  React.useEffect(() => {
    registerInvoiceViewer((req) => {
      if (!req.sale) return;
      setInvoiceViewer({
        sale: req.sale,
        mode: req.kind === 'kot' ? 'kot' : req.kind === 'kot-and-bill' ? 'kot-and-bill' : 'thermal',
        title: req.title,
      });
    });
    return () => registerInvoiceViewer(null);
  }, [invoiceTemplate]);

  React.useEffect(() => {
    setVaultEncrypted(isOfflineVaultEncrypted());
    setHasCounterPin(Boolean(getOfflinePinHash(activeTenantId)));
  }, [activeTenantId]);

  const recentCustomers = React.useMemo(() => {
    const map = new Map<string, { name: string; phone: string; state: string }>();
    sales.forEach(s => {
      const name = customerLabel(s.customer).trim();
      if (!name || name === 'Walk-in customer') return;
      if (!map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), { name, phone: s.phone || '', state: s.placeOfSupply || '' });
      }
    });
    return Array.from(map.values()).slice(0, 50);
  }, [sales]);

  React.useEffect(() => {
    try {
      const savedTpl = (localStorage.getItem('olaibooks_invoice_template') ?? localStorage.getItem('ollaibooks_invoice_template')) as InvoiceTemplateId | null;
      const savedWidth = (localStorage.getItem('olaibooks_paper_width') ?? localStorage.getItem('ollaibooks_paper_width')) as ThermalPaperWidth | null;
      const savedAuto = (localStorage.getItem('olaibooks_auto_print') ?? localStorage.getItem('ollaibooks_auto_print')) as 'none' | 'bill' | 'kot-and-bill' | null;
      if (savedTpl === 'thermal' || savedTpl === 'classic-gst' || savedTpl === 'modern-gst') setInvoiceTemplate(savedTpl);
      if (savedWidth === '80mm' || savedWidth === '58mm') setPaperWidth(savedWidth);
      if (savedAuto === 'none' || savedAuto === 'bill' || savedAuto === 'kot-and-bill') setAutoPrintOnComplete(savedAuto);
    } catch { /* ignore storage errors */ }
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem('olaibooks_invoice_template', invoiceTemplate);
      localStorage.setItem('olaibooks_paper_width', paperWidth);
      localStorage.setItem('olaibooks_auto_print', autoPrintOnComplete);
    } catch { /* ignore storage errors */ }
  }, [invoiceTemplate, paperWidth, autoPrintOnComplete]);

  // New product form inputs
  const [newProdName, setNewProdName] = React.useState('');
  const [newProdCategory, setNewProdCategory] = React.useState('General');
  const [newProdPrice, setNewProdPrice] = React.useState<number | ''>('');
  const [newProdStock, setNewProdStock] = React.useState<number | ''>(50);
  const [newProdTracksStock, setNewProdTracksStock] = React.useState(false);
  const [newProdHsn, setNewProdHsn] = React.useState('');
  const [newProdEmoji, setNewProdEmoji] = React.useState('icon:package');
  const [newProdUnit, setNewProdUnit] = React.useState('pcs');
  const [newProdPurchaseDate, setNewProdPurchaseDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [newProdPurchasePrice, setNewProdPurchasePrice] = React.useState<number | ''>('');
  const [newProdWeight, setNewProdWeight] = React.useState('');
  const [newProdExtra, setNewProdExtra] = React.useState('');
  const [newProdVariants, setNewProdVariants] = React.useState<OptionRow[]>([]);
  const [newProdVariantLabel, setNewProdVariantLabel] = React.useState('Weight');
  const [newProdImage, setNewProdImage] = React.useState('');
  const [newProdAddons, setNewProdAddons] = React.useState<OptionRow[]>([]);
  const [newProdChoices, setNewProdChoices] = React.useState<ChoiceDraft[]>([]);
  const [newProdBill, setNewProdBill] = React.useState<Product['purchaseBill']>();
  const [editingProductId, setEditingProductId] = React.useState<string | null>(null);
  const [deletedProductIds, setDeletedProductIds] = React.useState<string[]>([]);
  const [deleteProductTarget, setDeleteProductTarget] = React.useState<Product | null>(null);
  const [stockModalProduct, setStockModalProduct] = React.useState<Product | null>(null);
  const [stockDirection, setStockDirection] = React.useState<'IN' | 'OUT'>('IN');
  const [stockChange, setStockChange] = React.useState<number | ''>('');
  const [stockReason, setStockReason] = React.useState('Purchase / restock');

  // 1. Initial Authentication & Multi-Tenant Detection
  React.useEffect(() => {
    try {
      const storedWorkspacesStr = sessionStorage.getItem('billpilot_workspaces');
      const storedActiveId = sessionStorage.getItem('billpilot_active_tenant_id');

      if (storedWorkspacesStr) {
        const parsed = JSON.parse(storedWorkspacesStr);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setWorkspaces(parsed);
          const activeId = storedActiveId || parsed[0].tenantId;
          setActiveTenantId(activeId);
          const activeWp = parsed.find((w: any) => w.tenantId === activeId) || parsed[0];
          setShop(prev => ({ ...prev, name: activeWp.tenantName || prev.name }));
        }
      }
    } catch {
      // Keep defaults
    }

    // The login screen is shown on every app open; no silent auto sign-in.
    const mode: 'offline' | 'online' | null = getPosSessionMode();
    setPosSessionMode(mode);
    if (!mode) {
      router.replace(`/login?next=${encodedRoute}`);
      return;
    }
    // Subscription and access are checked continuously by the watcher below.
    setAuthReady(true);

    const checkConnectivity = async () => {
      if (!navigator.onLine) {
        setOnline(false);
        return;
      }
      try {
        const base = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
        const res = await fetch(`${base}/health`, {
          method: 'GET',
          cache: 'no-store',
          signal: AbortSignal.timeout(3500),
        });
        setOnline(res.status < 500);
      } catch {
        setOnline(false);
      }
    };

    void checkConnectivity();
    const onOnline = () => { void checkConnectivity(); };
    const onOffline = () => setOnline(false);
    const probeTimer = window.setInterval(() => { void checkConnectivity(); }, 15000);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.clearInterval(probeTimer);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [router]);

  React.useEffect(() => {
    if (!authReady) return;
    let active = true;
    requestPersistentStorage().then(status => {
      if (active) setStoragePersistence(status);
    });
    return () => { active = false; };
  }, [authReady]);

  React.useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '';
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setInstallEnvironment(isStandalone ? 'installed' : isIos ? 'ios-browser' : 'browser');
  }, []);

  React.useEffect(() => {
    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> });
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setInstallEnvironment('installed');
      setToast('OlaiBooks is installed on this device.');
    };
    window.addEventListener('beforeinstallprompt', handleInstallAvailable);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallAvailable);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  React.useEffect(() => {
    setOrderType(prev => (industry.orderTypes.includes(prev) ? prev : (industry.orderTypes[0] || 'Counter sale')));
    if (!features.tables) setTableNumber('');
  }, [industry.key, industry.orderTypes, features.tables]);

  React.useEffect(() => {
    const allowedByTab: Partial<Record<typeof tab, boolean>> = {
      billing: features.billing,
      'all-orders': features.orders || features.websiteOrders,
      'shop-orders': features.orders,
      'website-orders': features.websiteOrders,
      purchases: features.purchases,
      inventory: features.inventory,
      products: features.products,
      'sales-report': features.reports,
      'purchase-report': features.reports,
      settings: features.settings,
      integrations: features.websiteOrders,
    };
    if (allowedByTab[tab] === false) {
      setTab(features.billing ? 'billing' : 'dashboard');
    }
  }, [tab, features]);

  // 2. Load Tenant-specific Offline Data from IndexedDB. Never filter or rewrite
  // user records here: names can match sample data and must still be preserved.
  const loadTenantData = React.useCallback(async (tenantId: string) => {
    const generation = ++tenantLoadGeneration.current;
    setReady(false);
    setLoadedTenantId(null);
    try {
      const { data, mode, unreadable } = await loadOfflinePosData(tenantId);
      if (generation !== tenantLoadGeneration.current) return;
      setStorageLocked(Boolean(unreadable));
      if (unreadable) notify('error', 'Saved data could not be opened', 'Nothing was deleted. Saving is paused to protect your data — close other OlaiBooks windows and reopen the app, or restore a backup.');
      const storedDeletedIds = Array.isArray(data?.deletedProductIds)
        ? data.deletedProductIds.filter((id): id is string => typeof id === 'string')
        : [];
      const deletedSet = new Set(storedDeletedIds);
      setDeletedProductIds(storedDeletedIds);
      const storedProducts = (Array.isArray(data?.products) ? data.products as Product[] : [])
        .filter(p => !deletedSet.has(p.id));
      setProducts(storedProducts);

      if (Array.isArray(data?.sales)) {
        setSales((data.sales as Sale[]).map(s => ({
          ...s,
          customer: customerLabel(s.customer),
          phone: String(s.phone || (typeof s.customer === 'object' && s.customer ? (s.customer as { phone?: string }).phone : '') || ''),
        })));
      } else {
        setSales([]);
      }
      setPurchases(Array.isArray(data?.purchases) ? data.purchases as PurchaseRecord[] : []);
      const moved = moveLegacyPurchaseProducts(storedProducts, Array.isArray(data?.inventory) ? data.inventory as InventoryItem[] : []);
      if (moved.count) setProducts(moved.products);
      setInventory(moved.inventory);
      if (moved.count) notify('info', `${moved.count} purchased item${moved.count === 1 ? '' : 's'} moved to Catalog & Stock`, 'Items added from supplier bills are inventory, not products you sell.');
      setHeldOrders(Array.isArray(data?.heldOrders) ? data.heldOrders as HeldOrder[] : []);
      setPendingWebsiteUpdates(Array.isArray(data?.pendingWebsiteUpdates) ? data.pendingWebsiteUpdates as PendingWebsiteUpdate[] : []);

      const workspace = workspacesRef.current.find(item => item.tenantId === tenantId);
      setShop({
        name: workspace?.tenantName || 'Enterprise Store', phone: '', address: '', gstin: '', businessType: 'Retail & E-Commerce',
        ...(data?.shop as Partial<Shop> | undefined),
      });

      if (typeof data?.taxEnabled === 'boolean') setTaxEnabled(data.taxEnabled);
      if (typeof data?.taxRate === 'number') setTaxRate(data.taxRate);
      setAuditLog(Array.isArray(data?.auditLog) ? data.auditLog as AuditEntry[] : []);
      setLastSyncedAt(typeof data?.lastSyncedAt === 'string' ? data.lastSyncedAt : null);
      setLastBackupAt(typeof data?.lastBackupAt === 'string' ? data.lastBackupAt : null);
      setCloudBackupAt(typeof data?.cloudBackupAt === 'string' ? data.cloudBackupAt : null);
      // Reminders live in the device database; move any older separate copy in once.
      if (Array.isArray(data?.reminders)) {
        setReminders(data.reminders as PosReminder[]);
      } else {
        setReminders(getOfflineCache<PosReminder[]>('pos-calendar', []));
      }
      clearOfflineCache('pos-calendar');

      setStorageMode(mode);
      setLoadedTenantId(tenantId);
      setReady(true);
    } catch {
      if (generation !== tenantLoadGeneration.current) return;
      // Loading failed part-way: state may be empty or from another store, so never auto-save it.
      setStorageLocked(true);
      setStorageMode('localStorage');
      setLoadedTenantId(tenantId);
      setReady(true);
      notify('warning', 'Using backup storage', 'This browser blocked the secure database, so bills are kept in simpler local storage. Export a backup regularly.');
    }
  }, [notify]);

  const auditActor = posSessionMode === 'offline' ? 'Counter · offline login' : 'Counter · online login';
  const recordAudit = React.useCallback((action: AuditAction, summary: string, extra?: { ref?: string; amount?: number }) => {
    setAuditLog(log => appendAudit(log, { action, summary, actor: auditActor, ...extra }));
  }, [auditActor]);

  React.useEffect(() => {
    if (activeTenantId) {
      loadTenantData(activeTenantId);
    }
  }, [activeTenantId, loadTenantData]);

  // 3. Auto-save State to IndexedDB on Changes (debounced to keep 10k+ bill counters responsive)
  const latestPosPayloadRef = React.useRef<Parameters<typeof saveOfflinePosData>[0] | null>(null);
  latestPosPayloadRef.current = { products, deletedProductIds, sales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt };
  React.useEffect(() => {
    if (!ready || !activeTenantId || loadedTenantId !== activeTenantId || storageLocked) return;
    const tenantToSave = activeTenantId;
    const flushSave = () => {
      if (!latestPosPayloadRef.current) return;
      saveOfflinePosData(latestPosPayloadRef.current, tenantToSave)
        .then(mode => setStorageMode(mode))
        .catch(error => notify('error', 'Device storage is full', error instanceof Error ? error.message : 'Free up space or export a backup so no bill is lost.'));
    };
    const timer = window.setTimeout(flushSave, 250);
    const onHide = () => { if (document.visibilityState === 'hidden') flushSave(); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [products, deletedProductIds, sales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt, ready, loadedTenantId, activeTenantId, storageLocked, notify]);

  // Record settings edits in the audit trail (debounced so typing doesn't flood the log)
  const settingsSnapshot = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!ready || loadedTenantId !== activeTenantId) { settingsSnapshot.current = null; return; }
    const { logo: _logo, signatureImage: _signature, ...rest } = shop;
    const snapshot = JSON.stringify({ rest, taxEnabled, taxRate });
    if (settingsSnapshot.current === null) { settingsSnapshot.current = snapshot; return; }
    if (settingsSnapshot.current === snapshot) return;
    const timer = window.setTimeout(() => {
      settingsSnapshot.current = snapshot;
      recordAudit('settings.updated', `Store / tax settings updated (GST ${taxEnabled ? `${taxRate}%` : 'off'})`);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [shop, taxEnabled, taxRate, ready, loadedTenantId, activeTenantId, recordAudit]);

  // Older versions mirrored bills in plain-text localStorage; the encrypted vault is now the only copy.
  React.useEffect(() => { clearOfflineCache('shop-orders'); }, [activeTenantId]);

  // Friendly network status toasts + audit entries when the connection changes
  const previousOnline = React.useRef<boolean | null>(null);
  React.useEffect(() => {
    if (!ready) return;
    if (previousOnline.current === null) {
      previousOnline.current = online;
      return;
    }
    if (previousOnline.current === online) return;
    previousOnline.current = online;
    if (online) {
      notify('success', 'You’re back online', 'Waiting bills will now sync to your cloud workspace on their own.');
      recordAudit('network.online', 'Internet connection restored');
    } else {
      notify('offline', 'You’re offline — keep billing', 'Nothing stops. Every bill is saved and encrypted on this device and syncs once you’re back online.');
      recordAudit('network.offline', 'Internet connection lost; counter continues offline');
    }
  }, [online, ready, notify, recordAudit]);

  /**
   * Website orders: stored encrypted on this device and synced to the customer's
   * own Setting Cloud DB (olaibooks.website_orders). When online, we drain any
   * pending webhook orders from the Main DB inbox, merge them locally, and
   * acknowledge them so Main DB does not retain customer website orders.
   */
  const [websiteOrdersSavedAt, setWebsiteOrdersSavedAt] = React.useState<string | null>(null);
  const websiteOrdersSavedAtRef = React.useRef<string | null>(null);
  websiteOrdersSavedAtRef.current = websiteOrdersSavedAt;
  const refreshWebsiteOrders = React.useCallback(async () => {
    const tenantId = activeTenantId;
    if (!tenantId) return;
    const cached = await loadEncryptedCache<{ items: any[]; deletedIds?: string[]; savedAt: string } | null>('website-orders', null, tenantId).catch(() => null);
    const localItems = cached?.items?.length ? cached.items : remoteWebsiteOrdersRef.current;
    const pendingDeleteIds = new Set(pendingWebsiteUpdatesRef.current.filter(item => item.deleteOrder).map(item => String(item.orderId)));
    const deletedSet = new Set<string>([
      ...(Array.isArray(cached?.deletedIds) ? cached.deletedIds.map(String) : []),
      ...deletedWebsiteOrderIdsRef.current.map(String),
      ...Array.from(pendingDeleteIds),
    ]);
    const deletedList = Array.from(deletedSet).slice(-5000);

    try {
      const data = await ApiClient.get<any>('/orders?limit=100');
      const incoming = (Array.isArray(data?.items) ? data.items : []).filter((o: any) => o?.id && !deletedSet.has(String(o.id)));
      const incomingStatusUpdates: any[] = (Array.isArray(data?.statusUpdates) ? data.statusUpdates : [])
        .filter((u: any) => !u?.orderId || !deletedSet.has(String(u.orderId)));
      const savedAt = new Date().toISOString();

      const deletedChanged = deletedList.length !== (Array.isArray(cached?.deletedIds) ? cached.deletedIds.length : deletedWebsiteOrderIdsRef.current.length);
      const localHadDeleted = localItems.some((prev: any) => prev?.id && deletedSet.has(String(prev.id)));

      let statusChangedCount = 0;
      const statusChangeSummaries: string[] = [];

      if (incoming.length > 0 || incomingStatusUpdates.length > 0 || deletedChanged || localHadDeleted || !cached) {
        // Merge newly fetched inbox orders with existing locally saved website orders.
        const pendingByOrderId = new Map<string, PendingWebsiteUpdate>();
        for (const upd of pendingWebsiteUpdatesRef.current) {
          if (!upd.deleteOrder) pendingByOrderId.set(String(upd.orderId), upd);
        }
        const byId = new Map<string, any>();
        for (const prev of localItems) {
          if (prev?.id && !deletedSet.has(String(prev.id))) byId.set(String(prev.id), prev);
        }
        for (const order of incoming) {
          const id = String(order.id);
          const existing = byId.get(id);
          const pendingUpd = pendingByOrderId.get(id);
          byId.set(id, {
            ...(existing || {}),
            ...order,
            ...(pendingUpd?.orderStatus ? { orderStatus: pendingUpd.orderStatus } : {}),
            ...(pendingUpd?.paymentStatus ? { paymentStatus: pendingUpd.paymentStatus } : {}),
          });
        }
        if (incomingStatusUpdates.length > 0) {
          for (const upd of incomingStatusUpdates) {
            const targetId = String(upd?.orderId || '').trim();
            const targetExt = String(upd?.externalOrderId || '').trim().toLowerCase();
            const targetNum = String(upd?.orderNumber || '').trim().toLowerCase();
            for (const [id, existing] of Array.from(byId.entries())) {
              const ext = String(existing?.externalOrderId || '').trim().toLowerCase();
              const num = String(existing?.orderNumber || '').trim().toLowerCase();
              const strippedNum = num.replace(/^web-/, '');
              const match = (targetId && id === targetId)
                || (targetExt && (ext === targetExt || strippedNum === targetExt || num === targetExt))
                || (targetNum && (num === targetNum || strippedNum === targetNum.replace(/^web-/, '')));
              if (!match) continue;
              const nextOrderStatus = upd?.orderStatus || existing.orderStatus;
              const nextPaymentStatus = upd?.paymentStatus || existing.paymentStatus;
              if (nextOrderStatus !== existing.orderStatus || nextPaymentStatus !== existing.paymentStatus) {
                statusChangedCount += 1;
                statusChangeSummaries.push(`${existing.orderNumber || existing.externalOrderId || id} -> ${[upd?.orderStatus, upd?.paymentStatus].filter(Boolean).join(' · ')}`);
              }
              byId.set(id, {
                ...existing,
                ...(upd?.orderStatus ? { orderStatus: upd.orderStatus } : {}),
                ...(upd?.paymentStatus ? { paymentStatus: upd.paymentStatus } : {}),
                rawPayload: {
                  ...(existing.rawPayload && typeof existing.rawPayload === 'object' ? existing.rawPayload : {}),
                  ...(upd?.paymentMethod ? { paymentMethod: upd.paymentMethod } : {}),
                  ...(upd?.paymentStatus ? { paymentStatus: upd.paymentStatus } : {}),
                },
                statusUpdatedAt: upd?.updatedAt || savedAt,
              });
            }
          }
        }
        const merged = Array.from(byId.values()).sort((a, b) => {
          const da = Date.parse(String(a?.orderDate || a?.createdAt || 0)) || 0;
          const db = Date.parse(String(b?.orderDate || b?.createdAt || 0)) || 0;
          return db - da;
        });

        setWebsiteOrders(merged);
        if (incoming.length > 0 || statusChangedCount > 0) setWebsiteOrdersRevision(v => v + 1);
        if (deletedChanged) setDeletedWebsiteOrderIds(deletedList);
        setWebsiteOrdersLoadedFor(tenantId);
        await saveEncryptedCache('website-orders', { items: merged, deletedIds: deletedList, savedAt }, tenantId);
        clearOfflineCache('orders');
        if (statusChangedCount > 0) {
          notify('info', `${statusChangedCount} website order${statusChangedCount === 1 ? '' : 's'} synced`, statusChangeSummaries.slice(0, 4).join(', '));
        }
      }
      setWebsiteOrdersSavedAt(savedAt);

      // Now that the local encrypted vault holds these orders and status updates, drain them from Main DB inbox.
      const rawFetchedIds = (Array.isArray(data?.items) ? data.items : [])
        .map((o: any) => String(o?.id || '').trim())
        .filter(Boolean);
      const statusEventIds = (Array.isArray(data?.statusUpdates) ? data.statusUpdates : [])
        .map((u: any) => String(u?.eventId || '').trim())
        .filter(Boolean);
      if (rawFetchedIds.length || statusEventIds.length) {
        await ApiClient.post('/orders/acknowledge', { orderIds: rawFetchedIds, statusEventIds }).catch(() => undefined);
      }
    } catch {
      if (cached) {
        if (!remoteWebsiteOrdersRef.current.length && cached.items?.length) {
          setWebsiteOrders(cached.items.filter((o: any) => o?.id && !deletedSet.has(String(o.id))));
        }
        setWebsiteOrdersSavedAt(cached.savedAt || null);
        setWebsiteOrdersLoadedFor(tenantId);
      } else {
        // One-time migration from the old plain-text cache
        const legacy = getOfflineCache<any[]>('orders', []);
        const filteredLegacy = legacy.filter((o: any) => o?.id && !deletedSet.has(String(o.id)));
        if (filteredLegacy.length) setWebsiteOrders(filteredLegacy);
        setWebsiteOrdersLoadedFor(tenantId);
        if (filteredLegacy.length) {
          await saveEncryptedCache('website-orders', { items: filteredLegacy, deletedIds: deletedList, savedAt: new Date().toISOString() }, tenantId).catch(() => undefined);
          clearOfflineCache('orders');
        }
      }
    }
  }, [activeTenantId]);

  React.useEffect(() => {
    if (!ready || loadedTenantId !== activeTenantId) return;
    let cancelled = false;
    setWebsiteOrdersLoadedFor(null);
    loadEncryptedCache<{ items: any[]; deletedIds?: string[]; savedAt: string } | null>('website-orders', null, activeTenantId)
      .then(cached => {
        if (cancelled) return;
        if (cached) {
          const cachedDeleted = Array.isArray(cached.deletedIds) ? cached.deletedIds.map(String) : [];
          const delSet = new Set(cachedDeleted);
          setDeletedWebsiteOrderIds(cachedDeleted);
          setWebsiteOrders((cached.items || []).filter((o: any) => o?.id && !delSet.has(String(o.id))));
          setWebsiteOrdersSavedAt(cached.savedAt || null);
        }
        setWebsiteOrdersLoadedFor(activeTenantId);
        if (posSessionMode === 'online' && navigator.onLine) {
          void refreshWebsiteOrders();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWebsiteOrdersLoadedFor(activeTenantId);
          if (posSessionMode === 'online' && navigator.onLine) void refreshWebsiteOrders();
        }
      });
    return () => { cancelled = true; };
  }, [ready, loadedTenantId, activeTenantId, posSessionMode, refreshWebsiteOrders]);

  React.useEffect(() => {
    if (!activeTenantId || websiteOrdersLoadedFor !== activeTenantId) return;
    void saveEncryptedCache(
      'website-orders',
      { items: remoteWebsiteOrders, deletedIds: deletedWebsiteOrderIds, savedAt: websiteOrdersSavedAtRef.current || new Date().toISOString() },
      activeTenantId,
    ).catch(() => undefined);
  }, [remoteWebsiteOrders, deletedWebsiteOrderIds, websiteOrdersLoadedFor, activeTenantId]);

  React.useEffect(() => {
    if (!ready || loadedTenantId !== activeTenantId) return;
    let cancelled = false;
    setImportedLoadedFor(null);
    loadEncryptedCache<ImportedWebsiteOrder[]>('imported-website-orders', [], activeTenantId)
      .then(items => { if (!cancelled) { setImportedWebsiteOrders(Array.isArray(items) ? items : []); setImportedLoadedFor(activeTenantId); } })
      // If the saved list can't be read, don't mark it loaded: that keeps autosave from overwriting it.
      .catch(() => { if (!cancelled) notify('warning', 'Imported website orders not loaded', 'They are still saved on this device. Reload the app to try again.'); });
    return () => { cancelled = true; };
  }, [ready, loadedTenantId, activeTenantId, notify]);

  React.useEffect(() => {
    // Only save after this workspace's list has loaded, so an empty list never overwrites it.
    if (!activeTenantId || importedLoadedFor !== activeTenantId) return;
    void saveEncryptedCache('imported-website-orders', importedWebsiteOrders, activeTenantId).catch(() => undefined);
  }, [importedWebsiteOrders, importedLoadedFor, activeTenantId]);

  const isImportedOrderId = (orderId: unknown) => String(orderId || '').startsWith('imp-');
  const patchImportedOrder = React.useCallback((orderId: string, patch: Partial<ImportedWebsiteOrder>) => {
    setImportedWebsiteOrders(current => current.map(o => (o.id === orderId ? { ...o, ...patch } : o)));
  }, []);

  // Website orders & live status updates stream in real time via SSE (plus 30s/focus fallback).
  React.useEffect(() => {
    if (!ready || loadedTenantId !== activeTenantId || posSessionMode !== 'online' || !online) return;
    const abort = new AbortController();
    let reconnectTimer: number | undefined;

    const connectStream = async () => {
      try {
        const baseUrl = (process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/+$/, '');
        const token = sessionStorage.getItem('billpilot_jwt_token') || '';
        const res = await fetch(`${baseUrl}/orders/stream`, {
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(activeTenantId ? { 'x-tenant-id': activeTenantId } : {}),
          },
          signal: abort.signal,
        });
        if (!res.ok || !res.body) throw new Error(`Stream ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!abort.signal.aborted) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            if (frame.includes('event: order_update')) {
              void refreshWebsiteOrders();
            }
          }
        }
      } catch {
        // Ignore abort; retry quietly when stream disconnects.
      }
      if (!abort.signal.aborted) {
        reconnectTimer = window.setTimeout(() => { void connectStream(); }, 5000);
      }
    };

    void connectStream();
    const timer = window.setInterval(() => { if (navigator.onLine) void refreshWebsiteOrders(); }, 30000);
    const onVisible = () => { if (document.visibilityState === 'visible' && navigator.onLine) void refreshWebsiteOrders(); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      abort.abort();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [ready, loadedTenantId, activeTenantId, posSessionMode, online, refreshWebsiteOrders]);

  // Alert (sound + message) when a new website order comes in.
  const knownWebsiteOrders = React.useRef<{ tenant: string; ids: Set<string> } | null>(null);
  React.useEffect(() => {
    const ids = new Set(websiteOrders.map(order => String(order.id)));
    const known = knownWebsiteOrders.current;
    if (known && known.tenant === activeTenantId) {
      const fresh = websiteOrders.filter(order => !known.ids.has(String(order.id)) && String(order.orderStatus || 'PENDING').toUpperCase() === 'PENDING');
      if (fresh.length) {
        playNewOrderChime();
        notify('info', `${fresh.length} new website order${fresh.length === 1 ? '' : 's'}`, fresh.map(order => order.orderNumber || order.id).slice(0, 5).join(', '), {
          duration: 12000,
          action: { label: 'Open', onClick: () => { setTab('website-orders'); } },
        });
      }
    }
    knownWebsiteOrders.current = { tenant: activeTenantId, ids };
  }, [websiteOrders, activeTenantId, notify]);

  React.useEffect(() => {
    const refreshOnReconnect = () => { void refreshWebsiteOrders(); };
    window.addEventListener('online', refreshOnReconnect);
    return () => window.removeEventListener('online', refreshOnReconnect);
  }, [refreshWebsiteOrders]);

  // Switch Active Workspace
  const handleSwitchWorkspace = (targetTenantId: string) => {
    setWorkspaceMenuOpen(false);
    if (targetTenantId === activeTenantId) return;

    setActiveTenantId(targetTenantId);
    sessionStorage.setItem('billpilot_active_tenant_id', targetTenantId);
    const targetWp = workspaces.find(w => w.tenantId === targetTenantId);
    setCart([]);
    setDeletedProductIds([]);
    setDeleteProductTarget(null);
    setReady(false);
    notify('info', `Switched to ${targetWp?.tenantName || 'new store'}`, 'Each store keeps its own bills, stock and settings on this device.');
  };

  // Dynamic Categories from Products + Admin added/hidden categories
  const activeProducts = React.useMemo(() => products.filter(product => !product.isArchived), [products]);
  const hiddenCategorySet = React.useMemo(
    () => new Set(industry.hiddenCategories.map(c => c.trim().toLowerCase()).filter(Boolean)),
    [industry.hiddenCategories],
  );

  const categories = React.useMemo(() => {
    const combined = [
      ...industry.extraCategories,
      ...activeProducts.map(p => p.category),
    ].map(c => String(c || '').trim()).filter(Boolean);
    const seen = new Set<string>();
    const list: string[] = [];
    for (const c of combined) {
      const lower = c.toLowerCase();
      if (hiddenCategorySet.has(lower) || seen.has(lower)) continue;
      seen.add(lower);
      list.push(c);
    }
    return ['All items', ...list];
  }, [activeProducts, industry.extraCategories, hiddenCategorySet]);

  React.useEffect(() => {
    if (category !== 'All items' && !categories.some(c => c.toLowerCase() === category.toLowerCase())) {
      setCategory('All items');
    }
  }, [category, categories]);

  const filteredProducts = React.useMemo(() => {
    return activeProducts.filter(p => {
      const catLower = String(p.category || '').trim().toLowerCase();
      if (hiddenCategorySet.has(catLower)) return false;
      const matchCat = category === 'All items' || catLower === category.toLowerCase();
      const matchQuery = p.name.toLowerCase().includes(query.toLowerCase()) || (p.hsn && p.hsn.includes(query));
      return matchCat && matchQuery;
    });
  }, [activeProducts, category, query, hiddenCategorySet]);

  /** Items per category for the category sidebar badges ('all items' = every visible item). */
  const categoryCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    let all = 0;
    for (const p of activeProducts) {
      const catLower = String(p.category || '').trim().toLowerCase();
      if (hiddenCategorySet.has(catLower)) continue;
      all += 1;
      counts.set(catLower, (counts.get(catLower) || 0) + 1);
    }
    counts.set('all items', all);
    return counts;
  }, [activeProducts, hiddenCategorySet]);

  const [nativeModalOpen, setNativeModalOpen] = React.useState(false);
  const [activePlatformTab, setActivePlatformTab] = React.useState<'android' | 'windows' | 'mac' | 'ios'>('android');
  const [nativeDownloads, setNativeDownloads] = React.useState<{
    release: { name: string; url: string } | null;
    downloads: Partial<Record<'windows' | 'mac' | 'android', { name: string; url: string }>>;
    unavailable?: boolean;
  } | null>(null);

  React.useEffect(() => {
    if (!nativeModalOpen) return;
    fetchFreshNativeDownloads()
      .then((d) => setNativeDownloads({ release: d.release ? { name: d.release.name, url: d.release.url || '' } : null, downloads: d.downloads || {}, unavailable: d.unavailable }))
      .catch(() => setNativeDownloads({ release: null, downloads: {}, unavailable: true }));
  }, [nativeModalOpen]);

  const triggerDirectInstall = async () => {
    if (!installPrompt) {
      setToast('This browser does not offer one-click install. Use the browser’s Install app option, or Safari Share → Add to Home Screen on iPhone/iPad.');
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallPrompt(null);
      setToast(choice.outcome === 'accepted' ? 'OlaiBooks app installation started.' : 'Installation dismissed.');
    } catch {
      setToast('The browser could not start installation. Try its Install app option.');
    }
  };

  // Mathematical Totals & Offline GST State Detection
  const resolvedShopState = React.useMemo(
    () => (shop.state ? detectGstState(shop.state) : null) || detectGstState(shop.gstin) || detectGstState(shop.address),
    [shop],
  );
  const customerGstinClean = customerGstin.trim().toUpperCase();
  const customerGstinValid = !customerGstinClean || GSTIN_PATTERN.test(customerGstinClean);
  const resolvedCustomerState = React.useMemo(
    () => (customerState
      ? detectGstState(customerState)
      : (customerGstinClean && GSTIN_PATTERN.test(customerGstinClean) ? detectGstState(customerGstinClean) : resolvedShopState)),
    [customerState, customerGstinClean, resolvedShopState],
  );
  const isInterstateSale = React.useMemo(
    () => isInterstateGst(
      shop.state || shop.gstin || shop.address,
      customerState || (GSTIN_PATTERN.test(customerGstinClean) ? customerGstinClean : undefined),
      shop.gstin,
    ),
    [shop, customerState, customerGstinClean],
  );
  const subtotal = roundMoney(cart.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const isPreorder = features.preorders && /preorder|pre-order|custom stitching|alteration|appointment/i.test(orderType);
  const customisationChargeAmount = isPreorder ? (parseInt(sanitizeIntDigits(customisationCharge), 10) || 0) : 0;
  const grossSubtotal = roundMoney(subtotal + customisationChargeAmount);
  const discountAmount = discountMode === 'percent'
    ? Math.min(grossSubtotal, roundMoney((grossSubtotal * Math.min(100, Math.max(0, discount))) / 100))
    : Math.min(grossSubtotal, roundMoney(Math.max(0, discount)));
  const taxable = roundMoney(grossSubtotal - discountAmount);
  // GST-inclusive prices: the tax is the part of the price above its base
  // value (price × rate / (100 + rate)); exclusive prices add it on top.
  const effectiveTaxEnabled = features.gst && taxEnabled;
  const simpleGstOnly = Boolean(shop.hideGstBreakup);
  const taxInclusive = effectiveTaxEnabled && (Boolean(shop.taxInclusive) || simpleGstOnly);
  const effectiveTaxRate = simpleGstOnly ? 0 : taxRate;
  const gst = effectiveTaxEnabled
    ? roundMoney(taxInclusive ? (taxable * effectiveTaxRate) / (100 + effectiveTaxRate) : (taxable * effectiveTaxRate) / 100)
    : 0;
  const exactTotal = roundMoney(taxInclusive ? taxable : taxable + gst);
  // Bill amount is rounded to the nearest rupee (0.50 and above goes up);
  // the difference prints as "Round Off".
  const total = Math.round(exactTotal);
  const roundOffAmount = roundMoney(total - exactTotal);
  const taxableValue = roundMoney(exactTotal - gst);
  const hasBillableItems = cart.length > 0 || (isPreorder && customisationChargeAmount > 0);
  const effectiveAdvance = isPreorder
    ? roundMoney(Math.min(total, Math.max(0, Number(advanceAmount || 0))))
    : total;
  const preorderBalance = isPreorder ? roundMoney(Math.max(0, total - effectiveAdvance)) : 0;
  const amountCollectedNow = isPreorder ? effectiveAdvance : total;
  const cashChange = typeof cashTendered === 'number' && cashTendered > 0 ? roundMoney(cashTendered - amountCollectedNow) : 0;
  const today = new Date().toDateString();
  const { todaySales, todayRevenue, averageBill } = React.useMemo(() => {
    const list = sales.filter(s => s.status !== 'void' && new Date(s.date).toDateString() === today);
    const rev = list.reduce((sum, sale) => sum + sale.total, 0);
    return { todaySales: list, todayRevenue: rev, averageBill: list.length ? rev / list.length : 0 };
  }, [sales, today]);
  // Dashboard period: today by default, or yesterday / last 7 days / this month.
  const [dashPeriod, setDashPeriod] = React.useState<'today' | 'yesterday' | 'week' | 'month'>('today');
  const [dashTab, setDashTab] = React.useState<'overview' | 'orders' | 'reminders' | 'backup'>('overview');
  const [settingsTab, setSettingsTab] = React.useState<'business' | 'invoice' | 'tax' | 'theme' | 'permissions' | 'security' | 'audit'>('business');
  const [helpTab, setHelpTab] = React.useState<'account' | 'data' | 'backup'>('account');
  const [productsTab, setProductsTab] = React.useState<'active' | 'archived'>('active');
  const inDashPeriod = (value: string | number | Date) => {
    const d = new Date(value);
    const now = new Date();
    if (dashPeriod === 'today') return d.toDateString() === now.toDateString();
    if (dashPeriod === 'yesterday') {
      const y = new Date(now);
      y.setDate(now.getDate() - 1);
      return d.toDateString() === y.toDateString();
    }
    if (dashPeriod === 'week') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      return d >= start;
    }
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  };
  const dashLabel = { today: 'today', yesterday: 'yesterday', week: 'last 7 days', month: 'this month' }[dashPeriod];
  const { dashSales, dashRevenue, dashAverageBill } = React.useMemo(() => {
    const list = sales.filter(s => s.status !== 'void' && inDashPeriod(s.date));
    const rev = list.reduce((sum, sale) => sum + sale.total, 0);
    return { dashSales: list, dashRevenue: rev, dashAverageBill: list.length ? rev / list.length : 0 };
  }, [sales, dashPeriod]); // eslint-disable-line react-hooks/exhaustive-deps
  const todayPaymentTotals = React.useMemo(() => dashSales.reduce<Record<string, number>>((totals, sale) => {
    const key = sale.method || 'Other';
    totals[key] = (totals[key] || 0) + sale.paid;
    return totals;
  }, {}), [dashSales]);
  const topSellingItems = React.useMemo(() => {
    const totals = new Map<string, { name: string; quantity: number; revenue: number }>();
    dashSales.forEach(sale => sale.items.forEach(item => {
      const existing = totals.get(item.productId) || { name: item.name, quantity: 0, revenue: 0 };
      existing.quantity += item.quantity;
      existing.revenue += item.quantity * item.price;
      totals.set(item.productId, existing);
    }));
    return Array.from(totals.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  }, [dashSales]);
  const storageChoice: 'local' | 'cloud' = shop.cloudStorage ?? (cloudDb?.configured ? 'cloud' : 'local');
  const syncMode: 'manual' | 'auto' = shop.cloudSync === 'auto' ? 'auto' : 'manual';
  const cloudActive = storageChoice === 'cloud' && Boolean(cloudDb?.configured);
  const cloudAuto = cloudActive && syncMode === 'auto';
  const pendingSales = React.useMemo(() => (cloudActive ? sales.filter(sale => sale.sync === 'pending') : []), [cloudActive, sales]);
  const pendingCount = pendingSales.length;
  const pushToOwnDatabaseRef = React.useRef<(manual?: boolean) => Promise<boolean>>(async () => false);
  const syncPendingSales = React.useCallback(async (manual = false) => {
    if (syncingSales || !online || !ready || loadedTenantId !== activeTenantId) return;
    if (storageChoice === 'local') {
      if (manual) {
        notify('info', 'Local device only mode', 'Your data stays strictly on this device. Switch to Local + Cloud in Backup & Help if you want to store a copy in Setting Cloud.');
      }
      return;
    }
    if (!cloudDb?.configured) {
      if (manual) {
        notify('info', 'Setting Cloud not connected', 'Main cloud stores login & subscription only. Connect your own Postgres database in Settings or Backup & Help to sync sales & reports.');
      }
      return;
    }
    setSyncingSales(true);
    try {
      const ok = await pushToOwnDatabaseRef.current(manual);
      if (ok) {
        setSyncMessage('All bills, invoices, and reports are compressed & synced to your Setting Cloud database.');
        setSyncAttempt(0);
      } else {
        setSyncAttempt(current => current + 1);
      }
    } finally {
      setSyncingSales(false);
    }
  }, [syncingSales, online, ready, loadedTenantId, activeTenantId, storageChoice, cloudDb?.configured, notify]);

  /** User clicked "Sync" — syncs only to Setting Cloud (client's own Postgres). */
  const requestSync = () => {
    if (storageChoice === 'local') {
      notify(
        'info',
        'Local device only mode',
        'All sales, invoices & reports stay strictly on this device. Switch to Local + Cloud in Backup & Help if you want cloud sync.',
        { duration: 7000, action: { label: 'Open Cloud Settings', onClick: () => { setTab('help'); setHelpTab('backup'); } } },
      );
      return;
    }
    if (!cloudDb?.configured) {
      notify(
        'info',
        'Setting Cloud not connected',
        'Main cloud only stores your account & subscription. Connect your own Postgres database in Backup & Help or Settings → Tax & Excel to store sales, invoices & reports in the cloud.',
        { duration: 8000, action: { label: 'Open Cloud DB', onClick: () => { setTab('help'); setHelpTab('backup'); } } },
      );
      return;
    }
    if (!online) {
      notify(
        'offline',
        'You’re offline right now',
        pendingCount
          ? `${pendingCount} bill${pendingCount === 1 ? ' is' : 's are'} safely saved and encrypted on this device. They will sync to your Setting Cloud database once online.`
          : 'Your data stays safely on this device and will sync to your Setting Cloud database when online.',
        { duration: 7000 },
      );
      recordAudit('sync.blocked_offline', `Sync requested while offline (${pendingCount} waiting)`);
      return;
    }
    if (syncingSales || cloudDbBusy === 'sync') {
      notify('sync', 'Sync already running', 'Compressing and sending data to your Setting Cloud database…');
      return;
    }
    notify('sync', 'Syncing to Setting Cloud…', 'Compressing sales, invoices, and reports for your Postgres database.', { duration: 2500 });
    void syncPendingSales(true);
  };

  // Subscription & access watch: runs all the time, online and offline.
  //  - Offline/online: subscription end date on this device + device clock check.
  //  - Online: the server confirms the account, workspace and subscription;
  //    renewals extend offline access, suspensions/expiry stop it.
  // Locking never deletes saved bills; they stay on this device and sync later.
  React.useEffect(() => {
    if (!authReady || !posSessionMode || !activeTenantId) return;
    let cancelled = false;
    const lock = (reason: 'expired' | 'revoked' | 'session' | 'clock') => {
      if (cancelled) return;
      cancelled = true;
      signOutPosSession();
      router.replace(`/login?next=${encodedRoute}&reason=${reason}`);
    };
    const check = async () => {
      if (cancelled) return;
      const local = checkLocalSubscription();
      if (local !== 'ok') { lock(local); return; }
      if (posSessionMode !== 'online' || !navigator.onLine) return;
      try {
        const me = await ApiClient.get<{ user?: { tenantMemberships?: Array<{ tenantId: string; subscriptionEndsAt?: string; appConfig?: TenantAppConfig | null }> } }>('/auth/me');
        if (cancelled) return;
        const membership = me?.user?.tenantMemberships?.find((m) => m.tenantId === activeTenantId);
        if (!membership) { revokeWorkspaceAccess(activeTenantId); lock('revoked'); return; }
        applyServerSubscription(activeTenantId, membership.subscriptionEndsAt);
        if (membership.appConfig !== undefined) {
          applyServerWorkspaceConfig(activeTenantId, membership.appConfig);
          const nextConfigJson = JSON.stringify(membership.appConfig ?? null);
          setWorkspaces(prev => {
            const current = prev.find(w => w.tenantId === activeTenantId);
            if (current && JSON.stringify(current.appConfig ?? null) === nextConfigJson) return prev;
            return prev.map(w => (w.tenantId === activeTenantId ? { ...w, appConfig: membership.appConfig ?? null } : w));
          });
        }
        if (checkLocalSubscription() === 'expired') lock('expired');
      } catch (error) {
        const message = error instanceof Error ? error.message : '';
        if (/no active subscription|inactive/i.test(message)) { revokeWorkspaceAccess(activeTenantId); lock('revoked'); }
        else if (/401|unauthori[sz]ed/i.test(message)) lock('session');
        // Network/server hiccup: keep billing locally and check again later.
      }
    };
    void check();
    const timer = window.setInterval(() => { void check(); }, 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [authReady, posSessionMode, activeTenantId, router]);

  // Logged in offline and the internet is back: switch to an online session
  // for the same workspace so pending bills sync automatically.
  const upgradeHandlers = React.useRef({ recordAudit, notify });
  upgradeHandlers.current = { recordAudit, notify };
  React.useEffect(() => {
    if (!online || !authReady || posSessionMode !== 'offline') return;
    let cancelled = false;
    let running = false;
    const attempt = async () => {
      if (running) return;
      running = true;
      const upgraded = await upgradeOfflineSessionToOnline();
      running = false;
      if (cancelled || !upgraded) return;
      setPosSessionMode('online');
      upgradeHandlers.current.recordAudit('sync.success', 'Internet is back — switched to online session');
      upgradeHandlers.current.notify('success', 'Back online', 'Account subscription verified online.');
    };
    void attempt();
    // The API can be slow to wake up, so keep retrying while online.
    const timer = window.setInterval(() => { void attempt(); }, 30000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [online, authReady, posSessionMode]);

  React.useEffect(() => {
    if (!cloudAuto || !online || !ready || loadedTenantId !== activeTenantId || pendingCount === 0) return;
    const delay = Math.min(30000, syncAttempt === 0 ? 1000 : 1000 * 2 ** Math.min(syncAttempt, 5));
    const timer = window.setTimeout(() => { void syncPendingSales(); }, delay);
    return () => window.clearTimeout(timer);
  }, [cloudAuto, online, ready, loadedTenantId, activeTenantId, pendingCount, syncAttempt, syncPendingSales]);

  const orderBook = React.useMemo(() => buildOrderBook(sales, websiteOrders), [sales, websiteOrders]);
  const liveSalesCount = React.useMemo(() => sales.reduce((n, s) => (s.deletedAt ? n : n + 1), 0), [sales]);
  const salesAuditRows = React.useMemo<AuditBillRow[]>(() => sales.map(sale => ({
    date: sale.date,
    number: sale.number,
    party: sale.customer,
    partyGstin: sale.customerGstin || undefined,
    description: sale.items.map(item => `${item.name} × ${item.quantity}`).join(', '),
    gst: sale.gst || 0,
    taxable: Math.round(((sale.total || 0) - (sale.gst || 0)) * 100) / 100,
    amount: sale.total,
    paid: sale.paid,
    method: sale.method,
    status: sale.status === 'void' ? `VOID · ${sale.voidReason || 'Cancelled'}` : sale.balanceDue ? 'Balance due' : 'Completed',
  })), [sales]);
  const purchaseAuditRows = React.useMemo<AuditBillRow[]>(() => purchases.map(purchase => ({
    date: purchase.purchaseDate,
    number: purchase.billNumber || purchase.id,
    party: purchase.shopName,
    description: purchase.items.map(item => `${item.name} × ${item.qty}`).join(', '),
    amount: purchase.totalAmount,
    paid: purchase.paymentMethod === 'Credit' ? 0 : purchase.totalAmount,
    method: purchase.paymentMethod,
    status: purchase.paymentMethod === 'Credit' ? 'Credit' : 'Paid',
  })), [purchases]);
  const printAuditReport = (opts: { title: string; kind: 'sales' | 'purchase'; rows: AuditBillRow[]; from: string; to: string; financialYear?: string }) => {
    const { css, html } = buildAuditReportHtml({ ...opts, shop: auditShop });
    try { printA4ReportDocument(opts.title, css, html); }
    catch (error) { setToast(error instanceof Error ? error.message : 'Allow pop-ups to print the report.'); }
  };
  const auditShop = { name: shop.name, address: shop.address, phone: shop.phone, gstin: shop.gstin };
  const recentMonthsLabel = React.useMemo(() => formatRecentMonthsRange(), []);
  const scopedOrderBook = React.useMemo(
    () => filterOrderBook(orderBook, { tab: 'all', query: '', dateScope: orderDateScope }).filter(o => !(o.source === 'shop' && (o.raw as Sale)?.deletedAt)),
    [orderBook, orderDateScope],
  );
  const scopedWebsiteCount = React.useMemo(() => scopedOrderBook.filter(o => o.source === 'website').length, [scopedOrderBook]);
  const scopedShopCount = React.useMemo(() => scopedOrderBook.filter(o => o.source === 'shop').length, [scopedOrderBook]);
  // Typing stays instant: the 16k-order filter follows the search box in the background.
  const deferredOrderSearch = React.useDeferredValue(orderSearch);
  const visibleOrderBook = React.useMemo(
    () => filterOrderBook(orderBook, { tab: orderBookTab, query: deferredOrderSearch, dateScope: orderDateScope }).filter(o => !(o.source === 'shop' && (o.raw as Sale)?.deletedAt)),
    [orderBook, orderBookTab, deferredOrderSearch, orderDateScope],
  );
  const ORDERS_PAGE_SIZE = 50;
  const [orderPage, setOrderPage] = React.useState(0);
  React.useEffect(() => { setOrderPage(0); }, [orderBookTab, orderSearch, orderDateScope]);
  const orderPageCount = Math.max(1, Math.ceil(visibleOrderBook.length / ORDERS_PAGE_SIZE));
  const safeOrderPage = Math.min(orderPage, orderPageCount - 1);
  const pagedOrderBook = visibleOrderBook.slice(safeOrderPage * ORDERS_PAGE_SIZE, (safeOrderPage + 1) * ORDERS_PAGE_SIZE);
  /** Open "⋯" menu of the orders table: row key + screen position. */
  const [orderMenu, setOrderMenu] = React.useState<{ key: string; x: number; y: number; up: boolean } | null>(null);
  const todayWebsiteOrders = websiteOrders.filter(order => new Date(order.orderDate || order.createdAt || 0).toDateString() === today);
  const dashWebsiteOrders = websiteOrders.filter(order => inDashPeriod(order.orderDate || order.createdAt || 0));
  const lowStockProducts = React.useMemo(() => inventory
    .filter(item => item.stock <= (item.lowStockAt ?? (item.unit?.toLowerCase() === 'kg' ? 2 : 5)))
    .map(item => ({ id: item.id, name: item.name, category: item.lastSupplier || 'Catalog & Stock', stock: item.stock, stockUnit: item.unit }))
    .sort((a, b) => a.stock - b.stock), [inventory]);
  // Calendar: pre-order and website deliveries, plus pinned important dates
  const calendarDeliveries = React.useMemo<CalendarDelivery[]>(() => [
    ...sales
      .filter(sale => sale.deliveryDate && sale.status !== 'void')
      .map(sale => ({
        id: `shop:${sale.id}`,
        date: String(sale.deliveryDate).slice(0, 10),
        title: `${sale.number} · ${sale.customer}`,
        subtitle: sale.customisationDescription || sale.items.map(item => `${item.name} × ${item.quantity}`).join(', ') || undefined,
        balanceDue: sale.balanceDue || 0,
        total: sale.total,
        itemCount: sale.items.reduce((n, item) => n + item.quantity, 0),
        source: 'shop' as const,
      })),
    ...websiteOrders
      .filter(order => order?.deliveryDate && !/CANCEL/i.test(String(order.orderStatus || '')))
      .map(order => ({
        id: `web:${order.id}`,
        date: String(order.deliveryDate).slice(0, 10),
        title: `#${order.orderNumber || order.id} · ${order.customer?.name || 'Website customer'}`,
        subtitle: Array.isArray(order.items) ? order.items.map((item: any) => `${item.name} × ${item.quantity}`).join(', ') : undefined,
        balanceDue: String(order.paymentStatus || '').toUpperCase() === 'PAID' ? 0 : Number(order.total) || 0,
        total: Number(order.total) || 0,
        itemCount: Array.isArray(order.items) ? order.items.reduce((n: number, item: any) => n + (Number(item.quantity) || 0), 0) : 0,
        source: 'website' as const,
      })),
  ], [sales, websiteOrders]);
  const todayYmd = new Date().toLocaleDateString('en-CA');
  const upcomingDeliveryCount = calendarDeliveries.filter(d => d.date >= todayYmd && d.date <= new Date(Date.now() + 7 * 86400000).toLocaleDateString('en-CA')).length;
  const pinnedUpcomingCount = reminders.filter(r => (r.important || r.kind === 'important') && new Date(r.startsAt).getTime() >= new Date(new Date().setHours(0, 0, 0, 0)).getTime()).length;

  const upcomingReminders = React.useMemo(() => reminders.filter(reminder => new Date(reminder.startsAt).getTime() >= Date.now()).sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 6), [reminders]);

  const calculate = (left: number, right: number, operator: string) => {
    if (operator === '+') return left + right;
    if (operator === '−') return left - right;
    if (operator === '×') return left * right;
    if (operator === '÷') return right === 0 ? NaN : left / right;
    return right;
  };

  const calculatorPress = (key: string) => {
    if (/^\d$/.test(key) || key === '.' || key === '00') {
      setCalculatorDisplay(current => {
        const value = calculatorReplaceDisplay ? '' : current;
        if (key === '.' && value.includes('.')) return value || '0';
        if (key === '.' && (!value || value === '0')) return '0.';
        if (key === '00') return !value || value === '0' ? '0' : `${value}00`;
        return `${value === '0' ? '' : value}${key}` || '0';
      });
      setCalculatorReplaceDisplay(false);
      if (calculatorAccumulator === null && calculatorHistory) setCalculatorHistory('');
      return;
    }
    if (key === 'C') {
      setCalculatorDisplay('0');
      setCalculatorAccumulator(null);
      setCalculatorOperator(null);
      setCalculatorReplaceDisplay(false);
      setCalculatorHistory('');
      return;
    }
    if (key === '⌫') {
      if (calculatorReplaceDisplay) return;
      setCalculatorDisplay(current => current.length > 1 ? current.slice(0, -1) : '0');
      return;
    }
    const current = Number(calculatorDisplay);
    if (!Number.isFinite(current)) return;
    if (key === '%') {
      const pct = calculatorAccumulator !== null && calculatorOperator
        ? (calculatorAccumulator * current) / 100
        : current / 100;
      setCalculatorDisplay(Number.isFinite(pct) ? String(Number(pct.toFixed(8))) : 'Error');
      setCalculatorReplaceDisplay(false);
      return;
    }
    if (key === '=') {
      if (calculatorAccumulator === null || !calculatorOperator) return;
      const result = calculate(calculatorAccumulator, current, calculatorOperator);
      setCalculatorHistory(`${calculatorAccumulator} ${calculatorOperator} ${current} =`);
      setCalculatorDisplay(Number.isFinite(result) ? String(Number(result.toFixed(8))) : 'Error');
      setCalculatorAccumulator(null);
      setCalculatorOperator(null);
      setCalculatorReplaceDisplay(true);
      return;
    }
    if (calculatorAccumulator !== null && calculatorOperator && !calculatorReplaceDisplay) {
      const result = calculate(calculatorAccumulator, current, calculatorOperator);
      if (!Number.isFinite(result)) {
        setCalculatorDisplay('Error');
        setCalculatorAccumulator(null);
        setCalculatorOperator(null);
        setCalculatorReplaceDisplay(true);
        return;
      }
      setCalculatorAccumulator(result);
      setCalculatorDisplay(String(Number(result.toFixed(8))));
    } else {
      setCalculatorAccumulator(current);
    }
    setCalculatorOperator(key);
    setCalculatorReplaceDisplay(true);
  };

  const addReminder = (event: React.FormEvent) => {
    event.preventDefault();
    if (!reminderTitle.trim() || !reminderDate) return;
    setReminders(current => [...current, { id: makeId(), title: reminderTitle.trim(), startsAt: new Date(reminderDate).toISOString(), note: reminderNote.trim() }].sort((a, b) => a.startsAt.localeCompare(b.startsAt)));
    setReminderTitle('');
    setReminderDate('');
    setReminderNote('');
    setToast('Reminder saved on this device.');
  };

  /** Total quantity of a product across all its cart lines (variants count together for stock). */
  const cartQtyOf = (productId: string, lines: LineItem[] = cart) => lines.filter(item => item.productId === productId).reduce((sum, item) => sum + item.quantity, 0);

  /** Adds a line chosen in the options popup (variant / add-ons / note). */
  const addConfiguredLine = (p: Product, chosen: ConfiguredItem) => {
    // Products sell without a stock limit; stock is kept only for inventory items.
    const addonKey = chosen.addons.map(a => a.name).join('|');
    setCart(prev => {
      const same = prev.find(item => item.productId === p.id && item.lineId && item.name === chosen.displayName && (item.note || '') === chosen.note && (item.addons || []).map(a => a.name).join('|') === addonKey);
      if (same) return prev.map(item => item === same ? { ...item, quantity: item.quantity + chosen.quantity } : item);
      return [...prev, {
        productId: p.id,
        lineId: makeId(),
        name: chosen.displayName,
        quantity: chosen.quantity,
        price: chosen.unitPrice,
        hsn: p.hsn,
        unit: p.stockUnit || 'pcs',
        ...(chosen.variant ? { variant: chosen.variant.name } : {}),
        ...(chosen.addons.length ? { addons: chosen.addons } : {}),
        ...(chosen.note ? { note: chosen.note } : {}),
      }];
    });
    setOptionsProduct(null);
  };

  const addToCart = (p: Product) => {
    if (features.variants && (p.variants?.length || p.addons?.length || p.choices?.length)) {
      setOptionsProduct(p);
      return;
    }
    const step = p.stockUnit?.toLowerCase() === 'kg' ? 0.1 : 1;
    setCart(prev => {
      const existing = prev.find(item => item.productId === p.id && !item.lineId);
      if (existing) {
        return prev.map(item => item === existing ? { ...item, quantity: item.quantity + step } : item);
      }
      return [...prev, { productId: p.id, name: billItemName(p.name, p.weight), quantity: step, price: p.price, hsn: p.hsn, unit: p.stockUnit || 'pcs' }];
    });
  };

  /** Changes one cart line's quantity. `key` is the line key (lineId, or productId for plain lines). */
  const setQuantity = (key: string, delta: number) => {
    const line = cart.find(item => lineKeyOf(item) === key);
    const product = products.find(item => item.id === (line?.productId ?? key));
    const step = product?.stockUnit?.toLowerCase() === 'kg' ? 0.1 : 1;
    setCart(prev => prev.map(item => {
      if (lineKeyOf(item) !== key) return item;
      const nextQuantity = Math.round((item.quantity + delta * step) * 1000) / 1000;
      return { ...item, quantity: nextQuantity };
    }).filter(item => item.quantity > 0));
  };

  // Petpooja-style Hold / Running Tables & KOT helpers
  const holdCurrentBill = (printKotToo = false) => {
    if (!hasBillableItems) {
      notify('warning', 'Cart is empty', 'Add items before putting a bill on hold.');
      return;
    }
    const label = (tableNumber.trim() ? `Table ${tableNumber.trim()}` : customer.trim()) || `${orderType} #${heldOrders.length + 1}`;
    const held: HeldOrder = {
      id: makeId(),
      label,
      createdAt: new Date().toISOString(),
      orderType,
      tableNumber: tableNumber.trim() || undefined,
      customer: customer.trim(),
      phone: phone.trim(),
      note: note.trim(),
      ...(deliveryDate ? { deliveryDate } : {}),
      ...(customerAddress.trim() ? { deliveryAddress: customerAddress.trim() } : {}),
      ...(customisationDescription.trim() ? { customisationDescription: customisationDescription.trim() } : {}),
      ...(customisationChargeAmount > 0 ? { customisationCharge: customisationChargeAmount } : {}),
      ...(customisationImage ? { customisationImage } : {}),
      ...(isPreorder && advanceAmount !== '' ? { advanceAmount } : {}),
      items: cart,
      discount,
      discountMode,
      websiteOrderId: billingWebsiteOrderId || undefined,
    };
    if (printKotToo) {
      // Running tables: send the kitchen only what is new since the last KOT.
      const newLines = held.items
        .map(item => ({ ...item, quantity: Math.round((item.quantity - (item.kotQty || 0)) * 1000) / 1000 }))
        .filter(item => item.quantity > 0);
      if (newLines.length) {
        const isAddOn = held.items.some(item => (item.kotQty || 0) > 0);
        try {
          printKitchenOrderTicket({
            orderNumber: label,
            orderDate: new Date().toISOString(),
            customer: { name: held.customer || 'Walk-in' },
            orderType: held.orderType,
            tableNumber: held.tableNumber,
            items: newLines,
            note: held.note,
            ...(isAddOn ? { kotTitle: 'ADDED ITEMS' } : {}),
          }, { paperWidth, shopName: shop.name });
        } catch {
          /* ignore popup */
        }
        recordAudit('kot.printed', `${label}: ${newLines.length} line(s) sent to kitchen${isAddOn ? ' (added items)' : ''}`);
        held.items = held.items.map(item => ({ ...item, kotQty: item.quantity }));
      } else {
        notify('info', 'Kitchen already has everything', 'No new items since the last KOT.');
      }
    }
    setHeldOrders(prev => [held, ...prev]);
    setCart([]);
    setCustomer('');
    setPhone('');
    setNote('');
    setTableNumber('');
    setCustomerAddress('');
    setDeliveryDate('');
    setCustomisationDescription('');
    setCustomisationCharge('');
    setCustomisationImage('');
    setAdvanceAmount('');
    setDiscount(0);
    setCashTendered('');
    setBillingWebsiteOrderId(null);
    setBillingWebsiteOrderNumber(null);
    setMobileCartOpen(false);
    notify('success', `Saved "${label}"`, 'Recall it anytime from the Running / Held bar at the top.');
  };

  const resumeHeldOrder = (heldId: string) => {
    const target = heldOrders.find(h => h.id === heldId);
    if (!target) return;
    if (cart.length) {
      const autoHold: HeldOrder = {
        id: makeId(),
        label: (tableNumber.trim() ? `Table ${tableNumber.trim()}` : customer.trim()) || `${orderType} #${heldOrders.length + 1}`,
        createdAt: new Date().toISOString(),
        orderType,
        tableNumber: tableNumber.trim() || undefined,
        customer: customer.trim(),
        phone: phone.trim(),
        note: note.trim(),
        ...(deliveryDate ? { deliveryDate } : {}),
        ...(customerAddress.trim() ? { deliveryAddress: customerAddress.trim() } : {}),
        ...(customisationDescription.trim() ? { customisationDescription: customisationDescription.trim() } : {}),
        ...(customisationChargeAmount > 0 ? { customisationCharge: customisationChargeAmount } : {}),
        ...(customisationImage ? { customisationImage } : {}),
        ...(isPreorder && advanceAmount !== '' ? { advanceAmount } : {}),
        items: cart,
        discount,
        discountMode,
        websiteOrderId: billingWebsiteOrderId || undefined,
      };
      setHeldOrders(prev => [autoHold, ...prev.filter(h => h.id !== heldId)]);
    } else {
      setHeldOrders(prev => prev.filter(h => h.id !== heldId));
    }
    setCart(target.items);
    setOrderType(target.orderType || industry.orderTypes[0] || 'Counter sale');
    setTableNumber(target.tableNumber || '');
    setCustomer(target.customer || '');
    setPhone(target.phone || '');
    setNote(target.note || '');
    setDeliveryDate(target.deliveryDate || '');
    setCustomerAddress(target.deliveryAddress || '');
    setCustomisationDescription(target.customisationDescription || '');
    setCustomisationCharge(target.customisationCharge ? String(Math.round(target.customisationCharge)) : '');
    setCustomisationImage(target.customisationImage || '');
    setAdvanceAmount(target.advanceAmount ?? '');
    setDiscount(target.discount || 0);
    setDiscountMode(target.discountMode || 'flat');
    setCashTendered('');
    setBillingWebsiteOrderId(target.websiteOrderId || null);
    setBillingWebsiteOrderNumber(null);
    setTab('billing');
    notify('info', `Resumed "${target.label}"`, 'Add more items or complete the bill.');
  };

  const discardHeldOrder = (heldId: string) => {
    setHeldOrders(prev => prev.filter(h => h.id !== heldId));
  };

  /** Kitchen note on one cart line. A noted line no longer merges with plain lines. */
  const setLineNote = (key: string, value: string) => {
    setCart(prev => prev.map(item => lineKeyOf(item) === key ? { ...item, lineId: item.lineId || makeId(), note: value.trim() || undefined } : item));
  };

  /**
   * Deletes a shop bill for good: off this device now, off the cloud copy on
   * the next sync (purge queue, so a cloud download cannot bring it back), and
   * out of every total. To keep a bill in history, use Cancel instead.
   * - The LATEST bill of the current financial year (a wrong bill just made):
   *   its number goes to the next bill (delete 10 → next bill is 10).
   * - An older bill: later numbers already exist, so its number is not reused
   *   and the series has a gap (the user is warned first).
   */
  const deleteSale = (saleId: string) => {
    const target = sales.find(s => s.id === saleId);
    if (!target) return;
    const series = shop.billSeries || DEFAULT_BILL_SERIES;
    const targetDate = new Date(target.date);
    const sameFy = financialYearStart(targetDate) === financialYearStart(new Date());
    const others = [
      ...salesRef.current.filter(s => s.id !== saleId),
      ...issuedBillNumbers.current.filter(n => n.number !== target.number),
    ];
    const numberReusable = sameFy && !Number.isNaN(targetDate.getTime()) && nextBillNumber(series, others, targetDate) === target.number;
    const question = numberReusable
      ? `Delete bill ${target.number} (${money(target.total)})?\n\nIt is your latest bill, so it is erased and your next bill will use number ${target.number} again.`
      : `Delete bill ${target.number} (${money(target.total)}) permanently?\n\nLater bills already exist, so number ${target.number} cannot be used again and will be missing from your bill series. For GST, Cancel is usually better: it keeps the number in history.`;
    if (!window.confirm(question)) return;
    purgedSaleIdsRef.current.add(saleId);
    savePurgedSaleIds(activeTenantId);
    if (numberReusable) releaseBillNumber(target.number);
    setSales(current => current.filter(s => s.id !== saleId));
    recordAudit('sale.voided', `${target.number} deleted permanently${numberReusable ? ' (latest bill, number reused)' : ''}`, { ref: target.number, amount: target.total });
    notify('success', `Bill ${target.number} deleted`, numberReusable
      ? `Your next bill will be ${target.number}.${cloudActive ? ' Removed from your cloud on the next sync.' : ''}`
      : `Removed from Orders and all totals${cloudActive ? ', and from your cloud on the next sync' : ''}.`);
  };

  // One-time cleanup: bills deleted before deletes became permanent were kept as
  // hidden "deleted" records. Clear them from this device and queue them for the cloud.
  const legacyDeleteCleaned = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!ready || loadedTenantId !== activeTenantId || legacyDeleteCleaned.current === activeTenantId) return;
    legacyDeleteCleaned.current = activeTenantId;
    const stale = salesRef.current.filter(s => s.deletedAt).map(s => s.id);
    if (!stale.length) return;
    for (const id of stale) purgedSaleIdsRef.current.add(id);
    savePurgedSaleIds(activeTenantId);
    const staleSet = new Set(stale);
    setSales(current => current.filter(s => !staleSet.has(s.id)));
    recordAudit('settings.updated', `Cleared ${stale.length} previously deleted bill record(s) from this device`);
  }, [ready, loadedTenantId, activeTenantId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Deletes an imported or synced website order (and removes synced orders on the server). */
  const deleteWebsiteOrder = React.useCallback(async (orderId: string, label: string, totalAmount?: number): Promise<boolean> => {
    if (isImportedOrderId(orderId)) {
      if (!window.confirm(`Delete imported order ${label}?\n\nIt will be removed from this device.`)) return false;
      setImportedWebsiteOrders(current => current.filter(o => o.id !== orderId));
      setDeletedWebsiteOrderIds(prev => Array.from(new Set([...prev, orderId])).slice(-5000));
      notify('success', `Order ${label} deleted`, 'Removed from the imported orders on this device.');
      return true;
    }

    const amountHint = typeof totalAmount === 'number' && Number.isFinite(totalAmount) ? ` (${money(totalAmount)})` : '';
    if (!window.confirm(`Delete website order ${label}${amountHint}?\n\nIt will be removed from Website Orders and All Orders.`)) return false;

    setWorkingWebsiteOrderId(orderId);
    const nextDeletedIds = Array.from(new Set([...deletedWebsiteOrderIdsRef.current, orderId])).slice(-5000);
    setDeletedWebsiteOrderIds(nextDeletedIds);
    setWebsiteOrders(current => {
      const next = current.filter(o => String(o.id) !== orderId);
      void saveEncryptedCache('website-orders', { items: next, deletedIds: nextDeletedIds, savedAt: new Date().toISOString() }, activeTenantId).catch(() => undefined);
      return next;
    });
    setPendingWebsiteUpdates(prev => prev.filter(item => item.orderId !== orderId));
    recordAudit('website_order.deleted', `Website order ${label} deleted`, { ref: label, ...(typeof totalAmount === 'number' ? { amount: totalAmount } : {}) });

    if (!online || posSessionMode !== 'online') {
      setPendingWebsiteUpdates(prev => [...prev.filter(item => item.orderId !== orderId), { id: makeId(), orderId, deleteOrder: true, createdAt: new Date().toISOString() }]);
      setWorkingWebsiteOrderId(null);
      notify('offline', `Order ${label} deleted locally`, 'It will also be removed from the server once internet returns.');
      return true;
    }

    try {
      await ApiClient.delete(`/orders/${orderId}`);
      notify('success', `Order ${label} deleted`, 'Removed from Website Orders and All Orders.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/not found|404/i.test(msg)) {
        notify('success', `Order ${label} deleted`, 'Removed from Website Orders and All Orders.');
      } else {
        setPendingWebsiteUpdates(prev => [...prev.filter(item => item.orderId !== orderId), { id: makeId(), orderId, deleteOrder: true, createdAt: new Date().toISOString() }]);
        notify('warning', `Order ${label} removed locally`, msg || 'Will retry deleting from the server shortly.');
      }
    } finally {
      setWorkingWebsiteOrderId(null);
    }
    return true;
  }, [activeTenantId, money, notify, online, posSessionMode, recordAudit]);

  const [selectedWebsiteOrderIds, setSelectedWebsiteOrderIds] = React.useState<string[]>([]);
  const deleteWebsiteOrdersBatch = React.useCallback(async (orderIds: string[], description: string) => {
    const uniqueIds = Array.from(new Set(orderIds.map(String))).filter(Boolean);
    if (!uniqueIds.length) return;
    if (!window.confirm(`Delete ${uniqueIds.length} ${description}?\n\nThey will be removed from this device, Setting Cloud DB, and Main DB inbox.`)) return;

    const importedIds = new Set(uniqueIds.filter(id => isImportedOrderId(id)));
    const syncedIds = uniqueIds.filter(id => !importedIds.has(id));
    const removeSet = new Set(uniqueIds);

    if (importedIds.size) {
      setImportedWebsiteOrders(current => current.filter(o => !importedIds.has(o.id)));
    }
    const nextDeletedIds = Array.from(new Set([...deletedWebsiteOrderIdsRef.current, ...uniqueIds])).slice(-5000);
    setDeletedWebsiteOrderIds(nextDeletedIds);
    if (syncedIds.length) {
      setWebsiteOrders(current => {
        const next = current.filter(o => !removeSet.has(String(o.id)));
        void saveEncryptedCache('website-orders', { items: next, deletedIds: nextDeletedIds, savedAt: new Date().toISOString() }, activeTenantId).catch(() => undefined);
        return next;
      });
      setPendingWebsiteUpdates(prev => prev.filter(item => !removeSet.has(String(item.orderId))));
    }
    setSelectedWebsiteOrderIds(prev => prev.filter(id => !removeSet.has(id)));
    setWebsiteOrdersRevision(v => v + 1);
    recordAudit('website_order.deleted', `Bulk deleted ${uniqueIds.length} website order(s)`, { ref: `${uniqueIds.length} orders` });

    if (syncedIds.length && online && posSessionMode === 'online') {
      await Promise.allSettled(syncedIds.map(id => ApiClient.delete(`/orders/${id}`)));
    } else if (syncedIds.length) {
      setPendingWebsiteUpdates(prev => [
        ...prev.filter(item => !removeSet.has(String(item.orderId))),
        ...syncedIds.map(orderId => ({ id: makeId(), orderId, deleteOrder: true, createdAt: new Date().toISOString() })),
      ]);
    }
    notify('success', `${uniqueIds.length} website order${uniqueIds.length === 1 ? '' : 's'} deleted`, 'Removed from Website Orders and synced to Setting Cloud.');
  }, [activeTenantId, notify, online, posSessionMode, recordAudit]);

  const voidSale = (saleId: string) => {
    const target = sales.find(s => s.id === saleId);
    if (!target || target.status === 'void') return;
    const reason = window.prompt(`Cancel bill ${target.number} (${money(target.total)})?\nEnter the reason:`, '');
    if (reason === null) return;
    if (!reason.trim()) { notify('warning', 'Reason needed', 'Enter why this bill is being cancelled.'); return; }
    const at = new Date().toISOString();
    setSales(current => current.map(s => s.id === saleId ? { ...s, status: 'void', voidReason: reason.trim(), voidedAt: at, sync: 'pending' } : s));
    recordAudit('sale.voided', `${target.number} cancelled · ${reason.trim()}`, { ref: target.number, amount: target.total });
    notify('success', `Bill ${target.number} cancelled`, 'It stays in history but is not counted in sales.');
  };

  const runningTables = React.useMemo<RunningTable[]>(() => heldOrders
    .filter(order => order.tableNumber)
    .map(order => ({
      id: order.id,
      tableNumber: order.tableNumber!,
      amount: order.items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      itemCount: order.items.length,
      createdAt: order.createdAt,
      unsentKot: order.items.filter(item => item.quantity > (item.kotQty || 0)).length,
    })), [heldOrders]);

  /** Tap a table: open its running order, or start a new dine-in bill for it. */
  const openTable = (table: string) => {
    const running = heldOrders.find(order => order.tableNumber === table);
    setShowTables(false);
    if (running) { resumeHeldOrder(running.id); return; }
    if (cart.length && tableNumber.trim() !== table) holdCurrentBill(false);
    setOrderType(industry.orderTypes.find(type => /dine/i.test(type)) || industry.orderTypes[0] || 'Dine-in');
    setTableNumber(table);
    setTab('billing');
  };

  const updateWebsiteOrderStatus = React.useCallback(async (
    orderId: string,
    orderStatus: PendingWebsiteUpdate['orderStatus'],
    paymentStatus?: PendingWebsiteUpdate['paymentStatus'],
  ) => {
    if (String(orderId).startsWith('imp-')) {
      // Imported from a file: there is no website to notify, just update it here.
      setImportedWebsiteOrders(current => current.map(o => (o.id === orderId ? { ...o, ...(orderStatus ? { orderStatus } : {}), ...(paymentStatus ? { paymentStatus } : {}) } : o)));
      notify('success', 'Order updated', `Status: ${orderStatus || ''}${paymentStatus ? ` · ${paymentStatus}` : ''}`);
      return;
    }
    setWorkingWebsiteOrderId(orderId);
    // Update local cached website order immediately so UI reflects the work offline & in Setting Cloud
    setWebsiteOrders(current => {
      const next = current.map(o => o.id === orderId ? { ...o, ...(orderStatus ? { orderStatus } : {}), ...(paymentStatus ? { paymentStatus } : {}) } : o);
      void saveEncryptedCache('website-orders', { items: next, deletedIds: deletedWebsiteOrderIdsRef.current, savedAt: new Date().toISOString() }, activeTenantId).catch(() => undefined);
      return next;
    });
    setWebsiteOrdersRevision(v => v + 1);

    if (!online || posSessionMode !== 'online') {
      notify('offline', 'Order updated locally', 'Saved on this device and queued for Setting Cloud sync.');
      setWorkingWebsiteOrderId(null);
      return;
    }
    try {
      const updated = await ApiClient.patch<any>(`/orders/${orderId}/status`, { ...(orderStatus ? { orderStatus } : {}), ...(paymentStatus ? { paymentStatus } : {}) });
      setWebsiteOrders(current => {
        const next = current.map(o => o.id === orderId ? updated : o);
        void saveEncryptedCache('website-orders', { items: next, deletedIds: deletedWebsiteOrderIdsRef.current, savedAt: new Date().toISOString() }, activeTenantId).catch(() => undefined);
        return next;
      });
      notify('success', 'Website order updated', `Status: ${orderStatus || updated.orderStatus}${paymentStatus ? ` · ${paymentStatus}` : ''}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/not found|404/i.test(msg)) {
        // Order already drained from Main DB into local device & Setting Cloud
        notify('success', 'Website order updated', `Status: ${orderStatus || ''}${paymentStatus ? ` · ${paymentStatus}` : ''}`);
      } else {
        setPendingWebsiteUpdates(prev => [...prev, { id: makeId(), orderId, orderStatus, paymentStatus, createdAt: new Date().toISOString() }]);
        notify('warning', 'Saved locally', msg || 'Will retry syncing status shortly.');
      }
    } finally {
      setWorkingWebsiteOrderId(null);
    }
  }, [activeTenantId, online, posSessionMode, notify]);

  /**
   * 1-click bill for a website or imported order. The bill is made in the
   * shop's own series at the moment it is billed (next number in the queue),
   * and saved with the shop's bills, so website and counter bills never share
   * or skip a number. Billing the same order again reopens its bill.
   */
  const generateWebsiteCloudInvoice = React.useCallback(async (order: any) => {
    const orderId = String(order?.id || '');
    const existing = salesRef.current.find(s => s.websiteOrderId === orderId && s.status !== 'void');
    let bill: Sale;
    if (existing) {
      bill = existing;
    } else {
      const printable = websiteOrderToPrintableSale(order);
      const at = new Date();
      const number = allocateBillNumber(at);
      const exactTotal = Number(printable.total || 0);
      const total = Math.round(exactTotal);
      bill = {
        id: makeId(),
        number,
        date: at.toISOString(),
        customer: printable.customer || 'Website customer',
        phone: printable.phone || '',
        items: printable.items.map(item => ({
          productId: String(item.productId || makeId()),
          name: item.name,
          quantity: Number(item.quantity) || 1,
          price: Number(item.price) || 0,
          ...(item.hsn ? { hsn: item.hsn } : {}),
          ...(item.unit ? { unit: item.unit } : {}),
        })),
        subtotal: printable.subtotal,
        discount: printable.discount,
        taxRate: printable.taxRate,
        gst: printable.gst,
        ...(printable.taxInclusive ? { taxInclusive: true } : {}),
        ...(printable.deliveryCharge ? { deliveryCharge: printable.deliveryCharge } : {}),
        ...(printable.convenienceFee ? { convenienceFee: printable.convenienceFee } : {}),
        ...(printable.deliveryDate ? { deliveryDate: printable.deliveryDate } : {}),
        total,
        paid: printable.paid ? total : 0,
        method: printable.method,
        note: `Website Order ${order?.orderNumber || orderId}`.trim(),
        pickup: '',
        orderType: printable.orderType,
        ...(printable.customerAddress ? { customerAddress: printable.customerAddress, deliveryAddress: printable.customerAddress } : {}),
        ...(printable.customerGstin ? { customerGstin: printable.customerGstin } : {}),
        websiteOrderId: orderId,
        sync: 'pending',
      };
      const newBill = bill;
      setSales(current => [newBill, ...current.filter(s => s.id !== newBill.id)]);
      void saveInvoiceToLaptop(newBill);
    }
    setInvoiceViewer({ sale: bill, mode: 'thermal', title: `Bill · ${bill.number}` });
    if (isImportedOrderId(orderId)) return;

    // Website order marked as invoiced locally; Main Cloud does not store invoices.
    if (isImportedOrderId(orderId)) return;
    notify('success', `Bill ${bill.number} ready`, 'Saved on this device (and Setting Cloud if connected).');
  }, [invoiceTemplate, notify, shop.billSeries]); // eslint-disable-line react-hooks/exhaustive-deps

  const billWebsiteOrderInPos = (order: any) => {
    const orderItems = Array.isArray(order?.items) ? order.items : [];
    const mappedCart: LineItem[] = orderItems.map((item: any) => {
      const matched = products.find(p =>
        (item.productId && p.id === item.productId) ||
        (item.sku && p.hsn && p.hsn === item.sku) ||
        p.name.toLowerCase() === String(item.name || '').toLowerCase()
      );
      return {
        productId: matched?.id || String(item.productId || item.id || makeId()),
        name: String(item.name || matched?.name || 'Website item'),
        quantity: Number(item.quantity || 1),
        price: Number(item.unitPrice ?? item.price ?? matched?.price ?? 0),
        hsn: item.sku || matched?.hsn || '',
        unit: matched?.stockUnit || 'pcs',
      };
    });
    setCart(mappedCart);
    setCustomer(String(order?.customer?.name || 'Website customer'));
    setPhone(String(order?.customer?.phone || order?.customer?.mobile || ''));
    const sent = (order?.rawPayload && typeof order.rawPayload === 'object' ? order.rawPayload : {}) as Record<string, any>;
    setNote([`Website Order ${order?.orderNumber || ''}`.trim(), sent.notes, sent.deliveryDate ? `Deliver ${sent.deliveryDate}${sent.deliverySlot ? ` ${sent.deliverySlot}` : ''}` : ''].filter(Boolean).join(' · '));
    const sentAddress = sent.shippingAddress || [sent.customer?.address, sent.customer?.city, sent.customer?.pincode].filter(Boolean).join(', ');
    if (sentAddress) setCustomerAddress(sentAddress);
    setOrderType(industry.orderTypes.find(t => /delivery|takeaway/i.test(t)) || industry.orderTypes[0] || 'Counter sale');
    setDiscount(Number(order?.discountTotal || 0));
    setDiscountMode('flat');
    setCashTendered('');
    setBillingWebsiteOrderId(String(order.id));
    setBillingWebsiteOrderNumber(String(order.orderNumber || order.id));
    setTab('billing');
    notify('info', `Loaded ${order?.orderNumber || 'website order'} into billing`, 'Review items, collect payment, and complete the bill.');
  };

  // Complete & Save Bill Offline
  /** Opens the checkout popup at the first step that still needs input. */
  const openCheckout = (step?: 'customer' | 'delivery' | 'payment') => {
    const phoneOk = phone.replace(/\D/g, '').length >= 10;
    const first = step
      || (!customer.trim() || !phoneOk || !customerGstinValid ? 'customer'
        : isPreorder && !deliveryDate ? 'delivery'
        : 'payment');
    setCheckoutStep(first);
    setCheckoutOpen(true);
  };

  const finishSale = async () => {
    if (!hasBillableItems || saleInProgress.current) return;
    if (isPreorder && (!customer.trim() || phone.replace(/\D/g, '').length < 10)) {
      notify('warning', 'Customer details needed', 'A pre-order needs the customer name and a 10-digit phone number.');
      openCheckout('customer');
      return;
    }
    if (!customerGstinValid) {
      notify('warning', 'Check the customer GSTIN', 'A GSTIN has 15 characters, like 33ABCDE1234F1Z5. Fix it or leave it empty for a B2C bill.');
      return;
    }
    if (isPreorder && !deliveryDate) {
      notify('warning', 'Select delivery date', 'Choose the delivery date for this preorder sale.');
      return;
    }
    const isSplit = method === 'Split';
    if (isSplit && amountCollectedNow > 0 && (splitParts.length < 1 || Math.abs(splitRemaining(amountCollectedNow, splitParts)) >= 0.01)) {
      notify('warning', 'Split payment doesn’t match the amount collected', `Enter amounts that add up to ${money(amountCollectedNow)}.`);
      return;
    }
    saleInProgress.current = true;
    setSavingSale(true);
    const date = new Date().toISOString();
    const effectiveMethodLabel = amountCollectedNow === 0 ? 'Unpaid (On Delivery)' : isSplit ? describePayments(splitParts, money) : method;
    // Unique, consecutive per-day invoice series (GST Rule 46: ≤16 chars, unique per financial year)
    // Financial-year series: continues the shop's format, back to 1 every 1 April.
    const number = allocateBillNumber(new Date(date));
    const linkedWebsiteId = billingWebsiteOrderId || undefined;
    const cleanAddr = customerAddress.trim();
    const cleanCustomDesc = customisationDescription.trim();
    const sale: Sale = {
      id: makeId(),
      number,
      date,
      ...(isPreorder ? { orderDate: todayIsoDate, deliveryDate } : {}),
      customer: customer.trim() || 'Walk-in customer',
      phone: phone.trim(),
      items: cart,
      subtotal,
      discount: discountAmount,
      taxRate: taxEnabled ? taxRate : 0,
      gst,
      ...(taxInclusive ? { taxInclusive: true } : {}),
      total,
      paid: amountCollectedNow,
      ...(isPreorder ? { advanceAmount: effectiveAdvance, balanceDue: preorderBalance } : {}),
      method: amountCollectedNow === 0 ? 'Unpaid (Book)' : isSplit ? 'Split' : method,
      ...(isSplit && amountCollectedNow > 0 ? { payments: splitParts } : {}),
      note: note.trim(),
      pickup: deliveryDate || pickup,
      orderType,
      ...(industry.key === 'restaurant' && tableNumber.trim() ? { tableNumber: tableNumber.trim() } : {}),
      ...(resolvedCustomerState ? { placeOfSupply: `${resolvedCustomerState.name} (${resolvedCustomerState.code})` } : {}),
      isInterstate: isInterstateSale,
      ...(customerGstinClean ? { customerGstin: customerGstinClean } : {}),
      ...(cleanAddr ? { customerAddress: cleanAddr, deliveryAddress: cleanAddr } : {}),
      ...(cleanCustomDesc ? { customisationDescription: cleanCustomDesc } : {}),
      ...(customisationChargeAmount > 0 ? { customisationCharge: customisationChargeAmount } : {}),
      ...(customisationImage ? { customisationImage } : {}),
      ...(linkedWebsiteId ? { websiteOrderId: linkedWebsiteId } : {}),
      sync: 'pending',
    };
    const nextAudit = appendAudit(auditLog, {
      action: 'sale.created',
      summary: `${number} · ${sale.customer} · ${sale.items.length} item${sale.items.length === 1 ? '' : 's'} · ${effectiveMethodLabel}`,
      actor: auditActor,
      ref: number,
      amount: amountCollectedNow,
    });

    const nextSales = [sale, ...sales];
    // Products have no stock: a sale doesn't change the product list.
    const nextProducts = products;

    try {
      const mode = await saveOfflinePosData({ products: nextProducts, deletedProductIds, sales: nextSales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
      setStorageMode(mode);
    } catch (error) {
      notify('error', 'This bill wasn’t saved', error instanceof Error ? error.message : 'Device storage refused the bill. Free some space and try again.');
      releaseBillNumber(number);
      saleInProgress.current = false;
      setSavingSale(false);
      return;
    }

    // Functional update: keeps any bill saved meanwhile (e.g. a website order).
    setSales(current => [sale, ...current.filter(s => s.id !== sale.id)]);
    setProducts(nextProducts);
    setAuditLog(nextAudit);
    setCart([]);
    setCustomer('');
    setPhone('');
    setNote('');
    setPickup('');
    setOrderType(industry.orderTypes[0] || 'Counter sale');
    setTableNumber('');
    setCustomerState('');
    setCustomerGstin('');
    setCustomerAddress('');
    setDeliveryDate('');
    setCustomisationDescription('');
    setCustomisationCharge('');
    setCustomisationImage('');
    setAdvanceAmount('');
    setDiscount(0);
    setDiscountMode('flat');
    setCashTendered('');
    setSplitParts([]);
    if (isSplit) setMethod('UPI');
    setBillingWebsiteOrderId(null);
    setBillingWebsiteOrderNumber(null);
    setMobileCartOpen(false);
    setCompletedSale(sale);
    void saveInvoiceToLaptop(sale);

    if (linkedWebsiteId && isImportedOrderId(linkedWebsiteId)) {
      patchImportedOrder(linkedWebsiteId, { orderStatus: 'DELIVERED', paymentStatus: 'PAID' });
    } else if (linkedWebsiteId) {
      setWebsiteOrders(current => {
        const next = current.map(o => o.id === linkedWebsiteId ? { ...o, orderStatus: 'DELIVERED', paymentStatus: 'PAID' } : o);
        void saveEncryptedCache('website-orders', { items: next, savedAt: new Date().toISOString() }, activeTenantId).catch(() => undefined);
        return next;
      });
      if (online && posSessionMode === 'online') {
        void ApiClient.patch(`/orders/${linkedWebsiteId}/status`, { orderStatus: 'DELIVERED', paymentStatus: 'PAID' })
          .then(() => refreshWebsiteOrders())
          .catch(() => undefined);
      } else {
        setPendingWebsiteUpdates(prev => [...prev, { id: makeId(), orderId: linkedWebsiteId, orderStatus: 'DELIVERED', paymentStatus: 'PAID', createdAt: date }]);
      }
    }
    notify(
      'success',
      isPreorder ? `Preorder ${number} booked` : `Bill ${number} saved`,
      isPreorder
        ? `Total ${money(total)} · Advance ${money(amountCollectedNow)} · Balance ${money(preorderBalance)} (Delivery ${deliveryDate}).`
        : online && posSessionMode === 'online'
          ? `${money(total)} received via ${effectiveMethodLabel}. Syncing to the cloud in the background.`
          : `${money(total)} received via ${effectiveMethodLabel}. Saved securely on this device — it will sync when you’re back online.`,
    );
    if (autoPrintOnComplete === 'bill') {
      try {
        printInvoiceDocument(sale, shop, { template: 'thermal', paperWidth });
      } catch (err) {
        setToast(err instanceof Error ? err.message : 'Allow pop-ups to auto-print bill.');
      }
    } else if (autoPrintOnComplete === 'kot-and-bill') {
      try {
        printKotAndBill(sale, shop, { paperWidth });
      } catch (err) {
        setToast(err instanceof Error ? err.message : 'Allow pop-ups to auto-print KOT & bill.');
      }
    }
    saleInProgress.current = false;
    setSavingSale(false);
  };

  const settlePreorderBalance = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!collectBalanceSale) return;
    const due = roundMoney(collectBalanceSale.balanceDue ?? Math.max(0, collectBalanceSale.total - collectBalanceSale.paid));
    const collected = roundMoney(Math.min(due, Math.max(0, Number(collectBalanceAmount || 0))));
    if (collected <= 0) {
      notify('warning', 'Enter payment amount', 'Enter an amount greater than zero.');
      return;
    }
    const nextPaid = roundMoney(collectBalanceSale.paid + collected);
    const nextBalance = roundMoney(Math.max(0, collectBalanceSale.total - nextPaid));
    const updatedSale: Sale = {
      ...collectBalanceSale,
      customer: customerLabel(collectBalanceSale.customer),
      paid: nextPaid,
      balanceDue: nextBalance,
      method: collectBalanceSale.paid === 0 ? collectBalanceMethod : `${collectBalanceSale.method} + ${collectBalanceMethod}`,
      sync: 'pending',
    };
    const nextSales = sales.map(s => (s.id === collectBalanceSale.id ? updatedSale : s));
    const nextAudit = appendAudit(auditLog, {
      action: 'sale.created',
      summary: `Balance payment ${money(collected)} via ${collectBalanceMethod} on ${collectBalanceSale.number} (Balance left: ${money(nextBalance)})`,
      actor: auditActor,
      ref: collectBalanceSale.number,
      amount: collected,
    });
    const mode = await saveOfflinePosData({ products, deletedProductIds, sales: nextSales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
    setStorageMode(mode);
    setSales(nextSales);
    setAuditLog(nextAudit);
    setCollectBalanceSale(null);
    setCollectBalanceAmount('');
    setCompletedSale(updatedSale);
    notify('success', `Collected ${money(collected)}`, nextBalance === 0 ? `${updatedSale.number} is now fully paid.` : `Remaining balance: ${money(nextBalance)}.`);
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setNewProdName('');
    setNewProdCategory(industry.key === 'salon' ? 'Services' : industry.key === 'restaurant' ? 'Menu' : industry.key === 'bakery' ? 'Bakery' : 'General');
    setNewProdPrice('');
    setNewProdStock(50);
    setNewProdTracksStock(false);
    setNewProdHsn('');
    setNewProdEmoji('🏷️');
    setNewProdUnit('pcs');
    setNewProdPurchaseDate(new Date().toISOString().slice(0, 10));
    setNewProdPurchasePrice('');
    setNewProdWeight('');
    setNewProdExtra('');
    setNewProdVariants([]);
    setNewProdVariantLabel('Weight');
    setNewProdImage('');
    setNewProdAddons([]);
    setNewProdChoices([]);
    setNewProdBill(undefined);
  };

  const openEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setNewProdName(product.name);
    setNewProdCategory(product.category);
    setNewProdPrice(product.price);
    setNewProdStock(product.stock);
    setNewProdTracksStock(product.tracksStock !== false);
    setNewProdHsn(product.hsn || '');
    setNewProdEmoji(product.emoji);
    setNewProdUnit(product.stockUnit || 'pcs');
    setNewProdPurchaseDate(product.purchaseDate || '');
    setNewProdPurchasePrice(product.purchasePrice ?? '');
    setNewProdWeight(product.weight || '');
    setNewProdExtra(product.extra || '');
    setNewProdVariants(optionRowsFrom(product.variants));
    setNewProdImage(product.imageUrl || '');
    setNewProdVariantLabel(product.variantLabel ?? (product.variants?.length ? '' : 'Weight'));
    setNewProdAddons(optionRowsFrom(product.addons));
    setNewProdChoices(choiceDraftsFrom(product.choices));
    setNewProdBill(product.purchaseBill);
    setAddProductModalOpen(true);
  };

  // Add or edit products locally, recording any manual stock adjustment in the ledger.
  const handleAddProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const variantOptions = optionsFromRows(newProdVariants);
    const addonOptions = optionsFromRows(newProdAddons);
    if (newProdVariants.some(row => row.name.trim() || row.price !== '') && variantOptions.length !== newProdVariants.filter(row => row.name.trim() || row.price !== '').length) {
      setToast('Each option needs a name and a price (0 or more).');
      return;
    }
    const choiceProblem = choiceDraftProblems(newProdChoices);
    if (choiceProblem) {
      setToast(choiceProblem);
      return;
    }
    const choiceGroups = choicesFromDrafts(newProdChoices, variantOptions.map(v => v.name));
    // With options, the bill price comes from the chosen option; the first one is the listed price.
    const listedPrice = variantOptions.length ? variantOptions[0].price : newProdPrice;
    if (!newProdName.trim() || typeof listedPrice !== 'number' || !Number.isFinite(listedPrice) || listedPrice < 0) {
      setToast('Enter a name and a valid price.');
      return;
    }
    const variantLabel = variantOptions.length ? (newProdVariantLabel.trim() || undefined) : undefined;
    const imageUrl = /^https:\/\/\S+$/i.test(newProdImage.trim()) ? newProdImage.trim() : undefined;
    if (newProdImage.trim() && !imageUrl) {
      setToast('Photo link must start with https://');
      return;
    }

    if (editingProductId) {
      const existing = products.find(product => product.id === editingProductId);
      if (!existing) {
        setToast('This product is no longer in the catalog.');
        setEditingProductId(null);
        return;
      }
      const updated: Product = {
        ...existing,
        name: capitalizeFirst(newProdName.trim()),
        category: capitalizeFirst(newProdCategory.trim() || 'General'),
        price: Number(listedPrice),
        tracksStock: false,
        hsn: newProdHsn.trim() || undefined,
        emoji: newProdEmoji || '🏷️',
        stockUnit: newProdUnit,
        purchaseDate: newProdPurchaseDate || undefined,
        purchasePrice: Number(newProdPurchasePrice || 0),
        weight: newProdWeight.trim() || undefined,
        extra: newProdExtra.trim() || undefined,
        variants: variantOptions.length ? variantOptions : undefined,
        variantLabel,
        imageUrl,
        addons: addonOptions.length ? addonOptions : undefined,
        choices: choiceGroups.length ? choiceGroups : undefined,
        purchaseBill: newProdBill,
      };
      setProducts(current => current.map(product => product.id === updated.id ? updated : product));
      setAddProductModalOpen(false);
      resetProductForm();
      setToast(`Updated ${updated.name}.`);
      recordAudit('product.updated', `${updated.name} edited`);
      return;
    }

    const newProduct: Product = {
      id: makeId(),
      name: capitalizeFirst(newProdName.trim()),
      category: capitalizeFirst(newProdCategory.trim() || 'General'),
      price: Number(listedPrice),
      stock: 0,
      tracksStock: false,
      emoji: newProdEmoji || '🏷️',
      color: '#f0fdf4',
      hsn: newProdHsn.trim() || undefined,
      stockUnit: newProdUnit,
      purchaseDate: newProdPurchaseDate || undefined,
      purchasePrice: Number(newProdPurchasePrice || 0),
      weight: newProdWeight.trim() || undefined,
      extra: newProdExtra.trim() || undefined,
      ...(variantOptions.length ? { variants: variantOptions, ...(variantLabel ? { variantLabel } : {}) } : {}),
      ...(imageUrl ? { imageUrl } : {}),
      ...(addonOptions.length ? { addons: addonOptions } : {}),
      ...(choiceGroups.length ? { choices: choiceGroups } : {}),
      ...(newProdBill ? { purchaseBill: newProdBill } : {}),
      stockMovements: [],
    };

    setProducts(prev => [newProduct, ...prev]);
    setAddProductModalOpen(false);
    resetProductForm();
    setToast(`✓ Added product: ${newProduct.name}`);
    recordAudit('product.created', `${newProduct.name} at ${money(newProduct.price)}`);
  };

  const toggleArchiveProduct = (target: Product) => {
    setProducts(prev => prev.map(item => item.id === target.id ? { ...item, isArchived: !item.isArchived } : item));
    setToast(target.isArchived ? `${target.name} restored to billing.` : `${target.name} archived; its history and stock are preserved.`);
    recordAudit('product.archived', `${target.isArchived ? 'Restored' : 'Archived'} ${target.name}`);
  };

  const confirmDeleteProduct = async (target: Product) => {
    const nextProducts = products.filter(item => item.id !== target.id);
    const nextDeletedIds = Array.from(new Set([...deletedProductIds, target.id])).slice(-5000);
    const nextAudit = appendAudit(auditLog, {
      action: 'product.deleted',
      summary: `Deleted ${target.name}`,
      actor: auditActor,
      ref: target.id,
    });
    try {
      const mode = await saveOfflinePosData(
        { products: nextProducts, deletedProductIds: nextDeletedIds, sales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt },
        activeTenantId,
      );
      setStorageMode(mode);
    } catch (error) {
      notify('error', 'Could not delete product', error instanceof Error ? error.message : 'Device storage refused the update.');
      return;
    }
    setProducts(nextProducts);
    setDeletedProductIds(nextDeletedIds);
    setAuditLog(nextAudit);
    setCart(prev => prev.filter(item => item.productId !== target.id));
    setDeleteProductTarget(null);
    if (editingProductId === target.id) {
      setAddProductModalOpen(false);
      resetProductForm();
    }
    if (stockModalProduct?.id === target.id) setStockModalProduct(null);
    notify('info', 'Product deleted', `${target.name} removed from catalog. Past saved bills remain unchanged.`);
  };

  const handlePurchaseBillUpload = async (file?: File) => {
    if (!file) { setNewProdBill(undefined); return; }
    if (file.size > 8 * 1024 * 1024) {
      setToast('Purchase bill must be 8 MB or smaller.');
      return;
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read bill file.'));
      reader.onerror = () => reject(new Error('Could not read bill file.'));
      reader.readAsDataURL(file);
    });
    setNewProdBill({ name: file.name, type: file.type || 'application/octet-stream', dataUrl });
  };

  const handleCustomisationFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const compressed = await resizeCustomisationImage(file);
      setCustomisationImage(compressed);
    } catch (err) {
      notify('error', 'Image upload failed', err instanceof Error ? err.message : 'Choose a valid image file.');
    }
  };

  const saveStockMovement = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stockModalProduct || typeof stockChange !== 'number' || !Number.isFinite(stockChange) || stockChange <= 0) {
      setToast('Enter a valid stock quantity greater than zero.');
      return;
    }
    const product = products.find(item => item.id === stockModalProduct.id);
    if (!product) return;
    if (stockDirection === 'OUT' && stockChange > product.stock) {
      setToast(`Cannot remove ${stockChange}; only ${product.stock} ${product.stockUnit || 'units'} are in stock.`);
      return;
    }
    const movement = {
      id: makeId(), date: new Date().toISOString(), direction: stockDirection,
      quantity: stockChange, reason: stockReason.trim() || (stockDirection === 'IN' ? 'Stock received' : 'Manual stock adjustment'),
    };
    const nextProducts = products.map(item => item.id === product.id ? {
      ...item,
      stock: Math.max(0, item.stock + (stockDirection === 'IN' ? stockChange : -stockChange)),
      stockMovements: [...(item.stockMovements || []), movement],
    } : item);
    try {
      const mode = await saveOfflinePosData({ products: nextProducts, deletedProductIds, sales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
      setStorageMode(mode);
      setProducts(nextProducts);
      setToast(`${stockDirection === 'IN' ? 'Stock received' : 'Stock removed'} · ${product.name}: ${stockChange} ${product.stockUnit || 'units'}`);
      recordAudit('stock.moved', `${stockDirection} ${stockChange} ${product.stockUnit || 'units'} · ${product.name} · ${stockReason.trim() || 'manual'}`);
      setStockModalProduct(null);
      setStockChange('');
      setStockReason('Purchase / restock');
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Could not save stock movement.');
    }
  };

  // Download Helper
  const download = (filename: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Export Sales Report to CSV (Excel / Sheets)
  const exportSales = () => {
    const header = [
      'Invoice no.', 'Date (ISO)', 'Order Date', 'Delivery Date', 'Customer', 'Phone', 'Address', 'Customisation', 'Items Breakdown',
      'Subtotal (INR)', 'Discount (INR)', 'GST Rate (%)', 'GST Amount (INR)',
      'Grand Total (INR)', 'Advance / Paid (INR)', 'Balance Due (INR)', 'Payment Method', 'Order Type', 'Table', 'Pickup / Appointment', 'Notes', 'Sync Status'
    ];
    const rows = sales.map(s => [
      s.number, s.date, s.orderDate || s.date.slice(0, 10), s.deliveryDate || '', s.customer, s.phone,
      s.deliveryAddress || s.customerAddress || '', s.customisationDescription || '',
      s.items.map(i => `${i.name} (Qty ${i.quantity} @ ₹${i.price})`).join('; '),
      s.subtotal, s.discount, s.taxRate, s.gst, s.total, s.paid,
      s.balanceDue ?? Math.max(0, roundMoney(s.total - s.paid)),
      s.method, s.orderType || '', s.tableNumber || '', s.pickup || '', s.note, s.sync
    ]);
    const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
    download(`olaibooks-sales-${activeTenantId}-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
    setToast('Sales CSV exported for Excel / Google Sheets');
  };

  // Export active Orders tab (Shop / Website / All) to Excel CSV
  const exportOrderTabCsv = () => {
    if (!visibleOrderBook.length) {
      setToast('No orders to export in this view');
      return;
    }
    const csv = buildOrdersCsv(visibleOrderBook);
    const dateStamp = new Date().toISOString().slice(0, 10);
    download(`olaibooks-${orderBookTab}-orders-${activeTenantId}-${dateStamp}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
    setToast(`${scopeReportTitle(orderBookTab)} exported to Excel CSV (${visibleOrderBook.length})`);
  };

  // Export active Orders tab (Shop / Website / All) to PDF
  const exportOrderTabPdf = async () => {
    if (!visibleOrderBook.length) {
      setToast('No orders to export in this view');
      return;
    }
    setExportingOrdersPdf(true);
    try {
      const filename = await exportOrdersPdfReport(visibleOrderBook, {
        scope: orderBookTab,
        shopName: shop.name,
        shopGstin: shop.gstin,
        shopPhone: shop.phone,
        shopAddress: shop.address,
        query: orderSearch,
        tenantId: activeTenantId,
      });
      setToast(`${scopeReportTitle(orderBookTab)} PDF downloaded (${filename})`);
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Could not generate orders PDF.');
    } finally {
      setExportingOrdersPdf(false);
    }
  };

  // Export Product Catalog to CSV
  const exportProductsCatalog = () => {
    const header = ['Name', 'Category', 'Price', 'Unit', 'Weight', 'Option Type', 'Options', 'Choice 1', 'Choice 2', 'Choice 3', 'Add-ons', 'HSN', 'Purchase Date', 'Purchase Price', 'Extra', 'Image', 'Purchase Bill'];
    const optionText = (options?: ItemOption[]) => (options || []).map(o => `${o.name}:${o.price}`).join('; ');
    const rows = products.map(p => [p.name, p.category, p.price, p.stockUnit || 'pcs', p.weight || '', p.variants?.length ? p.variantLabel || '' : '', optionText(p.variants), ...[0, 1, 2].map(i => (p.choices?.[i] ? formatChoiceGroup(p.choices[i]) : '')), optionText(p.addons), p.hsn || '', p.purchaseDate || '', p.purchasePrice || 0, p.extra || '', p.imageUrl || '', p.purchaseBill?.name || '']);
    const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
    download(`olaibooks-catalog-${activeTenantId}-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
    setToast('Products catalogue exported to CSV');
  };

  // Download Sample Products Template for Excel
  const downloadSampleTemplate = () => {
    const sampleCsv = `Name,Category,Price,Stock,Unit,Purchase Date,Purchase Price,Weight,Extra,HSN,Option Type,Options,Add-ons,Choice 1,Choice 2
Black Forest Cake,Birthday Cakes,560,0,pcs,,,,,1905,Weight,"500g:560; 1kg:1120; 1.5kg:1680; 2kg:2240",Candles:30
Theme Cake,Custom Cakes,0,0,pcs,,,,,1905,Weight,"1kg:0; 1.5kg:0; 2kg:0",,"Flavour: Black Forest [1kg:1120, 1.5kg:1680, 2kg:2240] | Choco Truffle [1kg:1340, 1.5kg:2010, 2kg:2680]","Colour: White:0 | Pink:250 | Blue:250"
Sweetheart Bento,Bento Cakes,430,0,pcs,,,250g,,1905,Flavour,"Black Forest:430; Choco Truffle:460; Red Velvet:520",
Party Balloon,Decor,20,0,pcs,,,,,9505,Colour,"Red:20; Gold:25; Silver:25",
Wireless Bluetooth Mouse,Electronics,799,35,pcs,2026-11-20,480,120 g,2.4GHz + BT 5.0,847160
USB-C Fast Charger 30W,Electronics,1199,24,pcs,2026-11-20,720,95 g,PD 3.0 Wall Adapter,850440
Cotton Crew Neck T-Shirt (M),Apparel,499,60,pcs,2026-11-18,260,220 g,100% Combed Cotton,610910
Denim Slim Fit Jeans (32),Apparel,1499,18,pcs,2026-11-18,850,540 g,Indigo Stretch,620342
Premium Basmati Rice,Grocery,680,40,bag,2026-11-22,510,5 kg,Aged Long Grain,100630
Cold Pressed Groundnut Oil,Grocery,240,55,ltr,2026-11-22,185,1 L,Wood Pressed,150890
Stainless Steel Water Bottle,Home & Kitchen,549,30,pcs,2026-11-19,310,1 L,Double Wall Insulated,732393
A4 Printing Paper Ream (500 Sheets),Stationery,320,75,pack,2026-11-21,235,2.5 kg,75 GSM Bright White,480256
Device Screen Guard Installation,Services,299,999,service,2026-11-25,80,Standard,Tempered Glass + Fit,998719`;
    download('olaibooks-products-sample.csv', `\uFEFF${sampleCsv}`, 'text/csv;charset=utf-8');
    setToast('Sample multi-tenant CSV template downloaded');
  };

  const closeImportModal = () => {
    setImportExcelModalOpen(false);
    setImportPreview(null);
    setImportReplaceAll(false);
    setImportError('');
    setImportParsing(false);
  };

  const productImportKey = (name: string, category: string) =>
    `${name.trim().toLocaleLowerCase()}::${(category || 'General').trim().toLocaleLowerCase()}`;

  /**
   * Finds the catalogue product a file row updates: same name + category, or, when the name
   * appears once in the catalogue and once in the file, the same name in another category
   * (the row then moves it to the file's category).
   */
  const buildImportMatcher = (rows: Array<{ name: string; category: string; selected?: boolean }>) => {
    const nameOf = (value: string) => value.trim().toLocaleLowerCase();
    const byKey = new Map(products.map(p => [productImportKey(p.name, p.category), p]));
    const catalogNames = new Map<string, Product[]>();
    for (const p of products) catalogNames.set(nameOf(p.name), [...(catalogNames.get(nameOf(p.name)) || []), p]);
    const fileNames = new Map<string, number>();
    for (const row of rows) if (row.selected !== false && row.name.trim()) fileNames.set(nameOf(row.name), (fileNames.get(nameOf(row.name)) || 0) + 1);
    return (name: string, category: string): Product | undefined => {
      const exact = byKey.get(productImportKey(name, category));
      if (exact) return exact;
      const sameName = catalogNames.get(nameOf(name));
      return sameName?.length === 1 && fileNames.get(nameOf(name)) === 1 ? sameName[0] : undefined;
    };
  };

  // Parse uploaded Excel (.xlsx), CSV, or PDF stock sheet for review
  const handleImportExcel = async (file?: File) => {
    if (!file) return;
    setImportParsing(true);
    setImportError('');
    try {
      const parsed = await parseCatalogImportFile(file);
      setImportPreview(parsed);
    } catch (err: any) {
      const msg = err?.message || 'Could not parse file. Please upload a valid Excel (.xlsx), CSV, or text-based PDF.';
      setImportError(msg);
      setImportPreview(null);
      setToast(msg);
    } finally {
      setImportParsing(false);
    }
  };

  const updatePreviewRow = (tempId: string, patch: Partial<ParsedCatalogRow>) => {
    setImportPreview(prev => prev ? {
      ...prev,
      rows: prev.rows.map(row => row.tempId === tempId ? { ...row, ...patch } : row),
    } : null);
  };

  const toggleAllPreviewRows = (selected: boolean) => {
    setImportPreview(prev => prev ? {
      ...prev,
      rows: prev.rows.map(row => ({ ...row, selected })),
    } : null);
  };

  const confirmImportProducts = () => {
    if (!importPreview) return;
    const selectedRows = importPreview.rows.filter(r => r.selected && r.name.trim());
    if (!selectedRows.length) {
      setImportError('Select at least one valid product row to import.');
      return;
    }

    const importedProducts: Product[] = selectedRows.map(row => ({
      id: makeId(),
      name: row.name.trim(),
      category: (row.category || 'General').trim(),
      price: Number.isFinite(row.price) && row.price >= 0 ? row.price : 0,
      stock: Number.isFinite(row.stock) && row.stock >= 0 ? row.stock : 0,
      emoji: 'icon:package',
      color: '#f0f9ff',
      hsn: row.hsn ? row.hsn.trim() : undefined,
      stockUnit: row.unit.trim() || 'pcs',
      purchaseDate: row.purchaseDate ? row.purchaseDate.trim() : undefined,
      purchasePrice: Number.isFinite(row.purchasePrice) ? row.purchasePrice : 0,
      weight: row.weight ? row.weight.trim() : undefined,
      extra: row.extra ? row.extra.trim() : undefined,
      tracksStock: false,
      ...(row.imageUrl ? { imageUrl: row.imageUrl } : {}),
      ...(row.variants?.length ? { variants: row.variants, ...(row.variantLabel ? { variantLabel: row.variantLabel } : {}) } : {}),
      ...(row.addons?.length ? { addons: row.addons } : {}),
      ...(row.choices?.length ? { choices: row.choices } : {}),
      stockMovements: [],
    }));

    // New names are added; a product that already exists (same name + category) gets the
    // sheet's price, options and details, keeping its id so past bills still point to it.
    const matchExisting = buildImportMatcher(selectedRows);
    const seenKeys = new Set<string>();
    const newProducts: Product[] = [];
    const updates = new Map<string, Product>();
    for (const product of importedProducts) {
      const key = productImportKey(product.name, product.category);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      const existing = matchExisting(product.name, product.category);
      if (!existing) { newProducts.push(product); continue; }
      if (updates.has(existing.id)) continue;
      updates.set(existing.id, {
        ...existing,
        name: product.name,
        category: product.category,
        price: product.price,
        variants: product.variants,
        variantLabel: product.variantLabel,
        choices: product.choices,
        addons: product.addons ?? existing.addons,
        hsn: product.hsn ?? existing.hsn,
        weight: product.weight ?? existing.weight,
        extra: product.extra ?? existing.extra,
        stockUnit: product.stockUnit || existing.stockUnit,
        imageUrl: product.imageUrl ?? existing.imageUrl,
      });
    }
    const skipped = importedProducts.length - newProducts.length - updates.size;
    if (!newProducts.length && !updates.size) {
      setToast('Nothing to import; every row was a repeat of another row in the file.');
      return;
    }
    // "Replace all": products not in the file are deleted (and kept deleted on cloud sync).
    const removed = importReplaceAll ? products.filter(p => !updates.has(p.id)) : [];
    if (removed.length && !window.confirm(`Remove ${removed.length} product${removed.length === 1 ? '' : 's'} that ${removed.length === 1 ? 'is' : 'are'} not in this file? Past bills stay unchanged.`)) return;
    const removedIds = new Set(removed.map(p => p.id));
    setProducts(prev => [...newProducts, ...prev.filter(p => !removedIds.has(p.id)).map(p => updates.get(p.id) ?? p)]);
    if (removed.length) {
      setDeletedProductIds(prev => Array.from(new Set([...prev, ...Array.from(removedIds)])).slice(-5000));
      setCart(prev => prev.filter(item => !removedIds.has(item.productId)));
    }
    const sourceLabel = importPreview.sourceType.toUpperCase();
    closeImportModal();
    setToast(`Added ${newProducts.length}, updated ${updates.size}${removed.length ? `, removed ${removed.length}` : ''} products from ${sourceLabel}${skipped ? ` · skipped ${skipped} repeated rows` : ''}.`);
    recordAudit('product.imported', `Imported ${newProducts.length} new, updated ${updates.size}${removed.length ? `, removed ${removed.length}` : ''} (${sourceLabel})${skipped ? `, skipped ${skipped}` : ''}`);
  };

  // Save & Delete Supplier Purchases
  const handleSavePurchase = React.useCallback(async (record: PurchaseRecord, applyToStock: boolean) => {
    // Purchased items go to Inventory (raw materials, parts, tools) only.
    // Sellable Products (cakes, brownies...) are never created or changed here.
    let nextInventory = inventory;
    let updatedCount = 0;
    let addedCount = 0;
    if (applyToStock && record.items.length) {
      const result = applyPurchaseToInventory(inventory, record);
      nextInventory = result.inventory;
      updatedCount = result.updated;
      addedCount = result.added;
    }

    const nextPurchases = [record, ...purchases];
    const nextAudit = appendAudit(auditLog, {
      action: 'purchase.recorded',
      summary: `${record.shopName} · ${record.items.length} item${record.items.length === 1 ? '' : 's'} · ${money(record.totalAmount)} (${record.entryMethod === 'upload' ? 'Bill Upload' : 'Manual'})`,
      actor: auditActor,
      ref: record.billNumber || record.id,
      amount: record.totalAmount,
    });

    const mode = await saveOfflinePosData(
      { products, deletedProductIds, sales, purchases: nextPurchases, inventory: nextInventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt },
      activeTenantId,
    );
    setStorageMode(mode);
    if (nextInventory !== inventory) setInventory(nextInventory);
    setPurchases(nextPurchases);
    setAuditLog(nextAudit);

    const stockNote = applyToStock && (updatedCount || addedCount)
      ? ` Inventory updated (${updatedCount} updated, ${addedCount} new).`
      : '';
    notify('success', `Purchase saved · ${record.shopName}`, `${money(record.totalAmount)} recorded.${stockNote}`);
  }, [products, deletedProductIds, sales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt, activeTenantId, auditActor, notify]);

  const handleDeletePurchase = React.useCallback(async (id: string) => {
    const target = purchases.find((p) => p.id === id);
    if (!target) return;
    const nextPurchases = purchases.filter((p) => p.id !== id);
    const nextInventory = target.addedToStock ? reversePurchaseFromInventory(inventory, target) : inventory;
    const nextAudit = appendAudit(auditLog, {
      action: 'purchase.deleted',
      summary: `Removed purchase: ${target.shopName} · ${money(target.totalAmount)}`,
      actor: auditActor,
      ref: target.billNumber || target.id,
      amount: target.totalAmount,
    });
    const mode = await saveOfflinePosData(
      { products, deletedProductIds, sales, purchases: nextPurchases, inventory: nextInventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt },
      activeTenantId,
    );
    setStorageMode(mode);
    setPurchases(nextPurchases);
    if (nextInventory !== inventory) setInventory(nextInventory);
    setAuditLog(nextAudit);
    notify('info', 'Purchase removed', target.shopName);
  }, [products, deletedProductIds, sales, purchases, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt, activeTenantId, auditActor, notify]);

  const handleInventoryChange = React.useCallback((next: InventoryItem[], summary: string) => {
    setInventory(next);
    recordAudit('settings.updated', summary);
  }, [recordAudit]);

  // Full Device Backup & Restore (JSON)
  const backupData = () => ({ tenantId: activeTenantId, shop, products, deletedProductIds, deletedWebsiteOrderIds, sales, purchases, inventory, reminders, heldOrders, pendingWebsiteUpdates, websiteOrders: remoteWebsiteOrders, importedWebsiteOrders, taxEnabled, taxRate, auditLog, lastSyncedAt, cloudBackupAt });
  const backupFileName = () => `olaibooks-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;

  const cloudDbWorkspaceId = activeTenantId || safeSegment(shop.name, 'My Business');
  const formatBytesShort = (bytes?: number | null) => {
    const n = Number(bytes || 0);
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  };
  // Bills (by object) already uploaded, and the database every bill was last sent to in full.
  // Bills are never changed in place, so an edited bill is a new object and is sent again.
  const pushedSalesRef = React.useRef(new WeakSet<Sale>());
  const fullSalesPushKeyRef = React.useRef('');
  const pushToOwnDatabase = React.useCallback(async (manual = false): Promise<boolean> => {
    if (storageChoice === 'local') {
      if (manual) notify('info', 'Local device only mode', 'Switch to Local + Cloud in Backup & Help to upload to Setting Cloud.');
      return false;
    }
    const api = getDesktopBridge()?.cloudDb;
    if (!api) return false;
    if (manual) setCloudDbBusy('sync');
    try {
      // Only bills changed since the last upload are sent; the desktop keeps a fingerprint of
      // every bill it uploaded. The first upload after opening the app, an upload to another
      // database, and "Sync now" send every bill (the desktop still uploads only real changes).
      const pushKey = `${cloudDbWorkspaceId}|${cloudDb?.host || ''}|${cloudDb?.database || ''}`;
      const pushed = pushedSalesRef.current;
      const sendAllSales = manual || fullSalesPushKeyRef.current !== pushKey;
      const salesToSend = sendAllSales ? sales : sales.filter(s => !pushed.has(s));
      const forCloud = (list: Sale[]) => list.map(s => (s.sync === 'pending' ? { ...s, sync: 'synced' as const } : s));
      let sentPurgedIds: string[] = [];
      if (purgedSaleIdsRef.current.size) {
        const liveSaleIds = new Set(sales.map(s => s.id));
        sentPurgedIds = Array.from(purgedSaleIdsRef.current).filter(id => !liveSaleIds.has(id));
      }
      const seenWebOrderIds = new Set(remoteWebsiteOrdersRef.current.map(o => String(o?.id)));
      const combinedWebsiteOrders = [
        ...remoteWebsiteOrdersRef.current,
        ...importedWebsiteOrdersRef.current.filter(o => !seenWebOrderIds.has(String(o?.id))),
      ];
      const payload = {
        workspaceId: cloudDbWorkspaceId,
        settings: {
          shop,
          taxEnabled,
          taxRate,
          reminders,
          heldOrders,
          auditLog: auditLog.slice(-5000),
          pendingWebsiteUpdates,
          deletedProductIds,
          deletedWebsiteOrderIds: deletedWebsiteOrderIdsRef.current,
        },
        sales: forCloud(salesToSend),
        salesChangedOnly: !sendAllSales,
        products,
        purchases,
        stock: inventory,
        website_orders: combinedWebsiteOrders,
        deletedProductIds,
        deletedWebsiteOrderIds: deletedWebsiteOrderIdsRef.current,
        deletedSaleIds: sentPurgedIds,
      };
      let sentSales = salesToSend;
      let result = await api.push(payload);
      if (!result.ok && result.needFullSales) {
        // The desktop has no record of earlier uploads (new database or reset): send every bill.
        sentSales = sales;
        result = await api.push({ ...payload, sales: forCloud(sales), salesChangedOnly: false });
      }
      if (result.ok) {
        for (const s of sentSales) pushed.add(s);
        fullSalesPushKeyRef.current = pushKey;
      }
      if (result.ok && sentPurgedIds.length) {
        // Cloud confirmed: forget these ids (any re-added since stay out of the list).
        for (const id of sentPurgedIds) purgedSaleIdsRef.current.delete(id);
        savePurgedSaleIds(activeTenantId);
      }
      const syncedAt = result.lastSyncAt || new Date().toISOString();
      setCloudDb((prev) => prev
        ? {
            ...prev,
            compressed: true,
            lastSyncAt: result.lastSyncAt ?? prev.lastSyncAt,
            lastStats: result.lastStats ?? prev.lastStats,
            lastError: result.ok ? null : (result.error || 'Sync failed'),
          }
        : prev);
      if (result.ok) {
        // Only bills that were uploaded; a bill saved while this upload ran stays pending.
        setSales(current => (current.some(s => s.sync === 'pending' && pushed.has(s))
          ? current.map(s => (s.sync === 'pending' && pushed.has(s) ? { ...s, sync: 'synced' as const, syncedAt } : s))
          : current));
        setLastSyncedAt(syncedAt);
        setCloudBackupAt(syncedAt);
        setCloudBackupError(null);
      } else {
        setCloudBackupError(result.error || 'Setting Cloud sync failed. Your data stays safe on this device.');
      }
      if (manual) {
        if (result.ok) {
          const stats = result.lastStats;
          const savedNote = stats && stats.rawBytes > 0
            ? ` Compressed ${formatBytesShort(stats.rawBytes)} → ${formatBytesShort(stats.compressedBytes)} (${stats.savedPercent}% saved).`
            : '';
          notify(
            'success',
            'Synced to your Setting Cloud',
            result.sent
              ? `${result.sent} changed record${result.sent === 1 ? '' : 's'} sent.${savedNote}`
              : 'Everything was already up to date.',
          );
        } else {
          notify('error', 'Setting Cloud sync failed', `${result.error || 'Unknown error'} Your data is safe on this computer.`);
        }
      }
      return Boolean(result.ok);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sync failed';
      setCloudDb((prev) => prev ? { ...prev, lastError: message } : prev);
      setCloudBackupError(message);
      if (manual) notify('error', 'Setting Cloud sync failed', `${message} Your data is safe on this computer.`);
      return false;
    } finally {
      if (manual) setCloudDbBusy('idle');
    }
  }, [cloudDbWorkspaceId, cloudDb?.host, cloudDb?.database, storageChoice, shop, taxEnabled, taxRate, reminders, heldOrders, auditLog, pendingWebsiteUpdates, deletedProductIds, sales, products, purchases, inventory, notify]);
  pushToOwnDatabaseRef.current = pushToOwnDatabase;

  const exportBackup = async (options?: { silent?: boolean }) => {
    const bridge = getDesktopBridge();
    const at = new Date().toISOString();
    // Built in a background worker: with 16k bills the ZIP + Excel copies took ~6 s
    // on the main thread and froze the counter screen.
    let built: BuiltBackup;
    try {
      built = await buildBackupOffThread({ data: backupData(), asBase64: Boolean(bridge), withDataFiles: Boolean(bridge?.saveDataFiles) });
    } catch (error) {
      setLocalBackupError('Could not build the local backup archive.');
      if (!options?.silent) notify('error', 'Backup could not be prepared', error instanceof Error ? error.message : 'Could not compress this workspace.');
      return false;
    }
    if (bridge) {
      const result = await bridge.saveBackupFile({ archiveBase64: built.archiveBase64 || '', fileName: backupFileName(), business: shop.name });
      if (!result.ok) {
        setLocalBackupError(result.error || 'The local ZIP archive could not be saved.');
        if (!options?.silent) notify('error', 'Backup not saved', result.error || 'Check that the Documents folder is writable.');
        return false;
      }
      setLastBackupAt(at);
      setLocalBackupError(null);
      // Refresh the readable Excel copies in Documents/OlaiBooks/<Business>/Data.
      if (bridge.saveDataFiles && built.dataFiles) {
        try {
          const dataResult = await bridge.saveDataFiles({ business: shop.name, files: built.dataFiles });
          if (dataResult.locked?.length && !options?.silent) {
            notify('warning', 'Close the file in Excel', `${dataResult.locked.join(', ')} is open in another program, so it was not refreshed.`);
          }
        } catch { /* the ZIP backup above is the source of truth */ }
      }
      if (cloudAuto) void pushToOwnDatabase();
      if (!options?.silent) {
        recordAudit('backup.exported', `Local ZIP backup saved (${sales.length} bills, ${products.length} products)`);
        notify('success', 'Backup saved', result.path, { duration: 8000, action: { label: 'Open folder', onClick: () => { void bridge.openFolder('backups', shop.name); } } });
      }
      return true;
    }
    if (options?.silent) return false; // browser and mobile file pickers require a user action
    const archive = built.archive;
    if (!archive) {
      setLocalBackupError('Could not build the local backup archive.');
      notify('error', 'Backup could not be prepared', 'Could not compress this workspace.');
      return false;
    }
    const archiveBuffer = archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.byteLength) as ArrayBuffer;
    const url = URL.createObjectURL(new Blob([archiveBuffer], { type: 'application/zip' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${backupFileName()}.zip`;
    link.click();
    URL.revokeObjectURL(url);
    setLastBackupAt(at);
    setLocalBackupError(null);
    if (!options?.silent) {
      notify('success', 'Backup downloaded', 'Saved to your Downloads folder: all data, an Excel workbook and an SQL copy.');
      recordAudit('backup.exported', `ZIP backup downloaded (${sales.length} bills, ${products.length} products)`);
    }
    return true;
  };

  /**
   * Danger zone: delete every shop bill, e.g. to re-import a cleaned history.
   * Always saves a full backup first; aborts if the backup fails. Bills leave
   * this device now and the cloud copy on the next sync (same queue as removed
   * imports, so a cloud download cannot bring them back).
   */
  const [wipeSalesConfirm, setWipeSalesConfirm] = React.useState('');
  const [wipingSales, setWipingSales] = React.useState(false);
  const deleteAllSales = async () => {
    if (wipeSalesConfirm.trim().toUpperCase() !== 'DELETE' || wipingSales) return;
    setWipingSales(true);
    try {
      const backedUp = await exportBackup();
      if (!backedUp) {
        notify('error', 'Nothing was deleted', 'The backup could not be saved, so your bills were kept. Fix the backup and try again.');
        return;
      }
      const ids = salesRef.current.map(s => s.id);
      for (const id of ids) purgedSaleIdsRef.current.add(id);
      savePurgedSaleIds(activeTenantId);
      setSales([]);
      issuedBillNumbers.current = [];
      setWipeSalesConfirm('');
      recordAudit('settings.updated', `Deleted all ${ids.length} shop bills (backup saved first)`);
      notify('success', 'All sales deleted', `${ids.length.toLocaleString('en-IN')} bills removed from this device${cloudActive ? ' and, on the next sync, from your cloud' : ''}. A backup was saved first. You can import your file now.`, { duration: 9000 });
    } finally {
      setWipingSales(false);
    }
  };

  /** Desktop & Mobile app: save every invoice in Documents/OlaiBooks/<Business>/Invoices/YYYY/MM-Mon. */
  const saveInvoiceToLaptop = async (sale: Sale, options?: { announce?: boolean }) => {
    const bridge = getDesktopBridge();
    if (!bridge) {
      if (isAndroidApp()) {
        const html = buildInvoiceHtml(sale, shop, { template: 'classic-gst', autoPrint: false });
        const when = new Date(sale.date);
        const months = ['01-Jan', '02-Feb', '03-Mar', '04-Apr', '05-May', '06-Jun', '07-Jul', '08-Aug', '09-Sep', '10-Oct', '11-Nov', '12-Dec'];
        const mobileRes = await saveMobileDocumentFile({
          business: shop.name,
          folder: 'Invoices',
          subPath: `${when.getFullYear()}/${months[when.getMonth()]}`,
          fileName: `${sale.number}.html`,
          data: html,
        });
        if (mobileRes.ok && mobileRes.path) {
          setSales(current => current.map(s => (s.id === sale.id ? { ...s, filePath: mobileRes.path } : s)));
          void refreshMobileFiles();
          if (options?.announce) notify('success', 'Invoice saved on phone', mobileRes.path);
        }
      }
      return;
    }
    const html = buildInvoiceHtml(sale, shop, { template: 'classic-gst', autoPrint: false });
    const result = await bridge.saveInvoiceFile({ html, fileName: sale.number, business: shop.name, date: sale.date });
    if (!result.ok || !result.path) {
      notify('warning', 'Invoice PDF not saved', `${sale.number} is safe in the app, but the PDF couldn’t be written: ${result.error || 'unknown error'}.`);
      return;
    }
    setSales(current => current.map(s => (s.id === sale.id ? { ...s, filePath: result.path } : s)));
    if (options?.announce) {
      notify('success', 'Invoice PDF saved', result.path, { action: { label: 'Open folder', onClick: () => { void bridge.openFolder('invoices', shop.name); } } });
    }
  };

  // Desktop paths + mobile files + signed-in account details for the "Account, Data & Help" tab
  React.useEffect(() => {
    try { setAccount(JSON.parse(sessionStorage.getItem('olaibooks_account') || sessionStorage.getItem('ollaibooks_account') || 'null')); } catch { setAccount(null); }
    const bridge = getDesktopBridge();
    if (bridge) void bridge.getPaths(shop.name).then(setDesktopPaths).catch(() => setDesktopPaths(null));
    void refreshMobileFiles();
  }, [shop.name, refreshMobileFiles]);

  // Flush queued website order updates when back online
  React.useEffect(() => {
    if (!online || posSessionMode !== 'online' || !authReady || !ready || loadedTenantId !== activeTenantId || !pendingWebsiteUpdates.length) return;
    let cancelled = false;
    const flush = async () => {
      const remaining: PendingWebsiteUpdate[] = [];
      for (const item of pendingWebsiteUpdates) {
        try {
          if (item.deleteOrder) {
            await ApiClient.delete(`/orders/${item.orderId}`).catch(err => {
              if (err instanceof Error && /not found|404/i.test(err.message)) return;
              throw err;
            });
            continue;
          }
          if (item.generateInvoice) await ApiClient.post(`/orders/${item.orderId}/generate-invoice`, item.invoiceNumber ? { invoiceNumber: item.invoiceNumber } : undefined).catch(() => undefined);
          if (item.orderStatus || item.paymentStatus) {
            await ApiClient.patch(`/orders/${item.orderId}/status`, {
              ...(item.orderStatus ? { orderStatus: item.orderStatus } : {}),
              ...(item.paymentStatus ? { paymentStatus: item.paymentStatus } : {}),
            }).catch(err => {
              if (err instanceof Error && /not found|404/i.test(err.message)) return;
              throw err;
            });
          }
        } catch {
          remaining.push(item);
        }
      }
      if (!cancelled) {
        setPendingWebsiteUpdates(remaining);
        if (remaining.length < pendingWebsiteUpdates.length) void refreshWebsiteOrders();
      }
    };
    void flush();
    return () => { cancelled = true; };
  }, [online, posSessionMode, authReady, ready, loadedTenantId, activeTenantId, pendingWebsiteUpdates, refreshWebsiteOrders]);

  // Desktop auto-backup (ZIP + Excel copies of every bill). It is heavy, so it runs at
  // most once an hour, built in a background worker, and waits for a quiet moment
  // (30 s without typing or clicks; never more than 2 hours). It used to run 30 s after
  // every change and froze billing for seconds each time. Changes not yet backed up
  // when the app closes are backed up a few minutes after the next start. The device
  // database itself is still saved within a moment of every change.
  // Cloud sync remains independently controlled by the user's cloud setting.
  const exportBackupRef = React.useRef(exportBackup);
  exportBackupRef.current = exportBackup;
  const lastBackupAtRef = React.useRef(lastBackupAt);
  lastBackupAtRef.current = lastBackupAt;
  const backupDirtyRef = React.useRef(false);
  const autoBackupRunningRef = React.useRef(false);
  const lastAutoBackupTryRef = React.useRef(0);
  const lastInputAtRef = React.useRef(Date.now());
  React.useEffect(() => {
    const mark = () => { lastInputAtRef.current = Date.now(); };
    window.addEventListener('keydown', mark, true);
    window.addEventListener('pointerdown', mark, true);
    return () => {
      window.removeEventListener('keydown', mark, true);
      window.removeEventListener('pointerdown', mark, true);
    };
  }, []);
  React.useEffect(() => {
    if (!ready || loadedTenantId !== activeTenantId) return;
    if (!sales.length && !products.length && !purchases.length) return;
    backupDirtyRef.current = true;
  }, [ready, loadedTenantId, activeTenantId, sales, products, purchases, inventory, reminders, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate]);
  React.useEffect(() => {
    if (!ready || loadedTenantId !== activeTenantId || !getDesktopBridge()) return;
    const openedAt = Date.now();
    const HOUR = 60 * 60 * 1000;
    const timer = window.setInterval(() => {
      if (!backupDirtyRef.current || autoBackupRunningRef.current) return;
      const now = Date.now();
      const lastBackup = Math.max(Date.parse(lastBackupAtRef.current || '') || 0, lastAutoBackupTryRef.current);
      if (now - openedAt < 3 * 60 * 1000 || now - lastBackup < HOUR) return;
      const quiet = now - lastInputAtRef.current >= 30 * 1000;
      if (!quiet && now - lastBackup < 2 * HOUR) return;
      backupDirtyRef.current = false;
      autoBackupRunningRef.current = true;
      lastAutoBackupTryRef.current = now;
      void exportBackupRef.current({ silent: true })
        .then(ok => { if (!ok) backupDirtyRef.current = true; })
        .catch(() => { backupDirtyRef.current = true; })
        .finally(() => { autoBackupRunningRef.current = false; });
    }, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [ready, loadedTenantId, activeTenantId]);

  const backupAgeDays = lastBackupAt ? Math.floor((Date.now() - new Date(lastBackupAt).getTime()) / 864e5) : null;
  const billsSinceBackup = lastBackupAt ? sales.filter(s => s.date > lastBackupAt).length : sales.length;
  const autoDeviceBackup = Boolean(getDesktopBridge());
  // With automatic device backups on, there is nothing to remind about.
  const backupOverdue = !autoDeviceBackup && (sales.length + products.length + purchases.length) > 0 && (backupAgeDays === null || backupAgeDays >= 7);

  /** "Allow & continue": protect local storage, get file permission, save the first backup. One toast only. */
  const allowDeviceStorage = async () => {
    try { localStorage.setItem(STORAGE_CONSENT_KEY, 'granted'); } catch { /* ignore */ }
    setStorageConsent('granted');
    setStoragePersistence(await requestPersistentStorage());
    const files = canWriteDeviceFiles() ? await requestPermission('files') : 'unsupported';
    recordAudit('settings.updated', 'Device storage allowed: automatic local backups on');
    const bridge = getDesktopBridge();
    if (bridge && await exportBackup({ silent: true })) {
      notify('success', 'This device is ready', 'Bills save here automatically, and a backup ZIP is kept in Documents/OlaiBooks.', {
        action: { label: 'Open folder', onClick: () => { void bridge.openFolder('backups', shop.name); } },
      });
      return;
    }
    if (files === 'denied') {
      notify('warning', 'Bills are saved — file access is off', 'Backups can’t be written to Documents. Turn it on in Settings → Permissions.');
      return;
    }
    if (canWriteDeviceFiles()) void refreshMobileFiles();
    notify('success', 'This device is ready', 'Every bill is saved here automatically, even without internet.');
  };
  const deferDeviceStorage = () => {
    try { localStorage.setItem(STORAGE_CONSENT_KEY, 'later'); } catch { /* ignore */ }
    setStorageConsent('later');
  };

  // ---------------------------------------------------------------------------
  // Setting Cloud copy: all bills, invoices, reports, products, purchases,
  // stock, shop settings, reminders, held orders & audit log sync ONLY to the
  // client's own Postgres (Setting Cloud). Main cloud holds login & subscription only.
  // ---------------------------------------------------------------------------
  const cloudChecked = React.useRef<string | null>(null);

  const [savingProfileCloud, setSavingProfileCloud] = React.useState(false);

  const syncBusinessProfileToCloud = React.useCallback(async (manual = false) => {
    const resolvedState = (shop as { state?: string }).state || resolvedShopState?.name || '';
    const extractedPin = shop.postalCode?.trim() || (shop.address.match(/\b(\d{6})\b/)?.[1] || '');
    const addressParts = shop.address.split(',').map((part) => part.trim()).filter(Boolean);
    const fallbackCity = addressParts.length >= 2
      ? addressParts[addressParts.length - 1].replace(/\b\d{6}\b/g, '').trim()
      : '';
    const resolvedCity = shop.city?.trim() || fallbackCity;

    const missing: string[] = [];
    if (!shop.name?.trim() || shop.name.trim().length < 2) missing.push('Legal Business Name');
    if (!shop.email?.trim() || !shop.email.includes('@')) missing.push('Email');
    if (!shop.phone?.trim() || shop.phone.trim().length < 5) missing.push('Phone Number');
    if (!shop.address?.trim() || shop.address.trim().length < 3) missing.push('Store Address');
    if (!resolvedCity || resolvedCity.length < 2) missing.push('City');
    if (!resolvedState || resolvedState.length < 2) missing.push('Business State');
    if (!extractedPin || extractedPin.length < 3) missing.push('PIN / Postal Code');

    if (missing.length) {
      if (manual) {
        notify('warning', 'Complete all required profile fields', `Please fill: ${missing.join(', ')}.`);
      }
      return false;
    }

    if (!online || posSessionMode !== 'online') {
      if (manual) {
        notify('info', 'Saved on this device', 'Connect to the internet to sync your business profile to the server.');
      }
      return false;
    }

    if (manual) setSavingProfileCloud(true);
    try {
      const existing = await ApiClient.get<{ invoicePrefix?: string }>('/business-profile').catch(() => null);
      const invoicePrefix = existing?.invoicePrefix && /^[A-Za-z0-9/-]{1,16}$/.test(existing.invoicePrefix)
        ? existing.invoicePrefix
        : 'INV-';
      await ApiClient.request('/business-profile', {
        method: 'PATCH',
        body: JSON.stringify({
          legalName: shop.name.trim(),
          tradeName: shop.name.trim(),
          email: shop.email!.trim(),
          phone: shop.phone.trim(),
          gstin: shop.gstin?.trim() || '',
          streetAddress: shop.address.trim(),
          city: resolvedCity,
          state: resolvedState,
          postalCode: extractedPin,
          country: 'India',
          invoicePrefix,
          upiId: shop.upiId?.trim() || '',
        }),
      });
      if ((!shop.city && resolvedCity) || (!shop.postalCode && extractedPin)) {
        setShop((prev) => ({
          ...prev,
          city: prev.city || resolvedCity,
          postalCode: prev.postalCode || extractedPin,
        }));
      }
      if (manual) {
        recordAudit('settings.updated', 'Business profile synced to cloud');
        notify('success', 'Business profile synced', 'Your server profile is updated and ready for website orders.');
      }
      return true;
    } catch (reason: any) {
      if (manual) {
        notify('error', 'Could not sync business profile', reason?.message || 'Check your profile fields and try again.');
      }
      return false;
    } finally {
      if (manual) setSavingProfileCloud(false);
    }
  }, [shop, resolvedShopState, online, posSessionMode, notify, recordAudit]);

  const pushWorkspaceCopy = React.useCallback(async (manual = false) => {
    if (!cloudDb?.configured) return false;
    return pushToOwnDatabase(manual);
  }, [cloudDb?.configured, pushToOwnDatabase]);

  /** Uploads sales, invoices, reports, products & settings ONLY to Setting Cloud (client's own Postgres). */
  const syncEverything = async () => {
    if (!cloudDb?.configured) {
      notify('info', 'Connect Setting Cloud first', 'Main cloud stores login & subscription only. Paste your Postgres connection string below to sync sales, invoices & reports.');
      return;
    }
    if (!online) { notify('offline', 'You’re offline', 'Everything is saved on this device. Sync again when you’re online.'); return; }
    if (cloudBusy !== 'idle') return;
    setCloudBusy('backup');
    try {
      const api = getDesktopBridge()?.cloudDb;
      if (api) {
        const pulled = await api.pull(cloudDbWorkspaceId).catch(() => null);
        if (pulled?.ok && pulled.data) {
          const { settings, sales: dbSales, products: dbProducts, purchases: dbPurchases, stock, website_orders: dbWebsiteOrders = [] } = pulled.data;
          const localSaleIds = new Set(sales.map((s) => s.id));
          const localProdIds = new Set(products.map((p) => p.id));
          const localWebOrderIds = new Set(websiteOrders.map((o) => String(o.id)));
          const hasIncoming = (dbSales as Sale[]).some((s) => s.id && !localSaleIds.has(s.id))
            || (dbProducts as Product[]).some((p) => p.id && !localProdIds.has(p.id))
            || (dbWebsiteOrders as any[]).some((o) => o?.id && !localWebOrderIds.has(String(o.id)))
            || (!sales.length && !products.length && (dbPurchases.length > 0 || stock.length > 0 || Boolean(settings)));
          if (hasIncoming) {
            mergeRemoteCopy(
              { ...(settings || {}), products: dbProducts, purchases: dbPurchases, inventory: stock, websiteOrders: dbWebsiteOrders },
              (dbSales as Sale[]).map((sale) => ({ ...sale, sync: 'synced' as const })),
              true,
              'Setting Cloud',
            );
          }
        }
      }
      const ok = await pushToOwnDatabase(true);
      if (ok) recordAudit('sync.success', 'Setting Cloud backup: sales, invoices, reports & workspace synced compressed');
    } finally {
      setCloudBusy('idle');
    }
  };

  /**
   * Merges the cloud copy into this device. Never deletes anything here:
   * bills/products/reminders are added by ID; settings fill only empty fields
   * (or everything, when this device has no data yet).
   */
  /** Adds a cloud copy (account or own database) to this device; never deletes here. */
  const mergeRemoteCopy = React.useCallback((data: any, incomingSales: Sale[], automatic: boolean, sourceLabel: string) => {
      // Bills removed here but not yet deleted from the cloud must not come back.
      const purged = purgedSaleIdsRef.current;
      const cloudSales = purged.size ? incomingSales.filter(s => !purged.has(s.id)) : incomingSales;
      const cloudProducts: Product[] = Array.isArray(data.products) ? data.products : [];
      const cloudDeletedProductIds: string[] = Array.isArray(data.deletedProductIds)
        ? data.deletedProductIds.filter((id: unknown): id is string => typeof id === 'string')
        : [];
      const mergedDeletedIds = Array.from(new Set([...deletedProductIds, ...cloudDeletedProductIds])).slice(-5000);
      const deletedSet = new Set(mergedDeletedIds);
      const visibleCloudProducts = cloudProducts.filter(p => !deletedSet.has(p.id));
      const cloudPurchases: PurchaseRecord[] = Array.isArray(data.purchases) ? data.purchases : [];
      const cloudInventory: InventoryItem[] = Array.isArray(data.inventory) ? data.inventory : [];
      const cloudReminders: PosReminder[] = Array.isArray(data.reminders) ? data.reminders : [];
      const cloudHeldOrders: HeldOrder[] = Array.isArray(data.heldOrders) ? data.heldOrders : [];
      const cloudPendingWebsiteUpdates: PendingWebsiteUpdate[] = Array.isArray(data.pendingWebsiteUpdates) ? data.pendingWebsiteUpdates : [];
      const cloudAudit: AuditEntry[] = Array.isArray(data.auditLog) ? data.auditLog : [];
      const cloudDeletedWebIds: string[] = Array.isArray(data.deletedWebsiteOrderIds)
        ? data.deletedWebsiteOrderIds.filter((id: unknown): id is string => typeof id === 'string')
        : [];
      const mergedDeletedWebIds = Array.from(new Set([...deletedWebsiteOrderIdsRef.current, ...cloudDeletedWebIds])).slice(-5000);
      const deletedWebSet = new Set(mergedDeletedWebIds);
      const cloudWebsiteOrders: any[] = (Array.isArray(data.websiteOrders) ? data.websiteOrders : [])
        .filter((o: any) => o?.id && !deletedWebSet.has(String(o.id)));
      if (!cloudSales.length && !visibleCloudProducts.length && !cloudDeletedProductIds.length && !cloudPurchases.length && !cloudReminders.length && !cloudHeldOrders.length && !cloudPendingWebsiteUpdates.length && !cloudWebsiteOrders.length && !data.shop) {
        if (!automatic) notify('info', `Nothing in ${sourceLabel} yet`, 'Sync once to make the first copy.');
        return;
      }
      const deviceWasEmpty = !products.length && !sales.length;
      // Each list keeps its current array when the cloud brings nothing new, so a check
      // that finds nothing changes nothing: no save, re-render or upload follows it.
      const addMissing = <T extends { id?: string },>(current: T[], incoming: T[]): T[] => {
        if (!incoming.length) return current;
        const seen = new Set<string>();
        for (const item of current) if (item.id) seen.add(item.id);
        const extra = incoming.filter(item => item.id && !seen.has(item.id));
        return extra.length ? [...current, ...extra] : current;
      };
      const without = <T,>(current: T[], drop: (item: T) => boolean): T[] => (current.some(drop) ? current.filter(item => !drop(item)) : current);
      // Sets, not nested .some(): with 16k bills on both sides a nested scan froze the app.
      let newBills = 0;
      if (cloudSales.length) {
        const localSaleIds = new Set(sales.map(s => s.id));
        newBills = cloudSales.filter(sale => !localSaleIds.has(sale.id)).length;
      }
      const localProductIds = new Set(products.map(p => p.id));
      const newProducts = visibleCloudProducts.filter(p => !localProductIds.has(p.id)).length;
      // Bills that came from the cloud are already there: don't upload them again.
      for (const sale of cloudSales) pushedSalesRef.current.add(sale);
      setSales(current => {
        const next = addMissing(current, cloudSales);
        return next === current ? current : next.sort((a, b) => b.date.localeCompare(a.date));
      });
      const localDeletedProductIds = new Set(deletedProductIds);
      if (cloudDeletedProductIds.some(id => !localDeletedProductIds.has(id))) setDeletedProductIds(mergedDeletedIds);
      const localDeletedWebIds = new Set(deletedWebsiteOrderIdsRef.current);
      if (cloudDeletedWebIds.some(id => !localDeletedWebIds.has(id))) setDeletedWebsiteOrderIds(mergedDeletedWebIds);
      setProducts(current => addMissing(without(current, p => deletedSet.has(p.id)), visibleCloudProducts));
      setPurchases(current => {
        const next = addMissing(current, cloudPurchases);
        return next === current ? current : next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      });
      setInventory(current => addMissing(current, cloudInventory));
      setReminders(current => addMissing(current, cloudReminders));
      if (cloudHeldOrders.length) setHeldOrders(current => addMissing(current, cloudHeldOrders));
      setPendingWebsiteUpdates(current => addMissing(current, cloudPendingWebsiteUpdates));
      if (cloudWebsiteOrders.length || mergedDeletedWebIds.length) {
        const cloudImported = cloudWebsiteOrders.filter((o: any) => String(o?.id).startsWith('imp-'));
        const cloudRemoteWeb = cloudWebsiteOrders.filter((o: any) => !String(o?.id).startsWith('imp-'));
        setImportedWebsiteOrders(current => addMissing(without(current, o => deletedWebSet.has(o.id)), cloudImported));
        setWebsiteOrders(current => {
          const next = addMissing(without(current, (o: any) => deletedWebSet.has(String(o.id))), cloudRemoteWeb);
          return next === current ? current : next.sort((a, b) => {
            const da = Date.parse(String(a?.orderDate || a?.createdAt || 0)) || 0;
            const db = Date.parse(String(b?.orderDate || b?.createdAt || 0)) || 0;
            return db - da;
          });
        });
      }
      setAuditLog(current => addMissing(current, cloudAudit));
      if (data.shop) {
        setShop(prev => {
          if (deviceWasEmpty) return { ...prev, ...data.shop };
          const mine = prev as Record<string, unknown>;
          let filled: Record<string, unknown> | null = null;
          for (const [key, value] of Object.entries(data.shop as Record<string, unknown>)) {
            const own = mine[key];
            if ((own === undefined || own === '' || own === null) && value !== own) {
              filled = filled || { ...mine };
              filled[key] = value;
            }
          }
          return filled ? (filled as unknown as Shop) : prev;
        });
      }
      if (deviceWasEmpty && typeof data.taxEnabled === 'boolean') setTaxEnabled(data.taxEnabled);
      if (deviceWasEmpty && typeof data.taxRate === 'number') setTaxRate(data.taxRate);
      // Background check on open / return: stay quiet when the other device added nothing.
      if (automatic && !deviceWasEmpty && newBills === 0 && newProducts === 0) return;
      recordAudit('backup.restored', `${sourceLabel} merged: ${newBills} new bill(s), ${newProducts} new product(s)`);
      notify('success', automatic && !deviceWasEmpty ? `${newBills} new bill${newBills === 1 ? '' : 's'} from your other device` : automatic ? 'Your data is back on this device' : `Restored from ${sourceLabel}`, `${newBills} bill${newBills === 1 ? '' : 's'} and ${newProducts} product${newProducts === 1 ? '' : 's'} added. Nothing on this device was removed.`);
  }, [products, deletedProductIds, sales, notify, recordAudit]);

  // Newest cloud change time among the bills downloaded so far (per database), so the
  // check on returning to the window downloads only bills changed since, not every bill.
  const pullCursorRef = React.useRef<{ key: string; cursor: string | null }>({ key: '', cursor: null });
  const restoreFromCloud = React.useCallback(async (automatic = false, onlyChanges = false) => {
    const api = getDesktopBridge()?.cloudDb;
    if (!api || !cloudDb?.configured || cloudBusy !== 'idle') {
      if (!automatic) notify('info', 'Connect Setting Cloud first', 'Main cloud stores login & subscription only. Connect your Postgres database in Settings to restore sales, invoices & reports.');
      return;
    }
    setCloudBusy('restore');
    try {
      const pullKey = `${cloudDbWorkspaceId}|${cloudDb?.host || ''}|${cloudDb?.database || ''}`;
      const known = pullCursorRef.current.key === pullKey ? pullCursorRef.current.cursor : null;
      // 10 minutes of overlap, so a bill saved while the last check ran is not missed.
      const salesSince = onlyChanges && known ? new Date(Date.parse(known) - 10 * 60 * 1000).toISOString() : undefined;
      const result = await api.pull(cloudDbWorkspaceId, salesSince ? { salesSince } : undefined);
      if (!result.ok || !result.data) {
        if (!automatic) notify('error', 'Couldn’t restore from Setting Cloud', result.error || 'Check your internet and database connection.');
        return;
      }
      const { settings, sales: dbSales, products: dbProducts, purchases: dbPurchases, stock, website_orders: dbWebsiteOrders = [], salesCursor = null } = result.data;
      pullCursorRef.current = {
        key: pullKey,
        cursor: salesSince ? ([known, salesCursor].filter((t): t is string => Boolean(t)).sort().pop() ?? null) : salesCursor,
      };
      cloudChecked.current = activeTenantId;
      mergeRemoteCopy(
        { ...(settings || {}), products: dbProducts, purchases: dbPurchases, inventory: stock, websiteOrders: dbWebsiteOrders },
        (dbSales as Sale[]).map((sale) => ({ ...sale, sync: 'synced' as const })),
        automatic,
        'Setting Cloud',
      );
    } catch {
      if (!automatic) notify('error', 'Couldn’t restore from Setting Cloud', 'Check your internet and try again. Nothing on this device was changed.');
    } finally {
      setCloudBusy('idle');
    }
  }, [cloudDb?.configured, cloudDb?.host, cloudDb?.database, cloudBusy, cloudDbWorkspaceId, activeTenantId, notify, mergeRemoteCopy]);

  React.useEffect(() => {
    const api = getDesktopBridge()?.cloudDb;
    if (!api) return;
    void api.status().then((st) => { if (st.ok) setCloudDb(st); });
  }, []);

  // Internet back after a failed sync: retry only when Local + Cloud + Automatic sync are active.
  const pushRef = React.useRef<() => void>(() => {});
  pushRef.current = () => { if (cloudAuto && cloudDb?.lastError) void pushToOwnDatabase(); };
  React.useEffect(() => {
    const onOnline = () => pushRef.current();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Auto-sync changed workspace data (compressed) only when Local + Cloud AND Automatic sync are enabled
  React.useEffect(() => {
    if (!cloudAuto || !online || !ready || loadedTenantId !== activeTenantId) return;
    if (!sales.length && !products.length && !purchases.length && !inventory.length && !remoteWebsiteOrders.length && !importedWebsiteOrders.length && !deletedWebsiteOrderIds.length) return;
    const timer = window.setTimeout(() => { void pushToOwnDatabase(false); }, 8000);
    return () => window.clearTimeout(timer);
  }, [cloudAuto, online, ready, loadedTenantId, activeTenantId, pushToOwnDatabase, sales.length, products.length, purchases.length, inventory.length, remoteWebsiteOrders.length, websiteOrdersRevision, importedWebsiteOrders.length, deletedWebsiteOrderIds.length]);

  const connectOwnDatabase = async () => {
    const api = getDesktopBridge()?.cloudDb;
    if (!api || !cloudDbInput.trim()) return;
    setCloudDbBusy('connect');
    try {
      const result = await api.connect(cloudDbInput.trim());
      if (!result.ok) { notify('error', 'Could not connect', result.error || 'Check the connection string.'); return; }
      setCloudDb(result);
      setCloudDbInput('');
      setShop((prev) => ({ ...prev, cloudStorage: 'cloud', cloudSync: prev.cloudSync || 'manual' }));
      recordAudit('settings.updated', `Cloud database connected (${result.host})`);
      const pulled = await api.pull(cloudDbWorkspaceId).catch(() => null);
      if (pulled?.ok && pulled.data) {
        const { settings, sales: dbSales, products: dbProducts, purchases: dbPurchases, stock, website_orders: dbWebsiteOrders = [] } = pulled.data;
        const localSaleIds = new Set(sales.map((s) => s.id));
        const localProdIds = new Set(products.map((p) => p.id));
        const localWebOrderIds = new Set(websiteOrders.map((o) => String(o.id)));
        const hasIncoming = (dbSales as Sale[]).some((s) => s.id && !localSaleIds.has(s.id))
          || (dbProducts as Product[]).some((p) => p.id && !localProdIds.has(p.id))
          || (dbWebsiteOrders as any[]).some((o) => o?.id && !localWebOrderIds.has(String(o.id)))
          || (!sales.length && !products.length && (dbPurchases.length > 0 || stock.length > 0 || Boolean(settings)));
        if (hasIncoming) {
          mergeRemoteCopy(
            { ...(settings || {}), products: dbProducts, purchases: dbPurchases, inventory: stock, websiteOrders: dbWebsiteOrders },
            (dbSales as Sale[]).map((sale) => ({ ...sale, sync: 'synced' as const })),
            true,
            'Setting Cloud',
          );
        }
      }
      if (syncMode === 'auto') {
        notify('success', 'Database connected', `${result.host} · syncing your data now…`);
        await pushToOwnDatabase(true);
      } else {
        notify('success', 'Database connected', `${result.host} · synced existing database records. Click "Sync now" anytime to upload changes.`);
      }
    } catch (error) {
      notify('error', 'Could not connect', error instanceof Error ? error.message : 'Check the connection string.');
    } finally {
      setCloudDbBusy('idle');
    }
  };

  const disconnectOwnDatabase = async () => {
    const api = getDesktopBridge()?.cloudDb;
    if (!api || !window.confirm('Stop syncing to this database? Data already in the database stays there; this computer keeps everything.')) return;
    try {
      await api.disconnect();
      setCloudDb({ configured: false });
      recordAudit('settings.updated', 'Cloud database disconnected');
    } catch (error) {
      notify('error', 'Could not disconnect', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const restoreFromOwnDatabase = async () => {
    const api = getDesktopBridge()?.cloudDb;
    if (!api || !window.confirm('Bring the copy in your database onto this computer? Missing bills, products and purchases are added; nothing here is deleted.')) return;
    setCloudDbBusy('restore');
    try {
      const result = await api.pull(cloudDbWorkspaceId);
      if (!result.ok || !result.data) { notify('error', 'Could not restore', result.error || 'Unknown error'); return; }
      const { settings, sales: dbSales, products: dbProducts, purchases: dbPurchases, stock, website_orders: dbWebsiteOrders = [] } = result.data;
      mergeRemoteCopy(
        { ...(settings || {}), products: dbProducts, purchases: dbPurchases, inventory: stock, websiteOrders: dbWebsiteOrders },
        (dbSales as Sale[]).map((sale) => ({ ...sale, sync: 'synced' as const })),
        false,
        'your Setting Cloud database',
      );
    } catch (error) {
      notify('error', 'Could not restore', error instanceof Error ? error.message : 'Check your internet and database connection.');
    } finally {
      setCloudDbBusy('idle');
    }
  };

  const renderOwnCloudDbCard = () => (
    <div className="pos-data-card pos-help-card">
      <div className="pos-data-heading">
        <div>
          <h2>Storage &amp; Setting Cloud sync</h2>
          <span>Choose Local only or Local + Cloud, and Manual vs Automatic sync</span>
        </div>
        <Database size={20} />
      </div>

      {/* Step 1: Local only vs Local + Cloud */}
      <div className="mb-3">
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">1. Where to store sales, bills &amp; reports</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              setShop((prev) => ({ ...prev, cloudStorage: 'local' }));
              recordAudit('settings.updated', 'Storage mode set to Local device only');
              notify('success', 'Local device only', 'Sales, bills & reports stay strictly on this device.');
            }}
            className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
              storageChoice === 'local'
                ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <b className="text-xs text-slate-900">Local device only</b>
              {storageChoice === 'local' && <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Active</span>}
            </div>
            <span className="mt-1 text-[11px] text-slate-600">Recommended if you don&apos;t need cloud storage. Nothing leaves this computer.</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShop((prev) => ({ ...prev, cloudStorage: 'cloud', cloudSync: prev.cloudSync || 'manual' }));
              recordAudit('settings.updated', 'Storage mode set to Local + Setting Cloud');
              notify('success', 'Local + Cloud enabled', cloudDb?.configured ? `Sync mode: ${syncMode === 'auto' ? 'Automatic' : 'Manual'}.` : 'Connect your Postgres string below to sync to your own cloud.');
            }}
            className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
              storageChoice === 'cloud'
                ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-600'
                : 'border-slate-200 bg-white hover:border-slate-300'
            }`}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <b className="text-xs text-slate-900">Local + Cloud (Setting Cloud)</b>
              {storageChoice === 'cloud' && <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Active</span>}
            </div>
            <span className="mt-1 text-[11px] text-slate-600">Saves on this device AND keeps a gzip-compressed copy in your own Postgres DB.</span>
          </button>
        </div>
      </div>

      {/* Step 2: Manual vs Automatic sync (visible when Local + Cloud selected) */}
      {storageChoice === 'cloud' && (
        <div className="mb-3">
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">2. When should it sync to Setting Cloud?</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setShop((prev) => ({ ...prev, cloudSync: 'manual' }));
                recordAudit('settings.updated', 'Setting Cloud sync set to Manual');
                notify('success', 'Manual sync active', 'No automatic background sync. Click "Sync now" whenever you want to upload.');
              }}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                syncMode === 'manual'
                  ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <b className="text-xs text-slate-900">Manual sync</b>
                {syncMode === 'manual' && <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Selected</span>}
              </div>
              <span className="mt-1 text-[11px] text-slate-600">Syncs ONLY when you press &ldquo;Sync now&rdquo;. Zero automatic background usage.</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShop((prev) => ({ ...prev, cloudSync: 'auto' }));
                recordAudit('settings.updated', 'Setting Cloud sync set to Automatic');
                notify('success', 'Automatic sync enabled', 'New changes compress & sync automatically whenever online.');
              }}
              className={`flex flex-col items-start rounded-xl border p-3 text-left transition cursor-pointer ${
                syncMode === 'auto'
                  ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <b className="text-xs text-slate-900">Automatic sync</b>
                {syncMode === 'auto' && <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Selected</span>}
              </div>
              <span className="mt-1 text-[11px] text-slate-600">Compresses and syncs automatically whenever this device is online.</span>
            </button>
          </div>
        </div>
      )}

      {storageChoice === 'local' ? (
        <div className="pos-backup-status ok">
          <ShieldCheck size={18} />
          <div>
            <b>Local device only · Cloud sync is OFF</b>
            <span>
              {cloudDb?.configured
                ? `Your Postgres (${cloudDb.host}) is saved but paused. Nothing is uploaded while Local device only is selected.`
                : 'Sales, bills, products & reports are stored only on this computer. Choose Local + Cloud above if you ever want cloud storage.'}
            </span>
          </div>
        </div>
      ) : !getDesktopBridge()?.cloudDb ? (
        <p className="pos-help-note">Setting Cloud Postgres sync is available in the OlaiBooks Windows / Mac desktop app. Browser billing stays on this device.</p>
      ) : cloudDb?.configured ? (
        <>
          <div className={`pos-backup-status ${cloudDb.lastError ? 'warn' : 'ok'}`}>
            {cloudDb.lastError ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
            <div>
              <b>Connected · {cloudDb.host} / {cloudDb.database} ({syncMode === 'auto' ? 'Automatic' : 'Manual'})</b>
              <span>
                {cloudDb.lastError
                  ? `Last sync failed: ${cloudDb.lastError}`
                  : cloudDb.lastSyncAt
                    ? `Last synced ${new Date(cloudDb.lastSyncAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${syncMode === 'auto' ? 'syncs automatically after changes' : 'manual sync mode (click Sync now to update)'}`
                    : syncMode === 'manual' ? 'Manual sync mode · click Sync now when ready' : 'Not synced yet'}
                {cloudDb.lastStats && cloudDb.lastStats.rawBytes > 0
                  ? ` · Compressed ${formatBytesShort(cloudDb.lastStats.rawBytes)} → ${formatBytesShort(cloudDb.lastStats.compressedBytes)} (${cloudDb.lastStats.savedPercent}% saved)`
                  : ''}
              </span>
            </div>
          </div>
          <ul className="pos-help-list">
            <li>All local details (bills, website orders, products, purchases, stock, settings, reminders, held orders &amp; audit log) are stored <b>gzip-compressed</b> in the <b>olaibooks</b> schema.</li>
            <li>Only changed records are uploaded, minimizing storage and bandwidth on free Postgres plans.</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="pos-primary-action" disabled={cloudDbBusy !== 'idle'} onClick={() => void pushToOwnDatabase(true)}>
              <RefreshCw size={14} className={cloudDbBusy === 'sync' ? 'animate-spin' : ''} /> {cloudDbBusy === 'sync' ? 'Syncing…' : 'Sync now'}
            </button>
            <button type="button" className="pos-secondary-action" disabled={cloudDbBusy !== 'idle'} onClick={() => void restoreFromOwnDatabase()}>
              <ArrowDownToLine size={14} /> {cloudDbBusy === 'restore' ? 'Restoring…' : 'Restore from database'}
            </button>
            <button type="button" className="pos-secondary-action" disabled={cloudDbBusy !== 'idle'} onClick={() => void disconnectOwnDatabase()}>
              <X size={14} /> Disconnect
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="pos-help-note">Paste a Neon, Supabase, or Postgres connection string below to store compressed backups in your own free-tier cloud database.</p>
          <form className="mt-2 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void connectOwnDatabase(); }}>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={cloudDbInput}
              onChange={(e) => setCloudDbInput(e.target.value)}
              placeholder="postgresql://user:password@host/dbname?sslmode=require"
              aria-label="Postgres connection string"
              className="h-10 min-w-[260px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
            />
            <button type="submit" className="pos-primary-action" disabled={cloudDbBusy !== 'idle' || !cloudDbInput.trim()}>
              <Database size={14} /> {cloudDbBusy === 'connect' ? 'Connecting…' : 'Connect'}
            </button>
          </form>
          <ul className="pos-help-list">
            <li>Neon / Supabase: Dashboard → Connect → copy the connection string (with or without <code>psql</code>).</li>
            <li>Data is gzip-compressed before storage so free-tier database size and data transfer stay minimal.</li>
          </ul>
        </>
      )}
    </div>
  );

  // Local + Cloud: bring in bills uploaded from other devices when the app opens (all
  // bills), and again when the window comes back into view (at most every 5 minutes;
  // only bills changed since the last check). The merge only adds missing records,
  // so nothing on this device is overwritten.
  const autoRestoreTried = React.useRef<string | null>(null);
  const lastAutoPullAt = React.useRef(0);
  const restoreFromCloudRef = React.useRef(restoreFromCloud);
  restoreFromCloudRef.current = restoreFromCloud;
  React.useEffect(() => {
    if (!cloudActive || !online || !ready || loadedTenantId !== activeTenantId || autoRestoreTried.current === activeTenantId) return;
    autoRestoreTried.current = activeTenantId;
    lastAutoPullAt.current = Date.now();
    void restoreFromCloud(true);
  }, [cloudActive, online, ready, loadedTenantId, activeTenantId, restoreFromCloud]);
  React.useEffect(() => {
    if (!cloudActive || !online || !ready || loadedTenantId !== activeTenantId) return;
    const onVisible = () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastAutoPullAt.current < 5 * 60 * 1000) return;
      lastAutoPullAt.current = Date.now();
      void restoreFromCloudRef.current(true, true);
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [cloudActive, online, ready, loadedTenantId, activeTenantId]);

  const currentResetOnApril1 = shop.billSeries?.resetOnApril1 !== false;
  React.useEffect(() => {
    const active = shop.billSeries || DEFAULT_BILL_SERIES;
    setBillFormatInput(active.format || DEFAULT_BILL_SERIES.format);
    setBillStartNextInput(active.startNext ? String(active.startNext) : '');
  }, [shop.billSeries]);

  const oldBillPreview = oldLastBill.trim() ? seriesFromLastBill(oldLastBill, new Date(), { resetOnApril1: currentResetOnApril1 }) : null;
  const applyOldLastBill = () => {
    if (!oldBillPreview || 'error' in oldBillPreview) return;
    setShop(prev => ({ ...prev, billSeries: oldBillPreview.series }));
    recordAudit('settings.updated', `Bill numbering continues from ${oldLastBill.trim()} (next ${oldBillPreview.next})`);
    notify(
      'success',
      'Bill numbering updated',
      currentResetOnApril1
        ? `Next bill: ${oldBillPreview.next}. Restarts at 1 on 1 April.`
        : `Next bill: ${oldBillPreview.next}. Continuous numbering across years.`,
    );
    setOldLastBill('');
  };

  const applyCustomBillSeries = () => {
    const rawFormat = billFormatInput.trim() || DEFAULT_BILL_SERIES.format;
    const format = rawFormat.includes('{N}') ? rawFormat : `${rawFormat}{N}`;
    const parsedNext = Number.parseInt(billStartNextInput.trim(), 10);
    const fyNow = financialYearStart(new Date());
    const nextSeries: BillSeries = {
      ...(shop.billSeries || DEFAULT_BILL_SERIES),
      format,
      resetOnApril1: currentResetOnApril1,
      ...(Number.isFinite(parsedNext) && parsedNext >= 1 ? { startFy: fyNow, startNext: parsedNext } : { startFy: undefined, startNext: undefined }),
    };
    const nextPreview = nextBillNumber(nextSeries, sales, new Date());
    setShop(prev => ({ ...prev, billSeries: nextSeries }));
    recordAudit('settings.updated', `Bill numbering updated: ${nextPreview} (April 1 reset: ${currentResetOnApril1 ? 'on' : 'off'})`);
    notify('success', 'Bill numbering saved', `Next bill: ${nextPreview}.`);
  };

  /** Old bills from another software (BillPOS etc.) exported as Excel / CSV / JSON. */
  const importOldBills = async (file?: File) => {
    if (!file) return;
    setImportingOldBills(true);
    try {
      const { orders, warnings } = await importWebsiteOrdersFromFile(file);
      const taken = new Set(sales.map(s => `${financialYearStart(new Date(s.date))}|${s.number.trim().toLowerCase()}`));
      const added: Sale[] = [];
      let skipped = 0;
      for (const o of orders) {
        const number = String(o.orderNumber || '').trim();
        const date = o.orderDate && !Number.isNaN(Date.parse(o.orderDate)) ? new Date(o.orderDate).toISOString() : '';
        if (!number || !date) { skipped++; continue; }
        const dupKey = `${financialYearStart(new Date(date))}|${number.toLowerCase()}`;
        if (taken.has(dupKey)) { skipped++; continue; }
        taken.add(dupKey);
        const items: LineItem[] = o.items.map(i => ({ productId: `old-${makeId()}`, name: i.name, quantity: Number(i.quantity) || 1, price: Number(i.unitPrice) || 0, ...(i.sku ? { hsn: i.sku } : {}) }));
        const itemsTotal = Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100;
        const total = Number(o.total) > 0 ? Number(o.total) : itemsTotal;
        added.push({
          id: makeId(), number, date,
          customer: o.customer?.name || 'Walk-in', phone: o.customer?.phone || '',
          ...(o.customer?.address ? { customerAddress: o.customer.address } : {}),
          items, subtotal: total, discount: 0, taxRate: 0, gst: 0, total, paid: total,
          method: o.paymentMethod && o.paymentMethod !== 'Imported' ? o.paymentMethod : 'Cash',
          note: `Old bill imported from ${file.name}${o.notes ? ` · ${o.notes}` : ''}`,
          pickup: '', sync: 'synced',
        });
      }
      if (!added.length) {
        notify('warning', 'No new bills found', skipped ? `${skipped} bill(s) were already here or had no bill number/date.` : (warnings[0] || 'Check that the file has Bill No, Date, Item, Qty, Rate and Total columns.'));
        return;
      }
      setSales(current => [...current, ...added].sort((a, b) => b.date.localeCompare(a.date)));
      // Offer to continue numbering from the newest old bill.
      const newest = added.reduce((a, b) => (b.date > a.date ? b : a));
      setOldLastBill(newest.number);
      recordAudit('backup.restored', `Imported ${added.length} old bill(s) from ${file.name}`);
      notify('success', `${added.length} old bill${added.length === 1 ? '' : 's'} added`, `${skipped ? `${skipped} skipped (already here or incomplete). ` : ''}Newest: ${newest.number}. Check "Continue numbering" below to carry on from it.`, { duration: 9000 });
    } catch (error) {
      notify('error', 'Could not read the old bills file', error instanceof Error ? error.message : 'Unsupported file.');
    } finally {
      setImportingOldBills(false);
    }
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    try {
      const data = file.name.toLowerCase().endsWith('.zip')
        ? restoreJsonFromLocalArchive(new Uint8Array(await file.arrayBuffer()))
        : JSON.parse(await file.text());
      if (!Array.isArray(data.products) || !Array.isArray(data.sales)) throw new Error('Invalid backup format');
      if (storageLocked) {
        // The user chose to restore: the restored backup becomes this device's copy.
        unblockOfflinePosData(activeTenantId);
        setStorageLocked(false);
      }
      // Restore additively so importing an older backup never deletes newer local records.
      const mergeById = <T extends { id?: string },>(current: T[], incoming: T[]) => {
        const seen = new Set(current.map(item => item.id).filter(Boolean));
        return [...current, ...incoming.filter(item => !item.id || !seen.has(item.id))];
      };
      const importedProductIds = new Set(
        (data.products as Array<{ id?: unknown }>).map(p => (typeof p?.id === 'string' ? p.id : '')).filter(Boolean),
      );
      setDeletedProductIds(prev => prev.filter(id => !importedProductIds.has(id)));
      setProducts(current => mergeById(current, data.products));
      setSales(current => mergeById(current, data.sales));
      if (Array.isArray(data.purchases)) setPurchases(current => mergeById(current, data.purchases));
      if (Array.isArray(data.inventory)) setInventory(current => mergeById(current, data.inventory));
      if (Array.isArray(data.reminders)) setReminders(current => mergeById(current, data.reminders));
      if (Array.isArray(data.heldOrders)) setHeldOrders(current => mergeById(current, data.heldOrders));
      if (Array.isArray(data.websiteOrders)) setWebsiteOrders(current => mergeById(current, data.websiteOrders));
      if (Array.isArray(data.deletedWebsiteOrderIds)) setDeletedWebsiteOrderIds(prev => Array.from(new Set([...prev, ...data.deletedWebsiteOrderIds])).slice(-5000));
      if (Array.isArray(data.importedWebsiteOrders)) setImportedWebsiteOrders(current => mergeById(current, data.importedWebsiteOrders));
      if (Array.isArray(data.pendingWebsiteUpdates)) setPendingWebsiteUpdates(current => mergeById(current, data.pendingWebsiteUpdates));
      if (Array.isArray(data.auditLog)) setAuditLog(current => mergeById(current, data.auditLog));
      if (data.shop) setShop(prev => ({ ...prev, ...data.shop }));
      if (typeof data.taxEnabled === 'boolean') setTaxEnabled(data.taxEnabled);
      if (typeof data.taxRate === 'number') setTaxRate(data.taxRate);
      setToast('Backup restored successfully on this device');
      recordAudit('backup.restored', `Backup merged: ${data.sales.length} bills, ${data.products.length} products`);
    } catch {
      setToast('Failed to read file. Choose a valid OlaiBooks JSON or ZIP backup.');
    }
  };

  // Machine / Thermal & Invoice Printing
  const printReceipt = (sale: Sale, templateOverride?: InvoiceTemplateId) => {
    try {
      printInvoiceDocument(sale, shop, {
        template: templateOverride || invoiceTemplate,
        paperWidth,
      });
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Allow pop-ups to print bill.');
    }
  };

  useKeyboardShortcuts({
    F1: () => { setTab('billing'); window.setTimeout(() => document.querySelector<HTMLInputElement>('.pos-search input')?.focus(), 0); },
    F2: () => {
      if (cart.length && !window.confirm('Start a new bill? The current items will be cleared.')) return;
      setCart([]); setCustomer(''); setPhone(''); setNote(''); setTableNumber(''); setCustomisationDescription(''); setCustomisationCharge(''); setCustomisationImage(''); setAdvanceAmount(''); setDeliveryDate(''); setCustomerAddress(''); setDiscount(0); setSplitParts([]); setCashTendered('');
      setBillingWebsiteOrderId(null); setBillingWebsiteOrderNumber(null); setTab('billing');
    },
    F3: () => { if (tab === 'billing') holdCurrentBill(false); },
    F4: () => { if (tab === 'billing') holdCurrentBill(true); },
    F6: industry.key === 'restaurant' ? () => { setTab('billing'); setShowTables(v => !v); } : undefined,
    F8: () => { if (tab === 'billing') setMethod('Split'); },
    F9: () => { if (tab === 'billing' && hasBillableItems) openCheckout(); },
    F10: () => setDayEndOpen(true),
  }, authReady && ready);

  // Sidebar: grouped, merged tabs filtered by Admin feature toggles.
  const navGroups: Array<{ label: string; items: Array<{ id: typeof tab; label: string; icon: React.ComponentType<{ size?: number | string }> }> }> = [
    { label: 'SELL', items: ([
      { id: 'dashboard' as const, label: 'Dashboard', icon: Activity, visible: true },
      { id: 'billing' as const, label: industry.key === 'salon' ? 'Appointments' : 'New Bill', icon: ShoppingCart, visible: features.billing },
      { id: 'all-orders' as const, label: 'Orders', icon: Receipt, visible: features.orders || features.websiteOrders },
    ]).filter(item => item.visible) },
    { label: 'BUY & STOCK', items: ([
      { id: 'purchases' as const, label: 'Purchases', icon: ShoppingBag, visible: features.purchases },
      { id: 'inventory' as const, label: 'Stock', icon: Boxes, visible: features.inventory },
      { id: 'products' as const, label: industry.key === 'salon' ? 'Services' : industry.key === 'restaurant' ? 'Menu' : industry.key === 'boutique' ? 'Collection' : 'Products', icon: Package, visible: features.products },
    ]).filter(item => item.visible) },
    { label: 'INSIGHTS', items: ([
      { id: 'sales-report' as const, label: 'Reports', icon: FileSpreadsheet, visible: features.reports },
    ]).filter(item => item.visible) },
    { label: 'SETUP', items: ([
      { id: 'settings' as const, label: 'Settings', icon: Settings2, visible: features.settings },
      { id: 'integrations' as const, label: 'Integrations', icon: Plug, visible: features.websiteOrders },
      { id: 'help' as const, label: 'Backup & Help', icon: CircleHelp, visible: true },
    ]).filter(item => item.visible) },
  ].filter(group => group.items.length > 0);
  const navItems: ReadonlyArray<{ id: string; label: string }> = navGroups.flatMap(group => [...group.items] as Array<{ id: string; label: string }>);
  /** Which sidebar item a tab belongs to (merged tabs share one item). */
  const navIdFor = (t: typeof tab) =>
    t === 'website-orders' || t === 'shop-orders' || t === 'all-orders' ? 'all-orders'
      : t === 'purchase-report' ? 'sales-report'
      : t;

  const isOrderTab = tab === 'website-orders' || tab === 'shop-orders' || tab === 'all-orders';

  return !authReady || !ready || loadedTenantId !== activeTenantId ? (
    <main className="pos-auth-loading">
      <div className="flex flex-col items-center gap-3">
        <RefreshCw className="h-6 w-6 animate-spin text-[var(--brand-blue)]" />
        <span>{authReady ? 'Loading this workspace’s offline records…' : 'Authenticating your subscribed workspace…'}</span>
      </div>
    </main>
  ) : (
    <main className={`pos-app ${sidebarCollapsed ? 'pos-sidebar-is-collapsed' : ''}`} style={buildAppThemeVars({ accent: shop.appAccentColor, sidebar: shop.appSidebarColor })}>
      <CardTableLabels />
      {/* 1. Sidebar Navigation */}
      <aside className={`pos-sidebar ${mobileMenu ? 'pos-sidebar-open' : ''} ${sidebarCollapsed ? 'pos-sidebar-collapsed' : ''}`}>
        <div className="pos-sidebar-header">
          <a className="pos-brand" href={currentRoute}>
            <BrandLogo className="pos-brand-logo" />
            <span>
              <b>OlaiBooks</b>
              <small style={{ display: 'block', fontSize: 10, fontWeight: 600, letterSpacing: 0, opacity: 0.78, lineHeight: 1.25 }}>
                From palm leaves to digital accounting
              </small>
            </span>
          </a>
          <button
            type="button"
            className="pos-icon-button pos-sidebar-toggle"
            onClick={() => {
              setSidebarCollapsed(true);
              setMobileMenu(false);
            }}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
          >
            <ChevronLeft size={18} />
          </button>
        </div>

        {/* Multi-Tenant Workspace Selector */}
        <div className="relative mb-5">
          <button
            onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
            className="pos-store-select w-full text-left cursor-pointer hover:border-[var(--brand-blue)] transition"
            title="Switch Tenant Workspace"
          >
            <div className={`pos-store-avatar ${shop.logo ? 'has-logo' : ''}`}>
              {shop.logo ? <img src={shop.logo} alt={`${shop.name} logo`} /> : shop.name.slice(0, 1).toUpperCase()}
            </div>
            <span>
              <b>{shop.name}</b>
              <small>{shop.gstin ? `GSTIN ${shop.gstin}` : (resolvedShopState?.name || 'Tap to switch store')}</small>
            </span>
            <ChevronDown size={15} />
          </button>

          {workspaceMenuOpen && (
            <div className="absolute top-full left-0 right-0 z-30 mt-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
              <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Select Workspace
              </div>
              {workspaces.map(wp => (
                <button
                  key={wp.tenantId}
                  onClick={() => handleSwitchWorkspace(wp.tenantId)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    wp.tenantId === activeTenantId ? 'bg-[var(--brand-blue-soft)] font-bold text-[var(--brand-blue-hover)]' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{wp.tenantName}</span>
                  {wp.tenantId === activeTenantId && <Check size={14} className="text-[var(--brand-blue)]" />}
                </button>
              ))}
            </div>
          )}
        </div>

        <nav className="pos-nav" aria-label="Main">
          {navGroups.map(group => (
            <div key={group.label} className="pos-nav-group">
              <div className="pos-nav-label">{group.label}</div>
              {group.items.map(item => {
                const Icon = item.icon;
                const active = navIdFor(tab) === item.id;
                const badge = item.id === 'all-orders' ? pendingCount : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      if (item.id === 'all-orders') openOrderTab('all-orders');
                      else setTab(item.id);
                      setMobileMenu(false);
                    }}
                    className={`pos-nav-item ${active ? 'active' : ''}`}
                  >
                    <Icon size={18} />
                    <span>{item.label}</span>
                    {badge > 0 && <i title={`${badge} bill${badge === 1 ? '' : 's'} waiting to sync`}>{badge}</i>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="pos-sidebar-bottom">
          <div className="pos-love">
            <ShieldCheck size={16} className="text-emerald-600 flex-shrink-0" />
            <div className="flex flex-col text-left">
              <span className="font-bold text-slate-800 text-[11px]">{vaultEncrypted ? 'Your data is encrypted' : 'Saved on this device'}</span>
              <span className="text-[9px] text-slate-500 font-normal">{vaultEncrypted ? 'AES-256 vault · only this device can read it' : 'Export a backup now and then'}</span>
            </div>
          </div>
          <div className={`pos-sidebar-note ${online ? '' : 'is-offline'}`}>
            <span className="pos-dot" />
            {!online
              ? `Offline · ${pendingCount} bill${pendingCount === 1 ? '' : 's'} waiting to sync`
              : pendingCount
                ? `${pendingCount} bill${pendingCount === 1 ? '' : 's'} syncing soon`
                : lastSyncedAt ? `All synced · ${new Date(lastSyncedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : 'All bills in sync'}
          </div>
          <div className="pos-support-links">
            <span>Need a hand? We’re here.</span>
            <a href="tel:+919600732162">Call OlaiBooks: +91 96007 32162</a>
            <a href="https://wa.me/919600732162" target="_blank" rel="noreferrer">Chat on WhatsApp</a>
          </div>
          <button
            className="pos-signout"
            onClick={() => { signOutPosSession(); router.replace('/login'); }}
          >
            <LogOut size={14} /> Sign out workspace
          </button>
        </div>
      </aside>

      {/* 2. Main Work Area */}
      <section className="pos-main">
        {/* Top Header Bar */}
        <header className="pos-topbar">
          <button
            className="pos-icon-button pos-menu-button"
            onClick={() => {
              setSidebarCollapsed(false);
              setMobileMenu(!mobileMenu);
            }}
            aria-label="Toggle menu"
          >
            <Menu size={20} />
          </button>
          {sidebarCollapsed && (
            <button
              type="button"
              className="pos-icon-button pos-sidebar-expand"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              title="Open sidebar"
            >
              <ChevronRight size={18} />
            </button>
          )}
          <div className="pos-crumb">
            {shop.name} <span>/</span> <b>{navItems.find(n => n.id === navIdFor(tab))?.label}</b>
          </div>

          <button
            type="button"
            onClick={() => setNativeModalOpen(true)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--brand-blue-border)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-blue-hover)] shadow-sm hover:bg-[var(--brand-blue-soft)] active:scale-95 transition-all whitespace-nowrap"
            title="Convert and install native app for Android APK, Windows, Mac, or iOS"
          >
            <Download size={15} /> <span className="pos-btn-label">Get App</span>
          </button>

          {features.calculator && (
            <button type="button" onClick={() => setCalculatorOpen(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 whitespace-nowrap" aria-label="Open calculator">
              <Calculator size={15} /> <span className="pos-btn-label">Calculator</span>
            </button>
          )}

          {hasCounterPin && (
            <button
              type="button"
              onClick={() => { setPinInput(''); setPinError(''); setCounterLocked(true); }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-amber-50 hover:text-amber-800 hover:border-amber-200 transition whitespace-nowrap"
              title="Lock counter screen with PIN"
            >
              <Lock size={14} /> <span className="pos-btn-label">Lock</span>
            </button>
          )}

          {/* Quick Mobile Cart Pill Button */}
          {cart.length > 0 && (
            <button
              onClick={() => { setTab('billing'); setMobileCartOpen(prev => (tab === 'billing' ? !prev : true)); }}
              className="pos-mobile-cart-toggle md:hidden flex items-center gap-2 rounded-full bg-[var(--brand-blue)] px-4 py-2 text-xs font-bold text-white shadow-lg whitespace-nowrap"
            >
              <ShoppingCart size={15} />
              <span>{cart.reduce((a, b) => a + b.quantity, 0)} items</span>
              <span>· {money(total)}</span>
              <span className="ml-1 rounded-full bg-white/20 px-2 py-0.5 text-[11px]">Bill &amp; Pay →</span>
            </button>
          )}

          <button
            type="button"
            onClick={requestSync}
            className={`pos-connection ${!online ? 'disconnected' : !cloudActive ? 'connected' : pendingCount || syncingSales ? 'pending' : 'connected'}`}
            title={
              !online
                ? 'Offline mode — bills are saved locally on this device'
                : storageChoice === 'local'
                  ? 'Local device only · Nothing is uploaded to the cloud. Switch to Local + Cloud in Backup & Help if needed.'
                  : !cloudDb?.configured
                    ? 'Setting Cloud not connected yet. Open Backup & Help to paste your Postgres URL.'
                    : `Click to sync compressed sales, invoices & reports to Setting Cloud (${syncMode === 'auto' ? 'Automatic' : 'Manual'})`
            }
          >
            {!online ? (
              <WifiOff size={15} />
            ) : !cloudActive ? (
              <ShieldCheck size={15} />
            ) : syncingSales || cloudDbBusy === 'sync' ? (
              <RefreshCw size={15} className="animate-spin" />
            ) : pendingCount ? (
              <Cloud size={15} />
            ) : (
              <Wifi size={15} />
            )}
            <span>
              {!online
                ? 'Offline · Saved on device'
                : storageChoice === 'local'
                  ? 'Online · Local Only'
                  : !cloudDb?.configured
                    ? 'Local + Cloud · Setup'
                    : syncingSales || cloudDbBusy === 'sync'
                      ? 'Setting Cloud · Syncing…'
                      : pendingCount
                        ? `Setting Cloud (${syncMode === 'auto' ? 'Auto' : 'Manual'})`
                        : `Setting Cloud · ${syncMode === 'auto' ? 'Auto Synced' : 'Manual'}`}
            </span>
            {cloudActive && pendingCount > 0 && <i className="pos-connection-count">{pendingCount}</i>}
          </button>

          <div className="pos-date">
            {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
          </div>

          <button
            className="pos-help"
            onClick={() => notify('info', 'How OlaiBooks keeps your data safe', 'Every bill, product and customer is saved instantly on this device in an encrypted vault, works without internet, and syncs to your cloud workspace when you’re online.', { duration: 8000 })}
            title="Help & Info"
          >
            <CircleHelp size={17} />
          </button>
        </header>

        {storageLocked && (
          <div role="alert" className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            <span>
              <b className="block">Your saved data on this device could not be opened — nothing has been deleted.</b>
              Saving is paused so the saved copy is not overwritten. Close any other OlaiBooks window and reopen the app. If it still fails, restore your latest backup from Account, Data &amp; Help.
            </span>
            <span className="flex gap-2">
              <button type="button" className="pos-secondary-action" onClick={() => window.location.reload()}>Reopen data</button>
              <button type="button" className="pos-primary-action" onClick={() => setTab('help')}>Restore backup</button>
            </span>
          </div>
        )}

        {/* Mobile Quick-Switch Strip (1-tap access on phone/tablet) */}
        <div className="pos-mobile-quick-tabs md:hidden" role="navigation" aria-label="Quick tabs">
          {([
            { id: 'billing', label: 'New Bill', visible: features.billing },
            { id: 'all-orders', label: `Orders (${scopedOrderBook.length})`, visible: features.orders || features.websiteOrders },
            { id: 'purchases', label: 'Purchases', visible: features.purchases },
            { id: 'inventory', label: 'Stock', visible: features.inventory },
            { id: 'products', label: industry.key === 'boutique' ? 'Collection' : 'Products', visible: features.products },
            { id: 'sales-report', label: 'Reports', visible: features.reports },
            { id: 'help', label: 'Backup', visible: true },
          ] as const).filter(item => item.visible).map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'all-orders') openOrderTab('all-orders');
                else setTab(item.id);
              }}
              className={`pos-mobile-quick-pill ${navIdFor(tab) === item.id ? 'active' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {!online && (
          <div className="pos-offline-banner" role="status">
            <OfflineCounterIllustration className="pos-offline-art" />
            <div className="pos-offline-copy">
              <b>You’re offline — and that’s completely fine.</b>
              <span>
                Keep billing as usual. {pendingCount
                  ? `${pendingCount} bill${pendingCount === 1 ? ' is' : 's are'} saved and encrypted on this device, ready to sync.`
                  : 'New bills will be saved and encrypted on this device.'}{' '}
                We’ll sync everything automatically when the internet returns.
              </span>
              <div className="pos-offline-chips">
                <span><ShieldCheck size={13} /> {vaultEncrypted ? 'AES-256 encrypted' : 'Stored locally'}</span>
                <span><Printer size={13} /> Printing works</span>
                <span><Building2 size={13} /> {shop.name}{shop.gstin ? ` · ${shop.gstin}` : ''}</span>
              </div>
            </div>
            <button type="button" className="pos-offline-action" onClick={requestSync}>
              <RefreshCw size={14} /> Try sync
            </button>
          </div>
        )}

        {storageConsent === null && (
          <div className="pos-modal-overlay fixed inset-0 z-[60] grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="storage-consent-title">
            <div className="pos-consent-card">
              <div className="pos-consent-head">
                <BrandLogo className="h-11 w-11" />
                <div>
                  <h2 id="storage-consent-title">Set up this device</h2>
                  <span>Bills, stock and customers stay on this device and work offline.</span>
                </div>
              </div>
              <PermissionsCenter compact />
              <p className="pos-consent-foot-note">Cloud sync stays off until you turn it on in Settings. You can change permissions any time in Settings → Permissions.</p>
              <div className="pos-consent-actions">
                <button type="button" className="pos-secondary-action" onClick={deferDeviceStorage}>Not now</button>
                <button type="button" className="pos-primary-action" onClick={() => void allowDeviceStorage()}><ShieldCheck size={15} /> Allow &amp; continue</button>
              </div>
            </div>
          </div>
        )}

        {backupOverdue && tab !== 'help' && (
          <div className="pos-backup-banner" role="status">
            <AlertCircle size={18} />
            <span>
              <b>{lastBackupAt ? `No backup for ${backupAgeDays} days.` : 'You haven’t made a backup yet.'}</b>{' '}
              {billsSinceBackup} bill{billsSinceBackup === 1 ? '' : 's'} exist only inside this app. A backup takes 2 seconds.
            </span>
            <button type="button" onClick={() => void exportBackup()}>Back up now</button>
          </div>
        )}

        {tab === 'dashboard' && (
          <section className="pos-section">
            <div className="pos-page-heading">
              <div>
                <div className="pos-eyebrow"><Activity size={14} /> OFFLINE BUSINESS OVERVIEW</div>
                <h1>{dashPeriod === 'today' ? 'Today' : dashPeriod === 'yesterday' ? 'Yesterday' : dashPeriod === 'week' ? 'Last 7 days' : 'This month'} at a glance<span>.</span></h1>
                <div className="mt-2 inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="tablist" aria-label="Dashboard period">
                  {([['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'Last 7 days'], ['month', 'This month']] as const).map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={dashPeriod === id} onClick={() => setDashPeriod(id)}
                      className={`rounded-md px-3 py-1 text-xs font-bold transition ${dashPeriod === id ? 'bg-[var(--brand-blue)] text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
                      {label}
                    </button>
                  ))}
                </div>
                <p>{industry.title} workspace · local sales, payment totals, and stock alerts on this device.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="pos-secondary-action" onClick={() => setDayEndOpen(true)}><FileSpreadsheet size={15} /> Day-end report</button>
                <button className="pos-secondary-action" onClick={() => openOrderTab('all-orders')}><Receipt size={15} /> All orders</button>
                <button className="pos-secondary-action" onClick={() => openOrderTab('website-orders')}><Globe size={15} /> Website orders</button>
                <button className="pos-primary-action" onClick={() => setTab('billing')}><ShoppingCart size={15} /> Start a bill</button>
              </div>
            </div>

            <PageTabs
              ariaLabel="Dashboard sections"
              value={dashTab}
              onChange={setDashTab}
              tabs={[
                { id: 'overview', label: 'Overview', icon: Activity },
                { id: 'orders', label: 'Orders & stock', icon: Receipt, badge: lowStockProducts.length, warn: lowStockProducts.length > 0 },
                { id: 'reminders', label: 'Calendar', icon: Calendar, badge: upcomingDeliveryCount + pinnedUpcomingCount || undefined },
                { id: 'backup', label: 'Backup status', icon: Cloud, badge: (localBackupError || cloudBackupError) ? '!' : undefined, warn: true },
              ]}
            />

            {dashTab === 'backup' && (<>
            <div className={`pos-backup-status ${localBackupError ? 'warn' : lastBackupAt ? 'ok' : 'warn'} mb-4`} role="status">
              {localBackupError ? <AlertCircle size={18} /> : lastBackupAt ? <CheckCircle2 size={18} /> : <Download size={18} />}
              <div>
                <b>{localBackupError ? 'Local backup needs attention' : lastBackupAt ? `Local ZIP backup saved ${new Date(lastBackupAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Your data is saved locally on this device'}</b>
                <span>{localBackupError || (autoDeviceBackup ? 'Compressed ZIP archives update automatically after changes and include all records, Excel, and SQL.' : `Autosaved in ${storageMode === 'indexeddb' ? 'encrypted device storage' : 'browser storage'}. Download a compressed ZIP with Excel and SQL for a portable copy.`)}</span>
              </div>
              <button type="button" className="pos-secondary-action" onClick={() => void exportBackup()}>Back up now</button>
            </div>

            <div className={`pos-backup-status ${cloudDb?.lastError || cloudBackupError ? 'warn' : 'ok'} mb-4`} role="status">
              {cloudBusy === 'backup' || cloudDbBusy === 'sync' ? <RefreshCw className="animate-spin" size={18} /> : cloudDb?.lastError || cloudBackupError ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
              <div>
                <b>
                  {cloudBusy === 'backup' || cloudDbBusy === 'sync'
                    ? 'Compressing & syncing to your Setting Cloud…'
                    : cloudDb?.lastError || cloudBackupError
                      ? 'Setting Cloud needs attention'
                      : storageChoice === 'local'
                        ? 'Local device only · Cloud storage is turned off'
                        : !cloudDb?.configured
                          ? 'Local + Cloud selected · connect your Postgres below'
                          : cloudDb.lastSyncAt
                            ? `Setting Cloud (${syncMode === 'auto' ? 'Auto' : 'Manual'}): ${new Date(cloudDb.lastSyncAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                            : `Setting Cloud connected (${syncMode === 'auto' ? 'Automatic' : 'Manual'})`}
                </b>
                <span>
                  {cloudDb?.lastError || cloudBackupError || (storageChoice === 'local'
                    ? 'Sales, invoices & reports stay strictly on this device. Switch to Local + Cloud in Cloud settings if needed.'
                    : !cloudDb?.configured
                      ? 'Connect your own Postgres in Settings or Backup & Help to store compressed cloud backups.'
                      : !online
                        ? 'You’re offline. New changes stay safe on this device.'
                        : pendingCount
                          ? `${pendingCount} bill${pendingCount === 1 ? '' : 's'} ready to sync (${syncMode === 'auto' ? 'syncs automatically' : 'manual mode — click Sync now'}).`
                          : 'All sales, invoices & reports are stored compressed in your own Setting Cloud database.')}
                </span>
              </div>
              <button type="button" className="pos-secondary-action" onClick={() => { setTab('help'); setHelpTab('backup'); }}>Cloud settings</button>
            </div>
            </>)}

            {dashTab === 'overview' && (
              <div className="pos-metric-row pos-dashboard-metrics">
              <div className="pos-metric-card">
                <div className="flex items-center justify-between gap-2"><span>Orders {dashLabel}</span><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]"><ShoppingBag size={14} /></span></div>
                <b>{dashSales.length + dashWebsiteOrders.length}</b>
                <small>{dashSales.length} shop · {dashWebsiteOrders.length} website</small>
              </div>
              <div className="pos-metric-card">
                <div className="flex items-center justify-between gap-2"><span>Shop revenue {dashLabel}</span><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600"><IndianRupee size={14} /></span></div>
                <b>{money(dashRevenue)}</b>
                <small>{dashSales.length} local bills</small>
              </div>
              <div className="pos-metric-card">
                <div className="flex items-center justify-between gap-2"><span>Average bill {dashLabel}</span><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]"><Receipt size={14} /></span></div>
                <b>{money(dashAverageBill)}</b>
                <small>Across {dashSales.length} local bills</small>
              </div>
              <div className="pos-metric-card">
                <div className="flex items-center justify-between gap-2"><span>Low stock</span><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600"><Package size={14} /></span></div>
                <b>{lowStockProducts.length}</b>
                <small>Items need attention</small>
              </div>
              <div className="pos-metric-card">
                <div className="flex items-center justify-between gap-2"><span>Upcoming reminders</span><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600"><Clock size={14} /></span></div>
                <b>{upcomingReminders.length}</b>
                <small>Saved on this device</small>
              </div>
            </div>
            )}

            <div className="grid gap-4 xl:grid-cols-2">
              {dashTab === 'overview' && (<>
              <div className="pos-data-card">
                <div className="pos-data-heading"><div><h2>Payments · {dashLabel}</h2><span>Payment totals from bills saved on this device</span></div><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600"><Banknote size={17} /></span></div>
                <div className="pos-card-body">
                  {Object.keys(todayPaymentTotals).length ? (
                    <div className="divide-y divide-slate-100">
                      {Object.entries(todayPaymentTotals).map(([label, amount]) => (
                        <div key={label} className="flex items-center justify-between gap-3 py-3 text-xs">
                          <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
                              {label.toLowerCase().includes('upi') ? <QrCode size={13} /> : label.toLowerCase().includes('card') ? <CreditCard size={13} /> : <Banknote size={13} />}
                            </span>
                            {label}
                          </span>
                          <b className="text-sm text-slate-900 tabular-nums">{money(amount)}</b>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]"><Banknote size={18} /></span>
                      <p className="text-xs text-slate-500">No bills {dashLabel}. Try another period above.</p>
                    </div>
                  )}
                </div>
              </div>
              <div className="pos-data-card">
                <div className="pos-data-heading"><div><h2>Top-selling · {dashLabel}</h2><span>Ranked by units sold in local bills</span></div><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-blue-soft)] border border-[var(--brand-blue-border)] text-[var(--brand-blue)]"><Activity size={17} /></span></div>
                <div className="pos-card-body">
                  {topSellingItems.length ? (
                    <div className="divide-y divide-slate-100">
                      {topSellingItems.map((item, index) => (
                        <div key={`${item.name}:${index}`} className="flex items-center justify-between gap-3 py-3 text-xs">
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-6 w-6 flex-none items-center justify-center rounded-md bg-[var(--brand-blue-soft)] text-[11px] font-bold text-[var(--brand-blue-hover)]">#{index + 1}</span>
                            <span className="min-w-0">
                              <b className="block truncate text-slate-900">{item.name}</b>
                              <small className="block text-slate-500">{item.quantity} sold</small>
                            </span>
                          </span>
                          <b className="text-sm text-slate-900 tabular-nums">{money(item.revenue)}</b>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]"><Activity size={18} /></span>
                      <p className="text-xs text-slate-500">No items sold {dashLabel}. Try another period above.</p>
                    </div>
                  )}
                </div>
              </div>
              </>)}
              {dashTab === 'orders' && (<>
              <div className="pos-data-card">
                <div className="pos-data-heading"><div><h2>Current order book</h2><span>Combined view · shop and website orders stay labelled by source</span></div><button className="pos-secondary-action" onClick={() => openOrderTab('all-orders')}>View all <span>→</span></button></div>
                <div className="pos-card-body">
                  {orderBook.slice(0, 6).length ? <div className="divide-y divide-slate-100">{orderBook.slice(0, 6).map(order => <div key={`${order.source}:${order.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"><div className="min-w-0"><b className="text-slate-900" title={order.orderNumber}>{shortOrderNumber(order.orderNumber)}</b><span className={`ml-2 rounded-full px-2 py-0.5 font-bold ${order.source === 'shop' ? 'bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]' : 'bg-violet-50 text-violet-700'}`}>{order.source === 'shop' ? 'SHOP' : 'WEBSITE'}</span><small className="mt-1 block truncate text-slate-500">{order.customerName} · {new Date(order.date).toLocaleString('en-IN')}</small>{order.source === 'shop' && (order.raw as Sale).orderType && <small className="mt-0.5 block text-[var(--brand-blue-hover)]">{(order.raw as Sale).orderType}{(order.raw as Sale).tableNumber ? ` · Table ${(order.raw as Sale).tableNumber}` : ''}</small>}</div><b className="text-sm text-slate-900 tabular-nums">{money(order.total)}</b></div>)}</div> : (
                    <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                      <SyncCloudIllustration className="w-20 h-auto" />
                      <p className="text-xs text-slate-500">No orders saved yet. Start a bill to see live records here.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pos-data-card">
                <div className="pos-data-heading"><div><h2>Stock alerts</h2><span>Low raw materials, parts &amp; tools in Catalog &amp; Stock</span></div><button className="pos-secondary-action" onClick={() => setTab('inventory')}>Manage stock <span>→</span></button></div>
                <div className="pos-card-body">
                  {lowStockProducts.slice(0, 6).length ? <div className="divide-y divide-slate-100">{lowStockProducts.slice(0, 6).map(product => <div key={product.id} className="flex items-center justify-between gap-3 py-3 text-xs"><span><b className="text-slate-900">{product.name}</b><small className="mt-1 block text-slate-500">{product.category}</small></span><b className="rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">{product.stock} {product.stockUnit || 'pcs'}</b></div>)}</div> : (
                    <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600"><ShieldCheck size={20} /></span>
                      <b className="text-xs text-slate-800">All stock levels look healthy</b>
                      <p className="text-[11px] text-slate-500">Low-quantity alerts will automatically appear here.</p>
                    </div>
                  )}
                </div>
              </div>
              </>)}

              {dashTab === 'reminders' && (
                <div className="xl:col-span-2">
                  <BusinessCalendar
                    events={reminders}
                    deliveries={calendarDeliveries}
                    money={money}
                    onAdd={event => {
                      setReminders(current => [...current, { ...event, id: makeId() }].sort((x, y) => x.startsAt.localeCompare(y.startsAt)));
                      recordAudit('settings.updated', `Calendar: added “${event.title}”${event.important ? ' (pinned)' : ''}`);
                      notify('success', event.important ? 'Important date pinned' : 'Saved to calendar', event.title);
                    }}
                    onDelete={id => setReminders(current => current.filter(item => item.id !== id))}
                    onOpenDelivery={delivery => {
                      const [source, ...rest] = delivery.id.split(':');
                      const id = rest.join(':');
                      if (source === 'shop') {
                        const sale = sales.find(item => item.id === id);
                        if (sale) openOrderDetails(sale);
                        else notify('warning', 'Order not found', 'It may have been deleted on this device.');
                      } else {
                        const order = websiteOrders.find(item => String(item.id) === id);
                        if (order) openOrderDetails(websiteOrderToPrintableSale(order) as unknown as Sale);
                        else notify('warning', 'Website order not found', 'Fetch website orders and try again.');
                      }
                    }}
                    onOpenBill={delivery => {
                      const [source, ...rest] = delivery.id.split(':');
                      const id = rest.join(':');
                      const sale = source === 'shop'
                        ? sales.find(item => item.id === id)
                        : (() => { const order = websiteOrders.find(item => String(item.id) === id); return order ? websiteOrderToPrintableSale(order) : undefined; })();
                      if (sale) setInvoiceViewer({ sale, mode: 'thermal', title: `Bill · ${sale.number}` });
                      else notify('warning', 'Bill not found', 'This order is no longer on this device.');
                    }}
                    onTogglePin={id => setReminders(current => current.map(item => item.id === id
                      ? { ...item, important: !(item.important || item.kind === 'important'), kind: item.kind === 'important' ? 'event' : item.kind }
                      : item))}
                  />
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 1: Fast Billing Checkout */}
        {tab === 'billing' && (
          <>
            <div className="pos-bill-toolbar">
              <div className="pos-bill-toolbar-stats">
                <span>Today <b>{money(todayRevenue)}</b></span>
                <span className="pos-stat-sep" />
                <span><b>{todaySales.length}</b> bill{todaySales.length === 1 ? '' : 's'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {features.tables && (
                  <button type="button" className={`pos-secondary-action ${showTables ? 'pos-rt-active' : ''}`} onClick={() => setShowTables(v => !v)} title="Tables (F6)">
                    <LayoutGrid size={15} /> Tables{runningTables.length ? ` (${runningTables.length})` : ''}
                  </button>
                )}
                <button type="button" className="pos-secondary-action" onClick={() => { setDashTab('reminders'); setTab('dashboard'); }} title="Calendar: deliveries and pinned dates">
                  <Calendar size={15} /> <span className="pos-btn-label">Calendar{upcomingDeliveryCount ? ` (${upcomingDeliveryCount})` : ''}</span>
                </button>
                <button type="button" className="pos-secondary-action" onClick={() => setDayEndOpen(true)} title="Day-end report (F10)">
                  <FileSpreadsheet size={15} /> <span className="pos-btn-label">Day-end</span>
                </button>
                <details className="pos-keys-pop">
                  <summary className="pos-secondary-action" title="Keyboard shortcuts">⌨ <span className="pos-btn-label">Keys</span></summary>
                  <div className="pos-keys-list">
                    {BILLING_SHORTCUTS.filter(([key]) => key !== 'F6' || features.tables).map(([key, label]) => (
                      <span key={key}><kbd>{key}</kbd>{label}</span>
                    ))}
                  </div>
                </details>
              </div>
            </div>

            {features.tables && showTables && (
              <TablesBoard
                tableCount={shop.tableCount || 12}
                running={runningTables}
                money={money}
                onOpen={openTable}
                onTableCountChange={count => setShop(prev => ({ ...prev, tableCount: count }))}
              />
            )}

            {billingWebsiteOrderNumber && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs text-violet-950">
                <span className="flex items-center gap-2 font-semibold">
                  <Globe size={15} className="text-violet-700" />
                  Billing Website Order <b>{billingWebsiteOrderNumber}</b> — completing this bill will automatically mark the website order Paid &amp; Delivered.
                </span>
                <button
                  type="button"
                  onClick={() => { setBillingWebsiteOrderId(null); setBillingWebsiteOrderNumber(null); }}
                  className="rounded-lg border border-violet-300 bg-white px-2.5 py-1 font-bold text-violet-800 hover:bg-violet-100"
                >
                  Unlink
                </button>
              </div>
            )}

            {heldOrders.length > 0 && (
              <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3">
                <div className="mb-2 flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-amber-900">
                    <PauseCircle size={14} /> Running / Held Bills ({heldOrders.length})
                  </span>
                  <span className="text-[11px] text-amber-800">Tap any bill to resume or print KOT</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {heldOrders.map(h => {
                    const heldTotal = h.items.reduce((s, i) => s + i.price * i.quantity, 0);
                    return (
                      <div key={h.id} className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs shadow-xs">
                        <button
                          type="button"
                          onClick={() => resumeHeldOrder(h.id)}
                          className="text-left font-bold text-slate-900 hover:text-[var(--brand-blue)]"
                        >
                          {h.label} · {h.items.length} item{h.items.length === 1 ? '' : 's'} · {money(heldTotal)}
                        </button>
                        {features.kot && (
                          <button
                            type="button"
                            title="Print KOT"
                            onClick={() => {
                              try {
                                printKitchenOrderTicket({ orderNumber: h.label, orderDate: h.createdAt, customer: { name: h.customer || 'Walk-in' }, orderType: h.orderType, tableNumber: h.tableNumber, items: h.items, note: h.note }, { paperWidth, shopName: shop.name });
                              } catch { /* ignore */ }
                            }}
                            className="rounded p-1 text-amber-700 hover:bg-amber-50"
                          >
                            <Printer size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Remove held bill"
                          onClick={() => discardHeldOrder(h.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pos-billing-layout">
              {/* Left Column: Product Catalog */}
              <section className={`pos-catalog ${activeProducts.length === 0 ? 'pos-catalog-empty-state' : ''}`}>
                <div className="pos-catalog-top pos-catalog-top-fast">
                  <div className="flex w-full items-center gap-2">
                    <div className="pos-search pos-search-fast">
                      <Search size={18} />
                      <input
                        autoFocus
                        aria-label={`Search ${industry.itemPlural}`}
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        onKeyDown={e => {
                          if (e.key !== 'Enter' || !query.trim()) return;
                          e.preventDefault();
                          const q = query.trim().toLowerCase();
                          const exact = activeProducts.find(p => (p.hsn && p.hsn.toLowerCase() === q) || p.name.toLowerCase() === q) || (filteredProducts.length === 1 ? filteredProducts[0] : null);
                          if (exact) {
                            addToCart(exact);
                            setQuery('');
                          }
                        }}
                        placeholder={industry.searchPlaceholder}
                      />
                    </div>
                    {/* Quick Add Product Button */}
                    <button
                      type="button"
                      onClick={() => { resetProductForm(); setAddProductModalOpen(true); }}
                      className="pos-primary-action"
                      style={{ height: 46, padding: '0 14px' }}
                      title={`Add a new ${industry.itemSingular} offline`}
                    >
                      <Plus size={15} />
                      <span className="hidden sm:inline">{industry.key === 'salon' ? 'Add Service' : industry.key === 'restaurant' ? 'Add Menu Item' : 'Add Item'}</span>
                    </button>
                  </div>
                </div>

                {/* Category sidebar (wide screens) / pill strip (narrow) + items */}
                <div className="pos-catalog-workspace">
                <nav className="pos-categories" aria-label="Categories">
                  <div className="pos-categories-head">Categories</div>
                  <div className="pos-categories-list">
                    {categories.map(c => (
                      <button
                        key={c}
                        type="button"
                        className={category === c ? 'selected' : ''}
                        aria-pressed={category === c}
                        onClick={() => setCategory(c)}
                      >
                        {getCategoryIcon(c)}
                        <span>{c}</span>
                        <i className="pos-cat-count">{categoryCounts.get(c.toLowerCase()) || 0}</i>
                      </button>
                    ))}
                  </div>
                </nav>

                <div className="pos-catalog-items">
                {/* Product Grid with Icons & Petpooja inline qty controls */}
                <div className="pos-product-grid">
                  {filteredProducts.map(p => {
                    const inCart = cart.find(item => item.productId === p.id);
                    return (
                      <div
                        className={`pos-product ${inCart ? 'in-cart' : ''}`}
                        key={p.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => addToCart(p)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addToCart(p); } }}
                      >
                        <span className="pos-product-art">
                          {renderProductCardArt(p)}
                          {inCart ? (
                            <span className="pos-card-qty-badge">{Number(inCart.quantity.toFixed(3))}</span>
                          ) : (
                            <i><Plus size={14} /></i>
                          )}
                        </span>
                        <span className="pos-product-name">{p.name}</span>
                        <span className="pos-product-meta">
                          <b>{hasPriceOptions(p) ? `from ${money(lowestPrice(p))}` : money(p.price)}</b>
                          <small>{p.choices?.length ? [p.variants?.length ? `${p.variants.length} ${(p.variantLabel || 'option').toLowerCase()}s` : '', ...p.choices.map(g => `${g.options.length} ${g.name.toLowerCase()}`)].filter(Boolean).join(' · ') : p.variants?.length ? `${p.variants.length} ${(p.variantLabel || 'option').toLowerCase()}${p.variants.length === 1 ? '' : 's'}` : (p.category || `per ${p.stockUnit || 'pcs'}`)}</small>
                        </span>
                        {inCart && (
                          <div className="pos-card-stepper" onClick={e => e.stopPropagation()}>
                            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setQuantity(p.id, -1)}><Minus size={12} /></button>
                            <span>{Number(inCart.quantity.toFixed(3))}</span>
                            <button type="button" aria-label={`Add ${p.name}`} onClick={() => setQuantity(p.id, 1)}><Plus size={12} /></button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {filteredProducts.length === 0 && activeProducts.length > 0 && (
                  <div className="pos-empty">
                    <Search size={24} />
                    <b>No products found</b>
                    <span>Try another keyword, or click "+ Add Product" to add one offline.</span>
                  </div>
                )}

                {activeProducts.length === 0 && (
                  <div className="pos-empty">
                    <div className="pos-empty-card">
                      <div className="pos-empty-icon"><Package size={25} /></div>
                      <span className="pos-empty-eyebrow">READY WHEN YOU ARE</span>
                      <b>Your catalog starts here</b>
                      <span className="pos-empty-description">Add {industry.itemPlural} one at a time or bring in your existing list. Your catalog is saved on this device and works offline.</span>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button type="button" className="pos-primary-action" onClick={() => { resetProductForm(); setAddProductModalOpen(true); }}><Plus size={15} /> {industry.key === 'salon' ? 'Add Service' : industry.key === 'restaurant' ? 'Add Menu Item' : 'Add Item'}</button>
                        <button type="button" className="pos-secondary-action" onClick={() => setImportExcelModalOpen(true)}><Upload size={15} /> Import Excel / PDF</button>
                      </div>
                      <span className="pos-empty-footnote">Excel, CSV, and PDF supported · You can restore archived items anytime</span>
                    </div>
                  </div>
                )}
                </div>
                </div>

              </section>

              {/* Right Column: Checkout Cart Panel */}
              <aside className={`pos-cart-panel ${mobileCartOpen ? 'block mobile-cart-open' : 'hidden md:flex'}`}>
                <div className="pos-cart-heading">
                  <div className="pos-cart-heading-icon">
                    <ShoppingBag size={17} />
                  </div>
                  <div>
                    <h2>{industry.key === 'restaurant' ? 'Current order' : industry.key === 'salon' ? 'Current appointment' : 'Current bill'}</h2>
                    <span>{cart.reduce((n, i) => n + i.quantity, 0)} items in bill</span>
                  </div>
                  <button
                    title="Clear bill"
                    onClick={() => setCart([])}
                    disabled={!cart.length}
                  >
                    <Trash2 size={16} />
                  </button>
                  {mobileCartOpen && <button className="pos-cart-close" aria-label="Close bill panel" onClick={() => setMobileCartOpen(false)}><X size={18} /></button>}
                </div>

                {/* Compact Customer & Order Details */}
                <div className="pos-cart-details pos-cart-top">
                  <div className="pos-order-type-bar" role="group" aria-label="Sale type">
                    {industry.orderTypes.map(value => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setOrderType(value)}
                        className={`pos-order-pill ${orderType === value ? 'active' : ''}`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>

                  {features.tables && /dine-in/i.test(orderType) && (
                    <label className="pos-field-label">
                      <span>Table number</span>
                      <input value={tableNumber} onChange={e => setTableNumber(e.target.value)} placeholder="e.g. Table 4" />
                    </label>
                  )}

                  {isPreorder && (
                    <div className="pos-preorder-card">
                      <div className="pos-preorder-card-head">
                        <span><Calendar size={14} /> Pre-order details</span>
                        <button type="button" onClick={() => openCheckout(customer.trim() && phone.replace(/\D/g, '').length >= 10 ? 'delivery' : 'customer')} className={deliveryDate ? 'ok' : 'todo'}>
                          {deliveryDate ? <><Pencil size={12} /> Edit</> : 'Fill in'}
                        </button>
                      </div>
                      {deliveryDate || customer || customerAddress || customisationDescription || customisationImage ? (
                        <div className="pos-preorder-card-body" onClick={() => openCheckout('delivery')}>
                          {customisationImage && <img src={customisationImage} alt="Customisation reference" />}
                          <dl>
                            <div><dt>Delivery</dt><dd className={deliveryDate ? '' : 'missing'}>{deliveryDate ? new Date(deliveryDate).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : 'Not set'}</dd></div>
                            <div><dt>Customer</dt><dd>{customer || 'Walk-in'}{phone ? ` · ${phone}` : ''}</dd></div>
                            {customerAddress && <div><dt>Address</dt><dd>{customerAddress}</dd></div>}
                            {customisationDescription && <div><dt>Design</dt><dd>{customisationDescription}</dd></div>}
                            {customisationChargeAmount > 0 && <div><dt>Charge</dt><dd>{money(customisationChargeAmount)}</dd></div>}
                          </dl>
                        </div>
                      ) : (
                        <p className="pos-preorder-card-empty">Add delivery date, customer and design details.</p>
                      )}
                    </div>
                  )}
                </div>

                <div className="pos-cart-body">
                <div className="pos-cart-lines">
                  {cart.length ? (
                    cart.map(item => (
                      <div className="pos-cart-line" key={lineKeyOf(item)}>
                        <div className="pos-cart-line-name">
                          <b>{item.name}</b>
                          {item.note && <small className="pos-line-note">Note: {item.note}</small>}
                          <button
                            type="button"
                            className="pos-line-note-btn"
                            onClick={() => { const value = window.prompt(`Kitchen note for ${item.name}`, item.note || ''); if (value !== null) setLineNote(lineKeyOf(item), value); }}
                          >
                            {item.note ? 'Edit note' : '+ Note'}
                          </button>
                          <span>{money(item.price)} / {products.find(p => p.id === item.productId)?.tracksStock === false ? 'service' : products.find(p => p.id === item.productId)?.stockUnit || 'pcs'} {item.hsn ? `· HSN: ${item.hsn}` : ''}</span>
                        </div>
                        <div className="pos-quantity">
                          <button onClick={() => setQuantity(lineKeyOf(item), -1)} aria-label="Decrease">
                            <Minus size={13} />
                          </button>
                          <b>{Number(item.quantity.toFixed(3))}</b>
                          <button onClick={() => setQuantity(lineKeyOf(item), 1)} aria-label="Increase">
                            <Plus size={13} />
                          </button>
                        </div>
                        <b className="pos-line-total">{money(item.quantity * item.price)}</b>
                      </div>
                    ))
                  ) : (
                    <div className="pos-cart-empty">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
                        <ShoppingCart size={22} />
                      </div>
                      <b>Ready for the next customer</b>
                      <span>Tap any item on the left to start a bill. It works with or without internet.</span>
                    </div>
                  )}
                </div>

                </div>

                <div className="pos-cart-footer">
                {/* Calculations & Totals */}
                <div className="pos-cart-summary">
                  <div>
                    <span>Items ({cart.reduce((n, i) => n + i.quantity, 0)})</span>
                    <b>{money(subtotal)}</b>
                  </div>
                  {isPreorder && customisationChargeAmount > 0 && (
                    <div>
                      <span>Customisation charge</span>
                      <b>+{money(customisationChargeAmount)}</b>
                    </div>
                  )}
                  <div className="pos-discount-input">
                    <span className="flex items-center gap-1.5">
                      Discount
                      <button
                        type="button"
                        onClick={() => { setDiscountMode(m => (m === 'flat' ? 'percent' : 'flat')); setDiscount(0); }}
                        className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                        title="Switch between ₹ and % discount"
                      >
                        {discountMode === 'flat' ? '₹' : '%'}
                      </button>
                    </span>
                    <label>
                      {discountMode === 'flat' ? '₹ ' : '% '}
                      <input
                        type="number"
                        min="0"
                        max={discountMode === 'percent' ? 100 : grossSubtotal}
                        value={discount || ''}
                        onChange={e => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          setDiscount(discountMode === 'percent' ? Math.min(100, v) : Math.min(grossSubtotal, v));
                        }}
                        placeholder="0"
                      />
                    </label>
                  </div>
                  {discountAmount > 0 && (
                    <>
                      <div className="pos-cart-discount-line">
                        <span>Less discount{discountMode === 'percent' ? ` (${discount}%)` : ''}</span>
                        <b>−{money(discountAmount)}</b>
                      </div>
                      <div>
                        <span>Taxable amount</span>
                        <b>{money(taxableValue)}</b>
                      </div>
                    </>
                  )}
                  {effectiveTaxEnabled && (
                  <div>
                    {simpleGstOnly ? (
                      <><span>GST</span><b>Inclusive of GST</b></>
                    ) : (
                      <><span>{isInterstateSale ? 'IGST' : 'GST'} <small>{taxRate}% {taxInclusive ? `included · on ${money(taxableValue)}` : `on ${money(taxable)}`}</small></span><b>{taxInclusive ? '' : '+'}{money(gst)}</b></>
                    )}
                  </div>
                  )}
                  <div className="pos-grand-total">
                    <span>{isPreorder ? 'Amount Total' : 'Total Due'}</span>
                    <b>{money(total)}</b>
                  </div>
                </div>

                {/* Petpooja-style Action Row: Hold / KOT / Save & Bill */}
                <div className={`mt-2 grid ${features.kot ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                  <button
                    type="button"
                    disabled={!hasBillableItems}
                    onClick={() => holdCurrentBill(false)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-45 transition"
                  >
                    <PauseCircle size={15} /> {features.tables ? 'Hold / Table' : 'Hold Bill'}
                  </button>
                  {features.kot && (
                    <button
                      type="button"
                      disabled={!hasBillableItems}
                      onClick={() => holdCurrentBill(true)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition"
                    >
                      <Printer size={15} /> KOT &amp; Hold
                    </button>
                  )}
                </div>

                {/* Submit Checkout Button */}
                <button
                  className={`pos-next-button mt-2 ${!hasBillableItems ? 'is-empty' : ''}`}
                  disabled={!hasBillableItems || savingSale}
                  onClick={() => openCheckout()}
                >
                  <span className="pos-next-text">
                    <b>
                      {savingSale
                        ? 'Saving bill…'
                        : !hasBillableItems
                          ? 'Add items to start a bill'
                          : isPreorder
                            ? 'Continue to advance & payment'
                            : 'Continue to payment'}
                    </b>
                    <small>
                      {!hasBillableItems
                        ? 'Tap a product to add it to the cart'
                        : isPreorder
                          ? 'Customer · delivery · advance'
                          : 'Customer · payment mode · print'}
                    </small>
                  </span>
                  {hasBillableItems && <span className="pos-next-amount">{money(total)}</span>}
                  <span className="pos-next-arrow" aria-hidden="true">
                    {savingSale ? <RefreshCw size={17} className="animate-spin" /> : !hasBillableItems ? <ShoppingCart size={16} /> : <ChevronRight size={18} />}
                  </span>
                </button>

                </div>
              </aside>
            </div>
          </>
        )}

        {/* TAB 2A / 2B / 2C: Website Orders, Shop Orders, All Orders (Three Dedicated Tabs) */}
        {isOrderTab && (
          <section className="pos-section">
            <div className="pos-page-heading">
              <div>
                <div className="pos-eyebrow">
                  {tab === 'website-orders' ? <><Globe size={14} /> CONNECTED WEBSITE ORDERS</> : tab === 'shop-orders' ? <><Receipt size={14} /> SHOP / COUNTER BILLS</> : <><FileSpreadsheet size={14} /> UNIFIED ORDER BOOK</>}
                </div>
                <h1>
                  {tab === 'website-orders' ? 'Website Orders' : tab === 'shop-orders' ? 'Shop Orders' : 'All Orders'}
                  <span>.</span>
                </h1>
                <p>
                  {tab === 'website-orders'
                    ? 'Orders from your connected website — confirm, mark paid, generate GST invoice, or load directly into POS billing.'
                    : tab === 'shop-orders'
                      ? 'Every counter bill created in this app (stored encrypted offline and synced to your cloud workspace).'
                      : 'Combined live feed of both Website Orders and Shop / POS bills.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {tab !== 'shop-orders' && (
                  <button
                    type="button"
                    className="pos-secondary-action"
                    onClick={() => { setOrderDateScope('last-and-current-month'); void refreshWebsiteOrders(); notify('info', 'Refreshing website orders', 'Fetching latest orders from your connected website.'); }}
                  >
                    <RefreshCw size={15} /> Refresh Website
                  </button>
                )}
                <button type="button" className="pos-secondary-action" onClick={exportOrderTabCsv}>
                  <FileSpreadsheet size={16} /> Export for Excel
                </button>
                <button
                  type="button"
                  className="pos-primary-action"
                  disabled={exportingOrdersPdf}
                  onClick={() => void exportOrderTabPdf()}
                >
                  <FileText size={16} /> {exportingOrdersPdf ? 'Generating PDF…' : 'Export PDF'}
                </button>
              </div>
            </div>

            <div className="pos-metric-row">
              <div className="pos-metric-card">
                <span>Sales today</span>
                <b>{money(todayRevenue)}</b>
                <small>{todaySales.length} shop · {todayWebsiteOrders.length} website today</small>
              </div>
              <div className="pos-metric-card">
                <span>Website orders</span>
                <b>{websiteOrders.length}</b>
                <small>{pendingWebsiteUpdates.length ? `${pendingWebsiteUpdates.length} update queued offline` : online ? 'Connected live' : 'Offline cached copy'}</small>
              </div>
              <div className="pos-metric-card">
                <span>Shop bills</span>
                {/* Removed bills stay on the device (marked deletedAt) so the removal syncs; don't count them. */}
                <b>{liveSalesCount.toLocaleString('en-IN')}</b>
                <small>{pendingCount ? `${pendingCount} waiting to sync` : 'All synced'}</small>
                <button type="button" className="mt-2 inline-flex items-center gap-1 self-start text-left text-xs font-bold text-[var(--brand-blue-hover)] hover:underline" onClick={requestSync}>
                  {syncingSales ? <><RefreshCw size={12} className="animate-spin" /> Syncing…</> : !online ? <><CloudOff size={12} /> Sync (offline)</> : posSessionMode === 'offline' ? 'Sign in online to sync' : pendingCount ? 'Sync now →' : <><CheckCircle2 size={12} /> All synced</>}
                </button>
              </div>
              <div className="pos-metric-card">
                <span>All-time shop revenue</span>
                <b>{money(sales.reduce((s, v) => s + (v.status === 'void' ? 0 : v.total), 0))}</b>
                <small>{orderBook.length} total combined orders</small>
              </div>
            </div>

            <div className="pos-data-card">
              <div className="pos-data-heading">
                <div>
                  <h2>{tab === 'website-orders' ? 'Website Orders' : tab === 'shop-orders' ? 'Shop Orders' : 'All Orders'}</h2>
                  <span>{orderDateScope === 'last-and-current-month' ? `Showing ${recentMonthsLabel} (last & current month). ` : ''}Shop bills live on this device. Website orders show the copy saved {websiteOrdersSavedAt ? new Date(websiteOrdersSavedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'when you were last online'}{online ? '' : ' (offline view)'}.</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {tab === 'website-orders' && selectedWebsiteOrderIds.length > 0 && (
                    <button
                      type="button"
                      className="pos-secondary-action text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100"
                      onClick={() => void deleteWebsiteOrdersBatch(selectedWebsiteOrderIds, `selected website order(s)`)}
                    >
                      <Trash2 size={15} /> Delete selected ({selectedWebsiteOrderIds.length})
                    </button>
                  )}
                  {tab === 'website-orders' && remoteWebsiteOrders.length > 0 && (
                    <button
                      type="button"
                      className="pos-secondary-action text-rose-700 border-rose-200 bg-rose-50 hover:bg-rose-100"
                      onClick={() => void deleteWebsiteOrdersBatch(remoteWebsiteOrders.map(o => String(o.id)), `live webhook website order(s) (keeps your imported history)`)}
                    >
                      <Trash2 size={15} /> Clear webhook orders ({remoteWebsiteOrders.length})
                    </button>
                  )}
                  {tab !== 'shop-orders' && (
                    <button className="pos-secondary-action" onClick={() => setTab('integrations')}>
                      <Plug size={15} /> Connect website
                    </button>
                  )}
                  <button className="pos-primary-action" onClick={() => setOrderImportOpen(true)}>
                    <Upload size={15} /> Import orders
                  </button>
                  <button className="pos-secondary-action" onClick={() => void exportBackup()}>
                    <Download size={16} /> Full Backup
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Order source">
                  {([
                    { tabId: 'website-orders', bookId: 'website', label: `Website Orders (${scopedWebsiteCount})` },
                    { tabId: 'shop-orders', bookId: 'shop', label: `Shop Orders (${scopedShopCount})` },
                    { tabId: 'all-orders', bookId: 'all', label: `All Orders (${scopedOrderBook.length})` },
                  ] as const).map(item => (
                    <button
                      key={item.tabId}
                      role="tab"
                      aria-selected={orderBookTab === item.bookId}
                      onClick={() => openOrderTab(item.tabId)}
                      className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${orderBookTab === item.bookId ? 'border-[var(--brand-blue)] bg-[var(--brand-blue)] text-white shadow-sm' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Order period"
                    value={orderDateScope}
                    onChange={e => setOrderDateScope(e.target.value as OrderBookDateScope)}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-[var(--brand-blue)] focus:outline-none"
                  >
                    <option value="last-and-current-month">Last &amp; current month ({recentMonthsLabel})</option>
                    <option value="current-month">Current month only</option>
                    <option value="last-month">Last month only</option>
                    <option value="last-7-days">Last 7 days</option>
                    <option value="all">All time ({orderBook.length})</option>
                  </select>
                  <label className="pos-search sm:w-64"><Search size={15} /><input value={orderSearch} onChange={e => setOrderSearch(e.target.value)} placeholder="Search order, customer, item…" /></label>
                </div>
              </div>

              {visibleOrderBook.length ? (
                <>
                  {/* Desktop table: fixed columns that fit the screen (no sideways scroll); all actions in the ⋯ menu */}
                  <div className="pos-orders-wrap hidden md:block">
                    <table className="pos-orders-grid">
                      <colgroup>
                        <col style={{ width: '64px' }} />
                        <col />
                        <col style={{ width: '20%' }} />
                        <col style={{ width: '120px' }} />
                        <col style={{ width: '170px' }} />
                        <col style={{ width: '130px' }} />
                        <col style={{ width: '92px' }} />
                      </colgroup>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Order</th>
                          <th>Customer</th>
                          <th>Date</th>
                          <th>Status</th>
                          <th className="num">Amount</th>
                          <th aria-label="Actions" />
                        </tr>
                      </thead>
                      <tbody>
                        {pagedOrderBook.map(order => {
                          const key = `${order.source}:${order.id}`;
                          const sale = order.source === 'shop' ? (order.raw as Sale) : null;
                          const printable = sale ? sale : websiteOrderToPrintableSale(order.raw);
                          const webStatus = String(order.raw?.orderStatus || 'PENDING').toUpperCase();
                          const balance = sale ? Math.max(0, sale.balanceDue ?? order.total - sale.paid) : 0;
                          const status = sale
                            ? sale.status === 'void' ? { label: 'Cancelled', cls: 'bad' }
                              : balance > 0.01 ? { label: 'Balance due', cls: 'wait' }
                              : { label: 'Paid', cls: 'done' }
                            : { label: webStatus.charAt(0) + webStatus.slice(1).toLowerCase(), cls: webStatusClass(webStatus).replace('pos-status-chip ', '') };
                          const subtitle = [
                            order.source === 'website' ? (order.sourceLabel || 'Website') : sale?.websiteOrderId ? 'Website bill' : 'Shop',
                            `${order.items.length} item${order.items.length === 1 ? '' : 's'}`,
                            sale?.orderType ? `${sale.orderType}${sale.tableNumber ? ` · T${sale.tableNumber}` : ''}` : '',
                          ].filter(Boolean).join(' · ');
                          const isChecked = order.source === 'website' && selectedWebsiteOrderIds.includes(order.id);
                          return (
                            <tr key={key} className={sale?.status === 'void' ? 'is-void' : ''} onDoubleClick={() => setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${shortOrderNumber(order.orderNumber)}` })}>
                              <td className="muted num-left">
                                {tab === 'website-orders' && order.source === 'website' ? (
                                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={(e) => setSelectedWebsiteOrderIds(prev => e.target.checked ? [...prev, order.id] : prev.filter(id => id !== order.id))}
                                      className="h-3.5 w-3.5 accent-rose-600"
                                    />
                                    <span>{order.serialNo}</span>
                                  </label>
                                ) : order.serialNo}
                              </td>
                              <td>
                                <div className="cell-main">
                                  <button
                                    type="button"
                                    className={`pos-order-link ${order.source === 'website' ? 'web' : ''}`}
                                    onClick={() => (sale ? openOrderDetails(sale) : setWebsiteOrderDetails(order.raw))}
                                    title={`Open details · ${order.orderNumber}`}
                                  >
                                    {shortOrderNumber(order.orderNumber)}
                                  </button>
                                  {sale?.customisationImage && <img src={sale.customisationImage} alt="Design" className="pos-order-thumb" />}
                                </div>
                                <div className="cell-sub" title={subtitle}>{subtitle}</div>
                              </td>
                              <td>
                                <div className="cell-main" title={order.customerName}>{order.customerName}</div>
                                <div className="cell-sub">{order.customerPhone || '—'}{sale?.deliveryDate ? ` · Delivery ${new Date(sale.deliveryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}` : ''}</div>
                              </td>
                              <td>
                                <div className="cell-main">{order.date ? new Date(order.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</div>
                                <div className="cell-sub">{order.date ? new Date(order.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : ''}</div>
                              </td>
                              <td>
                                <span className={`pos-status-chip ${status.cls}`}>{status.label}</span>
                                <div className="cell-sub">
                                  {order.paymentMethod}
                                  {sale && sale.status !== 'void' && (sale.sync === 'synced'
                                    ? <span className="sync ok" title="Synced to cloud"><Cloud size={11} /></span>
                                    : <span className="sync wait" title="Saved on this device; waiting to sync"><CloudOff size={11} /></span>)}
                                  {order.source === 'website' && ` · ${order.paymentStatus.charAt(0) + order.paymentStatus.slice(1).toLowerCase()}`}
                                </div>
                              </td>
                              <td className="num">
                                <div className="cell-main amount">{money(order.total)}</div>
                                {balance > 0.01 && <div className="cell-sub due">Bal {money(balance)}</div>}
                              </td>
                              <td className="actions">
                                <button type="button" className="pos-icon-btn" title="View bill" onClick={() => setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${shortOrderNumber(order.orderNumber)}` })}>
                                  <Eye size={15} />
                                </button>
                                <button
                                  type="button"
                                  className={`pos-icon-btn ${orderMenu?.key === key ? 'active' : ''}`}
                                  title="More actions"
                                  aria-haspopup="menu"
                                  aria-expanded={orderMenu?.key === key}
                                  onClick={e => {
                                    const r = e.currentTarget.getBoundingClientRect();
                                    const up = window.innerHeight - r.bottom < 300;
                                    setOrderMenu(orderMenu?.key === key ? null : { key, x: r.right, y: up ? r.top : r.bottom, up });
                                  }}
                                >
                                  <MoreHorizontal size={16} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* ⋯ row menu (fixed position, so the table never scrolls or clips it) */}
                  {orderMenu && (() => {
                    const order = pagedOrderBook.find(o => `${o.source}:${o.id}` === orderMenu.key);
                    if (!order) return null;
                    const sale = order.source === 'shop' ? (order.raw as Sale) : null;
                    const printable = sale ? sale : websiteOrderToPrintableSale(order.raw);
                    const webStatus = String(order.raw?.orderStatus || 'PENDING').toUpperCase();
                    const balance = sale ? Math.max(0, sale.balanceDue ?? order.total - sale.paid) : 0;
                    const label = shortOrderNumber(order.orderNumber);
                    const close = () => setOrderMenu(null);
                    const run = (fn: () => void) => () => { close(); fn(); };
                    const items: Array<{ label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean; divider?: boolean } | null> = [
                      { label: 'View bill', icon: <Eye size={14} />, onClick: run(() => setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${label}` })) },
                      { label: 'GST invoice (A4)', icon: <FileText size={14} />, onClick: run(() => setInvoiceViewer({ sale: printable, mode: 'modern-gst', title: `GST Invoice · ${label}` })) },
                      features.kot ? { label: 'Print KOT', icon: <Printer size={14} />, onClick: run(() => { try { printKitchenOrderTicket(order.raw, { paperWidth, shopName: shop.name }); } catch (error) { setToast(error instanceof Error ? error.message : 'Could not open kitchen ticket.'); } }) } : null,
                      { label: 'Order details', icon: <Receipt size={14} />, onClick: run(() => (sale ? openOrderDetails(sale) : setWebsiteOrderDetails(order.raw))) },
                      sale && sale.status !== 'void' && balance > 0.01 ? { label: `Collect balance (${money(balance)})`, icon: <BadgeIndianRupee size={14} />, divider: true, onClick: run(() => { setCollectBalanceSale(sale); setCollectBalanceAmount(roundMoney(balance)); setCollectBalanceMethod('UPI'); }) } : null,
                      order.source === 'website' ? { label: 'Bill in POS', icon: <ShoppingCart size={14} />, divider: true, onClick: run(() => billWebsiteOrderInPos(order.raw)) } : null,
                      order.source === 'website' ? { label: '1-Click bill', icon: <Receipt size={14} />, onClick: run(() => void generateWebsiteCloudInvoice(order.raw)) } : null,
                      order.source === 'website' && webStatus !== 'DELIVERED' && webStatus !== 'CANCELLED' ? { label: webStatus === 'PENDING' ? 'Confirm order' : 'Mark paid & delivered', icon: <Check size={14} />, onClick: run(() => void updateWebsiteOrderStatus(order.id, webStatus === 'PENDING' ? 'CONFIRMED' : 'DELIVERED', webStatus === 'PENDING' ? undefined : 'PAID')) } : null,
                      sale && sale.status !== 'void' ? { label: 'Cancel bill', icon: <Ban size={14} />, divider: true, onClick: run(() => voidSale(sale.id)) } : null,
                      order.source === 'website' && webStatus !== 'CANCELLED' && webStatus !== 'DELIVERED' ? { label: 'Cancel order', icon: <Ban size={14} />, divider: true, onClick: run(() => void updateWebsiteOrderStatus(order.id, 'CANCELLED')) } : null,
                      sale ? { label: 'Delete bill', icon: <Trash2 size={14} />, danger: true, onClick: run(() => deleteSale(sale.id)) } : null,
                      order.source === 'website' ? { label: 'Delete order', icon: <Trash2 size={14} />, danger: true, onClick: run(() => { void deleteWebsiteOrder(order.id, label, order.total); }) } : null,
                    ];
                    return (
                      <>
                        <div className="fixed inset-0 z-[70]" onClick={close} onContextMenu={e => { e.preventDefault(); close(); }} />
                        <div
                          role="menu"
                          className="pos-row-menu"
                          style={{ left: Math.max(8, orderMenu.x - 220), ...(orderMenu.up ? { bottom: window.innerHeight - orderMenu.y + 4 } : { top: orderMenu.y + 4 }) }}
                          onKeyDown={e => { if (e.key === 'Escape') close(); }}
                        >
                          {items.filter((item): item is NonNullable<typeof item> => Boolean(item)).map(item => (
                            <button key={item.label} type="button" role="menuitem" className={`${item.danger ? 'danger' : ''} ${item.divider ? 'divider' : ''}`} onClick={item.onClick}>
                              {item.icon}<span>{item.label}</span>
                            </button>
                          ))}
                        </div>
                      </>
                    );
                  })()}

                  {/* Mobile Cards (clean touch layout with all buttons visible) */}
                  <div className="pos-order-cards divide-y divide-slate-100 md:hidden">
                    {pagedOrderBook.map(order => {
                      const printable = order.source === 'shop' ? (order.raw as Sale) : websiteOrderToPrintableSale(order.raw);
                      const webStatus = String(order.raw?.orderStatus || 'PENDING').toUpperCase();
                      const isBusy = workingWebsiteOrderId === order.id;
                      return (
                        <div key={`m:${order.source}:${order.id}`} className="p-4 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-slate-100 px-1.5 text-[10px] font-bold tabular-nums text-slate-600">#{order.serialNo}</span>
                                {order.source === 'website' ? (
                                  <button type="button" className="text-sm font-bold text-violet-700 underline-offset-2 hover:underline" onClick={() => setWebsiteOrderDetails(order.raw)} title={order.orderNumber}>{shortOrderNumber(order.orderNumber)}</button>
                                ) : <b className="text-sm text-slate-900" title={order.orderNumber}>{shortOrderNumber(order.orderNumber)}</b>}
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${order.source === 'website' ? 'bg-violet-50 text-violet-700' : 'bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]'}`}>
                                  {order.source === 'website' ? 'Website' : 'Shop'}
                                </span>
                                {order.source === 'shop' && (order.raw as Sale).status === 'void' && <span className="pos-void-chip" title={(order.raw as Sale).voidReason}>CANCELLED</span>}
                                {order.source === 'website' && (
                                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">{webStatus}</span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs font-semibold text-slate-700">{order.customerName}{order.customerPhone ? ` · ${order.customerPhone}` : ''}</p>
                              <p className="text-[11px] text-slate-500">
                                {order.items.length} item{order.items.length === 1 ? '' : 's'} · {order.paymentMethod} · {order.paymentStatus}
                                {order.date ? ` · ${dateLabel(order.date)} ${new Date(order.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                              </p>
                              {order.source === 'shop' && (order.raw as Sale).deliveryDate && (
                                <p className="mt-1 text-[11px] font-semibold text-blue-700">
                                  Preorder Delivery: {(order.raw as Sale).deliveryDate}
                                  {(order.raw as Sale).deliveryAddress ? ` · ${(order.raw as Sale).deliveryAddress}` : ''}
                                </p>
                              )}
                              {order.source === 'shop' && ((order.raw as Sale).customisationDescription || (order.raw as Sale).customisationImage) && (
                                <div className="mt-1.5 flex cursor-pointer items-center gap-2" role="button" tabIndex={0} onClick={() => openOrderDetails(order.raw as Sale)} onKeyDown={e => { if (e.key === 'Enter') openOrderDetails(order.raw as Sale); }} title="Open customisation">
                                  {(order.raw as Sale).customisationImage && (
                                    <img
                                      src={(order.raw as Sale).customisationImage}
                                      alt="Customisation"
                                      className="h-9 w-9 rounded border border-slate-200 object-cover flex-shrink-0"
                                    />
                                  )}
                                  {(order.raw as Sale).customisationDescription && (
                                    <span className="text-[11px] text-slate-600 line-clamp-2">{(order.raw as Sale).customisationDescription}</span>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="text-right">
                              <b className="text-base font-extrabold text-slate-900 tabular-nums">{money(order.total)}</b>
                              {order.source === 'shop' && ((order.raw as Sale).advanceAmount !== undefined || Math.max(0, order.total - ((order.raw as Sale).paid ?? order.total)) > 0.01) && (
                                <span className="block text-[11px] text-slate-600 tabular-nums">
                                  Adv {money((order.raw as Sale).paid)} ·{' '}
                                  <b className={Math.max(0, (order.raw as Sale).balanceDue ?? order.total - (order.raw as Sale).paid) > 0.01 ? 'text-amber-700' : 'text-emerald-700'}>
                                    Bal {money(Math.max(0, (order.raw as Sale).balanceDue ?? order.total - (order.raw as Sale).paid))}
                                  </b>
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {order.source === 'shop' && (order.raw as Sale).status !== 'void' && Math.max(0, (order.raw as Sale).balanceDue ?? order.total - (order.raw as Sale).paid) > 0.01 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const s = order.raw as Sale;
                                  const due = roundMoney(s.balanceDue ?? Math.max(0, s.total - s.paid));
                                  setCollectBalanceSale(s);
                                  setCollectBalanceAmount(due);
                                  setCollectBalanceMethod('UPI');
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white"
                              >
                                <BadgeIndianRupee size={14} /> Collect Balance
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${shortOrderNumber(order.orderNumber)}` })}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-3 py-2 text-xs font-bold text-white"
                            >
                              <Eye size={14} /> View Bill
                            </button>
                            <button
                              type="button"
                              onClick={() => setInvoiceViewer({ sale: printable, mode: 'modern-gst', title: `GST Invoice · ${shortOrderNumber(order.orderNumber)}` })}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700"
                            >
                              <FileText size={14} /> GST Invoice
                            </button>
                            {features.kot && (
                              <button
                                type="button"
                                onClick={() => setInvoiceViewer({ sale: printable, mode: 'kot', title: `KOT · ${shortOrderNumber(order.orderNumber)}` })}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900"
                              >
                                <Printer size={14} /> KOT
                              </button>
                            )}
                            {order.source === 'shop' && (order.raw as Sale).status !== 'void' && (
                              <button
                                type="button"
                                onClick={() => voidSale((order.raw as Sale).id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
                              >
                                <Ban size={14} /> Cancel bill
                              </button>
                            )}
                            {order.source === 'website' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => billWebsiteOrderInPos(order.raw)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                                >
                                  <ShoppingCart size={14} /> Bill in POS
                                </button>
                                {webStatus !== 'DELIVERED' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void updateWebsiteOrderStatus(order.id, webStatus === 'PENDING' ? 'CONFIRMED' : 'DELIVERED', webStatus === 'PENDING' ? undefined : 'PAID')}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800"
                                  >
                                    <Check size={14} /> {webStatus === 'PENDING' ? 'Confirm' : 'Mark Paid & Done'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void deleteWebsiteOrder(order.id, shortOrderNumber(order.orderNumber), order.total)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
                                >
                                  <Trash2 size={14} /> Delete
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {visibleOrderBook.length > ORDERS_PAGE_SIZE && (
                    <div className="pos-orders-pager">
                      <span>{safeOrderPage * ORDERS_PAGE_SIZE + 1}–{Math.min(visibleOrderBook.length, (safeOrderPage + 1) * ORDERS_PAGE_SIZE)} of {visibleOrderBook.length}</span>
                      <div>
                        <button type="button" className="pos-icon-btn" disabled={safeOrderPage === 0} onClick={() => setOrderPage(safeOrderPage - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
                        <b>Page {safeOrderPage + 1} / {orderPageCount}</b>
                        <button type="button" className="pos-icon-btn" disabled={safeOrderPage >= orderPageCount - 1} onClick={() => setOrderPage(safeOrderPage + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="pos-empty pos-empty-large">
                  <span className="pos-empty-illustration flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                    <Receipt size={24} />
                  </span>
                  <b>No matching orders</b>
                  <span>{orderBookTab === 'website' && !websiteOrders.length ? 'Website orders appear here when this device is online and they are loaded.' : 'Try another source or search, or create a shop bill.'}</span>
                  <button className="pos-primary-action" onClick={() => setTab('billing')}>
                    Start New Bill <span>→</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Purchases & Supplier Bills Tab */}
        {tab === 'purchases' && (
          <PurchasesPanel
            purchases={purchases}
            products={inventory.map(i => ({ id: i.id, name: i.name, stockUnit: i.unit, purchasePrice: i.lastRate }))}
            money={money}
            onSavePurchase={handleSavePurchase}
            onDeletePurchase={handleDeletePurchase}
            onNotify={notify}
          />
        )}

        {tab === 'inventory' && (
          <InventoryPanel inventory={inventory} money={money} onChange={handleInventoryChange} onNotify={notify} />
        )}

        {(tab === 'sales-report' || tab === 'purchase-report') && (
          <div className="mt-4">
            <PageTabs
              ariaLabel="Report type"
              value={tab as 'sales-report' | 'purchase-report'}
              onChange={setTab}
              tabs={[
                { id: 'sales-report', label: 'Sales report', icon: Receipt, badge: salesAuditRows.length },
                { id: 'purchase-report', label: 'Purchase report', icon: ShoppingBag, badge: purchaseAuditRows.length },
              ]}
            />
          </div>
        )}

        {tab === 'sales-report' && (
          <AuditBillReport title="Sales Register" kind="sales" shop={auditShop} description="Every sales bill with GST, received and balance. Filter by financial year or dates, then download Excel or print a PDF." rows={salesAuditRows} money={money} onPrint={printAuditReport} />
        )}

        {tab === 'purchase-report' && (
          <AuditBillReport title="Purchase Register" kind="purchase" shop={auditShop} description="Every supplier bill with amount paid and credit outstanding. Filter by financial year or dates, then download Excel or print a PDF." rows={purchaseAuditRows} money={money} onPrint={printAuditReport} />
        )}

        {/* TAB 3: Catalog & Stock Management */}
        {tab === 'products' && (
          <section className="pos-section">
            <div className="pos-page-heading">
              <div>
                <div className="pos-eyebrow">
                  <Package size={14} /> {industry.key === 'salon' ? 'SERVICE & RETAIL CATALOG' : industry.key === 'restaurant' ? 'MENU CATALOG' : 'PRODUCTS YOU SELL'}
                </div>
                <h1>{industry.key === 'salon' ? 'Services & Products' : industry.key === 'restaurant' ? 'Menu' : industry.key === 'bakery' ? 'Bakery Products' : 'Products'}<span>.</span></h1>
                <p>Manage {industry.itemPlural}, prices and tax codes. Stock is kept in Inventory.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button className="pos-secondary-action" onClick={exportProductsCatalog}>
                  <FileSpreadsheet size={15} /> Export Catalog CSV
                </button>
                <button className="pos-secondary-action" onClick={() => setImportExcelModalOpen(true)}>
                  <Upload size={15} /> Import Excel / PDF
                </button>
                <button className="pos-primary-action" onClick={() => { resetProductForm(); setAddProductModalOpen(true); }}>
                  <Plus size={17} /> {industry.key === 'salon' ? 'Add Service' : industry.key === 'restaurant' ? 'Add Menu Item' : 'Add Item'}
                </button>
              </div>
            </div>

            <div className="pos-stock-note">
              <Sparkles size={17} />
              <span>
                <b>Products don’t keep stock</b> — sell any quantity. Stock of raw materials, parts and tools bought on supplier bills is kept in Inventory.
              </span>
            </div>

            <PageTabs
              ariaLabel="Product list"
              value={productsTab}
              onChange={setProductsTab}
              tabs={[
                { id: 'active', label: 'On sale', icon: Package, badge: products.filter(p => !p.isArchived).length },
                { id: 'archived', label: 'Archived', icon: Archive, badge: products.filter(p => p.isArchived).length },
              ]}
            />

            {products.filter(p => productsTab === 'archived' ? p.isArchived : !p.isArchived).length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                {productsTab === 'archived' ? 'No archived items.' : 'No products yet. Use “Add Item” to add what you sell.'}
              </p>
            )}

            <div className="pos-product-admin-grid">
              {products.filter(p => productsTab === 'archived' ? p.isArchived : !p.isArchived).map(p => (
                <div className={`pos-stock-card ${p.isArchived ? 'opacity-60' : ''}`} key={p.id}>
                  <span className="pos-product-art" style={{ background: p.color || '#f8fafc' }}>
                    {renderProductCardArt(p)}
                  </span>
                  <div className="pos-stock-info">
                    <span>{p.category} {p.hsn ? `· HSN: ${p.hsn}` : ''}</span>
                    <b>{p.name} {p.isArchived && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">Archived</span>}</b>
                  <strong>{hasPriceOptions(p) ? `from ${money(lowestPrice(p))}` : `${money(p.price)} / ${p.stockUnit || 'pcs'}`}</strong>
                    {p.variants?.length ? (
                      <div className="pos-opt-summary" title={p.variants.map(v => `${v.name} ${money(v.price)}`).join(', ')}>
                        <em>{p.variantLabel || 'Options'}</em>
                        {p.variants.slice(0, 6).map(v => <span key={v.name}>{v.name}{p.choices?.length && !v.price ? null : <> <b>{money(v.price)}</b></>}</span>)}
                        {p.variants.length > 6 && <span className="more">+{p.variants.length - 6} more</span>}
                      </div>
                    ) : null}
                    {p.choices?.map(group => (
                      <div className="pos-opt-summary" key={group.name} title={formatChoiceGroup(group)}>
                        <em>{group.name}</em>
                        {group.options.slice(0, 4).map(o => <span key={o.name}>{o.name}{o.prices && Object.keys(o.prices).length ? null : o.price ? <> <b>+{money(o.price)}</b></> : null}</span>)}
                        {group.options.length > 4 && <span className="more">+{group.options.length - 4} more</span>}
                      </div>
                    ))}
                    {p.addons?.length ? <small>Add-ons: {p.addons.map(a => `${a.name} +${money(a.price)}`).join(', ')}</small> : null}
                    <small>Purchased: {p.purchaseDate || '—'} · Cost: {money(p.purchasePrice || 0)}</small>
                    {p.weight && <small>Weight: {p.weight}</small>}
                    {p.extra && <small>{p.extra}</small>}
                  {p.purchaseBill && (
                    <a href={p.purchaseBill.dataUrl} download={p.purchaseBill.name} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[var(--brand-blue-hover)] underline">
                      View purchase bill · {p.purchaseBill.name}
                    </a>
                  )}
                  </div>
                  <div className="pos-stock-actions">
                    <button type="button" className="pos-row-action pos-edit-product" title={`Edit ${p.name}`} aria-label={`Edit ${p.name}`} onClick={() => openEditProduct(p)}>
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="pos-row-action"
                      title={p.isArchived ? 'Restore product to billing' : 'Archive product from billing'}
                      aria-label={p.isArchived ? `Restore ${p.name}` : `Archive ${p.name}`}
                      onClick={() => toggleArchiveProduct(p)}
                    >
                      {p.isArchived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                    </button>
                    <button
                      type="button"
                      className="pos-row-action pos-delete-product"
                      title={`Delete ${p.name}`}
                      aria-label={`Delete ${p.name}`}
                      onClick={() => setDeleteProductTarget(p)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 5: Account, data on this laptop, backups & helpline */}
        {tab === 'help' && (
          <section className="pos-section">
            <div className="pos-page-heading">
              <div>
                <div className="pos-eyebrow"><ShieldCheck size={14} /> YOUR ACCOUNT &amp; DATA</div>
                <h1>Account, data &amp; help<span>.</span></h1>
                <p>Who is signed in, where your invoices are saved, how safe your backups are, and how to reach us.</p>
              </div>
            </div>

            <PageTabs
              ariaLabel="Account and help sections"
              value={helpTab}
              onChange={setHelpTab}
              tabs={[
                { id: 'account', label: 'Account & support', icon: User },
                { id: 'data', label: 'Data on this device', icon: Monitor },
                { id: 'backup', label: 'Backups & cloud', icon: Cloud },
              ]}
            />

            <div className="pos-help-grid">
              {helpTab === 'account' && (<>
              {/* Account */}
              <div className="pos-data-card pos-help-card">
                <div className="pos-data-heading"><div><h2>Account</h2><span>This counter’s sign-in and subscription</span></div><User size={20} /></div>
                <dl className="pos-kv">
                  <div><dt>Business</dt><dd>{shop.name}</dd></div>
                  {shop.gstin && <div><dt>GSTIN</dt><dd>{shop.gstin}</dd></div>}
                  <div><dt>Signed in as</dt><dd>{account?.name || '—'}{account?.email ? <small>{account.email}</small> : null}</dd></div>
                  <div><dt>Sign-in type</dt><dd><span className={`pos-sync-chip ${posSessionMode === 'online' ? 'synced' : 'pending'}`}>{posSessionMode === 'online' ? 'Online sign-in' : 'Offline sign-in'}</span></dd></div>
                  {(() => {
                    const ws = workspaces.find(w => w.tenantId === activeTenantId) as (WorkspaceItem & { subscriptionEndsAt?: string }) | undefined;
                    const offlineUntil = typeof window !== 'undefined' ? Number(sessionStorage.getItem('billdesk_pos_offline_expires_at') || 0) : 0;
                    return (
                      <>
                        {ws?.subscriptionEndsAt && <div><dt>Subscription valid till</dt><dd>{new Date(ws.subscriptionEndsAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</dd></div>}
                        {posSessionMode === 'offline' && offlineUntil > 0 && <div><dt>Offline access until</dt><dd>{new Date(offlineUntil).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}<small>Sign in online before this to keep billing.</small></dd></div>}
                      </>
                    );
                  })()}
                  <div><dt>App</dt><dd>{nativePlatformLabel()}</dd></div>
                  <div><dt>Cloud sync</dt><dd>{pendingCount ? `${pendingCount} bill${pendingCount === 1 ? '' : 's'} waiting` : 'All bills synced'}{lastSyncedAt ? <small>Last sync {new Date(lastSyncedAt).toLocaleString('en-IN')}</small> : null}</dd></div>
                </dl>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="pos-secondary-action" onClick={requestSync}><RefreshCw size={14} /> Sync now</button>
                  <button
                    type="button"
                    className="pos-secondary-action"
                    disabled={checkingForUpdate}
                    onClick={async () => {
                      setCheckingForUpdate(true);
                      try {
                        const bridge = getDesktopBridge();
                        if (bridge?.checkForUpdates) {
                          const status = await bridge.checkForUpdates();
                          if (status?.status === 'up-to-date') {
                            notify('success', 'App is up to date', `Running ${formatAppVersionLabel(currentAppVersion)}.`);
                          } else if (status?.status === 'error') {
                            notify('warning', 'Update check failed', status.message || 'Check your internet connection.');
                          }
                        } else {
                          window.dispatchEvent(new CustomEvent('ob:manual-update-check'));
                          if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
                            const reg = await navigator.serviceWorker.getRegistration();
                            await reg?.update().catch(() => undefined);
                          }
                          notify('info', 'Checking for updates…', `Current app version: ${formatAppVersionLabel(currentAppVersion)}`);
                        }
                      } finally {
                        setCheckingForUpdate(false);
                      }
                    }}
                  >
                    <RefreshCw size={14} className={checkingForUpdate ? 'animate-spin' : ''} /> Check for updates
                  </button>
                </div>
              </div>
              </>)}

              {helpTab === 'data' && (<>
              {/* Data on this device: live data (left) + backup location (right) */}
              {(() => {
                const folder = safeSegment(shop.name, 'My Business');
                const lastBackupLabel = lastBackupAt
                  ? new Date(lastBackupAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                  : 'No backup yet';
                const savedPdfs = sales.filter(s => s.filePath).length;
                return (<>
              <div className="pos-data-card pos-help-card">
                <div className="pos-data-heading"><div><h2>Where your live data is</h2><span>The working copy of bills, stock and settings</span></div><Monitor size={20} /></div>
                {desktopPaths ? (
                  <>
                    <div className="pos-path-row">
                      <div><b>App database (encrypted)</b><code title={desktopPaths.appData}>{desktopPaths.appData}</code><small>Holds your live bills, stock and settings. Don’t delete or move this folder.</small></div>
                    </div>
                    <div className="pos-path-row">
                      <div><b>Invoice PDFs</b><code title={desktopPaths.invoices}>{desktopPaths.invoices}</code><small>Sorted into Year \ Month folders · {savedPdfs} of {sales.length} bills saved as PDF.</small></div>
                      <button type="button" className="pos-secondary-action" onClick={() => void getDesktopBridge()?.openFolder('invoices', shop.name)}><ExternalLink size={14} /> Open</button>
                    </div>
                    {desktopPaths.data && (
                      <div className="pos-path-row">
                        <div><b>Data in Excel (CSV)</b><code title={desktopPaths.data}>{desktopPaths.data}</code><small>Sales Bills, Sales Items, Customers, Products, Purchases, Purchase Items and Stock. Open them in Excel. Updated automatically after every change.</small></div>
                        <button type="button" className="pos-secondary-action" onClick={() => void getDesktopBridge()?.openFolder('data', shop.name)}><ExternalLink size={14} /> Open</button>
                      </div>
                    )}
                    {sales.some(s => !s.filePath) && (
                      <button
                        type="button"
                        className="pos-secondary-action mt-2"
                        onClick={async () => {
                          const missing = sales.filter(s => !s.filePath).slice(0, 200);
                          notify('sync', `Saving ${missing.length} invoice PDF${missing.length === 1 ? '' : 's'}…`, 'You can keep billing meanwhile.');
                          for (const s of missing) await saveInvoiceToLaptop(s);
                          notify('success', 'Invoice PDFs saved', desktopPaths.invoices, { action: { label: 'Open folder', onClick: () => { void getDesktopBridge()?.openFolder('invoices', shop.name); } } });
                        }}
                      >
                        <FileText size={14} /> Save missing invoice PDFs
                      </button>
                    )}
                  </>
                ) : isAndroidApp() ? (
                  <>
                    <div className="pos-path-row">
                      <div><b>Encrypted vault on this phone (active)</b><code>{storageMode === 'indexeddb' ? 'App storage · AES-256 encrypted database' : 'App storage · local storage'}</code><small>{sales.length} bills, {products.length} products, {websiteOrders.length} cached website orders.</small></div>
                    </div>
                    <div className="pos-path-row">
                      <div><b>Invoice files</b><code>{`Documents/OlaiBooks/${folder}/Invoices`}</code><small>{savedPdfs} of {sales.length} bills saved. If Documents is blocked on your phone, files go to App Storage/OlaiBooks/{folder}/Invoices.</small></div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="pos-path-row">
                      <div><b>This browser (active)</b><code>Browser storage · encrypted IndexedDB</code><small>Saved inside this browser on this computer only. Clearing browser data or using another browser will not show these bills — keep backups.</small></div>
                    </div>
                    <div className="pos-path-row">
                      <div><b>Invoice files</b><code>Downloads folder (when you save or print to PDF)</code><small>Install the desktop app to save every invoice automatically to Documents\OlaiBooks\{folder}\Invoices.</small></div>
                    </div>
                  </>
                )}
              </div>

              <div className="pos-data-card pos-help-card">
                <div className="pos-data-heading"><div><h2>Backup location</h2><span>Last backup: {lastBackupLabel}</span></div><ArrowDownToLine size={20} /></div>
                {desktopPaths ? (
                  <>
                    <div className="pos-path-row">
                      <div><b>Automatic backups (ZIP · Excel · SQL)</b><code title={desktopPaths.backups}>{desktopPaths.backups}</code><small>Saved automatically after changes. The newest 30 full backups are kept.</small></div>
                      <button type="button" className="pos-secondary-action" onClick={() => void getDesktopBridge()?.openFolder('backups', shop.name)}><ExternalLink size={14} /> Open</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="pos-primary-action" onClick={() => void exportBackup({ silent: false })}><Download size={14} /> Back up now</button>
                    </div>
                    <p className="pos-help-note">Copy the Backups folder to a pen drive or Google Drive once a week, in case this laptop is lost.</p>
                  </>
                ) : isAndroidApp() ? (
                  <div className="space-y-2.5">
                    <div className="pos-path-row">
                      <div><b>Backups on this phone</b><code>{`Documents/OlaiBooks/${folder}/Backups`}</code><small>If Documents is blocked: App Storage/OlaiBooks/{folder}/Backups. Share a backup to WhatsApp or Drive to keep a copy off the phone.</small></div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="pos-primary-action"
                        onClick={() => void exportBackup({ silent: false })}
                      >
                        <Download size={14} /> Back up to phone now
                      </button>
                      {sales.some(s => !s.filePath) && (
                        <button
                          type="button"
                          className="pos-secondary-action"
                          onClick={async () => {
                            const missing = sales.filter(s => !s.filePath).slice(0, 100);
                            notify('sync', `Saving ${missing.length} bill${missing.length === 1 ? '' : 's'} to phone…`, 'You can keep billing meanwhile.');
                            for (const s of missing) await saveInvoiceToLaptop(s);
                            await refreshMobileFiles();
                            notify('success', 'Offline invoices saved on phone', `Saved ${missing.length} bill file${missing.length === 1 ? '' : 's'}.`);
                          }}
                        >
                          <FileText size={14} /> Save missing invoices
                        </button>
                      )}
                      <button
                        type="button"
                        className="pos-secondary-action"
                        onClick={() => void refreshMobileFiles()}
                      >
                        <RefreshCw size={14} /> Refresh files
                      </button>
                    </div>
                    {mobileSavedFiles.length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <b className="block text-xs text-slate-800">Saved files on this phone ({mobileSavedFiles.length})</b>
                        <div className="divide-y divide-slate-200/70">
                          {mobileSavedFiles.map(file => (
                            <div key={file.path} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                              <div className="min-w-0">
                                <b className="block truncate text-slate-900">{file.name}</b>
                                <small className="block truncate text-[11px] text-slate-500">{file.path}</small>
                              </div>
                              <button
                                type="button"
                                onClick={() => void shareMobileDocumentOrText({ title: file.name, text: `OlaiBooks offline file: ${file.path}` })}
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700"
                              >
                                Share
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="pos-path-row">
                      <div><b>Your browser’s Downloads folder</b><code>{'Downloads\\olaibooks-backup-YYYY-MM-DD-HH-MM.zip'}</code><small>Each “Back up now” downloads one ZIP (all records + Excel + SQL). Your browser decides the folder — usually Downloads.</small></div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="pos-primary-action" onClick={() => void exportBackup({ silent: false })}><Download size={14} /> Back up now</button>
                    </div>
                    <div className="pos-path-row">
                      <div><b>With the desktop app (automatic)</b><code>{`Documents\\OlaiBooks\\${folder}\\Backups`}</code><small>Windows: This PC › Documents › OlaiBooks › {folder} › Backups · Mac: ~/Documents/OlaiBooks/{folder}/Backups</small></div>
                    </div>
                  </>
                )}
              </div>
                </>);
              })()}
              </>)}

              {helpTab === 'backup' && (<>
              {/* Backup awareness */}
              <div className={`pos-data-card pos-help-card ${backupOverdue ? 'pos-help-warn' : ''}`}>
                <div className="pos-data-heading"><div><h2>Backups</h2><span>Your safety net if this laptop is lost or reset</span></div><ArrowDownToLine size={20} /></div>
                <div className={`pos-backup-status ${backupOverdue ? 'warn' : 'ok'}`}>
                  {backupOverdue ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}
                  <div>
                    <b>{lastBackupAt ? `Last backup ${backupAgeDays === 0 ? 'today' : `${backupAgeDays} day${backupAgeDays === 1 ? '' : 's'} ago`}` : 'No backup yet'}</b>
                    <span>{billsSinceBackup ? `${billsSinceBackup} bill${billsSinceBackup === 1 ? '' : 's'} not in a backup yet.` : 'All bills are in your latest backup.'}</span>
                  </div>
                </div>
                <ul className="pos-help-list">
                  <li>Keep one copy <b>off this laptop</b> — a pen drive or Google Drive — every week.</li>
                  <li>{cloudActive ? `Local + Cloud active (${syncMode === 'auto' ? 'Automatic sync' : 'Manual sync — click Sync now when ready'}).` : 'Local device only — zero sales data sent to the cloud.'}</li>
                  <li>To move to a new laptop: install the app, sign in online, then <b>Restore backup</b> in Store &amp; Tax Setup.</li>
                </ul>
                <button type="button" className="pos-primary-action mt-3" onClick={() => void exportBackup()}><ArrowDownToLine size={14} /> Back up now</button>
              </div>

              {/* Cloud architecture policy: Main cloud = login & subscription only; Setting Cloud = all sales, invoices & reports */}
              <div className="pos-data-card pos-help-card">
                <div className="pos-data-heading"><div><h2>Cloud data separation</h2><span>Main cloud = login &amp; subscription only · Sales &amp; reports = Setting Cloud only</span></div><ShieldCheck size={20} /></div>
                <div className="pos-backup-status ok">
                  <CheckCircle2 size={18} />
                  <div>
                    <b>{cloudActive ? `Setting Cloud active (${syncMode === 'auto' ? 'Automatic' : 'Manual'}) · ${cloudDb?.host} / ${cloudDb?.database}` : 'Local-only storage · zero sales uploaded to cloud'}</b>
                    <span>
                      Main OlaiBooks server stores only your client tenant ID, email, password &amp; subscription (plus a temporary relay while online orders wait for delivery). All sales, invoices, website orders, reports, products, purchases &amp; stock stay on this device and sync only to your Setting Cloud Postgres below.
                    </span>
                  </div>
                </div>
                <ul className="pos-help-list">
                  <li><b>Main Cloud:</b> Account login (tenant ID, email, password) and subscription status only.</li>
                  <li><b>Setting Cloud (Your own Postgres):</b> Compressed storage for all sales, website orders, bills/invoices, reports, purchases, stock, products, reminders, and settings.</li>
                </ul>
              </div>

              {/* Optional: the shop's own Postgres database (Neon or any Postgres) */}
              {renderOwnCloudDbCard()}

              {/* Danger zone: wipe all shop bills before re-importing a cleaned history */}
              <div className="pos-data-card pos-help-card pos-help-warn">
                <div className="pos-data-heading"><div><h2>Delete all sales</h2><span>Start fresh before importing a cleaned sales file</span></div><Trash2 size={20} /></div>
                <ul className="pos-help-list">
                  <li>Deletes <b>all {liveSalesCount.toLocaleString('en-IN')} shop bills</b> on this device{cloudActive ? ', and from your Setting Cloud on the next sync' : ''}. Counter bills made after your file was exported are deleted too.</li>
                  <li>A full backup is saved first. If the backup fails, nothing is deleted.</li>
                  <li>Products, purchases, stock, website orders and settings are kept.</li>
                </ul>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    className="h-10 w-full max-w-[220px] rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-rose-400"
                    value={wipeSalesConfirm}
                    onChange={e => setWipeSalesConfirm(e.target.value)}
                    placeholder="Type DELETE to confirm"
                    aria-label="Type DELETE to confirm deleting all sales"
                  />
                  <button
                    type="button"
                    className="pos-secondary-action"
                    style={{ color: '#be123c', borderColor: '#fecdd3' }}
                    disabled={wipeSalesConfirm.trim().toUpperCase() !== 'DELETE' || wipingSales || !sales.length}
                    onClick={() => void deleteAllSales()}
                  >
                    <Trash2 size={14} /> {wipingSales ? 'Saving backup…' : 'Back up & delete all sales'}
                  </button>
                </div>
              </div>
              </>)}

              {helpTab === 'account' && (<>
              {/* Helpline */}
              <div className="pos-data-card pos-help-card">
                <div className="pos-data-heading"><div><h2>Need help?</h2><span>Real people, {SUPPORT.hours}</span></div><CircleHelp size={20} /></div>
                <div className="pos-helpline">
                  <a href={SUPPORT.phoneHref}><Smartphone size={16} /><span><b>Call us</b>{SUPPORT.phone}</span></a>
                  <a href={SUPPORT.whatsapp} target="_blank" rel="noreferrer"><Share2 size={16} /><span><b>WhatsApp</b>Fastest reply, send screenshots</span></a>
                  <a href={`mailto:${SUPPORT.email}`}><FileText size={16} /><span><b>Email</b>{SUPPORT.email}</span></a>
                </div>
                <p className="pos-help-note">When you contact us, share your business name. Never share your password or PIN.</p>
              </div>
              </>)}
            </div>
          </section>
        )}

        {tab === 'integrations' && (
          <IntegrationsPanel
            online={online}
            shopName={shop.name}
            websiteOrderCount={websiteOrders.length}
            websiteOrdersSavedAt={websiteOrdersSavedAt}
            onRefreshOrders={refreshWebsiteOrders}
            onNotify={notify}
          />
        )}

        {/* TAB 4: Store & Tax Settings */}
        {tab === 'settings' && (
          <section className="pos-section">
            <div className="pos-page-heading">
              <div>
                <div className="pos-eyebrow">
                  <Settings2 size={14} /> MULTI-TENANT CONFIGURATION
                </div>
                <h1>Store & Tax Settings<span>.</span></h1>
                <p>Customize your legal business profile, receipt header, and default GST rates.</p>
              </div>
            </div>

            <PageTabs
              ariaLabel="Settings sections"
              value={settingsTab}
              onChange={setSettingsTab}
              tabs={[
                { id: 'business', label: 'Business profile', icon: Building2 },
                { id: 'invoice', label: 'Invoice & printing', icon: Printer },
                { id: 'tax', label: 'Tax & Excel', icon: Calculator },
                { id: 'theme', label: 'App theme', icon: Palette },
                { id: 'permissions', label: 'Permissions', icon: MonitorSmartphone },
                { id: 'security', label: 'Security & PIN', icon: ShieldCheck },
                { id: 'audit', label: 'Audit trail', icon: FileSpreadsheet },
              ]}
            />

            {settingsTab !== 'audit' && (
            <div className={`pos-settings-layout ${settingsTab === 'invoice' ? '' : settingsTab === 'business' ? 'with-preview' : 'single'}`}>
              {/* Store Details Card */}
              {(settingsTab === 'business' || settingsTab === 'invoice') && (
              <div className="pos-data-card pos-settings-card">
                <div className="pos-data-heading">
                  <div>
                    <h2>{settingsTab === 'invoice' ? 'Invoice & payment details' : 'Business Profile'}</h2>
                    <span>{settingsTab === 'invoice' ? 'UPI, bank, signature and terms printed on your invoices' : 'Your customers see this on every receipt, GST invoice and KOT'}</span>
                  </div>
                  {settingsTab === 'invoice' ? <Receipt size={21} /> : <Building2 size={21} />}
                </div>
                {settingsTab === 'business' && (<>
                <div className="pos-logo-row">
                  <div className="pos-logo-preview">
                    {shop.logo ? <img src={shop.logo} alt={`${shop.name} logo`} /> : <LogoUploadIllustration className="w-14 h-14" />}
                  </div>
                  <div className="pos-logo-copy">
                    <b>Company logo</b>
                    <span>Shows in the app, on A4 invoices and (in black &amp; white) on thermal bills. PNG or JPG with a clear background works best.</span>
                    <div className="pos-logo-actions">
                      <label className="pos-secondary-action pos-import-button cursor-pointer">
                        <Upload size={14} /> {shop.logo ? 'Change logo' : 'Upload logo'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={async e => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const logo = await resizeLogo(file);
                              setShop(prev => ({ ...prev, logo }));
                              recordAudit('logo.updated', `Logo uploaded (${file.name})`);
                              notify('success', 'Logo looks great', 'It’s saved on this device and will appear on all your bills — even offline.');
                            } catch (error) {
                              notify('error', 'Logo not added', error instanceof Error ? error.message : 'Try a different image.');
                            }
                          }}
                        />
                      </label>
                      {shop.logo && (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 flex-none"
                          onClick={() => { setShop(prev => ({ ...prev, logo: undefined })); recordAudit('logo.updated', 'Logo removed'); notify('info', 'Logo removed', 'Bills will show your store initial instead.'); }}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <label>
                  Legal Business / Store Name
                  <input
                    value={shop.name}
                    onChange={e => setShop({ ...shop, name: e.target.value })}
                  />
                </label>
                <label>
                  Business type &amp; offline template
                  <input list="billdesk-industry-types" value={shop.businessType} onChange={e => setShop({ ...shop, businessType: e.target.value })} placeholder="Type your business type" />
                  <datalist id="billdesk-industry-types">
                    <option value="Bakery & Confectionery" />
                    <option value="Boutique & Apparel" />
                    <option value="Salon & Spa" />
                    <option value="Restaurant" />
                    <option value="Café & Restaurant" />
                    <option value="Retail & E-Commerce" />
                    <option value="Supermarket & Grocery" />
                    <option value="Electronics & Tech Store" />
                    <option value="Professional Services" />
                    <option value="Healthcare & Pharmacy" />
                  </datalist>
                  <span className="pos-label-muted">
                    {industry.hasAdminOverride
                      ? `Managed by OlaiBooks Admin · Active preset: ${industry.title}.`
                      : `This workspace’s template is saved offline. Current template: ${industry.title}.`}
                  </span>
                </label>
                <label>
                  Phone Number
                  <input
                    value={shop.phone}
                    onChange={e => setShop({ ...shop, phone: e.target.value })}
                  />
                </label>
                <label>
                  Store Address
                  <input
                    value={shop.address}
                    onChange={e => setShop({ ...shop, address: e.target.value })}
                  />
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label>
                    City
                    <input
                      value={shop.city || ''}
                      onChange={e => setShop({ ...shop, city: e.target.value })}
                      placeholder="e.g. Coimbatore"
                    />
                  </label>
                  <label>
                    PIN / Postal Code
                    <input
                      value={shop.postalCode || ''}
                      onChange={e => setShop({ ...shop, postalCode: e.target.value.replace(/[^a-zA-Z0-9 -]/g, '').slice(0, 12) })}
                      placeholder="e.g. 641018"
                    />
                  </label>
                </div>
                <label>
                  <span>GSTIN <span className="pos-label-muted">(15 chars · auto-detects state)</span></span>
                  <input
                    value={shop.gstin}
                    onChange={e => {
                      const nextGstin = e.target.value.toUpperCase();
                      const detected = detectGstState(nextGstin);
                      setShop({
                        ...shop,
                        gstin: nextGstin,
                        ...(detected ? { state: detected.name } : {}),
                      } as typeof shop);
                    }}
                    placeholder="29ABCDE1234F1Z5"
                    maxLength={15}
                  />
                </label>
                <label>
                  <span>Business State <span className="pos-label-muted">(CGST+SGST vs IGST)</span></span>
                  <select
                    value={(shop as { state?: string }).state || resolvedShopState?.name || ''}
                    onChange={e => setShop({ ...shop, state: e.target.value } as typeof shop)}
                  >
                    <option value="">Auto-detect from GSTIN / Address</option>
                    {INDIAN_GST_STATES.map(st => (
                      <option key={st.code} value={st.name}>{st.name} ({st.code})</option>
                    ))}
                  </select>
                </label>
                {shop.gstin && !GSTIN_PATTERN.test(shop.gstin) && (
                  <small className="pos-hint-error">This GSTIN doesn’t look complete yet. It should be 15 characters, e.g. 33ABCDE1234F1Z5.</small>
                )}
                <label>
                  <span>GST registration <span className="pos-label-muted">(decides the invoice title)</span></span>
                  <select
                    value={shop.gstRegistration || (shop.gstin ? 'regular' : 'unregistered')}
                    onChange={e => setShop({ ...shop, gstRegistration: e.target.value as GstRegistrationType })}
                  >
                    <option value="regular">Regular taxpayer · prints “TAX INVOICE”</option>
                    <option value="composition">Composition scheme · prints “BILL OF SUPPLY”</option>
                    <option value="unregistered">Not registered · prints “CASH MEMO”</option>
                  </select>
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label>
                    Email
                    <input type="email" value={shop.email || ''} onChange={e => setShop({ ...shop, email: e.target.value })} placeholder="billing@yourstore.in" />
                  </label>
                  <label>
                    FSSAI licence <span className="pos-label-muted">(food business)</span>
                    <input value={shop.fssai || ''} onChange={e => setShop({ ...shop, fssai: e.target.value.replace(/\D/g, '').slice(0, 14) })} placeholder="14-digit number" inputMode="numeric" />
                  </label>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-slate-500">Syncs your legal name, email, phone, address, city, state and PIN code to the server for website orders &amp; tax invoices.</span>
                  <button
                    type="button"
                    className="pos-primary-action"
                    disabled={savingProfileCloud}
                    onClick={() => void syncBusinessProfileToCloud(true)}
                  >
                    {savingProfileCloud ? 'Syncing…' : 'Save & sync business profile'}
                  </button>
                </div>

                </>)}
                {settingsTab === 'invoice' && (<>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_auto]">
                  <label>
                    UPI ID <span className="pos-label-muted">(printed so customers can pay)</span>
                    <input value={shop.upiId || ''} onChange={e => setShop({ ...shop, upiId: e.target.value.trim() })} placeholder="yourstore@okaxis" />
                  </label>
                  <label>
                    Invoice primary colour
                    <input type="color" className="pos-color-input" value={shop.brandColor || '#0066ff'} onChange={e => setShop({ ...shop, brandColor: e.target.value })} />
                  </label>
                  <label>
                    Invoice secondary colour
                    <input type="color" className="pos-color-input" value={shop.secondaryColor || '#64748b'} onChange={e => setShop({ ...shop, secondaryColor: e.target.value })} />
                  </label>
                </div>
                <label>
                  Bank details <span className="pos-label-muted">(A4 invoices)</span>
                  <textarea rows={2} value={shop.bankDetails || ''} onChange={e => setShop({ ...shop, bankDetails: e.target.value })} placeholder={'Bank: State Bank of India · A/c 1234567890\nIFSC: SBIN0001234 · Branch: Anna Nagar'} />
                </label>
                <label>
                  Terms &amp; conditions
                  <textarea rows={2} value={shop.terms || ''} onChange={e => setShop({ ...shop, terms: e.target.value })} placeholder={'1. Goods once sold will not be taken back.\n2. Subject to local jurisdiction.'} />
                </label>
                <div className="pos-logo-row">
                  <div className="pos-logo-preview pos-signature-preview">
                    {shop.signatureImage ? <img src={shop.signatureImage} alt="Authorised signature" /> : <PenLine size={26} className="text-slate-400" />}
                  </div>
                  <div className="pos-logo-copy">
                    <b>Authorised signature</b>
                    <span>Printed above “Authorised Signatory” on A4 GST invoices. Sign on white paper, take a photo and upload it — PNG with a clear background looks best.</span>
                    <div className="pos-logo-actions">
                      <label className="pos-secondary-action pos-import-button cursor-pointer">
                        <Upload size={14} /> {shop.signatureImage ? 'Change signature' : 'Upload signature'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={async e => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const signatureImage = await resizeSignature(file);
                              setShop(prev => ({ ...prev, signatureImage }));
                              recordAudit('settings.updated', `Authorised signature uploaded (${file.name})`);
                              notify('success', 'Signature saved', 'It will print on every A4 invoice.');
                            } catch (error) {
                              notify('error', 'Signature not added', error instanceof Error ? error.message : 'Try a different image.');
                            }
                          }}
                        />
                      </label>
                      {shop.signatureImage && (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 flex-none"
                          onClick={() => { setShop(prev => ({ ...prev, signatureImage: undefined })); recordAudit('settings.updated', 'Authorised signature removed'); notify('info', 'Signature removed', 'Invoices will show a blank signing space.'); }}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <label>
                  Thank-you line on bills
                  <input value={shop.footerNote || ''} onChange={e => setShop({ ...shop, footerNote: e.target.value })} placeholder="Thank you! Please visit again." maxLength={90} />
                </label>
                </>)}
              </div>
              )}

              {/* Right Column: Tax & Backup + Machine Printing stacked evenly */}
              <div className="flex flex-col gap-4 min-w-0">
                {settingsTab === 'business' && (
                  <div className="pos-data-card pos-settings-card pos-live-preview">
                    <div className="pos-data-heading">
                      <div>
                        <h2>Live invoice preview</h2>
                        <span>Updates as you type · sample customer and items</span>
                      </div>
                      <Eye size={20} />
                    </div>
                    <iframe
                      title="Live invoice preview"
                      sandbox=""
                      srcDoc={buildInvoiceHtml(buildSampleSale(taxEnabled ? taxRate : 0, false), shop, { template: invoiceTemplate === 'thermal' ? 'classic-gst' : invoiceTemplate, paperWidth, autoPrint: false })}
                    />
                    <button type="button" className="pos-secondary-action" onClick={() => setSettingsTab('invoice')}>
                      <Printer size={14} /> Bill numbering, April 1 reset &amp; printing
                    </button>
                  </div>
                )}
                {settingsTab === 'theme' && (<>
                {/* App theme: two contrasting colours */}
                <div className="pos-data-card pos-settings-card">
                  <div className="pos-data-heading">
                    <div>
                      <h2>App Theme</h2>
                      <span>Pick two contrasting colours to style the whole app</span>
                    </div>
                    <Palette size={21} />
                  </div>
                  <div className="pos-theme-presets" role="radiogroup" aria-label="Theme presets">
                    {APP_THEME_PRESETS.map(preset => {
                      const selected = (shop.appAccentColor || BRAND_ACCENT).toLowerCase() === preset.accent && (shop.appSidebarColor || BRAND_SIDEBAR).toLowerCase() === preset.sidebar;
                      return (
                        <button
                          key={preset.name}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`pos-theme-swatch ${selected ? 'is-selected' : ''}`}
                          onClick={() => setShop({ ...shop, appAccentColor: preset.accent, appSidebarColor: preset.sidebar })}
                        >
                          <span className="pos-theme-swatch-preview" style={{ background: preset.sidebar }}>
                            <i style={{ background: preset.accent }} />
                          </span>
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label>
                      Main colour <span className="pos-label-muted">(buttons, tabs)</span>
                      <input type="color" className="pos-color-input" value={shop.appAccentColor || BRAND_ACCENT} onChange={e => setShop({ ...shop, appAccentColor: e.target.value })} />
                    </label>
                    <label>
                      Contrast colour <span className="pos-label-muted">(sidebar)</span>
                      <input type="color" className="pos-color-input" value={shop.appSidebarColor || BRAND_SIDEBAR} onChange={e => setShop({ ...shop, appSidebarColor: e.target.value })} />
                    </label>
                  </div>
                  <div>
                    <span className="mb-1.5 block text-xs font-bold text-slate-700">Scrollbar</span>
                    <div className="pos-scroll-options" role="radiogroup" aria-label="Scrollbar style">
                      {([
                        { id: 'theme', label: 'Theme colour', hint: 'Matches the main colour' },
                        { id: 'grey', label: 'Grey', hint: 'Quiet, neutral' },
                        { id: 'hidden', label: 'Hidden', hint: 'Scroll with mouse / touch' },
                      ] as const).map(opt => {
                        const on = (shop.appScrollbar || 'theme') === opt.id;
                        return (
                          <button key={opt.id} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => setShop({ ...shop, appScrollbar: opt.id })}>
                            <i className={`pos-scroll-swatch ${opt.id}`} />
                            <b>{opt.label}</b>
                            <small>{opt.hint}</small>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <button type="button" className="pos-secondary-action" onClick={() => setShop({ ...shop, appAccentColor: undefined, appSidebarColor: undefined, appScrollbar: undefined })}>
                    Reset to OlaiBooks blue
                  </button>
                </div>
                </>)}

                {settingsTab === 'tax' && (<>
                {/* Tax & Backup Card */}
                <div className="pos-data-card pos-settings-card">
                  <div className="pos-data-heading">
                    <div>
                      <h2>Tax Rates & Excel Sync</h2>
                      <span>GST rates applied during billing calculation</span>
                    </div>
                    <BadgeIndianRupee size={21} />
                  </div>
                  <div className="pos-setting-toggle">
                    <span>
                      <b>Enable GST Calculation</b>
                      <small>Calculate CGST + SGST (or IGST) automatically on sales.</small>
                    </span>
                    <button
                      className={`pos-switch ${taxEnabled ? 'on' : ''}`}
                      onClick={() => setTaxEnabled(!taxEnabled)}
                      aria-label="Toggle GST"
                    >
                      <i />
                    </button>
                  </div>
                  <div className="pos-setting-toggle">
                    <span>
                      <b>Prices include GST</b>
                      <small>{shop.taxInclusive ? 'On: item price already has GST in it (₹105 item = ₹100 + ₹5 GST at 5%).' : 'Off: GST is added on top of the item price (₹100 item + ₹5 GST = ₹105).'}</small>
                    </span>
                    <button
                      className={`pos-switch ${shop.taxInclusive ? 'on' : ''}`}
                      onClick={() => setShop({ ...shop, taxInclusive: !shop.taxInclusive })}
                      aria-label="Toggle prices include GST"
                    >
                      <i />
                    </button>
                  </div>
                  <div className="pos-setting-toggle">
                    <span>
                      <b>Show “Inclusive of GST” only on bill</b>
                      <small>{shop.hideGstBreakup ? 'On: Bill hides CGST/SGST breakup and shows “(Inclusive of GST)” under the total amount.' : 'Off: Bill showcases the full CGST/SGST (or IGST) breakup and GST summary.'}</small>
                    </span>
                    <button
                      className={`pos-switch ${shop.hideGstBreakup ? 'on' : ''}`}
                      onClick={() => setShop({ ...shop, hideGstBreakup: !shop.hideGstBreakup })}
                      aria-label="Toggle Inclusive of GST bill display"
                    >
                      <i />
                    </button>
                  </div>
                  {!shop.hideGstBreakup && (
                    <label>
                      Default GST Rate (%)
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={taxRate}
                        onChange={e => setTaxRate(Math.max(0, Math.min(100, Number(e.target.value))))}
                      />
                    </label>
                  )}

                  <div className="pos-backup-block">
                    <FileSpreadsheet size={21} />
                    <div>
                      <b>Connect Spreadsheets</b>
                      <span>Export sales and products directly to Excel or Google Sheets.</span>
                    </div>
                    <button onClick={downloadSampleTemplate}>
                      <Download size={14} /> Sample CSV
                    </button>
                  </div>

                  <button className="pos-secondary-action pos-sheet-export" onClick={exportSales}>
                    <FileSpreadsheet size={16} /> Export All Sales to Excel CSV
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button type="button" className="pos-secondary-action w-full justify-center" onClick={() => void exportBackup()}>
                      <ArrowDownToLine size={15} /> Device Backup
                    </button>
                    <label className="pos-secondary-action pos-import-button w-full justify-center cursor-pointer">
                      <ArrowUpFromLine size={15} /> Restore Backup
                      <input type="file" accept="application/zip,.zip,application/json,.json" onChange={e => importBackup(e.target.files?.[0])} />
                    </label>
                  </div>
                </div>
                {renderOwnCloudDbCard()}
                </>)}

                {settingsTab === 'invoice' && (<>
                {/* Bill numbering (financial year) & old bills from another software */}
                {(() => {
                  const series = shop.billSeries || DEFAULT_BILL_SERIES;
                  const resetOnApril1 = series.resetOnApril1 !== false;
                  const fyNow = financialYearStart(new Date());
                  const nextNow = nextBillNumber(series, sales, new Date());
                  const aprilNext = nextBillNumber(series, resetOnApril1 ? [] : [...sales, { number: nextNow, date: new Date().toISOString() }], new Date(fyNow + 1, 3, 1));
                  return (
                    <div className="pos-data-card pos-settings-card">
                      <div className="pos-data-heading">
                        <div>
                          <h2>Bill numbering &amp; April 1 reset</h2>
                          <span>
                            {resetOnApril1
                              ? `Financial year ${financialYearLabel(fyNow)} · restarts at 1 every 1 April`
                              : `Continuous numbering · keeps continuing across years`}
                          </span>
                        </div>
                        <Receipt size={21} />
                      </div>
                      <div className="pos-backup-status ok">
                        <CheckCircle2 size={18} />
                        <div>
                          <b>Next bill: {nextNow}</b>
                          <span>
                            Format {series.format.replace('{N}', 'number')} ·{' '}
                            {resetOnApril1
                              ? `1 April ${fyNow + 1} restarts at ${aprilNext}`
                              : `1 April ${fyNow + 1} continues at ${aprilNext}`}
                            {nextNow.length > 16 ? ' · longer than 16 characters (GST limit) — shorten the format' : ''}
                          </span>
                        </div>
                      </div>
                      <div className="pos-setting-toggle">
                        <span>
                          <b>Reset bill no. to 1 every 1 April</b>
                          <small>
                            {resetOnApril1
                              ? 'On: Bills continue within the financial year and automatically restart at 1 every 1 April (GST Rule 46).'
                              : 'Off: Bill number keeps continuing sequentially every year without resetting on 1 April.'}
                          </small>
                        </span>
                        <button
                          type="button"
                          className={`pos-switch ${resetOnApril1 ? 'on' : ''}`}
                          onClick={() => {
                            const nextReset = !resetOnApril1;
                            const updated: BillSeries = { ...(shop.billSeries || DEFAULT_BILL_SERIES), resetOnApril1: nextReset };
                            setShop(prev => ({ ...prev, billSeries: updated }));
                            recordAudit('settings.updated', `April 1 bill reset turned ${nextReset ? 'on' : 'off'}`);
                            notify('success', nextReset ? 'April 1 reset enabled' : 'Continuous numbering enabled', nextReset ? 'Bill number will restart at 1 every 1 April.' : 'Bill number will continue without resetting on 1 April.');
                          }}
                          aria-label="Toggle April 1 bill number reset"
                        >
                          <i />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label>
                          Bill number format <span className="pos-label-muted">({'{FY}'} = year, {'{N}'} = number)</span>
                          <input
                            value={billFormatInput}
                            onChange={e => setBillFormatInput(e.target.value)}
                            placeholder="INV/{FY}/{N}"
                          />
                        </label>
                        <label>
                          Continue from bill no. <span className="pos-label-muted">(optional start/floor)</span>
                          <input
                            type="number"
                            min={1}
                            value={billStartNextInput}
                            onChange={e => setBillStartNextInput(e.target.value)}
                            placeholder="e.g. 1 or 1533"
                          />
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className="pos-secondary-action" onClick={applyCustomBillSeries}>
                          <Check size={14} /> Save bill format &amp; start no.
                        </button>
                      </div>
                      <label>
                        Or paste last bill from your old software
                        <input
                          value={oldLastBill}
                          onChange={e => setOldLastBill(e.target.value)}
                          placeholder="Last bill number, e.g. BP/26-27/1532"
                        />
                      </label>
                      {oldBillPreview && ('error' in oldBillPreview
                        ? <p className="pos-help-note text-rose-700">{oldBillPreview.error}</p>
                        : <p className="pos-help-note">Next bill will be <b>{oldBillPreview.next}</b>{resetOnApril1 ? '; the number goes back to 1 on 1 April.' : '; numbering continues across 1 April.'}</p>)}
                      <div className="flex flex-wrap gap-2">
                        <button type="button" className="pos-primary-action" disabled={!oldBillPreview || 'error' in oldBillPreview} onClick={applyOldLastBill}>
                          <Check size={14} /> Use this numbering
                        </button>
                        <label className={`pos-secondary-action pos-import-button cursor-pointer ${importingOldBills ? 'opacity-60' : ''}`}>
                          <ArrowUpFromLine size={14} /> {importingOldBills ? 'Importing…' : 'Import old bills (Excel / CSV / JSON)'}
                          <input type="file" accept=".xlsx,.csv,.tsv,.txt,.json" disabled={importingOldBills} onChange={e => { void importOldBills(e.target.files?.[0]); e.target.value = ''; }} />
                        </label>
                      </div>
                      <p className="pos-help-note">Export bills from BillPOS (or any software) with Bill No, Date, Customer, Item, Qty, Rate and Total columns. Bills already here are skipped. Old bills show in Orders and reports but are not re-sent to the cloud as new sales.</p>
                    </div>
                  );
                })()}

                {/* Machine Printing & Invoice Templates Card */}
                <div className="pos-data-card pos-settings-card">
                  <div className="pos-data-heading">
                    <div>
                      <h2>Machine Printing &amp; Invoice Templates</h2>
                      <span>Configure thermal machine width, extra GST invoice template, and auto-print</span>
                    </div>
                    <Printer size={21} />
                  </div>
                  <label>
                    Default Bill / Invoice Template
                    <select
                      value={invoiceTemplate}
                      onChange={e => setInvoiceTemplate(e.target.value as InvoiceTemplateId)}
                    >
                      <option value="thermal">Thermal POS Receipt (80mm / 58mm Machine)</option>
                      <option value="classic-gst">Classic GST Tax Invoice (A4 Bordered)</option>
                      <option value="modern-gst">Modern Branded GST Invoice (Extra A4 Template)</option>
                    </select>
                  </label>
                  <label>
                    Thermal Machine Paper Width
                    <select
                      value={paperWidth}
                      onChange={e => setPaperWidth(e.target.value as ThermalPaperWidth)}
                    >
                      <option value="80mm">80mm Standard POS Thermal Roll</option>
                      <option value="58mm">58mm Compact / Handheld Machine Roll</option>
                    </select>
                  </label>
                  <label>
                    After Completing Sale (Auto-Print)
                    <select
                      value={autoPrintOnComplete}
                      onChange={e => setAutoPrintOnComplete(e.target.value as 'none' | 'bill' | 'kot-and-bill')}
                    >
                      <option value="none">Show Print &amp; KOT Popup (Recommended)</option>
                      <option value="bill">Auto-Print Customer Bill Immediately</option>
                      <option value="kot-and-bill">Auto-Print KOT + Customer Bill Together</option>
                    </select>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="pos-secondary-action" onClick={() => setShowTemplatePreview(v => !v)}>
                      <FileText size={14} /> {showTemplatePreview ? 'Hide preview' : 'Preview this template'}
                    </button>
                    <button
                      type="button"
                      className="pos-secondary-action"
                      onClick={() => {
                        try {
                          printInvoiceDocument(buildSampleSale(taxEnabled ? taxRate : 0, false), shop, { template: invoiceTemplate, paperWidth });
                        } catch (error) {
                          notify('error', 'Print window blocked', error instanceof Error ? error.message : 'Allow pop-ups and try again.');
                        }
                      }}
                    >
                      <Printer size={14} /> Test print
                    </button>
                    <button
                      type="button"
                      className="pos-secondary-action"
                      onClick={() => {
                        try {
                          printKitchenOrderTicket(buildSampleSale(taxRate), { paperWidth, shopName: shop.name });
                        } catch (error) {
                          notify('error', 'Print window blocked', error instanceof Error ? error.message : 'Allow pop-ups and try again.');
                        }
                      }}
                    >
                      <Receipt size={14} /> Test KOT
                    </button>
                  </div>
                  {showTemplatePreview && (
                    <div className={`pos-template-preview ${invoiceTemplate === 'thermal' ? 'thermal' : 'a4'}`}>
                      <iframe
                        title="Invoice template preview"
                        sandbox=""
                        srcDoc={buildInvoiceHtml(buildSampleSale(taxEnabled ? taxRate : 0, false), shop, { template: invoiceTemplate, paperWidth, autoPrint: false })}
                      />
                      <small>Sample bill with your logo, GSTIN and settings. Real bills use the customer’s details.</small>
                    </div>
                  )}
                </div>
                </>)}

                {settingsTab === 'permissions' && (
                  <div className="pos-data-card pos-settings-card">
                    <div className="pos-data-heading">
                      <div>
                        <h2>Device permissions</h2>
                        <span>What OlaiBooks may use on this device, and how to switch it back on if blocked</span>
                      </div>
                      <MonitorSmartphone size={21} />
                    </div>
                    <PermissionsCenter
                      onAllowed={(key) => {
                        if (key === 'storage') void requestPersistentStorage().then(setStoragePersistence);
                        recordAudit('settings.updated', `Device permission allowed: ${key}`);
                      }}
                    />
                  </div>
                )}

                {settingsTab === 'security' && (<>
                {/* Offline Security & Counter PIN Lock Card */}
                <div className="pos-data-card pos-settings-card">
                  <div className="pos-data-heading">
                    <div>
                      <h2>Offline Vault &amp; Counter PIN Lock</h2>
                      <span>Protect local bills, customer records &amp; counter terminal</span>
                    </div>
                    <ShieldCheck size={21} className="text-emerald-600" />
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 space-y-1">
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5"><Lock size={13} /> Local Vault Encryption</span>
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800">
                        {vaultEncrypted ? 'AES-GCM-256 + SHA-256' : 'Standard Storage'}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-800">
                      All offline bills, stock, and customer records for this workspace are encrypted at rest on this device.
                    </p>
                  </div>
                  <label>
                    <span>Counter Lock PIN <span className="pos-label-muted">(4–6 digits)</span></span>
                    <div className="flex gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={newPinInput}
                        onChange={e => setNewPinInput(e.target.value.replace(/\D/g, ''))}
                        placeholder={hasCounterPin ? 'Enter new 4–6 digit PIN' : 'Set 4–6 digit PIN'}
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (newPinInput.length < 4) {
                            setToast('Enter at least 4 digits for the Counter PIN.');
                            return;
                          }
                          await setOfflineCounterPin(activeTenantId, newPinInput);
                          setHasCounterPin(true);
                          setNewPinInput('');
                          setToast('✓ Counter PIN saved securely on this device.');
                          recordAudit('security.pin_set', 'Counter PIN lock set or changed');
                        }}
                        className="pos-primary-action"
                      >
                        <KeyRound size={14} /> {hasCounterPin ? 'Update PIN' : 'Enable PIN'}
                      </button>
                    </div>
                  </label>
                  {hasCounterPin && (
                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => { setPinInput(''); setPinError(''); setCounterLocked(true); }}
                        className="pos-secondary-action"
                      >
                        <Lock size={14} /> Lock Counter Now
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await setOfflineCounterPin(activeTenantId, null);
                          setHasCounterPin(false);
                          setToast('Counter PIN lock disabled for this workspace.');
                          recordAudit('security.pin_removed', 'Counter PIN lock turned off');
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remove PIN
                      </button>
                    </div>
                  )}
                </div>
                </>)}
              </div>
            </div>
            )}

            {/* Sync status + audit trail */}
            {settingsTab === 'audit' && (
            <div className="pos-data-card pos-audit-card">
              <div className="pos-data-heading">
                <div>
                  <h2>Sync status &amp; audit trail</h2>
                  <span>Every bill, sync, stock change and setting is recorded in a tamper-evident log, stored encrypted on this device</span>
                </div>
                <AuditShieldIllustration className="w-16 h-auto" />
              </div>

              <div className="pos-sync-states">
                <div className={`pos-sync-state ${online ? 'ok' : 'warn'}`}>
                  {online ? <Wifi size={18} /> : <WifiOff size={18} />}
                  <div><b>{online ? 'Online' : 'Offline'}</b><span>{online ? 'Connected to the internet' : 'Billing continues on this device'}</span></div>
                </div>
                <div className={`pos-sync-state ${pendingCount ? 'warn' : 'ok'}`}>
                  <CloudOff size={18} />
                  <div><b>{pendingCount} waiting</b><span>{pendingCount ? 'Saved on device, not yet in cloud' : 'Nothing waiting to sync'}</span></div>
                </div>
                <div className="pos-sync-state ok">
                  <Cloud size={18} />
                  <div><b>{sales.filter(s => s.sync === 'synced').length} synced</b><span>{lastSyncedAt ? `Last sync ${new Date(lastSyncedAt).toLocaleString('en-IN')}` : 'No sync yet on this device'}</span></div>
                </div>
                {(() => {
                  const chain = verifyAuditChain(auditLog);
                  return (
                    <div className={`pos-sync-state ${chain.ok ? 'ok' : 'bad'}`}>
                      <ShieldCheck size={18} />
                      <div><b>{chain.ok ? 'Log verified' : 'Log altered'}</b><span>{chain.ok ? `${chain.checked} entries, chain intact` : `Mismatch at entry ${(chain.brokenAt ?? 0) + 1}`}</span></div>
                    </div>
                  );
                })()}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-3">
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Audit filter">
                  {([['all', 'All'], ['sale', 'Bills'], ['sync', 'Sync & network'], ['stock', 'Stock & products'], ['settings', 'Settings & security']] as const).map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={auditFilter === id} onClick={() => setAuditFilter(id)} className={`pos-audit-filter ${auditFilter === id ? 'active' : ''}`}>{label}</button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button type="button" className="pos-secondary-action" onClick={requestSync}><RefreshCw size={14} /> Sync now</button>
                  <button
                    type="button"
                    className="pos-secondary-action"
                    onClick={() => {
                      const rows = [['Time', 'Action', 'Details', 'Reference', 'Amount (INR)', 'By', 'Hash'], ...auditLog.map(a => [new Date(a.at).toLocaleString('en-IN'), AUDIT_LABELS[a.action] || a.action, a.summary, a.ref || '', a.amount ?? '', a.actor, a.hash])];
                      download(`olaibooks-audit-${activeTenantId}-${new Date().toISOString().slice(0, 10)}.csv`, `﻿${rows.map(r => r.map(csvCell).join(',')).join('\n')}`, 'text/csv;charset=utf-8');
                      notify('success', 'Audit log exported', 'Open it in Excel or share it with your accountant.');
                    }}
                    disabled={!auditLog.length}
                  >
                    <Download size={14} /> Export
                  </button>
                </div>
              </div>

              <ol className="pos-audit-list">
                {(() => {
                  const prefixes: Record<typeof auditFilter, string[]> = {
                    all: [], sale: ['sale.'], sync: ['sync.', 'network.'], stock: ['stock.', 'product.', 'purchase.'], settings: ['settings.', 'logo.', 'backup.', 'security.'],
                  };
                  const list = auditLog
                    .filter(a => auditFilter === 'all' || prefixes[auditFilter].some(p => a.action.startsWith(p)))
                    .slice(-60)
                    .reverse();
                  if (!list.length) {
                    return <li className="pos-audit-empty">Nothing recorded here yet. Your next bill or change will show up instantly.</li>;
                  }
                  return list.map(a => (
                    <li key={a.id} className={`pos-audit-item sev-${auditSeverity(a.action)}`}>
                      <span className="pos-audit-dot" />
                      <div className="pos-audit-main">
                        <b>{AUDIT_LABELS[a.action] || a.action}</b>
                        <span>{a.summary}</span>
                      </div>
                      <div className="pos-audit-meta">
                        {typeof a.amount === 'number' && <b>{money(a.amount)}</b>}
                        <span>{new Date(a.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                        <code title="Chain hash">#{a.hash}</code>
                      </div>
                    </li>
                  ));
                })()}
              </ol>
            </div>
            )}
          </section>
        )}

        {/* Global Footer */}
        <footer className="pos-footer">
          <span>
            OlaiBooks POS · {shop.name}
          </span>
          <span>
            <span className={`pos-dot ${online ? '' : 'offline'}`} /> {online ? 'Online' : 'Offline'} · {storageMode === 'indexeddb' ? (vaultEncrypted ? 'Encrypted device vault' : 'Device database') : 'Browser storage'} · {cloudActive ? (pendingCount ? `${pendingCount} to sync (${syncMode === 'auto' ? 'Auto' : 'Manual'})` : `Setting Cloud (${syncMode === 'auto' ? 'Auto' : 'Manual'})`) : 'Local only'}
          </span>
        </footer>
      </section>

      {/* Checkout: ONE popup with drop-down steps — Customer → Delivery & design (pre-order) → Advance & payment */}
      {checkoutOpen && (hasBillableItems || isPreorder) && (() => {
        const phoneDigits = phone.replace(/\D/g, '');
        const phoneOk = phoneDigits.length >= 10;
        const splitOk = !(method === 'Split' && amountCollectedNow > 0 && (splitParts.length < 1 || Math.abs(splitRemaining(amountCollectedNow, splitParts)) >= 0.01));
        // Customer name + mobile are required on every bill.
        const nameOk = Boolean(customer.trim());
        const customerDone = nameOk && phoneOk && customerGstinValid;
        const deliveryDone = !isPreorder || Boolean(deliveryDate);
        const paymentDone = splitOk;
        const missing: string[] = [];
        if (!hasBillableItems) missing.push('an item or customisation charge');
        if (!nameOk) missing.push('customer name');
        if (!phoneOk) missing.push('10-digit phone');
        if (!customerGstinValid) missing.push('valid GSTIN');
        if (isPreorder && !deliveryDate) missing.push('delivery date');
        if (!splitOk) missing.push(`split total of ${money(amountCollectedNow)}`);
        const ready = missing.length === 0 && !savingSale;
        const confirm = () => { if (!ready) return; setCheckoutOpen(false); void finishSale(); };
        const steps: Array<{ id: 'customer' | 'delivery' | 'payment'; title: string; required: boolean; done: boolean; summary: string }> = [
          {
            id: 'customer',
            title: 'Customer',
            required: true,
            done: customerDone,
            summary: customerDone
              ? `${customer.trim()} · ${phone}`
              : [!nameOk && 'Name', !phoneOk && 'phone', !customerGstinValid && 'valid GSTIN'].filter(Boolean).join(' & ') + ' required',
          },
          ...(isPreorder ? [{
            id: 'delivery' as const,
            title: 'Delivery & design',
            required: true,
            done: deliveryDone,
            summary: deliveryDate
              ? `${new Date(deliveryDate).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}${customisationDescription ? ' · design noted' : ''}${customisationImage ? ' · photo' : ''}`
              : 'Delivery date required',
          }] : []),
          {
            id: 'payment',
            title: isPreorder ? 'Advance & payment' : 'Payment',
            required: true,
            done: paymentDone,
            summary: amountCollectedNow > 0 ? `${money(amountCollectedNow)} by ${method}` : 'Nothing collected now',
          },
        ];
        const goNext = (id: string) => {
          const index = steps.findIndex(step => step.id === id);
          const next = steps.slice(index + 1).find(step => !step.done) || steps[index + 1];
          setCheckoutStep(next ? next.id : 'payment');
        };
        return (
          <div
            className="fixed inset-0 z-[66] flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4"
            role="dialog" aria-modal="true" aria-label={isPreorder ? 'Book pre-order' : 'Complete bill'}
            onClick={() => setCheckoutOpen(false)}
            onKeyDown={e => { if (e.key === 'Escape') setCheckoutOpen(false); }}
          >
            <div className="pos-preorder-sheet pos-checkout-sheet" onClick={e => e.stopPropagation()}>
              <div className="pos-preorder-head">
                <div>
                  <h2>{isPreorder ? 'Book pre-order' : 'Complete bill'}</h2>
                  <span>{cart.reduce((n, item) => n + item.quantity, 0)} item{cart.reduce((n, item) => n + item.quantity, 0) === 1 ? '' : 's'} · {orderType} · {money(total)}</span>
                </div>
                <button type="button" className="pos-row-action" aria-label="Close" onClick={() => setCheckoutOpen(false)}><X size={16} /></button>
              </div>

              <div className="pos-checkout-body text-xs">
                {/* Steps (drop-down) */}
                <div className="pos-steps">
                  {steps.map((step, index) => {
                    const open = checkoutStep === step.id;
                    return (
                      <div key={step.id} className={`pos-step ${open ? 'open' : ''} ${step.done ? 'done' : step.required ? 'todo' : ''}`}>
                        <button type="button" className="pos-step-head" aria-expanded={open} onClick={() => setCheckoutStep(step.id)}>
                          <i>{step.done && !open ? <Check size={13} /> : index + 1}</i>
                          <span className="pos-step-title">
                            <b>{step.title}{step.required && <em> *</em>}</b>
                            {!open && <small>{step.summary}</small>}
                          </span>
                          <ChevronDown size={16} className={open ? 'rotate-180 transition' : 'transition'} />
                        </button>

                        {open && step.id === 'customer' && (
                          <div className="pos-step-body space-y-2.5">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <label className="pos-field-label">
                                <span>{industry.customerLabel} name <span className="text-rose-600">*</span></span>
                                <input
                                  autoFocus
                                  list="pos-checkout-customers"
                                  value={customer}
                                  onChange={e => {
                                    const val = e.target.value;
                                    setCustomer(val);
                                    const match = recentCustomers.find(c => c.name.toLowerCase() === val.trim().toLowerCase());
                                    if (match?.phone && !phone) setPhone(match.phone);
                                    if (match?.state && !customerState) setCustomerState(match.state);
                                  }}
                                  placeholder="Required"
                                  aria-invalid={!nameOk}
                                  className={!nameOk ? 'pos-input-required' : ''}
                                />
                                {!nameOk && <small className="pos-field-error">Enter the customer name.</small>}
                                <datalist id="pos-checkout-customers">
                                  {recentCustomers.map(c => <option key={c.name} value={c.name}>{c.phone ? `${c.name} (${c.phone})` : c.name}</option>)}
                                </datalist>
                              </label>
                              <label className="pos-field-label">
                                <span>Phone <span className="text-rose-600">*</span></span>
                                <input
                                  inputMode="tel"
                                  maxLength={15}
                                  value={phone}
                                  onChange={e => setPhone(e.target.value.replace(/[^\d+ ]/g, ''))}
                                  placeholder="10-digit mobile (required)"
                                  aria-invalid={!phoneOk}
                                  className={!phoneOk ? 'pos-input-required' : ''}
                                />
                                {!phoneOk && <small className="pos-field-error">{phoneDigits.length ? 'Enter a 10-digit mobile number.' : 'Enter the mobile number.'}</small>}
                              </label>
                            </div>
                            <label className="pos-field-label">
                              <span>Customer GSTIN <span className="font-normal text-slate-500">(only for business customers)</span></span>
                              <input value={customerGstin} onChange={e => setCustomerGstin(e.target.value.toUpperCase())} maxLength={15} placeholder="33ABCDE1234F1Z5" aria-invalid={!customerGstinValid} className={!customerGstinValid ? 'pos-input-required' : ''} />
                              {!customerGstinValid && <small className="pos-field-error">A GSTIN has 15 characters. Fix it or leave it empty.</small>}
                            </label>
                            <button type="button" className="pos-primary-action" disabled={!customerDone} onClick={() => goNext('customer')}>Continue</button>
                          </div>
                        )}

                        {open && step.id === 'delivery' && (
                          <div className="pos-step-body space-y-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Booking Date</span>
                          <b className="text-xs font-bold text-slate-800">Today · {todayIsoDate}</b>
                        </div>

                        <label className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 block">
                          <span className="block text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                            Delivery Date <span className="text-rose-600">*</span>
                          </span>
                          <input
                            type="date"
                            min={todayIsoDate}
                            value={deliveryDate}
                            onChange={e => setDeliveryDate(e.target.value)}
                            className="mt-0.5 w-full bg-transparent text-xs font-bold text-slate-900 outline-none"
                          />
                        </label>
                      </div>

                      <label className="block">
                        <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                          <MapPin size={12} className="text-[var(--brand-blue)]" />
                          Delivery / Customer Address
                        </span>
                        <textarea
                          rows={2}
                          value={customerAddress}
                          onChange={e => setCustomerAddress(e.target.value)}
                          placeholder="Door / shop no., street, landmark, area, PIN"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-blue)] focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                          <FileText size={12} className="text-[var(--brand-blue)]" />
                          {industry.notesLabel}
                        </span>
                        <textarea
                          rows={2}
                          value={customisationDescription}
                          onChange={e => setCustomisationDescription(e.target.value)}
                          placeholder={industry.notesPlaceholder}
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-blue)] focus:outline-none"
                        />
                      </label>

                      {features.customDesignNotes && (
                        <>
                      <label className="block">
                        <span className="mb-1 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700">
                          <span className="inline-flex items-center gap-1.5">
                            <IndianRupee size={12} className="text-[var(--brand-blue)]" />
                            Extra / Customisation Charge (₹)
                          </span>
                          <small className="text-[10px] font-semibold text-slate-500">Whole numbers only</small>
                        </span>
                        <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 focus-within:border-[var(--brand-blue)]">
                          <span className="text-xs font-bold text-slate-500">₹</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={7}
                            value={customisationCharge}
                            onKeyDown={blockNonIntKeyDown}
                            onChange={e => setCustomisationCharge(sanitizeIntDigits(e.target.value))}
                            placeholder="0"
                            aria-label="Customisation charge amount in whole rupees"
                            className="w-full bg-transparent text-xs font-bold text-slate-900 placeholder:text-slate-400 outline-none"
                          />
                        </div>
                      </label>

                      <div>
                        <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                          <ImageIcon size={12} className="text-[var(--brand-blue)]" />
                          Reference / Design Photo
                        </span>
                        {customisationImage ? (
                          <div className="flex items-center gap-2.5 rounded-lg border border-blue-200 bg-white p-2">
                            <img
                              src={customisationImage}
                              alt="Customisation preview"
                              className="h-14 w-14 rounded-lg border border-slate-200 object-cover flex-shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-bold text-slate-800 truncate">Reference image attached</p>
                              <div className="mt-1 flex flex-wrap gap-2">
                                <label className="cursor-pointer text-[11px] font-bold text-[var(--brand-blue)] hover:underline">
                                  Change photo
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={handleCustomisationFileChange}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setCustomisationImage('')}
                                  className="text-[11px] font-bold text-rose-600 hover:underline"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-blue-300 bg-white px-3 py-2.5 text-[11px] font-bold text-blue-700 hover:bg-blue-50 transition">
                            <Upload size={14} />
                            <span>Upload customisation / reference image</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={handleCustomisationFileChange}
                            />
                          </label>
                        )}
                      </div>
                        </>
                      )}
                            <button type="button" className="pos-primary-action" disabled={!deliveryDone} onClick={() => goNext('delivery')}>Continue</button>
                          </div>
                        )}

                        {open && step.id === 'payment' && (
                          <div className="pos-step-body space-y-2.5">
                            {isPreorder && (
                              <div className="space-y-1.5">
                                <span className="block font-semibold text-slate-700">Advance taken now</span>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {[
                                    { label: 'No advance', val: 0 },
                                    { label: '25%', val: roundMoney(total * 0.25) },
                                    { label: '50%', val: roundMoney(total * 0.5) },
                                    { label: 'Full', val: total },
                                  ].map(preset => (
                                    <button key={preset.label} type="button" onClick={() => setAdvanceAmount(preset.val)}
                                      className={`pos-chip ${effectiveAdvance === preset.val ? 'active' : ''}`}>{preset.label}</button>
                                  ))}
                                  <label className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold">
                                    ₹<input type="number" min="0" max={total} value={advanceAmount === '' ? '' : advanceAmount}
                                      onChange={e => { const raw = e.target.value; if (raw === '') { setAdvanceAmount(''); return; } const v = Number(raw); setAdvanceAmount(Number.isFinite(v) ? Math.min(total, Math.max(0, v)) : 0); }}
                                      className="w-20 bg-transparent text-right outline-none" placeholder="0" />
                                  </label>
                                </div>
                              </div>
                            )}
                            {amountCollectedNow > 0 ? (
                              <>
                                <span className="block font-semibold text-slate-700">Paid by</span>
                                <div className="pos-payment-methods">
                                  {[
                                    { id: 'UPI', label: 'UPI', icon: QrCode },
                                    { id: 'Cash', label: 'Cash', icon: Banknote },
                                    { id: 'Card', label: 'Card', icon: CreditCard },
                                    { id: 'Split', label: 'Split', icon: Layers },
                                  ].map(m => {
                                    const Icon = m.icon;
                                    return (
                                      <button key={m.id} type="button" className={method === m.id ? 'selected' : ''} onClick={() => setMethod(m.id)}>
                                        <Icon size={14} /><span>{m.label}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                                {method === 'Split' && (
                                  <SplitPaymentEditor total={amountCollectedNow} parts={splitParts} onChange={setSplitParts} money={money} />
                                )}
                                {method === 'Cash' && (
                                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="mr-1 font-semibold text-slate-700">Cash received</span>
                                      {[Math.ceil(amountCollectedNow), 100, 200, 500, 2000].filter((v, idx, arr) => v >= amountCollectedNow && arr.indexOf(v) === idx).slice(0, 4).map(amt => (
                                        <button key={amt} type="button" onClick={() => setCashTendered(amt)} className={`pos-chip ${cashTendered === amt ? 'active' : ''}`}>
                                          {amt === Math.ceil(amountCollectedNow) ? 'Exact' : `₹${amt}`}
                                        </button>
                                      ))}
                                      <input type="number" min="0" value={cashTendered} onChange={e => setCashTendered(e.target.value === '' ? '' : Number(e.target.value))}
                                        placeholder={String(Math.ceil(amountCollectedNow))} className="ml-auto h-8 w-24 rounded-lg border border-slate-300 bg-white px-2 text-right font-bold text-slate-900" />
                                    </div>
                                    {typeof cashTendered === 'number' && cashTendered > 0 && (
                                      <div className={`flex items-center justify-between text-sm font-bold ${cashChange >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                        <span>{cashChange >= 0 ? 'Change to return' : 'Short by'}</span><span>{money(Math.abs(cashChange))}</span>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </>
                            ) : (
                              <p className="rounded-lg bg-slate-50 p-2.5 text-slate-600">Nothing collected now — the full {money(total)} is due on delivery.</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Bill summary */}
                <aside className="pos-checkout-summary space-y-2.5">
                  <h3>Bill summary</h3>
                  <div className="pos-checkout-lines">
                    {cart.map(item => (
                      <div key={lineKeyOf(item)}>
                        <span className="min-w-0 truncate"><b>{item.name}</b> <small>× {item.quantity}</small></span>
                        <b className="tabular-nums">{money(item.price * item.quantity)}</b>
                      </div>
                    ))}
                    {isPreorder && customisationChargeAmount > 0 && (
                      <div><span>Customisation charge</span><b className="tabular-nums">{money(customisationChargeAmount)}</b></div>
                    )}
                    {!cart.length && !(isPreorder && customisationChargeAmount > 0) && <div><span>No items yet</span></div>}
                  </div>
                  <div className="pos-checkout-totals">
                    <div><span>Subtotal</span><b>{money(grossSubtotal)}</b></div>
                    {discountAmount > 0 && <div><span>Less discount</span><b>−{money(discountAmount)}</b></div>}
                    {discountAmount > 0 && <div><span>Taxable amount</span><b>{money(taxableValue)}</b></div>}
                    {effectiveTaxEnabled && (
                      simpleGstOnly
                        ? <div><span>GST</span><b>Inclusive of GST</b></div>
                        : <div><span>{isInterstateSale ? 'IGST' : 'GST'} {taxRate}%{taxInclusive ? ' (included)' : ''}</span><b>{taxInclusive ? '' : '+'}{money(gst)}</b></div>
                    )}
                    <div className="grand"><span>Total</span><b>{money(total)}</b></div>
                    {isPreorder && <div><span>Advance now</span><b>{money(effectiveAdvance)}</b></div>}
                    {isPreorder && <div className="due"><span>Balance on delivery</span><b>{money(preorderBalance)}</b></div>}
                  </div>
                </aside>
              </div>

              <div className="pos-preorder-foot">
                <small className={missing.length ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-semibold'}>
                  {missing.length ? `Still needed: ${missing.join(', ')}` : 'Everything is filled in.'}
                </small>
                <button type="button" className="pos-charge-button pos-checkout-confirm" disabled={!ready} onClick={confirm}>
                  <Check size={18} />
                  <span>{isPreorder ? 'Book pre-order' : 'Save bill'}</span>
                  <span>{money(isPreorder ? amountCollectedNow : total)}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {orderImportOpen && (
        <WebsiteOrderImportModal
          existingIds={new Set(importedWebsiteOrders.map(o => o.id))}
          existingShopIds={new Set(sales.filter(s => s.id.startsWith('imp-sale-') && !s.deletedAt).map(s => shopImportKey(s.number, s.orderDate || s.date)))}
          defaultTarget={tab === 'shop-orders' ? 'shop' : 'website'}
          importedCount={importedWebsiteOrders.length}
          importedShopCount={sales.filter(s => s.id.startsWith('imp-sale-') && !s.deletedAt).length}
          money={money}
          onConnect={() => { setOrderImportOpen(false); setTab('integrations'); }}
          onClose={() => setOrderImportOpen(false)}
          onClearImportedShop={() => {
            // Imported bills are only a copy of a file, so remove them for good: off this
            // device (also older ones only marked removed) and, on the next sync, off the cloud.
            const count = sales.filter(s => s.id.startsWith('imp-sale-') && !s.deletedAt).length;
            const removedIds = sales.filter(s => s.id.startsWith('imp-sale-')).map(s => s.id);
            for (const id of removedIds) purgedSaleIdsRef.current.add(id);
            savePurgedSaleIds(activeTenantId);
            const removedSet = new Set(removedIds);
            setSales(current => current.filter(s => !removedSet.has(s.id)));
            recordAudit('settings.updated', `Removed ${count} imported shop orders (${removedIds.length} records cleared from this device)`);
            notify('info', 'Imported shop orders removed', `${count} bill${count === 1 ? '' : 's'} removed from this device${cloudActive ? ' and, on the next sync, from your cloud' : ''}. You can import the file again.`);
          }}
          onClearImported={() => {
            const count = importedWebsiteOrders.length;
            setImportedWebsiteOrders([]);
            recordAudit('settings.updated', `Removed ${count} imported website orders`);
            notify('info', 'Imported orders removed', `${count} order${count === 1 ? '' : 's'} removed from this device.`);
          }}
          onImport={(orders, mode, target) => {
            if (target === 'shop') {
              const converted: Sale[] = orders.map(order => {
                const items: LineItem[] = order.items.map((item, idx) => ({
                  productId: item.sku || `imp-item-${order.orderNumber}-${idx + 1}`,
                  name: item.name,
                  quantity: Number(item.quantity) || 1,
                  price: Number(item.unitPrice) || 0,
                  ...(item.sku ? { sku: item.sku } : {}),
                  ...(item.note ? { note: item.note } : {}),
                }));
                const itemsTotal = roundMoney(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
                const deliveryCharge = Number(order.shipping) || 0;
                const total = Number(order.total) || roundMoney(itemsTotal + deliveryCharge);
                const paid = order.paymentStatus === 'PAID' ? total : 0;
                const address = [order.customer.address, order.customer.city, order.customer.state].filter(Boolean).join(', ');
                return {
                  id: `imp-sale-${order.id.replace(/^imp-/, '')}`,
                  number: order.orderNumber,
                  date: order.orderDate,
                  orderDate: order.orderDate,
                  ...(order.deliveryDate ? { deliveryDate: order.deliveryDate } : {}),
                  ...(address ? { deliveryAddress: address, customerAddress: address } : {}),
                  customer: order.customer.name === 'Website customer' ? 'Walk-in customer' : order.customer.name,
                  phone: order.customer.phone || '',
                  items,
                  subtotal: itemsTotal || Math.max(0, roundMoney(total - deliveryCharge)),
                  discount: 0,
                  taxRate: 0,
                  gst: 0,
                  ...(Boolean(shop.taxInclusive || shop.hideGstBreakup) ? { taxInclusive: true } : {}),
                  ...(deliveryCharge > 0 ? { deliveryCharge } : {}),
                  total,
                  paid,
                  balanceDue: Math.max(0, roundMoney(total - paid)),
                  method: !order.paymentMethod || /^online$/i.test(order.paymentMethod) ? 'Cash' : order.paymentMethod,
                  note: order.notes || '',
                  pickup: '',
                  orderType: 'Counter sale',
                  ...(order.orderStatus === 'CANCELLED' ? { status: 'void' as const, voidReason: 'Cancelled in import' } : {}),
                  sync: 'pending',
                };
              });
              // Bills imported again must not be deleted from the cloud by an earlier "remove".
              if (purgedSaleIdsRef.current.size) {
                for (const bill of converted) purgedSaleIdsRef.current.delete(bill.id);
                savePurgedSaleIds(activeTenantId);
              }
              setSales(current => {
                const byId = new Map(current.map(s => [s.id, s]));
                // Same bill = same number AND same order day (numbers restart each financial year).
                const byKey = new Map(current
                  .filter(s => s.id.startsWith('imp-sale-') && !s.deletedAt)
                  .map(s => [shopImportKey(s.number, s.orderDate || s.date), s.id]));
                for (const bill of converted) {
                  const billKey = shopImportKey(bill.number, bill.orderDate || bill.date);
                  const matchId = byKey.get(billKey);
                  if (matchId && mode !== 'replace') continue;
                  let id = matchId || bill.id;
                  // Another live bill already uses this number on a different day: keep both.
                  if (!matchId && byId.has(id) && !byId.get(id)?.deletedAt) id = `${bill.id}-${billKey.split('|')[1].replace(/\D/g, '')}`;
                  byId.set(id, { ...bill, id });
                  byKey.set(billKey, id);
                }
                return Array.from(byId.values());
              });
              recordAudit('settings.updated', `Imported ${converted.length} shop orders from ${orders[0]?.importFile || 'file'}`);
              // Continue numbering after the last imported bill of this financial year. If the file
              // uses another format (e.g. "S-2627-03109"), switch the bill series to that format.
              let continueNote = '';
              const fyNow = financialYearStart(new Date());
              const lastImported = converted
                .filter(b => b.status !== 'void' && financialYearStart(new Date(b.orderDate || b.date)) === fyNow)
                .sort((a, b) => (Date.parse(a.orderDate || a.date) - Date.parse(b.orderDate || b.date)) || a.number.localeCompare(b.number, undefined, { numeric: true }))
                .at(-1);
              const activeSeries = shop.billSeries || DEFAULT_BILL_SERIES;
              if (lastImported && billSequenceOf(activeSeries, fyNow, lastImported.number) === null) {
                const continued = seriesFromLastBill(lastImported.number, new Date(), { resetOnApril1: activeSeries.resetOnApril1 !== false });
                if (!('error' in continued)) {
                  setShop(prev => ({ ...prev, billSeries: continued.series }));
                  issuedBillNumbers.current = [];
                  continueNote = ` Next bill number: ${continued.next}.`;
                  recordAudit('settings.updated', `Bill series continued from imported bill ${lastImported.number}`);
                }
              }
              notify('success', `${converted.length} shop order${converted.length === 1 ? '' : 's'} imported`, `They are now in Orders → Shop and included in your shop revenue.${continueNote}`);
              setOrderImportOpen(false);
              openOrderTab('shop-orders');
              return;
            }
            setImportedWebsiteOrders(current => {
              const byId = new Map(current.map(o => [o.id, o]));
              for (const order of orders) {
                if (mode === 'replace' || !byId.has(order.id)) {
                  const previous = byId.get(order.id);
                  // Keep work already done on an order (status set in the app) unless the file says otherwise
                  byId.set(order.id, previous ? { ...previous, ...order, orderStatus: order.orderStatus === 'PENDING' ? previous.orderStatus : order.orderStatus } : order);
                }
              }
              return Array.from(byId.values());
            });
            recordAudit('settings.updated', `Imported ${orders.length} website orders from ${orders[0]?.importFile || 'file'}`);
            notify('success', `${orders.length} website order${orders.length === 1 ? '' : 's'} imported`, 'They are in Orders → Website.');
            setOrderImportOpen(false);
            openOrderTab('website-orders');
          }}
        />
      )}

      {/* Counter PIN Lock Overlay */}
      {counterLocked && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/90 p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              const ok = await verifyOfflineCounterPin(activeTenantId, pinInput);
              if (ok) {
                setCounterLocked(false);
                setPinInput('');
                setPinError('');
              } else {
                setPinError('Incorrect PIN. Please try again.');
              }
            }}
            className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 text-white shadow-2xl"
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--brand-blue-soft)] text-[var(--brand-blue)] border border-[var(--brand-blue-border)]">
              <Lock size={22} />
            </div>
            <h2 className="text-center text-lg font-extrabold">Counter Terminal Locked</h2>
            <p className="mt-1 text-center text-xs text-slate-400">
              Enter your 4–6 digit PIN to unlock <strong>{shop.name}</strong>
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={6}
              value={pinInput}
              onChange={e => { setPinInput(e.target.value.replace(/\D/g, '')); setPinError(''); }}
              placeholder="••••"
              className="mt-5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-white focus:border-[var(--brand-blue)] focus:outline-none"
            />
            {pinError && <p className="mt-2 text-center text-xs font-semibold text-rose-400">{pinError}</p>}
            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-[var(--brand-blue)] py-3 text-sm font-bold text-white hover:bg-[var(--brand-blue-hover)] transition"
            >
              Unlock Workspace
            </button>
            <button
              type="button"
              onClick={() => { signOutPosSession(); router.replace('/login'); }}
              className="mt-3 w-full py-1.5 text-center text-xs text-slate-400 hover:text-white"
            >
              Sign out workspace
            </button>
          </form>
        </div>
      )}

      {/* 2.0 Post-Sale Modal: KOT & Machine Bill Generation */}
      {completedSale && (
        <div
          className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget) setCompletedSale(null); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-completed-sale-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-in zoom-in-95"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 size={24} />
                </div>
                <div>
                  <h2 id="pos-completed-sale-title" className="text-base font-extrabold text-slate-900">
                    Bill Completed · {completedSale.number}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {customerLabel(completedSale.customer)} · {completedSale.method} · <strong className="text-slate-900">{money(completedSale.total)}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCompletedSale(null)}
                aria-label="Close completed bill modal"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {((completedSale.deliveryDate || completedSale.advanceAmount !== undefined || completedSale.customisationCharge || completedSale.customisationDescription || completedSale.customisationImage || (completedSale.balanceDue ?? 0) > 0) && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-blue-900">
                  <span>{completedSale.orderType || 'Preorder sale'}</span>
                  <span>
                    Booked: {completedSale.orderDate || completedSale.date.slice(0, 10)}
                    {completedSale.deliveryDate ? ` · Delivery: ${completedSale.deliveryDate}` : ''}
                  </span>
                </div>
                {(completedSale.deliveryAddress || completedSale.customerAddress) && (
                  <p className="text-slate-700"><b>Address:</b> {completedSale.deliveryAddress || completedSale.customerAddress}</p>
                )}
                {(completedSale.customisationCharge ?? 0) > 0 && (
                  <p className="text-slate-700"><b>Customisation Charge:</b> {money(completedSale.customisationCharge || 0)}</p>
                )}
                {(completedSale.customisationDescription || completedSale.customisationImage) && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-white p-2">
                    {completedSale.customisationImage && (
                      <img src={completedSale.customisationImage} alt="Customisation design" className="h-14 w-14 rounded object-cover border border-slate-200 flex-shrink-0" />
                    )}
                    {completedSale.customisationDescription && (
                      <div className="min-w-0 flex-1">
                        <span className="block text-[10px] font-bold uppercase text-slate-500">Customisation</span>
                        <p className="text-slate-800 whitespace-pre-line">{completedSale.customisationDescription}</p>
                      </div>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white p-2 border border-slate-200">
                    <span className="block text-[10px] font-semibold uppercase text-slate-500">Total</span>
                    <b className="text-sm font-extrabold text-slate-900 tabular-nums">{money(completedSale.total)}</b>
                  </div>
                  <div className="rounded-lg bg-emerald-50 p-2 border border-emerald-200">
                    <span className="block text-[10px] font-semibold uppercase text-emerald-700">Advance</span>
                    <b className="text-sm font-extrabold text-emerald-700 tabular-nums">{money(completedSale.paid)}</b>
                  </div>
                  <div className={`rounded-lg p-2 border ${Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid) > 0.01 ? 'bg-amber-50 border-amber-200' : 'bg-slate-100 border-slate-200'}`}>
                    <span className={`block text-[10px] font-semibold uppercase ${Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid) > 0.01 ? 'text-amber-700' : 'text-slate-500'}`}>Balance</span>
                    <b className={`text-sm font-extrabold tabular-nums ${Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid) > 0.01 ? 'text-amber-700' : 'text-slate-700'}`}>
                      {money(Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid))}
                    </b>
                  </div>
                </div>
              </div>
            ))}

            <div className="mt-4 space-y-4">
              {/* Machine Print Actions */}
              <div>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Print on POS Machine ({paperWidth})
                </p>
                <div className={`grid grid-cols-1 gap-2.5 ${features.kot ? 'sm:grid-cols-2' : ''}`}>
                  {features.kot && (
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          printKitchenOrderTicket(completedSale, { paperWidth, shopName: shop.name });
                        } catch (err) {
                          setToast(err instanceof Error ? err.message : 'Allow pop-ups to print KOT.');
                        }
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 hover:bg-amber-100 transition"
                    >
                      <Printer size={16} /> Print KOT Ticket
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => printReceipt(completedSale)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand-blue)] px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-[var(--brand-blue-hover)] transition"
                  >
                    <Receipt size={16} /> Generate Bill ({invoiceTemplate === 'thermal' ? paperWidth : invoiceTemplate === 'classic-gst' ? 'Classic A4' : 'Modern A4'})
                  </button>
                </div>
                {features.kot && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        printKotAndBill(completedSale, shop, { paperWidth });
                      } catch (err) {
                        setToast(err instanceof Error ? err.message : 'Allow pop-ups to print KOT & Bill.');
                      }
                    }}
                    className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-4 py-3 text-xs font-bold text-white hover:bg-slate-800 transition"
                  >
                    <Printer size={16} /> Print KOT + Customer Bill Together (1-Click Machine Job)
                  </button>
                )}
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setInvoiceViewer({ sale: completedSale, mode: 'thermal', title: `Bill · ${completedSale.number}` })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-3 py-2.5 text-xs font-bold text-[var(--brand-blue-hover)] hover:bg-blue-100 transition"
                  >
                    <Eye size={14} /> View Bill
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const html = buildInvoiceHtml(completedSale, shop, { template: invoiceTemplate, paperWidth, autoPrint: false });
                      if (isAndroidApp()) {
                        const res = await saveMobileDocumentFile({ business: shop.name, folder: 'Invoices', fileName: `${completedSale.number}.html`, data: html });
                        if (res.ok) notify('success', 'Saved on phone', res.path);
                        else download(`${completedSale.number}.html`, html, 'text/html;charset=utf-8');
                      } else {
                        download(`${completedSale.number}.html`, html, 'text/html;charset=utf-8');
                        notify('success', 'Invoice downloaded', `${completedSale.number}.html`);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Download size={14} /> Save File
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const text = buildInvoiceShareText(completedSale, shop);
                      const html = buildInvoiceHtml(completedSale, shop, { template: invoiceTemplate, paperWidth, autoPrint: false });
                      const shared = await shareMobileDocumentOrText({ title: `Invoice ${completedSale.number}`, text, fileName: `${completedSale.number}.html`, fileData: html, business: shop.name });
                      if (!shared.ok) {
                        const phoneClean = (completedSale.phone || '').replace(/\D/g, '');
                        window.open(`https://wa.me/${phoneClean}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                  >
                    <Share2 size={14} /> Share
                  </button>
                </div>
              </div>

              {/* Invoice Template Picker (includes Extra Template) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                    Choose Invoice Template
                  </span>
                  <span className="text-[11px] text-slate-500">Paper: {paperWidth}</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs">
                  {([
                    { id: 'thermal', label: 'Thermal POS', sub: `${paperWidth} Roll` },
                    { id: 'classic-gst', label: 'Classic GST', sub: 'A4 Tax Sheet' },
                    { id: 'modern-gst', label: 'Modern GST', sub: 'Extra Template' },
                  ] as const).map(tpl => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setInvoiceTemplate(tpl.id)}
                      className={`rounded-lg border p-2 text-left transition ${
                        invoiceTemplate === tpl.id
                          ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--ink)] ring-1 ring-[var(--brand-blue)]'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="font-bold">{tpl.label}</div>
                      <div className="text-[10px] text-slate-500">{tpl.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setCompletedSale(null)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Plus size={15} /> Start Next Bill
              </button>
            </div>
          </section>
        </div>
      )}

      {/* In-App Responsive Invoice & KOT Viewer (Mobile & Desktop Friendly with All Action Buttons) */}
      {invoiceViewer && (() => {
        const viewerHtml = invoiceViewer.mode === 'kot'
          ? buildKotHtml(invoiceViewer.sale, { paperWidth, shopName: shop.name, autoPrint: false })
          : invoiceViewer.mode === 'kot-and-bill'
            ? buildInvoiceHtml(invoiceViewer.sale, shop, { template: 'thermal', paperWidth, autoPrint: false })
            : buildInvoiceHtml(invoiceViewer.sale, shop, { template: invoiceViewer.mode, paperWidth, autoPrint: false });
        return (
          <div
            className="pos-modal-overlay fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/75 p-2 sm:p-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={e => { if (e.target === e.currentTarget) setInvoiceViewer(null); }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label={invoiceViewer.title}
              className="flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-extrabold text-slate-900">
                    {/* Heading follows the selected tab: "Bill · 904" ↔ "GST Invoice · 904" */}
                    {({ thermal: 'Bill', 'classic-gst': 'GST Invoice', 'modern-gst': 'GST Invoice', kot: 'KOT', 'kot-and-bill': 'KOT + Bill' } as Record<string, string>)[invoiceViewer.mode] || 'Bill'}
                    {' · '}{invoiceViewer.title.includes(' · ') ? invoiceViewer.title.slice(invoiceViewer.title.indexOf(' · ') + 3) : invoiceViewer.title}
                  </h2>
                  <p className="text-[11px] text-slate-500">{customerLabel(invoiceViewer.sale.customer)} · {money(invoiceViewer.sale.total)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInvoiceViewer(null)}
                  aria-label="Close invoice viewer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-white px-4 py-2 text-xs">
                {([
                  { id: 'thermal', label: `Thermal (${paperWidth})` },
                  { id: 'classic-gst', label: 'Classic GST' },
                  { id: 'modern-gst', label: 'Modern GST' },
                  { id: 'kot', label: 'KOT' },
                ] as const).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setInvoiceViewer(prev => prev ? { ...prev, mode: opt.id } : null)}
                    className={`rounded-lg border px-3 py-1.5 font-bold transition ${invoiceViewer.mode === opt.id ? 'border-[var(--brand-blue)] bg-[var(--brand-blue)] text-white' : 'border-slate-300 bg-slate-50 text-slate-700'}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 bg-slate-200/70 p-2 sm:p-4 overflow-hidden">
                <iframe
                  id="pos-invoice-viewer-frame"
                  title={invoiceViewer.title}
                  srcDoc={viewerHtml}
                  className="h-full w-full rounded-xl border border-slate-300 bg-white shadow-inner"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const frame = document.getElementById('pos-invoice-viewer-frame') as HTMLIFrameElement | null;
                      try {
                        if (frame?.contentWindow && !isAndroidApp()) {
                          frame.contentWindow.focus();
                          frame.contentWindow.print();
                          return;
                        }
                      } catch { /* fallback below */ }
                      try {
                        const w = window.open('', '_blank', 'width=800,height=900');
                        if (w) {
                          w.document.open();
                          w.document.write(viewerHtml);
                          w.document.close();
                          w.focus();
                          setTimeout(() => { try { w.print(); } catch { /* ignore */ } }, 200);
                          return;
                        }
                      } catch { /* ignore */ }
                      notify('info', 'Use Save or Share on mobile', 'Android/iOS apps do not use desktop printer popups directly — tap Save or Share to print/export.');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-blue)] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[var(--brand-blue-hover)]"
                  >
                    <Printer size={14} /> Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const fileName = `${invoiceViewer.sale.number}-${invoiceViewer.mode}.html`;
                      if (isAndroidApp()) {
                        const res = await saveMobileDocumentFile({ business: shop.name, folder: 'Invoices', fileName, data: viewerHtml });
                        if (res.ok) {
                          void refreshMobileFiles();
                          notify('success', 'Invoice saved on phone', res.path);
                          return;
                        }
                      }
                      download(fileName, viewerHtml, 'text/html;charset=utf-8');
                      notify('success', 'Invoice downloaded', fileName);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                  >
                    <Download size={14} /> Save
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const text = buildInvoiceShareText(invoiceViewer.sale, shop);
                      const shared = await shareMobileDocumentOrText({
                        title: invoiceViewer.title,
                        text,
                        fileName: `${invoiceViewer.sale.number}.html`,
                        fileData: viewerHtml,
                        business: shop.name,
                      });
                      if (!shared.ok) {
                        const phoneClean = (invoiceViewer.sale.phone || '').replace(/\D/g, '');
                        window.open(`https://wa.me/${phoneClean}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Share2 size={14} /> Share / WhatsApp
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setInvoiceViewer(null)}
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            </section>
          </div>
        );
      })()}

      {calculatorOpen && (
        <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setCalculatorOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="pos-calculator-title" className="w-full max-w-[340px] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3.5 flex items-center justify-between">
              <h2 id="pos-calculator-title" className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
                  <Calculator size={15} />
                </span>
                Quick Calculator
              </h2>
              <button type="button" onClick={() => setCalculatorOpen(false)} aria-label="Close calculator" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 transition"><X size={17} /></button>
            </div>
            <div className="mb-3.5 rounded-xl border border-slate-200 bg-[var(--silver-soft)] px-4 py-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => { void navigator.clipboard?.writeText(calculatorDisplay); notify('info', 'Copied', `${calculatorDisplay} copied to clipboard.`); }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:border-[var(--brand-blue-border)] hover:text-[var(--brand-blue-hover)] transition flex-none"
                  title="Copy result"
                >
                  <Copy size={11} /> Copy
                </button>
                <span className="truncate text-right text-sm font-semibold text-slate-700 tabular-nums">
                  {calculatorAccumulator !== null && calculatorOperator
                    ? (calculatorReplaceDisplay ? `${calculatorAccumulator} ${calculatorOperator}` : `${calculatorAccumulator} ${calculatorOperator} ${calculatorDisplay}`)
                    : calculatorHistory || 'Ready'}
                </span>
              </div>
              <output aria-live="polite" className="block overflow-hidden text-ellipsis whitespace-nowrap text-right text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{calculatorDisplay}</output>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '00', '0', '.', '='].map((key, index) => {
                const operator = ['%', '÷', '×', '−', '+'].includes(key);
                return (
                  <button
                    key={`${key}-${index}`}
                    type="button"
                    onClick={() => calculatorPress(key)}
                    className={`min-h-11 rounded-xl border text-sm font-bold transition active:scale-95 ${
                      key === '='
                        ? 'border-[var(--brand-blue)] bg-[var(--brand-blue)] text-white shadow-sm hover:bg-[var(--brand-blue-hover)]'
                        : operator
                          ? 'border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)] hover:bg-[var(--brand-blue-border)]'
                          : key === 'C'
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-[11px] text-slate-500">Quick calculations stay separate from your bill totals.</p>
          </section>
        </div>
      )}

      {/* 2.5 In-App Modal: Convert & Install Native App */}
      {nativeModalOpen && (
        <div
          className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={e => { if (e.target === e.currentTarget) setNativeModalOpen(false); }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="pos-native-modal-title"
            className="w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl animate-in zoom-in-95"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-blue)] text-white shadow-md shadow-slate-900/10">
                  <Download size={20} />
                </div>
                <div>
                  <h2 id="pos-native-modal-title" className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    OlaiBooks App Downloads
                    <span className="rounded-full bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)] text-[10px] font-bold px-2 py-0.5">OFFLINE POS</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Download the installer for your device. Available files are linked directly from the latest release.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNativeModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick 1-Click Banner */}
            <div className="px-6 pt-4">
              {installEnvironment === 'installed' ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
                  <p className="text-sm font-bold">OlaiBooks is installed</p>
                  <p className="mt-1 text-xs">This app is running in its installed window.</p>
                </div>
              ) : installPrompt ? (
                <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white shadow-md">
                  <div>
                    <p className="text-sm font-bold flex items-center gap-1.5"><Sparkles size={16} /> Install OlaiBooks</p>
                    <p className="text-xs text-blue-100 mt-0.5">Your browser will ask you to confirm installation.</p>
                  </div>
                  <button
                    onClick={triggerDirectInstall}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[var(--brand-blue-hover)] shadow hover:bg-[var(--brand-blue-soft)] active:scale-95 transition-all whitespace-nowrap"
                  >
                    <Sparkles size={14} /> Install App Now
                  </button>
                </div>
              ) : installEnvironment === 'ios-browser' ? (
                <div className="rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] p-4 text-blue-950">
                  <p className="text-sm font-bold">Add OlaiBooks to your Home Screen</p>
                  <p className="mt-1 text-xs">In Safari, tap Share, choose Add to Home Screen, then tap Add. iOS does not provide a website-triggered install prompt.</p>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] p-4 text-blue-950">
                  <p className="text-sm font-bold">Install from your browser</p>
                  <p className="mt-1 text-xs">Choose Install app from your browser menu or address bar. Installation options vary by browser and device.</p>
                </div>
              )}
            </div>

            <div className="px-6 pt-3">
              <div className={`flex items-center justify-between rounded-xl border p-3 text-xs ${storagePersistence === 'persistent' ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-950'}`} role="status" aria-live="polite">
                <div>
                  <p className="font-semibold">{storagePersistence === 'checking' ? 'Checking device storage…' : storagePersistence === 'persistent' ? 'Device storage is protected' : 'Device storage is not protected yet'}</p>
                  <p className="mt-1">{storagePersistence === 'persistent' ? 'Your bills are kept safely on this device. Download a backup now and then.' : 'Install the app, or allow storage in Settings → Permissions. Until then, download a backup regularly.'}</p>
                </div>
                <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${storagePersistence === 'persistent' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{storagePersistence === 'persistent' ? 'Protected' : storagePersistence === 'checking' ? 'Checking' : 'Backup advised'}</span>
              </div>
            </div>

            {/* Platform Selector Tabs */}
            <div className="flex border-b border-slate-200 px-6 pt-3 gap-2 overflow-x-auto text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActivePlatformTab('android')}
                className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'android' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Smartphone size={15} /> Android (APK)
              </button>
              <button
                type="button"
                onClick={() => setActivePlatformTab('windows')}
                className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'windows' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Monitor size={15} /> Windows (.EXE)
              </button>
              <button
                type="button"
                onClick={() => setActivePlatformTab('mac')}
                className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'mac' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Laptop size={15} /> macOS (.DMG)
              </button>
              <button
                type="button"
                onClick={() => setActivePlatformTab('ios')}
                className={`pb-3 px-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${activePlatformTab === 'ios' ? 'border-[var(--brand-blue)] text-[var(--brand-blue)]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
              >
                <Store size={15} /> iPad &amp; iPhone
              </button>
            </div>

            {/* Modal Body / Tab Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className={`flex items-center justify-between rounded-xl border p-3 ${nativeDownloads?.release ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'}`}>
                <div>
                  <p className="font-semibold text-slate-800">{nativeDownloads?.release ? `Latest release: ${nativeDownloads.release.name}` : nativeDownloads?.unavailable ? 'Download status is temporarily unavailable' : 'Checking published downloads…'}</p>
                  <p className="mt-0.5 text-slate-600">Download buttons fetch the newest installer published for your device.</p>
                </div>
              </div>

              {activePlatformTab === 'android' && (
                <div className="space-y-4">
                  {nativeDownloads?.downloads.android ? (
                    <button
                      type="button"
                      onClick={() => void downloadPlatformInstaller('android').then(r => { if (!r.ok && r.message) notify('warning', 'Download unavailable', r.message); })}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md cursor-pointer"
                    >
                      <span><strong className="block text-sm text-slate-900">OlaiBooks for Android</strong><span className="mt-1 block text-slate-500">APK installer · {nativeDownloads.downloads.android.name}</span></span><span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 font-bold text-white">Download APK</span>
                    </button>
                  ) : <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-bold text-slate-900">Android app installer</h3><p className="mt-2 text-slate-600">An APK download will show here after it is included in a published release. For now, open OlaiBooks in Chrome and choose <strong>Install app</strong> from the browser menu.</p></div>}
                </div>
              )}

              {activePlatformTab === 'windows' && (
                <div className="space-y-4">
                  {nativeDownloads?.downloads.windows ? (
                    <button
                      type="button"
                      onClick={() => void downloadPlatformInstaller('windows').then(r => { if (!r.ok && r.message) notify('warning', 'Download unavailable', r.message); })}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md cursor-pointer"
                    >
                      <span><strong className="block text-sm text-slate-900">OlaiBooks for Windows</strong><span className="mt-1 block text-slate-500">Windows installer · {nativeDownloads.downloads.windows.name}</span></span><span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 font-bold text-white">Download EXE</span>
                    </button>
                  ) : <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-bold text-slate-900">Windows installer</h3><p className="mt-2 text-slate-600">The Windows installer will be available here after the first native release is published.</p></div>}
                </div>
              )}

              {activePlatformTab === 'mac' && (
                <div className="space-y-4">
                  {nativeDownloads?.downloads.mac ? (
                    <button
                      type="button"
                      onClick={() => void downloadPlatformInstaller('mac').then(r => { if (!r.ok && r.message) notify('warning', 'Download unavailable', r.message); })}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md cursor-pointer"
                    >
                      <span><strong className="block text-sm text-slate-900">OlaiBooks for macOS</strong><span className="mt-1 block text-slate-500">Disk image · {nativeDownloads.downloads.mac.name}</span></span><span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2.5 font-bold text-white">Download DMG</span>
                    </button>
                  ) : <div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-bold text-slate-900">macOS installer</h3><p className="mt-2 text-slate-600">The macOS disk image will be available after a release is built on macOS. Safari users can also add the web app to the Dock.</p></div>}
                </div>
              )}

              {activePlatformTab === 'ios' && (
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900">Install on iPhone or iPad</h3>
                  {(process.env.NEXT_PUBLIC_IOS_APPSTORE_URL || process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL) ? (
                    <div className="space-y-2.5">
                      {process.env.NEXT_PUBLIC_IOS_APPSTORE_URL && (
                        <a
                          href={process.env.NEXT_PUBLIC_IOS_APPSTORE_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md transition"
                        >
                          <span>
                            <strong className="block text-sm text-slate-900">OlaiBooks for iPhone &amp; iPad</strong>
                            <span className="mt-0.5 block text-slate-500">Official Apple App Store release</span>
                          </span>
                          <span className="rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white">App Store</span>
                        </a>
                      )}
                      {process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL && (
                        <a
                          href={process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-[var(--brand-blue-border)] hover:shadow-md transition"
                        >
                          <span>
                            <strong className="block text-sm text-slate-900">TestFlight Beta (iOS / iPadOS)</strong>
                            <span className="mt-0.5 block text-slate-500">Early-access native build via Apple TestFlight</span>
                          </span>
                          <span className="rounded-lg border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-4 py-2 font-bold text-[var(--brand-blue-hover)]">Join TestFlight</span>
                        </a>
                      )}
                    </div>
                  ) : (
                    <>
                      <p className="text-slate-600">iOS does not allow a website to install a standalone app from a direct .ipa download. Install through the App Store or TestFlight when published, or add OlaiBooks to your Home Screen from Safari.</p>
                      <ol className="list-decimal list-inside space-y-1 text-slate-600"><li>Open the OlaiBooks website in Safari.</li><li>Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</li><li>Tap <strong>Add</strong> to launch OlaiBooks from your Home Screen.</li></ol>
                      <p className="rounded-lg bg-[var(--brand-blue-soft)] p-3 text-[var(--brand-blue-hover)]">Set <code>NEXT_PUBLIC_IOS_APPSTORE_URL</code> or <code>NEXT_PUBLIC_IOS_TESTFLIGHT_URL</code> after your Xcode / Capacitor build is uploaded to App Store Connect.</p>
                    </>
                  )}
                </div>
              )}

            </div>
            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-3.5">
              <span className="text-[11px] text-slate-500">
                Guide: <span className="font-semibold text-[var(--brand-blue)]">docs/NATIVE_APP_CONVERSION_GUIDE.md</span>
              </span>
              <button
                type="button"
                onClick={() => setNativeModalOpen(false)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                Close Hub
              </button>
            </div>
          </section>
        </div>
      )}

      {/* 3. In-App Modal: Add or Edit Product (Offline) */}
      {addProductModalOpen && (
        <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="pos-modal-card w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]">
                  <Plus size={18} />
                </div>
                <h3 className="text-base font-bold text-slate-900">{editingProductId ? 'Edit Product (Offline)' : 'Add Product (Offline)'}</h3>
              </div>
              <button
                onClick={() => { setAddProductModalOpen(false); resetProductForm(); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddProductSubmit} className="mt-4 space-y-3.5 text-xs">
              <label className="block font-semibold text-slate-700">
                {industry.key === 'salon' ? 'Service or product name *' : industry.key === 'restaurant' ? 'Menu item name *' : industry.key === 'bakery' ? 'Bakery item name *' : 'Product or service name *'}
                <input
                  required
                  value={newProdName}
                  onChange={e => setNewProdName(e.target.value)}
                  placeholder={industry.key === 'salon' ? 'e.g. Haircut, facial, shampoo' : industry.key === 'restaurant' ? 'e.g. Masala dosa, filter coffee' : industry.key === 'bakery' ? 'e.g. Custom birthday cake, croissant' : 'Enter item name'}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                />
              </label>


              <div className="grid grid-cols-2 gap-3">
                <label className="block font-semibold text-slate-700">
                  Category *
                  <input
                    required
                    list="pos-product-categories"
                    value={newProdCategory}
                    onChange={e => setNewProdCategory(e.target.value)}
                    placeholder={industry.extraCategories[0] || 'e.g. Electronics, Retail, Grocery'}
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                  />
                  <datalist id="pos-product-categories">
                    {categories.filter(c => c !== 'All items').map(c => <option key={c} value={c} />)}
                  </datalist>
                </label>

                <label className="block font-semibold text-slate-700">
                  {industry.key === 'salon' && !newProdTracksStock ? 'Service price (₹) *' : industry.key === 'restaurant' ? 'Menu price (₹) *' : 'Selling price (₹) *'}
                  {newProdVariants.length ? (
                    <span className="mt-1 flex h-[38px] w-full items-center rounded-lg border border-dashed border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-2.5 text-xs font-semibold text-[var(--brand-blue-hover)]">
                      Set by {newProdVariantLabel ? newProdVariantLabel.toLowerCase() : 'option'} below
                    </span>
                  ) : (
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={newProdPrice}
                    onChange={e => setNewProdPrice(e.target.value === '' ? '' : Number(e.target.value))}
                    placeholder="250.00"
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                  />
                  )}
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block font-semibold text-slate-700">
                  Selling unit
                  <select value={newProdUnit} onChange={e => setNewProdUnit(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none">
                    <option value="pcs">Pieces / quantity</option>
                    <option value="kg">Kilograms (kg)</option>
                    <option value="g">Grams (g)</option>
                    <option value="L">Litres (L)</option>
                    <option value="box">Boxes</option>
                    <option value="pack">Packs</option>
                  </select>
                </label>
                <label className="block font-semibold text-slate-700">
                  Purchase date
                  <input type="date" value={newProdPurchaseDate} onChange={e => setNewProdPurchaseDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block font-semibold text-slate-700">
                  Purchase cost (₹)
                  <input type="number" min="0" step="0.01" value={newProdPurchasePrice} onChange={e => setNewProdPurchasePrice(e.target.value === '' ? '' : Number(e.target.value))} placeholder="Cost per selling unit" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
                </label>
                <label className="block font-semibold text-slate-700">
                  Weight / pack size
                  <input value={newProdWeight} onChange={e => setNewProdWeight(e.target.value)} placeholder="e.g. 500 g, 1 kg cake" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
                </label>
              </div>

              {(() => {
                // Same category usually means the same choices (all birthday cakes: 500g–3kg).
                const key = newProdCategory.trim().toLowerCase();
                const template = !newProdVariants.length && !newProdChoices.length && key
                  ? products.find(p => p.id !== editingProductId && !p.isArchived && p.category.trim().toLowerCase() === key && p.variants?.length)
                  : undefined;
                if (!template?.variants) return null;
                return (
                  <button
                    type="button"
                    onClick={() => { setNewProdVariants(optionRowsFrom(template.variants)); setNewProdVariantLabel(template.variantLabel || ''); setNewProdChoices(choiceDraftsFrom(template.choices)); }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-3 py-2 text-left text-xs font-semibold text-[var(--brand-blue-hover)] hover:border-[var(--brand-blue)]"
                  >
                    <span>Use {newProdCategory.trim()} {[`${(template.variantLabel || 'option').toLowerCase()}s`, ...(template.choices || []).map(g => g.name.toLowerCase())].join(', ')} like “{template.name}”</span>
                    <span className="font-normal text-slate-500">{template.variants.slice(0, 3).map(v => v.name).join(', ')}{template.variants.length > 3 ? ` +${template.variants.length - 3}` : ''}</span>
                  </button>
                );
              })()}
              {features.variants && (
                <>
              <OptionRowsEditor
                title="Options that change the price"
                hint="Cashier picks one at billing, e.g. 500g / 1kg or S / M / L"
                rows={newProdVariants}
                onChange={setNewProdVariants}
                typeLabel={newProdVariantLabel}
                onTypeLabelChange={setNewProdVariantLabel}
                basePrice={typeof newProdPrice === 'number' ? newProdPrice : undefined}
                addLabel={`Add ${newProdVariantLabel ? newProdVariantLabel.toLowerCase() : 'option'}`}
              />
              <ChoiceGroupsEditor
                drafts={newProdChoices}
                onChange={setNewProdChoices}
                mainNames={newProdVariants.map(row => row.name.trim()).filter(Boolean)}
                mainLabel={newProdVariantLabel || 'option'}
              />
              <OptionRowsEditor
                title="Add-ons"
                hint="Optional extras added on top, e.g. Candles +30 or Alteration +150"
                rows={newProdAddons}
                onChange={setNewProdAddons}
                addLabel="Add add-on"
                namePlaceholder="e.g. Alteration or Message"
                pricePrefix="+₹"
              />
                </>
              )}

              <label className="block font-semibold text-slate-700">
                Photo link <span className="font-normal text-slate-400">(optional · https://… shows on the billing tile when online)</span>
                <div className="mt-1 flex items-center gap-2">
                  {/^https:\/\/\S+$/i.test(newProdImage.trim()) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={newProdImage.trim()} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover" referrerPolicy="no-referrer" />
                  )}
                  <input value={newProdImage} onChange={e => setNewProdImage(e.target.value)} placeholder="https://res.cloudinary.com/…/cake.webp" inputMode="url" className="w-full rounded-lg border border-slate-300 p-2.5 text-xs font-normal text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
                </div>
              </label>

              <label className="block font-semibold text-slate-700">
                Extra details
                <textarea rows={2} maxLength={1000} value={newProdExtra} onChange={e => setNewProdExtra(e.target.value)} placeholder="Supplier, batch, expiry, flavor, or other notes" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
              </label>

              <label className="block font-semibold text-slate-700">
                Upload purchase bill <span className="font-normal text-slate-400">(PDF, image; up to 8 MB; stored on this device)</span>
                <input type="file" accept="application/pdf,image/*" onChange={e => { void handlePurchaseBillUpload(e.target.files?.[0]).catch(error => setToast(error.message || 'Could not read purchase bill.')); }} className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-[var(--brand-blue-soft)] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[var(--brand-blue-hover)] hover:file:bg-[var(--brand-blue-border)]" />
                {newProdBill && <span className="mt-1 flex items-center gap-2 text-xs text-emerald-700">Attached: {newProdBill.name}<button type="button" onClick={() => setNewProdBill(undefined)} className="font-semibold text-rose-700 underline">Remove</button></span>}
              </label>

              <div className="grid grid-cols-2 gap-3">

                <label className="block font-semibold text-slate-700">
                  HSN / Barcode <span className="font-normal text-slate-400">(Optional)</span>
                  <input
                    value={newProdHsn}
                    onChange={e => setNewProdHsn(e.target.value)}
                    placeholder="180690"
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                  />
                </label>
              </div>

              {/* Quick SVG Icon Selector */}
              <div>
                <span className="block font-semibold text-slate-700 mb-1.5">Item Icon</span>
                <div className="flex flex-wrap gap-2">
                  {([
                    { key: 'icon:package', label: 'Package', Icon: Package },
                    { key: 'icon:tag', label: 'Tag', Icon: Tag },
                    { key: 'icon:laptop', label: 'Electronics', Icon: Laptop },
                    { key: 'icon:phone', label: 'Mobile', Icon: Smartphone },
                    { key: 'icon:shirt', label: 'Apparel', Icon: Shirt },
                    { key: 'icon:bag', label: 'Retail', Icon: ShoppingBag },
                    { key: 'icon:coffee', label: 'Cafe', Icon: Coffee },
                    { key: 'icon:layers', label: 'Services', Icon: Layers },
                  ] as const).map(({ key, label, Icon }) => (
                    <button
                      type="button"
                      key={key}
                      title={label}
                      aria-label={label}
                      onClick={() => setNewProdEmoji(key)}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                        newProdEmoji === key
                          ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon size={18} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                {editingProductId ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = products.find(item => item.id === editingProductId);
                      if (target) setDeleteProductTarget(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 size={14} /> Delete product
                  </button>
                ) : <span />}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setAddProductModalOpen(false); resetProductForm(); }}
                    className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[var(--brand-blue)] px-5 py-2 font-bold text-white shadow-md shadow-slate-900/10 hover:bg-[var(--brand-blue-hover)]"
                  >
                    {editingProductId ? 'Save Changes Offline' : 'Save Product Offline'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {stockModalProduct && (
        <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="pos-modal-card w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Stock movement</h3>
                <p className="mt-1 text-xs text-slate-500">{stockModalProduct.name} · Available: {stockModalProduct.stock} {stockModalProduct.stockUnit || 'pcs'}</p>
              </div>
              <button onClick={() => setStockModalProduct(null)} aria-label="Close stock movement" className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
            </div>
            <form onSubmit={saveStockMovement} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="font-semibold text-slate-700">Movement
                  <select value={stockDirection} onChange={e => { const direction = e.target.value as 'IN' | 'OUT'; setStockDirection(direction); setStockReason(direction === 'IN' ? 'Purchase / restock' : 'Manual stock adjustment'); }} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900">
                    <option value="IN">Stock in</option><option value="OUT">Stock out</option>
                  </select>
                </label>
                <label className="font-semibold text-slate-700">Quantity ({stockModalProduct.stockUnit || 'pcs'})
                  <input required type="number" min={stockModalProduct.stockUnit?.toLowerCase() === 'kg' ? '0.001' : '1'} step={stockModalProduct.stockUnit?.toLowerCase() === 'kg' ? '0.001' : '1'} max={stockDirection === 'OUT' ? stockModalProduct.stock : undefined} value={stockChange} onChange={e => setStockChange(e.target.value === '' ? '' : Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900" />
                </label>
              </div>
              <label className="block font-semibold text-slate-700">Reason / reference
                <input value={stockReason} onChange={e => setStockReason(e.target.value)} placeholder="Purchase, wastage, correction…" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900" />
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button type="button" onClick={() => setStockModalProduct(null)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
                <button type="submit" className="rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white hover:bg-[var(--brand-blue-hover)]">Save movement offline</button>
              </div>
            </form>
            <div className="mt-5">
              <h4 className="mb-2 text-xs font-bold text-slate-800">Recent stock history</h4>
              {stockModalProduct.stockMovements?.length ? (
                <ul className="space-y-2">
                  {[...stockModalProduct.stockMovements].reverse().slice(0, 8).map(movement => (
                    <li key={movement.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-2.5 text-xs">
                      <span><b className={movement.direction === 'IN' ? 'text-emerald-700' : 'text-rose-700'}>{movement.direction === 'IN' ? 'IN' : 'OUT'} · {movement.quantity} {stockModalProduct.stockUnit || 'pcs'}</b><small className="mt-0.5 block text-slate-500">{movement.reason}</small></span>
                      <time className="shrink-0 text-slate-500">{new Date(movement.date).toLocaleDateString('en-IN')}</time>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-xs text-slate-500">No stock movements recorded yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* Delete Product Confirmation Modal */}
      {deleteProductTarget && (
        <div
          className="pos-modal-overlay fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-product-title"
          onClick={() => setDeleteProductTarget(null)}
        >
          <div className="pos-modal-card w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 id="delete-product-title" className="text-base font-bold text-slate-900">Delete product?</h3>
                  <p className="text-xs text-slate-500">{deleteProductTarget.name}</p>
                </div>
              </div>
              <button type="button" onClick={() => setDeleteProductTarget(null)} aria-label="Close delete confirmation" className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              This permanently removes <b>{deleteProductTarget.name}</b> from your product list and synced cloud backup. Past saved bills and reports remain untouched.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 text-xs">
              {!deleteProductTarget.isArchived && (
                <button
                  type="button"
                  onClick={() => {
                    toggleArchiveProduct(deleteProductTarget);
                    setDeleteProductTarget(null);
                  }}
                  className="mr-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Archive size={14} /> Archive instead
                </button>
              )}
              <button
                type="button"
                onClick={() => setDeleteProductTarget(null)}
                className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDeleteProduct(deleteProductTarget)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 font-bold text-white shadow-sm hover:bg-rose-700"
              >
                <Trash2 size={14} /> Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. In-App Modal: Import Excel / CSV / PDF */}
      {importExcelModalOpen && (() => {
        const matchExisting = buildImportMatcher(importPreview?.rows || []);
        const matchedIds = new Set<string>();
        const batchKeys = new Set<string>();
        // New = not in the catalogue · Update = same name + category exists (gets the file's price/options) · Repeat = earlier row in this file.
        const duplicateIds = new Set<string>();
        const updateIds = new Set<string>();
        if (importPreview) {
          for (const row of importPreview.rows) {
            const key = productImportKey(row.name, row.category);
            if (batchKeys.has(key)) {
              duplicateIds.add(row.tempId);
            } else if (row.selected && row.name.trim()) {
              batchKeys.add(key);
              const existing = matchExisting(row.name, row.category);
              if (existing) { updateIds.add(row.tempId); matchedIds.add(existing.id); }
            }
          }
        }
        const importCount = importPreview
          ? importPreview.rows.filter(r => r.selected && r.name.trim() && !duplicateIds.has(r.tempId)).length
          : 0;
        const newImportCount = importCount - updateIds.size;
        const removeCount = importReplaceAll ? products.filter(p => !matchedIds.has(p.id)).length : 0;
        const allSelected = Boolean(importPreview && importPreview.rows.length > 0 && importPreview.rows.every(r => r.selected));

        return (
          <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
            <div className={`pos-modal-card w-full ${importPreview ? 'max-w-4xl' : 'max-w-lg'} rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-in zoom-in-95 max-h-[90vh] flex flex-col`}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-none">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                    {importPreview?.sourceType === 'pdf' ? <FileText size={18} /> : <FileSpreadsheet size={18} />}
                  </div>
                  <h3 className="text-base font-bold text-slate-900">Import Stock &amp; Catalog (Excel / CSV / PDF)</h3>
                </div>
                <button
                  onClick={closeImportModal}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-xs overflow-y-auto pr-1 flex-1 min-h-0">
                {!importPreview ? (
                  <>
                    <p className="text-slate-600 leading-relaxed">
                      Import your product catalog &amp; opening stock from Excel (<code>.xlsx</code>), CSV, or a text-based PDF stock sheet. Everything parses locally on your device and saves offline.
                    </p>

                    {/* Sample Template Download */}
                    <div className="flex items-center justify-between rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] p-3.5 gap-3">
                      <div>
                        <b className="text-[var(--ink)] text-xs">Need a starting template?</b>
                        <p className="text-[11px] text-[var(--brand-blue-hover)] mt-0.5">
                          Columns: Name, Category, Price, Stock, Unit, Purchase Date, Purchase Price, Weight, Extra, HSN
                        </p>
                      </div>
                      <button
                        onClick={downloadSampleTemplate}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-3 py-1.5 font-bold text-white shadow-xs hover:bg-[var(--brand-blue-hover)] flex-none"
                      >
                        <Download size={13} />
                        <span>Sample CSV</span>
                      </button>
                    </div>

                    {/* File Upload Box */}
                    <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-8 text-center cursor-pointer hover:border-[var(--brand-blue)] hover:bg-[var(--brand-blue-soft)] transition">
                      {importParsing ? (
                        <>
                          <RefreshCw size={30} className="text-[var(--brand-blue)] mb-2 animate-spin" />
                          <span className="font-bold text-sm text-slate-800">Reading stock items…</span>
                          <span className="text-[11px] text-slate-500 mt-1">Extracting product rows locally on your device</span>
                        </>
                      ) : (
                        <>
                          <Upload size={32} className="text-slate-400 mb-2" />
                          <span className="font-bold text-sm text-slate-800">
                            Select Excel, CSV, or PDF file
                          </span>
                          <span className="text-[11px] text-slate-500 mt-1">
                            Supports .xlsx, .csv, .txt, and text-based .pdf
                          </span>
                        </>
                      )}
                      <input
                        type="file"
                        disabled={importParsing}
                        accept=".csv,.txt,.xlsx,.pdf,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        className="hidden"
                        onChange={e => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          handleImportExcel(f);
                        }}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="rounded-md bg-[var(--brand-blue)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                          {importPreview.sourceType}
                        </span>
                        <span className="font-semibold text-slate-800 truncate">{importPreview.fileName}</span>
                        {importPreview.pageCount ? (
                          <span className="text-slate-500">· {importPreview.pageCount} page{importPreview.pageCount === 1 ? '' : 's'}</span>
                        ) : null}
                        <span className="text-slate-500">· {importPreview.rows.length} row{importPreview.rows.length === 1 ? '' : 's'} found</span>
                      </div>
                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                        <Upload size={12} />
                        <span>Choose another file</span>
                        <input
                          type="file"
                          disabled={importParsing}
                          accept=".csv,.txt,.xlsx,.pdf,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                          className="hidden"
                          onChange={e => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            handleImportExcel(f);
                          }}
                        />
                      </label>
                    </div>

                    {importPreview.warnings.map((w, idx) => (
                      <div key={idx} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                        <AlertCircle size={15} className="flex-none mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}

                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="pos-card-table w-full text-left border-collapse">
                        <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="p-2.5 w-8">
                              <input
                                type="checkbox"
                                checked={allSelected}
                                onChange={e => toggleAllPreviewRows(e.target.checked)}
                                aria-label="Select all rows"
                              />
                            </th>
                            <th className="p-2.5">Product Name</th>
                            <th className="p-2.5">Category</th>
                            <th className="p-2.5 w-24">Price</th>
                            <th className="p-2.5 min-w-[150px]">Options</th>
                            <th className="p-2.5 w-20">Unit</th>
                            <th className="p-2.5 w-24">HSN</th>
                            <th className="p-2.5 w-24">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {importPreview.rows.map(row => {
                            const isDup = duplicateIds.has(row.tempId);
                            return (
                              <tr key={row.tempId} className={!row.selected ? 'opacity-50 bg-slate-50/60' : 'hover:bg-slate-50/70'}>
                                <td className="p-2">
                                  <input
                                    type="checkbox"
                                    checked={row.selected}
                                    onChange={e => updatePreviewRow(row.tempId, { selected: e.target.checked })}
                                    aria-label={`Include ${row.name}`}
                                  />
                                </td>
                                <td className="p-2 min-w-[170px]">
                                  <input
                                    type="text"
                                    value={row.name}
                                    onChange={e => updatePreviewRow(row.tempId, { name: e.target.value })}
                                    className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                                  />
                                </td>
                                <td className="p-2 min-w-[110px]">
                                  <input
                                    type="text"
                                    value={row.category}
                                    onChange={e => updatePreviewRow(row.tempId, { category: e.target.value })}
                                    className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[var(--brand-blue)] focus:outline-none"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="number"
                                    min="0"
                                    step="any"
                                    value={row.price}
                                    onChange={e => updatePreviewRow(row.tempId, { price: Math.max(0, Number(e.target.value) || 0) })}
                                    className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-[var(--brand-blue)] focus:outline-none"
                                  />
                                </td>
                                <td className="p-2 text-[11px] text-slate-600">
                                  {row.variants?.length ? (
                                    <span title={row.variants.map(v => `${v.name} ${money(v.price)}`).join(', ')}>
                                      <b className="text-[var(--brand-blue-hover)]">{row.variants.length} {(row.variantLabel || 'option').toLowerCase()}{row.variants.length === 1 ? '' : 's'}</b>
                                      <span className="block max-w-[180px] truncate">{row.variants.map(v => `${v.name} ${money(v.price)}`).join(' · ')}</span>
                                    </span>
                                  ) : !row.choices?.length ? <span className="text-slate-400">Single price</span> : null}
                                  {row.choices?.map(g => (
                                    <span key={g.name} className="block" title={formatChoiceGroup(g)}>
                                      <b className="text-[var(--brand-blue-hover)]">{g.options.length} {g.name.toLowerCase()}</b>
                                    </span>
                                  ))}
                                </td>
                                <td className="p-2">
                                  <input
                                    type="text"
                                    value={row.unit}
                                    onChange={e => updatePreviewRow(row.tempId, { unit: e.target.value })}
                                    className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[var(--brand-blue)] focus:outline-none"
                                  />
                                </td>
                                <td className="p-2">
                                  <input
                                    type="text"
                                    value={row.hsn || ''}
                                    onChange={e => updatePreviewRow(row.tempId, { hsn: e.target.value || undefined })}
                                    placeholder="—"
                                    className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[var(--brand-blue)] focus:outline-none"
                                  />
                                </td>
                                <td className="p-2">
                                  {isDup ? (
                                    <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Repeat</span>
                                  ) : updateIds.has(row.tempId) ? (
                                    <span className="inline-block rounded-full bg-[var(--brand-blue-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-blue-hover)]">Update</span>
                                  ) : (
                                    <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">New</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {importError && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                    <AlertCircle size={15} className="flex-none mt-0.5" />
                    <span>{importError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex flex-col gap-1.5 text-[11px] text-slate-500">
                    {importPreview && <span>{newImportCount} new · {updateIds.size} update{updateIds.size === 1 ? '' : 's'}{removeCount ? <b className="text-rose-700"> · {removeCount} will be removed</b> : null}</span>}
                    {importPreview && products.length > 0 && (
                      <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                        <input type="checkbox" checked={importReplaceAll} onChange={e => setImportReplaceAll(e.target.checked)} />
                        Remove old products not in this file <span className="font-normal text-slate-400">(past bills stay)</span>
                      </label>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={closeImportModal}
                      className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Close
                    </button>
                    {importPreview && (
                      <button
                        type="button"
                        disabled={importCount === 0}
                        onClick={confirmImportProducts}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white shadow-xs hover:bg-[var(--brand-blue-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Check size={14} />
                        <span>Import {importCount} Product{importCount === 1 ? '' : 's'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Mobile Drawer Backdrop */}
      {mobileMenu && (
        <button
          className="pos-mobile-scrim"
          onClick={() => setMobileMenu(false)}
          aria-label="Close menu"
        />
      )}

      {/* Toast Notification */}
      {/* Order details (owner view) */}
      {orderDetails && (() => {
        const o = orderDetails;
        const balance = Math.max(0, o.balanceDue ?? (o.total - o.paid));
        const isCustomOnly = o.items.length === 0 && Boolean(o.customisationDescription || o.customisationImage || o.customisationCharge);
        const itemCount = o.items.length + (isCustomOnly ? 1 : 0);
        const tabs = [
          { id: 'items', label: `Items (${itemCount})` },
          { id: 'custom', label: 'Customisation' },
          { id: 'payment', label: 'Payment' },
        ] as const;
        return (
          <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Order ${o.number}`} onClick={() => setOrderDetails(null)}>
            <div className="pos-modal-card w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl" onClick={e => e.stopPropagation()}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <b className="block text-base text-slate-900">{o.number}</b>
                  <small className="text-xs text-slate-500">
                    {o.customer || 'Walk-in'}{o.phone ? ` · ${o.phone}` : ''} · {new Date(o.date).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </small>
                  {o.deliveryDate && <small className="block text-xs font-bold text-blue-700">Delivery: {new Date(o.deliveryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</small>}
                </div>
                <button type="button" onClick={() => setOrderDetails(null)} aria-label="Close" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
              </div>

              <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="tablist">
                {tabs.map(t => (
                  <button key={t.id} type="button" role="tab" aria-selected={orderDetailsTab === t.id} onClick={() => setOrderDetailsTab(t.id)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition ${orderDetailsTab === t.id ? 'bg-[var(--brand-blue)] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                    {t.label}
                  </button>
                ))}
              </div>

              {orderDetailsTab === 'items' && (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {o.items.map((item, idx) => (
                    <div key={`${item.productId}:${idx}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                      <span className="min-w-0"><b className="block truncate text-slate-900">{item.name}</b><small className="text-xs text-slate-500">{item.quantity} × {money(item.price)}</small></span>
                      <b className="tabular-nums text-slate-900">{money(item.quantity * item.price)}</b>
                    </div>
                  ))}
                  {isCustomOnly && (
                    <button type="button" onClick={() => setOrderDetailsTab('custom')} className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm hover:bg-slate-50">
                      <span className="flex min-w-0 items-center gap-3">
                        {o.customisationImage && <img src={o.customisationImage} alt="" className="h-10 w-10 flex-shrink-0 rounded-md border border-slate-200 object-cover" />}
                        <span className="min-w-0">
                          <b className="block truncate text-slate-900">Custom order{o.customisationDescription ? ` – ${o.customisationDescription}` : ''}</b>
                          <small className="text-xs text-slate-500">1 × {money(o.customisationCharge || o.total)} · tap to see the design</small>
                        </span>
                      </span>
                      <b className="tabular-nums text-slate-900">{money(o.customisationCharge || o.total)}</b>
                    </button>
                  )}
                  {o.items.length === 0 && !isCustomOnly && <p className="px-3.5 py-6 text-center text-sm text-slate-500">No items on this order.</p>}
                  {o.note && <p className="px-3.5 py-2.5 text-xs text-slate-600"><b>Note:</b> {o.note}</p>}
                </div>
              )}

              {orderDetailsTab === 'custom' && (
                !o.customisationImage && !o.customisationDescription ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">No customisation on this order.</p>
                ) : (
                  <div className="space-y-3">
                    {o.customisationDescription && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Customer request</span>
                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-900">{o.customisationDescription}</p>
                      </div>
                    )}
                    {o.customisationImage && (
                      <div className="rounded-xl border border-slate-200 bg-white p-2">
                        <img src={o.customisationImage} alt="Customer reference design" className="mx-auto max-h-[55vh] w-auto rounded-lg object-contain" />
                        <div className="mt-2 flex justify-end">
                          <a href={o.customisationImage} download={`${o.number}-design.jpg`} className="pos-secondary-action"><Download size={14} /> Save image</a>
                        </div>
                      </div>
                    )}
                    {o.deliveryAddress && <p className="text-xs text-slate-600"><b>Deliver to:</b> {o.deliveryAddress}</p>}
                    {o.customisationCharge ? <p className="text-xs text-slate-600"><b>Customisation charge:</b> {money(o.customisationCharge)}</p> : null}
                  </div>
                )
              )}

              {orderDetailsTab === 'payment' && (
                <div className="space-y-2 rounded-xl border border-slate-200 px-4 py-3 text-sm">
                  <div className="flex justify-between"><span className="text-slate-500">Bill total</span><b className="tabular-nums">{money(o.total)}</b></div>
                  <div className="flex justify-between"><span className="text-slate-500">Paid ({o.method})</span><b className="tabular-nums text-emerald-700">{money(o.paid)}</b></div>
                  <div className="flex justify-between"><span className="text-slate-500">Balance due</span><b className={`tabular-nums ${balance > 0.01 ? 'text-amber-700' : 'text-emerald-700'}`}>{money(balance)}</b></div>
                  {o.status === 'void' && <p className="text-xs font-bold text-rose-700">Cancelled{o.voidReason ? ` · ${o.voidReason}` : ''}</p>}
                </div>
              )}

              <div className="mt-4 flex flex-wrap justify-end gap-2">
                {features.kot && (
                  <button type="button" className="pos-secondary-action" onClick={() => { try { printKitchenOrderTicket(o, { paperWidth, shopName: shop.name }); } catch (error) { setToast(error instanceof Error ? error.message : 'Could not open kitchen ticket.'); } }}>
                    <Printer size={14} /> Print KOT
                  </button>
                )}
                <button type="button" className="pos-primary-action" onClick={() => { setInvoiceViewer({ sale: o, mode: 'thermal', title: `Bill · ${o.number}` }); setOrderDetails(null); }}>
                  <Eye size={14} /> View bill
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {websiteOrderDetails && (
        <WebsiteOrderDetails
          order={websiteOrderDetails}
          money={money}
          onClose={() => setWebsiteOrderDetails(null)}
          onBill={() => { const o = websiteOrderDetails; setWebsiteOrderDetails(null); billWebsiteOrderInPos(o); }}
          onDelete={() => {
            const o = websiteOrderDetails;
            const id = String(o?.id || '');
            if (!id) return;
            void deleteWebsiteOrder(id, shortOrderNumber(o?.orderNumber || id), Number(o?.total || 0)).then(deleted => {
              if (deleted) setWebsiteOrderDetails(null);
            });
          }}
        />
      )}

      {collectBalanceSale && (
        <div
          className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget) setCollectBalanceSale(null); }}
        >
          <form
            onSubmit={settlePreorderBalance}
            role="dialog"
            aria-modal="true"
            aria-label="Collect preorder balance"
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Collect Preorder Balance</h3>
                <p className="text-slate-500">{collectBalanceSale.number} · {customerLabel(collectBalanceSale.customer)}</p>
              </div>
              <button type="button" onClick={() => setCollectBalanceSale(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <span className="block text-[10px] text-slate-500">Total</span>
                <b className="text-slate-900">{money(collectBalanceSale.total)}</b>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                <span className="block text-[10px] text-emerald-700">Paid</span>
                <b className="text-emerald-700">{money(collectBalanceSale.paid)}</b>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2">
                <span className="block text-[10px] text-amber-700">Balance</span>
                <b className="text-amber-700">{money(collectBalanceSale.balanceDue ?? Math.max(0, collectBalanceSale.total - collectBalanceSale.paid))}</b>
              </div>
            </div>
            <label className="block space-y-1">
              <span className="font-bold text-slate-700">Amount to collect now (₹)</span>
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                max={collectBalanceSale.balanceDue ?? Math.max(0, collectBalanceSale.total - collectBalanceSale.paid)}
                value={collectBalanceAmount}
                onChange={e => setCollectBalanceAmount(e.target.value === '' ? '' : Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 font-bold text-slate-900"
              />
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {['UPI', 'Cash', 'Card'].map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCollectBalanceMethod(m)}
                  className={`rounded-lg border py-2 font-bold ${collectBalanceMethod === m ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]' : 'border-slate-300 bg-white text-slate-700'}`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setCollectBalanceSale(null)} className="rounded-lg border border-slate-300 px-3 py-2 font-bold text-slate-700">Cancel</button>
              <button type="submit" className="rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white hover:bg-[var(--brand-blue-hover)]">Collect & Update Bill</button>
            </div>
          </form>
        </div>
      )}
      {optionsProduct && (
        <ItemOptionsModal product={optionsProduct} money={money} onAdd={chosen => addConfiguredLine(optionsProduct, chosen)} onClose={() => setOptionsProduct(null)} />
      )}
      {dayEndOpen && (
        <DayEndReportModal
          sales={sales}
          shopName={shop.name}
          money={money}
          onClose={() => setDayEndOpen(false)}
          onPrint={(body, day) => {
            try {
              printReportDocument(`Day-end ${day}`, body, { paperWidth });
              recordAudit('report.dayend', `Day-end report printed for ${day}`);
            } catch (error) {
              setToast(error instanceof Error ? error.message : 'Allow pop-ups to print the report.');
            }
          }}
        />
      )}
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </main>
  );
}
