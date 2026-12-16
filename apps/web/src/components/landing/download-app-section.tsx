'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Apple, MonitorDown, Smartphone, Laptop, ArrowRight, ShieldCheck, Download, WifiOff, RefreshCw, Printer, LayoutGrid } from 'lucide-react';
import { OfflinePosAppAnimatedShowcase } from '@/components/illustrations/landing-illustrations';
import { APP_VERSION, formatAppVersionLabel } from '@/lib/app-version';
import {
  downloadPlatformInstaller,
  fetchFreshNativeDownloads,
  hasActiveDownloadAuth,
  type NativeDownloadsResponse,
  type NativePlatform,
} from '@/lib/native-download-client';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

export function DownloadAppSection() {
  const router = useRouter();
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installStatus, setInstallStatus] = useState('');
  const [nativeData, setNativeData] = useState<NativeDownloadsResponse | null>(null);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [downloadingPlatform, setDownloadingPlatform] = useState<NativePlatform | null>(null);

  useEffect(() => {
    const syncAuth = () => setIsLoggedIn(hasActiveDownloadAuth());
    syncAuth();
    window.addEventListener('focus', syncAuth);
    window.addEventListener('storage', syncAuth);
    fetchFreshNativeDownloads()
      .then((data) => setNativeData(data))
      .catch(() => setNativeData({ release: null, downloads: {}, unavailable: true }));
    return () => {
      window.removeEventListener('focus', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  useEffect(() => {
    const handleInstallAvailable = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setInstallStatus('OlaiBooks Offline POS is installed on this device.');
    };
    window.addEventListener('beforeinstallprompt', handleInstallAvailable);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallAvailable);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallStatus(choice.outcome === 'accepted' ? 'OlaiBooks Offline POS is installing.' : 'You can install OlaiBooks later from your browser menu.');
    setInstallPrompt(null);
  };

  const downloads = nativeData?.downloads || {};
  const liveVersionLabel = nativeData?.release?.version
    ? formatAppVersionLabel(nativeData.release.version)
    : formatAppVersionLabel(APP_VERSION);

  const handlePlatformDownload = async (platform: NativePlatform, fallbackUrl?: string) => {
    if (!hasActiveDownloadAuth()) {
      router.push('/login?next=%2F%23download-app');
      return;
    }
    setDownloadingPlatform(platform);
    setInstallStatus('');
    try {
      const outcome = await downloadPlatformInstaller(platform, { fallbackUrl });
      if (outcome.ok) {
        setInstallStatus(`Downloading ${outcome.fileName || 'OlaiBooks installer'}…`);
      } else {
        setInstallStatus(outcome.message || 'Installer is currently unavailable.');
      }
    } finally {
      setDownloadingPlatform(null);
    }
  };

  const platforms = [
    {
      key: 'android' as const,
      name: 'Android (.APK)',
      badge: 'Mobile & Tablet POS',
      detail: 'Install the standalone Android APK for offline shop billing, GST receipts, and phone backups.',
      icon: Smartphone,
      asset: downloads.android,
      fallbackUrl: process.env.NEXT_PUBLIC_ANDROID_APK_URL,
      downloadLabel: isLoggedIn ? 'Download APK' : 'Sign in to Download APK',
    },
    {
      key: 'windows' as const,
      name: 'Windows (.EXE)',
      badge: 'Counter Desktop',
      detail: 'Fast Windows desktop installer with Documents PDF invoice archiving and thermal printer support.',
      icon: MonitorDown,
      asset: downloads.windows,
      fallbackUrl: process.env.NEXT_PUBLIC_WINDOWS_EXE_URL,
      downloadLabel: isLoggedIn ? 'Download .EXE' : 'Sign in to Download .EXE',
    },
    {
      key: 'mac' as const,
      name: 'macOS (.DMG)',
      badge: 'Apple Silicon / Mac',
      detail: 'Native macOS disk image for counter billing, local encrypted vault, and automatic cloud sync.',
      icon: Laptop,
      asset: downloads.mac,
      fallbackUrl: process.env.NEXT_PUBLIC_MAC_DMG_URL,
      downloadLabel: isLoggedIn ? 'Download .DMG' : 'Sign in to Download .DMG',
    },
    {
      key: 'ios' as const,
      name: 'iPhone & iPad',
      badge: 'iOS App & Safari PWA',
      detail: 'Download the iOS IPA build (via AltStore/TestFlight) or open in Safari → Share → Add to Home Screen.',
      icon: Apple,
      asset: downloads.ios,
      fallbackUrl: process.env.NEXT_PUBLIC_IOS_APPSTORE_URL || process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL || process.env.NEXT_PUBLIC_IOS_APP_URL,
      downloadLabel: isLoggedIn ? (downloads.ios ? 'Download .IPA' : 'Get iOS App') : 'Sign in for iOS App',
    },
  ];

  return (
    <section id="download-app" className="relative overflow-hidden border-y border-blue-100/80 bg-gradient-to-b from-[#F4F8FF] via-white to-[#EAF2FF]/70 py-16 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 sm:py-24">
      <div className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 xl:px-14">
        {/* Top Showcase: Copy + 2x2 Frosted Feature Grid on Left | Hardware Ensemble on Right */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-10 xl:gap-12">
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white/85 px-3 py-1 text-xs font-bold text-[#0066FF] shadow-xs backdrop-blur-md dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
              <WifiOff className="h-3.5 w-3.5" /> Offline-First Point of Sale
            </span>

            <h2 className="mt-4 text-3xl font-extrabold tracking-[-0.025em] text-slate-950 dark:text-white sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
              Download the{' '}
              <span className="text-[#0066FF] dark:text-blue-400">
                OlaiBooks{' '}
                <span className="font-serif italic font-normal text-[1.08em] tracking-normal">
                  Offline POS
                </span>
              </span>{' '}
              App
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">
              Run fast counter billing, hold tables &amp; KOTs, print thermal &amp; GST invoices, and manage both <b>Website</b> and <b>Shop</b> orders — even with zero internet.
            </p>

            {/* 2x2 Frosted Glass Feature Tiles (Matching Screenshot Structure) */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                {
                  icon: WifiOff,
                  title: '100% Offline-First',
                  desc: 'Works without internet with AES-256 encrypted local vault.',
                },
                {
                  icon: Printer,
                  title: 'Thermal & GST Invoices',
                  desc: '58/80mm slips, A4 Rule 46 PDFs, and instant counter print.',
                },
                {
                  icon: LayoutGrid,
                  title: 'KOT & Table Management',
                  desc: 'Hold bills, track kitchen orders, and calculate cash change.',
                },
                {
                  icon: RefreshCw,
                  title: 'Auto-Sync & Web Orders',
                  desc: 'Background compressed sync with Website & Shop orders.',
                },
              ].map((ft) => {
                const FtIcon = ft.icon;
                return (
                  <div key={ft.title} className="ob-liquid-card flex items-start gap-3 rounded-2xl p-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50/90 text-[#0066FF] shadow-2xs dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300">
                      <FtIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-950 dark:text-white">{ft.title}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{ft.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Primary Download Action Strip */}
            <div className="mt-6 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                disabled={downloadingPlatform === 'android'}
                onClick={() => void handlePlatformDownload('android', process.env.NEXT_PUBLIC_ANDROID_APK_URL)}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#0066FF] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/25 hover:bg-blue-700 hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 transition-all cursor-pointer"
              >
                <Smartphone className="h-4 w-4" />
                <span>{downloadingPlatform === 'android' ? 'Preparing APK…' : isLoggedIn ? 'Download for Android (.APK)' : 'Sign in for Android (.APK)'}</span>
              </button>
              <button
                type="button"
                disabled={downloadingPlatform === 'windows'}
                onClick={() => void handlePlatformDownload('windows', process.env.NEXT_PUBLIC_WINDOWS_EXE_URL)}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-5 py-3 text-sm font-bold text-slate-900 shadow-xs backdrop-blur-md hover:bg-white hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 transition-all cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <MonitorDown className="h-4 w-4 text-[#0066FF]" />
                <span>{downloadingPlatform === 'windows' ? 'Preparing .EXE…' : isLoggedIn ? 'Download for Windows (.EXE)' : 'Sign in for Windows (.EXE)'}</span>
              </button>
              {installPrompt && isLoggedIn && (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition-all"
                >
                  <Download className="h-4 w-4" />
                  <span>Install Web App</span>
                </button>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a
                href="#platform-cards"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/85 px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs backdrop-blur-md hover:border-blue-300 hover:text-[#0066FF] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <span>Looking for macOS or iOS? See below · {liveVersionLabel} Stable</span>
              </a>
            </div>

            <p aria-live="polite" className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
              <span>
                {installStatus || '15-day free trial included · No credit card required · Works completely offline.'}
              </span>
            </p>
          </div>

          <div className="lg:col-span-7">
            <OfflinePosAppAnimatedShowcase className="w-full" />
          </div>
        </div>

        {/* Choose Your Platform Grid (Matches Screenshot Bottom Row) */}
        <div id="platform-cards" className="mt-14 pt-10 border-t border-blue-100/80 dark:border-slate-800">
          <div className="mb-6">
            <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              Choose Your Platform
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Install native apps optimized for your store counter, tablet, or smartphone hardware
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {platforms.map(({ key, name, badge, detail, icon: Icon, asset, fallbackUrl, downloadLabel }) => {
              const iconBg =
                key === 'android'
                  ? 'bg-emerald-50 text-emerald-600 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-900'
                  : key === 'windows'
                    ? 'bg-sky-50 text-[#0066FF] border-sky-200/80 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-900'
                    : 'bg-slate-100 text-slate-800 border-slate-200/80 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';
              return (
                <article
                  key={key}
                  className="group ob-liquid-card flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${iconBg} group-hover:scale-105 transition-transform`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-base font-extrabold text-slate-950 dark:text-white leading-tight">
                          {name}
                        </h4>
                        <p className="mt-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                          {badge} · {liveVersionLabel}
                        </p>
                      </div>
                    </div>

                    <p className="mt-3.5 text-xs leading-5 text-slate-600 dark:text-slate-400">
                      {detail}
                    </p>
                  </div>

                  <div className="mt-4">
                    <p
                      className="mb-3 truncate rounded-lg border border-slate-200/70 bg-slate-100/80 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
                      title={asset?.name || name}
                    >
                      {asset?.name || (key === 'android' ? 'OlaiBooks.apk' : key === 'windows' ? `OlaiBooks-Setup-${liveVersionLabel}.exe` : key === 'mac' ? 'OlaiBooks-arm64.dmg' : 'OlaiBooks-iOS.ipa')}
                    </p>
                    <button
                      type="button"
                      disabled={downloadingPlatform === key}
                      onClick={() => void handlePlatformDownload(key, fallbackUrl)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] px-3.5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 transition-all cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{downloadingPlatform === key ? 'Preparing download…' : downloadLabel}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="ob-liquid-card mt-7 flex flex-col items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-center sm:flex-row sm:text-left">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {isLoggedIn
              ? 'Your workspace is signed in. Download any desktop or mobile installer above, or preview in browser.'
              : 'Sign in or create a free workspace first to download the Windows, macOS, Android, or iOS POS apps.'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {!isLoggedIn && (
              <Link
                href="/login?next=%2F%23download-app"
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-[#0066FF] dark:text-slate-300"
              >
                Sign in / Create Account <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <Link href="/web-offline" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0066FF] hover:text-blue-700 dark:text-blue-400">
              Preview Web Offline POS <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
