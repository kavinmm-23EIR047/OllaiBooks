'use client';

import { useEffect } from 'react';
import { AppUpdateBanner } from '@/components/native/app-update-banner';
import { getDesktopBridge } from '@/lib/native-app';

const SW_UPDATE_INTERVAL_MS = 10 * 60 * 1000;
const SW_CHECK_THROTTLE_MS = 5 * 60 * 1000;

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    if (process.env.NODE_ENV !== 'production') {
      // In local development, unregister any stale service workers and purge Cache Storage
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const reg of registrations) reg.unregister();
      }).catch(() => undefined);

      if ('caches' in window) {
        caches.keys().then((keys) => {
          for (const key of keys) caches.delete(key);
        }).catch(() => undefined);
      }
      return;
    }

    let cancelled = false;
    let lastCheckedAt = 0;
    let activeRegistration: ServiceWorkerRegistration | null = null;
    let currentController = navigator.serviceWorker.controller;
    const localBuildId = process.env.NEXT_PUBLIC_APP_BUILD_ID || '';

    const notifyReady = () => {
      if (!cancelled) window.dispatchEvent(new CustomEvent('ob:sw-update-ready'));
    };
    let mismatchNotifiedFor = '';

    const checkWebBuildMismatch = async () => {
      if (getDesktopBridge()) return;
      try {
        const res = await fetch('/api/app-version', { cache: 'no-store' });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { buildId?: string };
        const remoteBuildId = typeof data?.buildId === 'string' ? data.buildId : '';
        if (
          remoteBuildId
          && localBuildId
          && remoteBuildId !== 'dev'
          && localBuildId !== 'dev'
          && remoteBuildId !== localBuildId
          && mismatchNotifiedFor !== remoteBuildId
        ) {
          mismatchNotifiedFor = remoteBuildId;
          const worker = navigator.serviceWorker.controller || activeRegistration?.active;
          worker?.postMessage({ type: 'REFRESH_OFFLINE_PAGES' });
          notifyReady();
        }
      } catch {
        /* ignore offline/transient fetch errors */
      }
    };

    const checkForUpdate = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      const now = Date.now();
      if (now - lastCheckedAt < SW_CHECK_THROTTLE_MS) return;
      lastCheckedAt = now;
      if (activeRegistration) {
        void activeRegistration.update().catch(() => undefined);
      }
      void checkWebBuildMismatch();
    };

    const onControllerChange = () => {
      const hadActive = Boolean(currentController);
      currentController = navigator.serviceWorker.controller;
      if (hadActive) notifyReady();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkForUpdate();
    };
    const onManualCheck = () => {
      lastCheckedAt = 0;
      checkForUpdate();
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((registration) => {
      if (cancelled) return;
      activeRegistration = registration;
      if (registration.waiting && currentController) notifyReady();

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (!installing) return;
        installing.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller) {
            notifyReady();
          }
        });
      });

      checkForUpdate();
      return navigator.serviceWorker.ready.then((readyRegistration) => {
        const worker = readyRegistration.active || registration.active;
        if (!worker) return;
        const staticUrls = performance.getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((value) => {
            try {
              const url = new URL(value);
              return url.origin === window.location.origin && url.pathname.startsWith('/_next/static/');
            } catch {
              return false;
            }
          });
        worker.postMessage({ type: 'CACHE_NEXT_STATIC', urls: staticUrls });
      });
    }).catch((error) => console.warn('Could not register the OlaiBooks offline worker.', error));

    window.addEventListener('focus', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('ob:manual-update-check', onManualCheck);
    const intervalId = window.setInterval(checkForUpdate, SW_UPDATE_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      window.removeEventListener('focus', checkForUpdate);
      window.removeEventListener('online', checkForUpdate);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('ob:manual-update-check', onManualCheck);
    };
  }, []);

  return <AppUpdateBanner />;
}
