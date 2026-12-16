// US-006, US-005 AC-4 (#6): the whole run with the parts' real logic and
// the real compiler on the invented game Lantern Coast (SCAR-015: look
// inside, not only "no error"). Each test has its own vault, publish folder
// and data.json in a temporary folder (SCAR-047). The fixture has no
// encounters, so no encounter sheet: the sheet rows are covered by the core
// tests (us-006-run).
import {execFileSync} from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {png} from '../../parts/book/tests/support/images';
import {openPdf} from '../../parts/book/src/core/pdf/reader';
import {readPdfPages} from '../../parts/book/tests/support/pdf';
import {
  COMPILED_NOTE,
  GAME_NOTE,
  PRESETS_FOLDER,
  SENTENCES,
} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

/** SCAR-030: set after the first measured run (see tests.md). */
const HEAVY = 240_000;

const RELEASE_FILES = [
  'Character Sheet - Lantern Coast.pdf',
  'Lantern Coast 1.2.0 - A4 Lantern Screen.pdf',
  'Lantern Coast 1.2.0 - A5 Lantern Print.pdf',
  'Lantern Coast 1.2.0 - Skills cards.pdf',
  'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
];

const squeeze = (t: string): string => t.replace(/\s+/g, '');
const pdfText = (path: string): string =>
  squeeze(
    readPdfPages(new Uint8Array(readFileSync(path)))
      .map((p) => `${p.header}${p.text}${p.footer}`)
      .join(''),
  );
const pageCount = (path: string): number =>
  readPdfPages(new Uint8Array(readFileSync(path))).length;
/** The base font names a PDF embeds (subset tag removed), sorted. */
const pdfFonts = (path: string): string[] => {
  const {text} = openPdf(new Uint8Array(readFileSync(path)));
  return [
    ...new Set(
      [...text.matchAll(/\/BaseFont\s*\/(?:[A-Z]{6}\+)?([^\s/>]+)/g)].map(
        (m) => m[1] as string,
      ),
    ),
  ].sort();
};
/** The first page's size in points, rounded. */
const pageSize = (path: string): number[] => {
  const {text} = openPdf(new Uint8Array(readFileSync(path)));
  const box = /\/MediaBox\s*\[\s*([\d.\s-]+)\]/.exec(text)?.[1] ?? '';
  const [, , w, h] = box.trim().split(/\s+/).map(Number);
  return [Math.round(w ?? 0), Math.round(h ?? 0)];
};
const unzip = (...args: string[]): string =>
  execFileSync('unzip', args, {encoding: 'utf8'});
const zipNames = (zip: string): string[] =>
  unzip('-Z1', zip).trim().split('\n').sort();
const firstLines = (path: string, n: number): string[] =>
  readFileSync(path, 'utf8').split('\n').slice(0, n);

describe('US-006 AC-9: publishing Lantern Coast', () => {
  let rig: Awaited<ReturnType<typeof publishRig>>;
  let end: Awaited<ReturnType<typeof rig.publish>>;
  beforeAll(async () => {
    rig = await publishRig();
    end = await rig.publish();
  }, HEAVY);
  afterAll(() => rig.dispose());

  it('runs complete: 5 of 5 artefacts, one notice, no question on a first publish', () => {
    expect(end).toMatchObject({kind: 'published', result: {complete: true}});
    expect(rig.questions).toEqual([]);
    expect(rig.notices).toEqual([
      expect.stringMatching(
        /^✅ Published Lantern Coast 1\.2\.0: 5 files, \d+ warnings?\. Report in Out\/\.$/,
      ),
    ]);
    expect(
      firstLines(join(rig.release, '_build', 'publish report.md'), 1),
    ).toEqual(['Complete: 5 of 5 artefacts']);
  });

  it('release folder holds exactly the five release files plus _build/', () => {
    expect(readdirSync(rig.release).sort()).toEqual(
      [...RELEASE_FILES, '_build'].sort(),
    );
    // AC-3: the parts' own files stay in _build (book: .typ, warnings notes).
    const book = join(rig.release, '_build', 'book', 'A5 Lantern Print');
    expect(readdirSync(book)).toEqual(
      expect.arrayContaining([
        'Lantern Coast Book.typ',
        'Lantern Coast Book.pdf',
        'export-warnings.md',
        'Lantern Coast Book export warnings.md',
      ]),
    );
    expect(readdirSync(join(rig.release, '_build', 'cards')).sort()).toEqual([
      'Skills cards warnings.md',
      'Skills cards.pdf',
      'Spell Deck cards warnings.md',
      'Spell Deck cards.pdf',
    ]);
  });

  it('each PDF: a known sentence, the expected fonts, the page count and size', () => {
    const report = readFileSync(
      join(rig.release, '_build', 'publish report.md'),
      'utf8',
    );
    const pagesInReport = (name: string): number =>
      Number(
        new RegExp(`\\| ${name} \\| \\w+ \\| (\\d+) pages? \\|`).exec(
          report,
        )?.[1],
      );
    for (const preset of ['A5 Lantern Print', 'A4 Lantern Screen']) {
      const pdf = join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`);
      const text = pdfText(pdf);
      expect(text).toContain(squeeze(SENTENCES.harbour));
      expect(text).toContain(squeeze(SENTENCES.lighthouse));
      expect(pdfFonts(pdf)).toContain('LibertinusSerif-Regular');
      expect(pageCount(pdf)).toBeGreaterThan(0);
      expect(pageCount(pdf)).toBe(
        pagesInReport(`Lantern Coast 1.2.0 - ${preset}.pdf`),
      );
    }
    // The entry's preset, not the active one (A4 Lantern Screen).
    expect(
      pageSize(join(rig.release, 'Lantern Coast 1.2.0 - A5 Lantern Print.pdf')),
    ).toEqual([420, 595]);
    expect(
      pageSize(
        join(rig.release, 'Lantern Coast 1.2.0 - A4 Lantern Screen.pdf'),
      ),
    ).toEqual([595, 842]);
    const spells = join(
      rig.release,
      'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
    );
    expect(pdfText(spells)).toContain(squeeze(SENTENCES.tideWhisper));
    expect(pdfText(spells)).not.toContain(squeeze(SENTENCES.ropeSwing));
    expect(pdfFonts(spells).length).toBeGreaterThan(0);
    expect(pageCount(spells)).toBe(
      pagesInReport('Lantern Coast 1.2.0 - Spell Deck cards.pdf'),
    );
    const skills = join(rig.release, 'Lantern Coast 1.2.0 - Skills cards.pdf');
    expect(pdfText(skills)).toContain(squeeze(SENTENCES.ropeSwing));
    expect(
      pageCount(join(rig.release, 'Character Sheet - Lantern Coast.pdf')),
    ).toBe(1);
  });

  it('the zip: exactly the five files by unzip, unzip -t clean, same bytes', () => {
    expect(zipNames(rig.zip)).toEqual(RELEASE_FILES);
    expect(unzip('-t', rig.zip)).toMatch(/No errors detected/);
    for (const name of RELEASE_FILES)
      expect(
        Buffer.compare(
          execFileSync('unzip', ['-p', rig.zip, name]),
          readFileSync(join(rig.release, name)),
        ),
      ).toBe(0);
  });

  it('vault copies in Out/ under unversioned names; the report note in Out/', () => {
    expect(readdirSync(rig.at('Out')).sort()).toEqual([
      'Lantern Coast - A5 Lantern Print.pdf',
      'Lantern Coast publish report.md',
      'Spell Deck cards.pdf',
    ]);
    expect(
      Buffer.compare(
        readFileSync(rig.at('Out/Spell Deck cards.pdf')),
        readFileSync(
          join(rig.release, 'Lantern Coast 1.2.0 - Spell Deck cards.pdf'),
        ),
      ),
    ).toBe(0);
    expect(
      readFileSync(rig.at('Out/Lantern Coast publish report.md'), 'utf8'),
    ).toBe(
      readFileSync(join(rig.release, '_build', 'publish report.md'), 'utf8'),
    );
  });

  it('the report links each part warnings file in _build by file:// URL', () => {
    const report = readFileSync(
      rig.at('Out/Lantern Coast publish report.md'),
      'utf8',
    );
    const links = [...report.matchAll(/\[warnings\]\(file:\/\/([^)]+)\)/g)].map(
      (m) => decodeURIComponent(m[1] ?? ''),
    );
    expect(links).toHaveLength(4);
    for (const path of links) expect(existsSync(path)).toBe(true);
  });

  it('progress: one line per step, Done at the end', () => {
    expect(rig.shown[rig.shown.length - 1]).toEqual({
      heading: 'Done',
      running: false,
      rows: [
        'Compile Lantern Coast Book.md',
        'Book A5 Lantern Print',
        'Book A4 Lantern Screen',
        'Cards Spell Deck',
        'Cards Skills',
        'Extra Character Sheet - Lantern Coast.pdf',
        'Release files',
        'Vault copies',
        'Zip',
        'Report',
      ],
    });
  });
});

describe('US-006 AC-6: same input, same zip', () => {
  // Finding 2026-12-10: Book's PDFs carried their creation time to the
  // second; owner's decision: publish PDFs carry no date (as Cards').
  it(
    'two publishes of the same vault, seconds apart, give byte-identical zips',
    async () => {
      const rig = await publishRig();
      try {
        await rig.publish();
        const first = readFileSync(rig.zip);
        const entries = (zip: string) =>
          new Map(
            RELEASE_FILES.map((n) => [
              n,
              execFileSync('unzip', ['-p', zip, n]),
            ]),
          );
        const before = entries(rig.zip);
        // Into the next second, so a clock in the output would show.
        await new Promise((r) => setTimeout(r, 1100));
        await rig.publish();
        expect(rig.questions).toHaveLength(1);
        const after = entries(rig.zip);
        // The entries that differ are named, so a failure says which part.
        expect(
          RELEASE_FILES.filter(
            (n) => Buffer.compare(before.get(n)!, after.get(n)!) !== 0,
          ),
        ).toEqual([]);
        expect(Buffer.compare(readFileSync(rig.zip), first)).toBe(0);
        for (const n of RELEASE_FILES)
          expect(after.get(n)!.toString('latin1')).not.toMatch(
            /\/CreationDate/,
          );
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );
});

describe('US-006 step 3 (SCAR-022): fresh text', () => {
  it(
    'a sentence added to a chapter just before publishing is in the book PDF',
    async () => {
      const fresh = 'Bells on the breakwater warn of the copper fog tonight.';
      const rig = await publishRig({
        beforeCompile: (root) =>
          writeFileSync(
            join(root, 'Chapters', 'The Harbour.md'),
            `## The Harbour\n\n${fresh}\n`,
          ),
      });
      try {
        await rig.publish();
        expect(
          pdfText(
            join(rig.release, 'Lantern Coast 1.2.0 - A5 Lantern Print.pdf'),
          ),
        ).toContain(squeeze(fresh));
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );

  it(
    'a compiled note the index never shows: books skipped with the reason, no zip',
    async () => {
      let now = 0;
      const rig = await publishRig({
        indexed: false,
        clock: {now: () => now, sleep: async (ms) => void (now += ms)},
      });
      try {
        const end = await rig.publish();
        expect(end).toMatchObject({
          kind: 'published',
          result: {complete: false},
        });
        expect(now).toBe(10_000);
        expect(existsSync(rig.zip)).toBe(false);
        const report = readFileSync(
          rig.at('Out/Lantern Coast publish report.md'),
          'utf8',
        );
        expect(report.split('\n')[0]).toBe(
          'Incomplete: 2 of 5 artefacts failed',
        );
        expect(report).toContain(
          '| books[1] A5 Lantern Print | Book | skipped: compiled note not indexed in time | | | |',
        );
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );
});

describe('US-006 AC-10: nothing else changes', () => {
  it(
    'data.json byte-equal before and after a publish',
    async () => {
      const rig = await publishRig();
      try {
        const before = readFileSync(rig.dataPath);
        await rig.publish();
        await rig.publish(); // with the question, answered Publish
        expect(rig.questions).toHaveLength(1);
        expect(Buffer.compare(readFileSync(rig.dataPath), before)).toBe(0);
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );

  it(
    'after "Publish, don\'t ask again" only publish.confirmReplace differs',
    async () => {
      const rig = await publishRig();
      try {
        await rig.publish();
        type Data = {publish: Record<string, unknown>};
        const before = JSON.parse(readFileSync(rig.dataPath, 'utf8')) as Data;
        rig.answers.push('publish-dont-ask');
        await rig.publish();
        const after = JSON.parse(readFileSync(rig.dataPath, 'utf8')) as Data;
        expect(after).toEqual({
          ...before,
          publish: {...before.publish, confirmReplace: false},
        });
        // The next publish replaces without asking (AC-4) and says so.
        await rig.publish();
        expect(rig.questions).toHaveLength(1);
        expect(
          firstLines(rig.at('Out/Lantern Coast publish report.md'), 2)[1],
        ).toMatch(
          /^Replaced: Lantern Coast 1\.2\.0 from \d{4}-\d\d-\d\d \d\d:\d\d; 2 vault copies$/,
        );
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );
});

describe('US-005 AC-4: no writes to the game note', () => {
  it(
    'the game note is byte-equal after a publish',
    async () => {
      const rig = await publishRig();
      try {
        const before = readFileSync(rig.at(GAME_NOTE));
        await rig.publish();
        expect(Buffer.compare(readFileSync(rig.at(GAME_NOTE)), before)).toBe(0);
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );
});

describe('US-006 AC-4, AC-11 with real files', () => {
  it(
    'Lantern Coast 1.1.0 next to 1.2.0 stays untouched when 1.2.0 is replaced',
    async () => {
      const rig = await publishRig();
      try {
        const old = join(rig.releases, 'Lantern Coast 1.1.0');
        mkdirSync(old);
        writeFileSync(
          join(old, 'Lantern Coast 1.1.0 - A5 Lantern Print.pdf'),
          'old',
        );
        writeFileSync(join(rig.releases, 'Lantern Coast 1.1.0.zip'), 'old zip');
        await rig.publish();
        writeFileSync(join(rig.release, 'stray.txt'), 'left from before');
        await rig.publish();
        expect(rig.questions[0]?.lines).toEqual([
          `Publish Lantern Coast 1.2.0 to ${rig.releases}?`,
          expect.stringMatching(
            /^Lantern Coast 1\.2\.0 exists \(from \d{4}-\d\d-\d\d \d\d:\d\d\) and will be replaced\.$/,
          ),
          'Out/Lantern Coast - A5 Lantern Print.pdf will be replaced.',
          'Out/Spell Deck cards.pdf will be replaced.',
        ]);
        expect(rig.questions[0]?.focus).toBe('Cancel');
        expect(readdirSync(rig.release)).not.toContain('stray.txt');
        expect(
          readFileSync(
            join(old, 'Lantern Coast 1.1.0 - A5 Lantern Print.pdf'),
            'utf8',
          ),
        ).toBe('old');
        expect(
          readFileSync(join(rig.releases, 'Lantern Coast 1.1.0.zip'), 'utf8'),
        ).toBe('old zip');
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );

  it(
    'Cancel on the question writes nothing',
    async () => {
      const rig = await publishRig();
      try {
        await rig.publish();
        writeFileSync(join(rig.release, 'stray.txt'), 'kept');
        rig.answers.push('cancel');
        expect(await rig.publish()).toEqual({kind: 'cancelled'});
        expect(readFileSync(join(rig.release, 'stray.txt'), 'utf8')).toBe(
          'kept',
        );
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );

  it(
    'a second publish while one runs is refused; also while a book export runs',
    async () => {
      const rig = await publishRig();
      try {
        const first = rig.publish();
        expect(await rig.publish()).toEqual({
          kind: 'busy',
          reason: 'A publish is already running.',
        });
        await first;
        const release = rig.bookLock.tryAcquire();
        expect(await rig.publish()).toEqual({
          kind: 'busy',
          reason: 'A book export is running; publish when it has finished.',
        });
        release?.();
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );

  it(
    'Cancel during the run: made files go to the release; no vault copies, no zip; report incomplete',
    async () => {
      const rig = await publishRig();
      try {
        rig.cancelWhen('Book A4 Lantern Screen');
        const end = await rig.publish();
        expect(end).toMatchObject({
          kind: 'published',
          result: {complete: false, zip: false},
        });
        expect(readdirSync(rig.release).sort()).toEqual([
          'Lantern Coast 1.2.0 - A4 Lantern Screen.pdf',
          'Lantern Coast 1.2.0 - A5 Lantern Print.pdf',
          '_build',
        ]);
        expect(existsSync(rig.zip)).toBe(false);
        expect(readdirSync(rig.at('Out'))).toEqual([
          'Lantern Coast publish report.md',
        ]);
        expect(
          firstLines(rig.at('Out/Lantern Coast publish report.md'), 1),
        ).toEqual(['Incomplete: cancelled; 2 of 5 artefacts made']);
        expect(rig.notices).toEqual([
          '⚠️ Lantern Coast 1.2.0 cancelled: 2 of 5 artefacts made, no zip. Report in Out/.',
        ]);
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );
});

describe('#46: errors in the Publish Game report', () => {
  it(
    'reports the compiled Markdown line, keeps the other artefacts and omits the ZIP',
    async () => {
      const rig = await publishRig({
        editBookSource: (source) =>
          source.replace(
            /^= Lantern Coast .*$/m,
            '#missing-publish-test-variable',
          ),
      });
      try {
        expect(await rig.publish()).toMatchObject({
          kind: 'published',
          result: {complete: false},
        });
        expect(existsSync(rig.zip)).toBe(false);
        expect(readdirSync(rig.release).sort()).toEqual([
          'Character Sheet - Lantern Coast.pdf',
          'Lantern Coast 1.2.0 - Skills cards.pdf',
          'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
          '_build',
        ]);

        const compiledLine =
          readFileSync(rig.at(COMPILED_NOTE), 'utf8')
            .split('\n')
            .findIndex((line) => line === '# Lantern Coast') + 1;
        expect(compiledLine).toBeGreaterThan(0);
        const report = readFileSync(
          join(rig.release, '_build', 'publish report.md'),
          'utf8',
        );
        const failedBooks = report
          .split('\n')
          .filter((line) => line.includes('| Book | failed:'));
        expect(failedBooks).toHaveLength(2);
        for (const book of failedBooks) {
          expect(book).toMatch(/Lantern Coast Book\.typ:\d+:\d+:/);
          expect(book).toContain(
            'unknown variable: missing-publish-test-variable',
          );
          expect(book).toContain(`${COMPILED_NOTE}:${compiledLine}`);
        }
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );
});

describe('#45: variable-font warnings in Publish Game', () => {
  it(
    'reports each book warning and counts it while still publishing the ZIP',
    async () => {
      const warning =
        'variable fonts are not currently supported and may render incorrectly, hints: try installing a static version of "lantern variable" instead';
      let fontWarnings: string[] = [];
      const rig = await publishRig({bookFontWarnings: () => fontWarnings});
      try {
        const baseline = await rig.publish();
        expect(baseline).toMatchObject({
          kind: 'published',
          result: {complete: true},
        });
        if (baseline.kind !== 'published')
          throw new Error('Baseline did not publish');

        const reportPath = join(rig.release, '_build', 'publish report.md');
        const bookCounts = (report: string): number[] =>
          report
            .split('\n')
            .filter((line) => line.includes('| Book |'))
            .map((line) => Number(line.split('|')[5]?.trim().split(' ')[0]));
        const baselineCounts = bookCounts(readFileSync(reportPath, 'utf8'));
        expect(baselineCounts).toHaveLength(2);

        fontWarnings = [warning];
        const outcome = await rig.publish();
        expect(outcome).toMatchObject({
          kind: 'published',
          result: {complete: true, zip: true},
        });
        expect(zipNames(rig.zip)).toEqual(RELEASE_FILES);
        for (const preset of ['A5 Lantern Print', 'A4 Lantern Screen']) {
          const notes = join(
            rig.release,
            '_build',
            'book',
            preset,
            'export-warnings.md',
          );
          const warnings = readFileSync(notes, 'utf8');
          expect(warnings).toContain(warning);
          expect(warnings.split(warning)).toHaveLength(2);
        }
        expect(bookCounts(readFileSync(reportPath, 'utf8'))).toEqual(
          baselineCounts.map((count) => count + 1),
        );
        expect(outcome).toMatchObject({
          result: {warnings: baseline.result.warnings + 2},
        });
      } finally {
        rig.dispose();
      }
    },
    HEAVY,
  );
});

it(
  'RPG Publisher #44: Publish Game uses the chosen Book preset to keep an example with its paragraph',
  async () => {
    const anchor = 'LanternAnchor stands beside the harbour.';
    const title = 'LanternBox';
    const rig = await publishRig({
      prepareVault: (root) => {
        const filler = 'Filler words about the lantern by the harbour. '.repeat(
          5,
        );
        const note = [
          '# Lantern Coast',
          ...Array<string>(7).fill(filler),
          anchor,
          `> [!example] ${title}\n> ![](assets/map.png)`,
          'Next paragraph.',
        ].join('\n\n');
        writeFileSync(join(root, 'Lantern Coast Book.md'), note);
        mkdirSync(join(root, 'assets'), {recursive: true});
        writeFileSync(join(root, 'assets/map.png'), png(300, 200));
        mkdirSync(join(root, 'Compiled/assets'), {recursive: true});
        writeFileSync(join(root, 'Compiled/assets/map.png'), png(300, 200));
        for (const [name, enabled] of [
          ['A5 Lantern Print', true],
          ['A4 Lantern Screen', false],
        ] as const) {
          const preset = [
            '---',
            'schemaVersion: 1',
            'page:',
            '  trimSize: A5',
            '  facingPages: false',
            'images:',
            '  minScale: 70',
            'callouts:',
            '  example:',
            `    keepWithPrevious: ${enabled}`,
            '---',
            '',
          ].join('\n');
          writeFileSync(join(root, PRESETS_FOLDER, `${name}.md`), preset);
        }
      },
    });
    try {
      expect(await rig.publish()).toMatchObject({
        kind: 'published',
        result: {complete: true},
      });
      const pages = (preset: string) =>
        readPdfPages(
          readFileSync(
            join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
          ),
        );
      const control = pages('A4 Lantern Screen');
      const keep = pages('A5 Lantern Print');
      const paragraph = (pdf: typeof keep) =>
        pdf.findIndex((page) => page.text.includes(anchor));
      const boxTitle = (pdf: typeof keep) =>
        pdf.findIndex((page) => page.text.includes(title));
      const map = (pdf: typeof keep) =>
        pdf.findIndex((page) => page.images.length > 0);
      expect(paragraph(control)).toBeGreaterThanOrEqual(0);
      expect(map(control)).toBeGreaterThan(paragraph(control));
      expect(paragraph(keep)).toBe(map(control));
      expect(boxTitle(keep)).toBe(paragraph(keep));
      expect(map(keep)).toBe(paragraph(keep));
    } finally {
      rig.dispose();
    }
  },
  HEAVY,
);

// RPG Publisher US-018 (#40) AC-8: Publish Game sets marked sections in two
// columns with each preset's own column gap. Red until the code (G2,
// 2026-12-15). The gap is read by its expected name, `page.columnGap`. The
// test compares the two presets with each other, so it needs no text width.
it(
  'RPG Publisher US-018 AC-8: Publish Game sets a marked section in two columns with each preset’s column gap',
  async () => {
    const words = (n: number, word: string) =>
      Array.from(
        {length: n},
        (_, i) =>
          `${word} ${i} lantern words about the harbour wall and the tide.`,
      ).join('\n\n');
    const rig = await publishRig({
      prepareVault: (root) => {
        const note = [
          '# Lantern Coast',
          '',
          '## Rules %% columns %%',
          '',
          words(8, 'Col'),
          '',
          '## Tides',
          '',
          'The tide turns twice a day.',
        ].join('\n');
        writeFileSync(join(root, 'Lantern Coast Book.md'), note);
        for (const [name, gap] of [
          ['A5 Lantern Print', 0],
          ['A4 Lantern Screen', 8],
        ] as const) {
          const preset = [
            '---',
            'schemaVersion: 1',
            'page:',
            '  trimSize: A5',
            '  facingPages: false',
            `  columnGap: ${gap}`,
            '---',
            '',
          ].join('\n');
          writeFileSync(join(root, PRESETS_FOLDER, `${name}.md`), preset);
        }
      },
    });
    try {
      expect(await rig.publish()).toMatchObject({
        kind: 'published',
        result: {complete: true},
      });
      /** The distance from the left column's x to the right column's, in mm. */
      const offset = (preset: string): number => {
        const [page] = readPdfPages(
          readFileSync(
            join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
          ),
        );
        const runs = (page?.runs ?? []).filter((r) => r.text.includes('Col '));
        const xs = [...new Set(runs.map((r) => Math.round(r.x)))].sort(
          (a, b) => a - b,
        );
        expect(xs, `${preset}: Col text in two columns`).toHaveLength(2);
        return ((xs[1] as number) - (xs[0] as number)) / (72 / 25.4);
      };
      // Right column offset = (text width + gap) / 2: 8 mm more gap moves it 4 mm.
      expect(
        offset('A4 Lantern Screen') - offset('A5 Lantern Print'),
      ).toBeCloseTo(4, 0);
    } finally {
      rig.dispose();
    }
  },
  HEAVY,
);

// RPG Publisher US-019 (#48) AC-13: Publish Game builds the book with a bleed
// picture alone on its own page (no text, no folio, edge to edge) and the
// warning list of the book is the export's (the export-warnings.md of the
// run; the export itself is in rpgp-us-019-place-pdf.test.ts, which this root
// test cannot import: Book's support reads its fonts relative to parts/book).
// SCAR-030: HEAVY as the other publish cases (this one ran in about 5 s on
// 2026-12-15).
it.each([
  {
    name: 'explicit bleed',
    placement: 'bleed',
    reference: '![[assets/map.png|bleed]]',
  },
  {
    name: 'inherited page with an image min',
    placement: 'page',
    reference:
      '%% images page %%\n\n![[assets/map.png|min 75%]]\n\n%% /images %%',
  },
  {
    name: 'inherited bleed with an image min',
    placement: 'bleed',
    reference:
      '%% images bleed %%\n\n![[assets/map.png|min 75%]]\n\n%% /images %%',
  },
])(
  'RPG Publisher US-019 AC-13: Publish Game renders $name on a page of its own',
  async ({placement, reference}) => {
    const paragraphs = (n: number, word: string) =>
      Array.from(
        {length: n},
        (_, i) =>
          `${word} ${i} lantern words about the harbour wall and the tide, ` +
          'the boats on the shingle and the long grey light of the coast.',
      ).join('\n\n');
    const note = [
      '# Lantern Coast',
      '',
      paragraphs(6, 'Bw'),
      '',
      reference,
      '',
      paragraphs(8, 'Aw'),
    ].join('\n');
    const rig = await publishRig({
      prepareVault: (root) => {
        writeFileSync(join(root, 'Lantern Coast Book.md'), note);
        mkdirSync(join(root, 'assets'), {recursive: true});
        writeFileSync(join(root, 'assets/map.png'), png(300, 200));
        mkdirSync(join(root, 'Compiled/assets'), {recursive: true});
        writeFileSync(join(root, 'Compiled/assets/map.png'), png(300, 200));
        for (const [name, trim] of [
          ['A5 Lantern Print', 'A5'],
          ['A4 Lantern Screen', 'A4'],
        ]) {
          const preset = [
            '---',
            'schemaVersion: 1',
            'page:',
            `  trimSize: ${trim}`,
            '  facingPages: false',
            '---',
            '',
          ].join('\n');
          writeFileSync(join(root, PRESETS_FOLDER, `${name}.md`), preset);
        }
      },
    });
    try {
      expect(await rig.publish()).toMatchObject({
        kind: 'published',
        result: {complete: true},
      });
      for (const preset of ['A5 Lantern Print', 'A4 Lantern Screen']) {
        const pages = readPdfPages(
          readFileSync(
            join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
          ),
        );
        const at = pages.findIndex((p) => p.images.length > 0);
        expect(at, `${preset}: the picture page`).toBe(1);
        const picture = pages[at] as (typeof pages)[number];
        expect(pages, `${preset}: pages`).toHaveLength(2);
        expect(picture.text.trim(), `${preset}: text on the picture page`).toBe(
          '',
        );
        expect(picture.footer, `${preset}: folio on the picture page`).toBe('');
        if (placement === 'bleed') {
          expect(picture.clip?.width).toBeCloseTo(picture.width, 0);
          expect(picture.clip?.height).toBeCloseTo(picture.height, 0);
          expect(picture.images[0]?.width).toBeGreaterThan(picture.width + 1);
        } else {
          expect(picture.images[0]?.width).toBeCloseTo(300, 0);
        }
        const all = (pages[0] as (typeof pages)[number]).text;
        for (const label of ['Bw 0', 'Bw 5', 'Aw 0', 'Aw 7']) {
          expect(all, `${preset}: ${label} on page 1`).toContain(label);
        }
      }
      // The book's warning list carries the export's crop warning: each
      // preset's export-warnings.md counts one IMAGE_BLEED_CROPPED warning (a 300 ×
      // 200 px picture on a portrait page loses far more than the built-in
      // 5 %), as the other publish cases read that note.
      for (const preset of ['A5 Lantern Print', 'A4 Lantern Screen']) {
        const warnings = readFileSync(
          join(rig.release, '_build', 'book', preset, 'export-warnings.md'),
          'utf8',
        );
        expect(warnings, preset).not.toContain('IMAGE_BLEED_CAPTION');
        if (placement === 'bleed') {
          expect(warnings, preset).toMatch(/^\| IMAGE_BLEED_CROPPED \| 1 \|$/m);
          expect(warnings, preset).toMatch(
            /^\| IMAGE_BLEED_CROPPED \| Image "assets\/map\.png" is cropped by .+ \| \d+ \|$/m,
          );
        } else {
          expect(warnings, preset).not.toContain('IMAGE_BLEED_CROPPED');
        }
      }
    } finally {
      rig.dispose();
    }
  },
  HEAVY,
);
