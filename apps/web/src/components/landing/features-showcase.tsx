'use client';

import * as React from 'react';
import {
  WifiOff, SlidersHorizontal, FileText, Database, ShieldCheck, Globe,
  CheckCircle2, ArrowRight, Layers,
} from 'lucide-react';
import Link from 'next/link';
import { Reveal } from './reveal';

type FeatureGroup = 'all' | 'billing' | 'customization' | 'cloud';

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
    <section id="what-olaibooks-does" className="py-16 sm:py-20 bg-slate-50 dark:bg-slate-950">
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
        <Reveal>
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
              <Layers className="h-3.5 w-3.5 text-blue-600" />
              <span>BUILT FOR REAL STORE COUNTERS</span>
            </div>
            <h2 className="mt-3 text-3xl font-extrabold text-slate-900 sm:text-4xl dark:text-white">
              Everything Your Billing Counter Needs — Zero Bloat
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-300">
              From palm-leaf ledgers to fast, offline-capable GST POS tailored separately for every business you run.
            </p>

            {/* Interactive Category Filter */}
            <div className="mt-7 inline-flex flex-wrap justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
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
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    activeGroup === key
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visible.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <Reveal key={feature.id} delayMs={index * 60}>
                <div className="group relative flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-xs hover:shadow-xl hover:border-blue-500/50 hover:-translate-y-1 transition-all duration-200 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors duration-200 dark:bg-blue-950/60 dark:text-blue-400">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 uppercase tracking-wider dark:bg-slate-800 dark:text-slate-400">
                      {feature.badge}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
                    {feature.description}
                  </p>

                  <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                    {feature.highlights.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        {/* Bottom Callout */}
        <Reveal delayMs={100}>
          <div className="mt-14 rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 p-6 sm:p-8 text-white shadow-xl">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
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
