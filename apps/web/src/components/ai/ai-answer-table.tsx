import * as React from 'react';

const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(value => value.trim());
const isRule = (line: string) => cells(line).every(value => /^:?-{2,}:?$/.test(value));
export const isTableLine = (line: string) => /^\|.*\|$/.test(line.trim());

const STATUS: Record<string, string> = {
  paid: 'bg-emerald-100 text-emerald-800', unpaid: 'bg-rose-100 text-rose-800', 'part paid': 'bg-amber-100 text-amber-900',
};

/** A "| a | b |" block from an answer, shown as a real table. */
export function AiAnswerTable({ lines }: { lines: string[] }) {
  const [head, ...rows] = lines.filter(line => !isRule(line)).map(cells);
  if (!head) return null;
  const money = head.map((_, col) => rows.length > 0 && rows.every(row => /^(₹|-$|$)/.test(row[col] || '')) && rows.some(row => /^₹/.test(row[col] || '')));
  return (
    <div className="my-2 overflow-x-auto rounded-lg border border-slate-200 bg-white" tabIndex={0} role="region" aria-label="Answer table">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-slate-100 text-slate-700">
          <tr>{head.map((label, col) => <th key={col} scope="col" className={`whitespace-nowrap px-2 py-2 font-semibold ${money[col] ? 'text-right' : ''}`}>{label}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-800">
          {rows.map((row, index) => (
            <tr key={index}>
              {head.map((label, col) => {
                const value = row[col] || '';
                const badge = STATUS[value.toLowerCase()];
                const wraps = /product|project|item|customer|name/i.test(label);
                return (
                  <td key={col} className={`px-2 py-2 align-top ${money[col] ? 'text-right tabular-nums' : ''} ${wraps ? 'min-w-[104px] font-semibold text-slate-900' : 'whitespace-nowrap'}`}>
                    {badge ? <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge}`}>{value}</span> : value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
