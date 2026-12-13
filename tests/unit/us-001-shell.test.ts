// US-001: the shell — commands (AC-2), ribbon menu (AC-3, D2), jump links
// (AC-7, D3), the pause while old plugins are enabled (AC-9, D5).
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {COMMANDS, RIBBON, commandFor} from '../../src/core/merge/commands';
import {gotoLink, parseGoto} from '../../src/core/merge/goto-link';
import {pauseNotice} from '../../src/core/merge/pause';

describe('US-001 AC-2: every old command has its new one', () => {
  it('the table of the story, in this order', () => {
    expect(COMMANDS.map((c) => [c.was, c.id, c.name])).toEqual([
      [
        'obsidian-vault-compiler:compile-vault',
        'compile-vault',
        'Compile vault',
      ],
      [
        'obsidian-vault-compiler:compile-vault-dialog',
        'compile-vault-dialog',
        'Compile vault…',
      ],
      [null, 'cancel-map-rendering', 'Cancel map rendering'],
      [
        'obsidian2typst:export-current-note',
        'book-export-current-note',
        'Export current note as book',
      ],
      ['obsidian2typst:export-dialog', 'book-export-dialog', 'Export book…'],
      [
        'obsidian2typst:open-style-panel',
        'book-open-style-panel',
        'Open book style panel',
      ],
      [
        'obsidian2typst:check-compiler',
        'check-compiler',
        'Check compiler (developer)',
      ],
      [
        'game-card-creator:create-cards-dialog',
        'cards-dialog',
        'Create cards…',
      ],
      [
        'game-card-creator:create-cards-from-saved-selection',
        'cards-from-saved-selection',
        'Create cards from the saved selection',
      ],
      [
        'game-card-creator:create-cards-from-deck-note',
        'cards-from-deck-note',
        'Create cards from this deck note',
      ],
      [null, 'publish-game', 'Publish game…'],
    ]);
  });

  it('routes the new cancel command from Compile into the shell', () => {
    expect(
      commandFor('obsidian-vault-compiler', 'cancel-map-rendering'),
    ).toMatchObject({
      was: null,
      id: 'cancel-map-rendering',
      name: 'Cancel map rendering',
    });
  });

  it('ids are unique', () => {
    expect(new Set(COMMANDS.map((c) => c.id)).size).toBe(COMMANDS.length);
  });
});

describe('US-001 AC-3 (D2): one ribbon icon with a menu', () => {
  it('icon, title and the fixed menu items before the presets', () => {
    expect(RIBBON).toEqual({
      icon: 'book-open-check',
      title: 'RPG Publisher',
      items: [
        'Publish game…',
        'Compile vault…',
        'Export book…',
        'Create cards…',
        'Open book style panel',
      ],
    });
  });
});

describe('US-001 AC-7 (D3): jump links', () => {
  it('new links use rpg-publisher-goto, file and line encoded', () => {
    expect(gotoLink('Book/Lantern Coast & more.md', 42)).toBe(
      'obsidian://rpg-publisher-goto?file=Book%2FLantern%20Coast%20%26%20more.md&line=42',
    );
  });

  it.each(['rpg-publisher-goto', 'obsidian2typst-goto'])(
    '%s is answered',
    (action) => {
      expect(parseGoto(action, {file: 'Book/Ch 1.md', line: '7'})).toEqual({
        file: 'Book/Ch 1.md',
        line: 7,
      });
    },
  );

  it('a link without a line opens the file at line 1', () => {
    expect(parseGoto('rpg-publisher-goto', {file: 'Book/Ch 1.md'})).toEqual({
      file: 'Book/Ch 1.md',
      line: 1,
    });
  });

  it.each([
    ['other-plugin-goto', {file: 'a.md', line: '1'}],
    ['rpg-publisher-goto', {line: '3'}],
    ['rpg-publisher-goto', {file: '', line: '3'}],
  ])('%s %o is not answered', (action, params) => {
    expect(parseGoto(action, params)).toBeNull();
  });

  // #2 (SCAR-027): Obsidian2Typst's rule, which users rely on (its US-006
  // AC-2b): an invalid line opens the note at line 1. The G2 version of this
  // test refused such links; corrected when the code met the old contract.
  it.each(['x', '0', '-3', '1.5', ''])(
    'an invalid line %j opens at line 1',
    (line) => {
      expect(parseGoto('rpg-publisher-goto', {file: 'a.md', line})).toEqual({
        file: 'a.md',
        line: 1,
      });
    },
  );

  it('parentheses in the file are encoded (safe inside a Markdown link)', () => {
    expect(gotoLink('Book/Ch (draft).md', 3)).toBe(
      'obsidian://rpg-publisher-goto?file=Book%2FCh%20%28draft%29.md&line=3',
    );
  });

  it('round trip: what gotoLink writes, parseGoto reads', () => {
    const url = new URL(gotoLink('Book/Ch #1 [draft].md', 12));
    expect(
      parseGoto(
        url.hostname || url.pathname.replace(/^\/+/, ''),
        Object.fromEntries(url.searchParams),
      ),
    ).toEqual({
      file: 'Book/Ch #1 [draft].md',
      line: 12,
    });
  });
});

describe('US-001 AC-8 (amended 2026-12-11): Cards asks the Book part; the API stays', () => {
  const main = readFileSync('src/plugin/main.ts', 'utf8');
  it('the shell hands the Book part to Cards (no plugin lookup by id)', () => {
    expect(main).toMatch(
      /part\.statblockSource = \(preset\) =>\s*this\.book\?\.statblockSourceFor\(preset\)/,
    );
    const cards = readFileSync('parts/cards/src/plugin/main.ts', 'utf8');
    expect(cards).toContain(
      'statblockApi: (preset) => this.statblockSource?.(preset)',
    );
    expect(cards).not.toMatch(/['"`]obsidian2typst['"`]/);
  });
  it("Book's drawing API is offered as the plugin's api", () => {
    expect(main).toMatch(
      /get api\(\)[^{]*\{\s*return this\.book\?\.api \?\? null;/,
    );
  });
  it('a named preset is asked of the presets, not the active one', () => {
    const book = readFileSync('parts/book/src/plugin/main.ts', 'utf8');
    const body = book.slice(book.indexOf('  statblockSourceFor('));
    expect(body.slice(0, 600)).toMatch(
      /activePresetView\(\s*this\.presets\.entries\(\),\s*preset,/,
    );
  });
});

describe('US-001 AC-9 (D5): paused while old plugins are enabled', () => {
  it('none enabled → no pause', () => {
    expect(pauseNotice(['dataview', 'rpg-publisher'])).toBeNull();
  });

  it.each([
    [['obsidian2typst'], 'Obsidian2Typst'],
    [
      ['game-card-creator', 'obsidian2typst'],
      'Obsidian2Typst, Game Card Creator',
    ],
    [['obsidian-vault-compiler'], 'Obsidian Vault Compiler'],
    [
      [
        'dataview',
        'game-card-creator',
        'obsidian2typst',
        'obsidian-vault-compiler',
      ],
      'Obsidian Vault Compiler, Obsidian2Typst, Game Card Creator',
    ],
  ])('%o → names exactly those, in a fixed order', (enabled, names) => {
    expect(pauseNotice(enabled)).toBe(
      `RPG Publisher is paused: disable ${names} first (they register the same note blocks).`,
    );
  });
});
