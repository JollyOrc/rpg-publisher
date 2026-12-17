// US-022 (#47) AC-10: the manual says what the story says. Checked by text:
// each file names what the criterion lists (the property, the unnumbered
// book matter, the assembled glossary, every new warning code and message in
// the warning tables). The wording is the author's; these checks name the
// terms and the exact new messages (SCAR-023: the criterion, not the layout).
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md. Red
// until the manual is written (G2, 2026-12-17).
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';

const MANUAL = join(process.cwd(), 'manual');
const read = (path: string): string => readFileSync(join(MANUAL, path), 'utf8');
const flat = (text: string): string => text.replace(/\s+/g, ' ');

describe('US-022 AC-10 the manual', () => {
  it('AC-10: book/book-structure.md describes the book-part property for the colophon and the back notes, and unnumbered book matter', () => {
    const text = flat(read('book/book-structure.md'));
    expect(text).toContain('book-part: colophon');
    expect(text).toContain('book-part: back-notes');
    expect(text).toMatch(/without a number|no number|unnumbered/i);
    expect(text).toContain('BOOK_PART_CONFLICT');
  });

  it('AC-10: book/glossary-and-heading-rules.md describes book-part: glossary, the glossary property and the assembled glossary', () => {
    const text = flat(read('book/glossary-and-heading-rules.md'));
    expect(text).toContain('book-part: glossary');
    expect(text).toMatch(/`glossary: true`/);
    expect(text).toMatch(/assembled|collected/i);
    expect(text).toMatch(/without a number|no number|unnumbered/i);
    expect(text).toContain('BOOK_PART_CONFLICT');
  });

  it('AC-10: compile/ describes book-part and glossary', () => {
    const files = [
      'compile/output-location.md',
      'compile/starting-note.md',
      'compile/entries.md',
      'compile/compilation.md',
      'compile/headings.md',
      'compile/links-and-assets.md',
      'compile/tips.md',
    ];
    const text = flat(files.map(read).join('\n'));
    expect(text).toContain('book-part');
    expect(text).toContain('`glossary:');
  });

  it('AC-10: Book’s warning table lists the new code', () => {
    expect(read('book/warnings.md')).toMatch(/\| `BOOK_PART_CONFLICT` \|/);
  });

  it('AC-10: Compile’s warning table lists every new message', () => {
    const text = flat(read('compile/warnings.md'));
    for (const fragment of [
      'must be colophon, glossary or back-notes; not carried',
      'is marked as a glossary entry but has no first paragraph; not added',
      'The glossary already has the term',
      'glossary entries found but the book has no glossary section; add a note with book-part: glossary',
    ])
      expect(text, fragment).toContain(fragment);
  });

  it('AC-10 (registry): parts/book/docs/technical/warning-codes.md lists BOOK_PART_CONFLICT for US-022', () => {
    const registry = readFileSync(
      join(
        process.cwd(),
        'parts',
        'book',
        'docs',
        'technical',
        'warning-codes.md',
      ),
      'utf8',
    );
    expect(registry).toMatch(/\| `BOOK_PART_CONFLICT` \|[^\n]*US-022/);
  });
});
