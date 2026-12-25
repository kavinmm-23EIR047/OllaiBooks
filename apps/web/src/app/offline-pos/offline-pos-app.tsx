'use client';

import { BrandLogo } from '@/components/ui/brand-logo';
import { Printer, Building2, AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { WebsiteOrderDetails } from '@/components/pos/website-order-details';
import { CardTableLabels } from '@/components/pos/card-table-labels';
import { PermissionsCenter } from '@/components/pos/permissions-center';
import { printReportDocument } from '@/lib/print-documents';
import { ToastStack } from '@/components/ui/pos-toast';
import { ItemOptionsModal, DayEndReportModal } from './restaurant-tools';
import { OfflineCounterIllustration } from '@/components/illustrations/pos-illustrations';
import { buildAppThemeVars, shortOrderNumber, money } from './pos-shared';
import { useOfflinePos } from './use-offline-pos';
import { Sidebar } from './sections/sidebar';
import { TopBar } from './sections/top-bar';
import { DashboardSection } from './sections/dashboard';
import { BillingSection } from './sections/billing';
import { CheckoutModal } from './modals/checkout';
import { OrderImportModal } from './modals/order-import';
import { CounterLockScreen } from './modals/counter-lock';
import { CompletedSaleModal } from './modals/completed-sale';
import { InvoiceViewerModal } from './modals/invoice-viewer';
import { CalculatorModal } from './modals/calculator';
import { InstallAppModal } from './modals/install-app';
import { ProductFormModal } from './modals/product-form';
import { StockMovementModal } from './modals/stock-movement';
import { DeleteProductModal } from './modals/delete-product';
import { OrderDetailsModal } from './modals/order-details';
import { CollectBalanceModal } from './modals/collect-balance';
import { EditPaymentModal } from './modals/edit-payment';
import { isFailedWebsiteOrder } from '@/lib/failed-orders';
import { buildDailyBillingTotals, calendarDate, isFinancialSale, offsetCalendarDate, saleBalance } from '@/lib/ai-billing-context';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { useAiBusiness } from './use-ai-business';
import { profitReport, type ProfitReport } from '@/lib/profit';
import { billItems, billStatus, topCustomers } from '@/lib/ai-bill-answer';

const PanelLoading = () => <div role="status" className="p-4 text-sm text-slate-600">Loading…</div>;

const OrdersSection = dynamic(() => import('./sections/orders').then(module => module.OrdersSection), { loading: PanelLoading });
const PurchasesSection = dynamic(() => import('./sections/purchases').then(module => module.PurchasesSection), { loading: PanelLoading });
const StockSection = dynamic(() => import('./sections/stock').then(module => module.StockSection), { loading: PanelLoading });
const ReportsSection = dynamic(() => import('./sections/reports').then(module => module.ReportsSection), { loading: PanelLoading });
const ProductsSection = dynamic(() => import('./sections/products').then(module => module.ProductsSection), { loading: PanelLoading });
const BackupHelpSection = dynamic(() => import('./sections/backup-help').then(module => module.BackupHelpSection), { loading: PanelLoading });
const IntegrationsSection = dynamic(() => import('./sections/integrations').then(module => module.IntegrationsSection), { loading: PanelLoading });
const SettingsSection = dynamic(() => import('./sections/settings').then(module => module.SettingsSection), { loading: PanelLoading });
const ProfitSection = dynamic(() => import('./sections/profit').then(module => module.ProfitSection), { loading: PanelLoading });
const SopSection = dynamic(() => import('./sections/sop').then(module => module.SopSection), { loading: PanelLoading });
const SalarySection = dynamic(() => import('./sections/salary').then(module => module.SalarySection), { loading: PanelLoading });
const ClientAccountsSection = dynamic(() => import('./sections/client-accounts').then(module => module.ClientAccountsSection), { loading: PanelLoading });
const WhatsAppSection = dynamic(() => import('./sections/whatsapp').then(module => module.WhatsAppSection), { loading: PanelLoading });
const ContractsSection = dynamic(() => import('./sections/contracts').then(module => module.ContractsSection), { loading: PanelLoading });
const ImportProductsModal = dynamic(() => import('./modals/import-products').then(module => module.ImportProductsModal), { loading: PanelLoading });
const AiCopilotModal = dynamic(() => import('@/components/ai/ai-copilot-modal').then(module => module.AiCopilotModal), { ssr: false });

// Warm split bundles after the first screen for offline use.
const warmPanels = [
  () => import('./sections/orders'),
  () => import('./sections/purchases'),
  () => import('./sections/stock'),
  () => import('./sections/reports'),
  () => import('./sections/products'),
  () => import('./sections/backup-help'),
  () => import('./sections/integrations'),
  () => import('./sections/settings'),
  () => import('./sections/salary'),
  () => import('./sections/profit'),
  () => import('./sections/sop'),
  () => import('./sections/client-accounts'),
  () => import('./sections/contracts'),
  () => import('./sections/whatsapp'),
  () => import('./modals/import-products'),
];

export type { Product, LineItem, Sale, Shop, WorkspaceItem } from './pos-shared';
export { APP_THEME_PRESETS } from './pos-shared';

const profitSummary = ({ items, expensesByCategory, ...report }: ProfitReport) => ({ ...report, expensesByCategory, mostProfitableItems: items.slice(0, 8), leastProfitableItems: items.length > 8 ? items.slice(-5) : [] });

export function OfflinePosApp({ webMode = false }: { webMode?: boolean }) {
  const pos = useOfflinePos({ webMode });
  const [aiChatOpen, setAiChatOpen] = React.useState(false);

  const ai = useAiBusiness(pos, () => setAiChatOpen(false));

  const aiBusinessContext = React.useMemo(() => {
    if (!aiChatOpen) return undefined;
    // Sales are stored as ISO timestamps. Keep the AI snapshot on the same
    // YYYY-MM-DD calendar used by the sales register instead of relying on a
    // browser's locale implementation of toLocaleDateString('en-CA').
    const today = calendarDate(new Date().toISOString());
    const monthPrefix = today.slice(0, 7);
    const salesList = (pos.sales || []).filter(isFinancialSale);
    const productsList = pos.products || [];
    const purchasesList = pos.purchases || [];
    // Failed website orders are leads, not orders: the assistant must not count them.
    const webOrders = (pos.websiteOrders || []).filter((o: any) => !isFailedWebsiteOrder(o));
    const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

    const datedSales = salesList.map((sale) => ({ sale, date: calendarDate(sale.date) }));
    const todaySales = datedSales.filter(({ date }) => date === today).map(({ sale }) => sale);
    const monthSales = datedSales.filter(({ date }) => date.slice(0, 7) === monthPrefix).map(({ sale }) => sale);
    const dailyBillingTotals = buildDailyBillingTotals(salesList);
    const totalRevenue = round2(salesList.reduce((acc, s) => acc + (Number(s.total) || 0), 0));
    const todayRevenue = round2(todaySales.reduce((acc, s) => acc + (Number(s.total) || 0), 0));
    const monthRevenue = round2(monthSales.reduce((acc, s) => acc + (Number(s.total) || 0), 0));

    const paymentTotals: Record<string, number> = {};
    for (const s of salesList) {
      const mode = String(s.method || 'Other');
      paymentTotals[mode] = round2((paymentTotals[mode] || 0) + (Number(s.paid) || 0));
    }

    const unpaidBills = salesList
      .filter((s) => saleBalance(s) > 0)
      .slice(0, 15)
      .map((s) => ({
        number: s.number,
        date: calendarDate(s.date),
        customer: s.customer || 'Walk-in',
        items: billItems(s),
        total: round2(Number(s.total) || 0),
        balanceDue: saleBalance(s),
        status: billStatus(s),
      }));

    const itemTotals = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const s of salesList) {
      for (const line of s.items || []) {
        const key = String(line.name || '').trim().toLowerCase();
        if (!key) continue;
        const cur = itemTotals.get(key) || { name: line.name, qty: 0, revenue: 0 };
        cur.qty += Number(line.quantity) || 0;
        cur.revenue = round2(cur.revenue + (Number(line.price) || 0) * (Number(line.quantity) || 0));
        itemTotals.set(key, cur);
      }
    }
    const topProducts = Array.from(itemTotals.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 15);

    const customerTotals = new Map<string, { name: string; bills: number; totalSpent: number }>();
    for (const s of salesList) {
      const name = String(s.customer || 'Walk-in').trim();
      const cur = customerTotals.get(name.toLowerCase()) || { name, bills: 0, totalSpent: 0 };
      cur.bills += 1;
      cur.totalSpent = round2(cur.totalSpent + (Number(s.total) || 0));
      customerTotals.set(name.toLowerCase(), cur);
    }

    const lowStock = (pos.lowStockProducts || []).slice(0, 25).map((p) => ({
      name: p.name,
      stock: p.stock,
      unit: p.stockUnit || 'pcs',
      category: p.category,
    }));

    return {
      asOfDate: today,
      shop: {
        name: pos.shop.name,
        gstin: pos.shop.gstin || null,
        state: pos.shop.state || null,
      },
      salesSummary: {
        allTimeBills: salesList.length,
        allTimeRevenue: totalRevenue,
        todayBills: todaySales.length,
        todayRevenue,
        thisMonthBills: monthSales.length,
        thisMonthRevenue: monthRevenue,
        averageBillAllTime: salesList.length ? round2(totalRevenue / salesList.length) : 0,
        paymentTotals,
        dailyBillingTotals,
      },
      topPayingCustomers: {
        today: topCustomers(salesList, date => date === today),
        yesterday: topCustomers(salesList, date => date === offsetCalendarDate(today, -1)),
        thisMonth: topCustomers(salesList, date => date.slice(0, 7) === monthPrefix),
        allTime: topCustomers(salesList),
      },
      // Totals only: employee names and pay stay on this device.
      ...(pos.features.profit ? { profitThisMonth: profitSummary(profitReport({ ...pos, sales: pos.reportSales }, `${monthPrefix}-01`, today)) } : {}),
      unpaidBills,
      topSellingProducts: topProducts,
      topCustomers: Array.from(customerTotals.values()).sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 15),
      recentBills: salesList.slice(0, 25).map((s) => ({
        number: s.number,
        date: calendarDate(s.date),
        customer: s.customer || 'Walk-in',
        total: round2(Number(s.total) || 0),
        payment: s.method,
        balanceDue: saleBalance(s),
        status: billStatus(s),
        items: billItems(s),
      })),
      products: {
        totalCount: productsList.length,
        lowStockCount: (pos.lowStockProducts || []).length,
        lowStockItems: lowStock,
        catalogSample: productsList.slice(0, 40).map((p) => ({
          name: p.name,
          category: p.category,
          price: p.price,
          stock: p.stock,
          unit: p.stockUnit || 'pcs',
        })),
      },
      purchasesSummary: {
        totalBills: purchasesList.length,
        totalSpend: round2(purchasesList.reduce((acc, p) => acc + (Number(p.totalAmount) || 0), 0)),
        todaySpend: round2(purchasesList.filter((p) => p.purchaseDate === today).reduce((acc, p) => acc + (Number(p.totalAmount) || 0), 0)),
        recentPurchases: purchasesList.slice(0, 15).map((p) => ({
          shopName: p.shopName,
          billNumber: p.billNumber || null,
          date: p.purchaseDate,
          total: round2(Number(p.totalAmount) || 0),
          paymentMode: p.paymentMethod,
          itemsCount: (p.items || []).length,
        })),
      },
      websiteOrdersSummary: {
        totalCount: webOrders.length,
        failedNotCounted: (pos.websiteOrders || []).length - webOrders.length,
        recentOrders: webOrders.slice(0, 10).map((o: any) => ({
          orderNumber: o.orderNumber || o.id,
          date: calendarDate(o.createdAt || o.date),
          customer: o.customerName || 'Customer',
          total: round2(Number(o.total) || 0),
          status: o.status || null,
        })),
      },
    };
  }, [aiChatOpen, pos.sales, pos.products, pos.purchases, pos.websiteOrders, pos.lowStockProducts, pos.shop, pos.reportSales, pos.inventory, pos.salaryPayments, pos.books, pos.features]);

  React.useEffect(() => {
    if (!pos.ready) return;
    let cancelled = false;
    let running = false;
    let timer: number | undefined;
    let idle: number | undefined;
    let next = 0;
    const warmNext = () => {
      if (cancelled || running || next >= warmPanels.length || (!navigator.onLine && !window.electronAPI)) return;
      running = true;
      void warmPanels[next]().then(() => {
        next += 1;
        running = false;
        if (!cancelled) timer = window.setTimeout(warmNext, 250);
      }).catch(() => { running = false; });
    };
    const schedule = () => {
      if (typeof window.requestIdleCallback === 'function') {
        idle = window.requestIdleCallback(warmNext, { timeout: 5000 });
      } else {
        timer = window.setTimeout(warmNext, 1500);
      }
    };
    schedule();
    window.addEventListener('online', schedule);
    return () => {
      cancelled = true;
      window.removeEventListener('online', schedule);
      if (timer !== undefined) window.clearTimeout(timer);
      if (idle !== undefined && typeof window.cancelIdleCallback === 'function') window.cancelIdleCallback(idle);
    };
  }, [pos.ready]);
  const {
    activeTenantId, shop, industry, features, sales, orderImportOpen, tab, setTab,
    collectBalanceSale, editPaymentSale, orderDetails, websiteOrderDetails, setWebsiteOrderDetails, checkoutOpen,
    optionsProduct, setOptionsProduct, dayEndOpen, setDayEndOpen, online, ready, loadedTenantId,
    authReady, toasts, dismissToast, setToast, mobileMenu, setMobileMenu, sidebarCollapsed,
    storageMode, storageLocked, storageConsent, calculatorOpen, lastBackupAt, addProductModalOpen,
    importExcelModalOpen, completedSale, paperWidth, vaultEncrypted, counterLocked, invoiceViewer,
    openOrderTab, deleteProductTarget, stockModalProduct, recordAudit, nativeModalOpen, isPreorder,
    hasBillableItems, syncMode, cloudActive, pendingCount, requestSync, scopedOrderBook,
    addConfiguredLine, deleteWebsiteOrder, billWebsiteOrderInPos, exportBackup, backupAgeDays,
    billsSinceBackup, backupOverdue, allowDeviceStorage, deferDeviceStorage, navIdFor, isOrderTab,
  } = pos;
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
      <Sidebar pos={pos} />

      {/* 2. Main Work Area */}
      <section className="pos-main">
        {/* Top Header Bar */}
        <TopBar pos={pos} onOpenAiChat={() => setAiChatOpen(true)} />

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
            { id: 'billing', label: industry.key === 'software' ? 'Client Invoices' : 'New Bill', visible: features.billing },
            { id: 'all-orders', label: `Orders (${scopedOrderBook.length})`, visible: features.orders || features.websiteOrders },
            { id: 'client-accounts', label: 'Client Accounts', visible: industry.key === 'software' },
            { id: 'contracts', label: 'Subscriptions & AMC', visible: industry.key === 'software' },
            { id: 'salary', label: 'Staff & Salary', visible: features.salary },
            { id: 'purchases', label: 'Purchases', visible: features.purchases },
            { id: 'inventory', label: 'Stock', visible: features.inventory },
            { id: 'products', label: industry.key === 'boutique' ? 'Collection' : industry.key === 'software' ? 'Services & Products' : 'Products', visible: features.products },
            { id: 'sales-report', label: 'Reports', visible: features.reports },
            { id: 'profit', label: 'Profit & Audit', visible: features.profit },
            { id: 'sop', label: 'Checklists', visible: features.sop },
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

        {!webMode && storageConsent === null && (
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

        {webMode && !pos.cloudDb?.configured && tab !== 'help' && (
          <div className="pos-backup-banner" role="status">
            <AlertCircle size={18} />
            <span>
              <b>Web mode uses Setting Cloud only.</b>{' '}
              Connect your Postgres database in Settings to load and save your bills, products, and reports in the cloud.
            </span>
            <button type="button" onClick={() => { setTab('help'); pos.setHelpTab('backup'); }}>Connect Cloud DB</button>
          </div>
        )}

        {!webMode && backupOverdue && tab !== 'help' && (
          <div className="pos-backup-banner" role="status">
            <AlertCircle size={18} />
            <span>
              <b>{lastBackupAt ? `No backup for ${backupAgeDays} days.` : 'You haven’t made a backup yet.'}</b>{' '}
              {billsSinceBackup} bill{billsSinceBackup === 1 ? '' : 's'} exist only inside this app. A backup takes 2 seconds.
            </span>
            <button type="button" onClick={() => void exportBackup()}>Back up now</button>
          </div>
        )}

        {tab === 'dashboard' && <DashboardSection pos={pos} />}

        {/* TAB 1: Fast Billing Checkout */}
        {tab === 'billing' && <BillingSection pos={pos} />}

        {/* TAB 2A / 2B / 2C: Website Orders, Shop Orders, All Orders (Three Dedicated Tabs) */}
        {isOrderTab && <OrdersSection pos={pos} />}

        {/* Purchases & Supplier Bills Tab */}
        {tab === 'purchases' && <PurchasesSection pos={pos} />}

        {tab === 'inventory' && <StockSection pos={pos} />}

        {(tab === 'sales-report' || tab === 'purchase-report') && <ReportsSection pos={pos} />}

        {/* TAB 3: Catalog & Stock Management */}
        {tab === 'products' && <ProductsSection pos={pos} />}

        {/* TAB 5: Account, data on this laptop, backups & helpline */}
        {tab === 'help' && <BackupHelpSection pos={pos} />}

        {tab === 'integrations' && <IntegrationsSection pos={pos} />}

        {/* TAB 4: Store & Tax Settings */}
        {tab === 'settings' && <SettingsSection pos={pos} />}

        {tab === 'client-accounts' && <ClientAccountsSection pos={pos} />}
        {tab === 'contracts' && <ContractsSection pos={pos} />}
        {tab === 'whatsapp' && pos.whatsapp.connection.enabled && <WhatsAppSection key={pos.activeTenantId} pos={pos} />}
        {tab === 'salary' && <SalarySection pos={pos} />}
        {tab === 'profit' && <ProfitSection pos={pos} />}
        {tab === 'sop' && <SopSection pos={pos} />}

        {/* Global Footer */}
        <footer className="pos-footer">
          <span>
            OlaiBooks POS · {shop.name}
          </span>
          <span>
            <span className={`pos-dot ${online ? '' : 'offline'}`} /> {online ? 'Online' : 'Offline'} · {webMode ? (cloudActive ? (pendingCount ? `${pendingCount} to sync (Cloud only)` : 'Cloud only (Setting Cloud)') : 'Connect Setting Cloud') : `${storageMode === 'indexeddb' ? (vaultEncrypted ? 'Encrypted device vault' : 'Device database') : 'Browser storage'} · ${cloudActive ? (pendingCount ? `${pendingCount} to sync (${syncMode === 'auto' ? 'Auto' : 'Manual'})` : `Setting Cloud (${syncMode === 'auto' ? 'Auto' : 'Manual'})`) : 'Local only'}`}
          </span>
        </footer>
      </section>

      {/* Checkout: ONE popup with drop-down steps — Customer → Delivery & design (pre-order) → Advance & payment */}
      {checkoutOpen && (hasBillableItems || isPreorder) && <CheckoutModal pos={pos} />}

      {orderImportOpen && <OrderImportModal pos={pos} />}

      {/* Counter PIN Lock Overlay */}
      {counterLocked && <CounterLockScreen pos={pos} />}

      {/* 2.0 Post-Sale Modal: KOT & Machine Bill Generation */}
      {completedSale && <CompletedSaleModal pos={pos} />}

      {/* In-App Responsive Invoice & KOT Viewer (Mobile & Desktop Friendly with All Action Buttons) */}
      {invoiceViewer && <InvoiceViewerModal pos={pos} />}

      {calculatorOpen && <CalculatorModal pos={pos} />}

      {/* 2.5 In-App Modal: Convert & Install Native App */}
      {nativeModalOpen && <InstallAppModal pos={pos} />}

      {/* 3. In-App Modal: Add or Edit Product (Offline) */}
      {addProductModalOpen && <ProductFormModal pos={pos} />}

      {stockModalProduct && <StockMovementModal pos={pos} />}

      {/* Delete Product Confirmation Modal */}
      {deleteProductTarget && <DeleteProductModal pos={pos} />}

      {/* 4. In-App Modal: Import Excel / CSV / PDF */}
      {importExcelModalOpen && <ImportProductsModal pos={pos} />}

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
      {orderDetails && <OrderDetailsModal pos={pos} />}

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

      {collectBalanceSale && <CollectBalanceModal pos={pos} />}
      {editPaymentSale && <EditPaymentModal pos={pos} />}
      {optionsProduct && (
        <ItemOptionsModal product={optionsProduct} money={money} onAdd={chosen => addConfiguredLine(optionsProduct, chosen)} onClose={() => setOptionsProduct(null)} />
      )}
      {dayEndOpen && (
        <DayEndReportModal
          sales={pos.reportSales}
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
      {aiChatOpen && (
        <AiCopilotModal
          isOpen={aiChatOpen}
          onClose={() => setAiChatOpen(false)}
          businessContext={aiBusinessContext}
          localAnswer={ai.answer}
          command={ai.command}
          examples={[
            ...(features.billing && pos.products[0] ? [`Bill 1 ${pos.products[0].name} for Prem`] : []),
            ...(features.profit ? ['Profit this month', 'Add expense 500 for petrol'] : []),
            ...(features.salary ? ['Salary due this month'] : []),
            ...(features.inventory ? ['Low stock items'] : []),
          ]}
          themeStyle={buildAppThemeVars({ accent: shop.appAccentColor, sidebar: shop.appSidebarColor })}
        />
      )}
    </main>
  );
}
