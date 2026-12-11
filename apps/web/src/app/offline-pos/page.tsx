'use client';

import * as React from 'react';
import { isNativeApp } from '@/lib/native-app';
import { DownloadAppGate } from '@/components/native/download-app-gate';
import { OfflinePosApp } from './offline-pos-app';

/** Browser = online only by default; native desktop / mobile app runs here, and web testing lives at /web-offline. */
export default function OfflinePosPage() {
  const [native, setNative] = React.useState<boolean | null>(null);
  React.useEffect(() => { setNative(isNativeApp()); }, []);
  if (native === null) return null;
  if (!native) return <DownloadAppGate reason="offline-billing" />;
  return <OfflinePosApp />;
}
