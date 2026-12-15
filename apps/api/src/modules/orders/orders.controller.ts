import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { OrdersService } from './orders.service';
import { OrdersEventsService } from './orders-events.service';
import { TenantGuard } from '../../auth/tenant.guard';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../../auth/permissions.guard';
import { CurrentTenantId } from '../../auth/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { z } from 'zod';

const UpdateOrderStatusSchema = z.object({
  orderStatus: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED']).optional(),
  paymentStatus: z.enum(['PENDING', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'FAILED', 'REFUNDED']).optional(),
}).strict();

/** Optional: the POS's own bill number, so cloud and shop share one series. */
const GenerateInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(40).optional(),
}).strict();

const AcknowledgeOrdersSchema = z.object({
  orderIds: z.array(z.string().trim().min(1).max(120)).max(200).optional(),
  statusEventIds: z.array(z.string().trim().min(1).max(120)).max(200).optional(),
}).strict().refine((v) => (v.orderIds?.length || 0) > 0 || (v.statusEventIds?.length || 0) > 0, 'Provide orderIds or statusEventIds');

@Controller('api/v1/orders')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly ordersEvents: OrdersEventsService,
  ) {}

  @Get()
  @RequirePermissions('order:read')
  async listOrders(
    @CurrentTenantId() tenantId: string,
    @Query() query: any,
  ) {
    return this.ordersService.listOrders(tenantId, query);
  }

  @Get('stream')
  @RequirePermissions('order:read')
  streamOrders(
    @CurrentTenantId() tenantId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as any).flushHeaders === 'function') (res as any).flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ tenantId, at: new Date().toISOString() })}\n\n`);
    const unsubscribe = this.ordersEvents.subscribeTenant(tenantId, (event) => {
      try {
        res.write(`event: order_update\ndata: ${JSON.stringify(event)}\n\n`);
      } catch {
        // Closed socket will clean up via close handler.
      }
    });
    const keepAlive = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(keepAlive);
        unsubscribe();
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
      res.end();
    });
  }

  @Get(':id')
  @RequirePermissions('order:read')
  async getOrder(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.ordersService.getOrderById(tenantId, id);
  }

  @Post(':id/generate-invoice')
  @RequirePermissions('invoice:issue')
  async generateInvoice(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(GenerateInvoiceSchema.optional())) body?: z.infer<typeof GenerateInvoiceSchema>,
  ) {
    return this.ordersService.generateInvoiceFromOrder(tenantId, id, { invoiceNumber: body?.invoiceNumber });
  }

  @Patch(':id/status')
  @RequirePermissions('order:read')
  async updateStatus(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateOrderStatusSchema)) body: z.infer<typeof UpdateOrderStatusSchema>,
  ) {
    return this.ordersService.updateOrderStatus(tenantId, id, body);
  }

  @Post('acknowledge')
  @RequirePermissions('order:read')
  async acknowledgeOrders(
    @CurrentTenantId() tenantId: string,
    @Body(new ZodValidationPipe(AcknowledgeOrdersSchema)) body: z.infer<typeof AcknowledgeOrdersSchema>,
  ) {
    return this.ordersService.acknowledgeOrders(tenantId, body.orderIds || [], body.statusEventIds || []);
  }

  @Delete(':id')
  @RequirePermissions('invoice:write')
  async deleteOrder(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
  ) {
    return this.ordersService.deleteOrder(tenantId, id);
  }
}
