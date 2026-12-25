import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import zlib from 'zlib';
import { Pool } from 'pg';

export const dynamic = 'force-dynamic';

const COOKIE_NAME = 'olaibooks_cloud_db';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // 90 days

// Derives a 32-byte encryption key on the server so the user's Postgres URL is
// never stored in plaintext in a browser cookie or exposed to frontend JS.
function getCookieKey(): Buffer {
  const secret =
    process.env.CLOUD_DB_COOKIE_SECRET ||
    process.env.JWT_SECRET ||
    process.env.NVIDIA_NIM_API_KEY ||
    'olaibooks-local-dev-cloud-db-key';
  return crypto.createHash('sha256').update(`olaibooks:cloud-db:${secret}`).digest();
}

function encryptUrl(url: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getCookieKey(), iv);
  const encrypted = Buffer.concat([cipher.update(url, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

function decryptUrl(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getCookieKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function parsePgMeta(connectionString: string): { host: string; database: string } | null {
  try {
    const trimmed = connectionString.trim();
    if (!/^postgres(?:ql)?:\/\//i.test(trimmed)) return null;
    const parsed = new URL(trimmed);
    const database = (parsed.pathname || '/postgres').replace(/^\/+/, '') || 'postgres';
    return { host: parsed.hostname || 'postgres', database };
  } catch {
    return null;
  }
}

function createPool(connectionString: string): Pool {
  const meta = parsePgMeta(connectionString);
  const isLocal = meta ? /^(?:localhost|127\.0\.0\.1|::1)$/i.test(meta.host) : false;
  return new Pool({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 12000,
    idleTimeoutMillis: 10000,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });
}

const SCHEMA_SQL = `
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'oolaibooks')
     AND NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'olaibooks') THEN
    ALTER SCHEMA oolaibooks RENAME TO olaibooks;
  END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS olaibooks;
CREATE TABLE IF NOT EXISTS olaibooks.workspaces (
  workspace_id text PRIMARY KEY,
  shop_name    text,
  settings     jsonb NOT NULL DEFAULT '{}'::jsonb,
  settings_gz  bytea,
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE olaibooks.workspaces ADD COLUMN IF NOT EXISTS settings_gz bytea;

CREATE TABLE IF NOT EXISTS olaibooks.sales (
  workspace_id text NOT NULL,
  id           text NOT NULL,
  bill_no      text,
  bill_date    timestamptz,
  customer     text,
  phone        text,
  total        numeric(14,2),
  gst          numeric(14,2),
  paid         numeric(14,2),
  payment      text,
  status       text,
  items        jsonb,
  data         jsonb,
  data_gz      bytea,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
ALTER TABLE olaibooks.sales ADD COLUMN IF NOT EXISTS data_gz bytea;
ALTER TABLE olaibooks.sales ALTER COLUMN data DROP NOT NULL;

CREATE TABLE IF NOT EXISTS olaibooks.products (
  workspace_id text NOT NULL,
  id           text NOT NULL,
  name         text,
  category     text,
  price        numeric(14,2),
  stock        numeric(14,3),
  unit         text,
  data         jsonb,
  data_gz      bytea,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
ALTER TABLE olaibooks.products ADD COLUMN IF NOT EXISTS data_gz bytea;
ALTER TABLE olaibooks.products ALTER COLUMN data DROP NOT NULL;

CREATE TABLE IF NOT EXISTS olaibooks.purchases (
  workspace_id  text NOT NULL,
  id            text NOT NULL,
  purchase_date date,
  supplier      text,
  bill_no       text,
  total         numeric(14,2),
  payment       text,
  items         jsonb,
  data          jsonb,
  data_gz       bytea,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
ALTER TABLE olaibooks.purchases ADD COLUMN IF NOT EXISTS data_gz bytea;
ALTER TABLE olaibooks.purchases ALTER COLUMN data DROP NOT NULL;

CREATE TABLE IF NOT EXISTS olaibooks.stock (
  workspace_id text NOT NULL,
  id           text NOT NULL,
  name         text,
  kind         text,
  in_stock     numeric(14,3),
  unit         text,
  last_rate    numeric(14,2),
  data         jsonb,
  data_gz      bytea,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
ALTER TABLE olaibooks.stock ADD COLUMN IF NOT EXISTS data_gz bytea;
ALTER TABLE olaibooks.stock ALTER COLUMN data DROP NOT NULL;

CREATE TABLE IF NOT EXISTS olaibooks.website_orders (
  workspace_id text NOT NULL,
  id           text NOT NULL,
  order_no     text,
  order_date   timestamptz,
  customer     text,
  phone        text,
  total        numeric(14,2),
  payment      text,
  status       text,
  source       text,
  data         jsonb,
  data_gz      bytea,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
ALTER TABLE olaibooks.website_orders ADD COLUMN IF NOT EXISTS data_gz bytea;
ALTER TABLE olaibooks.website_orders ALTER COLUMN data DROP NOT NULL;
`;

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function validDate(v: unknown): string | null {
  const d = v ? new Date(String(v)) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
}

function compressJson(value: unknown): { gz: Buffer; rawBytes: number; compressedBytes: number } {
  const jsonText = JSON.stringify(value ?? null);
  const rawBytes = Buffer.byteLength(jsonText, 'utf8');
  const gz = zlib.gzipSync(Buffer.from(jsonText, 'utf8'), { level: 9 });
  return { gz, rawBytes, compressedBytes: gz.length };
}

function decompressJson(gz: unknown, fallback: unknown): any {
  if (gz && (Buffer.isBuffer(gz) || gz instanceof Uint8Array) && gz.length > 0) {
    const buf = Buffer.isBuffer(gz) ? gz : Buffer.from(gz);
    // 1. Standard gzip header (0x1f 0x8b)
    try {
      return JSON.parse(zlib.gunzipSync(buf).toString('utf8'));
    } catch {
      // fall through
    }
    // 2. Zlib deflate header
    try {
      return JSON.parse(zlib.inflateSync(buf).toString('utf8'));
    } catch {
      // fall through
    }
    // 3. Raw deflate
    try {
      return JSON.parse(zlib.inflateRawSync(buf).toString('utf8'));
    } catch {
      // fall through
    }
    // 4. Plain UTF-8 JSON bytes stored in bytea
    try {
      const text = buf.toString('utf8').trim();
      if (text.startsWith('{') || text.startsWith('[')) {
        return JSON.parse(text);
      }
    } catch {
      // fall through
    }
    // 5. Fallback to JSONB column if present, otherwise skip safely
    return fallback ?? null;
  }
  return fallback ?? null;
}

/** One cookie per workspace, so two clients used in the same Chrome never share a database. */
function cookieName(request: NextRequest): string {
  const tenantId = request.headers.get('x-tenant-id') || '';
  return /^[\w-]{1,64}$/.test(tenantId) ? `${COOKIE_NAME}_${tenantId}` : COOKIE_NAME;
}

function setDbCookie(request: NextRequest, res: NextResponse, connectionString: string) {
  res.cookies.set(cookieName(request), encryptUrl(connectionString), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  });
}

/** True when this database already holds the given workspace's data. */
async function databaseHasWorkspace(connectionString: string, workspaceId: string): Promise<boolean> {
  const pool = createPool(connectionString);
  try {
    const found = await pool.query('SELECT 1 FROM olaibooks.workspaces WHERE workspace_id = $1', [workspaceId]);
    return found.rows.length > 0;
  } finally {
    await pool.end().catch(() => undefined);
  }
}

function getApiBase(): string {
  return (process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
}

function getAuthHeaders(request: NextRequest): Record<string, string> | null {
  const auth = request.headers.get('authorization') || '';
  const tenantId = request.headers.get('x-tenant-id') || '';
  if (!auth.startsWith('Bearer ') || !tenantId) return null;
  return {
    Authorization: auth,
    'x-tenant-id': tenantId,
    'x-olaibooks-server': '1',
    'Content-Type': 'application/json',
  };
}

type AccountCloudDb =
  | { state: 'saved'; url: string }
  | { state: 'none' }
  | { state: 'disconnected' }
  /** Not signed in online, or the API did not answer: says nothing about the account. */
  | { state: 'unknown' };

/** Reads the workspace's Setting Cloud URL saved (encrypted) on the main API. */
async function readAccountCloudDb(request: NextRequest): Promise<AccountCloudDb> {
  const apiBase = getApiBase();
  const headers = getAuthHeaders(request);
  if (!apiBase || !headers) return { state: 'unknown' };
  try {
    const res = await fetch(`${apiBase}/business-profile/cloud-db-config`, {
      method: 'GET',
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { state: 'unknown' };
    const json = (await res.json()) as { configured?: boolean; connectionString?: string; disconnected?: boolean };
    if (json?.configured && typeof json.connectionString === 'string' && parsePgMeta(json.connectionString)) {
      return { state: 'saved', url: json.connectionString };
    }
    return { state: json?.disconnected ? 'disconnected' : 'none' };
  } catch {
    return { state: 'unknown' };
  }
}

/**
 * Finds the workspace's database: this browser's cookie, then the account, then
 * the older cookie that was shared by every workspace in the browser (used only
 * when that database really holds this workspace).
 */
async function resolveConnectionUrl(
  request: NextRequest,
  checkAccount = false,
): Promise<{ url: string | null; saveCookie: boolean; retry: boolean }> {
  const name = cookieName(request);
  const own = decryptUrl(request.cookies.get(name)?.value);
  if (own && !checkAccount) return { url: own, saveCookie: false, retry: false };

  const account = await readAccountCloudDb(request);
  if (account.state === 'saved') return { url: account.url, saveCookie: account.url !== own, retry: false };

  let url = own;
  let retry = account.state === 'unknown';
  if (!url && name !== COOKIE_NAME) {
    const shared = decryptUrl(request.cookies.get(COOKIE_NAME)?.value);
    if (shared) {
      try {
        if (await databaseHasWorkspace(shared, name.slice(COOKIE_NAME.length + 1))) url = shared;
      } catch {
        retry = true;
      }
    }
  }
  // This browser knows the database but the account lost it: save it back, so the
  // client's other browsers and devices connect on their own.
  if (url && account.state === 'none') await syncAccountCloudDb(request, 'PUT', url);
  return { url, saveCookie: Boolean(url) && url !== own, retry };
}

async function syncAccountCloudDb(request: NextRequest, method: 'PUT' | 'DELETE', connectionString?: string): Promise<void> {
  const apiBase = getApiBase();
  const headers = getAuthHeaders(request);
  if (!apiBase || !headers) return;
  try {
    await fetch(`${apiBase}/business-profile/cloud-db-config`, {
      method,
      headers,
      ...(method === 'PUT' ? { body: JSON.stringify({ connectionString }) } : {}),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    // keep cookie copy working even if backend is temporarily waking up
  }
}

const TABLE_SPECS: Record<string, { cols: string[]; nullCols: string[]; pick: (row: any) => Array<string | number | null> }> = {
  sales: {
    cols: ['bill_no', 'bill_date', 'customer', 'phone', 'total', 'gst', 'paid', 'payment', 'status'],
    nullCols: ['items', 'data'],
    pick: (s) => [s.number || null, validDate(s.date), s.customer || null, s.phone || null, num(s.total), num(s.gst), num(s.paid), s.method || null, s.status === 'void' ? 'cancelled' : 'ok'],
  },
  products: {
    cols: ['name', 'category', 'price', 'stock', 'unit'],
    nullCols: ['data'],
    pick: (p) => [p.name || null, p.category || null, num(p.price), num(p.stock), p.stockUnit || 'pcs'],
  },
  purchases: {
    cols: ['purchase_date', 'supplier', 'bill_no', 'total', 'payment'],
    nullCols: ['items', 'data'],
    pick: (p) => [validDate(p.purchaseDate), p.shopName || null, p.billNumber || null, num(p.totalAmount), p.paymentMethod || null],
  },
  stock: {
    cols: ['name', 'kind', 'in_stock', 'unit', 'last_rate'],
    nullCols: ['data'],
    pick: (i) => [i.name || null, i.kind || null, num(i.stock), i.unit || null, num(i.lastRate)],
  },
  website_orders: {
    cols: ['order_no', 'order_date', 'customer', 'phone', 'total', 'payment', 'status', 'source'],
    nullCols: ['data'],
    pick: (o) => [
      o.orderNumber || o.externalOrderId || null,
      validDate(o.orderDate || o.createdAt),
      o.customer?.name || o.customerName || null,
      o.customer?.phone || o.phone || null,
      num(o.total),
      o.paymentStatus || null,
      o.orderStatus || o.status || null,
      o.website?.domain || o.website?.name || (String(o.id || '').startsWith('imp-') ? 'imported' : 'website'),
    ],
  },
};

async function readBody(request: NextRequest): Promise<Record<string, any>> {
  if (request.headers.get('content-type') !== 'application/gzip') return request.json();
  const raw = zlib.gunzipSync(Buffer.from(await request.arrayBuffer()), { maxOutputLength: 64 * 1024 * 1024 });
  return JSON.parse(raw.toString('utf8'));
}

/** Compressed and streamed: hosting refuses a plain reply over about 4.5 MB. */
function largeJson(value: unknown): NextResponse {
  const gz = zlib.gzipSync(Buffer.from(JSON.stringify(value), 'utf8'));
  let at = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (at >= gz.length) { controller.close(); return; }
      controller.enqueue(new Uint8Array(gz.subarray(at, at + 65536)));
      at += 65536;
    },
  });
  return new NextResponse(stream, {
    headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store, no-transform' },
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await readBody(request).catch(() => ({} as Record<string, any>));
    const action = String(body.action || '');

    if (action === 'status') {
      const { url: saved, saveCookie, retry } = await resolveConnectionUrl(request, true);
      const meta = saved ? parsePgMeta(saved) : null;
      if (!saved || !meta) {
        return NextResponse.json({ ok: true, configured: false, retry });
      }
      const res = NextResponse.json({ ok: true, configured: true, host: meta.host, database: meta.database });
      if (saveCookie) setDbCookie(request, res, saved);
      return res;
    }

    if (action === 'disconnect') {
      await syncAccountCloudDb(request, 'DELETE');
      const res = NextResponse.json({ ok: true, configured: false });
      res.cookies.delete(cookieName(request));
      res.cookies.delete(COOKIE_NAME);
      return res;
    }

    if (action === 'connect') {
      const connectionString = String(body.connectionString || '').trim();
      const meta = parsePgMeta(connectionString);
      if (!meta) {
        return NextResponse.json(
          { ok: false, configured: false, error: 'Enter a valid Postgres connection URL starting with postgresql:// or postgres://.' },
          { status: 400 },
        );
      }
      const pool = createPool(connectionString);
      try {
        await pool.query(SCHEMA_SQL);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Could not connect to Postgres.';
        return NextResponse.json({ ok: false, configured: false, error: msg }, { status: 400 });
      } finally {
        await pool.end().catch(() => undefined);
      }
      await syncAccountCloudDb(request, 'PUT', connectionString);
      const res = NextResponse.json({ ok: true, configured: true, host: meta.host, database: meta.database });
      setDbCookie(request, res, connectionString);
      return res;
    }

    const { url: savedUrl, saveCookie } = await resolveConnectionUrl(request);
    if (!savedUrl) {
      return NextResponse.json({ ok: false, error: 'Setting Cloud database is not connected.' }, { status: 400 });
    }

    if (action === 'pull') {
      const workspaceId = String(body.workspaceId || '').trim();
      if (!workspaceId) {
        return NextResponse.json({ ok: false, error: 'Missing workspaceId.' }, { status: 400 });
      }
      const salesSince = typeof body.salesSince === 'string' && body.salesSince ? body.salesSince : null;
      const pool = createPool(savedUrl);
      try {
        const ws = await pool.query(
          'SELECT settings, settings_gz, updated_at FROM olaibooks.workspaces WHERE workspace_id = $1',
          [workspaceId],
        );
        const wsRow = ws.rows[0];
        const settings = wsRow ? decompressJson(wsRow.settings_gz, wsRow.settings) : {};

        const salesQuery = salesSince
          ? 'SELECT bill_no, data, data_gz, updated_at FROM olaibooks.sales WHERE workspace_id = $1 AND updated_at >= $2 ORDER BY bill_date DESC NULLS LAST'
          : 'SELECT bill_no, data, data_gz, updated_at FROM olaibooks.sales WHERE workspace_id = $1 ORDER BY bill_date DESC NULLS LAST';
        const salesRes = await pool.query(salesQuery, salesSince ? [workspaceId, salesSince] : [workspaceId]);
        let salesCursor: string | null = null;
        const sales = salesRes.rows
          .map((row) => {
            if (row.updated_at) {
              const iso = new Date(row.updated_at).toISOString();
              if (!salesCursor || iso > salesCursor) salesCursor = iso;
            }
            const sale = decompressJson(row.data_gz, row.data);
            if (!sale || typeof sale !== 'object') return null;
            return typeof row.bill_no === 'string' && row.bill_no.trim() ? { ...sale, number: row.bill_no.trim() } : sale;
          })
          .filter(Boolean);

        const [prodRes, purRes, stockRes, webRes] = await Promise.all([
          pool.query('SELECT data, data_gz FROM olaibooks.products WHERE workspace_id = $1', [workspaceId]),
          pool.query('SELECT data, data_gz FROM olaibooks.purchases WHERE workspace_id = $1', [workspaceId]),
          pool.query('SELECT data, data_gz FROM olaibooks.stock WHERE workspace_id = $1', [workspaceId]),
          pool.query('SELECT data, data_gz FROM olaibooks.website_orders WHERE workspace_id = $1', [workspaceId]),
        ]);

        let availableWorkspaces: Array<{ workspaceId: string; shopName: string | null }> = [];
        const totalRows = sales.length + prodRes.rows.length + purRes.rows.length + stockRes.rows.length + webRes.rows.length;
        if (totalRows === 0) {
          const allWs = await pool.query(
            'SELECT workspace_id, shop_name FROM olaibooks.workspaces ORDER BY updated_at DESC LIMIT 10',
          ).catch(() => ({ rows: [] as any[] }));
          availableWorkspaces = allWs.rows.map((r) => ({
            workspaceId: String(r.workspace_id),
            shopName: r.shop_name || null,
          }));
        }

        const res = largeJson({
          ok: true,
          data: {
            settings: settings || {},
            sales,
            products: prodRes.rows.map((r) => decompressJson(r.data_gz, r.data)).filter(Boolean),
            purchases: purRes.rows.map((r) => decompressJson(r.data_gz, r.data)).filter(Boolean),
            stock: stockRes.rows.map((r) => decompressJson(r.data_gz, r.data)).filter(Boolean),
            website_orders: webRes.rows.map((r) => decompressJson(r.data_gz, r.data)).filter(Boolean),
            salesCursor,
            ...(availableWorkspaces.length ? { availableWorkspaces } : {}),
          },
        });
        if (saveCookie) setDbCookie(request, res, savedUrl);
        return res;
      } catch (err) {
        return NextResponse.json(
          { ok: false, error: err instanceof Error ? err.message : 'Could not read from Setting Cloud database.' },
          { status: 500 },
        );
      } finally {
        await pool.end().catch(() => undefined);
      }
    }

    if (action === 'push') {
      const payload = (body.payload || {}) as Record<string, any>;
      const workspaceId = String(payload.workspaceId || '').trim();
      if (!workspaceId) {
        return NextResponse.json({ ok: false, error: 'Missing workspaceId.' }, { status: 400 });
      }
      const pool = createPool(savedUrl);
      const client = await pool.connect();
      let rawBytes = 0;
      let compressedBytes = 0;
      try {
        await client.query('BEGIN');
        // One part of a larger upload: the settings come with the last part.
        const settingsComp = payload.rowsOnly ? null : compressJson(payload.settings || {});
        rawBytes += settingsComp?.rawBytes || 0;
        compressedBytes += settingsComp?.compressedBytes || 0;
        if (settingsComp) await client.query(
          `INSERT INTO olaibooks.workspaces (workspace_id, shop_name, settings, settings_gz, updated_at)
           VALUES ($1, $2, '{}'::jsonb, $3, now())
           ON CONFLICT (workspace_id) DO UPDATE SET
             shop_name = EXCLUDED.shop_name,
             settings = '{}'::jsonb,
             settings_gz = EXCLUDED.settings_gz,
             updated_at = now()`,
          [workspaceId, payload.settings?.shop?.name || null, settingsComp.gz],
        );

        const upsertTable = async (tableName: string, rows: any[]) => {
          const spec = TABLE_SPECS[tableName];
          if (!spec || !Array.isArray(rows) || !rows.length) return;
          for (const row of rows) {
            if (!row || row.id === undefined || row.id === null) continue;
            const id = String(row.id);
            const comp = compressJson(row);
            rawBytes += comp.rawBytes;
            compressedBytes += comp.compressedBytes;
            const picked = spec.pick(row);
            const allCols = ['workspace_id', 'id', ...spec.cols, ...spec.nullCols, 'data_gz', 'updated_at'];
            const values: any[] = [workspaceId, id, ...picked, ...spec.nullCols.map(() => null), comp.gz];
            const placeholders = values.map((_, i) => `$${i + 1}`);
            placeholders.push('now()');
            const updates = [...spec.cols, ...spec.nullCols, 'data_gz'].map((c) => `${c} = EXCLUDED.${c}`);
            updates.push('updated_at = now()');
            await client.query(
              `INSERT INTO olaibooks.${tableName} (${allCols.join(', ')})
               VALUES (${placeholders.join(', ')})
               ON CONFLICT (workspace_id, id) DO UPDATE SET ${updates.join(', ')}`,
              values,
            );
          }
        };

        await upsertTable('sales', payload.sales || []);
        await upsertTable('products', payload.products || []);
        await upsertTable('purchases', payload.purchases || []);
        await upsertTable('stock', payload.stock || []);
        await upsertTable('website_orders', payload.website_orders || []);

        const deleteIds = async (tableName: string, ids: unknown) => {
          if (!Array.isArray(ids) || !ids.length) return;
          const clean = ids.map((x) => String(x)).filter(Boolean);
          if (!clean.length) return;
          await client.query(
            `DELETE FROM olaibooks.${tableName} WHERE workspace_id = $1 AND id = ANY($2::text[])`,
            [workspaceId, clean],
          );
        };

        await deleteIds('sales', payload.deletedSaleIds);
        await deleteIds('products', payload.deletedProductIds);
        await deleteIds('website_orders', payload.deletedWebsiteOrderIds);

        await client.query('COMMIT');
        const savedPercent = rawBytes > 0 ? Math.max(0, Math.round(((rawBytes - compressedBytes) / rawBytes) * 100)) : 0;
        return NextResponse.json({
          ok: true,
          lastSyncAt: new Date().toISOString(),
          lastStats: { rawBytes, compressedBytes, savedPercent },
          sent: {
            sales: (payload.sales || []).length,
            products: (payload.products || []).length,
            purchases: (payload.purchases || []).length,
            stock: (payload.stock || []).length,
            website_orders: (payload.website_orders || []).length,
          },
        });
      } catch (err) {
        await client.query('ROLLBACK').catch(() => undefined);
        return NextResponse.json(
          { ok: false, error: err instanceof Error ? err.message : 'Could not sync to Setting Cloud database.' },
          { status: 500 },
        );
      } finally {
        client.release();
        await pool.end().catch(() => undefined);
      }
    }

    return NextResponse.json({ ok: false, error: `Unknown cloud-db action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Cloud database request failed.' },
      { status: 500 },
    );
  }
}
