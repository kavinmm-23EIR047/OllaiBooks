import * as React from 'react';
import { Minus, Plus, Search, Upload, X } from 'lucide-react';
import { displayName } from '@/lib/display-name';
import { ListPagination, useListPage } from '@/components/pos/list-pagination';
import { hasPriceOptions, lineKeyOf, lowestPrice } from '../restaurant-tools';
import { money, renderProductCardArt, type LineItem, type Product } from '../pos-shared';
import { focusBillSearch } from '../use-billing-keys';
import { useStable } from '../stable';
import type { Pos } from '../use-offline-pos';
import { t, useLanguage } from '../language';

const ALL = 'All items';
const PAGE_SIZE = 48;

interface Entry { product: Product; name: string; code: string; category: string; text: string }

/** Best match first: exact code, exact name, name starting with the text, a word starting with it, then anywhere. */
function rank(index: Entry[], typed: string): Product[] {
  const query = typed.trim().toLowerCase();
  if (!query) return index.map(entry => entry.product);
  const words = query.split(/\s+/);
  const buckets: Product[][] = [[], [], [], [], []];
  for (const entry of index) {
    if (entry.code === query) buckets[0].push(entry.product);
    else if (entry.name === query) buckets[1].push(entry.product);
    else if (entry.name.startsWith(query)) buckets[2].push(entry.product);
    else if (words.every(word => entry.text.includes(` ${word}`))) buckets[3].push(entry.product);
    else if (words.every(word => entry.text.includes(word))) buckets[4].push(entry.product);
  }
  return buckets.flat();
}

/** "5*tea" → 5 of "tea". */
function splitCount(typed: string): { count: number; text: string } {
  const match = /^\s*(\d+(?:\.\d+)?)\s*\*\s*(.*)$/.exec(typed);
  return match && Number(match[1]) > 0 ? { count: Number(match[1]), text: match[2] } : { count: 1, text: typed };
}

const hasPhoto = (p: Product) => /^https:\/\//i.test(p.imageUrl || '');

const optionText = (p: Product) => [
  p.variants?.length ? `${p.variants.length} ${(p.variantLabel || 'option').toLowerCase()}${p.variants.length === 1 ? '' : 's'}` : '',
  ...(p.choices || []).map(group => `${group.options.length} ${group.name.toLowerCase()}`),
].filter(Boolean).join(' · ');

/** One item. Only the tapped card is drawn again, not the whole list. */
const ProductCard = React.memo(function ProductCard({ product, quantity, active, art, onAdd, onStep }: {
  product: Product; quantity: number; active: boolean; art: boolean;
  onAdd: (product: Product) => void; onStep: (product: Product, delta: number) => void;
}) {
  const language = useLanguage();
  const options = hasPriceOptions(product);
  return (
    <div
      className={`bl-item${quantity ? ' in-bill' : ''}${active ? ' active' : ''}${art ? ' with-art' : ''}`}
      role="button"
      tabIndex={-1}
      aria-label={`Add ${product.name}, ${money(product.price)}`}
      onClick={() => onAdd(product)}
    >
      {art && <span className="bl-item-art">{renderProductCardArt(product)}</span>}
      {!art && hasPhoto(product) && <span className="bl-item-thumb">{renderProductCardArt(product)}</span>}
      <span className="bl-item-name">{displayName(product)}</span>
      <small className="bl-item-sub">{optionText(product) || product.category}</small>
      <span className="bl-item-foot">
        <b>{options ? language === 'en' ? <><small>from</small> {money(lowestPrice(product))}</> : <>{money(lowestPrice(product))} <small>{t('from')}</small></> : money(product.price)}</b>
        {quantity ? (
          <span className="bl-step" onClick={event => event.stopPropagation()}>
            <button type="button" tabIndex={-1} aria-label={`Remove one ${product.name}`} onClick={() => onStep(product, -1)}><Minus size={14} /></button>
            <i>{Number(quantity.toFixed(3))}</i>
            <button type="button" tabIndex={-1} aria-label={`Add one more ${product.name}`} onClick={() => onStep(product, 1)}><Plus size={14} /></button>
          </span>
        ) : <span className="bl-add" aria-hidden="true"><Plus size={14} /></span>}
      </span>
    </div>
  );
});

function CatalogView({ pos, actions, board }: { pos: Pos; actions: React.ReactNode; board?: React.ReactNode }) {
  const {
    industry, activeProducts, hiddenCategorySet, categories, cart, notify, hasBillableItems,
    setAddProductModalOpen, setImportExcelModalOpen, resetProductForm,
  } = pos;
  const language = useLanguage();
  // Typing changes only this box; the list follows a moment later without holding up the next key.
  const [typed, setTyped] = React.useState('');
  const shownText = React.useDeferredValue(typed);
  const [category, setCategory] = React.useState(ALL);
  const [cursor, setCursor] = React.useState(-1);
  const grid = React.useRef<HTMLDivElement>(null);
  const items = React.useRef<HTMLDivElement>(null);

  const index = React.useMemo<Entry[]>(() => activeProducts.flatMap(product => {
    const itemCategory = String(product.category || '').trim().toLowerCase();
    if (hiddenCategorySet.has(itemCategory)) return [];
    const name = product.name.trim().toLowerCase();
    const code = String(product.hsn || '').trim().toLowerCase();
    return [{ product, name, code, category: itemCategory, text: ` ${[name, itemCategory, code, product.weight, ...(product.variants || []).map(v => v.name)].filter(Boolean).join(' ').toLowerCase()}` }];
  }), [activeProducts, hiddenCategorySet]);
  const counts = React.useMemo(() => {
    const map = new Map<string, number>([[ALL.toLowerCase(), index.length]]);
    for (const entry of index) map.set(entry.category, (map.get(entry.category) || 0) + 1);
    return map;
  }, [index]);
  // Large pictures only when most items have a photo. Otherwise a small photo where there is one, so more items fit.
  const art = React.useMemo(() => index.filter(entry => hasPhoto(entry.product)).length > index.length / 2, [index]);
  const shownCategories = React.useMemo(() => categories.filter(name => name === ALL || counts.get(name.toLowerCase())), [categories, counts]);

  const current = categories.some(c => c.toLowerCase() === category.toLowerCase()) ? category : ALL;
  const searching = Boolean(splitCount(shownText).text.trim());
  // Search looks in every category; a chosen category only filters the list when nothing is typed.
  const shown = React.useMemo(() => {
    const text = splitCount(shownText).text;
    if (text.trim()) return rank(index, text);
    const wanted = current.toLowerCase();
    return (current === ALL ? index : index.filter(entry => entry.category === wanted)).map(entry => entry.product);
  }, [index, shownText, current]);
  const pagination = useListPage(shown.length, `${current}|${shownText}`, PAGE_SIZE);
  const page = shown.slice(pagination.start, pagination.end);
  const highlight = cursor >= 0 ? Math.min(cursor, page.length - 1) : searching ? 0 : -1;

  const inBill = React.useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart) map.set(line.productId, (map.get(line.productId) || 0) + line.quantity);
    return map;
  }, [cart]);

  const add = useStable((product: Product) => pos.addToCart(product));
  const step = useStable((product: Product, delta: number) => {
    const line = [...cart].reverse().find((item: LineItem) => item.productId === product.id);
    if (line) pos.setQuantity(lineKeyOf(line), delta);
  });
  const clear = () => { setTyped(''); setCursor(-1); };

  const onEnter = () => {
    const { count, text } = splitCount(typed);
    if (!text.trim()) {
      const picked = cursor >= 0 ? page[highlight] : undefined;
      if (picked) { pos.addToCart(picked); setCursor(-1); return; }
      if (hasBillableItems) pos.openCheckout();
      return;
    }
    // A scanner types faster than the list redraws, so the match is taken from the box itself.
    const matches = cursor > 0 && shownText === typed ? page.slice(highlight) : rank(index, text);
    const code = text.trim().toLowerCase();
    const isBarcode = /^\d{6,}$/.test(code);
    const match = isBarcode ? index.find(entry => entry.code === code)?.product : matches[0];
    if (!match) {
      notify('warning', t(isBarcode ? 'Barcode not found' : 'Item not found'), isBarcode ? `No item has the code ${code}. Add it in the item's HSN / code box.` : t('Nothing matches “{text}”', { text: text.trim() }));
      document.querySelector<HTMLInputElement>('[data-bill-search]')?.select();
      return;
    }
    pos.addToCart(match, count);
    clear();
  };

  const move = (delta: number) => {
    if (!page.length) return;
    const next = Math.max(0, Math.min(page.length - 1, (highlight < 0 ? (delta > 0 ? -delta : 0) : highlight) + delta));
    setCursor(next);
    window.requestAnimationFrame(() => grid.current?.children[next]?.scrollIntoView({ block: 'nearest' }));
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const columns = grid.current ? getComputedStyle(grid.current).gridTemplateColumns.split(' ').length : 1;
    if (event.key === 'Enter' && !event.ctrlKey) { event.preventDefault(); onEnter(); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); move(highlight < 0 ? 1 : columns); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); move(-columns); }
    else if (event.key === 'ArrowRight' && highlight >= 0 && event.currentTarget.selectionStart === typed.length) { event.preventDefault(); move(1); }
    else if (event.key === 'ArrowLeft' && cursor > 0) { event.preventDefault(); move(-1); }
    else if (event.key === 'Escape' && (typed || cursor >= 0)) { event.preventDefault(); clear(); }
    else if (!typed && cart.length && (event.key === '+' || event.key === '-')) {
      event.preventDefault();
      pos.setQuantity(lineKeyOf(cart[cart.length - 1]), event.key === '+' ? 1 : -1);
    }
  };

  const addLabel = industry.key === 'salon' || industry.key === 'software' ? 'Service' : industry.key === 'restaurant' ? 'Menu item' : 'Item';
  const openNewItem = () => { resetProductForm(); setAddProductModalOpen(true); };

  return (
    <section className="bl-catalog" aria-label={industry.itemPlural}>
      <div className="bl-search-row">
        <label className="bl-search">
          <Search size={17} aria-hidden="true" />
          <input
            data-bill-search
            autoFocus={typeof window !== 'undefined' && !window.matchMedia('(pointer: coarse)').matches}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="done"
            aria-label={`Search ${industry.itemPlural}`}
            value={typed}
            onChange={event => { setTyped(event.target.value); setCursor(-1); if (board) pos.setShowTables(false); }}
            onKeyDown={onKeyDown}
            placeholder={language === 'en' ? industry.searchPlaceholder : t('Search item name or code…')}
          />
          {typed ? <button type="button" aria-label="Clear search" onClick={() => { clear(); focusBillSearch(); }}><X size={16} /></button> : <kbd>F1</kbd>}
        </label>
        {actions}
        <button type="button" className="bl-tool primary" onClick={openNewItem} title={`Add a new ${industry.itemSingular}`}>
          <Plus size={16} /><span>{t(addLabel)}</span>
        </button>
      </div>

      {board}
      {!board && <div className={`bl-body${shownCategories.length > 2 ? ' has-cats' : ''}`}>
      {shownCategories.length > 2 && (
        <nav className="bl-cats" aria-label="Categories">
          {shownCategories.map(name => (
            <button
              key={name}
              type="button"
              tabIndex={-1}
              className={current === name ? 'selected' : ''}
              aria-pressed={current === name}
              title={name}
              onMouseDown={event => event.preventDefault()}
              onClick={() => { setCategory(name); clear(); if (items.current) items.current.scrollTop = 0; }}
            >
              <span>{name === ALL ? t('All items') : name}</span><i>{counts.get(name.toLowerCase()) || 0}</i>
            </button>
          ))}
        </nav>
      )}

      {/* Tapping an item keeps the cursor in the search box, so the next key or scan always lands there. */}
      <div className="bl-items" ref={items} onMouseDown={event => { if (!(event.target as HTMLElement).closest('nav')) event.preventDefault(); }}>
        <div className="bl-grid" ref={grid}>
          {page.map((product, i) => (
            <ProductCard key={product.id} product={product} quantity={inBill.get(product.id) || 0} active={i === highlight} art={art} onAdd={add} onStep={step} />
          ))}
        </div>
        <ListPagination {...pagination} count={shown.length} />
        {!shown.length && index.length > 0 && (
          <div className="bl-none">
            <b>{searching ? t('Nothing matches “{text}”', { text: splitCount(shownText).text.trim() }) : t('No items in this category')}</b>
            <button type="button" className="pos-secondary-action" onClick={openNewItem}><Plus size={15} /> {t('Add it as a new item')}</button>
          </div>
        )}
        {!index.length && (
          <div className="bl-none">
            <b>Add your first {industry.itemSingular}</b>
            <span>Type them one by one, or bring your list from Excel, CSV or PDF.</span>
            <div>
              <button type="button" className="pos-primary-action" onClick={openNewItem}><Plus size={15} /> Add {addLabel.toLowerCase()}</button>
              <button type="button" className="pos-secondary-action" onClick={() => setImportExcelModalOpen(true)}><Upload size={15} /> Import list</button>
            </div>
          </div>
        )}
      </div>
      </div>}
    </section>
  );
}

const WATCHED = ['industry', 'features', 'activeProducts', 'products', 'hiddenCategorySet', 'categories', 'cart', 'hasBillableItems', 'customer', 'phone', 'customerGstin', 'isPreorder', 'deliveryDate', 'shop'] as const;

/** Item search and list. Drawn again only when something it shows has changed. */
export const BillingCatalog = React.memo(CatalogView, (before, after) => before.actions === after.actions && before.board === after.board && WATCHED.every(key => Object.is(before.pos[key], after.pos[key])));
