'use client';

import * as React from 'react';
import {
  WifiOff, Globe, QrCode, Smartphone, Sparkles, BookOpen, ShieldCheck,
} from 'lucide-react';

interface HeroSlide {
  id: string;
  step: string;
  title: string;
  shortDesc: string;
  image: string;
  alt: string;
  badgeTop: string;
  badgeMain: string;
  badgeSub: string;
  icon: React.ComponentType<{ className?: string }>;
}

const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'thiruvalluvar',
    step: '01',
    title: 'Thiruvalluvar · Olai to Digital',
    shortDesc: 'Timeless palm-leaf accounting reimagined into instant 12-sec offline GST billing.',
    image: '/olaibooks-icon-512.png',
    alt: 'Thiruvalluvar writing Olai palm leaves turning into a digital OlaiBooks GST receipt',
    badgeTop: 'MAIN BRAND CHARACTER · OLAI TO DIGITAL',
    badgeMain: 'OlaiBooks Inspired by Thiruvalluvar',
    badgeSub: 'Offline Windows .EXE, Android .APK & Cloud Sync',
    icon: BookOpen,
  },
  {
    id: 'ecosystem',
    step: '02',
    title: 'Mobile, Laptop & Desktop POS',
    shortDesc: 'Run fast counter billing across Android APK, Laptop & Windows without internet.',
    image: '/illustrations/landing/hero-ecosystem.jpg',
    alt: 'OlaiBooks 3D Frosted Glass iPhone, Laptop, and Desktop POS Ecosystem',
    badgeTop: 'MULTI-DEVICE · 0MS OFFLINE',
    badgeMain: '12-Second Counter Billing',
    badgeSub: 'Center APK · Laptop · Windows Counter',
    icon: Smartphone,
  },
  {
    id: 'website',
    step: '03',
    title: 'Connect Your Website Orders',
    shortDesc: 'Receive online store & Shopify orders directly inside your counter POS securely.',
    image: '/illustrations/landing/hero-web-orders.jpg',
    alt: 'OlaiBooks 3D Frosted Glass Website Order Bridge into Store POS',
    badgeTop: 'LIVE WEBHOOK SYNC',
    badgeMain: 'Website Orders in 1 Tap',
    badgeSub: 'Confirmed, Paid & KOT Dispatch',
    icon: Globe,
  },
  {
    id: 'gst-qr',
    step: '04',
    title: 'Thermal Bills, UPI QR & Cloud',
    shortDesc: 'Print 58/80mm or Rule 46 PDFs with UPI QR and ~77% compressed Postgres backups.',
    image: '/illustrations/landing/tour-invoicing.jpg',
    alt: 'OlaiBooks 3D Frosted Glass GST Receipt and Electric Blue UPI QR Tile',
    badgeTop: 'RULE 46 GST · SETTING CLOUD',
    badgeMain: 'UPI QR + Gzip Postgres Vault',
    badgeSub: '58/80mm Thermal & ~77% Data Saved',
    icon: QrCode,
  },
];

export function RealAppHeroShowcase() {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [userPinned, setUserPinned] = React.useState(false);
  const [scrollDepth, setScrollDepth] = React.useState(0.2);

  // Subtle GPU-only 3D float + scroll progression across the 4 slides
  React.useEffect(() => {
    let rafId = 0;

    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const el = stageRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const progress = Math.max(0, Math.min(1, (vh * 0.7 - rect.top) / (vh * 0.85 + rect.height)));
        setScrollDepth(progress);

        if (!userPinned && window.scrollY > 50) {
          const nextIdx = Math.min(
            HERO_SLIDES.length - 1,
            Math.floor(progress * HERO_SLIDES.length),
          );
          setActiveIdx(nextIdx);
        }
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [userPinned]);

  // Keep Thiruvalluvar centerpiece visible longer (6.5s) when idle before cycling
  React.useEffect(() => {
    if (userPinned) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [userPinned]);

  const active = HERO_SLIDES[activeIdx] || HERO_SLIDES[0];

  const handleSelect = (idx: number) => {
    setUserPinned(true);
    setActiveIdx(idx);
  };

  return (
    <div ref={stageRef} className="relative w-full">
      {/* Radiant Brand Blue Aura Behind Thiruvalluvar */}
      <div className="ob-hero-glow pointer-events-none absolute -top-8 right-6 h-64 w-64 rounded-full bg-[#0066FF]/20 blur-[95px]" />

      {/* Main 3D Fusion Glass Stage */}
      <div
        className="ob-liquid-stage relative overflow-hidden rounded-3xl p-2.5 sm:p-3.5 transition-transform duration-500 ease-out will-change-transform"
        style={{
          transform: `translate3d(0, ${Math.round(scrollDepth * -6)}px, 0) scale(${1 + scrollDepth * 0.015})`,
        }}
      >
        {active.id === 'thiruvalluvar' ? (
          /* THIRUVALLUVAR SIGNATURE 3D CENTERPIECE STAGE */
          <div
            key="thiruvalluvar-stage"
            className="ob-fade-slide relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[radial-gradient(circle_at_50%_42%,rgba(0,102,255,0.16)_0%,rgba(234,242,255,0.95)_55%,#FFFFFF_100%)] dark:bg-[radial-gradient(circle_at_50%_42%,rgba(0,102,255,0.28)_0%,rgba(15,23,42,0.96)_72%)] flex items-center justify-center px-4"
          >
            {/* Subtle Concentric Orbital Rings */}
            <div className="pointer-events-none absolute h-[240px] w-[240px] sm:h-[310px] sm:w-[310px] rounded-full border border-[#0066FF]/15" />
            <div className="pointer-events-none absolute h-[320px] w-[320px] sm:h-[420px] sm:w-[420px] rounded-full border border-dashed border-[#0066FF]/15" />

            {/* Top Heritage Pill */}
            <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 inline-flex items-center gap-1.5 rounded-full border border-white/90 bg-white/92 px-3 py-1 text-[10px] sm:text-[11px] font-extrabold text-slate-900 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-slate-950/90 dark:text-white">
              <span className="h-2 w-2 rounded-full bg-[#0066FF] animate-pulse" />
              <span>{active.badgeTop}</span>
            </div>

            {/* Left Floating Orbital Explanation Card (Desktop / Tablet) */}
            <div className="ob-pos-float-delay pointer-events-none hidden sm:flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-20 max-w-[175px] flex-col gap-1 rounded-2xl border border-white/90 bg-white/90 p-3 shadow-xl backdrop-blur-xl dark:border-slate-700 dark:bg-slate-950/90">
              <span className="inline-flex w-fit items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-[9px] font-extrabold text-[#0066FF] dark:bg-blue-950 dark:text-blue-300">
                <WifiOff className="h-2.5 w-2.5" /> OFFLINE ENGINE
              </span>
              <p className="text-xs font-extrabold text-slate-950 dark:text-white">12-Sec Counter Billing</p>
              <p className="text-[10px] text-slate-500 leading-tight dark:text-slate-400">
                Works without internet on Windows &amp; Android APK.
              </p>
            </div>

            {/* CENTERPIECE HERO: THIRUVALLUVAR IN 3D GLASS PEDESTAL */}
            <div className="ob-pos-float relative z-10 flex flex-col items-center">
              <div className="relative rounded-[34px] sm:rounded-[42px] p-2 sm:p-2.5 bg-gradient-to-br from-white via-blue-100/80 to-blue-200/70 shadow-[0_28px_65px_-12px_rgba(0,102,255,0.45),inset_0_2px_4px_rgba(255,255,255,1)] border border-white/90 backdrop-blur-2xl dark:from-slate-700 dark:via-slate-800 dark:to-slate-900 dark:border-slate-600">
                <div className="relative overflow-hidden rounded-[28px] sm:rounded-[34px] bg-[#0066FF] shadow-inner">
                  <img
                    src="/olaibooks-icon-512.png"
                    alt="Thiruvalluvar — OlaiBooks From Palm Leaves to Digital Accounting"
                    className="h-36 w-36 sm:h-48 sm:w-48 lg:h-52 lg:w-52 object-cover"
                  />
                  {/* Diagonal Glass Specular Reflection */}
                  <div className="pointer-events-none absolute -top-10 -left-10 h-32 w-48 rotate-[-28deg] bg-gradient-to-b from-white/30 to-transparent blur-[2px]" />
                </div>
              </div>
            </div>

            {/* Right Floating Orbital Explanation Card (Desktop / Tablet) */}
            <div className="ob-pos-float pointer-events-none hidden sm:flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-20 max-w-[175px] flex-col gap-1 rounded-2xl border border-white/90 bg-white/90 p-3 shadow-xl backdrop-blur-xl dark:border-slate-700 dark:bg-slate-950/90">
              <span className="inline-flex w-fit items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[9px] font-extrabold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <ShieldCheck className="h-2.5 w-2.5" /> GST + CLOUD
              </span>
              <p className="text-xs font-extrabold text-slate-950 dark:text-white">Receipts &amp; Web Orders</p>
              <p className="text-[10px] text-slate-500 leading-tight dark:text-slate-400">
                Rule 46 PDFs, UPI QR &amp; private Postgres sync.
              </p>
            </div>

            {/* Bottom Center Storytelling Pill */}
            <div className="pointer-events-none absolute bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[92%] sm:w-auto max-w-md rounded-2xl border border-white/90 bg-white/92 px-4 py-2 shadow-xl backdrop-blur-xl dark:border-slate-700 dark:bg-slate-950/90">
              <div className="flex items-center justify-center gap-2 text-center">
                <Sparkles className="h-4 w-4 text-[#0066FF] shrink-0" />
                <p className="truncate text-[11px] sm:text-xs font-extrabold text-slate-900 dark:text-white">
                  &ldquo;Olai (Palm Leaf) → Digital Invoice&rdquo; · Built for Modern Shops
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* SLIDES 02–04: 3D STUDIO ILLUSTRATIONS WITH THIRUVALLUVAR CORNER SEAL */
          <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden rounded-2xl bg-[#EAF2FF] dark:bg-slate-900">
            <img
              key={active.id}
              src={active.image}
              alt={active.alt}
              className="ob-fade-slide h-full w-full object-cover object-center transition-transform duration-700 hover:scale-[1.03]"
            />

            {/* Top-Left Live Stage Pill */}
            <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 inline-flex items-center gap-1.5 rounded-full border border-white/85 bg-white/90 px-3 py-1 text-[10px] sm:text-[11px] font-extrabold text-slate-900 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-slate-950/90 dark:text-white">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{active.badgeTop}</span>
            </div>

            {/* Top-Right Thiruvalluvar Heritage Seal (Always keeps character visible) */}
            <div className="pointer-events-none absolute top-3 right-3 sm:top-4 sm:right-4 flex items-center gap-2 rounded-full border border-white/90 bg-white/90 p-1 pr-2.5 shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-950/90">
              <img
                src="/olaibooks-icon-512.png"
                alt="Thiruvalluvar Emblem"
                className="h-7 w-7 rounded-full object-cover bg-[#0066FF]"
              />
              <span className="hidden sm:inline text-[10px] font-extrabold text-[#0066FF] dark:text-blue-400">
                OlaiBooks
              </span>
            </div>

            {/* Bottom-Left Clean Simple Callout Card */}
            <div
              key={`${active.id}-chip`}
              className="ob-fade-slide ob-pos-float pointer-events-none absolute bottom-3 left-3 sm:bottom-4 sm:left-4 max-w-[240px] sm:max-w-xs rounded-2xl border border-white/90 bg-white/92 px-3.5 py-2.5 shadow-xl backdrop-blur-xl dark:border-slate-700 dark:bg-slate-950/90"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0066FF] text-white shadow-xs">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white">
                    {active.badgeMain}
                  </p>
                  <p className="truncate text-[10px] sm:text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {active.badgeSub}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Clean, Simple 4-Card Explanation Selector Strip Underneath */}
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
        {HERO_SLIDES.map((slide, idx) => {
          const Icon = slide.icon;
          const isActive = idx === activeIdx;
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => handleSelect(idx)}
              className={`group rounded-2xl p-2.5 sm:p-3 text-left transition-all cursor-pointer ${
                isActive
                  ? 'ob-liquid-card ring-2 ring-[#0066FF] bg-white shadow-lg dark:bg-slate-900'
                  : 'border border-blue-100/80 bg-white/75 backdrop-blur-md hover:bg-white hover:border-blue-300 dark:border-slate-800 dark:bg-slate-900/70'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-lg text-xs transition-colors ${
                    isActive
                      ? 'bg-[#0066FF] text-white'
                      : 'bg-blue-50 text-[#0066FF] group-hover:bg-blue-100 dark:bg-slate-800 dark:text-blue-400'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className={`text-[10px] font-extrabold ${isActive ? 'text-[#0066FF]' : 'text-slate-400'}`}>
                  {slide.step}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] sm:text-xs font-extrabold text-slate-950 leading-snug line-clamp-1 dark:text-white">
                {slide.title}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500 leading-tight line-clamp-2 dark:text-slate-400">
                {slide.shortDesc}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
