// Run: sucrase-node apps/web/src/lib/__tests__/bill-pdf.check.ts [folder to save a sample in]
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { buildBillPdf, canMakeBillPdf } from '../bill-pdf';
import { buildSampleSale } from '../print-documents';

const shop = { name: 'Sri Cafe', phone: '9876543210', address: '12 Main Road, Coimbatore', gstin: '33ABCDE1234F1Z5', state: 'Tamil Nadu', upiId: 'cafe@upi' };
const sale = { ...buildSampleSale(5), date: '2026-12-24T06:30:00.000Z' };

async function main() {
  const first = await buildBillPdf(sale, shop);
  await new Promise(resolve => setTimeout(resolve, 1100));
  const second = await buildBillPdf(sale, shop);
  assert.ok(first);
  assert.ok(Buffer.from(first.base64, 'base64').toString('latin1').startsWith('%PDF-'));
  assert.equal(first.filename, 'INV-PREVIEW-001.pdf');
  // Same bill, same bytes: the gateway then treats a retry as a retry, not as a new message.
  assert.equal(first.base64, second?.base64);
  // Tamil has no letters in the PDF font, so those bills go as text.
  assert.equal(canMakeBillPdf({ ...sale, customer: 'பிரியா' }, shop), false);
  assert.equal(await buildBillPdf(sale, { ...shop, name: 'ஸ்ரீ கஃபே' }), null);
  if (process.argv[2]) writeFileSync(`${process.argv[2]}/sample-gst.pdf`, Buffer.from(first.base64, 'base64'));
  console.log('bill-pdf checks passed');
}
void main();
