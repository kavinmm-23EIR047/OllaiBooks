import { Plus, X } from 'lucide-react';
import type { InventoryItem } from '@/lib/inventory';
import type { RecipePart } from '@/lib/profit';
import { money, roundMoney } from './pos-shared';

/** Stock items used to make or sell one unit of a product, with its cost and margin. */
export function RecipeEditor({ recipe, onChange, inventory, price, baseSize }: {
  recipe: RecipePart[];
  onChange: (next: RecipePart[]) => void;
  inventory: InventoryItem[];
  price: number;
  /** First option, e.g. 500g: quantities are for this size. */
  baseSize: string;
}) {
  const stock = new Map(inventory.map(item => [item.id, item]));
  const cost = roundMoney(recipe.reduce((sum, part) => sum + (part.quantity || 0) * (stock.get(part.inventoryId)?.lastRate || 0), 0));
  const change = (index: number, patch: Partial<RecipePart>) => onChange(recipe.map((part, at) => (at === index ? { ...part, ...patch } : part)));
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span><b className="block text-slate-800">Recipe / stock used</b><span className="text-slate-500">For one {baseSize ? `${baseSize} item. Other weights are scaled` : 'item'}. Each sale reduces these stock items.</span></span>
        <button type="button" className="pos-secondary-action" disabled={!inventory.length} onClick={() => onChange([...recipe, { inventoryId: '', name: '', quantity: 0 }])}><Plus size={13} /> Add stock item</button>
      </div>
      {!inventory.length && <p className="mt-2 text-slate-500">Add materials in Stock first.</p>}
      {recipe.map((part, index) => {
        const item = stock.get(part.inventoryId);
        return (
          <div key={index} className="mt-2 flex items-center gap-2">
            <select aria-label="Stock item" value={part.inventoryId} onChange={event => change(index, { inventoryId: event.target.value, name: stock.get(event.target.value)?.name || '' })} className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900">
              <option value="">{part.inventoryId && !item ? `${part.name} (removed)` : 'Choose stock item'}</option>
              {inventory.map(option => <option key={option.id} value={option.id}>{option.name} ({option.unit})</option>)}
            </select>
            <input aria-label="Quantity used" type="number" min="0" step="any" value={part.quantity || ''} onChange={event => change(index, { quantity: Number(event.target.value) || 0 })} placeholder="Qty" className="h-9 w-20 rounded-lg border border-slate-300 bg-white px-2 text-right text-xs text-slate-900" />
            <span className="w-8 text-slate-500">{item?.unit}</span>
            <span className="hidden w-20 text-right tabular-nums text-slate-600 sm:block">{item ? money(roundMoney(part.quantity * (item.lastRate || 0))) : ''}</span>
            <button type="button" aria-label="Remove stock item" className="p-1 text-slate-400 hover:text-rose-600" onClick={() => onChange(recipe.filter((_, at) => at !== index))}><X size={14} /></button>
          </div>
        );
      })}
      {cost > 0 && <p className="mt-2 text-right font-semibold text-slate-700">Cost {money(cost)}{price > 0 ? ` · margin ${money(roundMoney(price - cost))} (${Math.round(((price - cost) / price) * 100)}%)` : ''}</p>}
    </div>
  );
}
