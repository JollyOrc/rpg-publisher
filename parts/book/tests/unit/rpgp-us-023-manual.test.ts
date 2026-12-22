// RPG Publisher US-023 (#107) AC-19 — the manual says it where the owner reads
// it (test plan 31, the text half; the E1 to E5 examples copied from the manual
// and the real export at 200 ppi are G4's, SCAR-029): `book/page-layout.md`
// (header and footer, the slots and items, parts, the order of AC-13,
// mirroring, the template rule), `book/presets.md` (the keys, the errors of
// AC-15), `book/warnings.md` (the codes `PAGE_FURNITURE_CONFLICT` and
// `PAGE_PICTURE_MISSING` and the header and explicit-slot texts of
// `MARGINALIA_PICTURE_SHRUNK`) and the page that explains the settings rows
// (`book/manual.md`: the hint sentence of AC-17). Each check names a word the
// story fixes (a key, a code, a part, a sentence) so that a page that does not
// say it fails at that word. Red until the manual is written (G2, 2026-12-22);
// the file is read, never changed.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {PARTS} from '../support/rpgp-us-023';

/** The repository's manual; the tests run with cwd = parts/book. */
const MANUAL = join(process.cwd(), '..', '..', 'manual', 'book');
const page = (name: string): string => readFileSync(join(MANUAL, name), 'utf8');

describe('US-023 AC-19 the manual', () => {
  it.each([
    'page.header',
    'page.footer',
    'pageNumber',
    'slots',
    'items',
    'left, centre or right',
    'page.parts',
    'page.mirror',
    'chapterOpening',
    'placedPicture',
    'fullImagePage',
    'addedBlank',
    'entriesChapter',
  ])('AC-19: book/page-layout.md names %s', (word) => {
    expect(page('page-layout.md')).toContain(word);
  });

  it('AC-19: book/page-layout.md names all eleven parts and says the order of AC-13 (most specific first, the page’s first overridden part decides)', () => {
    const text = page('page-layout.md');
    for (const part of PARTS) expect(text, part).toContain(part);
    expect(text).toMatch(/most specific/i);
    expect(text).toMatch(/template/i);
  });

  it.each([
    'page.header',
    'page.footer',
    'page.parts',
    'page.mirror',
    'is not an item',
    'is not a slot',
    'is not a part',
    'must be a number from 1 to 10',
  ])('AC-19: book/presets.md names %s', (word) => {
    expect(page('presets.md')).toContain(word);
  });

  it.each([
    'PAGE_FURNITURE_CONFLICT',
    'PAGE_PICTURE_MISSING',
    'The chapter marginalia picture in the header',
    'The header picture',
  ])('AC-19: book/warnings.md names %s', (word) => {
    expect(page('warnings.md')).toContain(word);
  });

  it('AC-17, AC-19: the manual says the second sentence of the hint on the rows that no longer apply', () => {
    const all = ['manual.md', 'page-layout.md'].map(page).join('\n');
    expect(all).toContain('Not used while this preset sets page.footer.');
  });
});
