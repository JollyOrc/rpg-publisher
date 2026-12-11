// US-007 AC-1: the text of a loose (YAML or settings) value without the
// lint-forbidden `String(unknown)`; the result is the one `String(value)` gave.

/**
 * US-007 AC-1: `String(value)` for a value of unknown type.
 *
 * Strings stay, numbers, booleans, null and undefined are converted, an array
 * joins its items with commas (null and undefined items become empty), and any
 * other object is the text `[object Object]`.
 */
export function scalarText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return (value as unknown[])
      .map((item) =>
        item === undefined || item === null ? '' : scalarText(item),
      )
      .join(',');
  }
  if (
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint' ||
    typeof value === 'symbol'
  )
    return String(value);
  if (value === undefined || value === null) return String(value);
  return '[object Object]';
}
