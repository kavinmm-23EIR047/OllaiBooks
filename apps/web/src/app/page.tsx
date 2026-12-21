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
import { Faq, FAQS } from '@/components/landing/home/faq';
import { FinalCta } from '@/components/landing/home/final-cta';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import '@/components/landing/home/landing.css';

export const metadata: Metadata = {
  title: 'Offline GST Billing & POS Software for Indian Shops',
  description:
    'OlaiBooks is offline-first GST billing and POS software for Indian shops. Create GST invoices, manage stock, accept online orders, and keep billing on Windows, Mac, Android, or web—even without internet.',
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'en_IN',
    title: 'Offline GST Billing & POS Software for Indian Shops | OlaiBooks',
    description: 'Create GST invoices, manage stock, and keep billing running offline with OlaiBooks POS.',
    images: [{ url: '/landing/pos-dashboard-1600.webp', width: 1600, alt: 'OlaiBooks offline GST billing and POS dashboard' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Offline GST Billing & POS Software for Indian Shops | OlaiBooks',
    description: 'GST billing, inventory, online orders, and AI tools that keep working offline.',
    images: ['/landing/pos-dashboard-1600.webp'],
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
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/olaibooks-icon-512.png`,
      description: 'Offline-first GST billing and POS software for Indian businesses.',
      telephone: '+91 96007 32162',
      areaServed: 'IN',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: SITE_NAME,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Windows, macOS, Android, Web',
      url: SITE_URL,
      description: 'Offline-first GST billing, POS, inventory, online orders, and AI automation for Indian shops.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR', description: '15-day free trial' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ];

  return (
    <div id="top" className={`lp ${geist.variable} ${geistMono.variable} min-h-screen`} suppressHydrationWarning>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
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
