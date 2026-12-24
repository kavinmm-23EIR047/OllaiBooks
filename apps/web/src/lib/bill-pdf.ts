import { computeGstBreakup, documentKind, resolvePlaceOfSupply, type PrintableSale, type PrintableShop } from './print-documents';
import { numberToIndianWords } from './gst-utils';

const clean = (value: unknown) => String(value ?? '')
  .replace(/₹/g, 'Rs. ').replace(/×/g, 'x').replace(/[·•—–]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').trim();
const num = (amount: number) => Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (value: string) => {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

/** The PDF fonts only hold Latin letters, so Tamil or Hindi text would come out blank. */
export function canMakeBillPdf(sale: PrintableSale, shop: PrintableShop): boolean {
  const printed = [shop.name, shop.address, shop.footerNote, sale.number, sale.customer, sale.customerAddress, sale.deliveryAddress, sale.method, sale.customisationDescription,
    ...sale.items.flatMap(item => [item.name, item.variant, item.variantName, item.weight, ...(item.addons || []).map(addon => addon.name)])];
  return printed.every(value => !/[^\x20-\x7E\xA0-\xFF\s]/.test(clean(value)));
}

/** A4 bill as PDF bytes in base64, with the same amounts and title as the printed bill. Null when the bill is not in Latin letters. */
export async function buildBillPdf(sale: PrintableSale, shop: PrintableShop): Promise<{ filename: string; base64: string } | null> {
  if (!canMakeBillPdf(sale, shop)) return null;
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  // The same bill must give the same bytes, so a retry is recognised as a retry and not sent twice.
  const saleTime = new Date(sale.date);
  doc.setCreationDate(Number.isNaN(saleTime.getTime()) ? new Date(0) : saleTime);
  let hash = 0;
  for (const c of `${sale.id}|${sale.number}`) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  doc.setFileId(hash.toString(16).toUpperCase().padStart(32, '0'));

  const kind = documentKind(sale, shop);
  const { lines, totals: t } = computeGstBreakup(sale);
  const simple = Boolean(shop.hideGstBreakup);
  const total = Math.round(Number(sale.total || 0));
  const balance = Math.round((sale.balanceDue ?? Math.max(0, Number(sale.total || 0) - Number(sale.paid || 0))) * 100) / 100;
  const right = doc.internal.pageSize.getWidth() - 40;
  const text = (value: unknown, x: number, y: number, options?: { align?: 'left' | 'right'; bold?: boolean; size?: number; width?: number }) => {
    doc.setFont('helvetica', options?.bold ? 'bold' : 'normal').setFontSize(options?.size || 10);
    const rows = doc.splitTextToSize(clean(value), options?.width || 500) as string[];
    doc.text(rows, x, y, { align: options?.align || 'left' });
    return y + rows.length * (options?.size || 10) * 1.25;
  };

  let y = text(shop.name, 40, 50, { bold: true, size: 17, width: 330 });
  text(kind.title === 'CASH MEMO' ? 'CASH BILL' : kind.title, right, 50, { bold: true, size: 13, align: 'right' });
  for (const line of [shop.address, shop.phone && `Phone: ${shop.phone}`, shop.email, shop.gstin && `GSTIN: ${shop.gstin}`, shop.fssai && `FSSAI: ${shop.fssai}`]) {
    if (line) y = text(line, 40, y, { width: 330 });
  }
  text(`Bill No: ${sale.number}`, right, 70, { bold: true, align: 'right' });
  text(`Date: ${day(sale.orderDate || sale.date)}`, right, 84, { align: 'right' });
  if (sale.deliveryDate) text(`Delivery: ${day(sale.deliveryDate)}`, right, 98, { align: 'right' });

  y = Math.max(y, 112) + 6;
  doc.setDrawColor(200).line(40, y, right, y);
  y = text(`Bill to: ${sale.customer || 'Walk-in customer'}`, 40, y + 18, { bold: true });
  for (const line of [sale.phone && `Phone: ${sale.phone}`, sale.deliveryAddress || sale.customerAddress, sale.customerGstin && `GSTIN: ${sale.customerGstin}`,
    !simple && kind.taxable && `Place of supply: ${resolvePlaceOfSupply(sale, shop)}`]) {
    if (line) y = text(line, 40, y);
  }

  autoTable(doc, {
    startY: y + 4,
    margin: { left: 40, right: 40 },
    head: [['No', 'Item', 'HSN/SAC', 'Qty', 'Rate', 'Amount']],
    body: lines.map((line, index) => [index + 1, clean([line.title, ...line.details].join('\n')).trim(), clean(line.hsn), Number(line.quantity.toFixed(3)), num(line.rate), num(line.gross)]),
    styles: { fontSize: 9.5, cellPadding: 5, textColor: 20, overflow: 'linebreak' },
    headStyles: { fillColor: [241, 245, 249], textColor: 20 },
    columnStyles: { 0: { cellWidth: 28 }, 2: { cellWidth: 60 }, 3: { halign: 'right', cellWidth: 42 }, 4: { halign: 'right', cellWidth: 75 }, 5: { halign: 'right', cellWidth: 80 } },
    didParseCell: cell => { if (cell.section === 'head' && cell.column.index >= 3) cell.cell.styles.halign = 'right'; },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  if (y > 610) { doc.addPage(); y = 50; }

  const row = (label: string, amount: number, bold = false) => {
    text(label, right - 210, y, { bold, size: bold ? 12 : 10 });
    text(num(amount), right, y, { bold, size: bold ? 12 : 10, align: 'right' });
    y += bold ? 20 : 15;
  };
  row('Item total', t.gross);
  if (t.discount) row('Discount', -t.discount);
  if (!simple && kind.taxable) {
    row('Taxable value', t.taxable);
    const half = Number((sale.taxRate / 2).toFixed(3));
    if (sale.isInterstate) row(`IGST @ ${sale.taxRate}%`, t.igst);
    else { row(`CGST @ ${half}%`, t.cgst); row(`SGST @ ${half}%`, t.sgst); }
  }
  if (Number(sale.deliveryCharge) > 0) row('Delivery charge', Number(sale.deliveryCharge));
  if (Number(sale.convenienceFee) > 0) row('Convenience fee', Number(sale.convenienceFee));
  row('Total (Rs.)', total, true);
  if (balance > 0.01) { row(`Received (${sale.method})`, sale.paid); row('Balance due', balance, true); } else text(`Paid by ${sale.method}`, right, y, { align: 'right' });

  y = text(numberToIndianWords(total), 40, y + 16);
  if (sale.gstNote) y = text(`GST: ${sale.gstNote}`, 40, y);
  else if (simple) y = text('(Inclusive of GST)', 40, y);
  if (!simple && !kind.taxable) y = text(kind.declaration, 40, y, { size: 9 });
  if (shop.upiId) y = text(`UPI: ${shop.upiId}`, 40, y);
  text(shop.footerNote || 'Thank you for your business!', 40, y + 6);

  return { filename: `${sale.number.replace(/[^A-Za-z0-9_-]+/g, '-')}.pdf`, base64: doc.output('datauristring').split('base64,')[1] };
}
