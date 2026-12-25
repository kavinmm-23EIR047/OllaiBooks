import { CheckCircle2, Download, Eye, Plus, Printer, Share2, X } from 'lucide-react';
import {
  printKitchenOrderTicket, printKotAndBill, buildInvoiceShareText, buildInvoiceHtml,
} from '@/lib/print-documents';
import { isAndroidApp, saveMobileDocumentFile, shareMobileDocumentOrText } from '@/lib/native-app';
import { customerLabel, money } from '../pos-shared';
import { dayLabel } from '@/lib/software-business';
import { whatsAppNumber } from '@/lib/whatsapp-messages';
import { WhatsAppBillButton } from '../whatsapp-bill-button';
import { focusBillSearch } from '../use-billing-keys';
import type { Pos } from '../use-offline-pos';
import { t, useLanguage } from '../language';

/** After a sale: print or share it, or press Enter for the next bill. */
export function CompletedSaleModal({ pos }: { pos: Pos }) {
  const {
    shop, features, notify, setToast, completedSale: sale, setCompletedSale, invoiceTemplate,
    setInvoiceTemplate, paperWidth, setInvoiceViewer, download, printReceipt,
  } = pos;
  useLanguage();
  if (!sale) return null;
  const next = () => { setCompletedSale(null); focusBillSearch(); };
  const print = (run: () => void) => () => {
    try { run(); } catch (error) { setToast(error instanceof Error ? error.message : 'Allow pop-ups to print.'); }
  };
  const balance = Math.max(0, sale.balanceDue ?? sale.total - sale.paid);
  const booking = Boolean(sale.deliveryDate || sale.advanceAmount !== undefined || balance > 0.01);
  const saveFile = async () => {
    const html = buildInvoiceHtml(sale, shop, { template: invoiceTemplate, paperWidth, autoPrint: false });
    if (isAndroidApp()) {
      const result = await saveMobileDocumentFile({ business: shop.name, folder: 'Invoices', fileName: `${sale.number}.html`, data: html });
      if (result.ok) { notify('success', 'Saved on phone', result.path); return; }
    }
    download(`${sale.number}.html`, html, 'text/html;charset=utf-8');
    if (!isAndroidApp()) notify('success', 'Bill downloaded', `${sale.number}.html`);
  };
  const share = async () => {
    const text = buildInvoiceShareText(sale, shop);
    const html = buildInvoiceHtml(sale, shop, { template: invoiceTemplate, paperWidth, autoPrint: false });
    const shared = await shareMobileDocumentOrText({ title: `Invoice ${sale.number}`, text, fileName: `${sale.number}.html`, fileData: html, business: shop.name });
    if (!shared.ok) window.open(`https://wa.me/${whatsAppNumber(sale.phone)}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };
  return (
    <div className="bp-back" role="dialog" aria-modal="true" aria-label={`Bill ${sale.number} saved`} data-pos-dialog="bill-done" onMouseDown={event => { if (event.target === event.currentTarget) next(); }}>
      <div className="bp-card">
        <header className="bp-head done">
          <CheckCircle2 size={26} aria-hidden="true" />
          <div><h2>{t('Bill saved')}</h2><span>{sale.number} · {customerLabel(sale.customer)} · {t(sale.method)}</span></div>
          <b>{money(sale.total)}</b>
          <button type="button" aria-label="Close" onClick={next}><X size={18} /></button>
        </header>
        <div className="bp-body">
          {booking && (
            <dl className="bl-sums bp-sums">
              {sale.deliveryDate && <div><dt>{t('Delivery')}</dt><dd>{dayLabel(sale.deliveryDate)}</dd></div>}
              {(sale.deliveryAddress || sale.customerAddress) && <div><dt>{t('Address')}</dt><dd>{sale.deliveryAddress || sale.customerAddress}</dd></div>}
              {(sale.customisationCharge ?? 0) > 0 && <div><dt>{t('Extra charge')}</dt><dd>{money(sale.customisationCharge || 0)}</dd></div>}
              <div><dt>{t('Received')}</dt><dd>{money(sale.paid)}</dd></div>
              <div className="due"><dt>{t('Balance')}</dt><dd>{money(balance)}</dd></div>
            </dl>
          )}
          {(sale.customisationImage || sale.customisationDescription) && (
            <div className="bp-photo">
              {sale.customisationImage && <img src={sale.customisationImage} alt="Design photo" />}
              {sale.customisationDescription && <p>{sale.customisationDescription}</p>}
            </div>
          )}
          <div className={`bp-prints${features.kot ? ' three' : ''}`}>
            <button type="button" className="main" data-print-bill onClick={() => printReceipt(sale)}><Printer size={17} /> {t('Print bill')} <kbd>F7</kbd></button>
            {features.kot && <button type="button" onClick={print(() => printKitchenOrderTicket(sale, { paperWidth, shopName: shop.name }))}><Printer size={17} /> {t('Print KOT')}</button>}
            {features.kot && <button type="button" onClick={print(() => printKotAndBill(sale, shop, { paperWidth }))}><Printer size={17} /> {t('KOT + bill')}</button>}
          </div>
          <div className="bp-links">
            <button type="button" onClick={() => setInvoiceViewer({ sale, mode: 'thermal', title: `Bill · ${sale.number}` })}><Eye size={15} /> {t('View')}</button>
            <button type="button" onClick={() => void saveFile()}><Download size={15} /> {t('Save file')}</button>
            <button type="button" onClick={() => void share()}><Share2 size={15} /> {t('Share')}</button>
          </div>
          <WhatsAppBillButton pos={pos} sale={sale} />
          <label className="bp-field bp-paper">
            <span>{t('Bill design')}</span>
            <select value={invoiceTemplate} onChange={event => setInvoiceTemplate(event.target.value as typeof invoiceTemplate)}>
              <option value="thermal">Thermal roll ({paperWidth})</option>
              <option value="classic-gst">Classic GST (A4)</option>
              <option value="modern-gst">Modern GST (A4)</option>
            </select>
          </label>
        </div>
        <footer className="bp-foot">
          <button type="button" className="main" data-next-bill autoFocus onClick={next}><Plus size={18} /> {t('Next bill')} <kbd>Enter</kbd></button>
        </footer>
      </div>
    </div>
  );
}
