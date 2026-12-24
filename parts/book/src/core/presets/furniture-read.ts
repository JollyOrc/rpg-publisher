// RPG Publisher US-023 AC-1, AC-2, AC-5, AC-10, AC-11, AC-12, AC-15: reads the
// header and footer keys of a preset note's `page` group: slots, items, style,
// mirroring and the part overrides. The raw keys of the page group are read in
// `parse.ts` only; it hands the values here (SCAR-017, SCAR-031). Pure core: no
// Obsidian, Node, or I/O imports.
import {FONT_ROLES, MAX_FONT_SIZE} from '../fonts/types';
import {
  FURNITURE_HALVES,
  FURNITURE_PARTS,
  FURNITURE_SLOTS,
  type FurnitureHalf,
  type FurnitureHalfName,
  type FurnitureItem,
  type FurniturePartOverride,
  type FurnitureParts,
  type FurnitureSlot,
  type FurnitureSlots,
  type FurnitureStyle,
} from '../layout/page-setup';
import {isMarginPicture} from '../markers';
import {HEX_COLOUR} from '../values';
import {isGroup, type Group, type Problem} from './field-readers';

/** The messages of AC-15, each naming the key's own path. */
export const FURNITURE_MESSAGES = {
  notItem: (path: string): string =>
    `${path} is not an item: use pageNumber, runningHeader, marginalia, text or picture`,
  notSlot: (path: string): string =>
    `${path} is not a slot: use left, centre or right`,
  slotType: (path: string): string => `${path} must be a list of items or none`,
  halfType: (path: string): string =>
    `${path} must be a group of slots or none`,
  notPart: (path: string): string =>
    `${path} is not a part: use ${PART_TEXT_ORDER.slice(0, -1).join(', ')} or ${PART_TEXT_ORDER[PART_TEXT_ORDER.length - 1]}`,
  partType: (path: string): string =>
    `${path} must be none or a group with header and footer`,
  partsType: (path: string): string => `${path} must be a group of parts`,
  notHalf: (path: string): string =>
    `${path} is not a half: use header or footer`,
  badPath: (path: string): string =>
    `${path} must be a picture (png, jpg, jpeg, gif, webp, svg) written as a vault path`,
  badLines: (path: string): string => `${path} must be a number from 1 to 10`,
  badText: (path: string): string => `${path} must be text`,
  /** #114: `marginalia: {beside: …}`. */
  besideSlot: (path: string): string =>
    `${path} can be used in the centre slot only`,
  besideTwice: (path: string): string =>
    `${path} is written twice in this slot; write it once`,
  badBeside: (path: string): string => `${path} must be true or false`,
  mirror: 'page.mirror must be true or false',
  twice: (path: string, other: string): string =>
    `${path} is written twice (also as ${other}); write it once`,
  font: (half: string): string =>
    `${half}.font must be "body", "heading", "caption" or "code"`,
  size: (half: string): string =>
    `${half}.size must be a number of pt greater than 0 and at most ${MAX_FONT_SIZE}`,
  color: (half: string): string =>
    `${half}.color must be a colour written #rrggbb`,
  /** G2-5 (AC-15, AC-17): the Defaults hold none of the four keys. */
  presetOnly: (path: string): string =>
    `${path} can be set in a preset note only`,
};

/** The order of the part names in the message of AC-15. */
const PART_TEXT_ORDER: readonly string[] = [
  'cover',
  'colophon',
  'contents',
  'chapterOpening',
  'addedBlank',
  'padding',
  'glossary',
  'entriesChapter',
  'backNotes',
  'placedPicture',
  'fullImagePage',
];

/** Style keys of a half, with the names they are also written by. */
const STYLE_KEYS = ['font', 'size', 'color', 'colour'] as const;

/**
 * US-023 | AC-2, AC-15: the bare words that are items, exactly (`pagenumber`
 * is not one).
 */
const BARE_ITEMS = ['pageNumber', 'runningHeader', 'marginalia'] as const;

/**
 * RPG Publisher US-023 | AC-2: the `lines` of a picture or marginalia item: a
 * finite number from 1 to 10, fractions allowed. Text (`"2"`), a flag, NaN
 * and infinity are refused.
 */
function isLines(value: unknown): value is number {
  return typeof value === 'number' && value >= 1 && value <= 10;
}

/**
 * RPG Publisher US-023 | AC-6, AC-15 (#114): reads the `beside` of a marginalia
 * item at `path`: whether the row hangs beside the centre. Not written, empty
 * and `false` are no. Refused (null): a value that is not true or false, a side
 * slot, and a second one in the slot (`before`: the items read so far).
 */
function readBeside(
  value: unknown,
  path: string,
  slot: FurnitureSlot,
  before: readonly FurnitureItem[],
  problems: Problem[],
): boolean | null {
  if (value === undefined || value === null || value === false) return false;
  const refuse = (message: string): null => {
    problems.push({path, message});
    return null;
  };
  if (value !== true) return refuse(FURNITURE_MESSAGES.badBeside(path));
  if (slot !== 'centre') return refuse(FURNITURE_MESSAGES.besideSlot(path));
  if (before.some((item) => item.kind === 'marginalia' && item.hanging))
    return refuse(FURNITURE_MESSAGES.besideTwice(path));
  return true;
}

/**
 * RPG Publisher US-023 | AC-2, AC-15: reads one item of a slot at `path`
 * (`page.footer.right[2]`): one of the three bare words, or a group with one
 * key among `text`, `picture` and `marginalia`. A group with two of them, with
 * another key, or any other value is not an item; a problem inside a group
 * names the key's own path. `slot` holds the item and `before` the items read
 * from it so far: `beside` (#114) is for the centre slot, once. Returns null
 * when refused.
 */
function readItem(
  value: unknown,
  path: string,
  slot: FurnitureSlot,
  before: readonly FurnitureItem[],
  problems: Problem[],
): FurnitureItem | null {
  const notItem = (): null => {
    problems.push({path, message: FURNITURE_MESSAGES.notItem(path)});
    return null;
  };
  if (typeof value === 'string') {
    const bare = BARE_ITEMS.find((word) => word === value);
    if (bare === undefined) return notItem();
    return bare === 'marginalia' ? {kind: 'marginalia'} : {kind: bare};
  }
  if (!isGroup(value)) return notItem();
  const keys = Object.keys(value);
  const key = keys[0];
  if (keys.length !== 1 || key === undefined) return notItem();
  const inner = value[key];
  if (key === 'text') {
    if (typeof inner === 'string') return {kind: 'text', text: inner};
    problems.push({
      path: `${path}.text`,
      message: FURNITURE_MESSAGES.badText(`${path}.text`),
    });
    return null;
  }
  if (key === 'marginalia') {
    if (inner === null || inner === undefined) return {kind: 'marginalia'};
    if (!isGroup(inner)) return notItem();
    if (Object.keys(inner).some((k) => k !== 'lines' && k !== 'beside'))
      return notItem();
    const hanging = readBeside(
      inner['beside'],
      `${path}.marginalia.beside`,
      slot,
      before,
      problems,
    );
    if (hanging === null) return null;
    const item: FurnitureItem = hanging
      ? {kind: 'marginalia', hanging: true}
      : {kind: 'marginalia'};
    const lines = inner['lines'];
    if (lines === undefined || lines === null) return item;
    if (isLines(lines)) return {...item, lines};
    problems.push({
      path: `${path}.marginalia.lines`,
      message: FURNITURE_MESSAGES.badLines(`${path}.marginalia.lines`),
    });
    return null;
  }
  if (key === 'picture') {
    if (inner !== null && inner !== undefined && !isGroup(inner))
      return notItem();
    const group: Group = inner ?? {};
    if (Object.keys(group).some((k) => k !== 'path' && k !== 'lines'))
      return notItem();
    const file = group['path'];
    if (typeof file !== 'string' || !isMarginPicture(file)) {
      problems.push({
        path: `${path}.picture.path`,
        message: FURNITURE_MESSAGES.badPath(`${path}.picture.path`),
      });
      return null;
    }
    const lines = group['lines'];
    if (lines === undefined || lines === null)
      return {kind: 'picture', path: file};
    if (isLines(lines)) return {kind: 'picture', path: file, lines};
    problems.push({
      path: `${path}.picture.lines`,
      message: FURNITURE_MESSAGES.badLines(`${path}.picture.lines`),
    });
    return null;
  }
  return notItem();
}

/**
 * RPG Publisher US-023 | AC-1, AC-15: reads the slots written in `group`
 * (`left`, `centre` or `center`, `right`; every other key in `skip` is left to
 * the caller). A slot is a list of items, `none` or `[]` (both an empty list);
 * `null` is not written. Another key is `not a slot`. Slots come out in the
 * order left, centre, right. A slot written twice (`centre` and `center`) is
 * refused at the second one.
 */
function readSlots(
  group: Group,
  path: string,
  skip: readonly string[],
  problems: Problem[],
): FurnitureSlots {
  const out: FurnitureSlots = {};
  const found = new Map<FurnitureSlot, string>();
  for (const key of Object.keys(group)) {
    if (skip.includes(key)) continue;
    const at = `${path}.${key}`;
    const slot = key === 'center' ? 'centre' : key;
    const name = FURNITURE_SLOTS.find((s) => s === slot);
    if (name === undefined) {
      problems.push({path: at, message: FURNITURE_MESSAGES.notSlot(at)});
      continue;
    }
    const value = group[key];
    if (value === null || value === undefined) continue;
    const earlier = found.get(name);
    if (earlier !== undefined) {
      problems.push({path: at, message: FURNITURE_MESSAGES.twice(at, earlier)});
      continue;
    }
    found.set(name, key);
    if (value === 'none') {
      out[name] = [];
    } else if (Array.isArray(value)) {
      const items: FurnitureItem[] = [];
      value.forEach((raw: unknown, i) => {
        const item = readItem(raw, `${at}[${i + 1}]`, name, items, problems);
        if (item !== null) items.push(item);
      });
      out[name] = items;
    } else {
      problems.push({path: at, message: FURNITURE_MESSAGES.slotType(at)});
    }
  }
  const ordered: FurnitureSlots = {};
  for (const slot of FURNITURE_SLOTS) {
    const items = out[slot];
    if (items !== undefined) ordered[slot] = items;
  }
  return ordered;
}

/**
 * RPG Publisher US-023 | AC-5, AC-15: the style keys of a half: `font` (the
 * four roles), `size` (greater than 0, at most 200 pt) and `color`
 * (`#rrggbb`; `colour` is the same key). A refused value is a problem at the
 * key as written, naming `color`.
 */
function readStyle(
  group: Group,
  path: string,
  problems: Problem[],
): FurnitureStyle | undefined {
  const style: FurnitureStyle = {};
  const refuse = (key: string, message: string): void => {
    problems.push({path: `${path}.${key}`, message});
  };
  const font = group['font'];
  if (font !== undefined && font !== null) {
    const role = FONT_ROLES.find((r) => r === font);
    if (role === undefined) refuse('font', FURNITURE_MESSAGES.font(path));
    else style.font = role;
  }
  const size = group['size'];
  if (size !== undefined && size !== null) {
    if (typeof size === 'number' && size > 0 && size <= MAX_FONT_SIZE)
      style.size = size;
    else refuse('size', FURNITURE_MESSAGES.size(path));
  }
  const seen: string[] = [];
  for (const key of ['color', 'colour']) {
    const colour = group[key];
    if (colour === undefined || colour === null) continue;
    if (seen.length > 0) {
      refuse(key, FURNITURE_MESSAGES.twice(`${path}.${key}`, seen[0] ?? ''));
      continue;
    }
    seen.push(key);
    if (typeof colour === 'string' && HEX_COLOUR.test(colour))
      style.color = colour;
    else refuse(key, FURNITURE_MESSAGES.color(path));
  }
  return Object.keys(style).length === 0 ? undefined : style;
}

/**
 * RPG Publisher US-023 | AC-1, AC-5, AC-15: reads `page.header` or
 * `page.footer` at `path`: a group of slots and style keys, or `none` (all
 * three slots empty). A group with no slot or an empty group is kept with its
 * style only, or not at all (it is not explicit). Another value is a problem.
 * Returns undefined when nothing is kept.
 */
export function readHalf(
  value: unknown,
  path: string,
  problems: Problem[],
): FurnitureHalf | undefined {
  if (value === 'none') return {slots: {left: [], centre: [], right: []}};
  if (!isGroup(value)) {
    problems.push({path, message: FURNITURE_MESSAGES.halfType(path)});
    return undefined;
  }
  const slots = readSlots(value, path, STYLE_KEYS, problems);
  const style = readStyle(value, path, problems);
  if (Object.keys(slots).length === 0 && style === undefined) return undefined;
  return {slots, ...(style === undefined ? {} : {style})};
}

/**
 * RPG Publisher US-023 | AC-12, AC-15: reads one part override at `path`:
 * `none` (both halves empty) or a group with `header` and/or `footer`, each
 * `none` or a group of slots written as in AC-1. A half that is not written,
 * or written with no slot, is the global one. Style keys are not read here
 * (D5: no style per part): they are not slots.
 */
function readPartOverride(
  value: unknown,
  path: string,
  problems: Problem[],
): FurniturePartOverride | undefined {
  const empty = (): FurnitureSlots => ({left: [], centre: [], right: []});
  if (value === 'none') return {header: empty(), footer: empty()};
  if (!isGroup(value)) {
    problems.push({path, message: FURNITURE_MESSAGES.partType(path)});
    return undefined;
  }
  const out: FurniturePartOverride = {};
  for (const key of Object.keys(value)) {
    const at = `${path}.${key}`;
    const half: FurnitureHalfName | undefined = FURNITURE_HALVES.find(
      (h) => h === key,
    );
    if (half === undefined) {
      problems.push({path: at, message: FURNITURE_MESSAGES.notHalf(at)});
      continue;
    }
    const raw = value[key];
    if (raw === null || raw === undefined) continue;
    if (raw === 'none') {
      out[half] = empty();
    } else if (!isGroup(raw)) {
      problems.push({path: at, message: FURNITURE_MESSAGES.halfType(at)});
    } else {
      const slots = readSlots(raw, at, [], problems);
      if (Object.keys(slots).length > 0) out[half] = slots;
    }
  }
  const ordered: FurniturePartOverride = {};
  for (const half of FURNITURE_HALVES) {
    const slots = out[half];
    if (slots !== undefined) ordered[half] = slots;
  }
  return Object.keys(ordered).length === 0 ? undefined : ordered;
}

/**
 * RPG Publisher US-023 | AC-11, AC-12, AC-15: reads `page.parts`: a group
 * whose keys are the eleven part names (exactly), each `none` or a group.
 * Parts come out in the order of AC-13.
 */
export function readParts(
  value: unknown,
  path: string,
  problems: Problem[],
): FurnitureParts | undefined {
  if (!isGroup(value)) {
    problems.push({path, message: FURNITURE_MESSAGES.partsType(path)});
    return undefined;
  }
  const found: FurnitureParts = {};
  for (const key of Object.keys(value)) {
    const at = `${path}.${key}`;
    const part = FURNITURE_PARTS.find((p) => p === key);
    if (part === undefined) {
      problems.push({path: at, message: FURNITURE_MESSAGES.notPart(at)});
      continue;
    }
    const raw = value[key];
    if (raw === null || raw === undefined) continue;
    const override = readPartOverride(raw, at, problems);
    if (override !== undefined) found[part] = override;
  }
  const out: FurnitureParts = {};
  for (const part of FURNITURE_PARTS) {
    const override = found[part];
    if (override !== undefined) out[part] = override;
  }
  return Object.keys(out).length === 0 ? undefined : out;
}
