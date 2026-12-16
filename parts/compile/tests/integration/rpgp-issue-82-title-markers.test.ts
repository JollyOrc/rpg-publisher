/**
 * Tests for RPG Publisher US-018 AC-10 (#82), Compile side: the title line
 * written in place of an embedded note's opening heading keeps the markers
 * Book reads. Book's side: rpgp-issue-82-marked-links.test.ts (parts/book)
 * and tests/integration/issue-82-title-markers.test.ts (both together).
 * Synthetic notes only (SCAR-035).
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {CompileResult} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const compile = (files: Files, normaliseHeadings = true): CompileResult =>
  new InMemoryVaultCompiler(files, {normaliseHeadings}).compile('index.md');

/** The heading lines of the output, in order. */
const headings = (r: CompileResult): string[] =>
  r.content.split('\n').filter((line) => /^#{1,6} /.test(line));

const MARKERS = [
  '%% columns %%',
  '%%columns%%',
  '%% Columns %%',
  '<!-- columns -->',
  '%% keep %%',
  '%% /keep %%',
  '%% images page %%',
  '%% images %%',
  '%% /images %%',
  '%% spread %%',
  '%% chapter-marginalia: Watch %%',
];

describe('RPG Publisher US-018 AC-10 the opening heading of an embedded note', () => {
  for (const marker of MARKERS) {
    for (const level of ['#', '##']) {
      for (const normalise of [true, false]) {
        it(`keeps "${marker}" of a ${level} heading, normalise ${normalise}`, () => {
          const r = compile(
            {
              'index.md': '# Book\n\n![[Ch]]',
              'Ch.md': `${level} Harbour ${marker}\n\nProse.`,
            },
            normalise,
          );
          assert.deepEqual(headings(r), ['# Book', `## Ch ${marker}`]);
          assert.deepEqual(r.warningDetails, []);
        });
      }
    }
  }

  for (const normalise of [true, false]) {
    it(`keeps several markers in order, also in the middle, normalise ${normalise}`, () => {
      const r = compile(
        {
          'index.md': '# Book\n\n![[Ch]]',
          'Ch.md': '# Har %% keep %% bour %% todo %% <!-- columns -->\n\nProse.',
        },
        normalise,
      );
      assert.deepEqual(headings(r), [
        '# Book',
        '## Ch %% keep %% <!-- columns -->',
      ]);
    });

    it(`drops other comments and code, normalise ${normalise}`, () => {
      for (const text of [
        '%% todo: columns %%',
        '%% keeper %%',
        '%% imagesque %%',
        '%% spreads %%',
        '<!-- note -->',
        '%% ![[Other]] %%',
        '`%% columns %%`',
        '%% columns',
      ]) {
        const r = compile(
          {
            'index.md': '# Book\n\n![[Ch]]',
            'Ch.md': `# Harbour ${text}\n\nProse.`,
            'Other.md': 'x',
          },
          normalise,
        );
        assert.deepEqual(headings(r).slice(0, 2), ['# Book', '## Ch'], text);
      }
    });
  }

  it('nested notes and a note that only embeds another one', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Part]]\n\n![[Wrap]]',
      'Part.md': '# Part one %% keep %%\n\n![[Ch]]',
      'Wrap.md': '![[Ch]]',
      'Ch.md': '# Harbour %% columns %%\n\nProse.\n\n## Pier %% keep %%\n\nMore.',
    });
    assert.deepEqual(headings(r), [
      '# Book',
      '## Part %% keep %%',
      '### Ch %% columns %%',
      '#### Pier %% keep %%',
      '## Ch %% columns %%',
      '### Pier %% keep %%',
    ]);
  });

  it('markdown embeds too', () => {
    const r = compile({
      'index.md': '# Book\n\n![](Ch.md)',
      'Ch.md': '# Harbour %% columns %%\n\nProse.',
    });
    assert.deepEqual(headings(r), ['# Book', '## Ch %% columns %%']);
  });

  it('a picture of a misplaced chapter declaration is still a portable link', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Ch]]',
      'Ch.md':
        '# Harbour %% chapter-marginalia: A ![[lamp.svg]] %%\n\nProse.',
      'lamp.svg': '<svg/>',
    });
    assert.match(
      headings(r)[1]!,
      /^## Ch %% chapter-marginalia: A !\[[^\]]*\]\(assets\/lamp\.svg\) %%$/,
    );
  });

  it('guards: preamble, quoted and starting notes are as before', () => {
    const ch = '# Harbour %% columns %%\n\nProse.';
    assert.deepEqual(
      headings(compile({'index.md': '# Book\n\n![[Ch]]', 'Ch.md': `Intro.\n\n${ch}`})),
      ['# Book', '## Ch', '### Harbour %% columns %%'],
    );
    assert.match(
      compile({'index.md': '# Book\n\n> ![[Ch]]', 'Ch.md': ch}).content,
      /> \*\*Ch\*\*\n>\n> # Harbour %% columns %%/,
    );
    assert.deepEqual(headings(compile({'index.md': ch})), [
      '# Harbour %% columns %%',
    ]);
  });

  it('with the property on the same note: the block and the marker', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Ch]]',
      'Ch.md':
        '---\ntypst-columns: true\n---\n# Harbour %% columns %%\n\nProse.',
    });
    assert.match(
      r.content,
      /```o2t-columns\n```\n\n## Ch %% columns %%/,
    );
  });

  it('a section embed of a title inside the embedded note still finds it', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Part#Ch]]',
      'Part.md': '# Part\n\n![[Ch]]',
      'Ch.md': '# Harbour %% columns %%\n\nProse.',
    });
    assert.deepEqual(headings(r), ['# Book', '## Ch %% columns %%']);
    assert.deepEqual(r.warningDetails, []);
  });

  it('also when a note only embeds that section', () => {
    const r = compile({
      'index.md': '# Book\n\n![[Wrap]]',
      'Wrap.md': '![[Part#Ch]]',
      'Part.md': '# Part\n\n![[Ch]]',
      'Ch.md': '# Harbour %% columns %%\n\nProse.',
    });
    assert.deepEqual(headings(r), ['# Book', '## Ch %% columns %%']);
    assert.deepEqual(r.warningDetails, []);
    assert.ok(!r.content.includes('__v'), r.content);
  });

  it('links to the note carry the title as written, with a plain label', () => {
    const r = compile({
      'index.md': '# Book\n\n[[Ch]]\n\n![[Ch]]',
      'Ch.md': '# Harbour %% columns %%\n\nProse.',
    });
    assert.ok(
      r.content.includes('[Ch](#Ch%20%25%25%20columns%20%25%25)'),
      r.content,
    );
  });

  it('a title that differs from another only in its marker gets its parents', () => {
    const r = compile({
      'index.md':
        '# Book\n\n[[sub/Ch|there]]\n\n## North\n\n### Ch\n\nA.\n\n## South\n\n![[sub/Ch]]',
      'sub/Ch.md': '# Harbour %% columns %%\n\nProse.',
    });
    assert.ok(
      r.content.includes('[there](#South#Ch%20%25%25%20columns%20%25%25)'),
      r.content,
    );
  });
});
