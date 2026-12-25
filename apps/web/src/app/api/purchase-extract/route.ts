import { NextRequest, NextResponse } from 'next/server';
import { BILL_AI_PROVIDER, billAiSettings, readWithBillAi, wakeBillAiServer } from '@/lib/bill-ai';
import { localDate } from '@/lib/software-business';

export const dynamic = 'force-dynamic';

interface ExtractedItem {
  name: string | null;
  qty: number | null;
  unit: string | null;
  rate: number | null;
  amount: number | null;
}

interface ExtractedBillPayload {
  shop_name: string | null;
  bill_no: string | null;
  date: string | null;
  items: ExtractedItem[];
  item_count: number | null;
  total_qty: number | null;
  round_off: number | null;
  bill_total: number | null;
  /** Tax printed below the rows and added to them. Null when rows already include it. */
  tax_added: number | null;
  payment_mode: 'Cash' | 'Card' | 'UPI' | 'Bank' | 'Credit' | null;
}

interface BillValidationIssue {
  scope: 'row' | 'summary';
  rowIndex?: number;
  message: string;
}

const MATH_TOLERANCE = 0.05;

function cleanEnv(value?: string): string {
  return (value || '').trim().replace(/^['"]|['"]$/g, '');
}

function getNvidiaSettings() {
  const apiKey = cleanEnv(process.env.NVIDIA_NIM_API_KEY) || cleanEnv(process.env.NVIDIA_API_KEY);
  const baseUrl = (cleanEnv(process.env.NVIDIA_NIM_BASE_URL) || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
  const visionEnv = cleanEnv(process.env.NVIDIA_VISION_MODEL);
  // Configurable primary model via NVIDIA_VISION_MODEL; defaults to the two
  // verified multimodal NIM model IDs accessible on this account.
  const visionModels = Array.from(
    new Set(
      [
        visionEnv,
        'nvidia/nemotron-3.5-super-vl-120b-a12b',
        'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
      ].filter(Boolean),
    ),
  );
  return {
    apiKey,
    baseUrl,
    visionModels,
    configured: Boolean(apiKey && apiKey.length > 5 && apiKey !== 'replace-with-your-own-key'),
  };
}

/** Parses a number strictly, returning null for unreadable/empty values. Never guesses. */
function parseNullableNumber(val: unknown, decimals = 2, allowNegative = false): number | null {
  if (val === null || val === undefined || val === '') return null;
  const scale = 10 ** decimals;
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return null;
    if (!allowNegative && val < 0) return null;
    return Math.round(val * scale) / scale;
  }
  if (typeof val === 'string') {
    const cleaned = val.replace(/(?:inr|rs\.?|₹|,)/gi, '').trim();
    if (!cleaned || /^(?:null|n\/a|na|-|\?+)$/i.test(cleaned)) return null;
    const match = cleaned.match(/^-?\d+(?:\.\d+)?$/);
    if (!match) return null;
    const parsed = Number(match[0]);
    if (!Number.isFinite(parsed)) return null;
    if (!allowNegative && parsed < 0) return null;
    return Math.round(parsed * scale) / scale;
  }
  return null;
}

function parseNullableString(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || /^(?:null|none|n\/a|na)$/i.test(trimmed)) return null;
  return trimmed;
}

function normalizeDateString(raw: unknown): string | null {
  const trimmed = parseNullableString(raw);
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/\s*\(?\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?\)?$/i, '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  const dmy = cleaned.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }
  const parsed = new Date(cleaned);
  return Number.isNaN(parsed.getTime()) ? null : localDate(parsed);
}

function normalizePaymentMode(val: unknown): ExtractedBillPayload['payment_mode'] {
  const s = parseNullableString(val);
  if (!s) return null;
  const lower = s.toLowerCase();
  if (/\bcash\b/.test(lower)) return 'Cash';
  if (/\b(?:card|visa|master|rupay|debit|credit\s*card)\b/.test(lower)) return 'Card';
  if (/\b(?:upi|gpay|phonepe|paytm|bhim)\b/.test(lower)) return 'UPI';
  if (/\b(?:neft|rtgs|imps|bank)\b/.test(lower)) return 'Bank';
  if (/\bcredit\b/.test(lower)) return 'Credit';
  return null;
}

const NON_ITEM_PATTERN = /^(?:\d+\)\s*)?(?:cgst|sgst|igst|utgst|cess|cgs\s*@|sgs\s*@|igs\s*@|cost\s*@|gst\s*breakup|gst\s*summary|tax\s*invoice|tax\s*summary|sub\s*total|subtotal|grand\s*total|net\s*amount|net\s*payable|total|round\s*off|rounding|card\s*payment|cash\s*payment|cash|upi|payment|amount\s*received|amount\s*paid|change|balance|you\s*saved|savings|vou(?:cher)?\.?\s*no|bill\s*no|bill\s*dt|cashier|gstin|cin|fssai|pan)\b/i;
const TAX_HEADING_INLINE = /(?:\bcgst\b|\bsgst\b|\bigst\b|\butgst\b|\bcgs\s*@|\bsgs\s*@|\bigs\s*@|\bcost\s*@|\bgst\s*breakup\b)|^\d+\)\s*[a-z]{2,5}\s*[@¢§&]\s*\d/i;
const CIN_OR_TAX_ID_PATTERN = /^(?:cin|gstin|fssai|pan)\b|^[LU]\d{4,}[A-Z]{2,3}\d+/i;

function isNonItemRow(name: string): boolean {
  return NON_ITEM_PATTERN.test(name) || TAX_HEADING_INLINE.test(name);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function parseJsonResponse(content: string): ExtractedBillPayload | null {
  const stripped = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(stripped.slice(start, end + 1)) as Record<string, unknown>;
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const items: ExtractedItem[] = [];

    for (const entry of rawItems) {
      if (!entry || typeof entry !== 'object') continue;
      const row = entry as Record<string, unknown>;
      const name = parseNullableString(row.name ?? row.product ?? row.item);
      if (name && isNonItemRow(name)) continue;

      const qty = parseNullableNumber(row.qty ?? row.quantity, 3, false);
      const unit = parseNullableString(row.unit);
      const rate = parseNullableNumber(row.rate ?? row.price ?? row.unitPrice, 2, false);
      const amount = parseNullableNumber(row.amount ?? row.total ?? row.lineTotal, 2, false);

      // Skip completely empty rows
      if (!name && qty === null && rate === null && amount === null) continue;
      items.push({ name, qty, unit, rate, amount });
    }

    const rawShop = parseNullableString(parsed.shop_name ?? parsed.shopName ?? parsed.supplierName ?? parsed.vendor);
    const shop_name = rawShop && !CIN_OR_TAX_ID_PATTERN.test(rawShop) ? rawShop : null;
    const bill_no = parseNullableString(parsed.bill_no ?? parsed.billNumber ?? parsed.invoiceNumber);
    const date = normalizeDateString(parsed.date ?? parsed.purchaseDate);
    const item_count = parseNullableNumber(parsed.item_count ?? parsed.printedItemCount, 0, false);
    const total_qty = parseNullableNumber(parsed.total_qty ?? parsed.printedQty, 3, false);
    const round_off = parseNullableNumber(parsed.round_off ?? parsed.roundOff, 2, true);
    const bill_total = parseNullableNumber(parsed.bill_total ?? parsed.totalAmount ?? parsed.grandTotal ?? parsed.total, 2, false);
    const tax = parseNullableNumber(parsed.tax_total, 2, false);
    const rowsTotal = items.reduce((sum, it) => sum + (it.amount ?? 0), 0) + (round_off ?? 0);
    const tax_added = tax && bill_total !== null && Math.abs(rowsTotal + tax - bill_total) <= MATH_TOLERANCE ? tax : null;
    const payment_mode = normalizePaymentMode(parsed.payment_mode ?? parsed.paymentMode ?? parsed.paymentMethod);

    if (!shop_name && bill_total === null && items.length === 0) return null;
    return {
      shop_name,
      bill_no,
      date,
      items,
      item_count,
      total_qty,
      round_off,
      bill_total,
      tax_added,
      payment_mode,
    };
  } catch {
    return null;
  }
}

function validateExtractedBill(data: ExtractedBillPayload): BillValidationIssue[] {
  const issues: BillValidationIssue[] = [];

  data.items.forEach((it, idx) => {
    const label = `Row ${idx + 1}${it.name ? ` (${it.name})` : ''}`;
    if (!it.name) issues.push({ scope: 'row', rowIndex: idx, message: `${label}: product name is unreadable.` });
    if (it.qty === null || it.qty <= 0) issues.push({ scope: 'row', rowIndex: idx, message: `${label}: quantity is missing or unreadable.` });
    if (it.rate === null || it.rate < 0) issues.push({ scope: 'row', rowIndex: idx, message: `${label}: rate is missing or unreadable.` });
    if (it.amount === null || it.amount < 0) issues.push({ scope: 'row', rowIndex: idx, message: `${label}: amount is missing or unreadable.` });
    if (it.qty !== null && it.rate !== null && it.amount !== null) {
      const expected = round2(it.qty * it.rate);
      if (Math.abs(expected - it.amount) > MATH_TOLERANCE) {
        issues.push({
          scope: 'row',
          rowIndex: idx,
          message: `${label}: ${it.qty} × ${it.rate.toFixed(2)} = ${expected.toFixed(2)}, but bill shows ${it.amount.toFixed(2)}.`,
        });
      }
    }
  });

  if (data.item_count !== null && data.items.length !== data.item_count) {
    issues.push({
      scope: 'summary',
      message: `Item count mismatch: bill prints ${data.item_count} items, but ${data.items.length} rows were extracted.`,
    });
  }

  const allQtyReadable = data.items.length > 0 && data.items.every((it) => it.qty !== null);
  const sumQty = round3(data.items.reduce((s, it) => s + (it.qty ?? 0), 0));
  if (data.total_qty !== null) {
    if (!allQtyReadable) {
      issues.push({
        scope: 'summary',
        message: `Total quantity cannot be fully verified because some rows have unreadable quantity (bill prints ${data.total_qty}).`,
      });
    } else if (Math.abs(sumQty - data.total_qty) > MATH_TOLERANCE) {
      issues.push({
        scope: 'summary',
        message: `Quantity mismatch: rows sum to ${sumQty}, but bill prints ${data.total_qty}.`,
      });
    }
  }

  const allAmountsReadable = data.items.length > 0 && data.items.every((it) => it.amount !== null);
  const sumAmounts = round2(data.items.reduce((s, it) => s + (it.amount ?? 0), 0));
  const roundOff = data.round_off ?? 0;
  const computedTotal = round2(sumAmounts + (data.tax_added ?? 0) + roundOff);
  if (data.bill_total === null) {
    issues.push({ scope: 'summary', message: 'Printed bill total could not be read.' });
  } else if (!allAmountsReadable) {
    issues.push({
      scope: 'summary',
      message: `Bill total cannot be fully verified because some rows have unreadable amounts (printed total ${data.bill_total.toFixed(2)}).`,
    });
  } else if (Math.abs(computedTotal - data.bill_total) > MATH_TOLERANCE) {
    const diff = round2(data.bill_total - computedTotal);
    issues.push({
      scope: 'summary',
      message: `Total mismatch: items (${sumAmounts.toFixed(2)}) + round-off (${roundOff.toFixed(2)}) = ${computedTotal.toFixed(2)}, but printed bill total is ${data.bill_total.toFixed(2)} (diff ${diff.toFixed(2)}).`,
    });
  }

  return issues;
}

const EXTRACTION_PROMPT = [
  'You are a careful receipt-reading engine. Read ONLY the bill image and respond ONLY with a single valid JSON object (no markdown fences, no commentary).',
  'Exact JSON schema:',
  '{',
  '  "shop_name": string | null,',
  '  "bill_no": string | null,',
  '  "date": "YYYY-MM-DD" | null,',
  '  "items": [',
  '    { "name": string | null, "qty": number | null, "unit": string | null, "rate": number | null, "amount": number | null }',
  '  ],',
  '  "item_count": number | null,',
  '  "total_qty": number | null,',
  '  "round_off": number | null,',
  '  "bill_total": number | null,',
  '  "payment_mode": "Cash" | "Card" | "UPI" | "Bank" | "Credit" | null',
  '}',
  'STRICT RULES:',
  '1. Extract ONLY purchased product rows. SKIP store headers, addresses, CIN/GSTIN/FSSAI/PAN, voucher numbers, cashier lines, GST sub-headers (e.g. "1) CGST @ 2.50%, SGST @ 2.50%"), GST breakup/summary tables, subtotals, round-off lines, savings lines, and payment/change lines.',
  '2. Preserve decimal points EXACTLY as printed: "38.00" is 38 (never 3800), "69.00" is 69 (never 6900), "0.25" is 0.25 (never 25). Use plain numbers with no currency symbols.',
  '3. If ANY value is blurry, cut off, missing, or unreadable, output null. NEVER guess, estimate, or compute missing values.',
  '4. Read each row horizontally so qty, rate (N/Rate), and amount (Value) match that exact row. Do NOT put HSN codes inside the name or qty.',
  '5. Pack sizes inside a product name (e.g. "200ml", "1kg", "500g") belong in "name"; for counted packs use unit "pcs" and integer qty. Only loose weighed goods with decimal weights (e.g. 1.054) use "kg" or "g".',
  '6. Dates on Indian receipts are DAY/MONTH/YEAR (e.g. "06/12/2026" → "2026-12-06").',
  '7. Read "item_count", "total_qty", "round_off" (signed if negative, e.g. -0.25), "bill_total" (grand total / payable total), and "payment_mode" strictly from what is PRINTED on the bill — never calculate them yourself.',
  '8. Extract EVERY product row including repeated items (keep separate) and low-price items such as carry bags.',
].join('\n');

interface NimCallResult {
  content: string | null;
  status: number;
  error?: string;
}

async function callNimCompletion(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: unknown[],
  timeoutMs = 45000,
): Promise<NimCallResult> {
  const send = async (body: Record<string, unknown>) => {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    return { res, text };
  };

  const baseBody: Record<string, unknown> = {
    model,
    messages,
    temperature: 0,
    max_tokens: 6000,
    stream: false,
    response_format: { type: 'json_object' },
  };
  if (/nemotron/i.test(model) && !/super-vl/i.test(model)) {
    baseBody.chat_template_kwargs = { enable_thinking: false };
  }

  let { res, text } = await send(baseBody);

  // If the model rejects json_object response_format or chat_template_kwargs, retry without them.
  if (res.status === 400) {
    const fallbackBody: Record<string, unknown> = { ...baseBody };
    let retried = false;
    if (/response_format|json_object/i.test(text) && fallbackBody.response_format) {
      delete fallbackBody.response_format;
      retried = true;
    }
    if (/chat_template_kwargs|enable_thinking/i.test(text) && fallbackBody.chat_template_kwargs) {
      delete fallbackBody.chat_template_kwargs;
      retried = true;
    }
    if (!retried && fallbackBody.response_format) {
      delete fallbackBody.response_format;
      retried = true;
    }
    if (retried) {
      ({ res, text } = await send(fallbackBody));
    }
  }

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string }; detail?: string; message?: string };
      message = parsed.error?.message || parsed.detail || parsed.message || message;
    } catch {
      if (text) message = `${message}: ${text.slice(0, 200)}`;
    }
    return { content: null, status: res.status, error: message };
  }

  try {
    const payload = JSON.parse(text) as { choices?: Array<{ message?: { content?: string | null } }> };
    return { content: payload.choices?.[0]?.message?.content || null, status: res.status };
  } catch {
    return { content: null, status: res.status, error: 'Model returned an unreadable response.' };
  }
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

/** Called when the purchase screen opens. */
export async function GET() {
  await wakeBillAiServer();
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

const TOTAL_BUDGET_MS = 85000; // the browser stops waiting at 95 s

interface BillReading {
  provider: string;
  data: ExtractedBillPayload;
  issues: BillValidationIssue[];
}

interface ReadResult {
  best: BillReading | null;
  errors: string[];
}

/** Our own extraction service. */
async function readWithOwnAi(dataUrl: string, fileName: string, timeoutMs: number): Promise<ReadResult> {
  const { content, error } = await readWithBillAi(dataUrl, fileName, timeoutMs);
  if (!content) return { best: null, errors: [error || `${BILL_AI_PROVIDER} could not read the bill.`] };
  const data = parseJsonResponse(content);
  if (!data) return { best: null, errors: [`${BILL_AI_PROVIDER}: no bill details were found.`] };
  return { best: { provider: BILL_AI_PROVIDER, data, issues: validateExtractedBill(data) }, errors: [] };
}

/** NVIDIA vision models, best (fewest issues) answer first. Images only. */
async function readWithVisionModels(
  nim: ReturnType<typeof getNvidiaSettings>,
  imageDataUrl: string,
  fileName: string,
  remaining: () => number,
): Promise<ReadResult> {
  const errors: string[] = [];
  let best: BillReading | null = null;

  for (const visionModel of nim.visionModels) {
    if (remaining() < 10000) break;
    const userContent = [
      { type: 'text', text: `${EXTRACTION_PROMPT}\nFile name: ${fileName || 'bill.jpg'}` },
      { type: 'image_url', image_url: { url: imageDataUrl } },
    ];
    const first: NimCallResult = await callNimCompletion(
      nim.baseUrl,
      nim.apiKey,
      visionModel,
      [{ role: 'user', content: userContent }],
      Math.min(45000, remaining() - 2000),
    ).catch((err) => ({ content: null, status: 500, error: err instanceof Error ? err.message : 'Request failed' }));

    if (!first.content) {
      errors.push(`${visionModel}: ${first.error || `HTTP ${first.status}`}`);
      continue;
    }

    const parsed = parseJsonResponse(first.content);
    if (!parsed) {
      errors.push(`${visionModel}: response was not valid JSON matching the bill schema.`);
      continue;
    }

    const issues = validateExtractedBill(parsed);
    if (!best || issues.length < best.issues.length) best = { provider: visionModel, data: parsed, issues };
    if (issues.length === 0) break;
  }

  return { best, errors };
}

/** Complete enough to use without waiting for the other reader. */
function isClean(result: ReadResult): boolean {
  const best = result.best;
  return Boolean(best && best.issues.length === 0 && best.data.shop_name && best.data.date);
}

export async function POST(request: NextRequest) {
  const response = await handlePost(request);
  Object.entries(CORS_HEADERS).forEach(([key, value]) => response.headers.set(key, value));
  return response;
}

async function handlePost(request: NextRequest): Promise<NextResponse> {
  const startedAt = Date.now();
  const remaining = () => TOTAL_BUDGET_MS - (Date.now() - startedAt);
  try {
    const body = (await request.json().catch(() => ({}))) as {
      imageDataUrl?: unknown;
      pdfDataUrl?: unknown;
      fileName?: unknown;
      model?: unknown;
    };

    const imageDataUrl = typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
      ? body.imageDataUrl
      : '';
    const pdfDataUrl = typeof body.pdfDataUrl === 'string' && body.pdfDataUrl.startsWith('data:application/pdf;base64,')
      ? body.pdfDataUrl
      : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 120) : '';

    if (!imageDataUrl && !pdfDataUrl) {
      return NextResponse.json(
        { extracted: false, reason: 'No bill image provided. Upload a clear photo or scanned PDF page.' },
        { status: 400 },
      );
    }
    if (Math.max(imageDataUrl.length, pdfDataUrl.length) > 8_000_000) {
      return NextResponse.json(
        { extracted: false, reason: 'Image is too large for the vision API (limit 8 MB). Try a lower-resolution photo.' },
        { status: 400 },
      );
    }

    const nim = getNvidiaSettings();
    const useOwn = billAiSettings().configured;
    const useVision = nim.configured && Boolean(imageDataUrl);
    if (!useOwn && !useVision) {
      return NextResponse.json(
        { extracted: false, reason: 'Bill AI is not configured on the server (set BILL_API_URL and BILL_API_KEY, or NVIDIA_NIM_API_KEY for photos).' },
        { status: 503 },
      );
    }

    // Both readers run together, so a sleeping server never slows the other one down.
    const nothing: ReadResult = { best: null, errors: [] };
    const own = useOwn ? readWithOwnAi(pdfDataUrl || imageDataUrl, fileName, TOTAL_BUDGET_MS - 5000) : Promise.resolve(nothing);
    let visionTimer: ReturnType<typeof setTimeout> | undefined;
    const vision = useVision
      ? Promise.race([
        readWithVisionModels(nim, imageDataUrl, fileName, remaining),
        new Promise<ReadResult>((resolve) => {
          visionTimer = setTimeout(() => resolve({ best: null, errors: ['NVIDIA: no answer in time.'] }), TOTAL_BUDGET_MS - 5000);
        }),
      ]).finally(() => clearTimeout(visionTimer))
      : Promise.resolve(nothing);
    const first = await Promise.race([own, vision].map((p) => p.then((r) => (isClean(r) ? r : new Promise<never>(() => {})))).concat(
      // Neither was clean: prefer the vision model (it reads more rows) and do not wait for our service once it has an answer.
      vision.then(async (v) => (v.best ? v : own)),
      // Ours has answered: give the vision model a few more seconds, not its full time limit.
      own.then(async (o) => {
        if (!o.best) return new Promise<never>(() => {});
        await new Promise((resolve) => setTimeout(resolve, 4000));
        return o;
      }),
    ));
    const best = first.best;

    if (best) {
      return NextResponse.json({
        extracted: true,
        provider: best.provider,
        data: best.data,
        issues: best.issues,
      });
    }

    const errors = [...(await own).errors, ...(await vision).errors];
    return NextResponse.json(
      {
        extracted: false,
        reason: errors[0] || 'Vision AI could not read the bill image.',
        errors,
      },
      { status: 502 },
    );
  } catch (err) {
    return NextResponse.json(
      { extracted: false, reason: err instanceof Error ? err.message : 'Purchase bill extraction failed.' },
      { status: 500 },
    );
  }
}
