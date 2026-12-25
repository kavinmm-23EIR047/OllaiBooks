import { stringifyRecords } from './fast-json';
import { isAndroidApp, loadMobileVaultSnapshot, saveMobileVaultSnapshot } from './native-app';

export type OfflinePosData = {
  products?: unknown[];
  deletedProductIds?: string[];
  sales?: unknown[];
  purchases?: unknown[];
  inventory?: unknown[];
  shop?: Record<string, unknown>;
  taxEnabled?: boolean;
  taxRate?: number;
  businessType?: string;
  auditLog?: unknown[];
  reminders?: unknown[];
  salaryPayments?: unknown[];
  contracts?: unknown[];
  /** Staff, attendance, expenses and SOP checklists. */
  books?: unknown;
  heldOrders?: unknown[];
  pendingWebsiteUpdates?: unknown[];
  cloudBackupAt?: string | null;
  lastSyncedAt?: string | null;
  lastBackupAt?: string | null;
  cache?: unknown;
};

export type OfflineStorageMode = 'indexeddb' | 'localStorage';
export type StoragePersistence = 'persistent' | 'best-effort' | 'unsupported';

export async function requestPersistentStorage(): Promise<StoragePersistence> {
  if (typeof navigator === 'undefined' || !navigator.storage) return 'unsupported';
  try {
    if (await navigator.storage.persisted()) return 'persistent';
    if (typeof navigator.storage.persist !== 'function') return 'unsupported';
    return await navigator.storage.persist() ? 'persistent' : 'best-effort';
  } catch {
    return 'best-effort';
  }
}

const DATABASE_NAME = 'billdesk-offline-pos';
const DATABASE_VERSION = 2;
const OBJECT_STORE = 'workspaces';
const VAULT_KEY_STORE = 'vault_keys';
const LEGACY_STORE = 'billdesk:offline-pos:v1';
const PIN_STORAGE_PREFIX = 'olaibooks:offline-pin:v1:';
const LEGACY_PIN_STORAGE_PREFIX = 'ollaibooks:offline-pin:v1:';

type EncryptedEnvelope = {
  encrypted: true;
  alg: 'AES-GCM-256';
  iv: string;
  ciphertext: string;
  integrityHash: string;
};

function workspaceKey(explicitTenantId?: string) {
  if (typeof window === 'undefined') return 'server';
  const tenantId = explicitTenantId || sessionStorage.getItem('billpilot_active_tenant_id') || 'default';
  return `${LEGACY_STORE}:${tenantId}`;
}

function isCryptoAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
}

export function isOfflineVaultEncrypted(): boolean {
  return isCryptoAvailable();
}

function bytesToBase64(bytes: Uint8Array): string {
  // 32 KB chunks: a byte-by-byte loop took ~0.8 s per save with 16k bills (same output).
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 0x8000) {
    parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000) as unknown as number[]));
  }
  return btoa(parts.join(''));
}

/** Same text as bytesToBase64, but the browser does the work off the main thread, so typing never waits. */
async function bytesToBase64InBackground(bytes: Uint8Array): Promise<string> {
  try {
    const url = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob([bytes as BlobPart]));
    });
    const comma = url.indexOf(',');
    if (comma > 0) return url.slice(comma + 1);
  } catch { /* use the plain way below */ }
  return bytesToBase64(bytes);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function sha256Hex(input: string): Promise<string> {
  return sha256HexBytes(new TextEncoder().encode(input));
}

/** SHA-256 of bytes already encoded (saves re-encoding the whole workspace). */
async function sha256HexBytes(data: BufferSource): Promise<string> {
  if (!isCryptoAvailable()) return '';
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser'));
      return;
    }
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(OBJECT_STORE)) {
        database.createObjectStore(OBJECT_STORE, { keyPath: 'key' });
      }
      if (!database.objectStoreNames.contains(VAULT_KEY_STORE)) {
        database.createObjectStore(VAULT_KEY_STORE, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local database'));
    request.onblocked = () => reject(new Error('Local database upgrade is blocked by another app tab'));
  });
}

async function getOrCreateVaultKey(workspaceId: string): Promise<CryptoKey | null> {
  if (!isCryptoAvailable()) return null;
  const keyId = `aes:${workspaceId}`;
  const database = await openDatabase();
  try {
    const existing = await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = database.transaction(VAULT_KEY_STORE, 'readonly');
      const req = tx.objectStore(VAULT_KEY_STORE).get(keyId);
      req.onsuccess = () => resolve((req.result?.cryptoKey as CryptoKey) || null);
      req.onerror = () => reject(req.error || new Error('Could not read vault key'));
    });
    if (existing) return existing;

    const generated = await window.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    // add() (not put()) so a second, concurrent creator can never replace a key
    // that already encrypted data; the loser re-reads the winner's key.
    const stored = await new Promise<boolean>((resolve, reject) => {
      const tx = database.transaction(VAULT_KEY_STORE, 'readwrite');
      const req = tx.objectStore(VAULT_KEY_STORE).add({ key: keyId, cryptoKey: generated, createdAt: new Date().toISOString() });
      req.onerror = (event) => {
        if (req.error?.name === 'ConstraintError') { event.preventDefault(); resolve(false); }
      };
      tx.oncomplete = () => resolve(true);
      tx.onabort = () => resolve(false);
      tx.onerror = () => reject(tx.error || new Error('Could not store vault key'));
    });
    if (stored) return generated;
    return await new Promise<CryptoKey | null>((resolve, reject) => {
      const tx = database.transaction(VAULT_KEY_STORE, 'readonly');
      const req = tx.objectStore(VAULT_KEY_STORE).get(keyId);
      req.onsuccess = () => resolve((req.result?.cryptoKey as CryptoKey) || null);
      req.onerror = () => reject(req.error || new Error('Could not read vault key'));
    });
  } catch {
    return null;
  } finally {
    database.close();
  }
}

function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  return Boolean(
    value &&
      typeof value === 'object' &&
      (value as EncryptedEnvelope).encrypted === true &&
      typeof (value as EncryptedEnvelope).ciphertext === 'string' &&
      typeof (value as EncryptedEnvelope).iv === 'string',
  );
}

async function encryptPayload(keyId: string, data: OfflinePosData, jsonOf?: () => string): Promise<OfflinePosData | EncryptedEnvelope> {
  const cryptoKey = await getOrCreateVaultKey(keyId);
  if (!cryptoKey) return data;
  // The caller may already have the JSON text: building it twice cost ~0.1 s per save.
  const json = jsonOf ? jsonOf() : JSON.stringify(data);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(json);
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    cryptoKey,
    encoded,
  );
  // Same bytes sha256Hex(json) would encode; WebCrypto copied them, so they are unchanged.
  const integrityHash = await sha256HexBytes(encoded);
  return {
    encrypted: true,
    alg: 'AES-GCM-256',
    iv: bytesToBase64(iv),
    ciphertext: await bytesToBase64InBackground(new Uint8Array(cipherBuffer)),
    integrityHash,
  };
}

async function decryptPayload(keyId: string, stored: unknown): Promise<OfflinePosData | null> {
  if (!stored) return null;
  if (!isEncryptedEnvelope(stored)) {
    return stored as OfflinePosData;
  }
  const cryptoKey = await getOrCreateVaultKey(keyId);
  if (!cryptoKey) throw new Error('The device key for this saved data could not be opened.');
  const ivBytes = base64ToBytes(stored.iv);
  const cipherBytes = base64ToBytes(stored.ciphertext);
  const plainBuffer = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(ivBytes) },
    cryptoKey,
    new Uint8Array(cipherBytes),
  );
  const json = new TextDecoder().decode(plainBuffer);
  if (stored.integrityHash) {
    const actualHash = await sha256Hex(json);
    if (actualHash && actualHash !== stored.integrityHash) {
      throw new Error('Offline vault integrity check failed.');
    }
  }
  return JSON.parse(json) as OfflinePosData;
}

function readLegacyData(explicitTenantId?: string): OfflinePosData | null {
  try {
    const raw = localStorage.getItem(workspaceKey(explicitTenantId));
    return raw ? (JSON.parse(raw) as OfflinePosData) : null;
  } catch {
    return null;
  }
}

async function readIndexedData(key: string): Promise<OfflinePosData | null> {
  const database = await openDatabase();
  let rawRecord: unknown = null;
  try {
    rawRecord = await new Promise((resolve, reject) => {
      const transaction = database.transaction(OBJECT_STORE, 'readonly');
      const request = transaction.objectStore(OBJECT_STORE).get(key);
      request.onsuccess = () => resolve(request.result?.data ?? null);
      request.onerror = () => reject(request.error || new Error('Could not read local database'));
      transaction.onerror = () => reject(transaction.error || new Error('Local database read failed'));
    });
  } finally {
    database.close();
  }
  if (!rawRecord) return null;
  return decryptPayload(key, rawRecord);
}

async function writeIndexedData(key: string, data: OfflinePosData, jsonOf?: () => string) {
  const payloadToStore = await encryptPayload(key, data, jsonOf);
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(OBJECT_STORE, 'readwrite');
      transaction.objectStore(OBJECT_STORE).put({ key, data: payloadToStore, updatedAt: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('Could not save local database'));
      transaction.onabort = () => reject(transaction.error || new Error('Local database save was interrupted'));
    });
  } finally {
    database.close();
  }
}

let writeQueue = Promise.resolve();

type PendingSave = {
  data: OfflinePosData;
  waiters: Array<{
    resolve: (mode: OfflineStorageMode) => void;
    reject: (error: unknown) => void;
  }>;
};

// State changes can produce several saves before the browser gets an idle
// moment (explicit bill save, autosave, and invoice filePath update). Only the
// newest complete workspace is useful, so keep one pending snapshot per tenant.
const pendingSaves = new Map<string, PendingSave>();
const scheduledSaveKeys = new Set<string>();

// Avoid a second full write when a completed sale is followed by the autosave.
// POS state is updated immutably. Copy array containers to detect changed entries.
const lastSaved = new Map<string, { data: OfflinePosData; mode: OfflineStorageMode }>();
function snapshotData(data: OfflinePosData): OfflinePosData {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, Array.isArray(value) ? value.slice() : value]));
}
function sameData(a: OfflinePosData, b: OfflinePosData): boolean {
  const keys = Object.keys(a) as Array<keyof OfflinePosData>;
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every(key => {
    const left = a[key], right = b[key];
    if (left === right) return true;
    return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => value === right[index]);
  });
}

/**
 * Workspaces whose saved record exists but could not be opened this session.
 * Saving to them is refused, so an empty screen can never overwrite real data.
 */
const blockedWorkspaceKeys = new Set<string>();

export class OfflineDataLockedError extends Error {
  constructor() {
    super('Saved data on this device could not be opened, so nothing was saved to protect it. Close other OlaiBooks windows and reopen the app, or restore a backup.');
    this.name = 'OfflineDataLockedError';
  }
}

/** Call only after the user restored a backup or explicitly chose to start fresh. */
export function unblockOfflinePosData(explicitTenantId?: string) {
  blockedWorkspaceKeys.delete(workspaceKey(explicitTenantId));
}

export async function loadOfflinePosData(explicitTenantId?: string): Promise<{ data: OfflinePosData | null; mode: OfflineStorageMode; unreadable?: boolean }> {
  const key = workspaceKey(explicitTenantId);
  const tenantId = explicitTenantId || (typeof window !== 'undefined' ? sessionStorage.getItem('billpilot_active_tenant_id') || 'default' : 'default');
  try {
    const saved = await readIndexedData(key);
    blockedWorkspaceKeys.delete(key);
    if (saved) return { data: saved, mode: 'indexeddb' };
    const legacy = readLegacyData(explicitTenantId);
    if (legacy) {
      await writeIndexedData(key, legacy).catch(() => undefined);
      return { data: legacy, mode: 'indexeddb' };
    }
    const nativeRaw = await loadMobileVaultSnapshot(tenantId);
    if (nativeRaw) {
      const nativeParsed = JSON.parse(nativeRaw) as OfflinePosData;
      await writeIndexedData(key, nativeParsed).catch(() => undefined);
      return { data: nativeParsed, mode: 'indexeddb' };
    }
    blockedWorkspaceKeys.delete(key);
    return { data: null, mode: 'indexeddb' };
  } catch (error) {
    // IndexedDB exists but the record could not be read (blocked by another
    // window, missing key, failed integrity check). Never report this as
    // "no data": block saving so the real record is not overwritten.
    const unreadable = typeof indexedDB !== 'undefined';
    if (unreadable) {
      blockedWorkspaceKeys.add(key);
      console.error('Offline POS data could not be opened', error);
    }
    const legacy = readLegacyData(explicitTenantId);
    if (legacy) return { data: legacy, mode: 'localStorage', unreadable };
    try {
      const nativeRaw = await loadMobileVaultSnapshot(tenantId);
      if (nativeRaw) return { data: JSON.parse(nativeRaw) as OfflinePosData, mode: 'localStorage', unreadable };
    } catch {
      /* ignore */
    }
    return { data: null, mode: 'localStorage', unreadable };
  }
}

async function saveOfflinePosDataNow(data: OfflinePosData, explicitTenantId?: string): Promise<OfflineStorageMode> {
  const key = workspaceKey(explicitTenantId);
  const tenantId = explicitTenantId || (typeof window !== 'undefined' ? sessionStorage.getItem('billpilot_active_tenant_id') || 'default' : 'default');
  if (blockedWorkspaceKeys.has(key)) throw new OfflineDataLockedError();
  const previous = lastSaved.get(key);
  if (previous && sameData(previous.data, data)) return previous.mode;
  const savedSnapshot = snapshotData(data);
  // Build the JSON text of the whole workspace at most once per save. It was
  // built for the Android-only file copy on every platform, and again to encrypt.
  let json: string | undefined;
  const jsonOf = () => {
    if (json === undefined) json = stringifyRecords(data);
    return json;
  };
  if (isAndroidApp()) void saveMobileVaultSnapshot(tenantId, jsonOf());
  try {
    await writeIndexedData(key, data, jsonOf);
    lastSaved.set(key, { data: savedSnapshot, mode: 'indexeddb' });
    return 'indexeddb';
  } catch {
    try {
      localStorage.setItem(key, jsonOf());
      lastSaved.set(key, { data: savedSnapshot, mode: 'localStorage' });
      return 'localStorage';
    } catch {
      throw new Error('Could not save this bill to device storage. Export a backup and free device space.');
    }
  }
}

export function saveOfflinePosData(data: OfflinePosData, explicitTenantId?: string): Promise<OfflineStorageMode> {
  const key = workspaceKey(explicitTenantId);
  return new Promise<OfflineStorageMode>((resolve, reject) => {
    const existing = pendingSaves.get(key);
    if (existing) {
      existing.data = data;
      existing.waiters.push({ resolve, reject });
      return;
    }

    pendingSaves.set(key, { data, waiters: [{ resolve, reject }] });
    if (scheduledSaveKeys.has(key)) return;
    scheduledSaveKeys.add(key);

    const run = async () => {
      try {
        while (true) {
          const pending = pendingSaves.get(key);
          if (!pending) break;
          pendingSaves.delete(key);
          try {
            const mode = await saveOfflinePosDataNow(pending.data, explicitTenantId);
            pending.waiters.forEach(waiter => waiter.resolve(mode));
          } catch (error) {
            pending.waiters.forEach(waiter => waiter.reject(error));
          }
        }
      } finally {
        scheduledSaveKeys.delete(key);
      }
    };

    const next = writeQueue.then(run, run);
    writeQueue = next.then(() => undefined, () => undefined);
  });
}

// Offline Counter PIN Lock Helpers (Salted SHA-256)
export async function hashOfflinePin(pin: string, tenantId: string): Promise<string> {
  return sha256Hex(`olaibooks-pin:${tenantId}:${pin.trim()}`);
}

export function getOfflinePinHash(tenantId: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`${PIN_STORAGE_PREFIX}${tenantId}`) ?? localStorage.getItem(`${LEGACY_PIN_STORAGE_PREFIX}${tenantId}`);
  } catch {
    return null;
  }
}

export async function setOfflineCounterPin(tenantId: string, pin: string | null): Promise<void> {
  if (typeof window === 'undefined') return;
  const storageKey = `${PIN_STORAGE_PREFIX}${tenantId}`;
  const legacyKey = `${LEGACY_PIN_STORAGE_PREFIX}${tenantId}`;
  if (!pin || !pin.trim()) {
    localStorage.removeItem(storageKey);
    localStorage.removeItem(legacyKey);
    return;
  }
  const hashed = await hashOfflinePin(pin, tenantId);
  localStorage.setItem(storageKey, hashed);
  localStorage.removeItem(legacyKey);
}

export async function verifyOfflineCounterPin(tenantId: string, pin: string): Promise<boolean> {
  if (typeof window === 'undefined') return true;
  const primary = localStorage.getItem(`${PIN_STORAGE_PREFIX}${tenantId}`);
  if (primary) {
    return (await hashOfflinePin(pin, tenantId)) === primary;
  }
  const legacy = localStorage.getItem(`${LEGACY_PIN_STORAGE_PREFIX}${tenantId}`);
  if (!legacy) return true;
  const legacyCandidate = await sha256Hex(`ollaibooks-pin:${tenantId}:${pin.trim()}`);
  if (legacyCandidate !== legacy) return false;
  await setOfflineCounterPin(tenantId, pin);
  return true;
}

/**
 * Encrypted side-cache (e.g. last downloaded website orders) stored under its
 * own key, so it never races with the main POS workspace record and never
 * sits in plain-text localStorage.
 */
export async function saveEncryptedCache(name: string, value: unknown, explicitTenantId?: string): Promise<void> {
  const key = `${workspaceKey(explicitTenantId)}:cache:${name}`;
  await writeIndexedData(key, { cache: value });
}

export async function loadEncryptedCache<T>(name: string, fallback: T, explicitTenantId?: string): Promise<T> {
  try {
    const key = `${workspaceKey(explicitTenantId)}:cache:${name}`;
    const data = await readIndexedData(key);
    return data && 'cache' in data ? (data.cache as T) : fallback;
  } catch {
    return fallback;
  }
}
