'use client';

import * as React from 'react';
import { BrandLogo } from '@/components/ui/brand-logo';
import Link from 'next/link';
import {
  ShieldCheck, ArrowUpRight, Layers, Smartphone, Lock,
  BarChart3, Printer, MonitorSmartphone, Sparkles,
  KeyRound, Zap, Globe, Download,
  FileCheck2, Users, Shield, Tag, HelpCircle, WifiOff,
} from 'lucide-react';

function FooterIsometricIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-[490px] select-none">
      {/* Subtle Ambient Radial Backlight behind Isometric Scene */}
      <div className="ob-orb-drift pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-60 w-60 rounded-full bg-[#0066FF]/28 blur-[80px]" />

      <svg
        viewBox="0 0 540 310"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="relative z-10 w-full h-auto drop-shadow-[0_24px_45px_rgba(0,102,255,0.22)]"
        role="img"
        aria-label="OlaiBooks Palm Leaf to Digital Isometric POS & Setting Cloud Ecosystem"
      >
        <defs>
          <linearGradient id="obDeskScreen" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
          <linearGradient id="obPaperGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DBEAFE" />
          </linearGradient>
          <linearGradient id="obCloudGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7CC1FF" />
            <stop offset="100%" stopColor="#0066FF" />
          </linearGradient>
          <linearGradient id="obVaultGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
          <linearGradient id="obGoldGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FDE047" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>

        {/* Isometric Platform Shadow Ellipse */}
        <ellipse cx="275" cy="268" rx="195" ry="26" fill="#0066FF" fillOpacity="0.16" />

        {/* Back-Left Tropical Olai Palm Frond Leaves */}
        <g opacity="0.92">
          <path d="M98 118 C72 86, 62 56, 76 34 C94 56, 108 86, 118 116 Z" fill="#10B981" fillOpacity="0.65" />
          <path d="M116 116 C96 74, 98 38, 122 22 C132 52, 134 86, 128 116 Z" fill="#34D399" fillOpacity="0.7" />
          <path d="M128 118 C124 80, 140 50, 166 42 C164 70, 152 98, 138 120 Z" fill="#059669" fillOpacity="0.75" />
        </g>

        {/* Glowing Dashed Sync Arcs Connecting Cloud, POS & Safe */}
        <path d="M268 78 Q305 56 335 78" stroke="#38BDF8" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
        <path d="M352 122 Q360 154 335 176" stroke="#34D399" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />

        {/* TOP RIGHT FLOATING SYNC CLOUD + DB CYLINDER */}
        <g className="ob-pos-float">
          <path
            d="M322 92 H390 C403 92 412 82 412 70 C412 58 403 49 391 49 C387 33 372 22 355 22 C336 22 321 36 319 54 C308 55 300 64 300 74 C300 84 310 92 322 92 Z"
            fill="url(#obCloudGrad)"
            stroke="#BAE6FD"
            strokeWidth="1.5"
          />
          <rect x="342" y="42" width="28" height="32" rx="6" fill="#FFFFFF" fillOpacity="0.95" />
          <ellipse cx="356" cy="48" rx="11" ry="3.5" fill="#0066FF" />
          <path d="M345 57 Q356 61 367 57" stroke="#0066FF" strokeWidth="1.8" />
          <path d="M345 65 Q356 69 367 65" stroke="#0066FF" strokeWidth="1.8" />
        </g>

        {/* BACK-CENTER TILTED 3D POS TOUCHSCREEN TERMINAL */}
        <g transform="skewY(8)">
          {/* Monitor Stand */}
          <path d="M228 188 L252 188 L262 214 L218 214 Z" fill="#64748B" />
          <rect x="202" y="210" width="76" height="10" rx="5" fill="#94A3B8" />
          {/* Display Bezel */}
          <rect x="166" y="46" width="148" height="142" rx="16" fill="url(#obDeskScreen)" stroke="#60A5FA" strokeWidth="2.5" />
          {/* White Crisp POS Screen Interior */}
          <rect x="175" y="56" width="130" height="122" rx="10" fill="#F8FAFC" />
          {/* Top App Blue Header */}
          <rect x="175" y="56" width="130" height="22" rx="6" fill="#0066FF" />
          <circle cx="187" cy="67" r="4.5" fill="#FFFFFF" />
          <text x="197" y="70" fill="#FFFFFF" fontSize="8" fontWeight="800" fontFamily="sans-serif">OlaiBooks POS</text>
          {/* Line Items Inside Screen */}
          <rect x="183" y="86" width="66" height="7" rx="3" fill="#CBD5E1" />
          <rect x="266" y="86" width="30" height="7" rx="3" fill="#0F172A" />
          <rect x="183" y="102" width="54" height="7" rx="3" fill="#CBD5E1" />
          <rect x="266" y="102" width="30" height="7" rx="3" fill="#0F172A" />
          <rect x="183" y="118" width="72" height="7" rx="3" fill="#CBD5E1" />
          <rect x="266" y="118" width="30" height="7" rx="3" fill="#0F172A" />
          <line x1="183" y1="134" x2="296" y2="134" stroke="#E2E8F0" strokeWidth="1.2" />
          <text x="183" y="150" fill="#64748B" fontSize="7" fontWeight="700" fontFamily="sans-serif">TOTAL DUE</text>
          <text x="296" y="152" fill="#0066FF" fontSize="12" fontWeight="900" textAnchor="end" fontFamily="sans-serif">₹1,500</text>
          <rect x="183" y="159" width="113" height="14" rx="5" fill="#10B981" />
          <text x="239" y="169" fill="#FFFFFF" fontSize="7.5" fontWeight="800" textAnchor="middle" fontFamily="sans-serif">PAID · PRINT GST</text>
        </g>

        {/* LEFT LAYERED GST INVOICE STACK + BANKNOTES */}
        <g className="ob-pos-float-delay">
          <rect x="76" y="138" width="74" height="90" rx="10" transform="rotate(-10 76 138)" fill="url(#obPaperGrad)" stroke="#93C5FD" strokeWidth="1.5" />
          <rect x="86" y="148" width="44" height="14" rx="4" transform="rotate(-10 86 148)" fill="#0066FF" />
          <text x="108" y="158" transform="rotate(-10 108 158)" fill="#FFFFFF" fontSize="8" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">GST</text>
          <rect x="89" y="172" width="48" height="5" rx="2.5" transform="rotate(-10 89 172)" fill="#94A3B8" />
          <rect x="91" y="184" width="38" height="5" rx="2.5" transform="rotate(-10 91 184)" fill="#CBD5E1" />
          <rect x="93" y="196" width="44" height="5" rx="2.5" transform="rotate(-10 93 196)" fill="#94A3B8" />
        </g>

        {/* Emerald Cash Stack Bottom-Left */}
        <g>
          <rect x="52" y="218" width="48" height="22" rx="4" fill="#10B981" stroke="#A7F3D0" strokeWidth="1" />
          <rect x="56" y="213" width="48" height="22" rx="4" fill="#059669" stroke="#6EE7B7" strokeWidth="1" />
          <circle cx="80" cy="224" r="5" fill="#A7F3D0" />
        </g>

        {/* FRONT-CENTER PAYMENT SWIPE PAD */}
        <g>
          <rect x="148" y="196" width="54" height="64" rx="10" transform="skewY(10)" fill="#1E293B" stroke="#60A5FA" strokeWidth="1.5" />
          <rect x="155" y="203" width="40" height="22" rx="4" transform="skewY(10)" fill="#38BDF8" fillOpacity="0.9" />
          <circle cx="164" cy="236" r="2.5" fill="#94A3B8" />
          <circle cx="175" cy="238" r="2.5" fill="#94A3B8" />
          <circle cx="186" cy="240" r="2.5" fill="#10B981" />
        </g>

        {/* RIGHT VAULT SAFE BOX + GOLDEN KEY (AES-256 ENCRYPTION) */}
        <g transform="translate(362, 102)">
          <rect x="0" y="0" width="82" height="92" rx="14" fill="url(#obVaultGrad)" stroke="#94A3B8" strokeWidth="2" />
          <rect x="10" y="10" width="62" height="72" rx="8" fill="#0F172A" stroke="#475569" strokeWidth="1.5" />
          <circle cx="41" cy="46" r="17" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
          <circle cx="41" cy="46" r="6" fill="#38BDF8" />
          {/* Golden Key Badge */}
          <g className="ob-pos-float" transform="translate(64, 34)">
            <circle cx="14" cy="14" r="10" fill="url(#obGoldGrad)" />
            <rect x="12" y="22" width="5" height="20" rx="2" fill="url(#obGoldGrad)" />
            <rect x="16" y="34" width="6" height="4" rx="1" fill="url(#obGoldGrad)" />
          </g>
        </g>

        {/* FRONT-RIGHT THERMAL RECEIPT PRINTER + GOLD GST COIN */}
        <g transform="translate(274, 174)">
          <rect x="0" y="22" width="84" height="48" rx="12" fill="#334155" stroke="#64748B" strokeWidth="1.5" />
          <rect x="14" y="0" width="56" height="32" rx="5" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.2" />
          <text x="42" y="13" fill="#0066FF" fontSize="6.5" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">RULE 46 BILL</text>
          <rect x="22" y="18" width="40" height="3" rx="1.5" fill="#94A3B8" />
          <rect x="22" y="24" width="28" height="3" rx="1.5" fill="#CBD5E1" />
          <rect x="12" y="42" width="60" height="6" rx="3" fill="#38BDF8" fillOpacity="0.8" />
        </g>

        {/* Gold Verified GST Coin Front-Right */}
        <g className="ob-pos-float-delay" transform="translate(376, 224)">
          <circle cx="20" cy="20" r="18" fill="url(#obGoldGrad)" stroke="#FEF08A" strokeWidth="2" />
          <text x="20" y="23" fill="#78350F" fontSize="9.5" fontWeight="900" textAnchor="middle" fontFamily="sans-serif">GST</text>
        </g>

        {/* Small Leather Shopping Bag Next to Gold Coin */}
        <g transform="translate(422, 206)">
          <path d="M12 14 C12 6 24 6 24 14" stroke="#FBBF24" strokeWidth="2.5" fill="none" />
          <rect x="4" y="14" width="28" height="32" rx="5" fill="#D97706" stroke="#FDE68A" strokeWidth="1.2" />
        </g>
      </svg>
    </div>
  );
}

export function LandingFooter() {
  return (
    <footer
      className="relative overflow-hidden border-t border-blue-500/25 bg-[#050E22] text-slate-300"
      style={{
        backgroundImage:
          'linear-gradient(rgba(56, 158, 255, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(56, 158, 255, 0.055) 1px, transparent 1px)',
        backgroundSize: '38px 38px',
      }}
    >
      {/* Top Illuminated Brand Rim */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#389EFF] to-transparent opacity-80" />

      {/* Subtle Ambient Corner Orbs */}
      <div className="ob-orb-drift pointer-events-none -top-20 left-8 absolute h-64 w-64 rounded-full bg-[#0066FF]/20 blur-[110px]" />
      <div className="ob-orb-drift-reverse pointer-events-none bottom-0 right-12 absolute h-72 w-72 rounded-full bg-indigo-500/18 blur-[120px]" />

      {/* Right Corner Sparkle Accent */}
      <Sparkles className="pointer-events-none absolute bottom-20 right-10 h-6 w-6 text-slate-500/40 hidden lg:block" />

      <div className="relative mx-auto w-full max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10 xl:px-14">
        {/* TOP 2-COLUMN HERO FOOTER: Left Brand & CTAs | Right 3D Isometric Artwork */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href="/" className="group inline-flex items-center gap-3">
                <BrandLogo className="h-11 w-11 rounded-xl shadow-lg shadow-blue-500/30 transition-transform duration-300 group-hover:scale-105" />
                <div>
                  <span className="text-2xl font-extrabold tracking-tight text-white">
                    OlaiBooks
                  </span>
                  <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    OFFLINE GST POS
                  </span>
                </div>
              </Link>

              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-bold text-emerald-300 backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                99.99% Uptime
              </span>
            </div>

            {/* Bilingual Quote Frosted Box */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-3.5 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)]">
              <p className="text-sm sm:text-base font-bold text-white">
                &ldquo;Olaiyil irundhu digital kanaku vari&rdquo;
              </p>
              <p className="mt-0.5 font-serif italic text-sm sm:text-base text-sky-400">
                &ldquo;From palm leaves to digital accounting&rdquo;
              </p>
            </div>

            <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed max-w-xl">
              Offline POS &amp; GST Billing software for Windows, Android &amp; Web. First 15 days free trial — generate GST bills without internet and sync securely with your own Setting Cloud database.
            </p>

            {/* Primary CTA + Pricing Strip */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link
                href="/login?mode=register"
                className="relative overflow-hidden inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0066FF] to-blue-500 px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-lg shadow-blue-500/30 hover:brightness-110 hover:-translate-y-0.5 active:scale-95 transition-all"
              >
                <Sparkles className="h-4 w-4 text-sky-200" />
                <span>Start 15-Day Free Trial</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>

              <div>
                <div className="inline-flex items-center rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-extrabold text-white backdrop-blur-md">
                  ₹8,000 Setup + ₹1,200/mo
                </div>
                <p className="mt-1 text-[10px] font-medium text-slate-400">
                  No Credit Card Required · Instant Setup
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: 3D Isometric POS Artwork */}
          <div className="lg:col-span-6">
            <FooterIsometricIllustration />
          </div>
        </div>

        {/* MIDDLE 3 HORIZONTAL GLASSY FEATURE & LINK CARDS */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
          {/* Card 1: FEATURES */}
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-5 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] hover:border-blue-400/45 transition-all">
            <div className="flex items-center gap-2.5 pb-3 border-b border-white/10">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-blue-400/30 bg-blue-500/15 text-sky-300">
                <Layers className="h-4 w-4" />
              </span>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">FEATURES</h4>
            </div>
            <ul className="mt-3.5 space-y-2.5 text-xs">
              <li>
                <a href="#what-olaibooks-does" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <BarChart3 className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">GST &amp; Retail Billing</b> — Multi-rate tax computation, itemized invoices</span>
                </a>
              </li>
              <li>
                <a href="#invoice-templates" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <Printer className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">Thermal &amp; A4 Receipts</b> — 58/80mm receipt printing &amp; PDF exports</span>
                </a>
              </li>
              <li>
                <a href="#download-app" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <MonitorSmartphone className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">Windows &amp; Android POS</b> — Desktop, tablet &amp; mobile offline terminals</span>
                </a>
              </li>
              <li>
                <a href="#pricing" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">15-Day Free Trial</b> — Full access, no commitment</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Card 2: APPS & WORKSPACE */}
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-5 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] hover:border-sky-400/45 transition-all">
            <div className="flex items-center gap-2.5 pb-3 border-b border-white/10">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/15 text-sky-300">
                <Smartphone className="h-4 w-4" />
              </span>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">APPS &amp; WORKSPACE</h4>
            </div>
            <ul className="mt-3.5 space-y-2.5 text-xs">
              <li>
                <Link href="/login" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <KeyRound className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">Sign In</b> — Access your account &amp; cloud settings</span>
                </Link>
              </li>
              <li>
                <Link href="/login?mode=register" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <Zap className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">Start 15-Day Free Trial</b> — Register offline workspace</span>
                </Link>
              </li>
              <li>
                <Link href="/web-offline" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <Globe className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">Web Offline POS</b> — Direct browser-based offline billing</span>
                </Link>
              </li>
              <li>
                <Link href="/#download-app" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <Download className="h-3.5 w-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-sky-300">Download Windows &amp; APK</b> — Native offline software installers</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Card 3: COMPLIANCE & TRUST */}
          <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-5 backdrop-blur-xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.1)] hover:border-emerald-400/45 transition-all">
            <div className="flex items-center gap-2.5 pb-3 border-b border-white/10">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                <Lock className="h-4 w-4" />
              </span>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">COMPLIANCE &amp; TRUST</h4>
            </div>
            <ul className="mt-3.5 space-y-2.5 text-xs">
              <li className="flex items-start gap-2 text-slate-300">
                <FileCheck2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><b className="text-white">GST Rule 46 Compliance</b> — Compliant tax invoice standards</span>
              </li>
              <li className="flex items-start gap-2 text-slate-300">
                <Users className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><b className="text-white">Multi-Tenant Isolation</b> — Secure isolated data partitions</span>
              </li>
              <li className="flex items-start gap-2 text-slate-300">
                <Shield className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span><b className="text-white">256-bit Encryption</b> — AES-256 local storage vault</span>
              </li>
              <li>
                <a href="#pricing" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <Tag className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-emerald-300">Pricing &amp; Plans</b> — Transparent flat billing</span>
                </a>
              </li>
              <li>
                <a href="#faq" className="group flex items-start gap-2 text-slate-300 hover:text-white transition-colors">
                  <HelpCircle className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><b className="text-white group-hover:text-emerald-300">FAQ &amp; Knowledge Base</b> — Quick setup &amp; help guide</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* BOTTOM BAR */}
        <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-slate-400">
            <span>© {new Date().getFullYear()} OlaiBooks. All rights reserved.</span>
            <span className="hidden sm:inline text-slate-600">·</span>
            <a href="#pricing" className="hover:text-white transition-colors">Pricing</a>
            <span className="text-slate-600">·</span>
            <a href="#faq" className="hover:text-white transition-colors">Support &amp; FAQ</a>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              GST Ready &amp; Auto-Updating SaaS Architecture
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
              <Lock className="h-3 w-3 text-sky-400" /> AES-256 Encrypted
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
              <WifiOff className="h-3 w-3 text-emerald-400" /> Offline First
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
