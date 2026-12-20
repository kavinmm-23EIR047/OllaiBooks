import { BookOpenText, Feather, HeartHandshake, Landmark, MonitorSmartphone, NotebookPen, ShieldCheck, WifiOff } from 'lucide-react';
import { PalmLeaf } from './palm-leaf';

const EMBLEM_LAYERS = [
  { src: '/splash/ring.png', cls: 'lp-l-ring', d: 0 },
  { src: '/splash/invoice.png', cls: 'lp-l-invoice', d: 180 },
  { src: '/splash/figure.png', cls: 'lp-l-figure', d: 320 },
  { src: '/splash/book.png', cls: 'lp-l-book', d: 460 },
  { src: '/splash/checks.png', cls: 'lp-l-checks', d: 620 },
];

const JOURNEY = [
  {
    icon: Feather,
    era: 'Then',
    title: 'Olai: the palm leaf',
    body: 'For centuries, scholars and traders in Tamil Nadu etched poetry, law and accounts onto dried palm leaves with an iron stylus. The leaves were strung together and kept for generations.',
    art: 'leaf' as const,
  },
  {
    icon: NotebookPen,
    era: 'Yesterday',
    title: 'Paper bill books',
    body: 'Then came the counter notebook and the carbon bill book. Totals are added by hand, there is no backup, and finding one bill at GST time takes an afternoon.',
    art: 'paper' as const,
  },
  {
    icon: MonitorSmartphone,
    era: 'Today',
    title: 'OlaiBooks',
    body: 'The same discipline, made digital. Every bill is numbered, GST is calculated for you, and records are encrypted on your device, backed up and searchable in a second.',
    art: 'digital' as const,
  },
];

const REASONS = [
  { icon: WifiOff, title: 'Works when the internet doesn’t', body: 'Power cut, slow network, festival rush: billing never stops. Bills sync once you’re back online.' },
  { icon: Landmark, title: 'Made for Indian GST', body: 'CGST, SGST and IGST, HSN codes, GSTIN checks and financial-year bill series come built in.' },
  { icon: ShieldCheck, title: 'Your data stays yours', body: 'AES-256 encrypted vault on your device, plus counter lock, audit trail and one-tap backups.' },
  { icon: HeartHandshake, title: 'Simple at a busy counter', body: 'Big tap targets, keyboard shortcuts and a 2-step checkout. New staff pick it up quickly.' },
];

export function WhyOlaiBooks() {
  return (
    <section id="why" className="lp-defer relative scroll-mt-20 overflow-hidden bg-white py-14 sm:py-24">
      <div className="lp-container">
        <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
          {/* Thiruvalluvar emblem in layered 3D */}
          <div className="relative mx-auto w-full max-w-[250px] sm:max-w-[400px] lg:max-w-[460px]" data-tilt="10">
            <div className="lp-emblem px-6 sm:px-10" data-tilt-target>
              <div className="lp-emblem-3d">
                <div className="lp-emblem-edge" />
                <div className="lp-emblem-tile" />
                {EMBLEM_LAYERS.map((layer) => (
                  <img
                    key={layer.src}
                    src={layer.src}
                    alt=""
                    width={768}
                    height={768}
                    loading="lazy"
                    decoding="async"
                    className={`lp-emblem-layer ${layer.cls}`}
                    style={{ ['--d' as string]: `${layer.d}ms` }}
                  />
                ))}
              </div>
              <div className="lp-emblem-shadow" />
            </div>
            <p className="mt-10 text-center text-[13px] font-semibold text-slate-500">
              Our emblem: Thiruvalluvar writing on olai, and the scroll becoming a digital bill.
            </p>
          </div>

          {/* Story */}
          <div>
            <span className="lp-eyebrow lp-eyebrow-leaf" data-reveal>
              <BookOpenText className="h-3.5 w-3.5" /> WHY “OLAI” BOOKS
            </span>
            <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
              Centuries of careful accounts, <span className="lp-fuse">now on your counter.</span>
            </h2>
            <div className="lp-lead mt-5 space-y-4" data-reveal style={{ ['--d' as string]: '120ms' }}>
              <p>
                <strong className="text-[color:var(--lp-ink)]">Olai (ஓலை)</strong> is the Tamil word for the palm leaf our ancestors wrote on.
                <strong className="text-[color:var(--lp-ink)]"> Thiruvalluvar</strong>, the poet-saint of the Thirukkural, set down his verses this way.
                A whole part of the Thirukkural, <em>Porul</em> (பொருள்), is about wealth, work and running affairs well.
              </p>
              <p>
                We named our software after that tradition. OlaiBooks joins the <em>olai</em> to the <em>books</em> every shop keeps,
                and brings Valluvar’s idea of earning rightly and keeping clear accounts to the modern billing counter.
              </p>
            </div>

            <figure className="lp-kural mt-7" data-reveal style={{ ['--d' as string]: '180ms' }}>
              <blockquote className="relative text-[17px] font-semibold leading-8">
                செய்க பொருளைச் செறுநர் செருக்கறுக்கும்
                <br />
                எஃகதனிற் கூரிய தில்.
              </blockquote>
              <figcaption className="relative mt-3 text-[14px] leading-6 text-[#6b5320]">
                “Build wealth. No steel is sharper for cutting down a rival’s pride.” <span className="font-bold">Thirukkural 759</span>
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Olai → paper → digital */}
        <div className="mt-24">
          <p className="lp-mono text-center text-[color:var(--lp-faint)]" data-reveal>
            From palm leaves to digital accounting
          </p>
          <div className="relative mt-8">
          <div className="pointer-events-none absolute left-[16%] right-[16%] top-[76px] hidden h-px bg-gradient-to-r from-[#e3c98d] via-[#bcd0f3] to-[color:var(--lp-blue)] md:block" />
          <ol className="relative grid gap-5 md:grid-cols-3">
            {JOURNEY.map((step, i) => (
              <li key={step.title} className="lp-card lp-lift relative overflow-hidden p-6" data-reveal="flip" style={{ ['--d' as string]: `${i * 140}ms` }}>
                <div className="flex h-[104px] items-center justify-center rounded-2xl bg-[color:var(--lp-soft)]">
                  {step.art === 'leaf' && (
                    <div className="w-[78%] space-y-1.5">
                      <PalmLeaf className="w-full -rotate-2" lines={4} />
                      <PalmLeaf className="ml-3 w-[94%] rotate-1" lines={3} tone="pale" />
                    </div>
                  )}
                  {step.art === 'paper' && (
                    <div className="relative h-[78px] w-[110px] rotate-[-4deg] rounded-md border border-slate-300 bg-white p-2 shadow-sm">
                      {[0, 1, 2, 3, 4].map((row) => (
                        <div key={row} className="mb-1.5 flex justify-between gap-2">
                          <span className="h-1.5 rounded bg-slate-300" style={{ width: `${50 + ((row * 13) % 30)}%` }} />
                          <span className="h-1.5 w-4 rounded bg-slate-400" />
                        </div>
                      ))}
                    </div>
                  )}
                  {step.art === 'digital' && (
                    <div className="flex items-end gap-2">
                      <div className="rounded-[12px] bg-[#0b1530] p-[3px] shadow-md">
                        <img src="/landing/pos-mobile-dashboard.webp" alt="" width={520} height={1125} loading="lazy" decoding="async" className="block h-[84px] w-auto rounded-[9px]" />
                      </div>
                      <div className="rounded-[12px] bg-[#0b1530] p-[3px] shadow-md">
                        <img src="/landing/pos-mobile.webp" alt="" width={520} height={1125} loading="lazy" decoding="async" className="block h-[70px] w-auto rounded-[9px]" />
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${i === 2 ? 'bg-[color:var(--lp-blue)] text-white' : 'bg-[#fbf3df] text-[#8a6420]'}`}>
                    <step.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="lp-mono !text-[11px] text-[color:var(--lp-faint)]">{String(i + 1).padStart(2, '0')} · {step.era}</p>
                    <h3 className="text-[18px] tracking-[-0.02em] text-[color:var(--lp-ink)]">{step.title}</h3>
                  </div>
                </div>
                <p className="mt-3 text-[14px] leading-6 text-slate-600">{step.body}</p>
              </li>
            ))}
          </ol>
          </div>
        </div>

        {/* Why shops pick OlaiBooks: an open row, bold lead-in then the detail */}
        <div className="mt-20 grid gap-x-10 gap-y-10 border-t border-[color:var(--lp-line)] pt-10 sm:grid-cols-2 lg:grid-cols-4">
          {REASONS.map((reason, i) => (
            <div key={reason.title} data-reveal style={{ ['--d' as string]: `${i * 90}ms` }}>
              <reason.icon className="h-5 w-5 text-[color:var(--lp-blue)]" />
              <p className="mt-4 text-[15px] leading-[1.6] text-[color:var(--lp-muted)]">
                <span className="font-semibold text-[color:var(--lp-ink)]">{reason.title}.</span> {reason.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
