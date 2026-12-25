import type { CloudDbStatus } from './native-app';
import { splitCloudPush } from './cloud-push-parts';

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

/** Compresses larger uploads; older browsers send them as they are. */
async function requestBody(text: string): Promise<{ body: BodyInit; type?: string }> {
  if (text.length < 100_000 || typeof CompressionStream === 'undefined') return { body: text };
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return { body: await new Response(stream).blob(), type: 'application/gzip' };
}

async function postCloudDb<T = any>(body: Record<string, unknown>): Promise<T> {
  const { body: data, type } = await requestBody(JSON.stringify(body));
  const res = await fetch('/api/cloud-db', {
    method: 'POST',
    headers: { ...getSessionAuthHeaders(), ...(type ? { 'Content-Type': type } : {}) },
    body: data,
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
  push: async (payload: Record<string, unknown>) => {
    let sent = 0;
    let rawBytes = 0;
    let compressedBytes = 0;
    let lastSyncAt: string | undefined;
    for (const part of splitCloudPush(payload)) {
      const result = await postCloudDb<{
        ok: boolean;
        error?: string;
        needFullSales?: boolean;
        lastSyncAt?: string;
        sent?: Record<string, number>;
        lastStats?: { rawBytes: number; compressedBytes: number; savedPercent: number };
      }>({ action: 'push', payload: part });
      if (!result.ok) return { ok: false, error: result.error, needFullSales: result.needFullSales };
      sent += Object.values(result.sent || {}).reduce((sum, count) => sum + count, 0);
      rawBytes += result.lastStats?.rawBytes || 0;
      compressedBytes += result.lastStats?.compressedBytes || 0;
      lastSyncAt = result.lastSyncAt || lastSyncAt;
    }
    const savedPercent = rawBytes > 0 ? Math.max(0, Math.round(((rawBytes - compressedBytes) / rawBytes) * 100)) : 0;
    return { ok: true, sent, lastSyncAt, lastStats: { rawBytes, compressedBytes, savedPercent }, error: undefined, needFullSales: undefined };
  },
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
