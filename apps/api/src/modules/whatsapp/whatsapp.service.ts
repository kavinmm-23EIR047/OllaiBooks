import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { GatewayError, GatewayMessage, GatewaySession, GatewayTemplate, WhatsAppGatewayClient, toShopError } from './whatsapp-gateway.client';
import {
  DEFAULT_TEMPLATES, SendBillInput, SendReminderInput, TEMPLATE_KINDS, TEMPLATE_VARIABLES, TemplateKind,
} from './whatsapp.schema';

export type ConnectionState = 'off' | 'disconnected' | 'starting' | 'qr' | 'connected' | 'error';

/** Digits with country code. A plain 10-digit Indian mobile gets 91. */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return `91${digits}`;
  if (/^0[6-9]\d{9}$/.test(digits)) return `91${digits.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return digits;
  // Other countries must be written with + so a mistyped Indian number is never sent abroad.
  return /^\s*\+/.test(input) && /^[1-9]\d{7,14}$/.test(digits) && !digits.startsWith('91') ? digits : null;
}

/** Fills {{words}}. A line whose only values are empty is dropped (e.g. "UPI: {{upi}}" without a UPI ID). */
export function renderTemplate(body: string, vars: Record<string, string>): string {
  return body.split('\n').flatMap(line => {
    const names = [...line.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(match => match[1]);
    if (names.length && names.every(name => !vars[name]?.trim())) return [];
    return [line.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => vars[name]?.trim() || '')];
  }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Newest STOP or START wins. */
export function hasOptedOut(messages: Array<Pick<GatewayMessage, 'body' | 'timestamp'>>): boolean {
  const last = [...messages].sort((a, b) => b.timestamp - a.timestamp)
    .map(message => (message.body || '').trim().toUpperCase().replace(/[.!]+$/, ''))
    .find(word => ['STOP', 'UNSUBSCRIBE', 'START'].includes(word));
  return last === 'STOP' || last === 'UNSUBSCRIBE';
}

/**
 * One WhatsApp number per workspace. The gateway session is always derived from the
 * signed-in workspace, so a shop can never name, see or use another shop's number.
 */
@Injectable()
export class WhatsAppService {
  constructor(private readonly gateway: WhatsAppGatewayClient) {}

  sessionName(tenantId: string): string {
    return /^[a-zA-Z0-9-]{1,43}$/.test(tenantId) ? `tenant-${tenantId}` : `tenant-${createHash('sha256').update(tenantId).digest('hex').slice(0, 40)}`;
  }

  /** Off unless the server is connected to the gateway and this workspace is listed ("*" = everyone). */
  enabledFor(tenantId: string): boolean {
    const allowed = (process.env.WHATSAPP_TENANT_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
    return this.gateway.configured && (allowed.includes('*') || allowed.includes(tenantId));
  }

  private assertEnabled(tenantId: string) {
    if (!this.enabledFor(tenantId)) throw new ForbiddenException('WhatsApp is not switched on for this workspace');
  }

  private async findSession(tenantId: string): Promise<GatewaySession | undefined> {
    const name = this.sessionName(tenantId);
    const list = await this.gateway.request<GatewaySession[]>('GET', `/sessions?name=${encodeURIComponent(name)}`);
    return (list || []).find(session => session.name === name);
  }

  private async ensureSession(tenantId: string): Promise<GatewaySession> {
    const found = await this.findSession(tenantId);
    if (found) return found;
    try {
      return await this.gateway.request<GatewaySession>('POST', '/sessions', { body: { name: this.sessionName(tenantId) } });
    } catch (error) {
      // Two devices pressed Connect together: use the one that was created.
      const other = error instanceof GatewayError && error.status === 409 ? await this.findSession(tenantId) : undefined;
      if (other) return other;
      throw error;
    }
  }

  private async guard<T>(work: () => Promise<T>): Promise<T> {
    try { return await work(); } catch (error) { throw toShopError(error); }
  }

  async status(tenantId: string) {
    if (!this.enabledFor(tenantId)) return { enabled: false, state: 'off' as ConnectionState };
    return this.guard(async () => {
      const session = await this.findSession(tenantId);
      if (!session) return { enabled: true, state: 'disconnected' as ConnectionState };
      const state = this.stateOf(session);
      let qrCode: string | undefined;
      if (state === 'qr') {
        try {
          qrCode = (await this.gateway.request<{ qrCode: string }>('GET', `/sessions/${session.id}/qr`)).qrCode;
        } catch (error) {
          // The code was scanned or is being replaced; the next check shows the new state.
          if (!(error instanceof GatewayError && error.status === 400)) throw error;
        }
      }
      return {
        enabled: true,
        state,
        phone: session.phone || undefined,
        name: session.pushName || undefined,
        qrCode,
        problem: this.problemOf(session),
      };
    });
  }

  private stateOf(session: GatewaySession): ConnectionState {
    if (session.status === 'ready') return 'connected';
    if (session.status === 'qr_ready') return 'qr';
    if (session.status === 'failed' || session.status === 'action_required') return 'error';
    if (session.status === 'initializing' || session.status === 'authenticating') return 'starting';
    return session.engineLoaded ? 'starting' : 'disconnected';
  }

  private problemOf(session: GatewaySession): string | undefined {
    if (session.restriction?.kind === 'reachout_timelock') return 'WhatsApp has paused messages to new customers on this number. Existing chats still work.';
    if (session.restriction?.kind === 'passkey_required') return 'WhatsApp is asking this account for a passkey, so it cannot be linked. Try another number.';
    if (session.restriction) return 'WhatsApp has restricted this number.';
    return session.lastError ? 'WhatsApp lost the connection. Press Connect to link the number again.' : undefined;
  }

  async connect(tenantId: string) {
    this.assertEnabled(tenantId);
    return this.guard(async () => {
      const session = await this.ensureSession(tenantId);
      if (!session.engineLoaded) {
        try {
          await this.gateway.request('POST', `/sessions/${session.id}/start`, { timeoutMs: 45000 });
        } catch (error) {
          // Already started by another device is what we wanted.
          const now = error instanceof GatewayError && error.status === 400 ? await this.findSession(tenantId) : undefined;
          if (!now?.engineLoaded) throw error;
        }
      }
      return this.status(tenantId);
    });
  }

  async disconnect(tenantId: string) {
    this.assertEnabled(tenantId);
    return this.guard(async () => {
      const session = await this.findSession(tenantId);
      if (!session) return { enabled: true, state: 'disconnected' as ConnectionState };
      // A running link is logged out on the phone too. A dead one can only be forgotten here.
      if (session.engineLoaded && session.status === 'ready') await this.gateway.request('POST', `/sessions/${session.id}/logout`, { timeoutMs: 45000 });
      else if (session.engineLoaded) await this.gateway.request('POST', `/sessions/${session.id}/stop`, { timeoutMs: 45000 });
      return this.status(tenantId);
    });
  }

  async templates(tenantId: string) {
    this.assertEnabled(tenantId);
    return this.guard(async () => {
      const session = await this.findSession(tenantId);
      const saved = session ? await this.gateway.request<GatewayTemplate[]>('GET', `/sessions/${session.id}/templates`) : [];
      return TEMPLATE_KINDS.map(kind => ({
        kind,
        body: saved.find(template => template.name === kind)?.body || DEFAULT_TEMPLATES[kind],
        defaultBody: DEFAULT_TEMPLATES[kind],
        variables: TEMPLATE_VARIABLES[kind],
      }));
    });
  }

  async saveTemplate(tenantId: string, kind: TemplateKind, body: string) {
    this.assertEnabled(tenantId);
    const unknown = [...body.matchAll(/\{\{([^}]*)\}\}/g)].map(match => match[1].trim()).find(name => !TEMPLATE_VARIABLES[kind].includes(name));
    if (unknown !== undefined) throw new BadRequestException(`{{${unknown}}} is not available in this message`);
    await this.guard(async () => {
      const session = await this.ensureSession(tenantId);
      const saved = await this.gateway.request<GatewayTemplate[]>('GET', `/sessions/${session.id}/templates`);
      const existing = saved.find(template => template.name === kind);
      if (existing) await this.gateway.request('PUT', `/sessions/${session.id}/templates/${existing.id}`, { body: { body } });
      else await this.gateway.request('POST', `/sessions/${session.id}/templates`, { body: { name: kind, body } });
    });
    return this.templates(tenantId);
  }

  sendBill(tenantId: string, input: SendBillInput) { return this.send(tenantId, 'bill', input, input.pdf); }

  sendReminder(tenantId: string, input: SendReminderInput) { return this.send(tenantId, input.kind, input); }

  private async send(tenantId: string, kind: TemplateKind, input: Pick<SendBillInput, 'ref' | 'attempt' | 'phone' | 'vars'>, pdf?: SendBillInput['pdf']) {
    this.assertEnabled(tenantId);
    const phone = normalisePhone(input.phone);
    if (!phone) throw new BadRequestException('Check the phone number: use a 10-digit mobile number, or + and the country code');
    return this.guard(async () => {
      const session = await this.findSession(tenantId);
      if (!session || session.status !== 'ready') throw new ConflictException('WhatsApp is not connected. Open WhatsApp in the menu and connect your number.');

      const chatId = `${phone}@c.us`;
      const replies = await this.gateway.request<{ messages: GatewayMessage[] }>('GET',
        `/sessions/${session.id}/messages?chatId=${encodeURIComponent(chatId)}&direction=incoming&limit=100&inlineMedia=false`);
      if (hasOptedOut(replies.messages || [])) throw new ForbiddenException('This customer replied STOP, so WhatsApp messages to them are off.');

      const saved = await this.gateway.request<GatewayTemplate[]>('GET', `/sessions/${session.id}/templates`);
      const text = renderTemplate(saved.find(template => template.name === kind)?.body || DEFAULT_TEMPLATES[kind], input.vars);
      // The same key makes a double-click or a retry return the first answer instead of sending twice.
      const idempotencyKey = createHash('sha256').update(JSON.stringify([tenantId, kind, input.ref, input.attempt])).digest('hex');
      const sent = await this.gateway.request<{ messageId: string; timestamp: number }>('POST',
        `/sessions/${session.id}/messages/${pdf ? 'send-document' : 'send-text'}`, {
          idempotencyKey,
          timeoutMs: 60000,
          body: pdf ? { chatId, base64: pdf.base64, mimetype: 'application/pdf', filename: pdf.filename, caption: text } : { chatId, text },
        });
      return { messageId: sent.messageId, phone, text };
    });
  }

  /** Delivery state of messages the POS sent. Message text and other chats are never returned. */
  async messageStatuses(tenantId: string, ids: string[], since: number) {
    this.assertEnabled(tenantId);
    return this.guard(async () => {
      const session = await this.findSession(tenantId);
      const statuses: Record<string, string> = {};
      if (!session) return { statuses };
      const wanted = new Set(ids);
      for (let page = 0; page < 3 && wanted.size; page += 1) {
        const { messages } = await this.gateway.request<{ messages: GatewayMessage[] }>('GET',
          `/sessions/${session.id}/messages?direction=outgoing&since=${since}&limit=100&offset=${page * 100}&inlineMedia=false`);
        for (const message of messages || []) {
          if (message.waMessageId && wanted.delete(message.waMessageId)) statuses[message.waMessageId] = message.status;
        }
        if ((messages || []).length < 100) break;
      }
      return { statuses };
    });
  }
}
