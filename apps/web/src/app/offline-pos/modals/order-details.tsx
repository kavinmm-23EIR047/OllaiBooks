import { Download, Printer, X, Eye } from 'lucide-react';
import { printKitchenOrderTicket } from '@/lib/print-documents';
import { displayName } from '@/lib/display-name';
import { instalmentStatus, localDate, receiptsOf } from '@/lib/software-business';
import { money } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Order details (owner view). */
export function OrderDetailsModal({ pos }: { pos: Pos }) {
  const {
    shop, features, orderDetails, setOrderDetails, orderDetailsTab, setOrderDetailsTab, setToast,
    paperWidth, setInvoiceViewer,
  } = pos;
  if (!orderDetails) return null;
  const o = orderDetails;
  const day = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const receipts = receiptsOf(o);
  const plan = instalmentStatus(o, localDate(new Date()));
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
                <span className="min-w-0"><b className="block truncate text-slate-900">{displayName(item)}</b><small className="text-xs text-slate-500">{item.quantity} × {money(item.price)}</small></span>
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
            {receipts.map(r => (
              <div key={r.id} className="flex justify-between gap-3 pl-3 text-xs"><span className="text-slate-500">{day(r.date)} · {r.method}{r.reference ? ` · ${r.reference}` : ''}{r.note ? ` · ${r.note}` : ''}</span><span className="tabular-nums text-slate-700">{money(r.amount)}</span></div>
            ))}
            <div className="flex justify-between"><span className="text-slate-500">Balance due</span><b className={`tabular-nums ${balance > 0.01 ? 'text-amber-700' : 'text-emerald-700'}`}>{money(balance)}</b></div>
            {plan.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <b className="text-xs text-slate-700">Instalments</b>
                {plan.map(i => (
                  <div key={i.id} className="flex justify-between gap-3 text-xs"><span className="text-slate-500">{i.label} · due {day(i.dueDate)}</span><span className={`tabular-nums ${i.state === 'overdue' ? 'font-bold text-rose-700' : i.state === 'paid' ? 'text-emerald-700' : 'text-slate-700'}`}>{i.state === 'paid' ? `${money(i.amount)} paid` : `${money(i.pending)} ${i.state === 'overdue' ? 'overdue' : 'pending'}`}</span></div>
                ))}
              </div>
            )}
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
}
