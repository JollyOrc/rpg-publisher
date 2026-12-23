// US-053 AC-20 item 1 and item 6, AC-21 (RPG Publisher #116): every source of
// a keep region writes the pre record that the last check reads. The last
// check applies the fit test to "every forced break still standing"; a break
// has a pre record only if the emitter wrote one, so a source that writes none
// would never be checked (SCAR-017). Each of the five sources of AC-21 is
// converted on its own with facing pages on and off, and the written Typst is
// read: one `<o2t-keep-pre>` record directly before the break line of the
// region's opener line, with the region's start and end records on the same
// line; none without facing pages. The fifth source, the exported note's own
// `typst-keep: true`, is read alone: it keeps the first top-level heading's
// section, so it cannot share a book with the others (US-053 AC-21; the one
// top-level heading of those books holds the whole book). Also: the pair of
// RPG Publisher US-017 (`keepWithPrevious`) and a region inside a column
// stretch (US-018 D2) write none (AC-20 item 6).
//
// All tests here pass today and must stay green after #116: they state what
// the emitter must keep doing (nothing is red). Invented text only (SCAR-035).
// Source of truth: parts/book/docs/user-stories/US-053-keep-together-reliably.md.
import {afterAll, describe, expect, it} from 'vitest';
import {convertBook, disposeBookCompiler} from '../support/book';

afterAll(() => disposeBookCompiler());

const PRE =
  /^#context \[#metadata\(\(line: (\d+), \.\.o2t-keep-pos\(\)\)\) <o2t-keep-pre>\]$/;
const BREAK =
  /^#if o2t-keep-break-before\.contains\((\d+)\) \[#pagebreak\(to: "even", weak: true\)\]$/;

/** The 1-based line of the first line of `source` that starts with `prefix`. */
const lineOf = (source: string, prefix: string): number =>
  source.split('\n').findIndex((l) => l.startsWith(prefix)) + 1;

interface Source {
  name: string;
  source: string;
  /** The opener line of the region, as the story's examples count it. */
  line: number;
  extra?: object;
  noteKeep?: boolean;
}

const callout =
  '# Book\n\nIntro text.\n\n> [!example] Lantern Drill\n> Text.\n';
const marker =
  '# Book\n\nIntro text.\n\n%% keep %%\n\nKept words.\n\n%% /keep %%\n\nAfter.\n';
const heading =
  '# Book\n\nIntro text.\n\n### Lantern Drill %% keep %%\n\nKept words.\n';
const oblock =
  '# Book\n\nIntro text.\n\n```o2t-keep\n```\n\n### Lantern Drill\n\nKept words.\n';
const noteKey = '# Book\n\nIntro text.\n\n## Lantern Drill\n\nKept words.\n';

const SOURCES: readonly Source[] = [
  {
    name: 'a kept callout type (`callouts.default.keep`)',
    source: callout,
    line: lineOf(callout, '> [!example]'),
    extra: {callouts: {default: {keep: true}}},
  },
  {
    name: 'marker lines `%% keep %%` … `%% /keep %%`',
    source: marker,
    line: lineOf(marker, '%% keep %%'),
  },
  {
    name: 'a heading marker (`### Heading %% keep %%`)',
    source: heading,
    line: lineOf(heading, '### Lantern Drill'),
  },
  {
    name: 'an `o2t-keep` block',
    source: oblock,
    line: lineOf(oblock, '```o2t-keep'),
  },
  {
    name: 'the exported note’s own `typst-keep: true` (alone: it keeps the first top-level heading’s section)',
    source: noteKey,
    line: lineOf(noteKey, '# Book'),
    noteKeep: true,
  },
];

/** The lines of the Typst that carry the record `label`, as `line:` values. */
const recordLines = (typ: string, label: string): number[] =>
  typ
    .split('\n')
    .filter((l) => l.includes(`<${label}>`))
    .map((l) => Number(/line: (\d+)/.exec(l)?.[1]));

describe('US-053 AC-20 item 1, AC-21: every source of a region writes its pre record (facing pages)', () => {
  for (const s of SOURCES) {
    it(`AC-21: ${s.name}: one pre record before the break line of the opener line, start and end records on the same line`, async () => {
      const {typ} = await convertBook(s.source, {
        facingPages: true,
        ...(s.extra === undefined ? {} : {extra: s.extra as never}),
        ...(s.noteKeep === true ? {noteKeep: true} : {}),
      });
      const lines = typ.split('\n');
      const brk = lines.findIndex((l) => BREAK.test(l));
      expect(brk, `no break line in\n${typ}`).toBeGreaterThan(0);
      expect(Number(BREAK.exec(lines[brk] as string)?.[1])).toBe(s.line);
      const pre = PRE.exec(lines[brk - 1] as string);
      expect(
        pre,
        `the line before the break line: ${lines[brk - 1]}`,
      ).not.toBeNull();
      expect(Number(pre?.[1])).toBe(s.line);
      expect(recordLines(typ, 'o2t-keep-pre')).toEqual([s.line]);
      expect(recordLines(typ, 'o2t-keep-start')).toEqual([s.line]);
      expect(recordLines(typ, 'o2t-keep-end')).toEqual([s.line]);
    });

    it(`AC-20 item 6 (control): ${s.name}: without facing pages no pre record and no break line are written, the start and end records still are`, async () => {
      const {typ} = await convertBook(s.source, {
        facingPages: false,
        ...(s.extra === undefined ? {} : {extra: s.extra as never}),
        ...(s.noteKeep === true ? {noteKeep: true} : {}),
      });
      expect(typ).not.toContain('<o2t-keep-pre>');
      expect(typ).not.toContain('o2t-keep-break-before.contains');
      expect(recordLines(typ, 'o2t-keep-start')).toEqual([s.line]);
    });
  }

  it('AC-21 (control): the typst-keep source is the first top-level heading’s section only — a second top-level heading has no region', async () => {
    const two = '# Book\n\nIntro text.\n\n# Second\n\nMore.\n';
    const {typ} = await convertBook(two, {facingPages: true, noteKeep: true});
    expect(recordLines(typ, 'o2t-keep-pre')).toEqual([1]);
  });

  it('AC-20 item 6 (control): a region inside a column stretch is a column break, with no pre record', async () => {
    const source =
      '# Book\n\nIntro.\n\n## Cols %% columns %%\n\n%% keep %%\n\nIn column.\n\n%% /keep %%\n\nTail.\n';
    const {typ} = await convertBook(source, {facingPages: true});
    expect(typ).not.toContain('<o2t-keep-pre>');
    expect(typ).toContain('#colbreak(weak: true)');
    expect(typ).toContain('column: true');
  });
});
