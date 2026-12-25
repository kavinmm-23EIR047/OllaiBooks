import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

type BackupSheet = { name: string; rows: unknown[][] };

function xml(value: unknown): string {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function cell(value: unknown, ref: string): string {
  if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${ref}"><v>${value}</v></c>`;
  if (typeof value === 'boolean') return `<c r="${ref}" t="b"><v>${value ? 1 : 0}</v></c>`;
  const display = typeof value === 'string' && /^data:[^,]+;base64,/i.test(value)
    ? '[File included in complete JSON backup]'
    : typeof value === 'string' ? value.slice(0, 32000) : value == null ? '' : JSON.stringify(value).slice(0, 32000);
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(display)}</t></is></c>`;
}

function columnName(index: number): string {
  let result = '';
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + ((n - 1) % 26)) + result;
  return result;
}

function workbook(sheets: BackupSheet[]): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  const sheetEntries = sheets.map((sheet, index) => {
    const name = sheet.name.slice(0, 31).replace(/[\\/*?:\[\]]/g, ' ');
    const rows = sheet.rows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, colIndex) => cell(value, `${columnName(colIndex)}${rowIndex + 1}`)).join('')}</row>`).join('');
    files[`xl/worksheets/sheet${index + 1}.xml`] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows}</sheetData></worksheet>`);
    return { name, id: index + 1, rel: `rId${index + 1}` };
  });
  files['[Content_Types].xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  files['_rels/.rels'] = strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  files['xl/workbook.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetEntries.map(s => `<sheet name="${xml(s.name)}" sheetId="${s.id}" r:id="${s.rel}"/>`).join('')}</sheets></workbook>`);
  files['xl/_rels/workbook.xml.rels'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetEntries.map(s => `<Relationship Id="${s.rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${s.id}.xml"/>`).join('')}</Relationships>`);
  return zipSync(files, { level: 6 });
}

function rowsFor(name: string, records: unknown[]): BackupSheet {
  const values = records.filter((item) => item && typeof item === 'object') as Record<string, unknown>[];
  const columns = Array.from(new Set(values.flatMap((item) => Object.keys(item))));
  return { name, rows: [columns, ...values.map((item) => columns.map((key) => item[key]))] };
}

function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? '1' : '0';
  return `'${String(typeof value === 'string' ? value : JSON.stringify(value)).replaceAll("'", "''")}'`;
}

function sqlTable(name: string, records: unknown[]): string {
  const safeName = name.replace(/[^a-zA-Z0-9_]/g, '_');
  const rows = records.filter((item) => item && typeof item === 'object') as Record<string, unknown>[];
  const columns = Array.from(new Set(rows.flatMap((item) => Object.keys(item))));
  const definitions = columns.length ? columns.map((key) => `  "${key.replaceAll('"', '""')}" TEXT`).join(',\n') : '  "data" TEXT';
  const inserts = rows.map((row) => `INSERT OR REPLACE INTO "${safeName}" (${columns.map((key) => `"${key.replaceAll('"', '""')}"`).join(', ')}) VALUES (${columns.map((key) => sqlValue(row[key])).join(', ')});`).join('\n');
  return `CREATE TABLE IF NOT EXISTS "${safeName}" (\n${definitions}\n);\n${inserts}`;
}

export function createLocalBackupArchive(data: Record<string, any>): Uint8Array {
  const exportedAt = new Date().toISOString();
  const full = { version: 5, app: 'OlaiBooks', exportedAt, ...data };
  const entities: Record<string, unknown[]> = {
    sales: Array.isArray(data.sales) ? data.sales : [],
    purchases: Array.isArray(data.purchases) ? data.purchases : [],
    products: Array.isArray(data.products) ? data.products : [],
    reminders: Array.isArray(data.reminders) ? data.reminders : [],
    heldOrders: Array.isArray(data.heldOrders) ? data.heldOrders : [],
    salaryPayments: Array.isArray(data.salaryPayments) ? data.salaryPayments : [],
    contracts: Array.isArray(data.contracts) ? data.contracts : [],
    staff: Array.isArray(data.books?.staff) ? data.books.staff : [],
    attendance: Array.isArray(data.books?.staffMonths) ? data.books.staffMonths : [],
    expenses: Array.isArray(data.books?.expenses) ? data.books.expenses : [],
    checklists: Array.isArray(data.books?.sops) ? data.books.sops : [],
    checklistRuns: Array.isArray(data.books?.sopRuns) ? data.books.sopRuns : [],
    pendingWebsiteUpdates: Array.isArray(data.pendingWebsiteUpdates) ? data.pendingWebsiteUpdates : [],
    auditLog: Array.isArray(data.auditLog) ? data.auditLog : [],
  };
  const sheets: BackupSheet[] = Object.entries(entities).map(([key, records]) => rowsFor(key.slice(0, 31), records));
  sheets.unshift({ name: 'Workspace', rows: [['Field', 'Value'], ...Object.entries({ tenantId: data.tenantId, shop: data.shop, taxEnabled: data.taxEnabled, taxRate: data.taxRate, exportedAt })] });
  const dump = [
    '-- OlaiBooks complete offline workspace backup (SQLite compatible)',
    'PRAGMA foreign_keys = OFF;',
    'BEGIN TRANSACTION;',
    sqlTable('sales', entities.sales),
    sqlTable('purchases', entities.purchases),
    sqlTable('products', entities.products),
    sqlTable('reminders', entities.reminders),
    sqlTable('held_orders', entities.heldOrders),
    sqlTable('salary_payments', entities.salaryPayments),
    sqlTable('contracts', entities.contracts),
    sqlTable('staff', entities.staff),
    sqlTable('attendance', entities.attendance),
    sqlTable('expenses', entities.expenses),
    sqlTable('checklists', entities.checklists),
    sqlTable('checklist_runs', entities.checklistRuns),
    sqlTable('pending_website_updates', entities.pendingWebsiteUpdates),
    sqlTable('audit_log', entities.auditLog),
    sqlTable('workspace', [{ tenantId: data.tenantId, shop: data.shop, taxEnabled: data.taxEnabled, taxRate: data.taxRate, exportedAt }]),
    'COMMIT;',
  ].join('\n\n');
  const xlsx = workbook(sheets);
  return zipSync({
    'README.txt': strToU8('OlaiBooks local backup. Open OlaiBooks.xlsx in Excel and OlaiBooks.sql with SQLite. OlaiBooks-data.json is the complete app restore copy. Keep this ZIP on the computer and another device for disaster recovery.'),
    'OlaiBooks-data.json': strToU8(JSON.stringify(full, null, 2)),
    'OlaiBooks.xlsx': xlsx,
    'OlaiBooks.sql': strToU8(dump),
  }, { level: 6 });
}

export function restoreJsonFromLocalArchive(bytes: Uint8Array): Record<string, any> {
  const files = unzipSync(bytes);
  // Older backups: OllaiBooks, and OolaiBooks (the app's name for a short time).
  const json = files['OlaiBooks-data.json'] || files['OolaiBooks-data.json'] || files['OllaiBooks-data.json'] || files['olaibooks-data.json'] || files['oolaibooks-data.json'];
  if (!json) throw new Error('This ZIP does not contain an OlaiBooks data backup.');
  return JSON.parse(strFromU8(json));
}
