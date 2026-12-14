// Run: npx tsx src/lib/__tests__/bill-series.check.ts
import assert from 'node:assert/strict';
import { DEFAULT_BILL_SERIES, financialYearStart, nextBillNumber, seriesFromLastBill } from '../bill-series';

const d = (s: string) => new Date(`${s}T10:00:00`);
assert.equal(financialYearStart(d('2026-12-13')), 2026);
assert.equal(financialYearStart(d('2027-03-31')), 2026);
assert.equal(financialYearStart(d('2027-04-01')), 2027);

// Default series: restarts at 1 on 1 April.
const bills = ['INV/26-27/1', 'INV/26-27/2', 'INV/26-27/7', 'INV-261213-001'].map((number) => ({ number, date: '2026-12-10T10:00:00' }));
assert.equal(nextBillNumber(DEFAULT_BILL_SERIES, bills, d('2026-12-13')), 'INV/26-27/8');
assert.equal(nextBillNumber(DEFAULT_BILL_SERIES, bills, d('2027-03-31')), 'INV/26-27/8');
assert.equal(nextBillNumber(DEFAULT_BILL_SERIES, bills, d('2027-04-01')), 'INV/27-28/1');

// Continue an old software's series in its exact format.
const cases: Array<[string, string, string]> = [
  ['BP/26-27/01532', 'BP/26-27/01533', 'BP/27-28/00001'],
  ['INV/2026-27/245', 'INV/2026-27/246', 'INV/2027-28/1'],
  ['A2627-0099', 'A2627-0100', 'A2728-0001'],
  ['26/27/77', '26/27/78', '27/28/1'],
  ['1532', '1533', '1'],
  ['B-77-X', 'B-78-X', 'B-1-X'],
];
for (const [last, next, april] of cases) {
  const r = seriesFromLastBill(last, d('2026-12-13'));
  assert.ok(!('error' in r), last);
  if ('error' in r) continue;
  assert.equal(r.next, next, `${last} -> next`);
  // Bills made after switching keep counting from the old number.
  const made = [{ number: next, date: '2026-12-13T11:00:00' }];
  assert.equal(nextBillNumber(r.series, made, d('2026-12-14')), next.replace(/\d+(\D*)$/, (m, t) => String(Number(m.replace(/\D+$/, '')) + 1).padStart(m.replace(/\D+$/, '').length, '0') + t), `${last} continues`);
  assert.equal(nextBillNumber(r.series, made, d('2027-04-01')), april, `${last} -> 1 April`);
}
assert.ok('error' in seriesFromLastBill('ABC'));

// Continuous numbering when resetOnApril1 is disabled vs enabled.
const continuousSeries = { format: 'INV/{FY}/{N}', pad: 1, resetOnApril1: false };
const fy26Bills = [{ number: 'INV/26-27/150', date: '2027-03-31T15:00:00' }];
assert.equal(nextBillNumber(continuousSeries, fy26Bills, d('2027-04-01')), 'INV/27-28/151', 'continues across April 1 when resetOnApril1 is false');
assert.equal(nextBillNumber({ ...continuousSeries, resetOnApril1: true }, fy26Bills, d('2027-04-01')), 'INV/27-28/1', 'resets to 1 on April 1 when resetOnApril1 is true');

console.log('ok  bill series: FY reset on 1 April, continuous option, continues old formats');
