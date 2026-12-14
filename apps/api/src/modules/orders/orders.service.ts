import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { AutomationsService } from '../automations/automations.service';
import { generateInvoiceFromOrderTx } from './order-invoice.helper';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly automations?: AutomationsService,
  ) {}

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
        { customer: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { orderDate: 'desc' },
        include: {
          customer: true,
          items: { include: { product: { select: { hsnCode: true } } } },
          website: true,
          invoice: true,
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getOrderById(tenantId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, tenantId },
      include: {
        customer: true,
        items: { include: { product: { select: { hsnCode: true } } } },
        website: true,
        invoice: true,
      },
    });

    if (!order) throw new NotFoundException('Order not found');
    return order;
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
      include: { customer: true, items: true, website: true, invoice: true },
    });
    if (input.orderStatus === 'CONFIRMED') {
      await this.automations
        ?.dispatchTrigger(tenantId, 'ORDER_CONFIRMED', {
          orderId: updated.id,
          invoiceId: updated.invoiceId ?? undefined,
          customerId: updated.customerId ?? undefined,
          customerEmail: updated.customer?.email ?? undefined,
          customerPhone: updated.customer?.phone ?? undefined,
          total: Number(updated.total),
        })
        .catch(() => undefined);
    }
    if (input.paymentStatus === 'PAID') {
      await this.automations
        ?.dispatchTrigger(tenantId, 'ORDER_PAID', {
          orderId: updated.id,
          invoiceId: updated.invoiceId ?? undefined,
          customerId: updated.customerId ?? undefined,
          customerEmail: updated.customer?.email ?? undefined,
          customerPhone: updated.customer?.phone ?? undefined,
          total: Number(updated.total),
        })
        .catch(() => undefined);
    }
    return updated;
  }

  async generateInvoiceFromOrder(tenantId: string, orderId: string, options?: { invoiceNumber?: string }) {
    const invoice = await generateInvoiceFromOrderTx(this.prisma, tenantId, orderId, options);
    if (invoice?.id) {
      await this.automations
        ?.dispatchTrigger(tenantId, 'INVOICE_CREATED', {
          orderId,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          customerId: invoice.customerId ?? undefined,
        })
        .catch(() => undefined);
    }
    return invoice;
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
}
