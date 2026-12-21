// RPG Publisher US-021 (#49, #76, #77) AC-2 to AC-4, AC-9: the Typst of the
// section marginalia: the mark at a heading of level 1 to 3 and the folio row
// that reads it. The only
// place in `src` that writes `o2t-marginalia`, `o2t-marginalia-image` and `o2t-folio-row` (SCAR-017).
// Pure: no Obsidian, Node, or I/O imports.
import {PART_START_LABEL} from './breaks';
import type {Warning} from './context';
import {escapeMarkup} from './escape-markup';
import type {MarginaliaAlign} from '../layout/page-setup';
import {BUILTIN_DEFAULTS} from '../presets/schema';
import {MARGINALIA_PICTURE_LABEL, MARGINALIA_SMALL_LABEL} from './fit-label';
import {typstString} from './typst-string';

const LABEL = 'o2t-marginalia';

/** AC-3 (owner, 2026-12-16): a row shrunk below this many points warns. */
const SMALLEST_PT = 6;

/** AC-2, AC-4: a piece of the row: text, or an image by its path beside the `.typ`. */
export type MarginaliaPiece = {text: string} | {image: string};

/**
 * AC-2, AC-4, AC-9: the mark after a heading: its section's pieces in their order, or
 * none, which clears the row; so does a row with nothing left to print (its
 * only image is missing). Blanks at both ends are dropped. `line` is the
 * declaration's, for {@link marginaliaSmallWarnings}. It follows the heading, because a mark before one can stay on the
 * page before it. It draws nothing.
 */
export function marginaliaMark(
  pieces: readonly MarginaliaPiece[],
  line: number,
): string {
  const row = pieces
    .map((piece, index) =>
      'image' in piece
        ? `#${LABEL}-image(${typstString(piece.image)});`
        : escapeMarkup(piece.text, {atBlockStart: index === 0}),
    )
    .join('')
    .trim();
  return `#metadata(${row === '' ? 'none' : `(line: ${line}, body: [${row}])`}) <${LABEL}>`;
}

/** What else is in the book that the row has to look at. */
export interface MarginaliaPages {
  /** Pages can be added by a break (`o2t-blank` is written). */
  blank: boolean;
  /** Creature pictures with a page of their own keep their folio. */
  fullImage: boolean;
}

/**
 * AC-2, AC-3: the helpers of the folio row.
 *
 * `o2t-marginalia(p)` is the value for page `p`: that of the last mark
 * before the folio row that asks, which is the last one on or before page `p`
 * (AC-9: only the marks before it are queried, so the cost does not grow
 * with pages × marks; measured at #100 G0, same values on every page). The start of the contents, the back notes or the padding
 * (`o2t-part-start`, no value) ends a chapter too. None on a page added by a
 * break and on a creature's picture page. Pages without a number have no
 * folio row at all (`pageFurnitureRule`).
 *
 * AC-10: The picture helper keeps the mark's path-only interface. The row
 * sizes its pictures using the footer's font and available height, then
 * places all pieces on the folio baseline in a zero-size box. The folio
 * determines the box's anchor. The row position and width limit are measured
 * from the full footer width, then AC-3's scale fits the whole row.
 *
 * The row records vertical and horizontal fit separately. Neither its size
 * nor the facts it writes affect pagination (SCAR-021).
 */
export function marginaliaHelpers(
  pages: MarginaliaPages,
  pictureLines: number = BUILTIN_DEFAULTS.page.marginaliaPictureLines,
  align: MarginaliaAlign | 'centre' = BUILTIN_DEFAULTS.page.marginaliaAlign,
): string {
  const off = [
    ...(pages.blank ? ['o2t-blank(p)'] : []),
    ...(pages.fullImage
      ? [
          'query(<o2t-entry>).any(m => m.value.at("layout", default: none) == "full-image" and m.value.page + 1 == p)',
        ]
      : []),
  ];
  return `#let o2t-marginalia-image(path) = image(path, width: auto)
#let o2t-marginalia(p) = {
${off.length === 0 ? '' : `  if ${off.join(' or ')} { return none }\n`}  let marks = query(selector(<${LABEL}>).or(<${PART_START_LABEL}>).before(here()))
  if marks.len() == 0 { none } else { marks.last().value }
}
#let o2t-folio-row(folio, facing) = layout(size => {
  let p = here().page()
  let own = o2t-marginalia(p)
  if own == none { return folio }
  let lines = ${pictureLines}
  let position = ${typstString(align === 'centre' ? 'center' : align)}
  let folio-size = measure(folio)
  // Typst lays the footer at the foot of the text area plus its descent.
  // The footer layout gets the rest of the bottom margin as its height.
  let depth = page.margin.bottom.length.to-absolute() - size.height
  let above = depth + measure(text(bottom-edge: "baseline", folio)).height
  let words = {
    // The resized image has a fixed width and bypasses this show rule.
    show image.where(width: auto): it => {
      let cap = measure(text(top-edge: "cap-height", bottom-edge: "baseline", "H")).height
      let leading = par.leading.to-absolute()
      let target = lines * cap + (lines - 1) * leading
      let fits = above >= 1pt and target < above + 0.01pt
      let fact = if not fits {
        let printed = if above < 1pt { 0 } else { (above + leading) / (cap + leading) }
        [#metadata((line: own.line, lines: printed)) <${MARGINALIA_PICTURE_LABEL}>]
      }
      if above < 1pt { return fact }
      let h = if fits { target } else { above }
      let original = measure(it)
      let w = original.width * (h / original.height)
      let picture = image(it.source, width: w, height: h)
      box(width: w, height: 0pt, place(bottom + left, fact + picture))
    }
    own.body
  }
  let after = not facing or calc.even(p)
  let side = if after { left } else { right }
  let wide = measure(words).width
  let gap = 1em.to-absolute()
  let free = size.width - folio-size.width
  let centered = facing and position == "center"
  let room = if centered { free - folio-size.width - 2 * gap }
    else if facing { free - gap } else { free / 2 - gap }
  let fit = if wide == 0pt { 100% } else { 100% * calc.clamp(room / wide, 0, 1) }
  let fitted-width = wide * (fit / 100%)
  let pt = gap / 1pt * (fit / 100%)
  let small = if fit < 100% and pt < ${SMALLEST_PT} [#metadata((line: own.line, pt: pt)) <${MARGINALIA_SMALL_LABEL}>]
  let folio-edge = if not facing { (size.width + folio-size.width) / 2 }
    else if after { folio-size.width } else { free }
  let start = if centered { (size.width - fitted-width) / 2 }
    else if facing and position == "left" { if after { size.width - fitted-width } else { 0pt } }
    else if not facing and position == "left" { 0pt }
    else if not facing and position == "right" { size.width - fitted-width }
    else if after { folio-edge + gap } else { folio-edge - gap - fitted-width }
  let dx = start + (if after { 0pt } else { fitted-width }) - folio-edge
  let row = box(width: 0pt, height: 0pt, place(bottom + side, small) + place(bottom + side, dx: dx, scale(x: fit, y: fit, origin: bottom + side, box(width: wide, words))))
  if after { folio + row } else { row + folio }
})`;
}

/**
 * AC-3: one `MARGINALIA_SMALL` per declaration whose row was shrunk below
 * the readable size, at its line, with the smallest size on any page
 * (rounded down to 0.1 pt, so it never reads as the limit itself). `values`
 * are the facts of one compile, one per page; any other shape is ignored.
 */
export function marginaliaSmallWarnings(values: readonly unknown[]): Warning[] {
  const smallest = new Map<number, number>();
  for (const value of values) {
    if (typeof value !== 'object' || value === null) continue;
    const {line, pt} = value as Record<string, unknown>;
    if (typeof line !== 'number' || typeof pt !== 'number') continue;
    smallest.set(line, Math.min(smallest.get(line) ?? Infinity, pt));
  }
  return [...smallest].map(([line, pt]) => ({
    code: 'MARGINALIA_SMALL',
    message: `The chapter marginalia are printed at ${(Math.floor(pt * 10) / 10).toFixed(1)} pt to fit beside the page number (under ${SMALLEST_PT} pt); shorten them`,
    line,
  }));
}

/** US-021 AC-10: the chosen picture height and its source in the preset chain. */
export interface MarginaliaPictureSetting {
  lines: number;
  source: {preset: string} | 'defaults' | 'built-in';
}

/**
 * US-021 AC-10: report the least room available on any page, once per
 * declaration. Zero means the picture was omitted. Otherwise round down to
 * a tenth of a line. Ignore malformed facts from the compiler.
 */
export function marginaliaPictureWarnings(
  values: readonly unknown[],
  setting: MarginaliaPictureSetting = {
    lines: BUILTIN_DEFAULTS.page.marginaliaPictureLines,
    source: 'built-in',
  },
): Warning[] {
  const smallest = new Map<number, number>();
  for (const value of values) {
    if (typeof value !== 'object' || value === null) continue;
    const {line, lines} = value as Record<string, unknown>;
    if (
      typeof line !== 'number' ||
      !Number.isInteger(line) ||
      line < 1 ||
      typeof lines !== 'number' ||
      !Number.isFinite(lines) ||
      lines < 0
    )
      continue;
    smallest.set(line, Math.min(smallest.get(line) ?? Infinity, lines));
  }
  const {source} = setting;
  const origin =
    source === 'built-in'
      ? `built-in ${setting.lines}`
      : source === 'defaults'
        ? 'page.marginaliaPictureLines in the Defaults'
        : `page.marginaliaPictureLines of preset "${source.preset}"`;
  const prefix = `The chapter marginalia picture is set to ${setting.lines} lines (${origin})`;
  return [...smallest].map(([line, lines]) => {
    const fit = (Math.floor(lines * 10) / 10).toFixed(1);
    return {
      line,
      code: 'MARGINALIA_PICTURE_SHRUNK',
      message:
        lines === 0
          ? `${prefix} but no room is left between the page number and the text; it is not printed (a larger bottom margin gives it room)`
          : `${prefix} but only ${fit} lines fit between the page number and the text; it is printed at ${fit} lines`,
    };
  });
}
