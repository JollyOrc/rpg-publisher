/**
 * Tests for RPG Publisher US-021 (#49, #100) AC-9, Compile side: a chapter
 * note's `chapter-marginalia` property is carried as an `o2t-marginalia`
 * block right before its own heading, whatever level Compile shifts that
 * heading to (H2, H3 and H4 below), so that Book, which reads the block
 * (SCAR-040), uses it at level 1 to 3 and warns at level 4 to 6. The block's
 * reader is in parts/book/tests/unit/rpgp-issue-100-marginalia-levels.test.ts.
 * Controls: they pass before #100 (Compile does not change). Synthetic notes
 * only (SCAR-035).
 *
 * Source of truth: docs/user-stories/US-021-book-decoration.md (repo root).
 */

import {describe, expect, it} from 'vitest';
import {InMemoryVaultCompiler} from '../../plugin/src/compiler.ts';

const FM = (...lines: string[]): string => `---\n${lines.join('\n')}\n---\n`;
const block = (text: string): string => `\`\`\`o2t-marginalia\n${text}\n\`\`\``;

/** Compiles `index.md` with the plugin's `normaliseHeadings` on. */
function compile(files: Record<string, string>) {
  const {content, warningDetails} = new InMemoryVaultCompiler(files, {
    normaliseHeadings: true,
  }).compile('index.md');
  return {content, warnings: warningDetails.map((w) => [w.message, w.file])};
}

describe('RPG Publisher US-021 AC-9 the carried property at a shifted level', () => {
  // The depth of a note comes from the number in front of its name (US-6.4):
  // `1 Book` is level 1, `1.1 Harbour` level 2, and so on.
  const notes = (...names: string[]): Record<string, string> => ({
    'index.md': names.map((name) => `![[${name}]]`).join('\n\n'),
    ...Object.fromEntries(
      names.map((name, i) => [
        `${name}.md`,
        `${FM(`chapter-marginalia: "Mark ${i}"`)}# ${name.replace(/^[\d.]+ /, '')}\n\nProse.`,
      ]),
    ),
  });

  it.each([
    [1, '1 Book', '#'],
    [2, '1.1 Harbour', '##'],
    [3, '1.1.1 Slip', '###'],
    [4, '1.1.1.1 Rope', '####'],
    [5, '1.1.1.1.1 Knot', '#####'],
    [6, '1.1.1.1.1.1 Fibre', '######'],
  ])(
    'a note at level %i carries its property right before its heading',
    (_, name, hashes) => {
      const title = name.replace(/^[\d.]+ /, '');
      const r = compile(notes('1 Book', name));
      expect(r.content).toContain(`${block('Mark 1')}\n\n${hashes} ${title}\n`);
      expect(r.content.split('o2t-marginalia')).toHaveLength(3);
      expect(r.warnings).toEqual([]);
    },
  );

  it('several notes at different levels each carry their own, in order', () => {
    const r = compile(
      notes('1 Book', '1.1 Harbour', '1.1.1 Slip', '1.2 Pier', '1.2.1 Quay'),
    );
    const blocks = [
      ...r.content.matchAll(/```o2t-marginalia\n(.*)\n```\n\n(#+) (\w+)\n/g),
    ].map((m) => [m[1], m[2], m[3]]);
    expect(blocks).toEqual([
      ['Mark 0', '#', 'Book'],
      ['Mark 1', '##', 'Harbour'],
      ['Mark 2', '###', 'Slip'],
      ['Mark 3', '##', 'Pier'],
      ['Mark 4', '###', 'Quay'],
    ]);
  });
});
