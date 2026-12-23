// RPG Publisher #118 (US-009 AC-15 of Book) — equal margins on single pages
// through Publish Game (Compile, then Book's publish export): the vault's A4
// preset `A4 Lantern Screen` is given the page setup of the built-in `A4
// digital` (single pages, 20/20/20/20) in one publish and, in a second one,
// the reference's (bottom margin 20.01 mm; Typst keeps the named sides there
// and never failed). A preset whose export fails writes no PDF and the
// publish reports `complete: false` (measured 2026-12-23), and both runs use
// the same preset name, so the reference needs its own publish. One book with
// a `%% columns %%` section, a fit picture with `images.minScale: 60` (shrunk
// to 89 %: 14 paragraphs before it) and a `page` picture, each `##` section on
// its own page (`page.breakBefore.h2: page`). The release of the equal preset
// must be written and give the pages of the reference's; its exported `.typ`
// folder recompiled with the Typst CLI 0.14.2 gives the same pages (SCAR-046).
// Book's export and the preview have their tests in
// parts/book/tests/integration/us-009-equal-margins-*-pdf.test.ts.
//
// Red until #118 is implemented: today the publish does not complete (the
// equal preset's export stops with `relative length does not contain field
// "top"`) and its PDF is missing; the tests that need it fail with an
// AssertionError. The tests named "(control)" pass today and must stay green.
// Invented text only (SCAR-035); the one publish has its own temporary folder
// (SCAR-047) and a limit from the measured time (SCAR-030).
import {execFileSync, spawnSync} from 'node:child_process';
import {
  existsSync,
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
import {
  allThreeBook,
  allThreeLabels,
  differences,
  edgesOf,
  factsOfPages,
} from '../../parts/book/tests/support/equal-margins-facts';
import {png} from '../../parts/book/tests/support/images';
import {textOf} from '../../parts/book/tests/support/keep-books';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

/** Measured 2026-12-23 (G2, 4 presets): the publish took a few seconds; the limit is many times that. */
const PUBLISH_LIMIT = 300_000;
/** The game note of the Lantern Coast vault builds this preset (A4); the test gives it its page setup. */
const PRESET = 'A4 Lantern Screen';
const FIT = 14;
const LABELS = allThreeLabels(FIT);
const HAS_CLI =
  spawnSync('/usr/local/bin/typst', ['--version'], {encoding: 'utf8'})
    .stdout?.trim()
    .startsWith('typst 0.14.') === true;

const presetText = (bottom: number): string =>
  [
    '---',
    'schemaVersion: 1',
    'page:',
    '  trimSize: A4',
    '  facingPages: false',
    '  bleed: 0',
    '  slug: 0',
    '  gutter: 0',
    '  folios: true',
    '  runningHeader: false',
    `  margins: {top: 20, bottom: ${bottom}, inside: 20, outside: 20}`,
    '  breakBefore: {h2: page}',
    'images:',
    '  minScale: 60',
    '---',
    '',
  ].join('\n');

interface Release {
  pages: PdfPage[];
  typ: string;
  files: Record<string, Uint8Array>;
}

/** What one publish gave: its outcome and the release of its preset when a PDF was written. */
interface Published {
  outcome: unknown;
  release: Release | undefined;
}

/**
 * Publishes the book with the A4 preset at `bottom` mm bottom margin (the
 * other margins 20 mm), in a vault of its own (SCAR-047). A preset whose export fails writes no PDF
 * (measured 2026-12-23), so the reference needs its own run.
 */
async function publishWith(bottom: number): Promise<Published> {
  const rig = await publishRig({
    prepareVault: (root) => {
      writeFileSync(join(root, 'Lantern Coast Book.md'), allThreeBook(FIT));
      mkdirSync(join(root, 'assets'), {recursive: true});
      writeFileSync(join(root, 'assets', 'grid.png'), png(800, 800));
      writeFileSync(
        join(root, PRESETS_FOLDER, `${PRESET}.md`),
        presetText(bottom),
      );
    },
  });
  try {
    const outcome = await rig.publish();
    const pdf = join(rig.release, `Lantern Coast 1.2.0 - ${PRESET}.pdf`);
    const folder = join(rig.release, '_build', 'book', PRESET);
    if (!existsSync(pdf)) return {outcome, release: undefined};
    return {
      outcome,
      release: {
        pages: readPdfPages(new Uint8Array(readFileSync(pdf))),
        typ: readFileSync(join(folder, 'Lantern Coast Book.typ'), 'utf8'),
        files: Object.fromEntries(
          readdirSync(folder, {recursive: true})
            .map(String)
            .filter((p) => /\.(png|svg)$/.test(p))
            .map((p) => [
              p.split(sep).join('/'),
              new Uint8Array(readFileSync(join(folder, p))),
            ]),
        ),
      },
    };
  } finally {
    rig.dispose();
  }
}

let equal: Published;
let reference: Published;

beforeAll(async () => {
  reference = await publishWith(20.01);
  equal = await publishWith(20);
}, PUBLISH_LIMIT);

/** The exported folder of a release compiled again by the Typst CLI (SCAR-046). */
function cliPages(release: Release): PdfPage[] {
  const dir = mkdtempSync(join(tmpdir(), 'rpgp-118-'));
  try {
    writeFileSync(join(dir, 'book.typ'), release.typ);
    for (const [path, data] of Object.entries(release.files)) {
      mkdirSync(dirname(join(dir, path)), {recursive: true});
      writeFileSync(join(dir, path), data);
    }
    execFileSync(
      '/usr/local/bin/typst',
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
    return readPdfPages(new Uint8Array(readFileSync(join(dir, 'book.pdf'))));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
}

describe('RPG Publisher #118 equal margins through Publish Game', () => {
  it('control (SCAR-028): the reference preset publishes; its release has the shrunk fit picture and two column edges at 20 and 107.5 mm', () => {
    expect(reference.outcome).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    const release = reference.release!;
    const facts = factsOfPages(release.pages, LABELS);
    expect(Object.values(facts.where).every((page) => page > 0)).toBe(true);
    expect(facts.pictures).toEqual([
      {page: 3, widthMm: 95.1, heightMm: 95.1},
      {page: 6, widthMm: 170, heightMm: 170},
    ]);
    expect(
      release.pages.some((p) => edgesOf(p, 'Gear').join() === '20,107.5'),
    ).toBe(true);
  });

  it('AC-15: the publish with the equal-margin preset completes', () => {
    expect(equal.outcome).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
  });

  it('AC-15: the release of the equal-margin preset is written', () => {
    expect(
      equal.release,
      'the PDF of the A4 equal-margin preset',
    ).toBeDefined();
  });

  it('AC-15: the equal-margin release has the pages of the reference’s: every heading and paragraph on its page, the picture sizes, the columns at 20 and 107.5 mm (±0.5 mm)', () => {
    expect(
      equal.release,
      'the PDF of the A4 equal-margin preset',
    ).toBeDefined();
    expect(
      differences(
        factsOfPages(equal.release!.pages, LABELS),
        factsOfPages(reference.release!.pages, LABELS),
      ),
    ).toEqual([]);
    const columns = equal
      .release!.pages.map((p) => edgesOf(p, 'Gear'))
      .find((edges) => edges.length === 2);
    expect(columns, 'a page with two column edges').toBeDefined();
    expect(Math.abs(columns![0]! - 20)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(columns![1]! - 107.5)).toBeLessThanOrEqual(0.5);
  });

  it.skipIf(!HAS_CLI)(
    'AC-15 / SCAR-046: the exported folder of the equal-margin release compiled again gives the same pages and text',
    () => {
      expect(
        equal.release,
        'the exported folder of the A4 equal-margin preset',
      ).toBeDefined();
      const again = cliPages(equal.release!);
      expect(
        differences(
          factsOfPages(again, LABELS),
          factsOfPages(equal.release!.pages, LABELS),
        ),
      ).toEqual([]);
      expect(textOf(again)).toEqual(textOf(equal.release!.pages));
    },
    PUBLISH_LIMIT,
  );

  it.skipIf(!HAS_CLI)(
    'AC-15 / SCAR-046 (control): the reference’s exported folder compiled again gives its own pages and text',
    () => {
      const release = reference.release!;
      const again = cliPages(release);
      expect(again).toHaveLength(release.pages.length);
      expect(textOf(again)).toEqual(textOf(release.pages));
    },
    PUBLISH_LIMIT,
  );
});
