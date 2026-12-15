import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';

const roundMoney = (value: Prisma.Decimal) => value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
const amount = (value: string | number | Prisma.Decimal | undefined) => new Prisma.Decimal(String(value ?? 0));

@Injectable()
export class IntegrationsService {
  private readonly logger = new Logger(IntegrationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async listWebsites(tenantId: string) {
    const baseUrl = this.config.get<string>('APP_BASE_URL', 'http://localhost:4000');
    const websites = await this.prisma.connectedWebsite.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, domain: true, platform: true, status: true,
        lastSyncAt: true, lastWebhookAt: true, failedEventsCount: true, totalOrdersSynced: true,
        createdAt: true, _count: { select: { orders: true, webhookEvents: true } },
      },
    });
    const failedEvents = websites.length
      ? await this.prisma.webhookEvent.findMany({
          where: { tenantId, websiteId: { in: websites.map((w) => w.id) }, status: 'FAILED' },
          orderBy: { createdAt: 'desc' },
          select: { websiteId: true, errorMessage: true, createdAt: true },
        })
      : [];
    const latestFailureBySite = new Map<string, { errorMessage: string | null; createdAt: Date }>();
    for (const evt of failedEvents) {
      if (evt.websiteId && !latestFailureBySite.has(evt.websiteId)) {
        latestFailureBySite.set(evt.websiteId, { errorMessage: evt.errorMessage, createdAt: evt.createdAt });
      }
    }
    // The webhook URL is not secret (requests must be HMAC-signed), so it can be shown again.
    return websites.map((website) => this.formatWebsiteStatus(website, baseUrl, latestFailureBySite.get(website.id)));
  }

  async getWebsiteConnectionStatus(tenantId: string, websiteId: string) {
    const baseUrl = this.config.get<string>('APP_BASE_URL', 'http://localhost:4000');
    const website = await this.prisma.connectedWebsite.findFirst({
      where: { id: websiteId, tenantId },
      select: {
        id: true, name: true, domain: true, platform: true, status: true,
        lastSyncAt: true, lastWebhookAt: true, failedEventsCount: true, totalOrdersSynced: true,
        createdAt: true, _count: { select: { orders: true, webhookEvents: true } },
      },
    });
    if (!website) throw new NotFoundException('Website integration not found');
    const latestFailure = await this.prisma.webhookEvent.findFirst({
      where: { tenantId, websiteId, status: 'FAILED' },
      orderBy: { createdAt: 'desc' },
      select: { errorMessage: true, createdAt: true },
    });
    return {
      ...this.formatWebsiteStatus(website, baseUrl, latestFailure || undefined),
      checkedAt: new Date().toISOString(),
    };
  }

  private formatWebsiteStatus(
    website: {
      id: string;
      name: string;
      domain: string;
      platform: any;
      status: any;
      lastSyncAt: Date | null;
      lastWebhookAt: Date | null;
      failedEventsCount: number;
      totalOrdersSynced: number;
      createdAt: Date;
      _count?: { orders: number; webhookEvents: number };
    },
    baseUrl: string,
    latestFailure?: { errorMessage: string | null; createdAt: Date },
  ) {
    const lastSuccessAt = [website.lastSyncAt, website.lastWebhookAt]
      .filter((d): d is Date => d instanceof Date)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
    const hasVerifiedActivity = Boolean(lastSuccessAt || website.totalOrdersSynced > 0);
    const hasUnresolvedFailure = Boolean(
      latestFailure && (!lastSuccessAt || latestFailure.createdAt.getTime() >= lastSuccessAt.getTime()),
    );
    let connectionState: 'CONNECTED' | 'AWAITING_SIGNAL' | 'DEGRADED' | 'ERROR' | 'PAUSED' = 'AWAITING_SIGNAL';
    if (website.status === 'PAUSED' || website.status === 'DISCONNECTED') {
      connectionState = 'PAUSED';
    } else if (website.status === 'ERROR' || (website.failedEventsCount > 0 && !hasVerifiedActivity)) {
      connectionState = 'ERROR';
    } else if (hasVerifiedActivity && hasUnresolvedFailure) {
      connectionState = 'DEGRADED';
    } else if (hasVerifiedActivity) {
      connectionState = 'CONNECTED';
    }
    return {
      ...website,
      failedEventsCount: hasUnresolvedFailure ? website.failedEventsCount : 0,
      webhookUrl: `${baseUrl}/api/v1/integrations/webhooks/${website.id}`,
      pingUrl: `${baseUrl}/api/v1/integrations/webhooks/${website.id}/ping`,
      connectionState,
      lastVerifiedAt: lastSuccessAt ? lastSuccessAt.toISOString() : null,
      lastError: latestFailure?.errorMessage || null,
      lastErrorAt: latestFailure?.createdAt ? latestFailure.createdAt.toISOString() : null,
    };
  }

  async connectWebsite(tenantId: string, userId: string, dto: { name: string; domain: string; platform: any }) {
    const apiKey = `bp_live_${randomBytes(16).toString('hex')}`;
    const apiSecret = `sec_${randomBytes(32).toString('hex')}`;
    const webhookSecret = `whsec_${randomBytes(32).toString('hex')}`;
    const website = await this.prisma.connectedWebsite.create({
      data: {
        tenantId,
        name: dto.name,
        domain: dto.domain.toLowerCase(),
        platform: dto.platform || 'CUSTOM',
        apiKey,
        apiSecretHash: createHmac('sha256', this.requireEncryptionKey()).update(apiSecret).digest('hex'),
        webhookSecretEncrypted: this.encryptSecret(webhookSecret),
        status: 'ACTIVE',
      },
      select: { id: true, name: true, domain: true, platform: true, status: true, createdAt: true },
    });
    await this.prisma.auditLog.create({
      data: { tenantId, userId, action: 'INTEGRATION_CONNECTED', entityType: 'website', entityId: website.id, details: { domain: website.domain, platform: website.platform } },
    });
    const baseUrl = this.config.get<string>('APP_BASE_URL', 'http://localhost:4000');
    return {
      website: {
        ...website,
        connectionState: 'AWAITING_SIGNAL',
        webhookUrl: `${baseUrl}/api/v1/integrations/webhooks/${website.id}`,
        pingUrl: `${baseUrl}/api/v1/integrations/webhooks/${website.id}/ping`,
      },
      credentials: {
        apiKey,
        apiSecret,
        webhookSecret,
        webhookUrl: `${baseUrl}/api/v1/integrations/webhooks/${website.id}`,
        pingUrl: `${baseUrl}/api/v1/integrations/webhooks/${website.id}/ping`,
      },
      warning: 'Save these credentials now. The secrets are shown only once.',
    };
  }

  async rotateWebhookSecret(tenantId: string, userId: string, websiteId: string) {
    const existing = await this.prisma.connectedWebsite.findFirst({ where: { id: websiteId, tenantId } });
    if (!existing) throw new NotFoundException('Website integration not found');
    const secret = `whsec_${randomBytes(32).toString('hex')}`;
    await this.prisma.connectedWebsite.update({
      where: { id: websiteId }, data: { webhookSecretEncrypted: this.encryptSecret(secret) },
    });
    await this.prisma.auditLog.create({
      data: { tenantId, userId, action: 'INTEGRATION_SECRET_ROTATED', entityType: 'website', entityId: websiteId },
    });
    return { webhookSecret: secret, warning: 'The new secret is shown only once. Update the sender before retrying events.' };
  }

  private async verifySignedWebhookRequest(websiteId: string, signature: string, rawBody: Buffer | undefined) {
    const website = await this.prisma.connectedWebsite.findFirst({ where: { id: websiteId, status: 'ACTIVE' } });
    if (!website) throw new NotFoundException('Active website integration not found');
    if (!rawBody || !signature) {
      await this.recordWebhookFailure(website, 'webhook.auth', 'Signed webhook request required');
      throw new UnauthorizedException('Signed webhook request required');
    }
    const secret = this.decryptSecret(website.webhookSecretEncrypted);
    const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
    const suppliedHex = signature.replace(/^sha256=/i, '').trim().toLowerCase();
    const expected = Buffer.from(expectedHex, 'hex');
    const supplied = /^[a-f0-9]{64}$/.test(suppliedHex) ? Buffer.from(suppliedHex, 'hex') : Buffer.alloc(0);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      await this.recordWebhookFailure(website, 'webhook.auth', 'Webhook signature is invalid');
      throw new UnauthorizedException('Webhook signature is invalid');
    }
    return website;
  }

  private async recordWebhookFailure(
    website: { id: string; tenantId: string },
    eventType: string,
    reason: string,
    payloadSummary?: Record<string, unknown>,
  ) {
    const message = String(reason || 'Webhook processing failed').slice(0, 500);
    if (this.prisma.connectedWebsite?.update) {
      await Promise.resolve(
        this.prisma.connectedWebsite.update({ where: { id: website.id }, data: { failedEventsCount: { increment: 1 } } }),
      ).catch(() => undefined);
    }
    if (this.prisma.webhookEvent?.create) {
      await Promise.resolve(
        this.prisma.webhookEvent.create({
          data: {
            tenantId: website.tenantId,
            websiteId: website.id,
            eventType,
            idempotencyKey: `failed:${website.id}:${randomUUID()}`,
            payload: (payloadSummary || {}) as Prisma.InputJsonValue,
            status: 'FAILED',
            errorMessage: message,
          },
        }),
      ).catch(() => undefined);
    }
  }

  async verifyWebhookPing(websiteId: string, signature: string, rawBody: Buffer | undefined) {
    const website = await this.verifySignedWebhookRequest(websiteId, signature, rawBody);
    const checkedAt = new Date();
    await this.prisma.connectedWebsite.update({
      where: { id: website.id },
      data: { lastSyncAt: checkedAt, failedEventsCount: 0 },
    });
    if (this.prisma.auditLog?.create) {
      await this.prisma.auditLog
        .create({
          data: {
            tenantId: website.tenantId,
            action: 'INTEGRATION_PING_VERIFIED',
            entityType: 'website',
            entityId: website.id,
            details: { domain: website.domain, checkedAt: checkedAt.toISOString() },
          },
        })
        .catch(() => undefined);
    }
    return {
      status: 'CONNECTED',
      connected: true,
      websiteId: website.id,
      name: website.name,
      domain: website.domain,
      checkedAt: checkedAt.toISOString(),
    };
  }

  async processWebhookOrder(websiteId: string, signature: string, rawBody: Buffer | undefined, payload: any) {
    const ext = String(payload?.externalOrderId ?? '?').slice(0, 80);
    const website = await this.verifySignedWebhookRequest(websiteId, signature, rawBody);
    const site = `"${website.name || website.domain || website.id}"`;
    this.logger.log(`[website-order] RECEIVED ext=${ext} site=${site} items=${Array.isArray(payload?.items) ? payload.items.length : 0}`);

    // Websites that send no eventId are de-duplicated by their order id.
    const eventKey = `${website.id}:${payload.eventId || `order:${payload.externalOrderId}`}`;
    const duplicate = await this.prisma.webhookEvent.findUnique({ where: { idempotencyKey: eventKey } });
    if (duplicate) {
      const existingOrder = this.prisma.order?.findFirst
        ? await this.prisma.order.findFirst({
            where: {
              websiteId: website.id,
              ...(duplicate.externalEventId ? { id: duplicate.externalEventId } : { externalOrderId: payload.externalOrderId }),
            },
            select: { id: true },
          })
        : { id: duplicate.externalEventId };
      if (existingOrder) {
        this.logger.log(`[website-order] DUPLICATE ext=${ext} site=${site}: already received, ignored`);
        return { status: 'DUPLICATE_IGNORED', orderId: duplicate.externalEventId };
      }
      if (duplicate.id && this.prisma.webhookEvent?.delete) {
        await this.prisma.webhookEvent.delete({ where: { id: duplicate.id } }).catch(() => undefined);
      }
    }

    try {
      const accepted = await this.prisma.$transaction(async (tx) => {
        const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: website.tenantId }, select: { currency: true } });
        const warnings: string[] = [];
        if (payload.currency && tenant.currency !== payload.currency) {
          warnings.push(`Order currency ${payload.currency} differs from the shop currency ${tenant.currency}.`);
        }

        type Line = { name: string; sku: string | null; quantity: number; unitPrice: Prisma.Decimal; taxRate: Prisma.Decimal; subtotal: Prisma.Decimal; tax: Prisma.Decimal };
        const lines: Line[] = [];
        for (const item of payload.items) {
          const baseName = item.name || item.sku || 'Website item';
          const name = item.variant ? `${baseName} (${item.variant})` : baseName;
          const rawUnitPrice = roundMoney(amount(item.unitPrice));
          const isInclusive = Boolean(item.taxInclusive ?? payload.taxInclusive);
          const taxRate = amount(item.taxRate ?? 0);
          let lineSubtotal: Prisma.Decimal;
          let lineTax: Prisma.Decimal;
          let storedUnitPrice: Prisma.Decimal;
          if (isInclusive && taxRate.gt(0)) {
            const lineGross = roundMoney(rawUnitPrice.times(item.quantity));
            lineTax = roundMoney(lineGross.times(taxRate).dividedBy(amount(100).plus(taxRate)));
            lineSubtotal = roundMoney(lineGross.minus(lineTax));
            storedUnitPrice = roundMoney(lineSubtotal.dividedBy(item.quantity));
          } else {
            lineSubtotal = roundMoney(rawUnitPrice.times(item.quantity));
            lineTax = roundMoney(lineSubtotal.times(taxRate).dividedBy(100));
            storedUnitPrice = roundMoney(rawUnitPrice);
          }
          lines.push({
            name: name.slice(0, 200),
            sku: item.sku ?? null,
            quantity: item.quantity,
            unitPrice: storedUnitPrice,
            taxRate,
            subtotal: lineSubtotal,
            tax: lineTax,
          });
        }

        const subtotal = roundMoney(lines.reduce((sum, line) => sum.plus(line.subtotal), amount(0)));
        const taxTotal = roundMoney(lines.reduce((sum, line) => sum.plus(line.tax), amount(0)));
        const deliveryCharge = roundMoney(amount(payload.shipping));
        const convenienceFee = roundMoney(amount(payload.convenienceFee ?? payload.platformFee ?? payload.handlingFee));
        const shipping = roundMoney(deliveryCharge.plus(convenienceFee));
        const discount = Prisma.Decimal.min(roundMoney(amount(payload.discount)), subtotal.plus(taxTotal).plus(shipping));
        const total = roundMoney(subtotal.plus(taxTotal).plus(shipping).minus(discount));
        const isPaidOrder = String(payload.paymentStatus || '').trim().toUpperCase() === 'PAID';

        const contact = payload.customer || {};
        const orderDate = payload.orderDate && !Number.isNaN(Date.parse(payload.orderDate)) ? new Date(payload.orderDate) : undefined;

        const order = await tx.order.create({
          data: {
            tenantId: website.tenantId,
            websiteId: website.id,
            externalOrderId: payload.externalOrderId,
            orderNumber: payload.orderNumber ? `WEB-${payload.orderNumber}` : `WEB-${randomUUID()}`,
            customerName: contact.name || 'Website customer',
            customerEmail: contact.email || null,
            customerPhone: contact.phone || null,
            ...(orderDate ? { orderDate } : {}),
            subtotal, discountTotal: discount, taxTotal, shippingTotal: shipping, total,
            currency: tenant.currency,
            paymentStatus: isPaidOrder ? 'PAID' : 'PENDING',
            orderStatus: 'CONFIRMED',
            // Full website payload stays here only until POS moves it to Setting Cloud / device vault.
            rawPayload: {
              ...payload,
              shipping: Number(deliveryCharge),
              convenienceFee: Number(convenienceFee),
              warnings,
            } as Prisma.InputJsonValue,
            items: {
              create: lines.map((line) => ({
                name: line.name, sku: line.sku, quantity: line.quantity,
                unitPrice: line.unitPrice, taxRate: line.taxRate, taxAmount: line.tax,
                total: roundMoney(line.subtotal.plus(line.tax)),
              })),
            },
          },
          include: { items: true },
        });

        await tx.webhookEvent.create({
          data: {
            tenantId: website.tenantId, websiteId: website.id, eventType: 'order.created',
            externalEventId: order.id, idempotencyKey: eventKey,
            payload: { eventId: payload.eventId ?? null, externalOrderId: payload.externalOrderId },
            status: 'PROCESSED', processedAt: new Date(),
          },
        });
        await tx.connectedWebsite.update({
          where: { id: website.id },
          data: { lastSyncAt: new Date(), lastWebhookAt: new Date(), totalOrdersSynced: { increment: 1 }, failedEventsCount: 0 },
        });
        await tx.auditLog.create({
          data: {
            tenantId: website.tenantId, action: 'WEB_ORDER_IMPORTED', entityType: 'order', entityId: order.id,
            details: { websiteId: website.id, externalOrderId: payload.externalOrderId },
          },
        });
        return {
          status: 'ACCEPTED',
          orderId: order.id,
          orderNumber: order.orderNumber,
          itemSummary: lines.map((l) => `${l.name} x${l.quantity}`).join(', '),
          total: Number(total),
          warnings,
        };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      this.logger.log(
        `[website-order] ACCEPTED ext=${ext} site=${site} -> ${accepted.orderNumber || accepted.orderId} | total Rs ${accepted.total.toFixed(2)}`
        + ` | items: ${accepted.itemSummary.slice(0, 300)}`
        + (accepted.warnings.length ? ` | warnings: ${accepted.warnings.join(' ')}` : ''),
      );
      return { status: accepted.status, orderId: accepted.orderId, invoiceId: null, warnings: accepted.warnings };
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const existingOrder = await this.prisma.order.findFirst({ where: { websiteId: website.id, externalOrderId: payload.externalOrderId }, select: { id: true } });
        if (existingOrder) {
          this.logger.log(`[website-order] DUPLICATE ext=${ext} site=${site}: order already exists, ignored`);
          return { status: 'DUPLICATE_IGNORED', orderId: existingOrder.id, invoiceId: null };
        }
      }
      this.logger.error(`[website-order] FAILED ext=${ext} site=${site}: ${String(error?.message || error).slice(0, 300)}`);
      await this.recordWebhookFailure(
        website,
        'order.created',
        error?.message || 'Website order webhook failed',
        { eventId: payload?.eventId ?? null, externalOrderId: payload?.externalOrderId },
      );
      throw error;
    }
  }

  private requireEncryptionKey() {
    const value = this.config.get<string>('INTEGRATION_ENCRYPTION_KEY') || '';
    if (!/^[a-f0-9]{64}$/i.test(value)) throw new BadRequestException('INTEGRATION_ENCRYPTION_KEY must be configured as 32-byte hex');
    return Buffer.from(value, 'hex');
  }

  private encryptSecret(secret: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.requireEncryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), encrypted].map((buffer) => buffer.toString('base64')).join('.');
  }

  private decryptSecret(value: string) {
    try {
      const [ivValue, tagValue, cipherValue] = value.split('.');
      const decipher = createDecipheriv('aes-256-gcm', this.requireEncryptionKey(), Buffer.from(ivValue, 'base64'));
      decipher.setAuthTag(Buffer.from(tagValue, 'base64'));
      return Buffer.concat([decipher.update(Buffer.from(cipherValue, 'base64')), decipher.final()]).toString('utf8');
    } catch {
      throw new UnauthorizedException('Webhook credentials cannot be verified');
    }
  }
}
