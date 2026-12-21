// Test support for RPG Publisher US-021 AC-10 (#101): the pure measures of the
// story, in a file with no import so that the tests at the root of the
// repository can read them too (parts/book's support/book.ts reads its fonts by
// a path relative to parts/book). See rpgp-issue-101.ts for where each number
// comes from (measured at G2, 2026-12-21, Typst CLI 0.14.2, Libertinus Serif).

export const PT_PER_MM = 72 / 25.4;
/**
 * Time limit of a PDF test of #101, from the measurement of G3 (2026-12-21,
 * SCAR-030; JSON reports in ~/Documents/Scratch/rpg-publisher/issue-101/
 * g3-tests/): a compile takes 0.1 to 0.3 s alone; the slowest test of the
 * files (a loop over eight pictures and two page sides) took 0.9 s alone and
 * 16.2 s with the whole machine busy (load average 12 on 8 cores, 15 files at
 * once). 120 s is 7 times that slowest time and a hung compile still ends in
 * two minutes (was 300 s, "about 0.3 s alone" without a measurement).
 */
export const HEAVY = {timeout: 120_000};
/** The A5 test book's text width in points (113 mm). */
export const TEXT_WIDTH_PT = 320.31;

/** The footer's text size: 0.9 × the body size. */
export const footerSize = (body = 10): number => 0.9 * body;
/** AC-10 Size: N × cap height + (N − 1) × leading at the footer's size. */
export const pictureHeight = (lines: number, body = 10): number => {
  const size = footerSize(body);
  return lines * 0.658 * size + (lines - 1) * 0.65 * size;
};
/** AC-10 Fits: the room D from the folio's baseline up to the text foot. */
export const roomD = (bottomMm: number, body = 10): number =>
  0.3 * bottomMm * PT_PER_MM + 0.592 * body;
/** The height a picture of `lines` is drawn at: its own, or D when taller. */
export const drawnHeight = (lines: number, bottomMm = 25, body = 10): number =>
  Math.min(pictureHeight(lines, body), roomD(bottomMm, body));
/** The lines of height `d` (the inverse of `pictureHeight`), rounded down to 0.1. */
export const linesThatFit = (d: number, body = 10): number => {
  const size = footerSize(body);
  const lines = (d + 0.65 * size) / (1.308 * size);
  return Math.floor(lines * 10 + 1e-9) / 10;
};
/** The width of `digits` folio digits at the footer's size. */
export const folioWidth = (digits: number, body = 10): number =>
  digits * 0.465 * footerSize(body);

/** The width of a roman folio at the footer's size (i 2.439, v 4.473, x 4.41 at 9 pt; Typst 0.14.2). */
export function romanWidth(text: string, body = 10): number {
  const unit: Record<string, number> = {i: 2.439, v: 4.473, x: 4.41};
  return (
    [...text].reduce((sum, c) => sum + (unit[c] ?? NaN), 0) *
    (footerSize(body) / 9)
  );
}

/** The rows of one warning code in an export report: its message and line. */
export function reportRows(
  report: string,
  code: string,
): {message: string; line: number}[] {
  return [
    ...report.matchAll(new RegExp(`\\| ${code} \\| (.*) \\| (\\d+) \\|`, 'g')),
  ].map((m) => ({message: m[1]!, line: Number(m[2])}));
}

/**
 * Where the lines value of a message came from (owner, 2026-12-21, Q1): the
 * preset (by name), the Defaults, or the built-in 2.
 */
export type Source =
  {kind: 'preset'; name: string} | {kind: 'defaults'} | {kind: 'builtin'};
/** The part of the parenthesis that names the source. */
export const sourceText = (source: Source): string =>
  source.kind === 'preset'
    ? `page.marginaliaPictureLines of preset "${source.name}"`
    : source.kind === 'defaults'
      ? 'page.marginaliaPictureLines in the Defaults'
      : 'built-in 2';
/** A source part as a regular expression: any of the three forms. */
export const ANY_SOURCE =
  '(?:page\\.marginaliaPictureLines of preset "[^"]+"|page\\.marginaliaPictureLines in the Defaults|built-in 2)';
/** The exact text of MARGINALIA_PICTURE_SHRUNK (AC-10 Fits, owner 2026-12-21). */
export const shrunkText = (set: number, fit: number, source: Source): string =>
  `The chapter marginalia picture is set to ${set} lines (${sourceText(source)}) but only ${fit.toFixed(1)} lines fit between the page number and the text; it is printed at ${fit.toFixed(1)} lines`;
/** The exact text when no room is left (D under 1 pt; owner 2026-12-21, Q4). */
export const noRoomText = (set: number, source: Source): string =>
  `The chapter marginalia picture is set to ${set} lines (${sourceText(source)}) but no room is left between the page number and the text; it is not printed (a larger bottom margin gives it room)`;
/** The two messages as regular expressions over any source part. */
const escape = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const shrunkPattern = (set: number, fit: number): RegExp =>
  new RegExp(
    `^${escape(shrunkText(set, fit, {kind: 'builtin'})).replace(escape('(built-in 2)'), `\\(${ANY_SOURCE}\\)`)}$`,
  );
export const noRoomPattern = (set: number): RegExp =>
  new RegExp(
    `^${escape(noRoomText(set, {kind: 'builtin'})).replace(escape('(built-in 2)'), `\\(${ANY_SOURCE}\\)`)}$`,
  );
