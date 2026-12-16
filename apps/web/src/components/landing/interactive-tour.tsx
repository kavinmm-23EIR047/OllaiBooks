'use client';

import * as React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Pause,
  Play,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import Link from 'next/link';
import { TourCardIllustration } from '@/components/illustrations/landing-illustrations';

interface FeatureCardData {
  id: string;
  category: string;
  title: string;
  humanStory: string;
  imageAlt: string;
  themeColor: {
    badgeBg: string;
    badgeText: string;
    border: string;
    gradient: string;
    glow: string;
  };
  metrics: {
    stat: string;
    label: string;
  };
  benefits: string[];
  statusPill: {
    activeText: string;
    subText: string;
  };
  ctaText: string;
  ctaHref: string;
}

const FEATURE_CARDS: FeatureCardData[] = [
  {
    id: 'invoicing',
    category: 'INSTANT REVENUE COLLECTION',
    title: 'Get Paid 3x Faster Directly via UPI',
    humanStory:
      'Send clean, professional GST invoices directly over WhatsApp or Email. Customers tap once to pay with PhonePe, Google Pay, or Paytm — and money settles immediately into your bank account with a verified paid receipt.',
    imageAlt: 'Indian GST Tax Invoice with Paid Verification Stamp',
    themeColor: {
      badgeBg: 'bg-blue-100 dark:bg-blue-950',
      badgeText: 'text-blue-700 dark:text-blue-300',
      border: 'hover:border-blue-400',
      gradient: 'from-blue-50/70 via-sky-50/40 to-white dark:from-blue-950/20 dark:to-slate-900',
      glow: 'shadow-blue-500/10',
    },
    metrics: {
      stat: '12 Seconds',
      label: 'Average Invoice Dispatch Time',
    },
    benefits: [
      'Embedded dynamic UPI QR code on every single bill',
      'Automatic verified "PAID" digital stamp generated upon settlement',
      'Zero awkward payment follow-up chats or friction',
    ],
    statusPill: {
      activeText: 'GST Rule 46 Compliant',
      subText: 'INV-2026-1082 · Settled Instantly',
    },
    ctaText: 'Try Smart Invoicing Free',
    ctaHref: '/login?mode=register',
  },
  {
    id: 'copilot',
    category: 'CUSTOMIZED FOR EVERY BUSINESS',
    title: 'Tailored POS for Bakeries, Boutiques & Restaurants',
    humanStory:
      'Every shop bills differently. From OlaiBooks Admin, switch presets in seconds — enable KOT & Tables for cafes, measurement notes & trial dates for boutiques, or barcode retail for supermarkets.',
    imageAlt: 'OlaiBooks Custom Business Store Presets',
    themeColor: {
      badgeBg: 'bg-emerald-100 dark:bg-emerald-950',
      badgeText: 'text-emerald-700 dark:text-emerald-300',
      border: 'hover:border-emerald-400',
      gradient: 'from-emerald-50/70 via-teal-50/40 to-white dark:from-emerald-950/20 dark:to-slate-900',
      glow: 'shadow-emerald-500/10',
    },
    metrics: {
      stat: '8+ Presets',
      label: 'Per-Client Modules & Categories',
    },
    benefits: [
      'Toggle Billing, Orders, Purchases, Stock, Preorders & GST per store',
      'Add, remove, or hide product categories cleanly from Admin',
      'Changes apply automatically on the store counter next sign-in',
    ],
    statusPill: {
      activeText: 'Multi-Category Store Ready',
      subText: 'Bakery · Boutique · Restaurant · Retail',
    },
    ctaText: 'Start 15-Day Free Trial',
    ctaHref: '/login?mode=register',
  },
  {
    id: 'audit',
    category: 'PEACE OF MIND ACCOUNTING',
    title: 'Zero Month-End Stress & 100% Tax Peace of Mind',
    humanStory:
      'Say goodbye to crumpled paper receipts and late-night panic before tax filing deadlines. Every sale, expense, and tax calculation is neatly matched, giving your accountant a pristine, audit-ready balance sheet in one click.',
    imageAlt: 'Balance Sheet and Financial Audit Clipboard',
    themeColor: {
      badgeBg: 'bg-amber-100 dark:bg-amber-950',
      badgeText: 'text-amber-800 dark:text-amber-300',
      border: 'hover:border-amber-400',
      gradient: 'from-amber-50/70 via-orange-50/40 to-white dark:from-amber-950/20 dark:to-slate-900',
      glow: 'shadow-amber-500/10',
    },
    metrics: {
      stat: '1-Click',
      label: 'Instant Accountant / CA Export',
    },
    benefits: [
      'Instant automatic split for CGST, SGST, and IGST for all states',
      'Clean GSTR-1 & GSTR-3B audit-ready summaries with zero math mistakes',
      'No missing bills or surprise penalties at year-end',
    ],
    statusPill: {
      activeText: 'Audit Health: 100%',
      subText: 'Zero Discrepancies · Ready for CA',
    },
    ctaText: 'Explore Tax-Ready Reports',
    ctaHref: '/login?mode=register',
  },
  {
    id: 'analytics',
    category: 'REAL-TIME PROFIT CLARITY',
    title: 'Know Your Real Daily Profits at a Single Glance',
    humanStory:
      'See exactly how much revenue came in today, what customer payments are pending, and which products are making you the most profit. Crystal-clear numbers that anyone can understand without confusing accounting spreadsheets.',
    imageAlt: 'Real-time Financial Calculator and Analytics Tape',
    themeColor: {
      badgeBg: 'bg-purple-100 dark:bg-purple-950',
      badgeText: 'text-purple-700 dark:text-purple-300',
      border: 'hover:border-purple-400',
      gradient: 'from-purple-50/70 via-indigo-50/40 to-white dark:from-purple-950/20 dark:to-slate-900',
      glow: 'shadow-purple-500/10',
    },
    metrics: {
      stat: 'Real-Time',
      label: 'Daily Profit & Cash Flow Tracking',
    },
    benefits: [
      'Live cashflow and profit calculations updated as orders happen',
      'Timely stock alerts before your top-selling products run out',
      'Crystal-clear bank settlement matching with zero guessing',
    ],
    statusPill: {
      activeText: 'Daily Profit Dashboard',
      subText: 'Live Cash Flow & Sales In Sync',
    },
    ctaText: 'See Your Daily Profits',
    ctaHref: '/login?mode=register',
  },
];

export function InteractiveTour() {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [autoPlay, setAutoPlay] = React.useState(true);

  React.useEffect(() => {
    if (!autoPlay) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % FEATURE_CARDS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [autoPlay]);

  const activeCard = FEATURE_CARDS[activeIndex] || FEATURE_CARDS[0];
  const selectTab = (idx: number) => {
    setActiveIndex(idx);
    setAutoPlay(false);
  };

  return (
    <section
      id="interactive-tour"
      className="py-16 sm:py-24 bg-white dark:bg-slate-950 border-t border-slate-200/80 dark:border-slate-800"
    >
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14">
        {/* Section Header (Microsoft Word Screenshot 2 Style) */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-[#0066FF]" />
            <span>How OlaiBooks Works</span>
          </div>

          <h2 className="mt-2.5 text-3xl font-extrabold tracking-[-0.02em] text-slate-950 sm:text-4xl lg:text-[42px] lg:leading-[1.12] dark:text-white">
            Get the most out of every{' '}
            <span className="font-serif italic font-normal text-[1.12em] tracking-normal text-[#0066FF] dark:text-blue-400">
              bill &amp; shift
            </span>
          </h2>

          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            No accounting headaches, no awkward payment reminders, and no lost receipts. Click any workflow below to inspect how OlaiBooks keeps your counter effortless.
          </p>
        </div>

        {/* Top Pill Selector (Microsoft 365–Style Filter Pills) */}
        <div className="mt-7 flex flex-wrap items-center gap-2 sm:gap-2.5">
          {FEATURE_CARDS.map((card, idx) => {
            const isSelected = idx === activeIndex;
            const shortTabTitle =
              card.id === 'invoicing' ? 'Instant UPI Billing'
                : card.id === 'copilot' ? 'Store Presets'
                : card.id === 'audit' ? 'Tax & GSTR Audit'
                : 'Real-Time Profit';
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => selectTab(idx)}
                className={`rounded-full px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-slate-950 text-white shadow-sm dark:bg-[#0066FF]'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {shortTabTitle}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            aria-label={autoPlay ? 'Pause auto tour' : 'Play auto tour'}
            className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            {autoPlay ? <Pause className="h-3.5 w-3.5 text-[#0066FF]" /> : <Play className="h-3.5 w-3.5 text-[#0066FF]" />}
            <span>{autoPlay ? 'Auto' : 'Paused'}</span>
          </button>
        </div>

        {/* Microsoft Word Split: Left Vertical Accordion + Right Elevated Pastel Stage */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Accordion Stack with Blue Vertical Accent Indicator */}
          <div className="lg:col-span-5 divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {FEATURE_CARDS.map((card, idx) => {
              const isOpen = idx === activeIndex;
              return (
                <div
                  key={card.id}
                  className={`relative transition-colors ${
                    isOpen ? 'bg-blue-50/35 dark:bg-blue-950/15' : 'bg-transparent'
                  }`}
                >
                  {/* Vertical Blue Accent Bar */}
                  <span
                    className={`pointer-events-none absolute left-0 top-3 bottom-3 w-[3px] rounded-full transition-all duration-300 ${
                      isOpen ? 'bg-[#0066FF] opacity-100' : 'bg-transparent opacity-0'
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => selectTab(idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 py-4 sm:py-5 pl-4 pr-3 text-left cursor-pointer"
                  >
                    <div>
                      <span className="block text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {card.category}
                      </span>
                      <span className="mt-0.5 block text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                        {card.title}
                      </span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 text-[#0066FF] flex-shrink-0" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-slate-400 flex-shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div key={card.id} className="ob-fade-slide pl-4 pr-3 pb-5 space-y-3.5">
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {card.humanStory}
                      </p>

                      <div className="space-y-2">
                        {card.benefits.map((benefit, bIdx) => (
                          <div key={bIdx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                            <span>{benefit}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <Link
                          href={card.ctaHref}
                          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0066FF] underline decoration-blue-400/70 underline-offset-4 hover:text-blue-700 dark:text-blue-400"
                        >
                          <span>{card.ctaText}</span>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {card.metrics.stat} · {card.metrics.label}
                        </span>
                      </div>

                      {autoPlay && (
                        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                          <div className="ob-progress-fill h-full rounded-full bg-[#0066FF]" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right Animated Liquid 3D Pastel Stage */}
          <div className="lg:col-span-7">
            <div
              key={activeCard.id}
              className="ob-fade-slide ob-liquid-stage relative rounded-3xl p-5 sm:p-8 lg:p-10 min-h-[340px] sm:min-h-[420px] flex flex-col justify-between overflow-hidden"
            >
              <div className="ob-hero-glow pointer-events-none absolute -top-14 -right-14 h-56 w-56 rounded-full bg-blue-500/15 blur-3xl" />
              <div className="ob-pos-float-delay pointer-events-none absolute -bottom-14 -left-14 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />

              {/* Top Live Status Pills */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-slate-800 shadow-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{activeCard.statusPill.activeText}</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0066FF] px-3 py-1 text-[11px] font-bold text-white shadow-xs">
                  {activeCard.statusPill.subText}
                </span>
              </div>

              {/* Main 3D Studio Artwork Stage */}
              <div className="relative z-10 my-5 overflow-hidden rounded-2xl border border-white/90 bg-white shadow-md dark:border-slate-800 dark:bg-slate-950/70">
                <TourCardIllustration cardId={activeCard.id} />
              </div>

              {/* Bottom Metric & Quick CTA Footer */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-[#0066FF] border border-blue-100 shadow-xs dark:bg-slate-900 dark:border-slate-800 dark:text-blue-400">
                    {activeCard.metrics.stat}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {activeCard.metrics.label}
                  </span>
                </div>
                <Link
                  href={activeCard.ctaHref}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0066FF] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition-colors"
                >
                  <span>{activeCard.ctaText}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
