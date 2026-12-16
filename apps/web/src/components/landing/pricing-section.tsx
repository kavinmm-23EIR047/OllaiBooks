'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, Sparkles, ArrowRight, ShieldCheck, CalendarClock, Wrench } from 'lucide-react';

export function PricingSection() {
  const plans = [
    {
      name: '15-Day Free Trial',
      badge: 'NO CARD NEEDED',
      icon: CalendarClock,
      price: '₹0',
      priceSuffix: 'for 15 days',
      maintenancePill: 'Test full Offline POS before paying anything',
      description: 'Try OlaiBooks at your store counter on Windows, Android & Web.',
      features: [
        'Full Offline POS access across Windows, Android APK & Web',
        'Fast GST billing, 58/80mm thermal receipts & Rule 46 PDFs',
        'Connect your own website orders securely & easily',
        'Custom store setup (Bakery, Boutique, Salon, Retail & more)',
        'Local ZIP backups + optional Setting Cloud Postgres sync',
      ],
      cta: 'Start 15-Day Free Trial',
      href: '/login?mode=register',
      popular: false,
    },
    {
      name: 'Offline POS License',
      badge: 'COMPLETE STORE SETUP',
      icon: Wrench,
      price: '₹8,000',
      priceSuffix: 'one-time setup',
      maintenancePill: '+ ₹1,200 / month maintenance (starts after trial)',
      description: 'Own your offline store setup with ongoing updates & support.',
      features: [
        'Complete Offline POS software license & counter setup',
        'Continuous app updates, GST rule patches & cloud sync',
        'Unlimited local bills — runs fast even with zero internet',
        'Private compressed Setting Cloud DB sync & 1-click restore',
        'Store-wise categories managed via Admin + priority support',
      ],
      cta: 'Start 15-Day Free Trial',
      href: '/login?mode=register',
      popular: true,
    },
  ];

  return (
    <section
      id="pricing"
      className="relative overflow-hidden py-14 sm:py-20 bg-gradient-to-b from-white via-[#F0F6FF]/85 to-white dark:bg-slate-950"
    >
      {/* Subtle Drifting Liquid Orbs Behind Cards */}
      <div className="ob-orb-drift pointer-events-none top-16 left-1/4 absolute h-64 w-64 rounded-full bg-[#0066FF]/12 blur-[95px]" />
      <div className="ob-orb-drift-reverse pointer-events-none bottom-10 right-1/4 absolute h-64 w-64 rounded-full bg-emerald-400/12 blur-[95px]" />

      <div className="relative mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/90 bg-white/90 px-3.5 py-1 text-xs font-bold text-[#0066FF] shadow-xs backdrop-blur-md dark:bg-blue-950 dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5 text-[#0066FF]" />
            <span>SIMPLE OFFLINE POS PRICING</span>
          </div>
          <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.02em] text-slate-950 sm:text-4xl dark:text-white">
            Start Free for 15 Days.{' '}
            <span className="font-serif italic font-normal text-[1.1em] tracking-normal text-[#0066FF] dark:text-blue-400">
              Clear Setup &amp; Maintenance
            </span>
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
            First 15 days completely free · ₹8,000 one-time license · ₹1,200/mo maintenance afterwards.
          </p>
        </div>

        {/* Properly Sized Compact 2-Column Centered Pricing Cards */}
        <div className="mx-auto mt-10 grid max-w-4xl grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {plans.map((plan) => {
            const Icon = plan.icon;
            return (
              <div
                key={plan.name}
                className={`ob-liquid-card relative overflow-hidden flex flex-col justify-between rounded-3xl p-6 sm:p-7 ${
                  plan.popular
                    ? 'ring-2 ring-[#0066FF] shadow-[0_24px_60px_-14px_rgba(0,102,255,0.28)]'
                    : ''
                }`}
              >
                {plan.popular && (
                  <div className="ob-glass-sweep pointer-events-none inset-y-0 left-0 absolute w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
                )}

                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        plan.popular
                          ? 'bg-[#0066FF] text-white shadow-xs'
                          : 'bg-blue-50 text-[#0066FF] border border-blue-200/80 dark:bg-blue-950 dark:text-blue-300'
                      }`}
                    >
                      {plan.badge}
                    </span>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                        plan.popular
                          ? 'bg-blue-50 text-[#0066FF] dark:bg-blue-950/60'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>

                  <h3 className="mt-3.5 text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white">
                    {plan.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {plan.description}
                  </p>

                  {/* Price Block */}
                  <div className="mt-4 flex flex-wrap items-baseline gap-2">
                    <span className="text-3xl sm:text-4xl font-black tracking-tight text-slate-950 tabular-nums dark:text-white">
                      {plan.price}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {plan.priceSuffix}
                    </span>
                  </div>

                  <div
                    className={`mt-2.5 inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                      plan.popular
                        ? 'border border-blue-200/90 bg-blue-50/90 text-[#0066FF] dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                        : 'border border-slate-200/80 bg-slate-50/80 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <span>{plan.maintenancePill}</span>
                  </div>

                  {/* Concise Features List */}
                  <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-slate-800 space-y-2.5">
                    {plan.features.map((ft, i) => (
                      <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                        <span className="leading-snug">{ft}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="relative mt-6 pt-2">
                  <Link
                    href={plan.href}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition-all active:scale-[0.98] ${
                      plan.popular
                        ? 'bg-[#0066FF] text-white shadow-lg shadow-blue-500/25 hover:bg-blue-700'
                        : 'border border-slate-300/90 bg-white/85 text-slate-900 shadow-xs hover:bg-white dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100'
                    }`}
                  >
                    <span>{plan.cta}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 mx-auto w-fit max-w-full flex items-center justify-center gap-2 rounded-full border border-white/90 bg-white/75 px-4 py-1.5 text-[11px] font-semibold text-slate-600 shadow-2xs backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75 dark:text-slate-300">
          <ShieldCheck className="h-4 w-4 text-emerald-600 flex-shrink-0" />
          <span>First 15 days free · ₹8,000 Offline POS one-time setup · ₹1,200/month maintenance afterwards</span>
        </div>
      </div>
    </section>
  );
}
