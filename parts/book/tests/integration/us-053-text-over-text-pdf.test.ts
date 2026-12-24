// US-053 AC-25 (owner, 2026-12-24, RPG Publisher #119, found at G4) against the
// real compiler: the last check never prints text over text. In four invented
// books (tests/fixtures/text-over-text/, facts in
// tests/support/text-over-text-books.ts; the G2 search books, 2026-12-24) the
// pairs (`keepWithPrevious`) stand in column stretches (RPG Publisher US-018).
// The balancing gives a stretch a fixed height; the breaks the check adds change
// what stands in the stretch afterwards, and with AC-24 alone the stretch runs
// over the text after it on one page of the PDF: text lying on text, on single
// and on facing pages; two of the four books (a, b) give no warning for it. With
// AC-25 the layout from before the check stands (the breaks of the passes), and
// the pairs that cross there warn KEEP_NOT_SETTLED.
//
// The PDF is read with `textOverTextPages` (tests/support/text-over-text.ts;
// SCAR-028: tested on a known-overlap and a known-fine page in
// tests/unit/us-053-text-over-text-reader.test.ts, and here on the compile of
// the cure the export used to write — overlap — and of the layout from before —
// none). The premise (SCAR-023) does not depend on the shell: the layout
// from before the check, with the breaks AC-24 wrote, compiled by the test.
// Red until #119 AC-25 is implemented: an AssertionError; the tests named
// "(control)" pass today. Generous limits (SCAR-030), an in-memory host per
// export (SCAR-047).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-25.
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {
  cliPages,
  compileWritten,
  exportBook,
  standingBreaks,
  textOf,
  typstCli,
  withBreaks,
  type Exported,
} from '../support/keep-last-check';
import {laterIndex} from '../support/late-crossers';
import {
  SINGLE_BOOKS,
  singleOptions,
  singleSource,
} from '../support/single-late';
import {
  KEPT_BOOK,
  OVERLAP_BOOKS,
  overlapOptions,
  overlapSource,
  warnsAsToday,
  type Mode,
  type OverlapBook,
} from '../support/text-over-text-books';
import {textOverTextPages} from '../support/text-over-text';

afterAll(() => disposeBookCompiler());

const LIMIT = 300_000;
const NEUTRAL = (line: number) =>
  `The keep-together region from line ${line} was moved by the column balancing or the footnote repair and could not be kept together; it may be split`;
const notSettled = (report: string): number[] =>
  [
    ...report.matchAll(
      /^\| KEEP_NOT_SETTLED \| .* \| \[?(\d+)\]?(?:\([^)]*\))? \|$/gm,
    ),
  ]
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);

const CASES = OVERLAP_BOOKS.flatMap((book) => [
  {book, facing: false, mode: book.single},
  {book, facing: true, mode: book.facing},
]);

describe.each(CASES)(
  'US-053 AC-25: $book.name, facing=$facing',
  {timeout: LIMIT},
  ({book, facing, mode}: {book: OverlapBook; facing: boolean; mode: Mode}) => {
    const source = overlapSource(book.file);
    let run: Exported;
    let layout: Exported['compiles'][number];
    beforeAll(async () => {
      run = await exportBook(source, overlapOptions(facing));
      layout = run.compiles[laterIndex(run.compiles)] as typeof layout;
    }, LIMIT);

    it('(control, SCAR-023, SCAR-028) premise: the layout from before the check has no text over text; the same layout with the breaks AC-24 wrote does, on the page the book names', async () => {
      const before = await compileWritten(layout.source, run.files);
      expect(textOverTextPages(before.pages)).toEqual([]);
      const cured = await compileWritten(
        withBreaks(layout.source, mode.today.breaks),
        run.files,
      );
      expect(textOverTextPages(cured.pages)).toEqual([mode.today.overlap]);
    });

    it('AC-25 item 4: the PDF has no text over text', () => {
      expect(textOverTextPages(run.pages)).toEqual([]);
    });

    it('AC-25 item 2: the written `.typ` is the layout from before the check: the breaks of the passes, none that the check added', () => {
      expect(standingBreaks(run.typ)).toEqual([...mode.after.breaks]);
      expect(standingBreaks(layout.source)).toEqual([...mode.after.breaks]);
    });

    it(`${mode.today.pages === mode.after.pages ? '(control) ' : ''}AC-25: the book has ${mode.after.pages} pages (today ${mode.today.pages})`, () => {
      expect(run.pages.length).toBe(mode.after.pages);
    });

    it(`${mode.today.compiles === mode.after.compiles ? '(control) ' : ''}AC-25 item 2: ${mode.after.compiles} compiles (today ${mode.today.compiles}), the limit of two for the check stays`, () => {
      expect(run.compiles.length).toBe(mode.after.compiles);
    });

    it(`${warnsAsToday(mode) ? '(control) ' : ''}AC-25 item 3: the pairs that cross in the layout that stands warn KEEP_NOT_SETTLED at the opener, with the neutral text${mode.today.warn.length === 0 ? ' (today the export warns nothing, and the book has text over text)' : ''}; no KEEP_RECOMPILE_FAILED`, () => {
      expect(notSettled(run.report)).toEqual([...mode.after.warn]);
      for (const line of mode.after.warn) {
        expect(run.report).toContain(NEUTRAL(line));
      }
      expect(run.report).not.toContain('KEEP_RECOMPILE_FAILED');
    });

    it('AC-25 item 4 (SCAR-021): the written `.typ` compiled again has the pages of the export, and no text over text', async () => {
      const written = await compileWritten(run.typ, run.files);
      expect(textOf(written.pages)).toEqual(textOf(run.pages));
      expect(textOverTextPages(written.pages)).toEqual([]);
    });

    it('(control, SCAR-021) the check applied to its own result changes nothing: the same breaks, pages and compiles when the book is exported again', async () => {
      const again = await exportBook(source, overlapOptions(facing));
      expect(standingBreaks(again.typ)).toEqual(standingBreaks(run.typ));
      expect(textOf(again.pages)).toEqual(textOf(run.pages));
      expect(again.compiles.length).toBe(run.compiles.length);
      expect(notSettled(again.report)).toEqual(notSettled(run.report));
    });

    it.skipIf(typstCli() === null)(
      'AC-25 (SCAR-046, SCAR-040): the written `.typ` compiled by the Typst CLI 0.14 has the pages of the PDF and no text over text',
      () => {
        const cli = cliPages(run.typ, run.files);
        expect(textOf(cli)).toEqual(textOf(run.pages));
        expect(textOverTextPages(cli)).toEqual([]);
      },
    );
  },
);

describe.each([false, true])(
  'US-053 AC-25 item 5: a book whose check layout fits keeps the check’s break (control), facing=%s',
  {timeout: LIMIT},
  (facing: boolean) => {
    it('(control) breaks, pages and compiles are the measured ones, no warning, no text over text, and the layout from before the check is shorter by exactly the check’s break', async () => {
      const run = await exportBook(
        overlapSource(KEPT_BOOK.file),
        overlapOptions(facing),
      );
      const layout = run.compiles[
        laterIndex(run.compiles)
      ] as Exported['compiles'][number];
      expect(standingBreaks(layout.source)).toEqual([...KEPT_BOOK.passBreaks]);
      expect(standingBreaks(run.typ)).toEqual([...KEPT_BOOK.breaks]);
      expect(run.pages.length).toBe(KEPT_BOOK.pages);
      expect(run.compiles.length).toBe(KEPT_BOOK.compiles);
      expect(notSettled(run.report)).toEqual([]);
      expect(textOverTextPages(run.pages)).toEqual([]);
    });
  },
);

describe('US-053 AC-25 item 5: an export whose layout fits keeps its cure (controls)', () => {
  const control = SINGLE_BOOKS.find((b) => b.file === 'column-pair.md');
  it(
    '(control) a pair in a column stretch that its break settles keeps the break: breaks, pages, no warning and no text over text, as AC-24',
    async () => {
      expect(control).toBeDefined();
      const book = control as (typeof SINGLE_BOOKS)[number];
      const source = singleSource(book.file);
      const run = await exportBook(source, singleOptions(book));
      expect(standingBreaks(run.typ)).toEqual([...book.breaks]);
      expect(run.pages.length).toBe(book.pagesAfter);
      expect(notSettled(run.report)).toEqual([...book.warn]);
      expect(textOverTextPages(run.pages)).toEqual([]);
    },
    LIMIT,
  );
});
