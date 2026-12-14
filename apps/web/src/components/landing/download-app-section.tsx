'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Apple, MonitorDown, Smartphone, Laptop, ArrowRight, ShieldCheck, Download, CheckCircle2, WifiOff, Sparkles } from 'lucide-react';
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
    <section id="download-app" className="border-y border-slate-200 bg-gradient-to-b from-slate-50 via-white to-blue-50/40 py-16 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Showcase: Copy + Download Highlights on Left, Animated Multi-Device Illustration on Right */}
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
                <WifiOff className="h-3.5 w-3.5" /> Offline-First POS App
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Sparkles className="h-3 w-3" /> {liveVersionLabel} Live · Auto-Updates
              </span>
            </div>

            <h2 className="mt-4 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl lg:text-[40px] lg:leading-[1.12]">
              Download the <span className="text-blue-600 dark:text-blue-400">OlaiBooks Offline POS</span> App
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-base">
              Run fast counter billing, hold tables/KOTs, print thermal &amp; GST invoices, and manage both <b>Website Orders</b> and <b>Shop Orders</b> on Windows, macOS, Android, and iPhone — even with zero internet.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:grid-cols-2">
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" /> Works 100% offline with AES-256 vault</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" /> Thermal 58/80mm + A4 GST invoices</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" /> Hold bills, KOT &amp; cash change calculator</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" /> Syncs Website &amp; Shop orders online</span>
            </div>

            {/* Primary Download Action Strip */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={downloadingPlatform === 'android'}
                onClick={() => void handlePlatformDownload('android', process.env.NEXT_PUBLIC_ANDROID_APK_URL)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/25 hover:bg-blue-700 active:scale-95 disabled:opacity-60 transition-all cursor-pointer"
              >
                <Smartphone className="h-4 w-4" />
                <span>{downloadingPlatform === 'android' ? 'Preparing APK…' : isLoggedIn ? 'Download Android APK' : 'Sign in to Download APK'}</span>
              </button>
              <button
                type="button"
                disabled={downloadingPlatform === 'windows'}
                onClick={() => void handlePlatformDownload('windows', process.env.NEXT_PUBLIC_WINDOWS_EXE_URL)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-900 shadow-sm hover:bg-slate-50 active:scale-95 disabled:opacity-60 transition-all cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <MonitorDown className="h-4 w-4 text-blue-600" />
                <span>{downloadingPlatform === 'windows' ? 'Preparing .EXE…' : isLoggedIn ? 'Download Windows .EXE' : 'Sign in for Windows .EXE'}</span>
              </button>
              {installPrompt && isLoggedIn && (
                <button
                  type="button"
                  onClick={install}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition-all"
                >
                  <Download className="h-4 w-4" />
                  <span>Install Web App</span>
                </button>
              )}
            </div>

            <p aria-live="polite" className="mt-3 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-600 flex-shrink-0" />
              <span>
                {installStatus || 'Dedicated Offline POS & Billing App (separate from the mobile AI Voice Agent app).'}
              </span>
            </p>
          </div>

          <div className="lg:col-span-6">
            <OfflinePosAppAnimatedShowcase className="mx-auto max-w-xl" />
          </div>
        </div>

        {/* 4 Platform Installer Cards */}
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {platforms.map(({ key, name, badge, detail, icon: Icon, asset, fallbackUrl, downloadLabel }) => (
              <article
                key={key}
                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-lg dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-colors dark:bg-blue-950 dark:text-blue-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="flex flex-col items-end gap-1">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {badge}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      {liveVersionLabel}
                    </span>
                  </div>
                </div>
                <h3 className="mt-4 text-base font-extrabold text-slate-900 dark:text-white">{name}</h3>
                <p className="mt-1.5 flex-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{detail}</p>
                {asset?.name && (
                  <p className="mt-2 truncate rounded-md bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-600 dark:bg-slate-900 dark:text-slate-400" title={asset.name}>
                    {asset.name}
                  </p>
                )}
                <button
                  type="button"
                  disabled={downloadingPlatform === key}
                  onClick={() => void handlePlatformDownload(key, fallbackUrl)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{downloadingPlatform === key ? 'Preparing download…' : downloadLabel}</span>
                </button>
              </article>
          ))}
        </div>

        <div className="mt-7 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/80 px-5 py-3.5 text-center sm:flex-row sm:text-left dark:border-slate-800 dark:bg-slate-950/70">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {isLoggedIn
              ? 'Your workspace is signed in. Download any desktop or mobile installer above, or preview in browser.'
              : 'Sign in or create a free workspace first to download the Windows, macOS, Android, or iOS POS apps.'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {!isLoggedIn && (
              <Link
                href="/login?next=%2F%23download-app"
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-blue-600 dark:text-slate-300"
              >
                Sign in / Create Account <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <Link href="/web-offline" className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400">
              Preview Web Offline POS <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
