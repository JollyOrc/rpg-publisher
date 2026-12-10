// US-001 … US-004: checks that need the merged plugin (old code moved in).
// Written at G2 as named todos; each is filled in by the ticket that makes
// it possible (assigned at G3, SCAR-044). Invented fixtures only (SCAR-035).
import {describe, expect, it} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {COMMANDS} from '../../src/core/merge/commands';

const sha256 = (path: string) =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

describe('US-002 AC-6: the old suites come along', () => {
  it.todo(
    'VC core + integration tests run against the merged code; count reported (last: unit 644, integration 1221)',
  );
  it.todo(
    'O2T core + integration tests run against the merged code; count reported (last: ~2838 / 692)',
  );
  it.todo(
    'GCC core + integration tests run against the merged code; count reported (last: 995 / 133)',
  );
});

describe('US-002 AC-5 / US-001 AC-6: same output as the old plugins', () => {
  it.todo(
    'O2T fixtures: same page count, text per page and fonts as O2T 0.27.2 (existing PDF readers, clock fields removed)',
  );
  it.todo(
    'GCC fixtures: same page count, text per page and fonts as GCC 0.7.0',
  );
  // #1: the Compile part's own suite (tests/integration/us-9.7-contract-sample)
  // compiles the sample notes and compares with this fixture byte for byte;
  // this pins the fixture to the one of VC 0.30.0, so that comparison is
  // still the one VC 0.30.0 made.
  it('VC fixture vc-o2t-sample.md: the compiled note of VC 0.30.0, unchanged (hash)', () => {
    const hash =
      '478b1ce539bc87cf3f7f162076727427a60a30a360afd05cc39fe682363bf1b4';
    expect(
      sha256('parts/compile/tests/fixtures/contract/vc-o2t-sample.md'),
    ).toBe(hash);
    expect(sha256('parts/book/tests/fixtures/contract/vc-o2t-sample.md')).toBe(
      hash,
    );
  });
});

describe('US-002 AC-1, AC-2: one compiler', () => {
  it.todo(
    'main.js embeds the compiler WASM once and the renderer WASM once; size ≤ 18,364,590 + 1,000,000 bytes',
  );
  it.todo(
    'a book export without card icons embeds no RPGAwesome (PDF font list); a card run with icons does',
  );
});

describe('US-001 AC-4, AC-8, AC-10', () => {
  // #2: the parts' own suites pin the old conditions (run-menu-deck,
  // us-008-adapters, us-029-menu-prefix); this pins the section everywhere.
  it('file, editor and image menus: every item of every part is in the rpg-publisher section', () => {
    const sites: [string, number][] = [
      ['parts/compile/plugin/src/main.ts', 2],
      ['parts/cards/src/plugin/ui.ts', 1],
    ];
    for (const [file, items] of sites) {
      const src = readFileSync(file, 'utf8');
      expect(src.match(/\.addItem\(/g)?.length, file).toBe(items);
      expect(src.match(/\.setSection\(MENU_SECTION\)/g)?.length, file).toBe(
        items,
      );
    }
    const book = readFileSync('parts/book/src/plugin/main.ts', 'utf8');
    expect(book).not.toMatch(/'obsidian2typst'/);
    expect(book.match(/MENU_SECTION/g)?.length).toBeGreaterThanOrEqual(5);
  });
  it('every command a part registers has an entry in COMMANDS (US-001 AC-2)', () => {
    const ids = (file: string, re: RegExp) =>
      [...readFileSync(file, 'utf8').matchAll(re)].map((m) => m[1]);
    const registered = [
      ...ids(
        'parts/compile/plugin/src/main.ts',
        /addCommand\(\{\s*id: '([^']+)'/g,
      ).map((id) => `obsidian-vault-compiler:${id}`),
      ...ids(
        'parts/book/src/plugin/main.ts',
        /addCommand\(\{\s*id: '([^']+)'/g,
      ).map((id) => `obsidian2typst:${id}`),
      ...ids('parts/cards/src/plugin/commands.ts', /\bid: '([^']+)'/g).map(
        (id) => `game-card-creator:${id}`,
      ),
    ];
    expect(registered).toHaveLength(9);
    const known = COMMANDS.map((c) => c.was);
    for (const was of registered) expect(known, was).toContain(was);
  });
  it.todo(
    'creature cards get the statblock from the Book part; answer equals fixture o2t-statblock-answer.json',
  );
  it.todo(
    'text check: write calls only in the one writer per target root (SCAR-017, SCAR-033)',
  );
});

describe('US-003 AC-1, AC-2: import once, old files untouched', () => {
  it.todo(
    'first start with the three old data.json files: imported; old files checksum-equal afterwards (SCAR-018)',
  );
  it.todo('second start: no import, even when an old file changed');
  it.todo('GCC data-before-settings-screen.json is never read');
});

describe('US-004 AC-2, AC-3', () => {
  it.todo(
    'each part keeps its save behaviour (VC/O2T on Enter or blur, GCC on change)',
  );
  it.todo(
    '"More options" in compile, export and card dialogs scrolls the tab to that part',
  );
});
