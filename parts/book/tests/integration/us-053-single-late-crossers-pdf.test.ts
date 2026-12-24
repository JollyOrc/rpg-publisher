// US-053 AC-24 (owner D1, 2026-12-24, RPG Publisher #119) against the real
// compiler: on single pages the column balancing (RPG Publisher US-018) and the
// footnote repair (US-022 AC-11) compile after the keep passes and can push a
// pair (RPG Publisher US-017, `keepWithPrevious`) across a page, or a column
// region (US-018 D2) over its column; the last check gives a late pair its
// forced break in one compile, a pair that compile pushes across its break in a
// second one, gives a column region nothing, and warns KEEP_NOT_SETTLED, with
// the neutral text of owner D2, for whatever still crosses.
//
// End-to-end inputs: fixture books (tests/fixtures/single-late/, described in
// tests/support/single-late.ts): the six books of the G0 measurement of #119
// (2026-12-24, from the #117 G2 sweep) and books found by the G2 search of
// 2026-12-24 (this header's last paragraph), single pages, A5 print, Typst
// 0.14.2, invented words, a generated picture (SCAR-035). Each book's numbers
// (compiles, pages, breaks, pages of the pairs) were measured with the AC-24
// cure simulated on the written `.typ` (the late pairs' breaks added, one
// compile, the pairs pushed across added, one more) and are checked here
// against today's export (premise controls) and the cure itself (SCAR-028).
//
// What the PDF shows (SCAR-015, SCAR-024): the pairs' words — `Intro words for
// pair <k>.` and `Tail words <k>.` — stand on two pages, or in two columns, in
// today's PDF of every pair book (the premise tests), and together in the
// result. G2 read the two books that G0 had read from records only: the pair in
// a column stretch that its break does not settle (`column-pair-unsettled`):
// the PDF agrees (the words on pages 4 and 5; with the break: both on page 5,
// the intro at the top of the first column, the tail in the second). The column
// region (`column-region`): the PDF DISAGREES with the story's words "runs into
// the next column": every word of the region stands in one column (x = 232 pt
// on page 2), but its last line lies 34 pt below the text area's foot, level
// with the footer; the records say `over`. What the story calls a column
// region that "crosses its column" is, in the 35 books of the search that had
// one, always this overflow over the page foot (none of the 35 was pushed into
// the next column or onto the next page). The tests below for the column region
// read exactly this (the region over the foot) and say so in their titles.
//
// Red until #119 is implemented: the tests that expect the check's break, its
// compile, the neutral text or a pair whole in the PDF fail with an
// AssertionError. The tests named "(control)" pass today and must stay green.
// Generous explicit limits (SCAR-030): an export of these books takes about 1 s,
// the Typst CLI a few more; every export has its own in-memory host (SCAR-047:
// no shared folder). Source of truth:
// parts/book/docs/user-stories/US-053-keep-together-reliably.md AC-24.
//
// The search (G2, 2026-12-24; scratch ~/Documents/Scratch/rpg-publisher/issue-119/g2/):
// 7,792 seeded single-page exports of invented books, 6,112 at A5 print with
// `images.minScale` 60 and 1,680 with `images.minScale` 100, US Letter or A6
// (the same book text can come out of two seeds, so fewer books are different).
// Seven families: a column region in each of three column sections (two
// shapes), pairs in column stretches (one or two per section), pairs in the
// flow after column sections, pairs after a footnote repair, and a book of both
// later passes. Hits (a region newly crossing after the later pass, with no
// break): column regions 35; pairs in 754 books at A5 print `images.minScale`
// 60 (and 292 with the other settings), 110 of them needing a second compile (a
// pair pushed on by the first break) and 170 leaving a pair that crosses
// although it has its break (all but 3 of the 170 in books with pairs inside
// column stretches). Not found end to end
// (SCAR-032): a column region pushed into the next column or onto the next page
// (all 35 hits run over the page foot), a "quiet" book (the later pass runs,
// nothing to do) that has both later passes, and a late crosser on facing pages
// that its break does not settle (not searched here: #117 found none in about
// 12,000 books); these are tested on the scripted compiler
// (tests/plugin/us-053-single-late-crossers.test.ts) and on records
// (tests/unit/us-053-single-late-crossers.test.ts).
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {keepCrossingLines} from '../../src/core/compile';
import {withoutStrandedHeadingProbe} from '../../src/core/emit/stranded-heading';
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
import {laterIndex, spanOf} from '../support/late-crossers';
import {
  QUIET_SINGLE_BOOKS,
  SINGLE_BOOKS,
  pairLabels,
  regionOnPage,
  regionWords,
  singleOptions,
  resultOf,
  singleSource,
  splitPairs,
  type SingleBook,
} from '../support/single-late';

afterAll(() => disposeBookCompiler());

const LIMIT = 300_000;
const NEUTRAL = (line: number) =>
  `The keep-together region from line ${line} was moved by the column balancing or the footnote repair and could not be kept together; it may be split`;

/** The `KEEP_NOT_SETTLED` rows of a report: the source lines (ascending). */
const notSettled = (report: string): number[] =>
  [
    ...report.matchAll(
      /^\| KEEP_NOT_SETTLED \| .* \| \[?(\d+)\]?(?:\([^)]*\))? \|$/gm,
    ),
  ]
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);

/** The lines whose keep rule the passes dropped (`o2t-keep-dropped`). */
const droppedLines = (typ: string): number[] =>
  (/#let o2t-keep-dropped = \(([^)]*)\)/.exec(typ)?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number);

/** The lines of the regions that cross a page (or a column) in a compile of `typ` (single pages). */
const crossingNow = (typ: string, spans: readonly unknown[]): number[] =>
  keepCrossingLines(spans, droppedLines(typ), false);

const pagesOf = (
  spans: readonly {line: number; start: number; end: number}[],
  line: number,
): [number, number] | undefined => {
  const span = spanOf(spans, line);
  return span === undefined ? undefined : [span.start, span.end];
};

const PAIR_BOOKS = SINGLE_BOOKS.filter((b) => b.kind === 'pair');
const REGION_BOOKS = SINGLE_BOOKS.filter((b) => b.kind === 'region');

describe.each(PAIR_BOOKS)(
  'US-053 AC-24 (pair): $name',
  {timeout: LIMIT},
  (book: SingleBook) => {
    const source = singleSource(book.file);
    const options = singleOptions(book);
    // AC-25: where the cure leaves a column stretch over the text after it, the
    // layout from before the check stands: `r` is what the export gives.
    const r = resultOf(book);
    const first = [...book.passBreaks, ...book.late].sort((a, b) => a - b);
    /** The PDF reads the same pairs split as today: the test cannot be red (a control). */
    const same =
      book.fallback === undefined &&
      JSON.stringify(book.splitToday) === JSON.stringify(r.splitAfter);
    let run: Exported;
    let layout: Exported['compiles'][number];
    let written: Awaited<ReturnType<typeof compileWritten>>;
    beforeAll(async () => {
      run = await exportBook(source, options);
      layout = run.compiles[book.compilesToday - 1] as typeof layout;
      written = await compileWritten(run.typ, run.files);
    }, LIMIT);

    it('(control) premise (SCAR-023): the later pass leaves the late pairs crossing a page, with no break and no warning, after passes that left none of them crossing; the passes’ breaks stand', () => {
      const firstLater = laterIndex(run.compiles);
      expect(firstLater).toBeGreaterThan(0);
      const passes = run.compiles[firstLater - 1] as typeof layout;
      for (const line of book.late) {
        expect(crossingNow(passes.source, passes.spans)).not.toContain(line);
      }
      expect(crossingNow(layout.source, layout.spans)).toEqual(
        expect.arrayContaining([...book.late]),
      );
      for (const line of book.late) {
        expect(pagesOf(layout.spans, line), `line ${line}`).toEqual(
          book.crossing[line],
        );
      }
      expect(standingBreaks(layout.source)).toEqual([...book.passBreaks]);
      expect(run.compiles.length).toBeGreaterThanOrEqual(book.compilesToday);
    });

    it('(control, SCAR-015, SCAR-024) the PDF shows the split: in the layout the later pass leaves, the words of the pairs stand on two pages or in two columns', async () => {
      const left = await compileWritten(layout.source, run.files);
      expect(left.pages.length).toBe(book.pagesToday);
      expect(splitPairs(left.pages, source)).toEqual([...book.splitToday]);
    });

    it('(control, SCAR-028) the cure of the G2 measurement: the layout’s own source with the breaks AC-24 specifies puts the late and the pushed pairs on their page; no pair is split but those the book names; the page count is the measured one', async () => {
      const typ = withBreaks(layout.source, book.breaks);
      const cured = await compileWritten(typ, run.files);
      for (const line of [...book.late, ...book.pushed]) {
        expect(pagesOf(cured.spans, line), `line ${line}`).toEqual(
          book.placed[line],
        );
      }
      expect(splitPairs(cured.pages, source)).toEqual([...book.splitAfter]);
      expect(cured.pages.length).toBe(book.pagesAfter);
      // what still crosses there, and did not before the later pass, is what warns
      const passes = run.compiles[
        laterIndex(run.compiles) - 1
      ] as typeof layout;
      const was = new Set(crossingNow(passes.source, passes.spans));
      expect(
        crossingNow(typ, cured.spans)
          .filter((line) => !was.has(line))
          .sort((a, b) => a - b),
      ).toEqual([...book.warn]);
    });

    it('AC-24 items 1, 2: the written `.typ` lists the passes’ breaks and a break for each late pair, and for each pair the first break pushed across (`o2t-keep-break-before`), exactly those that stand', () => {
      expect(standingBreaks(run.typ)).toEqual([...r.breaks]);
    });

    it(`AC-24 item 5: ${r.compilesAfter - book.compilesToday} compile${r.compilesAfter - book.compilesToday === 1 ? '' : 's'} for the check (${r.compilesAfter} in all, today ${book.compilesToday}): the first of the source of the last compile with the late pairs’ breaks added${book.pushed.length > 0 ? ', the second with the pushed pairs’ breaks too' : ''}; no other compile is added`, () => {
      expect(run.compiles.length).toBe(r.compilesAfter);
      expect((run.compiles[book.compilesToday] ?? {source: ''}).source).toBe(
        withBreaks(layout.source, first),
      );
      if (book.pushed.length > 0) {
        expect(
          (run.compiles[book.compilesToday + 1] ?? {source: ''}).source,
        ).toBe(withBreaks(layout.source, book.breaks));
      }
    });

    it('AC-24 items 2, 4 (the written layout): the late and the pushed pairs lie on their page in the written `.typ`’s compile', () => {
      const now = crossingNow(run.typ, written.spans);
      if (book.fallback !== undefined) {
        // AC-25: the layout from before the check stands; what crosses in it
        // (and did not before the later pass) is what warns
        for (const line of r.warn) expect(now).toContain(line);
        return;
      }
      for (const line of [...book.late, ...book.pushed]) {
        expect(pagesOf(written.spans, line), `line ${line}`).toEqual(
          book.placed[line],
        );
      }
      for (const line of book.late) {
        if (!book.warn.includes(line)) expect(now).not.toContain(line);
      }
    });

    it(`${same ? '(control) ' : ''}AC-24 (SCAR-015): in the PDF the pairs stand together — the intro words and the tail words on one page in one column — except the ones that warn`, () => {
      expect(splitPairs(run.pages, source)).toEqual([...r.splitAfter]);
    });

    it(`${r.pagesAfter === book.pagesToday && book.fallback === undefined ? '(control) ' : ''}AC-24 example: the book has ${r.pagesAfter} pages${r.pagesAfter === book.pagesToday ? ' before and after' : ` instead of ${book.pagesToday} (the break leaves the rest of its page empty, as every forced break of AC-7)`}`, () => {
      expect(run.pages.length).toBe(r.pagesAfter);
    });

    it(
      r.warn.length === 0
        ? '(control) AC-24 item 4: a late pair that is placed warns nothing'
        : `AC-24 item 4, AC-25 item 3: the pair${r.warn.length > 1 ? 's' : ''} that still cross${r.warn.length > 1 ? '' : 'es'} in the layout that stands warn${r.warn.length > 1 ? '' : 's'} KEEP_NOT_SETTLED at the opener line, with the neutral text of owner D2, and the layout stays as compiled`,
      () => {
        expect(notSettled(run.report)).toEqual([...r.warn]);
        for (const line of r.warn) {
          expect(run.report).toContain(NEUTRAL(line));
        }
        expect(run.report).not.toContain('kept on one spread');
        expect(run.report).not.toContain('KEEP_RECOMPILE_FAILED');
      },
    );

    it('AC-24 item 5 (SCAR-021, control): the written `.typ` compiles to the pages the export wrote', () => {
      expect(textOf(written.pages)).toEqual(textOf(run.pages));
    });

    it('(control, SCAR-021) AC-24 item 5: the check applied to its own result changes nothing — the same breaks, pages and number of compiles when the book is exported again', async () => {
      const again = await exportBook(source, options);
      expect(standingBreaks(again.typ)).toEqual(standingBreaks(run.typ));
      expect(textOf(again.pages)).toEqual(textOf(run.pages));
      expect(again.compiles.length).toBe(run.compiles.length);
    });

    it.skipIf(typstCli() === null)(
      `${same ? '(control) ' : ''}AC-24 item 5 (SCAR-046, SCAR-040): the written .typ compiled by the Typst CLI 0.14 has the pages of the PDF, and the pairs stand as in the PDF`,
      () => {
        const cli = cliPages(run.typ, run.files);
        expect(cli.length).toBe(run.pages.length);
        expect(textOf(cli)).toEqual(textOf(run.pages));
        expect(splitPairs(cli, source)).toEqual([...r.splitAfter]);
      },
    );

    it('(control, SCAR-028) every pair of the book is accounted for: the labels the PDF reads are those of the book', () => {
      const labels = pairLabels(source);
      expect(labels.length).toBeGreaterThan(0);
      for (const label of [
        ...book.splitToday,
        ...book.splitAfter,
        ...r.splitAfter,
      ]) {
        expect(labels).toContain(label);
      }
    });
  },
);

describe.each(REGION_BOOKS)(
  'US-053 AC-24 (column region over the page foot): $name',
  {timeout: LIMIT},
  (book: SingleBook) => {
    const source = singleSource(book.file);
    const options = singleOptions(book);
    const line = book.late[0] as number;
    let run: Exported;
    beforeAll(async () => {
      run = await exportBook(source, options);
    }, LIMIT);

    it('(control, SCAR-015, SCAR-024: what the G0 read from records only) in the PDF the region stands whole in one column of one page, and its last line lies more than 15 pt below the text area’s foot: it runs over the page foot (not into the next column)', () => {
      const words = regionWords(source, line);
      expect(words.length).toBeGreaterThan(1);
      const at = regionOnPage(run.pages, words);
      expect(at).not.toBeNull();
      expect((at as NonNullable<typeof at>).xs).toHaveLength(1);
      expect((at as NonNullable<typeof at>).below).toBeGreaterThan(15);
    });

    it('(control) premise: the record of the last compile says `over`, one page, one column, and the passes’ last compile did not have it crossing', () => {
      const layout = run.compiles[
        book.compilesToday - 1
      ] as Exported['compiles'][number];
      const span = spanOf(layout.spans, line) as unknown as Record<
        string,
        unknown
      >;
      expect(span.over).toBe(true);
      expect(span.column).toBe(true);
      expect([span.start, span.end]).toEqual(book.crossing[line]);
      const passes = run.compiles[
        laterIndex(run.compiles) - 1
      ] as typeof layout;
      expect(crossingNow(passes.source, passes.spans)).not.toContain(line);
    });

    it('(control) AC-24 item 3: no break and no compile for a column region — the break list is empty and the number of compiles is today’s', () => {
      expect(standingBreaks(run.typ)).toEqual([]);
      expect(run.compiles.length).toBe(book.compilesAfter);
      expect(run.compiles.length).toBe(book.compilesToday);
      for (const c of run.compiles) {
        expect(standingBreaks(c.source)).toEqual([]);
      }
    });

    it('AC-24 item 4: KEEP_NOT_SETTLED at the opener line with the neutral text, once; the export is not silent', () => {
      expect(notSettled(run.report)).toEqual([line]);
      expect(run.report).toContain(NEUTRAL(line));
      expect(run.report).not.toContain('kept on one spread');
    });

    it('(control) AC-24 items 3, 6: the PDF and the `.typ` are the last compile’s, as before: the pages are the measured ones and the written text is the source of the last compile', () => {
      expect(run.pages.length).toBe(book.pagesAfter);
      expect(run.typ).toBe((run.compiles.at(-1) as {source: string}).source);
    });
  },
);

describe.each(QUIET_SINGLE_BOOKS)(
  'US-053 AC-24 (nothing to do): $name',
  {timeout: LIMIT},
  (book) => {
    const source = singleSource(book.file);
    const options = singleOptions({
      page: 'a5',
      footnote: book.footnote,
      minScale: 60,
      colregion: false,
    });

    it(
      '(control) the later pass is made and the check adds nothing (AC-24 item 6): no compile for it, the breaks of the passes stand as they are, no pair crosses, no warning, and the written `.typ` is the source of the last compile',
      async () => {
        const run = await exportBook(source, options);
        expect(laterIndex(run.compiles)).toBeGreaterThan(0);
        if (book.pass === 'both') {
          // premise (SCAR-023): both later passes ran, and the book has a pair
          expect(
            run.compiles.some((c) =>
              /#let o2t-columns-(slack|off) = \("/.test(c.source),
            ),
          ).toBe(true);
          expect(
            run.compiles.some((c) =>
              c.source.includes('let kept = block(breakable: false, body)'),
            ),
          ).toBe(true);
          expect(pairLabels(source).length).toBeGreaterThan(0);
        }
        expect(run.compiles.length).toBe(book.compiles);
        expect(standingBreaks(run.typ)).toEqual([...book.breaks]);
        expect(run.pages.length).toBe(book.pages);
        // the written text is the last compile's, without the stranded-heading probe (a footnote repair writes it, US-022)
        expect(run.typ).toBe(
          withoutStrandedHeadingProbe(
            (run.compiles.at(-1) as {source: string}).source,
          ),
        );
        expect(run.report).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
        const written = await compileWritten(run.typ, run.files);
        expect(crossingNow(run.typ, written.spans)).toEqual([]);
        expect(splitPairs(run.pages, source)).toEqual([]);
        expect(textOf(written.pages)).toEqual(textOf(run.pages));
      },
      LIMIT,
    );
  },
);
