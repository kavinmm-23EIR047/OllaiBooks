import { Download, Printer, X, Share2 } from 'lucide-react';
import { buildKotHtml, buildInvoiceShareText, buildInvoiceHtml } from '@/lib/print-documents';
import { isAndroidApp, saveMobileDocumentFile, shareMobileDocumentOrText } from '@/lib/native-app';
import { customerLabel, money } from '../pos-shared';
import { whatsAppNumber } from '@/lib/whatsapp-messages';
import { WhatsAppBillButton } from '../whatsapp-bill-button';
import type { Pos } from '../use-offline-pos';

/** In-app invoice and KOT viewer with print and share actions. */
export function InvoiceViewerModal({ pos }: { pos: Pos }) {
  const {
    shop, notify, paperWidth, invoiceViewer, setInvoiceViewer, refreshMobileFiles, download,
  } = pos;
  if (!invoiceViewer) return null;
  const viewerHtml = invoiceViewer.mode === 'kot'
    ? buildKotHtml(invoiceViewer.sale, { paperWidth, shopName: shop.name, autoPrint: false })
    : invoiceViewer.mode === 'kot-and-bill'
      ? buildInvoiceHtml(invoiceViewer.sale, shop, { template: 'thermal', paperWidth, autoPrint: false })
      : buildInvoiceHtml(invoiceViewer.sale, shop, { template: invoiceViewer.mode, paperWidth, autoPrint: false });
  return (
    <div
      className="pos-modal-overlay fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/75 p-2 sm:p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={e => { if (e.target === e.currentTarget) setInvoiceViewer(null); }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={invoiceViewer.title}
        className="flex h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-slate-900">
              {/* Heading follows the selected tab: "Bill · 904" ↔ "GST Invoice · 904" */}
              {({ thermal: 'Bill', 'classic-gst': 'GST Invoice', 'modern-gst': 'GST Invoice', kot: 'KOT', 'kot-and-bill': 'KOT + Bill' } as Record<string, string>)[invoiceViewer.mode] || 'Bill'}
              {' · '}{invoiceViewer.title.includes(' · ') ? invoiceViewer.title.slice(invoiceViewer.title.indexOf(' · ') + 3) : invoiceViewer.title}
            </h2>
            <p className="text-[11px] text-slate-500">{customerLabel(invoiceViewer.sale.customer)} · {money(invoiceViewer.sale.total)}</p>
          </div>
          <button
            type="button"
            onClick={() => setInvoiceViewer(null)}
            aria-label="Close invoice viewer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-white px-4 py-2 text-xs">
          {([
            { id: 'thermal', label: `Thermal (${paperWidth})` },
            { id: 'classic-gst', label: 'Classic GST' },
            { id: 'modern-gst', label: 'Modern GST' },
            { id: 'kot', label: 'KOT' },
          ] as const).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setInvoiceViewer(prev => prev ? { ...prev, mode: opt.id } : null)}
              className={`rounded-lg border px-3 py-1.5 font-bold transition ${invoiceViewer.mode === opt.id ? 'border-[var(--brand-blue)] bg-[var(--brand-blue)] text-white' : 'border-slate-300 bg-slate-50 text-slate-700'}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex-1 bg-slate-200/70 p-2 sm:p-4 overflow-hidden">
          <iframe
            id="pos-invoice-viewer-frame"
            title={invoiceViewer.title}
            srcDoc={viewerHtml}
            className="h-full w-full rounded-xl border border-slate-300 bg-white shadow-inner"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const frame = document.getElementById('pos-invoice-viewer-frame') as HTMLIFrameElement | null;
                try {
                  if (frame?.contentWindow && !isAndroidApp()) {
                    frame.contentWindow.focus();
                    frame.contentWindow.print();
                    return;
                  }
                } catch { /* fallback below */ }
                try {
                  const w = window.open('', '_blank', 'width=800,height=900');
                  if (w) {
                    w.document.open();
                    w.document.write(viewerHtml);
                    w.document.close();
                    w.focus();
                    setTimeout(() => { try { w.print(); } catch { /* ignore */ } }, 200);
                    return;
                  }
                } catch { /* ignore */ }
                notify('info', 'Use Save or Share on mobile', 'Android/iOS apps do not use desktop printer popups directly — tap Save or Share to print/export.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand-blue)] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[var(--brand-blue-hover)]"
            >
              <Printer size={14} /> Print / PDF
            </button>
            <button
              type="button"
              onClick={async () => {
                const fileName = `${invoiceViewer.sale.number}-${invoiceViewer.mode}.html`;
                if (isAndroidApp()) {
                  const res = await saveMobileDocumentFile({ business: shop.name, folder: 'Invoices', fileName, data: viewerHtml });
                  if (res.ok) {
                    void refreshMobileFiles();
                    notify('success', 'Invoice saved on phone', res.path);
                    return;
                  }
                }
                download(fileName, viewerHtml, 'text/html;charset=utf-8');
                notify('success', 'Invoice downloaded', fileName);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Download size={14} /> Save
            </button>
            <button
              type="button"
              onClick={async () => {
                const text = buildInvoiceShareText(invoiceViewer.sale, shop);
                const shared = await shareMobileDocumentOrText({
                  title: invoiceViewer.title,
                  text,
                  fileName: `${invoiceViewer.sale.number}.html`,
                  fileData: viewerHtml,
                  business: shop.name,
                });
                if (!shared.ok) {
                  const phoneClean = whatsAppNumber(invoiceViewer.sale.phone);
                  window.open(`https://wa.me/${phoneClean}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
            >
              <Share2 size={14} /> Share / WhatsApp
            </button>
            <WhatsAppBillButton pos={pos} sale={invoiceViewer.sale} />
          </div>
          <button
            type="button"
            onClick={() => setInvoiceViewer(null)}
            className="flex-1 rounded-xl bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800 sm:flex-none"
          >
            {pos.tab === 'billing' ? 'Next bill' : 'Close'}
          </button>
        </div>
      </section>
    </div>
  );
}
