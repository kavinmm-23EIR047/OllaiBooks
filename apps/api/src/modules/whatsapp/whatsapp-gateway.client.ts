import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface GatewaySession {
  id: string;
  name: string;
  status: string;
  phone: string | null;
  pushName: string | null;
  lastError: string | null;
  restriction: { kind: string; code?: string; expiresAt?: string | null } | null;
  engineLoaded: boolean;
  /** Last time a number was linked. Stays after a disconnect, unlike `phone`. */
  connectedAt?: string | null;
}

export interface GatewayTemplate { id: string; name: string; body: string }

export interface GatewayMessage {
  waMessageId: string | null;
  body: string;
  direction: 'incoming' | 'outgoing';
  status: string;
  timestamp: number;
}

/** An error answer from the gateway: `status` and `code` are the gateway's own. */
export class GatewayError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly retryAfterSeconds?: number) {
    super(message);
  }
}

/**
 * Talks to the separate OpenWA service (https://github.com/rmyndharis/OpenWA).
 * The address and key come from apps/api/.env and never reach the browser.
 */
@Injectable()
export class WhatsAppGatewayClient {
  private get baseUrl() { return (process.env.OPENWA_URL || '').trim().replace(/\/+$/, ''); }
  private get apiKey() { return (process.env.OPENWA_API_KEY || '').trim(); }

  get configured() { return Boolean(this.baseUrl && this.apiKey); }

  async request<T>(method: string, path: string, options: { body?: unknown; idempotencyKey?: string; timeoutMs?: number } = {}): Promise<T> {
    if (!this.configured) throw new ServiceUnavailableException('WhatsApp is not set up on this server');
    let response: Response;
    let text: string;
    try {
      response = await fetch(`${this.baseUrl}/api${path}`, {
        method,
        headers: {
          'X-API-Key': this.apiKey,
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: AbortSignal.timeout(options.timeoutMs ?? 20000),
      });
      text = await response.text();
    } catch (error) {
      const timedOut = (error as Error)?.name === 'TimeoutError';
      throw new GatewayError(timedOut ? 504 : 503, timedOut ? 'GATEWAY_TIMEOUT' : 'GATEWAY_DOWN', 'The WhatsApp service did not answer');
    }
    let data: any;
    try { data = text ? JSON.parse(text) : undefined; } catch { data = undefined; }
    if (!response.ok) {
      const message = Array.isArray(data?.message) ? data.message.join(', ') : String(data?.message || response.statusText);
      throw new GatewayError(response.status, String(data?.code || ''), message, Number(data?.retryAfterSeconds) || undefined);
    }
    return data as T;
  }
}

/** Turns a gateway failure into an answer shop staff can act on. */
export function toShopError(error: unknown): Error {
  if (!(error instanceof GatewayError)) return error as Error;
  const fail = (status: number, message: string, code = error.code) => new HttpException({ message, error: code || 'WhatsAppError' }, status);
  switch (error.code) {
    case 'SEND_PACING_LIMITED': {
      const minutes = Math.ceil((error.retryAfterSeconds || 0) / 60);
      const wait = minutes > 90 ? `about ${Math.round(minutes / 60)} hours` : `${Math.max(1, minutes)} min`;
      return fail(429, `Sending is paused to protect this number from a WhatsApp ban. Try again in ${wait}.`);
    }
    case 'IDEMPOTENCY_KEY_REUSED':
      return fail(409, 'This message was already sent from another device today. Check the WhatsApp chat before sending again.');
    case 'IDEMPOTENCY_KEY_IN_PROGRESS':
      return fail(409, 'This message is already being sent.');
    case 'IDEMPOTENCY_OUTCOME_UNKNOWN':
      return fail(409, 'This message may already have been sent. Check the WhatsApp chat before sending again.', 'SEND_UNCERTAIN');
    case 'GATEWAY_TIMEOUT':
      return fail(504, 'WhatsApp is slow to answer. The message may have been sent: check the chat before sending again.', 'SEND_UNCERTAIN');
    case 'GATEWAY_DOWN':
      return fail(503, 'The WhatsApp service is offline. Billing still works; use the Share button for now.');
  }
  // Our own key being refused is a server setup fault, never the shop's login (a 401 would sign the shop out).
  if (error.status === 401 || error.status === 403) return fail(503, 'The WhatsApp service refused our key. Ask support to check the server settings.', 'GATEWAY_AUTH');
  if (error.status === 429) return fail(429, 'Too many WhatsApp requests. Wait a minute and try again.');
  if (error.status >= 500) return fail(502, 'WhatsApp could not complete this. Check the chat before trying again.', 'SEND_UNCERTAIN');
  return fail(error.status === 409 ? 409 : 400, `WhatsApp refused this: ${error.message}`);
}
