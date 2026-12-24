/**
 * Readable copies of the shop's data for the desktop "Data" folder:
 *   Documents/OlaiBooks/<Business>/Data/*.csv
 * Each file opens directly in Excel, so the owner can see every bill,
 * product, purchase and stock level without the app. These are copies for
 * viewing; the app's own store and the ZIP backups stay the source of truth.
 */
import type { PurchaseRecord } from './purchase-bill';
import type { InventoryItem } from './inventory';
import { localDate } from './software-business';

interface SaleLike {
  number: string;
  date: string;
  customer: string;
  phone: string;
  items: Array<{ name: string; quantity: number; price: number; unit?: string; hsn?: string; variant?: string }>;
  subtotal: number;
  discount: number;
  gst: number;
  total: number;
  paid: number;
  balanceDue?: number;
  method: string;
  orderType?: string;
  tableNumber?: string;
  customerGstin?: string;
  status?: 'void';
  voidReason?: string;
}

interface ProductLike {
  name: string;
  category: string;
  price: number;
  stock: number;
  stockUnit?: string;
  hsn?: string;
  purchasePrice?: number;
  isArchived?: boolean;
  tracksStock?: boolean;
}

/** File names the desktop app is allowed to write into the Data folder. */
export const LOCAL_DATA_FILE_NAMES = [
  'Sales Bills.csv',
  'Sales Items.csv',
  'Customers.csv',
  'Products.csv',
  'Purchases.csv',
  'Purchase Items.csv',
  'Stock.csv',
] as const;
export type LocalDataFileName = typeof LOCAL_DATA_FILE_NAMES[number];

function cell(value: unknown): string {
  const text = value === undefined || value === null ? '' : String(value);
  // Neutralise spreadsheet formulas (CSV injection) from typed-in names.
  const safe = /^[=+\-@\t\r]/.test(text) && !/^-?\d+(?:\.\d+)?$/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function csv(header: string[], rows: unknown[][]): string {
  // BOM so Excel opens ₹ and Indian-language names correctly.
  return `﻿${[header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}

const money = (n: unknown) => (Number(n) || 0).toFixed(2);
const day = (iso: string | undefined) => (iso ? localDate(String(iso)) || String(iso).slice(0, 10) : '');
const time = (iso: string | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

export function buildLocalDataFiles(data: {
  sales: SaleLike[];
  products: ProductLike[];
  purchases: PurchaseRecord[];
  inventory: InventoryItem[];
}): Record<LocalDataFileName, string> {
  const sales = [...data.sales].sort((a, b) => b.date.localeCompare(a.date));
  const purchases = [...data.purchases].sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));

  const customers = new Map<string, { name: string; phone: string; gstin: string; bills: number; spent: number; due: number; last: string }>();
  for (const s of sales) {
    if (s.status === 'void') continue;
    const key = (s.phone || s.customer || '').trim().toLowerCase();
    if (!key || /^walk-?in/i.test(s.customer || '')) continue;
    const c = customers.get(key) || { name: s.customer, phone: s.phone, gstin: s.customerGstin || '', bills: 0, spent: 0, due: 0, last: '' };
    c.bills += 1;
    c.spent += Number(s.total) || 0;
    c.due += Number(s.balanceDue) || 0;
    if (s.date > c.last) c.last = s.date;
    customers.set(key, c);
  }

  return {
    'Sales Bills.csv': csv(
      ['Bill No', 'Date', 'Time', 'Customer', 'Phone', 'Customer GSTIN', 'Order Type', 'Table', 'Items', 'Subtotal', 'Discount', 'GST', 'Total', 'Paid', 'Balance Due', 'Payment', 'Status'],
      sales.map((s) => [
        s.number, day(s.date), time(s.date), s.customer, s.phone, s.customerGstin || '', s.orderType || '', s.tableNumber || '',
        s.items.reduce((n, it) => n + (Number(it.quantity) || 0), 0),
        money(s.subtotal), money(s.discount), money(s.gst), money(s.total), money(s.paid), money(s.balanceDue), s.method,
        s.status === 'void' ? `Cancelled${s.voidReason ? `: ${s.voidReason}` : ''}` : 'OK',
      ]),
    ),
    'Sales Items.csv': csv(
      ['Bill No', 'Date', 'Item', 'Variant', 'HSN', 'Qty', 'Unit', 'Rate', 'Amount', 'Status'],
      sales.flatMap((s) => s.items.map((it) => [
        s.number, day(s.date), it.name, it.variant || '', it.hsn || '', it.quantity, it.unit || 'pcs',
        money(it.price), money((Number(it.price) || 0) * (Number(it.quantity) || 0)), s.status === 'void' ? 'Cancelled' : 'OK',
      ])),
    ),
    'Customers.csv': csv(
      ['Customer', 'Phone', 'GSTIN', 'Bills', 'Total Spent', 'Balance Due', 'Last Bill'],
      Array.from(customers.values()).sort((a, b) => b.spent - a.spent)
        .map((c) => [c.name, c.phone, c.gstin, c.bills, money(c.spent), money(c.due), day(c.last)]),
    ),
    'Products.csv': csv(
      ['Product', 'Category', 'HSN', 'Selling Price', 'Purchase Price', 'Stock', 'Unit', 'Tracks Stock', 'Archived'],
      [...data.products].sort((a, b) => a.name.localeCompare(b.name)).map((p) => [
        p.name, p.category, p.hsn || '', money(p.price), p.purchasePrice ? money(p.purchasePrice) : '', p.stock, p.stockUnit || 'pcs',
        p.tracksStock === false ? 'No' : 'Yes', p.isArchived ? 'Yes' : 'No',
      ]),
    ),
    'Purchases.csv': csv(
      ['Purchase Date', 'Supplier', 'Bill No', 'Entry', 'Payment', 'Items', 'Total', 'Added to Stock', 'Notes'],
      purchases.map((p) => [
        p.purchaseDate, p.shopName, p.billNumber || '', p.entryMethod === 'upload' ? 'Bill upload' : 'Manual', p.paymentMethod,
        p.items.length, money(p.totalAmount), p.addedToStock ? 'Yes' : 'No', p.notes || '',
      ]),
    ),
    'Purchase Items.csv': csv(
      ['Purchase Date', 'Supplier', 'Bill No', 'Item', 'Qty', 'Unit', 'Rate', 'Amount'],
      purchases.flatMap((p) => p.items.map((it) => [p.purchaseDate, p.shopName, p.billNumber || '', it.name, it.qty, it.unit, money(it.rate), money(it.amount)])),
    ),
    'Stock.csv': csv(
      ['Item', 'Type', 'In Stock', 'Unit', 'Low Stock At', 'Status', 'Last Rate', 'Last Supplier', 'Last Purchase'],
      [...data.inventory].sort((a, b) => a.name.localeCompare(b.name)).map((i) => [
        i.name, i.kind, i.stock, i.unit, i.lowStockAt ?? '',
        i.lowStockAt !== undefined && i.stock <= i.lowStockAt ? 'LOW' : 'OK',
        money(i.lastRate), i.lastSupplier || '', day(i.lastPurchaseDate),
      ]),
    ),
  };
}
