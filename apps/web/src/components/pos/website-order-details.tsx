'use client';

import { isFailedWebsiteOrder } from '@/lib/failed-orders';
import * as React from 'react';
import { AlertCircle, Globe, Trash2, X } from 'lucide-react';
import { displayName } from '@/lib/display-name';

/** Fields shown in their own sections; anything else the website sent goes under "More details". */
const KNOWN_KEYS = new Set([
  'eventId', 'eventType', 'externalOrderId', 'orderNumber', 'orderDate', 'currency', 'customer', 'shippingAddress', 'items',
  'shipping', 'deliveryCharge', 'convenienceFee', 'subtotal', 'total', 'discount', 'couponCode',
  'gst', 'gstAmount', 'taxInclusive', 'inferredTaxRate', 'paymentMethod', 'paymentStatus', 'orderStatus',
  'deliveryDate', 'deliverySlot', 'notes', 'warnings', 'unmatchedItems', 'skuCount',
  '_webhookBillingRules', 'billingRules',
]);

function label(key: string) {
  return key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
}

function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value, null, 1).replace(/[{}"\[\]]/g, '').replace(/\n\s*/g, ' ').trim();
  return String(value);
}

export function WebsiteOrderDetails({ order, money, onClose, onBill, onDelete }: {
  order: any;
  money: (value: number) => string;
  onClose: () => void;
  onBill: () => void;
  onDelete?: () => void;
}) {
  const raw = (order?.rawPayload && typeof order.rawPayload === 'object' ? order.rawPayload : {}) as Record<string, any>;
  const sentCustomer = (raw.customer && typeof raw.customer === 'object' ? raw.customer : {}) as Record<string, any>;
  const customer = order?.customer || {};
  const items: any[] = Array.isArray(order?.items) ? order.items : [];
  const unmatched = new Set<string>(Array.isArray(raw.unmatchedItems) ? raw.unmatchedItems : []);
  const warnings: string[] = Array.isArray(raw.warnings) ? raw.warnings : [];
  const extra = Object.entries(raw).filter(([k, v]) => !KNOWN_KEYS.has(k) && v !== null && v !== undefined && v !== '');
  const customerExtra = Object.entries(sentCustomer).filter(([k, v]) => !['name', 'email', 'phone', 'address', 'city', 'state', 'pincode', 'gstin'].includes(k) && v);
  const [showRawJson, setShowRawJson] = React.useState(false);
  const when = order?.orderDate || order?.createdAt;
  const address = [sentCustomer.address || customer.billingStreet, sentCustomer.city || customer.billingCity, sentCustomer.state || customer.billingState, sentCustomer.pincode || customer.billingPostalCode].filter(Boolean).join(', ');

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
    <div className="flex justify-between gap-3 py-1"><span className="text-slate-500">{k}</span><span className="text-right font-semibold text-slate-900">{v}</span></div>
  );

  return (
    <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Website order ${order?.orderNumber || ''}`} onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700"><Globe size={11} /> {order?.website?.name || 'Website'}</span>
            <h2 className="mt-1 text-base font-extrabold text-slate-900">{order?.orderNumber}</h2>
            <p className="text-slate-500">
              {raw.externalOrderId ? `Website order #${raw.externalOrderId} · ` : ''}
              {when ? new Date(when).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={16} /></button>
        </div>

        {warnings.length > 0 && (
          <div className="mb-3 space-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
            {warnings.map((w) => <p key={w} className="flex gap-1.5"><AlertCircle size={13} className="mt-0.5 shrink-0" />{w}</p>)}
          </div>
        )}

        <section className="mb-3 rounded-xl border border-slate-200 px-3 py-2">
          <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Customer</h3>
          <Row k="Name" v={customer.name || sentCustomer.name || 'Website customer'} />
          {(customer.phone || sentCustomer.phone) && <Row k="Phone" v={<a className="text-[var(--brand-blue)]" href={`tel:${customer.phone || sentCustomer.phone}`}>{customer.phone || sentCustomer.phone}</a>} />}
          {(customer.email || sentCustomer.email) && <Row k="Email" v={customer.email || sentCustomer.email} />}
          {address && <Row k="Address" v={address} />}
          {raw.shippingAddress && <Row k="Deliver to" v={raw.shippingAddress} />}
          {(customer.gstin || sentCustomer.gstin) && <Row k="GSTIN" v={customer.gstin || sentCustomer.gstin} />}
          {customerExtra.map(([k, v]) => <Row key={k} k={label(k)} v={display(v)} />)}
        </section>

        {(raw.deliveryDate || raw.deliverySlot || raw.notes) && (
          <section className="mb-3 rounded-xl border border-slate-200 px-3 py-2">
            <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Delivery &amp; notes</h3>
            {raw.deliveryDate && <Row k="Delivery date" v={raw.deliveryDate} />}
            {raw.deliverySlot && <Row k="Time slot" v={raw.deliverySlot} />}
            {raw.notes && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 px-2 py-1.5 text-slate-800">{raw.notes}</p>}
          </section>
        )}

        <section className="mb-3 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
              <tr><th className="px-3 py-1.5">Item</th><th className="px-2 py-1.5 text-right">Qty</th><th className="px-2 py-1.5 text-right">Rate</th><th className="px-3 py-1.5 text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, i) => (
                <tr key={item.id || i}>
                  <td className="px-3 py-1.5">
                    <b className="text-slate-900">{displayName(item)}</b>
                    {item.sku && <small className="block text-slate-500">SKU {item.sku}</small>}
                    {(unmatched.has(item.name) || !item.productId) && <small className="block font-bold text-amber-700">Not in products</small>}
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{item.quantity}</td>
                  <td className="px-2 py-1.5 text-right tabular-nums">{money(Number(item.unitPrice) || 0)}</td>
                  <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{money(Number(item.total) || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-slate-200 px-3 py-2">
            {(() => {
              const convenienceFee = Number(order?.convenienceFee ?? raw.convenienceFee ?? raw.convenience_fee ?? raw.platformFee ?? raw.platform_fee ?? 0) || 0;
              const explicitDelivery = order?.deliveryCharge ?? raw.shipping ?? raw.deliveryCharge ?? raw.delivery_charge ?? raw.shippingCharge;
              const deliveryCharge = explicitDelivery !== undefined && explicitDelivery !== null
                ? Number(explicitDelivery) || 0
                : Math.max(0, (Number(order?.shippingTotal) || 0) - convenienceFee);
              const feeTotal = deliveryCharge + convenienceFee > 0 ? deliveryCharge : Number(order?.shippingTotal) || 0;
              return (
                <>
                  <Row k="Subtotal" v={money(Number(order?.subtotal) || 0)} />
                  {Number(order?.taxTotal) > 0 && (
                    <Row k={`GST${raw.taxInclusive ? ' (Inclusive)' : ''}`} v={money(Number(order.taxTotal))} />
                  )}
                  {Number(order?.taxTotal) <= 0 && (typeof raw.gst === 'string' && raw.gst.trim() || raw.taxInclusive) && (
                    <Row k="GST" v={typeof raw.gst === 'string' && raw.gst.trim() ? raw.gst : 'Inclusive on product price'} />
                  )}
                  {feeTotal > 0 && <Row k="Delivery charge" v={money(feeTotal)} />}
                  {convenienceFee > 0 && <Row k="Convenience fee" v={money(convenienceFee)} />}
                </>
              );
            })()}
            {Number(order?.discountTotal) > 0 && <Row k={`Discount${raw.couponCode ? ` (${raw.couponCode})` : ''}`} v={`− ${money(Number(order.discountTotal))}`} />}
            <div className="mt-1 flex justify-between border-t border-slate-200 pt-1.5 text-sm"><b>Total</b><b className="tabular-nums">{money(Number(order?.total) || 0)}</b></div>
          </div>
        </section>

        <section className="mb-3 rounded-xl border border-slate-200 px-3 py-2">
          <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Payment</h3>
          {raw.paymentMethod && <Row k="Method (website)" v={raw.paymentMethod} />}
          {raw.paymentStatus && <Row k="Website says" v={raw.paymentStatus} />}
          <Row k="Status here" v={isFailedWebsiteOrder(order) ? 'FAILED · not counted as a sale' : `${order?.paymentStatus || 'PENDING'} · ${order?.orderStatus || 'PENDING'}`} />
          {order?.invoice?.invoiceNumber && <Row k="Invoice" v={order.invoice.invoiceNumber} />}
        </section>

        {extra.length > 0 && (
          <section className="mb-3 rounded-xl border border-slate-200 px-3 py-2">
            <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">More details from the website</h3>
            {extra.map(([k, v]) => <Row key={k} k={label(k)} v={display(v)} />)}
          </section>
        )}

        <section className="mb-3 rounded-xl border border-slate-200 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Diagnostic: Raw website JSON received</span>
            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              {showRawJson ? 'Hide JSON' : 'View JSON'}
            </button>
          </div>
          {showRawJson && (
            <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-slate-900 p-2.5 text-[11px] text-slate-100">
              {JSON.stringify(raw, null, 2)}
            </pre>
          )}
        </section>

        <div className="flex items-center justify-between gap-2">
          <div>
            {onDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 size={13} /> Delete order
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className="pos-secondary-action" onClick={onClose}>Close</button>
            {!isFailedWebsiteOrder(order) && <button type="button" className="pos-primary-action" onClick={onBill}>Bill in POS</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
