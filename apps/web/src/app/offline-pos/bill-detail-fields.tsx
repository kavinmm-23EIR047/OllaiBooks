import { CATEGORY_DETAILS, readDetails, writeDetails } from '@/lib/business-domains';
import { isLiveSale } from '@/lib/software-business';
import { takesCakeMessage } from './restaurant-tools';
import type { Pos } from './use-offline-pos';

/** Choices already made while adding the items (weight, flavour, colour…), so the booking form does not ask twice. */
export function pickedWithItems(pos: Pos): { asked: Set<string>; text: string } {
  const asked = new Set<string>();
  const picks: string[] = [];
  for (const line of pos.cart) {
    if (!line.variant) continue;
    const product = pos.products.find(item => item.id === line.productId);
    const groups = [product?.variantLabel, ...(product?.choices || []).map(group => group.name)].filter((name): name is string => Boolean(name));
    if (!product?.choices?.length) continue;
    groups.forEach(name => asked.add(name.trim().toLowerCase().replace(/color/, 'colour').replace(/flavor/, 'flavour')));
    if (takesCakeMessage(product)) asked.add('message on cake');
    picks.push([line.variant, line.note && `“${line.note}”`].filter(Boolean).join(', '));
  }
  return { asked, text: picks.join(' + ') };
}

/** Details each business asks for on a bill: cake order, measurements, IMEI, doctor or project. */
export function BillDetailFields({ pos, mode, phone }: { pos: Pos; mode: 'booking' | 'counter'; phone: string }) {
  const { industry, sales, customisationDescription, setCustomisationDescription, note, setNote } = pos;
  const details = CATEGORY_DETAILS[industry.key];
  const fields = details[mode];
  if (!fields.length) return null;
  // Bookings keep details with the design note; a normal bill keeps them in the bill note.
  const text = mode === 'booking' ? customisationDescription : note;
  const save = mode === 'booking' ? setCustomisationDescription : setNote;
  const { values, rest } = readDetails(text, fields);
  const picked = mode === 'booking' ? pickedWithItems(pos) : { asked: new Set<string>(), text: '' };
  const shown = fields.filter(field => values[field.label] || !Array.from(picked.asked).some(name => field.label.toLowerCase().startsWith(name)));
  const digits = phone.replace(/\D/g, '').slice(-10);
  const last = details.reuseLast && mode === 'booking' && digits.length === 10
    ? sales.find(sale => isLiveSale(sale) && String(sale.phone).replace(/\D/g, '').endsWith(digits) && Object.keys(readDetails(sale.customisationDescription || '', fields).values).length > 0)
    : undefined;
  const boxes = (
    <>
      {last && (
        <button type="button" className="pos-chip mb-2" onClick={() => save(writeDetails({ ...readDetails(last.customisationDescription || '', fields).values, ...values }, rest, fields))}>
          Use details from {last.number}
        </button>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shown.map(field => {
          const set = (value: string) => save(writeDetails({ ...values, [field.label]: value }, rest, fields));
          const cls = 'mt-0.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-normal text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-blue)] focus:outline-none';
          return (
            <label key={field.label} className="block text-[11px] font-semibold text-slate-700">
              {field.label}
              {field.options
                ? <select value={values[field.label] || ''} onChange={event => set(event.target.value)} className={cls}><option value="">–</option>{field.options.map(option => <option key={option}>{option}</option>)}</select>
                : <input type={field.type || 'text'} maxLength={80} value={values[field.label] || ''} onChange={event => set(event.target.value)} placeholder={field.placeholder} className={cls} />}
            </label>
          );
        })}
      </div>
    </>
  );
  // The cake was already chosen in full: the few extra questions stay folded away.
  if (picked.text) {
    return (
      <>
        <p className="bp-info bp-picked"><b>Picked with the item</b> {picked.text}</p>
        {shown.length > 0 && <details className="bp-more" open={shown.some(field => values[field.label]) || undefined}><summary>More details <small>(optional)</small></summary>{boxes}</details>}
      </>
    );
  }
  return (
    <fieldset className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
      <legend className="px-1 text-[11px] font-bold text-slate-700">{mode === 'booking' ? 'Order details' : 'Bill details'} <span className="font-normal text-slate-500">(optional, printed on the bill)</span></legend>
      {boxes}
    </fieldset>
  );
}
