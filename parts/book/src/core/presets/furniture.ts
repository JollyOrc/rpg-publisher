// RPG Publisher US-023 AC-3, AC-4, AC-5, AC-10, AC-12: the model of a page's
// header and footer, made of the effective `PageFurniture`: which half is
// explicit, the slots of each half (the preset's, else the built-in's), the
// style, mirroring, the part overrides and whether page numbers are on. The one
// place that holds the explicit rule, the built-in's slots and the
// page-numbers rule (SCAR-017, SCAR-031): the drawing (T2, T3) and the page
// counting read it, they never repeat it. Pure core: no Obsidian, Node, or I/O
// imports.
import type {FontRole} from '../fonts/types';
import {
  FURNITURE_HALVES,
  FURNITURE_PARTS,
  FURNITURE_SLOTS,
  type FurnitureHalf,
  type FurnitureHalfName,
  type FurnitureItem,
  type FurniturePart,
  type FurnitureParts,
  type FurnitureSlot,
  type FurnitureSlots,
  type MarginaliaAlign,
  type PageFurniture,
} from '../layout/page-setup';

/** AC-10: `page.mirror` when nothing sets it. */
export const BUILTIN_MIRROR = true;
/** AC-5: the font role of a header and a footer when nothing sets it. */
export const BUILTIN_FURNITURE_FONT: FontRole = 'body';
/** AC-5: the built-in size is this share of the body size (9 pt at 10 pt). */
export const BUILTIN_FURNITURE_SIZE_RATIO = 0.9;

/**
 * RPG Publisher US-023 | AC-1: a half is *explicit* when the note has the key
 * with at least one slot written (`none` and `[]` count); a half with no slot,
 * or with style keys only, is not.
 */
export function isExplicit(half: FurnitureHalf | undefined): boolean {
  return half !== undefined && Object.keys(half.slots).length > 0;
}

/** AC-2: the slots of an item list, written compactly. */
const marginalia = (hanging = false): FurnitureItem =>
  hanging ? {kind: 'marginalia', hanging: true} : {kind: 'marginalia'};
const PAGE_NUMBER: FurnitureItem = {kind: 'pageNumber'};

/**
 * RPG Publisher US-023 | AC-3, AC-12: the slots the built-in footer or header
 * is made of, for facing or single pages. The header is `centre:
 * [runningHeader]` (empty with `runningHeader` off). The footer is empty with
 * `folios` off, else (facing) `right: [marginalia, pageNumber]` for `beside`
 * and `right`, `left: [marginalia]` + `right: [pageNumber]` for `left`,
 * `centre: [marginalia]` + `right: [pageNumber]` for `center`; (single)
 * `centre: [pageNumber, marginalia]` with the marginalia hanging for `beside`
 * and `center`, `left: [marginalia]` + `centre: [pageNumber]` for `left`,
 * `centre: [pageNumber]` + `right: [marginalia]` for `right`. A slot the
 * built-in does not use is empty; `marginaliaAlign` is `centre` or `center`.
 */
export function builtinSlots(
  half: FurnitureHalfName,
  furniture: Pick<
    PageFurniture,
    'folios' | 'runningHeader' | 'marginaliaAlign'
  >,
  facing: boolean,
): Required<FurnitureSlots> {
  const none: Required<FurnitureSlots> = {left: [], centre: [], right: []};
  if (half === 'header') {
    return furniture.runningHeader
      ? {...none, centre: [{kind: 'runningHeader'}]}
      : none;
  }
  if (!furniture.folios) return none;
  const asked = furniture.marginaliaAlign ?? 'beside';
  const align: MarginaliaAlign = asked === 'centre' ? 'center' : asked;
  if (facing) {
    if (align === 'left')
      return {...none, left: [marginalia()], right: [PAGE_NUMBER]};
    if (align === 'center')
      return {...none, centre: [marginalia()], right: [PAGE_NUMBER]};
    return {...none, right: [marginalia(), PAGE_NUMBER]};
  }
  if (align === 'left')
    return {...none, left: [marginalia()], centre: [PAGE_NUMBER]};
  if (align === 'right')
    return {...none, centre: [PAGE_NUMBER], right: [marginalia()]};
  return {...none, centre: [PAGE_NUMBER, marginalia(true)]};
}

/** One half of the model: what the global slots are, and the style. */
export interface HalfModel {
  /** AC-1: the preset writes at least one slot of this half. */
  explicit: boolean;
  /** AC-12: the global slots on facing pages, the preset's or the built-in's. */
  facing: Required<FurnitureSlots>;
  /** AC-12: the global slots on single pages. */
  single: Required<FurnitureSlots>;
  /** AC-5: font role, size in pt (absent: 0.9 × the body size) and colour (absent: the text colour). */
  style: {font: FontRole; size?: number; color?: string};
}

/** The model of a book's header and footer. */
export interface FurnitureModel {
  header: HalfModel;
  footer: HalfModel;
  /** AC-10: slots swap on left-hand pages of a facing book. */
  mirror: boolean;
  /** AC-12: the overrides of the preset, in the order of AC-13. */
  parts: FurnitureParts;
  /** AC-4: page numbers are on (see `pageNumbersOn`). */
  pageNumbers: boolean;
}

/** Every `pageNumber` item of `slots`. */
const hasPageNumber = (slots: FurnitureSlots | undefined): boolean =>
  Object.values(slots ?? {}).some((items) =>
    items.some((item) => item.kind === 'pageNumber'),
  );

/**
 * RPG Publisher US-023 | AC-4: whether the book's page numbers are on, the one
 * rule for the page counting (`numbering`, the roman or `none` front matter,
 * the cover's `numbering: none`; US-019 AC-3, US-026 AC-3, AC-4): a
 * `pageNumber` item anywhere (a slot of either half, a part override) means
 * on; else `folios` when the footer is not explicit; else off.
 */
export function pageNumbersOn(furniture: PageFurniture): boolean {
  const slotted = (half: FurnitureHalf | undefined): boolean =>
    hasPageNumber(half?.slots);
  const inParts = Object.values(furniture.parts ?? {}).some((override) =>
    FURNITURE_HALVES.some((half) => hasPageNumber(override?.[half])),
  );
  if (slotted(furniture.header) || slotted(furniture.footer) || inParts)
    return true;
  return !isExplicit(furniture.footer) && furniture.folios;
}

/**
 * RPG Publisher US-023 | AC-1, AC-3, AC-4, AC-5, AC-10, AC-12: the model of
 * `furniture`. An explicit half's slots are the preset's (a slot not written
 * is empty); any other half is the built-in's, which `folios`,
 * `runningHeader` and `marginaliaAlign` build and nothing else reads
 * (AC-4). The style is the half's own keys, else the built-ins.
 */
export function furnitureModel(furniture: PageFurniture): FurnitureModel {
  const half = (name: FurnitureHalfName): HalfModel => {
    const written = furniture[name];
    const explicit = isExplicit(written);
    const slots = (facing: boolean): Required<FurnitureSlots> =>
      explicit
        ? {
            left: written?.slots.left ?? [],
            centre: written?.slots.centre ?? [],
            right: written?.slots.right ?? [],
          }
        : builtinSlots(name, furniture, facing);
    const style = written?.style;
    return {
      explicit,
      facing: slots(true),
      single: slots(false),
      style: {
        font: style?.font ?? BUILTIN_FURNITURE_FONT,
        ...(style?.size === undefined ? {} : {size: style.size}),
        ...(style?.color === undefined ? {} : {color: style.color}),
      },
    };
  };
  return {
    header: half('header'),
    footer: half('footer'),
    mirror: furniture.mirror ?? BUILTIN_MIRROR,
    parts: furniture.parts ?? {},
    pageNumbers: pageNumbersOn(furniture),
  };
}

/**
 * RPG Publisher US-023 | AC-4: the old key that belongs to each half; when the
 * half is explicit the key has no effect and a preset that also sets it warns.
 */
export const OLD_KEYS: Readonly<
  Record<
    FurnitureHalfName,
    readonly ('folios' | 'marginaliaAlign' | 'runningHeader')[]
  >
> = {
  header: ['runningHeader'],
  footer: ['folios', 'marginaliaAlign'],
};

/** What `furnitureConflicts` finds: an explicit half and an old key of it in one note. */
export interface FurnitureConflict {
  half: FurnitureHalfName;
  old: 'folios' | 'marginaliaAlign' | 'runningHeader';
  /** The line of the half's key in the note (null when not known). */
  halfLine: number | null;
  /** The line of the old key in the note (null when not known). */
  oldLine: number | null;
}

/**
 * RPG Publisher US-023 | AC-4 (E4): the conflicts of a preset: for each old
 * key the preset's own `page` group sets, whose half the preset makes
 * explicit. The Defaults never conflict (their old key does not touch an
 * explicit half and says nothing). Once per old key, in the order folios,
 * marginaliaAlign, runningHeader. `runningHeaderLevel`,
 * `marginaliaPictureLines` and `rowVerticalAlign` still apply and never
 * conflict; neither does a part override.
 */
export function furnitureConflicts(
  preset: {
    folios?: boolean;
    marginaliaAlign?: unknown;
    runningHeader?: boolean;
    header?: FurnitureHalf;
    footer?: FurnitureHalf;
  },
  lines: Readonly<Record<string, number>>,
): FurnitureConflict[] {
  const out: FurnitureConflict[] = [];
  for (const old of ['folios', 'marginaliaAlign', 'runningHeader'] as const) {
    if (preset[old] === undefined) continue;
    const half = FURNITURE_HALVES.find((h) => OLD_KEYS[h].includes(old));
    if (half === undefined || !isExplicit(preset[half])) continue;
    out.push({
      half,
      old,
      halfLine: lines[`page.${half}`] ?? null,
      oldLine: lines[`page.${old}`] ?? null,
    });
  }
  return out;
}

/**
 * RPG Publisher US-023 | AC-4: the text of `PAGE_FURNITURE_CONFLICT`:
 * `page.footer (line 13) replaces page.folios (line 9) of preset "Book";
 * page.folios is not used`. Without a preset name (the effective settings do
 * not know it) the `of preset` part is left out; a line not known is left
 * out with its parenthesis.
 */
export function conflictMessage(
  conflict: FurnitureConflict,
  preset?: string,
): string {
  const at = (line: number | null): string =>
    line === null ? '' : ` (line ${line})`;
  const of = preset === undefined ? '' : ` of preset "${preset}"`;
  return `page.${conflict.half}${at(conflict.halfLine)} replaces page.${conflict.old}${at(conflict.oldLine)}${of}; page.${conflict.old} is not used`;
}

/**
 * RPG Publisher US-023 | AC-11, AC-12: the parts a preset overrides, in the
 * order of AC-13 (most specific first), that the book has. A part named in
 * `page.parts` that the book has no page of changes nothing and writes
 * nothing (AC-11); `present` says which parts the book has.
 */
export function overriddenParts(
  furniture: PageFurniture,
  present: ReadonlySet<FurniturePart>,
): FurniturePart[] {
  return FURNITURE_PARTS.filter(
    (part) =>
      present.has(part) &&
      FURNITURE_HALVES.some((half) => furniture.parts?.[part]?.[half]),
  );
}

/** The parts whose pages are told by a range of markers of their own (SCAR-039). */
export const MARKED_PARTS = [
  'colophon',
  'contents',
  'backNotes',
  'padding',
  'glossary',
] as const;
export type MarkedPart = (typeof MARKED_PARTS)[number];

/**
 * RPG Publisher US-023 | AC-11, AC-18 (SCAR-039): the parts that write their
 * own range markers: the marked parts the book has that are overridden, and,
 * when `chapterOpening` is overridden, the colophon, the contents and the
 * back notes the book has (G2-2: they are never chapter openings, so the
 * layout has to tell their pages), and the padding when `addedBlank` is
 * overridden (its pages are not added blanks). A book without an override
 * writes none.
 * The one decider for the emitter of the markers and the one that reads them
 * (SCAR-017).
 */
export function markedParts(
  furniture: PageFurniture,
  present: ReadonlySet<FurniturePart>,
): ReadonlySet<MarkedPart> {
  const overridden = new Set(overriddenParts(furniture, present));
  const asked = new Set<MarkedPart>(
    MARKED_PARTS.filter((part) => overridden.has(part)),
  );
  if (overridden.has('chapterOpening'))
    for (const part of ['colophon', 'contents', 'backNotes'] as const)
      if (present.has(part)) asked.add(part);
  // The padding pages are not added blanks (they keep the global slots when
  // only `addedBlank` is overridden): its range is told as well.
  if (
    overriddenParts(furniture, new Set(FURNITURE_PARTS)).includes(
      'addedBlank',
    ) &&
    present.has('padding')
  )
    asked.add('padding');
  return asked;
}

/** Where a slot of an overridden page comes from (it decides the item keys of AC-9). */
export interface SlotSource {
  /** The slot is written by the preset (an explicit half or a part override), not the built-in's. */
  explicit: boolean;
  /** The part whose override wrote it; null for the global slot. */
  part: FurniturePart | null;
}

/** The slots a half prints on the pages of a part, with where each comes from. */
export interface ResolvedSlots {
  slots: Required<FurnitureSlots>;
  source: Record<FurnitureSlot, SlotSource>;
}

/**
 * RPG Publisher US-023 | AC-12: the slots `half` prints on the pages of
 * `part` for facing or single pages: a slot the override writes replaces that
 * slot (`none` and `[]` empty it); a slot it does not write is the global
 * one (the explicit half's, else the built-in's); a half the override does
 * not write is the global half. Null when the part has no override of the
 * half. Never merges items into a slot.
 */
export function partSlots(
  model: FurnitureModel,
  part: FurniturePart,
  half: FurnitureHalfName,
  facing: boolean,
): ResolvedSlots | null {
  const override = model.parts[part]?.[half];
  if (override === undefined) return null;
  const global = facing ? model[half].facing : model[half].single;
  const slots = {} as Required<FurnitureSlots>;
  const source = {} as Record<FurnitureSlot, SlotSource>;
  for (const slot of FURNITURE_SLOTS) {
    const own = override[slot];
    slots[slot] = own ?? global[slot];
    source[slot] =
      own === undefined
        ? {explicit: model[half].explicit, part: null}
        : {explicit: true, part};
  }
  return {slots, source};
}

/** One item of a slot with its place: the global slot, or a slot of a part override. */
export interface PlacedItem {
  half: FurnitureHalfName;
  slot: FurnitureSlot;
  /** 0-based position in the slot. */
  index: number;
  /** The part whose override wrote the slot; null for a global slot. */
  part: FurniturePart | null;
  item: FurnitureItem;
}

/**
 * RPG Publisher US-023 | AC-9, AC-12: every item of the global slots (for
 * facing or single pages) and of the slots the overrides of `parts` write, in
 * the order of AC-13, each with its place (the key of its warnings and lines).
 * A slot an override does not write is the global one and is listed once.
 */
export function placedItems(
  model: FurnitureModel,
  facing: boolean,
  parts: ReadonlySet<FurniturePart>,
): PlacedItem[] {
  const out: PlacedItem[] = [];
  for (const half of FURNITURE_HALVES) {
    const global = facing ? model[half].facing : model[half].single;
    for (const slot of FURNITURE_SLOTS)
      global[slot].forEach((item, index) =>
        out.push({half, slot, index, part: null, item}),
      );
    for (const part of FURNITURE_PARTS) {
      const own = parts.has(part) ? model.parts[part]?.[half] : undefined;
      if (own === undefined) continue;
      for (const slot of FURNITURE_SLOTS)
        (own[slot] ?? []).forEach((item, index) =>
          out.push({half, slot, index, part, item}),
        );
    }
  }
  return out;
}
