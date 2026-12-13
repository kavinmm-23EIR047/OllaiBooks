'use client';

import * as React from 'react';
import { AlertCircle, Download, FileSpreadsheet, FileJson, Globe, Store, Trash2, Upload, X } from 'lucide-react';
import { importWebsiteOrdersFromFile, type ImportResult, type ImportedWebsiteOrder, type OrderChannel } from '@/lib/website-order-import';

const TEMPLATE_CSV = [
  'Order No,Order Date,Delivery Date,Customer Name,Phone,Address,City,State,Item,Qty,Price,Total,Payment Status,Payment Method,Order Status,Notes',
  '1001,07/12/2026,09/12/2026,Priya Raman,9876543210,"12, Anna Nagar",Coimbatore,Tamil Nadu,Chocolate Truffle Cake 1kg,1,850,1330,Paid,UPI,Confirmed,Happy Birthday Priya',
  '1001,07/12/2026,09/12/2026,Priya Raman,9876543210,"12, Anna Nagar",Coimbatore,Tamil Nadu,Brownie Box (6),2,240,1330,Paid,UPI,Confirmed,',
  '1002,07/12/2026,,Arun,9123456780,"5, RS Puram",Coimbatore,Tamil Nadu,Red Velvet Cupcakes x6,1,420,420,Pending,Cash on delivery,Pending,',
].join('\r\n');

export function WebsiteOrderImportModal({
  defaultChannel = 'website',
  existingIds,
  importedCount,
  money,
  onImport,
  onClearImported,
  onConnect,
  onClose,
}: {
  /** Which choice is picked when the window opens (the tab the user is on). */
  defaultChannel?: OrderChannel;
  existingIds: Set<string>;
  importedCount: number;
  money: (n: number) => string;
  onImport: (orders: ImportedWebsiteOrder[], mode: 'new' | 'replace', channel: OrderChannel) => void;
  onClearImported: () => void;
  onConnect: () => void;
  onClose: () => void;
}) {
  const [channel, setChannel] = React.useState<OrderChannel>(defaultChannel);
  const [file, setFile] = React.useState<File | null>(null);
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [fileName, setFileName] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [updateExisting, setUpdateExisting] = React.useState(false);

  const isShop = channel === 'shop';
  const readToken = React.useRef(0);
  const handleFile = async (picked?: File | null, forChannel: OrderChannel = channel) => {
    if (!picked) return;
    const token = ++readToken.current;
    setBusy(true);
    setError('');
    setResult(null);
    setFile(picked);
    setFileName(picked.name);
    try {
      const read = await importWebsiteOrdersFromFile(picked, forChannel);
      if (token === readToken.current) setResult(read);
    } catch (reason) {
      if (token === readToken.current) setError(reason instanceof Error ? reason.message : 'This file could not be read.');
    } finally {
      if (token === readToken.current) setBusy(false);
    }
  };

  const newOrders = result?.orders.filter((o) => !existingIds.has(o.id)) || [];
  const duplicates = (result?.orders.length || 0) - newOrders.length;
  const toImport = updateExisting ? result?.orders || [] : newOrders;

  // Switching Website ↔ Shop after choosing a file reads the same file again for the new choice.
  const chooseChannel = (next: OrderChannel) => {
    if (next === channel) return;
    setChannel(next);
    setUpdateExisting(false);
    if (file) void handleFile(file, next);
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([`﻿${TEMPLATE_CSV}`], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = isShop ? 'shop-orders-template.csv' : 'website-orders-template.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="fixed inset-0 z-[66] flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Import orders" onClick={onClose}>
      <div className="pos-preorder-sheet pos-checkout-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="pos-preorder-head">
          <div>
            <h2>Import orders</h2>
            <span>Pick where these orders came from, then choose the file</span>
          </div>
          <button type="button" className="pos-row-action" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="pos-import-body text-xs">
          <div className="pos-import-methods" role="radiogroup" aria-label="Where did these orders come from?">
            <button type="button" role="radio" aria-checked={!isShop} className={`pos-import-method ${!isShop ? 'active' : ''}`} onClick={() => chooseChannel('website')}>
              <b className="inline-flex items-center gap-1.5"><Globe size={14} /> Website orders</b>
              <span>Export from Shopify, WooCommerce or your own website. Goes to Orders → Website.</span>
            </button>
            <button type="button" role="radio" aria-checked={isShop} className={`pos-import-method ${isShop ? 'active' : ''}`} onClick={() => chooseChannel('shop')}>
              <b className="inline-flex items-center gap-1.5"><Store size={14} /> Shop orders</b>
              <span>Counter, phone or walk-in orders kept in Excel / CSV. Goes to Orders → Shop.</span>
            </button>
          </div>
          {!isShop && (
            <p className="text-slate-500">
              Want website orders to come in on their own?{' '}
              <button type="button" className="font-semibold text-[var(--brand-blue)] hover:underline" onClick={onConnect}>Connect your website</button>
              {' '}(needs internet and a one-time setup).
            </p>
          )}

          <label
            className={`pos-import-drop ${dragging ? 'drag' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void handleFile(e.dataTransfer.files?.[0]); }}
          >
            <Upload size={22} />
            <b>{busy ? 'Reading file…' : fileName ? `Selected: ${fileName}` : `Drop the ${isShop ? 'shop' : 'website'} orders file here or click to choose`}</b>
            <span className="inline-flex items-center gap-3"><FileJson size={14} /> .json <FileSpreadsheet size={14} /> .xlsx · .csv</span>
            <input type="file" accept=".json,.xlsx,.csv,.tsv,application/json,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="pos-secondary-action" onClick={downloadTemplate}><Download size={14} /> Download Excel/CSV template</button>
            {importedCount > 0 && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline"
                onClick={() => { if (window.confirm(`Remove all ${importedCount} imported orders (website and shop) from this device? Orders from your connected website and bills you made are not affected.`)) onClearImported(); }}
              >
                <Trash2 size={13} /> Remove {importedCount} imported orders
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
              {result.orders.length > 0 && (
                <div className="pos-import-preview">
                  <table className="pos-card-table">
                    <thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th className="r">Total</th><th>Payment</th><th></th></tr></thead>
                    <tbody>
                      {result.orders.slice(0, 50).map((o) => (
                        <tr key={o.id}>
                          <td className="font-semibold">#{o.orderNumber}</td>
                          <td>{new Date(o.orderDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                          <td>{o.customer.name}{o.customer.phone ? <small> · {o.customer.phone}</small> : null}</td>
                          <td className="items" title={o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}>{o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}</td>
                          <td className="r font-semibold">{money(o.total)}</td>
                          <td>{o.paymentStatus === 'PAID' ? 'Paid' : o.paymentStatus === 'REFUNDED' ? 'Refunded' : 'Pending'}</td>
                          <td>{existingIds.has(o.id) ? <span className="pos-import-tag dup">Exists</span> : <span className="pos-import-tag new">New</span>}</td>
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
          <small>{isShop ? 'These go to Orders → Shop' : 'These go to Orders → Website'}, with KOT and invoices, and are kept in your backups.</small>
          <button
            type="button"
            className="pos-primary-action"
            disabled={!toImport.length}
            onClick={() => onImport(toImport, updateExisting ? 'replace' : 'new', channel)}
          >
            <Upload size={15} /> Import {toImport.length} {isShop ? 'shop' : 'website'} order{toImport.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  );
}
