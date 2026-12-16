'use client';

import * as React from 'react';
import { SpeedComparisonGraphic } from '@/components/illustrations/landing-illustrations';
import { Clock, Database, ArrowRight, Gauge, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { Reveal } from './reveal';

export function VelocitySection() {
  const [dailyBills, setDailyBills] = React.useState<number>(80);

  // Manual register (~2.5 min/bill) vs OlaiBooks POS (~12 sec/bill)
  const minutesSavedPerDay = Math.round(dailyBills * (2.5 - 0.2));
  const hoursSavedPerMonth = Math.round((minutesSavedPerDay * 30) / 60);
  const rawKbPerMonth = Math.round(dailyBills * 30 * 1.4);
  const compressedKbPerMonth = Math.round(rawKbPerMonth * 0.23);

  return (
    <section id="business-velocity" className="py-16 sm:py-24 bg-gradient-to-b from-[#F4F8FF]/60 via-white to-[#EAF2FF]/45 border-y border-blue-100/80 dark:bg-slate-900 dark:border-slate-800">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/90 px-3.5 py-1 text-xs font-bold text-blue-800 shadow-xs dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300">
              <Gauge className="h-3.5 w-3.5 text-[#0066FF]" />
              <span>COUNTER SPEED &amp; CLOUD EFFICIENCY</span>
            </div>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.02em] text-slate-950 sm:text-4xl lg:text-[42px] dark:text-white">
              Faster Checkouts at the Counter.{' '}
              <span className="font-serif italic font-normal text-[1.1em] tracking-normal text-[#0066FF] dark:text-blue-400">
                Lighter Sync in the Cloud.
              </span>
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300">
              Move from slow handwritten books to 12-second billing while compressing Setting Cloud backups by ~77%.
            </p>
          </div>
        </Reveal>

        <Reveal delayMs={80}>
          <div className="mt-12">
            <SpeedComparisonGraphic />
          </div>
        </Reveal>

        <Reveal delayMs={120}>
          <div className="ob-liquid-stage mt-12 rounded-3xl p-5 sm:p-8 lg:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-600">INTERACTIVE COUNTER CALCULATOR</span>
                  <h3 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
                    Calculate Your Time &amp; Data Savings
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Slide to match how many bills your shop prints per day:
                  </p>
                </div>

                <div className="space-y-3 bg-white p-5 rounded-xl border border-slate-200 shadow-xs dark:bg-slate-800 dark:border-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="volume-slider" className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Daily Counter Bills:
                    </label>
                    <span className="rounded-lg bg-blue-600 px-3 py-1 text-sm sm:text-base font-extrabold text-white">
                      {dailyBills} bills/day
                    </span>
                  </div>
                  <input
                    id="volume-slider"
                    type="range"
                    min="10"
                    max="500"
                    step="10"
                    value={dailyBills}
                    onChange={(e) => setDailyBills(Number(e.target.value))}
                    className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                    <span>10 (Boutique)</span>
                    <span>150 (Bakery / Café)</span>
                    <span>500 (Supermarket)</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                    <span>Works offline first so checkout speed never stalls on slow Wi-Fi</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-emerald-500 flex-shrink-0" />
                    <span>Gzip compression keeps your free Neon / Supabase Postgres tier well under limits</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="ob-liquid-card rounded-2xl p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#0066FF]">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="mt-3">
                    <p className="text-3xl font-extrabold text-slate-950 tabular-nums dark:text-white">
                      {hoursSavedPerMonth} hrs
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">Counter Time Saved / Month</p>
                    <p className="text-[11px] text-slate-400 mt-2">
                      Faster customer queues, fewer manual tally errors.
                    </p>
                  </div>
                </div>

                <div className="ob-liquid-card rounded-2xl p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                    <Database className="h-5 w-5" />
                  </div>
                  <div className="mt-3">
                    <p className="text-3xl font-extrabold text-emerald-600 tabular-nums">
                      {(compressedKbPerMonth / 1024).toFixed(1)} MB
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-0.5">Compressed Cloud Footprint / Mo</p>
                    <p className="text-[11px] text-slate-400 mt-2">
                      Down from {(rawKbPerMonth / 1024).toFixed(1)} MB raw JSON using gzip compression.
                    </p>
                  </div>
                </div>

                <div className="sm:col-span-2 rounded-xl border border-blue-200 bg-blue-600 p-5 text-white shadow-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                        START WITHOUT UPFRONT PAYMENT
                      </span>
                      <p className="text-xl sm:text-2xl font-black mt-1">
                        15-Day Free Trial · ₹8,000 POS Setup · ₹1,200/mo
                      </p>
                      <p className="text-xs text-blue-100 mt-1">
                        Test on Windows, Android APK, and Web before paying anything.
                      </p>
                    </div>
                    <Link
                      href="/login?mode=register"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-blue-700 shadow-sm hover:bg-blue-50 active:scale-95 transition-all flex-shrink-0"
                    >
                      <span>Start Free Trial</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* 4 Core Liquid 3D Pillars */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { num: '01', title: 'Instant Offline Billing', body: 'Bills, KOTs, and thermal prints save straight to your device even with zero internet.' },
            { num: '02', title: 'Custom Store Presets', body: 'Bakery, Boutique, Restaurant, Salon, or Grocery — Admin configures modules & categories per store.' },
            { num: '03', title: 'Website Orders + FY Reset', body: 'Connect your own website orders securely to POS and reset bills every April 1 or run continuously.' },
            { num: '04', title: 'Setting Cloud Backup', body: 'Your business data stays in your own Neon/Supabase Postgres — never mixed with anyone else.' },
          ].map((pillar) => (
            <div key={pillar.num} className="ob-liquid-card rounded-2xl p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0066FF] to-sky-500 text-white font-bold text-sm shadow-md shadow-blue-500/25">
                {pillar.num}
              </div>
              <h4 className="mt-4 text-base font-extrabold text-slate-950 dark:text-white">{pillar.title}</h4>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{pillar.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
