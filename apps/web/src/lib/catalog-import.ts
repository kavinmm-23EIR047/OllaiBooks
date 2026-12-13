import readXlsxFile from 'read-excel-file/browser';
import { parseChoiceGroup, type ChoiceGroup } from '@/app/offline-pos/restaurant-tools';
import { capitalizeFirst } from './text-case';

export interface ParsedCatalogRow {
  tempId: string;
  selected: boolean;
  name: string;
  category: string;
  price: number;
  stock: number;
  unit: string;
  purchaseDate?: string;
  purchasePrice: number;
  weight?: string;
  extra?: string;
  hsn?: string;
  /** Choose-one options that set the price, e.g. 500g:690, 1kg:1380. */
  variants?: Array<{ name: string; price: number }>;
  /** What the options are: Weight, Flavour, Colour… */
  variantLabel?: string;
  /** Extras added on top, e.g. Candles:30. */
  addons?: Array<{ name: string; price: number }>;
  /** https link to the product photo. */
  imageUrl?: string;
  /** Extra pick-one groups, e.g. Flavour priced by weight and Colour. */
  choices?: ChoiceGroup[];
}

export interface CatalogImportParseResult {
  rows: ParsedCatalogRow[];
  sourceType: 'csv' | 'excel' | 'pdf';
  fileName: string;
  pageCount?: number;
  warnings: string[];
}

export function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function parseNumberValue(raw: string | undefined, fallback: number): number {
  if (!raw || !raw.trim()) return fallback;
  const cleaned = raw
    .replace(/(?:inr|rs\.?|₹)/gi, '')
    .replace(/,/g, '')
    .trim();
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return fallback;
  const parsed = Number(match[0]);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function extractStockAndUnit(rawStock: string | undefined, rawUnit: string | undefined): { stock: number; unit: string } {
  const unitFromCol = rawUnit?.trim();
  if (!rawStock || !rawStock.trim()) {
    return { stock: 50, unit: unitFromCol || 'pcs' };
  }
  const stock = parseNumberValue(rawStock, 50);
  if (unitFromCol) {
    return { stock, unit: unitFromCol };
  }
  const unitMatch = rawStock.replace(/,/g, '').match(/-?\d+(?:\.\d+)?\s*([a-zA-Z]+)$/);
  return { stock, unit: unitMatch?.[1] || 'pcs' };
}

function firstNonEmpty(row: Record<string, string>, keys: string[]): string {
  for (const key of keys) {
    const val = row[key];
    if (val && val.trim()) return val.trim();
  }
  return '';
}

const NAME_KEYS = ['name', 'product', 'productname', 'item', 'itemname', 'description', 'particulars', 'title', 'material', 'goods'];
const CATEGORY_KEYS = ['category', 'cat', 'group', 'department', 'type'];
const PRICE_KEYS = ['price', 'sellingprice', 'sellingpriceinr', 'rate', 'unitprice', 'mrp', 'saleprice', 'sellingrate', 'amount'];
const STOCK_KEYS = ['stock', 'instock', 'qty', 'quantity', 'openingstock', 'count', 'balance', 'closingstock', 'availableqty'];
const UNIT_KEYS = ['unit', 'stockunit', 'sellingunit', 'uom'];
const HSN_KEYS = ['hsn', 'hsncode', 'hsnsac', 'hsnsaccode', 'sac', 'hsnsacno'];
const PURCHASE_DATE_KEYS = ['purchasedate', 'dateofpurchase', 'billdate', 'date'];
const PURCHASE_PRICE_KEYS = ['purchaseprice', 'purchasecost', 'purchasecostinr', 'costprice', 'cost', 'buyingprice'];
const WEIGHT_KEYS = ['weight', 'packsize', 'weightpacksize', 'size'];
const EXTRA_KEYS = ['extra', 'extradetails', 'notes', 'remarks', 'sku', 'barcode'];
const OPTION_KEYS = ['options', 'variants', 'optionprices', 'variantprices', 'weightprices', 'sizes'];
const OPTION_TYPE_KEYS = ['optiontype', 'variantlabel', 'variantname', 'variantbasedon', 'variantby'];
const ADDON_KEYS = ['addons', 'addon', 'extras'];
const CHOICE_KEYS = ['choice1', 'choice2', 'choice3', 'choice4', 'choices'];
const IMAGE_KEYS = ['image', 'imageurl', 'photo', 'photourl', 'picture', 'imagelink'];

/** "500g:690; 1kg:1380" or "500g=690, 1kg=1380" → [{ name, price }]. Bad parts are skipped. */
export function parseOptionList(raw: string | undefined): Array<{ name: string; price: number }> {
  if (!raw || !raw.trim()) return [];
  return raw
    .split(/[;|\n,]/)
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const match = part.match(/^(.*?)\s*[:=]\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*$/i);
      return match ? { name: match[1].trim(), price: Number(match[2]) } : { name: '', price: NaN };
    })
    .filter(option => option.name && Number.isFinite(option.price) && option.price >= 0)
    .slice(0, 30);
}

const NOISE_NAME_PATTERN = /^(?:total|grand\s*total|sub\s*total|subtotal|taxable\s*value|cgst|sgst|igst|gst|tax|discount|round\s*off|net\s*amount|amount\s*in\s*words|page\s*\d+|authorized\s*signatory|terms\s*(?:&|and)\s*conditions)$/i;

// Names are saved with a capital first letter ("black forest" → "Black forest").
// Choice prices are keyed by the main option's name, so those keys change the same way.
const capOptions = (options: Array<{ name: string; price: number }>) => options.map(o => ({ ...o, name: capitalizeFirst(o.name) }));
const capChoiceGroup = (group: ChoiceGroup): ChoiceGroup => ({
  name: capitalizeFirst(group.name),
  options: group.options.map(o => ({
    ...o,
    name: capitalizeFirst(o.name),
    ...(o.prices ? { prices: Object.fromEntries(Object.entries(o.prices).map(([main, price]) => [capitalizeFirst(main), price])) } : {}),
  })),
});

export function mapRecordToCatalogRow(row: Record<string, string>, index: number): ParsedCatalogRow | null {
  const name = firstNonEmpty(row, NAME_KEYS);
  if (!name || NOISE_NAME_PATTERN.test(name)) return null;

  const rawPrice = firstNonEmpty(row, PRICE_KEYS);
  const rawStock = firstNonEmpty(row, STOCK_KEYS);
  const rawUnit = firstNonEmpty(row, UNIT_KEYS);
  const category = firstNonEmpty(row, CATEGORY_KEYS) || 'General';
  const hsn = firstNonEmpty(row, HSN_KEYS) || undefined;
  const purchaseDate = firstNonEmpty(row, PURCHASE_DATE_KEYS) || undefined;
  const rawPurchasePrice = firstNonEmpty(row, PURCHASE_PRICE_KEYS);
  const weight = firstNonEmpty(row, WEIGHT_KEYS) || undefined;
  const extra = firstNonEmpty(row, EXTRA_KEYS) || undefined;
  const variants = parseOptionList(firstNonEmpty(row, OPTION_KEYS));
  const variantLabel = firstNonEmpty(row, OPTION_TYPE_KEYS) || undefined;
  const addons = parseOptionList(firstNonEmpty(row, ADDON_KEYS));
  const rawImage = firstNonEmpty(row, IMAGE_KEYS);
  const imageUrl = /^https:\/\/\S+$/i.test(rawImage) ? rawImage : undefined;
  // "Choice 1", "Choice 2"… columns: "Flavour: Black Forest [1kg:1120, 2kg:2240] | Choco Truffle [1kg:1340]".
  const choices = CHOICE_KEYS
    .map(key => parseChoiceGroup(row[key]))
    .filter((group): group is ChoiceGroup => Boolean(group))
    .filter((group, i, all) => all.findIndex(g => g.name.toLowerCase() === group.name.toLowerCase()) === i)
    .slice(0, 4);

  const price = variants.length && !parseNumberValue(rawPrice, 0) ? variants[0].price : parseNumberValue(rawPrice, 0);
  const { stock, unit } = extractStockAndUnit(rawStock, rawUnit);
  const purchasePrice = parseNumberValue(rawPurchasePrice, 0);

  return {
    tempId: `import-${index}-${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
    selected: true,
    name: capitalizeFirst(name),
    category: capitalizeFirst(category),
    price,
    stock,
    unit,
    purchaseDate,
    purchasePrice,
    weight,
    extra,
    hsn,
    ...(variants.length ? { variants: capOptions(variants), ...(variantLabel ? { variantLabel: capitalizeFirst(variantLabel) } : {}) } : {}),
    ...(addons.length ? { addons: capOptions(addons) } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(choices.length ? { choices: choices.map(capChoiceGroup) } : {}),
  };
}

export function parseCsvRecords(text: string): Record<string, string>[] {
  const cleanText = text.replace(/^\uFEFF/, '');
  const firstBreak = cleanText.search(/\r?\n/);
  const firstLine = firstBreak >= 0 ? cleanText.slice(0, firstBreak) : cleanText;
  const delimiter = !firstLine.includes(',') && firstLine.includes('\t') ? '\t' : ',';

  const lines: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    if (char === '"') {
      // Keep the quotes: parseRow below needs them so commas inside a quoted cell stay in that cell.
      if (inQuotes && cleanText[i + 1] === '"') {
        current += '""';
        i++;
      } else {
        current += '"';
        inQuotes = !inQuotes;
      }
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && cleanText[i + 1] === '\n') i++;
      lines.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim()) lines.push(current);
  if (lines.length < 2) return [];

  const parseRow = (line: string): string[] => {
    const cells: string[] = [];
    let cell = '';
    let inQ = false;
    for (let j = 0; j < line.length; j++) {
      const c = line[j];
      if (c === '"') {
        if (inQ && line[j + 1] === '"') {
          cell += '"';
          j++;
        } else {
          inQ = !inQ;
        }
      } else if (c === delimiter && !inQ) {
        cells.push(cell.trim());
        cell = '';
      } else {
        cell += c;
      }
    }
    cells.push(cell.trim());
    return cells;
  };

  const headers = parseRow(lines[0]).map(normalizeHeader);
  const results: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = parseRow(lines[i]);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = values[idx] || '';
    });
    results.push(obj);
  }
  return results;
}

export function formatCellValue(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  if (cell instanceof Date) {
    return Number.isNaN(cell.getTime()) ? '' : cell.toISOString().slice(0, 10);
  }
  return String(cell).trim();
}

function findExcelHeaderIndex(sheetRows: string[][]): number {
  for (let i = 0; i < Math.min(sheetRows.length, 10); i++) {
    const nonEmpty = sheetRows[i].filter(Boolean);
    if (nonEmpty.length < 2) continue;
    const normalized = nonEmpty.map(normalizeHeader);
    const hasName = normalized.some(h => NAME_KEYS.includes(h));
    const hasMetric = normalized.some(h => [...PRICE_KEYS, ...STOCK_KEYS, ...CATEGORY_KEYS, ...HSN_KEYS].includes(h));
    if (hasName || hasMetric) return i;
  }
  return sheetRows.findIndex(r => r.filter(Boolean).length >= 2);
}

async function parseExcelCatalogFile(file: File): Promise<CatalogImportParseResult> {
  const sheets = await readXlsxFile(file);
  const rows: ParsedCatalogRow[] = [];

  for (const sheet of sheets) {
    const sheetRows = sheet.data.map(row => row.map(formatCellValue));
    const headerIdx = findExcelHeaderIndex(sheetRows);
    if (headerIdx < 0 || headerIdx >= sheetRows.length - 1) continue;

    const headers = sheetRows[headerIdx].map(normalizeHeader);
    for (let i = headerIdx + 1; i < sheetRows.length; i++) {
      const cells = sheetRows[i];
      if (!cells.some(Boolean)) continue;
      const record: Record<string, string> = {};
      headers.forEach((h, idx) => {
        if (h) record[h] = cells[idx] || '';
      });
      const mapped = mapRecordToCatalogRow(record, rows.length + i);
      if (mapped) rows.push(mapped);
    }
    if (rows.length > 0) break;
  }

  if (!rows.length) {
    throw new Error('Could not find product columns (Name, Price, Stock, Category) in the Excel sheet.');
  }
  return { rows, sourceType: 'excel', fileName: file.name, warnings: [] };
}

interface PdfCell {
  text: string;
  left: number;
  right: number;
  center: number;
}

const KNOWN_PDF_HEADER_KEYS = new Set([
  ...NAME_KEYS,
  ...CATEGORY_KEYS,
  ...PRICE_KEYS,
  ...STOCK_KEYS,
  ...UNIT_KEYS,
  ...HSN_KEYS,
  ...PURCHASE_DATE_KEYS,
  ...PURCHASE_PRICE_KEYS,
  ...WEIGHT_KEYS,
  ...EXTRA_KEYS,
  ...OPTION_KEYS,
  ...OPTION_TYPE_KEYS,
  'sno', 'srno', 'slno', 'no',
]);

function isPdfHeaderRow(cells: PdfCell[]): Array<{ key: string; center: number; left: number; right: number }> | null {
  if (cells.length < 2) return null;
  const mapped = cells.map(c => ({
    key: normalizeHeader(c.text),
    center: c.center,
    left: c.left,
    right: c.right,
  }));
  const recognized = mapped.filter(m => KNOWN_PDF_HEADER_KEYS.has(m.key));
  const hasName = recognized.some(m => NAME_KEYS.includes(m.key));
  const hasValueCol = recognized.some(m => [...PRICE_KEYS, ...STOCK_KEYS, ...CATEGORY_KEYS, ...HSN_KEYS].includes(m.key));
  if (hasName && hasValueCol && recognized.length >= 2) {
    return recognized;
  }
  return null;
}

function assignCellsToHeaderColumns(
  cells: PdfCell[],
  columns: Array<{ key: string; center: number; left: number; right: number }>,
): Record<string, string> {
  const record: Record<string, string> = {};
  for (const cell of cells) {
    let bestCol = columns[0];
    let bestDist = Infinity;
    for (const col of columns) {
      const overlaps = cell.left <= col.right + 12 && cell.right >= col.left - 12;
      const dist = overlaps ? Math.abs(cell.center - col.center) * 0.5 : Math.abs(cell.center - col.center);
      if (dist < bestDist) {
        bestDist = dist;
        bestCol = col;
      }
    }
    if (bestCol && bestCol.key) {
      record[bestCol.key] = record[bestCol.key] ? `${record[bestCol.key]} ${cell.text}` : cell.text;
    }
  }
  return record;
}

function isNumericLike(value: string): boolean {
  const cleaned = value.replace(/(?:inr|rs\.?|₹|,|\s)/gi, '');
  return /^-?\d+(?:\.\d+)?$/.test(cleaned);
}

function parseHeaderlessPdfRow(cells: PdfCell[], index: number): ParsedCatalogRow | null {
  if (cells.length < 2) return null;
  const texts = cells.map(c => c.text.trim()).filter(Boolean);
  if (texts.length < 2) return null;
  if (/^page\s+\d+/i.test(texts[0])) return null;

  // Drop leading serial numbers like "1", "2", "1."
  let startIdx = 0;
  if (/^\d{1,4}\.?$/.test(texts[0]) && texts.length >= 3 && !isNumericLike(texts[1])) {
    startIdx = 1;
  }
  const sliced = texts.slice(startIdx);
  if (sliced.length < 2) return null;

  const name = sliced[0];
  if (!/[a-zA-Z]/.test(name) || NOISE_NAME_PATTERN.test(name)) return null;

  const rest = sliced.slice(1);
  const numericTokens = rest.filter(isNumericLike).map(v => parseNumberValue(v, 0));
  if (!numericTokens.length) return null;

  const nonNumericTokens = rest.filter(v => !isNumericLike(v));
  const category = nonNumericTokens[0] || 'General';
  const price = numericTokens[0] ?? 0;
  const stock = numericTokens.length >= 2 ? numericTokens[1] : 50;

  return {
    tempId: `pdf-${index}-${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
    selected: true,
    name,
    category,
    price,
    stock,
    unit: 'pcs',
    purchasePrice: 0,
  };
}

async function parsePdfCatalogFile(file: File): Promise<CatalogImportParseResult> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const buffer = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data: buffer }).promise;
  const allRows: PdfCell[][] = [];
  let totalTextItems = 0;

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    interface TextRun {
      str: string;
      x: number;
      y: number;
      w: number;
      h: number;
    }
    const runs: TextRun[] = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      totalTextItems++;
      const transform = item.transform as number[];
      const x = transform[4] || 0;
      const y = transform[5] || 0;
      const h = Math.max(6, Math.abs(transform[0] || transform[3] || 10));
      const w = Math.max(item.width || item.str.length * h * 0.45, 2);
      runs.push({ str: item.str.trim(), x, y, w, h });
    }

    runs.sort((a, b) => (Math.abs(b.y - a.y) > 3.5 ? b.y - a.y : a.x - b.x));

    const lineGroups: TextRun[][] = [];
    for (const run of runs) {
      const currentLine = lineGroups[lineGroups.length - 1];
      if (!currentLine || Math.abs(currentLine[0].y - run.y) > 3.5) {
        lineGroups.push([run]);
      } else {
        currentLine.push(run);
      }
    }

    for (const group of lineGroups) {
      group.sort((a, b) => a.x - b.x);
      const cells: PdfCell[] = [];
      for (const run of group) {
        const prev = cells[cells.length - 1];
        const gap = prev ? run.x - prev.right : Infinity;
        if (prev && gap <= Math.max(4, run.h * 0.55)) {
          prev.text = gap > 1.2 ? `${prev.text} ${run.str}` : `${prev.text}${run.str}`;
          prev.right = Math.max(prev.right, run.x + run.w);
          prev.center = (prev.left + prev.right) / 2;
        } else {
          cells.push({
            text: run.str,
            left: run.x,
            right: run.x + run.w,
            center: run.x + run.w / 2,
          });
        }
      }
      if (cells.length) allRows.push(cells);
    }
  }

  if (totalTextItems === 0) {
    throw new Error('This PDF contains no selectable text (it looks like a scanned image). Export a text-based PDF, CSV, or Excel sheet.');
  }

  const parsedRows: ParsedCatalogRow[] = [];
  const warnings: string[] = [];
  let activeColumns: Array<{ key: string; center: number; left: number; right: number }> | null = null;

  for (let i = 0; i < allRows.length; i++) {
    const cells = allRows[i];
    const detectedHeader = isPdfHeaderRow(cells);
    if (detectedHeader) {
      activeColumns = detectedHeader;
      continue;
    }

    if (activeColumns) {
      const record = assignCellsToHeaderColumns(cells, activeColumns);
      const mapped = mapRecordToCatalogRow(record, i);
      if (mapped) parsedRows.push(mapped);
    }
  }

  if (!parsedRows.length) {
    warnings.push('No standard header row detected — parsed product lines automatically. Please review columns below before importing.');
    for (let i = 0; i < allRows.length; i++) {
      const fallback = parseHeaderlessPdfRow(allRows[i], i);
      if (fallback) parsedRows.push(fallback);
    }
  }

  if (!parsedRows.length) {
    throw new Error('Could not detect product rows in this PDF. Ensure it includes product names with prices or stock quantities.');
  }

  return {
    rows: parsedRows,
    sourceType: 'pdf',
    fileName: file.name,
    pageCount: pdf.numPages,
    warnings,
  };
}

export async function parseCatalogImportFile(file: File): Promise<CatalogImportParseResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    return parsePdfCatalogFile(file);
  }
  if (
    lower.endsWith('.xlsx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return parseExcelCatalogFile(file);
  }

  const text = await file.text();
  const records = parseCsvRecords(text);
  if (!records.length) {
    throw new Error('No valid product rows found in the spreadsheet.');
  }
  const rows = records
    .map((record, idx) => mapRecordToCatalogRow(record, idx))
    .filter((row): row is ParsedCatalogRow => row !== null);

  if (!rows.length) {
    throw new Error('Could not find product columns (Name, Price, Category). Use the sample template.');
  }

  return { rows, sourceType: 'csv', fileName: file.name, warnings: [] };
}
