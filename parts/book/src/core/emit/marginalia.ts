// RPG Publisher US-021 (#49, #76, #77) AC-2 to AC-4, AC-9: the Typst of the
// section marginalia: the mark at a heading of level 1 to 3 and the folio row
// that reads it. The only
// place in `src` that writes `o2t-marginalia`, `o2t-marginalia-image` and `o2t-folio-row` (SCAR-017).
// Pure: no Obsidian, Node, or I/O imports.
import {PART_START_LABEL} from './breaks';
import type {Warning} from './context';
import {escapeMarkup} from './escape-markup';
import {MARGINALIA_SMALL_LABEL} from './fit-label';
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
 * `o2t-folio-row(folio, facing)` is the folio with the content beside it: to
 * its right on a left page and on single pages, else to its left. The content
 * hangs on the folio's baseline from a box without width or height, so
 * neither its length nor a taller font moves the folio. The room is the text
 * width less the folio and a gap of 1em; on single pages, where the folio is
 * centred, half of what the folio leaves, less the gap. Wider content is
 * scaled down as a whole, towards the folio and its baseline, until it fits.
 * (In a box without size Typst scales about the anchored corner whatever
 * `origin` says, measured with 0.14.2; it is written for any other box.)
 *
 * `o2t-marginalia-image(path)` is an image of the row: as high as the line
 * (1em, a fifth of it below the baseline, where the descenders are), never
 * enlarged, in its own proportions. Its box ends at the baseline, so an image
 * does not lift the text beside it.
 *
 * A row that had to shrink below 6 pt writes the fact `(line, pt)` on its
 * page (`o2t-marginalia-small`), inside that box: beside the folio it moved a
 * centred one by 1.1 pt.
 *
 * All only read where marks fell and change no layout (SCAR-021).
 */
export function marginaliaHelpers(pages: MarginaliaPages): string {
  const off = [
    ...(pages.blank ? ['o2t-blank(p)'] : []),
    ...(pages.fullImage
      ? [
          'query(<o2t-entry>).any(m => m.value.at("layout", default: none) == "full-image" and m.value.page + 1 == p)',
        ]
      : []),
  ];
  return `#let o2t-marginalia-image(path) = context {
  let m = measure(image(path))
  let h = calc.min(m.height, 1em.to-absolute())
  let w = m.width * (h / m.height)
  box(width: w, height: h * 0.8, place(top + left, image(path, width: w, height: h)))
}
#let o2t-marginalia(p) = {
${off.length === 0 ? '' : `  if ${off.join(' or ')} { return none }\n`}  let marks = query(selector(<${LABEL}>).or(<${PART_START_LABEL}>).before(here()))
  if marks.len() == 0 { none } else { marks.last().value }
}
#let o2t-folio-row(folio, facing) = layout(size => {
  let p = here().page()
  let own = o2t-marginalia(p)
  if own == none { return folio }
  let words = own.body
  let after = not facing or calc.even(p)
  let side = if after { left } else { right }
  let wide = measure(words).width
  let free = size.width - measure(folio).width
  let room = (if facing { free } else { free / 2 }) - 1em.to-absolute()
  let fit = 100% * calc.max(0.01, calc.min(1, room / wide))
  let pt = 1em.to-absolute() / 1pt * (fit / 100%)
  let small = if fit < 100% and pt < ${SMALLEST_PT} [#metadata((line: own.line, pt: pt)) <${MARGINALIA_SMALL_LABEL}>]
  let row = box(width: 0pt, height: 0pt, place(bottom + side, small) + place(bottom + side, dx: if after { 1em } else { -1em }, scale(x: fit, y: fit, origin: bottom + side, box(width: wide, words))))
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
