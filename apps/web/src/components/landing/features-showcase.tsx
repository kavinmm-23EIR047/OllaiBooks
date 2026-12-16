'use client';

import * as React from 'react';
import {
  WifiOff, SlidersHorizontal, FileText, Database, ShieldCheck, Globe,
  CheckCircle2, ArrowRight, Layers, ChevronRight,
} from 'lucide-react';
import Link from 'next/link';
import { Reveal } from './reveal';

type FeatureGroup = 'all' | 'billing' | 'customization' | 'cloud';

const FEATURE_PREVIEW_META: Record<string, { src: string; chip: string }> = {
  'offline-pos': { src: '/illustrations/landing/feat-offline-pos.jpg', chip: '0ms Offline Billing' },
  presets: { src: '/illustrations/landing/feat-presets.jpg', chip: '5+ Store Modes' },
  invoices: { src: '/illustrations/landing/feat-invoices.jpg', chip: 'Rule 46 + UPI QR' },
  'website-orders': { src: '/illustrations/landing/feat-website-orders.jpg', chip: 'Instant Webhook Sync' },
  'setting-cloud': { src: '/illustrations/landing/feat-setting-cloud.jpg', chip: '~77% Gzip Smaller' },
  security: { src: '/illustrations/landing/feat-security.jpg', chip: 'Windows DPAPI + AES' },
};

function FeaturePreviewStage({ id }: { id: string }) {
  const meta = FEATURE_PREVIEW_META[id] || FEATURE_PREVIEW_META['offline-pos'];
  return (
    <div className="relative h-full w-full overflow-hidden">
      <img
        src={meta.src}
        alt={meta.chip}
        loading="lazy"
        className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.05]"
      />
      <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-900 shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-950/90 dark:text-white">
        <span className="h-1.5 w-1.5 rounded-full bg-[#0066FF]" />
        {meta.chip}
      </span>
    </div>
  );
}

export function FeaturesShowcase() {
  const [activeGroup, setActiveGroup] = React.useState<FeatureGroup>('all');

  const features = [
    {
      id: 'offline-pos',
      group: 'billing' as const,
      icon: WifiOff,
      badge: 'OFFLINE-FIRST ENGINE',
      title: 'Fast Counter Billing — Even Without Internet',
      description:
        'Keep billing through Wi-Fi drops and power flickers on Windows Desktop, Android APK, or Web Offline POS. Bills save immediately in your encrypted device vault.',
      highlights: [
        'Instant 1-tap item billing, quantity stepper & calculator',
        'Auto-saves invoices, purchases & stock locally',
        'Works smoothly on touchscreens, laptops & tablets',
      ],
    },
    {
      id: 'presets',
      group: 'customization' as const,
      icon: SlidersHorizontal,
      badge: 'BUILT FOR EVERY STORE',
      title: 'Store-Type Presets & Admin Toggles',
      description:
        'Configure OlaiBooks per client from the Admin Console: Bakery preorders, Boutique fitting notes & trial dates, Restaurant KOT & tables, Salon, Grocery, or Pharmacy.',
      highlights: [
        'Show or hide sidebar modules & checkout tools per shop',
        'Add, remove, or hide product categories remotely',
        'Syncs store setup automatically when the shop signs in',
      ],
    },
    {
      id: 'invoices',
      group: 'billing' as const,
      icon: FileText,
      badge: 'GST & THERMAL RECEIPTS',
      title: '58mm/80mm Thermal Slips & Rule 46 PDFs',
      description:
        'Print crisp counter receipts or export statutory GST A4 PDFs with CGST/SGST/IGST splits, HSN codes, and a dynamic UPI QR code on every bill.',
      highlights: [
        'Direct PDF archive organized by Year & Month',
        'Dynamic UPI QR for instant PhonePe / GPay checkout',
        'Excel-ready CSV exports updated in Documents\\OlaiBooks',
      ],
    },
    {
      id: 'website-orders',
      group: 'billing' as const,
      icon: Globe,
      badge: 'SECURE WEBSITE BRIDGE',
      title: 'Connect Your Own Website Orders Securely & Easily',
      description:
        'Link your own online store, WooCommerce, or Shopify orders directly to OlaiBooks POS with signed API keys and webhooks. Turn web orders into counter bills & GST invoices in one tap, alongside April 1 FY bill numbering.',
      highlights: [
        'Simple token-secured setup to connect your own custom website',
        'View Website & Shop orders side by side in your Orders tab',
        'Continuous or April 1 yearly bill reset right in Settings',
      ],
    },
    {
      id: 'setting-cloud',
      group: 'cloud' as const,
      icon: Database,
      badge: 'YOUR OWN CLOUD DB',
      title: 'Setting Cloud Postgres with Gzip Compression',
      description:
        'Main Cloud handles only store login and subscription status. Connect your own free Neon, Supabase, or Postgres DB to store sales & reports gzip-compressed.',
      highlights: [
        '~77% smaller payloads to fit inside free Postgres tiers',
        'Delta sync pushes only changed bills & stock items',
        '1-click Restore brings your whole store to a new laptop',
      ],
    },
    {
      id: 'security',
      group: 'cloud' as const,
      icon: ShieldCheck,
      badge: 'ENCRYPTED & PORTABLE',
      title: 'OS-Encrypted Saved Login & ZIP Backups',
      description:
        'Save your shop login safely using Windows DPAPI encryption or browser/mobile WebCrypto AES-GCM vault, plus schedule instant offline .zip backups.',
      highlights: [
        'One-click Sign In on Windows, Android & browsers',
        'Counter PIN lock for shared cashier counters',
        'Full .zip backup & restore without vendor lock-in',
      ],
    },
  ];

  const visible = activeGroup === 'all' ? features : features.filter((f) => f.group === activeGroup);

  return (
    <section id="what-olaibooks-does" className="py-16 sm:py-24 bg-[#F8FAFC] dark:bg-slate-950 border-t border-slate-200/80 dark:border-slate-800">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5 text-[#0066FF]" />
              <span>KEY FEATURES</span>
            </div>
            <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl lg:text-[42px] dark:text-white">
              Everything your billing counter needs —{' '}
              <span className="font-serif italic font-normal text-[1.1em] tracking-normal text-[#0066FF] dark:text-blue-400">
                zero bloat
              </span>
            </h2>
            <p className="mt-3 text-base sm:text-lg text-slate-600 dark:text-slate-300">
              From palm-leaf ledgers to fast, offline-capable GST POS tailored separately for every business you run.
            </p>

            {/* Interactive Category Filter */}
            <div className="mt-7 inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              {([
                ['all', 'All Features'],
                ['billing', 'Billing & Receipts'],
                ['customization', 'Store Presets'],
                ['cloud', 'Cloud & Backups'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveGroup(key)}
                  className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                    activeGroup === key
                      ? 'bg-[#0066FF] text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((feature, index) => {
            const Icon = feature.icon;
            const actionHref =
              feature.group === 'cloud' ? '#download-app'
                : feature.group === 'customization' ? '#pricing'
                  : '/web-offline';
            return (
              <Reveal key={feature.id} delayMs={index * 60}>
                <div className="group ob-liquid-card flex h-full flex-col justify-between rounded-2xl p-4 sm:p-5">
                  <div>
                    {/* Microsoft Word Screenshot 4 Top 3D Artwork Preview Banner */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-blue-100/90 bg-[#EAF2FF] dark:border-slate-800 dark:bg-slate-900">
                      <FeaturePreviewStage id={feature.id} />
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#0066FF] dark:text-blue-400">
                        <Icon className="h-3.5 w-3.5" />
                        {feature.badge}
                      </span>
                    </div>

                    <h3 className="mt-2 text-lg font-extrabold text-slate-950 leading-snug dark:text-white">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                      {feature.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800">
                    <div className="space-y-1.5 mb-4">
                      {feature.highlights.slice(0, 2).map((item, idx) => (
                        <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{item}</span>
                        </div>
                      ))}
                    </div>

                    <Link
                      href={actionHref}
                      className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 group-hover:text-[#0066FF] transition-colors dark:text-white dark:group-hover:text-blue-400"
                    >
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-950 text-white group-hover:bg-[#0066FF] transition-colors dark:bg-slate-800">
                        <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                      <span>Learn more</span>
                    </Link>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        {/* Bottom Animated Glassy Callout */}
        <Reveal delayMs={100}>
          <div className="ob-glass-blue relative overflow-hidden mt-14 rounded-3xl p-6 sm:p-8 text-white">
            <div className="ob-orb-drift pointer-events-none -top-12 -right-12 absolute h-48 w-48 rounded-full bg-sky-300/30 blur-3xl" />
            <div className="ob-glass-sweep pointer-events-none inset-y-0 left-0 absolute w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
            <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                  UNIFIED STORE BILLING
                </span>
                <h3 className="mt-1 text-2xl font-bold">
                  Run Your Store Billing With or Without Internet
                </h3>
                <p className="mt-1 text-sm text-blue-100 max-w-xl">
                  Start your 15-day free trial of OlaiBooks Offline POS on Windows, Android, or Web — print GST receipts, track stock, and sync securely to your own Setting Cloud database.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
                <Link
                  href="/login?mode=register"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 shadow-md hover:bg-blue-50 active:scale-95 transition-all"
                >
                  <span>Start 15-Day Free Trial</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/web-offline"
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-400/80 bg-blue-700/50 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 active:scale-95 transition-all"
                >
                  <span>Open Offline POS</span>
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
