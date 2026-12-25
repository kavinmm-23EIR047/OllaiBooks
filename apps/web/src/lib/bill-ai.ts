/**
 * Client for our own bill extraction service (the `document-extraction` API on Render).
 * Server only: BILL_API_KEY must never reach the browser.
 */

export const BILL_AI_PROVIDER = 'OlaiBooks Bill AI';
const RETRY_WAIT_MS = 4000;

interface BillAiField {
  value: string | number | null;
}

export interface BillAiResponse {
  document_type?: string;
  fields?: Record<string, BillAiField | undefined>;
  line_items?: Array<{ description: string | null; quantity: number | null; unit_price: number | null; amount: number | null }>;
}

const BILL_TYPES = new Set(['invoice', 'receipt', 'credit_note', 'debit_note', 'unknown']);

function clean(value?: string): string {
  return (value || '').trim().replace(/^['"]|['"]$/g, '');
}

export function billAiSettings() {
  const url = clean(process.env.BILL_API_URL).replace(/\/+$/, '').replace(/\/v1\/extract$/, '');
  const key = clean(process.env.BILL_API_KEY).replace(/^[\w-]+:/, ''); // tolerate "billing:<key>" copied from Render
  return { url, key, configured: Boolean(url && key) };
}

/** Same JSON shape the vision models are asked for, so both go through the same checks. */
export function mapBillAiResponse(res: BillAiResponse): Record<string, unknown> | null {
  if (!res.fields || !BILL_TYPES.has(res.document_type || 'unknown')) return null;
  const value = (name: string) => res.fields?.[name]?.value ?? null;
  return {
    shop_name: value('vendor_name'),
    bill_no: value('invoice_number'),
    date: value('invoice_date'),
    bill_total: value('total'),
    tax_total: value('tax'),
    items: (res.line_items || []).map((item) => ({
      name: item.description,
      qty: item.quantity,
      unit: null,
      rate: item.unit_price,
      amount: item.amount,
    })),
  };
}

/** Wakes the service when hosting has put it to sleep. Does not wait for it to be ready. */
export async function wakeBillAiServer(): Promise<void> {
  const { url, configured } = billAiSettings();
  if (configured) await fetch(`${url}/health`, { signal: AbortSignal.timeout(5000) }).catch(() => undefined);
}

/** Sends one image or PDF data URL. Returns bill JSON text, or the reason it failed. Never throws. */
export async function readWithBillAi(
  dataUrl: string,
  fileName: string,
  timeoutMs: number,
): Promise<{ content: string | null; error?: string }> {
  const { url, key, configured } = billAiSettings();
  if (!configured) return { content: null, error: 'BILL_API_URL / BILL_API_KEY is not configured on the server.' };
  const giveUpAt = Date.now() + timeoutMs;
  try {
    const comma = dataUrl.indexOf(',');
    const type = dataUrl.slice(5, comma).split(';')[0];
    const file = new Blob([Buffer.from(dataUrl.slice(comma + 1), 'base64')], { type });
    const send = async () => {
      const form = new FormData();
      form.append('file', file, fileName || 'bill');
      form.append('document_type', 'invoice'); // the purchase screen only takes bills: read it as one, never refuse it
      const res = await fetch(`${url}/v1/extract`, {
        method: 'POST',
        headers: { 'X-API-Key': key },
        body: form,
        signal: AbortSignal.timeout(Math.max(1000, giveUpAt - Date.now())),
      });
      return { res, json: (await res.json().catch(() => ({}))) as BillAiResponse & { detail?: unknown } };
    };
    let { res, json } = await send();
    // No reason given with a 5xx: the server is restarting. It is back within seconds.
    for (let tries = 0; tries < 3 && res.status >= 500 && !json.detail && giveUpAt - Date.now() > 20000; tries += 1) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_WAIT_MS));
      ({ res, json } = await send());
    }
    if (!res.ok) {
      const detail = typeof json.detail === 'string' ? json.detail : `the server stopped while reading this bill (HTTP ${res.status}). Please retry.`;
      return { content: null, error: `${BILL_AI_PROVIDER}: ${detail}` };
    }
    const mapped = mapBillAiResponse(json);
    return mapped ? { content: JSON.stringify(mapped) } : { content: null, error: `${BILL_AI_PROVIDER}: this file does not look like a bill.` };
  } catch (err) {
    const slow = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return { content: null, error: `${BILL_AI_PROVIDER}: ${slow ? 'no answer in time (the server may be waking up). Please retry.' : 'could not be reached.'}` };
  }
}
