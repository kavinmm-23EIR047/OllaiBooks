import { Body, Controller, Get, Post, Put, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentTenantId } from '../../auth/current-user.decorator';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../../auth/permissions.guard';
import { TenantGuard } from '../../auth/tenant.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { OfflinePosService } from './offline-pos.service';

const SyncBatchSchema = z.object({
  sales: z.array(z.object({
    id: z.string().min(1).max(120),
    sale: z.record(z.unknown()),
    updatedAt: z.string().datetime().optional(),
  }).refine(item => item.sale.id === item.id, { message: 'Sale ID must match the outbox ID' })).max(100),
});

const SnapshotSchema = z.object({
  data: z.object({
    shop: z.record(z.unknown()).optional(),
    products: z.array(z.unknown()).max(20000).optional(),
    deletedProductIds: z.array(z.string().min(1).max(120)).max(5000).optional(),
    purchases: z.array(z.unknown()).max(20000).optional(),
    inventory: z.array(z.unknown()).max(20000).optional(),
    reminders: z.array(z.unknown()).max(5000).optional(),
    pendingWebsiteUpdates: z.array(z.unknown()).max(5000).optional(),
    taxEnabled: z.boolean().optional(),
    taxRate: z.number().min(0).max(100).optional(),
    auditLog: z.array(z.unknown()).max(20000).optional(),
    heldOrders: z.array(z.unknown()).max(1000).optional(),
  }).strict(),
  updatedAt: z.string().datetime().optional(),
});

type Snapshot = z.infer<typeof SnapshotSchema>;

type SyncBatch = { sales: Array<{ id: string; sale: Record<string, unknown>; updatedAt?: string }> };

@Controller('api/v1/offline-pos')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class OfflinePosController {
  constructor(private readonly offlinePosService: OfflinePosService) {}

  @Post('sync')
  @RequirePermissions('invoice:write')
  sync(@CurrentTenantId() tenantId: string, @Body(new ZodValidationPipe(SyncBatchSchema)) body: SyncBatch) {
    return this.offlinePosService.syncSales(tenantId, body.sales);
  }

  /** Full workspace copy (products, stock, settings, reminders, audit log). */
  @Put('snapshot')
  @RequirePermissions('invoice:write')
  saveSnapshot(@CurrentTenantId() tenantId: string, @Body(new ZodValidationPipe(SnapshotSchema)) body: Snapshot) {
    return this.offlinePosService.saveSnapshot(tenantId, body.data, body.updatedAt);
  }

  @Get('snapshot')
  @RequirePermissions('invoice:read')
  getSnapshot(@CurrentTenantId() tenantId: string) {
    return this.offlinePosService.getSnapshot(tenantId);
  }

  /** Synced bills for restoring a device, 200 per page. */
  @Get('sales')
  @RequirePermissions('invoice:read')
  listSales(@CurrentTenantId() tenantId: string, @Query('cursor') cursor?: string) {
    return this.offlinePosService.listSales(tenantId, cursor || undefined, 200);
  }
}
