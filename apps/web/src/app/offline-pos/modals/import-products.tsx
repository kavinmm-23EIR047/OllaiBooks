import { Check, Download, FileSpreadsheet, X, Upload, FileText, AlertCircle, RefreshCw } from 'lucide-react';
import { formatChoiceGroup } from '../restaurant-tools';
import { money } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Import products from Excel, CSV or PDF. */
export function ImportProductsModal({ pos }: { pos: Pos }) {
  const {
    products, importExcelModalOpen, importPreview, importReplaceAll, setImportReplaceAll,
    importParsing, importError, downloadSampleTemplate, closeImportModal, productImportKey,
    buildImportMatcher, handleImportExcel, updatePreviewRow, toggleAllPreviewRows,
    confirmImportProducts,
  } = pos;
  if (!importExcelModalOpen) return null;
  const matchExisting = buildImportMatcher(importPreview?.rows || []);
  const matchedIds = new Set<string>();
  const batchKeys = new Set<string>();
  // New = not in the catalogue · Update = same name + category exists (gets the file's price/options) · Repeat = earlier row in this file.
  const duplicateIds = new Set<string>();
  const updateIds = new Set<string>();
  if (importPreview) {
    for (const row of importPreview.rows) {
      const key = productImportKey(row.name, row.category);
      if (batchKeys.has(key)) {
        duplicateIds.add(row.tempId);
      } else if (row.selected && row.name.trim()) {
        batchKeys.add(key);
        const existing = matchExisting(row.name, row.category);
        if (existing) { updateIds.add(row.tempId); matchedIds.add(existing.id); }
      }
    }
  }
  const importCount = importPreview
    ? importPreview.rows.filter(r => r.selected && r.name.trim() && !duplicateIds.has(r.tempId)).length
    : 0;
  const newImportCount = importCount - updateIds.size;
  const removeCount = importReplaceAll ? products.filter(p => !matchedIds.has(p.id)).length : 0;
  const allSelected = Boolean(importPreview && importPreview.rows.length > 0 && importPreview.rows.every(r => r.selected));

  return (
    <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className={`pos-modal-card w-full ${importPreview ? 'max-w-4xl' : 'max-w-lg'} rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-in zoom-in-95 max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-none">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              {importPreview?.sourceType === 'pdf' ? <FileText size={18} /> : <FileSpreadsheet size={18} />}
            </div>
            <h3 className="text-base font-bold text-slate-900">Import Stock &amp; Catalog (Excel / CSV / PDF)</h3>
          </div>
          <button
            onClick={closeImportModal}
            className="text-slate-400 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs overflow-y-auto pr-1 flex-1 min-h-0">
          {!importPreview ? (
            <>
              <p className="text-slate-600 leading-relaxed">
                Import your product catalog &amp; opening stock from Excel (<code>.xlsx</code>), CSV, or a text-based PDF stock sheet. Everything parses locally on your device and saves offline.
              </p>

              {/* Sample Template Download */}
              <div className="flex items-center justify-between rounded-xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] p-3.5 gap-3">
                <div>
                  <b className="text-[var(--ink)] text-xs">Need a starting template?</b>
                  <p className="text-[11px] text-[var(--brand-blue-hover)] mt-0.5">
                    Columns: Name, Category, Price, Stock, Unit, Purchase Date, Purchase Price, Weight, Extra, HSN
                  </p>
                </div>
                <button
                  onClick={downloadSampleTemplate}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-3 py-1.5 font-bold text-white shadow-xs hover:bg-[var(--brand-blue-hover)] flex-none"
                >
                  <Download size={13} />
                  <span>Sample CSV</span>
                </button>
              </div>

              {/* File Upload Box */}
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 p-8 text-center cursor-pointer hover:border-[var(--brand-blue)] hover:bg-[var(--brand-blue-soft)] transition">
                {importParsing ? (
                  <>
                    <RefreshCw size={30} className="text-[var(--brand-blue)] mb-2 animate-spin" />
                    <span className="font-bold text-sm text-slate-800">Reading stock items…</span>
                    <span className="text-[11px] text-slate-500 mt-1">Extracting product rows locally on your device</span>
                  </>
                ) : (
                  <>
                    <Upload size={32} className="text-slate-400 mb-2" />
                    <span className="font-bold text-sm text-slate-800">
                      Select Excel, CSV, or PDF file
                    </span>
                    <span className="text-[11px] text-slate-500 mt-1">
                      Supports .xlsx, .csv, .txt, and text-based .pdf
                    </span>
                  </>
                )}
                <input
                  type="file"
                  disabled={importParsing}
                  accept=".csv,.txt,.xlsx,.pdf,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={e => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    handleImportExcel(f);
                  }}
                />
              </label>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="rounded-md bg-[var(--brand-blue)] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {importPreview.sourceType}
                  </span>
                  <span className="font-semibold text-slate-800 truncate">{importPreview.fileName}</span>
                  {importPreview.pageCount ? (
                    <span className="text-slate-500">· {importPreview.pageCount} page{importPreview.pageCount === 1 ? '' : 's'}</span>
                  ) : null}
                  <span className="text-slate-500">· {importPreview.rows.length} row{importPreview.rows.length === 1 ? '' : 's'} found</span>
                </div>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                  <Upload size={12} />
                  <span>Choose another file</span>
                  <input
                    type="file"
                    disabled={importParsing}
                    accept=".csv,.txt,.xlsx,.pdf,text/csv,application/pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                    className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      handleImportExcel(f);
                    }}
                  />
                </label>
              </div>

              {importPreview.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                  <AlertCircle size={15} className="flex-none mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="pos-card-table w-full text-left border-collapse">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="p-2.5 w-8">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={e => toggleAllPreviewRows(e.target.checked)}
                          aria-label="Select all rows"
                        />
                      </th>
                      <th className="p-2.5">Product Name</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5 w-24">Price</th>
                      <th className="p-2.5 min-w-[150px]">Options</th>
                      <th className="p-2.5 w-20">Unit</th>
                      <th className="p-2.5 w-24">HSN</th>
                      <th className="p-2.5 w-24">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {importPreview.rows.map(row => {
                      const isDup = duplicateIds.has(row.tempId);
                      return (
                        <tr key={row.tempId} className={!row.selected ? 'opacity-50 bg-slate-50/60' : 'hover:bg-slate-50/70'}>
                          <td className="p-2">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={e => updatePreviewRow(row.tempId, { selected: e.target.checked })}
                              aria-label={`Include ${row.name}`}
                            />
                          </td>
                          <td className="p-2 min-w-[170px]">
                            <input
                              type="text"
                              value={row.name}
                              onChange={e => updatePreviewRow(row.tempId, { name: e.target.value })}
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                            />
                          </td>
                          <td className="p-2 min-w-[110px]">
                            <input
                              type="text"
                              value={row.category}
                              onChange={e => updatePreviewRow(row.tempId, { category: e.target.value })}
                              className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[var(--brand-blue)] focus:outline-none"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={row.price}
                              onChange={e => updatePreviewRow(row.tempId, { price: Math.max(0, Number(e.target.value) || 0) })}
                              className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-[var(--brand-blue)] focus:outline-none"
                            />
                          </td>
                          <td className="p-2 text-[11px] text-slate-600">
                            {row.variants?.length ? (
                              <span title={row.variants.map(v => `${v.name} ${money(v.price)}`).join(', ')}>
                                <b className="text-[var(--brand-blue-hover)]">{row.variants.length} {(row.variantLabel || 'option').toLowerCase()}{row.variants.length === 1 ? '' : 's'}</b>
                                <span className="block max-w-[180px] truncate">{row.variants.map(v => `${v.name} ${money(v.price)}`).join(' · ')}</span>
                              </span>
                            ) : !row.choices?.length ? <span className="text-slate-400">Single price</span> : null}
                            {row.choices?.map(g => (
                              <span key={g.name} className="block" title={formatChoiceGroup(g)}>
                                <b className="text-[var(--brand-blue-hover)]">{g.options.length} {g.name.toLowerCase()}</b>
                              </span>
                            ))}
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.unit}
                              onChange={e => updatePreviewRow(row.tempId, { unit: e.target.value })}
                              className="w-16 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[var(--brand-blue)] focus:outline-none"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.hsn || ''}
                              onChange={e => updatePreviewRow(row.tempId, { hsn: e.target.value || undefined })}
                              placeholder="—"
                              className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-[var(--brand-blue)] focus:outline-none"
                            />
                          </td>
                          <td className="p-2">
                            {isDup ? (
                              <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">Repeat</span>
                            ) : updateIds.has(row.tempId) ? (
                              <span className="inline-block rounded-full bg-[var(--brand-blue-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-blue-hover)]">Update</span>
                            ) : (
                              <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">New</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {importError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
              <AlertCircle size={15} className="flex-none mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex flex-col gap-1.5 text-[11px] text-slate-500">
              {importPreview && <span>{newImportCount} new · {updateIds.size} update{updateIds.size === 1 ? '' : 's'}{removeCount ? <b className="text-rose-700"> · {removeCount} will be removed</b> : null}</span>}
              {importPreview && products.length > 0 && (
                <label className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                  <input type="checkbox" checked={importReplaceAll} onChange={e => setImportReplaceAll(e.target.checked)} />
                  Remove old products not in this file <span className="font-normal text-slate-400">(past bills stay)</span>
                </label>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={closeImportModal}
                className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              {importPreview && (
                <button
                  type="button"
                  disabled={importCount === 0}
                  onClick={confirmImportProducts}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-blue)] px-4 py-2 font-bold text-white shadow-xs hover:bg-[var(--brand-blue-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Check size={14} />
                  <span>Import {importCount} Product{importCount === 1 ? '' : 's'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
