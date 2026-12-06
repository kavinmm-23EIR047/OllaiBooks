import { AutomationsService } from './automations.service';

describe('AutomationsService', () => {
  it('creates an active workflow by default and supports live execution with CREATE_TASK', async () => {
    const createdWorkflow = {
      id: 'wf-1',
      tenantId: 'tenant-1',
      name: 'Order Followup',
      triggerType: 'ORDER_CREATED',
      conditions: [],
      actions: [{ type: 'CREATE_TASK' }],
      isActive: true,
      runs: [],
    };
    const createdRun = {
      id: 'run-1',
      workflowId: 'wf-1',
      status: 'SUCCESS',
      executionLogs: '[Step 1 CREATE_TASK: EXECUTED] Created CRM follow-up task',
    };

    const prisma: any = {
      automationWorkflow: {
        create: jest.fn().mockResolvedValue(createdWorkflow),
        findFirst: jest.fn().mockResolvedValue(createdWorkflow),
        findMany: jest.fn().mockResolvedValue([createdWorkflow]),
        update: jest.fn().mockResolvedValue({ ...createdWorkflow, executionCount: 1 }),
      },
      automationRun: {
        create: jest.fn().mockResolvedValue(createdRun),
      },
      crmRecord: {
        create: jest.fn().mockResolvedValue({ id: 'crm-1' }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
      $transaction: jest.fn((ops) => (Array.isArray(ops) ? Promise.all(ops) : ops(prisma))),
    };

    const service = new AutomationsService(prisma);
    const saved = await service.createWorkflow('tenant-1', {
      name: 'Order Followup',
      triggerType: 'ORDER_CREATED',
      actions: [{ type: 'CREATE_TASK' }],
    });

    expect(saved.isActive).toBe(true);
    expect(prisma.automationWorkflow.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenantId: 'tenant-1', isActive: true }),
      }),
    );

    const run = await service.runWorkflowNow('tenant-1', 'wf-1', { invoiceNumber: 'INV-101' });
    expect(run.status).toBe('SUCCESS');
    expect(prisma.crmRecord.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenantId: 'tenant-1', kind: 'activity' }),
      }),
    );
    expect(prisma.automationWorkflow.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'wf-1' },
        data: expect.objectContaining({ executionCount: { increment: 1 } }),
      }),
    );
  });

  it('toggles workflow active status and deletes scoped by tenantId', async () => {
    const prisma: any = {
      automationWorkflow: {
        findFirst: jest.fn().mockResolvedValue({ id: 'wf-1', tenantId: 'tenant-1', isActive: false }),
        update: jest.fn().mockResolvedValue({ id: 'wf-1', isActive: false }),
        delete: jest.fn().mockResolvedValue({ id: 'wf-1' }),
      },
    };

    const service = new AutomationsService(prisma);
    await service.updateWorkflow('tenant-1', 'wf-1', { isActive: false });
    expect(prisma.automationWorkflow.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'wf-1' },
        data: expect.objectContaining({ isActive: false }),
      }),
    );

    const deleted = await service.deleteWorkflow('tenant-1', 'wf-1');
    expect(deleted).toEqual({ deleted: true, id: 'wf-1' });
    expect(prisma.automationWorkflow.delete).toHaveBeenCalledWith({ where: { id: 'wf-1' } });
  });
});
