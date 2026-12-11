'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight, Sparkles, CheckCircle2, Play, Download, Quote, WifiOff,
} from 'lucide-react';
import { HeroCockpitGraphic } from '@/components/illustrations/landing-illustrations';
import { APP_VERSION, formatAppVersionLabel } from '@/lib/app-version';

export function HeroSection() {
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);

  React.useEffect(() => {
    try {
      setIsLoggedIn(Boolean(sessionStorage.getItem('billpilot_jwt_token')));
    } catch {
      setIsLoggedIn(false);
    }
  }, []);

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/60 via-white to-white pt-10 pb-16 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-[380px] w-[760px] -translate-x-1/2 rounded-full bg-blue-500/10 blur-[120px]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Version Pill */}
        <div className="flex justify-center">
          <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-blue-200 bg-white/90 px-4 py-1.5 text-xs font-semibold text-blue-700 shadow-xs backdrop-blur dark:border-blue-900/60 dark:bg-slate-900/80 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse flex-shrink-0" />
            <span className="font-bold">OllaiBooks {formatAppVersionLabel(APP_VERSION)}</span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="hidden sm:inline text-slate-600 dark:text-slate-300">
              Smart GST Invoicing, Offline POS &amp; Automated CRM
            </span>
          </div>
        </div>

        {/* Main Hero Copy */}
        <div className="mx-auto mt-6 max-w-4xl text-center">
          <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-5xl lg:text-[54px] lg:leading-[1.1] dark:text-white">
            Billing, Accounting &amp; CRM Built for{' '}
            <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 bg-clip-text text-transparent">
              Effortless Speed
            </span>
          </h1>

          {/* Heritage Bilingual Quotes Card */}
          <figure className="mx-auto mt-6 max-w-2xl rounded-2xl border border-blue-200/80 bg-white/90 px-5 py-3.5 shadow-sm backdrop-blur-sm dark:border-blue-900/60 dark:bg-slate-900/75">
            <blockquote className="flex flex-col items-center gap-1 sm:flex-row sm:justify-center sm:gap-2.5 text-center">
              <Quote className="hidden sm:block h-4 w-4 text-blue-600 flex-shrink-0" />
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                &ldquo;Olaiyil irundhu digital kanaku vari&rdquo;
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">·</span>
              <span className="text-sm sm:text-base font-bold text-blue-700 dark:text-blue-400">
                &ldquo;From palm leaves to digital accounting&rdquo;
              </span>
            </blockquote>
          </figure>

          <p className="mx-auto mt-5 max-w-2xl text-sm sm:text-base lg:text-lg leading-relaxed text-slate-600 dark:text-slate-300">
            Generate Rule 46 GST invoices in 12 seconds, run offline counter POS on Windows and Android, scan supplier bills with AI, and collect payments faster on WhatsApp &amp; UPI.
          </p>

          {/* Clean Primary CTA Pair */}
          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4">
            {isLoggedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm sm:text-base font-bold text-white shadow-lg shadow-blue-500/25 hover:bg-blue-700 active:scale-[0.98] transition-all"
              >
                <span>Enter CRM Workspace</span>
                <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Link>
            ) : (
              <Link
                href="/login?mode=register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm sm:text-base font-bold text-white shadow-lg shadow-blue-500/25 hover:bg-blue-700 active:scale-[0.98] transition-all"
              >
                <Sparkles className="h-4 w-4 text-sky-200" />
                <span>Start 14-Day Free Trial</span>
                <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Link>
            )}
            <a
              href="#download-app"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm sm:text-base font-bold text-slate-800 shadow-xs hover:bg-slate-50 active:scale-[0.98] transition-all dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <Download className="h-4 w-4 text-blue-600" />
              <span>Download Windows &amp; APK</span>
            </a>
          </div>

          {/* Secondary Quick Action Links */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
            {!isLoggedIn && (
              <Link href="/login" className="hover:text-blue-600 transition-colors">
                Sign In to Workspace →
              </Link>
            )}
            <Link href="/web-offline" className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors">
              <WifiOff className="h-3.5 w-3.5 text-emerald-600" />
              Preview Web Offline POS →
            </Link>
            <a href="#invoice-templates" className="hover:text-blue-600 transition-colors">
              GST Invoice Templates
            </a>
            <a href="#interactive-tour" className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors">
              <Play className="h-3 w-3 text-blue-600 fill-blue-600" />
              Interactive Tour
            </a>
          </div>

          {/* Trust Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              No Credit Card Required
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              100% GST &amp; UPI QR Compliant
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Works Online &amp; Offline
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Auto-Updates Across Devices
            </span>
          </div>
        </div>

        {/* Hero Product Cockpit Preview */}
        <div className="mt-10 sm:mt-12 lg:mt-14">
          <div className="mb-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-blue-200/80 bg-white/95 p-3.5 sm:px-5 shadow-md backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex items-center gap-3.5">
              <div className="relative h-11 w-11 sm:h-12 sm:w-12 flex-shrink-0">
                <img
                  src="/illustrations/hero-ai-robot-mascot.png"
                  alt="OllaiBooks AI Assistant"
                  className="h-full w-full object-contain"
                />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 ring-2 ring-white" />
                </span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                    OllaiBooks AI Co-Pilot
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200">
                    ONLINE &amp; OFFLINE READY
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  Creates GST Rule 46 invoices, reads uploaded supplier bills automatically, and triggers UPI payment links.
                </p>
              </div>
            </div>

            <span className="hidden lg:inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 flex-shrink-0">
              Avg Bill Time: 12.4s
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl">
            <HeroCockpitGraphic />
          </div>
        </div>

        {/* Clean Responsive KPI Grid */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-blue-600">12.4s</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">Invoice Generation Time</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600">3.2x</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">Faster Cash Collections</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-blue-600">99.4%</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">Automatic Bookkeeping Accuracy</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-indigo-600">0 hrs</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">Month-End Audit Stress</p>
          </div>
        </div>
      </div>
    </section>
  );
}
