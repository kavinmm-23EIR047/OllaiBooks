'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { RefreshCw } from 'lucide-react';
import { ask } from '@/components/ui/ask';
import { t, useLanguage } from '@/app/offline-pos/language';
import { DesktopUpdateState, getDesktopBridge, isAndroidApp, updateRestart } from '@/lib/native-app';
import './app-update-banner.css';

/** The billing app gives the strip a place above its top bar. */
export const UPDATE_SLOT_ID = 'ob-update-slot';
export const UPDATE_SLOT_EVENT = 'ob:update-slot';
export function AppUpdateSlot() {
  React.useEffect(() => {
    const tell = () => window.dispatchEvent(new CustomEvent(UPDATE_SLOT_EVENT));
    tell();
    return () => { window.setTimeout(tell, 0); };
  }, []);
  return <div id={UPDATE_SLOT_ID} />;
}

type BannerState =
  | { kind: 'desktop-downloading'; version?: string; percent?: number }
  | { kind: 'desktop-ready'; version?: string }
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
    return { kind: 'desktop-ready', version: state.nextVersion };
  }
  if (state.status === 'manual-download') {
    if (alreadyHandled('desktop', state.nextVersion)) return null;
    return { kind: 'desktop-manual', version: state.nextVersion };
  }
  return null;
}

/** Updates download by themselves. The app restarts only when the person presses the button. */
export function AppUpdateBanner() {
  const [banner, setBanner] = React.useState<BannerState | null>(null);
  const [dismissedKey, setDismissedKey] = React.useState<string | null>(null);
  const [slot, setSlot] = React.useState<HTMLElement | null>(null);
  useLanguage();
  const autoStartedApkRef = React.useRef<string | null>(null);
  const lastApkCheckRef = React.useRef<number>(0);

  React.useEffect(() => {
    const find = () => setSlot(document.getElementById(UPDATE_SLOT_ID));
    find();
    window.addEventListener(UPDATE_SLOT_EVENT, find);
    return () => window.removeEventListener(UPDATE_SLOT_EVENT, find);
  }, []);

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

  // Android: check for a new version and download it. The installer opens only when the person asks.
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
              .downloadAndInstall({ url: downloadUrl, version: targetVersion, autoLaunch: false })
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

  // The download runs quietly; the strip comes when something can be done.
  if (banner.kind === 'desktop-downloading' || banner.kind === 'apk-downloading') return null;

  const restarts = banner.kind === 'sw-ready' || banner.kind === 'desktop-ready';
  const title = restarts ? t('New update is ready.') : banner.kind === 'apk-permission' ? t('Allow OlaiBooks to install apps, then press Install.') : t('A new version of the app is ready.');
  const actionLabel = restarts ? t('Restart now') : banner.kind === 'apk-update' || banner.kind === 'desktop-manual' ? t('Download') : t('Install');

  const handleAction = async () => {
    const warnings = [
      restarts && !updateRestart.safe && t('A bill or form is still open. What is not saved will be lost.'),
      banner.kind === 'desktop-ready' && t('It can take a few minutes. Keep the computer on. The app opens again by itself.'),
    ].filter(Boolean);
    if (warnings.length && !(await ask(t('Restart now?'), { text: warnings.join('\n\n'), yes: t('Restart now'), no: t('Not now'), danger: !updateRestart.safe }))) return;
    if (banner.kind === 'desktop-ready' || banner.kind === 'desktop-manual') {
      if (banner.kind === 'desktop-manual') { markHandled('desktop', banner.version); setBanner(null); }
      const bridge = getDesktopBridge();
      if (banner.kind === 'desktop-ready') bridge?.setUpdateRestartReady?.(true);
      void bridge?.installUpdate?.();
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

  const later = () => {
    setDismissedKey(key);
    if (banner.kind === 'desktop-ready') void getDesktopBridge()?.deferUpdateRestart?.();
    if (banner.kind.startsWith('apk-') && 'version' in banner) markHandled('apk', banner.version);
    if (banner.kind === 'desktop-manual') markHandled('desktop', banner.version);
  };
  const strip = (
    <div role="status" className={`ob-update${slot ? '' : ' float'}`}>
      <RefreshCw size={16} />
      <p><b>{title}</b>{restarts && <small>{t('Restart the app to use it. Your bills are safe.')}</small>}</p>
      <button type="button" onClick={later}>{t('Later')}</button>
      <button type="button" className="go" onClick={() => { void handleAction(); }}>{actionLabel}</button>
    </div>
  );
  return slot ? createPortal(strip, slot) : strip;
}
