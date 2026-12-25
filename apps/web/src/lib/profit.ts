/** Item cost, profit and audit checks, all worked out from the saved records. */
import { live, payRegister, type BusinessBooks, type StaffPayment } from './business-books';
import { expiryState, isLowStock, type InventoryItem } from './inventory';
import { isLiveSale, localDate } from './software-business';

export interface RecipePart { inventoryId: string; name: string; quantity: number }

export interface CostProduct {
  id: string;
  name: string;
  purchasePrice?: number;
  weight?: string;
  variants?: Array<{ name: string }>;
  recipe?: RecipePart[];
}

export interface CostLine {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  variant?: string;
  weight?: string;
  /** Cost of one unit, saved when the bill was made. */
  cost?: number;
}

export interface ProfitSale {
  id: string;
  number: string;
  date: string;
  customer: string;
  phone: string;
  items: CostLine[];
  subtotal: number;
  discount: number;
  taxRate: number;
  gst: number;
  total: number;
  paid: number;
  taxInclusive?: boolean;
  status?: string;
  deletedAt?: string;
}

const round2 = (value: number) => Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;

function grams(text: string | undefined): number {
  const match = String(text || '').toLowerCase().match(/(\d+(?:\.\d+)?)\s*(kgs?|gms?|g|ltrs?|litres?|l|ml)\b/);
  if (!match) return 0;
  return Number(match[1]) * (/^(k|l)/.test(match[2]) ? 1000 : 1);
}

/** A 1 kg cake uses twice the recipe of the 500 g one. Options without a weight count as 1. */
export function sizeFactor(product: CostProduct, line: Pick<CostLine, 'variant' | 'weight'>): number {
  const base = grams(product.variants?.[0]?.name) || grams(product.weight);
  const sold = grams(line.variant) || grams(line.weight);
  return base > 0 && sold > 0 ? sold / base : 1;
}

/** Cost of one sold unit from its recipe, or from the purchase cost. Undefined when neither is known. */
export function unitCost(product: CostProduct | undefined, line: Pick<CostLine, 'variant' | 'weight'>, stock: Map<string, InventoryItem>): number | undefined {
  if (!product) return undefined;
  const recipe = (product.recipe || []).filter(part => part.quantity > 0);
  const base = recipe.length
    ? recipe.reduce((sum, part) => sum + part.quantity * (stock.get(part.inventoryId)?.lastRate || 0), 0)
    : Number(product.purchasePrice) || 0;
  return base > 0 ? round2(base * sizeFactor(product, line)) : undefined;
}

/** Stock used by these bill lines, added up per stock item. */
export function stockUse(lines: CostLine[], products: CostProduct[]): Array<{ inventoryId: string; quantity: number }> {
  const byId = new Map(products.map(product => [product.id, product]));
  const used = new Map<string, number>();
  for (const line of lines) {
    const product = byId.get(line.productId);
    for (const part of product?.recipe || []) {
      if (!(part.quantity > 0)) continue;
      used.set(part.inventoryId, (used.get(part.inventoryId) || 0) + part.quantity * sizeFactor(product!, line) * line.quantity);
    }
  }
  return Array.from(used, ([inventoryId, quantity]) => ({ inventoryId, quantity: Math.round(quantity * 1000) / 1000 })).filter(item => item.quantity > 0);
}

export interface ProfitInput {
  sales: ProfitSale[];
  products: CostProduct[];
  inventory: InventoryItem[];
  purchases: Array<{ purchaseDate: string; totalAmount: number }>;
  salaryPayments: StaffPayment[];
  books: BusinessBooks;
}

/** Cost of goods: what the sold items cost, or everything bought in the period. */
export type CostBasis = 'items' | 'purchases';

export interface ItemProfit { name: string; quantity: number; sales: number; cost: number; profit: number; margin: number }

export interface ProfitReport {
  bills: number;
  /** Sales without GST. */
  sales: number;
  gst: number;
  goodsCost: number;
  wastage: number;
  gross: number;
  expenses: number;
  expensesByCategory: Array<{ category: string; amount: number }>;
  salaries: number;
  net: number;
  /** Share of item sales (0–100) whose cost is known. */
  costKnown: number;
  basis: CostBasis;
  items: ItemProfit[];
}

export function profitReport(input: ProfitInput, from: string, to: string, chosen?: CostBasis): ProfitReport {
  const inside = (date: string) => date >= from && date <= to;
  const stock = new Map(input.inventory.map(item => [item.id, item]));
  const products = new Map(input.products.map(product => [product.id, product]));
  const sales = input.sales.filter(sale => isLiveSale(sale) && inside(localDate(sale.date)));
  const items = new Map<string, ItemProfit>();
  let net = 0; let gst = 0; let itemCost = 0; let knownSales = 0; let lineSales = 0;
  for (const sale of sales) {
    net += sale.total - (sale.gst || 0);
    gst += sale.gst || 0;
    const afterDiscount = sale.subtotal > 0 ? Math.max(0, 1 - (sale.discount || 0) / sale.subtotal) : 1;
    const withoutTax = sale.taxInclusive && sale.gst > 0 ? 1 / (1 + (sale.taxRate || 0) / 100) : 1;
    for (const line of sale.items || []) {
      const product = products.get(line.productId);
      const revenue = line.price * line.quantity * afterDiscount * withoutTax;
      lineSales += revenue;
      const cost = line.cost ?? unitCost(product, line, stock);
      if (cost === undefined) continue;
      knownSales += revenue;
      itemCost += cost * line.quantity;
      const key = product?.id || line.name.trim().toLowerCase();
      const row = items.get(key) || { name: product?.name || line.name, quantity: 0, sales: 0, cost: 0, profit: 0, margin: 0 };
      row.quantity += line.quantity; row.sales += revenue; row.cost += cost * line.quantity;
      items.set(key, row);
    }
  }
  const costKnown = lineSales > 0 ? Math.round((knownSales / lineSales) * 100) : 0;
  const basis: CostBasis = chosen || (costKnown > 0 ? 'items' : 'purchases');
  const bought = input.purchases.filter(purchase => inside(purchase.purchaseDate)).reduce((sum, purchase) => sum + purchase.totalAmount, 0);
  // Bought goods already include what was thrown away, so wastage is separate only for item cost.
  const wastage = basis === 'items' ? input.inventory.reduce((sum, item) => sum + item.movements
    .filter(move => move.waste && move.direction === 'OUT' && inside(localDate(move.date)))
    .reduce((n, move) => n + move.quantity * (move.rate ?? item.lastRate ?? 0), 0), 0) : 0;
  const goodsCost = basis === 'items' ? itemCost : bought;
  const byCategory = new Map<string, number>();
  for (const expense of live(input.books.expenses)) if (inside(expense.date)) byCategory.set(expense.category, (byCategory.get(expense.category) || 0) + expense.amount);
  const expenses = Array.from(byCategory.values()).reduce((sum, amount) => sum + amount, 0);
  const salaries = input.salaryPayments.filter(payment => !payment.deletedAt && inside(payment.paymentDate)).reduce((sum, payment) => sum + payment.amount, 0);
  const gross = net - goodsCost - wastage;
  return {
    bills: sales.length, sales: round2(net), gst: round2(gst), goodsCost: round2(goodsCost), wastage: round2(wastage), gross: round2(gross),
    expenses: round2(expenses),
    expensesByCategory: Array.from(byCategory, ([category, amount]) => ({ category, amount: round2(amount) })).sort((a, b) => b.amount - a.amount),
    salaries: round2(salaries), net: round2(gross - expenses - salaries), costKnown, basis,
    items: Array.from(items.values()).map(row => ({
      ...row, quantity: Math.round(row.quantity * 1000) / 1000, sales: round2(row.sales), cost: round2(row.cost), profit: round2(row.sales - row.cost),
      margin: row.sales > 0 ? Math.round(((row.sales - row.cost) / row.sales) * 100) : 0,
    })).sort((a, b) => b.profit - a.profit),
  };
}

export interface AuditFinding { id: string; level: 'high' | 'check'; title: string; detail: string; examples: string[] }

const GAP_LIMIT = 200;

/** Numbers missing between the first and last bill of each series. */
export function missingBillNumbers(numbers: string[]): string[] {
  const series = new Map<string, { width: number; seen: Set<number> }>();
  for (const number of numbers) {
    const match = String(number).match(/^(.*?)(\d+)$/);
    if (!match || match[2].length > 9) continue;
    const entry = series.get(match[1]) || { width: 0, seen: new Set<number>() };
    entry.width = Math.max(entry.width, match[2].length);
    entry.seen.add(Number(match[2]));
    series.set(match[1], entry);
  }
  const missing: string[] = [];
  for (const [prefix, { width, seen }] of Array.from(series)) {
    const sorted = Array.from(seen).sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i += 1) {
      // A very large jump is a different series (old imported bills), not missing bills.
      if (sorted[i] - sorted[i - 1] > GAP_LIMIT) continue;
      for (let n = sorted[i - 1] + 1; n < sorted[i]; n += 1) missing.push(`${prefix}${String(n).padStart(width, '0')}`);
    }
  }
  return missing;
}

/** Things an owner should look at, for the chosen dates. Stock and unpaid checks are as of today. */
export function auditFindings(input: ProfitInput, from: string, to: string, today: string, money: (value: number) => string): AuditFinding[] {
  const inside = (date: string) => date >= from && date <= to;
  const period = input.sales.filter(sale => inside(localDate(sale.date)));
  const sales = period.filter(isLiveSale);
  const stock = new Map(input.inventory.map(item => [item.id, item]));
  const products = new Map(input.products.map(product => [product.id, product]));
  const findings: AuditFinding[] = [];
  const add = (id: string, level: AuditFinding['level'], title: string, detail: string, list: string[]) => {
    if (list.length) findings.push({ id, level, title: `${list.length} ${title}`, detail, examples: list });
  };

  const expired = input.inventory.flatMap(item => (item.batches || []).filter(batch => batch.quantity > 0 && expiryState(batch.expiry, today) === 'expired').map(batch => `${item.name} ${batch.batchNo || ''} · ${batch.quantity} ${item.unit}`.replace('  ', ' ')));
  add('expired', 'high', 'expired batches in stock', 'Remove them from the shelf and record them as wastage.', expired);
  add('missing', 'high', 'missing bill numbers', 'Bills deleted instead of cancelled leave a gap in the GST series.', missingBillNumbers(period.map(sale => sale.number)));

  const loss: string[] = [];
  for (const sale of sales) for (const line of sale.items || []) {
    const cost = line.cost ?? unitCost(products.get(line.productId), line, stock);
    if (cost !== undefined && cost > line.price) loss.push(`${sale.number} · ${line.name}: sold ${money(line.price)}, cost ${money(cost)}`);
  }
  add('loss', 'high', 'items sold below cost', 'Check the selling price or the recipe cost.', loss);

  const seen = new Map<string, ProfitSale>();
  const repeated: string[] = [];
  for (const sale of [...sales].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!sale.phone) continue;
    const key = `${sale.phone}|${sale.total}|${(sale.items || []).map(line => `${line.name}x${line.quantity}`).join()}`;
    const before = seen.get(key);
    if (before && Date.parse(sale.date) - Date.parse(before.date) < 15 * 60_000) repeated.push(`${before.number} and ${sale.number} · ${sale.customer} · ${money(sale.total)}`);
    seen.set(key, sale);
  }
  add('repeat', 'high', 'possible double bills', 'Same customer, items and amount within 15 minutes.', repeated);

  const cancelled = period.filter(sale => sale.status === 'void' && !sale.deletedAt);
  add('void', 'check', 'cancelled bills', `Worth ${money(cancelled.reduce((sum, sale) => sum + sale.total, 0))}. Check the reasons.`, cancelled.map(sale => `${sale.number} · ${money(sale.total)}`));
  add('discount', 'check', 'bills with more than 20% discount', 'Check who approved them.', sales.filter(sale => sale.subtotal > 0 && sale.discount / sale.subtotal > 0.2).map(sale => `${sale.number} · ${money(sale.discount)} off ${money(sale.subtotal)}`));
  const old = input.sales.filter(sale => isLiveSale(sale) && sale.total - sale.paid > 0.99 && Date.parse(today) - Date.parse(localDate(sale.date)) > 30 * 86_400_000);
  add('unpaid', 'check', 'bills unpaid for over 30 days', `${money(old.reduce((sum, sale) => sum + sale.total - sale.paid, 0))} still to collect.`, old.map(sale => `${sale.number} · ${sale.customer} · ${money(sale.total - sale.paid)}`));
  const overpaid = payRegister(input.books, to.slice(0, 7), input.salaryPayments).filter(row => row.balance < -0.99);
  add('salary', 'check', 'staff paid more than earned', 'Usually an advance. It is not carried to the next month by itself.', overpaid.map(row => `${row.staff.name} · ${money(-row.balance)} extra`));
  add('low', 'check', 'stock items running low', 'Order them before they finish.', input.inventory.filter(isLowStock).map(item => `${item.name} · ${item.stock} ${item.unit} left`));
  return findings;
}
