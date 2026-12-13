import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';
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
import { VoiceAgentAppSection } from '@/components/landing/voice-agent-app-section';

export const metadata: Metadata = {
  title: 'OolaiBooks — From Palm Leaves to Digital Accounting | GST Billing, Offline POS & CRM',
  description:
    'Oolaiyil irundhu digital kanaku vari — From palm leaves to digital accounting. Smart GST invoicing, offline billing POS, WhatsApp collections, AI voice follow-ups, and CRM in one SaaS platform.',
};

export default function RootLandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-900 selection:bg-blue-600 selection:text-white dark:bg-slate-950 dark:text-slate-100">
      {/* 1. Clean Top SaaS Navigation */}
      <LandingNav />

      {/* 2. Responsive SaaS Hero + Heritage Quotes + Live Cockpit Preview */}
      <HeroSection />

      {/* 3. Core Platform Capabilities */}
      <FeaturesShowcase />

      {/* 4. Interactive GST Rule 46 Invoice Templates & Dynamic UPI QR */}
      <InvoiceTemplatesSlider />

      {/* 5. Interactive Product Tour & Velocity Calculator */}
      <InteractiveTour />
      <VelocitySection />

      {/* 6. Offline POS Desktop / Mobile Apps & AI Voice Agent Showcase */}
      <DownloadAppSection />
      <VoiceAgentAppSection />

      {/* 7. Pricing & FAQ */}
      <PricingSection />
      <FaqSection />

      {/* 8. Final Conversion CTA & Footer */}
      <CtaBanner />
      <LandingFooter />
    </div>
  );
}
