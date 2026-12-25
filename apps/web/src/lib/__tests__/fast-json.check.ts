// Run: npx tsx src/lib/__tests__/fast-json.check.ts
import assert from 'node:assert/strict';
import { stringifyRecords } from '../fast-json';

const bill = { id: 'a', customer: 'Zoë "Q" \u2028 ₹', note: undefined, items: [{ q: 0.1, x: null }], when: new Date(0) };
const data: Record<string, unknown> = {
  sales: [bill, { id: 'b', total: 1e21, bad: NaN }], products: [], deletedProductIds: ['x', 'y"'], holes: [undefined, null, 3, () => 1],
  shop: { name: 'A', logo: undefined, nested: { a: [1, undefined] } }, taxEnabled: false, taxRate: 0, lastSyncedAt: null, missing: undefined,
};
assert.equal(stringifyRecords(data), JSON.stringify(data));
assert.equal(stringifyRecords(data), JSON.stringify(data), 'second (cached) run is identical');
const changed = { ...data, sales: [{ ...bill, customer: 'New' }, ...(data.sales as object[])] };
assert.equal(stringifyRecords(changed), JSON.stringify(changed), 'an edited copy is written again');
assert.equal(stringifyRecords({}), '{}');
console.log('fast-json: ok');
