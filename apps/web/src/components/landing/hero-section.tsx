'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight, Sparkles, CheckCircle2, Play, Download, Quote, WifiOff,
  Plus, Minus, Printer, ShieldCheck, Database, CakeSlice, Shirt, UtensilsCrossed, ShoppingBasket,
  Banknote, CreditCard, QrCode, CalendarRange,
} from 'lucide-react';

type StorePresetKey = 'bakery' | 'boutique' | 'restaurant' | 'grocery';

const STORE_PRESETS: Record<
  StorePresetKey,
  {
    label: string;
    shopName: string;
    billNo: string;
    fyBillNo: string;
    badge: string;
    upiId: string;
    icon: React.ComponentType<{ className?: string }>;
    orderTypes: string[];
    items: Array<{ id: string; tag: string; name: string; price: number; note: string }>;
  }
> = {
  bakery: {
    label: 'Bakery',
    shopName: 'The Chocolate Mine',
    billNo: 'OB-1042',
    fyBillNo: 'OB-26/0018',
    badge: 'Preorders & Custom Cakes',
    upiId: 'chocolatemine@upi',
    icon: CakeSlice,
    orderTypes: ['Counter', 'Preorder'],
    items: [
      { id: 'b1', tag: 'Cakes', name: 'Belgian Truffle Cake (1kg)', price: 1150, note: 'Happy Birthday' },
      { id: 'b2', tag: 'Pastry', name: 'Butter Croissant Box (4)', price: 320, note: 'Fresh batch' },
      { id: 'b3', tag: 'Drinks', name: 'Cold Brew Bottle', price: 160, note: 'Takeaway' },
      { id: 'b4', tag: 'Gift', name: 'Assorted Brownie Pack', price: 420, note: 'Gift wrap' },
    ],
  },
  boutique: {
    label: 'Boutique',
    shopName: 'Kaveri Silk & Studio',
    billNo: 'KT-0891',
    fyBillNo: 'KT-26/0012',
    badge: 'Measurements & Trial Dates',
    upiId: 'kaveristudio@upi',
    icon: Shirt,
    orderTypes: ['Ready-to-Wear', 'Stitching'],
    items: [
      { id: 't1', tag: 'Saree', name: 'Kanchipuram Silk Saree', price: 6800, note: 'Fall & pico' },
      { id: 't2', tag: 'Custom', name: 'Designer Blouse Stitch', price: 1450, note: 'Trial: Sat 5PM' },
      { id: 't3', tag: 'Dupatta', name: 'Organza Bridal Dupatta', price: 950, note: 'Packed' },
      { id: 't4', tag: 'Alter', name: 'Lehenga Fitting & Hem', price: 600, note: 'Urgent' },
    ],
  },
  restaurant: {
    label: 'Restaurant',
    shopName: 'Madras Tiffin & Café',
    billNo: 'MT-2214',
    fyBillNo: 'MT-26/0044',
    badge: 'Tables & Print KOT',
    upiId: 'madrastiffin@upi',
    icon: UtensilsCrossed,
    orderTypes: ['Dine-In · T4', 'Parcel'],
    items: [
      { id: 'r1', tag: 'Tiffin', name: 'Ghee Roast Masala Dosa', price: 140, note: 'Extra chutney' },
      { id: 'r2', tag: 'Beverage', name: 'Madras Filter Coffee', price: 45, note: 'Hot' },
      { id: 'r3', tag: 'Starter', name: 'Paneer Tikka Platter', price: 280, note: 'KOT #14' },
      { id: 'r4', tag: 'Combo', name: 'Mini South Thali', price: 210, note: 'No onion' },
    ],
  },
  grocery: {
    label: 'Grocery',
    shopName: 'Namma Super Market',
    billNo: 'NM-4108',
    fyBillNo: 'NM-26/0109',
    badge: 'Fast Barcode & Stock',
    upiId: 'nammasuper@upi',
    icon: ShoppingBasket,
    orderTypes: ['Counter', 'Delivery'],
    items: [
      { id: 'g1', tag: 'Oils', name: 'Gingelly Oil Cold-Press 1L', price: 340, note: 'Stock: 34' },
      { id: 'g2', tag: 'Honey', name: 'Wild Forest Honey 500g', price: 290, note: 'Stock: 42' },
      { id: 'g3', tag: 'Grains', name: 'Organic Brown Basmati 5kg', price: 620, note: 'Rack B2' },
      { id: 'g4', tag: 'Spices', name: 'Guntur Chilli Powder 200g', price: 120, note: 'MRP ₹130' },
    ],
  },
};

function CompactUpiQrSvg() {
  return (
    <div className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded">
      <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
        <rect width="64" height="64" rx="6" fill="#FFFFFF" />
        <rect x="6" y="6" width="18" height="18" rx="2.5" fill="#0F172A" />
        <rect x="9" y="9" width="12" height="12" rx="1.5" fill="#FFFFFF" />
        <rect x="12" y="12" width="6" height="6" rx="1" fill="#0066FF" />

        <rect x="40" y="6" width="18" height="18" rx="2.5" fill="#0F172A" />
        <rect x="43" y="9" width="12" height="12" rx="1.5" fill="#FFFFFF" />
        <rect x="46" y="12" width="6" height="6" rx="1" fill="#0066FF" />

        <rect x="6" y="40" width="18" height="18" rx="2.5" fill="#0F172A" />
        <rect x="9" y="43" width="12" height="12" rx="1.5" fill="#FFFFFF" />
        <rect x="12" y="46" width="6" height="6" rx="1" fill="#0066FF" />

        <g fill="#0F172A">
          <rect x="28" y="8" width="4" height="4" />
          <rect x="33" y="14" width="4" height="4" />
          <rect x="28" y="20" width="4" height="4" />
          <rect x="8" y="28" width="4" height="4" />
          <rect x="16" y="30" width="6" height="4" />
          <rect x="28" y="28" width="8" height="8" rx="1.5" fill="#0066FF" />
          <rect x="40" y="28" width="5" height="5" />
          <rect x="49" y="30" width="7" height="4" />
          <rect x="30" y="40" width="5" height="5" />
          <rect x="39" y="40" width="6" height="6" />
          <rect x="49" y="42" width="7" height="5" />
          <rect x="29" y="51" width="6" height="5" />
          <rect x="40" y="50" width="5" height="6" />
          <rect x="50" y="51" width="6" height="5" />
        </g>
      </svg>
      <div className="ob-qr-scan pointer-events-none absolute inset-x-1 top-0 h-0.5 rounded-full bg-gradient-to-r from-transparent via-blue-500 to-transparent shadow-[0_0_8px_2px_rgba(37,99,235,0.65)]" />
    </div>
  );
}

function HeroPosSimulator() {
  const [presetKey, setPresetKey] = React.useState<StorePresetKey>('bakery');
  const [autoCycle, setAutoCycle] = React.useState(true);
  const [qty, setQty] = React.useState<Record<string, number>>({ b1: 1, b2: 2, t1: 1, t2: 1, r1: 2, r2: 2, g1: 1, g2: 1 });
  const [gstEnabled, setGstEnabled] = React.useState(true);
  const [fyResetSeries, setFyResetSeries] = React.useState(true);
  const [orderTypeIdx, setOrderTypeIdx] = React.useState(0);
  const [payMode, setPayMode] = React.useState<'upi' | 'cash' | 'card'>('upi');
  const [settledFlash, setSettledFlash] = React.useState(false);

  React.useEffect(() => {
    if (!autoCycle) return;
    const keys: StorePresetKey[] = ['bakery', 'boutique', 'restaurant', 'grocery'];
    const id = window.setInterval(() => {
      setPresetKey((prev) => keys[(keys.indexOf(prev) + 1) % keys.length]);
      setOrderTypeIdx(0);
    }, 4500);
    return () => window.clearInterval(id);
  }, [autoCycle]);

  const preset = STORE_PRESETS[presetKey];
  const activeBillNo = fyResetSeries ? preset.fyBillNo : preset.billNo;
  const cartItems = preset.items.map((item) => ({ ...item, count: qty[item.id] ?? 0 })).filter((item) => item.count > 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.count, 0);
  const gst = gstEnabled ? Math.round(subtotal * 0.05) : 0;
  const grandTotal = subtotal + gst;

  const triggerSettle = () => {
    setSettledFlash(true);
    window.setTimeout(() => setSettledFlash(false), 2400);
  };

  return (
    <div className="relative rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
      {/* Top Bar: Brand Chrome + Live Store Presets */}
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <span className="truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
            Live Counter Demo · {preset.shopName}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Offline Ready
          </span>
        </div>

        {/* Store Preset Switcher + Auto-Tour */}
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Try store presets">
          <button
            type="button"
            onClick={() => setAutoCycle((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition cursor-pointer ${
              autoCycle
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-500'
            }`}
            title={autoCycle ? 'Auto-cycling presets (click to pause)' : 'Paused (click to auto-cycle)'}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${autoCycle ? 'bg-emerald-500 animate-ping' : 'bg-slate-400'}`} />
            <span>{autoCycle ? 'Live Tour' : 'Paused'}</span>
          </button>
          {(Object.keys(STORE_PRESETS) as StorePresetKey[]).map((key) => {
            const p = STORE_PRESETS[key];
            const Icon = p.icon;
            const active = presetKey === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { setAutoCycle(false); setPresetKey(key); setOrderTypeIdx(0); setSettledFlash(false); }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Compact Symmetric 12-Col Grid with Zero Dead Space */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        {/* Left: 2x2 Tactile Counter Tiles + 3-Step Architecture Strip */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex-1 rounded-xl border border-slate-200/90 bg-slate-50/75 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  TAP + TO BILL ITEMS
                </span>
                <span className="hidden sm:inline text-slate-300">·</span>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{preset.badge}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFyResetSeries((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:border-blue-300 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  title="Toggle continuous vs April 1 FY bill numbering"
                >
                  <CalendarRange className="h-3 w-3 text-blue-600" />
                  <span>{fyResetSeries ? 'Apr 1 Reset' : 'Continuous'}</span>
                </button>
                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  {preset.orderTypes.map((ot, i) => (
                    <button
                      key={ot}
                      type="button"
                      onClick={() => setOrderTypeIdx(i)}
                      className={`rounded-md px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                        orderTypeIdx === i ? 'bg-blue-600 text-white' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {ot}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 2x2 Product Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {preset.items.map((item) => {
                const count = qty[item.id] ?? 0;
                const selected = count > 0;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-xl border p-3 transition-all ${
                      selected
                        ? 'border-blue-500 bg-blue-50/50 shadow-sm dark:border-blue-700 dark:bg-blue-950/30'
                        : 'border-slate-200 bg-white hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {item.tag}
                        </span>
                        <p className="mt-1.5 truncate text-xs font-bold text-slate-900 dark:text-white">{item.name}</p>
                        <p className="text-[11px] text-slate-500">{item.note}</p>
                      </div>
                      <span className="text-xs font-extrabold text-blue-600 tabular-nums flex-shrink-0">
                        ₹{item.price.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[10px] font-semibold text-slate-500">
                        {selected ? `In bill: ₹${(item.price * count).toLocaleString('en-IN')}` : 'Tap + to add'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Remove ${item.name}`}
                          onClick={() => { setAutoCycle(false); setQty((prev) => ({ ...prev, [item.id]: Math.max(0, (prev[item.id] ?? 0) - 1) })); }}
                          className="grid h-6 w-6 place-items-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center text-xs font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {count}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add ${item.name}`}
                          onClick={() => { setAutoCycle(false); setQty((prev) => ({ ...prev, [item.id]: Math.min(99, (prev[item.id] ?? 0) + 1) })); }}
                          className="grid h-6 w-6 place-items-center rounded-md bg-blue-600 text-white hover:bg-blue-700 active:scale-95 transition cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Compact 3-Step Process Flow Strip with Moving Data Beams */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="relative overflow-hidden flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="ob-flow-beam pointer-events-none absolute bottom-0 left-0 h-0.5 w-16 bg-gradient-to-r from-transparent via-emerald-500 to-transparent" />
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white flex-shrink-0">
                <WifiOff className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-emerald-950 dark:text-emerald-200">1. Offline Counter</p>
                <p className="truncate text-[10px] text-emerald-700 dark:text-emerald-400">Instant save, zero lag</p>
              </div>
            </div>
            <div className="relative overflow-hidden flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2.5 dark:border-blue-900/50 dark:bg-blue-950/20">
              <div className="ob-flow-beam pointer-events-none absolute bottom-0 left-0 h-0.5 w-16 bg-gradient-to-r from-transparent via-blue-500 to-transparent" style={{ animationDelay: '0.6s' }} />
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white flex-shrink-0">
                <Printer className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-blue-950 dark:text-blue-200">2. Receipt &amp; UPI QR</p>
                <p className="truncate text-[10px] text-blue-700 dark:text-blue-400">Thermal 58/80mm &amp; A4</p>
              </div>
            </div>
            <div className="relative overflow-hidden flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-2.5 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <div className="ob-flow-beam pointer-events-none absolute bottom-0 left-0 h-0.5 w-16 bg-gradient-to-r from-transparent via-indigo-500 to-transparent" style={{ animationDelay: '1.2s' }} />
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white flex-shrink-0">
                <Database className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-indigo-950 dark:text-indigo-200">3. Gzip Cloud Sync</p>
                <p className="truncate text-[10px] text-indigo-700 dark:text-indigo-400">Your own Setting DB</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Sleek Receipt Summary + Dynamic Compact Payment & Print */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50/90 to-white p-4 shadow-sm dark:border-slate-700 dark:from-slate-800/70 dark:to-slate-900">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-dashed border-slate-300 pb-2.5 dark:border-slate-700">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">LIVE BILL · {preset.orderTypes[orderTypeIdx]}</span>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">{activeBillNo}</h4>
              </div>
              <button
                type="button"
                onClick={() => setGstEnabled((v) => !v)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
                  gstEnabled
                    ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300'
                    : 'border-slate-200 bg-slate-100 text-slate-600'
                }`}
              >
                GST {gstEnabled ? '5% ON' : 'OFF'}
              </button>
            </div>

            <div className="mt-3 space-y-1.5 min-h-[72px] text-xs">
              {cartItems.length > 0 ? (
                cartItems.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2 text-slate-700 dark:text-slate-300">
                    <span className="truncate">{item.count}× {item.name}</span>
                    <span className="font-semibold tabular-nums flex-shrink-0">₹{(item.price * item.count).toLocaleString('en-IN')}</span>
                  </div>
                ))
              ) : (
                <p className="py-5 text-center text-[11px] text-slate-400">Tap + on any item card to build a bill</p>
              )}
            </div>

            <div className="mt-3 border-t border-dashed border-slate-300 pt-2.5 space-y-1 text-xs dark:border-slate-700">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span className="tabular-nums">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              {gstEnabled && (
                <div className="flex justify-between text-slate-500">
                  <span>CGST + SGST (5%)</span>
                  <span className="tabular-nums">₹{gst.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-base font-black text-blue-600 dark:text-blue-400">
                <span>Total Payable</span>
                <span className="tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          {/* Payment Method Switch + Compact Dynamic UPI QR + Print CTA */}
          <div className="mt-3 space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {([
                ['upi', 'UPI QR', QrCode],
                ['cash', 'Cash', Banknote],
                ['card', 'Card', CreditCard],
              ] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPayMode(key)}
                  className={`inline-flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    payMode === key
                      ? 'bg-white text-blue-700 shadow-xs dark:bg-slate-900 dark:text-blue-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {payMode === 'upi' ? (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-950">
                <div className="rounded-lg border border-slate-200 p-1 bg-white">
                  <CompactUpiQrSvg />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold text-slate-900 dark:text-white">Scan &amp; Pay UPI</span>
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-700 tabular-nums">
                      ₹{grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="truncate font-mono text-[10px] text-slate-500 mt-0.5">{preset.upiId}</p>
                  <p className="text-[10px] text-emerald-700 font-semibold mt-0.5">GPay · PhonePe · Paytm · Zero Fee</p>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs dark:border-slate-700 dark:bg-slate-950">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  {payMode === 'cash' ? 'Instant Cash Drawer Settlement' : 'POS Card Terminal Settlement'}
                </span>
                <span className="font-extrabold text-slate-900 dark:text-white tabular-nums">₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            )}

            <button
              type="button"
              onClick={triggerSettle}
              disabled={grandTotal === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-blue-500/20 hover:bg-blue-700 active:scale-[0.99] disabled:opacity-40 transition cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>{settledFlash ? `Saved & Printed (${activeBillNo})` : `Save & Print Bill · ₹${grandTotal.toLocaleString('en-IN')}`}</span>
            </button>

            {settledFlash && (
              <div className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                <span>Saved offline + queued for gzip Setting Cloud sync!</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeroSection() {
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);

  React.useEffect(() => {
    try {
      setIsLoggedIn(Boolean(sessionStorage.getItem('billpilot_jwt_token')));
    } catch {
      setIsLoggedIn(false);
    }
  }, []);

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/70 via-white to-white pt-8 pb-14 sm:pt-12 sm:pb-20 lg:pt-14 lg:pb-24 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <div className="ob-hero-glow pointer-events-none absolute -top-24 left-1/2 h-[380px] w-[760px] rounded-full bg-blue-500/10 blur-[120px]" />

      <div className="relative w-full px-4 sm:px-6 lg:px-10 xl:px-14">
        {/* Product Pill */}
        <div className="flex justify-center">
          <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-blue-200 bg-white/90 px-4 py-1.5 text-xs font-semibold text-blue-700 shadow-xs backdrop-blur dark:border-blue-900/60 dark:bg-slate-900/80 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-600 animate-pulse flex-shrink-0" />
            <span className="font-bold">OlaiBooks</span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="text-slate-600 dark:text-slate-300">
              Offline-First GST POS · First 15 Days Free Trial
            </span>
          </div>
        </div>

        {/* Main Hero Copy */}
        <div className="mx-auto mt-5 max-w-4xl text-center">
          <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-5xl lg:text-[54px] lg:leading-[1.08] dark:text-white">
            Fast Offline Billing Built for{' '}
            <span className="bg-gradient-to-r from-blue-600 via-sky-500 to-indigo-600 bg-clip-text text-transparent">
              Every Indian Shop
            </span>
          </h1>

          {/* Heritage Bilingual Quotes Card */}
          <figure className="mx-auto mt-5 max-w-2xl rounded-2xl border border-blue-200/80 bg-white/90 px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm backdrop-blur-sm dark:border-blue-900/60 dark:bg-slate-900/75">
            <blockquote className="flex flex-col items-center gap-1 sm:flex-row sm:justify-center sm:gap-2.5 text-center">
              <Quote className="hidden sm:block h-4 w-4 text-blue-600 flex-shrink-0" />
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                &ldquo;Olaiyil irundhu digital kanaku vari&rdquo;
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">·</span>
              <span className="text-sm sm:text-base font-bold text-blue-700 dark:text-blue-400">
                &ldquo;From palm leaves to digital accounting&rdquo;
              </span>
            </blockquote>
          </figure>

          <p className="mx-auto mt-5 max-w-2xl text-sm sm:text-base lg:text-lg leading-relaxed text-slate-600 dark:text-slate-300">
            Tailored for Bakeries, Boutiques, Restaurants, Salons &amp; Retail Stores. Bill without internet on Windows, Android &amp; Web, connect your own website orders securely and easily, print Rule 46 GST receipts with UPI QR, and sync compressed backups to your own Setting Cloud Postgres.
          </p>

          {/* Clean Primary CTA Pair */}
          <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4">
            {isLoggedIn ? (
              <Link
                href="/web-offline"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm sm:text-base font-bold text-white shadow-lg shadow-blue-500/25 hover:bg-blue-700 active:scale-[0.98] transition-all"
              >
                <span>Open Offline POS</span>
                <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Link>
            ) : (
              <Link
                href="/login?mode=register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm sm:text-base font-bold text-white shadow-lg shadow-blue-500/25 hover:bg-blue-700 active:scale-[0.98] transition-all"
              >
                <Sparkles className="h-4 w-4 text-sky-200" />
                <span>Start 15-Day Free Trial</span>
                <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Link>
            )}
            <a
              href="#download-app"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm sm:text-base font-bold text-slate-800 shadow-xs hover:bg-slate-50 active:scale-[0.98] transition-all dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <Download className="h-4 w-4 text-blue-600" />
              <span>Download Windows &amp; APK</span>
            </a>
          </div>

          {/* Secondary Quick Action Links */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
            {!isLoggedIn && (
              <Link href="/login" className="hover:text-blue-600 transition-colors">
                Sign In to Offline POS →
              </Link>
            )}
            <Link href="/web-offline" className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors">
              <WifiOff className="h-3.5 w-3.5 text-emerald-600" />
              Open Web Offline POS →
            </Link>
            <a href="#pricing" className="hover:text-blue-600 transition-colors">
              ₹8,000 Setup + ₹1,200/mo Pricing
            </a>
            <a href="#interactive-tour" className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors">
              <Play className="h-3 w-3 text-blue-600 fill-blue-600" />
              Interactive Tour
            </a>
          </div>

          {/* Trust Bar */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              15-Day Free Trial · No Card Needed
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Works Without Internet
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Thermal 58/80mm &amp; A4 GST PDF
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Connect Your Own Website Orders Securely
            </span>
          </div>
        </div>

        {/* Hero Interactive POS Simulator */}
        <div className="mt-10 sm:mt-12">
          <HeroPosSimulator />
        </div>

        {/* Clean Responsive KPI Grid */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs hover:shadow-md transition dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-blue-600">15 Days</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">Free Full-Feature Trial</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs hover:shadow-md transition dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600">₹8,000</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">One-Time Offline POS License</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs hover:shadow-md transition dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-blue-600">₹1,200/mo</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">Monthly Maintenance &amp; Updates</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-xs hover:shadow-md transition dark:border-slate-800 dark:bg-slate-900">
            <p className="text-2xl sm:text-3xl font-extrabold text-indigo-600">~77%</p>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">Cloud Data Saved via Gzip</p>
          </div>
        </div>
      </div>

      {/* Full-Bleed Continuous Moving Capabilities Marquee */}
      <div className="mt-10 w-full overflow-hidden border-y border-slate-200/90 bg-white/95 py-3 shadow-xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="ob-marquee-track text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-8 px-4">
              <span className="inline-flex items-center gap-1.5 text-blue-700 dark:text-blue-400"><span className="h-2 w-2 rounded-full bg-blue-600" /> 15-Day Free Trial</span>
              <span>Offline POS · ₹8,000 One-Time + ₹1,200/mo</span>
              <span className="text-emerald-700 dark:text-emerald-400">Works 100% Without Internet</span>
              <span>Bakery · Boutique · Restaurant · Salon · Grocery</span>
              <span>April 1 FY Bill Reset or Continuous</span>
              <span>Thermal 58/80mm &amp; Rule 46 GST PDF</span>
              <span>Connect Your Own Website Orders Securely &amp; Easily</span>
              <span>Setting Cloud Gzip Postgres Sync</span>
              <span>Windows (.EXE) · Android (.APK) · Web</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
