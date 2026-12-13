import { createHmac } from 'crypto';
import { Test } from '@nestjs/testing';
import { json } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { IntegrationsController } from './integrations.controller';
import { IntegrationsService } from './integrations.service';
import { WebsiteOrderSchema } from './integrations.schema';

describe('website order webhook', () => {
  it('validates external order structure and rejects a missing mapped SKU', () => {
    const valid = { eventId: 'evt-1', externalOrderId: 'order-1', currency: 'INR', customer: { name: 'Test', email: 't@example.com', state: 'Tamil Nadu' }, items: [{ sku: 'KNOWN', quantity: 1 }] };
    expect(WebsiteOrderSchema.safeParse(valid).success).toBe(true);
    expect(WebsiteOrderSchema.safeParse({ ...valid, items: [{ sku: '', quantity: 0 }] }).success).toBe(false);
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
});
