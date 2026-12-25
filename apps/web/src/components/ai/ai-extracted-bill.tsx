/** "taxAmount" or "tax_amount" → "Tax amount". */
const label = (key: string) => {
  const words = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const plain = (value: unknown) => (value === null || value === undefined || value === '' ? '–' : typeof value === 'object' ? JSON.stringify(value) : String(value));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Details the AI read from a bill: single values as a list, item lines as a table. */
export function ExtractedBill({ data }: { data: unknown }) {
  if (!isRecord(data)) return <p>{plain(data)}</p>;
  const entries = Object.entries(data);
  const tables = entries.filter((entry): entry is [string, Array<Record<string, unknown>>] => Array.isArray(entry[1]) && entry[1].length > 0 && entry[1].every(isRecord));
  const single = entries.filter(([key, value]) => !tables.some(([name]) => name === key) && !(Array.isArray(value) && !value.length));
  return (
    <>
      <dl className="ai-fields">{single.map(([key, value]) => <div key={key}><dt>{label(key)}</dt><dd>{Array.isArray(value) ? value.map(plain).join(', ') : plain(value)}</dd></div>)}</dl>
      {tables.map(([key, rows]) => {
        const columns = Array.from(new Set(rows.flatMap(row => Object.keys(row))));
        return (
          <div key={key} className="ai-table">
            <table aria-label={label(key)}>
              <thead><tr>{columns.map(column => <th key={column}>{label(column)}</th>)}</tr></thead>
              <tbody>{rows.map((row, index) => <tr key={index}>{columns.map(column => <td key={column}>{plain(row[column])}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}
