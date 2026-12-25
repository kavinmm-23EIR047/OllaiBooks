import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle, ArrowDownToLine, BarChart3, Building2, CalendarClock, CheckCircle2, ClipboardList, Database,
  FilePlus2, LayoutDashboard, LifeBuoy, ListChecks, MessageCircle, Package, Plug, RefreshCw, Settings,
  ShieldCheck, TrendingUp, Truck, Users, Warehouse, X,
} from 'lucide-react';
import { ApiClient } from '@/lib/api-client';
import { capitalizeFirst } from '@/lib/text-case';
import {
  getPosSessionMode, signOutPosSession, upgradeOfflineSessionToOnline, applyServerSubscription,
  applyServerWorkspaceConfig, revokeWorkspaceAccess, checkLocalSubscription,
} from '@/lib/offline-auth';
import type { TenantAppConfig } from '@/lib/tenant-config';
import {
  loadOfflinePosData, requestPersistentStorage, saveOfflinePosData, unblockOfflinePosData,
  isOfflineVaultEncrypted, getOfflinePinHash, saveEncryptedCache, loadEncryptedCache,
  type OfflineStorageMode, type StoragePersistence,
} from '@/lib/offline-pos-storage';
import { getOfflineCache, clearOfflineCache } from '@/lib/offline-invoices';
import {
  parseCatalogImportFile, type CatalogImportParseResult, type ParsedCatalogRow,
} from '@/lib/catalog-import';
import {
  buildOrderBook, filterOrderBook, type OrderBookTab,
} from '@/lib/order-book';
import { buildOrdersCsv, exportOrdersPdfReport, scopeReportTitle } from '@/lib/order-export';
import type { PurchaseRecord } from '@/lib/purchase-bill';
import { requestPermission } from '@/lib/device-permissions';
import type { CalendarDelivery } from '@/components/pos/business-calendar';
import { importWebsiteOrdersFromFile, type ImportedWebsiteOrder } from '@/lib/website-order-import';
import {
  DEFAULT_BILL_SERIES, financialYearStart, nextBillNumber, seriesFromLastBill, type BillSeries,
} from '@/lib/bill-series';
import { EMPTY_BOOKS, booksCount, mergeBooks, type BusinessBooks } from '@/lib/business-books';
import { stockUse, unitCost, type RecipePart } from '@/lib/profit';
import { applyPurchaseToInventory, applySaleToInventory, reversePurchaseFromInventory, reverseSaleFromInventory, type InventoryItem } from '@/lib/inventory';
import type { AuditBillRow } from '@/components/pos/audit-bill-report';
import { restoreJsonFromLocalArchive } from '@/lib/local-backup';
import { buildBackupOffThread, type BuiltBackup } from '@/lib/backup-builder';
import {
  printKitchenOrderTicket, printInvoiceDocument, printKotAndBill, printA4ReportDocument,
  registerInvoiceViewer, websiteOrderToPrintableSale, type PrintableSale, type InvoiceTemplateId,
  type ThermalPaperWidth, buildInvoiceHtml,
} from '@/lib/print-documents';
import { buildAuditReportHtml } from '@/lib/audit-report';
import { checkConnectivity } from '@/lib/connectivity';
import { displayName } from '@/lib/display-name';
import { collectsGst, detectGstState, isInterstateGst, withIncludedGst } from '@/lib/gst-utils';
import { appendAudit, type AuditEntry, type AuditAction } from '@/lib/audit-trail';
import { useToasts } from '@/components/ui/pos-toast';
import {
  getDesktopBridge, updateRestart, isAndroidApp, saveMobileDocumentFile, listMobileDocumentFiles, safeSegment,
  type DesktopPaths, type CloudDbStatus, type MobileSavedFile,
} from '@/lib/native-app';
import { webCloudDb } from '@/lib/web-cloud-db';
import {
  billedPeriods, instalmentProblem, localDate, mergeLatest, nextPeriod, receiptProblem, receiptsOf,
  streamOfOrderType, withReceipts, type Instalment, type PaymentReceipt, type ServiceContract,
} from '@/lib/software-business';
import { useBusinessBooks } from './use-business-books';
import { useWhatsApp } from './use-whatsapp';
import { useWhatsAppAuto, withMergedAuto } from './use-whatsapp-auto';
import { isFailedWebsiteOrder, paymentAfterUpdate, withoutRetried } from '@/lib/failed-orders';
import { dueReminders } from '@/lib/whatsapp-messages';
import { sendKey } from '@/lib/whatsapp-automation';
import { useCurrentAppVersion } from '@/lib/app-version';
import { fetchFreshNativeDownloads } from '@/lib/native-download-client';
import {
  lineKeyOf, splitRemaining, describePayments,
  playNewOrderChime, optionRowsFrom, optionsFromRows, choiceDraftsFrom, choicesFromDrafts,
  choiceDraftProblems, formatChoiceGroup, type ChoiceDraft, type ConfiguredItem, type ItemOption,
  type OptionRow, type PaymentPart, type RunningTable,
} from './restaurant-tools';
import { useBillingKeys, focusBillSearch } from './use-billing-keys';
import { useLazy, useMemoWhile } from './stable';
import {
  numberHeldOrders, type Product, type LineItem, type Sale, type HeldOrder, type PendingWebsiteUpdate, type SalaryPayment,
  type PosReminder, type Shop, STORAGE_CONSENT_KEY, LEGACY_STORAGE_CONSENT_KEY,
  moveLegacyPurchaseProducts, canWriteDeviceFiles, safeHex, mixHex, BRAND_ACCENT, luminance,
  GSTIN_PATTERN, sanitizeIntDigits, customerLabel, resizeCustomisationImage, type WorkspaceItem,
  roundMoney, money, csvCell, makeId, getIndustryProfile,
} from './pos-shared';
import { ask, askText } from '@/components/ui/ask';
import { itemCount, t } from './language';

/**
 * All state and actions of the offline POS: data, billing, orders, sync, backup
 * and settings. The screens in sections/ and the popups in modals/ read what
 * they need from it through `pos`.
 */
export function useOfflinePos({ webMode = false }: { webMode?: boolean }) {
  const router = useRouter();
  const currentRoute = webMode ? '/web-offline' : '/offline-pos';
  const getCloudDbApi = React.useCallback(
    () => (getDesktopBridge()?.cloudDb ?? (webMode ? webCloudDb : undefined)),
    [webMode],
  );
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
  const [heldOrders, setHeldOrdersRaw] = React.useState<HeldOrder[]>([]);
  const setHeldOrders = React.useCallback((next: React.SetStateAction<HeldOrder[]>) => {
    setHeldOrdersRaw(current => numberHeldOrders(typeof next === 'function' ? next(current) : next));
  }, []);
  /** Number of the held bill now open, so holding it again keeps the same number. */
  const openHeldNo = React.useRef<number | null>(null);
  const nextHeldNo = () => openHeldNo.current ?? Math.max(0, ...heldOrders.map(order => order.no || 0)) + 1;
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
        ? displayName({ name: product.name, variantName: item?.variantName || item?.variant, weight: item?.weight || rawItem?.weight })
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
    return withoutRetried([...remoteWebsiteOrders, ...importedWebsiteOrders.filter(o => !remoteIds.has(o.id))]
      .map(o => enrichWebsiteOrder(o, products)));
  }, [remoteWebsiteOrders, importedWebsiteOrders, products, enrichWebsiteOrder]);
  /** Website orders that count. Failed ones are kept only as WhatsApp leads. */
  const realWebsiteOrders = React.useMemo(() => websiteOrders.filter(order => !isFailedWebsiteOrder(order)), [websiteOrders]);
  const [orderBookTab, setOrderBookTab] = React.useState<OrderBookTab>('all');
  const [orderSearch, setOrderSearch] = React.useState('');
  const [reminders, setReminders] = React.useState<PosReminder[]>([]);
  const [reminderTitle, setReminderTitle] = React.useState('');
  const [reminderDate, setReminderDate] = React.useState('');
  const [reminderNote, setReminderNote] = React.useState('');
  const [cart, setCart] = React.useState<LineItem[]>([]);
  const [tab, setTab] = React.useState<'dashboard' | 'billing' | 'website-orders' | 'shop-orders' | 'all-orders' | 'purchases' | 'inventory' | 'sales-report' | 'purchase-report' | 'products' | 'client-accounts' | 'contracts' | 'salary' | 'profit' | 'sop' | 'settings' | 'integrations' | 'whatsapp' | 'help'>('dashboard');
  const [purchases, setPurchases] = React.useState<PurchaseRecord[]>([]);
  const [salaryPayments, setSalaryPayments] = React.useState<SalaryPayment[]>([]);
  // Software companies: subscriptions and maintenance agreements invoiced every cycle
  const [contracts, setContracts] = React.useState<ServiceContract[]>([]);
  // Staff, attendance, expenses and SOP checklists
  const [books, setBooks] = React.useState<BusinessBooks>(EMPTY_BOOKS);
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
  const todayIsoDate = localDate(new Date());
  const [deliveryDate, setDeliveryDate] = React.useState('');
  const [customisationDescription, setCustomisationDescription] = React.useState('');
  const [customisationCharge, setCustomisationCharge] = React.useState('');
  const [customisationImage, setCustomisationImage] = React.useState('');
  const [advanceAmount, setAdvanceAmount] = React.useState<number | ''>('');
  const [collectBalanceSale, setCollectBalanceSale] = React.useState<Sale | null>(null);
  const [editPaymentSale, setEditPaymentSale] = React.useState<Sale | null>(null);
  // Order details window (owner view): items, customisation design, payment.
  const [orderDetails, setOrderDetails] = React.useState<Sale | null>(null);
  const [websiteOrderDetails, setWebsiteOrderDetails] = React.useState<any | null>(null);
  const [oldLastBill, setOldLastBill] = React.useState('');
  const [billFormatInput, setBillFormatInput] = React.useState(DEFAULT_BILL_SERIES.format);
  const [billStartNextInput, setBillStartNextInput] = React.useState('');
  const [importingOldBills, setImportingOldBills] = React.useState(false);
  // Billing: customer fields fold away unless needed (opens automatically for preorders).
  const [checkoutOpen, setCheckoutOpen] = React.useState(false);
  const [checkoutStep, setCheckoutStep] = React.useState<'customer' | 'delivery' | 'payment'>('payment');
  const [orderDetailsTab, setOrderDetailsTab] = React.useState<'items' | 'custom' | 'payment'>('items');
  const openOrderDetails = (sale: Sale) => {
    setOrderDetails(sale);
    setOrderDetailsTab(sale.customisationImage || sale.customisationDescription ? 'custom' : 'items');
  };
  const [collectBalanceMethod, setCollectBalanceMethod] = React.useState('UPI');
  const [collectBalanceAmount, setCollectBalanceAmount] = React.useState<number | ''>('');
  const [collectBalanceDate, setCollectBalanceDate] = React.useState(() => localDate(new Date()));
  const [collectBalanceReference, setCollectBalanceReference] = React.useState('');
  const collectBalanceSaleId = collectBalanceSale?.id;
  React.useEffect(() => {
    setCollectBalanceDate(localDate(new Date()));
    setCollectBalanceReference('');
  }, [collectBalanceSaleId]);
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
  /** The main server answers. Needed for website orders and the profile; not for the shop's own cloud. */
  const [serverOnline, setServerOnline] = React.useState(true);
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
    root.style.setProperty('--pos-scroll-thumb', mixHex(ink, '#ffffff', 0.7));
    root.style.setProperty('--pos-scroll-thumb-hover', mixHex(ink, '#ffffff', 0.45));
    root.style.setProperty('--pos-scroll-track', 'transparent');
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
  const cloudReplacementInProgress = React.useRef(false);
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
  const [autoPrintOnComplete, setAutoPrintOnComplete] = React.useState<'none' | 'bill' | 'kot-and-bill'>('bill');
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
    if (tabRestored.current) return;
    const valid = ['dashboard', 'billing', 'website-orders', 'shop-orders', 'all-orders', 'purchases', 'inventory', 'sales-report', 'purchase-report', 'products', 'client-accounts', 'contracts', 'salary', 'profit', 'sop', 'settings', 'integrations', 'help'] as const;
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

  const readRecentCustomers = useLazy(() => {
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
      const autoPrintDefaultVersion = localStorage.getItem('olaibooks_auto_print_default_version');
      if (savedTpl === 'thermal' || savedTpl === 'classic-gst' || savedTpl === 'modern-gst') setInvoiceTemplate(savedTpl);
      if (savedWidth === '80mm' || savedWidth === '58mm') setPaperWidth(savedWidth);
      if (!autoPrintDefaultVersion) {
        // The old default was "none". Migrate that default to the requested
        // one-click thermal bill flow while preserving an explicit KOT choice.
        setAutoPrintOnComplete(savedAuto === 'kot-and-bill' ? 'kot-and-bill' : 'bill');
        localStorage.setItem('olaibooks_auto_print_default_version', '2');
      } else if (savedAuto === 'none' || savedAuto === 'bill' || savedAuto === 'kot-and-bill') {
        setAutoPrintOnComplete(savedAuto);
      }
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
  const [newProdPurchaseDate, setNewProdPurchaseDate] = React.useState(localDate(new Date()));
  const [newProdPurchasePrice, setNewProdPurchasePrice] = React.useState<number | ''>('');
  const [newProdWeight, setNewProdWeight] = React.useState('');
  const [newProdExtra, setNewProdExtra] = React.useState('');
  const [newProdRecipe, setNewProdRecipe] = React.useState<RecipePart[]>([]);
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

    const probe = async () => {
      const { internet, server } = await checkConnectivity(process.env.NEXT_PUBLIC_API_URL || '/api/v1');
      setOnline(internet);
      setServerOnline(server);
    };

    void probe();
    const onOnline = () => { void probe(); };
    const onOffline = () => { setOnline(false); setServerOnline(false); };
    const probeTimer = window.setInterval(() => { void probe(); }, 15000);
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
      'client-accounts': industry.key === 'software',
      contracts: industry.key === 'software',
      salary: features.salary,
      profit: features.profit,
      sop: features.sop,
      settings: features.settings,
      integrations: features.websiteOrders,
    };
    if (allowedByTab[tab] === false) {
      setTab(features.billing ? 'billing' : 'dashboard');
    }
  }, [tab, features, industry.key]);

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
      setSalaryPayments(Array.isArray(data?.salaryPayments) ? data.salaryPayments as SalaryPayment[] : []);
      setContracts(Array.isArray(data?.contracts) ? data.contracts as ServiceContract[] : []);
      setBooks(mergeBooks(EMPTY_BOOKS, data?.books));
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

  const bookActions = useBusinessBooks({ books, setBooks, recordAudit, notify });

  React.useEffect(() => {
    if (activeTenantId) {
      loadTenantData(activeTenantId);
    }
  }, [activeTenantId, loadTenantData]);

  // 3. Auto-save State to IndexedDB on Changes (debounced to keep 10k+ bill counters responsive)
  const latestPosPayloadRef = React.useRef<Parameters<typeof saveOfflinePosData>[0] | null>(null);
  latestPosPayloadRef.current = { products, deletedProductIds, sales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt };
  React.useEffect(() => {
    if (!ready || !activeTenantId || loadedTenantId !== activeTenantId || storageLocked) return;
    const tenantToSave = activeTenantId;
    const flushSave = () => {
      if (!latestPosPayloadRef.current) return;
      saveOfflinePosData(latestPosPayloadRef.current, tenantToSave)
        .then(mode => setStorageMode(mode))
        .catch(error => notify('error', 'Device storage is full', error instanceof Error ? error.message : 'Free up space or export a backup so no bill is lost.'));
    };
    let timer: number | undefined;
    let idle: number | undefined;
    if (typeof window.requestIdleCallback === 'function') {
      idle = window.requestIdleCallback(flushSave, { timeout: 1000 });
    } else {
      timer = window.setTimeout(flushSave, 500);
    }
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return;
      if (idle !== undefined && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
      if (timer !== undefined) window.clearTimeout(timer);
      flushSave();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      if (idle !== undefined && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
      if (timer !== undefined) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [products, deletedProductIds, sales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt, ready, loadedTenantId, activeTenantId, storageLocked, notify]);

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
              const newPayment = paymentAfterUpdate(existing, upd);
              const nextPaymentStatus = newPayment || existing.paymentStatus;
              if (nextOrderStatus !== existing.orderStatus || nextPaymentStatus !== existing.paymentStatus) {
                statusChangedCount += 1;
                statusChangeSummaries.push(`${existing.orderNumber || existing.externalOrderId || id} -> ${[upd?.orderStatus, upd?.paymentStatus].filter(Boolean).join(' · ')}`);
              }
              byId.set(id, {
                ...existing,
                ...(upd?.orderStatus ? { orderStatus: upd.orderStatus } : {}),
                ...(newPayment ? { paymentStatus: newPayment } : {}),
                rawPayload: {
                  ...(existing.rawPayload && typeof existing.rawPayload === 'object' ? existing.rawPayload : {}),
                  ...(upd?.paymentMethod ? { paymentMethod: upd.paymentMethod } : {}),
                  ...(newPayment ? { paymentStatus: newPayment } : {}),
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
    if (!ready || loadedTenantId !== activeTenantId || posSessionMode !== 'online' || !serverOnline) return;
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
  }, [ready, loadedTenantId, activeTenantId, posSessionMode, serverOnline, refreshWebsiteOrders]);

  // Alert (sound + message) when a new website order comes in.
  const knownWebsiteOrders = React.useRef<{ tenant: string; ids: Set<string> } | null>(null);
  React.useEffect(() => {
    // Failed orders are not announced; one that goes through later is announced then.
    const ids = new Set(realWebsiteOrders.map(order => String(order.id)));
    const known = knownWebsiteOrders.current;
    if (known && known.tenant === activeTenantId) {
      const fresh = realWebsiteOrders.filter(order => !known.ids.has(String(order.id)) && String(order.orderStatus || 'PENDING').toUpperCase() === 'PENDING');
      if (fresh.length) {
        playNewOrderChime();
        notify('info', `${fresh.length} new website order${fresh.length === 1 ? '' : 's'}`, fresh.map(order => order.orderNumber || order.id).slice(0, 5).join(', '), {
          duration: 12000,
          action: { label: 'Open', onClick: () => { setTab('website-orders'); } },
        });
      }
    }
    knownWebsiteOrders.current = { tenant: activeTenantId, ids };
  }, [realWebsiteOrders, activeTenantId, notify]);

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
    list.sort((a, b) => {
      const aIsGeneral = a.toLowerCase() === 'general';
      const bIsGeneral = b.toLowerCase() === 'general';
      if (aIsGeneral !== bIsGeneral) return aIsGeneral ? -1 : 1;
      return a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
    });
    return ['All items', ...list];
  }, [activeProducts, industry.extraCategories, hiddenCategorySet]);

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
  const isSoftwareBilling = industry.key === 'software';
  const usesAdvancePayment = isPreorder || isSoftwareBilling;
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
  // Hiding GST on the printed bill must not remove it from the saved bill, reports and audit.
  const effectiveTaxRate = simpleGstOnly && !collectsGst(shop.gstRegistration) ? 0 : taxRate;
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
  const effectiveAdvance = usesAdvancePayment
    ? roundMoney(Math.min(total, Math.max(0, Number(advanceAmount || 0))))
    : total;
  const preorderBalance = usesAdvancePayment ? roundMoney(Math.max(0, total - effectiveAdvance)) : 0;
  const amountCollectedNow = usesAdvancePayment ? effectiveAdvance : total;
  const cashChange = typeof cashTendered === 'number' && cashTendered > 0 ? roundMoney(cashTendered - amountCollectedNow) : 0;
  const today = new Date().toDateString();
  const { todaySales, todayRevenue, averageBill } = React.useMemo(() => {
    const start = new Date(today).getTime();
    const end = new Date(today).setDate(new Date(today).getDate() + 1);
    const list = sales.filter(s => { const at = Date.parse(s.date); return at >= start && at < end && s.status !== 'void'; });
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
  // Totals and lists over every bill are worked out only while their screen is open,
  // so saving a bill does not make the next customer wait.
  const dashboardOpen = tab === 'dashboard';
  const orderBookOpen = dashboardOpen || tab === 'website-orders' || tab === 'shop-orders' || tab === 'all-orders';
  const { dashSales, dashRevenue, dashAverageBill } = useMemoWhile(dashboardOpen, () => {
    const list = sales.filter(s => s.status !== 'void' && inDashPeriod(s.date));
    const rev = list.reduce((sum, sale) => sum + sale.total, 0);
    return { dashSales: list, dashRevenue: rev, dashAverageBill: list.length ? rev / list.length : 0 };
  }, [sales, dashPeriod, today], { dashSales: [] as Sale[], dashRevenue: 0, dashAverageBill: 0 });
  const todayPaymentTotals = React.useMemo(() => dashSales.reduce<Record<string, number>>((totals, sale) => {
    const key = sale.method || 'Other';
    totals[key] = (totals[key] || 0) + sale.paid;
    return totals;
  }, {}), [dashSales]);
  const topSellingItems = React.useMemo(() => {
    const totals = new Map<string, { name: string; quantity: number; revenue: number }>();
    dashSales.forEach(sale => sale.items.forEach(item => {
      const existing = totals.get(item.productId) || { name: displayName(item), quantity: 0, revenue: 0 };
      existing.quantity += item.quantity;
      existing.revenue += item.quantity * item.price;
      totals.set(item.productId, existing);
    }));
    return Array.from(totals.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  }, [dashSales]);
  const storageChoice: 'local' | 'cloud' = webMode ? 'cloud' : (shop.cloudStorage ?? (cloudDb?.configured ? 'cloud' : 'local'));
  const syncMode: 'manual' | 'auto' = webMode ? 'auto' : (shop.cloudSync === 'auto' ? 'auto' : 'manual');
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
    if (!serverOnline || !authReady || posSessionMode !== 'offline') return;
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
  }, [serverOnline, authReady, posSessionMode]);

  React.useEffect(() => {
    if (!cloudAuto || !online || !ready || loadedTenantId !== activeTenantId || pendingCount === 0) return;
    const delay = Math.min(30000, syncAttempt === 0 ? 1000 : 1000 * 2 ** Math.min(syncAttempt, 5));
    const timer = window.setTimeout(() => { void syncPendingSales(); }, delay);
    return () => window.clearTimeout(timer);
  }, [cloudAuto, online, ready, loadedTenantId, activeTenantId, pendingCount, syncAttempt, syncPendingSales]);

  const orderBook = useMemoWhile(orderBookOpen, () => buildOrderBook(sales, websiteOrders), [sales, websiteOrders], [] as ReturnType<typeof buildOrderBook>);
  const liveSalesCount = React.useMemo(() => sales.reduce((n, s) => (s.deletedAt ? n : n + 1), 0), [sales]);
  const printAuditReport = (opts: { title: string; kind: 'sales' | 'purchase'; rows: AuditBillRow[]; from: string; to: string; financialYear?: string }) => {
    const { css, html } = buildAuditReportHtml({ ...opts, shop: auditShop });
    try { printA4ReportDocument(opts.title, css, html); }
    catch (error) { setToast(error instanceof Error ? error.message : 'Allow pop-ups to print the report.'); }
  };
  const auditShop = { name: shop.name, address: shop.address, phone: shop.phone, gstin: shop.gstin };
  const scopedOrderBook = React.useMemo(
    () => filterOrderBook(orderBook, { tab: 'all', query: '', dateScope: 'current-financial-year' }).filter(o => !(o.source === 'shop' && (o.raw as Sale)?.deletedAt)),
    [orderBook],
  );
  const failedOrderCount = React.useMemo(() => filterOrderBook(orderBook, { tab: 'failed', query: '', dateScope: 'current-financial-year' }).length, [orderBook]);
  const scopedWebsiteCount = React.useMemo(() => scopedOrderBook.filter(o => o.source === 'website').length, [scopedOrderBook]);
  const scopedShopCount = React.useMemo(() => scopedOrderBook.filter(o => o.source === 'shop').length, [scopedOrderBook]);
  // Typing stays instant: the 16k-order filter follows the search box in the background.
  const deferredOrderSearch = React.useDeferredValue(orderSearch);
  const visibleOrderBook = React.useMemo(
    () => filterOrderBook(orderBook, { tab: orderBookTab, query: deferredOrderSearch, dateScope: 'current-financial-year' }).filter(o => !(o.source === 'shop' && (o.raw as Sale)?.deletedAt)),
    [orderBook, orderBookTab, deferredOrderSearch],
  );
  const ORDERS_PAGE_SIZE = 50;
  const [orderPage, setOrderPage] = React.useState(0);
  React.useEffect(() => { setOrderPage(0); }, [orderBookTab, orderSearch]);
  const orderPageCount = Math.max(1, Math.ceil(visibleOrderBook.length / ORDERS_PAGE_SIZE));
  const safeOrderPage = Math.min(orderPage, orderPageCount - 1);
  const pagedOrderBook = visibleOrderBook.slice(safeOrderPage * ORDERS_PAGE_SIZE, (safeOrderPage + 1) * ORDERS_PAGE_SIZE);
  /** Open "⋯" menu of the orders table: row key + screen position. */
  const [orderMenu, setOrderMenu] = React.useState<{ key: string; x: number; y: number; up: boolean } | null>(null);
  const todayWebsiteOrders = React.useMemo(() => realWebsiteOrders.filter(order => new Date(order.orderDate || order.createdAt || 0).toDateString() === today), [realWebsiteOrders, today]);
  const dashWebsiteOrders = React.useMemo(() => realWebsiteOrders.filter(order => inDashPeriod(order.orderDate || order.createdAt || 0)), [realWebsiteOrders, dashPeriod]); // eslint-disable-line react-hooks/exhaustive-deps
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
        subtitle: sale.customisationDescription || sale.items.map(item => `${displayName(item)} × ${item.quantity}`).join(', ') || undefined,
        balanceDue: sale.balanceDue || 0,
        total: sale.total,
        itemCount: sale.items.reduce((n, item) => n + item.quantity, 0),
        source: 'shop' as const,
      })),
    ...realWebsiteOrders
      .filter(order => order?.deliveryDate && !/CANCEL/i.test(String(order.orderStatus || '')))
      .map(order => ({
        id: `web:${order.id}`,
        date: String(order.deliveryDate).slice(0, 10),
        title: `#${order.orderNumber || order.id} · ${order.customer?.name || 'Website customer'}`,
        subtitle: Array.isArray(order.items) ? order.items.map((item: any) => `${displayName(item)} × ${item.quantity}`).join(', ') : undefined,
        balanceDue: String(order.paymentStatus || '').toUpperCase() === 'PAID' ? 0 : Number(order.total) || 0,
        total: Number(order.total) || 0,
        itemCount: Array.isArray(order.items) ? order.items.reduce((n: number, item: any) => n + (Number(item.quantity) || 0), 0) : 0,
        source: 'website' as const,
      })),
  ], [sales, realWebsiteOrders]);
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

  const addToCart = (p: Product, count = 1) => {
    if (features.variants && (p.variants?.length || p.addons?.length || p.choices?.length)) {
      setOptionsProduct(p);
      return;
    }
    // One tap adds 0.1 kg of a weighed item; a typed amount (2*rice) is taken as it is.
    const step = count !== 1 ? count : p.stockUnit?.toLowerCase() === 'kg' ? 0.1 : 1;
    setCart(prev => {
      const existing = prev.find(item => item.productId === p.id && !item.lineId);
      if (existing) {
        return prev.map(item => item === existing ? { ...item, quantity: Math.round((item.quantity + step) * 1000) / 1000 } : item);
      }
      return [...prev, { productId: p.id, name: p.name, ...(p.weight ? { weight: p.weight, variant: p.weight } : {}), quantity: step, price: p.price, hsn: p.hsn, unit: p.stockUnit || 'pcs' }];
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

  /** Sets one cart line to a typed quantity (12 pcs, 0.75 kg). Zero removes it. */
  const setLineQuantity = (key: string, quantity: number) => {
    const next = Math.round(Math.min(99999, Math.max(0, Number(quantity) || 0)) * 1000) / 1000;
    setCart(prev => prev.map(item => (lineKeyOf(item) === key ? { ...item, quantity: next } : item)).filter(item => item.quantity > 0));
  };

  /** Empties the counter for the next customer. */
  const startNewBill = async () => {
    if (cart.length && !await ask(t('Start a new bill?'), { text: t('The items on this bill will be cleared. To keep them, use Hold (F3).'), yes: t('Start new bill'), no: t('Cancel') })) return;
    setCart([]); setCustomer(''); setPhone(''); setNote(''); setTableNumber(''); setCustomisationDescription(''); setCustomisationCharge(''); setCustomisationImage(''); setAdvanceAmount(''); setDeliveryDate(''); setCustomerAddress(''); setCustomerGstin(''); setCustomerState(''); setDiscount(0); setSplitParts([]); setCashTendered('');
    if (method === 'Split') setMethod('UPI');
    setBillingWebsiteOrderId(null); setBillingWebsiteOrderNumber(null); setMobileCartOpen(false); setTab('billing');
    focusBillSearch();
  };

  // Petpooja-style Hold / Running Tables & KOT helpers
  const holdCurrentBill = (printKotToo = false) => {
    if (!hasBillableItems) {
      notify('warning', 'Cart is empty', 'Add items before putting a bill on hold.');
      return;
    }
    const no = nextHeldNo();
    const label = (tableNumber.trim() ? `Table ${tableNumber.trim()}` : customer.trim()) || `${orderType} #${no}`;
    const held: HeldOrder = {
      id: makeId(),
      no,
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
      ...(usesAdvancePayment && advanceAmount !== '' ? { advanceAmount } : {}),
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
    openHeldNo.current = null;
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
    notify('success', t('Bill {n} is on hold', { n: no }), t('Tap it above the items to continue.'));
    focusBillSearch();
  };

  const resumeHeldOrder = (heldId: string) => {
    const target = heldOrders.find(h => h.id === heldId);
    if (!target) return;
    if (cart.length) {
      const autoNo = nextHeldNo();
      const autoHold: HeldOrder = {
        id: makeId(),
        no: autoNo,
        label: (tableNumber.trim() ? `Table ${tableNumber.trim()}` : customer.trim()) || `${orderType} #${autoNo}`,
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
        ...(usesAdvancePayment && advanceAmount !== '' ? { advanceAmount } : {}),
        items: cart,
        discount,
        discountMode,
        websiteOrderId: billingWebsiteOrderId || undefined,
      };
      setHeldOrders(prev => [autoHold, ...prev.filter(h => h.id !== heldId)]);
    } else {
      setHeldOrders(prev => prev.filter(h => h.id !== heldId));
    }
    openHeldNo.current = target.no ?? null;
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

  React.useEffect(() => { if (!cart.length) openHeldNo.current = null; }, [cart.length]);

  /** Removes a held bill at once. A slip is put right with Undo in the message, which is faster than a question every time. */
  const discardHeldOrder = (heldId: string) => {
    const held = heldOrders.find(h => h.id === heldId);
    if (!held) return;
    setHeldOrders(prev => prev.filter(h => h.id !== heldId));
    notify('info', t('Held bill {n} deleted', { n: held.no || '' }), `${itemCount(held.items.length)} · ${money(held.items.reduce((sum, item) => sum + item.price * item.quantity, 0))}`, {
      duration: 8000,
      action: { label: t('Undo'), onClick: () => setHeldOrders(prev => (prev.some(h => h.id === heldId) ? prev : [...prev, held])) },
    });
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
  const deleteSale = async (saleId: string) => {
    const target = sales.find(s => s.id === saleId);
    if (!target) return;
    const series = shop.billSeries || DEFAULT_BILL_SERIES;
    const targetDate = new Date(target.date);
    const sameFy = financialYearStart(targetDate) === financialYearStart(new Date());
    const others = () => [
      ...salesRef.current.filter(s => s.id !== saleId),
      ...issuedBillNumbers.current.filter(n => n.number !== target.number),
    ];
    const canReuse = () => sameFy && !Number.isNaN(targetDate.getTime()) && nextBillNumber(series, others(), targetDate) === target.number;
    const numberReusable = canReuse();
    if (!await ask(`Delete bill ${target.number} (${money(target.total)})?`, {
      danger: true,
      yes: 'Delete bill',
      no: 'Keep bill',
      text: numberReusable
        ? `It is your latest bill, so it is erased and your next bill will use number ${target.number} again.`
        : `Later bills already exist, so number ${target.number} cannot be used again and will be missing from your bill series.\n\nFor GST, Cancel is usually better: it keeps the number in history.`,
    })) return;
    // A sync may have changed the bills while the question was open.
    if (!salesRef.current.some(s => s.id === saleId) || canReuse() !== numberReusable) {
      notify('warning', 'Your bills just changed', 'Nothing was deleted. Please try again.');
      return;
    }
    purgedSaleIdsRef.current.add(saleId);
    savePurgedSaleIds(activeTenantId);
    if (numberReusable) releaseBillNumber(target.number);
    setSales(current => current.filter(s => s.id !== saleId));
    setInventory(current => reverseSaleFromInventory(current, target));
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
      if (!await ask(`Delete imported order ${label}?`, { text: 'It will be removed from this device.', yes: 'Delete order', danger: true })) return false;
      setImportedWebsiteOrders(current => current.filter(o => o.id !== orderId));
      setDeletedWebsiteOrderIds(prev => Array.from(new Set([...prev, orderId])).slice(-5000));
      notify('success', `Order ${label} deleted`, 'Removed from the imported orders on this device.');
      return true;
    }

    const amountHint = typeof totalAmount === 'number' && Number.isFinite(totalAmount) ? ` (${money(totalAmount)})` : '';
    if (!await ask(`Delete website order ${label}${amountHint}?`, { text: 'It will be removed from Website Orders and All Orders.', yes: 'Delete order', danger: true })) return false;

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

    if (!serverOnline || posSessionMode !== 'online') {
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
  }, [activeTenantId, money, notify, serverOnline, posSessionMode, recordAudit]);

  const [selectedWebsiteOrderIds, setSelectedWebsiteOrderIds] = React.useState<string[]>([]);
  const deleteWebsiteOrdersBatch = React.useCallback(async (orderIds: string[], description: string) => {
    const uniqueIds = Array.from(new Set(orderIds.map(String))).filter(Boolean);
    if (!uniqueIds.length) return;
    if (!await ask(`Delete ${uniqueIds.length} ${description}?`, { text: 'They will be removed from this device and from your cloud.', yes: `Delete ${uniqueIds.length}`, danger: true })) return;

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

    if (syncedIds.length && serverOnline && posSessionMode === 'online') {
      await Promise.allSettled(syncedIds.map(id => ApiClient.delete(`/orders/${id}`)));
    } else if (syncedIds.length) {
      setPendingWebsiteUpdates(prev => [
        ...prev.filter(item => !removeSet.has(String(item.orderId))),
        ...syncedIds.map(orderId => ({ id: makeId(), orderId, deleteOrder: true, createdAt: new Date().toISOString() })),
      ]);
    }
    notify('success', `${uniqueIds.length} website order${uniqueIds.length === 1 ? '' : 's'} deleted`, 'Removed from Website Orders and synced to Setting Cloud.');
  }, [activeTenantId, notify, serverOnline, posSessionMode, recordAudit]);

  const voidSale = async (saleId: string) => {
    const target = sales.find(s => s.id === saleId);
    if (!target || target.status === 'void') return;
    const reason = await askText(`Cancel bill ${target.number} (${money(target.total)})?`, {
      text: 'It stays in history but is not counted in sales.', label: 'Reason', placeholder: 'Why is it cancelled?',
      choices: ['Wrong items', 'Customer changed their mind', 'Wrong payment', 'Test bill'], yes: 'Cancel bill', no: 'Keep bill', danger: true,
    });
    if (!reason) return;
    // A sync may have cancelled or removed it while the question was open.
    if (!salesRef.current.some(s => s.id === saleId && s.status !== 'void')) return;
    const at = new Date().toISOString();
    setSales(current => current.map(s => s.id === saleId ? { ...s, status: 'void', voidReason: reason.trim(), voidedAt: at, sync: 'pending' } : s));
    setInventory(current => reverseSaleFromInventory(current, target));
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

    if (!serverOnline || posSessionMode !== 'online') {
      setPendingWebsiteUpdates(prev => [...prev, { id: makeId(), orderId, orderStatus, paymentStatus, createdAt: new Date().toISOString() }]);
      notify('offline', 'Order updated locally', 'Saved on this device. It will be sent when the server is reachable.');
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
  }, [activeTenantId, serverOnline, posSessionMode, notify]);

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
      const catalog = (latestPosPayloadRef.current?.products || []) as Product[];
      const catalogStock = new Map(((latestPosPayloadRef.current?.inventory || []) as InventoryItem[]).map(item => [item.id, item]));
      // The website has its own product ids, so match by name when the id is not ours.
      const matchProduct = (item: { productId?: unknown; name: string }) => catalog.find(p => p.id === item.productId)
        || catalog.filter(p => item.name.toLowerCase().startsWith(p.name.trim().toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0];
      // The size is part of the website item name, e.g. "Black Forest (1kg)".
      const sizeOf = (product: Product | undefined, name: string) => (product?.variants || []).filter(v => name.toLowerCase().includes(v.name.trim().toLowerCase())).sort((a, b) => b.name.length - a.name.length)[0]?.name;
      const exactTotal = Number(printable.total || 0);
      const total = Math.round(exactTotal);
      bill = {
        id: makeId(),
        number,
        date: at.toISOString(),
        customer: printable.customer || 'Website customer',
        phone: printable.phone || '',
        items: printable.items.map(item => {
          const product = matchProduct(item);
          const cost = unitCost(product, { variant: sizeOf(product, item.name) }, catalogStock);
          return {
            productId: product?.id || String(item.productId || makeId()),
            name: item.name,
            quantity: Number(item.quantity) || 1,
            price: Number(item.price) || 0,
            ...(item.hsn ? { hsn: item.hsn } : {}),
            ...(item.unit ? { unit: item.unit } : {}),
            ...(cost === undefined ? {} : { cost }),
          };
        }),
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
      if (features.recipes) {
        const sized = newBill.items.map(item => ({ ...item, variant: sizeOf(catalog.find(p => p.id === item.productId), item.name) }));
        setInventory(current => applySaleToInventory(current, newBill, stockUse(sized, catalog)));
      }
      void saveInvoiceToLaptop(newBill);
    }
    setInvoiceViewer({ sale: bill, mode: 'thermal', title: `Bill · ${bill.number}` });
    if (isImportedOrderId(orderId)) return;

    // Website order marked as invoiced locally; Main Cloud does not store invoices.
    if (isImportedOrderId(orderId)) return;
    notify('success', `Bill ${bill.number} ready`, 'Saved on this device (and Setting Cloud if connected).');
  }, [invoiceTemplate, notify, shop.billSeries, features.recipes]); // eslint-disable-line react-hooks/exhaustive-deps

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
        name: displayName({ name: item.name || matched?.name || 'Website item', variantName: item.variantName || item.variant, weight: item.weight || matched?.weight }),
        quantity: Number(item.quantity || 1),
        price: Number(item.unitPrice ?? item.price ?? matched?.price ?? 0),
        ...(item.variantName || item.variant || item.weight || matched?.weight ? { variant: item.variantName || item.variant || item.weight || matched?.weight } : {}),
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
  /** Bookings and client invoices always need the customer; counter bills only when the shop asks for it in Settings. */
  const customerRequired = usesAdvancePayment || Boolean(shop.requireCustomer);

  /** Opens the payment popup with the cursor on the first thing that still needs input. */
  const openCheckout = (step?: 'customer' | 'delivery' | 'payment') => {
    const digits = phone.replace(/\D/g, '').length;
    const customerMissing = customerRequired ? !customer.trim() || digits < 10 : digits > 0 && digits < 10;
    setCheckoutStep(step
      || (customerMissing || !customerGstinValid ? 'customer'
        : isPreorder && !deliveryDate ? 'delivery'
        : 'payment'));
    setCheckoutOpen(true);
  };

  /** One press: saves the bill as fully paid by the chosen method and prints it. Opens the popup when something is missing. */
  const quickSale = () => {
    if (!hasBillableItems) { notify('warning', 'No items yet', 'Add an item first.'); return; }
    const digits = phone.replace(/\D/g, '').length;
    const customerMissing = customerRequired ? !customer.trim() || digits < 10 : digits > 0 && digits < 10;
    if (usesAdvancePayment || method === 'Split' || customerMissing || !customerGstinValid) { openCheckout(); return; }
    void finishSale({ print: true });
  };

  const finishSale = async (options?: { print?: boolean }) => {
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
    // Each line keeps its cost of today, so later price changes don't alter old profit.
    const stockById = new Map(inventory.map(item => [item.id, item]));
    const productById = new Map(products.map(item => [item.id, item]));
    const billedItems = cart.map(line => {
      const cost = unitCost(productById.get(line.productId), line, stockById);
      return cost === undefined ? line : { ...line, cost };
    });
    const sale: Sale = {
      id: makeId(),
      number,
      date,
      ...(isPreorder ? { orderDate: todayIsoDate, deliveryDate } : {}),
      customer: customer.trim() || 'Walk-in customer',
      phone: phone.trim(),
      items: billedItems,
      subtotal,
      discount: discountAmount,
      taxRate: taxEnabled ? taxRate : 0,
      gst,
      ...(taxInclusive ? { taxInclusive: true } : {}),
      total,
      paid: amountCollectedNow,
      ...(amountCollectedNow > 0 ? { paymentDate: localDate(date) } : {}),
      ...(usesAdvancePayment ? { advanceAmount: effectiveAdvance, balanceDue: preorderBalance } : {}),
      method: amountCollectedNow === 0 ? 'Unpaid (Book)' : isSplit ? 'Split' : method,
      ...(isSplit && amountCollectedNow > 0 ? { payments: splitParts } : {}),
      // Part-paid bills keep every payment with its own date, starting with this one.
      ...(usesAdvancePayment && amountCollectedNow > 0 ? {
        receipts: (isSplit ? splitParts.filter(part => part.amount > 0) : [{ method, amount: amountCollectedNow }]).map(part => ({
          id: makeId(), date: localDate(date), amount: roundMoney(part.amount), method: part.method, recordedBy: auditActor, recordedAt: date,
        })),
      } : {}),
      ...(isSoftwareBilling ? { workStream: streamOfOrderType(orderType) } : {}),
      note: note.trim(),
      pickup: deliveryDate || pickup,
      orderType,
      ...(features.tables && tableNumber.trim() ? { tableNumber: tableNumber.trim() } : {}),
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
    // Products have no stock of their own; a recipe uses stock items instead.
    const saleStockUse = features.recipes ? stockUse(sale.items, products) : [];
    const nextInventory = applySaleToInventory(inventory, sale, saleStockUse);
    const nextProducts = products;

    const persistSale = () => {
      void saveOfflinePosData({ products: nextProducts, deletedProductIds, sales: nextSales, purchases, salaryPayments, contracts, books, inventory: nextInventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId)
        .then(mode => setStorageMode(mode))
        .catch(error => notify('error', 'This bill wasn’t saved', error instanceof Error ? error.message : 'Device storage refused the bill. Free some space and try again.'));
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(persistSale, { timeout: 1000 });
    } else {
      window.setTimeout(persistSale, 250);
    }

    // Functional update: keeps any bill saved meanwhile (e.g. a website order).
    setSales(current => [sale, ...current.filter(s => s.id !== sale.id)]);
    setProducts(nextProducts);
    setInventory(current => applySaleToInventory(current, sale, saleStockUse));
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
    // "Save & print" prints even when automatic printing is off in Settings; "Save, no print" never does.
    const printMode = options?.print === false ? 'none' : options?.print && autoPrintOnComplete === 'none' ? 'bill' : autoPrintOnComplete;
    // A printed bill needs no popup: the screen is free for the next customer at once.
    // Phones show the bill itself, with its own print and share buttons.
    if (printMode === 'none') setCompletedSale(sale);
    const saveInvoiceInBackground = () => { void saveInvoiceToLaptop(sale); };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(saveInvoiceInBackground, { timeout: 3000 });
    } else {
      window.setTimeout(saveInvoiceInBackground, 1000);
    }

    if (linkedWebsiteId && isImportedOrderId(linkedWebsiteId)) {
      patchImportedOrder(linkedWebsiteId, { orderStatus: 'DELIVERED', paymentStatus: 'PAID' });
    } else if (linkedWebsiteId) {
      setWebsiteOrders(current => {
        const next = current.map(o => o.id === linkedWebsiteId ? { ...o, orderStatus: 'DELIVERED', paymentStatus: 'PAID' } : o);
        void saveEncryptedCache('website-orders', { items: next, savedAt: new Date().toISOString() }, activeTenantId).catch(() => undefined);
        return next;
      });
      if (serverOnline && posSessionMode === 'online') {
        void ApiClient.patch(`/orders/${linkedWebsiteId}/status`, { orderStatus: 'DELIVERED', paymentStatus: 'PAID' })
          .then(() => refreshWebsiteOrders())
          .catch(() => undefined);
      } else {
        setPendingWebsiteUpdates(prev => [...prev, { id: makeId(), orderId: linkedWebsiteId, orderStatus: 'DELIVERED', paymentStatus: 'PAID', createdAt: date }]);
      }
    }
    notify(
      'success',
      isPreorder ? `Pre-order ${number} booked` : isSoftwareBilling ? `Client invoice ${number} saved` : t('Bill {n} saved', { n: number }),
      usesAdvancePayment
        ? `Total ${money(total)} · Paid ${money(amountCollectedNow)} · Balance ${money(preorderBalance)}`
        : `${money(total)} · ${effectiveMethodLabel}`,
      { duration: 2600 },
    );
    const printAfterBilling = () => {
      if (printMode === 'bill') {
        try {
          printInvoiceDocument(sale, shop, { template: 'thermal', paperWidth });
        } catch (err) {
          setCompletedSale(sale);
          setToast(err instanceof Error ? err.message : 'Allow pop-ups to auto-print bill.');
        }
      } else if (printMode === 'kot-and-bill') {
        try {
          printKotAndBill(sale, shop, { paperWidth });
        } catch (err) {
          setCompletedSale(sale);
          setToast(err instanceof Error ? err.message : 'Allow pop-ups to auto-print KOT & bill.');
        }
      }
    };
    saleInProgress.current = false;
    setSavingSale(false);
    // Release the billing lock before opening the print window. Printing must
    // stay in the click call stack so browsers/Electron keep the user gesture,
    // while persistence and PDF generation remain off the critical path.
    if (printMode !== 'none') printAfterBilling();
    focusBillSearch();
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
    const at = new Date();
    const receivedOn = collectBalanceDate || localDate(at);
    if (receivedOn > localDate(at)) {
      notify('warning', 'Check the payment date', 'A payment can’t be dated in the future.');
      return;
    }
    const receipt: PaymentReceipt = {
      id: makeId(), date: receivedOn, amount: collected, method: collectBalanceMethod,
      ...(collectBalanceReference.trim() ? { reference: collectBalanceReference.trim() } : {}),
      recordedBy: auditActor, recordedAt: at.toISOString(),
    };
    const updatedSale: Sale = {
      ...withReceipts(collectBalanceSale, [...receiptsOf(collectBalanceSale), receipt]),
      customer: customerLabel(collectBalanceSale.customer),
      sync: 'pending',
    };
    const nextBalance = updatedSale.balanceDue || 0;
    const nextSales = sales.map(s => (s.id === collectBalanceSale.id ? updatedSale : s));
    const nextAudit = appendAudit(auditLog, {
      action: 'sale.updated',
      summary: `Balance payment ${money(collected)} via ${collectBalanceMethod} (received ${receivedOn}) on ${collectBalanceSale.number} (Balance left: ${money(nextBalance)})`,
      actor: auditActor,
      ref: collectBalanceSale.number,
      amount: collected,
    });
    const mode = await saveOfflinePosData({ products, deletedProductIds, sales: nextSales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
    setStorageMode(mode);
    setSales(nextSales);
    setAuditLog(nextAudit);
    setCollectBalanceSale(null);
    setCollectBalanceAmount('');
    setCompletedSale(updatedSale);
    notify('success', `Collected ${money(collected)}`, nextBalance === 0 ? `${updatedSale.number} is now fully paid.` : `Remaining balance: ${money(nextBalance)}.`);
  };

  /** Saves a bill's full payment history and its planned instalments. */
  const saveEditedPayment = async (saleId: string, receipts: PaymentReceipt[], instalments: Instalment[]) => {
    const target = sales.find(sale => sale.id === saleId);
    if (!target) return;
    const problem = receiptProblem(target.total, receipts, localDate(new Date())) || instalmentProblem(target.total, instalments);
    if (problem) { notify('warning', 'Check the payments', problem); return; }
    const at = new Date().toISOString();
    const before = new Map(receiptsOf(target).map(item => [item.id, item]));
    const same = (a: PaymentReceipt, b: PaymentReceipt) => a.amount === b.amount && a.date === b.date && a.method === b.method
      && (a.reference || '') === (b.reference || '') && (a.note || '') === (b.note || '');
    // Only entries that really changed are stamped with who changed them.
    const stamped = receipts.map(item => {
      const old = before.get(item.id);
      return old && same(old, item) ? old : { ...item, amount: roundMoney(item.amount), recordedBy: auditActor, recordedAt: at };
    });
    const describe = (item: PaymentReceipt) => `${money(item.amount)} ${item.method} ${item.date}`;
    const keptIds = new Set(stamped.map(item => item.id));
    const changes = [
      ...stamped.filter(item => !before.has(item.id)).map(item => `added ${describe(item)}`),
      ...stamped.filter(item => before.has(item.id) && !same(before.get(item.id)!, item)).map(item => `changed ${describe(before.get(item.id)!)} to ${describe(item)}`),
      ...Array.from(before.values()).filter(item => !keptIds.has(item.id)).map(item => `removed ${describe(item)}`),
    ];
    if (JSON.stringify(target.instalments || []) !== JSON.stringify(instalments)) changes.push(instalments.length ? `instalment plan: ${instalments.map(i => `${i.label} ${money(i.amount)} by ${i.dueDate}`).join(', ')}` : 'instalment plan removed');
    if (!changes.length) { setEditPaymentSale(null); return; }
    const updatedSale: Sale = { ...withReceipts(target, stamped), instalments, sync: 'pending' };
    if (!instalments.length) delete updatedSale.instalments;
    const nextSales = sales.map(sale => sale.id === saleId ? updatedSale : sale);
    const nextAudit = appendAudit(auditLog, {
      action: 'sale.updated',
      summary: `${target.number} payments: ${changes.join('; ')} · balance ${money(updatedSale.balanceDue || 0)}`,
      actor: auditActor,
      ref: target.number,
      amount: updatedSale.paid,
    });
    const mode = await saveOfflinePosData({ products, deletedProductIds, sales: nextSales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
    setStorageMode(mode);
    setSales(nextSales);
    setAuditLog(nextAudit);
    setOrderDetails(current => current?.id === saleId ? updatedSale : current);
    setEditPaymentSale(null);
    notify('success', 'Payments updated', `${target.number} · Paid ${money(updatedSale.paid)} · Balance ${money(updatedSale.balanceDue || 0)}.`);
  };

  /** Adds or updates a subscription / maintenance agreement. */
  const saveContract = (input: Omit<ServiceContract, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
    const at = new Date().toISOString();
    const existing = input.id ? contracts.find(item => item.id === input.id) : undefined;
    const record: ServiceContract = { ...existing, ...input, id: existing?.id || makeId(), createdAt: existing?.createdAt || at, updatedAt: at };
    setContracts(current => (existing ? current.map(item => item.id === record.id ? record : item) : [record, ...current]));
    recordAudit('contract.saved', `${record.client} · ${record.title} · ${money(record.amount)} ${record.cycle} · ${record.status}`, { ref: record.id, amount: record.amount });
    notify('success', existing ? 'Agreement updated' : 'Agreement added', `${record.client} · ${record.title}`);
  };

  /** Kept as a marked record, so the deletion also reaches the client's other devices. */
  const deleteContract = (id: string) => {
    const target = contracts.find(item => item.id === id);
    if (!target) return;
    const at = new Date().toISOString();
    setContracts(current => current.map(item => item.id === id ? { ...item, deletedAt: at, updatedAt: at } : item));
    recordAudit('contract.deleted', `Removed ${target.client} · ${target.title}`, { ref: id, amount: target.amount });
    notify('info', 'Agreement removed', 'Invoices already made from it are kept.');
  };

  /** Loads the next period of an agreement into billing. It counts as billed once the invoice is saved. */
  const billContract = async (contract: ServiceContract) => {
    if (cart.length && !await ask('Start this invoice?', { text: 'The items in the current invoice will be cleared.', yes: 'Start invoice' })) return;
    const period = nextPeriod(contract, billedPeriods(sales).get(contract.id) || 0);
    const label = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    setCart([{
      productId: contract.id, lineId: `contract:${contract.id}`, contractId: contract.id,
      name: `${contract.title} (${label(period.from)} – ${label(period.to)})`,
      quantity: 1, price: contract.amount, unit: 'nos',
    }]);
    setCustomer(contract.client);
    setPhone(contract.phone);
    setCustomerGstin(contract.gstin || '');
    setCustomerState('');
    setCustomerAddress('');
    setNote('');
    setDiscount(0);
    setAdvanceAmount('');
    setSplitParts([]);
    setCashTendered('');
    setBillingWebsiteOrderId(null);
    setBillingWebsiteOrderNumber(null);
    setOrderType(industry.orderTypes.find(type => streamOfOrderType(type) === contract.kind) || (contract.kind === 'subscription' ? 'Subscription renewal' : 'Support / maintenance'));
    setTab('billing');
  };

  const saveSalaryPayment = async (input: Omit<SalaryPayment, 'id' | 'createdAt'>) => {
    const record: SalaryPayment = { ...input, id: makeId(), createdAt: new Date().toISOString() };
    const nextSalaryPayments = [record, ...salaryPayments];
    const nextAudit = appendAudit(auditLog, {
      action: 'salary.recorded',
      summary: `Salary paid to ${record.employeeName}: ${money(record.amount)} on ${record.paymentDate}`,
      actor: auditActor,
      ref: record.id,
      amount: record.amount,
    });
    const mode = await saveOfflinePosData({ products, deletedProductIds, sales, purchases, salaryPayments: nextSalaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
    setStorageMode(mode);
    setSalaryPayments(nextSalaryPayments);
    setAuditLog(nextAudit);
    notify('success', 'Salary payment saved', `${record.employeeName} · ${money(record.amount)}.`);
  };

  const deleteSalaryPayment = async (salaryId: string) => {
    const target = salaryPayments.find(payment => payment.id === salaryId);
    if (!target) return;
    const deletedAt = new Date().toISOString();
    // Marked, not dropped: otherwise the cloud copy would bring the payment back.
    const nextSalaryPayments = salaryPayments.map(payment => payment.id === salaryId ? { ...payment, deletedAt } : payment);
    const nextAudit = appendAudit(auditLog, {
      action: 'salary.deleted',
      summary: `Removed salary payment for ${target.employeeName}: ${money(target.amount)}`,
      actor: auditActor,
      ref: target.id,
      amount: target.amount,
    });
    const mode = await saveOfflinePosData({ products, deletedProductIds, sales, purchases, salaryPayments: nextSalaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
    setStorageMode(mode);
    setSalaryPayments(nextSalaryPayments);
    setAuditLog(nextAudit);
    notify('info', 'Salary payment removed', target.employeeName);
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setNewProdName('');
    setNewProdCategory(industry.key === 'salon' ? 'Services' : industry.key === 'software' ? 'Software Services' : industry.key === 'restaurant' ? 'Menu' : industry.key === 'bakery' ? 'Bakery' : 'General');
    setNewProdPrice('');
    setNewProdStock(50);
    setNewProdTracksStock(false);
    setNewProdHsn('');
    setNewProdEmoji('🏷️');
    setNewProdUnit('pcs');
    setNewProdPurchaseDate(localDate(new Date()));
    setNewProdPurchasePrice('');
    setNewProdWeight('');
    setNewProdExtra('');
    setNewProdRecipe([]);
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
    setNewProdRecipe(product.recipe || []);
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

    const recipeParts = newProdRecipe.filter(part => part.inventoryId && part.quantity > 0);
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
        recipe: recipeParts.length ? recipeParts : undefined,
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
      ...(recipeParts.length ? { recipe: recipeParts } : {}),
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
        { products: nextProducts, deletedProductIds: nextDeletedIds, sales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt },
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
      const mode = await saveOfflinePosData({ products: nextProducts, deletedProductIds, sales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt }, activeTenantId);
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

  /** Bills with their GST, for every report. Use `sales` for changing or saving a bill. */
  const readReportSales = useLazy(() => sales.map(sale => withIncludedGst(sale, shop.gstRegistration)), [sales, shop.gstRegistration]);

  // Export Sales Report to CSV (Excel / Sheets)
  const exportSales = () => {
    const header = [
      'Invoice no.', 'Date (ISO)', 'Order Date', 'Delivery Date', 'Customer', 'Phone', 'Address', 'Customisation', 'Items Breakdown',
      'Subtotal (INR)', 'Discount (INR)', 'GST Rate (%)', 'GST Amount (INR)',
      'Grand Total (INR)', 'Advance / Paid (INR)', 'Balance Due (INR)', 'Payment Method', 'Order Type', 'Table', 'Pickup / Appointment', 'Notes', 'Sync Status'
    ];
    const rows = readReportSales().map(s => [
      s.number, s.date, s.orderDate || localDate(s.date), s.deliveryDate || '', s.customer, s.phone,
      s.deliveryAddress || s.customerAddress || '', s.customisationDescription || '',
      s.items.map(i => `${displayName(i)} (Qty ${i.quantity} @ ₹${i.price})`).join('; '),
      s.subtotal, s.discount, s.taxRate, s.gst, s.total, s.paid,
      s.balanceDue ?? Math.max(0, roundMoney(s.total - s.paid)),
      s.method, s.orderType || '', s.tableNumber || '', s.pickup || '', s.note, s.sync
    ]);
    const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
    download(`olaibooks-sales-${activeTenantId}-${localDate(new Date())}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
    setToast('Sales CSV exported for Excel / Google Sheets');
  };

  // Export active Orders tab (Shop / Website / All) to Excel CSV
  const exportOrderTabCsv = () => {
    if (!visibleOrderBook.length) {
      setToast('No orders to export in this view');
      return;
    }
    const csv = buildOrdersCsv(visibleOrderBook.map(entry => (entry.source === 'shop' ? { ...entry, raw: withIncludedGst(entry.raw as Sale, shop.gstRegistration) } : entry)));
    const dateStamp = localDate(new Date());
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
    download(`olaibooks-catalog-${activeTenantId}-${localDate(new Date())}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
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
Device Screen Guard Installation,Services,299,999,service,2026-11-25,80,,Tempered Glass + Fit,998719`;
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

  const confirmImportProducts = async () => {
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
    if (removed.length && !await ask(`Remove ${removed.length} product${removed.length === 1 ? '' : 's'}?`, { text: `${removed.length === 1 ? 'It is' : 'They are'} not in this file. Past bills stay unchanged.`, yes: 'Remove and import', danger: true })) return;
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
      { products, deletedProductIds, sales, purchases: nextPurchases, salaryPayments, contracts, books, inventory: nextInventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt },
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
  }, [products, deletedProductIds, sales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt, activeTenantId, auditActor, notify]);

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
      { products, deletedProductIds, sales, purchases: nextPurchases, salaryPayments, contracts, books, inventory: nextInventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog: nextAudit, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt },
      activeTenantId,
    );
    setStorageMode(mode);
    setPurchases(nextPurchases);
    if (nextInventory !== inventory) setInventory(nextInventory);
    setAuditLog(nextAudit);
    notify('info', 'Purchase removed', target.shopName);
  }, [products, deletedProductIds, sales, purchases, salaryPayments, contracts, books, inventory, heldOrders, pendingWebsiteUpdates, shop, taxEnabled, taxRate, auditLog, reminders, cloudBackupAt, lastSyncedAt, lastBackupAt, activeTenantId, auditActor, notify]);

  const handleInventoryChange = React.useCallback((next: InventoryItem[], summary: string) => {
    setInventory(next);
    recordAudit('stock.moved', summary);
  }, [recordAudit]);

  // Full Device Backup & Restore (JSON)
  const backupData = () => ({ tenantId: activeTenantId, shop, products, deletedProductIds, deletedWebsiteOrderIds, sales, purchases, salaryPayments, contracts, books, inventory, reminders, heldOrders, pendingWebsiteUpdates, websiteOrders: remoteWebsiteOrders, importedWebsiteOrders, taxEnabled, taxRate, auditLog, lastSyncedAt, cloudBackupAt });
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
  const pushToOwnDatabase = React.useCallback(async (manual = false, cloudSettings?: { salaryPayments?: unknown; contracts?: unknown; books?: unknown } | null): Promise<boolean> => {
    if (cloudReplacementInProgress.current) return false;
    if (storageChoice === 'local') {
      if (manual) notify('info', 'Local device only mode', 'Switch to Local + Cloud in Backup & Help to upload to Setting Cloud.');
      return false;
    }
    const api = getCloudDbApi();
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
      const salaryToSend = mergeLatest(salaryPayments, cloudSettings?.salaryPayments);
      const contractsToSend = mergeLatest(contracts, cloudSettings?.contracts);
      const booksToSend = mergeBooks(books, cloudSettings?.books);
      const payload = {
        workspaceId: cloudDbWorkspaceId,
        settings: {
          shop,
          taxEnabled,
          taxRate,
          reminders,
          heldOrders,
          // Joined with the copy just downloaded, so another device's entries are not replaced.
          ...(salaryToSend.length ? { salaryPayments: salaryToSend } : {}),
          ...(contractsToSend.length ? { contracts: contractsToSend } : {}),
          ...(booksCount(booksToSend) ? { books: booksToSend } : {}),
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
  }, [cloudDbWorkspaceId, cloudDb?.host, cloudDb?.database, storageChoice, shop, taxEnabled, taxRate, reminders, heldOrders, auditLog, pendingWebsiteUpdates, deletedProductIds, sales, products, purchases, salaryPayments, contracts, books, inventory, notify]);
  pushToOwnDatabaseRef.current = pushToOwnDatabase;

  const exportBackup = async (options?: { silent?: boolean; skipCloud?: boolean }) => {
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
      if (cloudAuto && !options?.skipCloud) void pushToOwnDatabase();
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
    if (!serverOnline || posSessionMode !== 'online' || !authReady || !ready || loadedTenantId !== activeTenantId || !pendingWebsiteUpdates.length) return;
    let cancelled = false;
    let retryTimer: number | undefined;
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
      if (cancelled) return;
      if (remaining.length < pendingWebsiteUpdates.length) {
        setPendingWebsiteUpdates(remaining);
        void refreshWebsiteOrders();
      } else {
        retryTimer = window.setTimeout(() => { void flush(); }, 30000);
      }
    };
    void flush();
    return () => { cancelled = true; window.clearTimeout(retryTimer); };
  }, [serverOnline, posSessionMode, authReady, ready, loadedTenantId, activeTenantId, pendingWebsiteUpdates, refreshWebsiteOrders]);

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
  const billsSinceBackup = React.useMemo(() => lastBackupAt ? sales.filter(s => s.date > lastBackupAt).length : sales.length, [sales, lastBackupAt]);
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

    if (!serverOnline || posSessionMode !== 'online') {
      if (manual) {
        notify('info', 'Saved on this device', 'The server cannot be reached right now. Try again shortly to sync your business profile to the server.');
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
  }, [shop, resolvedShopState, serverOnline, posSessionMode, notify, recordAudit]);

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
      const api = getCloudDbApi();
      let cloudSettings: { salaryPayments?: unknown; contracts?: unknown; books?: unknown } | null = null;
      if (api) {
        const pulled = await api.pull(cloudDbWorkspaceId).catch(() => null);
        if (pulled?.ok && pulled.data) {
          const { settings, sales: dbSales, products: dbProducts, purchases: dbPurchases, stock, website_orders: dbWebsiteOrders = [] } = pulled.data;
          cloudSettings = settings;
          const localSaleIds = new Set(sales.map((s) => s.id));
          const localProdIds = new Set(products.map((p) => p.id));
          const localWebOrderIds = new Set(websiteOrders.map((o) => String(o.id)));
          const hasIncoming = (dbSales as Sale[]).some((s) => s.id && !localSaleIds.has(s.id))
            || (dbProducts as Product[]).some((p) => p.id && !localProdIds.has(p.id))
            || (dbWebsiteOrders as any[]).some((o) => o?.id && !localWebOrderIds.has(String(o.id)))
            || Boolean(settings?.salaryPayments?.length || settings?.contracts?.length || booksCount(settings?.books))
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
      const ok = await pushToOwnDatabase(true, cloudSettings);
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
      if (!cloudSales.length && !visibleCloudProducts.length && !cloudDeletedProductIds.length && !cloudPurchases.length && !cloudReminders.length && !cloudHeldOrders.length && !cloudPendingWebsiteUpdates.length && !cloudWebsiteOrders.length && !data.salaryPayments?.length && !data.contracts?.length && !booksCount(data.books) && !data.shop) {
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
        const incomingById = new Map(cloudSales.map(s => [s.id, s]));
        let changed = false;
        const updated = current.map(sale => {
          const incoming = incomingById.get(sale.id);
          if (!incoming || sale.sync !== 'synced') return sale;
          const next = { ...incoming, ...(sale.filePath ? { filePath: sale.filePath } : {}) };
          if (JSON.stringify(sale) === JSON.stringify(next)) return sale;
          pushedSalesRef.current.add(next);
          changed = true;
          return next;
        });
        const next = addMissing(changed ? updated : current, cloudSales);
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
          // A failed order that went through on another device is a normal order here too.
          const recovered = new Map(cloudRemoteWeb.filter((o: any) => !isFailedWebsiteOrder(o)).map((o: any) => [String(o.id), o]));
          const isStale = (o: any) => isFailedWebsiteOrder(o) && recovered.has(String(o.id));
          const next = addMissing(without(current, (o: any) => deletedWebSet.has(String(o.id)) || isStale(o)), cloudRemoteWeb);
          return next === current ? current : next.sort((a, b) => {
            const da = Date.parse(String(a?.orderDate || a?.createdAt || 0)) || 0;
            const db = Date.parse(String(b?.orderDate || b?.createdAt || 0)) || 0;
            return db - da;
          });
        });
      }
      setSalaryPayments(current => mergeLatest(current, data.salaryPayments));
      setContracts(current => mergeLatest(current, data.contracts));
      setBooks(current => mergeBooks(current, data.books));
      setAuditLog(current => addMissing(current, cloudAudit));
      if (data.shop) {
        setShop(prev => {
          const incomingShop = withMergedAuto(data.shop as Record<string, unknown>, prev);
          if (deviceWasEmpty) return { ...prev, ...incomingShop };
          if (webMode) {
            // In web cloud-only mode, Setting Cloud is the source of truth for shop details.
            const next = { ...prev } as Record<string, unknown>;
            let changed = false;
            for (const [key, value] of Object.entries(incomingShop)) {
              if (value !== undefined && value !== null && value !== '' && JSON.stringify(next[key]) !== JSON.stringify(value)) {
                next[key] = value;
                changed = true;
              }
            }
            return changed ? (next as unknown as Shop) : prev;
          }
          const mine = prev as Record<string, unknown>;
          let filled: Record<string, unknown> | null = null;
          for (const [key, value] of Object.entries(incomingShop)) {
            const own = mine[key];
            if (key === 'whatsappAuto' || key === 'whatsappCustomers' ? JSON.stringify(own) !== JSON.stringify(value) : (own === undefined || own === '' || own === null) && value !== own) {
              filled = filled || { ...mine };
              filled[key] = value;
            }
          }
          return filled ? (filled as unknown as Shop) : prev;
        });
      }
      if ((deviceWasEmpty || webMode) && typeof data.taxEnabled === 'boolean') setTaxEnabled(data.taxEnabled);
      if ((deviceWasEmpty || webMode) && typeof data.taxRate === 'number') setTaxRate(data.taxRate);
      // Background check on open / return: stay quiet when the other device added nothing.
      if (automatic && !deviceWasEmpty && newBills === 0 && newProducts === 0) return;
      recordAudit('backup.restored', `${sourceLabel} merged: ${newBills} new bill(s), ${newProducts} new product(s)`);
      notify('success', automatic && !deviceWasEmpty ? `${newBills} new bill${newBills === 1 ? '' : 's'} from your other device` : automatic ? 'Your data is back on this device' : `Restored from ${sourceLabel}`, `${newBills} bill${newBills === 1 ? '' : 's'} and ${newProducts} product${newProducts === 1 ? '' : 's'} added. Nothing on this device was removed.`);
  }, [products, deletedProductIds, sales, notify, recordAudit]);

  // Newest cloud change time among the bills downloaded so far (per database), so the
  // check on returning to the window downloads only bills changed since, not every bill.
  const pullCursorRef = React.useRef<{ key: string; cursor: string | null }>({ key: '', cursor: null });
  const restoreFromCloud = React.useCallback(async (automatic = false, onlyChanges = false): Promise<boolean> => {
    const api = getCloudDbApi();
    if (!api || !cloudDb?.configured || cloudBusy !== 'idle') {
      if (!automatic) notify('info', 'Connect Setting Cloud first', 'Main cloud stores login & subscription only. Connect your Postgres database in Settings to restore sales, invoices & reports.');
      return false;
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
        return false;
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
      return true;
    } catch {
      if (!automatic) notify('error', 'Couldn’t restore from Setting Cloud', 'Check your internet and try again. Nothing on this device was changed.');
      return false;
    } finally {
      setCloudBusy('idle');
    }
  }, [cloudDb?.configured, cloudDb?.host, cloudDb?.database, cloudBusy, cloudDbWorkspaceId, activeTenantId, notify, mergeRemoteCopy]);

  // Web: each workspace has its own database, so check again when the workspace
  // changes, and when an offline login turns online.
  const cloudStatusKey = webMode ? `${activeTenantId}|${posSessionMode || ''}` : '';
  const cloudStatusTenant = React.useRef(activeTenantId);
  React.useEffect(() => {
    if (!webMode || cloudStatusTenant.current === activeTenantId) return;
    cloudStatusTenant.current = activeTenantId;
    setCloudDb(null);
  }, [webMode, activeTenantId]);

  React.useEffect(() => {
    const api = getCloudDbApi();
    if (!api) return;
    let cancelled = false;
    let timer: number | undefined;
    const check = async (attempt: number) => {
      const st: (CloudDbStatus & { ok?: boolean }) | null = await api.status().catch(() => null);
      if (cancelled) return;
      if (st?.ok || st?.configured) {
        // A database connected by hand while this check was running stays connected.
        setCloudDb((prev) => (webMode && prev?.configured && !st.configured ? prev : st));
        if (webMode && st.configured) {
          setShop((prev) => (prev.cloudStorage === 'cloud' && prev.cloudSync === 'auto' ? prev : { ...prev, cloudStorage: 'cloud', cloudSync: 'auto' }));
        }
      }
      // The API may still be waking up: a new browser depends on it to find the database.
      if (webMode && !st?.configured && (!st?.ok || st.retry) && attempt < 4) {
        timer = window.setTimeout(() => { void check(attempt + 1); }, 4000 * (attempt + 1));
      }
    };
    void check(0);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [getCloudDbApi, webMode, cloudStatusKey]);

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
    if (!sales.length && !products.length && !purchases.length && !inventory.length && !salaryPayments.length && !contracts.length && !booksCount(books) && !remoteWebsiteOrders.length && !importedWebsiteOrders.length && !deletedWebsiteOrderIds.length && !shop.phone && !shop.address && !shop.logo) return;
    const timer = window.setTimeout(() => { void pushToOwnDatabase(false); }, 8000);
    return () => window.clearTimeout(timer);
  }, [cloudAuto, online, ready, loadedTenantId, activeTenantId, pushToOwnDatabase, sales.length, products.length, purchases.length, inventory.length, salaryPayments, contracts, books, remoteWebsiteOrders.length, websiteOrdersRevision, importedWebsiteOrders.length, deletedWebsiteOrderIds.length, shop, taxEnabled, taxRate]);

  const connectOwnDatabase = async () => {
    const api = getCloudDbApi();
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
      let pulledCount = 0;
      let otherWorkspaces: Array<{ workspaceId: string; shopName: string | null }> = [];
      if (pulled?.ok && pulled.data) {
        const { settings, sales: dbSales, products: dbProducts, purchases: dbPurchases, stock, website_orders: dbWebsiteOrders = [] } = pulled.data;
        pulledCount = dbSales.length + dbProducts.length + dbPurchases.length + stock.length + dbWebsiteOrders.length;
        otherWorkspaces = (pulled.data as any).availableWorkspaces || [];
        const localSaleIds = new Set(sales.map((s) => s.id));
        const localProdIds = new Set(products.map((p) => p.id));
        const localWebOrderIds = new Set(websiteOrders.map((o) => String(o.id)));
        const hasSettings = Boolean(settings && Object.keys(settings).length > 0);
        const hasIncoming = (dbSales as Sale[]).some((s) => s.id && !localSaleIds.has(s.id))
          || (dbProducts as Product[]).some((p) => p.id && !localProdIds.has(p.id))
          || (dbWebsiteOrders as any[]).some((o) => o?.id && !localWebOrderIds.has(String(o.id)))
          || Boolean(settings?.salaryPayments?.length || settings?.contracts?.length || booksCount(settings?.books))
          || (!sales.length && !products.length && (dbPurchases.length > 0 || stock.length > 0 || hasSettings));
        if (hasIncoming) {
          mergeRemoteCopy(
            { ...(settings || {}), products: dbProducts, purchases: dbPurchases, inventory: stock, websiteOrders: dbWebsiteOrders },
            (dbSales as Sale[]).map((sale) => ({ ...sale, sync: 'synced' as const })),
            true,
            'Setting Cloud',
          );
        }
      }
      const hasLocalData = sales.length > 0 || products.length > 0 || purchases.length > 0 || inventory.length > 0;
      if (webMode && !hasLocalData) {
        if (pulledCount > 0) {
          notify('success', 'Loaded from Setting Cloud', `${result.host} · ${pulled?.data?.sales.length || 0} bills, ${pulled?.data?.products.length || 0} products loaded.`);
        } else if (otherWorkspaces.length > 0) {
          notify(
            'warning',
            'No data for this workspace ID',
            `Connected to ${result.host}, but workspace "${cloudDbWorkspaceId}" is empty. Found: ${otherWorkspaces.map((w) => w.shopName || w.workspaceId).join(', ')}.`,
          );
        } else {
          notify('info', 'Database connected (empty)', `${result.host} · no bills or products found in schema "olaibooks" yet.`);
        }
      } else if (syncMode === 'auto') {
        notify('success', 'Database connected', `${result.host} · syncing your data now…`);
        await pushToOwnDatabase(true, pulled?.data?.settings);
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
    const api = getCloudDbApi();
    if (!api || !await ask('Stop syncing to this database?', { text: 'Data already in the database stays there. This computer keeps everything.', yes: 'Stop syncing', danger: true })) return;
    try {
      await api.disconnect();
      setCloudDb({ configured: false });
      recordAudit('settings.updated', 'Cloud database disconnected');
    } catch (error) {
      notify('error', 'Could not disconnect', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const restoreFromOwnDatabase = async () => {
    const api = getCloudDbApi();
    if (!api || !await ask('Bring your database copy onto this computer?', { text: 'Missing bills, products and purchases are added. Nothing here is deleted.', yes: 'Bring the copy' })) return;
    setCloudDbBusy('restore');
    try {
      const result = await api.pull(cloudDbWorkspaceId);
      if (!result.ok || !result.data) { notify('error', 'Could not restore', result.error || 'Unknown error'); return; }
      const { settings, sales: dbSales, products: dbProducts, purchases: dbPurchases, stock, website_orders: dbWebsiteOrders = [] } = result.data;
      const otherWorkspaces = ((result.data as any).availableWorkspaces || []) as Array<{ workspaceId: string; shopName: string | null }>;
      const totalPulled = dbSales.length + dbProducts.length + dbPurchases.length + stock.length + dbWebsiteOrders.length;
      if (totalPulled === 0 && otherWorkspaces.length > 0) {
        notify(
          'warning',
          'No data for this workspace ID',
          `Workspace "${cloudDbWorkspaceId}" has 0 records in Setting Cloud. Found: ${otherWorkspaces.map((w) => w.shopName || w.workspaceId).join(', ')}.`,
        );
        return;
      }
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

  // Explicitly replace this device's workspace with the complete cloud copy.
  // The normal restore above remains additive.
  const replacementTenantRef = React.useRef(activeTenantId);
  replacementTenantRef.current = activeTenantId;
  const replaceLocalFromCloud = async () => {
    const api = getCloudDbApi();
    if (!api || !cloudDb?.configured || !online || !ready || storageLocked ||
        loadedTenantId !== activeTenantId || cloudDbBusy !== 'idle' || cloudReplacementInProgress.current) return;
    if (salesRef.current.some(s => s.sync === 'pending') || purgedSaleIdsRef.current.size ||
        pendingWebsiteUpdates.length || saleInProgress.current) {
      notify('warning', 'Sync local changes first', 'Finish billing and sync pending bills, deletions and website updates before replacing this device.');
      return;
    }
    const tenant = activeTenantId;
    if (!await ask('Replace everything on this device with your cloud copy?', { text: 'A backup of this device is saved first. Changes that are only on this device may be replaced.', yes: 'Replace', danger: true })) return;
    // Something may have been billed or synced while the question was open.
    if (replacementTenantRef.current !== tenant || cloudReplacementInProgress.current || saleInProgress.current
        || salesRef.current.some(s => s.sync === 'pending') || purgedSaleIdsRef.current.size) {
      notify('warning', 'Your data just changed', 'Nothing was replaced. Sync, then try again.');
      return;
    }
    const before = latestPosPayloadRef.current;
    const webBefore = remoteWebsiteOrdersRef.current;
    const importsBefore = importedWebsiteOrdersRef.current;
    const deletedBefore = deletedWebsiteOrderIdsRef.current;
    cloudReplacementInProgress.current = true;
    setCloudDbBusy('restore');
    try {
      const result = await api.pull(cloudDbWorkspaceId);
      const data = result.data;
      if (!result.ok || !data?.settings?.shop || !Array.isArray(data.sales) ||
          !Array.isArray(data.products) || !Array.isArray(data.purchases) ||
          !Array.isArray(data.stock) || !Array.isArray(data.website_orders)) {
        throw new Error(result.error || 'The cloud workspace is incomplete. Local data was kept.');
      }
      if (!await exportBackup({ silent: true, skipCloud: true })) throw new Error('The local backup could not be saved. Nothing was replaced.');
      const after = latestPosPayloadRef.current;
      const fields = ['sales', 'products', 'deletedProductIds', 'purchases', 'inventory', 'heldOrders',
        'pendingWebsiteUpdates', 'shop', 'taxEnabled', 'taxRate', 'auditLog', 'reminders', 'salaryPayments', 'contracts', 'books'] as const;
      if (!before || !after || replacementTenantRef.current !== tenant ||
          fields.some(key => before[key] !== after[key]) || webBefore !== remoteWebsiteOrdersRef.current ||
          importsBefore !== importedWebsiteOrdersRef.current || deletedBefore !== deletedWebsiteOrderIdsRef.current ||
          purgedSaleIdsRef.current.size || saleInProgress.current) {
        throw new Error('Local data changed during the backup. Nothing was replaced. Try again.');
      }
      const settings = data.settings;
      const cloudSales = (data.sales as Sale[]).map(s => ({ ...s, sync: 'synced' as const }));
      const cloudProducts = data.products as Product[];
      const cloudPurchases = data.purchases as PurchaseRecord[];
      const cloudStock = data.stock as InventoryItem[];
      const cloudShop: Shop = { ...settings.shop, cloudStorage: shop.cloudStorage, cloudSync: shop.cloudSync };
      const cloudDeleted: string[] = Array.isArray(settings.deletedProductIds) ? settings.deletedProductIds : [];
      const cloudDeletedWeb: string[] = Array.isArray(settings.deletedWebsiteOrderIds) ? settings.deletedWebsiteOrderIds : [];
      const cloudWeb = (data.website_orders as any[]).filter(o => !String(o?.id).startsWith('imp-'));
      const cloudImports = (data.website_orders as any[]).filter(o => String(o?.id).startsWith('imp-')) as ImportedWebsiteOrder[];
      const cloudHeld = Array.isArray(settings.heldOrders) ? settings.heldOrders as HeldOrder[] : [];
      const cloudReminders = Array.isArray(settings.reminders) ? settings.reminders as PosReminder[] : [];
      const cloudAudit = Array.isArray(settings.auditLog) ? settings.auditLog as AuditEntry[] : after.auditLog;
      // A copy uploaded by an older app version has no salary or agreements: keep what is here.
      const cloudSalaries = mergeLatest((after.salaryPayments || []) as SalaryPayment[], settings.salaryPayments);
      const cloudContracts = mergeLatest((after.contracts || []) as ServiceContract[], settings.contracts);
      const cloudBooks = mergeBooks((after.books || EMPTY_BOOKS) as BusinessBooks, settings.books);
      const next = { ...after, salaryPayments: cloudSalaries, contracts: cloudContracts, books: cloudBooks, sales: cloudSales, products: cloudProducts, purchases: cloudPurchases,
        inventory: cloudStock, shop: cloudShop, deletedProductIds: cloudDeleted, heldOrders: cloudHeld,
        reminders: cloudReminders, auditLog: cloudAudit, pendingWebsiteUpdates: [], taxEnabled: Boolean(settings.taxEnabled),
        taxRate: typeof settings.taxRate === 'number' ? settings.taxRate : after.taxRate };
      await saveOfflinePosData(next, tenant);
      setSales(cloudSales); setProducts(cloudProducts); setPurchases(cloudPurchases); setInventory(cloudStock);
      setShop(cloudShop); setDeletedProductIds(cloudDeleted); setHeldOrders(cloudHeld); setReminders(cloudReminders);
      if (Array.isArray(cloudAudit)) setAuditLog(cloudAudit as AuditEntry[]);
      setSalaryPayments(cloudSalaries); setContracts(cloudContracts); setBooks(cloudBooks);
      setPendingWebsiteUpdates([]); setTaxEnabled(next.taxEnabled);
      if (typeof next.taxRate === 'number') setTaxRate(next.taxRate);
      setWebsiteOrders(cloudWeb); setImportedWebsiteOrders(cloudImports); setDeletedWebsiteOrderIds(cloudDeletedWeb);
      setWebsiteOrdersRevision(v => v + 1);
      issuedBillNumbers.current = [];
      await Promise.all([
        saveEncryptedCache('website-orders', { items: cloudWeb, deletedIds: cloudDeletedWeb, savedAt: new Date().toISOString() }, tenant),
        saveEncryptedCache('imported-website-orders', cloudImports, tenant),
      ]);
      notify('success', 'Cloud copied to this device', 'Your previous local workspace was backed up first.');
    } catch (error) {
      notify('error', 'Cloud copy could not finish', error instanceof Error ? error.message : 'Check the connection and your local backup.');
    } finally {
      cloudReplacementInProgress.current = false;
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

      {/* Step 1: Local only vs Local + Cloud (Web mode is Cloud only) */}
      {webMode ? (
        <div className="mb-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700">
          <div className="flex items-center justify-between gap-2">
            <b className="text-slate-900">Cloud only (Web mode)</b>
            <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">Active</span>
          </div>
          <span className="mt-1 block text-[11px] text-slate-600">
            Web mode loads and saves all bills, products, purchases &amp; reports directly in your Setting Cloud Postgres database — no local device vault needed.
          </span>
        </div>
      ) : (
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
      )}

      {/* Step 2: Manual vs Automatic sync (visible when Local + Cloud selected on desktop) */}
      {!webMode && storageChoice === 'cloud' && (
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
      ) : !getCloudDbApi() ? (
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
            <button type="button" className="pos-secondary-action" disabled={cloudDbBusy !== 'idle' || !online}
              onClick={() => void replaceLocalFromCloud()}>
              <ArrowDownToLine size={14} /> Cloud → Local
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
      setSalaryPayments(current => mergeLatest(current, data.salaryPayments));
      setContracts(current => mergeLatest(current, data.contracts));
      setBooks(current => mergeBooks(current, data.books));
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

  const keyActions = {
    payment: () => { if (hasBillableItems) openCheckout(); else notify('warning', 'No items yet', 'Add an item first.'); },
    savePrint: () => quickSale(),
    hold: () => holdCurrentBill(false),
    holdKot: () => holdCurrentBill(true),
  };
  const keyActionsRef = React.useRef(keyActions);
  keyActionsRef.current = keyActions;
  /** Leaves the customer field first, so a phone number typed a moment ago is on the bill too. */
  const afterTyping = (action: keyof typeof keyActions) => () => {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.closest('[data-bill-cart]')) active.blur();
    window.setTimeout(() => keyActionsRef.current[action](), 0);
  };
  const onBilling = tab === 'billing';
  useBillingKeys({
    F1: features.billing ? () => { setTab('billing'); setShowTables(false); focusBillSearch(); } : undefined,
    F2: features.billing ? startNewBill : undefined,
    F3: onBilling ? afterTyping('hold') : undefined,
    F4: onBilling && features.kot ? afterTyping('holdKot') : undefined,
    F6: features.tables ? () => { setTab('billing'); setShowTables(v => (onBilling ? !v : true)); } : undefined,
    F7: onBilling ? afterTyping('savePrint') : undefined,
    F8: onBilling ? () => { if (!hasBillableItems) return; setMethod('Split'); if (!checkoutOpen) openCheckout('payment'); } : undefined,
    F9: onBilling ? afterTyping('payment') : undefined,
    F10: () => setDayEndOpen(true),
  }, { enabled: authReady && ready && !counterLocked, billing: onBilling });

  const whatsappReady = authReady && ready && loadedTenantId === activeTenantId;
  const gstExtra = effectiveTaxEnabled && !taxInclusive;
  const whatsapp = useWhatsApp({
    tenantId: activeTenantId, ready: whatsappReady, online, shop, setShop, notify,
    unpaidRefs: () => new Set(dueReminders({ sales, contracts, shopName: shop.name, gstExtra, today: localDate(new Date()) }).map(item => sendKey(item.kind, item.ref))),
  });
  const whatsappAuto = useWhatsAppAuto({
    whatsapp, tenantId: activeTenantId, ready: whatsappReady, online, shop, setShop, sales, contracts, gstExtra,
    heldOrders, websiteOrders, websiteOrdersSavedAt, category: industry.key,
    // Without a cloud database every payment is recorded on this device already.
    freshen: async () => (cloudActive ? restoreFromCloudRef.current(true, true) : !webMode || cloudDb?.configured === false),
  });

  // Sidebar: grouped, merged tabs filtered by Admin feature toggles.
  const navGroups: Array<{ label: string; items: Array<{ id: typeof tab; label: string; icon: React.ComponentType<{ size?: number | string }> }> }> = React.useMemo(() => [
    { label: 'SELL', items: ([
      { id: 'dashboard' as const, label: 'Dashboard', icon: LayoutDashboard, visible: true },
      { id: 'billing' as const, label: industry.key === 'salon' ? 'Appointments' : industry.key === 'software' ? 'Client Invoices' : 'New Bill', icon: FilePlus2, visible: features.billing },
      { id: 'all-orders' as const, label: 'Orders', icon: ClipboardList, visible: features.orders || features.websiteOrders },
    ]).filter(item => item.visible) },
    { label: 'BUY & STOCK', items: ([
      { id: 'purchases' as const, label: 'Purchases', icon: Truck, visible: features.purchases },
      { id: 'inventory' as const, label: 'Stock', icon: Warehouse, visible: features.inventory },
      { id: 'products' as const, label: industry.key === 'salon' ? 'Services' : industry.key === 'restaurant' ? 'Menu' : industry.key === 'boutique' ? 'Collection' : industry.key === 'software' ? 'Services & Products' : 'Products', icon: Package, visible: features.products },
    ]).filter(item => item.visible) },
    { label: 'INSIGHTS', items: ([
      { id: 'sales-report' as const, label: 'Reports', icon: BarChart3, visible: features.reports },
      { id: 'profit' as const, label: 'Profit & Audit', icon: TrendingUp, visible: features.profit },
    ]).filter(item => item.visible) },
    { label: 'MANAGE', items: ([
      { id: 'client-accounts' as const, label: 'Client Accounts', icon: Building2, visible: industry.key === 'software' },
      { id: 'contracts' as const, label: 'Subscriptions & AMC', icon: CalendarClock, visible: industry.key === 'software' },
      { id: 'salary' as const, label: 'Staff & Salary', icon: Users, visible: features.salary },
      { id: 'sop' as const, label: 'SOP Checklists', icon: ListChecks, visible: features.sop },
      { id: 'whatsapp' as const, label: 'WhatsApp', icon: MessageCircle, visible: whatsapp.connection.enabled },
    ]).filter(item => item.visible) },
    { label: 'SETUP', items: ([
      { id: 'settings' as const, label: 'Settings', icon: Settings, visible: features.settings },
      { id: 'integrations' as const, label: 'Integrations', icon: Plug, visible: features.websiteOrders },
      { id: 'help' as const, label: 'Backup & Help', icon: LifeBuoy, visible: true },
    ]).filter(item => item.visible) },
  ].filter(group => group.items.length > 0), [industry.key, features, whatsapp.connection.enabled]);
  const navItems: ReadonlyArray<{ id: string; label: string }> = navGroups.flatMap(group => [...group.items] as Array<{ id: string; label: string }>);
  /** Which sidebar item a tab belongs to (merged tabs share one item). */
  const navIdFor = (t: typeof tab) =>
    t === 'website-orders' || t === 'shop-orders' || t === 'all-orders' ? 'all-orders'
      : t === 'purchase-report' ? 'sales-report'
      : t;

  const isOrderTab = tab === 'website-orders' || tab === 'shop-orders' || tab === 'all-orders';

  // An update never restarts the app by itself. While a bill or a form is open, the strip also asks first.
  const canRestartForUpdate = ready && loadedTenantId === activeTenantId && !storageLocked
    && ((tab === 'dashboard' && (dashTab === 'overview' || dashTab === 'orders')) || tab === 'billing' || isOrderTab)
    && !cart.length && !checkoutOpen && !savingSale && !syncingSales
    && !customer && !phone && !note && !pickup && !customerAddress && !customerGstin && !customerState
    && !tableNumber && !advanceAmount && !discount && !cashTendered && !splitParts.length
    && !customisationDescription && !customisationImage && !customisationCharge && !deliveryDate
    && !billingWebsiteOrderId && !orderDetails && !websiteOrderDetails && !collectBalanceSale && !editPaymentSale
    && !completedSale && !invoiceViewer && !optionsProduct && !dayEndOpen
    && !orderImportOpen && !addProductModalOpen && !importExcelModalOpen && !nativeModalOpen
    && !workspaceMenuOpen && !calculatorOpen && !stockModalProduct
    && cloudBusy === 'idle' && cloudDbBusy === 'idle';
  React.useEffect(() => {
    updateRestart.safe = canRestartForUpdate;
    return () => { updateRestart.safe = true; };
  }, [canRestartForUpdate]);

  return {
    webMode, router, currentRoute, encodedRoute, workspaces, setWorkspaces, activeTenantId,
    setActiveTenantId, workspaceMenuOpen, setWorkspaceMenuOpen, shop, setShop, activeWorkspace,
    industry, features, products, setProducts, sales, setSales, heldOrders, setHeldOrders,
    pendingWebsiteUpdates, setPendingWebsiteUpdates, remoteWebsiteOrders, setWebsiteOrders,
    websiteOrdersRevision, setWebsiteOrdersRevision, deletedWebsiteOrderIds,
    setDeletedWebsiteOrderIds, websiteOrdersLoadedFor, setWebsiteOrdersLoadedFor,
    importedWebsiteOrders, setImportedWebsiteOrders, importedLoadedFor, setImportedLoadedFor,
    remoteWebsiteOrdersRef, importedWebsiteOrdersRef, deletedWebsiteOrderIdsRef, orderImportOpen,
    setOrderImportOpen, enrichWebsiteOrder, websiteOrders, orderBookTab, setOrderBookTab,
    orderSearch, setOrderSearch, reminders, setReminders,
    reminderTitle, setReminderTitle, reminderDate, setReminderDate, reminderNote, setReminderNote,
    cart, setCart, tab, setTab, purchases, setPurchases,
    get reportSales() { return readReportSales(); }, inventory, setInventory, books, bookActions, salaryPayments, setSalaryPayments, customer, setCustomer, phone, setPhone, note, setNote, pickup,
    setPickup, orderType, setOrderType, tableNumber, setTableNumber, customerState,
    setCustomerState, customerGstin, setCustomerGstin, customerAddress, setCustomerAddress,
    todayIsoDate, deliveryDate, setDeliveryDate, customisationDescription,
    setCustomisationDescription, customisationCharge, setCustomisationCharge, customisationImage,
    setCustomisationImage, advanceAmount, setAdvanceAmount, collectBalanceSale,
    setCollectBalanceSale, editPaymentSale, setEditPaymentSale, orderDetails, setOrderDetails, websiteOrderDetails,
    setWebsiteOrderDetails, oldLastBill, setOldLastBill, billFormatInput, setBillFormatInput,
    billStartNextInput, setBillStartNextInput, importingOldBills, setImportingOldBills,
    checkoutOpen, setCheckoutOpen, checkoutStep, setCheckoutStep,
    orderDetailsTab, setOrderDetailsTab, openOrderDetails, collectBalanceMethod,
    setCollectBalanceMethod, collectBalanceAmount, setCollectBalanceAmount, method, setMethod,
    discount, setDiscount, discountMode, setDiscountMode, cashTendered, setCashTendered, splitParts,
    setSplitParts, optionsProduct, setOptionsProduct, showTables, setShowTables, dayEndOpen,
    setDayEndOpen, billingWebsiteOrderId, setBillingWebsiteOrderId, billingWebsiteOrderNumber,
    setBillingWebsiteOrderNumber, taxEnabled, setTaxEnabled, taxRate, setTaxRate, online, setOnline,
    posSessionMode, setPosSessionMode, ready, setReady, loadedTenantId, setLoadedTenantId,
    authReady, setAuthReady, toasts, notify, dismissToast, setToast, auditLog, setAuditLog,
    auditFilter, setAuditFilter, showTemplatePreview, setShowTemplatePreview, mobileMenu,
    setMobileMenu, sidebarCollapsed, setSidebarCollapsed, mobileCartOpen, setMobileCartOpen,
    storageMode, setStorageMode, storageLocked, setStorageLocked, storagePersistence,
    setStoragePersistence, storageConsent, setStorageConsent, installEnvironment,
    setInstallEnvironment, installPrompt, setInstallPrompt, calculatorOpen, setCalculatorOpen,
    calculatorDisplay, setCalculatorDisplay, calculatorAccumulator, setCalculatorAccumulator,
    calculatorOperator, setCalculatorOperator, calculatorReplaceDisplay,
    setCalculatorReplaceDisplay, calculatorHistory, setCalculatorHistory, saleInProgress, salesRef,
    pendingWebsiteUpdatesRef, billNumberByWebsiteOrder, purgedSaleIdsRef, purgedSalesKey,
    savePurgedSaleIds, issuedBillNumbers, allocateBillNumber, releaseBillNumber,
    tenantLoadGeneration, workspacesRef, savingSale, setSavingSale, syncingSales, setSyncingSales,
    syncMessage, setSyncMessage, lastSyncedAt, setLastSyncedAt, lastBackupAt, setLastBackupAt,
    cloudBackupAt, setCloudBackupAt, cloudBackupError, setCloudBackupError, localBackupError,
    setLocalBackupError, cloudBusy, setCloudBusy, desktopPaths, setDesktopPaths, cloudDb,
    setCloudDb, cloudDbInput, setCloudDbInput, cloudDbBusy, setCloudDbBusy, currentAppVersion,
    checkingForUpdate, setCheckingForUpdate, account, setAccount, syncAttempt, setSyncAttempt,
    addProductModalOpen, setAddProductModalOpen, importExcelModalOpen, setImportExcelModalOpen,
    importPreview, setImportPreview, importReplaceAll, setImportReplaceAll, importParsing,
    setImportParsing, importError, setImportError, exportingOrdersPdf, setExportingOrdersPdf,
    completedSale, setCompletedSale, invoiceTemplate, setInvoiceTemplate, paperWidth, setPaperWidth,
    autoPrintOnComplete, setAutoPrintOnComplete, vaultEncrypted, setVaultEncrypted, hasCounterPin,
    setHasCounterPin, counterLocked, setCounterLocked, pinInput, setPinInput, pinError, setPinError,
    newPinInput, setNewPinInput, mobileSavedFiles, setMobileSavedFiles, invoiceViewer,
    setInvoiceViewer, workingWebsiteOrderId, setWorkingWebsiteOrderId, tabRestored, openOrderTab,
    refreshMobileFiles, get recentCustomers() { return readRecentCustomers(); }, newProdName, setNewProdName, newProdCategory,
    setNewProdCategory, newProdPrice, setNewProdPrice, newProdStock, setNewProdStock,
    newProdTracksStock, setNewProdTracksStock, newProdHsn, setNewProdHsn, newProdEmoji,
    setNewProdEmoji, newProdUnit, setNewProdUnit, newProdPurchaseDate, setNewProdPurchaseDate,
    newProdRecipe, setNewProdRecipe, newProdPurchasePrice, setNewProdPurchasePrice, newProdWeight, setNewProdWeight, newProdExtra,
    setNewProdExtra, newProdVariants, setNewProdVariants, newProdVariantLabel,
    setNewProdVariantLabel, newProdImage, setNewProdImage, newProdAddons, setNewProdAddons,
    newProdChoices, setNewProdChoices, newProdBill, setNewProdBill, editingProductId,
    setEditingProductId, deletedProductIds, setDeletedProductIds, deleteProductTarget,
    setDeleteProductTarget, stockModalProduct, setStockModalProduct, stockDirection,
    setStockDirection, stockChange, setStockChange, stockReason, setStockReason, loadTenantData,
    auditActor, recordAudit, latestPosPayloadRef, settingsSnapshot, previousOnline,
    websiteOrdersSavedAt, setWebsiteOrdersSavedAt, websiteOrdersSavedAtRef, refreshWebsiteOrders,
    isImportedOrderId, patchImportedOrder, knownWebsiteOrders, handleSwitchWorkspace,
    activeProducts, hiddenCategorySet, categories,
    nativeModalOpen, setNativeModalOpen, activePlatformTab, setActivePlatformTab, nativeDownloads,
    setNativeDownloads, triggerDirectInstall, resolvedShopState, customerGstinClean,
    customerGstinValid, resolvedCustomerState, isInterstateSale, subtotal, isPreorder,
    customisationChargeAmount, grossSubtotal, discountAmount, taxable, effectiveTaxEnabled,
    simpleGstOnly, taxInclusive, effectiveTaxRate, gst, exactTotal, total, roundOffAmount,
    taxableValue, hasBillableItems, effectiveAdvance, preorderBalance, amountCollectedNow,
    cashChange, today, todaySales, todayRevenue, averageBill, dashPeriod, setDashPeriod, dashTab,
    setDashTab, settingsTab, setSettingsTab, helpTab, setHelpTab, productsTab, setProductsTab,
    inDashPeriod, dashLabel, dashSales, dashRevenue, dashAverageBill, todayPaymentTotals,
    topSellingItems, storageChoice, syncMode, cloudActive, cloudAuto, pendingSales, pendingCount,
    pushToOwnDatabaseRef, syncPendingSales, requestSync, upgradeHandlers, orderBook, liveSalesCount,
    printAuditReport, auditShop,
    scopedOrderBook, failedOrderCount, scopedWebsiteCount, scopedShopCount, deferredOrderSearch, visibleOrderBook,
    ORDERS_PAGE_SIZE, orderPage, setOrderPage, orderPageCount, safeOrderPage, pagedOrderBook,
    orderMenu, setOrderMenu, todayWebsiteOrders, dashWebsiteOrders, lowStockProducts,
    calendarDeliveries, todayYmd, upcomingDeliveryCount, pinnedUpcomingCount, upcomingReminders,
    calculate, calculatorPress, addReminder, cartQtyOf, addConfiguredLine, addToCart, setQuantity,
    setLineQuantity, startNewBill, quickSale, customerRequired, holdCurrentBill, resumeHeldOrder, discardHeldOrder, setLineNote, deleteSale,
    legacyDeleteCleaned, deleteWebsiteOrder, selectedWebsiteOrderIds, setSelectedWebsiteOrderIds,
    deleteWebsiteOrdersBatch, voidSale, runningTables, openTable, updateWebsiteOrderStatus,
    generateWebsiteCloudInvoice, billWebsiteOrderInPos, openCheckout, finishSale,
    settlePreorderBalance, saveEditedPayment, saveSalaryPayment, deleteSalaryPayment, contracts, saveContract, deleteContract, billContract,
    collectBalanceDate, setCollectBalanceDate, collectBalanceReference, setCollectBalanceReference, resetProductForm, openEditProduct, handleAddProductSubmit,
    toggleArchiveProduct, confirmDeleteProduct, handlePurchaseBillUpload,
    handleCustomisationFileChange, saveStockMovement, download, exportSales, exportOrderTabCsv,
    exportOrderTabPdf, exportProductsCatalog, downloadSampleTemplate, closeImportModal,
    productImportKey, buildImportMatcher, handleImportExcel, updatePreviewRow, toggleAllPreviewRows,
    confirmImportProducts, handleSavePurchase, handleDeletePurchase, handleInventoryChange,
    backupData, backupFileName, cloudDbWorkspaceId, formatBytesShort, pushedSalesRef,
    fullSalesPushKeyRef, pushToOwnDatabase, exportBackup, wipeSalesConfirm, setWipeSalesConfirm,
    wipingSales, setWipingSales, deleteAllSales, saveInvoiceToLaptop, exportBackupRef,
    lastBackupAtRef, backupDirtyRef, autoBackupRunningRef, lastAutoBackupTryRef, lastInputAtRef,
    backupAgeDays, billsSinceBackup, autoDeviceBackup, backupOverdue, allowDeviceStorage,
    deferDeviceStorage, cloudChecked, savingProfileCloud, setSavingProfileCloud,
    syncBusinessProfileToCloud, pushWorkspaceCopy, syncEverything, mergeRemoteCopy, pullCursorRef,
    restoreFromCloud, pushRef, connectOwnDatabase, disconnectOwnDatabase, restoreFromOwnDatabase,
    renderOwnCloudDbCard, autoRestoreTried, lastAutoPullAt, restoreFromCloudRef,
    currentResetOnApril1, oldBillPreview, applyOldLastBill, applyCustomBillSeries, importOldBills,
    importBackup, printReceipt, navGroups, navItems, navIdFor, isOrderTab,
    whatsapp, whatsappAuto,
  };
}

/** What useOfflinePos returns: passed to every screen and popup as `pos`. */
export type Pos = ReturnType<typeof useOfflinePos>;
