'use client';

import * as React from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { DesktopUpdateState, getDesktopBridge, isAndroidApp } from '@/lib/native-app';

type BannerState =
  | { kind: 'desktop-downloading'; version?: string; percent?: number }
  | { kind: 'desktop-ready'; version?: string; restartAt?: number }
  | { kind: 'desktop-manual'; version?: string }
  | { kind: 'apk-downloading'; version: string; percent?: number; downloadUrl: string }
  | { kind: 'apk-ready'; version: string; downloadUrl: string }
  | { kind: 'apk-permission'; version: string; downloadUrl: string }
  | { kind: 'apk-update'; version: string; downloadUrl: string }
  | { kind: 'sw-ready' };

function compareSemver(left?: string | null, right?: string | null): number {
  const toParts = (v?: string | null) => String(v || '')
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const a = toParts(left);
  const b = toParts(right);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Once the user downloads (or closes) an update for a version, remember it on
 * this device so the same "new version" banner never shows again. It shows
 * again only when a newer version is released.
 */
const HANDLED_KEY = { apk: 'ob:update-handled:apk', desktop: 'ob:update-handled:desktop' } as const;

function handledVersion(kind: keyof typeof HANDLED_KEY): string | null {
  try { return localStorage.getItem(HANDLED_KEY[kind]); } catch { return null; }
}

function markHandled(kind: keyof typeof HANDLED_KEY, version?: string | null) {
  if (!version) return;
  try {
    const prev = localStorage.getItem(HANDLED_KEY[kind]);
    if (!prev || compareSemver(version, prev) > 0) localStorage.setItem(HANDLED_KEY[kind], version);
  } catch { /* storage blocked */ }
}

function alreadyHandled(kind: keyof typeof HANDLED_KEY, version?: string | null): boolean {
  const prev = handledVersion(kind);
  return Boolean(version && prev && compareSemver(version, prev) <= 0);
}

function mapDesktopState(state: DesktopUpdateState): BannerState | null {
  if (state.status === 'downloading') {
    return { kind: 'desktop-downloading', version: state.nextVersion, percent: state.percent };
  }
  if (state.status === 'downloaded') {
    return { kind: 'desktop-ready', version: state.nextVersion, restartAt: state.restartAt };
  }
  if (state.status === 'manual-download') {
    if (alreadyHandled('desktop', state.nextVersion)) return null;
    return { kind: 'desktop-manual', version: state.nextVersion };
  }
  return null;
}

function isUserTyping(): boolean {
  if (typeof document === 'undefined') return false;
  const tag = document.activeElement?.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
    || Boolean((document.activeElement as HTMLElement | null)?.isContentEditable);
}

export function AppUpdateBanner() {
  const [banner, setBanner] = React.useState<BannerState | null>(null);
  const [dismissedKey, setDismissedKey] = React.useState<string | null>(null);
  const [autoPaused, setAutoPaused] = React.useState(false);
  const [now, setNow] = React.useState(Date.now);
  const autoStartedApkRef = React.useRef<string | null>(null);
  const lastApkCheckRef = React.useRef<number>(0);
  const restartAt = banner?.kind === 'desktop-ready' ? banner.restartAt : undefined;
  React.useEffect(() => {
    if (!restartAt) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [restartAt]);

  // Desktop (Windows / macOS Electron) live update events
  React.useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;
    const apply = (state: DesktopUpdateState) => {
      const mapped = mapDesktopState(state);
      if (mapped) setBanner(mapped);
    };
    void bridge.getUpdateStatus?.().then(apply).catch(() => undefined);
    const unsub = bridge.onUpdateStatus?.(apply);
    return () => unsub?.();
  }, []);

  // Service Worker & Web build updates (applies across all web & Capacitor routes)
  React.useEffect(() => {
    const onSwReady = () => {
      setAutoPaused(false);
      setBanner((prev) => {
        if (
          prev?.kind === 'desktop-ready'
          || prev?.kind === 'desktop-downloading'
          || prev?.kind === 'apk-downloading'
          || prev?.kind === 'apk-ready'
        ) {
          return prev;
        }
        return { kind: 'sw-ready' };
      });
    };
    window.addEventListener('ob:sw-update-ready', onSwReady);
    return () => window.removeEventListener('ob:sw-update-ready', onSwReady);
  }, []);

  // Never force-reload automatically while the user is working; show the "Refresh Now" banner instead so there are zero unexpected reload loops.

  // Native Android APK release check + automatic background download & in-app installer
  React.useEffect(() => {
    if (!isAndroidApp()) return;
    const getInfo = window.Capacitor?.Plugins?.App?.getInfo;
    if (typeof getInfo !== 'function') return;

    let cancelled = false;
    let progressHandle: { remove: () => Promise<void> } | null = null;
    const apkUpdater = window.Capacitor?.Plugins?.ApkUpdater;

    if (apkUpdater?.addListener) {
      void apkUpdater.addListener('apkDownloadProgress', (data) => {
        if (cancelled) return;
        if (data.status === 'downloading') {
          setBanner({
            kind: 'apk-downloading',
            version: data.version || 'latest',
            percent: data.percent,
            downloadUrl: '',
          });
        } else if (data.status === 'downloaded') {
          setBanner((prev) => ({
            kind: 'apk-ready',
            version: data.version || (prev && 'version' in prev ? prev.version || 'latest' : 'latest'),
            downloadUrl: prev && 'downloadUrl' in prev ? prev.downloadUrl : '',
          }));
        }
      }).then((h) => { progressHandle = h; }).catch(() => undefined);
    }

    const checkApk = async (force = false, manual = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const now = Date.now();
      if (!force && now - lastApkCheckRef.current < 5 * 60 * 1000) return;
      lastApkCheckRef.current = now;

      try {
        const [appInfo, res] = await Promise.all([
          getInfo(),
          fetch('/api/native-downloads?fresh=1', { cache: 'no-store' }),
        ]);
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const remoteVersion = typeof data?.release?.version === 'string' ? data.release.version : null;
        const remoteCode = typeof data?.release?.androidVersionCode === 'number' ? data.release.androidVersionCode : null;
        const localCode = parseInt(String(appInfo?.build || '0'), 10) || 0;
        const downloadUrl = data?.downloads?.android?.url;
        if (!downloadUrl) return;

        const newerByCode = remoteCode !== null && localCode > 0 && remoteCode > localCode;
        const newerBySemver = remoteVersion !== null && Boolean(appInfo?.version) && compareSemver(remoteVersion, appInfo.version) > 0;
        if (!newerByCode && !newerBySemver) return;

        const targetVersion = remoteVersion || String(remoteCode || 'latest');
        // Already downloaded or closed for this version: don't ask again.
        // A manual "Check for updates" still shows it.
        if (!manual && alreadyHandled('apk', targetVersion)) return;
        if (apkUpdater?.hasDownloadedUpdate && apkUpdater.downloadAndInstall) {
          const cached = await apkUpdater.hasDownloadedUpdate({ version: targetVersion }).catch(() => ({ downloaded: false }));
          if (cancelled) return;
          if (cached.downloaded) {
            setBanner({ kind: 'apk-ready', version: targetVersion, downloadUrl });
            return;
          }
          if (autoStartedApkRef.current !== targetVersion) {
            autoStartedApkRef.current = targetVersion;
            setBanner({ kind: 'apk-downloading', version: targetVersion, percent: 0, downloadUrl });
            const installRes = await apkUpdater
              .downloadAndInstall({ url: downloadUrl, version: targetVersion, autoLaunch: true })
              .catch(() => null);
            if (cancelled) return;
            if (installRes?.status === 'permission-required') {
              setBanner({ kind: 'apk-permission', version: targetVersion, downloadUrl });
            } else if (installRes?.status === 'installing' || installRes?.status === 'downloaded') {
              setBanner({ kind: 'apk-ready', version: targetVersion, downloadUrl });
            } else {
              setBanner({ kind: 'apk-update', version: targetVersion, downloadUrl });
            }
          }
          return;
        }

        setBanner({ kind: 'apk-update', version: targetVersion, downloadUrl });
      } catch {
        /* ignore offline/network errors */
      }
    };

    const bootTimer = window.setTimeout(() => { void checkApk(true); }, 3500);
    const intervalTimer = window.setInterval(() => { void checkApk(true); }, 60 * 60 * 1000);
    const onOnline = () => { void checkApk(true); };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void checkApk(false);
    };
    const onManualCheck = () => {
      setDismissedKey(null);
      void checkApk(true, true);
    };

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('ob:manual-update-check', onManualCheck);
    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(intervalTimer);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('ob:manual-update-check', onManualCheck);
      void progressHandle?.remove().catch(() => undefined);
      cancelled = true;
    };
  }, []);

  if (!banner) return null;
  const key = banner.kind === 'sw-ready' ? 'sw-ready' : `${banner.kind}:${banner.version || ''}`;
  if (dismissedKey === key) return null;

  const isDownloading = banner.kind === 'desktop-downloading' || banner.kind === 'apk-downloading';
  const title =
    banner.kind === 'desktop-downloading'
      ? `Downloading update${banner.version ? ` v${banner.version}` : ''} (${banner.percent ?? 0}%)...`
      : banner.kind === 'desktop-ready'
        ? `Update${banner.version ? ` v${banner.version}` : ''} ready to install`
        : banner.kind === 'desktop-manual'
          ? `Desktop update${banner.version ? ` v${banner.version}` : ''} available`
          : banner.kind === 'apk-downloading'
            ? `Downloading Android APK v${banner.version} (${banner.percent ?? 0}%)...`
            : banner.kind === 'apk-ready'
              ? `Android APK v${banner.version} ready to install`
              : banner.kind === 'apk-permission'
                ? `Allow install access for APK v${banner.version}`
                : banner.kind === 'apk-update'
                  ? `New Android APK v${banner.version} available`
                  : 'New POS update is ready';

  const subtitle =
    banner.kind === 'desktop-ready'
      ? banner.restartAt
        ? `Restarting in ${Math.max(1, Math.ceil((banner.restartAt - now) / 1000))}s. Close this notice to postpone.`
        : 'Update downloaded. Restart when billing is idle.'
      : banner.kind === 'apk-permission'
        ? 'Enable "Install unknown apps", then tap Install Update.'
        : banner.kind === 'sw-ready'
          ? 'Click Refresh Now when convenient — your local bills stay safe.'
          : 'Your local bills and backups stay safe.';

  const actionLabel =
    banner.kind === 'desktop-ready'
      ? 'Restart & Update'
      : banner.kind === 'desktop-manual'
        ? 'Download'
        : banner.kind === 'apk-ready' || banner.kind === 'apk-permission'
          ? 'Install Update'
          : banner.kind === 'apk-update'
            ? 'Update APK'
            : 'Refresh Now';

  const handleAction = async () => {
    if (banner.kind === 'desktop-ready' || banner.kind === 'desktop-manual') {
      if (banner.kind === 'desktop-manual') { markHandled('desktop', banner.version); setBanner(null); }
      void getDesktopBridge()?.installUpdate?.();
    } else if (banner.kind === 'apk-ready' || banner.kind === 'apk-permission') {
      const apkUpdater = window.Capacitor?.Plugins?.ApkUpdater;
      if (apkUpdater?.installCachedUpdate) {
        const res = await apkUpdater.installCachedUpdate({ version: banner.version }).catch(() => null);
        if (res?.status === 'permission-required') {
          setBanner({ kind: 'apk-permission', version: banner.version, downloadUrl: banner.downloadUrl });
          return;
        }
      } else if (banner.downloadUrl) {
        window.open(banner.downloadUrl, '_blank', 'noopener,noreferrer');
      }
    } else if (banner.kind === 'apk-update') {
      const apkUpdater = window.Capacitor?.Plugins?.ApkUpdater;
      if (apkUpdater?.downloadAndInstall && banner.downloadUrl) {
        setBanner({ kind: 'apk-downloading', version: banner.version, percent: 0, downloadUrl: banner.downloadUrl });
        const res = await apkUpdater.downloadAndInstall({
          url: banner.downloadUrl,
          version: banner.version,
          autoLaunch: true,
        }).catch(() => null);
        if (res?.status === 'permission-required') {
          setBanner({ kind: 'apk-permission', version: banner.version, downloadUrl: banner.downloadUrl });
        } else if (res?.status === 'installing' || res?.status === 'downloaded') {
          setBanner({ kind: 'apk-ready', version: banner.version, downloadUrl: banner.downloadUrl });
        }
      } else {
        // Download opens in the browser; don't ask again for this version.
        markHandled('apk', banner.version);
        setBanner(null);
        window.open(banner.downloadUrl, '_blank', 'noopener,noreferrer');
      }
    } else if (banner.kind === 'sw-ready') {
      window.location.reload();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[9998] flex max-w-sm items-center gap-3 rounded-xl border border-blue-200 bg-white/95 px-3.5 py-2.5 text-slate-900 shadow-lg backdrop-blur"
    >
      <span className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-lg bg-blue-600 text-white">
        {isDownloading
          ? <RefreshCw className="h-4 w-4 animate-spin" />
          : <Download className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-slate-900">{title}</p>
        <p className="text-[11px] text-slate-500">{subtitle}</p>
      </div>
      {!isDownloading && (
        <button
          type="button"
          onClick={() => { void handleAction(); }}
          className="flex-shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-700"
        >
          {actionLabel}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          setAutoPaused(true);
          setDismissedKey(key);
          if (banner.kind === 'desktop-ready') void getDesktopBridge()?.deferUpdateRestart?.();
          if (banner.kind.startsWith('apk-') && 'version' in banner) markHandled('apk', banner.version);
          if (banner.kind === 'desktop-manual') markHandled('desktop', banner.version);
        }}
        aria-label="Dismiss update notification"
        className="flex-shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
