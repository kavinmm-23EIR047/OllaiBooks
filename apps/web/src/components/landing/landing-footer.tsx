'use client';

import * as React from 'react';
import { BrandLogo } from '@/components/ui/brand-logo';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { APP_VERSION, formatAppVersionLabel } from '@/lib/app-version';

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
                OllaiBooks
              </span>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-blue-300 border border-slate-700">
                {formatAppVersionLabel(APP_VERSION)}
              </span>
            </Link>
            <div className="text-xs text-slate-300 font-semibold italic leading-relaxed">
              &ldquo;Olaiyil irundhu digital kanaku vari&rdquo;
              <span className="block not-italic text-blue-400 mt-0.5">
                &ldquo;From palm leaves to digital accounting&rdquo;
              </span>
            </div>
            <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
              Enterprise Billing, Offline POS &amp; Autonomous Business CRM. Generate GST invoices in seconds, collect UPI payments faster, and sync effortlessly across Web, Windows &amp; Android.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>All Systems Operational · 99.99% Uptime</span>
            </div>
          </div>

          {/* Column 1: Core Modules */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Modules</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><a href="#what-ollaibooks-does" className="hover:text-white transition-colors">Smart Invoicing</a></li>
              <li><a href="#what-ollaibooks-does" className="hover:text-white transition-colors">CRM &amp; Deals</a></li>
              <li><a href="#voice-agent-app" className="hover:text-white transition-colors">AI Voice Agent App</a></li>
              <li><a href="#what-ollaibooks-does" className="hover:text-white transition-colors">WhatsApp Engine</a></li>
              <li><a href="#what-ollaibooks-does" className="hover:text-white transition-colors">Visual Automations</a></li>
            </ul>
          </div>

          {/* Column 2: Apps & Workspace */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">Apps &amp; Workspace</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/login" className="hover:text-white transition-colors">Sign In to CRM</Link></li>
              <li><Link href="/login?mode=register" className="hover:text-white transition-colors">Create Workspace</Link></li>
              <li><Link href="/web-offline" className="hover:text-white transition-colors">Web Offline POS</Link></li>
              <li><Link href="/dashboard" className="hover:text-white transition-colors">Dashboard Overview</Link></li>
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
          <p>© {new Date().getFullYear()} OllaiBooks. All rights reserved.</p>
          <span className="flex items-center gap-1.5 text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            GST Ready &amp; Auto-Updating SaaS Architecture
          </span>
        </div>
      </div>
    </footer>
  );
}
