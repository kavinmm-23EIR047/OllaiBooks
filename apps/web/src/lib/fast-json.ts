// Saved records (bills, products…) are never edited in place: a change makes a
// new object. So the JSON text of an unchanged record can be reused, and saving
// one new bill no longer rebuilds the text of thousands of old ones.
const cache = new WeakMap<object, string>();

function recordJson(record: unknown): string {
  if (!record || typeof record !== 'object') return JSON.stringify(record) ?? 'null';
  const known = cache.get(record);
  if (known !== undefined) return known;
  const text = JSON.stringify(record) ?? 'null';
  cache.set(record, text);
  return text;
}

/** Same text as JSON.stringify(data) for a plain object holding lists of records. */
export function stringifyRecords(data: Record<string, unknown>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(data)) {
    const text = Array.isArray(value) ? `[${value.map(recordJson).join(',')}]` : JSON.stringify(value);
    if (text !== undefined) parts.push(`${JSON.stringify(key)}:${text}`);
  }
  return `{${parts.join(',')}}`;
}
