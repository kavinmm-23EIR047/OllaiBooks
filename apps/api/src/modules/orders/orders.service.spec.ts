import { OrdersService } from './orders.service';

describe('orders inbox service', () => {
  it('attaches customer object from rawPayload when listing temporary inbox orders', async () => {
    const prisma: any = {
      order: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'order-1',
            orderNumber: 'WEB-101',
            customerName: 'Priya',
            customerEmail: 'priya@example.com',
            customerPhone: '9876543210',
            rawPayload: { customer: { name: 'Priya', phone: '9876543210', address: '12 Main Rd' } },
            items: [],
            website: { name: 'The Chocolate Mine', domain: 'thechocolatemine.in' },
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
      webhookEvent: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'evt-status-1',
            websiteId: 'site-1',
            payload: { externalOrderId: '101', orderStatus: 'OUT_FOR_DELIVERY', paymentStatus: 'PAID' },
            receivedAt: new Date('2026-12-15T10:00:00Z'),
          },
        ]),
      },
    };
    const service = new OrdersService(prisma);
    const res = await service.listOrders('tenant-a', { limit: 100 });
    expect(res.total).toBe(1);
    expect(res.items[0].customer).toEqual({ name: 'Priya', phone: '9876543210', address: '12 Main Rd' });
    expect(res.items[0].invoice).toBeNull();
    expect(res.statusUpdates).toEqual([
      expect.objectContaining({
        eventId: 'evt-status-1',
        externalOrderId: '101',
        orderStatus: 'OUT_FOR_DELIVERY',
        paymentStatus: 'PAID',
      }),
    ]);
  });

  it('returns localOnly stub for legacy generateInvoiceFromOrder endpoint', async () => {
    const prisma: any = {
      order: { findFirst: jest.fn().mockResolvedValue({ id: 'order-a', orderNumber: 'WEB-100' }) },
    };
    const service = new OrdersService(prisma);
    await expect(service.generateInvoiceFromOrder('tenant-a', 'order-a')).resolves.toEqual({
      id: 'order-a',
      orderNumber: 'WEB-100',
      localOnly: true,
    });
  });

  it('updates website order status and payment status within the tenant', async () => {
    const updated = { id: 'order-a', orderStatus: 'DELIVERED', paymentStatus: 'PAID', customerName: 'Priya', rawPayload: null };
    const prisma: any = {
      order: {
        findFirst: jest.fn().mockResolvedValue({ id: 'order-a' }),
        update: jest.fn().mockResolvedValue(updated),
      },
    };
    const service = new OrdersService(prisma);
    await expect(service.updateOrderStatus('tenant-a', 'order-a', { orderStatus: 'DELIVERED', paymentStatus: 'PAID' })).resolves.toMatchObject({
      id: 'order-a',
      orderStatus: 'DELIVERED',
      paymentStatus: 'PAID',
      customer: { name: 'Priya' },
      invoice: null,
    });
    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 'order-a' },
      data: { orderStatus: 'DELIVERED', paymentStatus: 'PAID' },
      include: { items: true, website: true },
    });
  });

  it('acknowledges and drains delivered website orders from Main DB without resetting site counters', async () => {
    const prisma: any = {
      order: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'order-1', websiteId: 'site-1', externalOrderId: 'EXT-10' },
        ]),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      webhookEvent: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      connectedWebsite: { updateMany: jest.fn() },
    };
    const service = new OrdersService(prisma);
    const res = await service.acknowledgeOrders('tenant-a', ['order-1', 'order-1'], ['evt-status-1']);
    expect(res).toEqual({ acknowledged: 1, orderIds: ['order-1'], clearedStatusEvents: 1 });
    expect(prisma.order.deleteMany).toHaveBeenCalledWith({ where: { tenantId: 'tenant-a', id: { in: ['order-1'] } } });
    expect(prisma.webhookEvent.deleteMany).toHaveBeenCalledTimes(2);
    expect(prisma.connectedWebsite.updateMany).not.toHaveBeenCalled();
  });
});
