'use client';

import { hasPosSession } from '@/lib/offline-auth';

export type NativePlatform = 'windows' | 'mac' | 'android' | 'ios';

export type NativeReleaseAsset = { name: string; url: string };

export type NativeDownloadsResponse = {
  release: { name: string; version?: string | null; androidVersionCode?: number | null; url?: string } | null;
  downloads: Partial<Record<NativePlatform, NativeReleaseAsset>>;
  unavailable?: boolean;
};

/** True when the user has signed in (online CRM token or active POS session). */
export function hasActiveDownloadAuth(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (sessionStorage.getItem('billpilot_jwt_token')) return true;
    return hasPosSession();
  } catch {
    return false;
  }
}

export async function fetchFreshNativeDownloads(): Promise<NativeDownloadsResponse> {
  const response = await fetch('/api/native-downloads?fresh=1', { cache: 'no-store' });
  if (!response.ok) throw new Error('Release lookup failed');
  return response.json();
}

function triggerFileDownload(url: string, fileName?: string) {
  const link = document.createElement('a');
  link.href = url;
  if (fileName) link.download = fileName;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadPlatformInstaller(
  platform: NativePlatform,
  options?: { fallbackUrl?: string },
): Promise<{ ok: boolean; fileName?: string; message?: string }> {
  let asset: NativeReleaseAsset | undefined;
  try {
    const fresh = await fetchFreshNativeDownloads();
    asset = fresh?.downloads?.[platform];
  } catch {
    /* fallback below */
  }

  const targetUrl = asset?.url || options?.fallbackUrl;
  if (!targetUrl) {
    return {
      ok: false,
      message: 'The installer for this platform is not available right now. Please try again in a moment.',
    };
  }

  triggerFileDownload(targetUrl, asset?.name);
  return { ok: true, fileName: asset?.name };
}
