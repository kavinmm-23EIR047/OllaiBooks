import Link from 'next/link';
import { ArrowRight, Check, PlayCircle, ShieldCheck, WifiOff } from 'lucide-react';

const POINTS = ['15-day free trial, no card', 'Bills even without internet', 'GST-ready invoices'];

export function Hero() {
  return (
    <section className="lp-hero relative overflow-hidden pb-16 pt-12 sm:pb-24 sm:pt-20 lg:pt-24">
      <div className="lp-hero-grid-bg" />
      <div className="lp-container relative">
        {/* Copy, centred */}
        <div className="relative z-10 mx-auto max-w-[940px] text-center">
          <div className="lp-enter" style={{ ['--d' as string]: '0ms' }}>
            <span className="lp-eyebrow lp-eyebrow-leaf">ஓலையிலிருந்து டிஜிட்டல் கணக்கு வரை</span>
          </div>

          <h1
            className="lp-enter mt-6 text-[40px] leading-[1.02] tracking-[-0.045em] text-[color:var(--lp-ink)] min-[400px]:text-[46px] sm:text-[64px] lg:text-[80px]"
            style={{ ['--d' as string]: '80ms' }}
          >
            From palm leaves to <br className="hidden sm:block" />
            <span className="lp-fuse sm:whitespace-nowrap">digital accounting.</span>
          </h1>

          <p className="lp-enter lp-lead mx-auto mt-6 max-w-[640px]" style={{ ['--d' as string]: '160ms' }}>
            OlaiBooks is the offline-first billing and GST point-of-sale for Indian shops. Ring up a bill in seconds on Windows,
            Android, Mac or the web. When the internet drops, billing carries on, and every bill stays encrypted on your device.
          </p>

          <div className="lp-enter mt-9 flex flex-col justify-center gap-3 sm:flex-row" style={{ ['--d' as string]: '240ms' }}>
            <Link href="/login?mode=register" className="lp-btn lp-btn-primary">
              Start free 15-day trial <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#product" className="lp-btn lp-btn-ghost">
              <PlayCircle className="h-4 w-4 text-[color:var(--lp-blue)]" /> See the real app
            </a>
          </div>

          <ul className="lp-enter mt-7 flex flex-col items-center gap-2 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-6" style={{ ['--d' as string]: '320ms' }}>
            {POINTS.map((point) => (
              <li key={point} className="flex items-center gap-2 text-[14px] text-[color:var(--lp-muted)]">
                <Check className="h-4 w-4 shrink-0 text-[color:var(--lp-blue)]" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* The real OlaiBooks POS, large and centred */}
        <div className="relative mx-auto mt-14 max-w-[1080px] sm:mt-16">
          {/* Phones: the real phone billing screen */}
          <div className="lp-enter mx-auto w-[min(72vw,290px)] sm:hidden" style={{ ['--d' as string]: '300ms' }}>
            <div className="lp-phone">
              <img src="/landing/pos-mobile.webp" width={520} height={1125} alt="OlaiBooks billing on an Android phone, working offline" fetchPriority="high" decoding="async" />
            </div>
          </div>

          <div className="lp-stage lp-stage-center relative hidden sm:block" data-tilt="3">
            <div className="lp-stage-3d" data-tilt-target>
              <div className="lp-frame">
                <div className="lp-frame-bar">
                  <i /><i /><i />
                  <span className="lp-frame-url">olaibooks · New Bill · Offline</span>
                </div>
                <img
                  src="/landing/pos-billing-1600.webp"
                  srcSet="/landing/pos-billing-900.webp 900w, /landing/pos-billing-1600.webp 1600w"
                  sizes="(min-width: 1140px) 1080px, 94vw"
                  width={1600}
                  height={1000}
                  alt="OlaiBooks POS billing screen with a live bill: items, GST and total due"
                  className="block h-auto w-full"
                  loading="eager"
                  decoding="async"
                />
              </div>

              {/* Phone on the sidebar corner, so it never covers the bill */}
              <div className="lp-z-front absolute -bottom-[7%] -left-[3%] w-[16%]">
                <div className="lp-float">
                  <div className="lp-phone">
                    <img src="/landing/pos-mobile.webp" width={520} height={1125} alt="OlaiBooks billing on an Android phone" decoding="async" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Status chips sit under the screen, never on top of it */}
          <div className="relative mt-8 flex flex-col items-stretch justify-center gap-3 sm:mt-16 sm:flex-row sm:items-center">
            <div className="lp-chip lp-enter" style={{ ['--d' as string]: '500ms' }}>
              <span className="lp-pulse-dot shrink-0" />
              <div className="leading-tight">
                <p className="text-[13px] font-semibold text-[color:var(--lp-ink)]">Bill INV/26-27/4 saved</p>
                <p className="text-[12px] text-[color:var(--lp-muted)]">₹704 paid by UPI · saved offline</p>
              </div>
            </div>
            <div className="lp-chip lp-enter" style={{ ['--d' as string]: '600ms' }}>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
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
