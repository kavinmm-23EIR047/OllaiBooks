/**
 * The client's own cloud database link lives in tenant.appConfig next to the
 * category/module settings that the admin console saves. The admin console never
 * sends these keys, so they must be carried over on every admin save.
 */
const CLOUD_DB_KEYS = [
  'cloudDbUrlEnc',
  'cloudDbHost',
  'cloudDbDatabase',
  'cloudDbUpdatedAt',
  'cloudDbDisconnectedAt',
] as const;

export function asConfigObject(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, any>) : {};
}

/** Admin settings replace everything except the client's cloud database link. */
export function keepCloudDbConfig(current: unknown, next: Record<string, any>): Record<string, any> {
  const saved = asConfigObject(current);
  const kept: Record<string, any> = {};
  for (const key of CLOUD_DB_KEYS) if (saved[key] !== undefined) kept[key] = saved[key];
  return { ...next, ...kept };
}

/** Removes the cloud database link and remembers that the client did it on purpose. */
export function clearCloudDbConfig(current: unknown, now = new Date()): Record<string, any> {
  const rest = { ...asConfigObject(current) };
  for (const key of CLOUD_DB_KEYS) delete rest[key];
  return { ...rest, cloudDbDisconnectedAt: now.toISOString() };
}
