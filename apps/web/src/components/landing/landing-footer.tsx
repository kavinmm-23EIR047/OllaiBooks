import Link from 'next/link';
import { ArrowRight, ArrowUp, MessageCircle, Phone } from 'lucide-react';
import { Horizon } from './home/horizon';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Why OlaiBooks', href: '/#why' },
      { label: 'See the app', href: '/#product' },
      { label: 'OlaiBooks AI', href: '/#ai' },
      { label: 'All features', href: '/#features' },
      { label: 'Pricing', href: '/#pricing' },
    ],
  },
  {
    title: 'Get started',
    links: [
      { label: 'Start free trial', href: '/login?mode=register' },
      { label: 'Sign in', href: '/login' },
      { label: 'Download apps', href: '/#download-app' },
      { label: 'Open web POS', href: '/web-offline' },
    ],
  },
  {
    title: 'Available on',
    links: [
      { label: 'Windows', href: '/#download-app' },
      { label: 'macOS', href: '/#download-app' },
      { label: 'Android', href: '/#download-app' },
      { label: 'Web browser', href: '/web-offline' },
    ],
  },
  {
    title: 'Help',
    links: [
      { label: 'FAQ', href: '/#faq' },
      { label: 'Call +91 96007 32162', href: 'tel:+919600732162' },
      { label: 'Chat on WhatsApp', href: 'https://wa.me/919600732162' },
    ],
  },
];

function FooterLink({ href, label }: { href: string; label: string }) {
  const cls = 'text-[14.5px] text-slate-400 transition-colors hover:text-white';
  if (href.startsWith('http')) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{label}</a>;
  if (href.startsWith('tel:')) return <a href={href} className={cls}>{label}</a>;
  return <Link href={href} className={cls}>{label}</Link>;
}

export function LandingFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="relative overflow-hidden bg-[#05070c] text-slate-300">
      {/* Horizon: the page meets the footer along a lit curve */}
      <Horizon variant="seam" />

      <div className="lp-container pt-14 sm:pt-16">
        <div className="grid gap-14 lg:grid-cols-12 lg:gap-10">
          {/* Brand */}
          <div className="lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <img src="/olaibooks-icon-192.png" alt="" width={44} height={44} loading="lazy" className="h-11 w-11 rounded-xl" />
              <span>
                <span className="block text-[20px] font-semibold tracking-[-0.03em] text-white">OlaiBooks</span>
                <span className="block text-[13px] text-slate-400">From palm leaves to digital accounting</span>
              </span>
            </Link>
            <p className="mt-6 max-w-sm text-[14.5px] leading-6 text-slate-400">
              Offline-first GST billing, point of sale and AI tools for Indian shops, inspired by Thiruvalluvar and the olai palm-leaf tradition.
            </p>
            <p className="mt-4 text-[15px] font-medium text-[#e9cf8f]">ஓலையிலிருந்து டிஜிட்டல் கணக்கு வரை</p>
            <div className="mt-7 flex flex-wrap gap-2">
              <Link href="/login?mode=register" className="lp-btn lp-btn-primary !min-h-[42px] !text-[14px]">
                Start free trial <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="tel:+919600732162" aria-label="Call OlaiBooks" className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-white/10 text-slate-300 transition-colors hover:border-white/30 hover:text-white">
                <Phone className="h-4 w-4" />
              </a>
              <a href="https://wa.me/919600732162" target="_blank" rel="noopener noreferrer" aria-label="Chat with OlaiBooks on WhatsApp" className="flex h-[42px] w-[42px] items-center justify-center rounded-full border border-white/10 text-slate-300 transition-colors hover:border-white/30 hover:text-white">
                <MessageCircle className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Links: four even columns across the rest of the width */}
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 lg:col-span-8 lg:pl-8">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h3 className="lp-mono text-slate-500">{column.title}</h3>
                <ul className="mt-5 space-y-3.5">
                  {column.links.map((link) => (
                    <li key={link.label}><FooterLink {...link} /></li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-[13px] text-slate-500 sm:flex-row">
          <p>© {year} OlaiBooks. All rights reserved.</p>
          <p className="lp-mono !text-[11px] text-slate-600">Built for shops across India</p>
          <a href="#top" className="inline-flex items-center gap-1.5 transition-colors hover:text-white">
            Back to top <ArrowUp className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Quiet full-width watermark of the name */}
      <p className="lp-wordmark mt-10 select-none text-center" aria-hidden="true">OlaiBooks</p>
    </footer>
  );
}
