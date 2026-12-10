// US-008 AC-1: reading and replacing one field of the Defaults, by path, for
// the settings tab. Pure core: no Obsidian, Node, or I/O imports.
import type {PresetFields} from './schema';

/** The path of a field: `['highlightColor']`, `['page', 'margins', 'top']`. */
export type FieldPath = readonly string[];

/** The value at `path`, or `undefined` when a part of the path is missing. */
export function getField(fields: PresetFields, path: FieldPath): unknown {
  let node: unknown = fields;
  for (const key of path) {
    if (
      typeof node !== 'object' ||
      node === null ||
      !Object.hasOwn(node, key)
    ) {
      return undefined;
    }
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

/**
 * A copy of `fields` with the value at `path` replaced. `undefined` removes the
 * field, and a group (`page`, `margins`) that becomes empty is removed with
 * it. `fields` is not changed.
 */
export function withField(
  fields: PresetFields,
  path: FieldPath,
  value: unknown,
): PresetFields {
  const copy = JSON.parse(JSON.stringify(fields)) as Record<string, unknown>;
  const put = (node: Record<string, unknown>, rest: FieldPath): void => {
    const [key, ...tail] = rest as [string, ...string[]];
    if (tail.length === 0) {
      if (value === undefined) delete node[key];
      else node[key] = value;
      return;
    }
    const child = node[key];
    const group =
      typeof child === 'object' && child !== null && !Array.isArray(child)
        ? (child as Record<string, unknown>)
        : {};
    if (value !== undefined || Object.hasOwn(node, key)) put(group, tail);
    if (Object.keys(group).length === 0) delete node[key];
    else node[key] = group;
  };
  put(copy, path);
  return copy as PresetFields;
}

/**
 * US-048 AC-3 (#212): the `images.kinds` row's text to a value to save:
 * `diagram: 90, flavour: 40` to the group `{diagram: 90, flavour: 40}` (a
 * numeric value as a number, anything else as written). A pair without `:`
 * gives the raw text back, so the validation reports `images.kinds must be a
 * group of settings`; a bad name or value is kept in the group, so the
 * validation reports `images.kinds.<name>`. Pure (SCAR-031).
 */
export function kindsTextToValue(text: string): unknown {
  const pairs = text.split(',');
  const out: Record<string, unknown> = {};
  for (const pair of pairs) {
    const colon = pair.indexOf(':');
    if (colon < 0) return text;
    const name = pair.slice(0, colon).trim();
    const raw = pair.slice(colon + 1).trim();
    if (name === '') return text;
    const asNumber = Number(raw);
    out[name] = raw !== '' && !Number.isNaN(asNumber) ? asNumber : raw;
  }
  return out;
}

/**
 * US-048 AC-3 (#212): a `images.kinds` value as the row writes it
 * (`diagram: 90, flavour: 40`); anything else as before (`String(value)`).
 */
export function kindsValueToText(value: unknown): string {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return String(value);
  }
  return Object.entries(value as Record<string, unknown>)
    .map(([name, kind]) => `${name}: ${String(kind)}`)
    .join(', ');
}
