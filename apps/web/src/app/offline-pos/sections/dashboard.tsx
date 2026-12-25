import * as React from 'react';
import { ArrowRight, Banknote, CreditCard, FileSpreadsheet, Globe, Package, QrCode, Store } from 'lucide-react';
import { BusinessCalendar, type CalendarDelivery } from '@/components/pos/business-calendar';
import { websiteOrderToPrintableSale } from '@/lib/print-documents';
import { displayName } from '@/lib/display-name';
import { type Sale, shortOrderNumber, money, makeId } from '../pos-shared';
import { t, useLanguage } from '../language';
import type { Pos } from '../use-offline-pos';
import { DashboardBackup } from './dashboard-backup';

const PERIODS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'Last 7 days'], ['month', 'This month']] as const;

const methodIcon = (name: string) => (/upi/i.test(name) ? QrCode : /card/i.test(name) ? CreditCard : Banknote);

/** Dashboard: totals, payments, best sellers and latest orders on the left; the calendar always in sight on the right. */
export function DashboardSection({ pos }: { pos: Pos }) {
  const language = useLanguage();
  const {
    features, sales, websiteOrders, reminders, setReminders, tab, setTab, openOrderDetails, setDayEndOpen, notify,
    setInvoiceViewer, openOrderTab, recordAudit, dashPeriod, setDashPeriod, dashTab, setDashTab, dashSales, dashRevenue,
    dashAverageBill, todayPaymentTotals, topSellingItems, orderBook, dashWebsiteOrders, lowStockProducts,
    calendarDeliveries, upcomingDeliveryCount, pinnedUpcomingCount,
  } = pos;
  const calendar = React.useRef<HTMLElement>(null);
  const openedForCalendar = React.useRef(dashTab === 'reminders');
  React.useEffect(() => {
    // "Deliveries" on the billing screen leads straight to the calendar.
    if (openedForCalendar.current) calendar.current?.scrollIntoView({ block: 'start' });
    setDashTab('overview');
  }, [setDashTab]);
  if (tab !== 'dashboard') return null;

  const recentOrders = orderBook.filter(order => !order.failed).slice(0, 6);
  const payments = Object.entries(todayPaymentTotals).sort((a, b) => b[1] - a[1]);
  const collected = payments.reduce((sum, [, amount]) => sum + amount, 0);
  const planned = upcomingDeliveryCount + pinnedUpcomingCount;

  const saleOf = (delivery: CalendarDelivery): Sale | undefined => {
    const [source, ...rest] = delivery.id.split(':');
    const id = rest.join(':');
    if (source === 'shop') return sales.find(item => item.id === id);
    const order = websiteOrders.find(item => String(item.id) === id);
    return order ? websiteOrderToPrintableSale(order) as unknown as Sale : undefined;
  };
  const missing = () => notify('warning', 'Order not found', 'It is no longer on this device.');

  return (
    <section className="pos-section db">
      <div className="db-head">
        <div className="db-period" role="group" aria-label="Period">
          {PERIODS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={dashPeriod === id} className={dashPeriod === id ? 'active' : ''} onClick={() => setDashPeriod(id)}>{t(label)}</button>
          ))}
        </div>
        <button type="button" className="pos-secondary-action" onClick={() => setDayEndOpen(true)}><FileSpreadsheet size={15} /> {t('Day-end report')}</button>
      </div>

      <div className="db-cards">
        <div className="main"><span>{t('Sales')}</span><b>{money(dashRevenue)}</b><small>{t('{n} shop bills', { n: dashSales.length })}</small></div>
        <button type="button" onClick={() => openOrderTab('all-orders')}>
          <span>{t('Orders')}</span><b>{dashSales.length + dashWebsiteOrders.length}</b>
          <small>{features.websiteOrders ? t('{a} shop · {b} website', { a: dashSales.length, b: dashWebsiteOrders.length }) : t('{n} shop bills', { n: dashSales.length })}</small>
        </button>
        <div><span>{t('Average bill')}</span><b>{money(Math.round(dashAverageBill))}</b><small>{t('per shop bill')}</small></div>
        {features.inventory && (
          <button type="button" className={lowStockProducts.length ? 'warn' : ''} onClick={() => setTab('inventory')}>
            <span>{t('Low stock')}</span><b>{lowStockProducts.length}</b><small>{t(lowStockProducts.length ? 'items to buy' : 'All stock is fine')}</small>
          </button>
        )}
        <button type="button" onClick={() => calendar.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          <span>{t('Coming up')}</span><b>{planned}</b><small>{t('deliveries and dates')}</small>
        </button>
      </div>

      <div className="db-grid">
        <div className="db-main">
          <article className="db-card">
            <header><h2>{t('Payments')}</h2><b>{money(collected)}</b></header>
            {payments.length ? (
              <ul className="db-pay">
                {payments.map(([name, amount]) => {
                  const Icon = methodIcon(name);
                  return (
                    <li key={name}>
                      <Icon size={16} aria-hidden="true" /><span>{t(name)}</span>
                      <i aria-hidden="true"><em style={{ width: `${collected ? Math.max(2, (amount / collected) * 100) : 0}%` }} /></i>
                      <b>{money(amount)}</b>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="db-empty">{t('No bills in this period.')}</p>}
          </article>

          <div className="db-two">
            <article className="db-card">
              <header><h2>{t('Top-selling')}</h2></header>
              {topSellingItems.length ? (
                <ol className="db-list">
                  {topSellingItems.map((item, index) => (
                    <li key={`${item.name}:${index}`}>
                      <i>{index + 1}</i>
                      <span><b>{displayName(item)}</b><small>{t('{n} sold', { n: Number(item.quantity.toFixed(2)) })}</small></span>
                      <strong>{money(item.revenue)}</strong>
                    </li>
                  ))}
                </ol>
              ) : <p className="db-empty">{t('No bills in this period.')}</p>}
            </article>

            <article className="db-card">
              <header><h2>{t('Latest orders')}</h2><button type="button" onClick={() => openOrderTab('all-orders')}>{t('See all')} <ArrowRight size={14} /></button></header>
              {recentOrders.length ? (
                <ul className="db-list">
                  {recentOrders.map(order => (
                    <li key={`${order.source}:${order.id}`}>
                      <i title={order.source === 'shop' ? 'Shop order' : 'Website order'}>{order.source === 'shop' ? <Store size={14} /> : <Globe size={14} />}</i>
                      <span>
                        <b>{order.customerName}</b>
                        <small title={order.orderNumber}>{shortOrderNumber(order.orderNumber)} · {new Date(order.date).toLocaleString(`${language}-IN`, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small>
                      </span>
                      <strong>{money(order.total)}</strong>
                    </li>
                  ))}
                </ul>
              ) : <p className="db-empty">{t('No orders yet.')}</p>}
            </article>
          </div>

          {features.inventory && lowStockProducts.length > 0 && (
            <article className="db-card">
              <header><h2>{t('Low stock')}</h2><button type="button" onClick={() => setTab('inventory')}>{t('See all')} <ArrowRight size={14} /></button></header>
              <ul className="db-low">
                {lowStockProducts.slice(0, 8).map(product => (
                  <li key={product.id}><Package size={15} aria-hidden="true" /><span>{product.name}</span><b>{product.stock} {product.stockUnit || 'pcs'}</b></li>
                ))}
              </ul>
            </article>
          )}
        </div>

        <aside ref={calendar} className="db-side" aria-label={t('Calendar')}>
          <BusinessCalendar
            events={reminders}
            deliveries={calendarDeliveries}
            money={money}
            // An update must not restart the app while a date is being typed.
            onFormOpen={open => setDashTab(open ? 'reminders' : 'overview')}
            onAdd={event => {
              setReminders(current => [...current, { ...event, id: makeId() }].sort((x, y) => x.startsAt.localeCompare(y.startsAt)));
              recordAudit('settings.updated', `Calendar: added “${event.title}”${event.important ? ' (pinned)' : ''}`);
              notify('success', t('Saved to calendar'), event.title);
            }}
            onDelete={id => {
              const removed = reminders.find(item => item.id === id);
              if (!removed) return;
              setReminders(current => current.filter(item => item.id !== id));
              notify('info', t('Removed from calendar'), removed.title, {
                duration: 8000,
                action: { label: t('Undo'), onClick: () => setReminders(current => (current.some(item => item.id === id) ? current : [...current, removed].sort((x, y) => x.startsAt.localeCompare(y.startsAt)))) },
              });
            }}
            onOpenDelivery={delivery => { const sale = saleOf(delivery); if (sale) openOrderDetails(sale); else missing(); }}
            onOpenBill={delivery => { const sale = saleOf(delivery); if (sale) setInvoiceViewer({ sale, mode: 'thermal', title: `Bill · ${sale.number}` }); else missing(); }}
            onTogglePin={id => setReminders(current => current.map(item => item.id === id
              ? { ...item, important: !(item.important || item.kind === 'important'), kind: item.kind === 'important' ? 'event' : item.kind }
              : item))}
          />
        </aside>
      </div>

      <DashboardBackup pos={pos} />
    </section>
  );
}
