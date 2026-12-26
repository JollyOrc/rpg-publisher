// US-025: the Typst of page breaks before headings. The only file in `src`
// that writes `#pagebreak(` (SCAR-017; a text check in the US-025 tests).
// Pure: no Obsidian, Node, or I/O imports. Measured 2026-10-28 with the
// bundled Typst 0.14.2: `to: "odd"` and `to: "even"` follow the physical page,
// `weak: true` adds nothing on an empty page, an added page is told from a
// real one by the two markers around the break (`o2t-blank`, furniture.ts).
import type {BreakLevel, BreakRule, BreakRules} from '../layout/page-setup';
import type {MarkedPart} from '../presets/furniture';
import type {BlockNode} from '../parse';
import {NARROW_COLUMN_SHARE} from '../markers/entries';
import {IMAGE_FACT_LABEL} from './fit-label';

/**
 * RPG Publisher US-023 AC-11, AC-18 (SCAR-039): the label the entry layout
 * writes after the last run of an entries chapter and the break that follows
 * it, when the book overrides `entriesChapter`. Read by `furniture-parts.ts`.
 * Written as `label("…")`, so a book that does not override it has no such
 * label in its text (the helper is in every entries book).
 */
export const ENTRIES_END_LABEL = 'o2t-entries-end';

/** US-025 AC-2: the label before every written break. */
export const BREAK_BEFORE_LABEL = 'o2t-break-before';
/** US-025 AC-2: the label after every written break. */
export const BREAK_AFTER_LABEL = 'o2t-break-after';

/** What the block emitter needs to write breaks. */
export interface BreakOptions {
  /** The rule per level; a missing level is `none`. */
  rules: Partial<BreakRules>;
  /** Without facing pages every side acts as a new page (AC-2). */
  facingPages: boolean;
  /**
   * US-051 AC-2: rules from `o2t-break` blocks (or the note's own
   * `typst-break` key), per heading node, in note order. They merge with the
   * level rule; of two sides the note rule wins (it comes first, AC-2).
   */
  noteRules?: ReadonlyMap<BlockNode, readonly BreakRule[]>;
}

/**
 * US-025 | AC-2: The three lines written before a breaking heading, joined by
 * line breaks, or null for `none`. `right` breaks to the next odd page,
 * `left` to the next even page, `page` to the next page; with facing pages
 * off every rule but `none` is `page`. Every break is weak, so a heading that
 * already starts a page adds nothing (AC-4).
 */
export function breakLines(
  rule: BreakRule,
  facingPages: boolean,
): string | null {
  if (rule === 'none') return null;
  const side = facingPages ? rule : 'page';
  const to =
    side === 'right' ? 'to: "odd", ' : side === 'left' ? 'to: "even", ' : '';
  return [
    `#metadata(none) <${BREAK_BEFORE_LABEL}>`,
    `#pagebreak(${to}weak: true)`,
    `#metadata(none) <${BREAK_AFTER_LABEL}>`,
  ].join('\n');
}

/** US-025 AC-4: the strength of a rule; a side beats `page`, `page` beats `none`. */
const strength = (rule: BreakRule): number =>
  rule === 'none' ? 0 : rule === 'page' ? 1 : 2;

/**
 * US-025 | AC-4: The one rule of a run of headings that follow each other
 * with no block between them, given in note order: the strongest; of two
 * sides the first one's (a later side never replaces an earlier side).
 */
export function mergeRules(rules: readonly BreakRule[]): BreakRule {
  let best: BreakRule = 'none';
  for (const rule of rules) {
    if (strength(rule) > strength(best)) best = rule;
  }
  return best;
}

/** US-025 AC-1: the rule of heading level `depth` (1 to 6); missing is `none`. */
export function ruleOf(rules: Partial<BreakRules>, depth: number): BreakRule {
  return rules[`h${depth}` as BreakLevel] ?? 'none';
}

/** US-026 AC-6: the label at the start of a page range with no running header. */
export const PART_START_LABEL = 'o2t-part-start';
/** US-026 AC-6: the label at the end of that range (on its last page). */
export const PART_END_LABEL = 'o2t-part-end';
/** US-026 AC-5: the labels the padding block reads its page counts from. */
const PAD_START_LABEL = 'o2t-pad-start';
const BACK_START_LABEL = 'o2t-back-start';
const BACK_END_LABEL = 'o2t-back-end';

const marker = (label: string): string => `#metadata(none) <${label}>`;

/**
 * RPG Publisher US-023 | AC-11, AC-18 (SCAR-039): the labels of the page range
 * of each part that is told by markers of its own, one writer (this file) and
 * one reader (`furniture-parts.ts`). The marginalia lookup reads none of them:
 * it keeps reading `o2t-part-start`. The glossary has no start marker: its
 * range starts at the page of its heading (the heading's own label). The
 * colophon, contents, back notes and glossary pages are from the start
 * marker's page (the glossary's heading's) to the end marker's, both
 * included; the padding pages are after the start marker's page, which is
 * the page the padding follows (measured: it may be an empty page after the
 * last entry of an entries chapter, which is that chapter's, not a padding
 * page) up to the end marker's, the last padding page.
 */
export const PART_RANGE_LABELS: Readonly<
  Record<MarkedPart, {start: string | null; end: string}>
> = Object.freeze({
  colophon: {start: 'o2t-colophon-start', end: 'o2t-colophon-end'},
  contents: {start: 'o2t-contents-start', end: 'o2t-contents-end'},
  backNotes: {start: 'o2t-notes-start', end: 'o2t-notes-end'},
  padding: {start: 'o2t-padding-start', end: 'o2t-padding-end'},
  glossary: {start: null, end: 'o2t-glossary-end'},
});

/** The parts that write range markers (none for a book without overrides). */
export type PartMarks = ReadonlySet<MarkedPart>;
const NO_MARKS: PartMarks = new Set();

/**
 * RPG Publisher US-023 | AC-18: the range marker lines of `part`, `edge` of
 * its range, when `marks` has the part; none otherwise (a book that overrides
 * no part writes today's text).
 */
export function partMarkerLines(
  marks: PartMarks,
  part: MarkedPart,
  edge: 'start' | 'end',
): string[] {
  if (!marks.has(part)) return [];
  const label = PART_RANGE_LABELS[part][edge];
  return label === null ? [] : [marker(label)];
}

/** US-026 | AC-6: The marker line before the first block of the colophon. */
export const partStartLine = (marks: PartMarks = NO_MARKS): string =>
  [marker(PART_START_LABEL), ...partMarkerLines(marks, 'colophon', 'start')].join(
    '\n',
  );

/**
 * US-027 | AC-4, AC-6: The lines of the contents `text` in the front matter,
 * before the first chapter's lines (`chapterBreakLines`, which close the
 * no-header range). The contents start a new page (a weak break: a page that
 * is already new adds nothing — the document's first page, the cover's next
 * right page of US-026, a colophon that ends with its page). After a
 * colophon they stand inside the colophon's range; without one they open the
 * range themselves, after the break, so that front-matter text before them
 * (US-026 decision 7) keeps its header (found by a test, 2026-10-29).
 */
export function frontContentsLines(
  text: string,
  afterColophon: boolean,
  marks: PartMarks = NO_MARKS,
): string {
  return [
    // RPG Publisher US-023: the colophon's pages end where the contents begin.
    ...(afterColophon ? partMarkerLines(marks, 'colophon', 'end') : []),
    '#pagebreak(weak: true)',
    ...(afterColophon ? [] : [marker(PART_START_LABEL)]),
    ...partMarkerLines(marks, 'contents', 'start'),
    text,
    ...partMarkerLines(marks, 'contents', 'end'),
  ].join('\n');
}

/**
 * US-027 | AC-5, AC-6 (decision 5): The lines of the contents `text` in the
 * body: a new page, a no-header range of their own around them (the folio
 * goes on counting), and with `newPageAfter` a new page after them (before a
 * heading; the back notes start their own page, and at the end of the
 * document a break would add an empty page). Weak breaks: a page that is
 * already new adds nothing.
 */
export function bodyContentsLines(
  text: string,
  newPageAfter: boolean,
  marks: PartMarks = NO_MARKS,
): string {
  return [
    '#pagebreak(weak: true)',
    marker(PART_START_LABEL),
    ...partMarkerLines(marks, 'contents', 'start'),
    text,
    ...partMarkerLines(marks, 'contents', 'end'),
    marker(PART_END_LABEL),
    ...(newPageAfter ? ['#pagebreak(weak: true)'] : []),
  ].join('\n');
}

/**
 * US-026 | AC-3, AC-4, AC-6, AC-7: The lines between the front matter and the
 * first chapter: the end of the colophon's no-header range, then a break that
 * is not weak, to the next even page (`left`, the left page of the next free
 * spread) or the next odd page (`right`), a plain new page without facing
 * pages, between the US-025 markers so a page it adds prints no header; then,
 * with folios on, arabic numbering from here, and the counter set to 1.
 * Measured 2026-10-28 (scratch probe `p079`, F1): the markers after the
 * numbering rule add no page; after a colophon on p. 3 `left` gives p. 4,
 * `right` p. 5, a colophon on pp. 3–5 gives p. 6.
 */
export function chapterBreakLines(
  side: 'left' | 'right',
  facingPages: boolean,
  folios: boolean,
  /** RPG Publisher US-023: the markers, and whether a colophon ends here (no contents after it). */
  marks: PartMarks = NO_MARKS,
  endsColophon = false,
): string {
  const to = !facingPages ? '' : side === 'left' ? 'to: "even"' : 'to: "odd"';
  return [
    ...(endsColophon ? partMarkerLines(marks, 'colophon', 'end') : []),
    marker(PART_END_LABEL),
    marker(BREAK_BEFORE_LABEL),
    `#pagebreak(${to})`,
    // Only with folios: a numbering alone brings back Typst's own footer.
    ...(folios ? ['#set page(numbering: "1")'] : []),
    '#counter(page).update(1)',
    marker(BREAK_AFTER_LABEL),
  ].join('\n');
}

/**
 * US-026 | AC-5, AC-6: The lines before the first block of the back notes:
 * a new page; with a signature `n > 0` first the padding block, which reads
 * the page where it starts and the length of the back notes from markers and
 * adds blank pages until the total is a multiple of `n` (each holds an
 * invisible mark: an empty page between two breaks is dropped, measured at
 * G1). The padding lies between the US-025 markers (folio only); the back
 * notes start the no-header range that `backNotesEndLines` closes. Swept
 * 2026-10-28 (scratch probe `p079`, F4) over 30 body lengths with signatures
 * 4 and 8, back notes of one and several pages: every total right, the back
 * notes on the last page, no oscillation (SCAR-021).
 */
export function backNotesStartLines(
  signature: number,
  marks: PartMarks = NO_MARKS,
): string {
  if (signature === 0) {
    return [
      '#pagebreak(weak: true)',
      marker(PART_START_LABEL),
      ...partMarkerLines(marks, 'backNotes', 'start'),
    ].join('\n');
  }
  // RPG Publisher US-023: the last padding page holds the end marker (a book
  // that overrides the padding); with no padding page there is none.
  const padding = marks.has('padding')
    ? `[${marker(PART_RANGE_LABELS.padding.end)}]`
    : null;
  const loop =
    padding === null
      ? `for _ in range(calc.rem(${signature} - calc.rem(used + notes, ${signature}), ${signature})) { place(hide[.]); pagebreak() }`
      : `let k = calc.rem(${signature} - calc.rem(used + notes, ${signature}), ${signature}); for i in range(k) { place(hide[.]); if i == k - 1 ${padding}; pagebreak() }`;
  return [
    marker(BREAK_BEFORE_LABEL),
    ...partMarkerLines(marks, 'padding', 'start'),
    '#pagebreak(weak: true)',
    marker(PAD_START_LABEL),
    '#context {',
    `  let used = query(<${PAD_START_LABEL}>).first().location().page() - 1`,
    `  let notes = query(<${BACK_END_LABEL}>).first().location().page() - query(<${BACK_START_LABEL}>).first().location().page() + 1`,
    `  ${loop}`,
    '}',
    '#pagebreak(weak: true)',
    marker(BREAK_AFTER_LABEL),
    marker(PART_START_LABEL),
    marker(BACK_START_LABEL),
    ...partMarkerLines(marks, 'backNotes', 'start'),
  ].join('\n');
}

/** US-026 | AC-5, AC-6: The lines after the last block of the back notes. */
export function backNotesEndLines(
  signature: number,
  marks: PartMarks = NO_MARKS,
): string {
  const notes = partMarkerLines(marks, 'backNotes', 'end');
  return signature === 0
    ? [...notes, marker(PART_END_LABEL)].join('\n')
    : [marker(BACK_END_LABEL), ...notes, marker(PART_END_LABEL)].join('\n');
}

/**
 * US-026 | AC-5, AC-6: Without back notes, the lines after the last block:
 * blank pages until the total is a multiple of `signature` (> 0), each with
 * its folio only (a no-header range opened on the first one). Measured with
 * the same sweep as `backNotesStartLines` (F4, `notes=null`).
 */
export function paddingEndLines(
  signature: number,
  marks: PartMarks = NO_MARKS,
): string {
  // RPG Publisher US-023: the padding's range is the pages after the one that
  // holds its start marker up to the one that holds its end marker, the last
  // padding page (see `backNotesStartLines`).
  const end = partMarkerLines(marks, 'padding', 'end')
    .map((line) => ` ${line}`)
    .join('');
  return [
    marker(PAD_START_LABEL),
    ...partMarkerLines(marks, 'padding', 'start'),
    '#context {',
    `  let used = query(<${PAD_START_LABEL}>).first().location().page()`,
    `  let k = calc.rem(${signature} - calc.rem(used, ${signature}), ${signature})`,
    `  for i in range(k) { pagebreak(); if i == 0 [${marker(PART_START_LABEL)}]; place(hide[.]) }`,
    `  if k > 0 [${marker(PART_END_LABEL)}${end}]`,
    '}',
  ].join('\n');
}

/**
 * US-031 | AC-5 to AC-12, AC-14, AC-15: the entry layout of an entries
 * chapter, written once into the prelude when a chapter places an entry.
 * `o2t-entries(es, …)` places one run of entries (consecutive entries of a
 * section) inside one compile, from `measure()` and parity page breaks only
 * (the measured approach of docs/technical/spike-entry-measure.md; no
 * `locate`/`query`, SCAR-021):
 * - each entry's layout: as asked, or for `auto` the choice of US-032 AC-2;
 *   an illustration chosen for one page moves to its right page when that
 *   would stay blank (US-032 AC-3, RPG Publisher #128);
 * - a spread-sized entry starts on a left (even) page; consecutive page-sized
 *   entries pair left + right; an unpaired one that keeps its page layout
 *   takes a left page and leaves its right page blank; without facing pages
 *   everything is consecutive;
 * - pages a break adds sit between `<o2t-break-before>` and
 *   `<o2t-break-after>`, so US-025's `o2t-blank` prints the folio only;
 * - illustrations fit their slot (the smaller of the two scales, never
 *   cropped), the credit as a caption whose height is part of the slot;
 * - a `full-image` right page is its own `page()` without header and folio
 *   (`full-header: true` keeps them; RPG Publisher US-023: `full-off` says which
 *   halves it switches off, the rule of the furniture decides the others);
 * - `spread-portrait` splits the body between the pages at block boundaries
 *   (as many blocks as fit the left page; Typst cannot flow a page into a
 *   narrower column on the next one).
 * Each entry's body is first wrapped around its statblock (`o2t-wrap`, US-030
 * AC-16a, #139); the layouts place the head (heading, statblock and column)
 * and the full-width blocks after it.
 * Each entry records `<o2t-entry>` (heading, layout, size, page, asked and
 * reason when replaced) and `<o2t-entry-end>` (heading, page). Sub-headings
 * inside entries (`outlined: false, bookmarked: false`) are set small and
 * sticky. This file is the one writer of page breaks (SCAR-017).
 */
export function entriesLayoutHelper(bandSize: string): string {
  return `#show heading.where(outlined: false, bookmarked: false): it => block(sticky: true, above: 0.9em, below: 0.4em, text(size: ${bandSize}, weight: "bold", it.body))
#let o2t-entry-mark(d) = context [#metadata(d + (page: here().page())) <o2t-entry>]
#let o2t-even() = { [#metadata(none) <${BREAK_BEFORE_LABEL}>]; pagebreak(to: "even"); [#metadata(none) <${BREAK_AFTER_LABEL}>] }
#let o2t-fitted(img, slot-w, slot-h, scale: 100) = {
  let cap-h = if img.credit == none { 0pt } else { measure(figure(box(height: 0pt), caption: img.credit, numbering: none), width: slot-w).height }
  let w = calc.min(slot-w, (slot-h - cap-h) * img.w / img.h) * scale / 100
  let fact = [#metadata((file: img.path, widthMm: w.to-absolute() / 1mm)) <${IMAGE_FACT_LABEL}>]
  let body = fact + if img.credit == none { image(img.path, width: w) } else { figure(image(img.path, width: w), caption: img.credit, numbering: none) }
  (body: body, w: w, h: w * img.h / img.w + cap-h)
}
#let o2t-section-end() = context {
  let s = query(selector(<o2t-section-start>).before(here())).last()
  [#metadata((section: s.value.name, first: s.value.first, page: s.location().page(), introEnd: here().page())) <o2t-section>]
}
#let o2t-entries(es, next-opener: false, next-left: false, closes: false, tw: 0pt, th: 0pt, top: 0pt, facing: true, full-header: false, full-off: (header: none, footer: none), entries-end: false, min-scale: 70, min-dpi: 300, narrow: none) = context {
  let lh = measure([A \\ A]).height - measure([A]).height
  // US-030 AC-16a (#139): each entry's body wrapped around its statblock at
  // the text width; what follows the column (the full-width part) is what
  // the layouts below place: blocks of the left page, the right page.
  let es = es.map(e => if e.sb == none { e + (blocks: e.blocks.map(b => b.body)) } else {
    let w = o2t-wrap(o2t-sb-box(e.sb), e.blocks, tw, narrow: narrow, band: e.sb.band)
    e + (head: { e.head; parbreak(); w.top }, blocks: w.rest)
  })
  let body(e) = e.blocks.join(parbreak())
  let whole(e) = { e.head; parbreak(); body(e) }
  let hgt(c) = measure(block(width: tw, c)).height
  // US-048 #213 (AC-4, AC-5, AC-8): each entry's illustration carries its own
  // effective min ("img.min", whole %; the run's min-scale when absent) —
  // override "min N%" → kind → preset, resolved where the reference was read.
  // Every place the illustration's fit is decided reads it per entry.
  let ms(e) = if e.img != none { e.img.at("min", default: min-scale) } else { min-scale }
  let scales-of(e) = {
    let s = range(100, ms(e) - 1, step: -5)
    if s.last() != ms(e) { s.push(ms(e)) }
    s
  }
  let kind-of(e) = if e.img != none { e.img.at("kind", default: none) } else { none }
  let minof-of(e) = if e.img != none { e.img.at("minOf", default: "run") } else { "run" }
  // The composed content of a page layout at a scale (measured as drawn;
  // v(1fr) measures as nothing).
  // US-030 AC-16c (#160): the head is measured with the space actually set
  // after it (the wrap ends with the leading after a split paragraph); the
  // 1.2 em estimate stands for the paragraph spacing it used to assume.
  let portrait-slot(e) = (th - hgt({ e.head; parbreak(); block(height: 0pt) }) - 1.2em + par.spacing).to-absolute()
  // US-034 AC-6: text in a column under ${NARROW_COLUMN_SHARE} % of the text width is set
  // with the preset's justification limits.
  let col(c, w) = if narrow != none and w < tw * ${NARROW_COLUMN_SHARE / 100} { set par(justification-limits: narrow); c } else { c }
  let page-content(e, l, s, side) = {
    if l == "page-text" { whole(e) }
    else if l == "page-landscape" { whole(e); v(1em); v(1fr); align(center, o2t-fitted(e.img, tw, th * 0.4, scale: s).body) }
    else {
      e.head
      parbreak()
      let f = o2t-fitted(e.img, tw * 0.55, portrait-slot(e), scale: s)
      grid(columns: if side == "left" { (f.w, 1fr) } else { (1fr, f.w) }, column-gutter: 4mm,
        ..if side == "left" { (f.body, col(body(e), tw - f.w - 4mm)) } else { (col(body(e), tw - f.w - 4mm), f.body) })
    }
  }
  // The left page of a split spread: the head and as many whole blocks as
  // fit, measured as drawn.
  let split(e) = {
    let k = 0
    let left = (e.head,)
    while k < e.blocks.len() and hgt((..left, e.blocks.at(k)).join(parbreak())) <= th { left.push(e.blocks.at(k)); k += 1 }
    (left: left, k: k)
  }
  // US-031 AC-7b (#139): the two portrait forms of the text left for a space
  // of height hh, from measure() only: columns (the picture in 55 % at the
  // largest scale step at which the column text fits) or stacked (the text
  // at full width, 1 em, the picture fitted into the free height). Stacked
  // fits when its picture is at least the columns picture at min-scale (G1
  // answer 1); no text → stacked (G1 answer 2); both fit → the larger, a tie
  // → columns; neither → columns at min-scale, over.
  let pform(e, rest, hh) = {
    let text = rest.len() > 0
    let h = hh.to-absolute()
    let cf(s) = o2t-fitted(e.img, tw * 0.55, h, scale: s)
    let col-h(s) = { let f = cf(s); hgt(grid(columns: (1fr, f.w), column-gutter: 4mm, col(rest.join(parbreak()), tw - f.w - 4mm), f.body)) }
    let sc = if text { scales-of(e).find(s => col-h(s) <= h) } else { 100 }
    let min-w = cf(ms(e)).w
    let free = if text { h - hgt(rest.join(parbreak())) - 1em.to-absolute() } else { h }
    let stack-w = if free > 0pt { o2t-fitted(e.img, tw, free).w } else { 0pt }
    let col-w = cf(if sc == none { ms(e) } else { sc }).w
    let stack-fits = stack-w >= min-w
    let form = if not text { "stacked" } else if sc != none and stack-fits { if stack-w > col-w { "stacked" } else { "columns" } } else if stack-fits { "stacked" } else { "columns" }
    let over = form == "columns" and sc == none
    // US-047 AC-6 (#209): when the columns are over, the largest step below
    // the entry's effective min (5 % steps down to 10, then 10) at which they
    // would fit; 0 when none does (the report then says no allowed scale
    // fits). US-048 #213: below ms(e), not the run's min-scale.
    let need = if over {
      let low = range(ms(e) - 5, 9, step: -5)
      if ms(e) > 10 and (low.len() == 0 or low.last() != 10) { low.push(10) }
      let f = low.find(s => col-h(s) <= h)
      if f == none { 0 } else { f }
    } else { none }
    (form: form, scale: if sc == none { ms(e) } else { sc }, over: over, colW: col-w / 1mm, stackW: stack-w / 1mm, minW: min-w / 1mm, colFits: sc != none, text: text, need: need)
  }
  let es = es.map(e => if e.orient == "portrait" and e.layout in ("auto", "page-portrait", "spread-portrait") {
    e + (pp: (page: pform(e, e.blocks, portrait-slot(e)), spread: pform(e, e.blocks.slice(split(e).k), th)))
  } else { e })
  let pp(e, l) = if l == "page-portrait" { e.pp.page } else { e.pp.spread }
  // The stacked form drawn: the text at full width, 1 em, the picture fitted
  // into the free height (read where it is drawn) and centred, the end fact
  // right after it (the space below counts, US-032 AC-9).
  let stacked(e, rest, end) = {
    if rest.len() > 0 { block(above: 0pt, below: 0pt, width: 100%, rest.join(parbreak())); v(1em) }
    block(height: 1fr, width: 100%, above: 0pt, below: 0pt, layout(size => {
      let g = o2t-fitted(e.img, tw, size.height)
      v((size.height - g.h) / 2)
      align(center, g.body)
      end
    }))
  }
  let spread-fits(e, l, s) = {
    if l == "spread-text" { hgt(whole(e)) <= 2 * th }
    else if l == "spread-landscape" {
      let t = hgt(whole(e))
      t <= th or t - th + 1em.to-absolute() + o2t-fitted(e.img, tw, th / 2, scale: s).h <= th
    } else { hgt(whole(e)) <= th }
  }
  let fits(e, l, s) = if l.ends-with("portrait") { not pp(e, l).over } else if l.starts-with("page") { hgt(page-content(e, l, s, "left")) <= th } else { spread-fits(e, l, s) }
  let slot(l) = l in ("page-landscape", "page-portrait", "spread-landscape", "spread-portrait")
  // The scale: the largest step at which the entry fits; min-scale when none.
  let scale-of(e, l) = if not slot(l) { none } else if l.ends-with("portrait") { let p = pp(e, l); if p.form == "columns" { p.scale } else { none } } else {
    let found = scales-of(e).find(s => fits(e, l, s))
    if found == none { ms(e) } else { found }
  }
  // US-032 AC-2: the automatic choice by orientation and measured fit.
  let choose(e) = {
    if e.layout != "auto" { return e.layout }
    let suffix = if e.orient == none { "text" } else { e.orient }
    let page-l = "page-" + suffix
    let fits-page = if slot(page-l) { scales-of(e).any(s => fits(e, page-l, s)) } else { fits(e, page-l, 100) }
    if fits-page { page-l } else { "spread-" + suffix }
  }
  let runs-over(e, l, s) = not fits(e, l, if s == none { 100 } else { s })
  let lays = es.map(choose)
  // US-032 AC-3 (RPG Publisher #128): walks the pairs as the drawing loop
  // below does; an automatically chosen page layout with an illustration
  // whose right page would stay blank becomes the spread of its kind. The
  // last entry before a section opener stays: the opener takes that page
  // (US-033 AC-3). From measure() and the order only, no page position.
  if facing {
    let at = 0
    while at < es.len() {
      let (e, l) = (es.at(at), lays.at(at))
      let last = at + 1 == es.len()
      if l.starts-with("page") and not runs-over(e, l, scale-of(e, l)) {
        if not last and lays.at(at + 1).starts-with("page") { at += 1 }
        else if e.layout == "auto" and e.orient != none and not (last and next-opener and not next-left) { lays.at(at) = "spread-" + e.orient }
      }
      at += 1
    }
  }
  let scls = es.zip(lays).map(((e, l)) => scale-of(e, l))
  let kinds = lays.map(l => if l.starts-with("page") { "page" } else { "spread" })
  let over = es.zip(lays, scls).map(((e, l, s)) => runs-over(e, l, s))
  // US-031 AC-7a (#139): the state a grown slot sets when the free space is
  // smaller than its slot (one per entry, by its line).
  let grow-key(e) = "o2t-grow-" + str(e.line)
  let mark(e, l, size, s) = {
    let d = (heading: e.heading, layout: l, size: size, line: e.line)
    if e.chosen { d.insert("auto", true) }
    if e.asked != none { d.insert("asked", e.asked); d.insert("reason", e.reason) }
    // The fact reads the grow decision where it fell (a read, no layout).
    if l in ("page-landscape", "spread-landscape") {
      // US-047 AC-18 (#211): the fact's "scale" is the drawn scale, read
      // where it is drawn (as "grown" is); the estimate's step stands when
      // no fallback drew the picture smaller.
      let drawn = state(grow-key(e) + "-scale", none).final()
      if s != none { d.insert("scale", if drawn == none { s } else { drawn }) }
      context [#metadata(d + (page: here().page(), grown: not state(grow-key(e), false).final())) <o2t-entry>]
    } else {
      if s != none { d.insert("scale", s) }
      // US-031 AC-7b: the portrait form and what it was chosen from (mm).
      if l.ends-with("portrait") { let p = pp(e, l); for k in ("form", "colW", "stackW", "minW", "colFits", "text") { d.insert(k, p.at(k)) } }
      o2t-entry-mark(d)
    }
  }
  // The end fact, from the real position: overflow lines, the right page's
  // unused share, the moved partner (US-032 AC-5, AC-7, AC-9).
  let fin(e, l, size, partner) = context {
    let s = query(selector(<o2t-entry>).before(here())).filter(m => m.value.size != "inline").last().value
    let own = s.page + if size == "spread" { 1 } else { 0 }
    let p = here().page()
    let y = here().position().y - top
    let d = (heading: e.heading, page: p, overflowLines: if p > own { calc.max(1, calc.round(((p - own - 1) * th + y) / lh)) } else { 0 })
    if size == "spread" and l != "full-image" {
      d.insert("rightEmpty", if p > own { 0 } else if p < own { 100 } else { calc.max(0, calc.round((1 - y / th) * 100)) })
    }
    // US-047 AC-5 to AC-7, AC-13 (#209): why a slot layout ran on. The text
    // alone longer than the layout's own pages wins (textLines, no
    // percentage); else a landscape illustration that ran on (runOn, need,
    // min) or portrait columns over (need, min).
    if slot(l) and p > own {
      let pages = if size == "spread" { 2 } else { 1 }
      if l.ends-with("landscape") {
        let n = state(grow-key(e) + "-need", none).get()
        if n != none {
          // US-048 #213 (AC-5): the record names the entry's effective min,
          // its kind as written and where the min came from.
          d.insert("runOn", "image"); d.insert("need", n); d.insert("min", ms(e)); d.insert("kind", kind-of(e)); d.insert("minOf", minof-of(e))
        } else {
          // US-047 AC-19 (#211): the text alone runs over, decided from
          // where the text ends as drawn (this fact's position), not from
          // the measured height against the page count.
          d.insert("textLines", calc.max(1, calc.round(((p - own - 1) * th + y) / lh)))
        }
      } else {
        let t = hgt(whole(e))
        if t > pages * th { d.insert("textLines", calc.max(1, calc.round((t - pages * th) / lh))) }
        else {
          let q = pp(e, l).need
          if q != none { d.insert("need", q); d.insert("min", ms(e)); d.insert("kind", kind-of(e)); d.insert("minOf", minof-of(e)) }
        }
      }
    }
    if partner != none { d.insert("partnerMoved", partner) }
    [#metadata(d) <o2t-entry-end>]
  }
  // US-031 AC-7a (#139): the illustration directly under the text, grown
  // into the free space (read where it is drawn: block(height: 1fr) and
  // layout()), centred when it does not fill it; when the free space is
  // smaller than its slot, the block draws nothing and sets a state, and the
  // picture follows at the slot's size (today's rule: the next page). The
  // end fact goes right after the picture, so the space below it counts as
  // unused (US-032 AC-9). Measured as approach S, spike-entry-wrap.md.
  // US-047 AC-5 (#209): on the fallback the needed scale is recorded: the
  // largest whole percentage of the slot at 100 (full) whose picture and
  // credit fit the free space, floor(100 × (free − credit) / picture).
  // US-047 AC-17 (#211): when the drawn free space is smaller than the slot
  // at the estimated scale, the fallback tries down the scale list and draws
  // the picture under the text at the largest step whose slot fits the drawn
  // free space (credit included); it runs on only when no step down to
  // min-scale fits. The drawn step is recorded for the fact's "scale"
  // (AC-18).
  let grow(e, slot, full, slot-h, end, gap) = {
    if gap { v(1em) }
    let flag = state(grow-key(e), false)
    let pic = full.w * e.img.h / e.img.w
    let cap = full.h - pic
    block(height: 1fr, width: 100%, above: 0pt, below: 0pt, layout(size => {
      if size.height >= slot.h {
        let g = o2t-fitted(e.img, tw, size.height)
        v((size.height - g.h) / 2)
        align(center, g.body)
        end
      } else {
        // The slot's height at step x is (full.h − cap) × x / 100 + cap.
        let st = scales-of(e).find(x => (full.h - cap) * x / 100 + cap <= size.height)
        if st != none {
          let g = o2t-fitted(e.img, tw, slot-h, scale: st)
          state(grow-key(e) + "-scale", none).update(st)
          v((size.height - g.h) / 2)
          align(center, g.body)
          end
        } else {
          flag.update(true)
          state(grow-key(e) + "-need", none).update(calc.max(0, calc.floor(100 * (size.height - cap) / pic)))
        }
      }
    }))
    // US-047 AC-9 to AC-12 (#210): the fallback picture stands alone on the
    // next page: it grows to the largest fit in the text area (less the
    // credit), its width capped at pixel width ÷ min-dpi inches (0: no cap),
    // never narrower than the slot; centred both ways, as the grown branch.
    // The page break keeps the two 1fr blocks off one page.
    context if flag.get() {
      pagebreak()
      block(height: 1fr, width: 100%, above: 0pt, below: 0pt, layout(size => {
        let fill = o2t-fitted(e.img, tw, size.height)
        let cap = if min-dpi > 0 and e.img.at("w", default: none) != none { e.img.w / min-dpi * 1in } else { fill.w }
        let g = o2t-fitted(e.img, calc.max(slot.w, calc.min(fill.w, cap)), size.height)
        v((size.height - g.h) / 2)
        align(center, g.body)
        end
      }))
    }
  }
  let draw-page(e, l, s, side, partner) = {
    mark(e, l, "page", s)
    let sc = if s == none { 100 } else { s }
    if l == "page-landscape" {
      whole(e)
      grow(e, o2t-fitted(e.img, tw, th * 0.4, scale: sc), o2t-fitted(e.img, tw, th * 0.4), th * 0.4, fin(e, l, "page", partner), true)
    } else if l == "page-portrait" and pp(e, l).form == "stacked" {
      e.head
      parbreak()
      stacked(e, e.blocks, fin(e, l, "page", partner))
    } else {
      page-content(e, l, sc, side)
      fin(e, l, "page", partner)
    }
  }
  let draw-spread(e, l, s) = {
    mark(e, l, "spread", s)
    let ended = false
    if l == "spread-text" { whole(e) }
    else if l == "spread-landscape" {
      // With all text on the left page the right page's whole text area is
      // the free space (no gap above it).
      let alone = hgt(whole(e)) <= th
      whole(e)
      if alone { pagebreak() }
      grow(e, o2t-fitted(e.img, tw, th / 2, scale: s), o2t-fitted(e.img, tw, th / 2), th / 2, fin(e, l, "spread", none), not alone)
      ended = true
    } else if l == "full-image" {
      // US-032 AC-6: never shrunk; text that does not fit the left page
      // runs on after the image page.
      let sp = split(e)
      sp.left.join(parbreak())
      let im = align(center + horizon, o2t-fitted(e.img, tw, th).body)
      // M21 (2026-11-07): with no text left the entry ends on its image
      // page; its end marker goes there, not onto the page after it.
      let rest = e.blocks.slice(sp.k)
      let end = if rest.len() == 0 { fin(e, l, "spread", none) } else { none }
      if full-header { page({ im; end }) } else { page(..full-off, { im; end }) }
      if rest.len() > 0 { rest.join(parbreak()) }
      ended = rest.len() == 0
    } else {
      let sp = split(e)
      sp.left.join(parbreak())
      pagebreak()
      let rest = e.blocks.slice(sp.k)
      let p = pp(e, l)
      if p.form == "stacked" {
        stacked(e, rest, fin(e, l, "spread", none))
        ended = true
      } else {
        let f = o2t-fitted(e.img, tw * 0.55, th, scale: p.scale)
        grid(columns: (1fr, f.w), column-gutter: 4mm, col(rest.join(parbreak()), tw - f.w - 4mm), f.body)
      }
    }
    if not ended { fin(e, l, "spread", none) }
  }
  let k = 0
  let last-left = false
  while k < es.len() {
    if facing { o2t-even() } else { pagebreak(weak: true) }
    let (e, l, s) = (es.at(k), lays.at(k), scls.at(k))
    let next-page = k + 1 < es.len() and kinds.at(k + 1) == "page"
    if kinds.at(k) == "spread" { draw-spread(e, l, s); k += 1; last-left = false }
    else if next-page and not over.at(k) {
      draw-page(e, l, s, "left", none); pagebreak()
      draw-page(es.at(k + 1), lays.at(k + 1), scls.at(k + 1), "right", none); k += 2; last-left = false
    } else {
      // US-032 AC-7: an overflowing page entry keeps its pages; the partner
      // moves to the next left page.
      draw-page(e, l, s, if facing { "left" } else { "right" }, if next-page and over.at(k) { es.at(k + 1).heading } else { none })
      k += 1
      last-left = not over.at(k - 1)
    }
  }
  // US-033 AC-7: the chapter's last pages end here (the running header).
  if closes { [#metadata(none) <o2t-chapter-end>] }
  // US-033 AC-3: an unpaired left page before a section opener: the opener
  // takes the facing right page; else that page stays blank (US-031 AC-10).
  // With an opener next, its own break follows the content, so a page it
  // adds lies between its markers (US-025's o2t-blank, AC-3's blank page).
  // US-033 AC-9: the quick reference after the run opens its own left page.
  if facing and last-left { if next-opener and not next-left { pagebreak() } else { o2t-even() } }
  else if not next-opener and not next-left { pagebreak(weak: true) }
  // RPG Publisher US-023 AC-11 (G2-4): the end of the chapter's pages, after the break; the page it lands on may be an empty page after the last entry.
  if closes and entries-end { [#metadata(none)#label("${ENTRIES_END_LABEL}")] }
}`;
}

/**
 * US-052 AC-4 (#228): the forced break before a keep region that would cross
 * a spread boundary — the only other `#pagebreak(` writer, next to
 * `breakLines` (SCAR-017). RPG Publisher US-018 D2: inside a column stretch
 * (`column`) Typst refuses a page break, so the same rule breaks the column.
 */
export function keepBreakBeforeLine(
  line: number,
  spread = true,
  column = false,
): string {
  if (column) {
    return `#if o2t-keep-break-before.contains(${line}) [#colbreak(weak: true)]`;
  }
  // US-053 AC-7 starts a spread. #44 moves the pair to the next page.
  const target = spread ? 'to: "even", ' : '';
  return `#if o2t-keep-break-before.contains(${line}) [#pagebreak(${target}weak: true)]`;
}
