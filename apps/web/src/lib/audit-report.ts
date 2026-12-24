/**
 * Sales / purchase audit register in Indian accounting style:
 *  - A4 landscape print view (Print / Save PDF)
 *  - real .xlsx workbook (bold header, borders, ₹ number formats, totals)
 * Works offline: no network, no external fonts.
 */
import { strToU8, zipSync } from 'fflate';
import { localDate } from './software-business';
import { numberToIndianWords } from './gst-utils';

export type AuditBillRow = {
  date: string;
  number: string;
  party: string;
  partyGstin?: string;
  description: string;
  /** Value before GST (equals amount when no GST). */
  taxable?: number;
  gst?: number;
  amount: number;
  paid: number;
  method: string;
  status: string;
};

export interface AuditReportShop {
  name: string;
  address?: string;
  phone?: string;
  gstin?: string;
}

export interface AuditReportOptions {
  title: string;
  kind: 'sales' | 'purchase';
  shop: AuditReportShop;
  rows: AuditBillRow[];
  from?: string;
  to?: string;
  financialYear?: string;
}

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function isVoidRow(row: AuditBillRow) {
  return /^VOID/i.test(row.status);
}

function rowTaxable(row: AuditBillRow) {
  return r2(row.taxable ?? (row.amount - (row.gst || 0)));
}

function rowBalance(row: AuditBillRow) {
  return isVoidRow(row) ? 0 : r2(Math.max(0, row.amount - row.paid));
}

/** DD-MM-YYYY, the format Indian auditors expect. */
export function indianDate(value: string) {
  const m = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value || '') : `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
}

function inr(n: number) {
  return (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function esc(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export function summariseAuditRows(rows: AuditBillRow[]) {
  const live = rows.filter((row) => !isVoidRow(row));
  const byMethod = new Map<string, number>();
  live.forEach((row) => byMethod.set(row.method || 'Other', r2((byMethod.get(row.method || 'Other') || 0) + row.paid)));
  return {
    bills: rows.length,
    voided: rows.length - live.length,
    taxable: r2(live.reduce((s, row) => s + rowTaxable(row), 0)),
    gst: r2(live.reduce((s, row) => s + (row.gst || 0), 0)),
    amount: r2(live.reduce((s, row) => s + row.amount, 0)),
    paid: r2(live.reduce((s, row) => s + row.paid, 0)),
    balance: r2(live.reduce((s, row) => s + rowBalance(row), 0)),
    byMethod: Array.from(byMethod.entries()).sort((a, b) => b[1] - a[1]),
  };
}

function periodLabel(opts: AuditReportOptions) {
  const range = opts.from || opts.to
    ? `${opts.from ? indianDate(opts.from) : 'Beginning'} to ${opts.to ? indianDate(opts.to) : 'Today'}`
    : 'All dates';
  return opts.financialYear ? `FY ${opts.financialYear} · ${range}` : range;
}

/* ------------------------------------------------------------------ */
/* A4 print / PDF                                                      */
/* ------------------------------------------------------------------ */

export function buildAuditReportHtml(opts: AuditReportOptions) {
  const { shop, rows } = opts;
  const sum = summariseAuditRows(rows);
  const partyLabel = opts.kind === 'sales' ? 'Customer' : 'Supplier';
  const generated = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const body = rows.map((row, i) => {
    const voided = isVoidRow(row);
    return `<tr class="${voided ? 'void' : ''}">
      <td class="c">${i + 1}</td>
      <td class="nw">${esc(indianDate(row.date))}</td>
      <td class="nw b">${esc(row.number)}</td>
      <td>${esc(row.party || '—')}${row.partyGstin ? `<div class="mut">${esc(row.partyGstin)}</div>` : ''}</td>
      <td class="desc">${esc(row.description || '—')}</td>
      <td class="r">${inr(rowTaxable(row))}</td>
      <td class="r">${inr(row.gst || 0)}</td>
      <td class="r b">${inr(row.amount)}</td>
      <td class="r">${inr(row.paid)}</td>
      <td class="r">${rowBalance(row) ? inr(rowBalance(row)) : '—'}</td>
      <td class="nw">${esc(row.method)}</td>
      <td class="nw st">${esc(voided ? 'Cancelled' : row.status)}</td>
    </tr>`;
  }).join('');

  const css = `
    @page{size:A4 landscape;margin:10mm}
    *{box-sizing:border-box}
    html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    body{margin:0;background:#eef1f5;color:#111827;font:11px/1.45 "Segoe UI",Roboto,Arial,"Noto Sans",sans-serif;font-variant-numeric:tabular-nums}
    .sheet{max-width:1120px;margin:16px auto;background:#fff;border:1px solid #111827;padding:0}
    @media print{body{background:#fff}.sheet{margin:0;max-width:none;border:0}}
    .head{display:flex;justify-content:space-between;gap:16px;padding:14px 16px;border-bottom:2px solid #111827}
    .head h1{margin:0;font-size:18px;font-weight:700}
    .head p{margin:1px 0;color:#374151}
    .head .rt{text-align:right}
    .head .rt h2{margin:0 0 2px;font-size:15px;letter-spacing:1px;text-transform:uppercase}
    .kpis{display:grid;grid-template-columns:repeat(6,1fr);border-bottom:1px solid #111827}
    .kpis div{padding:8px 12px;border-right:1px solid #d1d5db}
    .kpis div:last-child{border-right:0}
    .kpis span{display:block;font-size:9px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#6b7280}
    .kpis b{font-size:14px}
    table{width:100%;border-collapse:collapse}
    th,td{border:1px solid #9ca3af;padding:5px 6px;vertical-align:top}
    thead th{background:#f3f4f6;font-size:9.5px;font-weight:700;text-transform:uppercase;letter-spacing:.3px;text-align:left;border-top:0}
    thead th.r{text-align:right}
    tbody tr:nth-child(even) td{background:#fafafa}
    tr>*:first-child{border-left:0}tr>*:last-child{border-right:0}
    .r{text-align:right;white-space:nowrap}.c{text-align:center}.nw{white-space:nowrap}.b{font-weight:600}
    .mut{color:#6b7280;font-size:9.5px}
    .desc{max-width:260px;color:#374151}
    .void td{color:#9ca3af;text-decoration:line-through}
    .void td.st{text-decoration:none;color:#b91c1c;font-weight:600}
    tfoot td{font-weight:700;background:#f3f4f6;border-top:2px solid #111827}
    .below{display:grid;grid-template-columns:1fr 320px;border-top:1px solid #111827}
    .below>div{padding:10px 16px}
    .below>div+div{border-left:1px solid #111827}
    .label{font-size:9px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#6b7280;margin-bottom:3px}
    .modes div{display:flex;justify-content:space-between;padding:2px 0;border-bottom:1px dotted #d1d5db}
    .signs{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:34px 16px 12px;border-top:1px solid #111827}
    .signs div{border-top:1px solid #111827;padding-top:4px;text-align:center;font-weight:600}
    .foot{display:flex;justify-content:space-between;padding:6px 16px;border-top:1px solid #d1d5db;font-size:9.5px;color:#6b7280}
    .empty{padding:30px;text-align:center;color:#6b7280}
    .scroll{overflow-x:auto}
    @media screen and (max-width:700px){.sheet{margin:0;border-left:0;border-right:0}.kpis{grid-template-columns:repeat(2,1fr)}.below{grid-template-columns:1fr}.below>div+div{border-left:0;border-top:1px solid #111827}.head{flex-direction:column}.head .rt{text-align:left}}
  `;

  const html = `<div class="sheet">
    <div class="head">
      <div>
        <h1>${esc(shop.name)}</h1>
        ${shop.address ? `<p>${esc(shop.address)}</p>` : ''}
        <p>${[shop.gstin ? `<b>GSTIN: ${esc(shop.gstin)}</b>` : '', shop.phone ? `Ph: ${esc(shop.phone)}` : ''].filter(Boolean).join(' &nbsp;|&nbsp; ')}</p>
      </div>
      <div class="rt">
        <h2>${esc(opts.kind === 'sales' ? 'Sales Register' : 'Purchase Register')}</h2>
        <p>Period: <b>${esc(periodLabel(opts))}</b></p>
        <p>Generated: ${esc(generated)}</p>
      </div>
    </div>
    <div class="kpis">
      <div><span>Bills</span><b>${sum.bills - sum.voided}</b>${sum.voided ? `<div class="mut">${sum.voided} cancelled</div>` : ''}</div>
      <div><span>Taxable Value</span><b>₹${inr(sum.taxable)}</b></div>
      <div><span>GST</span><b>₹${inr(sum.gst)}</b></div>
      <div><span>Total Amount</span><b>₹${inr(sum.amount)}</b></div>
      <div><span>${opts.kind === 'sales' ? 'Received' : 'Paid'}</span><b>₹${inr(sum.paid)}</b></div>
      <div><span>Outstanding</span><b>₹${inr(sum.balance)}</b></div>
    </div>
    <div class="scroll"><table>
      <thead><tr>
        <th class="c" style="width:34px">S.No</th><th style="width:78px">Date</th><th>Bill No.</th><th>${partyLabel}</th><th>Items</th>
        <th class="r">Taxable (₹)</th><th class="r">GST (₹)</th><th class="r">Amount (₹)</th><th class="r">${opts.kind === 'sales' ? 'Received' : 'Paid'} (₹)</th><th class="r">Balance (₹)</th><th>Mode</th><th>Status</th>
      </tr></thead>
      <tbody>${body || `<tr><td colspan="12" class="empty">No bills in this period.</td></tr>`}</tbody>
      <tfoot><tr>
        <td></td><td colspan="4">Total · ${sum.bills - sum.voided} bill${sum.bills - sum.voided === 1 ? '' : 's'}${sum.voided ? ` (excl. ${sum.voided} cancelled)` : ''}</td>
        <td class="r">${inr(sum.taxable)}</td><td class="r">${inr(sum.gst)}</td><td class="r">${inr(sum.amount)}</td><td class="r">${inr(sum.paid)}</td><td class="r">${inr(sum.balance)}</td><td colspan="2"></td>
      </tr></tfoot>
    </table></div>
    <div class="below">
      <div><div class="label">Total amount in words</div><b>INR ${esc(numberToIndianWords(sum.amount))}</b></div>
      <div class="modes"><div class="label">${opts.kind === 'sales' ? 'Received' : 'Paid'} by payment mode</div>${sum.byMethod.map(([m, v]) => `<div><span>${esc(m)}</span><b>₹${inr(v)}</b></div>`).join('') || '<div><span>—</span><b>₹0.00</b></div>'}</div>
    </div>
    <div class="signs"><div>Prepared by</div><div>Checked by</div><div>For ${esc(shop.name)}<br><span class="mut">Authorised Signatory</span></div></div>
    <div class="foot"><span>Computer-generated report · cancelled bills are struck through and excluded from totals.</span><span>OlaiBooks</span></div>
  </div>`;
  return { css, html };
}

/* ------------------------------------------------------------------ */
/* Excel (.xlsx)                                                       */
/* ------------------------------------------------------------------ */

function colName(index: number) {
  let n = index + 1;
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function xmlEsc(value: unknown) {
  return String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
    // strip characters XML 1.0 forbids
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

type Cell = { v: string | number | null; s: number };

/*
 * Style ids (cellXfs):
 * 0 default · 1 title · 2 info · 3 header · 4 text · 5 money · 6 total label · 7 total money · 8 centered text · 9 void text · 10 void money
 */
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="[$₹-4009]\\ #,##,##0.00"/></numFmts>
<fonts count="5">
<font><sz val="10"/><name val="Calibri"/></font>
<font><b/><sz val="14"/><name val="Calibri"/></font>
<font><sz val="10"/><color rgb="FF4B5563"/><name val="Calibri"/></font>
<font><b/><sz val="10"/><name val="Calibri"/></font>
<font><strike/><sz val="10"/><color rgb="FF9CA3AF"/><name val="Calibri"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE5E7EB"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF3F4F6"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="3">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FF9CA3AF"/></left><right style="thin"><color rgb="FF9CA3AF"/></right><top style="thin"><color rgb="FF9CA3AF"/></top><bottom style="thin"><color rgb="FF9CA3AF"/></bottom><diagonal/></border>
<border><left style="thin"><color rgb="FF9CA3AF"/></left><right style="thin"><color rgb="FF9CA3AF"/></right><top style="medium"><color rgb="FF111827"/></top><bottom style="medium"><color rgb="FF111827"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
<xf numFmtId="0" fontId="3" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="164" fontId="3" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="164" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="top"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

export function buildAuditXlsx(opts: AuditReportOptions): Uint8Array {
  const sum = summariseAuditRows(opts.rows);
  const partyLabel = opts.kind === 'sales' ? 'Customer' : 'Supplier';
  const paidLabel = opts.kind === 'sales' ? 'Received (₹)' : 'Paid (₹)';
  const headers = ['S.No', 'Date', 'Bill No.', partyLabel, `${partyLabel} GSTIN`, 'Items', 'Taxable Value (₹)', 'GST (₹)', 'Total Amount (₹)', paidLabel, 'Balance (₹)', 'Payment Mode', 'Status'];
  const widths = [6, 12, 20, 24, 18, 46, 16, 12, 16, 15, 14, 14, 16];
  const lastCol = colName(headers.length - 1);

  const sheetRows: Cell[][] = [];
  const t = (v: string | null, s = 4): Cell => ({ v, s });
  const m = (v: number, s = 5): Cell => ({ v: r2(v), s });

  sheetRows.push([t(opts.shop.name, 1)]);
  sheetRows.push([t([opts.shop.address, opts.shop.gstin ? `GSTIN: ${opts.shop.gstin}` : '', opts.shop.phone ? `Ph: ${opts.shop.phone}` : ''].filter(Boolean).join('  |  '), 2)]);
  sheetRows.push([t(`${opts.kind === 'sales' ? 'Sales Register' : 'Purchase Register'}  ·  Period: ${periodLabel(opts)}  ·  Generated ${indianDate(localDate(new Date()))}`, 2)]);
  sheetRows.push([]);
  const headerRowIndex = sheetRows.length + 1; // 1-based
  sheetRows.push(headers.map((h) => t(h, 3)));
  opts.rows.forEach((row, i) => {
    const voided = isVoidRow(row);
    const ts = voided ? 9 : 4;
    const ms = voided ? 10 : 5;
    sheetRows.push([
      { v: i + 1, s: 8 }, { v: indianDate(row.date), s: 8 }, t(row.number, ts), t(row.party || '', ts), t(row.partyGstin || '', ts), t(row.description || '', ts),
      m(rowTaxable(row), ms), m(row.gst || 0, ms), m(row.amount, ms), m(row.paid, ms), m(rowBalance(row), ms),
      t(row.method, ts), t(voided ? 'Cancelled' : row.status, voided ? 4 : 4),
    ]);
  });
  sheetRows.push([
    t('', 6), t('', 6), t(`Total (${sum.bills - sum.voided} bills${sum.voided ? `, ${sum.voided} cancelled excluded` : ''})`, 6), t('', 6), t('', 6), t('', 6),
    m(sum.taxable, 7), m(sum.gst, 7), m(sum.amount, 7), m(sum.paid, 7), m(sum.balance, 7), t('', 6), t('', 6),
  ]);
  const totalRowIndex = sheetRows.length;
  sheetRows.push([]);
  sheetRows.push([t(`Amount in words: INR ${numberToIndianWords(sum.amount)}`, 2)]);
  sheetRows.push([]);
  sheetRows.push([t(`${opts.kind === 'sales' ? 'Received' : 'Paid'} by payment mode`, 3), t('Amount (₹)', 3)]);
  sum.byMethod.forEach(([method, value]) => sheetRows.push([t(method), m(value)]));

  const rowsXml = sheetRows.map((cells, ri) => {
    const r = ri + 1;
    const cellsXml = cells.map((cell, ci) => {
      const ref = `${colName(ci)}${r}`;
      if (cell.v === null || cell.v === '') return `<c r="${ref}" s="${cell.s}"/>`;
      if (typeof cell.v === 'number') return `<c r="${ref}" s="${cell.s}"><v>${cell.v}</v></c>`;
      return `<c r="${ref}" s="${cell.s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(cell.v)}</t></is></c>`;
    }).join('');
    const ht = r === headerRowIndex ? ' ht="30" customHeight="1"' : r === 1 ? ' ht="22" customHeight="1"' : '';
    return `<row r="${r}"${ht}>${cellsXml}</row>`;
  }).join('');

  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0"><pane ySplit="${headerRowIndex}" topLeftCell="A${headerRowIndex + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${rowsXml}</sheetData>
${opts.rows.length ? `<autoFilter ref="A${headerRowIndex}:${lastCol}${totalRowIndex - 1}"/>` : ''}
<mergeCells count="3"><mergeCell ref="A1:${lastCol}1"/><mergeCell ref="A2:${lastCol}2"/><mergeCell ref="A3:${lastCol}3"/></mergeCells>
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

  const sheetName = opts.kind === 'sales' ? 'Sales Register' : 'Purchase Register';
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${sheetName}" sheetId="1" r:id="rId1"/></sheets>
<definedNames>${opts.rows.length ? `<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${sheetName}'!$A$${headerRowIndex}:$${lastCol}$${totalRowIndex - 1}</definedName>` : ''}<definedName name="_xlnm.Print_Titles" localSheetId="0">'${sheetName}'!$${headerRowIndex}:$${headerRowIndex}</definedName></definedNames></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(STYLES_XML),
    'xl/worksheets/sheet1.xml': strToU8(sheet),
  };
  return zipSync(files, { level: 6 });
}
