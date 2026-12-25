import { NextRequest, NextResponse } from 'next/server';
import { calendarDate, formatInr, offsetCalendarDate } from '@/lib/ai-billing-context';

export const dynamic = 'force-dynamic';

function cleanEnv(value?: string): string {
  return (value || '').trim().replace(/^['"]|['"]$/g, '');
}

function getNimConfig() {
  const apiKey = cleanEnv(process.env.NVIDIA_NIM_API_KEY) || cleanEnv(process.env.NVIDIA_API_KEY);
  const baseUrl = (cleanEnv(process.env.NVIDIA_NIM_BASE_URL) || 'https://integrate.api.nvidia.com/v1').replace(/\/+$/, '');
  const chatEnv = cleanEnv(process.env.NVIDIA_CHAT_MODEL);
  const models = Array.from(
    new Set(
      [
        chatEnv && !/translate|embed|tts|asr/i.test(chatEnv) ? chatEnv : '',
        'nvidia/nemotron-3.5-lightning-30b-a3b',
        'nvidia/nemotron-3.5-bolt-e4b',
      ].filter(Boolean),
    ),
  );
  return {
    apiKey,
    baseUrl,
    models,
    configured: Boolean(apiKey && apiKey.length > 5 && apiKey !== 'replace-with-your-own-key'),
  };
}

const SYSTEM_PROMPT = [
  'You are the OlaiBooks AI Copilot, a concise and accurate financial assistant for Indian retail and shop owners using OlaiBooks Offline POS.',
  'When live SHOP DATABASE SNAPSHOT JSON is provided below, answer questions strictly using those real numbers (sales, revenue, bills, payments, customers, unpaid balances, products, inventory, low stock, purchases, website orders, profit).',
  'For profit use profitThisMonth only. If its costKnown is below 100, say that some items have no cost, so the real profit is lower. Never work out profit from sales and purchases yourself.',
  'Format currency in INR (₹) with 2 decimals when appropriate.',
  'CRITICAL FORMATTING RULES: Do NOT use markdown asterisks (** or *), underscores (__), hashtags (#), or backticks. Write clean plain sentences and simple "Label: Value" lines or "- " bullet lines.',
  'When listing two or more bills, customers or products, use one table with lines like "| Bill | Project / product | Total | Balance | Status | Date |" followed by "| --- | --- | --- | --- | --- | --- |". Always include the project or product name from "items". Copy "status" exactly as given: a bill with status Paid is never unpaid and never counted as unpaid.',
  'Keep answers brief, clear, and practical. If a question asks for data that is not present in the snapshot, say so honestly instead of inventing numbers.',
].join('\n');

function stripMarkdownNoise(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[*•]\s+/gm, '- ')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*`]+/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

type DailyTotal = { date?: unknown; bills?: unknown; billed?: unknown; received?: unknown; outstanding?: unknown };

function questionDate(question: string, asOfDate: string): string | null {
  const lower = question.toLowerCase();
  if (/\b(yesterday|previous day)\b/.test(lower)) return offsetCalendarDate(asOfDate, -1);
  if (/\b(today|today's|todays)\b/.test(lower)) return asOfDate;

  const months: Record<string, string> = {
    jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
    apr: '04', april: '04', may: '05', jun: '06', june: '06', jul: '07', july: '07',
    aug: '08', august: '08', sep: '09', sept: '09', september: '09', oct: '10',
    october: '10', nov: '11', november: '11', dec: '12', december: '12',
  };
  const named = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})(?:\s+(\d{4}))?\b/);
  if (named && months[named[2]]) {
    const day = named[1].padStart(2, '0');
    const year = named[3] || asOfDate.slice(0, 4);
    return calendarDate(`${year}-${months[named[2]]}-${day}`);
  }
  const numeric = lower.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  if (numeric) {
    const year = numeric[3] ? (numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3]) : asOfDate.slice(0, 4);
    return calendarDate(`${numeric[1].padStart(2, '0')}/${numeric[2].padStart(2, '0')}/${year}`);
  }
  return null;
}

function deterministicBillingAnswer(question: string, businessContext: unknown): string | null {
  if (!businessContext || typeof businessContext !== 'object') return null;
  if (!/\b(bill|billed|billing|sale|sales|revenue|amount|turnover)\b/i.test(question)) return null;
  // A question about who bought or what sold needs more than the day's total.
  if (/\b(customers?|clients?|who|whose|names?|products?|items?|which)\b/i.test(question)) return null;
  const snapshot = businessContext as { asOfDate?: unknown; salesSummary?: { dailyBillingTotals?: DailyTotal[] } };
  const asOfDate = calendarDate(snapshot.asOfDate) || calendarDate(new Date().toISOString());
  const date = questionDate(question, asOfDate);
  if (!date) return null;
  const row = (snapshot.salesSummary?.dailyBillingTotals || []).find((item) => calendarDate(item.date) === date);
  const billed = Number(row?.billed || 0);
  const bills = Number(row?.bills || 0);
  const label = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `Billed amount for ${label} was ${formatInr(billed)} across ${bills} bill${bills === 1 ? '' : 's'}. This total is reconciled directly from the sales register.`;
}

/** Years of daily totals would push customers, bills and products past the size limit: keep the newest month. */
function forModel(context: object): object {
  const summary = (context as { salesSummary?: { dailyBillingTotals?: unknown } }).salesSummary;
  if (!Array.isArray(summary?.dailyBillingTotals)) return context;
  return { ...context, salesSummary: { ...summary, dailyBillingTotals: summary.dailyBillingTotals.slice(0, 31) } };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      question?: unknown;
      history?: Array<{ role?: string; text?: string }>;
      businessContext?: unknown;
    };
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (!question) {
      return NextResponse.json({ message: 'Please enter a question.' }, { status: 400 });
    }

    const deterministicAnswer = deterministicBillingAnswer(question, body.businessContext);
    if (deterministicAnswer) {
      return NextResponse.json({ answer: deterministicAnswer, provider: 'Sales register reconciliation' });
    }

    const nim = getNimConfig();
    if (!nim.configured) {
      const proxyUrl = cleanEnv(process.env.AI_ASSISTANT_PROXY_URL)
        || 'https://ollai-books.vercel.app/api/ai-assistant';
      try {
        const proxied = await fetch(proxyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30000),
        });
        const responseText = await proxied.text();
        let responseBody: unknown = {};
        try {
          responseBody = JSON.parse(responseText);
        } catch {
          responseBody = { message: 'AI assistant could not respond.' };
        }
        if (proxied.ok) {
          return NextResponse.json(responseBody, { status: proxied.status });
        }
        return NextResponse.json(
          responseBody,
          { status: proxied.status >= 500 ? proxied.status : 502 },
        );
      } catch {
        // Fall through to the existing configuration error below.
      }
      return NextResponse.json(
        { message: 'AI assistant key (NVIDIA_NIM_API_KEY) is not configured on the server.' },
        { status: 503 },
      );
    }

    let contextBlock = '';
    if (body.businessContext && typeof body.businessContext === 'object') {
      try {
        contextBlock = `\n\nLIVE SHOP DATABASE SNAPSHOT (JSON):\n${JSON.stringify(forModel(body.businessContext)).slice(0, 24000)}`;
      } catch {
        contextBlock = '';
      }
    }

    const historyMessages = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
          .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.text!.trim().slice(0, 1500) }))
      : [];

    const messages = [
      { role: 'system', content: `${SYSTEM_PROMPT}${contextBlock}` },
      ...historyMessages,
      { role: 'user', content: question.slice(0, 2000) },
    ];

    let lastError = 'AI assistant could not respond.';
    for (const model of nim.models) {
      try {
        const send = async (payload: Record<string, unknown>) => {
          const res = await fetch(`${nim.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${nim.apiKey}`,
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(25000),
          });
          return { res, text: await res.text() };
        };

        const bodyPayload: Record<string, unknown> = {
          model,
          messages,
          temperature: 0.2,
          max_tokens: 1000,
          stream: false,
          chat_template_kwargs: { enable_thinking: false },
        };
        let { res, text } = await send(bodyPayload);
        if (res.status === 400) {
          delete bodyPayload.chat_template_kwargs;
          ({ res, text } = await send(bodyPayload));
        }

        if (!res.ok) {
          lastError = `HTTP ${res.status}`;
          try {
            const errJson = JSON.parse(text) as { error?: { message?: string }; detail?: string };
            lastError = errJson.error?.message || errJson.detail || lastError;
          } catch {
            // keep HTTP status message
          }
          continue;
        }

        const data = JSON.parse(text) as {
          choices?: Array<{ message?: { content?: string | null; reasoning_content?: string | null } }>;
        };
        const rawAnswer = (data.choices?.[0]?.message?.content || '').trim();
        const answer = stripMarkdownNoise(rawAnswer);
        if (answer) {
          return NextResponse.json({ answer, model });
        }
        lastError = 'Model returned an empty reply.';
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Request failed.';
      }
    }

    return NextResponse.json({ message: lastError }, { status: 502 });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : 'AI assistant error.' },
      { status: 500 },
    );
  }
}
