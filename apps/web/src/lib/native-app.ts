/**
 * Detects whether OlaiBooks is running inside the installed app
 * (Windows/macOS desktop via Electron, or Android via Capacitor).
 *
 * Product rule: the browser is ONLINE-only (after login). Offline billing is
 * available only in the installed app, where data lives on the device and
 * invoices are saved as files on the laptop.
 */

export interface DesktopPaths {
  root: string;
  invoices: string;
  backups: string;
  /** Readable CSV copies (Data folder); absent on older desktop builds. */
  data?: string;
  appData: string;
  appVersion: string;
}

export interface CloudDbCompressionStats {
  rawBytes: number;
  compressedBytes: number;
  savedPercent: number;
}

export interface CloudDbStatus {
  configured: boolean;
  /** Web: the account could not be checked yet, so ask again shortly. */
  retry?: boolean;
  host?: string;
  database?: string;
  connectedAt?: string;
  lastSyncAt?: string | null;
  lastError?: string | null;
  compressed?: boolean;
  lastStats?: CloudDbCompressionStats | null;
}

export interface CloudDbData {
  settings: Record<string, any> | null;
  sales: any[];
  products: any[];
  purchases: any[];
  stock: any[];
  website_orders?: any[];
  /** Newest cloud change time among the bills returned; pass it back as salesSince. */
  salesCursor?: string | null;
}

export interface CloudDbPayload {
  workspaceId: string;
  settings: Record<string, unknown>;
  sales: unknown[];
  products: unknown[];
  purchases: unknown[];
  stock: unknown[];
  website_orders?: unknown[];
  deletedProductIds: string[];
  deletedWebsiteOrderIds?: string[];
  /** Imported shop bills the user removed: deleted from the cloud copy, then forgotten. */
  deletedSaleIds?: string[];
  /** `sales` holds only the bills changed since the last upload, not every bill. */
  salesChangedOnly?: boolean;
}

export interface DesktopUpdateState {
  status: 'idle' | 'checking' | 'downloading' | 'downloaded' | 'up-to-date' | 'manual-download' | 'error';
  currentVersion: string;
  nextVersion?: string;
  percent?: number;
  downloadUrl?: string;
  message?: string;
  restartAt?: number;
}

export interface DesktopBridge {
  isElectron: true;
  platform: string;
  getPaths: (business?: string) => Promise<DesktopPaths>;
  saveInvoiceFile: (input: { html: string; fileName: string; business?: string; date?: string }) => Promise<{ ok: boolean; path?: string; error?: string }>;
  saveBackupFile: (input: { archiveBase64: string; fileName: string; business?: string }) => Promise<{ ok: boolean; path?: string; error?: string }>;
  openFolder: (target: 'invoices' | 'backups' | 'data' | 'root', business?: string) => Promise<{ ok: boolean }>;
  saveDataFiles?: (input: { business?: string; files: Record<string, string> }) => Promise<{ ok: boolean; path?: string; written?: string[]; locked?: string[]; error?: string }>;
  /** Optional cloud copy in the shop's own Postgres (desktop only). */
  cloudDb?: {
    status: () => Promise<CloudDbStatus & { ok: boolean; error?: string }>;
    connect: (connectionString: string) => Promise<CloudDbStatus & { ok: boolean; error?: string }>;
    disconnect: () => Promise<{ ok: boolean; configured: false; error?: string }>;
    /** needFullSales: the desktop has no record of earlier uploads; send every bill. */
    push: (payload: CloudDbPayload) => Promise<{ ok: boolean; sent?: number; lastSyncAt?: string | null; lastStats?: CloudDbCompressionStats | null; error?: string; needFullSales?: boolean }>;
    /** salesSince: only bills changed in the cloud after this time (other tables come whole). */
    pull: (workspaceId: string, options?: { salesSince?: string }) => Promise<{ ok: boolean; data?: CloudDbData; error?: string }>;
  };
  /** Encrypted OS credential storage for desktop "Save password" option. */
  savedCredentials?: {
    get: () => Promise<{ ok: boolean; accounts: Array<{ email: string; password: string; updatedAt: number }>; error?: string }>;
    save: (input: { email: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
    clear: (email?: string) => Promise<{ ok: boolean; error?: string }>;
  };
  listBackups?: (business?: string) => Promise<Array<{ name: string; size: number; modifiedAt: string }>>;
  getUpdateStatus?: () => Promise<DesktopUpdateState>;
  checkForUpdates?: () => Promise<DesktopUpdateState>;
  installUpdate?: () => Promise<{ ok: boolean }>;
  setUpdateRestartReady?: (ready: boolean) => void;
  deferUpdateRestart?: () => Promise<{ ok: boolean }>;
  onUpdateStatus?: (callback: (state: DesktopUpdateState) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: DesktopBridge;
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
      Plugins?: {
        App?: {
          getInfo?: () => Promise<{ name?: string; id?: string; version?: string; build?: string }>;
        };
        Filesystem?: {
          writeFile: (opts: { path: string; data: string; directory: string; encoding?: string; recursive?: boolean }) => Promise<{ uri?: string }>;
          readFile?: (opts: { path: string; directory: string; encoding?: string }) => Promise<{ data?: string }>;
          readdir?: (opts: { path: string; directory: string }) => Promise<{ files?: Array<string | { name: string; size?: number; mtime?: number; uri?: string }> }>;
          getUri?: (opts: { path: string; directory: string }) => Promise<{ uri?: string }>;
          checkPermissions?: () => Promise<{ publicStorage?: string }>;
          requestPermissions?: () => Promise<{ publicStorage?: string }>;
        };
        Share?: {
          share: (opts: { title?: string; text?: string; url?: string; files?: string[]; dialogTitle?: string }) => Promise<unknown>;
        };
        ApkUpdater?: {
          canRequestPackageInstalls?: () => Promise<{ allowed: boolean }>;
          hasDownloadedUpdate?: (opts: { version: string }) => Promise<{ downloaded: boolean; version: string }>;
          downloadAndInstall?: (opts: { url: string; version: string; autoLaunch?: boolean }) => Promise<{ status: string; version?: string }>;
          installCachedUpdate?: (opts: { version: string }) => Promise<{ status: string; version?: string }>;
          addListener?: (
            eventName: 'apkDownloadProgress',
            callback: (data: { status: string; version: string; percent: number; downloadedBytes?: number; totalBytes?: number }) => void,
          ) => Promise<{ remove: () => Promise<void> }>;
        };
      };
    };
  }
}

/** Same folder-name cleaning the desktop and Android apps use on disk. */
export function safeSegment(value: string | undefined, fallback: string) {
  const cleaned = String(value || '').replace(/[^a-zA-Z0-9 _.()-]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 60);
  return cleaned || fallback;
}

export async function saveMobileDocumentFile(input: {
  business?: string;
  folder: 'Invoices' | 'Backups';
  subPath?: string;
  fileName: string;
  data: string;
}): Promise<{ ok: boolean; path?: string; uri?: string; directory?: 'DOCUMENTS' | 'DATA'; error?: string }> {
  if (typeof window === 'undefined' || !isAndroidApp()) return { ok: false, error: 'Not a mobile app' };
  const fs = window.Capacitor?.Plugins?.Filesystem;
  if (!fs || typeof fs.writeFile !== 'function') {
    return { ok: false, error: 'Capacitor Filesystem plugin not available in this build.' };
  }
  const relPath = ['OlaiBooks', safeSegment(input.business, 'My Business'), input.folder, input.subPath, safeSegment(input.fileName, 'file')]
    .filter(Boolean)
    .join('/');

  const tryWrite = async (directory: 'DOCUMENTS' | 'DATA') => {
    const res = await fs.writeFile({
      path: relPath,
      data: input.data,
      directory,
      encoding: 'utf8',
      recursive: true,
    });
    return {
      ok: true as const,
      directory,
      uri: res?.uri,
      path: directory === 'DOCUMENTS' ? `Documents/${relPath}` : `App Storage/${relPath}`,
    };
  };

  try {
    return await tryWrite('DOCUMENTS');
  } catch (firstErr) {
    try {
      await fs.requestPermissions?.();
      return await tryWrite('DOCUMENTS');
    } catch {
      try {
        return await tryWrite('DATA');
      } catch (fallbackErr) {
        const err = fallbackErr || firstErr;
        return { ok: false, error: err instanceof Error ? err.message : 'Could not write to phone storage.' };
      }
    }
  }
}

/** The phone folder, then folders older versions saved in (OolaiBooks for a short time, ollaiBooks before that). */
const MOBILE_ROOT_FOLDERS = ['OlaiBooks', 'OolaiBooks', 'ollaiBooks'] as const;

export interface MobileSavedFile {
  name: string;
  path: string;
  directory: 'DOCUMENTS' | 'DATA';
  uri?: string;
  size?: number;
}

export async function listMobileDocumentFiles(
  business?: string,
  folder: 'Invoices' | 'Backups' = 'Backups',
): Promise<MobileSavedFile[]> {
  if (typeof window === 'undefined' || !isAndroidApp()) return [];
  const fs = window.Capacitor?.Plugins?.Filesystem;
  if (!fs || typeof fs.readdir !== 'function') return [];
  const results: MobileSavedFile[] = [];
  // Files saved before the rename stay in their old folder; they are listed after the current ones.
  for (const root of MOBILE_ROOT_FOLDERS) {
    const basePath = `${root}/${safeSegment(business, 'My Business')}/${folder}`;
    const found: MobileSavedFile[] = [];
    for (const directory of ['DOCUMENTS', 'DATA'] as const) {
      try {
        const res = await fs.readdir({ path: basePath, directory });
        for (const entry of res?.files || []) {
          const name = typeof entry === 'string' ? entry : entry.name;
          if (!name || name.startsWith('.')) continue;
          const fullRel = `${basePath}/${name}`;
          let uri = typeof entry === 'string' ? undefined : entry.uri;
          if (!uri && typeof fs.getUri === 'function') {
            try { uri = (await fs.getUri({ path: fullRel, directory }))?.uri; } catch { /* ignore */ }
          }
          found.push({
            name,
            path: directory === 'DOCUMENTS' ? `Documents/${fullRel}` : `App Storage/${fullRel}`,
            directory,
            uri,
            size: typeof entry === 'string' ? undefined : entry.size,
          });
        }
      } catch {
        /* directory may not exist yet */
      }
    }
    results.push(...found.reverse());
  }
  return results;
}

export async function shareMobileDocumentOrText(input: {
  title: string;
  text: string;
  fileName?: string;
  fileData?: string;
  business?: string;
}): Promise<{ ok: boolean; method: 'capacitor-share' | 'web-share' | 'none' }> {
  if (typeof window === 'undefined') return { ok: false, method: 'none' };
  const sharePlugin = window.Capacitor?.Plugins?.Share;
  const fs = window.Capacitor?.Plugins?.Filesystem;
  if (sharePlugin && typeof sharePlugin.share === 'function') {
    let fileUri: string | undefined;
    if (input.fileName && input.fileData && fs && typeof fs.writeFile === 'function') {
      try {
        const cachePath = `share/${safeSegment(input.fileName, 'document.html')}`;
        const written = await fs.writeFile({
          path: cachePath,
          data: input.fileData,
          directory: 'CACHE',
          encoding: 'utf8',
          recursive: true,
        });
        fileUri = written?.uri;
      } catch {
        /* share text only if cache file write fails */
      }
    }
    try {
      await sharePlugin.share({
        title: input.title,
        text: input.text,
        ...(fileUri ? { files: [fileUri] } : {}),
        dialogTitle: input.title,
      });
      return { ok: true, method: 'capacitor-share' };
    } catch {
      /* user cancelled or unavailable */
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: input.title, text: input.text });
      return { ok: true, method: 'web-share' };
    } catch {
      /* cancelled */
    }
  }
  return { ok: false, method: 'none' };
}

export async function saveMobileVaultSnapshot(tenantId: string, payloadJson: string): Promise<void> {
  if (typeof window === 'undefined' || !isAndroidApp() || !tenantId) return;
  const fs = window.Capacitor?.Plugins?.Filesystem;
  if (!fs || typeof fs.writeFile !== 'function') return;
  try {
    await fs.writeFile({
      path: `OlaiBooks/.vault/${safeSegment(tenantId, 'default')}.json`,
      data: payloadJson,
      directory: 'DATA',
      encoding: 'utf8',
      recursive: true,
    });
  } catch {
    /* best effort mirror */
  }
}

export async function loadMobileVaultSnapshot(tenantId: string): Promise<string | null> {
  if (typeof window === 'undefined' || !isAndroidApp() || !tenantId) return null;
  const fs = window.Capacitor?.Plugins?.Filesystem;
  if (!fs || typeof fs.readFile !== 'function') return null;
  // Newest copy first; phones updated from an older version still have theirs under the old folder name.
  for (const root of MOBILE_ROOT_FOLDERS) {
    try {
      const res = await fs.readFile({
        path: `${root}/.vault/${safeSegment(tenantId, 'default')}.json`,
        directory: 'DATA',
        encoding: 'utf8',
      });
      if (typeof res?.data === 'string' && res.data) return res.data;
    } catch {
      /* not in this folder */
    }
  }
  return null;
}

/** False while a bill or form is open: the update strip then asks before restarting. */
export const updateRestart = { safe: true };

export function getDesktopBridge(): DesktopBridge | null {
  if (typeof window === 'undefined') return null;
  const api = window.electronAPI;
  return api && api.isElectron && typeof api.getPaths === 'function' ? api : null;
}

export function isAndroidApp() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

/** Device marker left by the mobile app (see app-splash-boot.ts). */
export const APP_SHELL_MARKER = 'olaibooks:app-shell';
/** Tag the mobile app adds to its user agent (capacitor.config.json → appendUserAgent). */
export const APP_USER_AGENT_TAG = 'OlaiBooksApp';
/** Matches the tag of every app version: OlaiBooksApp, OolaiBooksApp and OllaiBooksApp. */
const APP_USER_AGENT_PATTERN = /O[ol]?laiBooksApp/;

/**
 * True inside the mobile app even when a page was served from the offline
 * cache (where Capacitor's bridge may not be injected).
 */
export function isMobileAppShell() {
  if (typeof window === 'undefined') return false;
  if (isAndroidApp()) return true;
  if (APP_USER_AGENT_PATTERN.test(navigator.userAgent)) return true;
  try { return localStorage.getItem(APP_SHELL_MARKER) === '1' || localStorage.getItem('ollaibooks:app-shell') === '1'; } catch { return false; }
}

export function isNativeApp() {
  if (typeof window === 'undefined') return false;
  if (process.env.NEXT_PUBLIC_ALLOW_WEB_OFFLINE === '1') return true; // developer override only
  return Boolean(window.electronAPI?.isElectron) || isMobileAppShell();
}

export function nativePlatformLabel() {
  if (getDesktopBridge()) {
    const p = window.electronAPI!.platform;
    return p === 'darwin' ? 'macOS app' : p === 'win32' ? 'Windows app' : 'Desktop app';
  }
  if (isAndroidApp()) {
    const capPlatform = window.Capacitor?.getPlatform?.();
    return capPlatform === 'ios' ? 'iPhone / iPad app' : 'Android app';
  }
  if (isMobileAppShell()) return 'Mobile app';
  return 'Web browser';
}

export const SUPPORT = {
  phone: '+91 96007 32162',
  phoneHref: 'tel:+919600732162',
  whatsapp: 'https://wa.me/919600732162',
  email: 'olaibooks@gmail.com',
  hours: 'Mon–Sat, 9:00 AM – 8:00 PM IST',
};

export const DOWNLOADS = {
  windows: '/download?platform=windows',
  android: '/download?platform=android',
  mac: '/download?platform=mac',
  ios: '/download?platform=ios',
};
