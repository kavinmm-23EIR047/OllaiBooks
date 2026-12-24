import { Download, Plus, Printer, X, CheckCircle2, Receipt, Share2, Eye } from 'lucide-react';
import {
  printKitchenOrderTicket, printKotAndBill, buildInvoiceShareText, buildInvoiceHtml,
} from '@/lib/print-documents';
import { isAndroidApp, saveMobileDocumentFile, shareMobileDocumentOrText } from '@/lib/native-app';
import { customerLabel, money } from '../pos-shared';
import { dayLabel } from '@/lib/software-business';
import { whatsAppNumber } from '@/lib/whatsapp-messages';
import { WhatsAppBillButton } from '../whatsapp-bill-button';
import type { Pos } from '../use-offline-pos';

/** After a sale: print the bill and the KOT. */
export function CompletedSaleModal({ pos }: { pos: Pos }) {
  const {
    shop, features, notify, setToast, completedSale, setCompletedSale, invoiceTemplate,
    setInvoiceTemplate, paperWidth, setInvoiceViewer, download, printReceipt,
  } = pos;
  if (!completedSale) return null;
  return (
    <div
      className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={event => { if (event.target === event.currentTarget) setCompletedSale(null); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="pos-completed-sale-title"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-in zoom-in-95"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <h2 id="pos-completed-sale-title" className="text-base font-extrabold text-slate-900">
                Bill Completed · {completedSale.number}
              </h2>
              <p className="text-xs text-slate-500">
                {customerLabel(completedSale.customer)} · {completedSale.method} · <strong className="text-slate-900">{money(completedSale.total)}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCompletedSale(null)}
            aria-label="Close completed bill modal"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {((completedSale.deliveryDate || completedSale.advanceAmount !== undefined || completedSale.customisationCharge || completedSale.customisationDescription || completedSale.customisationImage || (completedSale.balanceDue ?? 0) > 0) && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-blue-900">
              <span>{completedSale.orderType || 'Preorder sale'}</span>
              <span>
                Booked: {dayLabel(completedSale.orderDate || completedSale.date)}
                {completedSale.deliveryDate ? ` · Delivery: ${dayLabel(completedSale.deliveryDate)}` : ''}
              </span>
            </div>
            {(completedSale.deliveryAddress || completedSale.customerAddress) && (
              <p className="text-slate-700"><b>Address:</b> {completedSale.deliveryAddress || completedSale.customerAddress}</p>
            )}
            {(completedSale.customisationCharge ?? 0) > 0 && (
              <p className="text-slate-700"><b>Customisation Charge:</b> {money(completedSale.customisationCharge || 0)}</p>
            )}
            {(completedSale.customisationDescription || completedSale.customisationImage) && (
              <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-white p-2">
                {completedSale.customisationImage && (
                  <img src={completedSale.customisationImage} alt="Customisation design" className="h-14 w-14 rounded object-cover border border-slate-200 flex-shrink-0" />
                )}
                {completedSale.customisationDescription && (
                  <div className="min-w-0 flex-1">
                    <span className="block text-[10px] font-bold uppercase text-slate-500">Customisation</span>
                    <p className="text-slate-800 whitespace-pre-line">{completedSale.customisationDescription}</p>
                  </div>
                )}
              </div>
            )}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-white p-2 border border-slate-200">
                <span className="block text-[10px] font-semibold uppercase text-slate-500">Total</span>
                <b className="text-sm font-extrabold text-slate-900 tabular-nums">{money(completedSale.total)}</b>
              </div>
              <div className="rounded-lg bg-emerald-50 p-2 border border-emerald-200">
                <span className="block text-[10px] font-semibold uppercase text-emerald-700">Advance</span>
                <b className="text-sm font-extrabold text-emerald-700 tabular-nums">{money(completedSale.paid)}</b>
              </div>
              <div className={`rounded-lg p-2 border ${Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid) > 0.01 ? 'bg-amber-50 border-amber-200' : 'bg-slate-100 border-slate-200'}`}>
                <span className={`block text-[10px] font-semibold uppercase ${Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid) > 0.01 ? 'text-amber-700' : 'text-slate-500'}`}>Balance</span>
                <b className={`text-sm font-extrabold tabular-nums ${Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid) > 0.01 ? 'text-amber-700' : 'text-slate-700'}`}>
                  {money(Math.max(0, completedSale.balanceDue ?? completedSale.total - completedSale.paid))}
                </b>
              </div>
            </div>
          </div>
        ))}

        <div className="mt-4 space-y-4">
          {/* Machine Print Actions */}
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Print on POS Machine ({paperWidth})
            </p>
            <div className={`grid grid-cols-1 gap-2.5 ${features.kot ? 'sm:grid-cols-2' : ''}`}>
              {features.kot && (
                <button
                  type="button"
                  onClick={() => {
                    try {
                      printKitchenOrderTicket(completedSale, { paperWidth, shopName: shop.name });
                    } catch (err) {
                      setToast(err instanceof Error ? err.message : 'Allow pop-ups to print KOT.');
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900 hover:bg-amber-100 transition"
                >
                  <Printer size={16} /> Print KOT Ticket
                </button>
              )}
              <button
                type="button"
                onClick={() => printReceipt(completedSale)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand-blue)] px-4 py-3 text-xs font-bold text-white shadow-sm hover:bg-[var(--brand-blue-hover)] transition"
              >
                <Receipt size={16} /> Generate Bill ({invoiceTemplate === 'thermal' ? paperWidth : invoiceTemplate === 'classic-gst' ? 'Classic A4' : 'Modern A4'})
              </button>
            </div>
            {features.kot && (
              <button
                type="button"
                onClick={() => {
                  try {
                    printKotAndBill(completedSale, shop, { paperWidth });
                  } catch (err) {
                    setToast(err instanceof Error ? err.message : 'Allow pop-ups to print KOT & Bill.');
                  }
                }}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-900 bg-slate-900 px-4 py-3 text-xs font-bold text-white hover:bg-slate-800 transition"
              >
                <Printer size={16} /> Print KOT + Customer Bill Together (1-Click Machine Job)
              </button>
            )}
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setInvoiceViewer({ sale: completedSale, mode: 'thermal', title: `Bill · ${completedSale.number}` })}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-3 py-2.5 text-xs font-bold text-[var(--brand-blue-hover)] hover:bg-blue-100 transition"
              >
                <Eye size={14} /> View Bill
              </button>
              <button
                type="button"
                onClick={async () => {
                  const html = buildInvoiceHtml(completedSale, shop, { template: invoiceTemplate, paperWidth, autoPrint: false });
                  if (isAndroidApp()) {
                    const res = await saveMobileDocumentFile({ business: shop.name, folder: 'Invoices', fileName: `${completedSale.number}.html`, data: html });
                    if (res.ok) notify('success', 'Saved on phone', res.path);
                    else download(`${completedSale.number}.html`, html, 'text/html;charset=utf-8');
                  } else {
                    download(`${completedSale.number}.html`, html, 'text/html;charset=utf-8');
                    notify('success', 'Invoice downloaded', `${completedSale.number}.html`);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                <Download size={14} /> Save File
              </button>
              <button
                type="button"
                onClick={async () => {
                  const text = buildInvoiceShareText(completedSale, shop);
                  const html = buildInvoiceHtml(completedSale, shop, { template: invoiceTemplate, paperWidth, autoPrint: false });
                  const shared = await shareMobileDocumentOrText({ title: `Invoice ${completedSale.number}`, text, fileName: `${completedSale.number}.html`, fileData: html, business: shop.name });
                  if (!shared.ok) {
                    const phoneClean = whatsAppNumber(completedSale.phone);
                    window.open(`https://wa.me/${phoneClean}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
              >
                <Share2 size={14} /> Share
              </button>
              <WhatsAppBillButton pos={pos} sale={completedSale} />
            </div>
          </div>

          {/* Invoice Template Picker (includes Extra Template) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Choose Invoice Template
              </span>
              <span className="text-[11px] text-slate-500">Paper: {paperWidth}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {([
                { id: 'thermal', label: 'Thermal POS', sub: `${paperWidth} Roll` },
                { id: 'classic-gst', label: 'Classic GST', sub: 'A4 Tax Sheet' },
                { id: 'modern-gst', label: 'Modern GST', sub: 'Extra Template' },
              ] as const).map(tpl => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setInvoiceTemplate(tpl.id)}
                  className={`rounded-lg border p-2 text-left transition ${
                        invoiceTemplate === tpl.id
                          ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--ink)] ring-1 ring-[var(--brand-blue)]'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                >
                  <div className="font-bold">{tpl.label}</div>
                  <div className="text-[10px] text-slate-500">{tpl.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setCompletedSale(null)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Plus size={15} /> Start Next Bill
          </button>
        </div>
      </section>
    </div>
  );
}
