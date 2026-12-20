// Test support for RPG Publisher #104 (US-022 AC-11, "Repair: a block moved
// after its footnote"): the invented Lantern Coast sources, the readers of the
// footnote pages, the plain layout of the emitted Typst (what the export gave
// before the repair: converted and compiled once, nothing rewritten), and the
// checks every repair test makes. Typst 0.14.2 (SCAR-040).
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md, AC-11.
//
// How the early positions were found (G2, 2026-12-20, scratch probes in
// ~/Documents/Scratch/rpg-publisher/issue-104/g2/): `lines(b)` one-line
// paragraphs before the block move it in steps of one line; on A5 (10 pt) a
// block with its footnote mark in the first line is early at two positions per
// page (b = 22 and 48 for a heading and a three-line paragraph). Every test
// that pins a position also checks that the plain layout is early there
// (`plain`), so a pin that no longer shows the case fails loudly and the sweep
// is not read as a pass (SCAR-021).
import {expect} from 'vitest';
import {
  BOOK_IMAGES,
  compileSource,
  convertBook,
  type BookOptions,
} from './book';
import {readNotes} from './footnote-pages';
import {exportBook, type Exported} from './rpgp-us-018';
import {readPdfPages, type PdfPage} from './pdf';

/** A footnote text of about six lines on A5. */
export const LONG =
  'lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(
    5,
  );

/** One sentence of about one and a quarter lines on A5 at 10 pt. */
export const SENTENCE =
  'Sentence lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod. ';

/** `n` one-line paragraphs: the sweep's step is one line. */
export const lines = (n: number, word = 'Line'): string =>
  Array.from({length: n}, (_, i) => `${word} ${i}.`).join('\n\n');

/** Headings without numbers (a number would read as a mark), no folios. */
export const PLAIN: BookOptions = {
  over: {headingNumbering: 'none'},
  furniture: null,
};
export const SINGLE: BookOptions = {...PLAIN, facingPages: false};
export const FACING: BookOptions = {...PLAIN, facingPages: true};
export const SIDES = [
  ['single pages', SINGLE],
  ['facing pages', FACING],
] as const;

/** The kinds of block of AC-11. */
export type Kind = 'paragraph' | 'list item' | 'quote';
export const KINDS: readonly Kind[] = ['paragraph', 'list item', 'quote'];

const wrap = (kind: Kind, text: string): string =>
  kind === 'paragraph' ? text : kind === 'list item' ? `- ${text}` : `> ${text}`;

/** The shapes of a block's text: where the footnote marks stand. */
export const SHAPES = {
  /** Mark in the first line of three to four lines. */
  first: `First words here.^[Note one.] ${SENTENCE}${SENTENCE}`,
  /** Mark in the last-but-one line of four to five lines (the widow case). */
  lastButOne: `${SENTENCE}${SENTENCE}Third line here.^[Note one.] ${SENTENCE}`,
  /** Two marks: first line, and later in the block. */
  two: `First words here.^[Note one.] ${SENTENCE}${SENTENCE} Later words.^[Note two.] ${SENTENCE}`,
  /** A block of about 85 lines: it does not fit on any page. */
  tall: `First words here.^[Note one.] ${SENTENCE.repeat(70)}`,
} as const;
export type Shape = keyof typeof SHAPES;

/**
 * A chapter `# Rules`, `before` one-line paragraphs, an optional `### Cove`
 * heading, the block, and a tail line (with `picture`, a tall picture first).
 */
export function blockSource(
  kind: Kind,
  shape: Shape,
  before: number,
  options: {heading?: boolean; picture?: boolean; text?: string} = {},
): string {
  const {heading = true, picture = false, text} = options;
  return [
    '# Rules',
    lines(before),
    ...(heading ? ['### Cove'] : []),
    wrap(kind, text ?? SHAPES[shape]),
    ...(picture ? ['![](assets/tall.png)'] : []),
    'Tail text.',
  ].join('\n\n');
}

/** What a footnote is: its mark's page and its text's page (1-based). */
export interface Placed {
  n: number;
  markPage: number;
  textPage: number;
}

/** Marks paired with their texts in document order (the #102 reader). */
export function placed(pages: readonly PdfPage[]): Placed[] {
  const notes = readNotes(pages);
  const marks = notes.flatMap((p, page) => p.marks.map((n) => ({page, n})));
  const texts = notes.flatMap((p, page) =>
    p.entries.map((e) => ({page, n: e.n})),
  );
  if (texts.length !== marks.length)
    throw new Error(
      `${marks.length} marks but ${texts.length} footnote texts read`,
    );
  return marks.map((mark, i) => ({
    n: mark.n,
    markPage: mark.page + 1,
    textPage: (texts[i]?.page ?? -1) + 1,
  }));
}

export const early = (list: readonly Placed[]): Placed[] =>
  list.filter((p) => p.textPage < p.markPage);

const WARNING =
  /\| FOOTNOTE_BEFORE_MARK \| Footnote (\d+) prints on PDF page (\d+), before its mark on PDF page (\d+)[^|]*\| (\d+) \|/g;

/** The FOOTNOTE_BEFORE_MARK rows of a report. */
export const warned = (report: string) =>
  [...report.matchAll(WARNING)].map((m) => ({
    n: Number(m[1]),
    textPage: Number(m[2]),
    markPage: Number(m[3]),
    line: Number(m[4]),
  }));

/** The 1-based line of `source` that contains `needle`. */
export const lineOf = (source: string, needle: string): number =>
  source.split('\n').findIndex((l) => l.includes(needle)) + 1;

/** The 1-based PDF page whose text contains `needle`; 0 when none does. */
export const pageOf = (pages: readonly PdfPage[], needle: string): number =>
  pages.findIndex((p) => p.text.includes(needle)) + 1;

/** Every run of every page: its page, place and text (page runs compared). */
export const signature = (pages: readonly PdfPage[]): string[] =>
  pages.map((p) =>
    p.runs.map((r) => `${r.text}@${r.x.toFixed(1)},${r.top.toFixed(1)}`).join('|'),
  );

/** The runs of the lines before the block: they must not move. */
const FIXED = /^(Line \d+\.|Rules)$/;
const fixedRuns = (pages: readonly PdfPage[]): string[] =>
  pages.flatMap((p, i) =>
    p.runs
      .filter((r) => FIXED.test(r.text.trim()))
      .map((r) => `${i + 1}:${r.text.trim()}@${r.x.toFixed(1)},${r.top.toFixed(1)}`),
  );

/** The layout of the emitted Typst as it stood before the repair. */
export interface Plain {
  typ: string;
  pages: PdfPage[];
  list: Placed[];
  early: Placed[];
  files: Record<string, Uint8Array>;
}

/**
 * Converts `source` and compiles the Typst once, as it is emitted: what the
 * export printed before #104. `template` is a `template.typ` (US-023).
 */
export async function plain(
  source: string,
  options: BookOptions,
  template: string | null = null,
): Promise<Plain> {
  const result = await convertBook(source, options);
  const files: Record<string, Uint8Array> = {};
  for (const use of result.assets) {
    files[use.to] = {...BOOK_IMAGES, ...options.images}[use.from] as Uint8Array;
  }
  if (template !== null)
    files['template.typ'] = new TextEncoder().encode(template);
  const pages = readPdfPages(await compileSource(result.typ, files));
  const list = placed(pages);
  return {typ: result.typ, pages, list, early: early(list), files};
}

/** Exports `source` as the export command does; `template` as its copy. */
export function exported(
  source: string,
  options: BookOptions,
  template: string | null = null,
): Promise<Exported> {
  return exportBook(source, options, template === null ? {} : {template});
}

/** What a repair test expects of the block it repairs. */
export interface Expect {
  /** Text that starts the block (its first words). */
  block: string;
  /** The heading text directly before the block; none for no heading. */
  heading?: string;
  /**
   * Several footnotes in one block: a later text may not fit under the
   * block's page and is carried to the next (#102, after its mark, never
   * before). The first footnote's text is then on its mark's page.
   */
  carried?: boolean;
}

/**
 * AC-11: the export of `source` against the plain layout. The plain layout
 * must be early here (the pin shows the case, SCAR-021); then the export
 * prints every footnote text (SCAR-015) on the page of its mark, reports no
 * FOOTNOTE_BEFORE_MARK, keeps the heading on the page of the block, does not
 * move what stands before the block, and adds at most one page.
 * Returns the export for further checks.
 */
export async function expectRepaired(
  source: string,
  options: BookOptions,
  want: Expect,
  label: string,
  template: string | null = null,
): Promise<{out: Exported; base: Plain}> {
  const base = await plain(source, options, template);
  expect(
    base.early.length,
    `${label}: the plain layout prints a footnote before its mark (the pin shows the case)`,
  ).toBeGreaterThan(0);
  const out = await exported(source, options, template);
  checkRepaired(base, out, want, label);
  return {out, base};
}

/** The feature assertions of {@link expectRepaired}, on a plain layout and an export. */
export function checkRepaired(
  base: Plain,
  out: Exported,
  want: Expect,
  label: string,
): void {
  const list = placed(out.pages);
  expect(list.length, `${label}: footnote texts and marks`).toBe(
    base.list.length,
  );
  expect(
    out.pages.map((p) => p.text).join(' '),
    `${label}: the footnote text is printed`,
  ).toContain('Note one.');
  expect(
    early(list),
    `${label}: footnotes printed before their mark`,
  ).toEqual([]);
  if (want.carried === true)
    expect(
      list[0]?.textPage,
      `${label}: the first footnote text on the page of its mark`,
    ).toBe(list[0]?.markPage);
  else
    expect(
      list.map((p) => p.textPage),
      `${label}: every footnote text on the page of its mark`,
    ).toEqual(list.map((p) => p.markPage));
  expect(out.report, `${label}: the report`).not.toContain(
    'FOOTNOTE_BEFORE_MARK',
  );
  if (want.heading !== undefined)
    expect(
      pageOf(out.pages, want.heading),
      `${label}: the heading on the page of the block`,
    ).toBe(pageOf(out.pages, want.block));
  expect(fixedRuns(out.pages), `${label}: lines before the block`).toEqual(
    fixedRuns(base.pages),
  );
  expect(
    out.pages.length,
    `${label}: at most one page more than the plain layout`,
  ).toBeLessThanOrEqual(base.pages.length + 1);
}

/**
 * The export of a book where the warning does not fire: the Typst is the
 * emitted Typst byte for byte and the pages are the plain pages (AC-11:
 * "made only where the warning is found").
 */
export function checkUntouched(
  base: Plain,
  out: Exported,
  label: string,
): void {
  expect(out.typ, `${label}: the Typst written`).toBe(base.typ);
  expect(signature(out.pages), `${label}: the page runs`).toEqual(
    signature(base.pages),
  );
  expect(out.report, `${label}: the report`).not.toContain(
    'FOOTNOTE_BEFORE_MARK',
  );
}

/**
 * The export of a place the repair leaves alone (callouts, two columns, a
 * table, a block too tall for a page): the warning stays, one row per footnote
 * read before its mark in the PDF, at the mark's source line, and the layout
 * and the Typst are as they were.
 */
export function checkWarningStays(
  base: Plain,
  out: Exported,
  marks: readonly number[],
  label: string,
): void {
  const list = placed(out.pages);
  const found = early(list);
  expect(found.length, `${label}: a footnote printed before its mark`).toBe(
    base.early.length,
  );
  expect(found.length).toBeGreaterThan(0);
  const rows = warned(out.report);
  expect(rows.length, `${label}: warnings`).toBe(found.length);
  found.forEach((f, i) => {
    expect(rows[i]?.n).toBe(f.n);
    expect(rows[i]?.textPage).toBe(f.textPage);
    expect(rows[i]?.markPage).toBe(f.markPage);
    expect(rows[i]?.line, `${label}: the mark's line`).toBe(
      marks[list.indexOf(f)],
    );
  });
  expect(signature(out.pages), `${label}: the page runs`).toEqual(
    signature(base.pages),
  );
  expect(out.typ, `${label}: the Typst written`).toBe(base.typ);
}
