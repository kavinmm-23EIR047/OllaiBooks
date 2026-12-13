import { createHmac } from 'crypto';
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

  it('saves an unmatched, no-SKU order with all details even when the business profile is incomplete', async () => {
    const secretKey = 'ab'.repeat(32);
    const secret = 'whsec-test-secret';
    const created: any = {};
    const tx: any = {
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ currency: 'INR' }) },
      businessProfile: { findUnique: jest.fn().mockResolvedValue(null), update: jest.fn() },
      product: { findFirst: jest.fn().mockResolvedValue(null) },
      customer: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockImplementation(({ data }: any) => ({ id: 'cust-1', ...data })) },
      order: { create: jest.fn().mockImplementation(({ data }: any) => { created.order = data; return { id: 'order-1', items: [] }; }) },
      invoice: { create: jest.fn() },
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
    expect(tx.invoice.create).not.toHaveBeenCalled();
    expect(created.order.orderNumber).toBe('WEB-1077');
    expect(Number(created.order.total)).toBe(1250); // 2 × 650 + 50 shipping − 100 discount
    expect(created.order.items.create[0]).toMatchObject({ productId: null, name: 'Chocolate Truffle (1 kg)', quantity: 2 });
    expect(created.order.rawPayload).toMatchObject({ paymentMethod: 'COD', notes: 'Ring the bell', giftMessage: 'Happy birthday', unmatchedItems: ['Chocolate Truffle (1 kg)'] });
    expect(created.order.rawPayload.warnings.join(' ')).toMatch(/Business profile is incomplete/);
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
});
