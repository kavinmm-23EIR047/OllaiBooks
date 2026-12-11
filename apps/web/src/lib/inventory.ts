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
): InventoryItem[] {
  const now = new Date().toISOString();
  return inventory.map((item) => {
    if (item.id !== id) return item;
    const delta = direction === 'IN' ? quantity : -quantity;
    return {
      ...item,
      stock: round(Math.max(0, item.stock + delta)),
      movements: [...item.movements, { id: makeId('mov'), date: now, direction, quantity, reason }],
      updatedAt: now,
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
