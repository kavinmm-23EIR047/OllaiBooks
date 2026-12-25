import { WebsiteOrderImportModal } from '@/components/pos/website-order-import-modal';
import { isFailedWebsiteOrder } from '@/lib/failed-orders';
import { shopImportKey } from '@/lib/website-order-import';
import {
  DEFAULT_BILL_SERIES, billSequenceOf, financialYearStart, seriesFromLastBill,
} from '@/lib/bill-series';
import { type LineItem, type Sale, roundMoney, money } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Import website or shop orders from a file. */
export function OrderImportModal({ pos }: { pos: Pos }) {
  const {
    activeTenantId, shop, setShop, sales, setSales, importedWebsiteOrders, setImportedWebsiteOrders,
    orderImportOpen, setOrderImportOpen, tab, setTab, notify, purgedSaleIdsRef, savePurgedSaleIds,
    issuedBillNumbers, openOrderTab, recordAudit, total, cloudActive,
  } = pos;
  if (!orderImportOpen) return null;
  return (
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
              ...(isFailedWebsiteOrder(order) ? { status: 'void' as const, voidReason: 'Payment failed' } : order.orderStatus === 'CANCELLED' ? { status: 'void' as const, voidReason: 'Cancelled in import' } : {}),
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
  );
}
