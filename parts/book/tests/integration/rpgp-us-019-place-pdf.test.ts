// RPG Publisher US-019 (#48) AC-2 to AC-5, AC-11, AC-12, AC-13 (written
// `.typ`), D3, D4 — full-page (`page`) and full-bleed (`bleed`) pictures in
// the PDF, through the export (`runExport` with the real compiler, as
// rpgp-us-018-columns-pdf.test.ts) or convert + compile (the sweeps). The
// readers are proven on the cover first: rpgp-us-019-pdf-clip.test.ts
// (SCAR-028). Every expected value is the story's (SCAR-003); the few the
// story does not give are marked "chosen" and listed in the G2 report.
// Source of truth: docs/user-stories/US-019-full-page-and-bleed-pictures.md.
// Test plan: docs/technical/tests.md, "US-019 (#48)". Red until the code
// (G2, 2026-12-15): today the pieces are caption text, nothing is placed.
// Time limits (SCAR-030): measured 2026-12-15 on the red run (the feature
// is missing, so only the cheap part ran): an export 0.02 to 0.2 s, a
// convert + compile 0.03 s (the G1 probe made 35 sweep books in 1.4 s).
// With the feature an export is a few compiles at most: 60 s per test, 180 s
// per sweep (35 compiles), to be re-measured at G4.
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  COVER_PATH,
  FURNITURE_ON,
  MAP_PATH,
  compileBook,
  compileSource,
  convertBook,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
} from '../../src/core/layout/page-setup';
import {DEFAULT_COVER} from '../../src/core/cover';
import {ENTRIES, entry} from '../support/entries';
import {readPdfPages, type PdfPage, type PdfRun} from '../support/pdf';
import {
  columnsBetween,
  exportBook as exportWith,
  find,
  leftEdge,
  lowest,
  type Exported,
} from '../support/rpgp-us-018';
import {
  PAGE_H,
  PAGE_W,
  TEXT_BOTTOM_PT,
  TEXT_TOP_PT,
  TEXT_WIDTH_PT,
  expectEveryParagraphOnce,
  imageTop,
  isPicturePage,
  labels,
  leftMarginPt,
  overlaps,
  pageHolding,
  picturePages,
} from '../support/rpgp-us-019-place';

afterAll(() => disposeBookCompiler());

const HEAVY = {timeout: 60_000};
const SWEEP = {timeout: 180_000};

const exportBook = (
  source: string,
  options: BookOptions = {},
  more: Record<string, unknown> = {},
): Promise<Exported> =>
  exportWith(source, {furniture: FURNITURE_ON, ...options}, more);

const BLEED = '![[map.png|bleed]]';
const PAGE = '![[map.png|page]]';
/** The probes' paragraphs: `n` fillers, the last one ends with BEFORE. */
const before = (n: number) => `${filler(n, 'Bw')} BEFORE`;
const after = (n: number) => `AFTER ${filler(n, 'Aw')}`;
const words = (page: PdfPage) => page.text.split(/\s+/).filter(Boolean).length;

/**
 * The A5 test book with a 5 mm slug, resolved by the page setup (PDF page
 * 465 × 641 pt; measured 2026-12-15, `image-g0/g1.probe.ts` slug5-resolved).
 */
const SLUG5: BookOptions = (() => {
  const result = resolvePageSetup({
    ...BUILTIN_PAGE_PRESETS['A5 print'],
    slug: 5,
  } as never);
  if (!result.ok) throw new Error('A5 print with slug 5 must be valid');
  return {over: {page: {...result.value, facingPages: true}}};
})();
const breaks = (rule: string): BookOptions => ({
  over: {breakBefore: {h1: rule}} as never,
});

/** The one picture page: 918 × 612 pt, clip = page (AC-3). */
function expectBleedPage(page: PdfPage | undefined) {
  expect(isPicturePage(page)).toBe(true);
  const image = page!.images[0]!;
  expect(image.width).toBeCloseTo(918, 0);
  expect(image.height).toBeCloseTo(612, 0);
  const clip = page!.clip!;
  expect(clip).not.toBeNull();
  expect([clip.left, clip.top]).toEqual([
    expect.closeTo(0, 0),
    expect.closeTo(0, 0),
  ]);
  expect(clip.width).toBeCloseTo(PAGE_W, 0);
  expect(clip.height).toBeCloseTo(PAGE_H, 0);
}

describe('RPG Publisher US-019 AC-2 deferred placement', HEAVY, () => {
  it('AC-2 (measured): six paragraphs, a bleed picture, eight paragraphs: 2 pages; page 1 has the heading and all fourteen paragraphs (298 words), page 2 only the picture', async () => {
    const run = await exportBook(
      `# Harbour\n\n${before(6)}\n\n${BLEED}\n\n${after(8)}`,
    );
    expect(run.pages).toHaveLength(2);
    expect(words(run.pages[0]!)).toBe(298);
    expectEveryParagraphOnce(
      run.pages.slice(0, 1),
      [...labels('Bw', 6), ...labels('Aw', 8)],
      ['Bw', 'Aw'],
    );
    expect(run.pages[0]!.images).toHaveLength(0);
    expectBleedPage(run.pages[1]);
  });

  it('AC-2 (measured): with level-one headings breaking the page, `# Tides`, the picture, eight paragraphs: page 2 holds Tides and the eight paragraphs, page 3 the picture (the heading above makes it wait)', async () => {
    const run = await exportBook(
      `# Harbour\n\n${before(3)}\n\n# Tides\n\n${BLEED}\n\n${after(8)}`,
      breaks('page'),
    );
    expect(run.pages).toHaveLength(3);
    expect(pageHolding(run.pages, 'Tides')).toBe(2);
    expect(pageHolding(run.pages, 'AFTER')).toBe(2);
    expect(run.pages[1]!.text).toContain('Aw 7');
    expectBleedPage(run.pages[2]);
  });

  it('AC-2 (measured): two in a row (bleed then page) after six paragraphs: page 1 text, page 2 the bleed, page 3 the page picture; the eight paragraphs are all on page 1', async () => {
    const run = await exportBook(
      `# Harbour\n\n${before(6)}\n\n${BLEED}\n\n${PAGE}\n\n${after(8)}`,
    );
    expect(run.pages).toHaveLength(3);
    expect(words(run.pages[0]!)).toBe(298);
    expectBleedPage(run.pages[1]);
    expect(isPicturePage(run.pages[2])).toBe(true);
    expect(run.pages[2]!.images[0]!.width).toBeCloseTo(300, 0);
    expect(run.pages[2]!.images[0]!.height).toBeCloseTo(200, 0);
  });

  /**
   * One sweep book: `lead` paragraphs, the picture, six after (the story's
   * stability measurement, 0 to 34). The picture page holds no text, every
   * paragraph is printed once and in order, and the picture is on the page
   * after the one where the text before it ends (pages 2, 3 or 4).
   */
  async function sweepOne(piece: string, caption: string, lead: number) {
    const book = await compileBook(
      `# Harbour\n\n${before(lead)}\n\n${piece}\n\n${after(6)}`,
    );
    const where = `${caption === '' ? piece : 'captioned page'}, lead ${lead}`;
    const pic = picturePages(book.pages);
    expect(pic, `picture pages, ${where}`).toHaveLength(1);
    const page = book.pages[pic[0]! - 1]!;
    expect(page.text.trim(), `picture page text, ${where}`).toBe(caption);
    expect(page.footer, `picture page folio, ${where}`).toBe('');
    expect(page.header, `picture page header, ${where}`).toBe('');
    expectEveryParagraphOnce(
      book.pages,
      [...labels('Bw', lead), ...labels('Aw', 6)],
      ['Bw', 'Aw'],
      where,
    );
    expect(pic[0], `picture page, ${where}`).toBe(
      pageHolding(book.pages, 'BEFORE') + 1,
    );
    expect(pic[0]).toBeGreaterThanOrEqual(2);
    expect(pic[0]).toBeLessThanOrEqual(4);
    expect(overlaps(book.pages), where).toEqual([]);
  }

  // 35 convert + compile runs per sweep, about 0.03 s each in the G1 probe
  // (1.4 s for all); 180 s limit.
  for (const [name, piece, caption] of [
    ['bleed', BLEED, ''],
    ['page', PAGE, ''],
    [
      'captioned page',
      '![[tall.png|page|The harbour chart]]',
      'The harbour chart',
    ],
  ] as const) {
    it(
      `AC-2 (measured): sweep, 0 to 34 paragraphs before a ${name} picture, 6 after: every paragraph once, a text-free picture page on the page after the text around it`,
      async () => {
        for (let lead = 0; lead <= 34; lead++) {
          await sweepOne(piece, caption, lead);
        }
      },
      SWEEP.timeout,
    );
  }

  it('AC-2, AC-12: image-fit pictures (images.minScale 70) just before and just after the placed one: every picture once, none over text, the placed one on a page of its own', async () => {
    const fit = {extra: {images: {minScale: 70}}} satisfies BookOptions;
    for (const gap of ['', `${filler(2, 'Mid')}\n\n`]) {
      const run = await exportBook(
        [
          '# Harbour',
          '',
          before(8),
          '',
          '![](assets/wide.png)',
          '',
          gap + BLEED,
          '',
          gap + '![](assets/tall.png)',
          '',
          after(8),
        ].join('\n'),
        fit,
      );
      const drawn = run.pages.flatMap((p) => p.images);
      expect(drawn, `three pictures, gap "${gap.slice(0, 3)}"`).toHaveLength(3);
      expect(
        drawn.filter((i) => Math.abs(i.width - 918) < 1),
        'the bleed picture once',
      ).toHaveLength(1);
      const bleed = run.pages.findIndex((p) =>
        p.images.some((i) => Math.abs(i.width - 918) < 1),
      );
      expectBleedPage(run.pages[bleed]);
      expect(overlaps(run.pages)).toEqual([]);
      expectEveryParagraphOnce(
        run.pages,
        [...labels('Bw', 8), ...labels('Aw', 8)],
        ['Bw', 'Aw'],
      );
    }
  });
});

describe('RPG Publisher US-019 AC-3, AC-5 bleed covers the page', HEAVY, () => {
  const source = `# Harbour\n\n${before(6)}\n\n${BLEED}\n\n${after(8)}`;

  it('AC-3: the picture is drawn 918 × 612 pt and clipped to the 437 × 612 pt page, centred; the export warns IMAGE_BLEED_CROPPED (52.5 % cut, built-in 5 %)', async () => {
    // The test book has no cover settings, and so no crop threshold (#65);
    // the plugin always passes them.
    const run = await exportBook(source, {
      extra: {cover: {...DEFAULT_COVER, mode: 'none'}},
    });
    expect(run.pages).toHaveLength(2);
    expectBleedPage(run.pages[1]);
    expect(run.pages[1]!.width).toBeCloseTo(PAGE_W, 0);
    // Centred: (918 − 437) / 2 = 240.5 pt cut off on each side.
    expect(run.pages[1]!.images[0]!.x).toBeCloseTo(-240.5, 0);
    expect(run.report).toContain('IMAGE_BLEED_CROPPED');
  });

  it('AC-3, AC-5 (measured, slug 5 mm): on the 465 × 641 pt page the picture covers trim plus bleed inside the slug: clip 14 pt from each edge, 437 × 612 pt, drawn 918 × 612 pt; the slug stays empty', async () => {
    const run = await exportBook(source, SLUG5);
    expect(run.pages).toHaveLength(2);
    const page = run.pages[1]!;
    expect(page.width).toBeCloseTo(465, 0);
    expect(page.height).toBeCloseTo(641, 0);
    expect(isPicturePage(page)).toBe(true);
    const clip = page.clip!;
    expect(clip).not.toBeNull();
    expect(clip.left).toBeCloseTo(14, 0);
    expect(clip.top).toBeCloseTo(14, 0);
    expect(clip.width).toBeCloseTo(437, 0);
    expect(clip.height).toBeCloseTo(612, 0);
    const image = page.images[0]!;
    expect(image.width).toBeCloseTo(918, 0);
    expect(image.height).toBeCloseTo(612, 0);
  });
});

describe('RPG Publisher US-019 AC-3 with a template', HEAVY, () => {
  it("AC-3 (#66): a template's own page background (US-023) stays on the text pages of a book with a bleed picture, and the picture page is still covered", async () => {
    const template = [
      '#let template(doc) = {',
      '  set page(background: image("assets/cover.png", width: 20mm))',
      '  doc',
      '}',
    ].join('\n');
    const source = `# Harbour\n\n${before(6)}\n\n${BLEED}\n\n${after(8)}`;
    const converted = await convertBook(source, {
      over: {template: true, templateHook: true},
    });
    const pages = readPdfPages(
      await compileSource(converted.typ, {
        'template.typ': new TextEncoder().encode(template),
        'assets/cover.png': BOOK_IMAGES[COVER_PATH]!,
        'assets/map.png': BOOK_IMAGES[MAP_PATH]!,
      }),
    );
    expect(pages).toHaveLength(2);
    const widths = pages.map((p) => p.images.map((i) => Math.round(i.width)));
    expect(widths[0]).toEqual([57]);
    // The picture is drawn after, so over, the background.
    expect(widths[1]).toEqual([57, 918]);
  });
});

describe('RPG Publisher US-019 AC-4, D3 page fit', HEAVY, () => {
  const lead = `# Harbour\n\n${before(6)}\n\n`;

  /** Chosen: the vertical centre of the text area, from the A5 test book's margins (21 mm top, 25 mm bottom). */
  const centreY = (TEXT_TOP_PT + TEXT_BOTTOM_PT) / 2;

  it('AC-4 (measured): a 300 × 200 px picture without caption is drawn 300 × 200 pt (natural size), centred in the text area, on a page of its own', async () => {
    const run = await exportBook(`${lead}${PAGE}\n\n${after(8)}`);
    expect(run.pages).toHaveLength(2);
    const page = run.pages[1]!;
    expect(isPicturePage(page)).toBe(true);
    const image = page.images[0]!;
    expect(image.width).toBeCloseTo(300, 0);
    expect(image.height).toBeCloseTo(200, 0);
    expect(image.x + image.width / 2).toBeCloseTo(
      leftMarginPt(2) + TEXT_WIDTH_PT / 2,
      0,
    );
    expect(imageTop(page, image) + image.height / 2).toBeCloseTo(centreY, -1);
    expect(page.clip).toBeNull();
  });

  it('AC-4 (measured): a 200 × 300 px picture with the caption "The harbour chart" is drawn 200 × 300 pt (natural size) inside the text area, the caption under it', async () => {
    const run = await exportBook(
      `${lead}![[tall.png|page|The harbour chart]]\n\n${after(8)}`,
    );
    expect(run.pages).toHaveLength(2);
    const page = run.pages[1]!;
    expect(page.images).toHaveLength(1);
    expect(page.footer).toBe('');
    expect(page.header).toBe('');
    const image = page.images[0]!;
    expect(image.width).toBeCloseTo(200, 0);
    expect(image.height).toBeCloseTo(300, 0);
    expect(image.x).toBeGreaterThanOrEqual(leftMarginPt(2) - 1);
    expect(image.x + image.width).toBeLessThanOrEqual(
      leftMarginPt(2) + TEXT_WIDTH_PT + 1,
    );
    expect(imageTop(page, image)).toBeGreaterThanOrEqual(TEXT_TOP_PT - 1);
    // Horizontally centred in the text area.
    expect(image.x + image.width / 2).toBeCloseTo(
      leftMarginPt(2) + TEXT_WIDTH_PT / 2,
      0,
    );
    const caption = page.runs.find((r) => r.text.includes('The harbour chart'));
    expect(caption, 'the caption on the picture page').toBeDefined();
    expect(caption!.top).toBeGreaterThan(imageTop(page, image) + image.height);
    expect(caption!.top).toBeLessThanOrEqual(TEXT_BOTTOM_PT + 1);
  });

  it('AC-4 (#66): larger pictures are scaled down to the text area: 800 × 400 px to 320 × 160 pt (the width), 600 × 900 px with a caption to about 313 × 469 pt (the height less the caption)', async () => {
    for (const [piece, width, height, caption] of [
      ['![[wide.png|page]]', 320, 160, ''],
      ['![[large.png|page|The harbour chart]]', 313, 469, 'The harbour chart'],
    ] as const) {
      const run = await exportBook(`${lead}${piece}\n\n${after(8)}`);
      expect(run.pages, piece).toHaveLength(2);
      const page = run.pages[1]!;
      expect(page.text.trim(), piece).toBe(caption);
      const image = page.images[0]!;
      expect(Math.abs(image.width - width), piece).toBeLessThan(2);
      expect(Math.abs(image.height - height), piece).toBeLessThan(2);
      expect(imageTop(page, image)).toBeGreaterThanOrEqual(TEXT_TOP_PT - 1);
      for (const r of page.runs) {
        expect(r.top, piece).toBeGreaterThan(
          imageTop(page, image) + height - 2,
        );
        expect(r.top, piece).toBeLessThanOrEqual(TEXT_BOTTOM_PT + 1);
      }
    }
  });

  it('D3: a small picture (40 × 40 px) keeps the size an unplaced one has and is centred, not enlarged to the page', async () => {
    const today = await compileBook('# Harbour\n\n![](assets/small.png)\n');
    const natural = today.pages[0]!.images[0]!;
    expect(natural.width).toBeLessThan(TEXT_WIDTH_PT / 2);
    const run = await exportBook(`${lead}![[small.png|page]]\n\n${after(8)}`);
    expect(run.pages).toHaveLength(2);
    const page = run.pages[1]!;
    expect(isPicturePage(page)).toBe(true);
    const image = page.images[0]!;
    expect(image.width).toBeCloseTo(natural.width, 0);
    expect(image.height).toBeCloseTo(natural.height, 0);
    expect(image.x + image.width / 2).toBeCloseTo(
      leftMarginPt(2) + TEXT_WIDTH_PT / 2,
      0,
    );
    expect(imageTop(page, image) + image.height / 2).toBeCloseTo(centreY, -1);
  });
});

describe(
  'RPG Publisher US-019 AC-5, D4 the picture page and its neighbours',
  HEAVY,
  () => {
    const harbour = (rule: string, options: BookOptions = breaks(rule)) =>
      exportBook(
        [
          '# Harbour',
          '',
          '## Quay',
          '',
          before(6),
          '',
          BLEED,
          '',
          after(2),
          '',
          '# Tides',
          '',
          '## Reach',
          '',
          filler(3, 'Tw'),
        ].join('\n'),
        options,
      );

    it('AC-5 (measured): picture page 2 shows no folio and no header; page 3 shows 3 (the picture page counts); the folios are 1, none, 3', async () => {
      const run = await harbour('page');
      expect(run.pages).toHaveLength(3);
      expect(run.pages.map((p) => p.footer)).toEqual(['1', '', '3']);
      expect(run.pages[1]!.header).toBe('');
      expect(run.pages[1]!.images).toHaveLength(1);
    });

    // Corrected at #66: in the book above every text page starts a level-one
    // heading, which prints no header (US-019 of Book), so it cannot show
    // that the picture page is the cause. Here the pages around it can.
    for (const facingPages of [true, false]) {
      it(`AC-5: the running header and the folio are on the pages before and after the picture page and off on it (facing pages ${facingPages ? 'on' : 'off'})`, async () => {
        const run = await exportBook(
          `# Harbour\n\n## Quay\n\n${before(40)}\n\n${BLEED}\n\n${after(40)}`,
          {facingPages},
        );
        const at = picturePages(run.pages);
        expect(at).toHaveLength(1);
        const n = at[0]!;
        expect(n).toBeGreaterThan(2);
        expect(n).toBeLessThan(run.pages.length);
        expectBleedPage(run.pages[n - 1]);
        for (const p of [n - 1, n + 1]) {
          expect(run.pages[p - 1]!.header, `header, page ${p}`).toBe('Quay');
          expect(run.pages[p - 1]!.footer, `folio, page ${p}`).toBe(String(p));
        }
      });
    }

    it('AC-2, AC-5: a picture first in the note is page 1, one last in the note is the last page; no empty page before, between or after', async () => {
      const first = await exportBook(`${BLEED}\n\n${after(3)}`);
      expect(first.pages).toHaveLength(2);
      expectBleedPage(first.pages[0]);
      expect(first.pages[1]!.footer).toBe('2');
      const last = await exportBook(`# Harbour\n\n${before(3)}\n\n${PAGE}`);
      expect(last.pages).toHaveLength(2);
      expect(pageHolding(last.pages, 'BEFORE')).toBe(1);
      expect(isPicturePage(last.pages[1])).toBe(true);
    });

    for (const rule of ['page', 'right', 'left']) {
      it(`D4 (measured): a picture before a "${rule}" level-one break: the picture page comes before the break page`, async () => {
        const run = await harbour(rule);
        const picture = picturePages(run.pages);
        // `left`: the first chapter starts on page 2 too (corrected at #66).
        const text = rule === 'left' ? 2 : 1;
        expect(picture).toEqual([text + 1]);
        expect(isPicturePage(run.pages[text])).toBe(true);
        const tides = pageHolding(run.pages, 'Tides');
        expect(tides).toBe(text + 2);
        if (rule === 'right') expect(tides % 2).toBe(1);
        if (rule === 'left') expect(tides % 2).toBe(0);
        // The text around the picture is all on the page before it.
        expect(run.pages[text - 1]!.text).toContain('Aw 1');
        expect(run.pages[text - 1]!.text).not.toContain('Tides');
      });
    }
  },
);

describe(
  'RPG Publisher US-019 AC-11 inside a two-column section',
  HEAVY,
  () => {
    /** A paragraph's start: its page, column and run. */
    const start = (pages: readonly PdfPage[], label: string) => {
      const hit = find(pages, label);
      expect(hit, `"${label}" in the PDF`).not.toBeNull();
      return hit!;
    };
    const fullWidth = (page: PdfPage, run: PdfRun): boolean =>
      Math.abs(run.x - leftEdge(page)) < 1 && run.text.length > 60;
    const columnBook = (picture: string, lead: number, tail: number) =>
      [
        '# Harbour',
        '',
        '## Shoals %% columns %%',
        '',
        filler(lead, 'Bw'),
        '',
        picture,
        '',
        filler(tail, 'Aw'),
        '',
        '## Tides',
        '',
        filler(2, 'Tw'),
      ].join('\n');

    it('AC-11 (measured): six paragraphs balanced 3 + 3, the bleed picture, ten paragraphs resumed in two columns: page 1 columns, page 2 the picture, page 3 the rest and Tides full width', async () => {
      const run = await exportBook(columnBook(BLEED, 6, 10));
      expect(run.pages).toHaveLength(3);
      const first = run.pages[0]!;
      // Balanced 3 + 3: paragraphs 0 to 2 start in the left column, 3 to 5 in the right.
      expect(
        labels('Bw', 6).map((l) => {
          const hit = start(run.pages, l);
          return [hit.page, hit.column];
        }),
      ).toEqual([
        [1, 1],
        [1, 1],
        [1, 1],
        [1, 2],
        [1, 2],
        [1, 2],
      ]);
      // The ten paragraphs resume right below the close, in two columns.
      const aw0 = start(run.pages, 'Aw 0');
      // The runs come in reading order: everything before `Aw 0` is the closed stretch above the picture's place.
      const closeAt = lowest(first.runs.slice(0, first.runs.indexOf(aw0.run)));
      expect(aw0.page).toBe(1);
      expect(aw0.run.top).toBeGreaterThan(closeAt);
      const resumed = columnsBetween(first, aw0.run.top - 1, Infinity);
      expect(resumed.left.length).toBeGreaterThan(0);
      expect(resumed.right.length).toBeGreaterThan(0);
      expectBleedPage(run.pages[1]);
      const rest = run.pages[2]!;
      expect(pageHolding(run.pages, 'Aw 9')).toBe(3);
      const tides = start(run.pages, 'Tides');
      expect(tides.page).toBe(3);
      expect(Math.abs(tides.run.x - leftEdge(rest))).toBeLessThan(25);
      expect(fullWidth(rest, start(run.pages, 'Tw 0').run)).toBe(true);
      expectEveryParagraphOnce(
        run.pages,
        [...labels('Bw', 6), ...labels('Aw', 10), ...labels('Tw', 2)],
        ['Bw', 'Aw', 'Tw'],
      );
    });

    it('AC-11 (measured): twenty paragraphs, a page picture, thirty paragraphs: 5 pages, the picture on page 3, every paragraph once, nothing over text', async () => {
      const run = await exportBook(columnBook(PAGE, 20, 30));
      expect(run.pages).toHaveLength(5);
      expect(picturePages(run.pages)).toEqual([3]);
      expect(isPicturePage(run.pages[2])).toBe(true);
      expect(run.pages[2]!.images[0]!.width).toBeCloseTo(300, 0);
      expect(pageHolding(run.pages, 'Tides')).toBe(5);
      expect(run.pages.map((p) => p.text.trim() !== '')).toEqual([
        true,
        true,
        false,
        true,
        true,
      ]);
      expect(overlaps(run.pages)).toEqual([]);
      expectEveryParagraphOnce(
        run.pages,
        [...labels('Bw', 20), ...labels('Aw', 30), ...labels('Tw', 2)],
        ['Bw', 'Aw', 'Tw'],
      );
    });

    // SCAR-021 (owner, 2026-12-15, G3): the column case swept across the
    // page edge. 25 exports, each with US-018's balancing compiles (at most
    // three extra); a few seconds in the G1 probes; SWEEP limit 180 s, to be
    // re-measured at G4 (#69).
    it(
      'AC-11, SCAR-021: sweep, 0 to 24 paragraphs before a bleed picture in a column section, 8 after: every paragraph once, one text-free picture page on the page after the text before it, nothing over text',
      async () => {
        for (let lead = 0; lead <= 24; lead++) {
          const where = `lead ${lead}`;
          const run = await exportBook(
            [
              '# Harbour',
              '',
              '## Shoals %% columns %%',
              '',
              before(lead),
              '',
              BLEED,
              '',
              filler(8, 'Aw'),
              '',
              '## Tides',
              '',
              filler(2, 'Tw'),
            ].join('\n'),
          );
          const pic = picturePages(run.pages);
          expect(pic, where).toHaveLength(1);
          expect(isPicturePage(run.pages[pic[0]! - 1]), where).toBe(true);
          expect(pic[0], where).toBe(pageHolding(run.pages, 'BEFORE') + 1);
          // "Tides" may stand before the picture: the text after a picture
          // fills the current page first (AC-2; owner, 2026-12-15).
          expect(overlaps(run.pages), where).toEqual([]);
          expectEveryParagraphOnce(
            run.pages,
            [...labels('Bw', lead), ...labels('Aw', 8), ...labels('Tw', 2)],
            ['Bw', 'Aw', 'Tw'],
          );
        }
      },
      SWEEP.timeout,
    );

    it('AC-11 composed: a placed picture, an entry and a wide table in one column section: every paragraph once, a text-free picture page, the entry and the table not on it, in reading order', async () => {
      const table = [
        '| Item | Cost | Weight | Range | Damage | Notes on use at the quay |',
        '|---|---|---|---|---|---|',
        '| Lantern hook with chain | 2 silver | 3 lb | 30 ft | 1d4 | Hooks a boat by its gunwale from the quay |',
      ].join('\n');
      const run = await exportBook(
        [
          '# Harbour',
          '',
          '## Shoals %% columns %%',
          '',
          filler(4, 'Bw'),
          '',
          entry('### Fen Hare', ['might: 4', 'wits: 2', 'speed: 5']),
          '',
          '### Shore',
          '',
          filler(4, 'Cw'),
          '',
          BLEED,
          '',
          filler(4, 'Dw'),
          '',
          table,
          '',
          filler(4, 'Ew'),
          '',
          '## Tides',
          '',
          filler(2, 'Tw'),
        ].join('\n'),
        {over: {entries: ENTRIES} as never},
      );
      const picture = picturePages(run.pages);
      expect(picture).toHaveLength(1);
      expectBleedPage(run.pages[picture[0]! - 1]);
      expectEveryParagraphOnce(
        run.pages,
        [
          ...labels('Bw', 4),
          ...labels('Cw', 4),
          ...labels('Dw', 4),
          ...labels('Ew', 4),
          ...labels('Tw', 2),
        ],
        ['Bw', 'Cw', 'Dw', 'Ew', 'Tw'],
      );
      expect(pageHolding(run.pages, 'Fen Hare')).toBeGreaterThan(0);
      expect(pageHolding(run.pages, 'Fen Hare')).toBeLessThan(picture[0]!);
      expect(pageHolding(run.pages, 'Notes on use')).toBeGreaterThan(0);
      expect(run.pages[picture[0]! - 1]!.text).not.toContain('Notes on use');
      expect(overlaps(run.pages)).toEqual([]);
    });
  },
);

describe('RPG Publisher US-019 AC-12 fit, checks', HEAVY, () => {
  const source = `# Harbour\n\n${before(6)}\n\n${BLEED}\n\n${after(8)}`;

  it('AC-12: with images.minScale 70 (and a min piece) the placed picture gives no IMAGE_FLOATED, IMAGE_MOVED or IMAGE_FIT_UNSETTLED, and is placed', async () => {
    for (const piece of [BLEED, '![[map.png|bleed|min 40%]]']) {
      const run = await exportBook(source.replace(BLEED, piece), {
        extra: {images: {minScale: 70}},
      });
      expect(run.pages, piece).toHaveLength(2);
      expectBleedPage(run.pages[1]);
      for (const code of [
        'IMAGE_FLOATED',
        'IMAGE_MOVED',
        'IMAGE_FIT_UNSETTLED',
      ]) {
        expect(run.report, `${piece}: ${code}`).not.toContain(code);
      }
    }
  });

  it('AC-12: images.minDpi uses the drawn size of a bleed picture: 300 px over 918 pt is 24 dpi (warns at minDpi 30, not at 20)', async () => {
    const warn = await exportBook(source, {}, {minDpi: 30});
    expect(warn.pages).toHaveLength(2);
    expect(warn.report).toContain('IMAGE_LOW_DPI');
    expect(warn.report).toMatch(
      /\| IMAGE_LOW_DPI \| "assets\/map\.png": 24 dpi at 324\.0 mm \(min 30\) \|/,
    );
    const quiet = await exportBook(source, {}, {minDpi: 20});
    expect(quiet.pages).toHaveLength(2);
    expect(quiet.report).not.toContain('IMAGE_LOW_DPI');
  });

  it('AC-12: images.minDpi uses the drawn size of a page picture: 800 px over the text width (113.0 mm) is 180 dpi', async () => {
    const wide = source.replace(BLEED, '![[wide.png|page]]');
    const warn = await exportBook(wide, {}, {minDpi: 181});
    expect(warn.report).toMatch(
      /\| IMAGE_LOW_DPI \| "assets\/wide\.png": 180 dpi at 113\.0 mm \(min 181\) \|/,
    );
    const quiet = await exportBook(wide, {}, {minDpi: 180});
    expect(quiet.report).not.toContain('IMAGE_LOW_DPI');
  });
});

describe('RPG Publisher US-019 AC-13 the written .typ', HEAVY, () => {
  const cases: [string, string, (pages: PdfPage[]) => void][] = [
    [
      'the AC-2 example',
      `# Harbour\n\n${before(6)}\n\n${BLEED}\n\n${after(8)}`,
      (pages) => {
        expect(pages).toHaveLength(2);
        expectBleedPage(pages[1]);
      },
    ],
    [
      'the column example',
      `# Harbour\n\n## Shoals %% columns %%\n\n${filler(6, 'Bw')}\n\n${BLEED}\n\n${filler(10, 'Aw')}\n\n## Tides\n\n${filler(2, 'Tw')}`,
      (pages) => {
        expect(pages).toHaveLength(3);
        expectBleedPage(pages[1]);
      },
    ],
  ];
  for (const [name, source, placed] of cases) {
    it(`AC-13: the exported .typ of ${name} recompiles to the same pages and pictures`, async () => {
      const run = await exportBook(source);
      placed(run.pages);
      const again = readPdfPages(await compileSource(run.typ, run.files));
      expect(again).toHaveLength(run.pages.length);
      const shape = (p: PdfPage) => ({
        size: [Math.round(p.width), Math.round(p.height)],
        text: p.text,
        footer: p.footer,
        header: p.header,
        images: p.images.map((i) => [
          Math.round(i.width),
          Math.round(i.height),
          Math.round(i.x),
          Math.round(i.y),
        ]),
        clip: p.clip,
      });
      expect(again.map(shape)).toEqual(run.pages.map(shape));
    });
  }
});
