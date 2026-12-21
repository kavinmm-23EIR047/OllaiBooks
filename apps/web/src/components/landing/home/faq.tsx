import { MessageCircle, Phone, Plus } from 'lucide-react';

export const FAQS = [
  {
    q: 'Does OlaiBooks really work without internet?',
    a: 'Yes. The Windows, Mac and Android apps bill fully offline. Each bill is saved in an encrypted vault on the device. When the internet comes back, pending bills sync on their own. Sign in online once on a device to turn on offline access.',
  },
  {
    q: 'How does pricing work?',
    a: 'Your first 15 days are free and no card is needed. After the trial, the offline POS setup and licence is ₹8,000 one-time, plus ₹1,200 a month for maintenance, updates and cloud backup support.',
  },
  {
    q: 'Is OlaiBooks ready for GST?',
    a: 'Yes. It applies CGST and SGST within your state or IGST across states, prints HSN codes, checks customer GSTINs, numbers bills per financial year, and exports sales and purchase registers to Excel or PDF for filing.',
  },
  {
    q: 'Which devices and printers can I use?',
    a: 'Windows and Mac desktops and laptops, Android phones and tablets, and any modern web browser. Print 58 mm or 80 mm thermal slips, or A4 GST invoices, from the printer you already have.',
  },
  {
    q: 'Is my shop’s data safe?',
    a: 'Bills are encrypted with AES-256 on your device, so only that device can read them. You can lock the counter screen, see an audit trail of changes, save backups in one tap, and turn on private cloud sync if you want an off-device copy.',
  },
  {
    q: 'Can I bring in website orders from Shopify or WooCommerce?',
    a: 'Yes. Connect your own website, WooCommerce or Shopify store with signed API keys. Online orders land in the POS Orders tab, where you can bill, print and update stock in one click.',
  },
  {
    q: 'Can I add my existing product list?',
    a: 'Yes. Import products from an Excel or CSV file, or a text-based PDF price list. You see a preview of every row, with new and updated items marked, before anything is saved.',
  },
  {
    q: 'Can OlaiBooks remind customers about unpaid bills?',
    a: 'Yes. OlaiBooks can place polite AI voice courtesy calls when an invoice passes its due date. The call confirms the bill was received, asks for an expected payment date, and can send a UPI payment link on WhatsApp.',
  },
];

// Two equal columns of four, so the left and right sides of the section end at the same height.
const COLUMNS = [FAQS.slice(0, 4), FAQS.slice(4)];

export function Faq() {
  return (
    <section id="faq" className="lp-defer scroll-mt-20 border-t border-[color:var(--lp-line)] bg-[color:var(--lp-soft)] py-14 sm:py-24">
      <div className="lp-container">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <span className="lp-eyebrow" data-reveal>FAQ</span>
            <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
              Questions, <span className="lp-fuse">answered.</span>
            </h2>
          </div>
          <div className="lg:col-span-5" data-reveal style={{ ['--d' as string]: '120ms' }}>
            <p className="lp-lead">
              Still unsure? Call us on{' '}
              <a href="tel:+919600732162" className="font-semibold text-[color:var(--lp-blue)] underline-offset-4 hover:underline">+91 96007 32162</a>{' '}
              and we’ll walk you through it.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href="tel:+919600732162" className="lp-btn lp-btn-primary !min-h-[42px] !text-[14px]">
                <Phone className="h-4 w-4" /> Call us
              </a>
              <a href="https://wa.me/919600732162" target="_blank" rel="noopener noreferrer" className="lp-btn lp-btn-ghost !min-h-[42px] !text-[14px]">
                <MessageCircle className="h-4 w-4" /> Chat on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 grid items-start gap-3 lg:grid-cols-2 lg:gap-4">
          {COLUMNS.map((column, c) => (
            <div key={c} className="space-y-3 lg:space-y-4">
              {column.map((item, i) => (
                <details
                  key={item.q}
                  className="lp-faq group rounded-2xl border border-[color:var(--lp-line)] bg-[color:var(--lp-card)]"
                  open={i === 0}
                  data-reveal
                  style={{ ['--d' as string]: `${(c + i) * 50}ms` }}
                >
                  <summary className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5">
                    <span className="text-[16px] font-semibold tracking-[-0.01em] text-[color:var(--lp-ink)]">{item.q}</span>
                    <span className="lp-faq-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color:var(--lp-tint)] text-[color:var(--lp-blue)]">
                      <Plus className="h-4 w-4" />
                    </span>
                  </summary>
                  <p className="px-5 pb-5 text-[15px] leading-7 text-[color:var(--lp-muted)] sm:px-6">{item.a}</p>
                </details>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
