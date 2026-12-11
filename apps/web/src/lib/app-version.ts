'use client';

import * as React from 'react';
import { getDesktopBridge, isAndroidApp } from '@/lib/native-app';

export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0';
export const APP_BUILD_ID = process.env.NEXT_PUBLIC_APP_BUILD_ID || 'dev';

export function formatAppVersionLabel(version: string = APP_VERSION): string {
  const clean = String(version || APP_VERSION).replace(/^v/i, '').trim() || '1.0.0';
  return `v${clean}`;
}

export function useCurrentAppVersion(): string {
  const [version, setVersion] = React.useState<string>(APP_VERSION);

  React.useEffect(() => {
    let cancelled = false;
    const bridge = getDesktopBridge();
    if (bridge) {
      void bridge.getPaths?.('').then((paths) => {
        if (!cancelled && paths?.appVersion) setVersion(paths.appVersion);
      }).catch(() => undefined);
      void bridge.getUpdateStatus?.().then((status) => {
        if (!cancelled && status?.currentVersion) setVersion(status.currentVersion);
      }).catch(() => undefined);
      return () => { cancelled = true; };
    }

    if (isAndroidApp()) {
      const getInfo = window.Capacitor?.Plugins?.App?.getInfo;
      if (typeof getInfo === 'function') {
        void getInfo().then((info) => {
          if (!cancelled && info?.version) setVersion(info.version);
        }).catch(() => undefined);
      }
    }

    return () => { cancelled = true; };
  }, []);

  return version;
}
