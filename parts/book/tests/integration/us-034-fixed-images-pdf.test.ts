// US-034 AC-2 and US-016 AC-4: the fixed cover and the layout-sized body
// image each report the width drawn in the PDF.
// Source of truth: docs/user-stories/US-034-print-checks-resolution-and-word-gaps.md.
// Added at G4 of #132 (2026-11-07).
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  bookCompiler,
  compileBook,
  disposeBookCompiler,
} from '../support/book';
import {imageFacts} from '../../src/core/checks/print';

afterAll(disposeBookCompiler);

const mmOf = (points: number): number => (points * 25.4) / 72;

describe('US-034 AC-2 fixed drawn widths', () => {
  it('US-034 AC-2: a sized image and the cover report the width the PDF draws', async () => {
    const book = await compileBook('# One\n\nText.\n\n![[map.png|200]]\n', {
      cover: 'cover',
    });
    const fixed = book.result.images ?? [];
    expect(fixed.map((f) => f.file)).toEqual(['assets/cover.png']);
    const compiled = await bookCompiler().compile({
      file: 'main.typ',
      source: book.typ,
      files: Object.fromEntries(
        book.result.assets.map(({to, from}) => [
          to,
          BOOK_IMAGES[from] as Uint8Array,
        ]),
      ),
      fonts: BOOK_FONTS,
    });
    if (!compiled.ok) throw new Error(compiled.error);
    const laidOut = imageFacts(compiled.images ?? []);
    expect(laidOut.map((f) => f.file)).toEqual(['assets/map.png']);
    const drawn = book.pages.flatMap((p) => p.images.map((i) => mmOf(i.width)));
    for (const f of [...fixed, ...laidOut]) {
      expect(
        drawn.some((w) => Math.abs(w - f.widthMm) < 0.05),
        `${f.file} ${f.widthMm.toFixed(2)} mm in ${drawn.map((w) => w.toFixed(2)).join(', ')}`,
      ).toBe(true);
    }
  });
});
