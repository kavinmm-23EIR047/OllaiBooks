/** Hosting refuses a request body over about 4.5 MB, so a large cloud copy is sent in parts. */
export const PART_CHARS = 1_500_000; // up to 3 bytes each (Tamil), before compression
export const PART_ROWS = 400;

const TABLES = ['sales', 'products', 'purchases', 'stock', 'website_orders'] as const;

/**
 * Splits one upload into small ones. Rows go first; shop settings and deletions go in the last
 * part, so an upload that stops halfway never replaces settings or removes anything.
 */
export function splitCloudPush(payload: Record<string, unknown>, maxChars = PART_CHARS, maxRows = PART_ROWS): Record<string, unknown>[] {
  const parts: Record<string, unknown>[] = [];
  let part: Record<string, unknown[]> = {};
  let chars = 0;
  let rows = 0;
  const close = () => {
    if (rows) parts.push({ workspaceId: payload.workspaceId, rowsOnly: true, ...part });
    part = {}; chars = 0; rows = 0;
  };
  const rest = { ...payload };
  for (const table of TABLES) {
    const list = payload[table];
    if (!Array.isArray(list)) continue;
    rest[table] = [];
    for (const row of list) {
      const size = JSON.stringify(row)?.length || 0;
      if (rows && (chars + size > maxChars || rows >= maxRows)) close();
      (part[table] ||= []).push(row);
      chars += size;
      rows += 1;
    }
  }
  close();
  return [...parts, rest];
}
