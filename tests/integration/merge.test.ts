// US-001 … US-004: checks that need the merged plugin (old code moved in).
// Written at G2 as named todos; each is filled in by the ticket that makes
// it possible (assigned at G3, SCAR-044). Invented fixtures only (SCAR-035).
import {describe, expect, it} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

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
  it.todo(
    'file, editor and image menus: every old item, in the rpg-publisher section, under the old conditions',
  );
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
