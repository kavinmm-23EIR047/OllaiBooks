import { OfflinePosService } from './offline-pos.service';

describe('OfflinePosService snapshot product tombstones', () => {
  it('removes deleted product IDs from merged snapshot products across syncs', async () => {
    const upsert = jest.fn().mockResolvedValue({
      updatedAt: new Date('2026-12-11T09:00:00.000Z'),
      sizeBytes: 256,
    });
    const findUnique = jest.fn().mockResolvedValue({
      data: {
        products: [
          { id: 'prod-1', name: 'Mouse' },
          { id: 'prod-2', name: 'Keyboard' },
        ],
        deletedProductIds: ['prod-old'],
      },
    });
    const prisma: any = {
      offlinePosSnapshot: { findUnique, upsert },
    };

    const service = new OfflinePosService(prisma);
    await service.saveSnapshot('tenant-1', {
      products: [{ id: 'prod-2', name: 'Keyboard Pro' }],
      deletedProductIds: ['prod-1'],
    });

    expect(upsert).toHaveBeenCalledTimes(1);
    const savedData = upsert.mock.calls[0][0].update.data;
    expect(savedData.deletedProductIds).toEqual(['prod-old', 'prod-1']);
    expect(savedData.products).toEqual([{ id: 'prod-2', name: 'Keyboard Pro' }]);
  });
});
