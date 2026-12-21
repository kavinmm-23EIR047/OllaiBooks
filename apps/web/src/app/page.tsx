import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingFooter } from '@/components/landing/landing-footer';
import { DownloadAppSection } from '@/components/landing/download-app-section';
import { LandingMotion } from '@/components/landing/home/landing-motion';
import { Hero } from '@/components/landing/home/hero';
import { ProofStrip } from '@/components/landing/home/proof-strip';
import { WhyOlaiBooks } from '@/components/landing/home/why-olaibooks';
import { ProductTour } from '@/components/landing/home/product-tour';
import { Features } from '@/components/landing/home/features';
import { DashboardScene } from '@/components/landing/home/dashboard-scene';
import { AiSection } from '@/components/landing/home/ai-section';
import { Devices } from '@/components/landing/home/devices';
import { Reviews } from '@/components/landing/home/reviews';
import { Pricing } from '@/components/landing/home/pricing';
import { Faq } from '@/components/landing/home/faq';
import { FinalCta } from '@/components/landing/home/final-cta';
import '@/components/landing/home/landing.css';

export const metadata: Metadata = {
  title: 'OlaiBooks: From Palm Leaves to Digital Accounting | Offline GST Billing POS',
  description:
    'Offline-first GST billing and POS for Indian shops, inspired by Thiruvalluvar and the olai palm-leaf tradition. Bill on Windows, Android, Mac and web, even without internet. 15-day free trial.',
  openGraph: {
    title: 'OlaiBooks: From Palm Leaves to Digital Accounting',
    description: 'Offline-first GST billing and POS for Indian shops. 15-day free trial, no card needed.',
  },
};

// Homepage-only fonts (bundled locally like the app's other fonts): Geist for text and headings,
// Geist Mono for small labels. The serif accent (Instrument Serif) comes from the root layout.
const geist = localFont({
  src: './fonts/geist-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-geist',
  display: 'swap',
});

const geistMono = localFont({
  src: './fonts/geist-mono-latin-500-normal.woff2',
  weight: '500',
  variable: '--font-geist-mono',
  display: 'swap',
});

const THEME_SCRIPT = "try{if(window.matchMedia('(prefers-color-scheme: dark)').matches)document.currentScript.parentElement.classList.add('dark')}catch(e){}";

export default function RootLandingPage() {
  return (
    <div id="top" className={`lp ${geist.variable} ${geistMono.variable} min-h-screen`} suppressHydrationWarning>
      {/* Applies the saved theme before first paint, so dark mode never flashes white. */}
      <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      <LandingNav />
      <main>
        <Hero />
        <ProofStrip />
        <WhyOlaiBooks />
        <ProductTour />
        <DashboardScene />
        <AiSection />
        <Features />
        <Devices />
        <DownloadAppSection />
        <Reviews />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <LandingFooter />
      <LandingMotion />
    </div>
  );
}
