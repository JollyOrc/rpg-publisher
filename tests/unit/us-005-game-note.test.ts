// US-005: the game note — format (D6), defaults, refusals (AC-2), read from
// the file's text (AC-1, SCAR-022). Invented game Lantern Coast (SCAR-035).
import {describe, expect, it} from 'vitest';
import {
  isGameNote,
  readGameNote,
  type GameNoteEnv,
} from '../../src/core/publish/game-note';
import type {PathKind} from '../../src/core/publish/paths';

const VAULT = '/Users/x/Vaults/LC';

const FILES: Record<string, string> = {
  'Lantern Coast Book': 'Book/Lantern Coast Book.md',
  'Spell Deck': 'Decks/Spell Deck.md',
  'Character Sheet - Lantern Coast.pdf':
    'Out/Character Sheet - Lantern Coast.pdf',
  'Handouts/Map.pdf': 'Handouts/Map.pdf',
  Start: 'Book/Start.md',
};

function env(over: Partial<GameNoteEnv> = {}): GameNoteEnv {
  return {
    notePath: 'Games/Lantern Coast.md',
    presetExists: (n) => ['A5 Lantern Print', 'A4 Lantern Screen'].includes(n),
    resolveLink: (link) => FILES[link] ?? null,
    vaultKindOf: (p): PathKind =>
      ['Out', 'Export', 'Cards/Creatures', 'Handouts'].includes(p)
        ? 'dir'
        : 'none',
    absKindOf: (p): PathKind =>
      ['/Users/x/Releases/Lantern Coast', '/Users/x/Releases'].includes(p)
        ? 'dir'
        : 'none',
    vaultPath: VAULT,
    platform: 'darwin',
    configDir: '.obsidian',
    compileOutputFolder: 'Export',
    settings: {
      startingFile: 'Book/Start.md',
      activePreset: 'A5 Lantern Print',
      publishFolder: '',
      vaultFolder: '',
    },
    ...over,
  };
}

const EXAMPLE = `---
rpg-publisher: game
title: Lantern Coast
version: 1.2.0
compile:
  start: "[[Lantern Coast Book]]"
books:
  - preset: A5 Lantern Print
    vault: true
  - preset: A4 Lantern Screen
cards:
  - deck: "[[Spell Deck]]"
    vault: true
  - folder: Cards/Creatures
    name: Creatures
cards-preset: A5 Lantern Print
extras:
  - file: "[[Character Sheet - Lantern Coast.pdf]]"
publish-folder: /Users/x/Releases/Lantern Coast
vault-folder: Out
---
# Lantern Coast

Release notes live here.
`;

/** The example with frontmatter lines replaced or removed (null). */
function variant(changes: Record<string, string | null>): string {
  let text = EXAMPLE;
  for (const [line, replacement] of Object.entries(changes)) {
    expect(text.includes(line)).toBe(true);
    text = text.replace(
      line + '\n',
      replacement === null ? '' : replacement + '\n',
    );
  }
  return text;
}

function errorsOf(text: string, e = env()): string[] {
  const r = readGameNote(text, e);
  if (r.ok) throw new Error('expected a refusal');
  return r.errors;
}

describe('US-005 D6: which note is a game note', () => {
  it.each([
    [EXAMPLE, true],
    ['---\nrpg-publisher: game\nversion: "1"\n---\n', true],
    ['---\nrpg-publisher: book\n---\n', false],
    ['---\ntitle: Lantern Coast\n---\n', false],
    ['rpg-publisher: game\n', false],
    ['# no frontmatter\n', false],
    ['', false],
  ])('%#', (text, expected) => {
    expect(isGameNote(text)).toBe(expected);
  });

  it('CRLF line ends and a BOM are read the same', () => {
    expect(isGameNote('﻿---\r\nrpg-publisher: game\r\n---\r\n')).toBe(true);
  });
});

describe('US-005: the example game note', () => {
  it('is read into the release description', () => {
    expect(readGameNote(EXAMPLE, env())).toEqual({
      ok: true,
      game: {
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
        extras: [
          {file: 'Out/Character Sheet - Lantern Coast.pdf', vault: false},
        ],
        publishFolder: '/Users/x/Releases/Lantern Coast',
        vaultFolder: 'Out',
      },
    });
  });

  it('CRLF gives the same result', () => {
    expect(readGameNote(EXAMPLE.replace(/\n/g, '\r\n'), env())).toEqual(
      readGameNote(EXAMPLE, env()),
    );
  });
});

describe('US-005: defaults (SCAR-019: each default and a non-default value)', () => {
  const minimal = `---
rpg-publisher: game
version: "0.1"
books:
  - preset: A4 Lantern Screen
---
`;

  it('fills every default', () => {
    expect(
      readGameNote(
        minimal,
        env({
          settings: {
            startingFile: 'Book/Start.md',
            activePreset: 'A4 Lantern Screen',
            publishFolder: '/Users/x/Releases',
            vaultFolder: '',
          },
        }),
      ),
    ).toEqual({
      ok: true,
      game: {
        title: 'Lantern Coast',
        version: '0.1',
        compileStart: 'Book/Start.md',
        books: [{preset: 'A4 Lantern Screen', vault: false}],
        cards: [],
        cardsPreset: 'A4 Lantern Screen',
        extras: [],
        publishFolder: '/Users/x/Releases',
        vaultFolder: 'Export',
      },
    });
  });

  it('title defaults to the note name, also for a nested note', () => {
    const r = readGameNote(
      minimal,
      env({
        notePath: 'A/B/Dark Harbour.md',
        settings: {
          startingFile: 'Book/Start.md',
          activePreset: 'A5 Lantern Print',
          publishFolder: '/Users/x/Releases',
          vaultFolder: '',
        },
      }),
    );
    expect(r.ok && r.game.title).toBe('Dark Harbour');
  });

  it('a deck card entry without name takes the deck note name; a folder entry its last folder', () => {
    const r = readGameNote(variant({'    name: Creatures': null}), env());
    expect(r.ok && r.game.cards.map((c) => c.name)).toEqual([
      'Spell Deck',
      'Creatures',
    ]);
  });

  it('cards-preset defaults to the active book preset', () => {
    const r = readGameNote(
      variant({'cards-preset: A5 Lantern Print': null}),
      env({
        settings: {
          startingFile: '',
          activePreset: 'A4 Lantern Screen',
          publishFolder: '',
          vaultFolder: '',
        },
      }),
    );
    expect(r.ok && r.game.cardsPreset).toBe('A4 Lantern Screen');
  });

  it('compile.start as a plain path is accepted', () => {
    const r = readGameNote(
      variant({'  start: "[[Lantern Coast Book]]"': '  start: Start'}),
      env(),
    );
    expect(r.ok && r.game.compileStart).toBe('Book/Start.md');
  });

  it('an extra given as a path, with vault: true', () => {
    const r = readGameNote(
      variant({
        '  - file: "[[Character Sheet - Lantern Coast.pdf]]"':
          '  - file: Handouts/Map.pdf\n    vault: true',
      }),
      env(),
    );
    expect(r.ok && r.game.extras).toEqual([
      {file: 'Handouts/Map.pdf', vault: true},
    ]);
  });

  it('a link with an alias resolves by its target', () => {
    const r = readGameNote(
      variant({
        '  - deck: "[[Spell Deck]]"': '  - deck: "[[Spell Deck|the spells]]"',
      }),
      env(),
    );
    expect(r.ok && r.game.cards[0]).toEqual({
      deck: 'Decks/Spell Deck.md',
      name: 'Spell Deck',
      vault: true,
    });
  });
});

describe('US-005 AC-2: refusals, each naming its field', () => {
  it.each<[string, Record<string, string | null>, string]>([
    ['no version', {'version: 1.2.0': null}, 'version: required'],
    [
      'version as a number 1.2',
      {'version: 1.2.0': 'version: 1.2'},
      'version: write it in quotes ("1.10"), a number loses digits',
    ],
    [
      'version as a number 1.10',
      {'version: 1.2.0': 'version: 1.10'},
      'version: write it in quotes ("1.10"), a number loses digits',
    ],
    [
      'version as a number 2',
      {'version: 1.2.0': 'version: 2'},
      'version: write it in quotes ("1.10"), a number loses digits',
    ],
    ['empty version', {'version: 1.2.0': 'version: ""'}, 'version: required'],
    [
      'unknown preset',
      {'  - preset: A4 Lantern Screen': '  - preset: A5 Nope'},
      'books[2].preset: no preset "A5 Nope"',
    ],
    [
      'missing deck note',
      {'  - deck: "[[Spell Deck]]"': '  - deck: "[[Gone]]"'},
      'cards[1].deck: no note "Gone"',
    ],
    [
      'deck and folder',
      {
        '  - folder: Cards/Creatures':
          '  - folder: Cards/Creatures\n    deck: "[[Spell Deck]]"',
      },
      'cards[2]: deck or folder, not both',
    ],
    [
      'neither deck nor folder',
      {'  - folder: Cards/Creatures': '  - vault: false'},
      'cards[2]: deck or folder needed',
    ],
    [
      'missing card folder',
      {'  - folder: Cards/Creatures': '  - folder: Cards/Gone'},
      'cards[2].folder: no folder "Cards/Gone"',
    ],
    [
      'missing extra',
      {
        '  - file: "[[Character Sheet - Lantern Coast.pdf]]"':
          '  - file: "[[Map.png]]"',
      },
      'extras[1].file: no file "Map.png"',
    ],
    [
      'unknown cards-preset',
      {'cards-preset: A5 Lantern Print': 'cards-preset: Nope'},
      'cards-preset: no preset "Nope"',
    ],
    [
      'missing compile start',
      {'  start: "[[Lantern Coast Book]]"': '  start: "[[Gone Book]]"'},
      'compile.start: no note "Gone Book"',
    ],
    [
      'relative publish-folder',
      {
        'publish-folder: /Users/x/Releases/Lantern Coast':
          'publish-folder: Releases',
      },
      'publish-folder: must be an absolute folder outside the vault',
    ],
    [
      'publish-folder inside the vault',
      {
        'publish-folder: /Users/x/Releases/Lantern Coast': `publish-folder: ${VAULT}/Out`,
      },
      'publish-folder: must be an absolute folder outside the vault',
    ],
    [
      'vault-folder with ..',
      {'vault-folder: Out': 'vault-folder: ../x'},
      'vault-folder: must be a folder inside the vault',
    ],
    [
      'books not a list',
      {
        '  - preset: A5 Lantern Print': null,
        '    vault: true\n  - preset: A4 Lantern Screen': null,
        'books:': 'books: A5 Lantern Print',
      },
      'books: must be a list',
    ],
    [
      'vault not true or false',
      {'    name: Creatures': '    name: Creatures\n    vault: yes'},
      'cards[2].vault: true or false',
    ],
  ])('%s', (_label, changes, message) => {
    expect(errorsOf(variant(changes))).toEqual([message]);
  });

  it('nothing to publish', () => {
    expect(
      errorsOf(
        '---\nrpg-publisher: game\nversion: "1"\npublish-folder: /Users/x/Releases\n---\n',
      ),
    ).toEqual(['nothing to publish (no books, cards or extras)']);
  });

  it('reports every problem at once, in field order', () => {
    expect(
      errorsOf(
        variant({
          'version: 1.2.0': null,
          '  - preset: A4 Lantern Screen': '  - preset: A5 Nope',
          'vault-folder: Out': 'vault-folder: "~"',
        }),
      ),
    ).toEqual([
      'version: required',
      'books[2].preset: no preset "A5 Nope"',
      'vault-folder: must be a folder inside the vault',
    ]);
  });

  it('vault-folder: ~ is YAML for "empty", so the default applies', () => {
    const r = readGameNote(
      variant({'vault-folder: Out': 'vault-folder: ~'}),
      env(),
    );
    expect(r.ok && r.game.vaultFolder).toBe('Export');
  });

  it('AC-5: a fresh install shows two "not set" lines (#113)', () => {
    expect(
      errorsOf(
        variant({
          'publish-folder: /Users/x/Releases/Lantern Coast': null,
          'vault-folder: Out': null,
        }),
        env({compileOutputFolder: ''}),
      ),
    ).toEqual([
      'publish-folder: not set (game note or Settings → Publish)',
      'vault-folder: not set (game note or Settings → Publish → Vault copy folder); the publish report is saved there',
    ]);
  });

  it('AC-5: an inherited folder names its setting, judged against this vault (#113)', () => {
    const text = variant({'vault-folder: Out': null});
    expect(
      errorsOf(text, env({compileOutputFolder: '/Users/x/Desktop/Out'})),
    ).toEqual([
      'vault-folder: the Compile output folder "/Users/x/Desktop/Out" is outside the vault; set a folder in the game note or Settings → Publish → Vault copy folder',
    ]);
    expect(
      errorsOf(
        text,
        env({settings: {...env().settings, vaultFolder: `${VAULT}/Out`}}),
      ),
    ).toEqual([
      `vault-folder: the setting Vault copy folder "${VAULT}/Out" is an absolute path; it must start from the vault root; set a folder in the game note or Settings → Publish → Vault copy folder`,
    ]);
  });

  it('broken frontmatter YAML is refused with the field "frontmatter"', () => {
    const errors = errorsOf('---\nrpg-publisher: game\nversion: [1\n---\n');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^frontmatter: /);
  });

  it('a note that is not a game note is refused', () => {
    expect(errorsOf('---\ntitle: x\n---\n')).toEqual([
      'rpg-publisher: must be game',
    ]);
  });
});

describe('US-005 AC-1: read from the text only', () => {
  it('asks the environment only for links, presets and folders — never for the note itself', () => {
    const asked: string[] = [];
    const e = env({resolveLink: (l) => (asked.push(l), FILES[l] ?? null)});
    readGameNote(EXAMPLE, e);
    expect(asked.sort()).toEqual([
      'Character Sheet - Lantern Coast.pdf',
      'Lantern Coast Book',
      'Spell Deck',
    ]);
  });
});
