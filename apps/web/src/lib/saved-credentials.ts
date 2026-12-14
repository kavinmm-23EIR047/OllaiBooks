/**
 * Cross-platform saved sign-in storage ("Save password on this device").
 *
 * - Windows / macOS / Linux Desktop (Electron): uses OS-level safeStorage
 *   (DPAPI on Windows, Keychain on macOS, Secret Service on Linux) in userData.
 * - Android / Mobile app & Web browsers: uses WebCrypto AES-GCM (256-bit) with
 *   a non-extractable CryptoKey held in IndexedDB, plus browser Credential
 *   Management API when supported.
 */

export type SavedLoginAccount = {
  email: string;
  password: string;
  updatedAt: number;
};

type EncryptedLoginEntry = {
  email: string;
  iv: string;
  ciphertext: string;
  updatedAt: number;
};

const STORAGE_KEYS = {
  pos: 'olaibooks:saved-logins:v1',
  admin: 'olaibooks:saved-admin:v1',
} as const;
export type SavedLoginScope = keyof typeof STORAGE_KEYS;
const VAULT_DB = 'olaibooks-auth-vault';
const VAULT_STORE = 'keys';
const VAULT_KEY_ID = 'device-login-key';
const MAX_SAVED_LOGINS = 5;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable'));
      return;
    }
    const req = indexedDB.open(VAULT_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(VAULT_STORE)) {
        req.result.createObjectStore(VAULT_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open device key vault'));
  });
}

async function getOrCreateVaultKey(createIfMissing: boolean): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const db = await openVaultDb().catch(() => null);
  if (!db) return null;
  try {
    const existing = await new Promise<CryptoKey | undefined>((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE, 'readonly');
      const req = tx.objectStore(VAULT_STORE).get(VAULT_KEY_ID);
      req.onsuccess = () => resolve(req.result as CryptoKey | undefined);
      req.onerror = () => reject(req.error);
    }).catch(() => undefined);
    if (existing) return existing;
    if (!createIfMissing) return null;

    const generated = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE, 'readwrite');
      const req = tx.objectStore(VAULT_STORE).put(generated, VAULT_KEY_ID);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return generated;
  } finally {
    db.close();
  }
}

function readWebEntries(storage: Pick<Storage, 'getItem'>, scope: SavedLoginScope): EncryptedLoginEntry[] {
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEYS[scope]) || 'null');
    return Array.isArray(parsed?.accounts)
      ? parsed.accounts.filter(
          (item: any) =>
            typeof item?.email === 'string' &&
            typeof item?.iv === 'string' &&
            typeof item?.ciphertext === 'string',
        )
      : [];
  } catch {
    return [];
  }
}

export async function encryptPasswordWithKey(key: CryptoKey, password: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(password);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipher)),
  };
}

export async function decryptPasswordWithKey(key: CryptoKey, ivB64: string, ciphertextB64: string): Promise<string> {
  const iv = new Uint8Array(fromBase64(ivB64)).buffer as ArrayBuffer;
  const ciphertext = new Uint8Array(fromBase64(ciphertextB64)).buffer as ArrayBuffer;
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new TextDecoder().decode(plain);
}

async function storeBrowserCredential(email: string, password: string) {
  try {
    const nav = navigator as Navigator & {
      credentials?: { store?: (c: unknown) => Promise<unknown> };
    };
    const PasswordCred = (window as unknown as {
      PasswordCredential?: new (data: { id: string; password: string; name?: string }) => unknown;
    }).PasswordCredential;
    if (nav?.credentials?.store && typeof PasswordCred === 'function') {
      await nav.credentials.store(new PasswordCred({ id: email, password, name: email }));
    }
  } catch {
    // Credential Management API is optional across browsers / WebViews.
  }
}

export async function loadSavedLogins(scope: SavedLoginScope = 'pos'): Promise<SavedLoginAccount[]> {
  if (typeof window === 'undefined') return [];

  if (scope === 'pos' && window.electronAPI?.savedCredentials) {
    try {
      const res = await window.electronAPI.savedCredentials.get();
      if (res?.ok && Array.isArray(res.accounts)) {
        return res.accounts
          .filter((a) => typeof a?.email === 'string' && typeof a?.password === 'string')
          .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      }
    } catch {
      return [];
    }
    return [];
  }

  const entries = readWebEntries(window.localStorage, scope);
  if (!entries.length) return [];
  const key = await getOrCreateVaultKey(false);
  if (!key) return [];

  const accounts: SavedLoginAccount[] = [];
  for (const entry of entries) {
    try {
      const password = await decryptPasswordWithKey(key, entry.iv, entry.ciphertext);
      accounts.push({ email: entry.email, password, updatedAt: Number(entry.updatedAt) || 0 });
    } catch {
      // Skip entries whose key no longer matches this device vault.
    }
  }
  return accounts.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveDeviceLogin(emailInput: string, password: string, scope: SavedLoginScope = 'pos'): Promise<void> {
  if (typeof window === 'undefined') return;
  const email = scope === 'admin' ? emailInput.trim() : emailInput.trim().toLowerCase();
  if (!email || !password) return;

  if (scope === 'pos' && window.electronAPI?.savedCredentials) {
    await window.electronAPI.savedCredentials.save({ email, password });
    return;
  }

  void storeBrowserCredential(email, password);

  const key = await getOrCreateVaultKey(true);
  if (!key) return;
  const encrypted = await encryptPasswordWithKey(key, password);
  const existing = readWebEntries(window.localStorage, scope).filter(
    (item) => (scope === 'admin' ? item.email.trim() : item.email.trim().toLowerCase()) !== email,
  );
  const next: EncryptedLoginEntry[] = [
    { email, ...encrypted, updatedAt: Date.now() },
    ...existing,
  ].slice(0, MAX_SAVED_LOGINS);
  try {
    window.localStorage.setItem(STORAGE_KEYS[scope], JSON.stringify({ version: 1, accounts: next }));
  } catch {
    /* ignore quota errors */
  }
}

export async function clearSavedLogin(emailInput?: string, scope: SavedLoginScope = 'pos'): Promise<void> {
  if (typeof window === 'undefined') return;
  const email = scope === 'admin' ? emailInput?.trim() : emailInput?.trim().toLowerCase();

  if (scope === 'pos' && window.electronAPI?.savedCredentials) {
    await window.electronAPI.savedCredentials.clear(email);
    return;
  }

  if (!email) {
    try { window.localStorage.removeItem(STORAGE_KEYS[scope]); } catch {}
    return;
  }
  const remaining = readWebEntries(window.localStorage, scope).filter(
    (item) => (scope === 'admin' ? item.email.trim() : item.email.trim().toLowerCase()) !== email,
  );
  try {
    if (!remaining.length) window.localStorage.removeItem(STORAGE_KEYS[scope]);
    else window.localStorage.setItem(STORAGE_KEYS[scope], JSON.stringify({ version: 1, accounts: remaining }));
  } catch {}
}
