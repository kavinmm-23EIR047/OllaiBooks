import { AlertTriangle, ArrowUpRight, BarChart3, CalendarDays, Check, CreditCard, IndianRupee, QrCode, ReceiptText, Wallet } from 'lucide-react';

// Sample shop figures for the illustration (a week of a small bakery).
const WEEK = [
  { day: 'Mon', value: 8.2 },
  { day: 'Tue', value: 6.9 },
  { day: 'Wed', value: 9.4 },
  { day: 'Thu', value: 7.6 },
  { day: 'Fri', value: 11.8 },
  { day: 'Sat', value: 14.6 },
  { day: 'Sun', value: 12.9 },
];
const MAX = 15;

const KPIS = [
  { icon: IndianRupee, label: 'Revenue today', value: '₹12,940', delta: '+8.4%' },
  { icon: ReceiptText, label: 'Bills today', value: '64', delta: '+6' },
  { icon: Wallet, label: 'Average bill', value: '₹202', delta: '+₹9' },
];

const PAYMENTS = [
  { icon: QrCode, label: 'UPI', share: 62, color: 'var(--f4)' },
  { icon: Wallet, label: 'Cash', share: 29, color: 'var(--f6)' },
  { icon: CreditCard, label: 'Card', share: 9, color: 'var(--f2)' },
];

const POINTS = [
  'Today, yesterday, last 7 days or this month',
  'Payment split across UPI, cash and card',
  'Top-selling items and low-stock alerts',
  'Day-end report ready to print at closing',
];

export function DashboardScene() {
  // Donut segments from the payment split.
  let offset = 0;
  const circumference = 2 * Math.PI * 34;
  return (
    <section className="lp-defer relative overflow-hidden bg-[color:var(--lp-bg)] py-14 sm:py-24">
      <div className="lp-container grid items-center gap-14 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5 lg:order-2">
          <span className="lp-eyebrow" data-reveal>
            <BarChart3 className="h-3.5 w-3.5" /> DASHBOARD
          </span>
          <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
            Your whole shop, <span className="lp-fuse">at a glance.</span>
          </h2>
          <p className="lp-lead mt-4" data-reveal style={{ ['--d' as string]: '120ms' }}>
            Open OlaiBooks and you see how the day is going: sales, bills, how customers paid and what needs restocking. All from bills on
            your device, even offline.
          </p>
          <ul className="mt-7 space-y-3">
            {POINTS.map((point, i) => (
              <li key={point} className="flex items-start gap-3 text-[15px] text-[color:var(--lp-body)]" data-reveal style={{ ['--d' as string]: `${160 + i * 60}ms` }}>
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#eef4ff] text-[color:var(--lp-blue)]">
                  <Check className="h-3 w-3 stroke-[3]" />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-7 lg:order-1" data-reveal="tilt">
          <div className="lp-dash lp-card p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[color:var(--lp-faint)]">Today at a glance</p>
                <p className="text-[18px] font-extrabold text-[color:var(--lp-ink)]">OlaiBooks Demo Store</p>
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-[color:var(--lp-line)] p-1 text-[12px] font-semibold">
                {['Today', '7 days', 'Month'].map((label, i) => (
                  <span key={label} className={`rounded-md px-2.5 py-1 ${i === 1 ? 'bg-[color:var(--lp-blue)] text-white' : 'text-[color:var(--lp-muted)]'}`}>{label}</span>
                ))}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
              {KPIS.map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-[color:var(--lp-line)] p-3 sm:p-4">
                  <div className="flex items-center justify-between">
                    <kpi.icon className="h-4 w-4 text-[color:var(--lp-blue)]" />
                    <span className="hidden items-center gap-0.5 text-[11px] font-bold text-emerald-600 sm:flex">
                      <ArrowUpRight className="h-3 w-3" /> {kpi.delta}
                    </span>
                  </div>
                  <p className="mt-2 text-[18px] font-extrabold tracking-tight text-[color:var(--lp-ink)] sm:text-[22px]">{kpi.value}</p>
                  <p className="text-[11px] text-[color:var(--lp-muted)] sm:text-[12px]">{kpi.label}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-5">
              {/* 7-day sales bars */}
              <div className="rounded-xl border border-[color:var(--lp-line)] p-4 sm:col-span-3">
                <div className="flex items-center justify-between">
                  <p className="text-[13px] font-bold text-[color:var(--lp-ink)]">Sales · last 7 days</p>
                  <CalendarDays className="h-4 w-4 text-[color:var(--lp-faint)]" />
                </div>
                <div className="mt-4 flex h-[130px] items-end gap-2">
                  {WEEK.map((d, i) => (
                    <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      <div className="relative h-full w-full">
                        <div
                          className="lp-bar absolute inset-x-0 bottom-0 h-full rounded-t-[4px]"
                          style={{
                            ['--h' as string]: (d.value / MAX).toFixed(3),
                            ['--d' as string]: `${i * 70}ms`,
                            background: i === 5 ? 'linear-gradient(var(--f5), var(--f3))' : 'linear-gradient(color-mix(in srgb, var(--f6) 55%, transparent), color-mix(in srgb, var(--f4) 45%, transparent))',
                          }}
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-[color:var(--lp-faint)]">{d.day}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment split donut */}
              <div className="rounded-xl border border-[color:var(--lp-line)] p-4 sm:col-span-2">
                <p className="text-[13px] font-bold text-[color:var(--lp-ink)]">How customers paid</p>
                <div className="mt-3 flex items-center gap-4">
                  <div className="lp-donut shrink-0"><svg viewBox="0 0 80 80" className="h-[84px] w-[84px] -rotate-90" aria-hidden="true">
                    <circle cx="40" cy="40" r="34" fill="none" stroke="var(--lp-line)" strokeWidth="10" />
                    {PAYMENTS.map((p) => {
                      const length = (p.share / 100) * circumference;
                      const el = (
                        <circle
                          key={p.label}
                          cx="40" cy="40" r="34" fill="none" stroke={p.color} strokeWidth="10"
                          strokeDasharray={`${length} ${circumference}`}
                          style={{ strokeDashoffset: -offset }}
                        />
                      );
                      offset += length;
                      return el;
                    })}
                  </svg></div>
                  <ul className="space-y-1.5 text-[12px]">
                    {PAYMENTS.map((p) => (
                      <li key={p.label} className="flex items-center gap-2 text-[color:var(--lp-body)]">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
                        {p.label} <b className="text-[color:var(--lp-ink)]">{p.share}%</b>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-3 rounded-xl border border-amber-300/50 bg-amber-50 px-4 py-3">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <p className="text-[13px] text-[color:var(--lp-body)]">
                <b className="text-[color:var(--lp-ink)]">Low stock:</b> Kaju Katli 250g has 4 boxes left.
              </p>
            </div>
            <p className="mt-3 text-right text-[11px] text-[color:var(--lp-faint)]">Sample figures for illustration</p>
          </div>
        </div>
      </div>
    </section>
  );
}
