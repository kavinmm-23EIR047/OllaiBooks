'use client';

import * as React from 'react';
import { howToAllow } from '@/lib/device-permissions';
import {
  AlertCircle, Building2, Calendar, Camera, CheckCircle2, Download, Eye, FileText,
  FilePlus2, History, Loader2, PencilLine, Plus, Receipt, Search, ShoppingBag, Trash2, Upload, X,
} from 'lucide-react';
import { PageTabs } from './page-tabs';
import { dayLabel, localDate } from '@/lib/software-business';
import {
  wakeBillAi,
  buildPurchasesCsv,
  extractPurchaseFromFile,
  verifyAgainstPrinted,
  type PrintedBillSummary,
  type PurchaseEntryMethod,
  type PurchaseItem,
  type PurchasePaymentMethod,
  type PurchaseRecord,
} from '@/lib/purchase-bill';
import { ask } from '@/components/ui/ask';

interface CatalogProductHint {
  id: string;
  name: string;
  stockUnit?: string;
  purchasePrice?: number;
}

interface PurchasesPanelProps {
  purchases: PurchaseRecord[];
  products: CatalogProductHint[];
  money: (value: number) => string;
  /** False when the business has no Stock screen: bills are only recorded. */
  trackStock?: boolean;
  softwareCompany?: boolean;
  onSavePurchase: (record: PurchaseRecord, applyToStock: boolean) => Promise<void> | void;
  onDeletePurchase: (id: string) => Promise<void> | void;
  onNotify: (type: 'success' | 'warning' | 'error' | 'info', title: string, detail?: string) => void;
}

const PAYMENT_OPTIONS: PurchasePaymentMethod[] = ['UPI', 'Cash', 'Card', 'Bank', 'Credit'];
const UNIT_OPTIONS = ['pcs', 'kg', 'g', 'L', 'ml', 'box', 'pack', 'dozen'];

const SOFTWARE_UNITS = ['pcs', 'month', 'year', 'user', 'licence', 'hour'];
const SOFTWARE_ITEMS = ['Domain name', 'Domain renewal', 'Web hosting', 'Cloud server', 'SSL certificate', 'Software licence', 'Email / Workspace plan', 'API / SMS credits', 'Freelancer / outsourced work', 'Laptop / computer', 'Internet bill', 'Office rent'];

const todayIso = () => localDate(new Date());

function makeDraftItem(index = 0): PurchaseItem {
  return {
    id: `draft-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    qty: 1,
    unit: 'pcs',
    rate: 0,
    amount: 0,
  };
}

function roundMoney(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function PurchasesPanel({
  purchases,
  products,
  money,
  trackStock = true,
  softwareCompany = false,
  onSavePurchase,
  onDeletePurchase,
  onNotify,
}: PurchasesPanelProps) {
  const [methodTab, setMethodTab] = React.useState<PurchaseEntryMethod>('upload');
  const [pageTab, setPageTab] = React.useState<'new' | 'history'>('new');
  const [extracting, setExtracting] = React.useState(false);
  const [extractProgress, setExtractProgress] = React.useState('');
  const [extractionNote, setExtractionNote] = React.useState<string | null>(null);
  const [extractionWarnings, setExtractionWarnings] = React.useState<string[]>([]);
  const [extractionError, setExtractionError] = React.useState<string | null>(null);
  const [lastBillFile, setLastBillFile] = React.useState<File | null>(null);
  const [confirmOverride, setConfirmOverride] = React.useState(false);
  const [extractedRawText, setExtractedRawText] = React.useState('');
  const [showRawText, setShowRawText] = React.useState(false);

  // Shared Purchase Form state (auto-filled when Upload Bill succeeds, or typed directly in Manual Entry)
  const [entryMethod, setEntryMethod] = React.useState<PurchaseEntryMethod>('upload');
  const [shopName, setShopName] = React.useState('');
  const [billNumber, setBillNumber] = React.useState('');
  const [purchaseDate, setPurchaseDate] = React.useState(todayIso);
  const [paymentMethod, setPaymentMethod] = React.useState<PurchasePaymentMethod>('UPI');
  const [items, setItems] = React.useState<PurchaseItem[]>(() => [makeDraftItem(0)]);
  const [totalAmountInput, setTotalAmountInput] = React.useState<string>('');
  const [totalManuallyEdited, setTotalManuallyEdited] = React.useState(false);
  // Totals printed on the uploaded bill. PASS is only ever checked against these.
  const [printedSummary, setPrintedSummary] = React.useState<PrintedBillSummary | null>(null);
  const [notes, setNotes] = React.useState('');
  const [billFileName, setBillFileName] = React.useState('');
  const [billPreviewUrl, setBillPreviewUrl] = React.useState('');
  const [applyToStock, setApplyToStock] = React.useState(true);
  const addToStock = trackStock && applyToStock;
  const unitOptions = softwareCompany ? SOFTWARE_UNITS : UNIT_OPTIONS;
  const [saving, setSaving] = React.useState(false);

  // History filter state
  const [historyFilter, setHistoryFilter] = React.useState<'all' | 'upload' | 'manual'>('all');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [previewBill, setPreviewBill] = React.useState<{ shopName: string; url: string; fileName?: string } | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const cameraInputRef = React.useRef<HTMLInputElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = React.useState(false);
  const [cameraError, setCameraError] = React.useState('');

  const stopCamera = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraOpen(false);
  }, []);

  React.useEffect(wakeBillAi, []);
  React.useEffect(() => () => { streamRef.current?.getTracks().forEach((track) => track.stop()); }, []);

  const openCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      // No live camera API (some phone web views): use the system camera picker.
      cameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setCameraError(`Camera is blocked. ${howToAllow('camera')} Or choose a photo of the bill instead.`);
      } else if (name === 'NotReadableError') {
        setCameraError('The camera is being used by another app. Close it and try again, or choose a photo of the bill.');
      } else {
        setCameraError('No camera was found on this device. Choose a photo or PDF of the bill instead.');
        cameraInputRef.current?.click();
      }
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
    stopCamera();
    if (blob) {
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      await handleBillFile(new File([blob], `bill-photo-${stamp}.jpg`, { type: 'image/jpeg' }));
    }
  };

  const itemsSum = React.useMemo(
    () => roundMoney(items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)),
    [items],
  );
  const totalQtySum = React.useMemo(
    () => roundMoney(items.reduce((sum, item) => (item.name.trim() ? sum + (Number(item.qty) || 0) : sum), 0)),
    [items],
  );
  const namedItemsCount = React.useMemo(
    () => items.filter((item) => item.name.trim().length > 0).length,
    [items],
  );
  const parsedBillTotal = Number(totalAmountInput) || 0;
  // Reference = the printed bill summary, or a total the user typed in. A total
  // that was auto-filled from the rows is never a reference (it would always match).
  const referenceSummary: PrintedBillSummary | null = printedSummary
    ? { ...printedSummary, total: totalManuallyEdited && parsedBillTotal > 0 ? parsedBillTotal : printedSummary.total }
    : (totalManuallyEdited && parsedBillTotal > 0 ? { total: parsedBillTotal, source: 'ocr' } : null);
  const verification = verifyAgainstPrinted(items, referenceSummary);
  const totalMatchesBill = verification.status === 'pass';

  React.useEffect(() => {
    if (!totalManuallyEdited) {
      setTotalAmountInput(itemsSum > 0 ? String(itemsSum) : '');
    }
  }, [itemsSum, totalManuallyEdited]);

  const knownSuppliers = React.useMemo(
    () => Array.from(new Set(purchases.map((p) => p.shopName.trim()).filter(Boolean))).slice(0, 30),
    [purchases],
  );

  const resetForm = (nextMode: PurchaseEntryMethod = methodTab) => {
    setEntryMethod(nextMode);
    setShopName('');
    setBillNumber('');
    setPurchaseDate(todayIso());
    setPaymentMethod('UPI');
    setItems([makeDraftItem(0)]);
    setTotalAmountInput('');
    setTotalManuallyEdited(false);
    setPrintedSummary(null);
    setNotes('');
    setBillFileName('');
    setBillPreviewUrl('');
    setExtractionNote(null);
    setExtractionWarnings([]);
    setExtractedRawText('');
    setShowRawText(false);
    setExtractProgress('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const switchMethodTab = (next: PurchaseEntryMethod) => {
    setMethodTab(next);
    if (!billFileName && !billPreviewUrl) {
      setEntryMethod(next);
    } else if (next === 'manual' && !shopName && items.every((i) => !i.name.trim())) {
      setEntryMethod('manual');
    }
  };

  const handleBillFile = async (file?: File | null) => {
    if (!file) return;
    setExtracting(true);
    setExtractProgress('Preparing bill…');
    // Start every new bill from a clean form so details from the previous
    // bill (shop, date, bill no., rows) never mix into this one.
    setShopName('');
    setBillNumber('');
    setPurchaseDate(todayIso());
    setItems([makeDraftItem(0)]);
    setTotalAmountInput('');
    setTotalManuallyEdited(false);
    setPrintedSummary(null);
    setNotes('');
    setBillFileName('');
    setBillPreviewUrl('');
    setExtractionNote(null);
    setExtractionWarnings([]);
    setExtractionError(null);
    setConfirmOverride(false);
    setLastBillFile(file);
    setExtractedRawText('');
    setShowRawText(false);
    setMethodTab('upload');

    try {
      const extracted = await extractPurchaseFromFile(file, (status) => setExtractProgress(status));
      setEntryMethod('upload');
      setBillFileName(extracted.billFileName);
      setBillPreviewUrl(extracted.billPreviewUrl || '');
      setExtractedRawText(extracted.extractedText || '');
      if (extracted.shopName) setShopName(extracted.shopName);
      if (extracted.billNumber) setBillNumber(extracted.billNumber);
      if (extracted.purchaseDate) setPurchaseDate(extracted.purchaseDate);

      const nextItems = extracted.items.length ? extracted.items : [makeDraftItem(0)];
      setItems(nextItems);

      setPrintedSummary(extracted.printed);
      if (extracted.paymentMethod) setPaymentMethod(extracted.paymentMethod);
      if (extracted.printed && extracted.printed.total > 0) {
        // Keep the bill's printed total fixed; editing rows must not move it.
        setTotalAmountInput(String(extracted.printed.total));
        setTotalManuallyEdited(true);
      } else {
        setTotalManuallyEdited(false);
      }

      setExtractionNote(
        `Read via ${extracted.sourceLabel}: ${extracted.shopName || 'Supplier needs review'} · ${money(extracted.totalAmount)} · ${extracted.items.length} product${extracted.items.length === 1 ? '' : 's'}`,
      );
      setExtractionWarnings(extracted.warnings);
      onNotify(
        extracted.warnings.length ? 'warning' : 'success',
        extracted.warnings.length ? 'Bill read — review highlighted details' : 'Bill read & details filled',
        extracted.warnings[0] || `${extracted.shopName || file.name} · ${extracted.items.length} items · ${money(extracted.totalAmount)}`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not read purchase bill.';
      const errWithPreview = error as Error & { previewUrl?: string };
      if (errWithPreview.previewUrl) setBillPreviewUrl(errWithPreview.previewUrl);
      setBillFileName(file.name);
      setExtractionError(message);
      onNotify('error', 'Vision AI scan failed', message);
    } finally {
      setExtracting(false);
      setExtractProgress('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const updateItemRow = (id: string, patch: Partial<PurchaseItem>, recalcFrom?: 'qtyRate' | 'amount') => {
    setConfirmOverride(false);
    setItems((prev) => prev.map((row) => {
      if (row.id !== id) return row;
      const nextUnreadable = row.unreadable ? { ...row.unreadable } : undefined;
      if (nextUnreadable) {
        if (patch.name !== undefined) delete nextUnreadable.name;
        if (patch.qty !== undefined) delete nextUnreadable.qty;
        if (patch.rate !== undefined) delete nextUnreadable.rate;
        if (patch.amount !== undefined) delete nextUnreadable.amount;
      }
      const next: PurchaseItem = {
        ...row,
        ...patch,
        unreadable: nextUnreadable && Object.keys(nextUnreadable).length ? nextUnreadable : undefined,
      };
      if (recalcFrom === 'qtyRate' && !next.unreadable?.qty && !next.unreadable?.rate) {
        next.amount = roundMoney((Number(next.qty) || 0) * (Number(next.rate) || 0));
        if (next.unreadable) {
          delete next.unreadable.amount;
          if (!Object.keys(next.unreadable).length) next.unreadable = undefined;
        }
      } else if (recalcFrom === 'amount' && (Number(next.qty) || 0) > 0 && !next.unreadable?.qty && !next.unreadable?.amount) {
        next.rate = roundMoney((Number(next.amount) || 0) / Number(next.qty));
        if (next.unreadable) {
          delete next.unreadable.rate;
          if (!Object.keys(next.unreadable).length) next.unreadable = undefined;
        }
      }
      if (patch.name !== undefined) {
        const match = products.find((p) => p.name.trim().toLowerCase() === patch.name!.trim().toLowerCase());
        if (match) {
          next.matchedProductId = match.id;
          if (!patch.unit && match.stockUnit) next.unit = match.stockUnit;
          if (!next.rate && match.purchasePrice && match.purchasePrice > 0) {
            next.rate = match.purchasePrice;
            next.amount = roundMoney((Number(next.qty) || 1) * match.purchasePrice);
          }
        } else {
          next.matchedProductId = undefined;
        }
      }
      return next;
    }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanShop = shopName.trim();
    if (!cleanShop) {
      onNotify('warning', 'Enter shop / supplier name', 'Specify which shop or supplier you purchased from.');
      return;
    }

    if (purchaseDate > todayIso()) {
      onNotify('warning', 'Check the purchase date', 'A purchase can’t be dated in the future.');
      return;
    }

    const validItems = items
      .map((item) => {
        const name = item.name.trim();
        if (!name) return null;
        const qty = Math.max(0.001, roundMoney(Number(item.qty) || 1));
        const rate = Math.max(0, roundMoney(Number(item.rate) || 0));
        const amount = Math.max(0, roundMoney(Number(item.amount) || roundMoney(qty * rate)));
        return { ...item, name, qty, unit: item.unit || 'pcs', rate, amount };
      })
      .filter((x): x is PurchaseItem => x !== null);

    const parsedTotal = roundMoney(Number(totalAmountInput) || itemsSum);
    if (!validItems.length && parsedTotal <= 0) {
      onNotify('warning', 'Add purchased products or bill amount', 'Enter at least one product or the total bill amount.');
      return;
    }

    if (entryMethod === 'upload' && verification.status !== 'pass' && !confirmOverride) {
      onNotify(
        'error',
        'Fix failed checks before saving',
        verification.reasons[0] || 'Correct highlighted rows or tick the confirmation box to override.',
      );
      return;
    }

    setSaving(true);
    try {
      const record: PurchaseRecord = {
        id: `pur-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        entryMethod,
        shopName: cleanShop,
        ...(billNumber.trim() ? { billNumber: billNumber.trim() } : {}),
        purchaseDate: purchaseDate || todayIso(),
        createdAt: new Date().toISOString(),
        paymentMethod,
        totalAmount: parsedTotal,
        items: validItems,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(billFileName ? { billFileName } : {}),
        ...(billPreviewUrl ? { billPreviewUrl } : {}),
        addedToStock: addToStock && validItems.length > 0,
      };
      await onSavePurchase(record, addToStock && validItems.length > 0);
      resetForm(methodTab);
    } finally {
      setSaving(false);
    }
  };

  const visiblePurchases = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return purchases.filter((p) => {
      if (historyFilter !== 'all' && p.entryMethod !== historyFilter) return false;
      if (!q) return true;
      return (
        p.shopName.toLowerCase().includes(q) ||
        (p.billNumber || '').toLowerCase().includes(q) ||
        p.items.some((item) => item.name.toLowerCase().includes(q))
      );
    }).sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate));
  }, [purchases, historyFilter, searchQuery]);

  const stats = React.useMemo(() => {
    const today = todayIso();
    let todaySpend = 0;
    let totalSpend = 0;
    let uploadCount = 0;
    let manualCount = 0;
    for (const p of purchases) {
      totalSpend += Number(p.totalAmount) || 0;
      if (p.purchaseDate === today) todaySpend += Number(p.totalAmount) || 0;
      if (p.entryMethod === 'upload') uploadCount++;
      else manualCount++;
    }
    return { todaySpend, totalSpend, uploadCount, manualCount, supplierCount: knownSuppliers.length };
  }, [purchases, knownSuppliers.length]);

  const exportCsv = () => {
    if (!visiblePurchases.length) {
      onNotify('info', 'No purchases to export', 'Record at least one purchase first.');
      return;
    }
    const csv = buildPurchasesCsv(visiblePurchases);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `olaibooks-purchases-${todayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', 'Purchases exported', `${visiblePurchases.length} purchase record${visiblePurchases.length === 1 ? '' : 's'} downloaded.`);
  };

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="pos-section-head">
        <div>
          <h2>Purchase bills</h2>
          <p>Photograph or upload a supplier bill, or type it in. {trackStock ? 'Purchased items go to Stock, not to your Products.' : 'Each bill is kept with its date and shown in Reports → Purchase report.'}</p>
        </div>
        {pageTab === 'history' && (
          <button type="button" onClick={exportCsv} className="pos-secondary-action">
            <Download size={15} /> Export Purchases CSV
          </button>
        )}
      </div>

      <PageTabs
        ariaLabel="Purchases sections"
        value={pageTab}
        onChange={setPageTab}
        tabs={[
          { id: 'new', label: 'New purchase bill', icon: FilePlus2 },
          { id: 'history', label: 'Purchase history', icon: History, badge: purchases.length },
        ]}
      />

      {/* KPI Strip */}
      {pageTab === 'history' && (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Purchase Spend</span>
          <b className="mt-1 block text-lg font-extrabold text-slate-900">{money(stats.totalSpend)}</b>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Today&apos;s Purchases</span>
          <b className="mt-1 block text-lg font-extrabold text-blue-700">{money(stats.todaySpend)}</b>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Bill Upload / Manual</span>
          <b className="mt-1 block text-lg font-extrabold text-slate-900">{stats.uploadCount} / {stats.manualCount}</b>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Active Suppliers</span>
          <b className="mt-1 block text-lg font-extrabold text-emerald-700">{stats.supplierCount}</b>
        </div>
      </div>
      )}

      {/* Two Method Switcher */}
      {pageTab === 'new' && (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1" role="tablist" aria-label="Purchase entry method">
            <button
              type="button"
              role="tab"
              aria-selected={methodTab === 'upload'}
              onClick={() => switchMethodTab('upload')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                methodTab === 'upload'
                  ? 'bg-white text-[var(--brand-blue)] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload size={14} /> Method 1: Upload Bill (Auto Extract)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={methodTab === 'manual'}
              onClick={() => switchMethodTab('manual')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                methodTab === 'manual'
                  ? 'bg-white text-[var(--brand-blue)] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PencilLine size={14} /> Method 2: Manual Entry
            </button>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
            entryMethod === 'upload'
              ? 'bg-blue-50 text-blue-700 border border-blue-200'
              : 'bg-slate-100 text-slate-700 border border-slate-200'
          }`}>
            {entryMethod === 'upload' ? <Upload size={12} /> : <PencilLine size={12} />}
            Saving as: {entryMethod === 'upload' ? 'Bill Upload' : 'Manual Entry'}
          </span>
        </div>

        {/* Method 1 Upload Zone */}
        {methodTab === 'upload' && (
          <div className="rounded-xl border border-dashed border-blue-300 bg-blue-50/50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <b className="block text-sm font-bold text-slate-900">Take a photo or upload the supplier bill</b>
                <p className="mt-0.5 text-xs text-slate-600">
                  Photo, PDF, Excel or CSV. Lay the bill flat, fill the frame with the paper, use bright light without glare, and hold steady. Always check the rows against the photo before saving.
                </p>
                {cameraError && <p className="mt-1 text-xs font-semibold text-rose-700">{cameraError}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => void openCamera()} disabled={extracting} className="pos-primary-action">
                  <Camera size={15} /> <span>Take Photo</span>
                </button>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={(e) => { void handleBillFile(e.target.files?.[0]); e.target.value = ''; }}
                />
                <label className="pos-secondary-action cursor-pointer">
                  {extracting ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                  <span>{extracting ? (extractProgress || 'Extracting bill…') : billFileName ? 'Upload Another Bill' : 'Choose Bill File'}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,.pdf,.xlsx,.csv,.tsv"
                    disabled={extracting}
                    className="sr-only"
                    onChange={(e) => { void handleBillFile(e.target.files?.[0]); }}
                  />
                </label>
                {billFileName && (
                  <button
                    type="button"
                    onClick={() => resetForm('upload')}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Clear Upload
                  </button>
                )}
              </div>
            </div>

            {extractionNote && (
              <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${extractionWarnings.length ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>
                <div className="flex items-start gap-2">
                  {extractionWarnings.length ? <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-amber-600" /> : <CheckCircle2 size={15} className="mt-0.5 flex-shrink-0 text-emerald-600" />}
                  <span>{extractionNote}</span>
                </div>
                {extractedRawText && (
                  <button
                    type="button"
                    onClick={() => setShowRawText((v) => !v)}
                    className="font-bold text-blue-700 hover:underline whitespace-nowrap"
                  >
                    {showRawText ? 'Hide extracted text' : 'View extracted text'}
                  </button>
                )}
              </div>
            )}
            {showRawText && extractedRawText && (
              <pre className="mt-2 max-h-44 overflow-auto rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap">
                {extractedRawText}
              </pre>
            )}
            {extractionError && (
              <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <AlertCircle size={16} className="mt-0.5 flex-shrink-0 text-rose-600" />
                    <div className="min-w-0">
                      <b className="block text-rose-900">This bill could not be read</b>
                      <p className="mt-0.5 break-words text-rose-700">{extractionError}</p>
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    {lastBillFile && (
                      <button
                        type="button"
                        disabled={extracting}
                        onClick={() => void handleBillFile(lastBillFile)}
                        className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setExtractionError(null);
                        setEntryMethod('manual');
                        setMethodTab('manual');
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      Enter manually
                    </button>
                  </div>
                </div>
              </div>
            )}
            {extractionWarnings.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-amber-800">
                {extractionWarnings.map((warn, idx) => <li key={idx}>• {warn}</li>)}
              </ul>
            )}
          </div>
        )}

        {/* Extracted / Manual Purchase Form + Side Bill Preview */}
        <form onSubmit={handleSave} className={`grid gap-5 ${billPreviewUrl ? 'xl:grid-cols-[minmax(0,1fr)_270px]' : ''}`}>
          <div className="min-w-0 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block sm:col-span-2">
                <span className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Building2 size={13} className="text-[var(--brand-blue)]" />
                  Supplier / Shop Name <span className="text-rose-600">*</span>
                </span>
                <input
                  list="olaibooks-suppliers"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder={softwareCompany ? 'e.g. GoDaddy, AWS, Hostinger' : 'e.g. Sri Lakshmi Wholesale Traders'}
                  required
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                />
                <datalist id="olaibooks-suppliers">
                  {knownSuppliers.map((sup) => <option key={sup} value={sup} />)}
                </datalist>
              </label>

              <label className="block">
                <span className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Calendar size={13} className="text-[var(--brand-blue)]" />
                  Purchase Date
                </span>
                <input
                  type="date"
                  required
                  max={todayIso()}
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Receipt size={13} className="text-[var(--brand-blue)]" />
                  Bill / Invoice No.
                </span>
                <input
                  value={billNumber}
                  onChange={(e) => setBillNumber(e.target.value)}
                  placeholder="Optional ref no."
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                />
              </label>
            </div>

            {/* Product Line Items Table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                    Purchased Products ({namedItemsCount || items.length})
                  </span>
                  {(referenceSummary || entryMethod === 'upload') && itemsSum > 0 && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        totalMatchesBill
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      {totalMatchesBill
                        ? `PASS · Matches bill${referenceSummary?.itemCount ? ` (${referenceSummary.itemCount} items)` : ''}`
                        : verification.status === 'unverified'
                          ? 'Not verified · no printed total'
                          : `Check · ${verification.reasons[0]}`}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setItems((prev) => [...prev, makeDraftItem(prev.length)])}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  <Plus size={13} /> Add Product
                </button>
              </div>

              <datalist id="olaibooks-catalog-products">
                {softwareCompany && SOFTWARE_ITEMS.map((name) => <option key={name} value={name} />)}
                {products.map((p) => <option key={p.id} value={p.name} />)}
              </datalist>

              <div className="relative overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="pos-card-table w-full min-w-[620px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                      <th className="w-10 px-2.5 py-2.5 text-center">#</th>
                      <th className="min-w-[210px] px-2.5 py-2.5">Product Name</th>
                      <th className="w-20 px-2 py-2.5 text-right">Qty</th>
                      <th className="w-24 px-2 py-2.5">Unit</th>
                      <th className="w-28 px-2 py-2.5 text-right">Rate (₹)</th>
                      <th className="w-28 px-2 py-2.5 text-right">Amount (₹)</th>
                      <th className="w-10 px-2 py-2.5 text-center">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((row, idx) => {
                      const rowErrs = verification.rowErrors[row.id] || [];
                      const mathOff = rowErrs.length > 0;
                      return (
                      <React.Fragment key={row.id}>
                      <tr
                        className={`transition-colors ${mathOff ? 'bg-rose-50/90 hover:bg-rose-100/70' : 'hover:bg-blue-50/30'}`}
                        title={mathOff ? rowErrs.join(' ') : undefined}
                      >
                        <td className="px-2.5 py-1.5 text-center font-semibold text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            list="olaibooks-catalog-products"
                            aria-label={`Product ${idx + 1} name`}
                            value={row.unreadable?.name ? '' : row.name}
                            onChange={(e) => updateItemRow(row.id, { name: e.target.value })}
                            placeholder={row.unreadable?.name ? 'Unreadable — type name' : softwareCompany ? 'e.g. Domain renewal, hosting' : 'Item / ingredient name'}
                            className={`h-8 w-full rounded-md border bg-white px-2 text-xs font-medium text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none ${row.unreadable?.name ? 'border-rose-400 placeholder:text-rose-500' : 'border-slate-200'}`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="number"
                            aria-label={`Product ${idx + 1} quantity`}
                            min="0.001"
                            step="any"
                            value={row.unreadable?.qty ? '' : row.qty}
                            placeholder={row.unreadable?.qty ? '?' : undefined}
                            onChange={(e) => updateItemRow(row.id, { qty: Number(e.target.value) || 0 }, 'qtyRate')}
                            className={`h-8 w-full rounded-md border bg-white px-2 text-right text-xs font-medium text-slate-900 tabular-nums focus:border-[var(--brand-blue)] focus:outline-none ${row.unreadable?.qty ? 'border-rose-400 placeholder:text-rose-500' : 'border-slate-200'}`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <select
                            aria-label={`Product ${idx + 1} unit`}
                            value={row.unit}
                            onChange={(e) => updateItemRow(row.id, { unit: e.target.value })}
                            className="h-8 w-full rounded-md border border-slate-200 bg-white px-1.5 text-xs text-slate-800 focus:border-[var(--brand-blue)] focus:outline-none"
                          >
                            {!unitOptions.includes(row.unit) && <option value={row.unit}>{row.unit}</option>}
                            {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="number"
                            aria-label={`Product ${idx + 1} rate`}
                            min="0"
                            step="any"
                            value={row.unreadable?.rate ? '' : row.rate}
                            placeholder={row.unreadable?.rate ? '?' : undefined}
                            onChange={(e) => updateItemRow(row.id, { rate: Number(e.target.value) || 0 }, 'qtyRate')}
                            className={`h-8 w-full rounded-md border bg-white px-2 text-right text-xs font-medium text-slate-900 tabular-nums focus:border-[var(--brand-blue)] focus:outline-none ${row.unreadable?.rate ? 'border-rose-400 placeholder:text-rose-500' : 'border-slate-200'}`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5">
                          <input
                            type="number"
                            aria-label={`Product ${idx + 1} amount`}
                            min="0"
                            step="any"
                            value={row.unreadable?.amount ? '' : row.amount}
                            placeholder={row.unreadable?.amount ? '?' : undefined}
                            onChange={(e) => updateItemRow(row.id, { amount: Number(e.target.value) || 0 }, 'amount')}
                            className={`h-8 w-full rounded-md border px-2 text-right text-xs font-bold text-slate-900 tabular-nums focus:border-[var(--brand-blue)] focus:bg-white focus:outline-none ${row.unreadable?.amount ? 'border-rose-400 bg-white placeholder:text-rose-500' : 'border-slate-200 bg-slate-50/70'}`}
                          />
                        </td>
                        <td className="px-1.5 py-1.5 text-center">
                          <button
                            type="button"
                            disabled={items.length <= 1}
                            onClick={() => { setConfirmOverride(false); setItems((prev) => prev.filter((item) => item.id !== row.id)); }}
                            aria-label={`Remove product ${idx + 1}`}
                            className="inline-grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                      {mathOff && (
                        <tr className="bg-rose-50/90">
                          <td />
                          <td colSpan={6} className="px-2 pb-1.5 pt-0 text-[11px] font-semibold text-rose-700">
                            <span className="inline-flex items-center gap-1"><AlertCircle size={12} /> {rowErrs.join(' · ')}</span>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-200 bg-slate-50/90 text-[11px] font-bold text-slate-700">
                      <td colSpan={2} className="px-3 py-2">
                        Items: <span className="text-slate-900">{namedItemsCount || items.length}</span>
                        <span className="mx-2 text-slate-300">|</span>
                        Total Qty: <span className="text-slate-900 tabular-nums">{totalQtySum}</span>
                      </td>
                      <td colSpan={3} className="px-2 py-2 text-right uppercase tracking-wide text-slate-500">
                        Items Subtotal
                      </td>
                      <td className="px-2.5 py-2 text-right font-extrabold text-slate-900 tabular-nums">
                        {money(itemsSum)}
                      </td>
                      <td />
                    </tr>
                    {referenceSummary && referenceSummary.total > 0 && (() => {
                      const roundOff = roundMoney(Number(referenceSummary.roundOff ?? 0) || 0);
                      const taxAdded = roundMoney(Number(referenceSummary.taxAdded) || 0);
                      const computed = roundMoney(itemsSum + taxAdded + roundOff);
                      const diff = roundMoney(referenceSummary.total - computed);
                      const ok = verification.status === 'pass';
                      return (
                        <>
                          {taxAdded > 0 && (
                            <tr className="border-t border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-600">
                              <td colSpan={5} className="px-2 py-1.5 text-right uppercase tracking-wide">GST / tax on bill</td>
                              <td className="px-2.5 py-1.5 text-right tabular-nums">+{money(taxAdded)}</td>
                              <td />
                            </tr>
                          )}
                          {roundOff !== 0 && (
                            <tr className="border-t border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-600">
                              <td colSpan={5} className="px-2 py-1.5 text-right uppercase tracking-wide">Round-off</td>
                              <td className="px-2.5 py-1.5 text-right tabular-nums">{roundOff >= 0 ? '+' : ''}{money(roundOff)}</td>
                              <td />
                            </tr>
                          )}
                          <tr className={`text-[11px] font-bold ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                            <td colSpan={5} className="px-2 py-2 text-right uppercase tracking-wide">
                              {ok
                                ? 'All checks passed (qty × rate, count, qty & total + round-off)'
                                : diff > 0.05
                                  ? `Short of printed total ${money(referenceSummary.total)} — a row may be missing`
                                  : diff < -0.05
                                    ? `More than printed total ${money(referenceSummary.total)} — check for an extra or misread row`
                                    : `${verification.reasons.length} check${verification.reasons.length === 1 ? '' : 's'} need review`}
                            </td>
                            <td className="px-2.5 py-2 text-right font-extrabold tabular-nums">
                              {Math.abs(diff) <= 0.05 ? '₹0.00' : `${diff > 0 ? '−' : '+'}${money(Math.abs(diff))}`}
                            </td>
                            <td />
                          </tr>
                        </>
                      );
                    })()}
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Amount, Payment Mode, Stock Option & Submit */}
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">Total Bill Amount (₹)</span>
                  {totalManuallyEdited && itemsSum > 0 && (
                    <button
                      type="button"
                      onClick={() => { setTotalManuallyEdited(false); setTotalAmountInput(String(itemsSum)); }}
                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      Use items sum ({money(itemsSum)})
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={totalAmountInput}
                  onChange={(e) => { setTotalManuallyEdited(true); setTotalAmountInput(e.target.value); }}
                  placeholder={itemsSum > 0 ? String(itemsSum) : '0.00'}
                  className="h-10 w-full rounded-lg border border-blue-300 bg-blue-50/40 px-3 text-sm font-extrabold text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700">Payment Mode</span>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PurchasePaymentMethod)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                >
                  {PAYMENT_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-700">Notes</span>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional remark"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
                />
              </label>
            </div>

            {entryMethod === 'upload' && verification.status !== 'pass' && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle size={15} className="mt-0.5 flex-shrink-0 text-rose-600" />
                  <div className="min-w-0">
                    <b className="block text-rose-900">
                      {verification.status === 'fail' ? 'Saving blocked: some checks failed' : 'Bill total not verified'}
                    </b>
                    <ul className="mt-1 space-y-0.5">
                      {verification.reasons.map((reason, idx) => <li key={idx}>• {reason}</li>)}
                    </ul>
                  </div>
                </div>
                <label className="flex items-center gap-2 border-t border-rose-200/80 pt-2 font-semibold text-rose-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmOverride}
                    onChange={(e) => setConfirmOverride(e.target.checked)}
                    className="h-4 w-4 rounded border-rose-300 accent-rose-600"
                  />
                  <span>I have checked the bill and confirm these values are correct</span>
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              {trackStock ? <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyToStock}
                  onChange={(e) => setApplyToStock(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[var(--brand-blue)]"
                />
                <span>Add purchased items to <b>Inventory</b> (raw materials, parts &amp; tools) — your Products list is not changed</span>
              </label> : <span />}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => resetForm(methodTab)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  disabled={saving || extracting || (entryMethod === 'upload' && verification.status !== 'pass' && !confirmOverride)}
                  className="pos-primary-action disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                  <span>{saving ? 'Saving…' : 'Save Purchase'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Attached Bill Preview (side-by-side when photo or scanned PDF uploaded) */}
          {billPreviewUrl && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2 self-start">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="truncate">{billFileName || 'Uploaded Bill'}</span>
                <button
                  type="button"
                  onClick={() => setPreviewBill({ shopName: shopName || 'Uploaded Bill', url: billPreviewUrl, fileName: billFileName })}
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                >
                  <Eye size={13} /> Zoom
                </button>
              </div>
              <img
                src={billPreviewUrl}
                alt="Uploaded supplier bill preview"
                className="max-h-80 w-full rounded-lg border border-slate-200 bg-white object-contain"
              />
            </div>
          )}
        </form>
      </div>
      )}

      {/* Purchase History List */}
      {pageTab === 'history' && (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'all', label: `All (${purchases.length})` },
              { id: 'upload', label: `Bill Upload (${stats.uploadCount})` },
              { id: 'manual', label: `Manual (${stats.manualCount})` },
            ] as const).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setHistoryFilter(pill.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  historyFilter === pill.id
                    ? 'border-[var(--brand-blue)] bg-[var(--brand-blue)] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <label className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shop, product or bill no..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:bg-white focus:outline-none"
            />
          </label>
        </div>

        {!visiblePurchases.length ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
            <ShoppingBag size={28} className="mx-auto text-slate-400" />
            <p className="mt-2 text-sm font-bold text-slate-700">No purchases recorded yet</p>
            <p className="mt-0.5 text-xs text-slate-500">Upload a supplier bill or enter a manual purchase above.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {visiblePurchases.map((p) => (
              <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-3.5 hover:border-blue-200 transition">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="text-sm font-extrabold text-slate-900">{p.shopName}</b>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        p.entryMethod === 'upload'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}>
                        {p.entryMethod === 'upload' ? <FileText size={10} /> : <PencilLine size={10} />}
                        {p.entryMethod === 'upload' ? 'Bill Upload' : 'Manual'}
                      </span>
                      {p.addedToStock && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 size={10} /> Added to Inventory
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Date: <b>{dayLabel(p.purchaseDate)}</b>
                      {p.billNumber ? <> · Bill No: <b>{p.billNumber}</b></> : null}
                      <> · Payment: <b>{p.paymentMethod}</b></>
                      {p.billFileName ? <> · File: <b>{p.billFileName}</b></> : null}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <span className="block text-[10px] font-semibold uppercase text-slate-400">Amount</span>
                      <b className="text-base font-extrabold text-slate-900">{money(p.totalAmount)}</b>
                    </div>
                    {p.billPreviewUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewBill({ shopName: p.shopName, url: p.billPreviewUrl!, fileName: p.billFileName })}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                        title="View uploaded bill photo"
                      >
                        <Eye size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (await ask('Delete this purchase?', { text: `${p.shopName} · ${money(p.totalAmount)}`, yes: 'Delete purchase', danger: true })) {
                          void onDeletePurchase(p.id);
                        }
                      }}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-400 hover:border-rose-200 hover:text-rose-600"
                      title="Delete purchase record"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {p.items.length > 0 && (
                  <div className="relative mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50/40">
                    <table className="pos-card-table w-full border-collapse text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-100/70 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          <th className="w-8 px-2.5 py-1.5 text-center">#</th>
                          <th className="px-2.5 py-1.5">Product</th>
                          <th className="px-2.5 py-1.5 text-right">Qty</th>
                          <th className="px-2.5 py-1.5">Unit</th>
                          <th className="px-2.5 py-1.5 text-right">Rate (₹)</th>
                          <th className="px-2.5 py-1.5 text-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {p.items.map((item, idx) => (
                          <tr key={item.id}>
                            <td className="px-2.5 py-1.5 text-center text-slate-400 tabular-nums">{idx + 1}</td>
                            <td className="px-2.5 py-1.5 font-semibold text-slate-800">{item.name}</td>
                            <td className="px-2.5 py-1.5 text-right text-slate-600 tabular-nums">{item.qty}</td>
                            <td className="px-2.5 py-1.5 text-slate-500">{item.unit}</td>
                            <td className="px-2.5 py-1.5 text-right text-slate-600 tabular-nums">{money(item.rate)}</td>
                            <td className="px-2.5 py-1.5 text-right font-bold text-slate-900 tabular-nums">{money(item.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Live camera capture */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Take bill photo">
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <b className="text-sm">Fit the whole bill inside the frame</b>
            <button type="button" onClick={stopCamera} aria-label="Close camera" className="rounded-lg p-1.5 hover:bg-white/10"><X size={18} /></button>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <video ref={videoRef} playsInline muted className="h-full w-full object-contain" />
            <div className="pointer-events-none absolute inset-[6%] rounded-xl border-2 border-dashed border-white/70" />
          </div>
          <div className="flex items-center justify-center gap-4 px-4 py-5">
            <button type="button" onClick={stopCamera} className="rounded-lg border border-white/40 px-4 py-2.5 text-sm font-semibold text-white">Cancel</button>
            <button type="button" onClick={() => void captureFromCamera()} className="grid h-16 w-16 place-items-center rounded-full border-4 border-white bg-white/90 text-slate-900" aria-label="Capture bill photo">
              <Camera size={24} />
            </button>
          </div>
        </div>
      )}

      {/* Bill Zoom Modal */}
      {previewBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewBill(null)}
        >
          <div className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <b className="text-sm font-bold text-slate-900">{previewBill.shopName}</b>
                {previewBill.fileName && <small className="block text-xs text-slate-500">{previewBill.fileName}</small>}
              </div>
              <button
                type="button"
                onClick={() => setPreviewBill(null)}
                aria-label="Close bill preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-auto bg-slate-100 p-4">
              <img src={previewBill.url} alt={previewBill.shopName} className="mx-auto max-h-[68vh] rounded-lg object-contain" />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
