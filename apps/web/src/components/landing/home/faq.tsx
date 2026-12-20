import { Plus } from 'lucide-react';

const FAQS = [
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

export function Faq() {
  return (
    <section id="faq" className="lp-defer scroll-mt-20 border-t border-[color:var(--lp-line)] bg-[color:var(--lp-soft)] py-14 sm:py-24">
      <div className="lp-container grid gap-12 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <span className="lp-eyebrow" data-reveal>FAQ</span>
          <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
            Questions, <span className="lp-fuse">answered.</span>
          </h2>
          <p className="lp-lead mt-4" data-reveal style={{ ['--d' as string]: '120ms' }}>
            Still unsure? Call us on{' '}
            <a href="tel:+919600732162" className="font-bold text-[color:var(--lp-blue)] underline-offset-4 hover:underline">+91 96007 32162</a>{' '}
            and we’ll walk you through it.
          </p>
        </div>
        <div className="space-y-3 lg:col-span-8">
          {FAQS.map((item, i) => (
            <details key={item.q} className="lp-faq group rounded-2xl border border-[color:var(--lp-line)] bg-white" open={i === 0} data-reveal style={{ ['--d' as string]: `${Math.min(i, 4) * 50}ms` }}>
              <summary className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5">
                <span className="text-[16px] font-bold text-[color:var(--lp-ink)]">{item.q}</span>
                <span className="lp-faq-icon flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#eef4ff] text-[color:var(--lp-blue)]">
                  <Plus className="h-4 w-4" />
                </span>
              </summary>
              <p className="px-5 pb-5 text-[15px] leading-7 text-slate-600 sm:px-6">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
