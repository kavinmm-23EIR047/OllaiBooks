import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export async function generateInvoiceFromOrderTx(
  prisma: PrismaService,
  tenantId: string,
  orderId: string,
  options?: { invoiceNumber?: string },
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, tenantId },
        include: { items: true, invoice: true },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.invoice) return order.invoice;

      const business = await tx.businessProfile.findUnique({ where: { tenantId } });
      if (
        !business ||
        [
          business.legalName,
          business.email,
          business.phone,
          business.streetAddress,
          business.city,
          business.state,
          business.postalCode,
        ].some((field) => !field?.trim())
      ) {
        throw new BadRequestException('Complete the business profile before issuing invoices');
      }

      // The POS bills website orders in the shop's own series and sends that
      // number, so the order has one bill number everywhere. Without one (or
      // if it is already used by another invoice) the cloud series is used.
      const requested = options?.invoiceNumber?.trim();
      const requestedFree = requested
        ? !(await tx.invoice.findFirst({ where: { tenantId, invoiceNumber: requested }, select: { id: true } }))
        : false;
      let invoiceNumber: string;
      if (requested && requestedFree) {
        invoiceNumber = requested;
      } else {
        const profile = await tx.businessProfile.update({
          where: { tenantId },
          data: { invoiceNextNumber: { increment: 1 } },
          select: { invoicePrefix: true, invoiceNextNumber: true },
        });
        invoiceNumber = `${profile.invoicePrefix}${profile.invoiceNextNumber - 1}`;
      }
      const tax = new Prisma.Decimal(order.taxTotal).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const cgst = tax.dividedBy(2).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const sgst = tax.minus(cgst).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const isPaid = order.paymentStatus === 'PAID';

      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          customerId: order.customerId,
          invoiceNumber,
          currency: order.currency,
          invoiceType: 'TAX_INVOICE',
          dueDate: new Date(Date.now() + 15 * 86400000),
          subtotal: order.subtotal,
          taxTotal: tax,
          cgstTotal: cgst,
          sgstTotal: sgst,
          igstTotal: 0,
          shipping: order.shippingTotal,
          discountTotal: order.discountTotal,
          grandTotal: order.total,
          balanceDue: isPaid ? 0 : order.total,
          paidAmount: isPaid ? order.total : 0,
          status: isPaid ? 'PAID' : 'ISSUED',
          items: {
            create: order.items.map((item) => {
              const itemTax = new Prisma.Decimal(item.taxAmount).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
              const itemCgst = itemTax.dividedBy(2).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
              return {
                productId: item.productId,
                name: item.name,
                sku: item.sku,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                discount: item.discount,
                taxRate: item.taxRate,
                cgstAmount: itemCgst,
                sgstAmount: itemTax.minus(itemCgst),
                igstAmount: 0,
                total: item.total,
              };
            }),
          },
        },
        include: { items: true, customer: true },
      });

      const linked = await tx.order.updateMany({
        where: { id: order.id, tenantId, invoiceId: null },
        data: { invoiceId: invoice.id },
      });
      if (linked.count !== 1) {
        throw new Prisma.PrismaClientKnownRequestError('Order invoice link raced', {
          code: 'P2002',
          clientVersion: Prisma.prismaVersion.client,
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          action: 'INVOICE_GENERATED_FROM_ORDER',
          entityType: 'invoice',
          entityId: invoice.id,
          details: { orderId: order.id, invoiceNumber },
        },
      });
      return invoice;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      const order = await prisma.order.findFirst({
        where: { id: orderId, tenantId },
        select: { invoiceId: true },
      });
      if (order?.invoiceId) {
        return prisma.invoice.findFirst({
          where: { id: order.invoiceId, tenantId },
          include: { items: true, customer: true },
        });
      }
    }
    throw error;
  }
}
