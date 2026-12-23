import { Body, Controller, Delete, Get, Headers, Patch, Put, UseGuards } from '@nestjs/common';
import * as crypto from 'crypto';
import { z } from 'zod';
import { CurrentTenantId, CurrentUser } from '../../auth/current-user.decorator';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../../auth/permissions.guard';
import { TenantGuard } from '../../auth/tenant.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PrismaService } from '../../database/prisma.service';

const ProfileSchema = z.object({
  legalName: z.string().trim().min(2).max(160),
  tradeName: z.string().trim().max(160).nullish().or(z.literal('')),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().min(5).max(40),
  gstin: z.string().trim().max(15).nullish().or(z.literal('')),
  panNumber: z.string().trim().max(10).nullish().or(z.literal('')),
  website: z.string().trim().url().max(255).nullish().or(z.literal('')),
  streetAddress: z.string().trim().min(3).max(250),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(80).default('India'),
  invoicePrefix: z.string().trim().regex(/^[A-Za-z0-9/-]{1,16}$/),
  defaultPaymentTerms: z.string().trim().max(500).nullish().or(z.literal('')),
  notes: z.string().trim().max(2000).nullish().or(z.literal('')),
  bankName: z.string().trim().max(100).nullish().or(z.literal('')),
  accountNumber: z.string().trim().max(50).nullish().or(z.literal('')),
  ifscCode: z.string().trim().max(20).nullish().or(z.literal('')),
  upiId: z.string().trim().max(100).nullish().or(z.literal('')),
  taxRate: z.union([z.string(), z.number()]).optional(),
});

const CloudDbConfigSchema = z.object({
  connectionString: z.string().trim().min(10).max(2000).refine(
    (v) => /^postgres(?:ql)?:\/\//i.test(v),
    'Connection string must start with postgresql:// or postgres://',
  ),
});

function getCloudDbKey(): Buffer {
  const secret = process.env.CLOUD_DB_ENCRYPTION_KEY || process.env.JWT_SECRET || 'olaibooks-cloud-db-fallback-key';
  return crypto.createHash('sha256').update(`olaibooks:tenant-cloud-db:${secret}`).digest();
}

function encryptCloudDbUrl(url: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getCloudDbKey(), iv);
  const encrypted = Buffer.concat([cipher.update(url, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString('base64url');
}

function decryptCloudDbUrl(token: string): string | null {
  try {
    const raw = Buffer.from(token, 'base64url');
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const data = raw.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getCloudDbKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function parseCloudDbMeta(connectionString: string): { host: string; database: string } | null {
  try {
    const parsed = new URL(connectionString.trim());
    return {
      host: parsed.hostname || 'postgres',
      database: (parsed.pathname || '/postgres').replace(/^\/+/, '') || 'postgres',
    };
  } catch {
    return null;
  }
}

@Controller('api/v1/business-profile')
@UseGuards(JwtAuthGuard, TenantGuard, PermissionsGuard)
export class BusinessProfileController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('cloud-db-config')
  @RequirePermissions('business:read')
  async getCloudDbConfig(
    @CurrentTenantId() tenantId: string,
    @Headers('x-olaibooks-server') serverHeader?: string,
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { appConfig: true },
    });
    const config = (tenant?.appConfig && typeof tenant.appConfig === 'object' ? tenant.appConfig : {}) as Record<string, any>;
    const enc = typeof config.cloudDbUrlEnc === 'string' ? config.cloudDbUrlEnc : '';
    if (!enc) return { ok: true, configured: false };
    const connectionString = decryptCloudDbUrl(enc);
    const meta = connectionString ? parseCloudDbMeta(connectionString) : null;
    if (!connectionString || !meta) return { ok: true, configured: false };
    // Only return the raw connection string to server-to-server requests from Next.js /api/cloud-db.
    const includeUrl = serverHeader === '1';
    return {
      ok: true,
      configured: true,
      host: meta.host,
      database: meta.database,
      ...(includeUrl ? { connectionString } : {}),
    };
  }

  @Put('cloud-db-config')
  @RequirePermissions('business:read')
  async saveCloudDbConfig(
    @CurrentTenantId() tenantId: string,
    @CurrentUser() user: any,
    @Body(new ZodValidationPipe(CloudDbConfigSchema)) body: z.infer<typeof CloudDbConfigSchema>,
  ) {
    const meta = parseCloudDbMeta(body.connectionString);
    if (!meta) return { ok: false, configured: false, error: 'Invalid Postgres connection string.' };
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { appConfig: true },
    });
    const current = (tenant?.appConfig && typeof tenant.appConfig === 'object' ? tenant.appConfig : {}) as Record<string, any>;
    const nextConfig = {
      ...current,
      cloudDbUrlEnc: encryptCloudDbUrl(body.connectionString),
      cloudDbHost: meta.host,
      cloudDbDatabase: meta.database,
      cloudDbUpdatedAt: new Date().toISOString(),
    };
    await this.prisma.$transaction(async (tx) => {
      await tx.tenant.update({
        where: { id: tenantId },
        data: { appConfig: nextConfig },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: user.userId,
          action: 'CLOUD_DB_CONFIG_UPDATED',
          entityType: 'tenant',
          details: { host: meta.host, database: meta.database },
        },
      });
    });
    return { ok: true, configured: true, host: meta.host, database: meta.database };
  }

  @Delete('cloud-db-config')
  @RequirePermissions('business:read')
  async clearCloudDbConfig(@CurrentTenantId() tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { appConfig: true },
    });
    const current = (tenant?.appConfig && typeof tenant.appConfig === 'object' ? tenant.appConfig : {}) as Record<string, any>;
    const { cloudDbUrlEnc: _enc, cloudDbHost: _h, cloudDbDatabase: _d, cloudDbUpdatedAt: _u, ...rest } = current;
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { appConfig: rest },
    });
    return { ok: true, configured: false };
  }

  @Get()
  @RequirePermissions('business:read')
  get(@CurrentTenantId() tenantId: string) {
    return this.prisma.businessProfile.findUnique({ where: { tenantId }, select: { legalName: true, tradeName: true, email: true, phone: true, gstin: true, panNumber: true, website: true, streetAddress: true, city: true, state: true, postalCode: true, country: true, invoicePrefix: true, invoiceNextNumber: true, defaultPaymentTerms: true, notes: true } });
  }

  @Patch()
  @RequirePermissions('business:manage')
  async update(@CurrentTenantId() tenantId: string, @CurrentUser() user: any, @Body(new ZodValidationPipe(ProfileSchema)) body: z.infer<typeof ProfileSchema>) {
    const { invoicePrefix, taxRate: _taxRate, ...fields } = body as any;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.businessProfile.update({ where: { tenantId }, data: { ...fields, invoicePrefix, tradeName: fields.tradeName || null, gstin: fields.gstin || null, panNumber: fields.panNumber || null, website: fields.website || null, defaultPaymentTerms: fields.defaultPaymentTerms || null, notes: fields.notes || null }, select: { legalName: true, tradeName: true, email: true, phone: true, gstin: true, panNumber: true, website: true, streetAddress: true, city: true, state: true, postalCode: true, country: true, invoicePrefix: true, invoiceNextNumber: true, defaultPaymentTerms: true, notes: true } });
      await tx.auditLog.create({ data: { tenantId, userId: user.userId, action: 'BUSINESS_PROFILE_UPDATED', entityType: 'business_profile', details: { updated: true } } });
      return updated;
    });
  }
}
