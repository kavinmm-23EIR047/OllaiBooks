'use client';

import * as React from 'react';
import { Banknote, Clock, CreditCard, Minus, Plus, Printer, QrCode, Utensils, X } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Shared types                                                        */
/* ------------------------------------------------------------------ */

/** A variant (sets the price, e.g. Half ₹120) or an add-on (adds to the price, e.g. Cheese +₹20). */
export interface ItemOption {
  name: string;
  price: number;
}

/** One part of a split payment, e.g. Cash ₹200 + UPI ₹150. */
export interface PaymentPart {
  method: string;
  amount: number;
}

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card'] as const;

/** Cart lines with a variant / add-ons / note get their own lineId; plain lines are keyed by product. */
export function lineKeyOf(item: { lineId?: string; productId: string }) {
  return item.lineId || item.productId;
}

/** "Half:120, Full:200" → [{ name: 'Half', price: 120 }, …]. Invalid parts are skipped. */
export function parseOptions(text: string): ItemOption[] {
  return text
    .split(/[,\n]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [name, price] = part.split(':').map((value) => value.trim());
      return { name, price: Number(price) };
    })
    .filter((option) => option.name && Number.isFinite(option.price) && option.price >= 0)
    .slice(0, 30);
}

export function formatOptions(options?: ItemOption[]) {
  return (options || []).map((option) => `${option.name}:${option.price}`).join(', ');
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Adds a single-size weight to the bill name ("Choco Fudge 130g") unless the name already has it. */
export function billItemName(name: string, weight?: string) {
  const w = (weight || '').trim();
  if (!w || w.length > 12) return name;
  const squash = (v: string) => v.toLowerCase().replace(/\s+/g, '');
  return squash(name).includes(squash(w)) ? name : `${name} ${w}`;
}

/* ------------------------------------------------------------------ */
/* Option rows editor (product form): Weight / Flavour / Size / Colour */
/* ------------------------------------------------------------------ */

/** Common option types; the shop can also type its own. */
export const OPTION_TYPES = ['Weight', 'Flavour', 'Size', 'Colour'] as const;

/** One editable row in the product form; price stays a string while typing. */
export interface OptionRow {
  name: string;
  price: string;
}

export function optionRowsFrom(options?: ItemOption[]): OptionRow[] {
  return (options || []).map((option) => ({ name: option.name, price: String(option.price) }));
}

export function optionsFromRows(rows: OptionRow[]): ItemOption[] {
  return rows
    .map((row) => ({ name: row.name.trim(), price: Number(row.price) }))
    .filter((option) => option.name && priceOk(option.price))
    .slice(0, 30);
}

const priceOk = (price: number) => Number.isFinite(price) && price >= 0;

/** Standard cake weights, priced in step with the 500 g price. */
const CAKE_WEIGHTS: Array<[string, number]> = [['500g', 1], ['1kg', 2], ['1.5kg', 3], ['2kg', 4], ['2.5kg', 5], ['3kg', 6]];

export function OptionRowsEditor({
  title,
  hint,
  rows,
  onChange,
  typeLabel,
  onTypeLabelChange,
  basePrice,
  addLabel = 'Add option',
  namePlaceholder,
  pricePrefix = '₹',
}: {
  title: string;
  hint?: string;
  rows: OptionRow[];
  onChange: (rows: OptionRow[]) => void;
  /** When set, shows the option-type picker (Weight, Flavour…). */
  typeLabel?: string;
  onTypeLabelChange?: (label: string) => void;
  /** Used by "Fill cake weights" as the 500 g price. */
  basePrice?: number;
  addLabel?: string;
  namePlaceholder?: string;
  pricePrefix?: string;
}) {
  const showType = typeof typeLabel === 'string' && onTypeLabelChange;
  const isPreset = (OPTION_TYPES as readonly string[]).includes(typeLabel || '');
  const [customType, setCustomType] = React.useState(Boolean(typeLabel) && !isPreset);
  const update = (index: number, patch: Partial<OptionRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const remove = (index: number) => onChange(rows.filter((_, i) => i !== index));
  const add = () => onChange([...rows, { name: '', price: '' }]);
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const half = Number(rows.find((row) => /^500\s*g$/i.test(row.name.trim()))?.price) || Number(rows[0]?.price) || basePrice || 0;
  const fillWeights = () => onChange(CAKE_WEIGHTS.map(([name, factor]) => ({ name, price: half ? String(round2(half * factor)) : '' })));
  const placeholder = namePlaceholder || (typeLabel === 'Weight' ? 'e.g. 1kg' : typeLabel === 'Flavour' ? 'e.g. Choco Truffle' : typeLabel === 'Colour' ? 'e.g. Red' : typeLabel === 'Size' ? 'e.g. Large' : 'Option name');

  return (
    <div className="pos-opt-editor">
      <div className="pos-opt-head">
        <span>
          <b>{title}</b>
          {hint && <small>{hint}</small>}
        </span>
        {rows.length > 0 && <em>{rows.length}</em>}
      </div>

      {showType && (
        <div className="pos-opt-types" role="radiogroup" aria-label="Option type">
          {OPTION_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={!customType && typeLabel === type}
              className={!customType && typeLabel === type ? 'selected' : ''}
              onClick={() => { setCustomType(false); onTypeLabelChange!(type); }}
            >
              {type}
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={customType}
            className={customType ? 'selected' : ''}
            onClick={() => { setCustomType(true); if (isPreset) onTypeLabelChange!(''); }}
          >
            Other…
          </button>
          {customType && (
            <input value={typeLabel} onChange={(e) => onTypeLabelChange!(e.target.value)} maxLength={20} placeholder="e.g. Pack, Shape" aria-label="Custom option type" autoFocus />
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="pos-opt-rows">
          {rows.map((row, index) => {
            const priceBad = row.price !== '' && !priceOk(Number(row.price));
            return (
              <div className="pos-opt-row" key={index}>
                <span className="pos-opt-move">
                  <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(index, -1)}>▲</button>
                  <button type="button" aria-label="Move down" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>▼</button>
                </span>
                <input value={row.name} onChange={(e) => update(index, { name: e.target.value })} placeholder={placeholder} aria-label={`Option ${index + 1} name`} maxLength={40} />
                <label className={`pos-opt-price ${priceBad ? 'bad' : ''}`}>
                  <i>{pricePrefix}</i>
                  <input type="number" min="0" step="0.5" inputMode="decimal" value={row.price} onChange={(e) => update(index, { price: e.target.value })} placeholder="0" aria-label={`Option ${index + 1} price`} />
                </label>
                <button type="button" className="pos-opt-remove" aria-label={`Remove option ${index + 1}`} onClick={() => remove(index)}><X size={14} /></button>
              </div>
            );
          })}
        </div>
      )}

      <div className="pos-opt-actions">
        <button type="button" onClick={add}><Plus size={13} /> {addLabel}</button>
        {showType && typeLabel === 'Weight' && (
          <button type="button" onClick={fillWeights} title="Creates 500g, 1kg, 1.5kg, 2kg, 2.5kg and 3kg priced from the 500g price">
            Fill cake weights 500g – 3kg
          </button>
        )}
        {rows.length > 0 && <button type="button" className="ghost" onClick={() => onChange([])}>Clear all</button>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Item options: variant, add-ons, note, quantity                     */
/* ------------------------------------------------------------------ */

export interface ConfiguredItem {
  variant?: ItemOption;
  addons: ItemOption[];
  note: string;
  quantity: number;
  unitPrice: number;
  displayName: string;
}

export function ItemOptionsModal({
  product,
  money,
  onAdd,
  onClose,
}: {
  product: { name: string; price: number; variants?: ItemOption[]; addons?: ItemOption[]; variantLabel?: string; weight?: string; category?: string };
  money: (value: number) => string;
  onAdd: (item: ConfiguredItem) => void;
  onClose: () => void;
}) {
  const variants = product.variants || [];
  const addons = product.addons || [];
  const [variantIndex, setVariantIndex] = React.useState(0);
  const [picked, setPicked] = React.useState<Set<number>>(new Set());
  const [note, setNote] = React.useState('');
  const [quantity, setQuantity] = React.useState(1);

  const variant = variants[variantIndex];
  // Cakes take a message (printed on the bill and kitchen ticket), like the website's "Message on cake".
  const isCake = /cake|bento/i.test(`${product.category || ''} ${product.name}`);
  const chosenAddons = addons.filter((_, index) => picked.has(index));
  const unitPrice = round2((variant ? variant.price : product.price) + chosenAddons.reduce((sum, a) => sum + a.price, 0));
  // e.g. "Sweetheart 250g (Choco Truffle)" or "Black Forest (1kg)": the bill shows exactly what was sold.
  const baseName = billItemName(product.name, product.variantLabel === 'Weight' ? undefined : product.weight);
  const displayName = [
    variant ? `${baseName} (${variant.name})` : baseName,
    ...chosenAddons.map((a) => `+ ${a.name}`),
  ].join(' ');

  const submit = () => onAdd({ variant, addons: chosenAddons, note: note.trim(), quantity, unitPrice, displayName });

  return (
    <div className="pos-rt-backdrop" role="dialog" aria-modal="true" aria-label={`Options for ${product.name}`} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA') { e.preventDefault(); submit(); } }}>
      <div className="pos-rt-modal">
        <div className="pos-rt-modal-head">
          <h2>{product.name}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        {variants.length > 0 && (
          <fieldset className="pos-rt-group">
            <legend>{product.variantLabel ? `Choose ${product.variantLabel.toLowerCase()}` : 'Choose one'}</legend>
            <div className="pos-rt-chips">
              {variants.map((option, index) => (
                <button key={option.name} type="button" className={index === variantIndex ? 'selected' : ''} onClick={() => setVariantIndex(index)}>
                  {option.name} <small>{money(option.price)}</small>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {addons.length > 0 && (
          <fieldset className="pos-rt-group">
            <legend>Add-ons</legend>
            <div className="pos-rt-chips">
              {addons.map((option, index) => (
                <button
                  key={option.name}
                  type="button"
                  className={picked.has(index) ? 'selected' : ''}
                  onClick={() => setPicked((current) => {
                    const next = new Set(current);
                    if (next.has(index)) next.delete(index); else next.add(index);
                    return next;
                  })}
                >
                  {option.name} <small>+{money(option.price)}</small>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <label className="pos-rt-group">
          <span>{isCake ? 'Message on cake' : 'Note for kitchen'} <small>(optional{isCake ? ' · up to 50 letters' : ''})</small></span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={isCake ? 50 : 120} placeholder={isCake ? 'e.g. Happy Birthday Riya' : 'e.g. less spicy, no onion'} autoFocus={!variants.length && !addons.length} />
        </label>

        <div className="pos-rt-modal-foot">
          <div className="pos-rt-qty">
            <button type="button" aria-label="Decrease" onClick={() => setQuantity((q) => Math.max(1, q - 1))}><Minus size={14} /></button>
            <b>{quantity}</b>
            <button type="button" aria-label="Increase" onClick={() => setQuantity((q) => Math.min(999, q + 1))}><Plus size={14} /></button>
          </div>
          <button type="button" className="pos-primary-action" onClick={submit}>
            Add {money(round2(unitPrice * quantity))}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Split payment                                                       */
/* ------------------------------------------------------------------ */

const METHOD_ICONS: Record<string, typeof Banknote> = { Cash: Banknote, UPI: QrCode, Card: CreditCard };

export function splitRemaining(total: number, parts: PaymentPart[]) {
  return round2(total - parts.reduce((sum, part) => sum + (Number(part.amount) || 0), 0));
}

export function SplitPaymentEditor({
  total,
  parts,
  onChange,
  money,
}: {
  total: number;
  parts: PaymentPart[];
  onChange: (parts: PaymentPart[]) => void;
  money: (value: number) => string;
}) {
  const amountOf = (method: string) => parts.find((part) => part.method === method)?.amount ?? 0;
  const setAmount = (method: string, amount: number) => {
    const others = parts.filter((part) => part.method !== method);
    onChange(amount > 0 ? [...others, { method, amount: round2(amount) }] : others);
  };
  const remaining = splitRemaining(total, parts);

  return (
    <div className="pos-rt-split">
      {PAYMENT_METHODS.map((method) => {
        const Icon = METHOD_ICONS[method];
        return (
          <div key={method} className="pos-rt-split-row">
            <span><Icon size={14} /> {method}</span>
            <input
              type="number"
              min="0"
              inputMode="decimal"
              value={amountOf(method) || ''}
              onChange={(e) => setAmount(method, Number(e.target.value))}
              placeholder="0"
            />
            <button type="button" onClick={() => setAmount(method, amountOf(method) + Math.max(0, remaining))} disabled={remaining <= 0}>
              Rest
            </button>
          </div>
        );
      })}
      <div className={`pos-rt-split-left ${Math.abs(remaining) < 0.01 ? 'ok' : 'due'}`}>
        <span>{remaining > 0 ? 'Still to collect' : remaining < 0 ? 'More than the bill' : 'Fully paid'}</span>
        <b>{money(Math.abs(remaining))}</b>
      </div>
    </div>
  );
}

/** Text for the bill / reports, e.g. "Cash ₹200 + UPI ₹150". */
export function describePayments(parts: PaymentPart[], money: (value: number) => string) {
  return parts.map((part) => `${part.method} ${money(part.amount)}`).join(' + ');
}

/* ------------------------------------------------------------------ */
/* Tables board (running orders)                                       */
/* ------------------------------------------------------------------ */

export interface RunningTable {
  id: string;
  tableNumber: string;
  amount: number;
  itemCount: number;
  createdAt: string;
  unsentKot: number;
}

export function TablesBoard({
  tableCount,
  running,
  money,
  onOpen,
  onTableCountChange,
}: {
  tableCount: number;
  running: RunningTable[];
  money: (value: number) => string;
  onOpen: (tableNumber: string) => void;
  onTableCountChange: (count: number) => void;
}) {
  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const timer = window.setInterval(() => setTick((t) => t + 1), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const byTable = new Map(running.map((order) => [order.tableNumber, order]));
  // Show numbered tables plus any custom-named table that has a running order.
  const names = Array.from(new Set([
    ...Array.from({ length: tableCount }, (_, index) => String(index + 1)),
    ...running.map((order) => order.tableNumber),
  ]));

  return (
    <div className="pos-rt-tables">
      <div className="pos-rt-tables-head">
        <span><Utensils size={14} /> Tables · {running.length} running</span>
        <label>
          Tables
          <input type="number" min={1} max={200} value={tableCount} onChange={(e) => onTableCountChange(Math.max(1, Math.min(200, Number(e.target.value) || 1)))} />
        </label>
      </div>
      <div className="pos-rt-table-grid">
        {names.map((name) => {
          const order = byTable.get(name);
          const minutes = order ? Math.max(0, Math.round((Date.now() - new Date(order.createdAt).getTime()) / 60000)) : 0;
          return (
            <button key={name} type="button" className={`pos-rt-table ${order ? 'running' : 'free'}`} onClick={() => onOpen(name)}>
              <b>{/^\d+$/.test(name) ? `T${name}` : name}</b>
              {order ? (
                <>
                  <span>{money(order.amount)}</span>
                  <small><Clock size={11} /> {minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`} · {order.itemCount} item{order.itemCount === 1 ? '' : 's'}</small>
                  {order.unsentKot > 0 && <i>{order.unsentKot} not sent to kitchen</i>}
                </>
              ) : (
                <small>Free</small>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Day-end (Z) report                                                  */
/* ------------------------------------------------------------------ */

interface ReportSale {
  number: string;
  date: string;
  subtotal: number;
  discount: number;
  gst: number;
  total: number;
  paid?: number;
  balanceDue?: number;
  method: string;
  payments?: PaymentPart[];
  orderType?: string;
  status?: 'void';
  voidReason?: string;
  items: Array<{ name: string; quantity: number; price: number }>;
}

export function summariseDay(sales: ReportSale[], day: string) {
  const sameDay = sales.filter((sale) => sale.date.slice(0, 10) === day || new Date(sale.date).toLocaleDateString('en-CA') === day);
  const live = sameDay.filter((sale) => sale.status !== 'void');
  const voided = sameDay.filter((sale) => sale.status === 'void');
  const sum = (list: ReportSale[], pick: (sale: ReportSale) => number) => round2(list.reduce((total, sale) => total + (Number(pick(sale)) || 0), 0));
  const byPayment = new Map<string, number>();
  for (const sale of live) {
    const collected = Number(sale.paid ?? sale.total) || 0;
    if (collected <= 0) continue;
    const parts = sale.payments?.length ? sale.payments : [{ method: sale.method || 'Other', amount: collected }];
    for (const part of parts) byPayment.set(part.method, round2((byPayment.get(part.method) || 0) + part.amount));
  }
  const byOrderType = new Map<string, { count: number; amount: number }>();
  for (const sale of live) {
    const key = sale.orderType || 'Counter sale';
    const entry = byOrderType.get(key) || { count: 0, amount: 0 };
    byOrderType.set(key, { count: entry.count + 1, amount: round2(entry.amount + sale.total) });
  }
  const items = new Map<string, { quantity: number; amount: number }>();
  for (const sale of live) {
    for (const item of sale.items) {
      const entry = items.get(item.name) || { quantity: 0, amount: 0 };
      items.set(item.name, { quantity: round2(entry.quantity + item.quantity), amount: round2(entry.amount + item.quantity * item.price) });
    }
  }
  return {
    day,
    bills: live.length,
    gross: sum(live, (sale) => sale.subtotal),
    discount: sum(live, (sale) => sale.discount),
    gst: sum(live, (sale) => sale.gst),
    net: sum(live, (sale) => sale.total),
    average: live.length ? round2(sum(live, (sale) => sale.total) / live.length) : 0,
    byPayment: Array.from(byPayment.entries()).sort((a, b) => b[1] - a[1]),
    byOrderType: Array.from(byOrderType.entries()).sort((a, b) => b[1].amount - a[1].amount),
    topItems: Array.from(items.entries()).sort((a, b) => b[1].amount - a[1].amount).slice(0, 10),
    voided: voided.map((sale) => ({ number: sale.number, total: sale.total, reason: sale.voidReason || '' })),
    voidedAmount: sum(voided, (sale) => sale.total),
    firstBill: live.length ? live[live.length - 1].number : '',
    lastBill: live.length ? live[0].number : '',
  };
}

export type DaySummary = ReturnType<typeof summariseDay>;

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** Thermal-friendly HTML body for printing the day-end report. */
export function buildDayEndBody(summary: DaySummary, shopName: string, money: (value: number) => string) {
  const row = (label: string, value: string) => `<div><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
  const day = new Date(`${summary.day}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  return `
    <div class="receipt">
      <header><h1>${esc(shopName)}</h1><div class="doc-title">DAY-END REPORT · ${esc(day)}</div></header>
      <div class="meta">
        ${row('Printed', new Date().toLocaleString('en-IN'))}
        ${summary.bills ? row('Bills', `${summary.firstBill} → ${summary.lastBill}`) : ''}
      </div>
      <div class="totals">
        ${row('Bills', String(summary.bills))}
        ${row('Gross sales', money(summary.gross))}
        ${row('Discounts', `−${money(summary.discount)}`)}
        ${row('GST', money(summary.gst))}
        <div class="grand"><span>NET SALES</span><span>${esc(money(summary.net))}</span></div>
        ${row('Average bill', money(summary.average))}
      </div>
      <div class="words"><b>Payments</b></div>
      <div class="totals">${summary.byPayment.map(([method, amount]) => row(method, money(amount))).join('') || row('No payments', '')}</div>
      <div class="words"><b>Order types</b></div>
      <div class="totals">${summary.byOrderType.map(([type, v]) => row(`${type} (${v.count})`, money(v.amount))).join('') || row('None', '')}</div>
      <div class="words"><b>Top items</b></div>
      <div class="totals">${summary.topItems.map(([name, v]) => row(`${name} × ${v.quantity}`, money(v.amount))).join('') || row('None', '')}</div>
      <div class="words"><b>Cancelled bills: ${summary.voided.length} (${esc(money(summary.voidedAmount))})</b></div>
      <div class="totals">${summary.voided.map((v) => row(`${v.number}${v.reason ? ` · ${v.reason}` : ''}`, money(v.total))).join('')}</div>
      <footer><p class="tiny">Day-end report · OolaiBooks</p></footer>
    </div>`;
}

export function DayEndReportModal({
  sales,
  shopName,
  money,
  onPrint,
  onClose,
}: {
  sales: ReportSale[];
  shopName: string;
  money: (value: number) => string;
  onPrint: (bodyHtml: string, day: string) => void;
  onClose: () => void;
}) {
  const [day, setDay] = React.useState(() => new Date().toLocaleDateString('en-CA'));
  const summary = React.useMemo(() => summariseDay(sales, day), [sales, day]);

  return (
    <div className="pos-rt-backdrop" role="dialog" aria-modal="true" aria-label="Day-end report" onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <div className="pos-rt-modal pos-rt-report">
        <div className="pos-rt-modal-head">
          <h2>Day-end report</h2>
          <button type="button" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <label className="pos-rt-group">
          <span>Date</span>
          <input type="date" value={day} onChange={(e) => setDay(e.target.value || day)} />
        </label>

        <div className="pos-rt-report-kpis">
          <div><span>Net sales</span><b>{money(summary.net)}</b></div>
          <div><span>Bills</span><b>{summary.bills}</b></div>
          <div><span>Average bill</span><b>{money(summary.average)}</b></div>
          <div><span>Cancelled</span><b>{summary.voided.length} · {money(summary.voidedAmount)}</b></div>
        </div>

        <div className="pos-rt-report-cols">
          <section>
            <h3>Totals</h3>
            <dl>
              <div><dt>Gross sales</dt><dd>{money(summary.gross)}</dd></div>
              <div><dt>Discounts</dt><dd>−{money(summary.discount)}</dd></div>
              <div><dt>GST</dt><dd>{money(summary.gst)}</dd></div>
              <div className="strong"><dt>Net sales</dt><dd>{money(summary.net)}</dd></div>
            </dl>
          </section>
          <section>
            <h3>Payments</h3>
            <dl>
              {summary.byPayment.length ? summary.byPayment.map(([method, amount]) => <div key={method}><dt>{method}</dt><dd>{money(amount)}</dd></div>) : <p>No payments.</p>}
            </dl>
          </section>
          <section>
            <h3>Order types</h3>
            <dl>
              {summary.byOrderType.length ? summary.byOrderType.map(([type, v]) => <div key={type}><dt>{type} ({v.count})</dt><dd>{money(v.amount)}</dd></div>) : <p>No orders.</p>}
            </dl>
          </section>
          <section>
            <h3>Top items</h3>
            <dl>
              {summary.topItems.length ? summary.topItems.map(([name, v]) => <div key={name}><dt>{name} × {v.quantity}</dt><dd>{money(v.amount)}</dd></div>) : <p>No items sold.</p>}
            </dl>
          </section>
        </div>

        {summary.voided.length > 0 && (
          <section className="pos-rt-report-voids">
            <h3>Cancelled bills</h3>
            <ul>{summary.voided.map((v) => <li key={v.number}><b>{v.number}</b> · {money(v.total)}{v.reason ? ` · ${v.reason}` : ''}</li>)}</ul>
          </section>
        )}

        <div className="pos-rt-modal-foot">
          <span className="text-xs text-slate-500">Cancelled bills are not counted in sales.</span>
          <button type="button" className="pos-primary-action" onClick={() => onPrint(buildDayEndBody(summary, shopName, money), day)}>
            <Printer size={15} /> Print report
          </button>
        </div>
      </div>
    </div>
  );
}

/** Short two-tone chime for a new website order. Silent if the device blocks audio. */
export function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [880, 1175].forEach((frequency, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + index * 0.18;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.4);
    });
    window.setTimeout(() => { void ctx.close(); }, 1200);
  } catch {
    /* audio not available */
  }
}

/* ------------------------------------------------------------------ */
/* Keyboard shortcuts                                                  */
/* ------------------------------------------------------------------ */

export const BILLING_SHORTCUTS: Array<[string, string]> = [
  ['F1', 'Search items'],
  ['F2', 'New bill'],
  ['F3', 'Hold'],
  ['F4', 'KOT & hold'],
  ['F6', 'Tables'],
  ['F8', 'Split pay'],
  ['F9', 'Save bill'],
  ['F10', 'Day-end'],
];

/** Calls handlers['F1'] … handlers['F10'] on key press (and Ctrl+Enter → F9). */
export function useKeyboardShortcuts(handlers: Record<string, (() => void) | undefined>, enabled: boolean) {
  const ref = React.useRef(handlers);
  ref.current = handlers;
  React.useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const key = event.ctrlKey && event.key === 'Enter' ? 'F9' : event.key;
      const handler = ref.current[key];
      if (!handler || !/^F\d{1,2}$/.test(key)) return;
      // Don't steal shortcuts while a dialog is open.
      if (document.querySelector('.pos-rt-backdrop, [aria-modal="true"]')) return;
      event.preventDefault();
      handler();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
