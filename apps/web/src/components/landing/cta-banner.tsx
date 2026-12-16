'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles, CheckCircle2, Download } from 'lucide-react';

export function CtaBanner() {
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);

  React.useEffect(() => {
    try {
      setIsLoggedIn(Boolean(sessionStorage.getItem('billpilot_jwt_token')));
    } catch {
      setIsLoggedIn(false);
    }
  }, []);

  return (
    <section className="py-16 sm:py-24 bg-white dark:bg-slate-900 border-t border-blue-100/80 dark:border-slate-800">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="ob-glass-blue relative overflow-hidden rounded-[32px] px-6 py-14 sm:px-12 sm:py-20 text-white">
          {/* Drifting Liquid Orbs + Animated Glass Specular Sweep */}
          <div className="ob-orb-drift pointer-events-none absolute -top-24 -right-20 h-96 w-96 rounded-full bg-sky-300/30 blur-3xl" />
          <div className="ob-orb-drift-reverse pointer-events-none absolute -bottom-24 -left-20 h-96 w-96 rounded-full bg-emerald-300/20 blur-3xl" />
          <div className="ob-pos-float pointer-events-none absolute top-10 left-12 h-24 w-24 rounded-full bg-white/10 blur-xl" />
          <div className="ob-glass-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent" />

          {/* Frosted Inner Glass Surface Frame */}
          <div className="relative mx-auto max-w-3xl rounded-3xl border border-white/25 bg-white/10 px-5 py-8 sm:px-10 sm:py-10 text-center backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-sky-200 animate-pulse" />
              <span>TRANSFORM YOUR BUSINESS VELOCITY TODAY</span>
            </span>

            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.02em] sm:text-5xl">
              Ready to Accelerate Your{' '}
              <span className="font-serif italic font-normal text-[1.12em] tracking-normal text-sky-200">
                Store Billing?
              </span>
            </h2>

            <p className="mt-4 text-base sm:text-lg text-blue-50/95 leading-relaxed max-w-2xl mx-auto">
              &ldquo;Olaiyil irundhu digital kanaku vari&rdquo; — From palm leaves to digital accounting. Start your 15-day free trial of OlaiBooks Offline POS, then ₹8,000 one-time setup + ₹1,200/month maintenance.
            </p>

            {/* CTAs */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              {isLoggedIn ? (
                <Link
                  href="/web-offline"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm sm:text-base font-extrabold text-[#0066FF] shadow-xl hover:bg-blue-50 hover:-translate-y-0.5 active:scale-95 transition-all"
                >
                  <span>Open Offline POS</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login?mode=register"
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm sm:text-base font-extrabold text-[#0066FF] shadow-xl hover:bg-blue-50 hover:-translate-y-0.5 active:scale-95 transition-all"
                  >
                    <span>Start 15-Day Free Trial</span>
                    <ArrowRight className="h-5 w-5" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-xl border border-white/45 bg-white/15 px-6 py-3.5 text-sm sm:text-base font-bold text-white backdrop-blur-md hover:bg-white/25 hover:-translate-y-0.5 active:scale-95 transition-all"
                  >
                    <span>Sign In</span>
                  </Link>
                </>
              )}
              <a
                href="#download-app"
                className="inline-flex items-center gap-2 rounded-xl border border-white/35 bg-white/10 px-5 py-3.5 text-sm sm:text-base font-bold text-white backdrop-blur-md hover:bg-white/20 hover:-translate-y-0.5 active:scale-95 transition-all"
              >
                <Download className="h-4 w-4" />
                <span>Download Offline POS</span>
              </a>
            </div>

            {/* Guarantee checklist */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs font-medium text-blue-50">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                No Credit Card Required
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                Instant 60-Second Onboarding
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                Full GST &amp; Offline Security
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

