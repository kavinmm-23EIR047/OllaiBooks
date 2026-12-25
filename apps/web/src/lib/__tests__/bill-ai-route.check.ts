// Purchase bill route: our own bill AI and the vision model back each other up.
// Run: npx tsx src/lib/__tests__/bill-ai-route.check.ts
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { NextRequest } from 'next/server';
import { GET, POST } from '../../app/api/purchase-extract/route';

const KEY = 'test-key-0123456789';
let ownStatus = 200;
let ownDelay = 0;
let ownTotal = 140;
let ownTax: number | null = null;
let ownDrops = 0;
let woken = 0;
let visionDelay = 0;
let visionBill: unknown = null;
let seen: { key?: string; body: string } = { body: '' };

const read = async (req: IncomingMessage) => { const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer); return Buffer.concat(parts).toString('latin1'); };
const server = createServer(async (req, res) => {
  const body = await read(req);
  if (req.url === '/health') { woken += 1; res.end('{}'); return; }
  res.setHeader('Content-Type', 'application/json');
  if (req.url === '/v1/extract') {
    seen = { key: req.headers['x-api-key'] as string, body };
    await new Promise((r) => setTimeout(r, ownDelay));
    if (ownDrops > 0) { ownDrops -= 1; res.statusCode = 502; res.end(''); return; }
    res.statusCode = ownStatus;
    const v = (value: unknown) => ({ value });
    res.end(JSON.stringify(ownStatus !== 200 ? { detail: 'Missing or wrong X-API-Key' } : {
      document_type: 'invoice',
      fields: { vendor_name: v('Super Mart'), invoice_number: v('178240'), invoice_date: v('2026-04-22'), total: v(ownTotal), tax: v(ownTax) },
      line_items: [{ description: 'Amul Milk', quantity: 2, unit_price: 50, amount: 100 }, { description: 'Bread', quantity: 1, unit_price: 40, amount: 40 }],
    }));
  } else {
    await new Promise((r) => setTimeout(r, visionDelay));
    res.statusCode = visionBill ? 200 : 500;
    res.end(JSON.stringify(visionBill ? { choices: [{ message: { content: JSON.stringify(visionBill) } }] } : { message: 'vision down' }));
  }
});

const send = async (body: unknown) => {
  const res = await POST(new NextRequest('http://localhost/api/purchase-extract', { method: 'POST', body: JSON.stringify(body) }));
  return { status: res.status, json: await res.json() };
};
const image = { imageDataUrl: 'data:image/png;base64,aGVsbG8=', fileName: 'bill.png' };
const pdf = { pdfDataUrl: 'data:application/pdf;base64,JVBERi0=', fileName: 'bill.pdf' };

server.listen(0, '127.0.0.1', async () => {
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    for (const name of ['BILL_API_URL', 'BILL_API_KEY', 'NVIDIA_NIM_API_KEY', 'NVIDIA_API_KEY', 'NVIDIA_VISION_MODEL']) delete process.env[name];
    let r = await send(image);
    assert.equal(r.status, 503);
    assert.match(r.json.reason, /not configured/); // desktop apps rely on this wording to try the hosted URL

    process.env.BILL_API_URL = `${base}/`;
    process.env.BILL_API_KEY = `billing:${KEY}`;
    assert.equal((await GET()).status, 204);
    assert.equal(woken, 1);
    r = await send(image);
    assert.equal(r.json.provider, 'OlaiBooks Bill AI');
    assert.equal(r.json.data.shop_name, 'Super Mart');
    assert.equal(r.json.data.items.length, 2);
    assert.deepEqual(r.json.issues, []);
    assert.equal(seen.key, KEY);
    assert.match(seen.body, /filename="bill\.png"/);
    assert.match(seen.body, /name="document_type"\s+invoice/);
    assert.match(seen.body, /hello/);
    assert.equal((await send(pdf)).json.data.bill_total, 140);
    assert.match(seen.body, /application\/pdf/);

    // Sums do not match: the bill is still returned, with the problem listed for the person.
    ownTotal = 999;
    r = await send(image);
    assert.equal(r.json.extracted, true);
    assert.match(r.json.issues[0].message, /Total mismatch/);

    // GST printed below the rows is part of the total, not a mistake.
    ownTotal = 142.8; ownTax = 2.8;
    r = await send(image);
    assert.deepEqual(r.json.issues, []);
    assert.equal(r.json.data.tax_added, 2.8);
    ownTotal = 140; // rows already include the tax
    assert.equal((await send(image)).json.data.tax_added, null);
    ownTax = null;

    // The server restarted while reading: asked again.
    ownDrops = 1;
    assert.equal((await send(image)).json.data.bill_total, 140);
    ownTotal = 999;

    process.env.NVIDIA_NIM_API_KEY = 'nim-test';
    process.env.NVIDIA_NIM_BASE_URL = base;
    r = await send(image); // vision down
    assert.equal(r.json.provider, 'OlaiBooks Bill AI');

    // Vision is stuck: our answer is not held back until its time limit.
    visionDelay = 15000;
    const waited = Date.now();
    assert.equal((await send(image)).json.provider, 'OlaiBooks Bill AI');
    assert.ok(Date.now() - waited < 6000);
    visionDelay = 0;

    // Our server is asleep: the vision answer comes back without waiting for it.
    visionBill = { shop_name: 'V', date: '2026-04-22', bill_total: 5, items: [{ name: 'x', qty: 1, rate: 5, amount: 5 }] };
    ownDelay = 3000;
    const started = Date.now();
    r = await send(image);
    assert.equal(r.json.data.shop_name, 'V');
    assert.ok(Date.now() - started < 2000);

    ownDelay = 0; ownStatus = 401; visionBill = null;
    r = await send(image);
    assert.equal(r.status, 502);
    assert.match(r.json.reason, /X-API-Key/, 'our own problem is shown first');
    assert.ok(r.json.errors.some((e: string) => /X-API-Key/.test(e)));
    assert.ok(!JSON.stringify(r.json).includes(KEY));
    console.log('bill-ai-route: all checks passed');
    server.closeAllConnections();
    server.close();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
});
