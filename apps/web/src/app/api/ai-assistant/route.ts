import { NextRequest, NextResponse } from 'next/server';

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
  'When live SHOP DATABASE SNAPSHOT JSON is provided below, answer questions strictly using those real numbers (sales, revenue, bills, payments, customers, unpaid balances, products, inventory, low stock, purchases, website orders).',
  'Format currency in INR (₹) with 2 decimals when appropriate.',
  'CRITICAL FORMATTING RULES: Do NOT use markdown asterisks (** or *), underscores (__), hashtags (#), or backticks. Write clean plain sentences and simple "Label: Value" lines or "- " bullet lines.',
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
        contextBlock = `\n\nLIVE SHOP DATABASE SNAPSHOT (JSON):\n${JSON.stringify(body.businessContext).slice(0, 24000)}`;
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
          max_tokens: 700,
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
