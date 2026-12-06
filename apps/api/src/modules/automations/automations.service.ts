import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AutomationTrigger, Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { PrismaService } from '../../database/prisma.service';
import { generateInvoiceFromOrderTx } from '../orders/order-invoice.helper';
import { WhatsAppService } from '../whatsapp/whatsapp.service';

export const AutomationActionSchema = z
  .object({
    type: z.enum(['GENERATE_INVOICE', 'SEND_WHATSAPP', 'SEND_EMAIL', 'CREATE_TASK']),
  })
  .strict();

export const AutomationTriggerSchema = z.enum([
  'ORDER_CREATED',
  'ORDER_CONFIRMED',
  'ORDER_PAID',
  'INVOICE_CREATED',
  'INVOICE_OVERDUE',
  'PAYMENT_RECEIVED',
  'CALL_COMPLETED',
]);

export const WorkflowSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000).optional(),
    triggerType: AutomationTriggerSchema.default('ORDER_CREATED'),
    conditions: z.array(z.record(z.unknown())).max(20).default([]),
    actions: z.array(AutomationActionSchema).min(1).max(10),
    isActive: z.boolean().default(true),
  })
  .strict();

export const UpdateWorkflowSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    triggerType: AutomationTriggerSchema.optional(),
    conditions: z.array(z.record(z.unknown())).max(20).optional(),
    actions: z.array(AutomationActionSchema).min(1).max(10).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((val) => Object.keys(val).length > 0, 'Provide at least one workflow field to update');

export interface AutomationExecutionContext {
  orderId?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  amount?: number | string;
  total?: number | string;
  paymentId?: string;
  callId?: string;
  source?: string;
  [key: string]: unknown;
}

interface StepResult {
  step: number;
  action: string;
  status: 'EXECUTED' | 'SKIPPED' | 'FAILED';
  detail: string;
  referenceId?: string;
}

@Injectable()
export class AutomationsService {
  private readonly logger = new Logger(AutomationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly whatsapp?: WhatsAppService,
  ) {}

  async listWorkflows(tenantId: string) {
    return this.prisma.automationWorkflow.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: { runs: { take: 5, orderBy: { createdAt: 'desc' } } },
    });
  }

  async createWorkflow(tenantId: string, input: unknown) {
    const data = WorkflowSchema.parse(input);
    return this.prisma.automationWorkflow.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description,
        triggerType: data.triggerType,
        conditions: data.conditions as Prisma.InputJsonValue,
        actions: data.actions as Prisma.InputJsonValue,
        isActive: data.isActive,
      },
      include: { runs: { take: 5, orderBy: { createdAt: 'desc' } } },
    });
  }

  async updateWorkflow(tenantId: string, workflowId: string, input: unknown) {
    const existing = await this.prisma.automationWorkflow.findFirst({ where: { id: workflowId, tenantId } });
    if (!existing) throw new NotFoundException('Workflow not found');

    const data = UpdateWorkflowSchema.parse(input);
    return this.prisma.automationWorkflow.update({
      where: { id: existing.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.triggerType !== undefined ? { triggerType: data.triggerType } : {}),
        ...(data.conditions !== undefined ? { conditions: data.conditions as Prisma.InputJsonValue } : {}),
        ...(data.actions !== undefined ? { actions: data.actions as Prisma.InputJsonValue } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      include: { runs: { take: 5, orderBy: { createdAt: 'desc' } } },
    });
  }

  async deleteWorkflow(tenantId: string, workflowId: string) {
    const existing = await this.prisma.automationWorkflow.findFirst({
      where: { id: workflowId, tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Workflow not found');
    await this.prisma.automationWorkflow.delete({ where: { id: existing.id } });
    return { deleted: true, id: existing.id };
  }

  async testRunWorkflow(tenantId: string, workflowId: string) {
    const workflow = await this.prisma.automationWorkflow.findFirst({ where: { id: workflowId, tenantId } });
    if (!workflow) throw new NotFoundException('Workflow not found');
    const actions = z.array(AutomationActionSchema).parse(workflow.actions);
    const steps = actions.map((action, index) => ({
      step: index + 1,
      action: action.type,
      status: 'DRY_RUN',
      detail: 'Validated only; no invoice, message, email, or external action was executed.',
    }));
    return this.prisma.automationRun.create({
      data: {
        tenantId,
        workflowId,
        triggerPayload: { test: true, createdAt: new Date().toISOString() },
        stepsExecuted: steps,
        status: 'DRY_RUN',
        executionLogs: 'Workflow and action schemas validated. No side effects were performed.',
      },
    });
  }

  async runWorkflowNow(tenantId: string, workflowId: string, context: AutomationExecutionContext = {}) {
    const workflow = await this.prisma.automationWorkflow.findFirst({ where: { id: workflowId, tenantId } });
    if (!workflow) throw new NotFoundException('Workflow not found');
    return this.executeWorkflow(tenantId, workflow, { ...context, source: context.source || 'MANUAL_RUN' });
  }

  async dispatchTrigger(tenantId: string, triggerType: AutomationTrigger, context: AutomationExecutionContext = {}) {
    try {
      const workflows = await this.prisma.automationWorkflow.findMany({
        where: { tenantId, triggerType, isActive: true },
        orderBy: { createdAt: 'asc' },
      });
      if (!workflows.length) return [];

      const runs = [];
      for (const workflow of workflows) {
        const conditions = Array.isArray(workflow.conditions)
          ? (workflow.conditions as Array<Record<string, unknown>>)
          : [];
        if (!this.matchesConditions(conditions, context)) continue;
        const run = await this.executeWorkflow(tenantId, workflow, { ...context, source: context.source || triggerType });
        runs.push(run);
      }
      return runs;
    } catch (error: any) {
      this.logger.warn(`Automation trigger ${triggerType} dispatch error for tenant ${tenantId}: ${error?.message || error}`);
      return [];
    }
  }

  private async executeWorkflow(
    tenantId: string,
    workflow: { id: string; name: string; triggerType: AutomationTrigger; actions: unknown },
    context: AutomationExecutionContext,
  ) {
    const actions = z.array(AutomationActionSchema).parse(workflow.actions);
    const mutableCtx: AutomationExecutionContext = { ...context };
    const steps: StepResult[] = [];

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      try {
        const result = await this.executeAction(tenantId, workflow, action.type, mutableCtx);
        steps.push({ step: i + 1, action: action.type, ...result });
      } catch (err: any) {
        steps.push({
          step: i + 1,
          action: action.type,
          status: 'FAILED',
          detail: err?.message || 'Step execution failed.',
        });
      }
    }

    const executedCount = steps.filter((s) => s.status === 'EXECUTED').length;
    const failedCount = steps.filter((s) => s.status === 'FAILED').length;
    const overallStatus =
      failedCount === 0 ? (executedCount > 0 ? 'SUCCESS' : 'SKIPPED') : executedCount > 0 ? 'PARTIAL' : 'FAILED';
    const summaryLog = steps.map((s) => `[Step ${s.step} ${s.action}: ${s.status}] ${s.detail}`).join('\n');

    const [run] = await this.prisma.$transaction([
      this.prisma.automationRun.create({
        data: {
          tenantId,
          workflowId: workflow.id,
          triggerPayload: { ...mutableCtx, triggerType: workflow.triggerType, executedAt: new Date().toISOString() } as Prisma.InputJsonValue,
          stepsExecuted: steps as unknown as Prisma.InputJsonValue,
          status: overallStatus,
          executionLogs: summaryLog,
        },
      }),
      this.prisma.automationWorkflow.update({
        where: { id: workflow.id },
        data: { executionCount: { increment: 1 }, lastExecutedAt: new Date() },
      }),
    ]);

    return run;
  }

  private async executeAction(
    tenantId: string,
    workflow: { id: string; name: string; triggerType: string },
    actionType: 'GENERATE_INVOICE' | 'SEND_WHATSAPP' | 'SEND_EMAIL' | 'CREATE_TASK',
    context: AutomationExecutionContext,
  ): Promise<Omit<StepResult, 'step' | 'action'>> {
    switch (actionType) {
      case 'GENERATE_INVOICE': {
        let targetOrderId = typeof context.orderId === 'string' ? context.orderId : undefined;
        if (!targetOrderId) {
          const latestOrder = await this.prisma.order.findFirst({
            where: { tenantId, invoiceId: null },
            orderBy: { orderDate: 'desc' },
            select: { id: true },
          });
          targetOrderId = latestOrder?.id;
        }
        if (!targetOrderId) {
          return {
            status: 'SKIPPED',
            detail: 'No un-invoiced order found in this workspace to convert into an invoice.',
          };
        }
        const invoice = await generateInvoiceFromOrderTx(this.prisma, tenantId, targetOrderId);
        if (invoice) {
          context.invoiceId = invoice.id;
          context.invoiceNumber = invoice.invoiceNumber;
          if (!context.customerId && invoice.customerId) context.customerId = invoice.customerId;
          return {
            status: 'EXECUTED',
            detail: `Generated GST Tax Invoice ${invoice.invoiceNumber} from order.`,
            referenceId: invoice.id,
          };
        }
        return { status: 'SKIPPED', detail: 'Order could not be converted into an invoice.' };
      }

      case 'SEND_WHATSAPP': {
        if (!this.whatsapp) {
          return { status: 'SKIPPED', detail: 'WhatsApp dispatch service is unavailable.' };
        }
        const account = await this.prisma.whatsAppAccount.findUnique({ where: { tenantId } });
        if (!account || account.status !== 'ACTIVE') {
          return {
            status: 'SKIPPED',
            detail: 'WhatsApp Cloud API is not configured yet. Connect WhatsApp in Workspace Settings to send automatically.',
          };
        }
        let targetInvoiceId = typeof context.invoiceId === 'string' ? context.invoiceId : undefined;
        if (!targetInvoiceId && typeof context.orderId === 'string') {
          const order = await this.prisma.order.findFirst({
            where: { id: context.orderId, tenantId },
            select: { invoiceId: true },
          });
          targetInvoiceId = order?.invoiceId || undefined;
        }
        if (!targetInvoiceId) {
          const latestInvoice = await this.prisma.invoice.findFirst({
            where: { tenantId, status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE', 'PAID'] } },
            orderBy: { issueDate: 'desc' },
            select: { id: true },
          });
          targetInvoiceId = latestInvoice?.id;
        }
        if (!targetInvoiceId) {
          return {
            status: 'SKIPPED',
            detail: 'No issued invoice available for WhatsApp dispatch.',
          };
        }
        const customPhone = typeof context.customerPhone === 'string' ? context.customerPhone : undefined;
        const sent = await this.whatsapp.sendInvoiceNotification(tenantId, targetInvoiceId, customPhone);
        return {
          status: 'EXECUTED',
          detail: `Sent WhatsApp message to ${sent.recipient} (Message ID: ${sent.messageId}).`,
          referenceId: sent.messageId,
        };
      }

      case 'SEND_EMAIL': {
        const resendKey = this.config?.get<string>('RESEND_API_KEY') || '';
        const emailFrom = this.config?.get<string>('EMAIL_FROM') || 'billing@ollaibooks.com';
        let recipientEmail = typeof context.customerEmail === 'string' ? context.customerEmail : '';
        if (!recipientEmail && typeof context.customerId === 'string') {
          const customer = await this.prisma.customer.findFirst({
            where: { id: context.customerId, tenantId },
            select: { email: true },
          });
          recipientEmail = customer?.email || '';
        }
        if (!resendKey || !recipientEmail) {
          await this.prisma.auditLog.create({
            data: {
              tenantId,
              action: 'AUTOMATION_EMAIL_QUEUED',
              entityType: 'automation_workflow',
              entityId: workflow.id,
              details: {
                recipient: recipientEmail || 'customer-on-file',
                invoiceId: context.invoiceId || null,
                orderId: context.orderId || null,
              },
            },
          });
          return {
            status: 'SKIPPED',
            detail: !recipientEmail
              ? 'No customer email address was attached to this event.'
              : 'Outbound email relay (RESEND_API_KEY) is not configured; notification intent recorded.',
          };
        }
        const subject = `${workflow.name} · Workspace Notification`;
        const bodyText = `Automated update from ${workflow.name} (${workflow.triggerType}).${
          context.invoiceNumber ? ` Reference Invoice: ${context.invoiceNumber}.` : ''
        }`;
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: emailFrom, to: recipientEmail, subject, text: bodyText }),
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) {
          return { status: 'FAILED', detail: `Email provider returned HTTP ${response.status}` };
        }
        const sentJson: any = await response.json().catch(() => ({}));
        return {
          status: 'EXECUTED',
          detail: `Sent automated email to ${recipientEmail}.`,
          referenceId: sentJson?.id,
        };
      }

      case 'CREATE_TASK': {
        const taskId = `auto-task-${randomUUID()}`;
        const now = new Date();
        const title = `Follow-up: ${workflow.name}${context.invoiceNumber ? ` (${context.invoiceNumber})` : ''}`;
        await this.prisma.crmRecord.create({
          data: {
            tenantId,
            clientId: taskId,
            kind: 'activity',
            clientUpdatedAt: now,
            data: {
              type: 'TASK',
              title,
              status: 'OPEN',
              workflowId: workflow.id,
              triggerType: workflow.triggerType,
              orderId: context.orderId || null,
              invoiceId: context.invoiceId || null,
              customerName: context.customerName || null,
              dueDate: new Date(now.getTime() + 86400000).toISOString(),
            },
          },
        });
        await this.prisma.auditLog.create({
          data: {
            tenantId,
            action: 'AUTOMATION_TASK_CREATED',
            entityType: 'crm_record',
            entityId: taskId,
            details: { workflowId: workflow.id, title },
          },
        });
        return {
          status: 'EXECUTED',
          detail: `Created CRM follow-up task "${title}".`,
          referenceId: taskId,
        };
      }
    }
  }

  private matchesConditions(conditions: Array<Record<string, unknown>>, context: Record<string, unknown>): boolean {
    if (!conditions.length) return true;
    return conditions.every((cond) => {
      const field = typeof cond.field === 'string' ? cond.field : '';
      if (!field) return true;
      const actual = context[field];
      const expected = cond.value;
      const op = typeof cond.operator === 'string' ? cond.operator : '==';
      if (actual === undefined) return false;
      const numActual = Number(actual);
      const numExpected = Number(expected);
      switch (op) {
        case '>':
          return Number.isFinite(numActual) && Number.isFinite(numExpected) && numActual > numExpected;
        case '>=':
          return Number.isFinite(numActual) && Number.isFinite(numExpected) && numActual >= numExpected;
        case '<':
          return Number.isFinite(numActual) && Number.isFinite(numExpected) && numActual < numExpected;
        case '<=':
          return Number.isFinite(numActual) && Number.isFinite(numExpected) && numActual <= numExpected;
        case 'contains':
          return String(actual).toLowerCase().includes(String(expected ?? '').toLowerCase());
        default:
          return String(actual).toLowerCase() === String(expected ?? '').toLowerCase();
      }
    });
  }

  getOptions() {
    return {
      triggers: AutomationTriggerSchema.options,
      actions: AutomationActionSchema.shape.type.options,
      executionMode: 'LIVE_AND_DRY_RUN',
    };
  }
}
