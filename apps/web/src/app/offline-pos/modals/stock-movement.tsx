import { X } from 'lucide-react';
import type { Pos } from '../use-offline-pos';

/** Stock movement for one product. */
export function StockMovementModal({ pos }: { pos: Pos }) {
  const {
    stockModalProduct, setStockModalProduct, stockDirection, setStockDirection, stockChange,
    setStockChange, stockReason, setStockReason, saveStockMovement,
  } = pos;
  if (!stockModalProduct) return null;
  return (
    <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="pos-modal-card w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Stock movement</h3>
            <p className="mt-1 text-xs text-slate-500">{stockModalProduct.name} · Available: {stockModalProduct.stock} {stockModalProduct.stockUnit || 'pcs'}</p>
          </div>
          <button onClick={() => setStockModalProduct(null)} aria-label="Close stock movement" className="text-slate-400 hover:text-slate-600"><X size={18} /></button>
        </div>
        <form onSubmit={saveStockMovement} className="mt-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="font-semibold text-slate-700">Movement
              <select value={stockDirection} onChange={e => { const direction = e.target.value as 'IN' | 'OUT'; setStockDirection(direction); setStockReason(direction === 'IN' ? 'Purchase / restock' : 'Manual stock adjustment'); }} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900">
                <option value="IN">Stock in</option><option value="OUT">Stock out</option>
              </select>
            </label>
            <label className="font-semibold text-slate-700">Quantity ({stockModalProduct.stockUnit || 'pcs'})
              <input required type="number" min={stockModalProduct.stockUnit?.toLowerCase() === 'kg' ? '0.001' : '1'} step={stockModalProduct.stockUnit?.toLowerCase() === 'kg' ? '0.001' : '1'} max={stockDirection === 'OUT' ? stockModalProduct.stock : undefined} value={stockChange} onChange={e => setStockChange(e.target.value === '' ? '' : Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900" />
            </label>
          </div>
          <label className="block font-semibold text-slate-700">Reason / reference
            <input value={stockReason} onChange={e => setStockReason(e.target.value)} placeholder="Purchase, wastage, correction…" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900" />
          </label>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button type="button" onClick={() => setStockModalProduct(null)} className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
            <button type="submit" className="rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white hover:bg-[var(--brand-blue-hover)]">Save movement offline</button>
          </div>
        </form>
        <div className="mt-5">
          <h4 className="mb-2 text-xs font-bold text-slate-800">Recent stock history</h4>
          {stockModalProduct.stockMovements?.length ? (
            <ul className="space-y-2">
              {[...stockModalProduct.stockMovements].reverse().slice(0, 8).map(movement => (
                <li key={movement.id} className="flex items-start justify-between gap-3 rounded-lg bg-slate-50 p-2.5 text-xs">
                  <span><b className={movement.direction === 'IN' ? 'text-emerald-700' : 'text-rose-700'}>{movement.direction === 'IN' ? 'IN' : 'OUT'} · {movement.quantity} {stockModalProduct.stockUnit || 'pcs'}</b><small className="mt-0.5 block text-slate-500">{movement.reason}</small></span>
                  <time className="shrink-0 text-slate-500">{new Date(movement.date).toLocaleDateString('en-IN')}</time>
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-slate-500">No stock movements recorded yet.</p>}
        </div>
      </div>
    </div>
  );
}
