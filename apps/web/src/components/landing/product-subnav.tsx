'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const SUBNAV_ITEMS = [
  { id: 'overview', label: 'Overview', href: '#overview' },
  { id: 'interactive-tour', label: 'How it works', href: '#interactive-tour' },
  { id: 'what-olaibooks-does', label: 'Key features', href: '#what-olaibooks-does' },
  { id: 'invoice-templates', label: 'Receipts & QR', href: '#invoice-templates' },
  { id: 'business-velocity', label: 'Speed & Cloud', href: '#business-velocity' },
  { id: 'download-app', label: 'Download the app', href: '#download-app' },
  { id: 'pricing', label: 'Plans & pricing', href: '#pricing' },
  { id: 'faq', label: 'FAQ', href: '#faq' },
];

export function ProductSubnav() {
  const [activeId, setActiveId] = React.useState('overview');

  React.useEffect(() => {
    const sections = SUBNAV_ITEMS
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-120px 0px -55% 0px', threshold: [0.1, 0.35, 0.6] },
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="sticky top-[68px] z-40 px-3 sm:px-6 lg:px-10 xl:px-14 pointer-events-none">
      <div className="ob-liquid-card pointer-events-auto mx-auto flex h-13 w-full max-w-[1360px] items-center justify-between gap-3 rounded-2xl px-3 sm:px-5">
        <nav
          aria-label="Product sections"
          className="flex flex-1 items-center gap-1 overflow-x-auto no-scrollbar sm:gap-3"
        >
          {SUBNAV_ITEMS.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setActiveId(item.id)}
                className={`relative flex h-12 shrink-0 items-center px-2 text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'text-slate-950 font-bold dark:text-white'
                    : 'text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-1.5 bottom-1.5 h-[2.5px] rounded-full bg-blue-600 transition-all duration-300" />
                )}
              </a>
            );
          })}
        </nav>

        <Link
          href="#pricing"
          className="hidden md:inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-600 transition-colors dark:bg-blue-600 dark:hover:bg-blue-700"
        >
          <span>See plans &amp; pricing</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
