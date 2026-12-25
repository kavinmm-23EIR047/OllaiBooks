import { Banknote, Check, CreditCard, ImagePlus, Landmark, Layers, QrCode, X } from 'lucide-react';
import * as React from 'react';
import { flushSync } from 'react-dom';
import { SplitPaymentEditor, lineKeyOf, splitRemaining } from '../restaurant-tools';
import { displayName } from '@/lib/display-name';
import { sanitizeIntDigits, blockNonIntKeyDown, findCustomerByPhone, roundMoney, money, GSTIN_PATTERN } from '../pos-shared';
import { CATEGORY_DETAILS, readDetails, writeDetails } from '@/lib/business-domains';
import { BillDetailFields, pickedWithItems } from '../bill-detail-fields';
import type { Pos } from '../use-offline-pos';
import { itemCount, t, useLanguage } from '../language';

/** Exact amount first, then the notes a customer is likely to hand over. */
function cashSuggestions(amount: number): number[] {
  const exact = Math.ceil(amount);
  const rounded = [10, 50, 100, 200, 500, 2000].map(note => Math.ceil(exact / note) * note);
  return Array.from(new Set([exact, ...rounded])).sort((a, b) => a - b).slice(0, 5);
}

/** Payment popup. Everything is on one page: how it is paid, who it is for and, for bookings, the delivery. */
export function CheckoutModal({ pos }: { pos: Pos }) {
  const {
    industry, features, cart, customer: savedCustomer, setCustomer, phone: savedPhone, setPhone, orderType, customerState,
    setCustomerState, customerGstin: savedGstin, setCustomerGstin, customerAddress, setCustomerAddress,
    todayIsoDate, deliveryDate, setDeliveryDate, customisationDescription, setCustomisationDescription,
    customisationCharge, setCustomisationCharge, customisationImage, setCustomisationImage, advanceAmount, setAdvanceAmount,
    checkoutOpen, setCheckoutOpen, checkoutStep, method, setMethod, cashTendered, setCashTendered, splitParts, setSplitParts,
    taxRate, savingSale, sales, isInterstateSale, isPreorder, customisationChargeAmount, grossSubtotal, discountAmount,
    effectiveTaxEnabled, simpleGstOnly, taxInclusive, gst, total, taxableValue, hasBillableItems, effectiveAdvance,
    preorderBalance, amountCollectedNow, cashChange, finishSale, handleCustomisationFileChange, customerRequired,
    autoPrintOnComplete,
  } = pos;
  const language = useLanguage();
  const software = industry.key === 'software';
  const usesAdvance = isPreorder || software;
  const bookingFields = features.orderDetails ? CATEGORY_DETAILS[industry.key].booking : [];
  const bookingNote = readDetails(customisationDescription, bookingFields);

  // Customer details are typed here first and saved on leaving the box, so keys never wait for the bill screen behind.
  const [draft, setDraft] = React.useState(() => ({ customer: savedCustomer, phone: savedPhone, gstin: savedGstin, state: customerState }));
  const draftRef = React.useRef(draft);
  const [touched, setTouched] = React.useState(checkoutStep === 'customer');
  const box = React.useRef<HTMLDivElement>(null);
  const finishSaleRef = React.useRef(finishSale);
  finishSaleRef.current = finishSale;
  const updateDraft = (patch: Partial<typeof draft>) => {
    draftRef.current = { ...draftRef.current, ...patch };
    setDraft(draftRef.current);
  };
  const commitDraft = () => {
    const next = draftRef.current;
    setCustomer(next.customer);
    setPhone(next.phone);
    setCustomerGstin(next.gstin);
    setCustomerState(next.state);
  };
  const changePhone = (value: string) => {
    const phone = value.replace(/[^\d+ ]/g, '');
    const known = phone.replace(/\D/g, '').length === 10 ? findCustomerByPhone(sales, phone) : undefined;
    const old = draftRef.current;
    updateDraft({ phone, ...(known ? { customer: old.customer.trim() ? old.customer : known.name, state: old.state || known.state } : {}) });
  };

  const { customer, phone, gstin } = draft;
  const digits = phone.replace(/\D/g, '').length;
  const nameOk = !customerRequired || Boolean(customer.trim());
  const phoneOk = customerRequired ? digits >= 10 : digits === 0 || digits >= 10;
  const gstinOk = !gstin.trim() || GSTIN_PATTERN.test(gstin.trim().toUpperCase());
  const splitOk = !(method === 'Split' && amountCollectedNow > 0 && (splitParts.length < 1 || Math.abs(splitRemaining(amountCollectedNow, splitParts)) >= 0.01));
  const missing = [
    !hasBillableItems && t('an item or customisation charge'),
    !nameOk && t('customer name'),
    !phoneOk && t('10-digit mobile number'),
    !gstinOk && t('a correct GSTIN'),
    isPreorder && !deliveryDate && t('delivery date'),
    !splitOk && t('split amounts adding up to {amount}', { amount: money(amountCollectedNow) }),
  ].filter((text): text is string => Boolean(text));
  const ready = missing.length === 0 && !savingSale;

  const focusOn = (field: string) => {
    const el = box.current?.querySelector<HTMLElement>(`[data-field="${field}"]`);
    el?.closest('details')?.setAttribute('open', '');
    el?.focus();
    if (el instanceof HTMLInputElement && el.type !== 'date') el.select();
  };
  const focusMissing = () => {
    setTouched(true);
    focusOn(!nameOk && phoneOk ? 'name' : !phoneOk ? 'phone' : !gstinOk ? 'gstin' : isPreorder && !deliveryDate ? 'delivery' : 'split');
  };
  const focusPayment = () => focusOn(usesAdvance ? 'advance' : method === 'Cash' ? 'cash' : method === 'Split' ? 'split' : 'confirm');
  React.useEffect(() => {
    if (checkoutStep === 'customer') focusOn(gstinOk ? (phoneOk ? 'name' : 'phone') : 'gstin');
    else if (checkoutStep === 'delivery') focusOn('delivery');
    else focusPayment();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const firstMethod = React.useRef(method);
  React.useEffect(() => {
    if (firstMethod.current === method) return;
    firstMethod.current = method;
    if (!usesAdvance) focusPayment();
  }, [method]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirm = (options?: { print?: boolean }) => {
    if (savingSale) return;
    if (!ready) { focusMissing(); return; }
    // The save handler must see the latest customer details.
    flushSync(commitDraft);
    setCheckoutOpen(false);
    void finishSaleRef.current(options);
  };
  const close = () => { commitDraft(); setCheckoutOpen(false); };

  const methods = [
    { id: 'Cash', label: 'Cash', key: 'c', icon: Banknote },
    { id: 'UPI', label: 'UPI', key: 'u', icon: QrCode },
    { id: 'Card', label: 'Card', key: 'd', icon: CreditCard },
    ...(software ? [{ id: 'Bank transfer', label: 'Bank', key: 'b', icon: Landmark }] : []),
    { id: 'Split', label: 'Split', key: 's', icon: Layers },
  ];
  const onKeyDown = (event: React.KeyboardEvent) => {
    const el = event.target as HTMLElement;
    if (event.nativeEvent.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === 'Enter') {
      if (el instanceof HTMLTextAreaElement || (el instanceof HTMLButtonElement && !el.dataset.method) || el instanceof HTMLAnchorElement || el.tagName === 'SUMMARY') return;
      event.preventDefault();
      confirm();
      return;
    }
    // One key picks the payment type, unless a name or number is being typed.
    const inCash = el.dataset.field === 'cash';
    const typing = !inCash && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement);
    if (typing || amountCollectedNow <= 0) return;
    const index = methods.findIndex(item => item.id === method);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const next = step && !(inCash && cashTendered !== '')
      ? methods[(index + step + methods.length) % methods.length]
      : methods.find(item => item.key === event.key.toLowerCase());
    if (next) { event.preventDefault(); setMethod(next.id); }
  };

  if (!(checkoutOpen && (hasBillableItems || isPreorder))) return null;
  const title = t(isPreorder ? 'Book pre-order' : software ? 'Client invoice' : 'Payment');
  const advanceChoices = software
    ? [['Pending', 0], ['25%', 0.25], ['50%', 0.5], ['Fully paid', 1]] as const
    : [['No advance', 0], ['25%', 0.25], ['50%', 0.5], ['Full', 1]] as const;
  const printsByDefault = autoPrintOnComplete !== 'none';
  const req = (needed: boolean) => (needed ? <em>*</em> : <small>{t('optional')}</small>);

  const customerFields = (
    <section className="bp-block">
      <h3>{t('Customer')}</h3>
      <div className="bp-two">
        <label className="bp-field">
          <span>{t('Mobile')} {req(customerRequired)}</span>
          <input
            data-field="phone" inputMode="tel" autoComplete="off" maxLength={15} placeholder={t('10-digit number')}
            value={phone} onChange={event => changePhone(event.target.value)} onBlur={commitDraft}
            aria-invalid={touched && !phoneOk}
          />
          {(touched || digits > 0) && !phoneOk && <b role="alert">{t(digits ? 'Enter all 10 digits' : 'Enter the mobile number')}</b>}
        </label>
        <label className="bp-field">
          <span>{language === 'en' ? `${industry.customerLabel} name` : t('Customer name')} {req(customerRequired)}</span>
          <input
            id="checkout-customer-name" data-field="name" autoComplete="off" maxLength={80} placeholder={t('Name on the bill')}
            value={customer} onChange={event => updateDraft({ customer: event.target.value })}
            onBlur={() => {
              const typed = draftRef.current.customer.trim().toLowerCase();
              const known = typed && !draftRef.current.phone ? pos.recentCustomers.find(item => item.name.toLowerCase() === typed) : undefined;
              if (known) updateDraft({ customer: known.name, phone: known.phone, state: draftRef.current.state || known.state });
              commitDraft();
            }}
            aria-invalid={touched && !nameOk}
          />
          {touched && !nameOk && <b role="alert">{t('Enter the name')}</b>}
        </label>
      </div>
      <details className="bp-more" open={Boolean(gstin) || undefined}>
        <summary>{t(features.orderDetails && !isPreorder ? 'GSTIN and bill details' : 'GSTIN (business customer)')}</summary>
        <label className="bp-field">
          <span>{t('Customer GSTIN')} {req(false)}</span>
          <input
            data-field="gstin" autoComplete="off" maxLength={15} placeholder="33ABCDE1234F1Z5" value={gstin}
            onChange={event => updateDraft({ gstin: event.target.value.toUpperCase() })} onBlur={commitDraft} aria-invalid={Boolean(gstin) && !gstinOk}
          />
          {gstin && !gstinOk && <b role="alert">{t('A GSTIN has 15 characters. Fix it or leave it empty.')}</b>}
        </label>
        {features.orderDetails && !isPreorder && <BillDetailFields pos={pos} mode="counter" phone={phone} />}
      </details>
    </section>
  );

  const deliveryFields = isPreorder && (
    <section className="bp-block">
      <h3>{t('Delivery')}</h3>
      <div className="bp-two">
        <label className="bp-field">
          <span>{t('Delivery date')} <em>*</em></span>
          <input data-field="delivery" type="date" min={todayIsoDate} value={deliveryDate} onChange={event => setDeliveryDate(event.target.value)} aria-invalid={touched && !deliveryDate} />
          {touched && !deliveryDate && <b role="alert">{t('Choose the delivery date')}</b>}
        </label>
        {features.customDesignNotes && (
          <label className="bp-field">
            <span>{t('Extra charge (₹)')} <small>{t('optional')}</small></span>
            <input
              inputMode="numeric" pattern="[0-9]*" maxLength={7} placeholder="0" value={customisationCharge}
              onKeyDown={blockNonIntKeyDown} onChange={event => setCustomisationCharge(sanitizeIntDigits(event.target.value))}
            />
          </label>
        )}
      </div>
      <label className="bp-field">
        <span>{t('Address')} <small>{t('optional')}</small></span>
        <textarea rows={2} value={customerAddress} onChange={event => setCustomerAddress(event.target.value)} placeholder={t('Door no., street, area, PIN')} />
      </label>
      {features.orderDetails && <BillDetailFields pos={pos} mode="booking" phone={phone} />}
      <label className="bp-field">
        <span>{t(bookingFields.length && !pickedWithItems(pos).text ? 'Other notes' : industry.notesLabel)} <small>{t('optional')}</small></span>
        <textarea rows={2} value={bookingNote.rest} onChange={event => setCustomisationDescription(writeDetails(bookingNote.values, event.target.value, bookingFields))} placeholder={t(industry.notesPlaceholder)} />
      </label>
      {features.customDesignNotes && (customisationImage ? (
        <div className="bp-photo">
          <img src={customisationImage} alt="Design photo" />
          <label className="pos-secondary-action">{t('Change photo')}<input type="file" accept="image/*" className="sr-only" onChange={handleCustomisationFileChange} /></label>
          <button type="button" className="pos-secondary-action" onClick={() => setCustomisationImage('')}>{t('Remove')}</button>
        </div>
      ) : (
        <label className="pos-secondary-action bp-photo-add"><ImagePlus size={15} /> {t('Add design photo')}<input type="file" accept="image/*" className="sr-only" onChange={handleCustomisationFileChange} /></label>
      ))}
    </section>
  );

  const paymentFields = (
    <section className="bp-block">
      {usesAdvance && (
        <>
          <h3>{t(software ? 'Received now' : 'Advance now')}</h3>
          <div className="bp-chips">
            {advanceChoices.map(([label, part]) => {
              const value = part === 1 ? total : roundMoney(total * part);
              return <button key={label} type="button" className={effectiveAdvance === value ? 'active' : ''} aria-pressed={effectiveAdvance === value} onClick={() => setAdvanceAmount(value)}>{t(label)}</button>;
            })}
            <label><i>₹</i><input
              data-field="advance" type="number" min="0" max={total} inputMode="decimal" placeholder="0" aria-label="Amount received now"
              value={advanceAmount === '' ? '' : advanceAmount}
              onChange={event => {
                if (event.target.value === '') { setAdvanceAmount(''); return; }
                const value = Number(event.target.value);
                setAdvanceAmount(Number.isFinite(value) ? Math.min(total, Math.max(0, value)) : 0);
              }}
            /></label>
          </div>
        </>
      )}
      {amountCollectedNow > 0 ? (
        <>
          <h3>{t('Paid by')}</h3>
          <div className="bp-methods" role="radiogroup" aria-label="Paid by">
            {methods.map(({ id, label, key, icon: Icon }) => (
              <button key={id} type="button" role="radio" aria-checked={method === id} data-method={id} className={method === id ? 'active' : ''} onClick={() => setMethod(id)}>
                <Icon size={20} /><span>{t(label)}</span><kbd>{key.toUpperCase()}</kbd>
              </button>
            ))}
          </div>
          {method === 'Split' && (
            <div className="bp-split" tabIndex={-1} data-field="split" onFocus={event => { if (event.target === event.currentTarget) event.currentTarget.querySelector('input')?.focus(); }}>
              <SplitPaymentEditor total={amountCollectedNow} parts={splitParts} onChange={setSplitParts} money={money} />
            </div>
          )}
          {method === 'Cash' && (
            <>
              <h3>{t('Cash received')} <small>{t('optional, works out the change')}</small></h3>
              <div className="bp-chips">
                {cashSuggestions(amountCollectedNow).map((amount, index) => (
                  <button key={amount} type="button" className={cashTendered === amount ? 'active' : ''} aria-pressed={cashTendered === amount} onClick={() => setCashTendered(amount)}>
                    {index === 0 ? t('Exact') : `₹${amount.toLocaleString('en-IN')}`}
                  </button>
                ))}
                <label><i>₹</i><input
                  data-field="cash" inputMode="decimal" aria-label="Cash received" placeholder={String(Math.ceil(amountCollectedNow))}
                  value={cashTendered}
                  onChange={event => { const value = event.target.value.replace(/[^\d.]/g, ''); setCashTendered(value === '' || !Number.isFinite(Number(value)) ? '' : Number(value)); }}
                /></label>
              </div>
              {typeof cashTendered === 'number' && cashTendered > 0 && (
                <p className={`bp-change${cashChange >= 0 ? '' : ' short'}`} role="status"><span>{t(cashChange >= 0 ? 'Give back' : 'Short by')}</span><b>{money(Math.abs(cashChange))}</b></p>
              )}
            </>
          )}
        </>
      ) : (
        <p className="bp-info">{software ? `Nothing collected now. ${money(total)} stays pending.` : t('Nothing collected now. {amount} stays due on delivery.', { amount: money(total) })}</p>
      )}
    </section>
  );

  const sums = (
    <dl className="bl-sums bp-sums">
      <div><dt>{t('Subtotal')}</dt><dd>{money(grossSubtotal)}</dd></div>
      {discountAmount > 0 && <div><dt>{t('Discount')}</dt><dd>−{money(discountAmount)}</dd></div>}
      {discountAmount > 0 && <div><dt>{t('Taxable amount')}</dt><dd>{money(taxableValue)}</dd></div>}
      {effectiveTaxEnabled && (simpleGstOnly && !gst
        ? <div><dt>GST</dt><dd>{t('Included')}</dd></div>
        : <div><dt>{isInterstateSale ? 'IGST' : 'GST'} {taxRate}%{taxInclusive ? ` (${t('included')})` : ''}</dt><dd>{taxInclusive ? '' : '+'}{money(gst)}</dd></div>)}
      {usesAdvance && <div><dt>{t(software ? 'Received now' : 'Advance now')}</dt><dd>{money(effectiveAdvance)}</dd></div>}
      {usesAdvance && <div className="due"><dt>{t(software ? 'Balance pending' : 'Balance on delivery')}</dt><dd>{money(preorderBalance)}</dd></div>}
    </dl>
  );
  const items = (
    <details className="bp-more bp-items">
      <summary>{itemCount(cart.length)}</summary>
      <ul>
        {cart.map(item => <li key={lineKeyOf(item)}><span>{displayName(item)} <small>× {item.quantity}</small></span><b>{money(item.price * item.quantity)}</b></li>)}
        {isPreorder && customisationChargeAmount > 0 && <li><span>{t('Extra charge')}</span><b>{money(customisationChargeAmount)}</b></li>}
      </ul>
      {sums}
    </details>
  );

  return (
    <div className="bp-back" role="dialog" aria-modal="true" aria-label={title} data-pos-dialog="checkout" onMouseDown={event => { if (event.target === event.currentTarget) close(); }} onKeyDown={onKeyDown}>
      <div className={`bp-card${usesAdvance ? ' wide' : ''}`} ref={box}>
        <header className="bp-head">
          <div><h2>{title}</h2><span>{itemCount(cart.length)} · {t(orderType)}</span></div>
          <b>{money(total)}</b>
          <button type="button" aria-label="Close payment" onClick={close}><X size={18} /></button>
        </header>
        <div className="bp-body">
          {usesAdvance ? (
            <><div>{customerFields}{deliveryFields}</div><div>{paymentFields}{sums}{items}</div></>
          ) : (
            <>{checkoutStep === 'customer' && customerFields}{paymentFields}{checkoutStep !== 'customer' && customerFields}{items}</>
          )}
        </div>
        <footer className="bp-foot">
          {missing.length > 0 && <p role="status">{t('Still needed: {list}', { list: missing.join(', ') })}</p>}
          <button type="button" className="second" disabled={savingSale} onClick={() => confirm({ print: !printsByDefault })}>{t(printsByDefault ? 'Save, no print' : 'Save & print')}</button>
          <button type="button" className="main" data-bill-confirm data-field="confirm" aria-disabled={!ready} disabled={savingSale} onClick={() => confirm()}>
            <Check size={18} /> {t(isPreorder ? 'Book order' : software ? 'Save invoice' : printsByDefault ? 'Save & print' : 'Save bill')} <kbd>Enter</kbd>
          </button>
        </footer>
      </div>
    </div>
  );
}
