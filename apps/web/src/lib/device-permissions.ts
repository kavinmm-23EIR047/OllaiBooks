/**
 * One place to read and request the device permissions OllaiBooks uses:
 *  - storage: the browser/app keeps the encrypted vault even when space is low
 *  - files:   backups and invoices can be written to Documents (apps) or Downloads (browser)
 *  - camera:  photographing supplier bills in Purchases
 * Nothing else (location, microphone, contacts, notifications) is requested.
 */
import { getDesktopBridge, isAndroidApp } from '@/lib/native-app';
import { requestPersistentStorage } from '@/lib/offline-pos-storage';

export type PermissionKey = 'storage' | 'files' | 'camera';
export type PermissionState = 'checking' | 'granted' | 'prompt' | 'denied' | 'unsupported';
export type PermissionMap = Record<PermissionKey, PermissionState>;

export type DevicePlatform = 'android' | 'ios' | 'windows' | 'mac' | 'desktop' | 'browser';

export function devicePlatform(): DevicePlatform {
  if (typeof window === 'undefined') return 'browser';
  const desktop = getDesktopBridge();
  if (desktop) return desktop.platform === 'darwin' ? 'mac' : desktop.platform === 'win32' ? 'windows' : 'desktop';
  if (isAndroidApp()) return window.Capacitor?.getPlatform?.() === 'ios' ? 'ios' : 'android';
  return 'browser';
}

export const PERMISSION_INFO: Record<PermissionKey, { title: string; why: string }> = {
  storage: {
    title: 'Device storage',
    why: 'Keeps bills, stock and customers safely on this device, even offline or when space is low.',
  },
  files: {
    title: 'Backup files',
    why: 'Saves backup ZIPs, invoices and reports to a folder you can open.',
  },
  camera: {
    title: 'Camera',
    why: 'Only used when you photograph a supplier bill in Purchases.',
  },
};

/** Where to switch a blocked permission back on, for this device. */
export function howToAllow(key: PermissionKey, platform = devicePlatform()): string {
  const item = key === 'camera' ? 'Camera' : key === 'files' ? 'Files and media / Storage' : 'Storage';
  switch (platform) {
    case 'android':
      return `Phone Settings → Apps → OllaiBooks → Permissions → ${item} → Allow.`;
    case 'ios':
      return key === 'camera' ? 'iPhone Settings → OllaiBooks → turn on Camera.' : 'iPhone Settings → OllaiBooks → allow Photos and Files.';
    case 'mac':
      return key === 'camera'
        ? 'System Settings → Privacy & Security → Camera → turn on OllaiBooks, then reopen the app.'
        : 'System Settings → Privacy & Security → Files and Folders → allow OllaiBooks to use Documents.';
    case 'windows':
      return key === 'camera'
        ? 'Windows Settings → Privacy & security → Camera → turn on “Let desktop apps access your camera”.'
        : 'Make sure the Documents folder is not blocked by antivirus “Controlled folder access”.';
    default:
      return `Click the lock icon left of the web address → Site settings → ${key === 'camera' ? 'Camera' : 'Storage'} → Allow, then reload.`;
  }
}

async function queryBrowserPermission(name: string): Promise<PermissionState | null> {
  try {
    if (!navigator.permissions?.query) return null;
    const res = await navigator.permissions.query({ name } as PermissionDescriptor);
    return res.state === 'granted' ? 'granted' : res.state === 'denied' ? 'denied' : 'prompt';
  } catch {
    return null; // e.g. Firefox does not know "camera"
  }
}

export async function checkStorage(): Promise<PermissionState> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persisted) return 'unsupported';
  // Installed apps (desktop / Android / iOS) keep their storage; browsers may evict it.
  if (devicePlatform() !== 'browser') return 'granted';
  try { return (await navigator.storage.persisted()) ? 'granted' : 'prompt'; } catch { return 'prompt'; }
}

export async function checkFiles(): Promise<PermissionState> {
  const platform = devicePlatform();
  if (platform === 'browser') return 'unsupported'; // backups go to the Downloads folder
  if (platform === 'mac' || platform === 'windows' || platform === 'desktop' || platform === 'ios') return 'granted';
  const fs = window.Capacitor?.Plugins?.Filesystem;
  if (!fs?.checkPermissions) return 'granted';
  try {
    const res = await fs.checkPermissions();
    const state = res?.publicStorage;
    return state === 'granted' ? 'granted' : state === 'denied' ? 'denied' : 'prompt';
  } catch {
    return 'granted';
  }
}

export async function checkCamera(): Promise<PermissionState> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'unsupported';
  return (await queryBrowserPermission('camera')) ?? 'prompt';
}

export async function checkAllPermissions(): Promise<PermissionMap> {
  const [storage, files, camera] = await Promise.all([checkStorage(), checkFiles(), checkCamera()]);
  return { storage, files, camera };
}

export async function requestPermission(key: PermissionKey): Promise<PermissionState> {
  if (key === 'storage') {
    const res = await requestPersistentStorage();
    if (devicePlatform() !== 'browser') return 'granted';
    return res === 'persistent' ? 'granted' : res === 'unsupported' ? 'unsupported' : 'prompt';
  }
  if (key === 'files') {
    const fs = window.Capacitor?.Plugins?.Filesystem;
    if (!fs?.requestPermissions) return checkFiles();
    try {
      const res = await fs.requestPermissions();
      return res?.publicStorage === 'denied' ? 'denied' : 'granted';
    } catch {
      return 'denied';
    }
  }
  // camera: ask once, then release the camera straight away.
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    stream.getTracks().forEach((t) => t.stop());
    return 'granted';
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'unsupported';
    return 'denied';
  }
}
