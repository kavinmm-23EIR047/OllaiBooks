/* Run: sucrase-node or npx tsx src/lib/__tests__/cloud-db-route.check.ts (from apps/web) */
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { Pool } from 'pg';

process.env.NEXT_PUBLIC_API_URL = 'http://api.test/api/v1';

// Fake shop databases: host -> workspaces stored there.
const databases: Record<string, string[]> = { 'db-a.test': ['tenant-a'], 'db-b.test': ['tenant-b'] };
(Pool.prototype as any).query = async function (sql: string, params?: string[]) {
  const host = new URL((this as any).options.connectionString).hostname;
  return { rows: /FROM olaibooks\.workspaces WHERE/.test(sql) && databases[host].includes(params![0]) ? [{ ok: 1 }] : [] };
};

// Fake main API: what each account has saved.
let accounts: Record<string, { url?: string; disconnected?: boolean }> = {};
let apiDown = false;
globalThis.fetch = (async (_url: string, init: any) => {
  if (apiDown) throw new Error('asleep');
  const tenant = init.headers['x-tenant-id'];
  if (init.method === 'PUT') accounts[tenant] = { url: JSON.parse(init.body).connectionString };
  if (init.method === 'DELETE') accounts[tenant] = { disconnected: true };
  const saved = accounts[tenant] || {};
  return Response.json({ configured: Boolean(saved.url), connectionString: saved.url, disconnected: saved.disconnected });
}) as any;

const A = 'postgresql://u:p@db-a.test/shop';
const B = 'postgresql://u:p@db-b.test/shop';

async function main() {
  const { POST } = await import('../../app/api/cloud-db/route');
  /** One Chrome profile with its own cookies. */
  const chrome = () => {
    const jar = new Map<string, string>();
    const send = async (tenant: string | null, body: object) => {
      const res = await POST(new NextRequest('http://web.test/api/cloud-db', {
        method: 'POST',
        headers: {
          cookie: Array.from(jar).map(([k, v]) => `${k}=${v}`).join('; '),
          ...(tenant ? { authorization: 'Bearer t', 'x-tenant-id': tenant } : {}),
        },
        body: JSON.stringify(body),
      }));
      for (const c of res.cookies.getAll()) { if (c.value) jar.set(c.name, c.value); else jar.delete(c.name); }
      return res.json();
    };
    return { status: (t: string) => send(t, { action: 'status' }), send };
  };

  // The old browser-wide cookie, as live clients have it now (set without a workspace).
  const oldChrome = chrome();
  await oldChrome.send(null, { action: 'connect', connectionString: A });
  accounts = {}; // the admin save erased the account copy

  assert.equal((await chrome().status('tenant-a')).configured, false, 'reported bug: new Chrome finds nothing');
  assert.equal((await oldChrome.status('tenant-b')).configured, false, 'another client must not get tenant A database');
  assert.equal(accounts['tenant-b'], undefined);
  assert.equal((await oldChrome.status('tenant-a')).host, 'db-a.test', 'old Chrome keeps working');
  assert.equal(accounts['tenant-a'].url, A, 'and repairs the account');
  assert.equal((await chrome().status('tenant-a')).host, 'db-a.test', 'new Chrome now connects by itself');

  // Two clients in one Chrome each keep their own database.
  await oldChrome.send('tenant-b', { action: 'connect', connectionString: B });
  assert.equal((await oldChrome.status('tenant-a')).host, 'db-a.test');
  assert.equal((await oldChrome.status('tenant-b')).host, 'db-b.test');

  // API asleep: a new Chrome is told to retry, a connected one keeps working.
  apiDown = true;
  const waiting = await chrome().status('tenant-a');
  assert.deepEqual([waiting.configured, waiting.retry], [false, true]);
  assert.equal((await oldChrome.status('tenant-a')).configured, true);
  apiDown = false;

  // Disconnect is respected: another browser's cookie does not link it again.
  const second = chrome();
  await second.status('tenant-a');
  await oldChrome.send('tenant-a', { action: 'disconnect' });
  await second.status('tenant-a');
  assert.equal(accounts['tenant-a'].url, undefined);
  assert.equal((await oldChrome.status('tenant-a')).configured, false);
  console.log('cloud-db route checks passed');
}
main().catch((error) => { console.error(error); process.exit(1); });
