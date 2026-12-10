// US-006: the run — confirmation (step 2, AC-4, SCAR-014), order of the
// steps, failures (AC-5, D11), vault copies (AC-7), report and notice
// (AC-8), cancel (AC-11). The parts and the disk are fakes that record what
// is asked of them; the real parts are tested in tests/integration.
import {describe, expect, it} from 'vitest';
import {planRelease, type Game, type Plan} from '../../src/core/publish/plan';
import {DEFAULT_TEMPLATES} from '../../src/core/publish/names';
import {
  replaceQuestion,
  runPublish,
  type Disk,
  type Parts,
} from '../../src/core/publish/run';

const GAME: Game = {
  title: 'Lantern Coast',
  version: '1.2.0',
  compileStart: 'Book/Lantern Coast Book.md',
  books: [
    {preset: 'A5 Lantern Print', vault: true},
    {preset: 'A4 Lantern Screen', vault: false},
  ],
  cards: [
    {deck: 'Decks/Spell Deck.md', name: 'Spell Deck', vault: true},
    {folder: 'Cards/Creatures', name: 'Creatures', vault: false},
  ],
  cardsPreset: 'A5 Lantern Print',
  extras: [{file: 'Out/Character Sheet - Lantern Coast.pdf', vault: true}],
  publishFolder: '/Users/x/Releases/Lantern Coast',
  vaultFolder: 'Out',
};
const REL = '/Users/x/Releases/Lantern Coast/Lantern Coast 1.2.0';

function makePlan(game: Partial<Game> = {}): Plan {
  const r = planRelease({...GAME, ...game}, DEFAULT_TEMPLATES);
  if (!r.ok) throw new Error(r.errors.join('; '));
  return r.plan;
}

interface FakeOptions {
  compileFails?: string;
  notIndexed?: boolean;
  failPreset?: string;
  failCards?: string;
  cancelAfter?: number; // cancelled() turns true after this many artefact steps
}

function fake(o: FakeOptions = {}) {
  const log: string[] = [];
  const progress: string[] = [];
  let steps = 0;
  const parts: Parts = {
    async compile(start) {
      log.push(`compile ${start}`);
      return o.compileFails
        ? {ok: false, reason: o.compileFails}
        : {ok: true, notePath: 'Export/Lantern Coast Book.md'};
    },
    async waitIndexed(notePath) {
      log.push(`waitIndexed ${notePath}`);
      return !o.notIndexed;
    },
    async exportBook({notePath, preset, buildDir}) {
      steps++;
      log.push(`book ${preset} ${notePath} -> ${buildDir}`);
      if (preset === o.failPreset)
        return {ok: false, reason: 'Typst: unknown font'};
      const hasSheet = preset === 'A5 Lantern Print';
      return {
        ok: true,
        pdf: `${buildDir}/book.pdf`,
        sheet: hasSheet ? `${buildDir}/sheet.pdf` : null,
        pages: preset === 'A5 Lantern Print' ? 212 : 96,
        bytes: preset === 'A5 Lantern Print' ? 38_400_000 : 9_100_000,
        sheetPages: hasSheet ? 2 : null,
        sheetBytes: hasSheet ? 81_000 : null,
        warnings: 3,
        warningsLink: `${buildDir}/warnings.md`,
      };
    },
    async makeCards(entry) {
      steps++;
      log.push(
        `cards ${entry.name} (${entry.deck ?? entry.folder}) look ${entry.cardsPreset} -> ${entry.buildDir}`,
      );
      if (entry.name === o.failCards)
        return {ok: false, reason: 'no cards found'};
      return {
        ok: true,
        pdf: `${entry.buildDir}/${entry.name}.pdf`,
        pages: 2,
        bytes: 640_000,
        warnings: 1,
        warningsLink: null,
      };
    },
    async statExtra(file) {
      steps++;
      log.push(`extra ${file}`);
      return {pages: 1, bytes: 120_000};
    },
  };
  const disk: Disk = {
    async resetRelease(folder, zip) {
      log.push(`reset ${folder} + ${zip}`);
    },
    async toRelease(from, name) {
      log.push(
        `release ${'build' in from ? from.build : 'vault:' + from.vault} -> ${name}`,
      );
    },
    async toVault(from, path) {
      log.push(
        `vault ${'build' in from ? from.build : 'vault:' + from.vault} -> ${path}`,
      );
    },
    async writeZip(zip, names) {
      log.push(`zip ${zip}: ${names.join(' | ')}`);
    },
    async writeReport(text, releasePath, vaultPath) {
      log.push(`report ${releasePath} + ${vaultPath}`);
      report = text;
    },
  };
  let report = '';
  const ui = {
    progress: (line: string) => progress.push(line),
    cancelled: () => o.cancelAfter !== undefined && steps >= o.cancelAfter,
  };
  return {parts, disk, ui, log, progress, report: () => report};
}

const NOTHING_REPLACED = {releaseFolderDate: null, vaultCopies: []};

describe('US-006 step 2, AC-4: the replace question (SCAR-014)', () => {
  const plan = makePlan();

  it('nothing to replace → no question', () => {
    expect(replaceQuestion(plan, NOTHING_REPLACED, true)).toBeNull();
  });

  it('an existing release and vault copies → one question, Cancel first and focused', () => {
    expect(
      replaceQuestion(
        plan,
        {
          releaseFolderDate: '2026-12-10 14:02',
          vaultCopies: [
            'Out/Spell Deck cards.pdf',
            'Out/Lantern Coast - A5 Lantern Print.pdf',
          ],
        },
        true,
      ),
    ).toEqual({
      lines: [
        'Publish Lantern Coast 1.2.0 to /Users/x/Releases/Lantern Coast?',
        'Lantern Coast 1.2.0 exists (from 2026-12-10 14:02) and will be replaced.',
        'Out/Lantern Coast - A5 Lantern Print.pdf will be replaced.',
        'Out/Spell Deck cards.pdf will be replaced.',
      ],
      buttons: ['Cancel', 'Publish', "Publish, don't ask again"],
      focus: 'Cancel',
    });
  });

  it('only vault copies → the question still comes', () => {
    const q = replaceQuestion(
      plan,
      {releaseFolderDate: null, vaultCopies: ['Out/Spell Deck cards.pdf']},
      true,
    );
    expect(q?.lines).toEqual([
      'Publish Lantern Coast 1.2.0 to /Users/x/Releases/Lantern Coast?',
      'Out/Spell Deck cards.pdf will be replaced.',
    ]);
  });

  it('an extra that already lives in the vault folder is not "replaced"', () => {
    expect(
      replaceQuestion(
        plan,
        {
          releaseFolderDate: null,
          vaultCopies: ['Out/Character Sheet - Lantern Coast.pdf'],
        },
        true,
      ),
    ).toBeNull();
  });

  it('"Ask before replacing" off → no question even when things exist', () => {
    expect(
      replaceQuestion(
        plan,
        {
          releaseFolderDate: '2026-12-10 14:02',
          vaultCopies: ['Out/Spell Deck cards.pdf'],
        },
        false,
      ),
    ).toBeNull();
  });
});

describe('US-006 the run: everything works', () => {
  it('runs the steps in order and writes exactly these files', async () => {
    const f = fake();
    const result = await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log).toEqual([
      `reset ${REL} + ${REL}.zip`,
      'compile Book/Lantern Coast Book.md',
      'waitIndexed Export/Lantern Coast Book.md',
      `book A5 Lantern Print Export/Lantern Coast Book.md -> ${REL}/_build/book/A5 Lantern Print`,
      `book A4 Lantern Screen Export/Lantern Coast Book.md -> ${REL}/_build/book/A4 Lantern Screen`,
      `cards Spell Deck (Decks/Spell Deck.md) look A5 Lantern Print -> ${REL}/_build/cards`,
      `cards Creatures (Cards/Creatures) look A5 Lantern Print -> ${REL}/_build/cards`,
      'extra Out/Character Sheet - Lantern Coast.pdf',
      `release ${REL}/_build/book/A5 Lantern Print/book.pdf -> Lantern Coast 1.2.0 - A5 Lantern Print.pdf`,
      `release ${REL}/_build/book/A5 Lantern Print/sheet.pdf -> Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf`,
      `release ${REL}/_build/book/A4 Lantern Screen/book.pdf -> Lantern Coast 1.2.0 - A4 Lantern Screen.pdf`,
      `release ${REL}/_build/cards/Spell Deck.pdf -> Lantern Coast 1.2.0 - Spell Deck cards.pdf`,
      `release ${REL}/_build/cards/Creatures.pdf -> Lantern Coast 1.2.0 - Creatures cards.pdf`,
      'release vault:Out/Character Sheet - Lantern Coast.pdf -> Character Sheet - Lantern Coast.pdf',
      `vault ${REL}/_build/book/A5 Lantern Print/book.pdf -> Out/Lantern Coast - A5 Lantern Print.pdf`,
      `vault ${REL}/_build/book/A5 Lantern Print/sheet.pdf -> Out/Lantern Coast - A5 Lantern Print - Encounter Sheet.pdf`,
      `vault ${REL}/_build/cards/Spell Deck.pdf -> Out/Spell Deck cards.pdf`,
      `zip ${REL}.zip: Character Sheet - Lantern Coast.pdf | Lantern Coast 1.2.0 - A4 Lantern Screen.pdf | Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf | Lantern Coast 1.2.0 - A5 Lantern Print.pdf | Lantern Coast 1.2.0 - Creatures cards.pdf | Lantern Coast 1.2.0 - Spell Deck cards.pdf`,
      `report ${REL}/_build/publish report.md + Out/Lantern Coast publish report.md`,
    ]);
    expect(result).toMatchObject({
      complete: true,
      files: 6,
      warnings: 8,
      zip: true,
    });
    expect(result.notice).toBe(
      '✅ Published Lantern Coast 1.2.0: 6 files, 8 warnings. Report in Out/.',
    );
  });

  it('the report: first line, one row per file, the extra already in the vault folder', async () => {
    const f = fake();
    await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    const lines = f.report().split('\n');
    expect(lines[0]).toBe('Complete: 5 of 5 artefacts');
    expect(lines).toContain(
      `| Lantern Coast 1.2.0 - A5 Lantern Print.pdf | Book | 212 pages | 38.4 MB | 3 warnings | ${REL}/_build/book/A5 Lantern Print/warnings.md |`,
    );
    expect(lines).toContain(
      '| Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf | Book | 2 pages | 81 KB | | |',
    );
    expect(lines).toContain(
      '| Lantern Coast 1.2.0 - Spell Deck cards.pdf | Cards | 2 pages | 640 KB | 1 warning | |',
    );
    expect(lines).toContain(
      '| Character Sheet - Lantern Coast.pdf | Extra | 1 page | 120 KB | already in Out/ | |',
    );
  });

  it('a book without encounters gives no sheet and no sheet vault copy', async () => {
    const f = fake();
    await runPublish(
      makePlan({books: [{preset: 'A4 Lantern Screen', vault: true}]}),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log.filter((l) => l.includes('Encounter Sheet'))).toEqual([]);
    expect(f.log).toContain(
      `vault ${REL}/_build/book/A4 Lantern Screen/book.pdf -> Out/Lantern Coast - A4 Lantern Screen.pdf`,
    );
  });

  it('no books → no compile', async () => {
    const f = fake();
    await runPublish(
      makePlan({books: []}),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(
      f.log.some((l) => l.startsWith('compile') || l.startsWith('waitIndexed')),
    ).toBe(false);
  });

  it('an extra outside the vault folder is copied into it', async () => {
    const f = fake();
    await runPublish(
      makePlan({extras: [{file: 'Handouts/Map.pdf', vault: true}]}),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log).toContain('vault vault:Handouts/Map.pdf -> Out/Map.pdf');
  });

  it('what was replaced is in the report (AC-4)', async () => {
    const f = fake();
    await runPublish(
      makePlan(),
      {
        compileStart: GAME.compileStart,
        existing: {
          releaseFolderDate: '2026-12-10 14:02',
          vaultCopies: [
            'Out/Spell Deck cards.pdf',
            'Out/Lantern Coast - A5 Lantern Print.pdf',
          ],
        },
      },
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.report().split('\n')[1]).toBe(
      'Replaced: Lantern Coast 1.2.0 from 2026-12-10 14:02; 2 vault copies',
    );
  });
});

describe('US-006 AC-5 (D11): failures', () => {
  it('a preset that fails: the rest is made, no zip, incomplete', async () => {
    const f = fake({failPreset: 'A4 Lantern Screen'});
    const result = await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log.some((l) => l.startsWith('zip'))).toBe(false);
    expect(f.log).toContain(
      `release ${REL}/_build/cards/Creatures.pdf -> Lantern Coast 1.2.0 - Creatures cards.pdf`,
    );
    expect(f.log).toContain(
      `vault ${REL}/_build/cards/Spell Deck.pdf -> Out/Spell Deck cards.pdf`,
    );
    expect(f.report().split('\n')[0]).toBe(
      'Incomplete: 1 of 5 artefacts failed',
    );
    expect(f.report()).toContain(
      '| books[2] A4 Lantern Screen | Book | failed: Typst: unknown font | | | |',
    );
    expect(result).toMatchObject({complete: false, zip: false, files: 5});
    expect(result.notice).toBe(
      '⚠️ Lantern Coast 1.2.0 incomplete: 1 of 5 artefacts failed, no zip. Report in Out/.',
    );
  });

  it('compile fails: books skipped with the reason, cards and extras made', async () => {
    const f = fake({compileFails: 'start note not found'});
    await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(
      f.log.some((l) => l.startsWith('book') || l.startsWith('waitIndexed')),
    ).toBe(false);
    expect(f.log.filter((l) => l.startsWith('cards'))).toHaveLength(2);
    expect(f.report().split('\n')[0]).toBe(
      'Incomplete: 2 of 5 artefacts failed',
    );
    expect(f.report()).toContain(
      '| books[1] A5 Lantern Print | Book | skipped: compile failed (start note not found) | | | |',
    );
  });

  it('the compiled note is not indexed in time (SCAR-022): books skipped', async () => {
    const f = fake({notIndexed: true});
    await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log.some((l) => l.startsWith('book'))).toBe(false);
    expect(f.report()).toContain(
      '| books[2] A4 Lantern Screen | Book | skipped: compiled note not indexed in time | | | |',
    );
  });

  it('a card run that fails', async () => {
    const f = fake({failCards: 'Spell Deck'});
    await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log.some((l) => l.startsWith('zip'))).toBe(false);
    expect(f.log.some((l) => l.includes('-> Out/Spell Deck cards.pdf'))).toBe(
      false,
    );
    expect(f.report()).toContain(
      '| cards[1] Spell Deck | Cards | failed: no cards found | | | |',
    );
  });

  it('the report is written even when everything fails', async () => {
    const f = fake({compileFails: 'x', failCards: 'Spell Deck'});
    await runPublish(
      makePlan({cards: [GAME.cards[0]!], extras: []}),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log.at(-1)).toBe(
      `report ${REL}/_build/publish report.md + Out/Lantern Coast publish report.md`,
    );
    expect(f.report().split('\n')[0]).toBe(
      'Incomplete: 3 of 3 artefacts failed',
    );
  });
});

describe('US-006 AC-11: cancel', () => {
  it('stops after the current artefact: what is made goes into the release, no vault copies, no zip, report', async () => {
    const f = fake({cancelAfter: 1});
    const result = await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log.filter((l) => l.startsWith('book'))).toHaveLength(1);
    expect(
      f.log.some((l) => l.startsWith('cards') || l.startsWith('extra ')),
    ).toBe(false);
    expect(f.log).toContain(
      `release ${REL}/_build/book/A5 Lantern Print/book.pdf -> Lantern Coast 1.2.0 - A5 Lantern Print.pdf`,
    );
    expect(
      f.log.some((l) => l.startsWith('vault ') || l.startsWith('zip')),
    ).toBe(false);
    expect(f.report().split('\n')[0]).toBe(
      'Incomplete: cancelled; 1 of 5 artefacts made',
    );
    expect(result).toMatchObject({complete: false, zip: false});
    expect(result.notice).toBe(
      '⚠️ Lantern Coast 1.2.0 cancelled: 1 of 5 artefacts made, no zip. Report in Out/.',
    );
  });
});

describe('US-006 AC-11: progress', () => {
  it('one progress line per step', async () => {
    const f = fake();
    await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.progress).toEqual([
      'Compile Book/Lantern Coast Book.md',
      'Book A5 Lantern Print',
      'Book A4 Lantern Screen',
      'Cards Spell Deck',
      'Cards Creatures',
      'Extra Character Sheet - Lantern Coast.pdf',
      'Release files',
      'Vault copies',
      'Zip',
      'Report',
    ]);
  });
});

describe('US-006 AC-4: only this release is touched', () => {
  it('the only reset is this release folder and its zip', async () => {
    const f = fake();
    await runPublish(
      makePlan(),
      {compileStart: GAME.compileStart, existing: NOTHING_REPLACED},
      f.parts,
      f.disk,
      f.ui,
    );
    expect(f.log.filter((l) => l.startsWith('reset'))).toEqual([
      `reset ${REL} + ${REL}.zip`,
    ]);
  });
});
