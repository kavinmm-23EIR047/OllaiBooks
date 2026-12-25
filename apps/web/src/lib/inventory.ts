/**
 * Inventory = raw materials, parts & tools bought from suppliers (flour, sugar,
 * boxes, piping bags, moulds...). It is kept separate from the sellable
 * Products catalog (cakes, brownies...), so purchase bills never create or
 * change products.
 */
import type { PurchaseRecord } from './purchase-bill';

export type InventoryKind = 'material' | 'part' | 'tool';

export interface InventoryMovement {
  id: string;
  date: string;
  direction: 'IN' | 'OUT';
  quantity: number;
  reason: string;
  purchaseId?: string;
  /** Bill that used this stock (or gave it back when cancelled). */
  saleId?: string;
  /** Thrown away: counted as a loss in Profit. */
  waste?: boolean;
  /** Rate at the time, for the cost of wastage. */
  rate?: number;
}

export interface StockBatch {
  id: string;
  batchNo?: string;
  /** YYYY-MM-DD */
  expiry?: string;
  quantity: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  kind: InventoryKind;
  unit: string;
  stock: number;
  lastRate: number;
  lastSupplier?: string;
  lastPurchaseDate?: string;
  lowStockAt?: number;
  /** Stock with a batch number or expiry. Any other stock is simply not in a batch. */
  batches?: StockBatch[];
  movements: InventoryMovement[];
  createdAt: string;
  updatedAt: string;
}

function round(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 1000) / 1000;
}

function makeId(prefix = 'inv'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function sameName(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export const isLowStock = (item: InventoryItem) => item.lowStockAt !== undefined && item.stock <= item.lowStockAt;

export const EXPIRY_WARNING_DAYS = 30;

export function expiryState(expiry: string | undefined, today: string): 'expired' | 'soon' | 'ok' {
  if (!expiry) return 'ok';
  if (expiry < today) return 'expired';
  return (Date.parse(expiry) - Date.parse(today)) / 86_400_000 <= EXPIRY_WARNING_DAYS ? 'soon' : 'ok';
}

export const batchedStock = (item: InventoryItem) => round((item.batches || []).reduce((sum, batch) => sum + batch.quantity, 0));

/** Takes stock out of the batches that expire first. */
function useBatches(batches: StockBatch[] | undefined, quantity: number): StockBatch[] | undefined {
  if (!batches?.length) return batches;
  let left = quantity;
  return [...batches]
    .sort((a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999'))
    .map((batch) => {
      const taken = Math.min(batch.quantity, left);
      left = round(left - taken);
      return { ...batch, quantity: round(batch.quantity - taken) };
    })
    .filter((batch) => batch.quantity > 0);
}

/** Uses stock for a saved bill. A bill that already used stock is not counted twice. */
export function applySaleToInventory(
  inventory: InventoryItem[],
  sale: { id: string; number: string },
  uses: Array<{ inventoryId: string; quantity: number }>,
): InventoryItem[] {
  const wanted = new Map(uses.map((use) => [use.inventoryId, use.quantity]));
  if (!wanted.size) return inventory;
  const now = new Date().toISOString();
  let changed = false;
  const next = inventory.map((item) => {
    const need = wanted.get(item.id) || 0;
    if (need <= 0 || item.movements.some((m) => m.saleId === sale.id)) return item;
    // Only what was really in stock is taken, so a cancelled bill gives back the right amount.
    const taken = round(Math.min(item.stock, need));
    changed = true;
    return {
      ...item,
      stock: round(item.stock - taken),
      ...(item.batches ? { batches: useBatches(item.batches, taken) } : {}),
      movements: [...item.movements, { id: makeId('mov'), date: now, direction: 'OUT' as const, quantity: taken, reason: `Sold · ${sale.number}${taken < need ? ` (needed ${round(need)}, stock was short)` : ''}`, saleId: sale.id }],
      updatedAt: now,
    };
  });
  return changed ? next : inventory;
}

/** Gives back the stock a cancelled or deleted bill had used. */
export function reverseSaleFromInventory(inventory: InventoryItem[], sale: { id: string; number: string }): InventoryItem[] {
  const now = new Date().toISOString();
  let changed = false;
  const next = inventory.map((item) => {
    const used = round(item.movements.filter((m) => m.saleId === sale.id).reduce((sum, m) => sum + (m.direction === 'OUT' ? m.quantity : -m.quantity), 0));
    if (used <= 0) return item;
    changed = true;
    return {
      ...item,
      stock: round(item.stock + used),
      movements: [...item.movements, { id: makeId('mov'), date: now, direction: 'IN' as const, quantity: used, reason: `Bill cancelled · ${sale.number}`, saleId: sale.id }],
      updatedAt: now,
    };
  });
  return changed ? next : inventory;
}

export function findInventoryItem(items: InventoryItem[], name: string): InventoryItem | undefined {
  return items.find((item) => sameName(item.name, name));
}

/** Adds every purchased line to inventory stock (matching by name). */
export function applyPurchaseToInventory(
  inventory: InventoryItem[],
  record: PurchaseRecord,
): { inventory: InventoryItem[]; updated: number; added: number } {
  const next = [...inventory];
  let updated = 0;
  let added = 0;
  const now = new Date().toISOString();

  for (const line of record.items) {
    const name = line.name.trim();
    if (!name || !(line.qty > 0)) continue;
    const movement: InventoryMovement = {
      id: makeId('mov'),
      date: record.createdAt,
      direction: 'IN',
      quantity: line.qty,
      reason: `Purchase · ${record.shopName}${record.billNumber ? ` (#${record.billNumber})` : ''}`,
      purchaseId: record.id,
    };
    const idx = next.findIndex((item) => sameName(item.name, name));
    if (idx >= 0) {
      const existing = next[idx];
      next[idx] = {
        ...existing,
        stock: round(existing.stock + line.qty),
        ...(line.rate > 0 ? { lastRate: line.rate } : {}),
        lastSupplier: record.shopName,
        lastPurchaseDate: record.purchaseDate,
        movements: [...existing.movements, movement],
        updatedAt: now,
      };
      updated++;
    } else {
      next.push({
        id: makeId(),
        name,
        kind: 'material',
        unit: line.unit || 'pcs',
        stock: round(line.qty),
        lastRate: line.rate > 0 ? line.rate : 0,
        lastSupplier: record.shopName,
        lastPurchaseDate: record.purchaseDate,
        movements: [movement],
        createdAt: now,
        updatedAt: now,
      });
      added++;
    }
  }
  return { inventory: next, updated, added };
}

/** Takes back the stock a deleted purchase had added. */
export function reversePurchaseFromInventory(inventory: InventoryItem[], record: PurchaseRecord): InventoryItem[] {
  const now = new Date().toISOString();
  return inventory.map((item) => {
    const added = item.movements
      .filter((m) => m.purchaseId === record.id && m.direction === 'IN')
      .reduce((sum, m) => sum + m.quantity, 0);
    if (!added) return item;
    return {
      ...item,
      stock: round(Math.max(0, item.stock - added)),
      ...(item.batches ? { batches: useBatches(item.batches, Math.max(0, round(added - Math.max(0, item.stock - batchedStock(item))))) } : {}),
      movements: [
        ...item.movements,
        { id: makeId('mov'), date: now, direction: 'OUT', quantity: added, reason: `Purchase deleted · ${record.shopName}`, purchaseId: record.id },
      ],
      updatedAt: now,
    };
  });
}

/** Records usage (OUT) or a manual top-up (IN) for one item. */
export function adjustInventoryStock(
  inventory: InventoryItem[],
  id: string,
  direction: 'IN' | 'OUT',
  quantity: number,
  reason: string,
  extra: { waste?: boolean; batchNo?: string; expiry?: string } = {},
): InventoryItem[] {
  const now = new Date().toISOString();
  return inventory.map((item) => {
    if (item.id !== id) return item;
    const delta = direction === 'IN' ? quantity : -quantity;
    const batches = direction === 'OUT'
      ? useBatches(item.batches, quantity)
      : extra.batchNo || extra.expiry
        ? [...(item.batches || []), { id: makeId('bat'), quantity, ...(extra.batchNo ? { batchNo: extra.batchNo } : {}), ...(extra.expiry ? { expiry: extra.expiry } : {}) }]
        : item.batches;
    return {
      ...item,
      stock: round(Math.max(0, item.stock + delta)),
      ...(batches ? { batches } : {}),
      movements: [...item.movements, { id: makeId('mov'), date: now, direction, quantity, reason, ...(extra.waste ? { waste: true, rate: item.lastRate } : {}) }],
      updatedAt: now,
    };
  });
}

/** Gives a batch number / expiry to the stock that has none yet, e.g. stock added by a supplier bill. */
export function assignBatch(inventory: InventoryItem[], id: string, batchNo?: string, expiry?: string): InventoryItem[] {
  return inventory.map((item) => {
    const quantity = item.id === id ? round(item.stock - batchedStock(item)) : 0;
    if (quantity <= 0 || (!batchNo && !expiry)) return item;
    return {
      ...item,
      batches: [...(item.batches || []), { id: makeId('bat'), quantity, ...(batchNo ? { batchNo } : {}), ...(expiry ? { expiry } : {}) }],
      updatedAt: new Date().toISOString(),
    };
  });
}

export function createInventoryItem(input: { name: string; kind: InventoryKind; unit: string; stock: number; lastRate: number; lowStockAt?: number }): InventoryItem {
  const now = new Date().toISOString();
  const stock = round(Math.max(0, input.stock));
  return {
    id: makeId(),
    name: input.name.trim(),
    kind: input.kind,
    unit: input.unit || 'pcs',
    stock,
    lastRate: Math.max(0, input.lastRate),
    ...(input.lowStockAt && input.lowStockAt > 0 ? { lowStockAt: input.lowStockAt } : {}),
    movements: stock > 0 ? [{ id: makeId('mov'), date: now, direction: 'IN', quantity: stock, reason: 'Opening stock' }] : [],
    createdAt: now,
    updatedAt: now,
  };
}
