import { clearCloudDbConfig, keepCloudDbConfig } from './cloud-db-config';

describe('cloud database link in tenant config', () => {
  const saved = { category: 'bakery', features: { kot: true }, cloudDbUrlEnc: 'enc', cloudDbHost: 'h', cloudDbDatabase: 'd', cloudDbUpdatedAt: 't' };

  it('survives an admin category/module save', () => {
    expect(keepCloudDbConfig(saved, { category: 'software', features: {} })).toEqual({
      category: 'software', features: {}, cloudDbUrlEnc: 'enc', cloudDbHost: 'h', cloudDbDatabase: 'd', cloudDbUpdatedAt: 't',
    });
  });

  it('adds nothing for a tenant without a cloud database', () => {
    expect(keepCloudDbConfig(null, { category: 'general' })).toEqual({ category: 'general' });
  });

  it('keeps admin settings on disconnect and remembers it, also after an admin save', () => {
    const cleared = clearCloudDbConfig(saved, new Date('2026-12-24T00:00:00Z'));
    expect(cleared).toEqual({ category: 'bakery', features: { kot: true }, cloudDbDisconnectedAt: '2026-12-24T00:00:00.000Z' });
    expect(keepCloudDbConfig(cleared, { category: 'general' }).cloudDbDisconnectedAt).toBeDefined();
  });
});
