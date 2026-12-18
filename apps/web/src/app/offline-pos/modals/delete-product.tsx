import { Archive, Trash2, X } from 'lucide-react';
import type { Pos } from '../use-offline-pos';

/** Confirm deleting a product. */
export function DeleteProductModal({ pos }: { pos: Pos }) {
  const {
    deleteProductTarget, setDeleteProductTarget, toggleArchiveProduct, confirmDeleteProduct,
  } = pos;
  if (!deleteProductTarget) return null;
  return (
    <div
      className="pos-modal-overlay fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-product-title"
      onClick={() => setDeleteProductTarget(null)}
    >
      <div className="pos-modal-card w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <Trash2 size={18} />
            </div>
            <div>
              <h3 id="delete-product-title" className="text-base font-bold text-slate-900">Delete product?</h3>
              <p className="text-xs text-slate-500">{deleteProductTarget.name}</p>
            </div>
          </div>
          <button type="button" onClick={() => setDeleteProductTarget(null)} aria-label="Close delete confirmation" className="text-slate-400 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          This permanently removes <b>{deleteProductTarget.name}</b> from your product list and synced cloud backup. Past saved bills and reports remain untouched.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 text-xs">
          {!deleteProductTarget.isArchived && (
            <button
              type="button"
              onClick={() => {
                toggleArchiveProduct(deleteProductTarget);
                setDeleteProductTarget(null);
              }}
              className="mr-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Archive size={14} /> Archive instead
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeleteProductTarget(null)}
            className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void confirmDeleteProduct(deleteProductTarget)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 font-bold text-white shadow-sm hover:bg-rose-700"
          >
            <Trash2 size={14} /> Delete permanently
          </button>
        </div>
      </div>
    </div>
  );
}
