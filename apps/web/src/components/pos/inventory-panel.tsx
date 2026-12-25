'use client';

import * as React from 'react';
import { AlertTriangle, Boxes, History, Minus, Plus, Search, Trash2, Wrench, X } from 'lucide-react';
import {
  adjustInventoryStock,
  assignBatch,
  createInventoryItem,
  expiryState,
  findInventoryItem,
  isLowStock as isLow,
  type InventoryItem,
} from '@/lib/inventory';
import { localDate } from '@/lib/software-business';
import { ListPagination, useListPage } from '@/components/pos/list-pagination';
import { ask } from '@/components/ui/ask';

interface InventoryPanelProps {
  inventory: InventoryItem[];
  money: (value: number) => string;
  onChange: (next: InventoryItem[], auditSummary: string) => Promise<void> | void;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, detail?: string) => void;
  /** Batch numbers and expiry dates (pharmacy, food, grocery). */
  trackExpiry?: boolean;
}

const UNIT_OPTIONS = ['pcs', 'kg', 'g', 'L', 'ml', 'box', 'pack', 'dozen'];

type StockAction = 'IN' | 'OUT' | 'WASTE' | 'COUNT';
const ACTION_LABEL: Record<StockAction, string> = { IN: 'Add stock', OUT: 'Use', WASTE: 'Wastage', COUNT: 'Stock count' };

export function InventoryPanel({ inventory, money, onChange, onNotify, trackExpiry = false }: InventoryPanelProps) {
  const [query, setQuery] = React.useState('');
  const [addOpen, setAddOpen] = React.useState(false);
  const [adjusting, setAdjusting] = React.useState<{ item: InventoryItem; direction: StockAction } | null>(null);
  const [historyFor, setHistoryFor] = React.useState<InventoryItem | null>(null);

  const [form, setForm] = React.useState({ name: '', unit: 'pcs', stock: '', rate: '', lowStockAt: '' });
  const [adjQty, setAdjQty] = React.useState('');
  const [adjReason, setAdjReason] = React.useState('');
  const [batch, setBatch] = React.useState({ batchNo: '', expiry: '' });
  const [filter, setFilter] = React.useState<'all' | 'low' | 'expiry'>('all');
  const today = localDate(new Date());
  const nearExpiry = React.useCallback((item: InventoryItem) => (item.batches || []).filter((b) => expiryState(b.expiry, today) !== 'ok'), [today]);
  const openAction = (item: InventoryItem, direction: StockAction) => { setAdjQty(''); setAdjReason(''); setBatch({ batchNo: '', expiry: '' }); setAdjusting({ item, direction }); };

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return inventory
      .filter((i) => filter === 'all' || (filter === 'low' ? isLow(i) : nearExpiry(i).length > 0))
      .filter((i) => !q || i.name.toLowerCase().includes(q) || (i.lastSupplier || '').toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [inventory, query, filter, nearExpiry]);
  const pagination = useListPage(visible.length, `${filter}|${query}`, 50);

  const stats = React.useMemo(() => ({
    total: inventory.length,
    low: inventory.filter(isLow).length,
    expiring: inventory.filter((i) => nearExpiry(i).length > 0).length,
    value: inventory.reduce((s, i) => s + i.stock * (i.lastRate || 0), 0),
  }), [inventory, nearExpiry]);

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return;
    if (findInventoryItem(inventory, name)) {
      onNotify('warning', 'Item already in inventory', `${name} exists — use “Add stock” on it instead.`);
      return;
    }
    const item = createInventoryItem({
      name,
      kind: 'material',
      unit: form.unit,
      stock: Number(form.stock) || 0,
      lastRate: Number(form.rate) || 0,
      lowStockAt: Number(form.lowStockAt) || undefined,
    });
    await onChange([item, ...inventory], `Inventory item added: ${name}`);
    setForm({ name: '', unit: 'pcs', stock: '', rate: '', lowStockAt: '' });
    setAddOpen(false);
  };

  const submitAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjusting) return;
    const qty = Number(adjQty);
    const { direction } = adjusting;
    // The stock may have changed (a bill or a sync) while this window was open.
    const item = inventory.find((i) => i.id === adjusting.item.id);
    if (!item || adjQty === '' || !Number.isFinite(qty) || (direction === 'COUNT' ? qty < 0 : qty <= 0)) return;
    if ((direction === 'OUT' || direction === 'WASTE') && qty > item.stock) {
      onNotify('warning', 'Not enough stock', `Only ${item.stock} ${item.unit} of ${item.name} is in stock. Use Count to correct it first.`);
      return;
    }
    const change = direction === 'COUNT' ? Math.round((qty - item.stock) * 1000) / 1000 : qty;
    const reason = adjReason.trim() || (direction === 'OUT' ? 'Used in production' : direction === 'WASTE' ? 'Wastage' : direction === 'COUNT' ? 'Stock count correction' : 'Manual stock added');
    const batchNo = batch.batchNo.trim() || undefined;
    const expiry = batch.expiry || undefined;
    const namesBatch = direction === 'COUNT' && Boolean(batchNo || expiry);
    if (change !== 0 || namesBatch) {
      const moved = change === 0 ? inventory : adjustInventoryStock(
        inventory, item.id, direction === 'IN' || (direction === 'COUNT' && change > 0) ? 'IN' : 'OUT', Math.abs(change), reason, {
          waste: direction === 'WASTE',
          ...(direction === 'IN' ? { batchNo, expiry } : {}),
        },
      );
      await onChange(
        namesBatch ? assignBatch(moved, item.id, batchNo, expiry) : moved,
        direction === 'COUNT' ? `Stock count: ${item.name} ${item.stock} → ${qty} ${item.unit} (${reason})` : `${ACTION_LABEL[direction]}: ${item.name} ${qty} ${item.unit} (${reason})`,
      );
    }
    setAdjusting(null);
    setAdjQty('');
    setAdjReason('');
  };

  const removeItem = async (item: InventoryItem) => {
    if (!await ask(`Remove ${item.name} from stock?`, { text: 'Its quantity is no longer tracked.', yes: 'Remove', danger: true })) return;
    await onChange(inventory.filter((i) => i.id !== item.id), `Inventory item removed: ${item.name}`);
  };

  const inputCls = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none';

  return (
    <section className="space-y-5">
      <div className="pos-section-head">
        <div>
          <h2>Stock</h2>
          <p>Raw materials, parts and tools from supplier bills. Your product list is separate.</p>
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className="pos-primary-action">
          <Plus size={15} /> Add stock item
        </button>
      </div>

      <div className={`grid gap-3 ${trackExpiry ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Items</span>
          <b className="mt-1 block text-lg font-extrabold text-slate-900">{stats.total}</b>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Low Stock</span>
          <b className={`mt-1 block text-lg font-extrabold ${stats.low ? 'text-amber-700' : 'text-slate-900'}`}>{stats.low}</b>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Stock Value</span>
          <b className="mt-1 block text-lg font-extrabold text-emerald-700">{money(stats.value)}</b>
        </div>
        {trackExpiry && (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Expired / 30 days</span>
            <b className={`mt-1 block text-lg font-extrabold ${stats.expiring ? 'text-rose-700' : 'text-slate-900'}`}>{stats.expiring}</b>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter stock">
            {([['all', `All items (${inventory.length})`], ['low', `Low (${stats.low})`], ...(trackExpiry ? [['expiry', `Expiry (${stats.expiring})`]] : [])] as Array<[typeof filter, string]>).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`pos-chip ${filter === id ? 'active' : ''}`}>{label}</button>
            ))}
          </div>
          <label className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search item or supplier..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:bg-white focus:outline-none"
            />
          </label>
        </div>

        {!visible.length ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
            <Boxes size={28} className="mx-auto text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-700">{inventory.length ? 'No items match' : 'No inventory items yet'}</p>
            <p className="mt-0.5 text-xs text-slate-500">{inventory.length ? 'Change the search or the filter.' : 'Save a supplier purchase bill, or add an item manually.'}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="pos-card-table w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                  <th className="px-3 py-2.5">Item</th>
                  <th className="px-3 py-2.5 text-right">In Stock</th>
                  <th className="px-3 py-2.5 text-right">Last Rate</th>
                  <th className="px-3 py-2.5">Last Supplier</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.slice(pagination.start, pagination.end).map((item) => (
                  <tr key={item.id} className="hover:bg-blue-50/30">
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      {item.name}
                      {isLow(item) && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <AlertTriangle size={10} /> Low
                        </span>
                      )}
                      {trackExpiry && (item.batches || []).map((b) => {
                        const state = expiryState(b.expiry, today);
                        return <small key={b.id} className={`mt-0.5 block text-[11px] font-medium ${state === 'expired' ? 'text-rose-700' : state === 'soon' ? 'text-amber-700' : 'text-slate-500'}`}>{b.batchNo ? `Batch ${b.batchNo} · ` : ''}{b.quantity} {item.unit}{b.expiry ? ` · ${state === 'expired' ? 'expired' : 'expires'} ${b.expiry.split('-').reverse().join('-')}` : ''}</small>;
                      })}
                    </td>
                    <td className="px-3 py-2 text-right font-extrabold tabular-nums text-slate-900">{item.stock} <span className="font-medium text-slate-500">{item.unit}</span></td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-600">{item.lastRate ? money(item.lastRate) : '—'}</td>
                    <td className="px-3 py-2 text-slate-600">{item.lastSupplier || '—'}{item.lastPurchaseDate ? <small className="block text-[10px] text-slate-400">{item.lastPurchaseDate}</small> : null}</td>
                    <td className="px-3 py-2">
                      <div className="pos-stock-buttons flex justify-end gap-1.5">
                        <button type="button" onClick={() => openAction(item, 'OUT')} className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100" title="Record usage">
                          <Minus size={12} /> Use
                        </button>
                        <button type="button" onClick={() => openAction(item, 'IN')} className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100" title="Add stock">
                          <Plus size={12} /> Add
                        </button>
                        <button type="button" onClick={() => openAction(item, 'WASTE')} className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50" title="Record spoiled, broken or expired stock">Waste</button>
                        <button type="button" onClick={() => openAction(item, 'COUNT')} className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50" title="Enter the quantity you counted">Count</button>
                        <button type="button" onClick={() => setHistoryFor(item)} className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50" title="Stock history" aria-label={`${item.name} history`}>
                          <History size={13} />
                        </button>
                        <button type="button" onClick={() => void removeItem(item)} className="rounded-md border border-slate-200 p-1.5 text-slate-400 hover:border-rose-200 hover:text-rose-600" title="Remove" aria-label={`Remove ${item.name}`}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ListPagination {...pagination} count={visible.length} />
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" onClick={() => setAddOpen(false)}>
          <form onSubmit={submitAdd} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <b className="flex items-center gap-2 text-sm text-slate-900"><Wrench size={15} /> Add Inventory Item</b>
              <button type="button" onClick={() => setAddOpen(false)} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X size={16} /></button>
            </div>
            <input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Maida flour, Cake box 1kg, Piping nozzle" className={inputCls} />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={`${inputCls} col-span-2`} aria-label="Unit">
                {UNIT_OPTIONS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <input type="number" min="0" step="any" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} placeholder="Opening stock" className={inputCls} />
              <input type="number" min="0" step="any" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} placeholder="Rate (₹)" className={inputCls} />
              <input type="number" min="0" step="any" value={form.lowStockAt} onChange={(e) => setForm({ ...form, lowStockAt: e.target.value })} placeholder="Low-stock alert at (optional)" className={`${inputCls} col-span-2`} />
            </div>
            <button type="submit" className="pos-primary-action w-full justify-center">Save Item</button>
          </form>
        </div>
      )}

      {adjusting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" onClick={() => setAdjusting(null)}>
          <form onSubmit={submitAdjust} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5 shadow-2xl">
            <b className="block text-sm text-slate-900">
              {ACTION_LABEL[adjusting.direction]}: {adjusting.item.name}
              <small className="block text-xs font-medium text-slate-500">In stock: {adjusting.item.stock} {adjusting.item.unit}</small>
            </b>
            <input autoFocus required type="number" min={adjusting.direction === 'COUNT' ? 0 : 0.001} step="any" value={adjQty} onChange={(e) => setAdjQty(e.target.value)} placeholder={`${adjusting.direction === 'COUNT' ? 'Counted quantity' : 'Quantity'} (${adjusting.item.unit})`} aria-label={adjusting.direction === 'COUNT' ? 'Counted quantity' : 'Quantity'} className={inputCls} />
            {trackExpiry && (adjusting.direction === 'IN' || adjusting.direction === 'COUNT') && (
              <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700">
                {adjusting.direction === 'COUNT' && <p className="col-span-2 font-normal text-slate-500">Optional: set the batch and expiry of stock that has none yet.</p>}
                <label>Batch no.<input value={batch.batchNo} onChange={(e) => setBatch({ ...batch, batchNo: e.target.value })} placeholder="Optional" className={`${inputCls} mt-1 font-normal`} /></label>
                <label>Expiry date<input type="date" value={batch.expiry} onChange={(e) => setBatch({ ...batch, expiry: e.target.value })} className={`${inputCls} mt-1 font-normal`} /></label>
              </div>
            )}
            <input value={adjReason} onChange={(e) => setAdjReason(e.target.value)} placeholder={adjusting.direction === 'OUT' ? 'Reason (e.g. used for brownies)' : adjusting.direction === 'WASTE' ? 'Reason (e.g. expired, broken)' : 'Reason (optional)'} className={inputCls} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setAdjusting(null)} className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700">Cancel</button>
              <button type="submit" className="pos-primary-action flex-1 justify-center">Save</button>
            </div>
          </form>
        </div>
      )}

      {historyFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4" role="dialog" aria-modal="true" onClick={() => setHistoryFor(null)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <b className="text-sm text-slate-900">Stock history · {historyFor.name}</b>
              <button type="button" onClick={() => setHistoryFor(null)} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"><X size={16} /></button>
            </div>
            {!historyFor.movements.length ? (
              <p className="text-xs text-slate-500">No movements yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {[...historyFor.movements].reverse().map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      <span className="block font-semibold text-slate-800">{m.reason}</span>
                      <small className="text-slate-400">{new Date(m.date).toLocaleString()}</small>
                    </span>
                    <b className={`tabular-nums ${m.direction === 'IN' ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {m.direction === 'IN' ? '+' : '−'}{m.quantity} {historyFor.unit}
                    </b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
