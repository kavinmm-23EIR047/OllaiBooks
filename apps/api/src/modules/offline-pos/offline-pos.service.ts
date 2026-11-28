import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

type OfflineSale = {
  id: string;
  sale: Record<string, unknown>;
  updatedAt?: string;
};

@Injectable()
export class OfflinePosService {
  constructor(private readonly prisma: PrismaService) {}

  async syncSales(tenantId: string, sales: OfflineSale[]) {
    const syncedIds = await this.prisma.$transaction(async transaction => {
      const saved = await Promise.all(sales.map(item => transaction.offlinePosSale.upsert({
        where: { tenantId_clientSaleId: { tenantId, clientSaleId: item.id } },
        create: {
          tenantId,
          clientSaleId: item.id,
          sale: item.sale as Prisma.InputJsonValue,
          clientUpdatedAt: item.updatedAt ? new Date(item.updatedAt) : undefined,
        },
        update: {
          sale: item.sale as Prisma.InputJsonValue,
          clientUpdatedAt: item.updatedAt ? new Date(item.updatedAt) : undefined,
          syncedAt: new Date(),
        },
        select: { clientSaleId: true },
      })));
      return saved.map(item => item.clientSaleId);
    });

    return { syncedIds };
  }

  /** Saves the counter's full workspace copy (everything except bills). */
  async saveSnapshot(tenantId: string, data: Record<string, unknown>, clientUpdatedAt?: string) {
    const json = data as Prisma.InputJsonValue;
    const sizeBytes = Buffer.byteLength(JSON.stringify(data));
    const saved = await this.prisma.offlinePosSnapshot.upsert({
      where: { tenantId },
      create: { tenantId, data: json, sizeBytes, clientUpdatedAt: clientUpdatedAt ? new Date(clientUpdatedAt) : undefined },
      update: { data: json, sizeBytes, clientUpdatedAt: clientUpdatedAt ? new Date(clientUpdatedAt) : undefined },
      select: { updatedAt: true, sizeBytes: true },
    });
    return { savedAt: saved.updatedAt.toISOString(), sizeBytes: saved.sizeBytes };
  }

  async getSnapshot(tenantId: string) {
    const snapshot = await this.prisma.offlinePosSnapshot.findUnique({
      where: { tenantId },
      select: { data: true, updatedAt: true, clientUpdatedAt: true },
    });
    const billCount = await this.prisma.offlinePosSale.count({ where: { tenantId } });
    return {
      data: snapshot?.data ?? null,
      savedAt: snapshot?.updatedAt.toISOString() ?? null,
      clientUpdatedAt: snapshot?.clientUpdatedAt?.toISOString() ?? null,
      billCount,
    };
  }

  /** Synced bills, oldest first, in pages (used to restore a device). */
  async listSales(tenantId: string, cursor: string | undefined, take: number) {
    const rows = await this.prisma.offlinePosSale.findMany({
      where: { tenantId },
      orderBy: { id: 'asc' },
      take: take + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: { id: true, sale: true },
    });
    const page = rows.slice(0, take);
    return { items: page.map((row) => row.sale), nextCursor: rows.length > take ? page[page.length - 1].id : null };
  }
}
