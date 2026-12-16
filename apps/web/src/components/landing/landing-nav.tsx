'use client';

import * as React from 'react';
import { BrandLogo } from '@/components/ui/brand-logo';
import Link from 'next/link';
import { Menu, X, ArrowRight, LogIn, LayoutDashboard, Download } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Features', href: '#what-olaibooks-does' },
  { label: 'Templates & QR', href: '#invoice-templates' },
  { label: 'Speed & ROI', href: '#business-velocity' },
  { label: 'Download Apps', href: '#download-app' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

export function LandingNav() {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);

  React.useEffect(() => {
    try {
      setIsLoggedIn(Boolean(sessionStorage.getItem('billpilot_jwt_token')));
    } catch {
      setIsLoggedIn(false);
    }
  }, []);

  const handleLogout = () => {
    sessionStorage.removeItem('billpilot_jwt_token');
    sessionStorage.removeItem('billpilot_active_tenant_id');
    sessionStorage.removeItem('billpilot_workspaces');
    setIsLoggedIn(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-blue-100/80 bg-white/85 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10 xl:px-14">
        {/* Brand Logo & Wordmark */}
        <Link href="/" className="group flex min-w-0 items-center gap-2.5 flex-shrink-0">
          <BrandLogo className="h-9 w-9 transition-transform group-hover:scale-105" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-lg font-extrabold tracking-tight text-slate-950 dark:text-white whitespace-nowrap">
                OlaiBooks
              </span>
            </div>
            <span className="hidden sm:block text-[11px] font-medium text-slate-500 -mt-0.5 whitespace-nowrap">
              From palm leaves to digital accounting
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap hover:text-blue-600 transition-colors"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Desktop CTAs */}
        <div className="hidden lg:flex items-center gap-2.5 flex-shrink-0">
          {isLoggedIn ? (
            <>
              <Link
                href="/web-offline"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition-all"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Open Offline POS</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-2 text-xs font-semibold text-slate-500 hover:text-rose-600"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <LogIn className="h-4 w-4 text-slate-500" />
                <span>Sign In</span>
              </Link>
              <Link
                href="/login?mode=register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 transition-all"
              >
                <span>Get Started (15-Day Trial)</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-b border-slate-200 bg-white px-4 py-4 space-y-4 shadow-xl dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-blue-600 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                <span>{item.label}</span>
                {item.href === '#download-app' && <Download className="h-4 w-4 text-blue-600" />}
              </a>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            {isLoggedIn ? (
              <Link
                href="/web-offline"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Open Offline POS</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-200"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Sign In</span>
                </Link>
                <Link
                  href="/login?mode=register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/20"
                >
                  <span>Start 15-Day Free Trial</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
