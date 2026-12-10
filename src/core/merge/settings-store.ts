// US-004 AC-4: one data.json, one key per part. A part's save replaces only
// its own key; the other parts' values, their order and their text stay as
// they were (Obsidian writes data.json as JSON with two spaces).

const isGroup = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The parsed file, or an empty one when `text` is empty, invalid or not an object. */
export function readAll(text: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text);
    return isGroup(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * US-004 | AC-4: `text` (the whole data.json) with the value of `part`
 * replaced, every other key kept in its place; a new part is added at the end.
 */
export function withPart(text: string, part: string, value: unknown): string {
  const all = readAll(text);
  all[part] = value;
  return JSON.stringify(all, null, 2);
}
