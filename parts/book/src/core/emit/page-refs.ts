// US-018: page numbers after internal links. The only file in `src` that
// writes `#let page-ref` or `#page-ref(` (SCAR-017; a text check in the
// US-018 tests). Which link gets a call is decided by the link emitter
// (`emitInline`, option `pageRefs`); this file holds the Typst text, and the
// one rule for internal links in Typst's first layout round (US-004 AC-11).
// Pure: no Obsidian, Node, or I/O imports.

/**
 * US-004 | AC-11: The preamble rule `first-round-links` (order 46), written
 * when the body holds an internal link.
 *
 * Measured with Typst 0.14.2 (2026-12-25, #126): in the first of its at most
 * five layout rounds Typst draws a link to a label as nothing, so every
 * paragraph with one grows in round 2 and the layout can need a sixth. In
 * that round, when no heading and no such label is known yet, the link shows
 * its text. The query also asks for headings, not only for the target: a link
 * to a label that does not exist must still stop the compile.
 */
export const FIRST_ROUND_LINKS = [
  '#let first-round(target) = query(selector(heading).or(target)).len() == 0',
  '#show link: it => if type(it.dest) == label and first-round(it.dest) { it.body } else { it }',
].join('\n');

/**
 * US-018 | AC-3: The helper of the preamble rule `page-refs` (order 47).
 *
 * Prints ` (<word>~<folio of the target page>)` in the context of the call:
 * a real space before `(`, a non-breaking space before the number, the number
 * as the folio of US-019 (the cover pages are not counted). Measured with
 * Typst 0.14.2 (2026-10-20, 2026-10-21). Assumes `escapedWord` was written
 * through `escapeMarkup(word, {atBlockStart: false})`: the word follows ` (`
 * inside a content block, never at its start.
 *
 * US-026 AC-10: with `roman` (roman folios in the front matter) the number is
 * written in the numbering of the target's page, so a reference into the
 * colophon prints `iii` as its folio does (measured 2026-10-28, scratch probe
 * `p079`, F3). Only written then: every page with a target has a numbering
 * (the cover pages hold no heading). Without it the text is as before.
 *
 * US-018 AC-10 (#126): in the first layout round, when the number is not known
 * yet, `00` stands in its place. Assumes `FIRST_ROUND_LINKS` stands before it
 * (a call follows an internal link, which brings that rule).
 */
export function pageRefHelper(escapedWord: string, roman = false): string {
  const numbering = roman ? 'locate(target).page-numbering()' : '"1"';
  return `#let page-ref(target) = context { if first-round(target) [ (${escapedWord}~00)] else [ (${escapedWord}~#numbering(${numbering}, ..counter(page).at(target)))] }`;
}

/**
 * US-018 | AC-3: The call written right after a link to `label` (no `<>`).
 *
 * The call binds a following `.`, `(`, `[` or `;` like every call; the inline
 * emitter writes `callSeparator` after it (measured join table, story Notes).
 */
export function pageRefCall(label: string): string {
  return `#page-ref(<${label}>)`;
}

/**
 * US-018 | AC-2, AC-3: What the link emitter needs to write page numbers.
 *
 * `level`: links to headings up to this level get the number (1 to 6).
 * `inExplanation`: the text is inside a glossary term's explanation (US-017),
 * where every resolved link gets the number. `record` is called once for each
 * call written, so the pipeline writes the rule only when the body has one.
 */
export interface PageRefEnv {
  level: number;
  /** US-033 AC-8: the labels of the entry headings, numbered at any level. */
  entries?: ReadonlySet<string>;
  inExplanation: boolean;
  record: () => void;
}
