import { GatewayError, WhatsAppGatewayClient, toShopError } from './whatsapp-gateway.client';
import { WhatsAppService, hasOptedOut, normalisePhone, renderTemplate } from './whatsapp.service';

const ready = (name: string) => ({ id: `id-${name}`, name, status: 'ready', phone: '919600000000', pushName: 'Shop', lastError: null, restriction: null, engineLoaded: true });
const input = { ref: 'sale-1', attempt: 0, phone: '98765 43210', vars: { customer: 'Priya', shop: 'Shop A', bill_no: 'INV-1' } };

function setup(answers: { stopOn?: string; incoming?: any[]; sessions?: any[]; outgoing?: any[]; templates?: any[] } = {}) {
  const calls: Array<{ method: string; path: string; options?: any }> = [];
  const gateway = {
    configured: true,
    request: jest.fn(async (method: string, path: string, options?: any) => {
      calls.push({ method, path, options });
      if (path.startsWith('/sessions?')) return answers.sessions ?? [ready('tenant-tenant-a'), ready('tenant-tenant-b')];
      if (method === 'POST' && path === '/sessions') {
        const made = { ...ready(options.body.name), status: 'created', phone: null, engineLoaded: false };
        answers.sessions?.push(made);
        return made;
      }
      if (path.includes('/templates')) return path.includes('id-tenant-tenant-a/') ? answers.templates || [] : [];
      if (path.includes('direction=incoming') && answers.stopOn && !path.includes(`${answers.stopOn}/`)) return { messages: [] };
      if (path.includes('direction=incoming')) return { messages: answers.incoming || [] };
      if (path.includes('direction=outgoing')) return { messages: answers.outgoing || [] };
      if (path.includes('/send-')) return { messageId: 'wa-1', timestamp: 1 };
      return {};
    }),
  } as unknown as WhatsAppGatewayClient;
  return { service: new WhatsAppService(gateway), calls };
}

describe('WhatsApp service', () => {
  const before = process.env.WHATSAPP_TENANT_IDS;
  beforeEach(() => { process.env.WHATSAPP_TENANT_IDS = 'tenant-a,tenant-b'; });
  afterAll(() => { if (before === undefined) delete process.env.WHATSAPP_TENANT_IDS; else process.env.WHATSAPP_TENANT_IDS = before; });

  it('reads phone numbers as shops write them', () => {
    expect(normalisePhone('98765 43210')).toBe('919876543210');
    expect(normalisePhone('098765-43210')).toBe('919876543210');
    expect(normalisePhone('+91 98765 43210')).toBe('919876543210');
    expect(normalisePhone('+971 50 123 4567')).toBe('971501234567');
    expect(normalisePhone('987654321')).toBeNull();
    expect(normalisePhone('98765432101')).toBeNull();
    expect(normalisePhone('+91 98765')).toBeNull();
  });

  it('fills templates and drops lines with nothing to say', () => {
    expect(renderTemplate('Hi {{customer}}\nUPI: {{upi}}\nBye', { customer: 'Priya', upi: '' })).toBe('Hi Priya\nBye');
    expect(renderTemplate('{{customer}}', { customer: '{{shop}} $&', shop: 'X' })).toBe('{{shop}} $&');
  });

  it('honours the newest STOP or START', () => {
    expect(hasOptedOut([{ body: 'stop.', timestamp: 2 }, { body: 'START', timestamp: 1 }])).toBe(true);
    expect(hasOptedOut([{ body: 'STOP', timestamp: 1 }, { body: 'start', timestamp: 2 }])).toBe(false);
    expect(hasOptedOut([{ body: 'please stop by the shop', timestamp: 1 }])).toBe(false);
  });

  it('sends each workspace through its own number only', async () => {
    const { service, calls } = setup();
    await service.sendBill('tenant-a', input);
    await service.sendBill('tenant-b', input);
    const sends = calls.filter(call => call.path.includes('/send-text'));
    expect(sends.map(call => call.path)).toEqual([
      '/sessions/id-tenant-tenant-a/messages/send-text', '/sessions/id-tenant-tenant-b/messages/send-text',
    ]);
    expect(sends[0].options.idempotencyKey).not.toBe(sends[1].options.idempotencyKey);
    expect(sends[0].options.body.chatId).toBe('919876543210@c.us');
  });

  it('refuses to use a session the gateway returned for another name', async () => {
    const { service, calls } = setup({ sessions: [ready('tenant-tenant-b')] });
    await expect(service.sendBill('tenant-a', input)).rejects.toThrow('not connected');
    expect(calls.some(call => call.path.includes('/send-'))).toBe(false);
  });

  it('repeats the key for a retry and changes it for a deliberate resend', async () => {
    const { service, calls } = setup();
    await service.sendBill('tenant-a', input);
    await service.sendBill('tenant-a', input);
    await service.sendBill('tenant-a', { ...input, attempt: 1 });
    const keys = calls.filter(call => call.path.includes('/send-')).map(call => call.options.idempotencyKey);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('does not message a customer who replied STOP', async () => {
    const { service, calls } = setup({ incoming: [{ body: 'STOP', timestamp: 5 }] });
    await expect(service.sendReminder('tenant-a', { ...input, kind: 'payment_reminder' })).rejects.toThrow('STOP');
    expect(calls.some(call => call.path.includes('/send-'))).toBe(false);
  });

  const unlinked = (name: string) => ({ ...ready(name), status: 'disconnected', phone: null, engineLoaded: false, connectedAt: '2026-12-24T18:02:13.972Z' });

  it('gives a different number its own session, with the shop messages', async () => {
    const { service, calls } = setup({ sessions: [unlinked('tenant-tenant-a')], templates: [{ id: 't', name: 'bill', body: 'Hi' }] });
    await service.connect('tenant-a', true);
    expect(calls.find(call => call.method === 'POST' && call.path === '/sessions')?.options.body.name).toBe('tenant-tenant-a--2');
    expect(calls.find(call => call.method === 'POST' && call.path.endsWith('--2/templates'))?.options.body).toEqual({ name: 'bill', body: 'Hi' });
    expect(calls.some(call => call.path === '/sessions/id-tenant-tenant-a--2/start')).toBe(true);
    // Pressed again before scanning: no third session.
    await service.connect('tenant-a', true);
    expect(calls.filter(call => call.method === 'POST' && call.path === '/sessions')).toHaveLength(1);
  });

  it('keeps the session, and so its limits, for the same number', async () => {
    const { service, calls } = setup({ sessions: [unlinked('tenant-tenant-a')] });
    await service.connect('tenant-a');
    expect(calls.some(call => call.method === 'POST' && call.path === '/sessions')).toBe(false);
    expect(calls.some(call => call.path === '/sessions/id-tenant-tenant-a/start')).toBe(true);
  });

  it('will not switch away from a connected number', async () => {
    const { service } = setup();
    await expect(service.connect('tenant-a', true)).rejects.toThrow('Disconnect');
  });

  it('sends from the newest number and honours a STOP sent to an earlier one', async () => {
    const sessions = [unlinked('tenant-tenant-a'), ready('tenant-tenant-a--10'), unlinked('tenant-tenant-a--9'), ready('tenant-tenant-a-other--11')];
    const first = setup({ sessions });
    await first.service.sendBill('tenant-a', input);
    expect(first.calls.find(call => call.path.includes('/send-'))?.path).toBe('/sessions/id-tenant-tenant-a--10/messages/send-text');
    const second = setup({ sessions, incoming: [{ body: 'STOP', timestamp: 5 }], stopOn: 'id-tenant-tenant-a' });
    await expect(second.service.sendBill('tenant-a', input)).rejects.toThrow('STOP');
  });

  it('puts the card above the text, and leaves it out when the text is too long for one', async () => {
    const card = 'iVBORw0KGgo=';
    const short = setup();
    await short.service.sendReminder('tenant-a', { ...input, kind: 'payment_reminder', image: card });
    const sent = short.calls.find(call => call.path.includes('/send-'))!;
    expect(sent.path).toContain('/send-image');
    expect(sent.options.body).toMatchObject({ base64: card, mimetype: 'image/png', caption: expect.stringContaining('*Payment reminder*') });
    const long = setup({ templates: [{ id: 't', name: 'payment_reminder', body: 'x'.repeat(1100) }] });
    await long.service.sendReminder('tenant-a', { ...input, kind: 'payment_reminder', image: card });
    expect(long.calls.find(call => call.path.includes('/send-'))?.path).toContain('/send-text');
  });

  it('is off for workspaces that are not listed', async () => {
    const { service, calls } = setup();
    await expect(service.status('tenant-c')).resolves.toEqual({ enabled: false, state: 'off' });
    await expect(service.sendBill('tenant-c', input)).rejects.toThrow('not switched on');
    delete process.env.WHATSAPP_TENANT_IDS;
    expect(service.enabledFor('tenant-a')).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it('returns delivery states only for the ids asked about, never the text', async () => {
    const { service } = setup({ outgoing: [
      { waMessageId: 'wa-1', status: 'read', body: 'bill' }, { waMessageId: 'private', status: 'read', body: 'family chat' },
    ] });
    await expect(service.messageStatuses('tenant-a', ['wa-1', 'gone'], 0)).resolves.toEqual({ statuses: { 'wa-1': 'read' } });
  });

  it('rejects unknown words in a template', async () => {
    const { service } = setup();
    await expect(service.saveTemplate('tenant-a', 'bill', 'Hi {{password}}')).rejects.toThrow('{{password}}');
  });

  it('never passes the gateway key failure on as a shop sign-out', () => {
    expect((toShopError(new GatewayError(401, '', 'bad key')) as any).getStatus()).toBe(503);
    expect((toShopError(new GatewayError(429, 'SEND_PACING_LIMITED', 'x', 7200)) as Error).message).toContain('about 2 hours');
  });
});
