import {
  Activity, Banknote, Cloud, Download, Globe, FileSpreadsheet, IndianRupee, Package, ShoppingBag,
  ShoppingCart, CheckCircle2, AlertCircle, RefreshCw, QrCode, CreditCard, Clock, Receipt,
  ShieldCheck, Calendar,
} from 'lucide-react';
import { PageTabs } from '@/components/pos/page-tabs';
import { BusinessCalendar } from '@/components/pos/business-calendar';
import { websiteOrderToPrintableSale } from '@/lib/print-documents';
import { displayName } from '@/lib/display-name';
import { SyncCloudIllustration } from '@/components/illustrations/pos-illustrations';
import { type Sale, shortOrderNumber, money, makeId } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Dashboard screen. */
export function DashboardSection({ pos }: { pos: Pos }) {
  const {
    industry, sales, websiteOrders, reminders, setReminders, tab, setTab, openOrderDetails,
    setDayEndOpen, online, notify, storageMode, lastBackupAt, cloudBackupError, localBackupError,
    cloudBusy, cloudDb, cloudDbBusy, setInvoiceViewer, openOrderTab, recordAudit, dashPeriod,
    setDashPeriod, dashTab, setDashTab, setHelpTab, dashLabel, dashSales, dashRevenue,
    dashAverageBill, todayPaymentTotals, topSellingItems, storageChoice, syncMode, pendingCount,
    orderBook, dashWebsiteOrders, lowStockProducts, calendarDeliveries, upcomingDeliveryCount,
    pinnedUpcomingCount, upcomingReminders, exportBackup, autoDeviceBackup,
  } = pos;
  if (tab !== 'dashboard') return null;
  return (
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
                        <b className="block truncate text-slate-900">{displayName(item)}</b>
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
  );
}
