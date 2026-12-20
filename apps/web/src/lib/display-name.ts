/**
 * The single display rule for product/line names across the POS.
 *
 * `variantName` is the preferred field for newer order payloads. `variant`
 * is the existing saved line-item field, and `weight` is the product/import
 * field used when no variant was selected.
 */
export interface DisplayNameItem {
  name?: unknown;
  variantName?: unknown;
  variant?: unknown;
  weight?: unknown;
}

const text = (value: unknown) => String(value ?? '').trim();

function withoutStandardSuffix(value: string) {
  return value
    .replace(/\s*\(standard\)\s*$/i, '')
    .replace(/\s+standard\s*$/i, '')
    .trim();
}

/**
 * Returns the name shown to a cashier/customer. The placeholder "Standard"
 * is never displayed; a real weight or selected variant is shown in brackets.
 */
export function displayName(item: DisplayNameItem): string {
  const rawName = text(item.name);
  const name = withoutStandardSuffix(rawName);
  const selected = text(item.variantName) || text(item.variant) || text(item.weight);
  if (!selected || selected.toLowerCase() === 'standard') return name;

  const marker = `(${selected})`;
  const lowerName = name.toLowerCase();
  const lowerMarker = marker.toLowerCase();
  const markerIndex = lowerName.lastIndexOf(lowerMarker);
  if (markerIndex >= 0) {
    const after = name.slice(markerIndex + marker.length).trim();
    if (!after || after.startsWith('+')) return name;
  }

  // Older saved cart lines used "Product 250g". Normalize that legacy shape.
  const plainSuffix = ` ${selected}`.toLowerCase();
  if (lowerName.endsWith(plainSuffix)) {
    return `${name.slice(0, -plainSuffix.length).trim()} ${marker}`.trim();
  }

  return `${name} ${marker}`.trim();
}
