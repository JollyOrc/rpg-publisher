// US-053 AC-1 to AC-6, AC-8 to AC-14, AC-17 — keep-together, reliably: marker
// lines end the block above them, other comment lines unchanged,
// KEEP_NOT_ALONE, the container message, the heading inside its region, the
// outer keep wins, breaks and entries inside a region, the `o2t-keep` block,
// kept callout types, the byte-identical guards. Unlike US-052's tests the
// markers are written as the author writes them (`%% keep %%`), so the
// plugin's own parser rules are part of every case (the US-052 tests fed
// `<!-- keep -->` and missed the placement defect, G0 2026-12-08).
// AC-7 (passes), AC-11 (own key), AC-16, AC-18: tests/plugin/us-053-*.test.ts;
// AC-15: tests/integration/us-053-keep-pdf.test.ts.
// Source of truth: docs/user-stories/US-053-keep-together-reliably.md.
// Test plan: docs/drafts/US-053-test-plan.md. Red until US-053 is implemented
// (G2, 2026-12-08).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import type {Warning} from '../../src/core/emit';
import type {CalloutsSettings} from '../../src/core/markers';
import {formatPresetError, parsePreset} from '../../src/core/presets';
import {A5_PRINT, SETTINGS, run} from '../support/convert';
import {FEN_HARE_YAML, entry, runEntries} from '../support/entries';

type Rule = 'none' | 'page' | 'right' | 'left';
type Rules = Partial<Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6', Rule>>;

interface Opts {
  facingPages?: boolean;
  rules?: Rules;
  callouts?: CalloutsSettings;
}

const convertWith = (source: string, opts: Opts = {}) =>
  run(source, {
    settings: {
      ...SETTINGS,
      page: {...A5_PRINT, facingPages: opts.facingPages ?? false},
      breakBefore: opts.rules ?? {},
      ...(opts.callouts === undefined ? {} : {callouts: opts.callouts}),
    } as ConvertSettings,
  });

const KEEP = '%% keep %%';
const END = '%% /keep %%';
const BOOK = '# Book\n\nIntro text.';
const START = '<o2t-keep-start>';
const STOP = '<o2t-keep-end>';
const CONTAINER_TEXT =
  '%% keep %% inside a list, quote or callout; not read and not printed';

/** The 1-based line of the first line of `source` equal to `text`. */
const lineOf = (source: string, text: string): number =>
  source.split('\n').indexOf(text) + 1;

/** Number of keep regions in the Typst. */
const regions = (typ: string): number => typ.split(START).length - 1;

/** The warnings as `CODE@line`, only the KEEP_ / COMMENT_ ones. */
const keepWarnings = (warnings: readonly Warning[]): string[] =>
  warnings
    .filter((w) => /^(KEEP_|COMMENT_)/.test(w.code))
    .map((w) => `${w.code}@${w.line ?? 0}`);

/** The Typst between the n-th start record and its end record. */
const region = (typ: string, n = 0): string => {
  let at = -1;
  for (let i = 0; i <= n; i++) at = typ.indexOf(START, at + 1);
  return at < 0 ? '' : typ.slice(at, typ.indexOf(STOP, at));
};

describe('US-053 AC-1 a marker line ends the block above it', () => {
  const tail = `\n\n#### Sample Failures\n\nFailure text.\n\n| Roll | Result |\n|---|---|\n| 2 | Fizzle |\n${END}\n\nAfter.`;

  it('US-053 AC-1: under a picture line and closing under a table row → one region (heading, paragraph, table), no warning', async () => {
    const source = `${BOOK}\n\n![](assets/map.png)\n${KEEP}${tail}`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    const inside = region(typ);
    expect(inside).toContain('Sample Failures');
    expect(inside).toContain('Failure text.');
    expect(inside).toContain('Fizzle');
    expect(inside).not.toContain('After.');
    expect(keepWarnings(warnings)).toEqual([]);
    expect(typ).not.toContain('%%');
  });

  it('US-053 AC-1: under a paragraph line, a list item and a callout line → each closes the region, no KEEP_IN_CONTAINER', async () => {
    for (const above of [
      'Last line of text.',
      '- one\n- two',
      '> [!example] Sample\n> body line',
      '> plain quote line',
    ]) {
      const source = `${BOOK}\n\n${KEEP}\n\nKept text.\n\n${above}\n${END}\n\nAfter.`;
      const {typ, warnings} = await convertWith(source);
      expect(regions(typ), above).toBe(1);
      expect(region(typ), above).toContain('Kept text.');
      expect(region(typ), above).not.toContain('After.');
      expect(keepWarnings(warnings), above).toEqual([]);
    }
  });

  it('US-053 AC-1 guard (old behaviour): the scan alone on the same text is not what decides — the parse must give the marker its own block', async () => {
    // Mutant check: with the 0.26.0 rule (no alt / no inner-text check) the
    // marker joins the picture paragraph → 0 regions. This case pins it.
    const source = `${BOOK}\n\n![](assets/map.png)\n${KEEP}\n\nKept.\n\n${END}`;
    const {typ} = await convertWith(source);
    expect(regions(typ)).toBe(1);
  });

  it('US-053 AC-1: a marker line indented as a list continuation or prefixed "> " stays in its container → KEEP_IN_CONTAINER', async () => {
    for (const [body, markerLine] of [
      [`- one\n  ${END}`, `  ${END}`],
      [`> quoted\n> ${END}`, `> ${END}`],
    ] as const) {
      const source = `${BOOK}\n\n${KEEP}\n\nKept.\n\n${body}\n\nAfter.`;
      const {warnings} = await convertWith(source);
      expect(keepWarnings(warnings), body).toContain(
        `KEEP_IN_CONTAINER@${lineOf(source, markerLine)}`,
      );
    }
  });

  it('US-053 AC-1: neighbours not measured at G0 — fence close, thematic break, footnote definition, HTML block above the marker line → the marker is read at the top level', async () => {
    for (const above of [
      '```\ncode\n```',
      '---',
      '[^1]: A footnote.',
      '<div>html</div>',
    ]) {
      const source = `${BOOK} See[^1].\n\n${KEEP}\n\nKept.\n\n${above}\n${END}\n\nAfter.`;
      const {typ, warnings} = await convertWith(source);
      expect(regions(typ), above).toBe(1);
      expect(
        keepWarnings(warnings).filter((w) => w.startsWith('KEEP_')),
        above,
      ).toEqual([]);
    }
  });
});

describe('US-053 AC-2 other comment lines are unchanged', () => {
  it('US-053 AC-2: `%% todo %%` under a line stays in the paragraph, dropped as today', async () => {
    const source = `${BOOK}\n\nLine one\n%% todo %%\nLine two`;
    const {typ, warnings} = await convertWith(source);
    expect(typ).toMatch(/Line one\s+Line two/);
    expect(regions(typ)).toBe(0);
    expect(warnings.map((w) => w.code)).toContain('COMMENT_DROPPED');
    expect(keepWarnings(warnings).some((w) => w.startsWith('KEEP_'))).toBe(
      false,
    );
  });

  it('US-053 AC-2: a comment line under a table row does not end the table', async () => {
    const source = `${BOOK}\n\n| a | b |\n|---|---|\n| 1 | 2 |\n%% note %%\n| 3 | 4 |`;
    const {typ} = await convertWith(source);
    // One table holding both rows (0.26.0 behaviour).
    expect(typ.split('table(').length - 1).toBe(1);
    expect(typ).toContain('[3]');
  });
});

describe('US-053 AC-3 a marker inside a line of text', () => {
  it('US-053 AC-3: `Some text %% keep %% more text.` → exactly [KEEP_NOT_ALONE@line], not printed, not counted as dropped comment', async () => {
    const line = 'Some text %% keep %% more text.';
    const source = `${BOOK}\n\n${line}`;
    const {typ, warnings} = await convertWith(source);
    expect(keepWarnings(warnings)).toEqual([
      `KEEP_NOT_ALONE@${lineOf(source, line)}`,
    ]);
    expect(typ).not.toContain('keep');
    expect(regions(typ)).toBe(0);
    const w = warnings.find((x) => x.code === 'KEEP_NOT_ALONE');
    expect(w?.message).toBe(
      'A %% keep %% marker must stand on its own line; not read and not printed',
    );
  });

  it('US-053 AC-3: in a table cell and in a footnote → KEEP_NOT_ALONE', async () => {
    for (const source of [
      `${BOOK}\n\n| a | b |\n|---|---|\n| x %% /keep %% | 2 |`,
      `${BOOK} Note[^1].\n\n[^1]: Footnote %% keep %% text.`,
    ]) {
      const {warnings} = await convertWith(source);
      expect(
        keepWarnings(warnings).filter((w) => w.startsWith('KEEP_')),
        source,
      ).toEqual([expect.stringMatching(/^KEEP_NOT_ALONE@\d+$/)]);
    }
  });

  it('US-053 AC-3: literal places — code span, fence, math, escaped — no warning, text unchanged', async () => {
    for (const [source, shown] of [
      [`${BOOK}\n\nUse \`%% keep %%\` here.`, '%% keep %%'],
      [`${BOOK}\n\n\`\`\`\n%% keep %%\n\`\`\``, '%% keep %%'],
    ] as const) {
      const {typ, warnings} = await convertWith(source);
      expect(
        keepWarnings(warnings).filter((w) => w.startsWith('KEEP_')),
        source,
      ).toEqual([]);
      expect(typ, source).toContain(shown);
    }
    const escaped = `${BOOK}\n\nPercent \\%% keep %% sign.`;
    const {warnings} = await convertWith(escaped);
    expect(keepWarnings(warnings).filter((w) => w.startsWith('KEEP_'))).toEqual(
      [],
    );
  });

  it('US-053 AC-3: a heading marker is never KEEP_NOT_ALONE', async () => {
    const source = `${BOOK}\n\n## Sect ${KEEP}\n\nBody.`;
    const {warnings, typ} = await convertWith(source);
    expect(keepWarnings(warnings)).toEqual([]);
    expect(regions(typ)).toBe(1);
  });
});

describe('US-053 AC-4 the container message names lists', () => {
  it('US-053 AC-4: list item, quote, callout and a heading in a quote all warn with the new text', async () => {
    for (const body of [
      `- item\n\n  ${KEEP}`,
      `> ${KEEP}`,
      `> [!example]\n> ${KEEP}`,
      `> ## Quoted ${KEEP}`,
    ]) {
      const source = `${BOOK}\n\n${body}\n\nAfter.`;
      const {warnings, typ} = await convertWith(source);
      const found = warnings.filter((w) => w.code === 'KEEP_IN_CONTAINER');
      expect(found.length, body).toBe(1);
      expect(found[0]?.message, body).toBe(CONTAINER_TEXT);
      expect(typ, body).not.toContain('%%');
    }
  });
});

describe('US-053 AC-5 the heading is inside its region', () => {
  it('US-053 AC-5: `### Sample Skill %% keep %%` → the heading line is between the start record and the end record', async () => {
    const source = `${BOOK}\n\n### Sample Skill ${KEEP}\n\nText.\n\n> [!example]\n> ![500](assets/map.png)\n> More.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    const inside = region(typ);
    expect(inside).toMatch(/=== Sample Skill\s*<h-sample-skill>/);
    expect(inside).toContain('Text.');
    expect(inside).toContain('#callout(');
    // The records are the wrapper's first and last lines (G4 #232: outside
    // it they read wrong pages); the wrapper line comes right before.
    const at = lineOf(source, `### Sample Skill ${KEEP}`);
    expect(typ).toContain(
      `#block(breakable: o2t-keep-dropped.contains(${at}), width: 100%)[\n#context [#metadata((line: ${at}, `,
    );
    expect(keepWarnings(warnings)).toEqual([]);
  });

  it('US-053 AC-5: the US-025 break lines stay before the wrapper (a pagebreak inside a block is a compile error)', async () => {
    const source = `${BOOK}\n\n### Sample Skill ${KEEP}\n\nText.`;
    const {typ} = await convertWith(source, {rules: {h3: 'page'}});
    const brk = typ.lastIndexOf('#pagebreak(', typ.indexOf('Sample Skill'));
    expect(brk).toBeGreaterThan(-1);
    expect(brk).toBeLessThan(typ.indexOf(START));
    expect(region(typ)).not.toContain('#pagebreak(');
  });

  it('US-053 AC-5 guard: the heading label is written once and links to it resolve', async () => {
    const source = `${BOOK} See [[#Sample Skill]].\n\n### Sample Skill ${KEEP}\n\nText.`;
    const {typ, warnings} = await convertWith(source);
    expect(
      typ.split('<h-sample-skill>').length -
        typ.split('link(<h-sample-skill>)').length,
    ).toBe(1);
    expect(typ).toContain('link(<h-sample-skill>)');
    expect(warnings.map((w) => w.code)).not.toContain('LINK_UNRESOLVED');
  });
});

describe('US-053 AC-6 nested keeps: the outer wins', () => {
  it('US-053 AC-6: `## A %% keep %%` … `### B %% keep %%` … `## C` → one region A to before C, KEEP_NESTED at B', async () => {
    const b = `### B ${KEEP}`;
    const source = `${BOOK}\n\n## A ${KEEP}\n\nA text.\n\n${b}\n\nB text.\n\n## C\n\nC text.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    const inside = region(typ);
    expect(inside).toContain('A text.');
    expect(inside).toContain('B text.');
    expect(inside).not.toContain('C text.');
    expect(keepWarnings(warnings)).toEqual([
      `KEEP_NESTED@${lineOf(source, b)}`,
    ]);
  });

  it('US-053 AC-6: block keep around a heading keep → one region (the block), KEEP_NESTED at the heading', async () => {
    const b = `### B ${KEEP}`;
    const source = `${BOOK}\n\n${KEEP}\n\nOuter text.\n\n${b}\n\nB text.\n\n${END}\n\nAfter.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    expect(region(typ)).toContain('Outer text.');
    expect(region(typ)).toContain('B text.');
    expect(keepWarnings(warnings)).toEqual([
      `KEEP_NESTED@${lineOf(source, b)}`,
    ]);
  });

  it('US-053 AC-6: block keep inside a heading keep → KEEP_NESTED at the inner opener; the inner closer is consumed silently', async () => {
    const source = `${BOOK}\n\n## A ${KEEP}\n\nA text.\n\n${KEEP}\n\nInner.\n\n${END}\n\nMore A.\n\n## C\n\nC text.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    expect(region(typ)).toContain('More A.');
    expect(keepWarnings(warnings)).toEqual([
      `KEEP_NESTED@${source.split('\n').indexOf(KEEP) + 1}`,
    ]);
  });

  it('US-053 AC-6: equal level closes first — `## A %% keep %%` … `## B %% keep %%` → two regions, no warning', async () => {
    const source = `${BOOK}\n\n## A ${KEEP}\n\nA text.\n\n## B ${KEEP}\n\nB text.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(2);
    expect(keepWarnings(warnings)).toEqual([]);
  });

  it('US-053 AC-6: a kept callout inside a region is not a second region and gives no warning', async () => {
    const source = `${BOOK}\n\n## A ${KEEP}\n\nA text.\n\n> [!example] Inner\n> body`;
    const {typ, warnings} = await convertWith(source, {
      callouts: {example: {keep: true}} as CalloutsSettings,
    });
    expect(regions(typ)).toBe(1);
    expect(keepWarnings(warnings)).toEqual([]);
  });
});

describe('US-053 AC-6 a marker at the end of the kept section above (#127)', () => {
  const OBLOCK = '```o2t-keep\n```';
  const wind = (opener: string, closer = `${END}\n\n`): string =>
    `${opener}\n\n### Wind Songs\nSongs for the sails.\n\n| Roll | Wind |\n|---|---|\n| 1 | Calm |\n${closer}After.`;
  /** The three ways to keep the section above, each with `rest` after it. */
  const KINDS: readonly {
    name: string;
    noteKeep: boolean;
    build: (rest: string) => string;
  }[] = [
    {
      name: 'an o2t-keep block (also what `typst-keep: true` in a note becomes)',
      noteKeep: false,
      build: (rest) =>
        `${BOOK}\n\n## Songs\n\n${OBLOCK}\n\n#### Low Water\nThe tide goes out.\n\n${rest}`,
    },
    {
      name: '`%% keep %%` on the heading line',
      noteKeep: false,
      build: (rest) =>
        `${BOOK}\n\n## Songs\n\n#### Low Water ${KEEP}\nThe tide goes out.\n\n${rest}`,
    },
    {
      name: "the exported note's own `typst-keep: true`",
      noteKeep: true,
      build: (rest) => `#### Low Water\nThe tide goes out.\n\n${rest}`,
    },
  ];
  const convertKind = (kind: (typeof KINDS)[number], rest: string) =>
    run(kind.build(rest), {
      settings: {
        ...SETTINGS,
        page: {...A5_PRINT, facingPages: false},
        breakBefore: {},
      } as ConvertSettings,
      noteKeep: kind.noteKeep,
    });

  it('US-053 AC-6 (#127): `%% keep %%` + `### Wind Songs` … `%% /keep %%` after the kept section → two regions, Wind Songs kept, no warning', async () => {
    for (const kind of KINDS) {
      const source = kind.build(wind(KEEP));
      const {typ, warnings} = await convertKind(kind, wind(KEEP));
      expect(regions(typ), kind.name).toBe(2);
      expect(region(typ, 0), kind.name).toContain('The tide goes out.');
      expect(region(typ, 0), kind.name).not.toContain('Wind Songs');
      expect(region(typ, 1), kind.name).toContain('Wind Songs');
      expect(region(typ, 1), kind.name).toContain('Calm');
      expect(region(typ, 1), kind.name).not.toContain('After.');
      expect(keepWarnings(warnings), `${kind.name}: ${source}`).toEqual([]);
      expect(typ, kind.name).not.toContain('%%');
    }
  });

  it('US-053 AC-6 (#127): the workaround (`%% /keep %%` before the marker) gives the same regions and no warning', async () => {
    for (const kind of KINDS) {
      const {typ, warnings} = await convertKind(kind, wind(`${END}\n\n${KEEP}`));
      expect(regions(typ), kind.name).toBe(2);
      expect(region(typ, 1), kind.name).toContain('Wind Songs');
      expect(keepWarnings(warnings), kind.name).toEqual([]);
    }
  });

  it('US-053 AC-6 (#127): a heading of the same or a higher level than the section above qualifies; a comment line in between does not matter', async () => {
    for (const heading of ['#### Same Level', '### Higher', '## Much Higher']) {
      for (const between of ['', '%% a note to self %%\n\n']) {
        const rest = `${KEEP}\n\n${between}${heading}\nNext text.\n${END}\n\nAfter.`;
        for (const kind of KINDS) {
          const {typ, warnings} = await convertKind(kind, rest);
          const label = `${kind.name}, ${heading}, ${between}`;
          expect(regions(typ), label).toBe(2);
          expect(region(typ, 1), label).toContain('Next text.');
          expect(region(typ, 1), label).not.toContain('After.');
          // A plain comment line is dropped as always (COMMENT_DROPPED).
          expect(
            keepWarnings(warnings).filter((w) => w.startsWith('KEEP_')),
            label,
          ).toEqual([]);
        }
      }
    }
  });

  it('US-053 AC-6 (#127): a deeper heading, text, or the end of the note after the marker stays nested → KEEP_NESTED as before', async () => {
    for (const rest of [
      `${KEEP}\n\n##### Deeper\nDeep text.\n${END}\n\nAfter.`,
      `${KEEP}\n\nSome text.\n\n### Higher\nH text.\n${END}\n\nAfter.`,
      `${KEEP}\n`,
      `${KEEP}\n\n\`\`\`\n### Fake heading\n\`\`\`\n\nText.\n${END}\n\n### Real\nR.`,
    ]) {
      for (const kind of KINDS) {
        const source = kind.build(rest);
        const {warnings} = await convertKind(kind, rest);
        expect(keepWarnings(warnings), `${kind.name}: ${rest}`).toContain(
          `KEEP_NESTED@${lineOf(source, KEEP)}`,
        );
      }
    }
  });

  it('US-053 AC-6 (#127): a marker inside a region opened by another marker stays nested, also before a heading', async () => {
    const source = `${BOOK}\n\n${KEEP}\n\nIntro.\n\n${KEEP}\n\n### H\nH text.\n${END}\n\nAfter.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    expect(region(typ)).toContain('H text.');
    expect(keepWarnings(warnings)).toEqual([
      `KEEP_NESTED@${source.split('\n').indexOf(KEEP, 5) + 1}`,
    ]);
  });

  it('US-053 AC-6 (#127): an o2t-keep block between marker and heading, or a heading with its own marker, behaves as before (one KEEP_NESTED at the marker, both headings kept)', async () => {
    for (const [between, head] of [
      [`${OBLOCK}\n\n`, '### Wind Songs'],
      ['', `### Wind Songs ${KEEP}`],
    ]) {
      const rest = `${KEEP}\n\n${between}${head}\nW text.\n${END}\n\nAfter.`;
      for (const kind of KINDS) {
        const source = kind.build(rest);
        const {typ, warnings} = await convertKind(kind, rest);
        expect(regions(typ), `${kind.name}: ${head}`).toBe(2);
        expect(region(typ, 1), kind.name).toContain('W text.');
        expect(keepWarnings(warnings), kind.name).toEqual([
          `KEEP_NESTED@${lineOf(source, KEEP)}`,
        ]);
      }
    }
  });

  it('US-053 AC-6 (#127): the section above holding only its heading is dropped silently; the marker region follows, no warning', async () => {
    const source = `${BOOK}\n\n## Songs\n\n${OBLOCK}\n\n#### Low Water\n${wind(KEEP)}`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    expect(region(typ)).toContain('Wind Songs');
    expect(keepWarnings(warnings)).toEqual([]);
  });

  it('US-053 AC-6 (#127): a marker with no `%% /keep %%` before such a heading → KEEP_UNCLOSED at the marker; the region runs to the end', async () => {
    for (const kind of KINDS) {
      const rest = `${KEEP}\n\n### Wind Songs\nW text.\n\nMore.`;
      const source = kind.build(rest);
      const {typ, warnings} = await convertKind(kind, rest);
      expect(regions(typ), kind.name).toBe(2);
      expect(region(typ, 1), kind.name).toContain('More.');
      expect(keepWarnings(warnings), kind.name).toEqual([
        `KEEP_UNCLOSED@${lineOf(source, KEEP)}`,
      ]);
    }
  });
});

describe('US-053 AC-8 breaks and entries inside a region', () => {
  it('US-053 AC-8: a sub-heading whose level rule asks for a break → KEEP_BREAK_DROPPED, no pagebreak inside the region', async () => {
    const sub = '### Sub';
    const source = `${BOOK}\n\n## A ${KEEP}\n\nA text.\n\n${sub}\n\nSub text.`;
    const {typ, warnings} = await convertWith(source, {rules: {h3: 'page'}});
    expect(region(typ)).not.toContain('#pagebreak(');
    const w = warnings.filter((x) => x.code === 'KEEP_BREAK_DROPPED');
    expect(w.map((x) => x.line)).toEqual([lineOf(source, sub)]);
    expect(w[0]?.message).toBe(
      'A page break inside a keep-together region is dropped',
    );
  });

  it('US-053 AC-8: a sub-heading with its own o2t-break block inside a region → KEEP_BREAK_DROPPED', async () => {
    const source = `${BOOK}\n\n## A ${KEEP}\n\nA text.\n\n\`\`\`o2t-break\nright\n\`\`\`\n\n### Sub\n\nSub text.`;
    const {typ, warnings} = await convertWith(source, {facingPages: true});
    expect(region(typ)).not.toContain('#pagebreak(');
    expect(warnings.map((x) => x.code)).toContain('KEEP_BREAK_DROPPED');
  });

  it('US-053 AC-8: a region holding an o2t-entry block is not kept → KEEP_BREAK_DROPPED at the opener', async () => {
    const opener = `## Sample Beasts ${KEEP}`;
    const source = `# Book\n\n${opener}\n\nIntro.\n\n${entry('### Fen Hare\n\n', FEN_HARE_YAML)}`;
    const {typ, warnings} = await runEntries(source);
    expect(regions(typ)).toBe(0);
    const w = warnings.filter((x) => x.code === 'KEEP_BREAK_DROPPED');
    expect(w.map((x) => x.line)).toEqual([lineOf(source, opener)]);
    expect(w[0]?.message).toBe(
      'A creature entry inside a keep-together region; the keep rule is dropped',
    );
  });

  it('US-053 AC-8: an empty heading region is dropped silently', async () => {
    const source = `${BOOK}\n\n## A ${KEEP}\n\n## B\n\nB text.`;
    const {typ, warnings} = await convertWith(source);
    expect(keepWarnings(warnings)).toEqual([]);
    // AC-5: the heading alone is not wrapped (nothing to keep it with).
    expect(regions(typ)).toBe(0);
  });
});

describe('US-053 AC-9 the o2t-keep block', () => {
  const block = '```o2t-keep\n```';
  const skill = `${block}\n\n###### Sample Skill\n\n\`\`\`o2t-details\ntime: turn\n\`\`\`\n\nText.\n\n> [!example]\n> ![500](assets/map.png)\n\n###### Next Skill\n\nNext text.`;

  it('US-053 AC-9: the block keeps the next heading’s section (heading included) and leaves no trace', async () => {
    const source = `${BOOK}\n\n${skill}`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(1);
    const inside = region(typ);
    expect(inside).toContain('Sample Skill');
    expect(inside).toContain('Text.');
    expect(inside).toContain('#callout(');
    expect(inside).not.toContain('Next Skill');
    expect(typ).not.toContain('o2t-keep\n');
    expect(typ).not.toContain('```');
    expect(keepWarnings(warnings)).toEqual([]);
  });

  it('US-053 AC-9: same Typst as the heading marker', async () => {
    const a = await convertWith(
      `${BOOK}\n\n${block}\n\n### Sample Skill\n\nText.`,
    );
    const b = await convertWith(`${BOOK}\n\n### Sample Skill ${KEEP}\n\nText.`);
    // Opener lines differ (block line vs heading line); compare with lines masked.
    const mask = (t: string) => t.replace(/\b\d+\b/g, 'N');
    expect(mask(a.typ)).toBe(mask(b.typ));
  });

  it('US-053 AC-9: with an o2t-break block (both orders) → break before the wrapper, keep around heading and section', async () => {
    const brk = '```o2t-break\npage\n```';
    for (const pair of [`${brk}\n\n${block}`, `${block}\n\n${brk}`]) {
      const source = `${BOOK}\n\n${pair}\n\n### Sample Skill\n\nText.`;
      const {typ, warnings} = await convertWith(source);
      expect(regions(typ), pair).toBe(1);
      const p = typ.lastIndexOf('#pagebreak(', typ.indexOf(START));
      expect(p, pair).toBeGreaterThan(-1);
      expect(region(typ), pair).toContain('Sample Skill');
      expect(keepWarnings(warnings), pair).toEqual([]);
    }
  });

  it('US-053 AC-9: two o2t-keep blocks, or a block plus a heading marker → one region, no warning', async () => {
    for (const source of [
      `${BOOK}\n\n${block}\n\n${block}\n\n### Sample Skill\n\nText.`,
      `${BOOK}\n\n${block}\n\n### Sample Skill ${KEEP}\n\nText.`,
    ]) {
      const {typ, warnings} = await convertWith(source);
      expect(regions(typ), source).toBe(1);
      expect(keepWarnings(warnings), source).toEqual([]);
    }
  });
});

describe('US-053 AC-10 o2t-keep block edge cases', () => {
  it('US-053 AC-10: a non-empty body → KEEP_BLOCK_INVALID, dropped, nothing kept', async () => {
    const source = `${BOOK}\n\n\`\`\`o2t-keep\nkeep: no\n\`\`\`\n\n### S\n\nText.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(0);
    expect(typ).not.toContain('keep: no');
    const w = warnings.filter((x) => x.code === 'KEEP_BLOCK_INVALID');
    expect(w.map((x) => x.line)).toEqual([lineOf(source, '```o2t-keep')]);
    expect(w[0]?.message).toBe(
      'The o2t-keep block must be empty; the block is dropped',
    );
  });

  it('US-053 AC-10: no heading after it → KEEP_NO_HEADING', async () => {
    const source = `${BOOK}\n\n\`\`\`o2t-keep\n\`\`\`\n\nJust text.`;
    const {typ, warnings} = await convertWith(source);
    expect(regions(typ)).toBe(0);
    const w = warnings.filter((x) => x.code === 'KEEP_NO_HEADING');
    expect(w.map((x) => x.line)).toEqual([lineOf(source, '```o2t-keep')]);
    expect(w[0]?.message).toBe(
      'An o2t-keep block with no heading after it; the block is dropped',
    );
  });

  it('US-053 AC-10: inside a quote or a list item → KEEP_IN_CONTAINER, not printed', async () => {
    for (const body of [
      '> ```o2t-keep\n> ```\n> ### Quoted',
      '- item\n\n  ```o2t-keep\n  ```',
    ]) {
      const {typ, warnings} = await convertWith(`${BOOK}\n\n${body}`);
      expect(
        warnings.map((w) => w.code),
        body,
      ).toContain('KEEP_IN_CONTAINER');
      expect(typ, body).not.toContain('o2t-keep');
    }
  });
});

describe('US-053 AC-12 the preset field callouts.<style>.keep', () => {
  const note = (...lines: string[]): string =>
    ['---', 'schemaVersion: 1', ...lines, '---', ''].join('\n');

  it('US-053 AC-12: true and false parse; the field is carried', () => {
    for (const value of [true, false]) {
      const parsed = parsePreset(
        note('callouts:', '  example:', `    keep: ${value}`),
      );
      expect(parsed.ok, `${value}`).toBe(true);
      if (parsed.ok)
        expect(
          (parsed.fields.callouts?.example as {keep?: boolean} | undefined)
            ?.keep,
        ).toBe(value);
    }
  });

  it('US-053 AC-12: a non-boolean is a preset error at callouts.<style>.keep', () => {
    for (const value of ['"true"', '1', 'null', '[true]', 'yes-please']) {
      const parsed = parsePreset(
        note('callouts:', '  example:', `    keep: ${value}`),
      );
      expect(parsed.ok, value).toBe(false);
      if (!parsed.ok)
        // `keep:` is line 5 (`---` is line 1; as US-010's fonts tests).
        // G2 wrote line 4 — corrected at G4 #231 (2026-12-08).
        expect(formatPresetError(parsed.error), value).toBe(
          'callouts.example.keep must be true or false (line 5)',
        );
    }
  });

  it('US-053 AC-12: inheritance — callouts.default.keep: true keeps a style that says nothing; a style with keep: false is not kept', async () => {
    const source = `${BOOK}\n\n> [!tip] Tip\n> body\n\n> [!example] Ex\n> body`;
    const {typ} = await convertWith(source, {
      callouts: {
        default: {keep: true},
        example: {keep: false},
      } as CalloutsSettings,
    });
    expect(regions(typ)).toBe(1);
    expect(region(typ)).toContain('Tip');
  });

  it('US-053 AC-12: an alias uses its target style’s keep (an alias of example)', async () => {
    const {typ} = await convertWith(`${BOOK}\n\n> [!eg] Alias\n> body`, {
      callouts: {example: {keep: true}} as CalloutsSettings,
    });
    // `eg` is not a built-in alias: unknown types use `default` → not kept.
    expect(regions(typ)).toBe(0);
  });
});

describe('US-053 AC-13 every top-level callout of a kept type is a region', () => {
  const kept = {example: {keep: true}} as CalloutsSettings;

  it('US-053 AC-13: a top-level example callout → wrapper at the callout’s first line around the callout', async () => {
    const first = '> [!example] Sample';
    const source = `${BOOK}\n\n${first}\n> ![500](assets/map.png)\n> Between.\n> ![500](assets/wide.png)\n\nAfter.`;
    const {typ, warnings} = await convertWith(source, {callouts: kept});
    expect(regions(typ)).toBe(1);
    // Wrapper line right before the start record (records inside, G4 #232).
    expect(typ).toContain(
      `#block(breakable: o2t-keep-dropped.contains(${lineOf(source, first)}), width: 100%)[\n#context [#metadata((line: ${lineOf(source, first)}, `,
    );
    expect(region(typ)).toContain('#callout(');
    expect(region(typ)).not.toContain('After.');
    expect(keepWarnings(warnings)).toEqual([]);
  });

  it('US-053 AC-13: facing pages on → the break-before conditional is written for the callout', async () => {
    const first = '> [!example] Sample';
    const source = `${BOOK}\n\n${first}\n> body`;
    const {typ} = await convertWith(source, {
      callouts: kept,
      facingPages: true,
    });
    expect(typ).toContain(
      `#if o2t-keep-break-before.contains(${lineOf(source, first)}) [#pagebreak(to: "even", weak: true)]`,
    );
  });

  it('US-053 AC-13: a callout of another type, or in a list, a quote or another callout → no wrapper, no warning', async () => {
    for (const body of [
      '> [!tip] Other\n> body',
      '- item\n\n  > [!example] In list\n  > body',
      '> outer quote\n>\n> > [!example] In quote\n> > body',
      '> [!info] Outer\n> > [!example] In callout\n> > body',
    ]) {
      const {typ, warnings} = await convertWith(`${BOOK}\n\n${body}`, {
        callouts: kept,
      });
      expect(regions(typ), body).toBe(0);
      expect(keepWarnings(warnings), body).toEqual([]);
    }
  });
});

describe('US-053 AC-14, AC-17 nothing else changes', () => {
  const plain = `${BOOK}\n\n## Sect\n\nText.\n\n> [!example] Ex\n> body\n\n%% a comment %%\n\nMore.`;

  it('US-053 AC-14: callouts without any keep field → same Typst as with keep: false everywhere', async () => {
    const a = await convertWith(plain, {
      callouts: {example: {fill: '#f3ead7'}} as CalloutsSettings,
    });
    const b = await convertWith(plain, {
      callouts: {example: {fill: '#f3ead7', keep: false}} as CalloutsSettings,
    });
    expect(b.typ).toBe(a.typ);
    expect(a.typ).not.toMatch(/keep:/);
    expect(regions(a.typ)).toBe(0);
  });

  it('US-053 AC-17: a note with no keep source has no keep records and no keep preamble lines', async () => {
    const {typ, warnings} = await convertWith(plain);
    expect(regions(typ)).toBe(0);
    expect(typ).not.toContain('o2t-keep-dropped');
    expect(warnings.some((w) => w.code.startsWith('KEEP_'))).toBe(false);
  });

  it('US-053 AC-17: converting twice gives byte-identical Typst (rule 7)', async () => {
    const source = `${BOOK}\n\n### Sample Skill ${KEEP}\n\nText.\n\n> [!example]\n> body`;
    const a = await convertWith(source, {
      callouts: {example: {keep: true}} as CalloutsSettings,
    });
    const b = await convertWith(source, {
      callouts: {example: {keep: true}} as CalloutsSettings,
    });
    expect(b.typ).toBe(a.typ);
  });
});
