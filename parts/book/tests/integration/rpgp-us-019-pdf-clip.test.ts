// RPG Publisher US-019 (#48) — the test reader first (SCAR-028): for a
// cropped picture `PdfPage.images` reports its drawn size (not what shows)
// and `PdfPage.clip` the rectangle it is cut to. Checked on the cover, whose
// geometry is known (US-009 AC-11: it fills trim plus bleed, clip = page),
// before any `bleed` test relies on it. Green today (test support).
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md
// (AC-3: a 300 × 200 px picture on the A5 page is drawn 918 × 612 pt).
// SCAR-030: both tests ran in 0.25 s (measured 2026-12-15); 60 s per test.
import {afterAll, describe, expect, it} from 'vitest';
import {convert} from '../../src/core/convert';
import {DEFAULT_COVER} from '../../src/core/cover';
import {
  COVER_PATH,
  bookSettings,
  compileSource,
  disposeBookCompiler,
} from '../support/book';
import {A5_PRINT, FakeIndex, NOTE_PATH} from '../support/convert';
import {png} from '../support/images';
import {readPdfPages} from '../support/pdf';

afterAll(() => disposeBookCompiler());

/** Converts a book whose cover is a `w` × `h` px picture and compiles it. */
async function coverPages(w: number, h: number, slug = 0) {
  const index = new FakeIndex([NOTE_PATH, COVER_PATH]);
  index.images.set(COVER_PATH, png(w, h));
  const result = await convert({
    source: '![](assets/cover.png)\n\n# The Handbook\n\nSome text.\n',
    noteName: 'Rules',
    notePath: NOTE_PATH,
    settings: {
      ...bookSettings({cover: 'cover'}),
      cover: {...DEFAULT_COVER},
      page: {...A5_PRINT, slug, facingPages: true},
    },
    assets: index,
  });
  const files: Record<string, Uint8Array> = {};
  for (const use of result.assets) files[use.to] = png(w, h);
  return readPdfPages(await compileSource(result.typ, files));
}

describe(
  'RPG Publisher US-019 AC-3 the reader on a cropped cover',
  {timeout: 60_000},
  () => {
    it('AC-3: a 300 × 200 px cover is reported drawn 918 × 612 pt with the clip equal to the 437 × 612 pt page', async () => {
      const [cover] = await coverPages(300, 200);
      expect(cover?.images).toHaveLength(1);
      const image = cover!.images[0]!;
      expect(image.width).toBeCloseTo(918, 0);
      expect(image.height).toBeCloseTo(612, 0);
      // Centred: 918 − 437 = 481, 240.5 pt cut off each side.
      expect(image.x).toBeCloseTo(-240.5, 0);
      expect(cover!.width).toBeCloseTo(437, 0);
      const clip = cover!.clip!;
      expect(clip).not.toBeNull();
      expect(clip.left).toBeCloseTo(0, 0);
      expect(clip.top).toBeCloseTo(0, 0);
      expect(clip.width).toBeCloseTo(437, 0);
      expect(clip.height).toBeCloseTo(612, 0);
    });

    it('AC-3: a cover of the page shape is drawn 437 × 612 pt, clip = page (nothing cropped)', async () => {
      const [cover] = await coverPages(40, 56);
      const image = cover!.images[0]!;
      expect(image.width).toBeCloseTo(437, 0);
      expect(image.height).toBeCloseTo(612, 0);
      expect(cover!.clip!.width).toBeCloseTo(437, 0);
    });
  },
);
