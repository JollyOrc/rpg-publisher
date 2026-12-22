// Test support for RPG Publisher US-023 (#107, configurable header and footer):
// the pure measures of the story, in a file whose only import is the pure
// measures of #106 (so the tests at the root of the repository can read it
// too). Where each number comes from (Typst CLI 0.14.2, Libertinus Serif,
// A5 print; probes in ~/Documents/Scratch/rpg-publisher/issue-107/):
// - g0 (2026-12-22): the header baseline stands 0.7 × the Typst top margin
//   from the page edge (16 / 21 / 26 mm → 31.75 / 41.67 / 51.59 pt, 9 pt);
// - g1 (2026-12-22): widths at 9 pt (Lantern Coast 51.90 pt, Harbour Watch
//   57.14 pt, `12` 8.37 pt), a title wider than the room wraps and its last
//   line stays on the header baseline (lines 11.77 pt apart);
// - g2 (2026-12-22, today's built-in header read from the PDF at b758d8d,
//   `g2/probe/base.json`): the same factor at 13 mm without bleed (25.80 pt),
//   at 5 mm bleed + 4 mm slug, with a slug alone, at body 8, 10 and 12 pt
//   (header 7.2, 9, 10.8 pt) and with DejaVu Sans Mono as the body font: the
//   baseline of the header does not depend on its size, its font or the
//   bleed; only the Typst top margin moves it. The footer's baseline does
//   depend on both (569.78 pt at 12 pt, 569.52 pt in the mono font).
// The helpers are checked against those numbers in
// unit/rpgp-us-023-reader-measures.test.ts (SCAR-028).
import {
  capHeight,
  PT_PER_MM,
  TRIM_CLEAR_MM,
  type RowAlign,
} from './rpgp-issue-106-measures';

export * from './rpgp-issue-106-measures';

/**
 * The baseline of a footer line from the page's top edge, Libertinus Serif:
 * the text area's foot plus the footer's own ascent (0.3 × the Typst bottom
 * margin) plus the cap height at the footer's size (measured at G2 on today's
 * built-in footer at body 8, 10, 12, 16 and 20 pt, that is 7.2 to 18 pt, within
 * 0.05 pt: 567.42 pt at 7.2, 568.60 pt at 9 and 569.78 pt at 10.8 pt on A5
 * print 25 mm; the footer's baseline, unlike the header's, moves with the
 * size).
 */
export const footerBaseline = (
  pageHeightPt: number,
  bottomMm: number,
  size: number,
): number => pageHeightPt - 0.7 * bottomMm * PT_PER_MM + 0.658 * size;

/** The factor of the Typst top margin at which the header's baseline stands. */
export const HEADER_BASELINE_FACTOR = 0.7;

/** The cap height at a text size in pt (0.658 em). */
export const capAt = (size: number): number => 0.658 * size;
/** N lines high at a text size: N × cap + (N − 1) × leading (0.65 em). */
export const heightAt = (lines: number, size: number): number =>
  lines * capAt(size) + (lines - 1) * 0.65 * size;
/** The lines of height `h` at a size, rounded down to 0.1 (as the messages). */
export const linesAt = (h: number, size: number): number =>
  Math.floor(((h + 0.65 * size) / (1.308 * size)) * 10 + 1e-9) / 10;

/** The baseline of the header from the page's top edge, for a Typst top margin in mm. */
export const headerBaseline = (topMm: number): number =>
  HEADER_BASELINE_FACTOR * topMm * PT_PER_MM;
/** The room U from the header baseline up to `TRIM_CLEAR_MM` inside the trim edge. */
export const roomU = (topMm: number, edgeMm: number): number =>
  headerBaseline(topMm) - (edgeMm + TRIM_CLEAR_MM) * PT_PER_MM;
/** The room T from the header baseline down to the text area's top. */
export const roomT = (topMm: number): number =>
  topMm * PT_PER_MM - headerBaseline(topMm);

/**
 * The tallest picture a header alignment lets stand (AC-9 Limits, mirrored):
 * `bottom` ≤ U, `top` ≤ T + cap, `center` the smaller of 2U − cap and 2T + cap.
 * `edgeMm` is bleed + slug; `size` the header's text size.
 */
export function headerMax(
  align: RowAlign,
  topMm: number,
  edgeMm: number,
  size = 9,
): number {
  const u = roomU(topMm, edgeMm);
  const t = roomT(topMm);
  const cap = capAt(size);
  if (align === 'bottom') return u;
  if (align === 'top') return t + cap;
  return Math.min(2 * u - cap, 2 * t + cap);
}

/** The height a header picture of `lines` is drawn at under `align`. */
export const headerDrawn = (
  lines: number,
  align: RowAlign,
  topMm: number,
  edgeMm: number,
  size = 9,
): number =>
  Math.min(heightAt(lines, size), headerMax(align, topMm, edgeMm, size));

/** Which side runs out first in a header: `trim` (toward the page edge) or `text`. */
export function headerSide(
  align: RowAlign,
  topMm: number,
  edgeMm: number,
  size = 9,
): 'trim' | 'text' {
  if (align === 'bottom') return 'trim';
  if (align === 'top') return 'text';
  const u = roomU(topMm, edgeMm);
  const t = roomT(topMm);
  const cap = capAt(size);
  // Within 0.01 pt "the same height": the text side (AC-9 Warning).
  return 2 * u - cap < 2 * t + cap - 0.01 ? 'trim' : 'text';
}

/**
 * Where a picture of height `h` stands against the baseline in the header or
 * the footer (AC-9 Place): points above and below the baseline of its top and
 * foot. `bottom` the foot on the baseline, `top` the top at the cap height,
 * `center` the middle at half the cap height.
 */
export function reachAt(
  align: RowAlign,
  h: number,
  size = 9,
): {above: number; below: number} {
  const cap = capAt(size);
  if (align === 'bottom') return {above: h, below: 0};
  if (align === 'top') return {above: cap, below: h - cap};
  return {above: (h + cap) / 2, below: (h - cap) / 2};
}

/** The A5 text width, W, in points. */
export const W = 320.31;
/** The gap between the items of a slot: 1 em at the half's size. */
export const gapAt = (size = 9): number => size;

/**
 * AC-6 Room: the room of the left and the right slot where the centre has
 * content of width `c`: (W − c)/2 − g.
 */
export const sideRoomWithCentre = (c: number, size = 9, w = W): number =>
  (w - c) / 2 - gapAt(size);
/** The room of the centre slot: W − 2 × the wider side − 2g. */
export const centreRoom = (left: number, right: number, size = 9): number =>
  W - 2 * Math.max(left, right) - 2 * gapAt(size);
/** The room of a side where the centre is empty: W − the other side − g (W when it is empty too). */
export const sideRoomAlone = (other: number, size = 9): number =>
  other === 0 ? W : W - other - gapAt(size);

/** The widths of AC-6 at 9 pt (G1, Typst 0.14.2, Libertinus Serif). */
export const WIDTH_9 = {
  lanternCoast: 51.9,
  lanternCoastDiamond: 60.15,
  harbourWatch: 57.14,
  twelve: 8.37,
  longTitle: 200.24,
} as const;
/** The long title of AC-6. */
export const LONG_TITLE = 'Harbour Watch by the Lantern Coast Guild of Keepers';

/** The two lines of the wrapped header of G1: 29.90 and 41.67 pt, 11.77 pt apart. */
export const WRAP_LINE_GAP = 11.77;

/** The cap height of the built-in footer (kept for the tests of this story). */
export const BUILTIN_CAP = capHeight(10);

/** The names of the eleven parts (AC-11). */
export const PARTS = [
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
] as const;
export type Part = (typeof PARTS)[number];

/** The fixed order of AC-13, most specific first. */
export const PART_ORDER: readonly Part[] = [
  'placedPicture',
  'fullImagePage',
  'cover',
  'addedBlank',
  'padding',
  'chapterOpening',
  'colophon',
  'contents',
  'backNotes',
  'glossary',
  'entriesChapter',
];

/**
 * AC-13: the part whose override decides a page that belongs to `roles`,
 * given the parts that are overridden for the half; null falls through to the
 * global slots. A model of the story's rule, checked against its examples in
 * the unit test, used to say what each PDF test expects.
 */
export function deciding(
  roles: readonly Part[],
  overridden: readonly Part[],
): Part | null {
  return (
    PART_ORDER.find((p) => roles.includes(p) && overridden.includes(p)) ?? null
  );
}

/** The exact messages of AC-15 (the owner reads the texts, open point 12). */
export const MSG = {
  notItem: (path: string): string =>
    `${path} is not an item: use pageNumber, runningHeader, marginalia, text or picture`,
  notSlot: (path: string): string =>
    `${path} is not a slot: use left, centre or right`,
  slotType: (path: string): string => `${path} must be a list of items or none`,
  halfType: (path: string): string =>
    `${path} must be a group of slots or none`,
  notPart: (path: string): string =>
    `${path} is not a part: use cover, colophon, contents, chapterOpening, addedBlank, padding, glossary, entriesChapter, backNotes, placedPicture or fullImagePage`,
  partType: (path: string): string =>
    `${path} must be none or a group with header and footer`,
  notHalf: (path: string): string =>
    `${path} is not a half: use header or footer`,
  badPath: (path: string): string =>
    `${path} must be a picture (png, jpg, jpeg, gif, webp, svg) written as a vault path`,
  badLines: (path: string): string => `${path} must be a number from 1 to 10`,
  badText: (path: string): string => `${path} must be text`,
  mirror: 'page.mirror must be true or false',
  /** G2-5 (AC-15, AC-17): the Defaults refuse the new keys. */
  presetOnly: (path: string): string =>
    `${path} can be set in a preset note only`,
  font: (half: string): string =>
    `page.${half}.font must be "body", "heading", "caption" or "code"`,
  size: (half: string): string =>
    `page.${half}.size must be a number of pt greater than 0 and at most 200`,
  color: (half: string): string =>
    `page.${half}.color must be a colour written #rrggbb`,
};

/** The text of `PAGE_FURNITURE_CONFLICT` (AC-4). */
export const conflictText = (
  half: 'header' | 'footer',
  halfLine: number,
  old: string,
  oldLine: number,
  preset: string,
): string =>
  `page.${half} (line ${halfLine}) replaces page.${old} (line ${oldLine}) of preset "${preset}"; page.${old} is not used`;
