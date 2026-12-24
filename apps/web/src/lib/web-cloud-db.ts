import type { CloudDbStatus } from './native-app';

function getSessionAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const token = sessionStorage.getItem('billpilot_jwt_token');
    const tenantId = sessionStorage.getItem('billpilot_active_tenant_id');
    if (token) headers.Authorization = `Bearer ${token}`;
    if (tenantId) headers['x-tenant-id'] = tenantId;
  } catch {
    // ignore storage access issues
  }
  return headers;
}

async function postCloudDb<T = any>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/cloud-db', {
    method: 'POST',
    headers: getSessionAuthHeaders(),
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
  if (!res.ok && json && typeof json === 'object' && !('ok' in json)) {
    return { ok: false, error: `Cloud DB replied HTTP ${res.status}` } as unknown as T;
  }
  return json;
}

/** Browser-side Setting Cloud Postgres client matching the Electron cloudDb bridge. */
export const webCloudDb = {
  status: async (): Promise<CloudDbStatus & { ok?: boolean }> => {
    try {
      return await postCloudDb<CloudDbStatus & { ok?: boolean }>({ action: 'status' });
    } catch {
      return { ok: false, configured: false, retry: true };
    }
  },
  connect: async (connectionString: string) =>
    postCloudDb<CloudDbStatus & { ok: boolean; error?: string }>({ action: 'connect', connectionString }),
  disconnect: async () => postCloudDb<{ ok: boolean; error?: string }>({ action: 'disconnect' }),
  push: async (payload: Record<string, unknown>) =>
    postCloudDb<{
      ok: boolean;
      error?: string;
      needFullSales?: boolean;
      lastSyncAt?: string;
      sent?: { sales: number; products: number; purchases: number; stock: number; website_orders: number };
      lastStats?: { rawBytes: number; compressedBytes: number; savedPercent: number };
    }>({ action: 'push', payload }),
  pull: async (workspaceId: string, options?: { salesSince?: string }) =>
    postCloudDb<{
      ok: boolean;
      error?: string;
      data?: {
        settings: Record<string, any>;
        sales: any[];
        products: any[];
        purchases: any[];
        stock: any[];
        website_orders: any[];
        salesCursor?: string | null;
        availableWorkspaces?: Array<{ workspaceId: string; shopName: string | null }>;
      };
    }>({ action: 'pull', workspaceId, ...(options?.salesSince ? { salesSince: options.salesSince } : {}) }),
};
