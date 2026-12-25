'use client';

import * as React from 'react';
import { AlertCircle, Download, FileSpreadsheet, FileJson, Globe, Store, Trash2, Upload, X } from 'lucide-react';
import { importWebsiteOrdersFromFile, relabelForTarget, shopImportKey, type ImportResult, type ImportedWebsiteOrder } from '@/lib/website-order-import';
import { displayName } from '@/lib/display-name';
import { ask } from '@/components/ui/ask';

const TEMPLATE_CSV = [
  'Order No,Order Date,Delivery Date,Customer Name,Phone,Address,City,State,Item,Qty,Price,Total,Payment Status,Payment Method,Order Status,Notes',
  '1001,07/12/2026,09/12/2026,Priya Raman,9876543210,"12, Anna Nagar",Coimbatore,Tamil Nadu,Chocolate Truffle Cake 1kg,1,850,1330,Paid,UPI,Confirmed,Happy Birthday Priya',
  '1001,07/12/2026,09/12/2026,Priya Raman,9876543210,"12, Anna Nagar",Coimbatore,Tamil Nadu,Brownie Box (6),2,240,1330,Paid,UPI,Confirmed,',
  '1002,07/12/2026,,Arun,9123456780,"5, RS Puram",Coimbatore,Tamil Nadu,Red Velvet Cupcakes x6,1,420,420,Pending,Cash on delivery,Pending,',
].join('\r\n');

export function WebsiteOrderImportModal({
  existingIds,
  existingShopIds,
  defaultTarget = 'website',
  importedCount,
  importedShopCount = 0,
  money,
  onImport,
  onClearImported,
  onClearImportedShop,
  onConnect,
  onClose,
}: {
  existingIds: Set<string>;
  existingShopIds?: Set<string>;
  defaultTarget?: 'shop' | 'website';
  importedCount: number;
  importedShopCount?: number;
  money: (n: number) => string;
  onImport: (orders: ImportedWebsiteOrder[], mode: 'new' | 'replace', target: 'shop' | 'website') => void;
  onClearImported: () => void;
  onClearImportedShop?: () => void;
  onConnect: () => void;
  onClose: () => void;
}) {
  const [target, setTarget] = React.useState<'shop' | 'website'>(defaultTarget);
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [fileName, setFileName] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [updateExisting, setUpdateExisting] = React.useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setError('');
    setResult(null);
    setFileName(file.name);
    try {
      const parsed = await importWebsiteOrdersFromFile(file);
      setResult(parsed);
      const shopTagged = parsed.orders.filter((o) => o.orderSource === 'shop').length;
      if (shopTagged > 0 && shopTagged === parsed.orders.length) setTarget('shop');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'This file could not be read.');
    } finally {
      setBusy(false);
    }
  };

  const activeExisting = target === 'shop' ? (existingShopIds || new Set<string>()) : existingIds;
  const orders = React.useMemo(() => (result?.orders || []).map((o) => relabelForTarget(o, target)), [result, target]);
  const isExisting = (o: ImportedWebsiteOrder) => (target === 'shop' ? activeExisting.has(shopImportKey(o.orderNumber, o.orderDate)) : activeExisting.has(o.id));
  const newOrders = orders.filter((o) => !isExisting(o));
  const duplicates = orders.length - newOrders.length;
  const toImport = updateExisting ? orders : newOrders;

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([`﻿${TEMPLATE_CSV}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'website-orders-template.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 z-[66] flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Import website orders" onClick={onClose}>
      <div className="pos-preorder-sheet pos-checkout-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="pos-preorder-head">
          <div>
            <h2>Import orders</h2>
            <span>Choose whether this file contains Shop Orders (bills) or Website Orders</span>
          </div>
          <button type="button" className="pos-row-action" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="pos-import-body text-xs">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTarget('shop')}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${target === 'shop' ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-slate-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              <Store size={16} className={`mt-0.5 shrink-0 ${target === 'shop' ? 'text-[var(--brand-blue)]' : 'text-slate-400'}`} />
              <span>
                <b className="block text-xs font-bold text-slate-900">Import as Shop Orders</b>
                <small className="text-[11px] text-slate-600">Saves into Orders → Shop, counts in Shop Bills &amp; Revenue.</small>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTarget('website')}
              className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${target === 'website' ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-slate-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              <Globe size={16} className={`mt-0.5 shrink-0 ${target === 'website' ? 'text-[var(--brand-blue)]' : 'text-slate-400'}`} />
              <span>
                <b className="block text-xs font-bold text-slate-900">Import as Website Orders</b>
                <small className="text-[11px] text-slate-600">Saves into Orders → Website for billing in POS.</small>
              </span>
            </button>
          </div>

          {target === 'website' && (
            <div className="pos-import-methods">
              <button type="button" className="pos-import-method" onClick={onConnect}>
                <b>Method 1 · Connect website</b>
                <span>Orders arrive automatically as customers pay. Needs internet and a one-time setup.</span>
              </button>
              <div className="pos-import-method active">
                <b>Method 2 · Import file</b>
                <span>JSON, Excel (.xlsx) or CSV export from Shopify, WooCommerce or your own website. Works offline.</span>
              </div>
            </div>
          )}

          <label
            className={`pos-import-drop ${dragging ? 'drag' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void handleFile(e.dataTransfer.files?.[0]); }}
          >
            <Upload size={22} />
            <b>{busy ? 'Reading file…' : fileName ? `Selected: ${fileName}` : 'Drop the orders file here or click to choose'}</b>
            <span className="inline-flex items-center gap-3"><FileJson size={14} /> .json <FileSpreadsheet size={14} /> .xlsx · .csv</span>
            <input type="file" accept=".json,.xlsx,.csv,.tsv,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="pos-secondary-action" onClick={downloadTemplate}><Download size={14} /> Download Excel/CSV template</button>
            {target === 'website' && importedCount > 0 && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
                onClick={async () => { if (await ask(`Remove all ${importedCount} imported website orders?`, { text: 'They are removed from this device. Orders from your connected website are not affected.', yes: 'Remove all', danger: true })) onClearImported(); }}
              >
                <Trash2 size={13} /> Remove {importedCount} imported website orders
              </button>
            )}
            {target === 'shop' && importedShopCount > 0 && onClearImportedShop && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
                onClick={async () => { if (await ask(`Remove all ${importedShopCount} imported shop bills?`, { text: 'They are removed from Orders → Shop and revenue. Bills you made here are not affected.', yes: 'Remove all', danger: true })) onClearImportedShop(); }}
              >
                <Trash2 size={13} /> Remove {importedShopCount} imported shop orders
              </button>
            )}
          </div>

          {error && <p className="pos-int-alert error"><AlertCircle size={14} /> {error}</p>}

          {result && (
            <div className="space-y-2.5">
              <div className="pos-int-stats">
                <div><span>Rows read</span><b>{result.rowsRead}</b></div>
                <div><span>Orders found</span><b>{result.orders.length}</b></div>
                <div><span>New</span><b className="text-emerald-700">{newOrders.length}</b></div>
                <div><span>Already imported</span><b className={duplicates ? 'text-amber-700' : ''}>{duplicates}</b></div>
              </div>
              {result.warnings.length > 0 && (
                <ul className="space-y-1">
                  {result.warnings.slice(0, 5).map((w) => <li key={w} className="pos-int-alert warn"><AlertCircle size={13} /> {w}</li>)}
                </ul>
              )}
              {orders.length > 0 && (
                <div className="pos-import-preview">
                  <table className="pos-card-table">
                    <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th className="r">Total</th><th>Payment</th><th></th></tr></thead>
                    <tbody>
                      {orders.slice(0, 50).map((o) => (
                        <tr key={o.id}>
                          <td className="font-semibold">#{o.orderNumber}</td>
                          <td>{new Date(o.orderDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                          <td>{o.customer.name}{o.customer.phone ? <small> · {o.customer.phone}</small> : null}</td>
                          <td className="items" title={o.items.map((i) => `${displayName(i)} × ${i.quantity}`).join(', ')}>{o.items.map((i) => `${displayName(i)} × ${i.quantity}`).join(', ')}</td>
                          <td className="r font-semibold">{money(o.total)}</td>
                          <td>{o.paymentStatus === 'PAID' ? 'Paid' : o.paymentStatus === 'REFUNDED' ? 'Refunded' : 'Pending'}</td>
                          <td>{isExisting(o) ? <span className="pos-import-tag dup">Exists</span> : <span className="pos-import-tag new">New</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {result.orders.length > 50 && <p className="p-2 text-slate-500">…and {result.orders.length - 50} more</p>}
                </div>
              )}
              {duplicates > 0 && (
                <label className="flex items-center gap-2 text-slate-700">
                  <input type="checkbox" checked={updateExisting} onChange={(e) => setUpdateExisting(e.target.checked)} />
                  Also update the {duplicates} order{duplicates === 1 ? '' : 's'} imported before (replace with this file’s details)
                </label>
              )}
              <details className="text-slate-500">
                <summary className="cursor-pointer">Columns detected</summary>
                <p className="mt-1">{result.detectedColumns.join(' · ') || 'None'}</p>
              </details>
            </div>
          )}
        </div>

        <div className="pos-preorder-foot">
          <small>
            {target === 'shop'
              ? 'Imported shop bills appear in Orders → Shop, Dashboard revenue, and GST reports.'
              : 'Imported orders appear in Orders → Website, with KOT and invoices, and are kept in your backups.'}
          </small>
          <button
            type="button"
            className="pos-primary-action"
            disabled={!toImport.length}
            onClick={() => onImport(toImport, updateExisting ? 'replace' : 'new', target)}
          >
            <Upload size={15} /> Import {toImport.length} {target === 'shop' ? 'shop' : 'website'} order{toImport.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
