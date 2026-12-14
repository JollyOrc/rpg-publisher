// US-003 AC-1b amendment 2026-12-08 — a size-only alt text (`![500](path)`,
// as Obsidian reads `![250](url)` and as the Vault Compiler writes every sized
// embed) against the real compiler: the picture is drawn, no number is printed
// as a caption, and with picture fitting on (US-028) the size reaches the
// `fit-flow` call and the picture is never wider than the text. Invented notes
// (SCAR-035). Source of truth: docs/user-stories/US-003-images-and-assets.md.
// Red until the fix (G2, 2026-12-08).
import {describe, expect, it} from 'vitest';
import {compileBook} from '../support/book';

const SOURCE = [
  '# Sample Skills',
  '',
  'SkillText before the example.',
  '',
  '> [!example]',
  '> ![500](assets/map.png)',
  '> Between the pictures.',
  '> ![300x200](assets/map.png)',
  '> ExampleEnd.',
].join('\n');

describe('US-003 AC-1b (amended): size-only alt text in the PDF', () => {
  it('US-003 AC-1b (amended): fitting off — both pictures drawn, no "500" or "300x200" printed', async () => {
    const book = await compileBook(SOURCE, {facingPages: false});
    const text = book.pages.map((p) => p.text).join(' ');
    expect(text).toContain('ExampleEnd');
    expect(text).not.toMatch(/\b500\b|300x200/);
    expect(book.typ).toContain(
      '#o2t-sized-image("assets/map.png", 6, width: 375pt)',
    );
    expect(book.pages.some((p) => p.hasImage)).toBe(true);
  });

  it('US-003 AC-1b (amended): fitting on — the size goes into fit-flow, no caption, nothing printed', async () => {
    const book = await compileBook(SOURCE, {
      facingPages: false,
      extra: {images: {minScale: 70}},
    });
    const text = book.pages.map((p) => p.text).join(' ');
    expect(text).toContain('ExampleEnd');
    expect(text).not.toMatch(/\b500\b|300x200/);
    const fits = book.typ
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.startsWith('#fit-flow('));
    expect(fits).toHaveLength(2);
    expect(fits[0]).toContain('width: 375pt');
    expect(fits[1]).toContain('width: 225pt, height: 150pt');
    for (const call of fits) expect(call).not.toContain('caption:');
  });
});
