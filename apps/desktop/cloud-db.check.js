const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createCloudDb, parseConnectionString, compressJson, decompressJson } = require('./cloud-db');

// 1. Connection string cleaning (handles Neon `psql '...'`, quotes, whitespace)
const parsedPsql = parseConnectionString("  psql 'postgresql://user:pass@ep-demo-pooler.aws.neon.tech/neondb?sslmode=require&channel_binding=require'  ");
assert.equal(parsedPsql.hostname, 'ep-demo-pooler.aws.neon.tech');
assert.equal(parsedPsql.username, 'user');

// 2. Compression round-trip & size reduction
const sampleSale = {
  id: 'sale-1',
  number: 'INV/26-27/101',
  date: '2026-12-14T10:00:00.000Z',
  customer: 'Walk-in Customer',
  phone: '9876543210',
  items: Array.from({ length: 15 }, (_, i) => ({
    productId: `prod-${i}`,
    name: `Chocolate Truffle Cake ${i + 1}`,
    quantity: 2,
    price: 450,
    gstRate: 5,
  })),
  total: 13500,
  paid: 13500,
  method: 'UPI',
};
const { gz, rawBytes, compressedBytes } = compressJson(sampleSale);
assert.ok(compressedBytes < rawBytes, `expected compressed (${compressedBytes}) < raw (${rawBytes})`);
assert.deepEqual(decompressJson(gz), sampleSale);

// 3. Mock Postgres client: verifies TLS fallback, compressed push, incremental skip, and pull
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'olaibooks-clouddb-'));
try {
  const queries = [];
  const storedRows = { workspaces: [], sales: [], products: [], purchases: [], stock: [], website_orders: [] };
  let connectAttempts = 0;
  let salesClock = 0;

  class MockClient {
    constructor(config) {
      this.config = config;
    }
    async connect() {
      connectAttempts += 1;
      // Simulate cloud pooler cert chain rejection on first strict TLS attempt
      if (this.config.ssl && this.config.ssl.rejectUnauthorized === true) {
        const err = new Error('self-signed certificate in certificate chain');
        err.code = 'SELF_SIGNED_CERT_IN_CHAIN';
        throw err;
      }
    }
    async end() {}
    async query(sql, params = []) {
      queries.push({ sql, params });
      if (sql.includes('AS tables_ready')) {
        return { rows: [{ tables_ready: true, sales_gz: true, ws_gz: true, bill_number_trigger: true }] };
      }
      if (sql.startsWith('INSERT INTO olaibooks.workspaces')) {
        storedRows.workspaces = [{ settings: {}, settings_gz: params[2] }];
        return { rows: [] };
      }
      if (sql.startsWith('INSERT INTO olaibooks.sales')) {
        // params per row: workspace_id, id, ...cols, data_gz; each row ends with now())
        const rowCount = (sql.match(/now\(\)\)/g) || []).length || 1;
        const per = params.length / rowCount;
        for (let r = 0; r < rowCount; r += 1) {
          const rowId = params[r * per + 1];
          const previous = storedRows.sales.find((x) => x.id === rowId);
          salesClock += 1;
          const row = { id: rowId, bill_no: previous?.bill_no || params[r * per + 2], data_gz: params[r * per + per - 1], data: null, updated_at: new Date(Date.UTC(2026, 11, 1) + salesClock * 1000) };
          storedRows.sales = [...storedRows.sales.filter((x) => x.id !== rowId), row];
        }
        return { rows: [] };
      }
      if (sql.startsWith('DELETE FROM olaibooks.sales')) {
        const toDelete = new Set(params[1] || []);
        storedRows.sales = storedRows.sales.filter((r) => !toDelete.has(r.id));
        return { rows: [] };
      }
      if (/FROM olaibooks\.sales WHERE workspace_id=\$1 AND updated_at > \$2/.test(sql)) {
        const since = Date.parse(params[1]);
        return { rows: storedRows.sales.filter((r) => r.updated_at.getTime() > since) };
      }
      if (sql.startsWith('INSERT INTO olaibooks.website_orders')) {
        const gz = params[params.length - 1];
        storedRows.website_orders = [{ id: params[1], data_gz: gz, data: null }];
        return { rows: [] };
      }
      if (sql.startsWith('DELETE FROM olaibooks.website_orders')) {
        const toDelete = new Set(params[1] || []);
        storedRows.website_orders = storedRows.website_orders.filter((r) => !toDelete.has(r.id));
        return { rows: [] };
      }
      if (sql.startsWith('SELECT settings_gz, settings FROM olaibooks.workspaces')) {
        return { rows: storedRows.workspaces };
      }
      const match = sql.match(/SELECT (?:bill_no, )?data_gz, data(?:, updated_at)? FROM olaibooks\.(\w+)/);
      if (match) {
        return { rows: storedRows[match[1]] || [] };
      }
      return { rows: [] };
    }
  }

  const db = createCloudDb({
    dir: tmpDir,
    encrypt: (s) => Buffer.from(s, 'utf8').toString('base64'),
    decrypt: (s) => Buffer.from(s, 'base64').toString('utf8'),
    Client: MockClient,
  });

  (async () => {
    const conn = await db.connect('postgresql://postgres:secret@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true');
    assert.equal(conn.configured, true);
    assert.equal(conn.host, 'aws-0-ap-south-1.pooler.supabase.com');
    assert.ok(connectAttempts >= 2, 'should automatically retry with rejectUnauthorized:false on pooler cert error');

    const sampleWebOrder = {
      id: 'web-order-1',
      orderNumber: 'WEB-1001',
      orderDate: '2026-12-14T11:00:00.000Z',
      total: 1250,
      paymentStatus: 'PAID',
      orderStatus: 'CONFIRMED',
      customer: { name: 'Priya', phone: '9876543210' },
      website: { domain: 'thechocolatemine.in', name: 'The Chocolate Mine' },
      items: [{ name: 'Chocolate Truffle', quantity: 2, unitPrice: 600 }],
    };

    const push1 = await db.push({
      workspaceId: 'tenant-1',
      settings: { shop: { name: 'Demo Bakery' }, taxEnabled: true, taxRate: 5 },
      sales: [sampleSale],
      products: [],
      purchases: [],
      stock: [],
      website_orders: [sampleWebOrder],
      deletedProductIds: [],
      deletedWebsiteOrderIds: [],
    });
    assert.equal(push1.ok, true);
    assert.equal(push1.sent, 2);
    assert.ok(push1.lastStats.compressedBytes < push1.lastStats.rawBytes);

    // Second push with no changes must send 0 records
    const push2 = await db.push({
      workspaceId: 'tenant-1',
      settings: { shop: { name: 'Demo Bakery' }, taxEnabled: true, taxRate: 5 },
      sales: [sampleSale],
      products: [],
      purchases: [],
      stock: [],
      website_orders: [sampleWebOrder],
      deletedProductIds: [],
      deletedWebsiteOrderIds: [],
    });
    assert.equal(push2.sent, 0);

    // Pull must decompress and return exact original sale, website_orders & settings
    const pulled = await db.pull('tenant-1');
    assert.deepEqual(pulled.settings, { shop: { name: 'Demo Bakery' }, taxEnabled: true, taxRate: 5 });
    assert.deepEqual(pulled.sales, [sampleSale]);
    assert.deepEqual(pulled.website_orders, [sampleWebOrder]);

    // Deleting a website order must delete it from olaibooks.website_orders
    await db.push({
      workspaceId: 'tenant-1',
      settings: { shop: { name: 'Demo Bakery' }, taxEnabled: true, taxRate: 5 },
      sales: [sampleSale],
      products: [],
      purchases: [],
      stock: [],
      website_orders: [],
      deletedProductIds: [],
      deletedWebsiteOrderIds: ['web-order-1'],
    });
    const pulledAfterDelete = await db.pull('tenant-1');
    assert.deepEqual(pulledAfterDelete.website_orders, []);

    // 4. Changed-bills-only upload
    const base = {
      workspaceId: 'tenant-1',
      settings: { shop: { name: 'Demo Bakery' }, taxEnabled: true, taxRate: 5 },
      products: [],
      purchases: [],
      stock: [],
      website_orders: [],
      deletedProductIds: [],
      deletedWebsiteOrderIds: ['web-order-1'],
    };
    const sale2 = { ...sampleSale, id: 'sale-2', number: 'INV/26-27/102' };
    const partial = await db.push({ ...base, sales: [sale2], salesChangedOnly: true });
    assert.equal(partial.ok, true);
    assert.equal(partial.sent, 1, 'only the bill that was sent is uploaded');
    // sale-1 was not sent but its fingerprint was kept: a full upload finds nothing new
    const fullAgain = await db.push({ ...base, sales: [sampleSale, sale2] });
    assert.equal(fullAgain.sent, 0);
    // No fingerprints yet for this workspace: a changed-only upload asks for every bill
    const fresh = await db.push({ ...base, workspaceId: 'tenant-2', sales: [sale2], salesChangedOnly: true });
    assert.equal(fresh.ok, false);
    assert.equal(fresh.needFullSales, true);
    // A deleted bill leaves the cloud, and the same id sent again is uploaded again
    const deleted = await db.push({ ...base, sales: [], salesChangedOnly: true, deletedSaleIds: ['sale-2'] });
    assert.equal(deleted.ok, true);
    assert.ok(!storedRows.sales.some((r) => r.id === 'sale-2'));
    const readded = await db.push({ ...base, sales: [sale2], salesChangedOnly: true });
    assert.equal(readded.sent, 1);
    assert.ok(storedRows.sales.some((r) => r.id === 'sale-2'));

    // 5. Download of only the bills changed after salesSince
    const everything = await db.pull('tenant-1');
    assert.equal(everything.sales.length, 2);
    assert.ok(everything.salesCursor, 'a full download returns the newest change time');
    const nothingNew = await db.pull('tenant-1', { salesSince: everything.salesCursor });
    assert.deepEqual(nothingNew.sales, []);
    assert.equal(nothingNew.salesCursor, null);
    assert.equal(nothingNew.products.length, 0, 'other tables still come whole');
    const sale3 = { ...sampleSale, id: 'sale-3', number: 'INV/26-27/103' };
    await db.push({ ...base, sales: [sale3], salesChangedOnly: true });
    const newer = await db.pull('tenant-1', { salesSince: everything.salesCursor });
    assert.deepEqual(newer.sales.map((s) => s.id), ['sale-3']);
    assert.ok(newer.salesCursor > everything.salesCursor);
    // A direct cloud edit changes the readable column, independently of the gzip.
    const edited = storedRows.sales.find((r) => r.id === sampleSale.id);
    edited.bill_no = 'INV/26-27/100';
    edited.updated_at = new Date(Date.UTC(2026, 11, 1) + (++salesClock) * 1000);
    const editedPull = await db.pull('tenant-1', { salesSince: newer.salesCursor });
    assert.equal(editedPull.sales.find((s) => s.id === sampleSale.id).number, edited.bill_no);
    // A stale device may upload other bill changes without reverting the number.
    await db.push({ ...base, sales: [{ ...sampleSale, total: 14000 }], salesChangedOnly: true });
    const afterStalePush = await db.pull('tenant-1');
    assert.equal(afterStalePush.sales.find((s) => s.id === sampleSale.id).number, 'INV/26-27/100');
    assert.equal(afterStalePush.sales.find((s) => s.id === sampleSale.id).total, 14000);
    console.log(`ok  cloud-db: TLS fallback, gzip compression (${push1.lastStats.savedPercent}% saved), delta sync, website_orders & pull restore`);
  })().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  }).finally(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
} finally {
}
