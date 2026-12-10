// US-006 AC-1, AC-2, AC-7: what a publish run will write, decided before
// anything is asked or written; name clashes refused, never numbered
// (SCAR-011), compared as the disk compares them (case-insensitive).
import {describe, expect, it} from 'vitest';
import {planRelease, type Game} from '../../src/core/publish/plan';
import {DEFAULT_TEMPLATES} from '../../src/core/publish/names';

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

function plan(game: Partial<Game> = {}, templates = DEFAULT_TEMPLATES) {
  return planRelease({...GAME, ...game}, templates);
}

function errorsOf(r: ReturnType<typeof plan>): string[] {
  if (r.ok) throw new Error('expected a refusal');
  return r.errors;
}

describe('US-006 AC-1, AC-2, AC-7: the plan for the example game', () => {
  it('names the release folder, the zip and every file', () => {
    expect(plan()).toEqual({
      ok: true,
      plan: {
        title: 'Lantern Coast',
        version: '1.2.0',
        publishFolder: '/Users/x/Releases/Lantern Coast',
        releaseFolder: '/Users/x/Releases/Lantern Coast/Lantern Coast 1.2.0',
        zipPath: '/Users/x/Releases/Lantern Coast/Lantern Coast 1.2.0.zip',
        vaultFolder: 'Out',
        artefacts: [
          {
            entry: 'books[1]',
            part: 'book',
            preset: 'A5 Lantern Print',
            releaseName: 'Lantern Coast 1.2.0 - A5 Lantern Print.pdf',
            sheetReleaseName:
              'Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf',
            vaultPath: 'Out/Lantern Coast - A5 Lantern Print.pdf',
            sheetVaultPath:
              'Out/Lantern Coast - A5 Lantern Print - Encounter Sheet.pdf',
          },
          {
            entry: 'books[2]',
            part: 'book',
            preset: 'A4 Lantern Screen',
            releaseName: 'Lantern Coast 1.2.0 - A4 Lantern Screen.pdf',
            sheetReleaseName:
              'Lantern Coast 1.2.0 - A4 Lantern Screen - Encounter Sheet.pdf',
            vaultPath: null,
            sheetVaultPath: null,
          },
          {
            entry: 'cards[1]',
            part: 'cards',
            deck: 'Decks/Spell Deck.md',
            name: 'Spell Deck',
            cardsPreset: 'A5 Lantern Print',
            releaseName: 'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
            vaultPath: 'Out/Spell Deck cards.pdf',
          },
          {
            entry: 'cards[2]',
            part: 'cards',
            folder: 'Cards/Creatures',
            name: 'Creatures',
            cardsPreset: 'A5 Lantern Print',
            releaseName: 'Lantern Coast 1.2.0 - Creatures cards.pdf',
            vaultPath: null,
          },
          {
            entry: 'extras[1]',
            part: 'extra',
            file: 'Out/Character Sheet - Lantern Coast.pdf',
            releaseName: 'Character Sheet - Lantern Coast.pdf',
            vaultPath: 'Out/Character Sheet - Lantern Coast.pdf',
            alreadyInVaultFolder: true,
          },
        ],
      },
    });
  });

  it('cleans title and version in the folder and zip names (AC-1)', () => {
    const r = plan({title: 'Lantern: Coast?', version: '..1/2'});
    expect(r.ok && [r.plan.releaseFolder, r.plan.zipPath]).toEqual([
      '/Users/x/Releases/Lantern Coast/Lantern Coast 12',
      '/Users/x/Releases/Lantern Coast/Lantern Coast 12.zip',
    ]);
  });

  it('an extra outside the vault folder is not "already there"', () => {
    const r = plan({extras: [{file: 'Handouts/Map.pdf', vault: true}]});
    expect(r.ok && r.plan.artefacts.at(-1)).toMatchObject({
      releaseName: 'Map.pdf',
      vaultPath: 'Out/Map.pdf',
      alreadyInVaultFolder: false,
    });
  });

  it('an extra in a subfolder of the vault folder is not "already there"', () => {
    const r = plan({extras: [{file: 'Out/Sub/Map.pdf', vault: true}]});
    expect(r.ok && r.plan.artefacts.at(-1)).toMatchObject({
      alreadyInVaultFolder: false,
    });
  });

  it('uses non-default templates (SCAR-019)', () => {
    const r = plan(
      {},
      {
        ...DEFAULT_TEMPLATES,
        releaseBookName: '<version> <preset>',
        vaultCardsName: '<deck> <version>',
      },
    );
    expect(
      r.ok && r.plan.artefacts.map((a) => [a.releaseName, a.vaultPath]),
    ).toEqual([
      [
        '1.2.0 A5 Lantern Print.pdf',
        'Out/Lantern Coast - A5 Lantern Print.pdf',
      ],
      ['1.2.0 A4 Lantern Screen.pdf', null],
      [
        'Lantern Coast 1.2.0 - Spell Deck cards.pdf',
        'Out/Spell Deck 1.2.0.pdf',
      ],
      ['Lantern Coast 1.2.0 - Creatures cards.pdf', null],
      [
        'Character Sheet - Lantern Coast.pdf',
        'Out/Character Sheet - Lantern Coast.pdf',
      ],
    ]);
  });
});

describe('US-006 AC-2 / US-005 AC-2: clashes are refused (SCAR-011)', () => {
  it('a book template without <preset> and two books', () => {
    expect(
      errorsOf(
        plan({}, {...DEFAULT_TEMPLATES, releaseBookName: '<title> <version>'}),
      ),
    ).toEqual([
      'books[2]: same file name as books[1] ("Lantern Coast 1.2.0.pdf"); add <preset> to the name template',
    ]);
  });

  it('the same preset twice', () => {
    expect(
      errorsOf(
        plan({
          books: [
            {preset: 'A5 Lantern Print', vault: false},
            {preset: 'A5 Lantern Print', vault: false},
          ],
        }),
      ),
    ).toEqual([
      'books[2]: same file name as books[1] ("Lantern Coast 1.2.0 - A5 Lantern Print.pdf"); the same preset twice',
    ]);
  });

  it('two card entries with the same name', () => {
    expect(
      errorsOf(
        plan({
          cards: [
            {deck: 'Decks/Spell Deck.md', name: 'Spell Deck', vault: false},
            {folder: 'Spells/Spell Deck', name: 'Spell Deck', vault: false},
          ],
        }),
      ),
    ).toEqual([
      'cards[2]: same file name as cards[1] ("Lantern Coast 1.2.0 - Spell Deck cards.pdf"); set name:',
    ]);
  });

  it('names that differ only in case clash (the disk does not tell them apart)', () => {
    expect(
      errorsOf(
        plan({
          cards: [
            {deck: 'Decks/Spell Deck.md', name: 'Spell Deck', vault: false},
            {deck: 'Old/Spell deck.md', name: 'Spell deck', vault: false},
          ],
        }),
      ),
    ).toEqual([
      'cards[2]: same file name as cards[1] ("Lantern Coast 1.2.0 - Spell deck cards.pdf"); set name:',
    ]);
  });

  it('a cards template without <deck>', () => {
    expect(
      errorsOf(
        plan({}, {...DEFAULT_TEMPLATES, releaseCardsName: '<title> cards'}),
      ),
    ).toEqual([
      'cards[2]: same file name as cards[1] ("Lantern Coast cards.pdf"); add <deck> to the name template',
    ]);
  });

  it('vault copy names clash only between entries that make vault copies', () => {
    const cards = [
      {deck: 'Decks/Spell Deck.md', name: 'Spell Deck', vault: true},
      {folder: 'Cards/Creatures', name: 'Creatures', vault: true},
    ];
    expect(
      errorsOf(plan({cards}, {...DEFAULT_TEMPLATES, vaultCardsName: 'cards'})),
    ).toEqual([
      'cards[2]: same vault copy name as cards[1] ("cards.pdf"); add <deck> to the name template',
    ]);
    expect(
      plan(
        {cards: [cards[0]!, {...cards[1]!, vault: false}]},
        {...DEFAULT_TEMPLATES, vaultCardsName: 'cards'},
      ).ok,
    ).toBe(true);
  });

  it('an extra with the same name as a book', () => {
    expect(
      errorsOf(
        plan({
          extras: [
            {
              file: 'Old/Lantern Coast 1.2.0 - A4 Lantern Screen.pdf',
              vault: false,
            },
          ],
        }),
      ),
    ).toEqual([
      'extras[1]: same file name as books[2] ("Lantern Coast 1.2.0 - A4 Lantern Screen.pdf")',
    ]);
  });

  it('two extras with the same file name from different folders', () => {
    expect(
      errorsOf(
        plan({
          extras: [
            {file: 'A/Map.pdf', vault: false},
            {file: 'B/Map.pdf', vault: false},
          ],
        }),
      ),
    ).toEqual(['extras[2]: same file name as extras[1] ("Map.pdf")']);
  });

  it('a book whose encounter sheet name equals another file', () => {
    expect(
      errorsOf(
        plan({
          extras: [
            {
              file: 'X/Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf',
              vault: false,
            },
          ],
        }),
      ),
    ).toEqual([
      'extras[1]: same file name as books[1] ("Lantern Coast 1.2.0 - A5 Lantern Print - Encounter Sheet.pdf")',
    ]);
  });

  it('the report name is reserved: an extra may not be called like it', () => {
    expect(
      errorsOf(
        plan({
          extras: [{file: 'X/Lantern Coast publish report.md', vault: true}],
        }),
      ),
    ).toEqual([
      'extras[1]: same vault copy name as the publish report ("Lantern Coast publish report.md")',
    ]);
  });
});
