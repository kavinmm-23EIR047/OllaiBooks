import Link from 'next/link';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';

const PLANS = [
  {
    name: 'Free trial',
    price: '₹0',
    suffix: 'for 15 days',
    note: 'No card needed',
    description: 'Try the full offline POS at your counter before you pay anything.',
    features: [
      'Full POS on Windows, Android, Mac and web',
      'GST billing, thermal slips and A4 invoices',
      'Your store type set up for you (bakery, boutique, salon, retail and more)',
      'Website order connection',
      'Local backups and optional cloud sync',
    ],
    highlight: false,
  },
  {
    name: 'Offline POS licence',
    price: '₹8,000',
    suffix: 'one-time setup',
    note: '+ ₹1,200 / month maintenance after the trial',
    description: 'Own your store setup, with updates and support every month.',
    features: [
      'Complete offline POS licence and counter setup',
      'Unlimited bills, fast even with zero internet',
      'App updates and GST rule changes as they happen',
      'Private cloud sync with one-click restore',
      'Priority support on call and WhatsApp',
    ],
    highlight: true,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="lp-defer scroll-mt-20 bg-white py-14 sm:py-24">
      <div className="lp-container">
        <div className="mx-auto max-w-2xl text-center">
          <span className="lp-eyebrow" data-reveal>SIMPLE PRICING</span>
          <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
            Start free. <span className="lp-fuse">Pay only when you’re sure.</span>
          </h2>
          <p className="lp-lead mt-4" data-reveal style={{ ['--d' as string]: '120ms' }}>
            15 days free, then ₹8,000 one-time setup and ₹1,200 a month for maintenance, updates and support.
          </p>
        </div>

        <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
          {PLANS.map((plan, i) => (
            <div
              key={plan.name}
              data-reveal="tilt"
              style={{ ['--d' as string]: `${i * 120}ms` }}
              className={`relative flex flex-col rounded-2xl p-7 sm:p-8 ${
                plan.highlight
                  ? 'bg-[color:var(--lp-deep)] text-white ring-1 ring-white/10 shadow-[0_32px_64px_-32px_rgba(0,50,140,0.65)]'
                  : 'lp-card'
              }`}
            >
              {plan.highlight && (
                <span className="absolute -top-3 right-7 rounded-full bg-[color:var(--lp-blue)] px-3 py-1 text-[11px] font-bold tracking-wide text-white">
                  MOST SHOPS PICK THIS
                </span>
              )}
              <h3 className={`text-[18px] font-extrabold ${plan.highlight ? 'text-white' : 'text-[color:var(--lp-ink)]'}`}>{plan.name}</h3>
              <p className={`mt-1 text-[14px] ${plan.highlight ? 'text-slate-300' : 'text-slate-500'}`}>{plan.description}</p>
              <p className="mt-6 flex items-baseline gap-2">
                <span className="text-[44px] font-extrabold tracking-tight">{plan.price}</span>
                <span className={`text-[14px] font-semibold ${plan.highlight ? 'text-slate-300' : 'text-slate-500'}`}>{plan.suffix}</span>
              </p>
              <p className={`mt-1 text-[13px] font-bold ${plan.highlight ? 'text-[#8fb8ff]' : 'text-[color:var(--lp-blue)]'}`}>{plan.note}</p>
              <ul className={`mt-6 flex-1 space-y-3 border-t pt-6 ${plan.highlight ? 'border-white/10' : 'border-[color:var(--lp-line)]'}`}>
                {plan.features.map((feature) => (
                  <li key={feature} className={`flex items-start gap-3 text-[14px] leading-6 ${plan.highlight ? 'text-slate-200' : 'text-slate-700'}`}>
                    <Check className={`mt-1 h-4 w-4 shrink-0 ${plan.highlight ? 'text-[#8fb8ff]' : 'text-emerald-600'}`} />
                    {feature}
                  </li>
                ))}
              </ul>
              <Link
                href="/login?mode=register"
                className={`lp-btn mt-8 w-full ${plan.highlight ? 'bg-[color:var(--lp-blue)] text-white hover:bg-[color:var(--lp-blue-deep)]' : 'lp-btn-ghost'}`}
              >
                Start free 15-day trial <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>

        <p className="mt-8 flex items-center justify-center gap-2 text-center text-[13px] font-semibold text-slate-500" data-reveal>
          <ShieldCheck className="h-4 w-4 text-emerald-600" /> Your bills stay on your device even if you stop paying. Nothing is deleted.
        </p>
      </div>
    </section>
  );
}
