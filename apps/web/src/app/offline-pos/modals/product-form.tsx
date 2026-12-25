import {
  Package, Plus, ShoppingBag, Trash2, X, Laptop, Shirt, Coffee, Tag, Layers, Smartphone,
} from 'lucide-react';
import { OptionRowsEditor, optionRowsFrom, ChoiceGroupsEditor, choiceDraftsFrom } from '../restaurant-tools';
import { RecipeEditor } from '../recipe-editor';
import type { Pos } from '../use-offline-pos';

/** Add or edit a product. */
export function ProductFormModal({ pos }: { pos: Pos }) {
  const {
    industry, features, products, inventory, newProdRecipe, setNewProdRecipe, setToast, addProductModalOpen, setAddProductModalOpen,
    newProdName, setNewProdName, newProdCategory, setNewProdCategory, newProdPrice, setNewProdPrice,
    newProdTracksStock, newProdHsn, setNewProdHsn, newProdEmoji, setNewProdEmoji, newProdUnit,
    setNewProdUnit, newProdPurchaseDate, setNewProdPurchaseDate, newProdPurchasePrice,
    setNewProdPurchasePrice, newProdWeight, setNewProdWeight, newProdExtra, setNewProdExtra,
    newProdVariants, setNewProdVariants, newProdVariantLabel, setNewProdVariantLabel, newProdImage,
    setNewProdImage, newProdAddons, setNewProdAddons, newProdChoices, setNewProdChoices,
    newProdBill, setNewProdBill, editingProductId, setDeleteProductTarget, categories,
    resetProductForm, handleAddProductSubmit, handlePurchaseBillUpload,
  } = pos;
  if (!addProductModalOpen) return null;
  return (
    <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="pos-modal-card w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-in zoom-in-95">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]">
              <Plus size={18} />
            </div>
            <h3 className="text-base font-bold text-slate-900">{editingProductId ? 'Edit Product (Offline)' : 'Add Product (Offline)'}</h3>
          </div>
          <button
            onClick={() => { setAddProductModalOpen(false); resetProductForm(); }}
            className="text-slate-400 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleAddProductSubmit} className="mt-4 space-y-3.5 text-xs">
          <label className="block font-semibold text-slate-700">
            {industry.key === 'salon' || industry.key === 'software' ? 'Service or product name *' : industry.key === 'restaurant' ? 'Menu item name *' : industry.key === 'bakery' ? 'Bakery item name *' : 'Product or service name *'}
            <input
              required
              value={newProdName}
              onChange={e => setNewProdName(e.target.value)}
              placeholder={industry.key === 'salon' ? 'e.g. Haircut, facial, shampoo' : industry.key === 'software' ? 'e.g. Website development, CRM subscription' : industry.key === 'restaurant' ? 'e.g. Masala dosa, filter coffee' : industry.key === 'bakery' ? 'e.g. Custom birthday cake, croissant' : 'Enter item name'}
              className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm font-normal text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
            />
          </label>


          <div className="grid grid-cols-2 gap-3">
            <label className="block font-semibold text-slate-700">
              Category *
              <input
                required
                list="pos-product-categories"
                value={newProdCategory}
                onChange={e => setNewProdCategory(e.target.value)}
                placeholder={industry.extraCategories[0] || 'e.g. Electronics, Retail, Grocery'}
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
              />
              <datalist id="pos-product-categories">
                {categories.filter(c => c !== 'All items').map(c => <option key={c} value={c} />)}
              </datalist>
            </label>

            <label className="block font-semibold text-slate-700">
              {industry.key === 'salon' || (industry.key === 'software' && !newProdTracksStock) ? 'Service price (₹) *' : industry.key === 'restaurant' ? 'Menu price (₹) *' : 'Selling price (₹) *'}
              {newProdVariants.length ? (
                <span className="mt-1 flex h-[38px] w-full items-center rounded-lg border border-dashed border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-2.5 text-xs font-semibold text-[var(--brand-blue-hover)]">
                  Set by {newProdVariantLabel ? newProdVariantLabel.toLowerCase() : 'option'} below
                </span>
              ) : (
              <input
                type="number"
                min="0"
                step="0.5"
                required
                value={newProdPrice}
                onChange={e => setNewProdPrice(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="250.00"
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
              />
              )}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block font-semibold text-slate-700">
              Selling unit
              <select value={newProdUnit} onChange={e => setNewProdUnit(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none">
                <option value="pcs">Pieces / quantity</option>
                <option value="kg">Kilograms (kg)</option>
                <option value="g">Grams (g)</option>
                <option value="L">Litres (L)</option>
                <option value="box">Boxes</option>
                <option value="pack">Packs</option>
              </select>
            </label>
            <label className="block font-semibold text-slate-700">
              Purchase date
              <input type="date" value={newProdPurchaseDate} onChange={e => setNewProdPurchaseDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block font-semibold text-slate-700">
              Purchase cost (₹)
              <input type="number" min="0" step="0.01" value={newProdPurchasePrice} onChange={e => setNewProdPurchasePrice(e.target.value === '' ? '' : Number(e.target.value))} placeholder="Cost per selling unit" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
            </label>
            <label className="block font-semibold text-slate-700">
              Weight / pack size
              <input value={newProdWeight} onChange={e => setNewProdWeight(e.target.value)} placeholder="e.g. 500 g, 1 kg cake" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
            </label>
          </div>

          {features.recipes && (
            <RecipeEditor
              recipe={newProdRecipe}
              onChange={setNewProdRecipe}
              inventory={inventory}
              price={newProdVariants.length ? Number(newProdVariants[0].price) || 0 : Number(newProdPrice) || 0}
              baseSize={newProdVariants[0]?.name.trim() || ''}
            />
          )}

          {(() => {
            // Same category usually means the same choices (all birthday cakes: 500g–3kg).
            const key = newProdCategory.trim().toLowerCase();
            const template = !newProdVariants.length && !newProdChoices.length && key
              ? products.find(p => p.id !== editingProductId && !p.isArchived && p.category.trim().toLowerCase() === key && p.variants?.length)
              : undefined;
            if (!template?.variants) return null;
            return (
              <button
                type="button"
                onClick={() => { setNewProdVariants(optionRowsFrom(template.variants)); setNewProdVariantLabel(template.variantLabel || ''); setNewProdChoices(choiceDraftsFrom(template.choices)); }}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] px-3 py-2 text-left text-xs font-semibold text-[var(--brand-blue-hover)] hover:border-[var(--brand-blue)]"
              >
                <span>Use {newProdCategory.trim()} {[`${(template.variantLabel || 'option').toLowerCase()}s`, ...(template.choices || []).map(g => g.name.toLowerCase())].join(', ')} like “{template.name}”</span>
                <span className="font-normal text-slate-500">{template.variants.slice(0, 3).map(v => v.name).join(', ')}{template.variants.length > 3 ? ` +${template.variants.length - 3}` : ''}</span>
              </button>
            );
          })()}
          {features.variants && (
            <>
          <OptionRowsEditor
            title="Options that change the price"
            hint="Cashier picks one at billing, e.g. 500g / 1kg or S / M / L"
            rows={newProdVariants}
            onChange={setNewProdVariants}
            typeLabel={newProdVariantLabel}
            onTypeLabelChange={setNewProdVariantLabel}
            basePrice={typeof newProdPrice === 'number' ? newProdPrice : undefined}
            addLabel={`Add ${newProdVariantLabel ? newProdVariantLabel.toLowerCase() : 'option'}`}
          />
          <ChoiceGroupsEditor
            drafts={newProdChoices}
            onChange={setNewProdChoices}
            mainNames={newProdVariants.map(row => row.name.trim()).filter(Boolean)}
            mainLabel={newProdVariantLabel || 'option'}
          />
          <OptionRowsEditor
            title="Add-ons"
            hint="Optional extras added on top, e.g. Candles +30 or Alteration +150"
            rows={newProdAddons}
            onChange={setNewProdAddons}
            addLabel="Add add-on"
            namePlaceholder="e.g. Alteration or Message"
            pricePrefix="+₹"
          />
            </>
          )}

          <label className="block font-semibold text-slate-700">
            Photo link <span className="font-normal text-slate-400">(optional · https://… shows on the billing tile when online)</span>
            <div className="mt-1 flex items-center gap-2">
              {/^https:\/\/\S+$/i.test(newProdImage.trim()) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={newProdImage.trim()} alt="" className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover" referrerPolicy="no-referrer" />
              )}
              <input value={newProdImage} onChange={e => setNewProdImage(e.target.value)} placeholder="https://res.cloudinary.com/…/cake.webp" inputMode="url" className="w-full rounded-lg border border-slate-300 p-2.5 text-xs font-normal text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
            </div>
          </label>

          <label className="block font-semibold text-slate-700">
            Extra details
            <textarea rows={2} maxLength={1000} value={newProdExtra} onChange={e => setNewProdExtra(e.target.value)} placeholder="Supplier, batch, expiry, flavor, or other notes" className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none" />
          </label>

          <label className="block font-semibold text-slate-700">
            Upload purchase bill <span className="font-normal text-slate-400">(PDF, image; up to 8 MB; stored on this device)</span>
            <input type="file" accept="application/pdf,image/*" onChange={e => { void handlePurchaseBillUpload(e.target.files?.[0]).catch(error => setToast(error.message || 'Could not read purchase bill.')); }} className="mt-1 block w-full text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-[var(--brand-blue-soft)] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[var(--brand-blue-hover)] hover:file:bg-[var(--brand-blue-border)]" />
            {newProdBill && <span className="mt-1 flex items-center gap-2 text-xs text-emerald-700">Attached: {newProdBill.name}<button type="button" onClick={() => setNewProdBill(undefined)} className="font-semibold text-rose-700 underline">Remove</button></span>}
          </label>

          <div className="grid grid-cols-2 gap-3">

            <label className="block font-semibold text-slate-700">
              HSN / Barcode <span className="font-normal text-slate-400">(Optional)</span>
              <input
                value={newProdHsn}
                onChange={e => setNewProdHsn(e.target.value)}
                placeholder="180690"
                className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-[var(--brand-blue)] focus:outline-none"
              />
            </label>
          </div>

          {/* Quick SVG Icon Selector */}
          <div>
            <span className="block font-semibold text-slate-700 mb-1.5">Item Icon</span>
            <div className="flex flex-wrap gap-2">
              {([
                { key: 'icon:package', label: 'Package', Icon: Package },
                { key: 'icon:tag', label: 'Tag', Icon: Tag },
                { key: 'icon:laptop', label: 'Electronics', Icon: Laptop },
                { key: 'icon:phone', label: 'Mobile', Icon: Smartphone },
                { key: 'icon:shirt', label: 'Apparel', Icon: Shirt },
                { key: 'icon:bag', label: 'Retail', Icon: ShoppingBag },
                { key: 'icon:coffee', label: 'Cafe', Icon: Coffee },
                { key: 'icon:layers', label: 'Services', Icon: Layers },
              ] as const).map(({ key, label, Icon }) => (
                <button
                  type="button"
                  key={key}
                  title={label}
                  aria-label={label}
                  onClick={() => setNewProdEmoji(key)}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                        newProdEmoji === key
                          ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                >
                  <Icon size={18} />
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            {editingProductId ? (
              <button
                type="button"
                onClick={() => {
                  const target = products.find(item => item.id === editingProductId);
                  if (target) setDeleteProductTarget(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 size={14} /> Delete product
              </button>
            ) : <span />}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => { setAddProductModalOpen(false); resetProductForm(); }}
                className="rounded-lg px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[var(--brand-blue)] px-5 py-2 font-bold text-white shadow-md shadow-slate-900/10 hover:bg-[var(--brand-blue-hover)]"
              >
                {editingProductId ? 'Save Changes Offline' : 'Save Product Offline'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
