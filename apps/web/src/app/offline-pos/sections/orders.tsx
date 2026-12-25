import * as React from 'react';
import {
  BadgeIndianRupee, Check, ChevronLeft, ChevronRight, Cloud, CloudOff, Download,
  FileSpreadsheet, Printer, Search, ShoppingCart, Trash2, Upload, FileText, RefreshCw,
  Receipt, Eye, Ban, MoreHorizontal, Plug, Pencil,
} from 'lucide-react';
import { printKitchenOrderTicket, websiteOrderToPrintableSale } from '@/lib/print-documents';
import { type Sale, shortOrderNumber, webStatusClass, roundMoney, money, dateLabel } from '../pos-shared';
import type { OrderBookEntry } from '@/lib/order-book';
import type { Pos } from '../use-offline-pos';
import { ask } from '@/components/ui/ask';

/** Orders screens: Website Orders, Shop Orders and All Orders. */
export function OrdersSection({ pos }: { pos: Pos }) {
  const {
    shop, features, pendingWebsiteUpdates, remoteWebsiteOrders, setOrderImportOpen,
    websiteOrders, orderBookTab, orderSearch, setOrderSearch,
    tab, setTab, setCollectBalanceSale, setWebsiteOrderDetails, openOrderDetails,
    setCollectBalanceMethod, setCollectBalanceAmount, notify, setToast,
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
  const acceptFailed = async (order: OrderBookEntry) => {
    if (await ask(`Did you receive ${money(order.total)} for this order?`, { text: 'It will become a normal, paid website order.', yes: 'Yes, received', no: 'No' })) void updateWebsiteOrderStatus(order.id, 'CONFIRMED', 'PAID');
  };
  return (
    <section className="pos-section">
      <div className="pos-page-heading">
        <div>
          <h1>Orders</h1>
          <p>
            {orderBookTab === 'failed'
              ? 'Payment failed on your website. These are not sales and are never counted.'
              : `Today: ${money(todayRevenue)} from ${todaySales.length} shop bill${todaySales.length === 1 ? '' : 's'} · ${todayWebsiteOrders.length} website order${todayWebsiteOrders.length === 1 ? '' : 's'}`}
            {tab !== 'shop-orders' && websiteOrdersSavedAt ? ` · Website updated ${new Date(websiteOrdersSavedAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}
            {pendingWebsiteUpdates.length ? ` · ${pendingWebsiteUpdates.length} update${pendingWebsiteUpdates.length === 1 ? '' : 's'} waiting for internet` : ''}
          </p>
        </div>
        <div>
          {tab !== 'shop-orders' && (
            <button type="button" className="pos-secondary-action" onClick={() => { void refreshWebsiteOrders(); notify('info', 'Refreshing website orders', 'Getting the latest orders from your website.'); }}>
              <RefreshCw size={15} /> Refresh
            </button>
          )}
          <button type="button" className="pos-secondary-action" disabled={exportingOrdersPdf} onClick={() => void exportOrderTabPdf()}><FileText size={15} /> {exportingOrdersPdf ? 'Making PDF…' : 'PDF'}</button>
          <button type="button" className="pos-secondary-action" onClick={exportOrderTabCsv}><FileSpreadsheet size={15} /> Excel</button>
          <details className="pos-more-menu" onClick={event => { if ((event.target as HTMLElement).closest('[role="menuitem"]')) event.currentTarget.open = false; }} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.open = false; }}>
            <summary className="pos-secondary-action"><MoreHorizontal size={16} /> More</summary>
            <div role="menu">
              <button type="button" role="menuitem" onClick={() => setOrderImportOpen(true)}><Upload size={15} /> Import orders</button>
              <button type="button" role="menuitem" onClick={() => setTab('integrations')}><Plug size={15} /> Connect website</button>
              <button type="button" role="menuitem" onClick={() => void exportBackup()}><Download size={15} /> Full backup</button>
              {tab === 'website-orders' && remoteWebsiteOrders.length > 0 && (
                <button type="button" role="menuitem" className="danger" onClick={() => void deleteWebsiteOrdersBatch(remoteWebsiteOrders.map(o => String(o.id)), `live webhook website order(s) (keeps your imported history)`)}><Trash2 size={15} /> Clear live website orders ({remoteWebsiteOrders.length})</button>
              )}
            </div>
          </details>
        </div>
      </div>

      <div className="pos-list-bar">
        <div className="pos-page-tabs" role="tablist" aria-label="Order source">
          {([
            { tabId: 'all-orders', bookId: 'all', label: 'All', count: scopedOrderBook.length },
            { tabId: 'shop-orders', bookId: 'shop', label: 'Shop', count: scopedShopCount },
            { tabId: 'website-orders', bookId: 'website', label: 'Website', count: scopedWebsiteCount },
          ] as const).map(item => (
            <button key={item.tabId} type="button" role="tab" aria-selected={orderBookTab === item.bookId} onClick={() => openOrderTab(item.tabId)} className={`pos-page-tab${orderBookTab === item.bookId ? ' active' : ''}`}>
              {item.label} <em>{item.count.toLocaleString('en-IN')}</em>
            </button>
          ))}
          {(features.websiteOrders || failedOrderCount > 0) && (
            <button type="button" role="tab" aria-selected={orderBookTab === 'failed'} onClick={() => { openOrderTab('website-orders'); setOrderBookTab('failed'); }} className={`pos-page-tab${orderBookTab === 'failed' ? ' active' : ''}`}>
              Failed <em className={failedOrderCount ? 'warn' : undefined}>{failedOrderCount}</em>
            </button>
          )}
        </div>
        {tab === 'website-orders' && selectedWebsiteOrderIds.length > 0 && (
          <button type="button" className="pos-secondary-action danger" onClick={() => void deleteWebsiteOrdersBatch(selectedWebsiteOrderIds, `selected website order(s)`)}><Trash2 size={15} /> Delete selected ({selectedWebsiteOrderIds.length})</button>
        )}
        <label className="pos-list-search"><Search size={16} aria-hidden="true" /><input value={orderSearch} onChange={e => setOrderSearch(e.target.value)} placeholder="Search bill, customer or item" aria-label="Search orders" /></label>
      </div>

      <div className="pos-list-card">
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

            {/* Phones: one short card per order. Everything else is in the same ⋯ menu as the table. */}
            <div className="pos-order-cards md:hidden">
              {pagedOrderBook.map(order => {
                const key = `${order.source}:${order.id}`;
                const sale = order.source === 'shop' ? (order.raw as Sale) : null;
                const printable = sale ? sale : websiteOrderToPrintableSale(order.raw);
                const webStatus = String(order.raw?.orderStatus || 'PENDING').toUpperCase();
                const isBusy = workingWebsiteOrderId === order.id;
                const balance = sale && sale.status !== 'void' ? Math.max(0, sale.balanceDue ?? order.total - sale.paid) : 0;
                const status = sale
                  ? sale.status === 'void' ? ['Cancelled', 'bad'] : balance > 0.01 ? [`Due ${money(balance)}`, 'wait'] : ['Paid', 'done']
                  : order.failed ? ['Failed', 'bad'] : [webStatus.charAt(0) + webStatus.slice(1).toLowerCase(), webStatusClass(webStatus).replace('pos-status-chip ', '')];
                const openDetails = () => (sale ? openOrderDetails(sale) : setWebsiteOrderDetails(order.raw));
                return (
                  <article key={`m:${key}`}>
                    <button type="button" className="main" onClick={openDetails}>
                      <span><b>{order.customerName}</b><b>{money(order.total)}</b></span>
                      <span><small>{shortOrderNumber(order.orderNumber)} · {order.items.length} item{order.items.length === 1 ? '' : 's'} · {order.paymentMethod}</small><i className={`pos-status-chip ${status[1]}`}>{status[0]}</i></span>
                      <small>{order.source === 'website' ? 'Website · ' : ''}{order.date ? `${dateLabel(order.date)} ${new Date(order.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}{sale?.deliveryDate ? ` · Delivery ${dateLabel(sale.deliveryDate)}` : ''}</small>
                    </button>
                    <div>
                      {order.failed ? (
                        <button type="button" className="pos-secondary-action" disabled={isBusy} onClick={() => acceptFailed(order)}><Check size={15} /> Payment received</button>
                      ) : balance > 0.01 && sale ? (
                        <button type="button" className="pos-primary-action" onClick={() => { setCollectBalanceSale(sale); setCollectBalanceAmount(roundMoney(balance)); setCollectBalanceMethod('UPI'); }}><BadgeIndianRupee size={15} /> Collect balance</button>
                      ) : order.source === 'website' && webStatus !== 'DELIVERED' && webStatus !== 'CANCELLED' ? (
                        <button type="button" className="pos-primary-action" disabled={isBusy} onClick={() => void updateWebsiteOrderStatus(order.id, webStatus === 'PENDING' ? 'CONFIRMED' : 'DELIVERED', webStatus === 'PENDING' ? undefined : 'PAID')}><Check size={15} /> {webStatus === 'PENDING' ? 'Confirm' : 'Paid & delivered'}</button>
                      ) : null}
                      {!order.failed && <button type="button" className="pos-secondary-action" onClick={() => setInvoiceViewer({ sale: printable, mode: 'thermal', title: `Bill · ${shortOrderNumber(order.orderNumber)}` })}><Eye size={15} /> View bill</button>}
                      <button
                        type="button" className="pos-secondary-action more" aria-label={`More actions for ${shortOrderNumber(order.orderNumber)}`} aria-haspopup="menu" aria-expanded={orderMenu?.key === key}
                        onClick={event => {
                          const box = event.currentTarget.getBoundingClientRect();
                          const up = window.innerHeight - box.bottom < 420 && box.top > window.innerHeight / 2;
                          setOrderMenu(orderMenu?.key === key ? null : { key, x: box.right, y: up ? box.top : box.bottom, up });
                        }}
                      ><MoreHorizontal size={17} /></button>
                    </div>
                  </article>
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
