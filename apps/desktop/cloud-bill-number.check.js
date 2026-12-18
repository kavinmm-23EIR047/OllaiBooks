const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createCloudDb, decompressJson } = require('./cloud-db');

async function check() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'olaibooks-bill-number-'));
  let row;
  class Client {
    async connect() {}
    async end() {}
    async query(sql, params = []) {
      if (sql.startsWith('INSERT INTO olaibooks.sales')) {
        if (row) assert.match(sql, /bill_no=COALESCE\(NULLIF\(sales\.bill_no, ''\), EXCLUDED\.bill_no\)/);
        row = {
          bill_no: row?.bill_no || params[2],
          data_gz: params[params.length - 1],
          updated_at: new Date(),
        };
      }
      if (sql.includes('FROM olaibooks.sales WHERE')) return { rows: row ? [row] : [] };
      if (sql.startsWith('SELECT settings_gz, settings FROM')) return { rows: [] };
      return { rows: [] };
    }
  }
  try {
    const db = createCloudDb({ dir, Client, encrypt: s => s, decrypt: s => s });
    await db.connect('postgresql://user:pass@localhost/demo');
    const base = { workspaceId: 'test', products: [], purchases: [], stock: [], website_orders: [] };
    const sale = { id: 'one', number: 'S-2627-03112', date: '2026-12-18T10:00:00Z', total: 610 };
    await db.push({ ...base, sales: [sale] });
    row.bill_no = 'S-2627-03110';
    assert.equal(decompressJson(row.data_gz).number, 'S-2627-03112');
    assert.equal((await db.pull('test')).sales[0].number, 'S-2627-03110');
    await db.push({ ...base, sales: [{ ...sale, total: 611 }], salesChangedOnly: true });
    const downloaded = (await db.pull('test')).sales[0];
    assert.equal(downloaded.number, 'S-2627-03110');
    assert.equal(downloaded.total, 611);
    console.log('ok  cloud bill number edits survive downloads and stale uploads');
  } finally {
    for (const name of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, name));
    fs.rmdirSync(dir);
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
