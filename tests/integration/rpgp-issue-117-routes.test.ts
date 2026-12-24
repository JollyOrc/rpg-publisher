// RPG Publisher Book US-053 AC-23 (#117) — the last check's break for a late
// crosser through Publish Game (Compile, then Book's publish export): the
// release PDF of a book in which the column balancing (US-018) or the footnote
// repair (US-022 AC-11) pushes a kept region across a spread must show the
// region whole, and the exported `.typ` of the release must list the break
// that the check gave it. The exported folder is compiled again with the Typst
// CLI 0.14.2 and must give the same pages (SCAR-046). The Book preview is not
// tested: it runs no keep passes and no last check (AC-16, AC-23 item 8).
//
// Inputs: three of the seven books of the G0 sweep, written from parameters in
// parts/book/tests/support/late-crossers.ts (the Book part's integration test
// us-053-late-crossers-pdf.test.ts runs all seven through Book's export). The
// publish route reproduces them: measured 2026-12-23 (G2) with a preset equal
// to the harness's page, the same pages and the same split regions for all
// seven. A second group publishes three books of the second sweep: two books
// of all four sources of a kept region (AC-23 item 8) and one book with both
// later passes. The footnote book needs a preset without heading numbers, folios and
// running header (the books' own options: a number in a heading would read as
// a footnote mark).
//
// Red until #117 is implemented: today the release PDF has the regions split
// over a spread and no break in the `.typ`; the tests that expect the check's
// result fail with an AssertionError. The tests named "(control)" pass today.
// Invented text only (SCAR-035); each publish has its own temporary folder
// (SCAR-047) and a limit from the measured time (SCAR-030: about 3 s a publish).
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
import {
  LATE_BOOKS,
  SPEC_CASES,
  lateLines,
  specBook,
  splitSpec,
  splitUnits,
  type LateBook,
  type SpecCase,
} from '../../parts/book/tests/support/late-crossers';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

/** Measured 2026-12-23: a publish of these books takes about 3 s; the limit is many times that. */
const PUBLISH_LIMIT = 300_000;
const PRESET = 'A5 Lantern Print';

/** The preset of the harness's page (A5 print), as a vault note; `plain` for the footnote books. */
const presetText = (plain: boolean, callouts: readonly string[] = []): string =>
  [
    '---',
    'schemaVersion: 1',
    ...(plain ? ['headingNumbering: none'] : []),
    'page:',
    '  trimSize: A5',
    '  facingPages: true',
    '  bleed: 3',
    '  slug: 0',
    '  gutter: 5',
    `  folios: ${String(!plain)}`,
    `  runningHeader: ${String(!plain)}`,
    '  runningHeaderLevel: 2',
    '  margins: {top: 18, bottom: 22, inside: 15, outside: 15}',
    ...(plain ? [] : ['images:', '  minScale: 60']),
    ...callouts,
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

/** What a book needs of the vault: its text, the footnote books' plain preset, the callouts the preset keeps. */
interface Vault {
  source: string;
  plain: boolean;
  callouts?: readonly string[];
}

async function publishBook({source, plain, callouts}: Vault): Promise<Release> {
  const rig = await publishRig({
    prepareVault: (root) => {
      writeFileSync(join(root, 'Lantern Coast Book.md'), source);
      mkdirSync(join(root, 'assets'), {recursive: true});
      writeFileSync(join(root, 'assets', 'map.png'), png(600, 400));
      writeFileSync(join(root, 'assets', 'grid.png'), png(800, 800));
      writeFileSync(
        join(root, PRESETS_FOLDER, `${PRESET}.md`),
        presetText(plain, callouts),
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
  const dir = mkdtempSync(join(tmpdir(), 'rpgp-117-'));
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

/** One book of each later pass, and the one with two late crossers and a page more on each. */
const BOOKS = [
  LATE_BOOKS[1],
  LATE_BOOKS[2],
  LATE_BOOKS[4],
] as readonly LateBook[];

describe.each(BOOKS)(
  'US-053 AC-23 (#117) through Publish Game: $name',
  {timeout: PUBLISH_LIMIT},
  (book: LateBook) => {
    let release: Release;
    beforeAll(async () => {
      release = await publishBook({
        source: book.source,
        plain: book.pass === 'footnote repair',
      });
    }, PUBLISH_LIMIT);

    it('(control) the release is a book of several pages with the break list written, and the publish reports no keep warning', () => {
      expect(release.pages.length).toBeGreaterThan(3);
      expect(release.typ).toContain('o2t-keep-break-before');
      expect(release.report).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
    });

    it('AC-23 item 1, 8: the release `.typ` lists a break for each late crosser (as many as the book has), and for no other region', () => {
      expect(standingBreaks(release.typ)).toHaveLength(lateLines(book).length);
    });

    it('AC-23 item 8 (SCAR-015): in the release PDF every kept region stands on one spread — its heading and its last paragraph', () => {
      expect(splitUnits(release.pages, book.units)).toEqual([]);
    });

    it(`AC-23 example: the release has ${book.pagesCured} pages${book.pagesCured === book.pagesToday ? ' before and after' : ` instead of ${book.pagesToday}`}`, () => {
      expect(release.pages.length).toBe(book.pagesCured);
    });

    it.skipIf(!HAS_CLI)(
      'AC-23 items 7, 8 / SCAR-046: the exported folder compiled again gives the same pages and the same text, and every kept region stands on one spread there too',
      async () => {
        const again = await cliPages(release);
        expect(again.length).toBe(release.pages.length);
        expect(textOf(again)).toEqual(textOf(release.pages));
        expect(splitUnits(again, book.units)).toEqual([]);
      },
      PUBLISH_LIMIT,
    );
  },
);

/** The preset lines of `callouts.default.keep: true` with `note` left alone (what `setting: 'default'` means in the Book part's tests). */
const KEEP_CALLOUTS = [
  'callouts:',
  '  default: {keep: true}',
  '  note: {keep: false}',
];

/** The books of all four sources and the one with both later passes (AC-23 item 8). */
const SPECS = SPEC_CASES.filter(
  (c) =>
    c.source === 'mixed' ||
    c.name.startsWith('one book with both later passes'),
).filter((c) => c.name.includes('column') || c.name.includes('both'));

describe.each(SPECS)(
  'US-053 AC-23 (#117) through Publish Game: $name',
  {timeout: PUBLISH_LIMIT},
  (c: SpecCase) => {
    let release: Release;
    const {source} = specBook(c.spec);
    beforeAll(async () => {
      release = await publishBook({
        source,
        plain: c.spec.head.kind !== 'columns',
        callouts: c.spec.setting === 'default' ? KEEP_CALLOUTS : [],
      });
    }, PUBLISH_LIMIT);

    it('(control) the release is a book of several pages with the break list written, and the publish reports no keep warning', () => {
      expect(release.pages.length).toBeGreaterThan(3);
      expect(release.typ).toContain('o2t-keep-break-before');
      expect(release.report).not.toMatch(/\| KEEP_[A-Z_]+ \|/);
    });

    it('AC-23 items 1, 8: the release `.typ` lists a break for each late crosser and for no other region', () => {
      expect(standingBreaks(release.typ)).toHaveLength(
        c.passBreaks.length + c.late.length + c.pushed.length,
      );
    });

    it('AC-23 item 8 (SCAR-015): in the release PDF every kept region stands on one spread', () => {
      expect(splitSpec(release.pages, c.spec)).toEqual([]);
    });

    it.skipIf(!HAS_CLI)(
      'AC-23 items 7, 8 / SCAR-046: the exported folder compiled again gives the same pages and the same text, and every kept region stands on one spread there too',
      async () => {
        const again = await cliPages(release);
        expect(again.length).toBe(release.pages.length);
        expect(textOf(again)).toEqual(textOf(release.pages));
        expect(splitSpec(again, c.spec)).toEqual([]);
      },
      PUBLISH_LIMIT,
    );
  },
);
