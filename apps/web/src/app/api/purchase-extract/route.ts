import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface ExtractedItem {
  name: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
}

interface ExtractedBillPayload {
  shopName: string;
  billNumber?: string;
  purchaseDate?: string;
  totalAmount: number;
  items: ExtractedItem[];
  printedItemCount?: number;
  printedQty?: number;
  paymentMethod?: 'Card' | 'UPI' | 'Cash' | 'Bank';
}

function cleanEnv(value?: string): string {
  return (value || '').trim().replace(/^['"]|['"]$/g, '');
}

function getNvidiaSettings() {
  const apiKey = cleanEnv(process.env.NVIDIA_NIM_API_KEY) || cleanEnv(process.env.NVIDIA_API_KEY);
  const baseUrl = (cleanEnv(process.env.NVIDIA_NIM_BASE_URL) || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
  const chatEnv = cleanEnv(process.env.NVIDIA_CHAT_MODEL) || cleanEnv(process.env.NVIDIA_NIM_MODEL);
  const visionEnv = cleanEnv(process.env.NVIDIA_VISION_MODEL);
  const primaryText = chatEnv && !/translate|embed|tts|asr/i.test(chatEnv)
    ? chatEnv
    : 'nvidia/nemotron-3.5-lightning-30b-a3b';
  const visionModels = Array.from(
    new Set([visionEnv, 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning', 'nvidia/nemotron-3.5-super-vl-120b-a12b'].filter(Boolean)),
  );
  const textModels = Array.from(
    new Set([primaryText, 'nvidia/nemotron-3.5-lightning-30b-a3b', 'nvidia/nemotron-3.5-bolt-e4b'].filter(Boolean)),
  );
  return {
    apiKey,
    baseUrl,
    visionModels,
    textModels,
    configured: Boolean(apiKey && apiKey.length > 5 && apiKey !== 'replace-with-your-own-key'),
  };
}

function safeNum(val: unknown, fallback = 0, decimals = 2): number {
  const scale = 10 ** decimals;
  if (typeof val === 'number') return Number.isFinite(val) && val >= 0 ? Math.round(val * scale) / scale : fallback;
  if (typeof val === 'string') {
    const cleaned = val.replace(/(?:inr|rs\.?|₹|,)/gi, '').trim();
    const match = cleaned.match(/-?\d+(?:\.\d+)?/);
    if (match) {
      const parsed = Number(match[0]);
      if (Number.isFinite(parsed) && parsed >= 0) return Math.round(parsed * scale) / scale;
    }
  }
  return fallback;
}

function normalizeDateString(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().replace(/\s*\(?\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?\)?$/i, '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const dmy = trimmed.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month}-${day}`;
    }
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString().slice(0, 10);
}

const AI_NON_ITEM_PATTERN = /^(?:\d+\)\s*)?(?:cgst|sgst|igst|utgst|cess|cgs\s*@|sgs\s*@|igs\s*@|cost\s*@|gst\s*breakup|tax\s*invoice|sub\s*total|subtotal|grand\s*total|total|round\s*off|card\s*payment|cash|upi|amount\s*received)\b/i;
const TAX_HEADING_INLINE = /(?:\bcgst\b|\bsgst\b|\bigst\b|\butgst\b|\bcgs\s*@|\bsgs\s*@|\bigs\s*@|\bcost\s*@|\bgst\s*breakup\b)|^\d+\)\s*[a-z]{2,5}\s*[@¢§&]\s*\d/i;
const CIN_OR_TAX_ID_PATTERN = /^(?:cin|gstin|fssai|pan)\b|^[LU]\d{4,}[A-Z]{2,3}\d+/i;

/**
 * A size in the name ("Figaro Olive Oil 200ml") is the pack size: one bottle is
 * 1 pcs, not 1 ml. Only loose goods bought in a fractional weight keep kg/g/L.
 */
function inferUnitFromName(name: string, rawUnit: unknown, qty: number): string {
  const unitStr = String(rawUnit || '').trim().slice(0, 16) || 'pcs';
  // DMart-style loose goods ("L SUGAR", "L MOONG DAL") are weighed: 1.054 kg
  if (/^L\s+[A-Z]/.test(name) && !Number.isInteger(qty)) return 'kg';
  const hasPackSize = /(?:^|[\s\-(])\d+(?:\.\d+)?\s*(?:kgs?|gms?|g|ml|ltrs?|l)\b/i.test(name);
  if (hasPackSize && Number.isInteger(qty) && /^(?:kgs?|gms?|g|ml|ltrs?|l)$/i.test(unitStr)) return 'pcs';
  return unitStr;
}

function isTaxHeadingRow(name: string): boolean {
  return AI_NON_ITEM_PATTERN.test(name) || TAX_HEADING_INLINE.test(name);
}

const rowTolerance = (amount: number) => Math.max(0.05, amount * 0.005);

/**
 * Fixes a row whose numbers disagree because a decimal point was dropped
 * ("8900" for 89.00, "2200" for 22.00). Tries rate/10, rate/100, amount/100
 * and both together; only accepts a fix that makes qty × rate = amount exactly.
 */
function repairDroppedDecimals(qty: number, rate: number, amount: number): { rate: number; amount: number } | null {
  const candidates: Array<{ rate: number; amount: number }> = [];
  for (const rd of [1, 10, 100]) {
    for (const ad of [1, 10, 100]) {
      if (rd === 1 && ad === 1) continue;
      candidates.push({ rate: Math.round((rate / rd) * 100) / 100, amount: Math.round((amount / ad) * 100) / 100 });
    }
  }
  return candidates.find((c) => c.rate > 0 && c.amount > 0 && Math.abs(qty * c.rate - c.amount) <= rowTolerance(c.amount)) || null;
}

function repairMathConsistentRow(row: ExtractedItem): ExtractedItem {
  let { qty, rate, amount } = row;
  if (qty <= 0) qty = 1;
  if (amount > 0 && rate > 0 && Math.abs(qty * rate - amount) > rowTolerance(amount)) {
    const fixed = repairDroppedDecimals(qty, rate, amount);
    if (fixed) return { ...row, qty, rate: fixed.rate, amount: fixed.amount };
    // A loose (weighed) item whose weight was read as a whole number: 1054 → 1.054
    for (const qd of [1000, 100, 10]) {
      const q = qty / qd;
      if (q > 0 && Math.abs(q * rate - amount) <= rowTolerance(amount)) return { ...row, qty: Math.round(q * 1000) / 1000, unit: 'kg', rate, amount };
    }
  }
  if (amount <= 0 && rate > 0) {
    amount = Math.round(qty * rate * 100) / 100;
  } else if (rate <= 0 && amount > 0) {
    rate = Math.round((amount / qty) * 100) / 100;
  } else if (amount > 0 && rate > 0 && Math.abs(qty * rate - amount) > Math.max(0.5, amount * 0.05)) {
    // Recover true qty when tax rate % (e.g. "2.5" from CGST 2.50%) leaks into qty column
    const rawDerived = amount / rate;
    const roundedNearest = Math.round(rawDerived);
    if (roundedNearest >= 1 && Math.abs(roundedNearest * rate - amount) <= Math.max(0.5, amount * 0.03)) {
      qty = roundedNearest;
    } else if (Number.isInteger(qty) || /\.\d{3}$/.test(String(qty))) {
      // A whole-number count or a 3-decimal weight is usually read right; the
      // misread digit is in the rate (e.g. 4 × "8900" = 276 → rate 69.00).
      rate = Math.round((amount / qty) * 100) / 100;
    } else {
      const derived = Math.round(rawDerived * 100) / 100;
      if (derived > 0) qty = derived;
    }
  }
  return { ...row, qty, rate, amount };
}

function parseJsonResponse(content: string): ExtractedBillPayload | null {
  const stripped = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(stripped.slice(start, end + 1)) as Record<string, unknown>;
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
    const mappedRows = rawItems
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const row = entry as Record<string, unknown>;
        const name = String(row.name || row.product || row.item || '').trim();
        if (!name) return null;
        const qty = Math.max(0.001, safeNum(row.qty ?? row.quantity, 1, 3));
        const rateInput = safeNum(row.rate ?? row.price ?? row.unitPrice, 0);
        const amountInput = safeNum(row.amount ?? row.total ?? row.lineTotal, 0);
        const amount = amountInput > 0 ? amountInput : Math.round(qty * rateInput * 100) / 100;
        const rate = rateInput > 0 ? rateInput : (qty > 0 ? Math.round((amount / qty) * 100) / 100 : 0);
        const unit = inferUnitFromName(name, row.unit, qty);
        return { item: { name, qty, unit, rate, amount }, isTax: isTaxHeadingRow(name) };
      })
      .filter((x): x is { item: ExtractedItem; isTax: boolean } => x !== null);

    // If AI mistakenly placed a product's rate/amount onto the tax sub-header above it and left 0 on the next item,
    // transfer the orphaned values onto the real item before dropping the tax sub-header.
    const items: ExtractedItem[] = [];
    for (let i = 0; i < mappedRows.length; i++) {
      const cur = mappedRows[i];
      if (cur.isTax) {
        const next = mappedRows[i + 1];
        if (next && !next.isTax && cur.item.amount > 0 && next.item.amount <= 0) {
          next.item.qty = cur.item.qty;
          next.item.rate = cur.item.rate;
          next.item.amount = cur.item.amount;
        }
        continue;
      }
      items.push(repairMathConsistentRow(cur.item));
    }

    // Only the total PRINTED on the bill — never our own sum, or a misread would verify itself.
    const totalAmount = safeNum(parsed.totalAmount ?? parsed.grandTotal ?? parsed.total, 0);
    const rawShopName = String(parsed.shopName || parsed.supplierName || parsed.vendor || '').trim();
    const shopName = CIN_OR_TAX_ID_PATTERN.test(rawShopName) ? '' : rawShopName;
    const billNumber = String(parsed.billNumber || parsed.invoiceNumber || '').trim() || undefined;
    const purchaseDate = normalizeDateString(parsed.purchaseDate ?? parsed.date);
    const printedItemCount = Math.round(safeNum(parsed.printedItemCount, 0)) || undefined;
    const printedQty = safeNum(parsed.printedQty, 0, 3) || undefined;
    const pm = String(parsed.paymentMode || parsed.paymentMethod || '').trim().toLowerCase();
    const paymentMethod = /card|visa|master|rupay|debit|credit card/.test(pm) ? 'Card'
      : /upi|gpay|phonepe|paytm|bhim/.test(pm) ? 'UPI'
        : /cash/.test(pm) ? 'Cash'
          : /neft|rtgs|imps|bank/.test(pm) ? 'Bank' : undefined;

    if (!shopName && totalAmount <= 0 && !items.length) return null;
    return { shopName, billNumber, purchaseDate, totalAmount, items, printedItemCount, printedQty, paymentMethod };
  } catch {
    return null;
  }
}

const EXTRACTION_PROMPT = [
  'Extract supplier purchase bill details strictly from this input and respond ONLY with a single valid JSON object (no markdown, no explanation).',
  'Schema:',
  '{',
  '  "shopName": "Supplier / Store brand or company name at the top header (NEVER CIN, GSTIN, FSSAI, PIN code, city/address, or TAX INVOICE)",',
  '  "billNumber": "Exact invoice or bill number string if visible, else empty string",',
  '  "purchaseDate": "YYYY-MM-DD if visible, else empty string",',
  '  "totalAmount": 0,',
  '  "printedItemCount": 0,',
  '  "printedQty": 0,',
  '  "paymentMode": "Card | UPI | Cash | Bank, as printed on the bill, else empty string",',
  '  "items": [',
  '    { "name": "Product name", "qty": 1, "unit": "pcs", "rate": 0, "amount": 0 }',
  '  ]',
  '}',
  'CRITICAL RULES:',
  '- Copy billNumber and purchaseDate character-by-character carefully (do not guess years or digits).',
  '- Dates on these bills are DAY first (DD/MM/YYYY or DD-MM-YY, Indian format). "06/12/2026" means 6 December 2026 → "2026-12-06". Never read them as month-first.',
  '- Use plain numbers only (no ₹/Rs symbols).',
  '- Tax sub-headers like "1) CGST @ 0.00%, SGST @ 0.00%" or "3) CGST @ 6.00%, SGST @ 6.00%" are NOT products and have NO numbers on the right; SKIP them completely, NEVER copy the next product\'s price onto a tax header, and DO NOT skip the product printed right below a tax sub-header.',
  '- Read each product row horizontally so qty, unit rate (N/Rate), and line value (Amount) stay on the exact same row and satisfy qty * rate = amount.',
  '- A size inside the product name (200ml, 1kg) is the pack size: keep it in the name and use unit "pcs" with the number of packs as qty.',
  '- totalAmount must be the total PRINTED on the bill (e.g. the "Items: 12 Qty: 13 1095.85" line or Grand Total), never your own sum of the rows.',
  '- Check any printed item count (e.g. "Items: 12") and verify sum(items.amount) matches the final grand totalAmount.',
  '- Thermal/supermarket receipts often print rows as "QTY  NAME  AMOUNT" (no rate column). Read every row from the first item to the TOTAL line; do not stop early and do not merge rows. Use the store name printed at the top (ignore symbols like * # » around it).',
  '- If OCR text is also supplied, use it to locate faint or small text, but verify names and numbers against the bill image. Do not invent missing values.',
  '- Keep decimal points exactly as printed: "69.00" is 69, never 6900; "22.00" is 22, never 2200.',
  '- Extract EVERY product line, including cheap ones like carry bags / shopping bags. Repeated products stay as separate lines.',
  '- Items starting with "L " (L SUGAR, L MOONG DAL) are loose goods sold by weight: unit "kg", qty is the 3-decimal weight (e.g. 1.054). Never replace the weight with 1.',
  '- DMart-style rows are: HSN code, name, qty, rate, value. The HSN code is NOT part of the name and NOT the qty.',
  '- printedItemCount / printedQty come from the printed summary line (e.g. "Items: 11 Qty: 14"); 0 if not printed.',
  '- Ignore pen marks, stamps and handwriting over the print.',
].join('\n');

/** Problems a second look at the image can fix, phrased for the model. */
function validationErrors(data: ExtractedBillPayload): string[] {
  const errors: string[] = [];
  data.items.forEach((it, i) => {
    if (Math.abs(it.qty * it.rate - it.amount) > rowTolerance(it.amount)) {
      errors.push(`Line ${i + 1} (${it.name}): ${it.qty} x ${it.rate} != ${it.amount}`);
    }
    if (/^L\s+[A-Z]/.test(it.name) && it.qty === 1) errors.push(`Line ${i + 1} (${it.name}): loose weighed item has qty 1, read the 3-decimal weight`);
  });
  const sum = Math.round(data.items.reduce((s, it) => s + it.amount, 0) * 100) / 100;
  if (data.totalAmount > 0 && Math.abs(sum - data.totalAmount) > Math.max(1, data.totalAmount * 0.005)) {
    const diff = Math.round((data.totalAmount - sum) * 100) / 100;
    errors.push(`Lines add up to ${sum.toFixed(2)} but the printed total is ${data.totalAmount.toFixed(2)} (difference ${diff.toFixed(2)})${diff > 0 ? ' — a line is probably missing' : ''}`);
  }
  if (data.printedItemCount && data.items.length !== data.printedItemCount) {
    errors.push(`The bill prints ${data.printedItemCount} items but ${data.items.length} lines were returned`);
  }
  if (!(data.totalAmount > 0)) errors.push('totalAmount is missing: read the grand total printed near the bottom of the bill');
  return errors;
}

async function callNimCompletion(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: unknown[],
  timeoutMs = 35000,
): Promise<string | null> {
  const payloadBody: Record<string, unknown> = {
    model,
    messages,
    temperature: 0.0,
    max_tokens: 6000,
    stream: false,
  };
  // Disable verbose chain-of-thought on nano/lightning models (fast <10s accurate JSON),
  // while letting super-vl-120b think briefly when used as secondary vision fallback.
  if (/nemotron/i.test(model) && !/super-vl/i.test(model)) {
    payloadBody.chat_template_kwargs = { enable_thinking: false };
  }

  let res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payloadBody),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (res.status === 400 && payloadBody.chat_template_kwargs) {
    delete payloadBody.chat_template_kwargs;
    res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payloadBody),
      signal: AbortSignal.timeout(timeoutMs),
    });
  }
  if (!res.ok) return null;
  const payload = (await res.json()) as { choices?: Array<{ message?: { content?: string | null } }> };
  return payload.choices?.[0]?.message?.content || null;
}

function scoreExtractionMatch(payload: ExtractedBillPayload): { matched: boolean; diff: number } {
  const sum = payload.items.reduce((acc, item) => acc + item.amount, 0);
  const diff = payload.totalAmount > 0 ? Math.abs(sum - payload.totalAmount) : 0;
  const tolerance = Math.max(1, payload.totalAmount * 0.015);
  const matched = payload.items.length > 0 && (payload.totalAmount <= 0 || diff <= tolerance);
  return { matched, diff };
}

// The desktop / phone apps run their own local server without the AI key and
// may call a hosted copy of this route, so allow cross-origin requests.
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

// Whole request must finish before the app stops waiting (80s).
const TOTAL_BUDGET_MS = 65000;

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
      rawText?: unknown;
      fileName?: unknown;
    };

    const imageDataUrl = typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
      ? body.imageDataUrl
      : '';
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim().slice(0, 25000) : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 120) : '';

    if (imageDataUrl.length > 8_000_000) {
      return NextResponse.json({ extracted: false, reason: 'Image is too large for extraction.' }, { status: 400 });
    }
    if (!imageDataUrl && !rawText) {
      return NextResponse.json({ extracted: false, reason: 'No bill image or text provided.' }, { status: 400 });
    }

    const nim = getNvidiaSettings();
    if (!nim.configured) {
      return NextResponse.json({ extracted: false, reason: 'AI extraction key not configured on server.' });
    }

    if (imageDataUrl) {
      let bestResult: { provider: string; data: ExtractedBillPayload; diff: number } | null = null;
      for (const visionModel of nim.visionModels) {
        if (remaining() < 12000) break;
        const userContent = [
          { type: 'text', text: `${EXTRACTION_PROMPT}\nFile name hint: ${fileName || 'bill'}` },
          ...(rawText ? [{ type: 'text', text: `Additional OCR transcript (may contain recognition mistakes):\n${rawText}` }] : []),
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ];
        const content = await callNimCompletion(nim.baseUrl, nim.apiKey, visionModel, [
          { role: 'user', content: userContent },
        ], Math.min(40000, remaining() - 2000)).catch(() => null);

        let parsed = content ? parseJsonResponse(content) : null;
        // Second look: tell the model exactly which checks failed and ask again.
        const errors = parsed ? validationErrors(parsed) : [];
        if (parsed && errors.length && content && remaining() > 20000) {
          const retry = await callNimCompletion(nim.baseUrl, nim.apiKey, visionModel, [
            { role: 'user', content: userContent },
            { role: 'assistant', content },
            {
              role: 'user',
              content: `Your extraction failed these checks:\n- ${errors.join('\n- ')}\nLook at the image again, find the missing or misread lines and digits, and return the full corrected JSON only.`,
            },
          ], Math.min(40000, remaining() - 2000)).catch(() => null);
          const second = retry ? parseJsonResponse(retry) : null;
          if (second && second.items.length && validationErrors(second).length < errors.length) parsed = second;
        }
        if (parsed) {
          const check = scoreExtractionMatch(parsed);
          if (!bestResult || (parsed.items.length > 0 && check.diff < bestResult.diff)) {
            bestResult = { provider: visionModel, data: parsed, diff: check.diff };
          }
          if (check.matched && parsed.totalAmount > 0) {
            return NextResponse.json({ extracted: true, provider: visionModel, data: parsed });
          }
        }
      }
      if (bestResult) {
        return NextResponse.json({ extracted: true, provider: bestResult.provider, data: bestResult.data });
      }
    }

    if (rawText) {
      // Same checks as the image path: verify against the printed total, ask
      // again once with the failed checks, keep the closest answer.
      let bestText: { provider: string; data: ExtractedBillPayload; diff: number } | null = null;
      for (const textModel of nim.textModels) {
        if (remaining() < 8000) break;
        const messages = [
          { role: 'system', content: EXTRACTION_PROMPT },
          { role: 'user', content: `File: ${fileName || 'bill.pdf'}\n\nBill Text:\n${rawText}` },
        ];
        const content = await callNimCompletion(nim.baseUrl, nim.apiKey, textModel, messages, Math.min(25000, remaining() - 2000)).catch(() => null);

        let parsed = content ? parseJsonResponse(content) : null;
        const errors = parsed ? validationErrors(parsed) : [];
        if (parsed && errors.length && content && remaining() > 15000) {
          const retry = await callNimCompletion(nim.baseUrl, nim.apiKey, textModel, [
            ...messages,
            { role: 'assistant', content },
            {
              role: 'user',
              content: `Your extraction failed these checks:\n- ${errors.join('\n- ')}\nRead the bill text again, find the missing or misread lines and digits, and return the full corrected JSON only.`,
            },
          ], Math.min(25000, remaining() - 2000)).catch(() => null);
          const second = retry ? parseJsonResponse(retry) : null;
          if (second && second.items.length && validationErrors(second).length < errors.length) parsed = second;
        }
        if (parsed) {
          const check = scoreExtractionMatch(parsed);
          if (!bestText || (parsed.items.length > 0 && check.diff < bestText.diff)) {
            bestText = { provider: textModel, data: parsed, diff: check.diff };
          }
          if (check.matched && parsed.totalAmount > 0) {
            return NextResponse.json({ extracted: true, provider: textModel, data: parsed });
          }
        }
      }
      if (bestText) {
        return NextResponse.json({ extracted: true, provider: bestText.provider, data: bestText.data });
      }
    }

    return NextResponse.json({ extracted: false, reason: 'AI could not read clear purchase fields from this file.' });
  } catch {
    return NextResponse.json({ extracted: false, reason: 'Purchase bill extraction failed.' });
  }
}
