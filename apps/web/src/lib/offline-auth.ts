type Workspace = { tenantId: string; tenantName: string; tenantSlug: string; subscriptionEndsAt?: string; appConfig?: any };
type OfflineIdentity = { version: 2; email: string; salt: string; verifier: string; workspace: Workspace; user: { id: string; email: string; firstName: string; lastName: string }; expiresAt: number };
type ActiveDeviceLease = {
  version: 1;
  email: string;
  user: OfflineIdentity['user'];
  workspace: Workspace;
  expiresAt: number;
  lastSeenAt: number;
};

// Keep this storage key stable so existing device data is preserved.
const STORE = 'billdesk:offline-identities:v1';
const ACTIVE_LEASE_KEY = 'olaibooks:active-device-lease:v1';
const LEGACY_ACTIVE_LEASE_KEY = 'ollaibooks:active-device-lease:v1';
const SESSION_FLAG = 'billdesk_pos_auth';
const ITERATIONS = 310000;
// Allowed backwards clock drift before we suspect the device date was changed.
const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000;

// Held in memory only (never written to storage) so an offline login can be
// upgraded to an online session automatically when the internet comes back.
let pendingOnlineCredentials: { email: string; password: string } | null = null;

function readActiveLease(): ActiveDeviceLease | null {
  try {
    const raw = JSON.parse(localStorage.getItem(ACTIVE_LEASE_KEY) || localStorage.getItem(LEGACY_ACTIVE_LEASE_KEY) || 'null');
    if (!raw || raw.version !== 1 || !raw.workspace?.tenantId || !Number.isFinite(raw.expiresAt)) return null;
    return raw as ActiveDeviceLease;
  } catch {
    return null;
  }
}

function writeActiveLease(lease: ActiveDeviceLease) {
  try {
    localStorage.setItem(ACTIVE_LEASE_KEY, JSON.stringify(lease));
  } catch {
    /* ignore storage quota errors */
  }
}

/**
 * Picks the workspace this device last used for this email, so online and
 * offline logins always open the same workspace (and the same local bills).
 */
export function pickDeviceWorkspace<T extends { tenantId: string }>(email: string, workspaces: T[]): T | undefined {
  const lease = readActiveLease();
  const normalized = email.trim().toLowerCase();
  if (lease && lease.email === normalized) {
    const match = workspaces.find((item) => item.tenantId === lease.workspace.tenantId);
    if (match) return match;
  }
  return workspaces[0];
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function deriveVerifier(email: string, password: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${email.toLowerCase()}\u0000${password}`), 'PBKDF2', false, ['deriveBits']);
  const saltBuffer = new Uint8Array(salt).buffer as ArrayBuffer;
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBuffer, iterations: ITERATIONS }, material, 256);
  return bytesToHex(new Uint8Array(bits));
}

function readIdentities(): OfflineIdentity[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORE) || '[]');
    return Array.isArray(value) ? value.filter((item) => item?.version === 2 && typeof item?.email === 'string' && typeof item?.salt === 'string' && typeof item?.verifier === 'string' && item?.workspace?.tenantId && Number.isFinite(item?.expiresAt)) : [];
  } catch { return []; }
}

/** True when this device has a valid unexpired offline pass (for this email or any saved email). */
export function hasOfflineIdentity(emailInput?: string): boolean {
  if (typeof window === 'undefined') return false;
  const now = Date.now();
  const normalized = emailInput?.trim().toLowerCase();
  const valid = readIdentities().filter((item) => item.expiresAt > now);
  return normalized ? valid.some((item) => item.email === normalized) : valid.length > 0;
}

export async function rememberOfflineIdentity(input: {
  email: string; password: string; user: OfflineIdentity['user']; workspace: Workspace;
}) {
  if (!input.workspace.tenantId || typeof crypto === 'undefined' || !crypto.subtle) return;
  const now = Date.now();
  const subscriptionEnd = input.workspace.subscriptionEndsAt ? new Date(input.workspace.subscriptionEndsAt).getTime() : Number.NaN;
  if (!Number.isFinite(subscriptionEnd) || subscriptionEnd <= now) return;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const verifier = await deriveVerifier(input.email, input.password, salt);
  const identity: OfflineIdentity = {
    version: 2,
    email: input.email.trim().toLowerCase(), salt: bytesToHex(salt), verifier,
    workspace: input.workspace, user: input.user, expiresAt: subscriptionEnd,
  };
  const identities = readIdentities().filter((item) => !(item.email === identity.email && item.workspace.tenantId === identity.workspace.tenantId));
  identities.push(identity);
  try { localStorage.setItem(STORE, JSON.stringify(identities)); } catch { /* Online sign-in remains usable if this device cannot cache offline access. */ }
  writeActiveLease({
    version: 1,
    email: identity.email,
    user: identity.user,
    workspace: identity.workspace,
    expiresAt: subscriptionEnd,
    lastSeenAt: now,
  });
}

export async function loginOffline(emailInput: string, password: string) {
  const email = emailInput.trim().toLowerCase();
  const lease = readActiveLease();
  if (lease && Date.now() + CLOCK_SKEW_TOLERANCE_MS < lease.lastSeenAt) {
    throw new Error('Your device date/time looks wrong. Fix the date and time, then sign in with internet once.');
  }
  const candidates = readIdentities().filter((item) => item.email === email && item.expiresAt > Date.now());
  if (!candidates.length) {
    throw new Error('Sign in online once on this device to enable offline billing. Offline access lasts up to 7 days and follows your subscription end date.');
  }
  if (typeof crypto === 'undefined' || !crypto.subtle) throw new Error('Secure offline sign-in is unavailable in this browser. Open the installed app over HTTPS.');
  const lastTenantId = pickDeviceWorkspace(email, candidates.map((item) => item.workspace))?.tenantId;
  candidates.sort((a, b) => Number(b.workspace.tenantId === lastTenantId) - Number(a.workspace.tenantId === lastTenantId));
  for (const identity of candidates) {
    const salt = Uint8Array.from(identity.salt.match(/.{2}/g)?.map((part) => parseInt(part, 16)) || []);
    const actual = await deriveVerifier(email, password, salt);
    let diff = actual.length ^ identity.verifier.length;
    for (let i = 0; i < Math.max(actual.length, identity.verifier.length); i++) diff |= (actual.charCodeAt(i) || 0) ^ (identity.verifier.charCodeAt(i) || 0);
    if (diff === 0) {
      sessionStorage.setItem('billpilot_workspaces', JSON.stringify([identity.workspace]));
      sessionStorage.setItem('billpilot_active_tenant_id', identity.workspace.tenantId);
      sessionStorage.setItem(SESSION_FLAG, 'offline');
      sessionStorage.setItem('billdesk_pos_offline_expires_at', String(identity.expiresAt));
      sessionStorage.removeItem('billpilot_jwt_token');
      sessionStorage.setItem('olaibooks_account', JSON.stringify({
        email: identity.user?.email || identity.email,
        name: [identity.user?.firstName, identity.user?.lastName].filter(Boolean).join(' '),
        mode: 'offline',
      }));
      pendingOnlineCredentials = { email, password };
      return identity;
    }
  }
  throw new Error('Email or password is incorrect.');
}

export function setPosOnlineSession() {
  pendingOnlineCredentials = null;
  sessionStorage.setItem(SESSION_FLAG, 'online');
  sessionStorage.removeItem('billdesk_pos_offline_expires_at');
}

export function hasPosSession() {
  if (sessionStorage.getItem(SESSION_FLAG) === 'offline') {
    return Number(sessionStorage.getItem('billdesk_pos_offline_expires_at') || 0) > Date.now();
  }
  return (sessionStorage.getItem(SESSION_FLAG) === 'online' || !!sessionStorage.getItem('billpilot_jwt_token')) && !!sessionStorage.getItem('billpilot_jwt_token');
}

export function getPosSessionMode() {
  if (!hasPosSession()) return null;
  return sessionStorage.getItem(SESSION_FLAG) === 'offline' ? 'offline' : 'online';
}

export function clearPosSession() {
  sessionStorage.removeItem(SESSION_FLAG);
  sessionStorage.removeItem('billdesk_pos_offline_expires_at');
  sessionStorage.removeItem('billpilot_jwt_token');
  sessionStorage.removeItem('billpilot_workspaces');
  sessionStorage.removeItem('billpilot_active_tenant_id');
  sessionStorage.removeItem('olaibooks_account');
  sessionStorage.removeItem('ollaibooks_account');
}

/** Revokes the saved one-time device activation (used on explicit Sign Out or Admin Stop/Reset). */
export function revokeDeviceLease() {
  try {
    localStorage.removeItem(ACTIVE_LEASE_KEY);
    localStorage.removeItem(LEGACY_ACTIVE_LEASE_KEY);
    localStorage.removeItem(STORE);
  } catch {
    /* ignore */
  }
  clearPosSession();
}

/** True when an offline login can switch to online by itself once internet returns. */
export function canAutoUpgradeToOnline() {
  return pendingOnlineCredentials !== null;
}

/** Ends this session but keeps the saved offline login on the device. */
export function signOutPosSession() {
  pendingOnlineCredentials = null;
  clearPosSession();
}

/**
 * Turns an offline login into an online session once the internet is back,
 * using the credentials typed at login (kept in memory only). It only
 * succeeds for the same workspace, so local and cloud data stay together.
 */
export async function upgradeOfflineSessionToOnline(): Promise<boolean> {
  if (sessionStorage.getItem(SESSION_FLAG) !== 'offline' || !pendingOnlineCredentials) return false;
  const tenantId = sessionStorage.getItem('billpilot_active_tenant_id');
  const { email, password } = pendingOnlineCredentials;
  try {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/+$/, '');
    const response = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!response.ok) {
      // Wrong password on the server (e.g. it was changed): stop retrying.
      if (response.status === 401 || response.status === 403) pendingOnlineCredentials = null;
      return false;
    }
    const data = await response.json();
    const workspaces: Workspace[] = Array.isArray(data.workspaces) ? data.workspaces : [];
    const workspace = workspaces.find((item) => item.tenantId === tenantId);
    if (!data.token || !workspace) return false;
    if (sessionStorage.getItem(SESSION_FLAG) !== 'offline') return false;
    sessionStorage.setItem('billpilot_jwt_token', data.token);
    sessionStorage.setItem('billpilot_workspaces', JSON.stringify(workspaces));
    sessionStorage.setItem('billpilot_active_tenant_id', workspace.tenantId);
    sessionStorage.setItem('olaibooks_account', JSON.stringify({
      email: data.user?.email || email,
      name: [data.user?.firstName, data.user?.lastName].filter(Boolean).join(' '),
      mode: 'online',
    }));
    setPosOnlineSession();
    await rememberOfflineIdentity({ email, password, user: data.user, workspace });
    return true;
  } catch {
    return false;
  }
}

function writeIdentities(identities: OfflineIdentity[]) {
  try { localStorage.setItem(STORE, JSON.stringify(identities)); } catch { /* ignore quota errors */ }
}

/**
 * Applies the subscription end date the server reports for a workspace to the
 * saved offline login and device lease, so offline access always follows the
 * real subscription (extended when renewed, cut short when reduced).
 */
export function applyServerWorkspaceConfig(tenantId: string, appConfig: unknown) {
  if (!tenantId) return;
  const nextConfig = appConfig ?? null;
  writeIdentities(readIdentities().map((item) => item.workspace.tenantId === tenantId
    ? { ...item, workspace: { ...item.workspace, appConfig: nextConfig } }
    : item));
  const lease = readActiveLease();
  if (lease && lease.workspace.tenantId === tenantId) {
    writeActiveLease({ ...lease, workspace: { ...lease.workspace, appConfig: nextConfig } });
  }
  if (typeof sessionStorage !== 'undefined') {
    try {
      const workspaces = JSON.parse(sessionStorage.getItem('billpilot_workspaces') || '[]') as Workspace[];
      sessionStorage.setItem('billpilot_workspaces', JSON.stringify(workspaces.map((w) => w.tenantId === tenantId ? { ...w, appConfig: nextConfig } : w)));
    } catch { /* ignore */ }
  }
}

export function applyServerSubscription(tenantId: string, subscriptionEndsAt?: string | null) {
  const end = subscriptionEndsAt ? new Date(subscriptionEndsAt).getTime() : Number.NaN;
  if (!Number.isFinite(end)) return;
  if (end <= Date.now()) {
    revokeWorkspaceAccess(tenantId);
    return;
  }
  writeIdentities(readIdentities().map((item) => item.workspace.tenantId === tenantId
    ? { ...item, expiresAt: end, workspace: { ...item.workspace, subscriptionEndsAt: subscriptionEndsAt! } }
    : item));
  const lease = readActiveLease();
  if (lease && lease.workspace.tenantId === tenantId) {
    writeActiveLease({ ...lease, workspace: { ...lease.workspace, subscriptionEndsAt: subscriptionEndsAt! }, expiresAt: end, lastSeenAt: Math.max(lease.lastSeenAt, Date.now()) });
  }
  if (sessionStorage.getItem('billpilot_active_tenant_id') === tenantId) {
    try {
      const workspaces = JSON.parse(sessionStorage.getItem('billpilot_workspaces') || '[]') as Workspace[];
      sessionStorage.setItem('billpilot_workspaces', JSON.stringify(workspaces.map((w) => w.tenantId === tenantId ? { ...w, subscriptionEndsAt: subscriptionEndsAt! } : w)));
    } catch { /* ignore */ }
    if (sessionStorage.getItem(SESSION_FLAG) === 'offline') sessionStorage.setItem('billdesk_pos_offline_expires_at', String(end));
  }
}

/**
 * Removes the saved offline login for a workspace (subscription ended,
 * workspace suspended or account disabled). Saved bills are NOT touched.
 */
export function revokeWorkspaceAccess(tenantId: string) {
  writeIdentities(readIdentities().filter((item) => item.workspace.tenantId !== tenantId));
  const lease = readActiveLease();
  if (lease && lease.workspace.tenantId === tenantId) {
    try { localStorage.removeItem(ACTIVE_LEASE_KEY); } catch { /* ignore */ }
  }
}

/** Online sign-in was refused (no active subscription / disabled): drop that email's offline logins. */
export function forgetOfflineLogins(emailInput: string) {
  const email = emailInput.trim().toLowerCase();
  writeIdentities(readIdentities().filter((item) => item.email !== email));
  const lease = readActiveLease();
  if (lease && lease.email === email) {
    try { localStorage.removeItem(ACTIVE_LEASE_KEY); } catch { /* ignore */ }
  }
}

/**
 * Checks the current session's subscription on this device, without internet.
 * Also records "last seen" time so moving the device clock backwards is caught.
 */
export function checkLocalSubscription(): 'ok' | 'expired' | 'clock' {
  const now = Date.now();
  const lease = readActiveLease();
  if (lease) {
    if (now + CLOCK_SKEW_TOLERANCE_MS < lease.lastSeenAt) return 'clock';
    writeActiveLease({ ...lease, lastSeenAt: Math.max(lease.lastSeenAt, now) });
  }
  let end = Number.NaN;
  if (sessionStorage.getItem(SESSION_FLAG) === 'offline') {
    end = Number(sessionStorage.getItem('billdesk_pos_offline_expires_at') || 0);
  } else {
    try {
      const tenantId = sessionStorage.getItem('billpilot_active_tenant_id');
      const workspaces = JSON.parse(sessionStorage.getItem('billpilot_workspaces') || '[]') as Workspace[];
      const ws = workspaces.find((w) => w.tenantId === tenantId);
      if (ws?.subscriptionEndsAt) end = new Date(ws.subscriptionEndsAt).getTime();
    } catch { /* ignore */ }
  }
  if (Number.isFinite(end) && end <= now) return 'expired';
  return 'ok';
}

