import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';
import { ProductSubnav } from '@/components/landing/product-subnav';
import { HeroSection } from '@/components/landing/hero-section';
import { InvoiceTemplatesSlider } from '@/components/landing/invoice-templates-slider';
import { VelocitySection } from '@/components/landing/velocity-section';
import { FeaturesShowcase } from '@/components/landing/features-showcase';
import { InteractiveTour } from '@/components/landing/interactive-tour';
import { PricingSection } from '@/components/landing/pricing-section';
import { FaqSection } from '@/components/landing/faq-section';
import { CtaBanner } from '@/components/landing/cta-banner';
import { LandingFooter } from '@/components/landing/landing-footer';
import { DownloadAppSection } from '@/components/landing/download-app-section';

export const metadata: Metadata = {
  title: 'OlaiBooks — From Palm Leaves to Digital Accounting | GST Billing & Offline POS',
  description:
    'Olaiyil irundhu digital kanaku vari — From palm leaves to digital accounting. Smart GST invoicing and offline counter POS for Windows, Android, and Web with a 15-day free trial.',
};

export default function RootLandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-900 selection:bg-blue-600 selection:text-white dark:bg-slate-950 dark:text-slate-100">
      {/* 1. Clean Top SaaS Navigation */}
      <LandingNav />

      {/* 2. Above-the-Fold Split Editorial Hero + 3D Studio Visual Showcase */}
      <HeroSection />

      {/* Sticky Section Anchor Pill Bar */}
      <ProductSubnav />

      {/* 3. Signature Tabbed Split Product Tour */}
      <InteractiveTour />

      {/* 4. Core Platform Capabilities */}
      <FeaturesShowcase />

      {/* 5. Interactive GST Rule 46 Invoice Templates & Dynamic UPI QR */}
      <InvoiceTemplatesSlider />

      {/* 6. Business Velocity & Setting Cloud Calculator */}
      <VelocitySection />

      {/* 7. Offline POS Desktop / Mobile Apps */}
      <DownloadAppSection />

      {/* 8. Pricing & FAQ */}
      <PricingSection />
      <FaqSection />

      {/* 9. Final Conversion CTA & Footer */}
      <CtaBanner />
      <LandingFooter />
    </div>
  );
}
