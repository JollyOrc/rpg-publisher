// US-019: the Typst of the page furniture (folios and running header). The
// only file in `src` that writes `running-text` or `running-title`
// (SCAR-017; a text check in the US-019 tests). Pure: no Obsidian, Node, or
// I/O imports. Measured 2026-10-19 with the bundled Typst 0.14.2; the same
// text is the expected value in tests/support/furniture.ts.
import type {PartPages} from './furniture-parts';

/**
 * US-019 | AC-6, AC-7: The title text without footnotes. A footnote call in a
 * heading would otherwise be laid out again in the header and step the
 * footnote counter (measured: the body footnotes became 3 and 4). Rebuilds
 * sequences, links and the five marks with their footnotes removed; any other
 * content is kept as it is.
 */
export const RUNNING_TEXT_HELPER = [
  '#let running-text(it) = {',
  '  if type(it) != content { return it }',
  '  if it.func() == footnote { return [] }',
  '  if it.has("children") { return it.children.map(running-text).join() }',
  '  if it.func() == link { return link(it.dest, running-text(it.body)) }',
  '  if it.func() in (strong, emph, highlight, underline, strike) { return (it.func())(running-text(it.body)) }',
  '  it',
  '}',
].join('\n');

/**
 * US-019 | AC-5: The title of a page's header for heading level `level`:
 * none on a page where a level-1 heading starts; else the first level-`level`
 * heading that starts on the page; else the last heading before the page
 * whose level is at most `level` (decided 2026-10-20: a new H1 section never
 * shows an old chapter's title); else none.
 */
export const RUNNING_TITLE_HELPER = [
  '#let running-title(level) = {',
  '  let p = here().page()',
  '  let starts(h) = h.location().page() == p',
  '  if query(heading.where(level: 1)).any(starts) { return none }',
  '  let starting = query(heading.where(level: level)).filter(starts)',
  '  if starting.len() > 0 { return running-text(starting.first().body) }',
  '  running-text(query(selector(heading).before(here())).filter(h => h.level <= level).at(-1, default: (body: none)).body)',
  '}',
].join('\n');

/**
 * US-025 | AC-6: True on page `p` when it was added by a written break: it lies
 * strictly between the page of a `<o2t-break-before>` marker and the page of
 * its `<o2t-break-after>` marker. The markers are paired in document order
 * (the emitter writes them in pairs). A before-marker never starts a page
 * after a heading (a zero-height marker stays at the end of the page before;
 * swept in the US-025 AC-6 tests), so a page that starts with one comes before
 * any heading and has no header to hide; a mutant that tested for it survived
 * every input and the test was removed (TICKET-075).
 * Reads where the markers fell and changes no layout, so it cannot oscillate
 * (SCAR-021). Measured 2026-10-28 on the page tables of US-025 AC-2, AC-5,
 * AC-6 (scratch probe `p075/blank.test.ts`).
 */
export const O2T_BLANK_HELPER = [
  '#let o2t-blank(p) = {',
  '  let before = query(<o2t-break-before>)',
  '  let after = query(<o2t-break-after>)',
  '  before.zip(after).any(((b, a)) => {',
  '    let bp = b.location().page()',
  '    let ap = a.location().page()',
  '    bp < p and p < ap',
  '  })',
  '}',
].join('\n');

/**
 * US-026 | AC-6: True on page `p` when it lies in a no-header range: from the
 * page of a `<o2t-part-start>` marker to the page of its `<o2t-part-end>`
 * marker, both included (the colophon, the back notes, padding at the end).
 * Paired in document order like `o2t-blank`; reads where the markers fell and
 * changes no layout (SCAR-021). Measured 2026-10-28 (scratch probe `p079`).
 */
export const O2T_PART_HELPER = [
  '#let o2t-part(p) = {',
  '  let starts = query(<o2t-part-start>)',
  '  let ends = query(<o2t-part-end>)',
  '  starts.zip(ends).any(((s, e)) => s.location().page() <= p and p <= e.location().page())',
  '}',
].join('\n');

/** US-026: what the book parts ask of the furniture. */
export interface BookFurniture {
  /** Some no-header range is written (colophon, back notes, end padding). */
  parts: boolean;
  /**
   * The folios of the front matter, when there is front matter: `roman`
   * prints i, ii, … from the cover on (AC-3), `none` prints no folio until the
   * first chapter switches to arabic (AC-4); null without front matter.
   */
  front: 'roman' | 'none' | null;
  /** US-032 AC-8: an entries chapter is laid out (the "(continued)" line). */
  continued?: boolean;
  /**
   * RPG Publisher US-019 AC-5: a picture has a page of its own; header and
   * folio are off there (`o2t-placed-on`, written by `placeHelper`).
   */
  placed?: boolean;
  /** RPG Publisher US-021 AC-3: some chapter has marginalia. */
  marginalia?: boolean;
  /** RPG Publisher US-021 AC-3: a creature's picture page keeps its folio. */
  fullImageFolio?: boolean;
  /**
   * RPG Publisher US-021 AC-11: the trim edge's distance from the page edge in
   * mm, the bleed plus the slug (0 or absent without both).
   */
  trimMm?: number;
  /**
   * RPG Publisher US-023 AC-11, AC-13, AC-18: the parts the book has and what
   * the layout needs to tell their pages; absent where no part is overridden.
   */
  pages?: PartPages;
}

/** US-026: no book parts; the furniture text is as before. */
export const NO_BOOK_FURNITURE: BookFurniture = Object.freeze({
  parts: false,
  front: null,
});

/**
 * US-032 | AC-8 (decision 1): the heading of the entry that runs on to page
 * `p` past its own pages, or none: pairs each placed entry's `<o2t-entry>`
 * fact (inline ones left out) with its `<o2t-entry-end>` fact in document
 * order; its own pages are the first (page entries) or the first two
 * (spread entries). Reads where the facts fell and changes no layout, so it
 * cannot oscillate (SCAR-021; the spike's "(continued)" runs).
 */
export const O2T_CONTINUED_HELPER = [
  '#let o2t-continued(p) = {',
  '  let starts = query(<o2t-entry>).filter(m => m.value.size != "inline")',
  '  let ends = query(<o2t-entry-end>)',
  '  for (s, e) in starts.zip(ends) {',
  '    let own = s.value.page + if s.value.size == "spread" { 1 } else { 0 }',
  '    if p > own and p <= e.value.page { return s.value.heading }',
  '  }',
  '  none',
  '}',
].join('\n');

/**
 * US-033 | AC-7 (decision 1): the header of page `p` inside an entries
 * chapter, or none outside them: "" on the chapter's opener page (from its
 * `<o2t-chapter-start>` page), else the title of the last section that
 * started on or before `p` (`<o2t-section-start>`), up to the chapter's
 * `<o2t-chapter-end>` page; whatever `runningHeaderLevel` is. Reads where the
 * markers fell and changes no layout (SCAR-021).
 */
export const O2T_CHAPTER_HEADER_HELPER = [
  '#let o2t-chapter-header(p) = {',
  '  for (s, e) in query(<o2t-chapter-start>).zip(query(<o2t-chapter-end>)) {',
  '    let sp = s.location().page()',
  '    if p == sp { return "" }',
  '    if p > sp and p <= e.location().page() {',
  '      let secs = query(<o2t-section-start>).filter(m => m.location().page() >= sp and m.location().page() <= p)',
  '      return if secs.len() == 0 { "" } else { secs.last().value.name }',
  '    }',
  '  }',
  '  none',
  '}',
].join('\n');

/**
 * US-033 | AC-7 (amended for #139), US-036 AC-6: the header of page `p` when
 * it holds a page an entries chapter writes after its last entry (the quick
 * reference, the encounter sheet page, anything later written there): the
 * title of the last `<o2t-tail>` marker on or before `p`, while the first
 * `<o2t-tail-end>` after that marker is on `p` or later; "" for an empty
 * title; none on a page where a level-1 heading starts (US-019) and on any
 * other page. One rule for the class (SCAR-017). Reads where the markers
 * fell and changes no layout (SCAR-021).
 */
export const O2T_TAIL_HEADER_HELPER = [
  '#let o2t-tail-header(p) = {',
  '  let tails = query(<o2t-tail>).filter(m => m.location().page() <= p)',
  '  if tails.len() == 0 { return none }',
  '  let t = tails.last()',
  '  let ends = query(selector(<o2t-tail-end>).after(t.location()))',
  '  if ends.len() == 0 or ends.first().location().page() < p { return none }',
  '  if query(heading.where(level: 1)).any(h => h.location().page() == p) { return none }',
  '  t.value.title',
  '}',
].join('\n');

/** The tests of RPG Publisher US-023 AC-8's running header: which pages it hides on. */
export interface RunningTitleKind {
  /** US-025 AC-6: no title on a page added by a break. */
  blank: boolean;
  /** US-026 AC-6: none in the colophon, back notes and padding ranges. */
  part: boolean;
  /** US-032 AC-8, US-033 AC-7: an entries chapter is laid out. */
  continued: boolean;
}

/**
 * RPG Publisher US-023 | AC-8: the Typst code that decides what the running
 * header prints on the page it is called on, one implementation for the
 * built-in header and for the `runningHeader` item of a slot (SCAR-017): the
 * "(continued)" line of an entry's overflow page, the entries chapter's
 * section title, the tail's title, the running title of `level`, nothing on a
 * page that a break added or on the colophon, back notes and padding.
 *
 * `print` wraps the expression of a title in what is drawn (the built-in's
 * centred line at 0.9 em; a slot's own item: the expression itself);
 * `printBold` does the same for the bold "(continued)" line, which keeps its
 * size (it is set in the body size, as it was before US-023).
 */
export function runningTitleCode(
  level: number,
  {blank, part, continued}: RunningTitleKind,
  print: (value: string) => string,
  printBold: (value: string) => string,
): string {
  const title = print(`running-title(${level})`);
  const tests = [
    ...(blank ? ['not o2t-blank(here().page())'] : []),
    ...(part ? ['not o2t-part(here().page())'] : []),
  ];
  const header =
    tests.length > 0 ? `if ${tests.join(' and ')} { ${title} }` : title;
  // US-033 AC-7: inside an entries chapter the section's title, none on
  // the opener page; blank pages stay without a header.
  // US-033 AC-7 (amended for #139): after the chapter's last entry, the
  // title of the page written there (quick reference, sheet page).
  const own = (v: string): string =>
    `${v} != ""` +
    (tests.length > 0 ? ` and ${tests.join(' and ')}` : '') +
    ` { ${print(v)} }`;
  const chapterHeader = `let h = o2t-chapter-header(here().page()); if h == none { let t = o2t-tail-header(here().page()); if t == none { ${header} } else if ${own('t')} } else if ${own('h')}`;
  // US-032 AC-8 (decision 1): on an entry's overflow page the line
  // "<heading> (continued)" replaces the running header; the folio stays.
  return continued
    ? `let c = o2t-continued(here().page()); if c != none { ${printBold('text(weight: "bold", c + " (continued)")')} } else { ${chapterHeader} }`
    : header;
}
