import * as React from 'react';
import {
  Banknote, Calendar, CreditCard, Layers, Minus, Pencil, PauseCircle, Plus, Printer, QrCode, StickyNote, Trash2, X,
} from 'lucide-react';
import { displayName } from '@/lib/display-name';
import { lineKeyOf } from '../restaurant-tools';
import { findCustomerByPhone, money, type LineItem } from '../pos-shared';
import { focusBillSearch } from '../use-billing-keys';
import type { Pos } from '../use-offline-pos';
import { itemCount, t, useLanguage } from '../language';

/** One line of the bill: name, price, quantity (tap to type it) and total. */
function BillLine({ line, pos }: { line: LineItem; pos: Pos }) {
  const { setQuantity, setLineQuantity, setLineNote, features } = pos;
  useLanguage();
  const key = lineKeyOf(line);
  const [draft, setDraft] = React.useState<string | null>(null);
  const [noteOpen, setNoteOpen] = React.useState(false);
  const saveQuantity = () => {
    if (draft !== null && draft.trim() !== '' && Number(draft) !== line.quantity) setLineQuantity(key, Number(draft));
    setDraft(null);
  };
  return (
    <li className="bl-line">
      <div className="bl-line-text">
        <b title={displayName(line)}>{displayName(line)}</b>
        <span>
          {money(line.price)}{line.variant ? '' : ` / ${line.unit || 'pcs'}`}
          <button type="button" tabIndex={-1} className="bl-note-btn" onClick={() => setNoteOpen(open => !open)}>
            <StickyNote size={12} /> {t(line.note ? 'Edit note' : 'Note')}
          </button>
        </span>
        {line.note && !noteOpen && <em>{line.note}</em>}
      </div>
      <div className="bl-step">
        <button type="button" tabIndex={-1} aria-label={`Less ${line.name}`} onClick={() => setQuantity(key, -1)}><Minus size={14} /></button>
        <input
          aria-label={`Quantity of ${line.name}`}
          inputMode="decimal"
          value={draft ?? String(Number(line.quantity.toFixed(3)))}
          onFocus={event => event.currentTarget.select()}
          onChange={event => setDraft(event.target.value.replace(/[^\d.]/g, ''))}
          onBlur={saveQuantity}
          onKeyDown={event => {
            if (event.key === 'Enter') { event.preventDefault(); saveQuantity(); focusBillSearch(); }
            if (event.key === 'Escape') { event.preventDefault(); setDraft(null); focusBillSearch(); }
          }}
        />
        <button type="button" tabIndex={-1} aria-label={`More ${line.name}`} onClick={() => setQuantity(key, 1)}><Plus size={14} /></button>
      </div>
      <b className="bl-line-total">{money(line.quantity * line.price)}</b>
      <button type="button" tabIndex={-1} className="bl-line-x" aria-label={`Remove ${line.name}`} onClick={() => setLineQuantity(key, 0)}><X size={15} /></button>
      {noteOpen && (
        <input
          className="bl-line-note"
          autoFocus
          maxLength={120}
          defaultValue={line.note || ''}
          placeholder={t(features.kot ? 'Note for the kitchen, e.g. less spicy' : 'Note for this item')}
          aria-label={`Note for ${line.name}`}
          onBlur={event => { if (event.target.value.trim() !== (line.note || '')) setLineNote(key, event.target.value); setNoteOpen(false); }}
          onKeyDown={event => {
            if (event.key === 'Enter') event.currentTarget.blur();
            if (event.key === 'Escape') { event.preventDefault(); event.currentTarget.value = line.note || ''; event.currentTarget.blur(); }
          }}
        />
      )}
    </li>
  );
}

/** Mobile number + name on the bill itself. A known number fills the name. */
function QuickCustomer({ pos }: { pos: Pos }) {
  const { customer, phone, setCustomer, setPhone, sales, customerRequired, industry } = pos;
  // Typed here first and saved on leaving the box, so every key stays instant.
  const [draft, setDraft] = React.useState({ customer, phone });
  React.useEffect(() => { setDraft({ customer, phone }); }, [customer, phone]);
  const nameBox = React.useRef<HTMLInputElement>(null);
  const changePhone = (value: string) => {
    const next = value.replace(/[^\d+ ]/g, '');
    const known = next.replace(/\D/g, '').length === 10 ? findCustomerByPhone(sales, next) : undefined;
    setDraft(old => ({ phone: next, customer: known && !old.customer.trim() ? known.name : old.customer }));
  };
  const save = () => { setPhone(draft.phone); setCustomer(draft.customer); };
  useLanguage();
  const hint = customerRequired ? '' : ' (optional)';
  return (
    <div className="bl-customer">
      <input
        inputMode="tel" autoComplete="off" maxLength={15} aria-label="Customer mobile number"
        placeholder={t(`Mobile${hint}`)} value={draft.phone}
        onChange={event => changePhone(event.target.value)} onBlur={save}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (draft.customer.trim()) focusBillSearch(); else nameBox.current?.focus(); } }}
      />
      <input
        ref={nameBox} autoComplete="off" maxLength={80} aria-label={`${industry.customerLabel} name`}
        placeholder={t(`Name${hint}`)} value={draft.customer}
        onChange={event => { const value = event.target.value; setDraft(old => ({ ...old, customer: value })); }} onBlur={save}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); focusBillSearch(); } }}
      />
    </div>
  );
}

/** The bill being made: items, totals and the pay buttons. Always fully visible beside the items; a full-screen sheet on phones. */
export function BillingCart({ pos }: { pos: Pos }) {
  const {
    industry, features, cart, startNewBill, orderType, setOrderType, tableNumber, setTableNumber, customer, phone,
    customerAddress, deliveryDate, customisationDescription, customisationImage, customisationChargeAmount, isPreorder,
    discount, setDiscount, discountMode, setDiscountMode, grossSubtotal, subtotal, discountAmount, taxableValue, taxable,
    effectiveTaxEnabled, simpleGstOnly, taxInclusive, gst, isInterstateSale, taxRate, total, hasBillableItems, savingSale,
    holdCurrentBill, openCheckout, quickSale, method, setMethod, mobileCartOpen, setMobileCartOpen,
  } = pos;
  const language = useLanguage();
  const lines = React.useRef<HTMLUListElement>(null);
  const lineCount = React.useRef(cart.length);
  React.useEffect(() => {
    if (cart.length > lineCount.current && lines.current) lines.current.scrollTop = lines.current.scrollHeight;
    lineCount.current = cart.length;
  }, [cart.length]);
  const needsDetails = isPreorder || industry.key === 'software';
  const title = t(industry.key === 'restaurant' ? 'Current order' : industry.key === 'salon' ? 'Current appointment' : industry.key === 'software' ? 'Client invoice' : 'Current bill');
  return (
    <aside className={`bl-cart${mobileCartOpen ? ' open' : ''}`} data-bill-cart aria-label={title}>
      <header className="bl-cart-head">
        <h2>{title}</h2>
        <span>{itemCount(cart.length)}</span>
        <button type="button" onClick={startNewBill} disabled={!hasBillableItems && !customer && !phone}><Trash2 size={14} /> {t('Clear')}</button>
        <button type="button" className="bl-cart-close" aria-label="Close bill" onClick={() => setMobileCartOpen(false)}><X size={18} /></button>
      </header>

      <div className="bl-cart-top">
        {industry.orderTypes.length > 1 && (
          <div className="bl-types" role="group" aria-label="Sale type">
            {industry.orderTypes.map(value => (
              <button key={value} type="button" aria-pressed={orderType === value} className={orderType === value ? 'active' : ''} onClick={() => setOrderType(value)}>{t(value)}</button>
            ))}
          </div>
        )}
        {features.tables && /dine-in/i.test(orderType) && (
          <label className="bl-table-no"><span>{t('Table')}</span><input value={tableNumber} onChange={event => setTableNumber(event.target.value)} placeholder="No." maxLength={20} /></label>
        )}
        <QuickCustomer pos={pos} />
        {isPreorder && (
          <button type="button" className={`bl-booking${deliveryDate ? ' ok' : ''}`} onClick={() => openCheckout('delivery')}>
            <Calendar size={15} />
            <span>
              <b>{deliveryDate ? t('Delivery {date}', { date: new Date(deliveryDate).toLocaleDateString(`${language}-IN`, { weekday: 'short', day: '2-digit', month: 'short' }) }) : t('Delivery date not set')}</b>
              <small>{[customerAddress, customisationDescription, customisationImage ? t('Photo added') : ''].filter(Boolean).join(' · ') || t('Add date, address and design')}</small>
            </span>
            <Pencil size={14} />
          </button>
        )}
      </div>

      {cart.length ? (
        <ul className="bl-lines" ref={lines}>{cart.map(line => <BillLine key={lineKeyOf(line)} line={line} pos={pos} />)}</ul>
      ) : (
        <div className="bl-lines-empty">
          <b>{t('No items yet')}</b>
          <span>{t('Tap an item, type its name, or scan a barcode.')}</span>
        </div>
      )}

      <footer className="bl-cart-foot">
        <dl className="bl-sums">
          <div><dt>{t('Subtotal')}</dt><dd>{money(subtotal)}</dd></div>
          {isPreorder && customisationChargeAmount > 0 && <div><dt>{t('Customisation')}</dt><dd>+{money(customisationChargeAmount)}</dd></div>}
          <div>
            <dt>
              {t('Discount')}
              <button type="button" tabIndex={-1} onClick={() => { setDiscountMode(mode => (mode === 'flat' ? 'percent' : 'flat')); setDiscount(0); }} title="Change between ₹ and %">
                <i className={discountMode === 'flat' ? 'on' : ''}>₹</i><i className={discountMode === 'percent' ? 'on' : ''}>%</i>
              </button>
            </dt>
            <dd>
              {discountMode === 'percent' && discountAmount > 0 && <small>−{money(discountAmount)}</small>}
              <input
                type="number" min="0" inputMode="decimal" placeholder="0" aria-label={discountMode === 'flat' ? 'Discount in rupees' : 'Discount in percent'}
                value={discount || ''}
                onFocus={event => event.currentTarget.select()}
                onChange={event => {
                  const value = Math.max(0, Number(event.target.value) || 0);
                  setDiscount(discountMode === 'percent' ? Math.min(100, value) : Math.min(grossSubtotal, value));
                }}
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); focusBillSearch(); } }}
              />
            </dd>
          </div>
          {effectiveTaxEnabled && (
            <div>
              {simpleGstOnly && !gst
                ? <><dt>GST</dt><dd>{t('Included')}</dd></>
                : <><dt>{isInterstateSale ? 'IGST' : 'GST'} {taxRate}% <small>{taxInclusive ? `${t('included')} · ${money(taxableValue)}` : language === 'en' ? `on ${money(taxable)}` : `· ${money(taxable)}`}</small></dt><dd>{taxInclusive ? '' : '+'}{money(gst)}</dd></>}
            </div>
          )}
          <div className="bl-total"><dt>{t('Total')}</dt><dd>{money(total)}</dd></div>
        </dl>

        {!needsDetails && (
          <div className="bl-methods" role="radiogroup" aria-label="Paid by">
            {([['Cash', Banknote], ['UPI', QrCode], ['Card', CreditCard], ['Split', Layers]] as const).map(([id, Icon]) => (
              <button key={id} type="button" role="radio" aria-checked={method === id} className={method === id ? 'active' : ''} onClick={() => { setMethod(id); if (id === 'Split' && hasBillableItems) openCheckout('payment'); }}>
                <Icon size={15} /> {t(id)}
              </button>
            ))}
          </div>
        )}

        <div className={`bl-actions${features.kot ? '' : ' no-kot'}`}>
          <button type="button" className="hold" disabled={!hasBillableItems} onClick={() => holdCurrentBill(false)}><PauseCircle size={15} /> {t('Hold')} <kbd>F3</kbd></button>
          {features.kot && <button type="button" className="kot" disabled={!hasBillableItems} onClick={() => holdCurrentBill(true)}><Printer size={15} /> KOT <kbd>F4</kbd></button>}
          <button type="button" className={`pay${needsDetails ? ' wide' : ''}`} disabled={!hasBillableItems || savingSale} onClick={() => openCheckout()}>
            {t(needsDetails ? 'Continue' : 'Payment')} <kbd>F9</kbd>
          </button>
          {!needsDetails && (
            <button type="button" className="save" disabled={!hasBillableItems || savingSale} onClick={quickSale}>
              {t(savingSale ? 'Saving…' : 'Save & print')} <kbd>F7</kbd>
            </button>
          )}
        </div>
      </footer>
    </aside>
  );
}
