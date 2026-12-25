// Run: npx tsx src/lib/__tests__/connectivity.check.ts
import assert from 'node:assert/strict';
import { checkConnectivity } from '../connectivity';

let server: number | 'down' = 200;
let site = true;
globalThis.fetch = (async (url: string) => {
  if (url.endsWith('/health')) { if (server === 'down') throw new TypeError('Failed to fetch'); return new Response('', { status: server }); }
  if (!site) throw new TypeError('Failed to fetch');
  return new Response('');
}) as any;

async function main() {
  const api = 'https://api.test/api/v1/';
  assert.deepEqual(await checkConnectivity(api), { internet: true, server: true });
  server = 503; // suspended or restarting: the reported "always offline"
  assert.deepEqual(await checkConnectivity(api), { internet: true, server: false });
  server = 'down'; // asleep: no answer in time
  assert.deepEqual(await checkConnectivity(api), { internet: true, server: false });
  site = false;
  assert.deepEqual(await checkConnectivity(api), { internet: false, server: false });
  console.log('connectivity checks passed');
}
main().catch((error) => { console.error(error); process.exit(1); });
