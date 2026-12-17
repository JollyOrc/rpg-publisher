/**
 * Tests for RPG Publisher US-022 (#47) AC-1, Compile side: a note's
 * `book-part` property (colophon, glossary or back-notes), carried into the
 * compiled note as an `o2t-book-part` block right before the note's heading,
 * holding the role, exactly as `typst-columns` is carried as `o2t-columns`
 * (US-018 AC-2, SCAR-017: one rule for the compiler keys). The block's
 * reader is Book (rpgp-us-022-book-part-convert.test.ts, SCAR-039, SCAR-040).
 * Synthetic notes only (SCAR-035).
 *
 * Order when a note has several keys (AC-1): o2t-book-part, o2t-break,
 * o2t-keep, o2t-columns, then the injected heading.
 *
 * Source of truth: docs/user-stories/US-022-book-matter-from-notes.md (repo
 * root). Red until US-022 is implemented (G2, 2026-12-17). Tests named
 * "control" describe behaviour that exists today and must stay (green now).
 * Each case runs with Normalise headings on and off (SCAR-019).
 */

import {describe, it} from 'vitest';
import assert from 'node:assert/strict';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';
import type {CompileResult} from '../../plugin/src/compiler.ts';

type Files = Record<string, string>;

const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;
const block = (role: string): string => `\`\`\`o2t-book-part\n${role}\n\`\`\``;
const BAD = (note: string): string =>
  `The property book-part of "${note}.md" must be colophon, glossary or back-notes; not carried`;

function compile(
  files: Files,
  normaliseHeadings: boolean,
  start = 'Book.md',
): CompileResult {
  return new InMemoryVaultCompiler(files, {normaliseHeadings}).compile(start);
}

/** Number of `o2t-book-part` blocks (quote prefixes ignored), by role. */
function roles(content: string): string[] {
  return [
    ...content
      .replace(/^> /gm, '')
      .matchAll(/^(`{3,}|~{3,})o2t-book-part\n([^\n]*)\n\1$/gm),
  ].map((m) => m[2]!);
}

const messages = (r: CompileResult): string[] =>
  r.warningDetails.map((w) => w.message);
const BOOK = '# Book\n\nIntro.\n\n![[Imprint]]\n\nAfter.';

for (const normalise of [false, true]) {
  const tag = `normalise ${normalise}`;

  describe(`RPG Publisher US-022 AC-1 the block before the heading (${tag})`, () => {
    for (const role of ['colophon', 'glossary', 'back-notes']) {
      it(`AC-1: book-part: ${role} writes the block with the role right before the note heading`, () => {
        const r = compile(
          {
            'Book.md': BOOK,
            'Imprint.md': `${FM(`book-part: ${role}`)}Printed text.`,
          },
          normalise,
        );
        assert.deepEqual(roles(r.content), [role], r.content);
        assert.match(
          r.content,
          new RegExp(
            '```o2t-book-part\\n' + role + '\\n```\\n\\n?#{2,} Imprint\\n',
          ),
          r.content,
        );
        assert.deepEqual(messages(r), []);
      });
    }

    for (const [label, written, role] of [
      ['upper case', 'Colophon', 'colophon'],
      ['all capitals', 'GLOSSARY', 'glossary'],
      ['mixed case', 'Back-Notes', 'back-notes'],
      ['trailing blanks in quotes', '"back-notes  "', 'back-notes'],
    ] as Array<[string, string, string]>) {
      it(`AC-1: the value is matched without case and trailing blanks (${label}); the block holds the role in lower case`, () => {
        const r = compile(
          {
            'Book.md': BOOK,
            'Imprint.md': `${FM(`book-part: ${written}`)}Printed text.`,
          },
          normalise,
        );
        assert.deepEqual(roles(r.content), [role], r.content);
        assert.deepEqual(messages(r), []);
      });
    }

    it('AC-1: a note embedded twice carries its block at both places', () => {
      const r = compile(
        {
          'Book.md': '# Book\n\n![[Imprint]]\n\n# Again\n\n![[Imprint]]',
          'Imprint.md': `${FM('book-part: colophon')}Printed text.`,
        },
        normalise,
      );
      assert.deepEqual(roles(r.content), ['colophon', 'colophon'], r.content);
    });

    it('AC-1: without the property nothing is written (control: Imprint stays an ordinary note)', () => {
      const r = compile(
        {'Book.md': BOOK, 'Imprint.md': 'Printed text.'},
        normalise,
      );
      assert.deepEqual(roles(r.content), [], r.content);
      assert.match(r.content, /#{2,} Imprint\n/);
      assert.deepEqual(messages(r), []);
    });

    it('AC-1: the property never reaches the output frontmatter', () => {
      const r = compile(
        {
          'Book.md': `${FM('book-part: colophon')}# Book\n\nText.`,
        },
        normalise,
      );
      const front = /^---\n([\s\S]*?)\n---\n/.exec(r.content)?.[1] ?? '';
      assert.ok(!front.includes('book-part'), r.content);
    });
  });

  describe(`RPG Publisher US-022 AC-1 values that are not roles (${tag})`, () => {
    for (const [label, lines] of [
      ['an empty value', ['book-part:']],
      ['an unknown word', ['book-part: chapter']],
      ['a YAML boolean', ['book-part: true']],
      ['a number', ['book-part: 2']],
      ['a list', ['book-part: [colophon]']],
      ['two roles in one text', ['book-part: "colophon glossary"']],
    ] as Array<[string, string[]]>) {
      it(`AC-1: ${label} warns at the note's first line, with the story's words, and writes nothing`, () => {
        const r = compile(
          {
            'Book.md': BOOK,
            'Imprint.md': `${FM(...lines)}Printed text.`,
          },
          normalise,
        );
        assert.deepEqual(roles(r.content), [], r.content);
        assert.deepEqual(messages(r), [BAD('Imprint')]);
        assert.equal(r.warningDetails[0]!.file, 'Imprint.md');
        assert.equal(r.warningDetails[0]!.line, lines.length + 3);
      });
    }
  });

  describe(`RPG Publisher US-022 AC-1 quotes, sections, the other blocks (${tag})`, () => {
    it('AC-1: a note embedded as a quote carries no role and no warning', () => {
      const r = compile(
        {
          'Book.md': '# Book\n\n> ![[Imprint]]',
          'Imprint.md': `${FM('book-part: colophon')}Quoted text.`,
        },
        normalise,
      );
      assert.deepEqual(roles(r.content), [], r.content);
      assert.deepEqual(messages(r), []);
    });

    it('AC-1: a section embed (![[Imprint#Credits]]) carries no role and no warning', () => {
      const r = compile(
        {
          'Book.md': '# Book\n\n![[Imprint#Credits]]',
          'Imprint.md': `${FM('book-part: colophon')}# Imprint\n\nPrinted.\n\n## Credits\n\nAll of us.\n`,
        },
        normalise,
      );
      assert.deepEqual(roles(r.content), [], r.content);
      assert.deepEqual(messages(r), []);
    });

    it('AC-1: the starting note has no note-name heading: the property warns in the story words and writes nothing', () => {
      const r = compile(
        {'Book.md': `${FM('book-part: colophon')}# Book\n\nText.\n`},
        normalise,
      );
      assert.deepEqual(roles(r.content), [], r.content);
      assert.deepEqual(messages(r), [
        'The property book-part of "Book.md" has no heading to give the role; not carried',
      ]);
    });

    it('AC-1: with typst-break, typst-keep and typst-columns the order is o2t-book-part, break, keep, columns, heading', () => {
      const r = compile(
        {
          'Book.md': BOOK,
          'Imprint.md': `${FM('typst-columns: true', 'typst-keep: true', 'typst-break: right', 'book-part: glossary')}Printed text.`,
        },
        normalise,
      );
      const at = (needle: string): number => r.content.indexOf(needle);
      for (const n of [
        '```o2t-book-part',
        '```o2t-break',
        '```o2t-keep',
        '```o2t-columns',
        '## Imprint',
      ])
        assert.ok(at(n) >= 0, `${n}\n${r.content}`);
      assert.ok(at('```o2t-book-part') < at('```o2t-break'), r.content);
      assert.ok(at('```o2t-break') < at('```o2t-keep'), r.content);
      assert.ok(at('```o2t-keep') < at('```o2t-columns'), r.content);
      assert.ok(at('```o2t-columns') < at('## Imprint'), r.content);
    });

    it('AC-1: book-part alone gives no o2t-keep, o2t-break or o2t-columns', () => {
      const r = compile(
        {
          'Book.md': BOOK,
          'Imprint.md': `${FM('book-part: colophon')}Printed text.`,
        },
        normalise,
      );
      for (const other of ['o2t-keep', 'o2t-break', 'o2t-columns'])
        assert.ok(!r.content.includes(other), r.content);
    });

    it('AC-1 control: a vault without book-part has no o2t-book-part block, and typst-columns still writes its block', () => {
      const r = compile(
        {
          'Book.md': BOOK,
          'Imprint.md': `${FM('typst-columns: true')}Printed text.`,
        },
        normalise,
      );
      assert.deepEqual(roles(r.content), [], r.content);
      assert.ok(r.content.includes('```o2t-columns'), r.content);
    });
  });
}
