// RPG Publisher Book US-053 AC-24 (#119) — the last check for late crossers on
// single pages through Publish Game (Compile, then Book's publish export): the
// release PDF of a single-page book in which the column balancing (US-018) or
// the footnote repair (US-022 AC-11) pushes a pair (US-017, `keepWithPrevious`)
// across a page must show the pair whole, a pair that its break does not settle
// and a column region must be reported, with the neutral text of owner D2, in the
// release's export report, and the exported `.typ` of the release must list the
// breaks that the check gave. The exported folder is compiled again with the
// Typst CLI 0.14.2 and must give the same pages (SCAR-046). The Book preview is
// not tested: it runs no keep passes and no last check (AC-16, AC-24 item 7).
//
// Inputs: five of the books of tests/support/single-late.ts (the Book part's
// integration test us-053-single-late-crossers-pdf.test.ts runs all of them
// through Book's export): a pair after the footnote repair, a pair pushed on
// after the column balancing, a pair in a column stretch that its break does
// not settle, a column region over the page foot, and one book with both later
// passes. The publish route reproduces them (measured 2026-12-24, G2: the
// preset below equals the harness's page; the same pages and the same split
// pairs as the Book part's export for every book here, see the first test of
// each group). The footnote books need a preset without heading numbers, folios
// and running header (the books' own options: a number in a heading would read
// as a footnote mark).
//
// Red until #119 is implemented: today the release PDF has the pairs split over
// a page and no break in the `.typ`, and the report has no KEEP_NOT_SETTLED; the
// tests that expect the check's result fail with an AssertionError. The tests
// named "(control)" pass today. Invented text only (SCAR-035); each publish has
// its own temporary folder (SCAR-047) and a limit from the measured time
// (SCAR-030: about 3 s a publish).
import {execFileSync, spawnSync} from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, sep} from 'node:path';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {png} from '../../parts/book/tests/support/images';
import {
  standingBreaks,
  textOf,
} from '../../parts/book/tests/support/keep-books';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {
  SINGLE_BOOKS,
  regionOnPage,
  regionWords,
  resultOf,
  singleSource,
  splitPairs,
  type SingleBook,
} from '../../parts/book/tests/support/single-late';
import {textOverTextPages} from '../../parts/book/tests/support/text-over-text';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

/** Measured 2026-12-24: a publish of these books takes about 3 s; the limit is many times that. */
const PUBLISH_LIMIT = 300_000;
const PRESET = 'A5 Lantern Print';
/**
 * The neutral text of owner D2 with any line number: the release's notes are
 * Vault Compiler's output, so the lines of its report are not the lines of the
 * Book part's harness (measured 2026-12-24: the same books give other lines in
 * the release's `.typ`, with the same pages and the same split pairs).
 */
const NEUTRAL =
  /The keep-together region from line \d+ was moved by the column balancing or the footnote repair and could not be kept together; it may be split/g;

/** The preset of the harness's page (A5 print) on single pages, as a vault note; `plain` for the footnote books. */
const presetText = (plain: boolean, colregion: boolean): string =>
  [
    '---',
    'schemaVersion: 1',
    ...(plain ? ['headingNumbering: none'] : []),
    'page:',
    '  trimSize: A5',
    '  facingPages: false',
    '  bleed: 3',
    '  slug: 0',
    '  gutter: 5',
    `  folios: ${String(!plain)}`,
    `  runningHeader: ${String(!plain)}`,
    '  runningHeaderLevel: 2',
    '  margins: {top: 18, bottom: 22, inside: 15, outside: 15}',
    'images:',
    '  minScale: 60',
    'callouts:',
    colregion
      ? '  example: {keep: true}'
      : '  example: {keepWithPrevious: true}',
    'entries:',
    '  statblock:',
    '    stats: [{key: might, label: Might}, {key: wits, label: Wits}]',
    '---',
    '',
  ].join('\n');

interface Release {
  pages: PdfPage[];
  typ: string;
  files: Record<string, Uint8Array>;
  report: string;
}

async function publishBook(book: SingleBook): Promise<Release> {
  const rig = await publishRig({
    prepareVault: (root) => {
      writeFileSync(
        join(root, 'Lantern Coast Book.md'),
        singleSource(book.file),
      );
      mkdirSync(join(root, 'assets'), {recursive: true});
      writeFileSync(join(root, 'assets', 'map.png'), png(600, 400));
      writeFileSync(join(root, 'assets', 'grid.png'), png(800, 800));
      writeFileSync(
        join(root, PRESETS_FOLDER, `${PRESET}.md`),
        presetText(book.footnote, book.colregion),
      );
    },
  });
  try {
    expect(await rig.publish()).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    const folder = join(rig.release, '_build', 'book', PRESET);
    return {
      pages: await readPdfPages(
        new Uint8Array(
          readFileSync(
            join(rig.release, `Lantern Coast 1.2.0 - ${PRESET}.pdf`),
          ),
        ),
      ),
      typ: readFileSync(join(folder, 'Lantern Coast Book.typ'), 'utf8'),
      report: readFileSync(join(folder, 'export-warnings.md'), 'utf8'),
      files: Object.fromEntries(
        readdirSync(folder, {recursive: true})
          .map(String)
          .filter((p) => /\.(png|svg)$/.test(p))
          .map((p) => [
            p.split(sep).join('/'),
            new Uint8Array(readFileSync(join(folder, p))),
          ]),
      ),
    };
  } finally {
    rig.dispose();
  }
}

/** The Typst CLI of the machine; GitHub's runners have none, and the tests that need it are skipped there. */
const HAS_CLI =
  spawnSync('typst', ['--version'], {encoding: 'utf8'})
    .stdout?.trim()
    .startsWith('typst 0.14.') === true;

/** The exported folder compiled again by the Typst CLI (SCAR-046). */
async function cliPages(release: Release): Promise<PdfPage[]> {
  const dir = mkdtempSync(join(tmpdir(), 'rpgp-119-'));
  try {
    writeFileSync(join(dir, 'book.typ'), release.typ);
    for (const [path, data] of Object.entries(release.files)) {
      mkdirSync(dirname(join(dir, path)), {recursive: true});
      writeFileSync(join(dir, path), data);
    }
    execFileSync(
      'typst',
      [
        'compile',
        '--font-path',
        join(process.cwd(), 'parts/book/assets/fonts'),
        '--ignore-system-fonts',
        join(dir, 'book.typ'),
        join(dir, 'book.pdf'),
      ],
      {stdio: 'pipe'},
    );
    return await readPdfPages(
      new Uint8Array(readFileSync(join(dir, 'book.pdf'))),
    );
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
}

/** The `KEEP_NOT_SETTLED` rows of a report: the source lines (ascending). */
const notSettled = (report: string): number[] =>
  [
    ...report.matchAll(
      /^\| KEEP_NOT_SETTLED \| .* \| \[?(\d+)\]?(?:\([^)]*\))? \|$/gm,
    ),
  ]
    .map((m) => Number(m[1]))
    .sort((a, b) => a - b);

const byFile = (file: string): SingleBook =>
  SINGLE_BOOKS.find((b) => b.file === file) as SingleBook;

/** A pair after the footnote repair, a pair pushed on after the balancing, a pair that its break does not settle, both later passes. */
const PAIR_BOOKS = [
  byFile('footnote-pair.md'),
  byFile('flow-pushed.md'),
  byFile('column-pair-unsettled.md'),
  byFile('both-passes-pushed.md'),
];

describe.each(PAIR_BOOKS)(
  'US-053 AC-24 (#119) through Publish Game: $name',
  {timeout: PUBLISH_LIMIT},
  (book: SingleBook) => {
    const source = singleSource(book.file);
    // AC-25: where the cure leaves a column stretch over the text after it, the
    // layout from before the check stands; `r` is what the release shows
    const r = resultOf(book);
    /** The PDF reads the same pairs split as today: the test cannot be red (a control). */
    const same =
      book.fallback === undefined &&
      JSON.stringify(book.splitToday) === JSON.stringify(r.splitAfter);
    let release: Release;
    beforeAll(async () => {
      release = await publishBook(book);
    }, PUBLISH_LIMIT);

    it('(control) the release is a book of several pages with the break list written, and the publish reports no failed re-compile', () => {
      expect(release.pages.length).toBeGreaterThan(3);
      expect(release.typ).toContain('o2t-keep-break-before');
      expect(release.report).not.toContain('KEEP_RECOMPILE_FAILED');
    });

    it('AC-24 item 7: the release `.typ` lists the breaks of the passes, a break for each late pair and for each pair the first break pushed across (as many as the Book part’s export writes for this book: the lines differ, the count does not)', () => {
      expect(standingBreaks(release.typ)).toHaveLength(r.breaks.length);
    });

    it(`${same ? '(control) ' : ''}AC-24 item 7 (SCAR-015): in the release PDF the pairs stand together — intro words and tail words on one page in one column — except the ones that warn`, () => {
      expect(splitPairs(release.pages, source)).toEqual([...r.splitAfter]);
    });

    it(`${r.pagesAfter === book.pagesToday && book.fallback === undefined ? '(control) ' : ''}AC-24 example: the release has ${r.pagesAfter} pages${r.pagesAfter === book.pagesToday ? ' before and after' : ` instead of ${book.pagesToday}`}`, () => {
      expect(release.pages.length).toBe(r.pagesAfter);
    });

    it('AC-25 (#119): the release PDF has no text over text', () => {
      expect(textOverTextPages(release.pages)).toEqual([]);
    });

    it(
      r.warn.length === 0
        ? '(control) AC-24 item 4: a late pair that is placed warns nothing in the release report'
        : 'AC-24 item 4: the pair that still crosses is in the release’s export report as KEEP_NOT_SETTLED at its opener line, with the neutral text',
      () => {
        if (r.warn.length === 0) {
          expect(release.report).not.toContain('KEEP_NOT_SETTLED');
          return;
        }
        expect(notSettled(release.report)).toHaveLength(r.warn.length);
        expect(release.report.match(NEUTRAL)).toHaveLength(r.warn.length);
        expect(release.report).not.toContain('kept on one spread');
      },
    );

    it.skipIf(!HAS_CLI)(
      `${same ? '(control) ' : ''}AC-24 items 5, 7 / SCAR-046: the exported folder compiled again gives the same pages and the same text, and the pairs stand as in the PDF there too`,
      async () => {
        const again = await cliPages(release);
        expect(again.length).toBe(release.pages.length);
        expect(textOf(again)).toEqual(textOf(release.pages));
        expect(splitPairs(again, source)).toEqual([...r.splitAfter]);
      },
      PUBLISH_LIMIT,
    );
  },
);

describe(
  'US-053 AC-24 (#119) through Publish Game: a column region over the page foot',
  {timeout: PUBLISH_LIMIT},
  () => {
    const book = byFile('column-region.md');
    let release: Release;
    beforeAll(async () => {
      release = await publishBook(book);
    }, PUBLISH_LIMIT);

    it('(control, AC-24 item 3) no break for a column region: the release `.typ` has an empty break list', () => {
      expect(release.pages.length).toBeGreaterThan(3);
      expect(standingBreaks(release.typ)).toEqual([]);
    });

    it('(control, SCAR-015, SCAR-024) premise: in the release PDF the region stands whole in one column of one page and its last line lies more than 15 pt below the text area’s foot (the route reproduces the Book part’s book)', () => {
      const at = regionOnPage(
        release.pages,
        regionWords(singleSource(book.file), book.late[0] as number),
      );
      expect(at).not.toBeNull();
      expect((at as NonNullable<typeof at>).xs).toHaveLength(1);
      expect((at as NonNullable<typeof at>).below).toBeGreaterThan(15);
    });

    it('AC-24 item 4: the export report of the release has KEEP_NOT_SETTLED at the opener line of the region, with the neutral text; the export is not silent', () => {
      expect(notSettled(release.report)).toHaveLength(book.warn.length);
      expect(release.report.match(NEUTRAL)).toHaveLength(book.warn.length);
      expect(release.report).not.toContain('kept on one spread');
    });
  },
);
