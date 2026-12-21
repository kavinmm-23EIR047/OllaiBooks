import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { ServiceWorkerRegister } from '@/components/layout/service-worker-register';
import { AppSplash } from '@/components/layout/app-splash';
import { splashBootScript } from '@/lib/app-splash-boot';
import { SITE_NAME, SITE_URL } from '@/lib/site';
import './globals.css';

// Fonts are bundled locally (variable + static woff2 files) so builds never depend
// on fetching from Google Fonts, which fails intermittently on CI runners.
const plusJakartaSans = localFont({
  src: './fonts/plus-jakarta-sans-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--font-jakarta',
  display: 'swap',
});

const inter = localFont({
  src: './fonts/inter-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-inter',
  display: 'swap',
});

const instrumentSerif = localFont({
  src: [
    { path: './fonts/instrument-serif-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/instrument-serif-latin-400-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: 'OlaiBooks | Offline GST Billing & POS for Indian Businesses',
    template: '%s | OlaiBooks',
  },
  description: 'Offline billing, online orders, and AI tools for small businesses.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the splash boot script may add a class to <html> before React loads.
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${inter.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script dangerouslySetInnerHTML={{ __html: splashBootScript }} />
      </head>
      <body className={`${plusJakartaSans.className} antialiased font-sans bg-[#F1F5F9] text-[#0F172A]`}>
        <AppSplash />
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
