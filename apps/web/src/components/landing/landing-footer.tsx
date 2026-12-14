'use client';

import * as React from 'react';
import { BrandLogo } from '@/components/ui/brand-logo';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export function LandingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-400 dark:border-slate-800">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-8">
          {/* Brand Info & Heritage Quotes */}
          <div className="sm:col-span-2 space-y-3.5">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9" />
              <span className="text-xl font-bold tracking-tight text-white">
                OlaiBooks
              </span>
            </Link>
            <div className="text-xs text-slate-300 font-semibold italic leading-relaxed">
              &ldquo;Olaiyil irundhu digital kanaku vari&rdquo;
              <span className="block not-italic text-blue-400 mt-0.5">
                &ldquo;From palm leaves to digital accounting&rdquo;
              </span>
            </div>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              Offline POS &amp; GST Billing software for Windows, Android &amp; Web. First 15 days free trial — generate GST bills without internet and sync securely with your own Setting Cloud database.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>All Systems Operational · 99.99% Uptime</span>
            </div>
          </div>

          {/* Column 1: Core Modules */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Features</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><a href="#what-olaibooks-does" className="hover:text-white transition-colors">GST &amp; Retail Billing</a></li>
              <li><a href="#invoice-templates" className="hover:text-white transition-colors">Thermal &amp; A4 Receipts</a></li>
              <li><a href="#download-app" className="hover:text-white transition-colors">Windows &amp; Android POS</a></li>
              <li><a href="#pricing" className="hover:text-white transition-colors">15-Day Free Trial</a></li>
            </ul>
          </div>

          {/* Column 2: Apps & Workspace */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Apps &amp; Workspace</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/login" className="hover:text-white transition-colors">Sign In</Link></li>
              <li><Link href="/login?mode=register" className="hover:text-white transition-colors">Start 15-Day Free Trial</Link></li>
              <li><Link href="/web-offline" className="hover:text-white transition-colors">Web Offline POS</Link></li>
              <li><Link href="/#download-app" className="hover:text-white transition-colors">Download Windows &amp; APK</Link></li>
            </ul>
          </div>

          {/* Column 3: Compliance & Trust */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Compliance &amp; Trust</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><span>GST Rule 46 Compliance</span></li>
              <li><span>Multi-Tenant Isolation</span></li>
              <li><span>256-bit Encryption</span></li>
              <li><a href="#pricing" className="hover:text-white transition-colors">Pricing &amp; Plans</a></li>
              <li><a href="#faq" className="hover:text-white transition-colors">FAQ</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom Line */}
        <div className="mt-10 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p>© {new Date().getFullYear()} OlaiBooks. All rights reserved.</p>
          <span className="flex items-center gap-1.5 text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            GST Ready &amp; Auto-Updating SaaS Architecture
          </span>
        </div>
      </div>
    </footer>
  );
}
