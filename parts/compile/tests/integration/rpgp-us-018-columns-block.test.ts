/**
 * Tests for RPG Publisher US-018 (#40) AC-2, Compile side: a note's
 * `typst-columns` property carried into the compiled note as an
 * `o2t-columns` block, exactly as `typst-keep` is carried as `o2t-keep`
 * (US-9.9, SCAR-017: one rule for the compiler keys). The block's reader is
 * Book (rpgp-us-018-columns-convert.test.ts, SCAR-040).
 * Synthetic notes only (SCAR-035).
 *
 * Expected order when a note has several keys: o2t-break, o2t-keep,
 * o2t-columns, then the injected heading.
 *
 * Source of truth: docs/user-stories/US-018-two-column-sections.md (repo root).
 * Red until US-018 is implemented (G2, 2026-12-15); the guards at the end are
 * green today and must stay green.
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {CompileResult} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;
const COLUMNS = '```o2t-columns\n```';
const KEEP = '```o2t-keep\n```';
const NOT_BOOL = (note: string): string =>
  `The property typst-columns of "${note}.md" must be true or false; not carried`;
const NO_HEADING = (note: string): string =>
  `The property typst-columns of "${note}.md" has no heading to set in columns; not carried`;

function compile(
  files: Files,
  options: Record<string, unknown> = {},
  start = 'index.md',
): CompileResult {
  return new InMemoryVaultCompiler(files, {
    normaliseHeadings: true,
    ...options,
  }).compile(start);
}

/** Number of `o2t-columns` blocks in the output (quote prefixes ignored). */
function blocks(content: string): number {
  return (
    content.replace(/^> /gm, '').match(/^(`{3,}|~{3,})o2t-columns\n\1$/gm)
      ?.length ?? 0
  );
}

const messages = (r: CompileResult): string[] =>
  r.warningDetails.map((w) => w.message);

describe('RPG Publisher US-018 AC-2 values', () => {
  for (const [label, lines] of [
    ['"true" quoted', ['typst-columns: "true"']],
    ['yes', ['typst-columns: yes']],
    ['2', ['typst-columns: 2']],
    ['[true]', ['typst-columns: [true]']],
  ] as Array<[string, string[]]>) {
    it(`AC-2: ${label} warns at the note's first line and carries nothing`, () => {
      const r = compile({
        'index.md': '# Book\n\n![[Harbour Rules]]',
        'Harbour Rules.md': `${FM(...lines)}Text.`,
      });
      assert.equal(blocks(r.content), 0, r.content);
      assert.deepEqual(messages(r), [NOT_BOOL('Harbour Rules')]);
      assert.equal(r.warningDetails[0]!.file, 'Harbour Rules.md');
      assert.equal(r.warningDetails[0]!.line, lines.length + 3);
    });
  }

  for (const value of ['false', 'null', '']) {
    it(`AC-2: "${value}" gives no block and no warning`, () => {
      const r = compile({
        'index.md': '# Book\n\n![[Harbour Rules]]',
        'Harbour Rules.md': `${FM(`typst-columns: ${value}`)}Text.`,
      });
      assert.equal(blocks(r.content), 0, r.content);
      assert.deepEqual(messages(r), []);
    });
  }
});

describe('RPG Publisher US-018 AC-2 the block before the injected heading', () => {
  it('AC-2: whole-note embed — the block comes right before the note heading', () => {
    const r = compile({
      'index.md': '# Book\n\nIntro.\n\n![[Harbour Rules]]\n\nAfter.',
      'Harbour Rules.md': `${FM('typst-columns: true')}Text.`,
    });
    assert.equal(blocks(r.content), 1, r.content);
    assert.ok(
      r.content.includes(`${COLUMNS}\n\n## Harbour Rules\nText.`) ||
        r.content.includes(`${COLUMNS}\n## Harbour Rules\nText.`),
      r.content,
    );
    assert.deepEqual(messages(r), []);
  });

  it('AC-2: a section embed carries the block before the section heading', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Harbour Rules#Moves]]',
      'Harbour Rules.md': `${FM('typst-columns: true')}# Harbour Rules\n\n## Moves\n\nMove text.\n\n## Other\n\nO.`,
    });
    assert.equal(blocks(r.content), 1, r.content);
    assert.ok(r.content.indexOf(COLUMNS) < r.content.indexOf('Moves'), r.content);
  });

  it('AC-2: with typst-break and typst-keep — o2t-break, o2t-keep, o2t-columns, then the heading', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Harbour Rules]]',
      'Harbour Rules.md': `${FM('typst-break: right', 'typst-keep: true', 'typst-columns: true')}Text.`,
    });
    const at = (needle: string): number => r.content.indexOf(needle);
    assert.ok(at('```o2t-break') >= 0, r.content);
    assert.ok(at('```o2t-break') < at(KEEP), r.content);
    assert.ok(at(KEEP) < at(COLUMNS), r.content);
    assert.ok(at(COLUMNS) < at('## Harbour Rules'), r.content);
  });

  it('AC-2: typst-columns alone gives no o2t-keep and no o2t-break', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Harbour Rules]]',
      'Harbour Rules.md': `${FM('typst-columns: true')}Text.`,
    });
    assert.ok(!r.content.includes('o2t-keep'), r.content);
    assert.ok(!r.content.includes('o2t-break'), r.content);
  });

  it('AC-2: a note embedded twice carries its block at both places', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Harbour Rules]]\n\n# Again\n\n![[Harbour Rules]]',
      'Harbour Rules.md': `${FM('typst-columns: true')}Text.`,
    });
    assert.equal(blocks(r.content), 2, r.content);
  });
});

describe('RPG Publisher US-018 AC-2 quoted embeds and the starting note', () => {
  it('AC-2: a whole note embedded in a quote gets no block, no warning', () => {
    const r = compile({
      'index.md': '# Book\n\n> ![[Harbour Rules]]',
      'Harbour Rules.md': `${FM('typst-columns: true')}Quoted text.`,
    });
    assert.equal(blocks(r.content), 0, r.content);
    assert.deepEqual(messages(r), []);
  });

  it('AC-2: a starting note whose text does not begin with a heading warns and carries nothing', () => {
    const r = compile({
      'index.md': `${FM('typst-columns: true')}Plain text first.\n\n## Later`,
    });
    assert.equal(blocks(r.content), 0, r.content);
    assert.deepEqual(messages(r), [NO_HEADING('index')]);
  });

  it('AC-2: a starting note that begins with a heading is carried, no warning', () => {
    const r = compile({
      'index.md': `${FM('typst-columns: true')}# Book\n\nText.`,
    });
    assert.equal(blocks(r.content), 1, r.content);
    assert.deepEqual(messages(r), []);
  });
});

describe('RPG Publisher US-018 AC-9 guards (green today)', () => {
  it('AC-9: typst-columns never reaches the output frontmatter', () => {
    const r = compile({
      'index.md': `${FM('typst-columns: true')}# Book\n\nText.`,
    });
    const front = /^---\n([\s\S]*?)\n---\n/.exec(r.content)?.[1] ?? '';
    assert.ok(!front.includes('typst-columns'), r.content);
  });

  it('AC-9: a vault without typst-columns has no o2t-columns block', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Harbour Rules]]',
      'Harbour Rules.md': `${FM('typst-keep: true')}Text.`,
    });
    assert.equal(blocks(r.content), 0, r.content);
  });
});
