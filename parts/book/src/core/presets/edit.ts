// US-008 AC-1: reading and replacing one field of the Defaults, by path, for
// the settings tab. Pure core: no Obsidian, Node, or I/O imports.
import {IMAGE_PLACES} from '../layout/page-setup';
import {isGroup} from './field-readers';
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
  return copy;
}

/** A numeric text as a number, anything else as written. */
function numberOrText(raw: string): number | string {
  const asNumber = Number(raw);
  return raw !== '' && !Number.isNaN(asNumber) ? asNumber : raw;
}

/** RPG Publisher US-019 D2: a placement word, alone or with one more word. */
const PLACE_TEXT = new RegExp(
  `^(${IMAGE_PLACES.join('|')})(?:\\s+(\\S+))?$`,
  'i',
);

/**
 * RPG Publisher US-019 D2: one kind of the row's text: `bleed` to
 * `{place: 'bleed'}`, `page 80` to `{place: 'page', min: 80}` (the place word
 * in any case, written in lower case; a `min` that is no number is kept, so
 * the validation reports `images.kinds.<name>.min`). Anything else is a number
 * or the text as written (US-048 AC-3).
 */
function kindTextToValue(raw: string): unknown {
  const match = PLACE_TEXT.exec(raw);
  if (match === null) return numberOrText(raw);
  const place = (match[1] as string).toLowerCase();
  return match[2] === undefined
    ? {place}
    : {place, min: numberOrText(match[2])};
}

/**
 * US-048 AC-3 (#212): the `images.kinds` row's text to a value to save:
 * `diagram: 90, flavour: 40` to the group `{diagram: 90, flavour: 40}` (a
 * numeric value as a number, anything else as written). A pair without `:`
 * gives the raw text back, so the validation reports `images.kinds must be a
 * group of settings`; a bad name or value is kept in the group, so the
 * validation reports `images.kinds.<name>`. Pure (SCAR-031).
 * RPG Publisher US-019 D2: `plate: bleed, map: page 80` gives groups with
 * `place` and `min`, mixed with numbers in any order; the order is kept.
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
    out[name] = kindTextToValue(raw);
  }
  return out;
}

/**
 * US-048 AC-3 (#212): a `images.kinds` value as the row writes it
 * (`diagram: 90, flavour: 40`); anything else as before (`String(value)`).
 * RPG Publisher US-019 D2: a group as its place and `min`
 * (`plate: bleed, map: page 80`), which `kindsTextToValue` reads back.
 */
export function kindsValueToText(value: unknown): string {
  if (!isGroup(value)) return String(value);
  const kindText = (kind: unknown): string =>
    isGroup(kind)
      ? [kind.place, kind.min]
          .filter((part) => part !== undefined)
          .map(String)
          .join(' ')
      : String(kind);
  return Object.entries(value)
    .map(([name, kind]) => `${name}: ${kindText(kind)}`)
    .join(', ');
}
