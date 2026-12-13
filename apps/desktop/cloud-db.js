/**
 * Optional cloud copy in the shop's OWN Postgres database (Neon, Supabase,
 * RDS, any Postgres). Local data on this computer is always the main copy;
 * with no database configured nothing leaves the laptop.
 *
 * - The connection string is encrypted with the OS key store (Windows DPAPI
 *   via Electron safeStorage) and never handed back to the web page.
 * - Everything lives in the "olaibooks" schema, so it never touches the
 *   company's other tables. Every row carries workspace_id, so several shops
 *   can share one database without seeing each other's rows in the app.
 * - Only rows that changed since the last sync are sent.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

/*
 * For a short time one app version kept the tables in an "oolaibooks" schema.
 * If a shop's database was moved there, it is renamed back: a schema rename
 * moves every table with all of its rows in one step (and views the shop built
 * on them keep working), so nothing synced is lost.
 */
const SCHEMA = 'olaibooks';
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
  updated_at   timestamptz NOT NULL DEFAULT now()
);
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
  data         jsonb NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS sales_workspace_date ON olaibooks.sales (workspace_id, bill_date DESC);
CREATE TABLE IF NOT EXISTS olaibooks.products (
  workspace_id text NOT NULL,
  id           text NOT NULL,
  name         text,
  category     text,
  price        numeric(14,2),
  stock        numeric(14,3),
  unit         text,
  data         jsonb NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
CREATE TABLE IF NOT EXISTS olaibooks.purchases (
  workspace_id  text NOT NULL,
  id            text NOT NULL,
  purchase_date date,
  supplier      text,
  bill_no       text,
  total         numeric(14,2),
  payment       text,
  items         jsonb,
  data          jsonb NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
CREATE TABLE IF NOT EXISTS olaibooks.stock (
  workspace_id text NOT NULL,
  id           text NOT NULL,
  name         text,
  kind         text,
  in_stock     numeric(14,3),
  unit         text,
  last_rate    numeric(14,2),
  data         jsonb NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, id)
);
`;

/** Table → readable columns taken from each record (plus id and the full JSON). */
const TABLES = {
  sales: {
    cols: ['bill_no', 'bill_date', 'customer', 'phone', 'total', 'gst', 'paid', 'payment', 'status', 'items'],
    pick: (s) => [s.number, validDate(s.date), s.customer, s.phone, num(s.total), num(s.gst), num(s.paid), s.method, s.status === 'void' ? 'cancelled' : 'ok', json(s.items)],
  },
  products: {
    cols: ['name', 'category', 'price', 'stock', 'unit'],
    pick: (p) => [p.name, p.category, num(p.price), num(p.stock), p.stockUnit || 'pcs'],
  },
  purchases: {
    cols: ['purchase_date', 'supplier', 'bill_no', 'total', 'payment', 'items'],
    pick: (p) => [validDate(p.purchaseDate), p.shopName, p.billNumber || null, num(p.totalAmount), p.paymentMethod, json(p.items)],
  },
  stock: {
    cols: ['name', 'kind', 'in_stock', 'unit', 'last_rate'],
    pick: (i) => [i.name, i.kind, num(i.stock), i.unit, num(i.lastRate)],
  },
};
const JSON_COLS = new Set(['items']);

function num(v) { const n = Number(v); return Number.isFinite(n) ? n : null; }
function json(v) { return v === undefined ? null : JSON.stringify(v); }
function validDate(v) { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null; }
function hash(v) { return crypto.createHash('sha1').update(JSON.stringify(v)).digest('base64'); }

/** Accepts postgres:// or postgresql:// only; returns a parsed URL or throws a friendly error. */
function parseConnectionString(raw) {
  const text = String(raw || '').trim();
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

function createCloudDb({ dir, encrypt, decrypt, Client = require('pg').Client }) {
  const configFile = path.join(dir, 'cloud-database.json');
  const stateFile = path.join(dir, 'cloud-database-state.json');
  let busy = Promise.resolve();

  const readJson = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
  const writeJson = (file, value) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value));
    fs.renameSync(tmp, file);
  };

  function clientFor(connectionString) {
    const url = parseConnectionString(connectionString);
    // Remote databases always use verified TLS; only a database on this
    // computer may skip it.
    const ssl = isLocalHost(url.hostname) && !/sslmode=require/i.test(url.search) ? false : { rejectUnauthorized: true };
    url.searchParams.delete('sslmode');
    url.searchParams.delete('channel_binding');
    return new Client({ connectionString: url.toString(), ssl, connectionTimeoutMillis: 10000, statement_timeout: 60000, application_name: 'OlaiBooks POS' });
  }

  // A database moved to the "oolaibooks" schema is moved back on the first
  // sync after an update (see SCHEMA_SQL). Checked once per app start.
  let schemaReady = false;
  async function ensureSchema(client) {
    if (schemaReady) return;
    const tables = ['workspaces', ...Object.keys(TABLES)].map((t) => `to_regclass('${SCHEMA}.${t}') IS NOT NULL`).join(' AND ');
    const { rows } = await client.query(`SELECT ${tables} AS ready`);
    if (!rows[0]?.ready) await client.query(SCHEMA_SQL);
    schemaReady = true;
  }

  async function withClient(fn) {
    const config = readJson(configFile, null);
    if (!config?.secret) throw new Error('No cloud database is connected.');
    const client = clientFor(decrypt(config.secret));
    await client.connect();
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
    return { configured: true, host: config.host, database: config.database, connectedAt: config.connectedAt, lastSyncAt: config.lastSyncAt || null, lastError: config.lastError || null };
  }

  /** Tests the connection, creates the tables, then saves the string encrypted. */
  function connect(connectionString) {
    return serial(async () => {
      const url = parseConnectionString(connectionString);
      const client = clientFor(connectionString);
      try {
        await client.connect();
        await client.query(SCHEMA_SQL);
      } catch (error) {
        throw new Error(friendlyError(error));
      } finally {
        await client.end().catch(() => {});
      }
      writeJson(configFile, {
        secret: encrypt(String(connectionString).trim()),
        host: url.hostname,
        database: decodeURIComponent(url.pathname.replace(/^\//, '')) || 'postgres',
        connectedAt: new Date().toISOString(),
      });
      fs.rmSync(stateFile, { force: true }); // first sync sends everything
      return status();
    });
  }

  function disconnect() {
    fs.rmSync(configFile, { force: true });
    fs.rmSync(stateFile, { force: true });
    return { configured: false };
  }

  async function upsert(client, table, workspaceId, records) {
    const { cols, pick } = TABLES[table];
    const all = ['workspace_id', 'id', ...cols, 'data', 'updated_at'];
    for (let start = 0; start < records.length; start += 400) {
      const chunk = records.slice(start, start + 400);
      const params = [];
      const rows = chunk.map((record) => {
        const values = [workspaceId, String(record.id), ...pick(record), JSON.stringify(record)];
        const placeholders = values.map((v, i) => {
          params.push(v);
          const col = all[i];
          return `$${params.length}${col === 'data' || JSON_COLS.has(col) ? '::jsonb' : ''}`;
        });
        return `(${placeholders.join(',')},now())`;
      });
      const updates = all.slice(2).map((c) => `${c}=EXCLUDED.${c}`).join(',');
      await client.query(`INSERT INTO olaibooks.${table} (${all.join(',')}) VALUES ${rows.join(',')} ON CONFLICT (workspace_id,id) DO UPDATE SET ${updates}`, params);
    }
  }

  /**
   * Sends what changed since the last sync. Bills are never deleted from the
   * cloud (audit); products deleted in the app are removed by id.
   */
  function push(input) {
    return serial(async () => {
      const workspaceId = String(input?.workspaceId || '').slice(0, 120);
      if (!workspaceId) throw new Error('Workspace is not ready yet.');
      // A sync record made for another schema name makes this computer send
      // everything once more, so all its rows are surely in this schema.
      const saved = readJson(stateFile, {});
      const state = saved.schema === SCHEMA ? saved : { schema: SCHEMA };
      const seen = state[workspaceId] || {};
      const nextSeen = {};
      const changed = {};
      let count = 0;
      for (const table of Object.keys(TABLES)) {
        const records = Array.isArray(input[table]) ? input[table].filter((r) => r && r.id) : [];
        const tableSeen = seen[table] || {};
        nextSeen[table] = {};
        changed[table] = [];
        for (const record of records) {
          const h = hash(record);
          nextSeen[table][record.id] = h;
          if (tableSeen[record.id] !== h) changed[table].push(record);
        }
        count += changed[table].length;
      }
      const settingsHash = hash(input.settings || {});
      const deleted = Array.isArray(input.deletedProductIds) ? input.deletedProductIds.map(String).slice(-5000) : [];
      const deletedHash = hash(deleted);
      if (!count && seen.settingsHash === settingsHash && seen.deletedHash === deletedHash) {
        return { ok: true, sent: 0, lastSyncAt: status().lastSyncAt };
      }
      try {
        await withClient(async (client) => {
          await client.query('BEGIN');
          try {
            await client.query(
              `INSERT INTO olaibooks.workspaces (workspace_id, shop_name, settings, updated_at) VALUES ($1,$2,$3::jsonb,now())
               ON CONFLICT (workspace_id) DO UPDATE SET shop_name=EXCLUDED.shop_name, settings=EXCLUDED.settings, updated_at=now()`,
              [workspaceId, input.settings?.shop?.name || null, JSON.stringify(input.settings || {})],
            );
            for (const table of Object.keys(TABLES)) await upsert(client, table, workspaceId, changed[table]);
            if (deleted.length) await client.query('DELETE FROM olaibooks.products WHERE workspace_id=$1 AND id = ANY($2::text[])', [workspaceId, deleted]);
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
      state[workspaceId] = { ...nextSeen, settingsHash, deletedHash };
      writeJson(stateFile, state);
      const at = new Date().toISOString();
      const config = readJson(configFile, null);
      if (config) writeJson(configFile, { ...config, lastSyncAt: at, lastError: null });
      return { ok: true, sent: count, lastSyncAt: at };
    });
  }

  /** Everything stored for this workspace, for "Restore from my database". */
  function pull(workspaceId) {
    return serial(() => withClient(async (client) => {
      const id = String(workspaceId || '');
      const ws = await client.query('SELECT settings FROM olaibooks.workspaces WHERE workspace_id=$1', [id]);
      const out = { settings: ws.rows[0]?.settings || null };
      for (const table of Object.keys(TABLES)) {
        const res = await client.query(`SELECT data FROM olaibooks.${table} WHERE workspace_id=$1`, [id]);
        out[table] = res.rows.map((r) => r.data);
      }
      return out;
    }).catch((error) => { throw new Error(friendlyError(error)); }));
  }

  return { status, connect, disconnect, push, pull };
}

function friendlyError(error) {
  const msg = String(error?.message || error || 'Unknown error');
  const code = error?.code;
  if (code === '28P01' || /password authentication failed/i.test(msg)) return 'Wrong user name or password in the connection string.';
  if (code === '3D000') return 'That database name does not exist on the server.';
  if (code === '42501') return 'This database user is not allowed to create tables. Use the owner user (on Neon: the default role).';
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return 'Could not find the database server. Check the host name and your internet.';
  if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || /timeout/i.test(msg)) return 'Could not reach the database server. Check your internet or the server address.';
  if (/self.signed|certificate/i.test(msg)) return 'The database server certificate is not trusted.';
  return msg.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[connection string]');
}

module.exports = { createCloudDb, parseConnectionString, SCHEMA_SQL };
