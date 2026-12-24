import {
  Archive, ArchiveRestore, FileSpreadsheet, Package, Plus, Sparkles, Trash2, Upload, Pencil,
} from 'lucide-react';
import { PageTabs } from '@/components/pos/page-tabs';
import { lowestPrice, hasPriceOptions, formatChoiceGroup } from '../restaurant-tools';
import { money, renderProductCardArt } from '../pos-shared';
import { displayName } from '@/lib/display-name';
import type { Pos } from '../use-offline-pos';
import { useMemo } from 'react';
import { ListPagination, useListPage } from '@/components/pos/list-pagination';

/** Products screen (Menu, Services or Collection for some businesses). */
export function ProductsSection({ pos }: { pos: Pos }) {
  const {
    industry, products, tab, setAddProductModalOpen, setImportExcelModalOpen,
    setDeleteProductTarget, productsTab, setProductsTab, resetProductForm, openEditProduct,
    toggleArchiveProduct, exportProductsCatalog,
  } = pos;
  const selectedProducts = useMemo(() => products.filter(p => productsTab === 'archived' ? p.isArchived : !p.isArchived), [products, productsTab]);
  const pagination = useListPage(selectedProducts.length, productsTab, 48);
  if (tab !== 'products') return null;
  return (
    <section className="pos-section">
      <div className="pos-page-heading">
        <div>
          <div className="pos-eyebrow">
            <Package size={14} /> {industry.key === 'salon' ? 'SERVICE & RETAIL CATALOG' : industry.key === 'software' ? 'CLIENT SERVICE CATALOG' : industry.key === 'restaurant' ? 'MENU CATALOG' : 'PRODUCTS YOU SELL'}
          </div>
          <h1>{industry.key === 'salon' || industry.key === 'software' ? 'Services & Products' : industry.key === 'restaurant' ? 'Menu' : industry.key === 'bakery' ? 'Bakery Products' : 'Products'}<span>.</span></h1>
          <p>{industry.key === 'software' ? 'Manage client services, software products, prices and tax codes.' : `Manage ${industry.itemPlural}, prices and tax codes. Stock is kept in Inventory.`}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="pos-secondary-action" onClick={exportProductsCatalog}>
            <FileSpreadsheet size={15} /> Export Catalog CSV
          </button>
          <button className="pos-secondary-action" onClick={() => setImportExcelModalOpen(true)}>
            <Upload size={15} /> Import Excel / PDF
          </button>
          <button className="pos-primary-action" onClick={() => { resetProductForm(); setAddProductModalOpen(true); }}>
            <Plus size={17} /> {industry.key === 'salon' || industry.key === 'software' ? 'Add Service' : industry.key === 'restaurant' ? 'Add Menu Item' : 'Add Item'}
          </button>
        </div>
      </div>

      <div className="pos-stock-note">
        <Sparkles size={17} />
        <span>
          <b>Products don’t keep stock</b> — sell any quantity. Stock of raw materials, parts and tools bought on supplier bills is kept in Inventory.
        </span>
      </div>

      <PageTabs
        ariaLabel="Product list"
        value={productsTab}
        onChange={setProductsTab}
        tabs={[
          { id: 'active', label: 'On sale', icon: Package, badge: products.filter(p => !p.isArchived).length },
          { id: 'archived', label: 'Archived', icon: Archive, badge: products.filter(p => p.isArchived).length },
        ]}
      />

      {selectedProducts.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          {productsTab === 'archived' ? 'No archived items.' : 'No products yet. Use “Add Item” to add what you sell.'}
        </p>
      )}

      <div className="pos-product-admin-grid">
        {selectedProducts.slice(pagination.start, pagination.end).map(p => (
          <div className={`pos-stock-card ${p.isArchived ? 'opacity-60' : ''}`} key={p.id}>
            <span className="pos-product-art" style={{ background: p.color || '#f8fafc' }}>
              {renderProductCardArt(p)}
            </span>
            <div className="pos-stock-info">
              <span>{p.category} {p.hsn ? `· HSN: ${p.hsn}` : ''}</span>
              <b>{displayName(p)} {p.isArchived && <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">Archived</span>}</b>
            <strong>{hasPriceOptions(p) ? `from ${money(lowestPrice(p))}` : `${money(p.price)} / ${p.stockUnit || 'pcs'}`}</strong>
              {p.variants?.length ? (
                <div className="pos-opt-summary" title={p.variants.map(v => `${v.name} ${money(v.price)}`).join(', ')}>
                  <em>{p.variantLabel || 'Options'}</em>
                  {p.variants.slice(0, 6).map(v => <span key={v.name}>{v.name}{p.choices?.length && !v.price ? null : <> <b>{money(v.price)}</b></>}</span>)}
                  {p.variants.length > 6 && <span className="more">+{p.variants.length - 6} more</span>}
                </div>
              ) : null}
              {p.choices?.map(group => (
                <div className="pos-opt-summary" key={group.name} title={formatChoiceGroup(group)}>
                  <em>{group.name}</em>
                  {group.options.slice(0, 4).map(o => <span key={o.name}>{o.name}{o.prices && Object.keys(o.prices).length ? null : o.price ? <> <b>+{money(o.price)}</b></> : null}</span>)}
                  {group.options.length > 4 && <span className="more">+{group.options.length - 4} more</span>}
                </div>
              ))}
              {p.addons?.length ? <small>Add-ons: {p.addons.map(a => `${a.name} +${money(a.price)}`).join(', ')}</small> : null}
              <small>Purchased: {p.purchaseDate || '—'} · Cost: {money(p.purchasePrice || 0)}</small>
              {p.weight && <small>Weight: {p.weight}</small>}
              {p.extra && <small>{p.extra}</small>}
            {p.purchaseBill && (
              <a href={p.purchaseBill.dataUrl} download={p.purchaseBill.name} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[var(--brand-blue-hover)] underline">
                View purchase bill · {p.purchaseBill.name}
              </a>
            )}
            </div>
            <div className="pos-stock-actions">
              <button type="button" className="pos-row-action pos-edit-product" title={`Edit ${p.name}`} aria-label={`Edit ${p.name}`} onClick={() => openEditProduct(p)}>
                <Pencil size={15} />
              </button>
              <button
                type="button"
                className="pos-row-action"
                title={p.isArchived ? 'Restore product to billing' : 'Archive product from billing'}
                aria-label={p.isArchived ? `Restore ${p.name}` : `Archive ${p.name}`}
                onClick={() => toggleArchiveProduct(p)}
              >
                {p.isArchived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
              </button>
              <button
                type="button"
                className="pos-row-action pos-delete-product"
                title={`Delete ${p.name}`}
                aria-label={`Delete ${p.name}`}
                onClick={() => setDeleteProductTarget(p)}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>
      <ListPagination {...pagination} count={selectedProducts.length} />
    </section>
  );
}
