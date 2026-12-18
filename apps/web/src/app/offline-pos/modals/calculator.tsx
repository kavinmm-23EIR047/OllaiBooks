import { X, Calculator, Copy } from 'lucide-react';
import type { Pos } from '../use-offline-pos';

/** Calculator popup. */
export function CalculatorModal({ pos }: { pos: Pos }) {
  const {
    notify, calculatorOpen, setCalculatorOpen, calculatorDisplay, calculatorAccumulator,
    calculatorOperator, calculatorReplaceDisplay, calculatorHistory, calculatorPress,
  } = pos;
  if (!calculatorOpen) return null;
  return (
    <div className="pos-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setCalculatorOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="pos-calculator-title" className="w-full max-w-[340px] rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="mb-3.5 flex items-center justify-between">
          <h2 id="pos-calculator-title" className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]">
              <Calculator size={15} />
            </span>
            Quick Calculator
          </h2>
          <button type="button" onClick={() => setCalculatorOpen(false)} aria-label="Close calculator" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 transition"><X size={17} /></button>
        </div>
        <div className="mb-3.5 rounded-xl border border-slate-200 bg-[var(--silver-soft)] px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => { void navigator.clipboard?.writeText(calculatorDisplay); notify('info', 'Copied', `${calculatorDisplay} copied to clipboard.`); }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:border-[var(--brand-blue-border)] hover:text-[var(--brand-blue-hover)] transition flex-none"
              title="Copy result"
            >
              <Copy size={11} /> Copy
            </button>
            <span className="truncate text-right text-sm font-semibold text-slate-700 tabular-nums">
              {calculatorAccumulator !== null && calculatorOperator
                ? (calculatorReplaceDisplay ? `${calculatorAccumulator} ${calculatorOperator}` : `${calculatorAccumulator} ${calculatorOperator} ${calculatorDisplay}`)
                : calculatorHistory || 'Ready'}
            </span>
          </div>
          <output aria-live="polite" className="block overflow-hidden text-ellipsis whitespace-nowrap text-right text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{calculatorDisplay}</output>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {['C', '⌫', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '00', '0', '.', '='].map((key, index) => {
            const operator = ['%', '÷', '×', '−', '+'].includes(key);
            return (
              <button
                key={`${key}-${index}`}
                type="button"
                onClick={() => calculatorPress(key)}
                className={`min-h-11 rounded-xl border text-sm font-bold transition active:scale-95 ${
                      key === '='
                        ? 'border-[var(--brand-blue)] bg-[var(--brand-blue)] text-white shadow-sm hover:bg-[var(--brand-blue-hover)]'
                        : operator
                          ? 'border-[var(--brand-blue-border)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue-hover)] hover:bg-[var(--brand-blue-border)]'
                          : key === 'C'
                            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
              >
                {key}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-500">Quick calculations stay separate from your bill totals.</p>
      </section>
    </div>
  );
}
