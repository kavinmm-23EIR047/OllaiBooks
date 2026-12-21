import {
  Archive, BadgeIndianRupee, Boxes, CalendarClock, ChefHat, CloudUpload, FileSpreadsheet, Globe, Keyboard,
  Layers3, Lock, Printer, ReceiptIndianRupee, Store, Tags, WifiOff,
} from 'lucide-react';

type Feature = { icon: React.ComponentType<{ className?: string }>; title: string; body: string };

const GROUPS: Array<{ name: string; blurb: string; features: Feature[] }> = [
  {
    name: 'Billing at the counter',
    blurb: 'Fast enough for a rush, simple enough for a new cashier.',
    features: [
      { icon: WifiOff, title: 'Offline billing', body: 'Bill with no internet. Every bill is saved and encrypted on the device, then syncs on its own when you’re back online.' },
      { icon: Printer, title: 'Thermal & A4 bills', body: '58/80 mm thermal slips plus Classic and Modern GST A4 layouts. Print, save as PDF or share on WhatsApp.' },
      { icon: BadgeIndianRupee, title: 'UPI, cash & card', body: 'Record the payment mode on every bill, take advances on pre-orders and collect balances later.' },
      { icon: Keyboard, title: 'Hold bills & shortcuts', body: 'Park a bill, serve the next customer, resume in one tap. Keyboard shortcuts for the busy counter.' },
    ],
  },
  {
    name: 'GST & accounts',
    blurb: 'Clean books your auditor will thank you for.',
    features: [
      { icon: ReceiptIndianRupee, title: 'GST built in', body: 'CGST, SGST and IGST, HSN codes on every line, GSTIN checks, and a bill series per financial year (INV/26-27/1).' },
      { icon: FileSpreadsheet, title: 'Sales & purchase registers', body: 'Filter by financial year or dates, then download Excel or print a PDF. Includes a day-end report.' },
    ],
  },
  {
    name: 'Products & stock',
    blurb: 'Know what you sell and what’s running low.',
    features: [
      { icon: Tags, title: 'Variants, add-ons & choices', body: 'Sizes, weights and flavours with their own prices, plus add-ons like candles or gift wrap.' },
      { icon: Layers3, title: 'Import your catalogue', body: 'Bring in products from Excel, CSV or even a PDF price list. Preview every row before it’s saved.' },
      { icon: Boxes, title: 'Purchases & stock', body: 'Record supplier bills, stock in and out, and get low-stock alerts before a shelf runs empty.' },
    ],
  },
  {
    name: 'Orders',
    blurb: 'Shop orders, website orders and pre-orders in one book.',
    features: [
      { icon: CalendarClock, title: 'Pre-orders & delivery calendar', body: 'Take an advance, set a delivery or trial date, and see every pinned date on the calendar.' },
      { icon: Globe, title: 'Website orders', body: 'Orders from your Shopify, WooCommerce or own website arrive in the POS, ready to bill and print.' },
      { icon: ChefHat, title: 'Restaurant tools', body: 'Dine-in tables, kitchen order tickets (KOT) and item options for cafés and restaurants.' },
    ],
  },
  {
    name: 'Safety & control',
    blurb: 'Your shop’s data stays private and recoverable.',
    features: [
      { icon: Lock, title: 'Encrypted vault & counter lock', body: 'AES-256 encryption on the device, a lock for the counter screen and an audit trail of changes.' },
      { icon: Archive, title: 'Backups in one tap', body: 'Save a backup file anytime. OlaiBooks reminds you when the last backup is getting old.' },
      { icon: CloudUpload, title: 'Optional cloud sync', body: 'Turn on cloud sync to keep a private copy off the device and restore it on a new counter.' },
      { icon: Store, title: 'Multiple stores', body: 'Run more than one shop from one login and switch stores in a tap. Each keeps its own bills.' },
    ],
  },
];

export function Features() {
  return (
    <section id="features" className="lp-defer scroll-mt-20 bg-white py-14 sm:py-24">
      <div className="lp-container">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <span className="lp-eyebrow" data-reveal>EVERYTHING IN ONE APP</span>
            <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
              Every feature a shop counter needs, <span className="lp-fuse">nothing it doesn’t.</span>
            </h2>
          </div>
          <p className="lp-lead lg:col-span-5" data-reveal style={{ ['--d' as string]: '120ms' }}>
            Turn on only what your business uses: tables for a café, measurements and trial dates for a boutique, variants for a bakery.
          </p>
        </div>

        {/* Numbered groups, ruled like ledger pages */}
        <div className="mt-14 border-t border-[color:var(--lp-line)]">
          {GROUPS.map((group, g) => (
            <div key={group.name} className="grid gap-8 border-b border-[color:var(--lp-line)] py-10 lg:grid-cols-12 lg:gap-10 lg:py-12">
              <div className="lg:col-span-4" data-reveal>
                <span className="lp-mono text-[color:var(--lp-blue)]">{String(g + 1).padStart(2, '0')}</span>
                <h3 className="mt-3 text-[22px] leading-tight tracking-[-0.025em] text-[color:var(--lp-ink)]">{group.name}</h3>
                <p className="mt-2 max-w-xs text-[15px] leading-6 text-[color:var(--lp-muted)]">{group.blurb}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
                {group.features.map((feature, i) => (
                  <article key={feature.title} className="lp-card flex gap-3.5 p-5" data-reveal style={{ ['--d' as string]: `${i * 70}ms` }}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[color:var(--lp-line)] bg-[color:var(--lp-soft)] text-[color:var(--lp-blue)]">
                      <feature.icon className="h-[17px] w-[17px]" />
                    </span>
                    <div>
                      <h4 className="text-[15px] font-semibold tracking-[-0.01em] text-[color:var(--lp-ink)]">{feature.title}</h4>
                      <p className="mt-1 text-[13.5px] leading-6 text-[color:var(--lp-muted)]">{feature.body}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
