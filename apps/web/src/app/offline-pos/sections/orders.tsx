import * as React from 'react';
import {
  BadgeIndianRupee, Check, ChevronLeft, ChevronRight, Cloud, CloudOff, Download, Globe,
  FileSpreadsheet, Printer, Search, ShoppingCart, Trash2, Upload, FileText, RefreshCw,
  Receipt, Eye, Ban, MoreHorizontal, Plug, Pencil,
} from 'lucide-react';
import { printKitchenOrderTicket, websiteOrderToPrintableSale } from '@/lib/print-documents';
import { type Sale, shortOrderNumber, webStatusClass, roundMoney, money, dateLabel } from '../pos-shared';
import type { OrderBookEntry } from '@/lib/order-book';
import type { Pos } from '../use-offline-pos';

/** Orders screens: Website Orders, Shop Orders and All Orders. */
export function OrdersSection({ pos }: { pos: Pos }) {
  const {
    shop, features, pendingWebsiteUpdates, remoteWebsiteOrders, setOrderImportOpen,
    websiteOrders, orderBookTab, orderSearch, setOrderSearch,
    tab, setTab, setCollectBalanceSale, setWebsiteOrderDetails, openOrderDetails,
    setCollectBalanceMethod, setCollectBalanceAmount, online, notify, setToast,
    exportingOrdersPdf, paperWidth, setInvoiceViewer, workingWebsiteOrderId,
    openOrderTab, websiteOrdersSavedAt, refreshWebsiteOrders, todaySales, todayRevenue,
    scopedOrderBook, failedOrderCount, setOrderBookTab,
    scopedWebsiteCount, scopedShopCount, visibleOrderBook, ORDERS_PAGE_SIZE, setOrderPage,
    orderPageCount, safeOrderPage, pagedOrderBook, orderMenu, setOrderMenu, todayWebsiteOrders,
    deleteSale, deleteWebsiteOrder, selectedWebsiteOrderIds, setSelectedWebsiteOrderIds, setEditPaymentSale,
    deleteWebsiteOrdersBatch, voidSale, updateWebsiteOrderStatus, generateWebsiteCloudInvoice,
    billWebsiteOrderInPos, exportOrderTabCsv, exportOrderTabPdf, exportBackup, isOrderTab,
  } = pos;
  if (!isOrderTab) return null;
  const acceptFailed = (order: OrderBookEntry) => {
    if (window.confirm(`Did you receive ${money(order.total)} for this order?\n\nIt will become a normal, paid website order.`)) void updateWebsiteOrderStatus(order.id, 'CONFIRMED', 'PAID');
  };
  return (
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
              onClick={() => { void refreshWebsiteOrders(); notify('info', 'Refreshing website orders', 'Fetching latest orders from your connected website.'); }}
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
          <b>{scopedWebsiteCount.toLocaleString('en-IN')}</b>
          <small>{pendingWebsiteUpdates.length ? `${pendingWebsiteUpdates.length} update queued offline` : online ? 'Connected live' : 'Offline cached copy'}</small>
        </div>
      </div>

      <div className="pos-data-card">
        <div className="pos-data-heading">
          <div>
            <h2>{orderBookTab === 'failed' ? 'Failed Website Orders' : tab === 'website-orders' ? 'Website Orders' : tab === 'shop-orders' ? 'Shop Orders' : 'All Orders'}</h2>
            <span>{orderBookTab === 'failed' ? 'Payment or checkout failed on your website. These are not sales and are never counted. Follow them up in WhatsApp → Customers. ' : ''}Showing the current financial year. Shop bills live on this device. Website orders show the copy saved {websiteOrdersSavedAt ? new Date(websiteOrdersSavedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'when you were last online'}{online ? '' : ' (offline view)'}.</span>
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
            {(features.websiteOrders || failedOrderCount > 0) && (
              <button
                role="tab"
                aria-selected={orderBookTab === 'failed'}
                onClick={() => { openOrderTab('website-orders'); setOrderBookTab('failed'); }}
                className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${orderBookTab === 'failed' ? 'border-rose-700 bg-rose-700 text-white shadow-sm' : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'}`}
              >
                Failed ({failedOrderCount})
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
                      : order.failed ? { label: 'Failed', cls: 'bad' }
                      : { label: webStatus.charAt(0) + webStatus.slice(1).toLowerCase(), cls: webStatusClass(webStatus).replace('pos-status-chip ', '') };
                    const subtitle = [
                      order.source === 'website' ? (order.sourceLabel || 'Website') : sale?.websiteOrderId ? 'Website bill' : 'Shop',
                      `${order.items.length} item${order.items.length === 1 ? '' : 's'}`,
                      sale?.orderType ? `${sale.orderType}${sale.tableNumber ? ` · T${sale.tableNumber}` : ''}` : '',
                    ].filter(Boolean).join(' · ');
                    const isChecked = order.source === 'website' && selectedWebsiteOrderIds.includes(order.id);
                    return (
                      <tr key={key} className={sale?.status === 'void' ? 'is-void' : ''} onDoubleClick={() => order.failed ? setWebsiteOrderDetails(order.raw) : setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${shortOrderNumber(order.orderNumber)}` })}>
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
                          <div className={order.failed ? 'cell-main amount text-slate-500 line-through' : 'cell-main amount'}>{money(order.total)}</div>
                          {order.failed && <div className="cell-sub">Not counted</div>}
                          {balance > 0.01 && <div className="cell-sub due">Bal {money(balance)}</div>}
                        </td>
                        <td className="actions">
                          <button type="button" className="pos-icon-btn" title={order.failed ? 'Order details' : 'View bill'} onClick={() => order.failed ? setWebsiteOrderDetails(order.raw) : setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${shortOrderNumber(order.orderNumber)}` })}>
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
              const items: Array<{ label: string; icon: React.ReactNode; onClick: () => void; danger?: boolean; divider?: boolean } | null> = order.failed ? [
                { label: 'Order details', icon: <Receipt size={14} />, onClick: run(() => setWebsiteOrderDetails(order.raw)) },
                { label: 'Payment received', icon: <Check size={14} />, onClick: run(() => acceptFailed(order)) },
                { label: 'Delete order', icon: <Trash2 size={14} />, danger: true, divider: true, onClick: run(() => { void deleteWebsiteOrder(order.id, label, order.total); }) },
              ] : [
                { label: 'View bill', icon: <Eye size={14} />, onClick: run(() => setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${label}` })) },
                { label: 'GST invoice (A4)', icon: <FileText size={14} />, onClick: run(() => setInvoiceViewer({ sale: printable, mode: 'modern-gst', title: `GST Invoice · ${label}` })) },
                features.kot ? { label: 'Print KOT', icon: <Printer size={14} />, onClick: run(() => { try { printKitchenOrderTicket(order.raw, { paperWidth, shopName: shop.name }); } catch (error) { setToast(error instanceof Error ? error.message : 'Could not open kitchen ticket.'); } }) } : null,
                { label: 'Order details', icon: <Receipt size={14} />, onClick: run(() => (sale ? openOrderDetails(sale) : setWebsiteOrderDetails(order.raw))) },
                sale && sale.status !== 'void' ? { label: 'Payments & instalments', icon: <Pencil size={14} />, onClick: run(() => setEditPaymentSale(sale)) } : null,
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
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${order.failed ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>{order.failed ? 'FAILED' : webStatus}</span>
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
                        <b className={`text-base font-extrabold tabular-nums ${order.failed ? 'text-slate-500 line-through' : 'text-slate-900'}`}>{money(order.total)}</b>
                        {order.failed && <span className="block text-[11px] text-slate-600">Not counted</span>}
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
                    {order.failed ? <div className="flex flex-wrap gap-2">
                      <button type="button" className="pos-secondary-action" onClick={() => setWebsiteOrderDetails(order.raw)}><Receipt size={14} /> Order details</button>
                      <button type="button" className="pos-secondary-action" disabled={isBusy} onClick={() => acceptFailed(order)}><Check size={14} /> Payment received</button>
                      <button type="button" className="pos-secondary-action" disabled={isBusy} onClick={() => void deleteWebsiteOrder(order.id, shortOrderNumber(order.orderNumber), order.total)}><Trash2 size={14} /> Delete</button>
                    </div> : <div className="flex flex-wrap gap-2">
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
                    </div>}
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
  );
}
