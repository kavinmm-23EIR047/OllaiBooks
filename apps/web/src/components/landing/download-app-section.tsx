'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Apple, MonitorDown, Smartphone, Laptop, ArrowRight, ShieldCheck, Download } from 'lucide-react';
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
      name: 'Android',
      badge: 'Phone & tablet · .apk',
      detail: 'For phones and tablets. Offline billing, GST bills and backups to your phone.',
      icon: Smartphone,
      asset: downloads.android,
      fallbackUrl: process.env.NEXT_PUBLIC_ANDROID_APK_URL,
      downloadLabel: isLoggedIn ? 'Download APK' : 'Sign in to download',
    },
    {
      key: 'windows' as const,
      name: 'Windows',
      badge: 'Counter desktop · .exe',
      detail: 'For the main counter PC. Thermal printing and PDF bills saved to Documents.',
      icon: MonitorDown,
      asset: downloads.windows,
      fallbackUrl: process.env.NEXT_PUBLIC_WINDOWS_EXE_URL,
      downloadLabel: isLoggedIn ? 'Download .EXE' : 'Sign in to download',
    },
    {
      key: 'mac' as const,
      name: 'macOS',
      badge: 'Apple Silicon · .dmg',
      detail: 'For Mac desktops and laptops, with the encrypted vault and cloud sync.',
      icon: Laptop,
      asset: downloads.mac,
      fallbackUrl: process.env.NEXT_PUBLIC_MAC_DMG_URL,
      downloadLabel: isLoggedIn ? 'Download .DMG' : 'Sign in to download',
    },
    {
      key: 'ios' as const,
      name: 'iPhone & iPad',
      badge: 'iOS app or web app',
      detail: 'Install the iOS build, or open in Safari and tap Share → Add to Home Screen.',
      icon: Apple,
      asset: downloads.ios,
      fallbackUrl: process.env.NEXT_PUBLIC_IOS_APPSTORE_URL || process.env.NEXT_PUBLIC_IOS_TESTFLIGHT_URL || process.env.NEXT_PUBLIC_IOS_APP_URL,
      downloadLabel: isLoggedIn ? (downloads.ios ? 'Download .IPA' : 'Get iOS App') : 'Sign in to download',
    },
  ];

  return (
    <section id="download-app" className="lp-defer scroll-mt-20 bg-white py-14 sm:py-24">
      <div className="lp-container">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <span className="lp-eyebrow" data-reveal>
              <Download className="h-3.5 w-3.5" /> DOWNLOAD · {liveVersionLabel}
            </span>
            <h2 className="lp-h2 mt-4" data-reveal style={{ ['--d' as string]: '60ms' }}>
              Install OlaiBooks on <span className="lp-fuse">every counter.</span>
            </h2>
          </div>
          <p className="lp-lead lg:col-span-5" data-reveal style={{ ['--d' as string]: '120ms' }}>
            Sign in once to download. After that, each app keeps billing offline and syncs when the internet is back.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {platforms.map(({ key, name, badge, detail, icon: Icon, asset, fallbackUrl, downloadLabel }, index) => (
            <article key={key} className="lp-card lp-lift flex flex-col p-6" data-reveal style={{ ['--d' as string]: `${index * 80}ms` }}>
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef4ff] text-[color:var(--lp-blue)]">
                <Icon className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-[18px] font-extrabold text-[color:var(--lp-ink)]">{name}</h3>
              <p className="text-[13px] font-semibold text-slate-500">{badge}</p>
              <p className="mt-3 flex-1 text-[14px] leading-6 text-slate-600">{detail}</p>
              <p className="mt-4 truncate rounded-lg bg-[color:var(--lp-soft)] px-3 py-2 font-mono text-[11px] text-slate-500" title={asset?.name || name}>
                {asset?.name || (key === 'android' ? 'OlaiBooks.apk' : key === 'windows' ? `OlaiBooks-Setup-${liveVersionLabel}.exe` : key === 'mac' ? 'OlaiBooks-arm64.dmg' : 'OlaiBooks-iOS.ipa')}
              </p>
              <button
                type="button"
                disabled={downloadingPlatform === key}
                onClick={() => void handlePlatformDownload(key, fallbackUrl)}
                className="lp-btn lp-btn-primary mt-4 w-full !text-[14px] disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {downloadingPlatform === key ? 'Preparing download…' : downloadLabel}
              </button>
            </article>
          ))}
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl border border-[color:var(--lp-line)] bg-[color:var(--lp-soft)] px-6 py-4 text-center sm:flex-row sm:text-left">
          <p aria-live="polite" className="flex items-center gap-2 text-[14px] text-slate-600">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            {installStatus ||
              (isLoggedIn
                ? 'You’re signed in. Download any installer above, or try the web version.'
                : 'Sign in or create a free workspace to download the apps.')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {installPrompt && isLoggedIn && (
              <button type="button" onClick={install} className="inline-flex items-center gap-1.5 text-[14px] font-bold text-emerald-700 hover:text-emerald-800">
                <Download className="h-4 w-4" /> Install web app
              </button>
            )}
            {!isLoggedIn && (
              <Link href="/login?next=%2F%23download-app" className="inline-flex items-center gap-1 text-[14px] font-bold text-[color:var(--lp-ink)] hover:text-[color:var(--lp-blue)]">
                Sign in / create account <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            <Link href="/web-offline" className="inline-flex items-center gap-1 text-[14px] font-bold text-[color:var(--lp-blue)] hover:text-[color:var(--lp-blue-deep)]">
              Open the web POS <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
