import Link from 'next/link';
import { ArrowRight, Check, PlayCircle, ShieldCheck, WifiOff } from 'lucide-react';
import { PhoneFrame } from './device-frames';

const POINTS = ['15-day free trial, no card', 'Bills even without internet', 'GST-ready invoices'];

export function Hero() {
  return (
    <section className="lp-hero relative overflow-hidden pb-14 pt-10 sm:pb-20 sm:pt-16 lg:pt-20">
      <div className="lp-hero-grid-bg" />
      <div className="lp-container relative">
        {/* Copy, centred */}
        <div className="relative z-10 mx-auto max-w-[820px] text-center">
          <div className="lp-enter" style={{ ['--d' as string]: '0ms' }}>
            <span className="inline-flex items-center gap-2 rounded-full border border-[color:var(--lp-line)] bg-[color:var(--lp-card)] px-3.5 py-1.5 shadow-sm">
              <span className="lp-eyebrow lp-eyebrow-leaf">ஓலையிலிருந்து டிஜிட்டல் கணக்கு வரை</span>
            </span>
          </div>

          <h1
            className="lp-enter mt-5 text-[36px] leading-[1.05] tracking-[-0.04em] text-[color:var(--lp-ink)] min-[400px]:text-[42px] sm:text-[56px] lg:text-[68px]"
            style={{ ['--d' as string]: '80ms' }}
          >
            From palm leaves to <br className="hidden sm:block" />
            <span className="lp-fuse sm:whitespace-nowrap">digital accounting.</span>
          </h1>

          <p className="lp-enter lp-lead mx-auto mt-5 max-w-[600px]" style={{ ['--d' as string]: '160ms' }}>
            OlaiBooks is the offline-first billing and GST point-of-sale for Indian shops. Ring up a bill in seconds on Windows,
            Android, Mac or the web. When the internet drops, billing carries on, and every bill stays encrypted on your device.
          </p>

          <div className="lp-enter mt-8 flex flex-col justify-center gap-3 sm:flex-row" style={{ ['--d' as string]: '240ms' }}>
            <Link href="/login?mode=register" className="lp-btn lp-btn-primary">
              Start free 15-day trial <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#product" className="lp-btn lp-btn-ghost">
              <PlayCircle className="h-4 w-4 text-[color:var(--lp-blue)]" /> See the real app
            </a>
          </div>

          <ul className="lp-enter mt-6 flex flex-col items-center gap-2 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-6" style={{ ['--d' as string]: '320ms' }}>
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2 text-[13.5px] text-[color:var(--lp-muted)]">
                <Check className="h-4 w-4 shrink-0 text-[color:var(--lp-blue)]" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* The real OlaiBooks POS, crisp framed showcase */}
        <div className="relative mx-auto mt-12 max-w-[1040px] sm:mt-14">
          {/* Phones: the real phone billing screen */}
          <div className="lp-enter mx-auto w-[min(72vw,290px)] sm:hidden" style={{ ['--d' as string]: '300ms' }}>
            <PhoneFrame src="/landing/pos-mobile.webp" width={520} height={1125} alt="OlaiBooks billing on an Android phone, working offline" priority />
          </div>

          <div className="relative hidden sm:block">
            <div className="lp-frame shadow-[0_24px_60px_-28px_rgba(11,21,48,0.22)]">
              <div className="lp-frame-bar">
                <i /><i /><i />
                <span className="lp-frame-url">olaibooks · New Bill · Offline</span>
              </div>
              <img
                src="/landing/pos-billing-1600.webp"
                srcSet="/landing/pos-billing-900.webp 900w, /landing/pos-billing-1600.webp 1600w"
                sizes="(min-width: 1140px) 1040px, 94vw"
                width={1600}
                height={1000}
                alt="OlaiBooks POS billing screen with a live bill: items, GST and total due"
                className="block h-auto w-full"
                loading="eager"
                decoding="async"
              />
            </div>

            {/* Phone on the sidebar corner, so it never covers the bill */}
            <div className="lp-z-front absolute -bottom-[6%] left-[1.5%] w-[15.5%] xl:-left-[2.5%]">
              <div className="lp-float">
                <PhoneFrame src="/landing/pos-mobile.webp" width={520} height={1125} alt="OlaiBooks billing on an Android phone" priority />
              </div>
            </div>
          </div>

          {/* Status chips sit under the screen, cleanly aligned */}
          <div className="relative mt-8 grid gap-3 sm:mt-12 sm:grid-cols-2 sm:mx-auto sm:max-w-[680px]">
            <div className="lp-chip lp-enter" style={{ ['--d' as string]: '450ms' }}>
              <span className="lp-pulse-dot shrink-0" />
              <div className="leading-tight">
                <p className="text-[13px] font-semibold text-[color:var(--lp-ink)]">Bill INV/26-27/4 saved</p>
                <p className="text-[12px] text-[color:var(--lp-muted)]">₹704 paid by UPI · saved offline</p>
              </div>
            </div>
            <div className="lp-chip lp-enter" style={{ ['--d' as string]: '520ms' }}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <WifiOff className="h-4 w-4" />
              </span>
              <div className="leading-tight">
                <p className="text-[13px] font-semibold text-[color:var(--lp-ink)]">No internet? Keep billing.</p>
                <p className="flex items-center gap-1 text-[12px] text-[color:var(--lp-muted)]">
                  <ShieldCheck className="h-3 w-3" /> Encrypted, syncs when back online
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
