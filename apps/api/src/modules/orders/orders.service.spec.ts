import { Prisma } from '@prisma/client';
import { OrdersService } from './orders.service';

describe('order invoice generation', () => {
  it('allocates a unique sequence value and stores decimal tax splits in the workspace currency', async () => {
    const order: any = { id: 'order-a', tenantId: 'tenant-a', invoiceId: null, customerId: 'customer-a', currency: 'INR', subtotal: new Prisma.Decimal('100'), taxTotal: new Prisma.Decimal('18'), shippingTotal: new Prisma.Decimal('0'), discountTotal: new Prisma.Decimal('0'), total: new Prisma.Decimal('118'), paymentStatus: 'PENDING', items: [{ productId: 'product-a', name: 'Consulting', sku: 'SVC', quantity: 1, unitPrice: new Prisma.Decimal('100'), discount: new Prisma.Decimal('0'), taxRate: new Prisma.Decimal('18'), taxAmount: new Prisma.Decimal('18'), total: new Prisma.Decimal('118') }] };
    const tx: any = {
      order: { findFirst: jest.fn().mockResolvedValue(order), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      businessProfile: { update: jest.fn().mockResolvedValue({ invoicePrefix: 'INV-', invoiceNextNumber: 101 }), findUnique: jest.fn().mockResolvedValue({ legalName: 'Acme', email: 'billing@acme.test', phone: '+911234567890', streetAddress: '1 Main Road', city: 'Chennai', state: 'Tamil Nadu', postalCode: '600001' }) },
      invoice: { create: jest.fn().mockResolvedValue({ id: 'invoice-a', invoiceNumber: 'INV-100', currency: 'INR' }) },
      auditLog: { create: jest.fn() },
    };
    const prisma: any = { $transaction: jest.fn((callback) => callback(tx)) };
    const service = new OrdersService(prisma);
    await service.generateInvoiceFromOrder('tenant-a', 'order-a');
    const invoice = tx.invoice.create.mock.calls[0][0].data;
    expect(invoice.invoiceNumber).toBe('INV-100');
    expect(invoice.currency).toBe('INR');
    expect(invoice.cgstTotal.toFixed(2)).toBe('9.00');
    expect(invoice.sgstTotal.toFixed(2)).toBe('9.00');
    expect(tx.order.updateMany).toHaveBeenCalledWith({ where: { id: 'order-a', tenantId: 'tenant-a', invoiceId: null }, data: { invoiceId: 'invoice-a' } });
  });

  it('uses the POS bill number when it is free, without advancing the cloud series', async () => {
    const order: any = { id: 'order-b', tenantId: 'tenant-a', invoiceId: null, customerId: null, currency: 'INR', subtotal: new Prisma.Decimal('100'), taxTotal: new Prisma.Decimal('0'), shippingTotal: new Prisma.Decimal('0'), discountTotal: new Prisma.Decimal('0'), total: new Prisma.Decimal('100'), paymentStatus: 'PAID', items: [] };
    const tx: any = {
      order: { findFirst: jest.fn().mockResolvedValue(order), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      businessProfile: { update: jest.fn(), findUnique: jest.fn().mockResolvedValue({ legalName: 'Acme', email: 'a@b.c', phone: '1', streetAddress: '1', city: 'C', state: 'TN', postalCode: '6' }) },
      invoice: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'invoice-b', invoiceNumber: '2050' }) },
      auditLog: { create: jest.fn() },
    };
    const service = new OrdersService({ $transaction: jest.fn((callback) => callback(tx)) } as any);
    await service.generateInvoiceFromOrder('tenant-a', 'order-b', { invoiceNumber: '2050' });
    expect(tx.invoice.create.mock.calls[0][0].data.invoiceNumber).toBe('2050');
    expect(tx.businessProfile.update).not.toHaveBeenCalled();
  });

  it('returns the existing invoice on retries', async () => {
    const linked = { id: 'invoice-a' };
    const tx: any = { order: { findFirst: jest.fn().mockResolvedValue({ id: 'order-a', invoiceId: 'invoice-a', invoice: linked }) } };
    const service = new OrdersService({ $transaction: jest.fn((callback) => callback(tx)) } as any);
    await expect(service.generateInvoiceFromOrder('tenant-a', 'order-a')).resolves.toBe(linked);
  });

  it('updates website order status and payment status within the tenant', async () => {
    const updated = { id: 'order-a', orderStatus: 'DELIVERED', paymentStatus: 'PAID' };
    const prisma: any = {
      order: {
        findFirst: jest.fn().mockResolvedValue({ id: 'order-a' }),
        update: jest.fn().mockResolvedValue(updated),
      },
    };
    const service = new OrdersService(prisma);
    await expect(service.updateOrderStatus('tenant-a', 'order-a', { orderStatus: 'DELIVERED', paymentStatus: 'PAID' })).resolves.toBe(updated);
    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 'order-a' },
      data: { orderStatus: 'DELIVERED', paymentStatus: 'PAID' },
      include: { customer: true, items: true, website: true, invoice: true },
    });
  });
});
