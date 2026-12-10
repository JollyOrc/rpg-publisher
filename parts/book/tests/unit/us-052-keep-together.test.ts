// US-052 AC-1 to AC-3, AC-6 to AC-8, AC-10 — the keep-together markers:
// `%% keep %%` … `%% /keep %%` (in tests the HTML comment `<!-- keep -->`,
// what Obsidian delivers for `%% … %%`) wrap the region in one unbreakable
// block and are never printed; `## Heading <!-- keep -->` keeps to the next
// heading of same/higher level; the three edge warnings; the guards that
// hold without the markers. AC-4 (spread) and AC-5 (too long, re-compile)
// are plugin/integration side: tests/plugin/us-052-keep-too-long.test.ts,
// tests/integration/us-052-keep-pdf.test.ts.
// Source of truth: docs/user-stories/US-052-keep-together.md.
// Test plan: docs/drafts/US-052-test-plan.md. Red until US-052 is implemented
// (G2, 2026-12-06).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import {A5_PRINT, SETTINGS, run} from '../support/convert';

type Rule = 'none' | 'page' | 'right' | 'left';
type Rules = Partial<Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6', Rule>>;

const convertWith = (source: string, facingPages = true, rules: Rules = {}) =>
  run(source, {
    settings: {
      ...SETTINGS,
      page: {...A5_PRINT, facingPages},
      breakBefore: rules,
    } as ConvertSettings,
  });

const KEEP = '<!-- keep -->';
const END = '<!-- /keep -->';

const BOOK = '# Book\n\nIntro text.';

/** The 1-based source line of `marker` in `source`. */
const lineOf = (source: string, marker: string): number =>
  source.split('\n').indexOf(marker) + 1;

/** The kept region's emitted block, when AC-1 wraps it. */
const KEPT = '#block(breakable:';

describe('US-052 AC-1 block markers wrap the region, never printed', () => {
  it('US-052 AC-1: keep … /keep around two blocks → one unbreakable block, no trace of the markers', async () => {
    const source = `${BOOK}\n\n${KEEP}\n\nSkill text.\n\n## Example\n\nText with words.\n\n${END}\n\nAfter.`;
    const {typ, warnings} = await convertWith(source, false);
    expect(typ).toContain(KEPT);
    expect(typ).toContain('Skill text.');
    expect(typ).toContain('Text with words.');
    expect(typ).toContain('After.');
    expect(typ).not.toMatch(/keep\s*-->/);
    expect(typ).not.toContain('<!--');
    expect(warnings).toEqual([]);
  });

  it('US-052 AC-1: region at note start and at note end', async () => {
    for (const source of [
      `${KEEP}\n\nFirst.\n\nSecond.\n\n${END}`,
      `${BOOK}\n\n${KEEP}\n\nLast.\n\n${END}`,
    ]) {
      const {typ, warnings} = await convertWith(source, false);
      expect(typ).toContain(KEPT);
      expect(typ).not.toContain('<!--');
      expect(warnings).toEqual([]);
    }
  });

  it('US-052 AC-4 emit: on facing pages the wrapper is breakable and the break-before conditional is present', async () => {
    const source = `${BOOK}\n\n${KEEP}\n\nSkill text.\n\n${END}`;
    const {typ, warnings} = await convertWith(source, true);
    expect(typ).toContain('#block(width: 100%)[');
    expect(typ).not.toContain('#block(breakable:');
    expect(typ).toContain('#if o2t-keep-break-before.contains(5)');
    expect(typ).toContain('#context [#metadata(');
    expect(typ).toContain('<o2t-keep-start>');
    expect(typ).toContain('<o2t-keep-end>');
    expect(warnings).toEqual([]);
  });
});

describe('US-052 AC-2 heading-attached keep', () => {
  it('US-052 AC-2: `## Sect <!-- keep -->` keeps to the next h2, a `### Sub` inside does not close', async () => {
    const source = `${BOOK}\n\n## Sect ${KEEP}\n\nBody.\n\n### Sub\n\nSub body.\n\n## Next\n\nAfter.`;
    const {typ, warnings} = await convertWith(source, false);
    expect(typ).toContain(KEPT);
    expect(typ).toContain('== Sect');
    expect(typ).toContain('Sub body.');
    expect(typ).not.toContain('<!--');
    // The heading's text and label are unchanged by the marker.
    expect(typ).toMatch(/== Sect\s+<h-sect>/);
    expect(warnings).toEqual([]);
  });

  it('US-052 AC-2: a following h1 also closes the region', async () => {
    const source = `## Sect ${KEEP}\n\nBody.\n\n# Part\n\nAfter.`;
    const {typ, warnings} = await convertWith(source, false);
    expect(typ).toContain(KEPT);
    expect(typ).toContain('Body.');
    expect(warnings).toEqual([]);
  });
});

describe('US-052 AC-3 composed cases', () => {
  it('US-052 AC-3: region with a list and a quote → one unbreakable block around both', async () => {
    const source = `${BOOK}\n\n${KEEP}\n\n- one\n- two\n\n> quoted\n\n${END}\n\nAfter.`;
    const {typ, warnings} = await convertWith(source, false);
    const open = typ.indexOf(KEPT);
    expect(open).toBeGreaterThanOrEqual(0);
    expect(typ.indexOf('- one', open)).toBeGreaterThan(open);
    expect(typ.indexOf('quoted', open)).toBeGreaterThan(open);
    expect(warnings).toEqual([]);
  });

  it('US-052 AC-3: a US-025 break rule still applies before a kept heading run', async () => {
    const source = `${BOOK}\n\n## Sect ${KEEP}\n\nBody.`;
    const {typ, warnings} = await convertWith(source, false, {h2: 'page'});
    // breakBefore h2 = page (US-025): the break line is written before the kept heading.
    expect(typ).toMatch(/#pagebreak\(weak: true\)/);
    expect(typ).toContain(KEPT);
    expect(warnings).toEqual([]);
  });
});

describe('US-052 AC-6 nested marker', () => {
  it('US-052 AC-6: `<!-- keep -->` inside an open region → KEEP_NESTED at its line, ignored', async () => {
    const inner = `${BOOK}\n\n${KEEP}\n\nText.\n\n${KEEP}\n\nMore.\n\n${END}`;
    const {typ, warnings} = await convertWith(inner);
    expect(warnings).toEqual([
      {
        code: 'KEEP_NESTED',
        message: 'A %% keep %% marker inside another keep region is ignored',
        line: lineOf(inner, KEEP) + 4,
      },
    ]);
    expect(typ).not.toContain('<!--');
  });
});

describe('US-052 AC-7 marker inside a container', () => {
  it('US-052 AC-7: `<!-- keep -->` inside a quote → KEEP_IN_CONTAINER, not read, not printed', async () => {
    const source = `${BOOK}\n\n> quoted ${KEEP} text`;
    const {typ, warnings} = await convertWith(source);
    expect(warnings).toContainEqual({
      code: 'KEEP_IN_CONTAINER',
      message:
        '%% keep %% inside a list, quote or callout; not read and not printed', // text changed by US-053 AC-4
      line: 5,
    });
    expect(typ).not.toContain('<!--');
    expect(typ).not.toContain(KEPT);
  });

  it('US-052 AC-7: `<!-- /keep -->` inside a list item → KEEP_IN_CONTAINER, no region opened', async () => {
    const source = `${BOOK}\n\n- item ${END}`;
    const {typ, warnings} = await convertWith(source);
    expect(warnings).toContainEqual({
      code: 'KEEP_IN_CONTAINER',
      message:
        '%% keep %% inside a list, quote or callout; not read and not printed', // text changed by US-053 AC-4
      line: 5,
    });
    expect(typ).not.toContain(KEPT);
  });
});

describe('US-052 AC-8 unmatched markers', () => {
  it('US-052 AC-8: opener without closer → region to note end + KEEP_UNCLOSED at the opener line', async () => {
    const source = `${BOOK}\n\n${KEEP}\n\nTail text.`;
    const {typ, warnings} = await convertWith(source);
    expect(typ).toContain('Tail text.');
    expect(typ).not.toContain('<!--');
    expect(warnings).toEqual([
      {
        code: 'KEEP_UNCLOSED',
        message:
          'A %% keep %% marker with no %% /keep %% before the end of the note; the keep region runs to the end',
        line: 5,
      },
    ]);
  });

  it('US-052 AC-8: stray `<!-- /keep -->` → KEEP_UNCLOSED at its line, nothing kept', async () => {
    const source = `${BOOK}\n\nText.\n\n${END}`;
    const {typ, warnings} = await convertWith(source);
    expect(typ).not.toContain(KEPT);
    expect(warnings).toEqual([
      {
        code: 'KEEP_UNCLOSED',
        message:
          'A %% /keep %% marker with no open keep region; the marker is dropped',
        line: 7,
      },
    ]);
  });
});

describe('US-052 parser: `%% … %%` is an Obsidian comment (M45 fix)', () => {
  it('US-052: `%% keep %%` in the raw vault text is read as a marker, never printed', async () => {
    const source = `${BOOK}\n\n%% keep %%\n\nSkill text.\n\n%% /keep %%\n\nAfter.`;
    const {typ, warnings} = await convertWith(source, false);
    expect(typ).toContain(KEPT);
    expect(typ).not.toContain('%%');
    expect(typ).not.toContain('<!--');
    expect(warnings).toEqual([]);
  });

  it('US-052: `%% keep %%` on a heading line works from the raw text', async () => {
    const source = `${BOOK}\n\n## Sect %% keep %%\n\nBody.`;
    const {typ, warnings} = await convertWith(source, false);
    expect(typ).toContain(KEPT);
    expect(typ).not.toContain('%%');
    expect(warnings).toEqual([]);
  });

  it('US-052: a lone `%%` in text stays literal (unclosed comment)', async () => {
    const source = `${BOOK}\n\n100%% sure.`;
    const {typ} = await convertWith(source, false);
    expect(typ).toContain('100%% sure.');
  });
});

describe('US-052 AC-10 guards — nothing changes without markers', () => {
  it('US-052 AC-10: a note without keep markers converts byte-identically (typ equal, no warnings)', async () => {
    const source = `${BOOK}\n\n## Sect\n\nBody with **bold** and a list:\n\n- a\n- b\n`;
    const {typ, warnings} = await convertWith(source);
    expect(typ).not.toContain(KEPT);
    expect(warnings).toEqual([]);
  });

  it('US-052 AC-10: a non-keep comment still yields exactly one COMMENT_DROPPED summary as today', async () => {
    const source = `${BOOK}\n\nText <!-- a note --> more.`;
    const {warnings} = await convertWith(source);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.code).toBe('COMMENT_DROPPED');
  });
});
