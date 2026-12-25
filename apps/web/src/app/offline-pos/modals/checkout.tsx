import {
  Banknote, Check, ChevronDown, IndianRupee, X, Upload, FileText, QrCode, Landmark, CreditCard, Layers,
  MapPin, Image as ImageIcon,
} from 'lucide-react';
import * as React from 'react';
import { flushSync } from 'react-dom';
import { SplitPaymentEditor, lineKeyOf, splitRemaining } from '../restaurant-tools';
import { displayName } from '@/lib/display-name';
import { sanitizeIntDigits, blockNonIntKeyDown, roundMoney, money, GSTIN_PATTERN } from '../pos-shared';
import { CATEGORY_DETAILS, readDetails, writeDetails } from '@/lib/business-domains';
import { BillDetailFields } from '../bill-detail-fields';
import type { Pos } from '../use-offline-pos';

/** Checkout popup: customer, delivery and design (pre-orders), advance and payment. */
export function CheckoutModal({ pos }: { pos: Pos }) {
  const {
    industry, features, cart, customer: initialCustomer, setCustomer, phone: initialPhone, setPhone, orderType, customerState,
    setCustomerState, customerGstin: initialGstin, setCustomerGstin, customerAddress, setCustomerAddress,
    todayIsoDate, deliveryDate, setDeliveryDate, customisationDescription,
    setCustomisationDescription, customisationCharge, setCustomisationCharge, customisationImage,
    setCustomisationImage, advanceAmount, setAdvanceAmount, checkoutOpen, setCheckoutOpen,
    checkoutStep, setCheckoutStep, method, setMethod, cashTendered, setCashTendered, splitParts,
    setSplitParts, taxRate, savingSale, recentCustomers, isInterstateSale,
    isPreorder, customisationChargeAmount, grossSubtotal, discountAmount, effectiveTaxEnabled,
    simpleGstOnly, taxInclusive, gst, total, taxableValue, hasBillableItems, effectiveAdvance,
    preorderBalance, amountCollectedNow, cashChange, finishSale, handleCustomisationFileChange,
  } = pos;
  const bookingFields = features.orderDetails ? CATEGORY_DETAILS[industry.key].booking : [];
  const bookingNote = readDetails(customisationDescription, bookingFields);
  const usesAdvancePayment = isPreorder || industry.key === 'software';
  // Keep fast keystrokes inside the checkout. Updating the POS state on every
  // character also re-renders the billing screen and its large bill history.
  const [draft, setDraft] = React.useState(() => ({
    customer: initialCustomer, phone: initialPhone, gstin: initialGstin, state: customerState,
  }));
  const draftRef = React.useRef(draft);
  const [touched, setTouched] = React.useState({ customer: false, phone: false, gstin: false });
  const phoneInput = React.useRef<HTMLInputElement>(null);
  const finishSaleRef = React.useRef(finishSale);
  finishSaleRef.current = finishSale;
  const updateDraft = (patch: Partial<typeof draft>) => {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    setDraft(next);
  };
  const commitDraft = () => {
    const next = draftRef.current;
    setCustomer(next.customer);
    setPhone(next.phone);
    setCustomerGstin(next.gstin);
    setCustomerState(next.state);
  };
  const fillKnownCustomer = (match: typeof recentCustomers[number]) => {
    const current = draftRef.current;
    updateDraft({
      customer: match.name,
      phone: current.phone || match.phone || '',
      state: current.state || match.state || '',
    });
  };
  const { customer, phone, gstin: customerGstin } = draft;
  const customerGstinValid = !customerGstin.trim() || GSTIN_PATTERN.test(customerGstin.trim().toUpperCase());
  if (!(checkoutOpen && (hasBillableItems || isPreorder))) return null;
  const phoneDigits = phone.replace(/\D/g, '');
  const phoneOk = phoneDigits.length >= 10;
  const splitOk = !(method === 'Split' && amountCollectedNow > 0 && (splitParts.length < 1 || Math.abs(splitRemaining(amountCollectedNow, splitParts)) >= 0.01));
  // Customer name + mobile are required on every bill.
  const nameOk = Boolean(customer.trim());
  const customerDone = nameOk && phoneOk && customerGstinValid;
  const deliveryDone = !isPreorder || Boolean(deliveryDate);
  const paymentDone = splitOk;
  const missing: string[] = [];
  if (!hasBillableItems) missing.push('an item or customisation charge');
  if (!nameOk) missing.push('customer name');
  if (!phoneOk) missing.push('10-digit phone');
  if (!customerGstinValid) missing.push('valid GSTIN');
  if (isPreorder && !deliveryDate) missing.push('delivery date');
  if (!splitOk) missing.push(`split total of ${money(amountCollectedNow)}`);
  const ready = missing.length === 0 && !savingSale;
  const confirm = () => {
    if (!ready) return;
    // The save handler must see the latest committed customer details.
    flushSync(commitDraft);
    setCheckoutOpen(false);
    void finishSaleRef.current();
  };
  const close = () => { commitDraft(); setCheckoutOpen(false); };
  const steps: Array<{ id: 'customer' | 'delivery' | 'payment'; title: string; required: boolean; done: boolean; summary: string }> = [
    {
      id: 'customer',
      title: 'Customer',
      required: true,
      done: customerDone,
      summary: customerDone
        ? `${customer.trim()} · ${phone}`
        : [!nameOk && 'Name', !phoneOk && 'phone', !customerGstinValid && 'valid GSTIN'].filter(Boolean).join(' & ') + ' required',
    },
    ...(isPreorder ? [{
      id: 'delivery' as const,
      title: 'Delivery & design',
      required: true,
      done: deliveryDone,
      summary: deliveryDate
        ? `${new Date(deliveryDate).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short' })}${customisationDescription ? ' · design noted' : ''}${customisationImage ? ' · photo' : ''}`
        : 'Delivery date required',
    }] : []),
    {
      id: 'payment',
      title: isPreorder ? 'Advance & payment' : industry.key === 'software' ? 'Invoice payment' : 'Payment',
      required: true,
      done: paymentDone,
      summary: amountCollectedNow > 0 ? `${money(amountCollectedNow)} by ${method}` : 'Nothing collected now',
    },
  ];
  const goNext = (id: string) => {
    const index = steps.findIndex(step => step.id === id);
    const next = steps.slice(index + 1).find(step => !step.done) || steps[index + 1];
    setCheckoutStep(next ? next.id : 'payment');
  };
  return (
    <div
      className="fixed inset-0 z-[66] flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4"
      role="dialog" aria-modal="true" aria-label={isPreorder ? 'Book pre-order' : industry.key === 'software' ? 'Complete client invoice' : 'Complete bill'}
      onClick={close}
      onKeyDown={e => { if (e.key === 'Escape') close(); }}
    >
      <div className="pos-preorder-sheet pos-checkout-sheet" onClick={e => e.stopPropagation()}>
        <div className="pos-preorder-head">
          <div>
            <h2>{isPreorder ? 'Book pre-order' : industry.key === 'software' ? 'Complete client invoice' : 'Complete bill'}</h2>
            <span>{cart.reduce((n, item) => n + item.quantity, 0)} item{cart.reduce((n, item) => n + item.quantity, 0) === 1 ? '' : 's'} · {orderType} · {money(total)}</span>
          </div>
          <button type="button" className="pos-row-action" aria-label="Close" onClick={close}><X size={16} /></button>
        </div>

        <div className="pos-checkout-body text-xs">
          {/* Steps (drop-down) */}
          <div className="pos-steps">
            {steps.map((step, index) => {
              const open = checkoutStep === step.id;
              return (
                <div key={step.id} className={`pos-step ${open ? 'open' : ''} ${step.done ? 'done' : step.required ? 'todo' : ''}`}>
                  <button type="button" className="pos-step-head" aria-expanded={open} onClick={() => setCheckoutStep(step.id)}>
                    <i>{step.done && !open ? <Check size={13} /> : index + 1}</i>
                    <span className="pos-step-title">
                      <b>{step.title}{step.required && <em> *</em>}</b>
                      {!open && <small>{step.summary}</small>}
                    </span>
                    <ChevronDown size={16} className={open ? 'rotate-180 transition' : 'transition'} />
                  </button>

                  {open && step.id === 'customer' && (
                    <div className="pos-step-body space-y-2.5">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="pos-field-label">
                          <label htmlFor="checkout-customer-name">{industry.customerLabel} name <span className="text-rose-600">*</span></label>
                          <div className="relative">
                            <input
                              id="checkout-customer-name"
                              autoFocus
                              autoComplete="off"
                              value={customer}
                              onChange={e => updateDraft({ customer: e.target.value })}
                              onBlur={() => {
                                const match = recentCustomers.find(c => c.name.toLowerCase() === draftRef.current.customer.trim().toLowerCase());
                                if (match) fillKnownCustomer(match);
                                setTouched(t => ({ ...t, customer: true }));
                                commitDraft();
                              }}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  phoneInput.current?.focus();
                                }
                              }}
                              placeholder="Type customer name"
                              aria-invalid={touched.customer && !nameOk}
                              className={touched.customer && !nameOk ? 'pos-input-required' : ''}
                            />
                          </div>
                          {touched.customer && !nameOk && <small className="pos-field-error">Enter the customer name.</small>}
                        </div>
                        <label className="pos-field-label">
                          <span>Phone <span className="text-rose-600">*</span></span>
                          <input
                            ref={phoneInput}
                            inputMode="tel"
                            autoComplete="off"
                            maxLength={15}
                            value={phone}
                            onChange={e => updateDraft({ phone: e.target.value.replace(/[^\d+ ]/g, '') })}
                            onBlur={() => { setTouched(t => ({ ...t, phone: true })); commitDraft(); }}
                            placeholder="10-digit mobile (required)"
                            aria-invalid={touched.phone && !phoneOk}
                            className={touched.phone && !phoneOk ? 'pos-input-required' : ''}
                          />
                          {touched.phone && !phoneOk && <small className="pos-field-error">{phoneDigits.length ? 'Enter a 10-digit mobile number.' : 'Enter the mobile number.'}</small>}
                        </label>
                      </div>
                      <label className="pos-field-label">
                        <span>Customer GSTIN <span className="font-normal text-slate-500">(only for business customers)</span></span>
                        <input value={customerGstin} onChange={e => updateDraft({ gstin: e.target.value.toUpperCase() })} onBlur={() => { setTouched(t => ({ ...t, gstin: true })); commitDraft(); }} maxLength={15} placeholder="33ABCDE1234F1Z5" aria-invalid={touched.gstin && !customerGstinValid} className={touched.gstin && !customerGstinValid ? 'pos-input-required' : ''} />
                        {touched.gstin && !customerGstinValid && <small className="pos-field-error">A GSTIN has 15 characters. Fix it or leave it empty.</small>}
                      </label>
                      {features.orderDetails && !isPreorder && <BillDetailFields pos={pos} mode="counter" phone={phone} />}
                      <button type="button" className="pos-primary-action" disabled={!customerDone} onClick={() => { commitDraft(); goNext('customer'); }}>Continue</button>
                    </div>
                  )}

                  {open && step.id === 'delivery' && (
                    <div className="pos-step-body space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">Booking Date</span>
                    <b className="text-xs font-bold text-slate-800">Today · {todayIsoDate}</b>
                  </div>

                  <label className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 block">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                      Delivery Date <span className="text-rose-600">*</span>
                    </span>
                    <input
                      type="date"
                      min={todayIsoDate}
                      value={deliveryDate}
                      onChange={e => setDeliveryDate(e.target.value)}
                      className="mt-0.5 w-full bg-transparent text-xs font-bold text-slate-900 outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <MapPin size={12} className="text-[var(--brand-blue)]" />
                    Delivery / Customer Address
                  </span>
                  <textarea
                    rows={2}
                    value={customerAddress}
                    onChange={e => setCustomerAddress(e.target.value)}
                    placeholder="Door / shop no., street, landmark, area, PIN"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-blue)] focus:outline-none"
                  />
                </label>
                {features.orderDetails && <BillDetailFields pos={pos} mode="booking" phone={phone} />}
                <label className="block">
                  <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <FileText size={12} className="text-[var(--brand-blue)]" />
                    {industry.notesLabel}
                  </span>
                  <textarea
                    rows={2}
                    value={bookingNote.rest}
                    onChange={e => setCustomisationDescription(writeDetails(bookingNote.values, e.target.value, bookingFields))}
                    placeholder={industry.notesPlaceholder}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-blue)] focus:outline-none"
                  />
                </label>

                {features.customDesignNotes && (
                  <>
                <label className="block">
                  <span className="mb-1 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <IndianRupee size={12} className="text-[var(--brand-blue)]" />
                      Extra / Customisation Charge (₹)
                    </span>
                    <small className="text-[10px] font-semibold text-slate-500">Whole numbers only</small>
                  </span>
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 focus-within:border-[var(--brand-blue)]">
                    <span className="text-xs font-bold text-slate-500">₹</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={7}
                      value={customisationCharge}
                      onKeyDown={blockNonIntKeyDown}
                      onChange={e => setCustomisationCharge(sanitizeIntDigits(e.target.value))}
                      placeholder="0"
                      aria-label="Customisation charge amount in whole rupees"
                      className="w-full bg-transparent text-xs font-bold text-slate-900 placeholder:text-slate-400 outline-none"
                    />
                  </div>
                </label>

                <div>
                  <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                    <ImageIcon size={12} className="text-[var(--brand-blue)]" />
                    Reference / Design Photo
                  </span>
                  {customisationImage ? (
                    <div className="flex items-center gap-2.5 rounded-lg border border-blue-200 bg-white p-2">
                      <img
                        src={customisationImage}
                        alt="Customisation preview"
                        className="h-14 w-14 rounded-lg border border-slate-200 object-cover flex-shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-800 truncate">Reference image attached</p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          <label className="cursor-pointer text-[11px] font-bold text-[var(--brand-blue)] hover:underline">
                            Change photo
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={handleCustomisationFileChange}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => setCustomisationImage('')}
                            className="text-[11px] font-bold text-rose-600 hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-blue-300 bg-white px-3 py-2.5 text-[11px] font-bold text-blue-700 hover:bg-blue-50 transition">
                      <Upload size={14} />
                      <span>Upload customisation / reference image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={handleCustomisationFileChange}
                      />
                    </label>
                  )}
                </div>
                  </>
                )}
                      <button type="button" className="pos-primary-action" disabled={!deliveryDone} onClick={() => goNext('delivery')}>Continue</button>
                    </div>
                  )}

                  {open && step.id === 'payment' && (
                    <div className="pos-step-body space-y-2.5">
                      {usesAdvancePayment && (
                        <div className="space-y-1.5">
                          <span className="block font-semibold text-slate-700">{industry.key === 'software' ? 'Payment status' : 'Advance taken now'}</span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(industry.key === 'software' ? [
                              { label: 'Pending balance', val: 0 },
                              { label: 'Advance 25%', val: roundMoney(total * 0.25) },
                              { label: 'Advance 50%', val: roundMoney(total * 0.5) },
                              { label: 'Fully paid', val: total },
                            ] : [
                              { label: 'No advance', val: 0 },
                              { label: '25%', val: roundMoney(total * 0.25) },
                              { label: '50%', val: roundMoney(total * 0.5) },
                              { label: 'Full', val: total },
                            ]).map(preset => (
                              <button key={preset.label} type="button" onClick={() => setAdvanceAmount(preset.val)}
                                className={`pos-chip ${effectiveAdvance === preset.val ? 'active' : ''}`}>{preset.label}</button>
                            ))}
                            <label className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-bold">
                              ₹<input type="number" min="0" max={total} value={advanceAmount === '' ? '' : advanceAmount}
                                onChange={e => { const raw = e.target.value; if (raw === '') { setAdvanceAmount(''); return; } const v = Number(raw); setAdvanceAmount(Number.isFinite(v) ? Math.min(total, Math.max(0, v)) : 0); }}
                                className="w-20 bg-transparent text-right outline-none" placeholder="0" />
                            </label>
                          </div>
                        </div>
                      )}
                      {amountCollectedNow > 0 ? (
                        <>
                          <span className="block font-semibold text-slate-700">Paid by</span>
                          <div className="pos-payment-methods">
                            {[
                              { id: 'UPI', label: 'UPI', icon: QrCode },
                              { id: 'Cash', label: 'Cash', icon: Banknote },
                              { id: 'Card', label: 'Card', icon: CreditCard },
                              ...(industry.key === 'software' ? [{ id: 'Bank transfer', label: 'Bank', icon: Landmark }] : []),
                              { id: 'Split', label: 'Split', icon: Layers },
                            ].map(m => {
                              const Icon = m.icon;
                              return (
                                <button key={m.id} type="button" className={method === m.id ? 'selected' : ''} onClick={() => setMethod(m.id)}>
                                  <Icon size={14} /><span>{m.label}</span>
                                </button>
                              );
                            })}
                          </div>
                          {method === 'Split' && (
                            <SplitPaymentEditor total={amountCollectedNow} parts={splitParts} onChange={setSplitParts} money={money} />
                          )}
                          {method === 'Cash' && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="mr-1 font-semibold text-slate-700">Cash received</span>
                                {[Math.ceil(amountCollectedNow), 100, 200, 500, 2000].filter((v, idx, arr) => v >= amountCollectedNow && arr.indexOf(v) === idx).slice(0, 4).map(amt => (
                                  <button key={amt} type="button" onClick={() => setCashTendered(amt)} className={`pos-chip ${cashTendered === amt ? 'active' : ''}`}>
                                    {amt === Math.ceil(amountCollectedNow) ? 'Exact' : `₹${amt}`}
                                  </button>
                                ))}
                                <input type="number" min="0" value={cashTendered} onChange={e => setCashTendered(e.target.value === '' ? '' : Number(e.target.value))}
                                  placeholder={String(Math.ceil(amountCollectedNow))} className="ml-auto h-8 w-24 rounded-lg border border-slate-300 bg-white px-2 text-right font-bold text-slate-900" />
                              </div>
                              {typeof cashTendered === 'number' && cashTendered > 0 && (
                                <div className={`flex items-center justify-between text-sm font-bold ${cashChange >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                  <span>{cashChange >= 0 ? 'Change to return' : 'Short by'}</span><span>{money(Math.abs(cashChange))}</span>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="rounded-lg bg-slate-50 p-2.5 text-slate-600">Nothing collected now — {industry.key === 'software' ? `pending balance will be ${money(total)}.` : `the full ${money(total)} is due on delivery.`}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bill summary */}
          <aside className="pos-checkout-summary space-y-2.5">
            <h3>Bill summary</h3>
            <div className="pos-checkout-lines">
              {cart.map(item => (
                <div key={lineKeyOf(item)}>
                  <span className="min-w-0 truncate"><b>{displayName(item)}</b> <small>× {item.quantity}</small></span>
                  <b className="tabular-nums">{money(item.price * item.quantity)}</b>
                </div>
              ))}
              {isPreorder && customisationChargeAmount > 0 && (
                <div><span>Customisation charge</span><b className="tabular-nums">{money(customisationChargeAmount)}</b></div>
              )}
              {!cart.length && !(isPreorder && customisationChargeAmount > 0) && <div><span>No items yet</span></div>}
            </div>
            <div className="pos-checkout-totals">
              <div><span>Subtotal</span><b>{money(grossSubtotal)}</b></div>
              {discountAmount > 0 && <div><span>Less discount</span><b>−{money(discountAmount)}</b></div>}
              {discountAmount > 0 && <div><span>Taxable amount</span><b>{money(taxableValue)}</b></div>}
              {effectiveTaxEnabled && (
                simpleGstOnly && !gst
                  ? <div><span>GST</span><b>Inclusive of GST</b></div>
                  : <div><span>{isInterstateSale ? 'IGST' : 'GST'} {taxRate}%{taxInclusive ? ' (included)' : ''}</span><b>{taxInclusive ? '' : '+'}{money(gst)}</b></div>
              )}
              <div className="grand"><span>Total</span><b>{money(total)}</b></div>
              {usesAdvancePayment && <div><span>{industry.key === 'software' ? 'Paid now' : 'Advance now'}</span><b>{money(effectiveAdvance)}</b></div>}
              {usesAdvancePayment && <div className="due"><span>{industry.key === 'software' ? 'Pending balance' : 'Balance on delivery'}</span><b>{money(preorderBalance)}</b></div>}
            </div>
          </aside>
        </div>

        <div className="pos-preorder-foot">
          <small className={missing.length ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-semibold'}>
            {missing.length ? `Still needed: ${missing.join(', ')}` : 'Everything is filled in.'}
          </small>
          <button type="button" className="pos-charge-button pos-checkout-confirm" disabled={!ready} onClick={confirm}>
            <Check size={18} />
            <span>{isPreorder ? 'Book pre-order' : industry.key === 'software' ? 'Save client invoice' : 'Save bill'}</span>
            <span>{money(usesAdvancePayment ? amountCollectedNow : total)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
