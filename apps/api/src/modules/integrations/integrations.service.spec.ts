import { createHmac } from 'crypto';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { json } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { WebsiteOrderSchema } from './integrations.schema';

describe('website order webhook', () => {
  it('accepts orders with or without SKU and keeps extra fields', () => {
    const valid = { eventId: 'evt-1', externalOrderId: 'order-1', currency: 'INR', customer: { name: 'Test', email: 't@example.com', state: 'Tamil Nadu' }, items: [{ sku: 'KNOWN', quantity: 1 }] };
    expect(WebsiteOrderSchema.safeParse(valid).success).toBe(true);
    const noSku = WebsiteOrderSchema.safeParse({ externalOrderId: 1042, items: [{ name: 'Red Velvet Cake 1kg', quantity: 1, unitPrice: '850' }], giftMessage: 'Happy birthday' });
    expect(noSku.success).toBe(true);
    expect((noSku as any).data).toMatchObject({ externalOrderId: '1042', currency: 'INR', giftMessage: 'Happy birthday' });
    expect(WebsiteOrderSchema.safeParse({ ...valid, items: [{ quantity: 1 }] }).success).toBe(false);
    expect(WebsiteOrderSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
  });

  it('saves an unmatched, no-SKU order with all details directly in the temporary relay inbox', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-test-secret';
    const created: any = {};
    const tx: any = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
      order: { create: jest.fn().mockImplementation(({ data }: any) => { created.order = data; return { id: 'order-1', orderNumber: data.orderNumber, items: [] }; }) },
      webhookEvent: { create: jest.fn() },
      connectedWebsite: { update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn() },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const service = new IntegrationsService(prisma, config);
    prisma.connectedWebsite.findFirst.mockResolvedValue({ id: 'website-a', tenantId: 'tenant-a', status: 'ACTIVE', webhookSecretEncrypted: (service as any).encryptSecret(secret) });
    const payload = WebsiteOrderSchema.parse({
      externalOrderId: 'W-77', orderNumber: '1077', paymentMethod: 'COD', deliveryDate: '2026-12-20', notes: 'Ring the bell',
      customer: { name: 'Priya', phone: '9876543210' },
      items: [{ name: 'Chocolate Truffle', variant: '1 kg', quantity: 2, unitPrice: 650 }],
      shipping: 50, discount: 100, giftMessage: 'Happy birthday',
    });
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.processWebhookOrder('website-a', signature, rawBody, payload);
    expect(result).toMatchObject({ status: 'ACCEPTED', orderId: 'order-1', invoiceId: null });
    expect(created.order.orderNumber).toBe('WEB-1077');
    expect(created.order.customerName).toBe('Priya');
    expect(created.order.customerPhone).toBe('9876543210');
    expect(Number(created.order.total)).toBe(1250); // 2 × 650 + 50 shipping − 100 discount
    expect(created.order.items.create[0]).toMatchObject({ name: 'Chocolate Truffle (1 kg)', quantity: 2 });
    expect(created.order.rawPayload).toMatchObject({ paymentMethod: 'COD', notes: 'Ring the bell', giftMessage: 'Happy birthday' });
  });

  it('ignores a correctly signed duplicate before opening a financial transaction', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-test-secret';
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn() },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue({ externalEventId: 'existing-order' }) },
      $transaction: jest.fn(),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const service = new IntegrationsService(prisma, config);
    prisma.connectedWebsite.findFirst.mockResolvedValue({ id: 'website-a', tenantId: 'tenant-a', status: 'ACTIVE', webhookSecretEncrypted: (service as any).encryptSecret(secret) });
    const payload = { eventId: 'event-a', externalOrderId: 'external-a', currency: 'INR', customer: { name: 'Customer', email: 'c@example.com', state: 'Tamil Nadu' }, items: [{ sku: 'SKU-1', quantity: 1 }] };
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    await expect(service.processWebhookOrder('website-a', signature, rawBody, payload)).resolves.toEqual({ status: 'DUPLICATE_IGNORED', orderId: 'existing-order' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('verifies a signed ping and marks the website connection as CONNECTED', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-ping-secret';
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), findMany: jest.fn(), update: jest.fn().mockResolvedValue({}) },
      webhookEvent: { findMany: jest.fn().mockResolvedValue([]) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : 'https://api.example.com') };
    const service = new IntegrationsService(prisma, config);
    const encrypted = (service as any).encryptSecret(secret);

    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-ping',
      tenantId: 'tenant-a',
      name: 'The Chocolate Mine',
      domain: 'thechocolatemine.in',
      status: 'ACTIVE',
      webhookSecretEncrypted: encrypted,
    });

    const rawBody = Buffer.from(JSON.stringify({ ping: true }));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.verifyWebhookPing('website-ping', signature, rawBody);

    expect(result).toMatchObject({
      status: 'CONNECTED',
      connected: true,
      websiteId: 'website-ping',
      domain: 'thechocolatemine.in',
    });
    expect(prisma.connectedWebsite.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'website-ping' },
      data: expect.objectContaining({ lastSyncAt: expect.any(Date) }),
    }));
  });

  it('reports AWAITING_SIGNAL before any ping or order, and ERROR when failures exist without sync', async () => {
    const prisma: any = {
      connectedWebsite: { findMany: jest.fn() },
      webhookEvent: { findMany: jest.fn() },
    };
    const config: any = { get: jest.fn(() => 'https://api.example.com') };
    const service = new IntegrationsService(prisma, config);

    prisma.connectedWebsite.findMany.mockResolvedValue([
      {
        id: 'w-awaiting',
        name: 'Store A',
        domain: 'a.example.com',
        platform: 'CUSTOM',
        status: 'ACTIVE',
        lastSyncAt: null,
        lastWebhookAt: null,
        failedEventsCount: 0,
        totalOrdersSynced: 0,
        createdAt: new Date('2026-12-13T00:00:00Z'),
      },
      {
        id: 'w-error',
        name: 'Store B',
        domain: 'b.example.com',
        platform: 'CUSTOM',
        status: 'ACTIVE',
        lastSyncAt: null,
        lastWebhookAt: null,
        failedEventsCount: 1,
        totalOrdersSynced: 0,
        createdAt: new Date('2026-12-13T00:00:00Z'),
      },
    ]);
    prisma.webhookEvent.findMany.mockResolvedValue([
      { websiteId: 'w-error', errorMessage: 'SKU TEST is not mapped to an active workspace product', createdAt: new Date('2026-12-13T01:00:00Z') },
    ]);

    const list = await service.listWebsites('tenant-a');
    expect(list[0].connectionState).toBe('AWAITING_SIGNAL');
    expect(list[0].pingUrl).toBe('https://api.example.com/api/v1/integrations/webhooks/w-awaiting/ping');
    expect(list[1].connectionState).toBe('ERROR');
    expect(list[1].lastError).toBe('SKU TEST is not mapped to an active workspace product');
  });

  it('populates request.rawBody over HTTP for signed /ping and order webhook requests', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-http-secret';
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn().mockResolvedValue({}) },
      webhookEvent: {
        findUnique: jest.fn().mockResolvedValue({ externalEventId: 'order-http-1' }),
        create: jest.fn().mockResolvedValue({}),
      },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : 'http://127.0.0.1:4000') };
    const service = new IntegrationsService(prisma, config);
    const encrypted = (service as any).encryptSecret(secret);

    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-http',
      tenantId: 'tenant-a',
      name: 'The Chocolate Mine',
      domain: 'thechocolatemine.in',
      status: 'ACTIVE',
      webhookSecretEncrypted: encrypted,
    });

    const moduleRef = await Test.createTestingModule({
      controllers: [IntegrationsController],
      providers: [
        { provide: IntegrationsService, useValue: service },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    const app = moduleRef.createNestApplication({ rawBody: true });
    app.use(
      json({
        limit: '10mb',
        verify: (req: any, _res, buf) => {
          req.rawBody = buf;
        },
      }),
    );
    await app.listen(0);
    const baseUrl = await app.getUrl();

    try {
      const pingBody = JSON.stringify({ ping: true });
      const pingSig = `sha256=${createHmac('sha256', secret).update(pingBody).digest('hex')}`;
      const pingRes = await fetch(`${baseUrl}/api/v1/integrations/webhooks/website-http/ping`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-billpilot-signature': pingSig },
        body: pingBody,
      });
      expect(pingRes.status).toBe(201);
      await expect(pingRes.json()).resolves.toMatchObject({
        status: 'CONNECTED',
        connected: true,
        websiteId: 'website-http',
      });

      const orderBody = JSON.stringify({
        eventId: 'evt-http-1',
        externalOrderId: 'TCM-2026-0045',
        currency: 'INR',
        customer: { name: 'Customer', email: 'c@example.com', state: 'Tamil Nadu' },
        items: [{ sku: 'CM-CAKE-CHOCO-500G', quantity: 1 }],
      });
      const orderSig = `sha256=${createHmac('sha256', secret).update(orderBody).digest('hex')}`;
      const orderRes = await fetch(`${baseUrl}/api/v1/integrations/webhooks/website-http`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-billpilot-signature': orderSig },
        body: orderBody,
      });
      expect(orderRes.status).toBe(201);
      await expect(orderRes.json()).resolves.toEqual({
        status: 'DUPLICATE_IGNORED',
        orderId: 'order-http-1',
      });
    } finally {
      await app.close();
    }
  });

  it('handles tax-inclusive pricing, delivery + convenience fee, and PAID status cleanly', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-paid-secret';
    const captured: any = {};
    const tx: any = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
      order: {
        create: jest.fn().mockImplementation(({ data }: any) => {
          captured.order = data;
          return { id: 'order-paid-1', orderNumber: data.orderNumber, items: data.items.create };
        }),
      },
      webhookEvent: { create: jest.fn() },
      connectedWebsite: { update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn() },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const service = new IntegrationsService(prisma, config);
    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-paid',
      tenantId: 'tenant-a',
      name: 'The Chocolate Mine',
      domain: 'thechocolatemine.in',
      status: 'ACTIVE',
      webhookSecretEncrypted: (service as any).encryptSecret(secret),
    });

    const payload = WebsiteOrderSchema.parse({
      externalOrderId: 'TCM-2026-0046',
      orderNumber: 'TCM-2026-0046',
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
      taxInclusive: true,
      customer: { name: 'Priya', phone: '9876543210', state: 'Tamil Nadu' },
      items: [{ sku: 'CM-CAKE-CHOCO-TRUFFLE-CHOCOLATE-500G', name: 'Choco truffle (500g)', quantity: 1, unitPrice: 670, taxRate: 5, taxInclusive: true }],
      shipping: 32,
      convenienceFee: 17,
    });
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.processWebhookOrder('website-paid', signature, rawBody, payload);

    expect(result).toMatchObject({ status: 'ACCEPTED', orderId: 'order-paid-1', invoiceId: null });
    expect(Number(captured.order.subtotal)).toBe(638.1);
    expect(Number(captured.order.taxTotal)).toBe(31.9);
    expect(Number(captured.order.shippingTotal)).toBe(49);
    expect(Number(captured.order.total)).toBe(719);
    expect(captured.order.paymentStatus).toBe('PAID');
  });

  it('handles multiple products with inclusive GST, delivery, convenience fee, and PAID status', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-multi-secret';
    const captured: any = {};
    const tx: any = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
      order: {
        create: jest.fn().mockImplementation(({ data }: any) => {
          captured.order = data;
          return { id: 'order-multi-1', orderNumber: data.orderNumber, items: data.items.create };
        }),
      },
      webhookEvent: { create: jest.fn() },
      connectedWebsite: { update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn() },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const service = new IntegrationsService(prisma, config);
    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-multi',
      tenantId: 'tenant-a',
      name: 'The Chocolate Mine',
      domain: 'thechocolatemine.in',
      status: 'ACTIVE',
      webhookSecretEncrypted: (service as any).encryptSecret(secret),
    });

    const payload = WebsiteOrderSchema.parse({
      externalOrderId: 'TCM-2026-0051',
      orderNumber: 'TCM-2026-0051',
      paymentMethod: 'Razorpay',
      paymentStatus: 'PAID',
      taxInclusive: true,
      customer: { name: 'Priya', phone: '9876543210', state: 'Tamil Nadu', pincode: '641001' },
      items: [
        { sku: 'CM-XMAS-PLUM-CAKE-TIN-250G', name: 'Plum cake tin (250g)', quantity: 1, unitPrice: 360, taxRate: 5, taxInclusive: true, hsnCode: '1905' },
        { sku: 'CM-CAKE-CHOCO-TRUFFLE-CHOCOLATE-500G', name: 'Choco truffle (500g)', quantity: 2, unitPrice: 670, taxRate: 5, taxInclusive: true, hsnCode: '1905' },
      ],
      shipping: 35,
      convenienceFee: 43,
    });
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.processWebhookOrder('website-multi', signature, rawBody, payload);

    expect(result).toMatchObject({ status: 'ACCEPTED', orderId: 'order-multi-1', invoiceId: null });
    // 360 + 2*670 = 1700 product gross; 1700 @ 5% inclusive => taxable 1619.05 + tax 80.95; + 35 delivery + 43 convenienceFee = 1778
    expect(Number(captured.order.subtotal)).toBe(1619.05);
    expect(Number(captured.order.taxTotal)).toBe(80.95);
    expect(Number(captured.order.shippingTotal)).toBe(78);
    expect(Number(captured.order.total)).toBe(1778);
    expect(captured.order.orderNumber).toBe('WEB-TCM-2026-0051');
    expect(captured.order.paymentStatus).toBe('PAID');
  });

  it('maps webhook alias fields (price, deliveryCharge, convenience_fee, isPaid) and uses WEB-{externalOrderId}', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-test-secret';
    const created: any = {};
    const tx: any = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
      order: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }: any) => { created.order = data; return { id: 'order-alias-1', orderNumber: data.orderNumber, items: [] }; }),
      },
      webhookEvent: { create: jest.fn() },
      connectedWebsite: { update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn() },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
      order: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const service = new IntegrationsService(prisma, config);
    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-alias',
      tenantId: 'tenant-a',
      status: 'ACTIVE',
      webhookSecretEncrypted: (service as any).encryptSecret(secret),
    });

    const payload = WebsiteOrderSchema.parse({
      externalOrderId: 'TCM-9001',
      payment_method: 'ONLINE',
      isPaid: true,
      taxInclusive: true,
      deliverySlot: '10:00 AM - 12:00 PM',
      customer: { name: 'Kavin', phone: '9150670077' },
      items: [{ sku: 'CM-CAKE-VANCHO-500G', productName: 'Vancho Cake', quantity: 1, price: 830, taxRate: 5, taxInclusive: true }],
      deliveryCharge: 57,
      convenience_fee: 21,
    });
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.processWebhookOrder('website-alias', signature, rawBody, payload);

    expect(result).toMatchObject({ status: 'ACCEPTED', orderId: 'order-alias-1' });
    expect(created.order.orderNumber).toBe('WEB-TCM-9001');
    expect(created.order.paymentStatus).toBe('PAID');
    expect(Number(created.order.shippingTotal)).toBe(78);
    expect(Number(created.order.total)).toBe(908);
    expect(created.order.rawPayload).toMatchObject({
      convenienceFee: 21,
      deliveryCharge: 57,
      deliverySlot: '10:00 AM - 12:00 PM',
      paymentMethod: 'ONLINE',
    });
  });

  describe('failed orders', () => {
    const secret = 'whsec-test-secret';
    const run = async (body: any, options: { existing?: any } = {}) => {
      const saved: any = {};
      const tx: any = {
        tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
        order: { create: jest.fn().mockImplementation(({ data }: any) => { saved.created = data; return { id: 'o', orderNumber: data.orderNumber, items: [] }; }) },
        webhookEvent: { create: jest.fn() }, connectedWebsite: { update: jest.fn() }, auditLog: { create: jest.fn() },
      };
      const prisma: any = {
        connectedWebsite: { findFirst: jest.fn(), update: jest.fn().mockResolvedValue({}) },
        webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
        order: { findFirst: jest.fn().mockResolvedValue(options.existing || null), update: jest.fn().mockImplementation(({ data }: any) => { saved.updated = data; return data; }) },
        $transaction: jest.fn((fn: any) => fn(tx)),
      };
      const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? 'ab'.repeat(32) : undefined) };
      const service = new IntegrationsService(prisma, config);
      prisma.connectedWebsite.findFirst.mockResolvedValue({
        id: 'w', tenantId: 't', status: 'ACTIVE', webhookSecretEncrypted: (service as any).encryptSecret(secret),
      });
      const payload = WebsiteOrderSchema.parse(body);
      const rawBody = Buffer.from(JSON.stringify(payload));
      await service.processWebhookOrder('w', `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`, rawBody, payload);
      return saved;
    };
    const order = { externalOrderId: 'F-1', customer: { name: 'A', phone: '9000000001' }, items: [{ name: 'Cake', quantity: 1, unitPrice: 500 }] };

    it.each([
      [{ status: 'FAILED' }, 'PENDING', 'FAILED'],
      [{ orderStatus: 'payment_failed', paymentStatus: 'PENDING' }, 'PENDING', 'FAILED'],
      [{ paymentStatus: 'declined' }, 'PENDING', 'FAILED'],
      [{ orderStatus: 'failed', paymentStatus: 'PAID' }, 'CONFIRMED', 'PAID'],
      [{ orderStatus: 'DELIVERY_FAILED' }, 'CONFIRMED', 'PENDING'],
      [{}, 'CONFIRMED', 'PENDING'],
    ])('stores %j as %s / %s', async (status, orderStatus, paymentStatus) => {
      const { created } = await run({ ...order, ...status });
      expect(created).toMatchObject({ orderStatus, paymentStatus, customerPhone: '9000000001' });
      expect(Number(created.total)).toBe(500);
    });

    it('becomes a normal order when the website accepts or is paid for it later', async () => {
      const existing = { id: 'o', orderStatus: 'PENDING', paymentStatus: 'FAILED', rawPayload: {} };
      const update = { externalOrderId: 'F-1', eventType: 'order.status_updated' };
      expect((await run({ ...update, orderStatus: 'CONFIRMED' }, { existing })).updated).toMatchObject({ orderStatus: 'CONFIRMED', paymentStatus: 'PENDING' });
      expect((await run({ ...update, paymentStatus: 'PAID' }, { existing })).updated).toMatchObject({ paymentStatus: 'PAID' });
      expect((await run({ ...update, orderStatus: 'CONFIRMED' }, { existing: { ...existing, paymentStatus: 'PAID' } })).updated.paymentStatus).toBeUndefined();
    });

    it('never applies a default of PAID to a failed order', () => {
      const { mapIncomingWebhookOrder } = jest.requireActual('./webhook-mapper');
      const config = { webhook: { billingRules: { defaultPaymentStatus: 'PAID' } } };
      expect(mapIncomingWebhookOrder({ ...order, status: 'failed' }, config).paymentStatus).toBe('FAILED');
    });
  });

  it('queues an order.status_updated WebhookEvent when the order was already drained to local POS', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-test-secret';
    const createdEvents: any[] = [];
    const tx: any = {
      webhookEvent: { create: jest.fn().mockImplementation(({ data }: any) => { createdEvents.push(data); return data; }) },
      connectedWebsite: { update: jest.fn() },
    };
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn().mockResolvedValue({}) },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null), create: tx.webhookEvent.create },
      order: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const service = new IntegrationsService(prisma, config);
    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-status',
      tenantId: 'tenant-a',
      status: 'ACTIVE',
      webhookSecretEncrypted: (service as any).encryptSecret(secret),
    });

    const payload = WebsiteOrderSchema.parse({
      eventType: 'order.status_updated',
      externalOrderId: 'TCM-9001',
      orderStatus: 'OUT_FOR_DELIVERY',
      paymentStatus: 'PAID',
    });
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.processWebhookOrder('website-status', signature, rawBody, payload);

    expect(result).toMatchObject({ status: 'STATUS_QUEUED_FOR_POS' });
    expect(createdEvents[0]).toMatchObject({
      eventType: 'order.status_updated',
      status: 'PENDING',
    });
  });

  it('parses raw MongoDB e-commerce JSON (address.*, gst inclusive, unpriced item with subtotal) accurately', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-test-secret';
    const captured: any = {};
    const tx: any = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
      order: { create: jest.fn().mockImplementation(({ data }: any) => { captured.order = data; return { id: 'order-mongo-1', orderNumber: data.orderNumber, items: data.items.create }; }) },
      webhookEvent: { create: jest.fn() },
      connectedWebsite: { update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn() },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
      order: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const service = new IntegrationsService(prisma, config);
    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-mongo',
      tenantId: 'tenant-a',
      status: 'ACTIVE',
      webhookSecretEncrypted: (service as any).encryptSecret(secret),
      tenant: {
        currency: 'INR',
        appConfig: {
          category: 'bakery',
          features: {},
          webhook: {
            preset: 'mongodb-ecommerce',
            billingRules: { defaultGstRate: 5, taxInclusiveByDefault: true, convenienceFeePercent: 2.5, defaultPaymentStatus: 'PAID', defaultPaymentMethod: 'ONLINE' },
          },
        },
      },
    });

    const payload = WebsiteOrderSchema.parse({
      _id: '6b216fd03a07d17ebc36f76b',
      orderNumber: 'TCM-2026-0047',
      deliveryDate: '2026-12-15T18:30:00.000+00:00',
      deliverySlot: '10:00 AM – 12:00 PM',
      items: [{ sku: 'CM-CAKE-VANCHO-500G', quantity: 1 }],
      subtotal: 830,
      discount: 0,
      deliveryCharge: 50,
      convenienceFee: 21,
      gst: 'Inclusive on product price',
      total: 901,
      paymentMethod: 'ONLINE',
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
      address: {
        fullName: 'The Chocolate Mine',
        phone: '9150670077',
        houseNo: 'sa',
        street: 'Mettupalayam Rd',
        landmark: 'as',
        city: 'Coimbatore',
        pincode: '641001',
      },
    });
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.processWebhookOrder('website-mongo', signature, rawBody, payload);

    expect(result).toMatchObject({ status: 'ACCEPTED', orderId: 'order-mongo-1' });
    expect(captured.order.orderNumber).toBe('WEB-TCM-2026-0047');
    expect(captured.order.customerName).toBe('The Chocolate Mine');
    expect(captured.order.customerPhone).toBe('9150670077');
    expect(captured.order.paymentStatus).toBe('PAID');
    expect(captured.order.orderStatus).toBe('CONFIRMED');
    expect(Number(captured.order.subtotal)).toBe(790.48);
    expect(Number(captured.order.taxTotal)).toBe(39.52);
    expect(Number(captured.order.shippingTotal)).toBe(71);
    expect(Number(captured.order.total)).toBe(901);
    expect(Number(captured.order.items.create[0].total)).toBe(830);
    expect(captured.order.rawPayload).toMatchObject({
      deliveryCharge: 50,
      convenienceFee: 21,
      deliverySlot: '10:00 AM – 12:00 PM',
      paymentMethod: 'ONLINE',
    });
  });

  it('resets connected website order & failure counters via resetWebsiteCounter', async () => {
    const prisma: any = {
      connectedWebsite: {
        findFirst: jest.fn().mockResolvedValue({ id: 'site-1', tenantId: 'tenant-a' }),
        update: jest.fn().mockResolvedValue({ id: 'site-1', totalOrdersSynced: 0, failedEventsCount: 0 }),
      },
      webhookEvent: { deleteMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    const config: any = { get: jest.fn() };
    const service = new IntegrationsService(prisma, config);
    await expect(service.resetWebsiteCounter('tenant-a', 'site-1')).resolves.toEqual({
      success: true,
      websiteId: 'site-1',
      totalOrdersSynced: 0,
      failedEventsCount: 0,
    });
  });

  it('preserves exact website totals (610 + 76 + 15 = 701) when gst is "Inclusive on product price" and emits real-time event', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-test-secret';
    const captured: any = {};
    const emitted: any[] = [];
    const tx: any = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
      order: { create: jest.fn().mockImplementation(({ data }: any) => { captured.order = data; return { id: 'order-exact-1', orderNumber: data.orderNumber, items: data.items.create }; }) },
      webhookEvent: { create: jest.fn() },
      connectedWebsite: { update: jest.fn() },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = {
      connectedWebsite: { findFirst: jest.fn(), update: jest.fn() },
      webhookEvent: { findUnique: jest.fn().mockResolvedValue(null) },
      order: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(tx)),
    };
    const config: any = { get: jest.fn((key: string) => key === 'INTEGRATION_ENCRYPTION_KEY' ? secretKey : undefined) };
    const ordersEvents: any = { emitOrderEvent: jest.fn((tenantId: string, evt: any) => emitted.push({ tenantId, evt })) };
    const service = new IntegrationsService(prisma, config, ordersEvents);
    prisma.connectedWebsite.findFirst.mockResolvedValue({
      id: 'website-exact',
      tenantId: 'tenant-a',
      status: 'ACTIVE',
      webhookSecretEncrypted: (service as any).encryptSecret(secret),
      tenant: { currency: 'INR', appConfig: { category: 'bakery', features: {}, webhook: { preset: 'mongodb-ecommerce', billingRules: { taxInclusiveByDefault: true } } } },
    });

    const payload = WebsiteOrderSchema.parse({
      _id: '6b212c13631b3aa7fdac9115',
      deliveryDate: '2026-12-15T18:30:00.000+00:00',
      deliverySlot: '8:00 PM – 10:00 PM',
      items: [{ sku: 'CM-CAKE-500G', quantity: 1 }],
      subtotal: 610,
      discount: 0,
      deliveryCharge: 76,
      convenienceFee: 15,
      gst: 'Inclusive on product price',
      total: 701,
      paymentMethod: 'ONLINE',
      paymentStatus: 'paid',
      orderStatus: 'confirmed',
    });
    const rawBody = Buffer.from(JSON.stringify(payload));
    const signature = `sha256=${createHmac('sha256', secret).update(rawBody).digest('hex')}`;
    const result = await service.processWebhookOrder('website-exact', signature, rawBody, payload);

    expect(result).toMatchObject({ status: 'ACCEPTED', orderId: 'order-exact-1' });
    expect(Number(captured.order.subtotal)).toBe(610);
    expect(Number(captured.order.taxTotal)).toBe(0);
    expect(Number(captured.order.shippingTotal)).toBe(91);
    expect(Number(captured.order.total)).toBe(701);
    expect(Number(captured.order.items.create[0].unitPrice)).toBe(610);
    expect(captured.order.paymentStatus).toBe('PAID');
    expect(captured.order.orderStatus).toBe('CONFIRMED');
    expect(emitted).toHaveLength(1);
    expect(emitted[0]).toMatchObject({
      tenantId: 'tenant-a',
      evt: expect.objectContaining({ type: 'order.created', orderId: 'order-exact-1', orderStatus: 'CONFIRMED', paymentStatus: 'PAID' }),
    });
  });
});
