// Test support for RPG Publisher US-021 AC-11 (#106): the pure measures of the
// vertical alignment of a picture in the folio row, in a file whose only
// import is the pure measures of #101 (so the tests at the root of the
// repository can read it too). Where each number comes from (Typst CLI 0.14.2,
// Libertinus Serif, probes in ~/Documents/Scratch/rpg-publisher/issue-106/):
// - g0 (2026-12-21): the picture's top and foot against the folio's baseline
//   in 40 variants (1 to 4 lines, facing and single); `top` stands the top at
//   the cap height above the baseline, `center` the middle at half of it;
// - g2 (2026-12-21): the same at body 12 pt (cap 7.106 pt), at a 16 mm bottom
//   margin and in a book without bleed (A5 210 mm high, 25 mm margin);
//   cap height 0.658 em = 5.9220 pt at 9 pt, leading 0.65 em, read to four
//   decimals from the PDF;
// - the room below the baseline to the line 3 mm inside the trim edge is
//   E = bottom margin − D − (bleed + slug) − 3 mm, read from the PDF: 26.68 pt
//   (A5 print, 25 mm incl. bleed), 8.82 pt (16 mm), 35.18 pt (25 mm, no
//   bleed; AC-11's "computed" row, measured at G2), 25.49 pt (25 mm, 12 pt).
// The helpers are checked against those numbers in the first describe block
// of unit/rpgp-issue-106-row-vertical-align.test.ts (SCAR-028).
import {
  footerSize,
  linesThatFit,
  PT_PER_MM,
  pictureHeight,
  roomD,
  type Source,
  sourceText,
} from './rpgp-issue-101-measures';

export * from './rpgp-issue-101-measures';

/** The distance kept clear inside the trim edge, in mm (AC-11, D3). */
export const TRIM_CLEAR_MM = 3;
/** The bleed of the built-in A5 print preset, in mm. */
export const BLEED_MM = 3;
export type RowAlign = 'top' | 'center' | 'bottom';
export const ROW_ALIGNS: RowAlign[] = ['top', 'center', 'bottom'];

/** The cap height at the footer's size (0.658 em). */
export const capHeight = (body = 10): number => 0.658 * footerSize(body);

/**
 * The room E below the folio's baseline down to the line `TRIM_CLEAR_MM` inside
 * the trim edge, for a Typst bottom margin of `marginMm` (which holds the
 * bleed) and a body size.
 */
export const roomE = (
  marginMm: number,
  body = 10,
  bleedMm = BLEED_MM,
): number =>
  marginMm * PT_PER_MM -
  roomD(marginMm, body) -
  (bleedMm + TRIM_CLEAR_MM) * PT_PER_MM;

/** The tallest picture an alignment lets stand (AC-11 Fits). */
export function maxHeight(
  align: RowAlign,
  marginMm: number,
  body = 10,
  bleedMm = BLEED_MM,
): number {
  const d = roomD(marginMm, body);
  const e = roomE(marginMm, body, bleedMm);
  const cap = capHeight(body);
  if (align === 'bottom') return d;
  if (align === 'top') return e + cap;
  return Math.min(2 * d - cap, 2 * e + cap);
}

/** AC-11: two limits within this many points are "the same height". */
export const TIE_PT = 0.01;

/** Which side runs out first: `upper` (text area's foot) or `lower` (trim edge). */
export function tighterSide(
  align: RowAlign,
  marginMm: number,
  body = 10,
  bleedMm = BLEED_MM,
): 'upper' | 'lower' {
  if (align === 'bottom') return 'upper';
  if (align === 'top') return 'lower';
  const d = roomD(marginMm, body);
  const e = roomE(marginMm, body, bleedMm);
  const cap = capHeight(body);
  // Within TIE_PT of each other the limits are "the same height" (AC-11): upper.
  return 2 * e + cap < 2 * d - cap - TIE_PT ? 'lower' : 'upper';
}

/** The height a picture of `lines` is drawn at under `align`. */
export const drawn = (
  lines: number,
  align: RowAlign,
  marginMm = 25,
  body = 10,
  bleedMm = BLEED_MM,
): number =>
  Math.min(
    pictureHeight(lines, body),
    maxHeight(align, marginMm, body, bleedMm),
  );

/** The lines that fit under `align`, rounded down to 0.1. */
export const fitLines = (
  align: RowAlign,
  marginMm = 25,
  body = 10,
  bleedMm = BLEED_MM,
): number => linesThatFit(maxHeight(align, marginMm, body, bleedMm), body);

/**
 * Where a picture of height `h` stands against the baseline (AC-11 Where the
 * picture stands): the points above and below the baseline of its top and foot.
 * `bottom`: foot on the baseline. `top`: top at the cap height. `center`:
 * middle at half the cap height.
 */
export function reach(
  align: RowAlign,
  h: number,
  body = 10,
): {above: number; below: number} {
  const cap = capHeight(body);
  if (align === 'bottom') return {above: h, below: 0};
  if (align === 'top') return {above: cap, below: h - cap};
  return {above: (h + cap) / 2, below: (h - cap) / 2};
}

/** A Typst bottom margin in mm as the page setup writes it (2 decimals). */
export const writtenMm = (mm: number): number => Math.round(mm * 100) / 100;

/**
 * The Typst bottom margin (mm) at which the limit of `align` equals `height`
 * (the inverse of `maxHeight`; `side` picks the limit of `center`).
 */
export function marginFor(
  align: RowAlign,
  height: number,
  side: 'upper' | 'lower' = 'lower',
  body = 10,
  bleedMm = BLEED_MM,
): number {
  const cap = capHeight(body);
  const lead = 0.592 * body;
  const clear = (bleedMm + TRIM_CLEAR_MM) * PT_PER_MM;
  // D = 0.3 × margin + 0.592 body;  E = 0.7 × margin − 0.592 body − clear.
  const fromD = (d: number): number => (d - lead) / (0.3 * PT_PER_MM);
  const fromE = (e: number): number => (e + lead + clear) / (0.7 * PT_PER_MM);
  if (align === 'bottom') return fromD(height);
  if (align === 'top') return fromE(height - cap);
  return side === 'upper'
    ? fromD((height + cap) / 2)
    : fromE((height - cap) / 2);
}

/**
 * The exact text of `MARGINALIA_PICTURE_SHRUNK` when the lower side ran out
 * (AC-11 Warning, owner 2026-12-21, Q1).
 */
export const lowerShrunkText = (
  set: number,
  fit: number,
  align: RowAlign,
  source: Source,
): string =>
  `The chapter marginalia picture is set to ${set} lines (${sourceText(source)}) but only ${fit.toFixed(1)} lines fit above the trim edge with page.rowVerticalAlign "${align}" (3 mm are kept clear for the cut); it is printed at ${fit.toFixed(1)} lines`;
/** The text of the lower side when no room is left (under 1 pt). */
export const lowerNoRoomText = (
  set: number,
  align: RowAlign,
  source: Source,
): string =>
  `The chapter marginalia picture is set to ${set} lines (${sourceText(source)}) but no room is left above the trim edge with page.rowVerticalAlign "${align}" (3 mm are kept clear for the cut); it is not printed (a larger bottom margin gives it room)`;

const escapeRe = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ANY =
  '(?:page\\.marginaliaPictureLines of preset "[^"]+"|page\\.marginaliaPictureLines in the Defaults|built-in \\d+(?:\\.\\d+)?)';
/** `lowerShrunkText` over any of the three source forms. */
export const lowerShrunkPattern = (
  set: number,
  fit: number,
  align: RowAlign,
): RegExp =>
  new RegExp(
    `^${escapeRe(lowerShrunkText(set, fit, align, {kind: 'builtin'})).replace(
      escapeRe('(built-in 2)'),
      `\\(${ANY}\\)`,
    )}$`,
  );
/** `lowerNoRoomText` over any of the three source forms. */
export const lowerNoRoomPattern = (set: number, align: RowAlign): RegExp =>
  new RegExp(
    `^${escapeRe(lowerNoRoomText(set, align, {kind: 'builtin'})).replace(escapeRe('(built-in 2)'), `\\(${ANY}\\)`)}$`,
  );
