// RPG Publisher US-021 (#49, #76) AC-2, AC-3: the Typst of the chapter
// marginalia: the mark at each H1 and the folio row that reads it. The only
// place in `src` that writes `o2t-marginalia` and `o2t-folio-row` (SCAR-017).
// Pure: no Obsidian, Node, or I/O imports.
import {PART_START_LABEL} from './breaks';
import {escapeMarkup} from './escape-markup';

const LABEL = 'o2t-marginalia';

/**
 * AC-2: the mark after an H1: the chapter's text, or none, which clears the
 * row. It follows the heading, because a mark before one can stay on the
 * page before it. It draws nothing.
 */
export const marginaliaMark = (text: string | null): string =>
  `#metadata(${text === null ? 'none' : `[${escapeMarkup(text, {atBlockStart: true})}]`}) <${LABEL}>`;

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
 * `o2t-marginalia(p)` is the content for page `p`: that of the last mark on
 * or before it. The start of the contents, the back notes or the padding
 * (`o2t-part-start`, no value) ends a chapter too. None on a page added by a
 * break and on a creature's picture page. Pages without a number have no
 * folio row at all (`pageFurnitureRule`).
 *
 * `o2t-folio-row(folio, facing)` is the folio with the content beside it: to
 * its right on a left page and on single pages, else to its left. The content
 * hangs on the folio's baseline from a box without width or height, so
 * neither its length nor a taller font moves the folio. Both only read where
 * marks fell and change no layout (SCAR-021).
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
  return `#let o2t-marginalia(p) = {
${off.length === 0 ? '' : `  if ${off.join(' or ')} { return none }\n`}  let marks = query(selector(<${LABEL}>).or(<${PART_START_LABEL}>)).filter(m => m.location().page() <= p)
  if marks.len() == 0 { none } else { marks.last().value }
}
#let o2t-folio-row(folio, facing) = {
  let p = here().page()
  let words = o2t-marginalia(p)
  if words == none { return folio }
  let after = not facing or calc.even(p)
  let side = if after { left } else { right }
  let row = box(width: 0pt, height: 0pt, place(bottom + side, dx: if after { 1em } else { -1em }, box(width: measure(words).width, words)))
  if after { folio + row } else { row + folio }
}`;
}
