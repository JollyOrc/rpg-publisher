// US-051 AC-1 to AC-6, AC-8 — the `o2t-break` block: read once, never printed,
// its rule merged with the US-025 level rule before the next top-level
// heading, the three warnings, and the guards that hold without the block.
// Source of truth: docs/user-stories/US-051-section-break-from-note-frontmatter.md.
// Test plan: docs/drafts/US-051-test-plan.md. Red until US-051 is implemented
// (G2, 2026-12-05).
import {describe, expect, it} from 'vitest';
import {type ConvertSettings} from '../../src/core/convert';
import {A5_PRINT, SETTINGS, run} from '../support/convert';

type Rule = 'none' | 'page' | 'right' | 'left';
type Rules = Partial<Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6', Rule>>;

const convertWith = (source: string, rules: Rules = {}, facingPages = true) =>
  run(source, {
    settings: {
      ...SETTINGS,
      page: {...A5_PRINT, facingPages},
      breakBefore: rules,
    } as ConvertSettings,
  });

const BEFORE = '#metadata(none) <o2t-break-before>';
const AFTER = '#metadata(none) <o2t-break-after>';
const RIGHT = '#pagebreak(to: "odd", weak: true)';
const LEFT = '#pagebreak(to: "even", weak: true)';
const PAGE = '#pagebreak(weak: true)';

/** The block as markdown, at `lines` position; `body` is its only line. */
const block = (body: string, fence = '```'): string =>
  `${fence}o2t-break\n${body}\n${fence}`;

/** The 1-based source line of the block's opening fence. */
const blockLine = (source: string): number =>
  source.split('\n').indexOf('```o2t-break') + 1;

const BOOK = '# Book\n\nIntro text.';

/** The break lines of `typ`, in order. */
const breaks = (typ: string): string[] =>
  typ.split('\n').filter((line) => line.startsWith('#pagebreak('));

describe('US-051 AC-1 the block is read and never printed', () => {
  it('US-051 AC-1: block `right` before an h2 writes the right break lines before the heading, no trace of the block', async () => {
    const source = `${BOOK}\n\n${block('right')}\n\n## Branches\n\nSkill text.`;
    const {typ, warnings} = await convertWith(source);
    expect(breaks(typ)).toEqual([RIGHT]);
    expect(typ.indexOf(BEFORE)).toBeLessThan(typ.indexOf('== Branches'));
    expect(typ.indexOf(AFTER)).toBeLessThan(typ.indexOf('== Branches'));
    expect(typ).not.toMatch(/^(`{3,}|~{3,})o2t-break$/m);
    expect(typ).toContain('== Branches');
    expect(warnings).toEqual([]);
  });

  it('US-051 AC-1: every rule — page, right, left', async () => {
    for (const [body, pagebreak] of [
      ['page', PAGE],
      ['right', RIGHT],
      ['left', LEFT],
    ] as const) {
      const source = `${BOOK}\n\n${block(body)}\n\n## Branches\n\nText.`;
      const {typ} = await convertWith(source);
      expect(breaks(typ), body).toEqual([pagebreak]);
    }
  });

  it('US-051 AC-1: case and blanks in the body do not matter', async () => {
    const source = `${BOOK}\n\n${block('  Right  ')}\n\n## Branches\n\nText.`;
    const {typ, warnings} = await convertWith(source);
    expect(breaks(typ)).toEqual([RIGHT]);
    expect(warnings).toEqual([]);
  });

  it('US-051 AC-1: a tilde fence and a four-backtick fence are the same block', async () => {
    for (const fence of ['~~~', '````']) {
      const source = `${BOOK}\n\n${block('right', fence)}\n\n## Branches\n\nText.`;
      const {typ, warnings} = await convertWith(source);
      expect(breaks(typ), fence).toEqual([RIGHT]);
      expect(typ).not.toMatch(/^(`{3,}|~{3,})o2t-break$/m);
      expect(warnings).toEqual([]);
    }
  });

  it('US-051 AC-1: the block works before every heading level 1 to 6', async () => {
    for (let level = 1; level <= 6; level++) {
      const source = `${block('page')}\n\n${'#'.repeat(level)} Sect\n\nText.`;
      const {typ, warnings} = await convertWith(source);
      expect(breaks(typ), `h${level}`).toEqual([PAGE]);
      expect(warnings, `h${level}`).toEqual([]);
    }
  });
});

describe('US-051 AC-2, AC-3 the merge with the level rule', () => {
  it('US-051 AC-2: level rule h2 page + block right → one odd break (note rule wins the side tie)', async () => {
    const source = `${BOOK}\n\n${block('right')}\n\n## Branches\n\nText.`;
    const {typ} = await convertWith(source, {h2: 'page'});
    expect(breaks(typ)).toEqual([RIGHT]);
  });

  it('US-051 AC-2: level rule h2 right + block page → one odd break (strongest wins)', async () => {
    const source = `${BOOK}\n\n${block('page')}\n\n## Branches\n\nText.`;
    const {typ} = await convertWith(source, {h2: 'right'});
    expect(breaks(typ)).toEqual([RIGHT]);
  });

  it('US-051 AC-2: facing pages off, block right acts as page', async () => {
    const source = `${BOOK}\n\n${block('right')}\n\n## Branches\n\nText.`;
    const {typ} = await convertWith(source, {}, false);
    expect(breaks(typ)).toEqual([PAGE]);
  });

  it('US-051 AC-2: a run of two adjacent headings after one block takes the merged rule, one break', async () => {
    const source = `${BOOK}\n\n${block('right')}\n\n## Sect\n### Sub\n\nText.`;
    const {typ} = await convertWith(source, {h2: 'page', h3: 'none'});
    expect(breaks(typ)).toEqual([RIGHT]);
  });

  it('US-051 AC-3: two blocks, right then left → the first side wins (odd)', async () => {
    const source = `${BOOK}\n\n${block('right')}\n\n${block('left')}\n\n## Branches\n\nText.`;
    const {typ, warnings} = await convertWith(source);
    expect(breaks(typ)).toEqual([RIGHT]);
    expect(warnings).toEqual([]);
  });

  it('US-051 AC-3: two blocks, page then right → right', async () => {
    const source = `${BOOK}\n\n${block('page')}\n\n${block('right')}\n\n## Branches\n\nText.`;
    const {typ} = await convertWith(source);
    expect(breaks(typ)).toEqual([RIGHT]);
  });
});

describe('US-051 AC-4 to AC-6 the warnings', () => {
  it('US-051 AC-4: body `spread` → BREAK_RULE_INVALID at the block line, no break, no trace', async () => {
    const source = `${BOOK}\n\n${block('spread')}\n\n## Branches\n\nText.`;
    const {typ, warnings} = await convertWith(source);
    expect(warnings).toEqual([
      {
        code: 'BREAK_RULE_INVALID',
        message:
          'The o2t-break block says "spread", which is not page, right or left; the block is dropped',
        line: blockLine(source),
      },
    ]);
    expect(breaks(typ)).toEqual([]);
    expect(typ).not.toMatch(/^(`{3,}|~{3,})o2t-break$/m);
    expect(typ).toContain('== Branches');
  });

  it('US-051 AC-5: block at the end with no heading after → BREAK_NO_HEADING, no trace', async () => {
    const source = `${BOOK}\n\n## Branches\n\nText.\n\n${block('right')}`;
    const {typ, warnings} = await convertWith(source);
    expect(warnings).toEqual([
      {
        code: 'BREAK_NO_HEADING',
        message:
          'An o2t-break block with no heading after it; the block is dropped',
        line: blockLine(source),
      },
    ]);
    expect(breaks(typ)).toEqual([]);
    expect(typ).not.toMatch(/^(`{3,}|~{3,})o2t-break$/m);
  });

  it('US-051 AC-6: block inside a quote and inside a callout → BREAK_IN_CONTAINER, not read, not printed', async () => {
    for (const quote of [
      '> ' + block('right').split('\n').join('\n> '),
      '[!note]\n> ' + block('right').split('\n').join('\n> '),
    ]) {
      const source = `${BOOK}\n\n${quote}\n\n## Branches\n\nText.`;
      const {typ, warnings} = await convertWith(source);
      expect(
        warnings.filter((w) => w.code === 'BREAK_IN_CONTAINER'),
      ).toHaveLength(1);
      expect(breaks(typ)).toEqual([]);
      expect(typ).not.toMatch(/^(`{3,}|~{3,})o2t-break$/m);
    }
  });
});

describe('US-051 AC-8 the guards (green today)', () => {
  it('US-051 AC-8: a note without a block has no page break without a level rule', async () => {
    const {typ} = await convertWith(`${BOOK}\n\n## Branches\n\nText.`);
    expect(breaks(typ)).toEqual([]);
  });

  it('US-051 AC-8: an ordinary code block is still printed as code', async () => {
    const source = `${BOOK}\n\n\`\`\`text\nhello\n\`\`\``;
    const {typ, warnings} = await convertWith(source);
    expect(typ).toContain('hello');
    expect(warnings).toEqual([]);
  });

  it('US-051 AC-8: a typst-break frontmatter key alone does nothing in the converter (US-014 drops frontmatter)', async () => {
    const source = `---\ntypst-break: right\n---\n${BOOK}\n\n## Branches\n\nText.`;
    const {typ, warnings} = await convertWith(source);
    expect(breaks(typ)).toEqual([]);
    expect(typ).not.toContain('typst-break');
    expect(warnings).toEqual([]);
  });
});
