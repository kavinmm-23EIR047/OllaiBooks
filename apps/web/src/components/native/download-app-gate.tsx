'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Download, HardDrive, Laptop, ShieldCheck, Smartphone, Sparkles, WifiOff } from 'lucide-react';
import { SUPPORT } from '@/lib/native-app';
import { APP_VERSION, formatAppVersionLabel } from '@/lib/app-version';
import {
  downloadPlatformInstaller,
  fetchFreshNativeDownloads,
  hasActiveDownloadAuth,
  type NativePlatform,
} from '@/lib/native-download-client';

type Downloads = { windows?: { name: string; url: string }; mac?: { name: string; url: string }; android?: { name: string; url: string }; ios?: { name: string; url: string } };

/**
 * Shown in a normal web browser wherever offline features are requested.
 * The browser stays online-only; offline billing lives in the installed app.
 */
export function DownloadAppGate({ reason = 'offline-billing' }: { reason?: 'offline-billing' | 'offline-login' }) {
  const router = useRouter();
  const [downloads, setDownloads] = React.useState<Downloads | null>(null);
  const [releaseVersion, setReleaseVersion] = React.useState<string>(APP_VERSION);
  const [unavailable, setUnavailable] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState('');
  const [downloading, setDownloading] = React.useState<NativePlatform | null>(null);

  React.useEffect(() => {
    fetchFreshNativeDownloads()
      .then((d) => {
        setDownloads(d.downloads || {});
        if (typeof d?.release?.version === 'string' && d.release.version.trim()) {
          setReleaseVersion(d.release.version.trim());
        }
        setUnavailable(Boolean(d.unavailable));
      })
      .catch(() => setUnavailable(true));
  }, []);

  const handleDownload = async (platform: NativePlatform) => {
    if (reason !== 'offline-login' && !hasActiveDownloadAuth()) {
      router.push('/login?next=%2Foffline-pos');
      return;
    }
    setDownloading(platform);
    setStatusMessage('');
    try {
      const res = await downloadPlatformInstaller(platform);
      if (!res.ok) setStatusMessage(res.message || 'Installer is currently unavailable.');
    } finally {
      setDownloading(null);
    }
  };

  const card = (platform: NativePlatform, icon: React.ReactNode, title: string, sub: string, asset?: { name: string; url: string }) => (
    <button
      type="button"
      onClick={() => void handleDownload(platform)}
      disabled={!asset || downloading === platform}
      aria-disabled={!asset}
      className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-all ${asset ? 'border-silver-200 bg-white hover:-translate-y-0.5 hover:border-blue-400 hover:shadow-lg cursor-pointer' : 'cursor-not-allowed border-dashed border-silver-300 bg-silver-50 opacity-70'}`}
    >
      <span className="grid h-11 w-11 flex-shrink-0 place-items-center rounded-lg bg-gradient-to-br from-blue-600 to-navy-800 text-white">{icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[14px] text-slate-900">{title}</b>
        <span className="block truncate text-[12px] text-silver-600">{downloading === platform ? 'Preparing download…' : asset ? asset.name : sub}</span>
      </span>
      {asset && <Download className="h-5 w-5 text-blue-600" />}
    </button>
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-silver-50 via-white to-blue-50 px-4 py-10">
      <section className="w-full max-w-2xl rounded-2xl border border-silver-200 bg-white p-6 shadow-xl sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link href="/login" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-silver-600 hover:text-blue-700"><ArrowLeft className="h-3.5 w-3.5" /> Back to sign in</Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
              <Sparkles className="h-3 w-3" /> Latest {formatAppVersionLabel(releaseVersion)}
            </span>
            {reason === 'offline-billing' && (
              <Link href="/web-offline" className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[12px] font-bold text-blue-700 hover:bg-blue-100">
                Preview Web Offline POS →
              </Link>
            )}
          </div>
        </div>
        <div className="flex items-start gap-4">
          <span className="grid h-14 w-14 flex-shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200"><WifiOff className="h-7 w-7" /></span>
          <div>
            <h1 className="text-[22px] font-extrabold leading-tight text-slate-900">
              {reason === 'offline-login' ? 'You’re offline — use the OlaiBooks app' : 'Offline billing lives in the OlaiBooks app'}
            </h1>
            <p className="mt-1 text-[14px] leading-relaxed text-silver-700">
              The website works <b>online only</b>, after you sign in. To bill without internet, install the app once.
              It keeps your bills encrypted on your laptop or phone, saves every invoice as a PDF file, and syncs to your cloud workspace when you’re back online.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {card('windows', <Laptop className="h-5 w-5" />, 'Windows', 'Coming soon', downloads?.windows)}
          {card('android', <Smartphone className="h-5 w-5" />, 'Android', 'Coming soon', downloads?.android)}
          {card('mac', <Laptop className="h-5 w-5" />, 'macOS', 'Coming soon', downloads?.mac)}
          {card('ios', <Smartphone className="h-5 w-5" />, 'iOS', 'Coming soon', downloads?.ios)}
        </div>
        {statusMessage && <p className="mt-3 text-[12px] font-medium text-amber-700">{statusMessage}</p>}
        {unavailable && <p className="mt-3 text-[12px] text-silver-600">Couldn’t load download links right now. Check your internet, or ask our team for the installer.</p>}

        <ul className="mt-6 grid gap-2 rounded-xl bg-silver-50 p-4 text-[13px] text-slate-700 sm:grid-cols-3">
          <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-600" /> Sign in online once, then bill offline for up to 7 days</li>
          <li className="flex items-start gap-2"><HardDrive className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-600" /> Invoices saved in Documents › OlaiBooks</li>
          <li className="flex items-start gap-2"><Download className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-600" /> Small installer, automatic update alerts</li>
        </ul>

        <p className="mt-5 text-center text-[12px] text-silver-600">
          Need help installing? Call <a href={SUPPORT.phoneHref} className="font-semibold text-blue-700">{SUPPORT.phone}</a> or <a href={SUPPORT.whatsapp} target="_blank" rel="noreferrer" className="font-semibold text-blue-700">WhatsApp us</a> · {SUPPORT.hours}
        </p>
      </section>
    </main>
  );
}
