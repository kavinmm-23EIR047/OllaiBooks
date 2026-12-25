// Regression check for the DMart Motera bill (₹1095.85, 12 items / 13 qty)
// that previously showed "PASS · Total Matched" at ₹5.
// Run: npx tsx src/lib/__tests__/purchase-bill.dmart.check.ts
import assert from 'node:assert/strict';
import { paperSpan, parsePurchaseTextHeuristic, verifyAgainstPrinted, reconcilePurchaseItems } from '../purchase-bill';

const header = [
  'AVENUE SUPERMARTS LTD',
  'DMart Motera',
  'City Gold Multiplex Compound, Motera, Ahmedabad 380005',
  'GSTIN 24AACCA8432H1ZQ',
  'Bill No: 12345678 Bill Dt: 05/12/2026',
  'HSN Particulars Qty N/Rate Value',
];
const rows: Array<[string, string, number, number, number]> = [
  ['0713', 'Safal Green Peas 1kg', 1, 155, 155],
  ['1101', 'Uttam Maida 1kg', 2, 42, 84],
  ['1509', 'Figaro Olive Oil 200ml', 1, 215, 215],
  ['0803', 'Santosh Banana W 200g', 1, 27, 27],
  ['4602', 'Rattan Gift Box', 1, 99, 99],
  ['4820', 'PU Cover Notebook', 1, 161.85, 161.85],
  ['2106', 'Talod Dhokla Mix', 1, 59.5, 59.5],
  ['1512', 'Saffola Classic', 1, 149, 149],
  ['2712', 'Vaseline', 1, 22.5, 22.5],
  ['3307', 'Odonil', 1, 39, 39],
  ['7326', 'Mesh Wire Pencil Holder', 1, 45, 45],
  ['3924', 'Plastic Wiper', 1, 39, 39],
];
// 12 rows, 13 qty (Maida ×2) — matches the printed summary.
const footer = ['Items: 12 Qty: 13 1095.85', 'Card Payment : 1095.85', 'GST Breakup CGST 2.5% 10.20'];
const f = (n: number) => n.toFixed(2);

function check(label: string, lines: string[]) {
  const out = parsePurchaseTextHeuristic(lines, 'dmart.jpg');
  const items = reconcilePurchaseItems(out.items, out.printed?.total ?? 0).items;
  const v = verifyAgainstPrinted(items, out.printed);
  assert.equal(out.shopName, 'DMart (Avenue Supermarts Ltd)', `${label}: supplier`);
  assert.equal(out.printed?.total, 1095.85, `${label}: printed total`);
  assert.equal(out.printed?.itemCount, 12, `${label}: printed items`);
  assert.equal(out.printed?.qtyTotal, 13, `${label}: printed qty`);
  assert.equal(out.paymentMethod, 'Card', `${label}: payment`);
  assert.equal(items.length, 12, `${label}: rows read ${items.map((i) => i.name).join(' | ')}`);
  const maida = items.find((i) => /maida/i.test(i.name))!;
  assert.deepEqual([maida.qty, maida.rate, maida.amount], [2, 42, 84], `${label}: maida columns`);
  const oil = items.find((i) => /olive/i.test(i.name))!;
  assert.equal(oil.unit, 'pcs', `${label}: pack size is not the unit`);
  assert.match(oil.name, /200ml/, `${label}: pack size kept in name`);
  assert.equal(v.status, 'pass', `${label}: ${v.reasons.join(' ')}`);
  console.log(`ok  ${label}`);
}

// 1. Rows kept intact (what word-position row rebuilding produces).
check('row-aligned OCR', [...header, ...rows.map(([c, n, q, r, a]) => `${c} ${n} ${q} ${f(r)} ${f(a)}`), ...footer]);

// 2. OCR split the price columns onto their own lines (the bug in the screenshot).
const split: string[] = [];
rows.forEach(([c, n, q, r, a]) => { split.push(`${c} ${n} ${q}`); split.push(`${f(r)} ${f(a)}`); });
check('split-column OCR', [...header, ...split, ...footer]);

// 3. The broken reading from the screenshot must NOT pass.
const broken = parsePurchaseTextHeuristic([...header, ...rows.slice(0, 4).map(([c, n, q]) => `${c} ${n} ${q}`), ...footer], 'dmart.jpg');
const bv = verifyAgainstPrinted(broken.items, broken.printed);
assert.notEqual(bv.status, 'pass');
console.log('ok  partial read fails verification:', bv.reasons.join(' '));

// 4. No printed total at all → unverified, never PASS.
assert.equal(verifyAgainstPrinted([{ name: 'X', qty: 1, amount: 5 }], null).status, 'unverified');
console.log('ok  no printed total is unverified');

// Dashed lines printed across a receipt are not the edge of the paper (a bill lost its top half).
const receipt = Array(453).fill(0.9);
for (const y of [185, 210, 399]) receipt[y] = 0.37;
assert.deepEqual(paperSpan(receipt, true), [0, 453]);
// Paper on a dark table is still cut out, with its printed lines inside.
const onTable = Array(400).fill(0.05).fill(0.9, 80, 330); onTable[200] = 0.1; onTable[20] = 0.6;
assert.deepEqual(paperSpan(onTable, true), [80, 330]);
assert.deepEqual(paperSpan(onTable), [80, 330]);
assert.equal(paperSpan(Array(50).fill(0.1)), null);
console.log('ok  printed lines do not cut the bill');
