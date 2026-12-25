import type { OrderBookEntry, OrderBookTab } from './order-book';
import { displayName } from './display-name';
import { localDate } from './software-business';

export interface OrderPdfExportOptions {
  scope: OrderBookTab;
  shopName: string;
  shopGstin?: string;
  shopPhone?: string;
  shopAddress?: string;
  query?: string;
  tenantId: string;
}

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function pdfSafeText(value: unknown): string {
  return String(value ?? '')
    .replace(/₹/g, 'Rs. ')
    .replace(/×/g, 'x')
    .replace(/·/g, '-')
    .replace(/—/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatMoneyAscii(amount: number): string {
  const val = Number(amount || 0);
  return `Rs. ${val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatOrderDate(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return pdfSafeText(dateStr);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isVoidEntry(entry: OrderBookEntry): boolean {
  return entry.source === 'shop' && entry.raw?.status === 'void';
}

function formatItemsBreakdown(entry: OrderBookEntry, currencyPrefix: string): string {
  const parts = (entry.items || []).map(item => {
    const unitPrice = Number((item as any).price ?? (item as any).unitPrice ?? 0);
    return `${displayName(item)} (Qty ${item.quantity}${unitPrice > 0 ? ` @ ${currencyPrefix}${unitPrice}` : ''})`;
  });
  const customCharge = Math.max(0, Math.round(Number(entry.raw?.customisationCharge || 0)));
  if (customCharge > 0) parts.push(`Customisation Charge (${currencyPrefix}${customCharge})`);
  return parts.length ? parts.join('; ') : '-';
}

export function scopeReportTitle(scope: OrderBookTab): string {
  if (scope === 'failed') return 'Failed Website Orders Report (not sales)';
  if (scope === 'website') return 'Website Orders Report';
  if (scope === 'shop') return 'Shop Orders Report';
  return 'All Orders Report';
}

export function buildOrdersCsv(entries: OrderBookEntry[]): string {
  const header = [
    'S.No',
    'Order No.',
    'Source',
    'Date (ISO)',
    'Customer',
    'Phone',
    'Items Breakdown',
    'Subtotal (INR)',
    'Discount (INR)',
    'GST Amount (INR)',
    'Grand Total (INR)',
    'Payment Method',
    'Status',
    'Order Type',
    'Notes',
  ];

  const rows = entries.map(entry => {
    const raw = entry.raw || {};
    const customCharge = Math.max(0, Math.round(Number(raw.customisationCharge || 0)));
    const subtotal = Number(raw.subtotal ?? entry.total ?? 0) + customCharge;
    const discount = Number(raw.discount ?? raw.discountTotal ?? 0);
    const gst = Number(raw.gst ?? raw.taxTotal ?? 0);
    const status = isVoidEntry(entry)
      ? 'CANCELLED / VOID'
      : entry.failed ? 'FAILED (not a sale)'
      : entry.source === 'website'
        ? `${entry.paymentStatus}${raw.orderStatus ? ` / ${raw.orderStatus}` : ''}`
        : entry.paymentStatus;
    const orderType = entry.source === 'website'
      ? (raw.website?.name || 'Website')
      : (raw.orderType || 'Counter POS');
    const note = isVoidEntry(entry) && raw.voidReason
      ? `Voided: ${raw.voidReason}`
      : [raw.note, raw.rawPayload?.notes].filter(Boolean).join(' · ');

    return [
      entry.serialNo,
      entry.orderNumber,
      entry.sourceLabel,
      entry.date,
      entry.customerName,
      entry.customerPhone,
      formatItemsBreakdown(entry, '₹'),
      subtotal,
      discount,
      gst,
      entry.total,
      entry.paymentMethod,
      status,
      orderType,
      note,
    ];
  });

  return [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}

export async function exportOrdersPdfReport(
  entries: OrderBookEntry[],
  options: OrderPdfExportOptions,
): Promise<string> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 36;
  const title = scopeReportTitle(options.scope);
  const dateStamp = localDate(new Date());
  const safeTenant = (options.tenantId || 'workspace').replace(/[^a-zA-Z0-9_-]/g, '-');
  const filename = `olaibooks-${options.scope}-orders-${safeTenant}-${dateStamp}.pdf`;

  const shopRevenueTotal = entries.reduce((sum, entry) => {
    if (isVoidEntry(entry) || entry.failed) return sum;
    return sum + (Number(entry.total) || 0);
  }, 0);
  const shopCount = entries.filter(e => e.source === 'shop').length;
  const websiteCount = entries.filter(e => e.source === 'website').length;

  // Top accent bar
  doc.setFillColor(0, 102, 255);
  doc.rect(0, 0, pageWidth, 8, 'F');

  // Business & Report Header
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(pdfSafeText(options.shopName || 'OlaiBooks Store'), marginX, 38);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const metaParts = [
    options.shopGstin ? `GSTIN: ${pdfSafeText(options.shopGstin)}` : '',
    options.shopPhone ? `Tel: ${pdfSafeText(options.shopPhone)}` : '',
    options.shopAddress ? pdfSafeText(options.shopAddress) : '',
  ].filter(Boolean);
  if (metaParts.length) {
    doc.text(metaParts.join('  |  '), marginX, 54, { maxWidth: pageWidth * 0.56 });
  }

  // Right-aligned Report Title & Timestamp
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(0, 102, 255);
  doc.text(title, pageWidth - marginX, 38, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated: ${pdfSafeText(new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }))}`,
    pageWidth - marginX,
    54,
    { align: 'right' },
  );

  // Summary strip
  const summaryY = 72;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, summaryY, pageWidth - marginX * 2, 34, 6, 6, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  const summaryParts = [
    `Total Orders: ${entries.length}`,
    `Total Value: ${formatMoneyAscii(shopRevenueTotal)}`,
    options.scope === 'all' ? `Shop: ${shopCount}  |  Website: ${websiteCount}` : '',
    options.query?.trim() ? `Filter: "${pdfSafeText(options.query.trim())}"` : '',
  ].filter(Boolean);
  doc.text(summaryParts.join('    |    '), marginX + 14, summaryY + 21);

  // Orders Table
  const tableBody = entries.map((entry, idx) => {
    const raw = entry.raw || {};
    const statusText = isVoidEntry(entry)
      ? 'VOID'
      : entry.failed ? 'FAILED'
      : entry.source === 'website' && raw.orderStatus
        ? `${entry.paymentStatus} / ${raw.orderStatus}`
        : entry.paymentStatus;
    const customerLabel = entry.customerPhone
      ? `${entry.customerName}\n${entry.customerPhone}`
      : entry.customerName;

    return [
      String(idx + 1),
      pdfSafeText(entry.orderNumber),
      pdfSafeText(entry.sourceLabel),
      pdfSafeText(formatOrderDate(entry.date)),
      pdfSafeText(customerLabel),
      pdfSafeText(formatItemsBreakdown(entry, 'Rs. ')),
      pdfSafeText(entry.paymentMethod),
      pdfSafeText(statusText),
      entry.failed ? `${formatMoneyAscii(entry.total)} (Failed)` : isVoidEntry(entry) ? `${formatMoneyAscii(entry.total)} (Void)` : formatMoneyAscii(entry.total),
    ];
  });

  autoTable(doc, {
    startY: summaryY + 46,
    margin: { left: marginX, right: marginX, bottom: 38 },
    head: [[
      '#',
      'Order No.',
      'Source',
      'Date',
      'Customer',
      'Items',
      'Payment',
      'Status',
      'Total (INR)',
    ]],
    body: tableBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
      valign: 'top',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 26, halign: 'center' },
      1: { cellWidth: 82, fontStyle: 'bold' },
      2: { cellWidth: 68 },
      3: { cellWidth: 82 },
      4: { cellWidth: 96 },
      5: { cellWidth: 'auto' },
      6: { cellWidth: 56 },
      7: { cellWidth: 74 },
      8: { cellWidth: 84, halign: 'right', fontStyle: 'bold' },
    },
    didDrawPage: () => {
      const pageCount = doc.getNumberOfPages();
      const currentPage = doc.getCurrentPageInfo().pageNumber;
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Generated by OlaiBooks POS', marginX, pageHeight - 16);
      doc.text(`Page ${currentPage} of ${pageCount}`, pageWidth - marginX, pageHeight - 16, { align: 'right' });
    },
  });

  doc.save(filename);
  return filename;
}
