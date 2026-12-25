import { Archive, ArchiveRestore, FileSpreadsheet, Package, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import * as React from 'react';
import { PageTabs } from '@/components/pos/page-tabs';
import { ListPagination, useListPage } from '@/components/pos/list-pagination';
import { displayName } from '@/lib/display-name';
import { lowestPrice, hasPriceOptions, formatChoiceGroup } from '../restaurant-tools';
import { money, renderProductCardArt, type Product } from '../pos-shared';
import type { Pos } from '../use-offline-pos';

/** Sizes, flavours and add-ons in one short line; the full list is in the tooltip. */
function optionSummary(p: Product): { short: string; full: string } {
  const parts = [
    p.variants?.length ? { short: `${p.variants.length} ${(p.variantLabel || 'options').toLowerCase()}`, full: `${p.variantLabel || 'Options'}: ${p.variants.map(v => `${v.name} ${money(v.price)}`).join(', ')}` } : null,
    ...(p.choices || []).map(group => ({ short: `${group.options.length} ${group.name.toLowerCase()}`, full: `${group.name}: ${formatChoiceGroup(group)}` })),
    p.addons?.length ? { short: `${p.addons.length} add-on${p.addons.length === 1 ? '' : 's'}`, full: `Add-ons: ${p.addons.map(a => `${a.name} +${money(a.price)}`).join(', ')}` } : null,
  ].filter((part): part is { short: string; full: string } => Boolean(part));
  return { short: parts.map(part => part.short).join(' · '), full: parts.map(part => part.full).join('\n') };
}

/** Products screen (Menu, Services or Collection for some businesses). */
export function ProductsSection({ pos }: { pos: Pos }) {
  const {
    industry, products, tab, setAddProductModalOpen, setImportExcelModalOpen,
    setDeleteProductTarget, productsTab, setProductsTab, resetProductForm, openEditProduct,
    toggleArchiveProduct, exportProductsCatalog,
  } = pos;
  const [search, setSearch] = React.useState('');
  const query = React.useDeferredValue(search.trim().toLowerCase());
  const archivedCount = React.useMemo(() => products.filter(p => p.isArchived).length, [products]);
  const shown = React.useMemo(() => products.filter(p => Boolean(p.isArchived) === (productsTab === 'archived')
    && (!query || [p.name, p.category, p.hsn].some(value => String(value || '').toLowerCase().includes(query)))), [products, productsTab, query]);
  const pagination = useListPage(shown.length, `${productsTab}|${query}`, 50);
  if (tab !== 'products') return null;
  const services = industry.key === 'salon' || industry.key === 'software';
  const title = services ? 'Services & products' : industry.key === 'restaurant' ? 'Menu' : 'Products';
  return (
    <section className="pos-section">
      <div className="pos-page-heading">
        <div>
          <h1>{title}</h1>
          <p>What you sell, with prices and tax codes. Stock of raw materials is kept in Stock.</p>
        </div>
        <div>
          <button type="button" className="pos-secondary-action" onClick={exportProductsCatalog}><FileSpreadsheet size={15} /> Export</button>
          <button type="button" className="pos-secondary-action" onClick={() => setImportExcelModalOpen(true)}><Upload size={15} /> Import</button>
          <button type="button" className="pos-primary-action" onClick={() => { resetProductForm(); setAddProductModalOpen(true); }}>
            <Plus size={16} /> Add {services ? 'service' : industry.key === 'restaurant' ? 'menu item' : 'item'}
          </button>
        </div>
      </div>

      <div className="pos-list-bar">
        <PageTabs
          ariaLabel="Product list"
          value={productsTab}
          onChange={setProductsTab}
          tabs={[
            { id: 'active', label: 'On sale', icon: Package, badge: products.length - archivedCount },
            { id: 'archived', label: 'Archived', icon: Archive, badge: archivedCount },
          ]}
        />
        <label className="pos-list-search"><Search size={16} aria-hidden="true" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search name, category or code" aria-label="Search products" /></label>
      </div>

      {shown.length === 0 ? (
        <p className="pos-list-empty">{query ? `Nothing matches “${search.trim()}”.` : productsTab === 'archived' ? 'No archived items.' : 'No products yet. Add your first item, or import your list.'}</p>
      ) : (
        <div className="pos-list-card">
          <table className="pos-products-table">
            <thead><tr><th>Item</th><th>Category</th><th>Options</th><th>HSN / code</th><th className="num">Cost</th><th className="num">Price</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {shown.slice(pagination.start, pagination.end).map(p => {
                const options = optionSummary(p);
                const priced = hasPriceOptions(p);
                return (
                  <tr key={p.id}>
                    <td className="item">
                      <button type="button" onClick={() => openEditProduct(p)} title={`Edit ${p.name}`}>
                        <span className="art">{renderProductCardArt(p)}</span>
                        <span><b>{displayName(p)}</b>{(p.weight || p.extra) && <small>{[p.weight, p.extra].filter(Boolean).join(' · ')}</small>}</span>
                      </button>
                    </td>
                    <td className="category">{p.category || '–'}</td>
                    <td className="options" title={options.full}>{options.short || '–'}</td>
                    <td className="code">{p.hsn || '–'}</td>
                    <td className="num cost">
                      {p.purchasePrice ? money(p.purchasePrice) : '–'}
                      {p.purchaseBill && <a href={p.purchaseBill.dataUrl} download={p.purchaseBill.name} target="_blank" rel="noreferrer">Bill</a>}
                    </td>
                    <td className="num price"><b>{priced ? <><small>from </small>{money(lowestPrice(p))}</> : money(p.price)}</b><small> / {p.stockUnit || 'pcs'}</small></td>
                    <td className="actions">
                      <button type="button" className="pos-icon-btn" title={`Edit ${p.name}`} aria-label={`Edit ${p.name}`} onClick={() => openEditProduct(p)}><Pencil size={15} /></button>
                      <button type="button" className="pos-icon-btn" title={p.isArchived ? 'Put back on sale' : 'Archive (hide from billing)'} aria-label={p.isArchived ? `Restore ${p.name}` : `Archive ${p.name}`} onClick={() => toggleArchiveProduct(p)}>
                        {p.isArchived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                      </button>
                      <button type="button" className="pos-icon-btn danger" title={`Delete ${p.name}`} aria-label={`Delete ${p.name}`} onClick={() => setDeleteProductTarget(p)}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ListPagination {...pagination} count={shown.length} />
    </section>
  );
}
