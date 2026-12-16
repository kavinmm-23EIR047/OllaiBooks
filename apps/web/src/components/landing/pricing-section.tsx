'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, Sparkles, ArrowRight, ShieldCheck, CalendarClock, Wrench } from 'lucide-react';

export function PricingSection() {
  const plans = [
    {
      name: '15-Day Free Trial',
      badge: 'TRY EVERYTHING FREE FOR 15 DAYS',
      icon: CalendarClock,
      price: '₹0',
      priceSuffix: 'for first 15 days',
      subNote: 'Then ₹8,000 one-time Offline POS + ₹1,200/month maintenance',
      description: 'Test OlaiBooks Offline POS at your billing counter with zero upfront payment.',
      features: [
        'Full Offline POS access for 15 days (Windows, Android & Web)',
        'Fast GST billing, thermal & A4 PDF receipts, UPI QR',
        'Connect your own website orders securely & easily',
        'Custom business setup (Bakery, Boutique, Restaurant, Salon & more)',
        'Product categories, stock tracking, purchases & monthly reports',
        'Local backup exports + optional Setting Cloud Postgres sync',
        'No credit card required to start',
      ],
      cta: 'Start 15-Day Free Trial',
      href: '/login?mode=register',
      popular: false,
    },
    {
      name: 'Offline POS + Monthly Maintenance',
      badge: 'COMPLETE STORE SETUP · TRANSPARENT PRICING',
      icon: Wrench,
      price: '₹8,000',
      priceSuffix: 'one-time setup',
      subNote: '+ ₹1,200 / month maintenance (starts after your 15-day free trial)',
      description: 'Own your offline billing setup with ongoing updates, cloud sync support, and remote assistance.',
      features: [
        '₹8,000 one-time Offline POS software & store counter setup',
        '₹1,200 / month maintenance & continuous app updates',
        'Unlimited local bills — works smoothly even without internet',
        'Connect your own website orders securely (API, WooCommerce, Shopify)',
        'Compressed encrypted sync & restore with your own Setting Cloud DB',
        'Store-wise category & module customization managed via Admin',
        'Priority WhatsApp & remote support across Windows & Android',
      ],
      cta: 'Start 15-Day Free Trial',
      href: '/login?mode=register',
      popular: true,
    },
  ];

  return (
    <section id="pricing" className="py-20 bg-slate-50 dark:bg-slate-950">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5 text-blue-600" />
            <span>SIMPLE OFFLINE POS PRICING</span>
          </div>
          <h2 className="mt-3 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">
            Start Free for 15 Days. Clear Setup &amp; Maintenance Pricing.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300">
            First 15 days completely free · Offline POS license ₹8,000 one-time · ₹1,200/month maintenance after trial.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch w-full">
          {plans.map((plan) => {
            const Icon = plan.icon;
            return (
              <div
                key={plan.name}
                className={`relative flex flex-col justify-between rounded-2xl p-8 transition-all duration-200 ${
                  plan.popular
                    ? 'border-2 border-blue-600 bg-white shadow-2xl dark:bg-slate-900'
                    : 'border border-slate-200 bg-white shadow-sm hover:shadow-lg dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {plan.popular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white shadow-md whitespace-nowrap">
                    OFFLINE POS LICENSE + MAINTENANCE
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {plan.badge}
                    </span>
                    <Icon className="h-5 w-5 text-blue-600 flex-shrink-0" />
                  </div>
                  <h3 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                    {plan.name}
                  </h3>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {plan.description}
                  </p>

                  <div className="mt-5 flex flex-wrap items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{plan.price}</span>
                    <span className="text-xs font-semibold text-slate-500">{plan.priceSuffix}</span>
                  </div>
                  {plan.popular && (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-200">
                      <span>+ ₹1,200 / month maintenance</span>
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1.5">{plan.subNote}</p>

                  <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    {plan.features.map((ft, i) => (
                      <div key={i} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                        <Check className="h-4 w-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <span>{ft}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-4">
                  <Link
                    href={plan.href}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold shadow-md transition-all ${
                      plan.popular
                        ? 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-500/25 active:scale-95'
                        : 'border border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 active:scale-95'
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

        <div className="mt-12 flex items-center justify-center gap-2 text-xs text-slate-500 text-center">
          <ShieldCheck className="h-4 w-4 text-emerald-600 flex-shrink-0" />
          <span>First 15 days free · ₹8,000 Offline POS one-time setup · ₹1,200/month maintenance afterwards</span>
        </div>
      </div>
    </section>
  );
}
