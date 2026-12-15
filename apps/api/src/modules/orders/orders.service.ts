import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private attachCustomerAndInvoice<T extends { rawPayload?: any; customerName?: string | null; customerEmail?: string | null; customerPhone?: string | null }>(order: T) {
    const rawCustomer = order.rawPayload && typeof order.rawPayload === 'object' ? (order.rawPayload as any).customer : undefined;
    const customer = rawCustomer || {
      name: order.customerName || 'Website customer',
      email: order.customerEmail || undefined,
      phone: order.customerPhone || undefined,
    };
    return { ...order, customer, invoice: null };
  }

  async listOrders(tenantId: string, filter: any = {}) {
    const page = Math.max(1, Number.parseInt(String(filter?.page ?? '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(filter?.limit ?? '20'), 10) || 20));
    const { status, search } = filter || {};
    const skip = Math.max(0, (page - 1) * limit);

    const where: any = { tenantId };
    if (status) where.orderStatus = status;
    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: 'insensitive' } },
        { customerName: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { orderDate: 'desc' },
        include: {
          items: true,
          website: true,
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items: rows.map((row) => this.attachCustomerAndInvoice(row)), total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getOrderById(tenantId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId },
      include: {
        items: true,
        website: true,
      },
    });

    if (!order) throw new NotFoundException('Order not found');
    return this.attachCustomerAndInvoice(order);
  }

  async updateOrderStatus(
    tenantId: string,
    orderId: string,
    input: { orderStatus?: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'RETURNED'; paymentStatus?: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE' | 'FAILED' | 'REFUNDED' },
  ) {
    const existing = await this.prisma.order.findFirst({ where: { id: orderId, tenantId }, select: { id: true } });
    if (!existing) throw new NotFoundException('Order not found');
    const data: Prisma.OrderUpdateInput = {};
    if (input.orderStatus) data.orderStatus = input.orderStatus;
    if (input.paymentStatus) data.paymentStatus = input.paymentStatus;
    if (!Object.keys(data).length) throw new BadRequestException('Provide orderStatus or paymentStatus to update');
    const updated = await this.prisma.order.update({
      where: { id: existing.id },
      data,
      include: { items: true, website: true },
    });
    return this.attachCustomerAndInvoice(updated);
  }

  async generateInvoiceFromOrder(tenantId: string, orderId: string, _options?: { invoiceNumber?: string }) {
    const existing = await this.prisma.order.findFirst({ where: { id: orderId, tenantId }, select: { id: true, orderNumber: true } });
    if (!existing) throw new NotFoundException('Order not found');
    return { id: existing.id, orderNumber: existing.orderNumber, localOnly: true };
  }

  async deleteOrder(tenantId: string, orderId: string) {
    const existing = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId },
      select: { id: true, orderNumber: true, websiteId: true, externalOrderId: true },
    });
    if (!existing) throw new NotFoundException('Order not found');
    await this.prisma.order.delete({ where: { id: existing.id } });
    if (existing.websiteId) {
      await this.prisma.webhookEvent.deleteMany({
        where: {
          tenantId,
          websiteId: existing.websiteId,
          OR: [
            { externalEventId: existing.id },
            ...(existing.externalOrderId
              ? [
                  { idempotencyKey: `${existing.websiteId}:order-${existing.externalOrderId}-paid` },
                  { idempotencyKey: `${existing.websiteId}:order:${existing.externalOrderId}` },
                ]
              : []),
          ],
        },
      }).catch(() => undefined);
      const remaining = await this.prisma.order.count({
        where: { tenantId, websiteId: existing.websiteId },
      });
      await this.prisma.connectedWebsite.updateMany({
        where: { id: existing.websiteId, tenantId },
        data: { totalOrdersSynced: remaining },
      });
    }
    return { deleted: true, id: existing.id, orderNumber: existing.orderNumber };
  }

  /**
   * Drains website orders from Main DB once the POS has durably saved them
   * locally / synced them to the customer's Setting Cloud Postgres DB.
   * Keeps ConnectedWebsite.totalOrdersSynced intact as the lifetime counter.
   */
  async acknowledgeOrders(tenantId: string, orderIds: string[]) {
    const uniqueIds = Array.from(new Set(orderIds.map((id) => String(id || '').trim()).filter(Boolean)));
    if (!uniqueIds.length) return { acknowledged: 0, orderIds: [] };

    const existing = await this.prisma.order.findMany({
      where: { tenantId, id: { in: uniqueIds } },
      select: { id: true, websiteId: true, externalOrderId: true },
    });
    if (!existing.length) return { acknowledged: 0, orderIds: [] };

    const foundIds = existing.map((o) => o.id);
    const eventKeys = existing.flatMap((o) =>
      o.websiteId && o.externalOrderId
        ? [`${o.websiteId}:order-${o.externalOrderId}-paid`, `${o.websiteId}:order:${o.externalOrderId}`]
        : [],
    );

    await this.prisma.order.deleteMany({ where: { tenantId, id: { in: foundIds } } });
    if (this.prisma.webhookEvent?.deleteMany) {
      await this.prisma.webhookEvent
        .deleteMany({
          where: {
            tenantId,
            OR: [
              { externalEventId: { in: foundIds } },
              ...(eventKeys.length ? [{ idempotencyKey: { in: eventKeys } }] : []),
            ],
          },
        })
        .catch(() => undefined);
    }

    return { acknowledged: foundIds.length, orderIds: foundIds };
  }
}
