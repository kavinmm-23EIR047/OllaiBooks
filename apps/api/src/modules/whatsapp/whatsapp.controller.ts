import { Body, Controller, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { CurrentTenantId } from '../../auth/current-user.decorator';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../../auth/permissions.guard';
import { TenantGuard } from '../../auth/tenant.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import {
  ConnectSchema, MessageStatusSchema, SaveTemplateSchema, SendBillInput, SendBillSchema, SendReminderInput, SendReminderSchema, TEMPLATE_KINDS, TemplateKind,
} from './whatsapp.schema';
import { WhatsAppService } from './whatsapp.service';

@Controller('api/v1/whatsapp')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class WhatsAppController {
  constructor(private readonly whatsapp: WhatsAppService) {}

  /** On/off and connection only: the QR links a device, so it has its own managers-only route. */
  @Get('status')
  @RequirePermissions('invoice:read')
  async status(@CurrentTenantId() tenantId: string) {
    const { qrCode: _hidden, ...status } = await this.whatsapp.status(tenantId) as Awaited<ReturnType<WhatsAppService['status']>> & { qrCode?: string };
    return status;
  }

  @Get('connection')
  @RequirePermissions('integration:manage')
  connection(@CurrentTenantId() tenantId: string) { return this.whatsapp.status(tenantId); }

  @Post('connect')
  @HttpCode(200)
  @RequirePermissions('integration:manage')
  connect(@CurrentTenantId() tenantId: string, @Body(new ZodValidationPipe(ConnectSchema)) body: { differentNumber?: boolean }) {
    return this.whatsapp.connect(tenantId, body.differentNumber === true);
  }

  @Post('disconnect')
  @HttpCode(200)
  @RequirePermissions('integration:manage')
  disconnect(@CurrentTenantId() tenantId: string) { return this.whatsapp.disconnect(tenantId); }

  @Get('templates')
  @RequirePermissions('invoice:read')
  templates(@CurrentTenantId() tenantId: string) { return this.whatsapp.templates(tenantId); }

  @Put('templates/:kind')
  @RequirePermissions('integration:manage')
  saveTemplate(
    @CurrentTenantId() tenantId: string,
    @Param('kind', new ZodValidationPipe(z.enum(TEMPLATE_KINDS))) kind: TemplateKind,
    @Body(new ZodValidationPipe(SaveTemplateSchema)) body: { body: string },
  ) { return this.whatsapp.saveTemplate(tenantId, kind, body.body); }

  /** Anyone who can make a bill can send it. */
  @Post('send-bill')
  @HttpCode(200)
  @RequirePermissions('invoice:write')
  sendBill(@CurrentTenantId() tenantId: string, @Body(new ZodValidationPipe(SendBillSchema)) body: SendBillInput) {
    return this.whatsapp.sendBill(tenantId, body);
  }

  @Post('send-reminder')
  @HttpCode(200)
  @RequirePermissions('communication:send')
  sendReminder(@CurrentTenantId() tenantId: string, @Body(new ZodValidationPipe(SendReminderSchema)) body: SendReminderInput) {
    return this.whatsapp.sendReminder(tenantId, body);
  }

  @Post('message-status')
  @HttpCode(200)
  @RequirePermissions('invoice:read')
  messageStatus(@CurrentTenantId() tenantId: string, @Body(new ZodValidationPipe(MessageStatusSchema)) body: { ids: string[]; since: number }) {
    return this.whatsapp.messageStatuses(tenantId, body.ids, body.since);
  }
}
