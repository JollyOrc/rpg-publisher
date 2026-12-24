// RPG Publisher US-053 AC-20..22 (#116) — the last check through Publish Game
// (Compile, then Book's publish export): the release PDF of a book with
// callouts that keep with their text and `images.minScale: 60` must hold no
// empty body page and the exported `.typ` of the release no standing
// `o2t-keep-break-before` break that the fit test calls unneeded (the stale
// pin of the Book PDF test `us-053-keep-last-check-pdf.test.ts`, measured here
// through the Publish route on 2026-12-23, G4: 16 pages, page 15 empty, four
// standing breaks). The exported folder is compiled again with the Typst CLI
// 0.14.2 and must give the same pages (SCAR-046). The Book preview is not
// tested: it makes one compile without keep passes (see the G2 report). Red
// until #116 is implemented (G2, 2026-12-23). Invented text only (SCAR-035);
// the one publish has its own temporary folder (SCAR-047) and a limit from
// the measured time (SCAR-030).
import {execFileSync, spawnSync} from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  mkdirSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, sep} from 'node:path';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {png} from '../../parts/book/tests/support/images';
import {
  STALE_PIN_UNITS,
  emptyBodyPages,
  textOf,
  unitsBook,
} from '../../parts/book/tests/support/keep-books';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

/** Measured 2026-12-23: the publish took well under a minute; the limit is several times that. */
const PUBLISH_LIMIT = 300_000;
const PRESET = 'A5 Lantern Print';

const presetText = [
  '---',
  'schemaVersion: 1',
  'page:',
  '  trimSize: A5',
  '  facingPages: true',
  '  bleed: 3',
  '  slug: 0',
  '  gutter: 5',
  '  folios: true',
  '  runningHeader: true',
  '  margins: {top: 18, bottom: 22, inside: 15, outside: 15}',
  'callouts:',
  '  default: {keep: true}',
  'images:',
  '  minScale: 60',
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
}

let release: Release;

beforeAll(async () => {
  const rig = await publishRig({
    prepareVault: (root) => {
      writeFileSync(
        join(root, 'Lantern Coast Book.md'),
        unitsBook(STALE_PIN_UNITS),
      );
      mkdirSync(join(root, 'assets'), {recursive: true});
      writeFileSync(join(root, 'assets', 'grid.png'), png(800, 800));
      writeFileSync(join(root, PRESETS_FOLDER, `${PRESET}.md`), presetText);
    },
  });
  try {
    expect(await rig.publish()).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    const folder = join(rig.release, '_build', 'book', PRESET);
    release = {
      pages: await readPdfPages(
        new Uint8Array(
          readFileSync(
            join(rig.release, `Lantern Coast 1.2.0 - ${PRESET}.pdf`),
          ),
        ),
      ),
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
    };
  } finally {
    rig.dispose();
  }
}, PUBLISH_LIMIT);

/** The lines of the break list in the written `.typ`. */
const breaksOf = (typ: string): number[] => {
  const m = /#let o2t-keep-break-before = \(([^)]*)\)/.exec(typ);
  return (m?.[1] ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s !== '')
    .map(Number);
};

/** The Typst CLI of the machine; GitHub's runners have none, and the tests that need it are skipped there. */
const HAS_CLI =
  spawnSync('typst', ['--version'], {encoding: 'utf8'})
    .stdout?.trim()
    .startsWith('typst 0.14.') === true;

/** The exported folder compiled again by the Typst CLI (SCAR-046). */
async function cliPages(): Promise<PdfPage[]> {
  const dir = mkdtempSync(join(tmpdir(), 'rpgp-116-'));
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

describe('US-053 AC-20..22 (#116) through Publish Game', () => {
  it('control: the release is a book of several pages with the break list written', () => {
    expect(release.pages.length).toBeGreaterThan(8);
    expect(release.typ).toContain('o2t-keep-break-before');
  });

  it('AC-22: the release PDF holds no empty body page', () => {
    expect(emptyBodyPages(release.pages)).toEqual([]);
  });

  it('AC-20 (proxy): the measured release stands with four breaks, one of them unneeded; the check takes it out, so fewer than four stand', () => {
    // the four breaks of the measured release (lines 8, 64, 172, 204; G4
    // 2026-12-23: 16 pages, page 15 empty, passes only) stand with an empty
    // page behind the last; once #116 is done the check has taken that
    // unneeded one out (14 pages), so the list is shorter than the measured one
    expect(breaksOf(release.typ)).not.toContain(204);
    expect(breaksOf(release.typ).length).toBeLessThan(4);
  });

  it.skipIf(!HAS_CLI)(
    'AC-21 / SCAR-046: the exported folder compiled again gives the same pages and the same text',
    async () => {
      const again = await cliPages();
      expect(again.length).toBe(release.pages.length);
      expect(textOf(again)).toEqual(textOf(release.pages));
      expect(emptyBodyPages(again)).toEqual([]);
    },
    PUBLISH_LIMIT,
  );
});
