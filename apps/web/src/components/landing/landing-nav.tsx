'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, LayoutDashboard, Menu, Moon, Sun, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Why OlaiBooks', href: '#why' },
  { label: 'Product', href: '#product' },
  { label: 'AI', href: '#ai' },
  { label: 'Features', href: '#features' },
  { label: 'Download', href: '#download-app' },
  { label: 'Pricing', href: '#pricing' },
  { label: 'FAQ', href: '#faq' },
];

export const LANDING_THEME_KEY = 'olaibooks:landing-theme';

function ThemeToggle() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => {
    const root = document.querySelector('.lp');
    if (!root) return;
    // The inline script in page.tsx only runs on a full page load, so apply the saved theme
    // here too for client-side navigation (e.g. the logo link on /login).
    try { if (localStorage.getItem(LANDING_THEME_KEY) === 'dark') root.classList.add('dark'); } catch { /* private mode */ }
    const sync = () => setDark(root.classList.contains('dark'));
    sync();
    // Keeps the desktop and mobile toggle icons in step with each other.
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);
  const toggle = () => {
    const root = document.querySelector('.lp');
    if (!root) return;
    const next = !root.classList.contains('dark');
    root.classList.toggle('dark', next);
    try { localStorage.setItem(LANDING_THEME_KEY, next ? 'dark' : 'light'); } catch { /* private mode */ }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--lp-line)] text-[color:var(--lp-muted)] transition-colors hover:border-[color:var(--lp-blue)] hover:text-[color:var(--lp-blue)]"
    >
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}

export function LandingNav() {
  const [open, setOpen] = React.useState(false);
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
    <header className="sticky top-0 z-50 w-full border-b border-[color:var(--lp-line)] bg-[color:var(--lp-bg)]">
      <div className="mx-auto flex h-16 w-full max-w-[1240px] items-center justify-between gap-4 px-5 md:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <img src="/olaibooks-icon-192.png" alt="" width={36} height={36} className="h-9 w-9 rounded-[10px]" />
          <span className="text-[18px] font-semibold tracking-[-0.03em] text-[color:var(--lp-ink)]">OlaiBooks</span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-3.5 py-2 text-[14px] font-medium text-[color:var(--lp-muted)] transition-colors hover:bg-[color:var(--lp-soft)] hover:text-[color:var(--lp-ink)]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          {isLoggedIn ? (
            <>
              <Link href="/web-offline" className="lp-btn lp-btn-primary !min-h-[40px] !text-[14px]">
                <LayoutDashboard className="h-4 w-4" /> Open POS <ArrowRight className="h-4 w-4" />
              </Link>
              <button type="button" onClick={handleLogout} className="px-2 text-[13px] font-semibold text-[color:var(--lp-muted)] hover:text-rose-600">
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="lp-btn lp-btn-ghost !min-h-[40px] !text-[14px]">Sign in</Link>
              <Link href="/login?mode=register" className="lp-btn lp-btn-primary !min-h-[40px] !text-[14px]">
                Start free trial <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--lp-line)] text-[color:var(--lp-ink)]"
            aria-label="Toggle navigation menu"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-[color:var(--lp-line)] bg-[color:var(--lp-bg)] px-5 pb-5 pt-3 lg:hidden">
          <nav className="flex flex-col" aria-label="Mobile">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-3 text-[15px] font-medium text-[color:var(--lp-ink)] hover:bg-[color:var(--lp-soft)]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid gap-2 border-t border-[color:var(--lp-line)] pt-4">
            {isLoggedIn ? (
              <Link href="/web-offline" onClick={() => setOpen(false)} className="lp-btn lp-btn-primary w-full">
                <LayoutDashboard className="h-4 w-4" /> Open POS
              </Link>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="lp-btn lp-btn-ghost w-full">Sign in</Link>
                <Link href="/login?mode=register" onClick={() => setOpen(false)} className="lp-btn lp-btn-primary w-full">
                  Start free 15-day trial <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
