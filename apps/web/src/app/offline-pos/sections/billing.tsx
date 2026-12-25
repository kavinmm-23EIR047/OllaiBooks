import {
  ChevronRight, Globe, FileSpreadsheet, Minus, Package, PauseCircle, Plus, Printer, Search,
  ShoppingBag, ShoppingCart, Trash2, X, Upload, RefreshCw, Pencil, Calendar, LayoutGrid,
} from 'lucide-react';
import { printKitchenOrderTicket } from '@/lib/print-documents';
import { displayName } from '@/lib/display-name';
import { TablesBoard, BILLING_SHORTCUTS, lineKeyOf, lowestPrice, hasPriceOptions } from '../restaurant-tools';
import { money, getCategoryIcon, renderProductCardArt } from '../pos-shared';
import type { Pos } from '../use-offline-pos';
import { useMemo } from 'react';
import { ListPagination, useListPage } from '@/components/pos/list-pagination';

/** New Bill screen (Appointments for salons). */
export function BillingSection({ pos }: { pos: Pos }) {
  const {
    shop, setShop, industry, features, products, heldOrders, cart, setCart, query, setQuery, deferredProductQuery,
    category, setCategory, tab, setTab, customer, phone, orderType, setOrderType, tableNumber,
    setTableNumber, customerAddress, deliveryDate, customisationDescription, customisationImage,
    discount, setDiscount, discountMode, setDiscountMode, showTables, setShowTables, setDayEndOpen,
    setBillingWebsiteOrderId, billingWebsiteOrderNumber, setBillingWebsiteOrderNumber, taxRate,
    mobileCartOpen, setMobileCartOpen, savingSale, setAddProductModalOpen, setImportExcelModalOpen,
    paperWidth, activeProducts, categories, filteredProducts, categoryCounts, isInterstateSale,
    subtotal, isPreorder, customisationChargeAmount, grossSubtotal, discountAmount, taxable,
    effectiveTaxEnabled, simpleGstOnly, taxInclusive, gst, total, taxableValue, hasBillableItems,
    todaySales, todayRevenue, setDashTab, upcomingDeliveryCount, addToCart, setQuantity,
    holdCurrentBill, resumeHeldOrder, discardHeldOrder, setLineNote, runningTables, openTable,
    openCheckout, resetProductForm,
  } = pos;
  const pagination = useListPage(filteredProducts.length, JSON.stringify([category, query]), 48);
  const cartByProduct = useMemo(() => new Map([...cart].reverse().map(item => [item.productId, item])), [cart]);
  if (tab !== 'billing') return null;
  return (
    <>
      <div className="pos-bill-toolbar">
        <div className="pos-bill-toolbar-stats">
          <span>Today <b>{money(todayRevenue)}</b></span>
          <span className="pos-stat-sep" />
          <span><b>{todaySales.length}</b> bill{todaySales.length === 1 ? '' : 's'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {features.tables && (
            <button type="button" className={`pos-secondary-action ${showTables ? 'pos-rt-active' : ''}`} onClick={() => setShowTables(v => !v)} title="Tables (F6)">
              <LayoutGrid size={15} /> Tables{runningTables.length ? ` (${runningTables.length})` : ''}
            </button>
          )}
          <button type="button" className="pos-secondary-action" onClick={() => { setDashTab('reminders'); setTab('dashboard'); }} title="Calendar: deliveries and pinned dates">
            <Calendar size={15} /> <span className="pos-btn-label">Calendar{upcomingDeliveryCount ? ` (${upcomingDeliveryCount})` : ''}</span>
          </button>
          <button type="button" className="pos-secondary-action" onClick={() => setDayEndOpen(true)} title="Day-end report (F10)">
            <FileSpreadsheet size={15} /> <span className="pos-btn-label">Day-end</span>
          </button>
          <details className="pos-keys-pop">
            <summary className="pos-secondary-action" title="Keyboard shortcuts">⌨ <span className="pos-btn-label">Keys</span></summary>
            <div className="pos-keys-list">
              {BILLING_SHORTCUTS.filter(([key]) => key !== 'F6' || features.tables).map(([key, label]) => (
                <span key={key}><kbd>{key}</kbd>{label}</span>
              ))}
            </div>
          </details>
        </div>
      </div>

      {features.tables && showTables && (
        <TablesBoard
          tableCount={shop.tableCount || 12}
          running={runningTables}
          money={money}
          onOpen={openTable}
          onTableCountChange={count => setShop(prev => ({ ...prev, tableCount: count }))}
        />
      )}

      {billingWebsiteOrderNumber && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs text-violet-950">
          <span className="flex items-center gap-2 font-semibold">
            <Globe size={15} className="text-violet-700" />
            Billing Website Order <b>{billingWebsiteOrderNumber}</b> — completing this bill will automatically mark the website order Paid &amp; Delivered.
          </span>
          <button
            type="button"
            onClick={() => { setBillingWebsiteOrderId(null); setBillingWebsiteOrderNumber(null); }}
            className="rounded-lg border border-violet-300 bg-white px-2.5 py-1 font-bold text-violet-800 hover:bg-violet-100"
          >
            Unlink
          </button>
        </div>
      )}

      {heldOrders.length > 0 && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/80 p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold text-amber-900">
              <PauseCircle size={14} /> Running / Held Bills ({heldOrders.length})
            </span>
            <span className="text-[11px] text-amber-800">Tap any bill to resume or print KOT</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {heldOrders.map(h => {
              const heldTotal = h.items.reduce((s, i) => s + i.price * i.quantity, 0);
              return (
                <div key={h.id} className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs shadow-xs">
                  <button
                    type="button"
                    onClick={() => resumeHeldOrder(h.id)}
                    className="text-left font-bold text-slate-900 hover:text-[var(--brand-blue)]"
                  >
                    {h.label} · {h.items.length} item{h.items.length === 1 ? '' : 's'} · {money(heldTotal)}
                  </button>
                  {features.kot && (
                    <button
                      type="button"
                      title="Print KOT"
                      onClick={() => {
                        try {
                          printKitchenOrderTicket({ orderNumber: h.label, orderDate: h.createdAt, customer: { name: h.customer || 'Walk-in' }, orderType: h.orderType, tableNumber: h.tableNumber, items: h.items, note: h.note }, { paperWidth, shopName: shop.name });
                        } catch { /* ignore */ }
                      }}
                      className="rounded p-1 text-amber-700 hover:bg-amber-50"
                    >
                      <Printer size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Remove held bill"
                    onClick={() => discardHeldOrder(h.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <X size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="pos-billing-layout">
        {/* Left Column: Product Catalog */}
        <section className={`pos-catalog ${activeProducts.length === 0 ? 'pos-catalog-empty-state' : ''}`}>
          <div className="pos-catalog-top pos-catalog-top-fast">
            <div className="flex w-full items-center gap-2">
              <div className="pos-search pos-search-fast">
                <Search size={18} />
                <input
                  autoFocus
                  aria-label={`Search ${industry.itemPlural}`}
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key !== 'Enter' || !query.trim()) return;
                    e.preventDefault();
                    const q = query.trim().toLowerCase();
                    const exact = activeProducts.find(p => (p.hsn && p.hsn.toLowerCase() === q) || p.name.toLowerCase() === q) || (deferredProductQuery === query && filteredProducts.length === 1 ? filteredProducts[0] : null);
                    if (exact) {
                      addToCart(exact);
                      setQuery('');
                    }
                  }}
                  placeholder={industry.searchPlaceholder}
                />
              </div>
              {/* Quick Add Product Button */}
              <button
                type="button"
                onClick={() => { resetProductForm(); setAddProductModalOpen(true); }}
                className="pos-primary-action"
                style={{ height: 46, padding: '0 14px' }}
                title={`Add a new ${industry.itemSingular} offline`}
              >
                <Plus size={15} />
                <span className="hidden sm:inline">{industry.key === 'salon' || industry.key === 'software' ? 'Add Service' : industry.key === 'restaurant' ? 'Add Menu Item' : 'Add Item'}</span>
              </button>
            </div>
          </div>

          {/* Category sidebar (wide screens) / pill strip (narrow) + items */}
          <div className="pos-catalog-workspace">
          <nav className="pos-categories" aria-label="Categories">
            <div className="pos-categories-head">Categories</div>
            <div className="pos-categories-list">
              {categories.map(c => (
                <button
                  key={c}
                  type="button"
                  className={category === c ? 'selected' : ''}
                  aria-pressed={category === c}
                  onClick={() => setCategory(c)}
                >
                  {getCategoryIcon(c)}
                  <span>{c}</span>
                  <i className="pos-cat-count">{categoryCounts.get(c.toLowerCase()) || 0}</i>
                </button>
              ))}
            </div>
          </nav>

          <div className="pos-catalog-items">
          {/* Product Grid with Icons & Petpooja inline qty controls */}
          <div className="pos-product-grid">
            {filteredProducts.slice(pagination.start, pagination.end).map(p => {
              const inCart = cartByProduct.get(p.id);
              return (
                <div
                  className={`pos-product ${inCart ? 'in-cart' : ''}`}
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => addToCart(p)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addToCart(p); } }}
                >
                  <span className="pos-product-art">
                    {renderProductCardArt(p)}
                    {inCart ? (
                      <span className="pos-card-qty-badge">{Number(inCart.quantity.toFixed(3))}</span>
                    ) : (
                      <i><Plus size={14} /></i>
                    )}
                  </span>
                  <span className="pos-product-name">{displayName(p)}</span>
                  <span className="pos-product-meta">
                    <b>{hasPriceOptions(p) ? `from ${money(lowestPrice(p))}` : money(p.price)}</b>
                    <small>{p.choices?.length ? [p.variants?.length ? `${p.variants.length} ${(p.variantLabel || 'option').toLowerCase()}s` : '', ...p.choices.map(g => `${g.options.length} ${g.name.toLowerCase()}`)].filter(Boolean).join(' · ') : p.variants?.length ? `${p.variants.length} ${(p.variantLabel || 'option').toLowerCase()}${p.variants.length === 1 ? '' : 's'}` : (p.category || `per ${p.stockUnit || 'pcs'}`)}</small>
                  </span>
                  {inCart && (
                    <div className="pos-card-stepper" onClick={e => e.stopPropagation()}>
                      <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setQuantity(p.id, -1)}><Minus size={12} /></button>
                      <span>{Number(inCart.quantity.toFixed(3))}</span>
                      <button type="button" aria-label={`Add ${p.name}`} onClick={() => setQuantity(p.id, 1)}><Plus size={12} /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <ListPagination {...pagination} count={filteredProducts.length} />
          {filteredProducts.length === 0 && activeProducts.length > 0 && (
            <div className="pos-empty">
              <Search size={24} />
              <b>No products found</b>
              <span>Try another keyword, or click "+ Add Product" to add one offline.</span>
            </div>
          )}

          {activeProducts.length === 0 && (
            <div className="pos-empty">
              <div className="pos-empty-card">
                <div className="pos-empty-icon"><Package size={25} /></div>
                <span className="pos-empty-eyebrow">READY WHEN YOU ARE</span>
                <b>Your catalog starts here</b>
                <span className="pos-empty-description">Add {industry.itemPlural} one at a time or bring in your existing list. Your catalog is saved on this device and works offline.</span>
                <div className="flex flex-wrap justify-center gap-2">
                  <button type="button" className="pos-primary-action" onClick={() => { resetProductForm(); setAddProductModalOpen(true); }}><Plus size={15} /> {industry.key === 'salon' || industry.key === 'software' ? 'Add Service' : industry.key === 'restaurant' ? 'Add Menu Item' : 'Add Item'}</button>
                  <button type="button" className="pos-secondary-action" onClick={() => setImportExcelModalOpen(true)}><Upload size={15} /> Import Excel / PDF</button>
                </div>
                <span className="pos-empty-footnote">Excel, CSV, and PDF supported · You can restore archived items anytime</span>
              </div>
            </div>
          )}
          </div>
          </div>

        </section>

        {/* Right Column: Checkout Cart Panel */}
        <aside className={`pos-cart-panel ${mobileCartOpen ? 'block mobile-cart-open' : 'hidden md:flex'}`}>
          <div className="pos-cart-heading">
            <div className="pos-cart-heading-icon">
              <ShoppingBag size={17} />
            </div>
            <div>
              <h2>{industry.key === 'restaurant' ? 'Current order' : industry.key === 'salon' ? 'Current appointment' : industry.key === 'software' ? 'Current client invoice' : 'Current bill'}</h2>
              <span>{cart.reduce((n, i) => n + i.quantity, 0)} items in {industry.key === 'software' ? 'invoice' : 'bill'}</span>
            </div>
            <button
              title="Clear bill"
              onClick={() => setCart([])}
              disabled={!cart.length}
            >
              <Trash2 size={16} />
            </button>
            {mobileCartOpen && <button className="pos-cart-close" aria-label="Close bill panel" onClick={() => setMobileCartOpen(false)}><X size={18} /></button>}
          </div>

          {/* Compact Customer & Order Details */}
          <div className="pos-cart-details pos-cart-top">
            <div className="pos-order-type-bar" role="group" aria-label="Sale type">
              {industry.orderTypes.map(value => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setOrderType(value)}
                  className={`pos-order-pill ${orderType === value ? 'active' : ''}`}
                >
                  {value}
                </button>
              ))}
            </div>

            {features.tables && /dine-in/i.test(orderType) && (
              <label className="pos-field-label">
                <span>Table number</span>
                <input value={tableNumber} onChange={e => setTableNumber(e.target.value)} placeholder="e.g. Table 4" />
              </label>
            )}

            {isPreorder && (
              <div className="pos-preorder-card">
                <div className="pos-preorder-card-head">
                  <span><Calendar size={14} /> Pre-order details</span>
                  <button type="button" onClick={() => openCheckout(customer.trim() && phone.replace(/\D/g, '').length >= 10 ? 'delivery' : 'customer')} className={deliveryDate ? 'ok' : 'todo'}>
                    {deliveryDate ? <><Pencil size={12} /> Edit</> : 'Fill in'}
                  </button>
                </div>
                {deliveryDate || customer || customerAddress || customisationDescription || customisationImage ? (
                  <div className="pos-preorder-card-body" onClick={() => openCheckout('delivery')}>
                    {customisationImage && <img src={customisationImage} alt="Customisation reference" />}
                    <dl>
                      <div><dt>Delivery</dt><dd className={deliveryDate ? '' : 'missing'}>{deliveryDate ? new Date(deliveryDate).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : 'Not set'}</dd></div>
                      <div><dt>Customer</dt><dd>{customer || 'Walk-in'}{phone ? ` · ${phone}` : ''}</dd></div>
                      {customerAddress && <div><dt>Address</dt><dd>{customerAddress}</dd></div>}
                      {customisationDescription && <div><dt>Design</dt><dd>{customisationDescription}</dd></div>}
                      {customisationChargeAmount > 0 && <div><dt>Charge</dt><dd>{money(customisationChargeAmount)}</dd></div>}
                    </dl>
                  </div>
                ) : (
                  <p className="pos-preorder-card-empty">Add delivery date, customer and design details.</p>
                )}
              </div>
            )}
          </div>

          <div className="pos-cart-body">
          <div className="pos-cart-lines">
            {cart.length ? (
              cart.map(item => (
                <div className="pos-cart-line" key={lineKeyOf(item)}>
                  <div className="pos-cart-line-name">
                    <b>{displayName(item)}</b>
                    {item.note && <small className="pos-line-note">Note: {item.note}</small>}
                    <button
                      type="button"
                      className="pos-line-note-btn"
                      onClick={() => { const value = window.prompt(`Kitchen note for ${displayName(item)}`, item.note || ''); if (value !== null) setLineNote(lineKeyOf(item), value); }}
                    >
                      {item.note ? 'Edit note' : '+ Note'}
                    </button>
                    <span>{money(item.price)} / {products.find(p => p.id === item.productId)?.tracksStock === false ? 'service' : products.find(p => p.id === item.productId)?.stockUnit || 'pcs'} {item.hsn ? `· HSN: ${item.hsn}` : ''}</span>
                  </div>
                  <div className="pos-quantity">
                    <button onClick={() => setQuantity(lineKeyOf(item), -1)} aria-label="Decrease">
                      <Minus size={13} />
                    </button>
                    <b>{Number(item.quantity.toFixed(3))}</b>
                    <button onClick={() => setQuantity(lineKeyOf(item), 1)} aria-label="Increase">
                      <Plus size={13} />
                    </button>
                  </div>
                  <b className="pos-line-total">{money(item.quantity * item.price)}</b>
                </div>
              ))
            ) : (
              <div className="pos-cart-empty">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
                  <ShoppingCart size={22} />
                </div>
                <b>Ready for the next customer</b>
                <span>Tap any item on the left to start a bill. It works with or without internet.</span>
              </div>
            )}
          </div>

          </div>

          <div className="pos-cart-footer">
          {/* Calculations & Totals */}
          <div className="pos-cart-summary">
            <div>
              <span>Items ({cart.reduce((n, i) => n + i.quantity, 0)})</span>
              <b>{money(subtotal)}</b>
            </div>
            {isPreorder && customisationChargeAmount > 0 && (
              <div>
                <span>Customisation charge</span>
                <b>+{money(customisationChargeAmount)}</b>
              </div>
            )}
            <div className="pos-discount-input">
              <span className="flex items-center gap-1.5">
                Discount
                <button
                  type="button"
                  onClick={() => { setDiscountMode(m => (m === 'flat' ? 'percent' : 'flat')); setDiscount(0); }}
                  className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                  title="Switch between ₹ and % discount"
                >
                  {discountMode === 'flat' ? '₹' : '%'}
                </button>
              </span>
              <label>
                {discountMode === 'flat' ? '₹ ' : '% '}
                <input
                  type="number"
                  min="0"
                  max={discountMode === 'percent' ? 100 : grossSubtotal}
                  value={discount || ''}
                  onChange={e => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    setDiscount(discountMode === 'percent' ? Math.min(100, v) : Math.min(grossSubtotal, v));
                  }}
                  placeholder="0"
                />
              </label>
            </div>
            {discountAmount > 0 && (
              <>
                <div className="pos-cart-discount-line">
                  <span>Less discount{discountMode === 'percent' ? ` (${discount}%)` : ''}</span>
                  <b>−{money(discountAmount)}</b>
                </div>
                <div>
                  <span>Taxable amount</span>
                  <b>{money(taxableValue)}</b>
                </div>
              </>
            )}
            {effectiveTaxEnabled && (
            <div>
              {simpleGstOnly && !gst ? (
                <><span>GST</span><b>Inclusive of GST</b></>
              ) : (
                <><span>{isInterstateSale ? 'IGST' : 'GST'} <small>{taxRate}% {taxInclusive ? `included · on ${money(taxableValue)}` : `on ${money(taxable)}`}</small></span><b>{taxInclusive ? '' : '+'}{money(gst)}</b></>
              )}
            </div>
            )}
            <div className="pos-grand-total">
              <span>{isPreorder ? 'Amount Total' : industry.key === 'software' ? 'Invoice Total' : 'Total Due'}</span>
              <b>{money(total)}</b>
            </div>
          </div>

          {/* Petpooja-style Action Row: Hold / KOT / Save & Bill */}
          <div className={`mt-2 grid ${features.kot ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
            <button
              type="button"
              disabled={!hasBillableItems}
              onClick={() => holdCurrentBill(false)}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-45 transition"
            >
              <PauseCircle size={15} /> {features.tables ? 'Hold / Table' : 'Hold Bill'}
            </button>
            {features.kot && (
              <button
                type="button"
                disabled={!hasBillableItems}
                onClick={() => holdCurrentBill(true)}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-45 transition"
              >
                <Printer size={15} /> KOT &amp; Hold
              </button>
            )}
          </div>

          {/* Submit Checkout Button */}
          <button
            className={`pos-next-button mt-2 ${!hasBillableItems ? 'is-empty' : ''}`}
            disabled={!hasBillableItems || savingSale}
            onClick={() => openCheckout()}
          >
            <span className="pos-next-text">
              <b>
                {savingSale
                  ? 'Saving bill…'
                  : !hasBillableItems
                    ? 'Add items to start a bill'
                    : isPreorder || industry.key === 'software'
                      ? industry.key === 'software' ? 'Continue to payment status' : 'Continue to advance & payment'
                      : 'Continue to payment'}
              </b>
              <small>
                {!hasBillableItems
                  ? 'Tap a product to add it to the cart'
                    : isPreorder || industry.key === 'software'
                      ? industry.key === 'software' ? 'Client · paid, advance or pending balance' : 'Customer · delivery · advance'
                    : 'Customer · payment mode · print'}
              </small>
            </span>
            {hasBillableItems && <span className="pos-next-amount">{money(total)}</span>}
            <span className="pos-next-arrow" aria-hidden="true">
              {savingSale ? <RefreshCw size={17} className="animate-spin" /> : !hasBillableItems ? <ShoppingCart size={16} /> : <ChevronRight size={18} />}
            </span>
          </button>

          </div>
        </aside>
      </div>
    </>
  );
}
