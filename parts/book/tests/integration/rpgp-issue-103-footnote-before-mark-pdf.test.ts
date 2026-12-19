// RPG Publisher US-022 AC-11 "Footnote text before its mark" (#103), with the
// real compiler (Typst 0.14.2, SCAR-040). Typst can print a footnote's text
// on a page before its mark (measured 2026-12-19): in a callout at the foot
// of a page (the box's bottom padding) and in two columns (Typst's own
// `columns()`, typst#5314). The layout is left as it is (owner, option 2);
// the export reports `FOOTNOTE_BEFORE_MARK` once per such footnote, at the
// mark's line, naming its number and both PDF pages.
// The PDF is read per page (SCAR-015, SCAR-028): marks in the body, numbered
// footnote texts at the foot (texts start with "Note"). Source of truth:
// docs/user-stories/US-022-book-matter-from-notes.md (repo root), AC-11.
// SCAR-021: every case sweeps the lines before the box or the mark across a
// page break; a sweep that must show the case asserts that it occurred.
// SCAR-030: one export is well under a second; 600 s per sweep.
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileSource,
  disposeBookCompiler,
  type BookOptions,
} from '../support/book';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {readNotes} from '../support/footnote-pages';
import {exportBook} from '../support/rpgp-us-018';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';

afterAll(disposeBookCompiler);
const SWEEP = {timeout: 600_000};

/** Headings without numbers (a heading number would read as a mark), no folios. */
const PLAIN: BookOptions = {
  over: {headingNumbering: 'none'},
  furniture: null,
};
const FACING: BookOptions = {...PLAIN, facingPages: true};
const SINGLE: BookOptions = {...PLAIN, facingPages: false};
const SIDES = [
  ['facing pages', FACING],
  ['single pages', SINGLE],
] as const;

/** A footnote text of about six lines on A5. */
const LONG =
  'lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(
    5,
  );

/** `n` one-line paragraphs: the sweep's step is one line. */
const lines = (n: number, word = 'Line'): string =>
  Array.from({length: n}, (_, i) => `${word} ${i}.`).join('\n\n');

/** Mark and text of every footnote, in document order, by PDF page (1-based). */
interface Placed {
  n: number;
  markPage: number;
  textPage: number;
}

/** Marks paired with their texts in document order (the #102 reader). */
function placed(pages: readonly PdfPage[], label: string): Placed[] {
  const notes = readNotes(pages);
  const marks = notes.flatMap((p, page) => p.marks.map((n) => ({page, n})));
  const texts = notes.flatMap((p, page) =>
    p.entries.map((e) => ({page, n: e.n})),
  );
  expect(texts.length, `${label}: footnote texts`).toBe(marks.length);
  return marks.map((mark, i) => ({
    n: mark.n,
    markPage: mark.page + 1,
    textPage: (texts[i]?.page ?? -1) + 1,
  }));
}

const early = (list: readonly Placed[]): Placed[] =>
  list.filter((p) => p.textPage < p.markPage);

/** A callout whose last line ends in a long footnote, then an own footnote. */
const calloutCase =
  (title: boolean) =>
  (before: number): string =>
    [
      '# Rules',
      lines(before),
      `> [!note]${title ? ' Box' : ''}\n> Boxed lorem ipsum dolor sit amet.^[Note carried ${LONG}]`,
      'After.^[Note own.]',
      lines(30, 'Tail'),
    ].join('\n\n');

const KEEP = {note: {keep: true}};
const KEEP_PREVIOUS = {note: {keepWithPrevious: true}};
const ICON = {note: {marginIcon: '◆'}};

const CALLOUTS: Array<
  [string, (b: number) => string, Record<string, unknown>]
> = [
  ['with title', calloutCase(true), {}],
  ['without title', calloutCase(false), {}],
  ['kept (keep: true)', calloutCase(true), KEEP],
  ['kept with the previous paragraph', calloutCase(true), KEEP_PREVIOUS],
  ['with a margin icon', calloutCase(true), ICON],
];

/** Two-column section with a list item marked, as in #102's sweep. */
const columnsCase = (before: number, item = true): string =>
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

/** The 1-based line of `source` that contains `needle`. */
const lineOf = (source: string, needle: string): number =>
  source.split('\n').findIndex((l) => l.includes(needle)) + 1;

const WARNING =
  /\| FOOTNOTE_BEFORE_MARK \| Footnote (\d+) prints on PDF page (\d+), before its mark on PDF page (\d+)[^|]*\| (\d+) \|/g;

/** The FOOTNOTE_BEFORE_MARK rows of a report. */
const warned = (report: string) =>
  [...report.matchAll(WARNING)].map((m) => ({
    n: Number(m[1]),
    textPage: Number(m[2]),
    markPage: Number(m[3]),
    line: Number(m[4]),
  }));

/**
 * Exports `src` and checks: one FOOTNOTE_BEFORE_MARK row per footnote read
 * before its mark in the PDF, in document order, with its printed number,
 * both PDF pages and the line of its mark; none when nothing is early.
 * Footnotes in document order: 0 = "Note carried", 1 = "Note own".
 * Returns the number of early footnotes.
 */
async function checkWarned(
  src: string,
  options: BookOptions,
  label: string,
): Promise<number> {
  const out = await exportBook(src, options);
  const all = placed(out.pages, label);
  const found = early(all);
  const rows = warned(out.report);
  expect(rows.length, `${label}: warnings`).toBe(found.length);
  if (found.length === 0) {
    expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
    return 0;
  }
  const marksLine = [lineOf(src, 'Note carried'), lineOf(src, 'Note own')];
  found.forEach((f, i) => {
    const row = rows[i];
    expect(row, `${label}: row ${i}`).toBeDefined();
    expect(row?.n).toBe(f.n);
    expect(row?.textPage).toBe(f.textPage);
    expect(row?.markPage).toBe(f.markPage);
    expect(row?.line, `${label}: the mark's line`).toBe(
      marksLine[all.indexOf(f)],
    );
  });
  return found.length;
}

describe('RPG Publisher #103 callouts: the export warns FOOTNOTE_BEFORE_MARK', () => {
  for (const [label, make, callouts] of CALLOUTS) {
    for (const [side, options] of SIDES) {
      it(
        `AC-11 #103: callout ${label}, ${side}: one warning per footnote printed before its mark, none otherwise`,
        SWEEP,
        async () => {
          for (let before = 5; before <= 45; before++) {
            await checkWarned(
              make(before),
              {...options, extra: {callouts}},
              `before ${before}`,
            );
          }
        },
      );
    }
  }

  // SCAR-021: the plain callout (the measured case) shows it in its sweep.
  it.each(SIDES)(
    'AC-11 #103: a callout with title, %s: the sweep prints a footnote before its mark and warns',
    async (_, options) => {
      let seen = 0;
      for (let before = 5; before <= 45; before++) {
        seen += await checkWarned(
          calloutCase(true)(before),
          options,
          `before ${before}`,
        );
      }
      expect(
        seen,
        'the sweep printed a footnote before its mark',
      ).toBeGreaterThan(0);
    },
    SWEEP.timeout,
  );
});

describe('RPG Publisher #103 two columns: the export warns FOOTNOTE_BEFORE_MARK', () => {
  for (const [side, options] of SIDES) {
    for (const item of [true, false]) {
      const what = item ? 'a list item' : 'a paragraph';
      it(
        `AC-11 #103: ${what} in two columns, ${side}: one warning per footnote printed before its mark, none otherwise`,
        SWEEP,
        async () => {
          let seen = 0;
          for (let before = 10; before <= 45; before++) {
            seen += await checkWarned(
              columnsCase(before, item),
              options,
              `before ${before}`,
            );
          }
          expect(
            seen,
            'the sweep printed a footnote before its mark',
          ).toBeGreaterThan(0);
        },
      );
    }
  }

  it(
    'AC-11 #103: strict mode reports it and still exports',
    SWEEP,
    async () => {
      for (let before = 10; before <= 45; before++) {
        const src = columnsCase(before);
        const out = await exportBook(src, FACING, {
          settings: {...DEFAULT_WARNING_SETTINGS, strictMode: true},
        });
        if (early(placed(out.pages, `before ${before}`)).length === 0) continue;
        expect(out.pages.length).toBeGreaterThan(0);
        expect(out.report).toContain('FOOTNOTE_BEFORE_MARK');
        return;
      }
      expect.unreachable('the sweep printed a footnote before its mark');
    },
  );

  it(
    'AC-11 #103: the exported Typst compiled again prints the same pages',
    SWEEP,
    async () => {
      for (let before = 10; before <= 45; before++) {
        const out = await exportBook(columnsCase(before), FACING);
        const list = placed(out.pages, `before ${before}`);
        if (early(list).length === 0) continue;
        const again = readPdfPages(await compileSource(out.typ, out.files));
        expect(placed(again, 'again')).toEqual(list);
        return;
      }
      expect.unreachable('the sweep printed a footnote before its mark');
    },
  );
});

describe('RPG Publisher #103 controls: no footnote before its mark, no warning', () => {
  const CONTROLS: Array<[string, (b: number) => string]> = [
    [
      'a paragraph',
      (b) =>
        [
          '# Rules',
          lines(b),
          `Para lorem ipsum.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n'),
    ],
    [
      'a list item',
      (b) =>
        [
          '# Rules',
          lines(b),
          `- Item lorem ipsum.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n'),
    ],
    [
      'a quote',
      (b) =>
        [
          '# Rules',
          lines(b),
          `> Quoted lorem ipsum.^[Note carried ${LONG}]`,
          'After.^[Note own.]',
          lines(30, 'Tail'),
        ].join('\n\n'),
    ],
  ];
  for (const [label, make] of CONTROLS) {
    it(
      `AC-11 #103: ${label}, facing pages: no text before its mark and no FOOTNOTE_BEFORE_MARK`,
      SWEEP,
      async () => {
        for (let before = 10; before <= 40; before++) {
          const out = await exportBook(make(before), FACING);
          expect(
            early(placed(out.pages, `before ${before}`)),
            `before ${before}`,
          ).toEqual([]);
          expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
        }
      },
    );
  }
});
