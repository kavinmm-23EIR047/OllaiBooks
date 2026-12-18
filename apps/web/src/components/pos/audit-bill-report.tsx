'use client';

import * as React from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { buildAuditXlsx, indianDate, isVoidRow, summariseAuditRows, type AuditBillRow, type AuditReportShop } from '@/lib/audit-report';

import { ListPagination, useListPage } from './list-pagination';

export type { AuditBillRow };

function currentFinancialYear() {
  const now = new Date();
  return String(now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1);
}

export function AuditBillReport({ title, description, kind, shop, rows, money, onPrint }: {
  title: string;
  description: string;
  kind: 'sales' | 'purchase';
  shop: AuditReportShop;
  rows: AuditBillRow[];
  money: (amount: number) => string;
  onPrint: (opts: { title: string; kind: 'sales' | 'purchase'; rows: AuditBillRow[]; from: string; to: string; financialYear?: string }) => void;
}) {
  const yearOf = (date: string) => {
    const match = date.match(/^(\d{4})-(\d{2})/);
    if (!match) return '';
    const calendarYear = Number(match[1]);
    return String(Number(match[2]) >= 4 ? calendarYear : calendarYear - 1);
  };
  const [year, setYear] = React.useState(currentFinancialYear);
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const years = React.useMemo(() => Array.from(new Set([currentFinancialYear(), ...rows.map(row => yearOf(row.date))].filter(Boolean))).sort().reverse(), [rows]);
  const filtered = React.useMemo(() => rows.filter(row => (!from || row.date.slice(0, 10) >= from) && (!to || row.date.slice(0, 10) <= to) && (year === 'all' || yearOf(row.date) === year)).sort((a, b) => b.date.localeCompare(a.date)), [rows, from, to, year]);
  const sum = React.useMemo(() => summariseAuditRows(filtered), [filtered]);
  const pagination = useListPage(filtered.length, JSON.stringify([year, from, to]));
  const pageRows = filtered.slice(pagination.start, pagination.end);
  const fyLabel = year === 'all' ? undefined : `${year}-${String(Number(year) + 1).slice(-2)}`;
  const exportExcel = () => {
    const bytes = buildAuditXlsx({ title, kind, shop, rows: filtered, from, to, financialYear: fyLabel });
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind === 'sales' ? 'sales' : 'purchase'}-register-${fyLabel ? `FY${fyLabel}` : from || to ? `${from || 'start'}_to_${to || 'today'}` : 'all-dates'}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const paidLabel = kind === 'sales' ? 'Received' : 'Paid';
  return <section className="pos-section">
    <div className="pos-page-heading"><div><div className="pos-eyebrow"><FileText size={14} /> AUDIT REGISTER</div><h1>{title}<span>.</span></h1><p>{description}</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="pos-secondary-action" onClick={exportExcel}><FileSpreadsheet size={15} /> Download Excel</button>
        <button type="button" className="pos-primary-action" onClick={() => onPrint({ title, kind, rows: filtered, from, to, financialYear: fyLabel })}><Download size={15} /> Print / PDF</button>
      </div>
    </div>
    <div className="pos-data-card p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">Financial year<select className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={year} onChange={e => setYear(e.target.value)}><option value="all">All years</option>{years.map(value => <option key={value} value={value}>FY {value}–{String(Number(value) + 1).slice(-2)}</option>)}</select></label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">From date<input className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">To date<input className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
        {(year !== currentFinancialYear() || from || to) && <button type="button" className="text-xs font-semibold text-[var(--brand-blue)] hover:underline" onClick={() => { setYear(currentFinancialYear()); setFrom(''); setTo(''); }}>Reset filters</button>}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {([
          ['Bills', String(sum.bills - sum.voided) + (sum.voided ? ` (+${sum.voided} cancelled)` : '')],
          ['Taxable value', money(sum.taxable)],
          ['GST', money(sum.gst)],
          ['Total amount', money(sum.amount)],
          [paidLabel, money(sum.paid)],
          ['Outstanding', money(sum.balance)],
        ] as const).map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</span>
            <b className="mt-0.5 block text-base text-slate-900 tabular-nums">{value}</b>
          </div>
        ))}
      </div>
    </div>
    <div className="pos-data-card mt-4 overflow-x-auto">
      <table className="pos-card-table w-full min-w-[980px] border-collapse text-left text-[13px]">
        <thead className="bg-slate-100 text-[11px] uppercase tracking-wide text-slate-600">
          <tr>{['S.No', 'Date', 'Bill no.', kind === 'sales' ? 'Customer' : 'Supplier', 'Items', 'Taxable (₹)', 'GST (₹)', 'Amount (₹)', `${paidLabel} (₹)`, 'Balance (₹)', 'Mode', 'Status'].map((label, i) => <th className={`whitespace-nowrap border-b border-slate-200 px-3 py-2.5 font-bold ${i >= 5 && i <= 9 ? 'text-right' : ''}`} key={label}>{label}</th>)}</tr>
        </thead>
        <tbody>
          {pageRows.map((row, index) => {
            const voided = isVoidRow(row);
            const taxable = row.taxable ?? row.amount - (row.gst || 0);
            const balance = voided ? 0 : Math.max(0, row.amount - row.paid);
            return <tr className={`border-b border-slate-100 even:bg-slate-50/60 ${voided ? 'text-slate-400 line-through' : ''}`} key={`${row.number}-${index}`}>
              <td className="px-3 py-2.5 text-slate-500">{pagination.start + index + 1}</td>
              <td className="whitespace-nowrap px-3 py-2.5">{indianDate(row.date)}</td>
              <td className="whitespace-nowrap px-3 py-2.5 font-semibold">{row.number}</td>
              <td className="max-w-[160px] truncate whitespace-nowrap px-3 py-2.5" title={row.party}>{row.party || '—'}</td>
              <td className="max-w-[240px] truncate px-3 py-2.5 text-slate-600" title={row.description}>{row.description || '—'}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{money(taxable)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{money(row.gst || 0)}</td>
              <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{money(row.amount)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{money(row.paid)}</td>
              <td className={`px-3 py-2.5 text-right tabular-nums ${balance > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'}`}>{balance > 0 ? money(balance) : '—'}</td>
              <td className="max-w-[130px] truncate whitespace-nowrap px-3 py-2.5" title={row.method}>{row.method}</td>
              <td className={`whitespace-nowrap px-3 py-2.5 ${voided ? 'font-semibold text-rose-600 no-underline' : ''}`}>{voided ? 'Cancelled' : row.status}</td>
            </tr>;
          })}
          {!filtered.length && <tr><td colSpan={12} className="px-4 py-12 text-center text-slate-500">No bills in this year or date range.</td></tr>}
        </tbody>
        <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-bold">
          <tr>
            <td className="px-3 py-3" colSpan={5}>Total · {sum.bills - sum.voided} bills{sum.voided ? ` (cancelled excluded)` : ''}</td>
            <td className="px-3 py-3 text-right tabular-nums">{money(sum.taxable)}</td>
            <td className="px-3 py-3 text-right tabular-nums">{money(sum.gst)}</td>
            <td className="px-3 py-3 text-right tabular-nums">{money(sum.amount)}</td>
            <td className="px-3 py-3 text-right tabular-nums">{money(sum.paid)}</td>
            <td className="px-3 py-3 text-right tabular-nums">{money(sum.balance)}</td>
            <td className="px-3 py-3" colSpan={2}></td>
          </tr>
        </tfoot>
      </table>
    </div>
    <ListPagination {...pagination} count={filtered.length} />
  </section>;
}
