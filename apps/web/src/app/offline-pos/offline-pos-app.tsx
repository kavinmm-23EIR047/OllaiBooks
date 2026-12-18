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
import { OrdersSection } from './sections/orders';
import { PurchasesSection } from './sections/purchases';
import { StockSection } from './sections/stock';
import { ReportsSection } from './sections/reports';
import { ProductsSection } from './sections/products';
import { BackupHelpSection } from './sections/backup-help';
import { IntegrationsSection } from './sections/integrations';
import { SettingsSection } from './sections/settings';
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
import { ImportProductsModal } from './modals/import-products';
import { OrderDetailsModal } from './modals/order-details';
import { CollectBalanceModal } from './modals/collect-balance';

export type { Product, LineItem, Sale, Shop, WorkspaceItem } from './pos-shared';
export { APP_THEME_PRESETS } from './pos-shared';

export function OfflinePosApp({ webMode = false }: { webMode?: boolean }) {
  const pos = useOfflinePos({ webMode });
  const {
    activeTenantId, shop, industry, features, sales, orderImportOpen, tab, setTab,
    collectBalanceSale, orderDetails, websiteOrderDetails, setWebsiteOrderDetails, checkoutOpen,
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
        <TopBar pos={pos} />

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
