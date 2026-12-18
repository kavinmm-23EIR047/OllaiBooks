/**
 * Optional cloud copy in the shop's OWN Postgres database (Neon, Supabase,
 * RDS, Render, Railway, or any Postgres). Local data on this computer is always
 * the main copy; with no database configured nothing leaves the laptop.
 *
 * - The connection string is encrypted with the OS key store (Windows DPAPI
 *   via Electron safeStorage) and never handed back to the web page.
 * - Everything lives in the "olaibooks" schema, so it never touches the
 *   company's other tables. Every row carries workspace_id, so several shops
 *   can share one database without seeing each other's rows in the app.
 * - Only rows that changed since the last sync are sent, and payloads are
 *   gzip-compressed (level 9) in bytea columns without duplicating JSONB,
 *   minimizing storage and bandwidth consumption on free-tier Postgres hosts.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SCHEMA = 'olaibooks';
const STATE_VERSION = 2;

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
CREATE INDEX IF NOT EXISTS sales_workspace_date ON olaibooks.sales (workspace_id, bill_date DESC);
CREATE INDEX IF NOT EXISTS sales_workspace_updated ON olaibooks.sales (workspace_id, updated_at);
-- Include direct cloud edits in incremental downloads.
CREATE OR REPLACE FUNCTION olaibooks.touch_sale_bill_number()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sale_bill_number_updated ON olaibooks.sales;
CREATE TRIGGER sale_bill_number_updated
  BEFORE UPDATE OF bill_no ON olaibooks.sales
  FOR EACH ROW WHEN (OLD.bill_no IS DISTINCT FROM NEW.bill_no)
  EXECUTE FUNCTION olaibooks.touch_sale_bill_number();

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
CREATE INDEX IF NOT EXISTS website_orders_workspace_date ON olaibooks.website_orders (workspace_id, order_date DESC);
`;

/** Table → readable summary columns (full record is stored gzip-compressed in data_gz). */
const TABLES = {
  sales: {
    cols: ['bill_no', 'bill_date', 'customer', 'phone', 'total', 'gst', 'paid', 'payment', 'status'],
    nullCols: ['items', 'data'],
    pick: (s) => [s.number, validDate(s.date), s.customer, s.phone, num(s.total), num(s.gst), num(s.paid), s.method, s.status === 'void' ? 'cancelled' : 'ok'],
  },
  products: {
    cols: ['name', 'category', 'price', 'stock', 'unit'],
    nullCols: ['data'],
    pick: (p) => [p.name, p.category, num(p.price), num(p.stock), p.stockUnit || 'pcs'],
  },
  purchases: {
    cols: ['purchase_date', 'supplier', 'bill_no', 'total', 'payment'],
    nullCols: ['items', 'data'],
    pick: (p) => [validDate(p.purchaseDate), p.shopName, p.billNumber || null, num(p.totalAmount), p.paymentMethod],
  },
  stock: {
    cols: ['name', 'kind', 'in_stock', 'unit', 'last_rate'],
    nullCols: ['data'],
    pick: (i) => [i.name, i.kind, num(i.stock), i.unit, num(i.lastRate)],
  },
  website_orders: {
    cols: ['order_no', 'order_date', 'customer', 'phone', 'total', 'payment', 'status', 'source'],
    nullCols: ['data'],
    pick: (o) => [
      o.orderNumber || o.externalOrderId || null,
      validDate(o.orderDate || o.createdAt),
      o.customer?.name || null,
      o.customer?.phone || null,
      num(o.total),
      o.paymentStatus || null,
      o.orderStatus || null,
      o.website?.domain || o.website?.name || (String(o.id || '').startsWith('imp-') ? 'imported' : 'website'),
    ],
  },
};

function num(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }
function validDate(v) { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null; }
function hash(v) { return crypto.createHash('sha1').update(JSON.stringify(v)).digest('base64'); }

function compressJson(value) {
  const jsonText = JSON.stringify(value ?? null);
  const rawBytes = Buffer.byteLength(jsonText, 'utf8');
  const gz = zlib.gzipSync(Buffer.from(jsonText, 'utf8'), { level: 9 });
  return { gz, rawBytes, compressedBytes: gz.length };
}

function decompressJson(gz, fallback) {
  if (gz && (Buffer.isBuffer(gz) || gz instanceof Uint8Array) && gz.length > 0) {
    const buf = Buffer.isBuffer(gz) ? gz : Buffer.from(gz);
    return JSON.parse(zlib.gunzipSync(buf).toString('utf8'));
  }
  return fallback ?? null;
}

// The readable bill number can be edited independently in the cloud.
function saleFromCloudRow(row) {
  const sale = decompressJson(row.data_gz, row.data);
  if (!sale || typeof sale !== 'object') return null;
  return typeof row.bill_no === 'string' && row.bill_no.trim()
    ? { ...sale, number: row.bill_no.trim() }
    : sale;
}

function cleanConnectionString(raw) {
  let text = String(raw || '').trim();
  if (/^psql\s+/i.test(text)) text = text.replace(/^psql\s+/i, '').trim();
  if ((text.startsWith("'") && text.endsWith("'")) || (text.startsWith('"') && text.endsWith('"'))) {
    text = text.slice(1, -1).trim();
  }
  return text.replace(/[\r\n]+/g, '');
}

/** Accepts postgres:// or postgresql:// only; returns a parsed URL or throws a friendly error. */
function parseConnectionString(raw) {
  const text = cleanConnectionString(raw);
  let url;
  try { url = new URL(text); } catch { throw new Error('Paste the full connection string, e.g. postgresql://user:password@host/dbname?sslmode=require'); }
  if (!/^postgres(?:ql)?:$/.test(url.protocol)) throw new Error('This is not a Postgres connection string (it must start with postgresql://).');
  if (!url.hostname) throw new Error('The connection string has no host.');
  if (!url.username) throw new Error('The connection string has no user name.');
  return url;
}

function isLocalHost(host) {
  return /^(?:localhost|127\.\d+\.\d+\.\d+|::1|\[::1\])$/i.test(host);
}

function isCertVerifyError(error) {
  const code = String(error?.code || '');
  const msg = String(error?.message || '');
  return (
    code === 'SELF_SIGNED_CERT_IN_CHAIN' ||
    code === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
    code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
    code === 'CERT_HAS_EXPIRED' ||
    code === 'ERR_TLS_CERT_ALTNAME_INVALID' ||
    /self.signed|unable to verify|certificate/i.test(msg)
  );
}

function defaultClientClass() {
  return require('pg').Client;
}

function createCloudDb({ dir, encrypt, decrypt, Client }) {
  const configFile = path.join(dir, 'cloud-database.json');
  const stateFile = path.join(dir, 'cloud-database-state.json');
  let busy = Promise.resolve();

  const resolveClient = () => Client || defaultClientClass();
  const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
  const writeJson = (file, value) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
  };

  function buildClientConfig(connectionString, sslOverride) {
    const url = parseConnectionString(connectionString);
    const sslmode = (url.searchParams.get('sslmode') || '').toLowerCase();
    url.searchParams.delete('sslmode');
    url.searchParams.delete('channel_binding');
    url.searchParams.delete('pgbouncer');

    let ssl;
    if (sslOverride !== undefined) {
      ssl = sslOverride;
    } else if (sslmode === 'disable') {
      ssl = false;
    } else if (isLocalHost(url.hostname) && !['require', 'verify-ca', 'verify-full'].includes(sslmode)) {
      ssl = false;
    } else if (sslmode === 'no-verify') {
      ssl = { rejectUnauthorized: false };
    } else {
      ssl = { rejectUnauthorized: true };
    }

    return {
      sslmode,
      config: {
        connectionString: url.toString(),
        ssl,
        connectionTimeoutMillis: 15000,
        query_timeout: 60000,
        application_name: 'OlaiBooks POS',
      },
    };
  }

  async function openConnectedClient(connectionString) {
    const PgClient = resolveClient();
    const { sslmode, config } = buildClientConfig(connectionString);
    const client = new PgClient(config);
    try {
      await client.connect();
      return client;
    } catch (error) {
      await client.end().catch(() => {});
      // Cloud poolers (Supabase, Render, Aiven, etc.) often use intermediate certs
      // that fail Node's default CA bundle unless rejectUnauthorized is false.
      const allowTlsFallback = !['verify-ca', 'verify-full', 'disable'].includes(sslmode) && config.ssl !== false && config.ssl?.rejectUnauthorized === true;
      if (allowTlsFallback && isCertVerifyError(error)) {
        const retryClient = new PgClient(buildClientConfig(connectionString, { rejectUnauthorized: false }).config);
        try {
          await retryClient.connect();
          return retryClient;
        } catch (retryError) {
          await retryClient.end().catch(() => {});
          throw retryError;
        }
      }
      throw error;
    }
  }

  // Checked once per app start; ensures both tables and compressed columns exist.
  let schemaReady = false;
  async function ensureSchema(client) {
    if (schemaReady) return;
    const tables = ['workspaces', ...Object.keys(TABLES)].map((t) => `to_regclass('${SCHEMA}.${t}') IS NOT NULL`).join(' AND ');
    const { rows } = await client.query(
      `SELECT (${tables}) AS tables_ready,
              EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='${SCHEMA}' AND table_name='sales' AND column_name='data_gz') AS sales_gz,
              EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=to_regclass('${SCHEMA}.sales') AND tgname='sale_bill_number_updated' AND NOT tgisinternal) AS bill_number_trigger,
              EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='${SCHEMA}' AND table_name='workspaces' AND column_name='settings_gz') AS ws_gz`,
    );
    const row = rows[0] || {};
    if (!row.tables_ready || !row.sales_gz || !row.ws_gz || !row.bill_number_trigger) {
      await client.query(SCHEMA_SQL);
    }
    schemaReady = true;
  }

  async function withClient(fn) {
    const config = readJson(configFile, null);
    if (!config?.secret) throw new Error('No cloud database is connected.');
    const client = await openConnectedClient(decrypt(config.secret));
    try {
      await ensureSchema(client);
      return await fn(client);
    } finally { await client.end().catch(() => {}); }
  }

  // Serialise database work so two syncs never interleave.
  const serial = (fn) => { const run = busy.then(fn, fn); busy = run.catch(() => {}); return run; };

  function status() {
    const config = readJson(configFile, null);
    if (!config?.secret) return { configured: false };
    return {
      configured: true,
      host: config.host,
      database: config.database,
      connectedAt: config.connectedAt,
      lastSyncAt: config.lastSyncAt || null,
      lastError: config.lastError || null,
      compressed: true,
      lastStats: config.lastStats || null,
    };
  }

  /** Tests the connection, creates/upgrades the tables, then saves the string encrypted. */
  function connect(connectionString) {
    return serial(async () => {
      const cleaned = cleanConnectionString(connectionString);
      const url = parseConnectionString(cleaned);
      let client;
      try {
        client = await openConnectedClient(cleaned);
        await client.query(SCHEMA_SQL);
        schemaReady = true;
      } catch (error) {
        throw new Error(friendlyError(error));
      } finally {
        if (client) await client.end().catch(() => {});
      }
      writeJson(configFile, {
        secret: encrypt(cleaned),
        host: url.hostname,
        database: decodeURIComponent(url.pathname.replace(/^\//, '')) || 'postgres',
        connectedAt: new Date().toISOString(),
      });
      fs.rmSync(stateFile, { force: true }); // first sync sends everything compressed
      return status();
    });
  }

  function disconnect() {
    fs.rmSync(configFile, { force: true });
    fs.rmSync(stateFile, { force: true });
    schemaReady = false;
    return { configured: false };
  }

  async function upsert(client, table, workspaceId, records) {
    if (!records.length) return { rawBytes: 0, compressedBytes: 0 };
    const { cols, nullCols, pick } = TABLES[table];
    const all = ['workspace_id', 'id', ...cols, 'data_gz', 'updated_at'];
    let rawBytes = 0;
    let compressedBytes = 0;

    for (let start = 0; start < records.length; start += 100) {
      const chunk = records.slice(start, start + 100);
      const params = [];
      const rows = chunk.map((record) => {
        const compressed = compressJson(record);
        rawBytes += compressed.rawBytes;
        compressedBytes += compressed.compressedBytes;
        const values = [workspaceId, String(record.id), ...pick(record), compressed.gz];
        const placeholders = values.map((v, i) => {
          params.push(v);
          const col = all[i];
          return `$${params.length}${col === 'data_gz' ? '::bytea' : ''}`;
        });
        return `(${placeholders.join(',')},now())`;
      });
      const updates = [
        // Keep a cloud-edited number when a stale device uploads the same bill.
        ...all.slice(2).map((c) => table === 'sales' && c === 'bill_no'
          ? "bill_no=COALESCE(NULLIF(sales.bill_no, ''), EXCLUDED.bill_no)"
          : `${c}=EXCLUDED.${c}`),
        ...nullCols.map((c) => `${c}=NULL`),
      ].join(',');
      await client.query(`INSERT INTO olaibooks.${table} (${all.join(',')}) VALUES ${rows.join(',')} ON CONFLICT (workspace_id,id) DO UPDATE SET ${updates}`, params);
    }

    return { rawBytes, compressedBytes };
  }

  /**
   * Sends only what changed since the last sync, compressed with gzip (level 9)
   * so free-tier Postgres storage and transfer stay minimal. Bills are never
   * deleted from the cloud (audit); products deleted in the app are removed by id.
   */
  function push(input) {
    return serial(async () => {
      const workspaceId = String(input?.workspaceId || '').slice(0, 120);
      if (!workspaceId) throw new Error('Workspace is not ready yet.');
      const saved = readJson(stateFile, {});
      const state = saved.schema === SCHEMA && saved.version === STATE_VERSION
        ? saved
        : { schema: SCHEMA, version: STATE_VERSION };
      const seen = state[workspaceId] || {};
      // The app may send only the bills changed since its last upload. That needs the
      // fingerprint of every bill uploaded before; without them (new database, reset
      // state) ask the app to send every bill once instead.
      const salesChangedOnly = input.salesChangedOnly === true;
      if (salesChangedOnly && !seen.sales) {
        return { ok: false, needFullSales: true, error: 'Full upload needed' };
      }
      const nextSeen = {};
      const changed = {};
      let count = 0;
      for (const table of Object.keys(TABLES)) {
        const records = Array.isArray(input[table]) ? input[table].filter((r) => r && r.id) : [];
        const tableSeen = seen[table] || {};
        // Only changed bills were sent: keep the fingerprints of all the others.
        nextSeen[table] = table === 'sales' && salesChangedOnly ? { ...tableSeen } : {};
        changed[table] = [];
        for (const record of records) {
          const h = hash(record);
          nextSeen[table][record.id] = h;
          if (tableSeen[record.id] !== h) changed[table].push(record);
        }
        count += changed[table].length;
      }
      const settingsPayload = input.settings || {};
      const settingsHash = hash(settingsPayload);
      const settingsChanged = seen.settingsHash !== settingsHash;
      const deleted = Array.isArray(input.deletedProductIds) ? input.deletedProductIds.map(String).slice(-5000) : [];
      const deletedHash = hash(deleted);
      const deletedChanged = seen.deletedHash !== deletedHash;
      const deletedOrders = Array.isArray(input.deletedWebsiteOrderIds) ? input.deletedWebsiteOrderIds.map(String).slice(-5000) : [];
      const deletedOrdersHash = hash(deletedOrders);
      const deletedOrdersChanged = seen.deletedOrdersHash !== deletedOrdersHash;
      // Removed imported bills: always sent until the app confirms and forgets them.
      const deletedSales = Array.isArray(input.deletedSaleIds) ? input.deletedSaleIds.map(String).filter(Boolean) : [];
      // A deleted bill's fingerprint goes too, so the same id uploaded again is sent in full.
      for (const id of deletedSales) delete nextSeen.sales[id];
      if (!count && !settingsChanged && !deletedChanged && !deletedOrdersChanged && !deletedSales.length) {
        return { ok: true, sent: 0, lastSyncAt: status().lastSyncAt, lastStats: status().lastStats };
      }

      let totalRawBytes = 0;
      let totalCompressedBytes = 0;
      try {
        await withClient(async (client) => {
          await client.query('BEGIN');
          try {
            if (settingsChanged) {
              const compressedSettings = compressJson(settingsPayload);
              totalRawBytes += compressedSettings.rawBytes;
              totalCompressedBytes += compressedSettings.compressedBytes;
              await client.query(
                `INSERT INTO olaibooks.workspaces (workspace_id, shop_name, settings, settings_gz, updated_at)
                 VALUES ($1,$2,'{}'::jsonb,$3::bytea,now())
                 ON CONFLICT (workspace_id) DO UPDATE SET
                   shop_name=EXCLUDED.shop_name,
                   settings='{}'::jsonb,
                   settings_gz=EXCLUDED.settings_gz,
                   updated_at=now()`,
                [workspaceId, settingsPayload?.shop?.name || null, compressedSettings.gz],
              );
            }
            // Delete before upsert, so a bill removed and imported again keeps its new copy.
            for (let i = 0; i < deletedSales.length; i += 5000) {
              await client.query('DELETE FROM olaibooks.sales WHERE workspace_id=$1 AND id = ANY($2::text[])', [workspaceId, deletedSales.slice(i, i + 5000)]);
            }
            for (const table of Object.keys(TABLES)) {
              const stats = await upsert(client, table, workspaceId, changed[table]);
              totalRawBytes += stats.rawBytes;
              totalCompressedBytes += stats.compressedBytes;
            }
            if (deletedChanged && deleted.length) {
              await client.query('DELETE FROM olaibooks.products WHERE workspace_id=$1 AND id = ANY($2::text[])', [workspaceId, deleted]);
            }
            if (deletedOrdersChanged && deletedOrders.length) {
              await client.query('DELETE FROM olaibooks.website_orders WHERE workspace_id=$1 AND id = ANY($2::text[])', [workspaceId, deletedOrders]);
            }
            await client.query('COMMIT');
          } catch (error) {
            await client.query('ROLLBACK').catch(() => {});
            throw error;
          }
        });
      } catch (error) {
        const config = readJson(configFile, null);
        if (config) writeJson(configFile, { ...config, lastError: friendlyError(error) });
        throw new Error(friendlyError(error));
      }

      state[workspaceId] = { ...nextSeen, settingsHash, deletedHash, deletedOrdersHash };
      writeJson(stateFile, state);
      const at = new Date().toISOString();
      const savedPercent = totalRawBytes > 0
        ? Math.max(0, Math.round(((totalRawBytes - totalCompressedBytes) / totalRawBytes) * 100))
        : 0;
      const lastStats = totalRawBytes > 0
        ? { rawBytes: totalRawBytes, compressedBytes: totalCompressedBytes, savedPercent }
        : (readJson(configFile, null)?.lastStats || null);
      const config = readJson(configFile, null);
      if (config) writeJson(configFile, { ...config, lastSyncAt: at, lastError: null, lastStats });
      return { ok: true, sent: count, lastSyncAt: at, lastStats };
    });
  }

  /**
   * Everything stored for this workspace, decompressed for "Restore from my database".
   * With options.salesSince only the bills changed in the cloud after that time come
   * back (the other tables are small and always come whole), so a routine check for
   * new bills does not download every bill. salesCursor is the newest change time
   * among the bills returned, to send back as salesSince next time.
   */
  function pull(workspaceId, options) {
    return serial(() => withClient(async (client) => {
      const id = String(workspaceId || '');
      const sinceMs = typeof options?.salesSince === 'string' ? Date.parse(options.salesSince) : NaN;
      const since = Number.isFinite(sinceMs) ? new Date(sinceMs).toISOString() : null;
      const ws = await client.query('SELECT settings_gz, settings FROM olaibooks.workspaces WHERE workspace_id=$1', [id]);
      const wsRow = ws.rows[0];
      const out = { settings: wsRow ? decompressJson(wsRow.settings_gz, wsRow.settings) : null, salesCursor: null };
      for (const table of Object.keys(TABLES)) {
        if (table === 'sales') {
          const res = since
            ? await client.query('SELECT bill_no, data_gz, data, updated_at FROM olaibooks.sales WHERE workspace_id=$1 AND updated_at > $2::timestamptz', [id, since])
            : await client.query('SELECT bill_no, data_gz, data, updated_at FROM olaibooks.sales WHERE workspace_id=$1', [id]);
          let newest = 0;
          for (const row of res.rows) {
            const at = row.updated_at instanceof Date ? row.updated_at.getTime() : Date.parse(row.updated_at);
            if (Number.isFinite(at) && at > newest) newest = at;
          }
          out.salesCursor = newest ? new Date(newest).toISOString() : null;
          out.sales = res.rows.map(saleFromCloudRow).filter(Boolean);
          continue;
        }
        const res = await client.query(`SELECT data_gz, data FROM olaibooks.${table} WHERE workspace_id=$1`, [id]);
        out[table] = res.rows.map((r) => decompressJson(r.data_gz, r.data)).filter(Boolean);
      }
      return out;
    }).catch((error) => { throw new Error(friendlyError(error)); }));
  }

  return { status, connect, disconnect, push, pull };
}

function friendlyError(error) {
  const msg = String(error?.message || error || 'Unknown error');
  const code = error?.code;
  if (code === 'MODULE_NOT_FOUND' || /Cannot find module ['"]pg['"]/i.test(msg)) return 'Postgres driver (pg) is not installed in this desktop build. Reinstall or update the desktop app.';
  if (code === '28P01' || /password authentication failed/i.test(msg)) return 'Wrong user name or password in the connection string.';
  if (code === '3D000') return 'That database name does not exist on the server.';
  if (code === '42501') return 'This database user is not allowed to create tables. Use the owner user (on Neon: the default role).';
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return 'Could not find the database server. Check the host name and your internet.';
  if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || /timeout/i.test(msg)) return 'Could not reach the database server. Check your internet or the server address.';
  if (/self.signed|certificate/i.test(msg)) return 'The database server certificate is not trusted.';
  return msg.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[connection string]');
}

module.exports = { createCloudDb, parseConnectionString, cleanConnectionString, compressJson, decompressJson, SCHEMA_SQL };
