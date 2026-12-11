import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

type OfflineSale = {
  id: string;
  sale: Record<string, unknown>;
  updatedAt?: string;
};

function mergeDeletedIds(previous: unknown, incoming: unknown): string[] {
  const prevIds = Array.isArray(previous) ? previous.filter((id): id is string => typeof id === 'string') : [];
  const nextIds = Array.isArray(incoming) ? incoming.filter((id): id is string => typeof id === 'string') : [];
  return Array.from(new Set([...prevIds, ...nextIds])).slice(-5000);
}

function mergeSnapshotRecords(previous: unknown, incoming: unknown, excludedIds?: Set<string>): unknown {
  const filterExcluded = (items: unknown[]) => (
    excludedIds && excludedIds.size
      ? items.filter((item) => {
          const id = item && typeof item === 'object' ? (item as { id?: unknown }).id : undefined;
          return typeof id !== 'string' || !excludedIds.has(id);
        })
      : items
  );
  if (!Array.isArray(incoming) || !Array.isArray(previous)) {
    const base = incoming ?? previous;
    return Array.isArray(base) ? filterExcluded(base) : base;
  }
  const merged = [...previous];
  const indexes = new Map<string, number>();
  merged.forEach((item, index) => {
    if (item && typeof item === 'object' && typeof (item as { id?: unknown }).id === 'string') {
      indexes.set((item as { id: string }).id, index);
    }
  });
  for (const item of incoming) {
    const id = item && typeof item === 'object' ? (item as { id?: unknown }).id : undefined;
    const index = typeof id === 'string' ? indexes.get(id) : undefined;
    if (index === undefined) {
      if (typeof id === 'string') indexes.set(id, merged.length);
      merged.push(item);
    } else {
      merged[index] = item;
    }
  }
  return filterExcluded(merged);
}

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
    const current = await this.prisma.offlinePosSnapshot.findUnique({ where: { tenantId }, select: { data: true } });
    const previous = current?.data && typeof current.data === 'object' && !Array.isArray(current.data)
      ? current.data as Record<string, unknown>
      : {};
    const mergedData = { ...previous, ...data };
    const mergedDeletedProductIds = mergeDeletedIds(previous.deletedProductIds, data.deletedProductIds);
    if (mergedDeletedProductIds.length || Array.isArray(previous.deletedProductIds) || Array.isArray(data.deletedProductIds)) {
      mergedData.deletedProductIds = mergedDeletedProductIds;
    }
    const excludedProducts = new Set(mergedDeletedProductIds);
    for (const field of ['products', 'purchases', 'inventory', 'reminders'] as const) {
      mergedData[field] = mergeSnapshotRecords(
        previous[field],
        data[field],
        field === 'products' ? excludedProducts : undefined,
      );
    }
    const json = mergedData as Prisma.InputJsonValue;
    const sizeBytes = Buffer.byteLength(JSON.stringify(mergedData));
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
