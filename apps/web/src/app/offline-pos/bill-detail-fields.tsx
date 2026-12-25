import { CATEGORY_DETAILS, readDetails, writeDetails } from '@/lib/business-domains';
import { isLiveSale } from '@/lib/software-business';
import type { Pos } from './use-offline-pos';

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
  const digits = phone.replace(/\D/g, '').slice(-10);
  const last = details.reuseLast && mode === 'booking' && digits.length === 10
    ? sales.find(sale => isLiveSale(sale) && String(sale.phone).replace(/\D/g, '').endsWith(digits) && Object.keys(readDetails(sale.customisationDescription || '', fields).values).length > 0)
    : undefined;
  return (
    <fieldset className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
      <legend className="px-1 text-[11px] font-bold text-slate-700">{mode === 'booking' ? 'Order details' : 'Bill details'} <span className="font-normal text-slate-500">(optional, printed on the bill)</span></legend>
      {last && (
        <button type="button" className="pos-chip mb-2" onClick={() => save(writeDetails({ ...readDetails(last.customisationDescription || '', fields).values, ...values }, rest, fields))}>
          Use details from {last.number}
        </button>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {fields.map(field => {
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
    </fieldset>
  );
}
