// RPG Publisher US-022 AC-11 "Repair: a block moved after its footnote"
// (#104), with the real compiler (Typst 0.14.2, SCAR-040): the places where
// the repair does not apply or needs care, and the routes of the Book export.
//   - A block too tall for one page is not kept together; the warning stays.
//   - Callouts and two columns stay warning-only (the #103 fixtures).
//   - A table cell: the repair is for a paragraph, a list item and a quote;
//     the warning stays (measured 2026-12-20: the table is early at the
//     same positions).
//   - `keep` passages and entries chapters: measured 2026-12-20 (g2/d3, d5,
//     d6, d9). Kept region that fits: single pages, never early (the region
//     moves as a whole); facing pages, early at b = 22 and 48 (the region is
//     kept within a spread in a breakable block). Kept region taller than a
//     page: dropped by the keep pass (compile 2), its paragraph is then as
//     any other. Entries chapter: a paragraph outside the entries is as in
//     any chapter; the first paragraph of an entry never early (71 positions,
//     3 layouts, single and facing); a footnote further down an entry's body
//     is early at b = 23 and 49 (every layout), and the body is data of the
//     entries layout, not a line the repair can wrap. AC-11 is silent on
//     these. Where the repair clearly does not apply (entry body) the
//     warning is pinned; elsewhere the tests assert the contract of #103
//     (one warning per footnote printed before its mark, none otherwise) so
//     that either choice of the code keeps them true.
//   - SCAR-022/039: the repaired block is the one that holds the warned mark
//     (a line inside a nested list too); the warning line map still points to
//     the mark's source line.
//   - SCAR-046: the exported Typst folder compiled again has no early
//     footnote.
// Red until #104 is implemented (G2, 2026-12-20); the controls are green.
// SCAR-030: an export is well under a second; 600 s per sweep.
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  compileSource,
  disposeBookCompiler,
  type BookOptions,
} from '../support/book';
import {ENTRIES, entry} from '../support/entries';
import {ICONS} from '../support/entries-pdf';
import {readPdfPages} from '../support/pdf';
import {
  FACING,
  KINDS,
  LONG,
  SENTENCE,
  SINGLE,
  blockSource,
  checkUntouched,
  checkWarningStays,
  early,
  expectRepaired,
  exported,
  lineOf,
  lines,
  pageOf,
  placed,
  plain,
  signature,
  warned,
} from '../support/rpgp-issue-104';

afterAll(disposeBookCompiler);
const SWEEP = {timeout: 600_000};

describe('RPG Publisher #104 a block too tall for one page is not kept together', () => {
  it.each([
    ['single pages', SINGLE],
    ['facing pages', FACING],
  ] as const)(
    'AC-11 #104: a heading and a paragraph of about 85 lines with its first line marked, %s: the warning stays, the layout and the Typst are as before the repair',
    SWEEP,
    async (_, options) => {
      // Early at b = 22 and 48 (g2/d3: the paragraph is early like a short one).
      for (const before of [22, 48]) {
        const source = blockSource('paragraph', 'tall', before);
        const base = await plain(source, options);
        expect(
          base.early.length,
          `b=${before}: the plain layout is early (the pin shows the case)`,
        ).toBeGreaterThan(0);
        const out = await exported(source, options);
        checkWarningStays(
          base,
          out,
          [lineOf(source, 'Note one.')],
          `tall b=${before}`,
        );
      }
    },
  );

  it(
    'AC-11 #104: a paragraph fits on a page alone but does not fit with its heading, so the warning stays',
    SWEEP,
    async () => {
      // The sweep found the fit boundary at 31 repetitions, with an early
      // footnote when the paragraph follows 22 filler lines.
      const first = 'Opening words';
      const last = 'Closing words';
      const paragraph = `${first}.^[Note one.] ${SENTENCE.repeat(31)}${last}.`;
      const alone = await plain(paragraph, SINGLE);
      const together = await plain(`### Cove\n\n${paragraph}`, SINGLE);
      expect(pageOf(alone.pages, first)).toBe(1);
      expect(pageOf(alone.pages, last)).toBe(1);
      expect(pageOf(together.pages, 'Cove')).toBe(1);
      expect(pageOf(together.pages, first)).toBe(1);
      expect(pageOf(together.pages, last)).toBe(2);

      const source = blockSource('paragraph', 'first', 22, {text: paragraph});
      const base = await plain(source, SINGLE);
      expect(base.early).toHaveLength(1);
      checkWarningStays(
        base,
        await exported(source, SINGLE),
        [lineOf(source, 'Note one.')],
        'the heading and paragraph exceed a page',
      );
    },
  );
});

describe('RPG Publisher #104 callouts and two columns stay warning-only', () => {
  const callout = (before: number): string =>
    [
      '# Rules',
      lines(before),
      `> [!note] Box\n> Boxed lorem ipsum dolor sit amet.^[Note carried ${LONG}]`,
      'After.^[Note own.]',
      lines(30, 'Tail'),
    ].join('\n\n');
  const columns = (before: number, item: boolean): string =>
    [
      '# Book',
      '## Rules %% columns %%',
      lines(before * 2),
      item
        ? `- Column item lorem ipsum.^[Note carried ${LONG}]`
        : `Column paragraph lorem ipsum.^[Note carried ${LONG}]`,
      'After.^[Note own.]',
      lines(30, 'Tail'),
      '## After',
      'Done.',
    ].join('\n\n');
  const marks = (source: string): number[] => [
    lineOf(source, 'Note carried'),
    lineOf(source, 'Note own'),
  ];

  it.each([
    ['single pages', SINGLE],
    ['facing pages', FACING],
  ] as const)(
    'AC-11 #104: a callout whose mark is in its last line, %s: the warning fires at the mark’s line, the layout and the Typst are as before',
    SWEEP,
    async (_, options) => {
      // #103 fixture: early at b = 20 and 21 (g2/d8).
      for (const before of [20, 21]) {
        const source = callout(before);
        const base = await plain(source, options);
        expect(base.early.length, `b=${before}: early`).toBeGreaterThan(0);
        checkWarningStays(
          base,
          await exported(source, options),
          marks(source),
          `callout b=${before}`,
        );
      }
    },
  );

  for (const item of [true, false]) {
    it(
      `AC-11 #104: ${item ? 'a list item' : 'a paragraph'} in two columns, facing pages: the warning fires at the mark's line, the layout and the Typst are as before`,
      SWEEP,
      async () => {
        // #103 fixture: early at b = 19, 20 (two), 21, 22 (one), 45 (two).
        for (const before of [19, 21, 45]) {
          const source = columns(before, item);
          const base = await plain(source, FACING);
          expect(base.early.length, `b=${before}: early`).toBeGreaterThan(0);
          checkWarningStays(
            base,
            await exported(source, FACING),
            marks(source),
            `columns b=${before}`,
          );
        }
      },
    );
  }

  it(
    'AC-11 #104: a table cell with a footnote mark, both page kinds: the warning fires at the mark’s line, the layout and the Typst are as before (the repair is for a paragraph, a list item and a quote)',
    SWEEP,
    async () => {
      const table = (before: number): string =>
        [
          '# Rules',
          lines(before),
          '### Cove',
          `| Light | Tide |\n|---|---|\n| First words here.^[Note one.] ${SENTENCE} | tide |`,
          'Tail text.',
        ].join('\n\n');
      // Early at b = 21 and 47 on both (g2/d8).
      for (const options of [SINGLE, FACING]) {
        for (const before of [21, 47]) {
          const source = table(before);
          const base = await plain(source, options);
          expect(base.early.length, `b=${before}: early`).toBeGreaterThan(0);
          checkWarningStays(
            base,
            await exported(source, options),
            [lineOf(source, 'Note one.')],
            `table b=${before}`,
          );
        }
      }
    },
  );
});

describe('RPG Publisher #104 keep passages and entries chapters', () => {
  const KEEP = '<!-- keep -->';
  const END = '<!-- /keep -->';

  const kept = (before: number): string =>
    [
      '# Rules',
      lines(before),
      KEEP,
      '### Cove',
      `First words here.^[Note one.] ${SENTENCE}${SENTENCE}`,
      END,
      'Tail text.',
    ].join('\n\n');

  it(
    'AC-11 #104: a heading and a footnoted paragraph inside a kept region that fits a page, single pages: the region moves as one piece, so the footnote is never printed before its mark, never a warning, one compile (sweep of 51 positions)',
    SWEEP,
    async () => {
      for (let before = 0; before <= 50; before++) {
        const out = await exported(kept(before), SINGLE);
        expect(early(placed(out.pages)), `b=${before}`).toEqual([]);
        expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
        expect(out.compiles, `b=${before}: compiles`).toBe(1);
      }
    },
  );

  it(
    'AC-11 #104: the same on facing pages (measured: the region is kept within a spread in a breakable block, and its paragraph is early at b = 22 and 48): one FOOTNOTE_BEFORE_MARK per footnote printed before its mark, none otherwise',
    SWEEP,
    async () => {
      for (const before of [22, 48]) {
        const base = await plain(kept(before), FACING);
        expect(
          base.early.length,
          `b=${before}: the plain layout is early (g2/d9)`,
        ).toBeGreaterThan(0);
      }
      for (let before = 0; before <= 50; before++) {
        const source = kept(before);
        const out = await exported(source, FACING);
        const rows = warned(out.report);
        expect(rows.length, `b=${before}: warnings`).toBe(
          early(placed(out.pages)).length,
        );
        for (const row of rows)
          expect(row.line, `b=${before}: the mark's line`).toBe(
            lineOf(source, 'Note one.'),
          );
      }
    },
  );

  it(
    'AC-11 #104: a kept region taller than a page is dropped by the keep pass, and its footnoted paragraph is then as any other: one FOOTNOTE_BEFORE_MARK per footnote printed before its mark, none otherwise (sweep, single pages)',
    SWEEP,
    async () => {
      let dropped = 0;
      for (let before = 0; before <= 60; before++) {
        const source = [
          '# Rules',
          lines(before),
          KEEP,
          '### Cove',
          `First words here.^[Note one.] ${SENTENCE}${SENTENCE}`,
          lines(60, 'Kept'),
          END,
          'Tail text.',
        ].join('\n\n');
        const out = await exported(source, SINGLE);
        // The keep pass compiled again without the region (g2/d6: 2 compiles
        // at every position; the repair may add one).
        expect(
          out.compiles,
          `b=${before}: the keep pass dropped it`,
        ).toBeGreaterThanOrEqual(2);
        dropped++;
        const rows = warned(out.report);
        expect(rows.length, `b=${before}: warnings`).toBe(
          early(placed(out.pages)).length,
        );
        for (const row of rows)
          expect(row.line, `b=${before}: the mark's line`).toBe(
            lineOf(source, 'Note one.'),
          );
      }
      expect(dropped).toBeGreaterThan(0);
    },
  );

  const ENTRIES_OPTIONS: BookOptions = {
    ...SINGLE,
    over: {
      headingNumbering: 'none',
      entries: ENTRIES,
      headingRules: {Menagerie: 'entries'},
    },
  };
  const withIcons = async <T>(run: () => Promise<T>): Promise<T> => {
    // exportBook reads assets from BOOK_IMAGES only (as lib.ts of the G0 probes).
    for (const [path, svg] of Object.entries(ICONS))
      BOOK_IMAGES[path] = new TextEncoder().encode(svg);
    try {
      return await run();
    } finally {
      for (const path of Object.keys(ICONS)) delete BOOK_IMAGES[path];
    }
  };

  it(
    'AC-11 #104: a paragraph of an entries chapter outside its entries, under a heading: the paragraph is repaired and the heading stays with it (b = 21 and 47, single pages)',
    SWEEP,
    () =>
      withIcons(async () => {
        const source = (before: number): string =>
          [
            '# Menagerie',
            '## Beasts',
            lines(before),
            '### Cove',
            `First words here.^[Note one.] ${SENTENCE}${SENTENCE}`,
            entry('### Fen Hare', ['might: 4', 'layout: auto'], ['Fen hares.']),
            '### Next',
            'Tail text.',
          ].join('\n\n');
        for (const before of [21, 47]) {
          await expectRepaired(
            source(before),
            ENTRIES_OPTIONS,
            {block: 'First words here', heading: 'Cove'},
            `entries chapter prose b=${before}`,
          );
        }
      }),
  );

  const LAYOUTS = ['auto', 'page-text', 'spread-text'];

  it.each(LAYOUTS)(
    'AC-11 #104: the footnote in the first paragraph of an entry (layout %s), sweep of 71 positions before the entry, single and facing pages: never printed before its mark, never a warning',
    SWEEP,
    (layout) =>
      withIcons(async () => {
        for (const facing of [false, true]) {
          for (let before = 0; before <= 70; before++) {
            const source = [
              '# Menagerie',
              '## Beasts',
              lines(before),
              entry(
                '### Fen Hare',
                ['might: 4', `layout: ${layout}`],
                [`First words here.^[Note one.] ${SENTENCE}${SENTENCE}`],
              ),
              '### Next',
              'Tail text.',
            ].join('\n\n');
            const out = await exported(source, {
              ...ENTRIES_OPTIONS,
              facingPages: facing,
            });
            expect(out.pages.length, `b=${before}: a PDF`).toBeGreaterThan(0);
            expect(early(placed(out.pages)), `b=${before}`).toEqual([]);
            expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
          }
        }
      }),
  );

  // The body of an entry is data of the entries layout (`blocks: ((kind:
  // "par", body: [...]))`), not a line of the document the repair could wrap:
  // the warning stays (measured g2/d5, 2026-12-20: early at b = 23 and 49 in
  // every layout, single and facing).
  it.each(LAYOUTS)(
    'AC-11 #104: a footnote in the body of an entry, after 23 and 49 lines of the entry’s own (layout %s), single and facing pages: the warning fires at the mark’s line, the layout and the Typst are as before',
    SWEEP,
    (layout) =>
      withIcons(async () => {
        for (const facing of [false, true]) {
          for (const before of [23, 49]) {
            const source = [
              '# Menagerie',
              '## Beasts',
              entry(
                '### Fen Hare',
                ['might: 4', `layout: ${layout}`],
                [
                  lines(before),
                  '',
                  `First words here.^[Note one.] ${SENTENCE}${SENTENCE}`,
                ],
              ),
              '### Next',
              'Tail text.',
            ].join('\n\n');
            const options = {...ENTRIES_OPTIONS, facingPages: facing};
            const base = await plain(source, options);
            expect(base.early.length, `b=${before}: early`).toBeGreaterThan(0);
            checkWarningStays(
              base,
              await exported(source, options),
              [lineOf(source, 'Note one.')],
              `entry body b=${before}`,
            );
          }
        }
      }),
  );
});

describe('RPG Publisher #104 SCAR-022 / SCAR-039: the repaired block is the one with the warned mark, and the line map still points at the mark', () => {
  it.each([
    ['single pages', SINGLE],
    ['facing pages', FACING],
  ] as const)(
    'AC-11 #104: a mark in a line inside a nested list, %s: the list item that holds it is kept with the heading and the footnote text is on the mark’s page',
    SWEEP,
    async (_, options) => {
      // Early at b = 21 and 47 (g2/d8).
      for (const before of [21, 47]) {
        const source = [
          '# Rules',
          lines(before),
          '### Cove',
          `- Outer item.\n  - Inner item first words.^[Note one.] ${SENTENCE}${SENTENCE}`,
          'Tail text.',
        ].join('\n\n');
        await expectRepaired(
          source,
          options,
          {block: 'Outer item', heading: 'Cove'},
          `nested list b=${before}`,
        );
        // The inner item is on the page of the outer one.
        const out = await exported(source, options);
        const page = (needle: string): number =>
          out.pages.findIndex((p) => p.text.includes(needle)) + 1;
        expect(page('Inner item'), 'inner item with its list item').toBe(
          page('Outer item'),
        );
      }
    },
  );

  it(
    'AC-11 #104: a repair that makes a later footnote print early: the callout’s warning is at the callout mark’s source line, the paragraph’s footnote is on its mark’s page (sweep of the callout, single pages)',
    SWEEP,
    async () => {
      let newlyEarly = 0;
      for (let lead = 5; lead <= 60; lead++) {
        const source = [
          blockSource('paragraph', 'first', 22),
          '# Quay',
          lines(lead),
          `> [!note] Box\n> Boxed lorem ipsum dolor sit amet.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n');
        const base = await plain(source, SINGLE);
        const out = await exported(source, SINGLE);
        const list = placed(out.pages);
        // The first footnote is the paragraph's: it is on its mark's page.
        expect(
          list[0]?.textPage,
          `lead ${lead}: the paragraph's footnote text`,
        ).toBe(list[0]?.markPage);
        const rows = warned(out.report);
        expect(rows.length, `lead ${lead}: warnings`).toBe(early(list).length);
        for (const note of early(list)) {
          const index = list.indexOf(note);
          const original = base.list[index];
          const mark = ['Note one.', 'Note carried', 'Note own.'][index]!;
          expect(
            index,
            'the repaired paragraph no longer warns',
          ).toBeGreaterThan(0);
          expect(rows).toContainEqual({
            n: note.n,
            markPage: note.markPage,
            textPage: note.textPage,
            line: lineOf(source, mark),
          });
          if (original && original.textPage >= original.markPage) newlyEarly++;
        }
      }
      expect(
        newlyEarly,
        'footnotes early only after the repair',
      ).toBeGreaterThan(0);
    },
  );
});

describe('RPG Publisher #104 SCAR-046: the exported Typst folder', () => {
  it.each(KINDS)(
    'AC-11 #104: the exported .typ of a %s under a heading, compiled again with its files: every footnote text on its mark’s page, as in the PDF',
    SWEEP,
    async (kind) => {
      const pins = kind === 'quote' ? [21, 47] : [22, 48];
      for (const before of pins) {
        const source = blockSource(kind, 'first', before);
        const base = await plain(source, SINGLE);
        expect(base.early.length, `b=${before}: early`).toBeGreaterThan(0);
        const out = await exported(source, SINGLE);
        const again = readPdfPages(await compileSource(out.typ, out.files));
        const list = placed(again);
        expect(early(list), `b=${before}: a fresh compile`).toEqual([]);
        expect(
          signature(again),
          `b=${before}: the fresh compile equals the PDF`,
        ).toEqual(signature(out.pages));
      }
    },
  );

  it('AC-11 #104: the exported .typ of a book where the warning does not fire is the emitted Typst, and its fresh compile is the plain layout', async () => {
    const source = blockSource('paragraph', 'first', 10);
    const base = await plain(source, SINGLE);
    expect(base.early, 'not early at b = 10').toEqual([]);
    const out = await exported(source, SINGLE);
    checkUntouched(base, out, 'b=10');
    const again = readPdfPages(await compileSource(out.typ, out.files));
    expect(signature(again)).toEqual(signature(base.pages));
  });
});
