import { Controller, Delete, Get, Patch, Post, Body, Param, UseGuards } from '@nestjs/common';
import { AutomationsService, WorkflowSchema, UpdateWorkflowSchema } from './automations.service';
import { TenantGuard } from '../../auth/tenant.guard';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../../auth/permissions.guard';
import { CurrentTenantId } from '../../auth/current-user.decorator';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';

@Controller('api/v1/automations')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class AutomationsController {
  constructor(private readonly automationsService: AutomationsService) {}

  @Get('options')
  @RequirePermissions('automation:read')
  getOptions() {
    return this.automationsService.getOptions();
  }

  @Get()
  @RequirePermissions('automation:read')
  async listWorkflows(@CurrentTenantId() tenantId: string) {
    return this.automationsService.listWorkflows(tenantId);
  }

  @Post()
  @RequirePermissions('automation:write')
  async createWorkflow(
    @CurrentTenantId() tenantId: string,
    @Body(new ZodValidationPipe(WorkflowSchema)) body: any,
  ) {
    return this.automationsService.createWorkflow(tenantId, body);
  }

  @Patch(':id')
  @RequirePermissions('automation:write')
  async updateWorkflow(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(UpdateWorkflowSchema)) body: any,
  ) {
    return this.automationsService.updateWorkflow(tenantId, id, body);
  }

  @Delete(':id')
  @RequirePermissions('automation:write')
  async deleteWorkflow(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.automationsService.deleteWorkflow(tenantId, id);
  }

  @Post(':id/test')
  @RequirePermissions('automation:write')
  async testWorkflow(@CurrentTenantId() tenantId: string, @Param('id') id: string) {
    return this.automationsService.testRunWorkflow(tenantId, id);
  }

  @Post(':id/run')
  @RequirePermissions('automation:write')
  async runWorkflow(
    @CurrentTenantId() tenantId: string,
    @Param('id') id: string,
    @Body() body?: Record<string, unknown>,
  ) {
    return this.automationsService.runWorkflowNow(tenantId, id, body && typeof body === 'object' ? body : {});
  }
}
