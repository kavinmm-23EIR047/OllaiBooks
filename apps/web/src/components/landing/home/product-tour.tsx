'use client';

import * as React from 'react';
import { ArrowRight, BarChart3, Check, LayoutDashboard, ReceiptText, ShoppingCart, WifiOff } from 'lucide-react';
import { PhoneFrame } from './device-frames';

type Shot = { src: string; srcSet?: string; width: number; height: number; tall?: boolean; phone?: string };

const TABS: Array<{
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  summary: string;
  points: string[];
  url: string;
  shot: Shot;
}> = [
  {
    id: 'billing',
    icon: ShoppingCart,
    title: 'New Bill',
    summary: 'Tap items, adjust quantity, and the bill and GST total themselves.',
    points: ['Search, categories and one-tap item tiles', 'Counter sale or pre-order in the same screen', 'Hold a bill and serve the next customer'],
    url: 'New Bill',
    shot: { src: '/landing/pos-billing-1600.webp', srcSet: '/landing/pos-billing-900.webp 900w, /landing/pos-billing-1600.webp 1600w', width: 1600, height: 1000, phone: '/landing/pos-mobile.webp' },
  },
  {
    id: 'dashboard',
    icon: LayoutDashboard,
    title: 'Dashboard',
    summary: 'See today at a glance: orders, revenue, average bill and stock alerts.',
    points: ['Today, yesterday, 7 days or this month', 'Payment totals by UPI, cash and card', 'Top-selling items and low-stock warnings'],
    url: 'Dashboard',
    shot: { src: '/landing/pos-dashboard-1600.webp', srcSet: '/landing/pos-dashboard-900.webp 900w, /landing/pos-dashboard-1600.webp 1600w', width: 1600, height: 1000, phone: '/landing/pos-mobile-dashboard.webp' },
  },
  {
    id: 'reports',
    icon: BarChart3,
    title: 'Sales register',
    summary: 'Every bill with taxable value, GST, received and balance, ready for your auditor.',
    points: ['Filter by financial year or dates', 'Download Excel or print a PDF', 'Sales and purchase registers side by side'],
    url: 'Reports',
    shot: { src: '/landing/pos-reports-1600.webp', srcSet: '/landing/pos-reports-900.webp 900w, /landing/pos-reports-1600.webp 1600w', width: 1600, height: 1000 },
  },
  {
    id: 'receipt',
    icon: ReceiptText,
    title: 'Bills & receipts',
    summary: 'Print an 80 mm thermal slip, or switch to Classic or Modern GST A4 layouts.',
    points: ['Amount in words, HSN and payment mode', 'Print, save as PDF or share on WhatsApp', 'Kitchen order tickets (KOT) for restaurants'],
    url: 'Bill INV/26-27/4',
    shot: { src: '/landing/pos-receipt.webp', width: 440, height: 815, tall: true },
  },
];

export function ProductTour() {
  const [active, setActive] = React.useState(0);
  const tabRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
    const next = (active + step + TABS.length) % TABS.length;
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <section id="product" className="lp-defer scroll-mt-20 bg-[color:var(--lp-soft)] py-14 sm:py-24">
      <div className="lp-container">
        <div className="mx-auto max-w-2xl text-center">
          <span className="lp-eyebrow" data-reveal>REAL SCREENS, NOT MOCKUPS</span>
          <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
            The actual app your counter <span className="lp-fuse">will run.</span>
          </h2>
          <p className="lp-lead mt-4" data-reveal style={{ ['--d' as string]: '120ms' }}>
            Every screenshot below comes from the OlaiBooks offline POS, running our demo store with the internet switched off.
          </p>
        </div>

        <div className="mt-14 grid items-start gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          {/* Left column stretches to the screenshot's height: tabs at the top, the offline note pinned to the bottom */}
          <div className="lg:col-span-4 lg:flex lg:flex-col">
          <div role="tablist" aria-label="OlaiBooks screens" aria-orientation="vertical" className="grid grid-cols-2 gap-2 lg:flex lg:flex-col" onKeyDown={onKeyDown} data-reveal="left">
            {TABS.map((tab, i) => {
              const selected = i === active;
              return (
                <button
                  key={tab.id}
                  ref={(el) => { tabRefs.current[i] = el; }}
                  role="tab"
                  type="button"
                  id={`tour-tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`tour-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  className="lp-tab items-center lg:items-start"
                >
                  <span className="lp-tab-bar" />
                  <span className={`flex h-9 w-9 shrink-0 sm:h-10 sm:w-10 items-center justify-center rounded-xl transition-colors ${selected ? 'bg-[color:var(--lp-blue)] text-white' : 'bg-white text-[color:var(--lp-blue)] ring-1 ring-[color:var(--lp-line)]'}`}>
                    <tab.icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-bold leading-tight text-[color:var(--lp-ink)] sm:text-[16px]">{tab.title}</span>
                    <span className="mt-0.5 hidden text-[13px] leading-5 text-slate-500 lg:block">{tab.summary}</span>
                    {selected && (
                      <span className="mt-3 hidden space-y-1.5 lg:block">
                        {tab.points.map((point) => (
                          <span key={point} className="flex items-start gap-2 text-[13px] font-semibold text-slate-700">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> {point}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 hidden items-center gap-3 rounded-2xl border border-[color:var(--lp-line)] bg-[color:var(--lp-card)] p-4 lg:mt-auto lg:flex" data-reveal="left">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--lp-tint)] text-[color:var(--lp-blue)]">
              <WifiOff className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold text-[color:var(--lp-ink)]">Recorded with the internet off</span>
              <span className="block text-[13px] leading-5 text-[color:var(--lp-muted)]">Same screens on every counter.</span>
            </span>
            <a href="/web-offline" className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-[color:var(--lp-blue)] hover:underline">
              Try it <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
          </div>

          <div className="lg:col-span-8" data-reveal="tilt">
            <p className="mb-5 text-center text-[14px] leading-6 text-[color:var(--lp-muted)] lg:hidden">{TABS[active].summary}</p>

            {/* Phones: the real phone screen, readable at this size */}
            <div className="mx-auto w-[min(78vw,300px)] sm:hidden">
              {TABS[active].shot.phone ? (
                <PhoneFrame
                  key={TABS[active].id}
                  src={TABS[active].shot.phone}
                  width={520}
                  height={1125}
                  alt={`${TABS[active].title} in OlaiBooks on a phone`}
                  imgClassName="lp-fade-in"
                />
              ) : (
                <div className="overflow-hidden rounded-xl border border-[color:var(--lp-line)] bg-white p-3 shadow-xl">
                  <img
                    key={TABS[active].id}
                    src={TABS[active].shot.tall ? TABS[active].shot.src : TABS[active].shot.src.replace('-1600', '-900')}
                    width={TABS[active].shot.tall ? TABS[active].shot.width : 900}
                    height={TABS[active].shot.tall ? TABS[active].shot.height : 563}
                    alt={`${TABS[active].title} in OlaiBooks on a phone`}
                    loading="lazy"
                    decoding="async"
                    className="lp-fade-in block h-auto w-full"
                  />
                </div>
              )}
            </div>

          <div className="lp-stage hidden sm:block" data-tilt="4">
            <div className="lp-stage-3d lp-stage-soft" data-tilt-target>
              <div className="lp-frame">
                <div className="lp-frame-bar">
                  <i /><i /><i />
                  <span className="lp-frame-url">olaibooks · {TABS[active].url}</span>
                </div>
                <div className="lp-shot-stack bg-[#eef3fb]">
                  {TABS.map((tab, i) => (
                    <div
                      key={tab.id}
                      id={`tour-panel-${tab.id}`}
                      role="tabpanel"
                      aria-labelledby={`tour-tab-${tab.id}`}
                      aria-hidden={i !== active}
                      className={`lp-shot ${i === active ? 'is-active' : ''} ${tab.shot.tall ? 'flex items-center justify-center p-4 sm:p-6' : ''}`}
                    >
                      {tab.shot.tall ? (
                        <div className="aspect-[1600/1000] w-full">
                          <div className="flex h-full items-center justify-center">
                            <img src={tab.shot.src} width={tab.shot.width} height={tab.shot.height} alt={`${tab.title} in OlaiBooks`} loading="lazy" decoding="async" className="h-full w-auto rounded-md border border-slate-200 bg-white shadow-xl" />
                          </div>
                        </div>
                      ) : (
                        <img
                          src={tab.shot.src}
                          srcSet={tab.shot.srcSet}
                          sizes="(min-width: 1024px) 760px, 94vw"
                          width={tab.shot.width}
                          height={tab.shot.height}
                          alt={`${tab.title} screen in OlaiBooks POS`}
                          loading="lazy"
                          decoding="async"
                          className="block h-auto w-full"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
            <ul className="mx-auto mt-6 grid max-w-md gap-2 sm:max-w-none sm:grid-cols-3 lg:hidden">
              {TABS[active].points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-[13px] font-semibold text-slate-700">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /> {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
