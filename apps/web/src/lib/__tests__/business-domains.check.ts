// Run: sucrase-node apps/web/src/lib/__tests__/business-domains.check.ts
import assert from 'node:assert/strict';
import { BUSINESS_DOMAINS, CATEGORY_DETAILS, domainOf, readDetails, sopTemplates, writeDetails } from '../business-domains';
import { EMPTY_BOOKS, mergeBooks, monthPay, payRegister, sopPeriod, sopStatus, type BusinessBooks, type StaffMember } from '../business-books';
import { adjustInventoryStock, applySaleToInventory, assignBatch, createInventoryItem, expiryState, reverseSaleFromInventory } from '../inventory';
import { auditFindings, missingBillNumbers, profitReport, sizeFactor, stockUse, unitCost, type ProfitInput } from '../profit';
import { BUSINESS_CATEGORY_PRESETS, inferCategoryFromBusinessType, resolveTenantAppConfig } from '../tenant-config';
import { withIncludedGst } from '../gst-utils';
import { businessAnswer, businessCommand } from '../ai-business';

// Five domains cover every business type exactly once.
assert.equal(BUSINESS_DOMAINS.length, 5);
assert.deepEqual(BUSINESS_DOMAINS.flatMap(d => d.categories).sort(), Object.keys(BUSINESS_CATEGORY_PRESETS).sort());
assert.equal(domainOf('pharmacy').id, 'health');
for (const id of Object.keys(BUSINESS_CATEGORY_PRESETS) as Array<keyof typeof CATEGORY_DETAILS>) assert.ok(sopTemplates(id).length >= 3 && CATEGORY_DETAILS[id]);
assert.equal(inferCategoryFromBusinessType('Smartphone shop'), 'electronics');
assert.equal(inferCategoryFromBusinessType('Mobile spares'), 'electronics');
assert.equal(inferCategoryFromBusinessType('Kumar Mart'), 'grocery');
assert.equal(inferCategoryFromBusinessType('Supermarket'), 'grocery');
assert.equal(inferCategoryFromBusinessType('Spa & wellness'), 'salon');
// A client saved before these features keeps their old choices and gets the new ones.
const old = resolveTenantAppConfig({ category: 'bakery', features: { kot: false, tables: true } as any }).config.features;
assert.deepEqual([old.kot, old.tables, old.salary, old.profit, old.batchExpiry], [false, true, true, true, true]);

// Cake details live inside the ordinary note and never lose free text.
const cake = CATEGORY_DETAILS.bakery.booking;
const note = writeDetails({ Weight: '2 kg', 'Message on cake': 'Happy · Birthday' }, 'Deliver by 5: gate 2', cake);
assert.equal(note, 'Message on cake: Happy   Birthday · Weight: 2 kg · Deliver by 5: gate 2');
assert.deepEqual(readDetails(note, cake), { values: { 'Message on cake': 'Happy   Birthday', Weight: '2 kg' }, rest: 'Deliver by 5: gate 2' });
assert.deepEqual(readDetails('Old note: no fields', cake), { values: {}, rest: 'Old note: no fields' });
for (const typed of ['H', 'Ha ', 'Ha p']) assert.equal(readDetails(writeDetails({ Flavour: typed, Weight: '1' }, 'x ', cake), cake).values.Flavour, typed, 'typing spaces is kept');

// Salary
const at = '2026-01-01T00:00:00.000Z';
const ravi: StaffMember = { id: 's1', name: 'Ravi', payType: 'monthly', rate: 31000, createdAt: at };
const anu: StaffMember = { id: 's2', name: 'Anu', payType: 'daily', rate: 500, createdAt: at };
const jan = { id: 's1:2026-01', staffId: 's1', month: '2026-01', days: { '05': 'A', '06': 'H', '07': 'L' } as any, createdAt: at };
const pay = { employeeName: 'ravi', amount: 5000, paymentDate: '2026-01-10', kind: 'advance' as const };
assert.equal(monthPay(ravi, '2026-01', undefined, []).earned, 31000);
const month = monthPay(ravi, '2026-01', jan, [pay, { ...pay, deletedAt: at }, { ...pay, salaryMonth: '2025-12' }]);
assert.deepEqual([month.earned, month.paid, month.advance, month.balance], [29500, 5000, 5000, 24500]);
assert.equal(monthPay({ ...ravi, joinedOn: '2026-01-17' }, '2026-01', undefined, []).earned, 15000, 'joined mid-month');
assert.equal(monthPay({ ...ravi, leftOn: '2025-12-31' }, '2026-01', undefined, []).earned, 0);
assert.equal(monthPay(anu, '2026-01', { ...jan, staffId: 's2', days: { '01': 'P', '02': 'P', '03': 'H' } as any, bonus: 100, deduction: 50 }, []).earned, 1300);

// Merging two devices: the newest record wins, and nothing new returns the same object.
const books: BusinessBooks = { ...EMPTY_BOOKS, staff: [ravi, anu], staffMonths: [jan] };
assert.equal(mergeBooks(books, undefined), books);
assert.equal(mergeBooks(books, JSON.parse(JSON.stringify(books))), books);
assert.equal(mergeBooks(books, { staff: [{ ...ravi, rate: 1, updatedAt: '2026-02-01' }] }).staff.find(s => s.id === 's1')!.rate, 1);
assert.equal(payRegister(books, '2026-01', []).length, 2);

// Checklists
assert.equal(sopPeriod('weekly', '2026-12-27'), '2026-12-21-week');
assert.equal(sopPeriod('weekly', '2026-12-21'), '2026-12-21-week');
const sopBooks: BusinessBooks = { ...EMPTY_BOOKS, sops: [{ id: 'k', title: 'Open', area: 'a', frequency: 'daily', steps: ['x', 'y'], createdAt: at }], sopRuns: [{ id: 'k:2026-01-05', sopId: 'k', period: '2026-01-05', done: ['x', 'y', 'removed step'], createdAt: at }] };
assert.equal(sopStatus(sopBooks, '2026-01-05')[0].complete, true);
assert.equal(sopStatus(sopBooks, '2026-01-06')[0].done, 0, 'a new day starts empty');

// Stock: batches that expire first go out first; a cancelled bill gives stock back once.
let flour = { ...createInventoryItem({ name: 'Maida', kind: 'material', unit: 'kg', stock: 0, lastRate: 40, lowStockAt: 2 }), id: 'maida' };
flour = adjustInventoryStock([flour], 'maida', 'IN', 5, 'a', { batchNo: 'B2', expiry: '2026-03-01' })[0];
flour = adjustInventoryStock([flour], 'maida', 'IN', 3, 'b', { batchNo: 'B1', expiry: '2026-02-01' })[0];
let stock = applySaleToInventory([flour], { id: 'b1', number: '1' }, [{ inventoryId: 'maida', quantity: 4 }]);
assert.equal(stock[0].stock, 4);
assert.deepEqual(stock[0].batches!.map(b => [b.batchNo, b.quantity]), [['B2', 4]]);
assert.equal(applySaleToInventory(stock, { id: 'b1', number: '1' }, [{ inventoryId: 'maida', quantity: 4 }]), stock, 'the same bill is not counted twice');
stock = reverseSaleFromInventory(stock, { id: 'b1', number: '1' });
assert.equal(stock[0].stock, 8);
assert.equal(reverseSaleFromInventory(stock, { id: 'b1', number: '1' }), stock);
const short = applySaleToInventory([{ ...flour, stock: 1, batches: undefined }], { id: 'b2', number: '2' }, [{ inventoryId: 'maida', quantity: 4 }]);
assert.equal(short[0].stock, 0);
assert.equal(reverseSaleFromInventory(short, { id: 'b2', number: '2' })[0].stock, 1, 'only what was taken comes back');
assert.equal(assignBatch(stock, 'maida', 'NEW', '2027-01-01')[0].batches!.at(-1)!.quantity, 4, 'only stock without a batch');
assert.deepEqual(['2026-01-04', '2026-01-05', '2026-02-10', undefined].map(e => expiryState(e, '2026-01-05')), ['expired', 'soon', 'ok', 'ok']);

// Recipe cost scales with cake weight.
const cakeProduct = { id: 'p1', name: 'Black Forest', price: 400, variants: [{ name: '500g', price: 400 }, { name: '1kg', price: 750 }], recipe: [{ inventoryId: 'maida', name: 'Maida', quantity: 0.5 }] };
const pen = { id: 'p2', name: 'Pen', price: 10, purchasePrice: 6 };
const stockMap = new Map([[flour.id, flour]]);
assert.equal(sizeFactor(cakeProduct, { variant: '1kg' }), 2);
assert.equal(unitCost(cakeProduct, { variant: '1kg' }, stockMap), 40);
assert.equal(unitCost({ id: 'z', name: 'z' }, {}, stockMap), undefined);
assert.deepEqual(stockUse([{ productId: 'p1', name: '', quantity: 2, price: 0, variant: '1kg' }], [cakeProduct]), [{ inventoryId: 'maida', quantity: 2 }]);

// Profit
const sale = (over: any) => ({ id: over.number, date: '2026-01-05T06:00:00.000Z', customer: 'Prem', phone: '9876543210', items: [], subtotal: 0, discount: 0, taxRate: 0, gst: 0, total: 0, paid: 0, ...over });
const data: ProfitInput = {
  products: [cakeProduct, pen], inventory: [flour], purchases: [{ purchaseDate: '2026-01-02', totalAmount: 300 }], salaryPayments: [pay],
  sales: [
    sale({ number: 'A-1', items: [{ productId: 'p1', name: 'Black Forest (1kg)', variant: '1kg', quantity: 1, price: 750, cost: 100 }], subtotal: 750, gst: 37.5, taxRate: 5, total: 787.5, paid: 787.5 }),
    sale({ number: 'A-2', items: [{ productId: 'gone', name: 'Custom', quantity: 1, price: 250 }], subtotal: 250, total: 250 }),
    sale({ number: 'A-4', items: [{ productId: 'p2', name: 'Pen', quantity: 1, price: 5 }], subtotal: 5, total: 5, paid: 5 }),
    sale({ number: 'A-5', status: 'void', total: 9999 }),
  ],
  books: { ...books, expenses: [{ id: 'e', date: '2026-01-03', category: 'Rent', amount: 200, method: 'Cash', createdAt: at }, { id: 'e2', date: '2026-01-03', category: 'Rent', amount: 900, method: 'Cash', createdAt: at, deletedAt: at }] },
};
const report = profitReport(data, '2026-01-01', '2026-01-31');
assert.deepEqual([report.bills, report.sales, report.gst, report.goodsCost, report.expenses, report.salaries, report.costKnown, report.basis], [3, 1005, 37.5, 106, 200, 5000, 75, 'items'], 'saved cost is used, void and deleted are ignored');
assert.equal(report.net, 1005 - 106 - 200 - 5000);
assert.equal(profitReport(data, '2026-01-01', '2026-01-31', 'purchases').goodsCost, 300);
const inclusive = profitReport({ ...data, sales: [sale({ number: 'I', items: [{ productId: 'p2', name: 'Pen', quantity: 1, price: 105 }], subtotal: 105, taxInclusive: true, taxRate: 5, gst: 5, total: 105 })] }, '2026-01-01', '2026-01-31');
assert.deepEqual([inclusive.sales, inclusive.items[0].sales, inclusive.items[0].profit], [100, 100, 94], 'GST inside the price is not profit');

// Audit
assert.deepEqual(missingBillNumbers(['26-27/0007', '26-27/0010', 'X1', '26-27/0900']), ['26-27/0008', '26-27/0009']);
const found = auditFindings(data, '2026-01-01', '2026-01-31', '2026-03-10', n => String(n)).map(f => f.id);
assert.deepEqual(found, ['expired', 'missing', 'loss', 'void', 'unpaid']);

// AI assistant
const on = { profit: true, salary: true, sop: true, inventory: true, billing: true };
const products = [cakeProduct, pen, { id: 'p3', name: 'Chocolate Brownie', price: 60 }, { id: 'p4', name: 'Ladoo', price: 500, stockUnit: 'kg' }];
const say = (text: string) => businessCommand(text, data, products, '2026-01-05', on);
const act = (text: string) => say(text)?.action as any;
assert.deepEqual(act('add expense 1,500 for petrol by gpay yesterday'), { type: 'expense', category: 'Gas & fuel', amount: 1500, date: '2026-01-04', method: 'UPI', note: 'petrol' });
assert.equal(act('Ravi absent today').mark, 'A');
assert.equal(act('Paid Ravi 5000 salary').advance, false);
assert.equal(act('give Ravi 2000 advance').advance, true);
assert.equal(act('paid Kumar 5000 salary'), undefined);
assert.deepEqual([act('used 500 g maida').quantity, act('used 500 g maida').direction], [0.5, 'OUT']);
assert.equal(act('wasted 1 kg maida').waste, true);
assert.equal(act('used 50 kg maida'), undefined, 'more than in stock');
const bill = act('Bill 2 black forest 1kg and 3 brownie for Prem Kumar 98765 43210');
assert.deepEqual([bill.customer, bill.phone, bill.lines.map((l: any) => [l.productId, l.quantity, l.price])], ['Prem Kumar', '9876543210', [['p1', 2, 750], ['p3', 3, 60]]]);
assert.equal(act('bill 1.5 kg ladoo').lines[0].quantity, 1.5);
assert.match(say('bill 1 black forest')!.reply, /Which Black Forest/);
assert.match(say('make a bill for 2 unicorn')!.reply, /not in your products/);
for (const question of ['what is ravi salary 5000', 'how much expense 500?', 'bill details of prem', 'show unpaid bills', 'Prem unpaid bills', 'hello']) assert.equal(say(question), null, question);
assert.match(businessAnswer('profit this month', data, '2026-01-31', on)!, /^Loss this month: ₹4,301/);
assert.match(businessAnswer('salary due this month', data, '2026-01-31', on)!, /\| Ravi \| ₹29,500 \| ₹5,000 \| ₹24,500 \|/);
assert.match(businessAnswer('who is absent today', data, '2026-01-05', on)!, /Absent: Ravi/);
assert.match(businessAnswer('any expired stock', data, '2026-02-15', on)!, /B1 \| 3 kg \| 01-02-2026 \(expired\)/);
assert.equal(businessAnswer('profit in 2025', data, '2026-01-31', on), null);
assert.equal(businessAnswer('profit this month', data, '2026-01-31', { ...on, profit: false }), null);

// "Show Inclusive of GST only" hides GST on the printed bill, never in reports.
const hidden = { subtotal: 200, discount: 95, total: 105, gst: 0, taxRate: 5, taxInclusive: true };
assert.equal(withIncludedGst(hidden).gst, 5);
assert.equal(withIncludedGst(hidden).total, 105, 'the customer total never changes');
assert.equal(withIncludedGst({ ...hidden, discount: 200, customisationCharge: 105 }).gst, 5);
for (const same of [{ ...hidden, gst: 4 }, { ...hidden, taxRate: 0 }, { ...hidden, taxInclusive: false }, { ...hidden, websiteOrderId: 'w' }]) assert.equal(withIncludedGst(same), same);
for (const registration of ['composition', 'unregistered']) assert.equal(withIncludedGst(hidden, registration), hidden, 'these sellers do not collect GST');
console.log('business-domains ok');
