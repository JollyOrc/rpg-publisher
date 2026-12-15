// RPG Publisher US-018 (#40) AC-1, AC-2 (Book side), AC-3, AC-6 and D5 (the
// Typst structure), AC-9 (no change without the switch) — two-column sections
// as `convert` writes them. The markers are written as the author writes them
// (`%% columns %%`), so the plugin's own comment parser is part of every case
// (US-053 lesson). Placement in the PDF: rpgp-us-018-columns-pdf.test.ts.
// Not the Book part's own US-018 (statblock rows), SCAR-011.
// Source of truth: docs/user-stories/US-018-two-column-sections.md (repo root).
// Test plan: docs/technical/tests.md, "US-018 (#40)".
//
// The Typst contract these tests read (G2, 2026-12-15; red until the code):
// every column stretch opens with `#o2t-columns(line: <L>` (L = the 1-based
// source line of the marked heading, or of the `o2t-columns` block) and its
// body ends with a `<o2t-columns-end>` record; the helper `o2t-columns` is
// defined in the preamble only when the note uses it (AC-9), together with
// `#let o2t-columns-gap = <g>mm`, the preset's `page.columnGap` (AC-4).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import type {Warning} from '../../src/core/emit';
import {A5_PRINT, SETTINGS, run} from '../support/convert';
import {ENTRIES, entry} from '../support/entries';

type Rule = 'none' | 'page' | 'right' | 'left';
type Rules = Partial<Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6', Rule>>;

const convertWith = (
  source: string,
  opts: {facingPages?: boolean; rules?: Rules; entries?: boolean} = {},
) =>
  run(source, {
    settings: {
      ...SETTINGS,
      page: {...A5_PRINT, facingPages: opts.facingPages ?? false},
      breakBefore: opts.rules ?? {},
      ...(opts.entries === true ? {entries: ENTRIES} : {}),
    } as unknown as ConvertSettings,
  });

const OPEN = '#o2t-columns(line: ';
const END = '<o2t-columns-end>';
const BOOK = '# Book\n\nIntro text.';

/** The 1-based line of the first line of `source` equal to `text`. */
const lineOf = (source: string, text: string): number =>
  source.split('\n').indexOf(text) + 1;

/** Number of column stretches in the Typst. */
const stretches = (typ: string): number => typ.split(OPEN).length - 1;

/** The Typst of the n-th stretch, from its opening call to its end record. */
const stretch = (typ: string, n = 0): string => {
  let at = -1;
  for (let i = 0; i <= n; i++) at = typ.indexOf(OPEN, at + 1);
  return at < 0 ? '' : typ.slice(at, typ.indexOf(END, at));
};

/** The `line:` argument of each stretch, in order. */
const stretchLines = (typ: string): number[] =>
  [...typ.matchAll(/#o2t-columns\(line: (\d+)/g)].map((m) => Number(m[1]));

/** The COLUMNS_ warnings as `CODE@line`. */
const columnWarnings = (warnings: readonly Warning[]): string[] =>
  warnings
    .filter((w) => w.code.startsWith('COLUMNS_'))
    .map((w) => `${w.code}@${w.line ?? 0}`);

describe('RPG Publisher US-018 AC-1 the heading marker', () => {
  const source = [
    BOOK,
    '',
    '## Rules %% columns %%',
    '',
    'RulesOpen text.',
    '',
    '### Moves',
    '',
    'MovesText.',
    '',
    '### Gear',
    '',
    'GearText.',
    '',
    '## Tides',
    '',
    'TidesText.',
  ].join('\n');

  it('AC-1: one stretch from under the heading to the next heading of the same level; the heading itself stands before it', async () => {
    const {typ, warnings} = await convertWith(source);
    expect(stretches(typ)).toBe(1);
    expect(stretchLines(typ)).toEqual([
      lineOf(source, '## Rules %% columns %%'),
    ]);
    const inside = stretch(typ);
    for (const text of [
      'RulesOpen',
      'Moves',
      'MovesText',
      'Gear',
      'GearText',
    ]) {
      expect(inside).toContain(text);
    }
    expect(inside).not.toContain('Tides');
    expect(inside).not.toMatch(/^== Rules/m);
    expect(typ.indexOf('== Rules')).toBeLessThan(typ.indexOf(OPEN));
    expect(typ.indexOf('TidesText')).toBeGreaterThan(typ.indexOf(END));
    expect(columnWarnings(warnings)).toEqual([]);
  });

  it('AC-1: the marker is not printed: the heading line is the plain heading', async () => {
    const {typ, warnings} = await convertWith(source);
    expect(typ).toMatch(/^== Rules\s+<h-rules>$/m);
    // A marker that is read is not also a dropped comment (as keep markers).
    expect(warnings.map((w) => w.code)).not.toContain('COMMENT_DROPPED');
    expect(typ).not.toContain('%%');
    expect(typ).not.toMatch(/columns %%|<!-- columns/);
  });

  it('AC-1: a marked level-one heading runs to the next level-one heading, over its sub-sections', async () => {
    const src = '# Rules %% columns %%\n\nA.\n\n## Sub\n\nB.\n\n# Next\n\nC.';
    const {typ} = await convertWith(src);
    expect(stretches(typ)).toBe(1);
    expect(stretch(typ)).toContain('Sub');
    expect(stretch(typ)).not.toContain('Next');
  });

  it('AC-1: a marked heading that is the last of the note runs to the end of the note', async () => {
    const src = `${BOOK}\n\n## Rules %% columns %%\n\nLast text.`;
    const {typ} = await convertWith(src);
    expect(stretches(typ)).toBe(1);
    expect(stretch(typ)).toContain('Last text.');
  });

  it('AC-1: two marked sections give two stretches, each with its own heading line', async () => {
    const src = `${BOOK}\n\n## One %% columns %%\n\nA.\n\n## Two %% columns %%\n\nB.`;
    const {typ} = await convertWith(src);
    expect(stretchLines(typ)).toEqual([
      lineOf(src, '## One %% columns %%'),
      lineOf(src, '## Two %% columns %%'),
    ]);
  });
});

describe('RPG Publisher US-018 AC-2 the o2t-columns block (Book side)', () => {
  const BLOCK = '```o2t-columns\n```';

  it('AC-2: the block marks the next top-level heading', async () => {
    const src = `${BOOK}\n\n${BLOCK}\n## Rules\n\nRulesText.\n\n## Tides\n\nT.`;
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(1);
    expect(stretch(typ)).toContain('RulesText');
    expect(stretch(typ)).not.toContain('Tides');
    expect(typ).not.toContain('o2t-columns\n```');
    expect(columnWarnings(warnings)).toEqual([]);
  });

  it('AC-2: the block and a marker on the same heading make one stretch, no warning', async () => {
    const src = `${BOOK}\n\n${BLOCK}\n## Rules %% columns %%\n\nRulesText.`;
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(1);
    expect(columnWarnings(warnings)).toEqual([]);
  });

  it('AC-2: no top-level heading after the block → COLUMNS_NO_HEADING at the block line, no stretch', async () => {
    const src = `${BOOK}\n\nText before.\n\n${BLOCK}\nText after, no heading.`;
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(0);
    expect(columnWarnings(warnings)).toEqual([
      `COLUMNS_NO_HEADING@${lineOf(src, '```o2t-columns')}`,
    ]);
  });

  it("AC-2: the exported note's own typst-columns property marks its first top-level heading", async () => {
    const src =
      '---\ntypst-columns: true\n---\n# Book\n\nIntro.\n\n## Rules\n\nR.';
    const {typ} = await convertWith(src);
    expect(stretches(typ)).toBe(1);
    expect(stretchLines(typ)).toEqual([lineOf(src, '# Book')]);
  });

  it("AC-2: the exported note's typst-columns false marks nothing", async () => {
    const src = '---\ntypst-columns: false\n---\n# Book\n\nIntro.';
    const {typ} = await convertWith(src);
    expect(stretches(typ)).toBe(0);
  });
});

describe('RPG Publisher US-018 AC-3 where the marker is read', () => {
  const cases: [string, string, string, string][] = [
    [
      'a callout',
      '> [!note] Box\n> Inside %% columns %% text',
      '> [!note] Box',
      'COLUMNS_IN_CONTAINER',
    ],
    [
      'a quote',
      '> Quoted line\n> %% columns %%',
      '> %% columns %%',
      'COLUMNS_IN_CONTAINER',
    ],
    [
      'a list item',
      '- item one\n- %% columns %%',
      '- %% columns %%',
      'COLUMNS_IN_CONTAINER',
    ],
    [
      'a line of its own',
      'Before.\n\n%% columns %%\n\nAfter.',
      '%% columns %%',
      'COLUMNS_NOT_ON_HEADING',
    ],
    [
      'body text',
      'Some text %% columns %% more text.',
      'Some text %% columns %% more text.',
      'COLUMNS_NOT_ON_HEADING',
    ],
  ];
  for (const [where, body, markerLine, code] of cases) {
    it(`AC-3: in ${where} → ${code} at the marker's line, not read, not printed`, async () => {
      const src = `${BOOK}\n\n${body}`;
      const {typ, warnings} = await convertWith(src);
      const line =
        where === 'a callout'
          ? lineOf(src, '> Inside %% columns %% text')
          : lineOf(src, markerLine);
      expect(stretches(typ)).toBe(0);
      expect(columnWarnings(warnings)).toEqual([`${code}@${line}`]);
      expect(typ).not.toMatch(/columns %%/);
    });
  }

  it('AC-3: in a code block and in inline code the marker is printed as written, no warning', async () => {
    const src = `${BOOK}\n\n\`\`\`\n## Rules %% columns %%\n\`\`\`\n\nUse \`%% columns %%\` on a heading.`;
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(0);
    expect(columnWarnings(warnings)).toEqual([]);
    expect(typ.split('%% columns %%').length - 1).toBe(2);
  });

  it('AC-3: a marked heading inside a column section → COLUMNS_NESTED; it stays in the outer stretch', async () => {
    const src = `${BOOK}\n\n## Rules %% columns %%\n\nA.\n\n### Gear %% columns %%\n\nGearText.\n\n## Tides\n\nT.`;
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(1);
    expect(stretch(typ)).toContain('GearText');
    expect(columnWarnings(warnings)).toEqual([
      `COLUMNS_NESTED@${lineOf(src, '### Gear %% columns %%')}`,
    ]);
  });

  it('AC-3: a marked heading in the front matter (before the first chapter) → COLUMNS_IN_FRONT_MATTER, no stretch', async () => {
    const src =
      '## Foreword %% columns %%\n\nForeword text.\n\n# Chapter\n\nBody.';
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(0);
    expect(columnWarnings(warnings)).toEqual([
      `COLUMNS_IN_FRONT_MATTER@${lineOf(src, '## Foreword %% columns %%')}`,
    ]);
  });

  it('AC-3: with %% keep %% on the same heading the section is one keep region holding one stretch', async () => {
    const src = `${BOOK}\n\n## Rules %% keep %% %% columns %%\n\nA.\n\n## Tides\n\nT.`;
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(1);
    expect(typ.split('<o2t-keep-start>').length - 1).toBe(1);
    const keepStart = typ.indexOf('<o2t-keep-start>');
    const keepEnd = typ.indexOf('<o2t-keep-end>');
    expect(keepStart).toBeLessThan(typ.indexOf(OPEN));
    expect(keepEnd).toBeGreaterThan(typ.indexOf(END));
    expect(columnWarnings(warnings)).toEqual([]);
  });

  it('AC-3: another %% comment on a heading is not a marker', async () => {
    const src = `${BOOK}\n\n## Rules %% a note to self %%\n\nA.`;
    const {typ, warnings} = await convertWith(src);
    expect(stretches(typ)).toBe(0);
    expect(columnWarnings(warnings)).toEqual([]);
  });
});

describe('RPG Publisher US-018 AC-6 and D5: what interrupts a stretch', () => {
  it('AC-6: an entry inside a column section ends the stretch; the stretch resumes after the entry', async () => {
    const src = [
      BOOK,
      '',
      '## Rules %% columns %%',
      '',
      'BeforeEntry text.',
      '',
      entry('### Fen Hare', ['might: 4', 'wits: 2', 'speed: 5']),
      '',
      '### Shore',
      '',
      'AfterEntry text.',
    ].join('\n');
    const {typ} = await convertWith(src, {entries: true});
    expect(stretches(typ)).toBe(2);
    expect(stretch(typ, 0)).toContain('BeforeEntry');
    expect(stretch(typ, 0)).not.toContain('Fen Hare');
    expect(stretch(typ, 1)).toContain('AfterEntry');
    expect(stretch(typ, 1)).not.toContain('Fen Hare');
    const hare = typ.indexOf('Fen Hare');
    expect(hare).toBeGreaterThan(typ.indexOf(END));
    expect(hare).toBeLessThan(typ.lastIndexOf(OPEN));
  });

  it('D5: a heading-level page break on a sub-heading ends the stretch, breaks outside it, and the stretch resumes', async () => {
    const src = `${BOOK}\n\n## Rules %% columns %%\n\nA text.\n\n### Gear\n\nGear text.\n\n## Tides\n\nT.`;
    const {typ} = await convertWith(src, {rules: {h3: 'page'}});
    expect(stretches(typ)).toBe(2);
    expect(stretch(typ, 0)).toContain('A text.');
    expect(stretch(typ, 1)).toContain('Gear text.');
    const between = typ.slice(typ.indexOf(END), typ.lastIndexOf(OPEN));
    expect(between).toMatch(/#pagebreak\(/);
  });

  it("D5: a note's o2t-break before a sub-heading (US-051) does the same, to the side it names", async () => {
    const src = `${BOOK}\n\n## Rules %% columns %%\n\nA text.\n\n\`\`\`o2t-break\nright\n\`\`\`\n### Gear\n\nGear text.`;
    const {typ} = await convertWith(src, {facingPages: true});
    expect(stretches(typ)).toBe(2);
    const between = typ.slice(typ.indexOf(END), typ.lastIndexOf(OPEN));
    expect(between).toMatch(/#pagebreak\(to: "odd"/);
  });

  // SCAR-017: the whole class, not the instance. Typst refuses every page
  // break inside a column block (measured 2026-12-15), so no source may put
  // one inside a stretch: heading rules, note breaks, keep regions,
  // keepWithPrevious callouts.
  const classCases: [string, string, Parameters<typeof convertWith>[1]][] = [
    ['h3 page rule', '### Gear\n\nG.', {rules: {h3: 'page'}}],
    [
      'h3 right rule, facing',
      '### Gear\n\nG.',
      {rules: {h3: 'right'}, facingPages: true},
    ],
    [
      'o2t-break left',
      '```o2t-break\nleft\n```\n### Gear\n\nG.',
      {facingPages: true},
    ],
    [
      'keep region, facing',
      '%% keep %%\n\nKept text.\n\n%% /keep %%',
      {facingPages: true},
    ],
    ['keep region, single', '%% keep %%\n\nKept text.\n\n%% /keep %%', {}],
    ['heading keep', '### Gear %% keep %%\n\nG.', {facingPages: true}],
  ];
  for (const [name, body, opts] of classCases) {
    it(`D2/D5 (SCAR-017): ${name} — no #pagebreak inside any stretch`, async () => {
      const src = `${BOOK}\n\n## Rules %% columns %%\n\nA.\n\n${body}\n\nEnd text.`;
      const {typ} = await convertWith(src, opts);
      expect(stretches(typ)).toBeGreaterThan(0);
      for (let n = 0; n < stretches(typ); n++) {
        expect(stretch(typ, n)).not.toMatch(/pagebreak\(/);
      }
    });
  }

  it('D2: a keep region inside a stretch breaks to the next column instead', async () => {
    const src = `${BOOK}\n\n## Rules %% columns %%\n\nA.\n\n%% keep %%\n\nKept text.\n\n%% /keep %%`;
    const {typ} = await convertWith(src, {facingPages: true});
    expect(stretch(typ)).toMatch(/colbreak\(/);
  });
});

describe('RPG Publisher US-018 AC-9 no change without the switch', () => {
  it('AC-9: a note without marker or block has no o2t-columns in its Typst, preamble included', async () => {
    const src = `${BOOK}\n\n## Rules\n\nA.\n\n## Rules note %% a comment %%\n\nB.`;
    const {typ} = await convertWith(src);
    expect(typ).not.toContain('o2t-columns');
  });
});

describe('RPG Publisher US-018 AC-4 the gap reaches the Typst', () => {
  const source = `${BOOK}\n\n## Rules %% columns %%\n\nRulesText.`;
  const withGap = (gap?: number) =>
    run(source, {
      settings: {
        ...SETTINGS,
        page: {
          ...A5_PRINT,
          facingPages: false,
          ...(gap === undefined ? {} : {columnGap: gap}),
        },
      } as unknown as ConvertSettings,
    });

  it('AC-4: the preamble carries the preset gap, 5 mm by default', async () => {
    expect((await withGap()).typ).toContain('#let o2t-columns-gap = 5mm');
    expect((await withGap(8)).typ).toContain('#let o2t-columns-gap = 8mm');
    expect((await withGap(0)).typ).toContain('#let o2t-columns-gap = 0mm');
  });

  it('AC-9: no gap line in a note without columns', async () => {
    const plain = await run(`${BOOK}\n\n## Rules\n\nRulesText.`);
    expect(plain.typ).not.toContain('o2t-columns-gap');
  });
});
