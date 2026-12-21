// RPG Publisher US-021 (#49, #77) AC-3, AC-4 — the marginalia fitted to the
// folio row, measured in the PDF, and the images that only the row uses.
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  MAP_PATH,
  BOOK_IMAGES,
  type BookOptions,
} from '../support/book';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {A5_PRINT} from '../support/convert';
import {png} from '../support/images';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {exportBook, PT_PER_MM} from '../support/rpgp-us-018';
import {footerSize, pictureHeight} from '../support/rpgp-issue-101';

afterAll(disposeBookCompiler);

const HEAVY = {timeout: 120_000};
const mark = (value: string): string => `%% chapter-marginalia: ${value} %%`;
const LONG =
  'Lantern symbols from the old sea watch along the eastern harbour wall and the long stone pier';
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

/** The text area of a page of the A5 test book, in points from the left edge. */
function textArea(index: number, facing: boolean): [number, number] {
  const {inside, outside} = A5_PRINT.margins;
  const width = A5_PRINT.pageWidth;
  const left = facing && index % 2 === 1 ? outside : inside;
  const right = facing && index % 2 === 1 ? inside : outside;
  return [left * PT_PER_MM, (width - right) * PT_PER_MM];
}

/** The folio's run of page `index`. */
function folio(page: PdfPage, index: number) {
  const run = page.footerRuns.find((r) => r.text.trim() === String(index + 1));
  if (run === undefined) throw new Error(`no folio on page ${index + 1}`);
  return run;
}

/** The images in front and at the end show both edges of the row. */
const FRAMED = `![[map.png]] ${LONG} ◆ ![[tall.png]]`;

describe('RPG Publisher US-021 marginalia fitted to the row', HEAVY, () => {
  it('reader control: the footer images are read where they are drawn', async () => {
    const [page] = readPdfPages(
      await compileSource(
        '#set page(width: 300pt, height: 200pt, margin: 40pt, numbering: "1", footer: place(top + left, scale(50%, origin: top + left, image("m.png", width: 60pt))))\nBody. #image("m.png", width: 30pt)',
        {'m.png': BOOK_IMAGES[MAP_PATH] as Uint8Array},
      ),
    );
    expect(page?.images).toHaveLength(2);
    expect(page?.footerImages).toHaveLength(1);
    const image = page!.footerImages[0]!;
    expect(image.left).toBeCloseTo(40, 1);
    expect(image.right).toBeCloseTo(70, 1);
    expect(image.bottom - image.top).toBeCloseTo(20, 1);
    expect(image.top).toBeGreaterThan(160);
  });

  it.each([true, false])(
    'AC-3: a long row ends at the text edge and keeps its gap to the folio (facing=%s)',
    async (facingPages) => {
      const body = filler(64);
      const plain = await compileBook(`# Harbour\n\n${body}`, {facingPages});
      const {pages} = await compileBook(
        `# Harbour\n\n${mark(FRAMED)}\n\n${body}`,
        {facingPages},
      );
      expect(pages.length).toBeGreaterThan(3);
      expect(pages).toHaveLength(plain.pages.length);
      const scales = new Set<string>();
      for (const [index, page] of pages.entries()) {
        const at = folio(page, index);
        expect(at).toEqual(folio(plain.pages[index]!, index));
        expect(page.text).toBe(plain.pages[index]?.text);
        const [left, right] = textArea(index, facingPages);
        const [first, last] = page.footerImages;
        expect(page.footerImages).toHaveLength(2);
        const words = page.footerRuns.find((r) => r.text.includes('Lantern'))!;
        scales.add(words.size.toFixed(3));
        expect(words.size).toBeLessThan(at.size);
        expect(words.top).toBeCloseTo(at.top, 1);
        // Source order on one line: picture, words, picture.
        expect(words.x).toBeGreaterThan(first!.right - 0.01);
        expect(last!.left).toBeGreaterThan(words.x);
        if (facingPages && index % 2 === 0) {
          // A right page: from the text's left edge to 1em before the folio.
          expect(first!.left).toBeCloseTo(left, 0);
          expect(at.x - last!.right).toBeCloseTo(at.size, 0);
        } else {
          // From 1em after the folio (one digit, under 6 pt) to the right edge.
          expect(first!.left - at.x).toBeGreaterThan(at.size + 3);
          expect(first!.left - at.x).toBeLessThan(at.size + 6);
          expect(last!.right).toBeCloseTo(right, 0);
        }
        for (const [image, ratio] of [
          [first!, 1.5],
          [last!, 2 / 3],
        ] as const) {
          const height = image.bottom - image.top;
          expect((image.right - image.left) / height).toBeCloseTo(ratio, 2);
          // Scaled with the text, not on its own: 2 lines high at the
          // footer's size (AC-10, #101; was 1 em).
          expect(height).toBeCloseTo(
            words.size * (pictureHeight(2) / footerSize()),
            1,
          );
          // The foot stands on the baseline (AC-10; was a fifth below it).
          expect(image.bottom - at.top).toBeCloseTo(0, 1);
        }
      }
      // The same on every page of the chapter (SCAR-021).
      expect(scales.size).toBe(1);
    },
  );

  it.each([true, false])(
    'AC-3: the row shrinks only when it has to, at any length (facing=%s)',
    async (facingPages) => {
      let shrunk = 0;
      let before = Infinity;
      for (let n = 1; n <= 16; n++) {
        const row = `${'harbour '.repeat(n)}![[tall.png]]`;
        const {pages} = await compileBook(
          `# Harbour\n\n${mark(row)}\n\nText.`,
          {facingPages},
        );
        const page = pages[0]!;
        const at = folio(page, 0);
        const words = page.footerRuns.find((r) => r.text.includes('harbour'))!;
        const [left, right] = textArea(0, facingPages);
        const end = page.footerImages[0]!.right;
        expect(words.x, `n=${n}`).toBeGreaterThan(left - 0.1);
        expect(end).toBeLessThan(right + 0.1);
        if (facingPages) expect(at.x - end).toBeGreaterThan(at.size - 0.1);
        else expect(words.x - at.x).toBeGreaterThan(at.size);
        // Below full size the room is used up.
        const free = facingPages ? words.x - left : right - end;
        if (words.size < at.size - 0.01) {
          shrunk++;
          expect(free).toBeLessThan(0.5);
        } else expect(words.size).toBeCloseTo(at.size, 2);
        expect(words.size).toBeLessThanOrEqual(before);
        before = words.size;
      }
      // Both cases did occur (SCAR-023).
      expect(shrunk).toBeGreaterThan(2);
      expect(shrunk).toBeLessThan(15);
    },
  );

  it('AC-3: roman folios and other margins are measured, not assumed', async () => {
    const margins = {...A5_PRINT.margins, inside: 40, outside: 30};
    const {pages} = await compileBook(
      `# Imprint\n\n${mark(FRAMED)}\n\nPrinted by nobody.\n\n# Harbour\n\nText.`,
      {
        over: {page: {...A5_PRINT, margins}},
        extra: {
          headingRules: {Imprint: 'colophon'},
          book: {romanFrontMatter: true},
        },
      },
    );
    const at = pages.findIndex((page) => page.footer.includes('Lantern'));
    expect(at).toBeGreaterThan(-1);
    const page = pages[at]!;
    const number = page.footerRuns.find((r) => /^[ivx]+$/.test(r.text.trim()))!;
    const [first, last] = page.footerImages;
    const even = at % 2 === 1;
    const left = (even ? margins.outside : margins.inside) * PT_PER_MM;
    const right =
      (A5_PRINT.pageWidth - (even ? margins.inside : margins.outside)) *
      PT_PER_MM;
    if (even) {
      expect(first!.left).toBeGreaterThan(number.x + number.size);
      expect(last!.right).toBeCloseTo(right, 0);
    } else {
      expect(first!.left).toBeCloseTo(left, 0);
      expect(number.x - last!.right).toBeCloseTo(number.size, 0);
    }
  });

  it('AC-10: a picture smaller than the row is enlarged to it (AC-3 had it never enlarged, #101)', async () => {
    const {pages} = await compileBook(
      `# Harbour\n\n${mark('Watch ![[dot.png]] ![[map.png]]')}\n\nText.`,
      {images: {'Sample/assets/dot.png': png(6, 4)}},
    );
    const heights = pages[0]!.footerImages.map((i) => i.bottom - i.top);
    expect(heights[0]).toBeCloseTo(pictureHeight(2), 1);
    expect(heights[1]).toBeCloseTo(pictureHeight(2), 1);
  });

  it('AC-3: a row of one picture stands beside the folio', async () => {
    const {pages} = await compileBook(
      `# Harbour\n\n${mark('![[map.png]]')}\n\nText.`,
    );
    expect(pages[0]?.footer.trim()).toBe('1');
    expect(pages[0]?.footerImages).toHaveLength(1);
  });

  it('AC-4: an SVG and a name with blanks and brackets, in both forms of reference', async () => {
    const options: BookOptions = {
      images: {
        'Sample/assets/foot mark (2).svg': bytes(
          '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><rect width="40" height="20" fill="#123456"/></svg>',
        ),
        'Sample/assets/foot mark.png': png(30, 20),
      },
    };
    const {pages, result} = await compileBook(
      `# Harbour\n\n${mark('![[foot mark (2).svg]] A ![](assets/foot%20mark.png) B ![x](<assets/foot mark.png>) C ![](assets/foot%20mark%20(2).svg) D')}\n\nText.`,
      options,
    );
    expect(result.warnings).toEqual([]);
    expect(result.assets.map((use) => use.to).sort()).toEqual([
      'assets/foot mark (2).svg',
      'assets/foot mark.png',
    ]);
    expect(pages[0]?.footer).toMatch(/A.*B.*C.*D/);
    expect(pages[0]?.footer).not.toContain('foot');
    expect(pages[0]?.images.length).toBe(2);
  });

  it('AC-4: the same picture in the footer and the body is copied once', async () => {
    const {pages, result} = await compileBook(
      `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\n![](assets/map.png)\n\nText.\n\n# Pier\n\n${mark('Pier ![](assets/map.png)')}\n\nText.`,
    );
    expect(result.warnings).toEqual([]);
    expect(result.assets).toEqual([{from: MAP_PATH, to: 'assets/map.png'}]);
    // The last chapter on the page has the row; the body keeps its picture.
    expect(pages[0]?.footerImages).toHaveLength(1);
    expect(pages[0]?.images).toHaveLength(2);
  });

  it('AC-4: the property carries a picture too, and it stays out of the body', async () => {
    const {pages, result} = await compileBook(
      `---\nchapter-marginalia: "Watch ◆ ![[map.png]]"\n---\n# Harbour\n\n${filler(20)}`,
    );
    expect(result.assets).toHaveLength(1);
    expect(pages.length).toBeGreaterThan(1);
    for (const page of pages) {
      expect(page.footerImages).toHaveLength(1);
      expect(page.images).toHaveLength(1);
      expect(page.text).not.toContain('map');
    }
  });

  it('AC-4: a missing and an unreadable picture warn once each; the rest prints on every page', async () => {
    const {pages, result} = await compileBook(
      `# Harbour\n\n${mark('Watch ![[gone.png]] ◆ ![[broken.png]] ![[gone.png]] ![[map.png]] pier')}\n\n${filler(45)}`,
      {images: {'Sample/assets/broken.png': bytes('no picture')}},
    );
    expect(result.warnings.map(({code, line}) => [code, line])).toEqual([
      ['ASSET_MISSING', 3],
      ['ASSET_INVALID', 3],
    ]);
    expect(result.assets.map((use) => use.to)).toEqual(['assets/map.png']);
    expect(pages.length).toBeGreaterThan(2);
    for (const [index, page] of pages.entries()) {
      folio(page, index);
      expect(page.footer).toMatch(/Watch\s+◆\s+pier/u);
      expect(page.footerImages).toHaveLength(1);
    }
  });

  it('AC-4: a row whose only picture is missing leaves the folio as it was', async () => {
    const source = (row: string): string => `# Harbour\n\n${row}Text.`;
    const plain = await compileBook(source(''));
    const book = await compileBook(source(`${mark('![[gone.png]]')}\n\n`));
    expect(book.result.warnings.map((w) => w.code)).toEqual(['ASSET_MISSING']);
    expect(book.pages[0]?.footerRuns).toEqual(plain.pages[0]?.footerRuns);
  });

  it('AC-4: the exported Typst gives the same footer when it is compiled again', async () => {
    const out = await exportBook(
      `# Harbour\n\n${mark(FRAMED)}\n\n${filler(45)}`,
    );
    const again = readPdfPages(await compileSource(out.typ, out.files));
    expect(again.length).toBeGreaterThan(2);
    const row = (page: PdfPage) => [page.footerRuns, page.footerImages];
    expect(again.map(row)).toEqual(out.pages.map(row));
    expect(again.every((page) => page.footerImages.length === 2)).toBe(true);
  });

  it.each([true, false])(
    'AC-3: warns exactly when the row is shrunk below 6 pt (facing=%s)',
    async (facingPages) => {
      const seen = {warned: 0, shrunkOnly: 0, full: 0};
      for (let n = 2; n <= 26; n += 2) {
        const out = await exportBook(
          `# Harbour\n\n${mark('harbour '.repeat(n))}\n\nText.`,
          {facingPages},
        );
        const size = out.pages[0]!.footerRuns.find((r) =>
          r.text.includes('harbour'),
        )!.size;
        const rows = out.report.match(/MARGINALIA_SMALL \| The.*/g) ?? [];
        expect(rows, `n=${n} at ${size} pt`).toHaveLength(size < 6 ? 1 : 0);
        if (size < 6) {
          seen.warned++;
          const shown = (Math.floor(size * 10) / 10).toFixed(1);
          expect(rows[0]).toContain(`at ${shown} pt`);
        } else if (size < 8.99) seen.shrunkOnly++;
        else seen.full++;
      }
      expect(Math.min(...Object.values(seen))).toBeGreaterThan(0);
    },
  );

  it('AC-3: one warning per chapter over many pages, at each declaration', async () => {
    const long = 'harbour '.repeat(30);
    const out = await exportBook(
      `# Harbour\n\n${mark(long)}\n\n${filler(40)}\n\n# Pier\n\n${mark(long)}\n\n${filler(20)}\n\n# Quay\n\n${mark('Short')}\n\nText.`,
    );
    expect(out.pages.length).toBeGreaterThan(3);
    const lines = [...out.report.matchAll(/MARGINALIA_SMALL \| The.*/g)];
    expect(lines).toHaveLength(2);
    expect(lines[0]?.[0]).toMatch(/\| 3 \|/);
    expect(lines[1]?.[0]).toMatch(/\| 87 \|/);
  });

  it('AC-3: a book with small page numbers does not warn while the row fits', async () => {
    const fonts = structuredClone(DEFAULT_FONTS);
    fonts.body.size = 6;
    const out = await exportBook(`# Harbour\n\n${mark('Watch')}\n\nText.`, {
      over: {fonts},
    });
    const watch = out.pages[0]!.footerRuns.find((r) => r.text === 'Watch')!;
    expect(watch.size).toBeLessThan(6);
    expect(out.report).not.toContain('MARGINALIA_SMALL');
  });

  it('AC-3: strict mode reports it and still exports', async () => {
    const out = await exportBook(
      `# Harbour\n\n${mark('harbour '.repeat(30))}\n\nText.`,
      {},
      {settings: {...DEFAULT_WARNING_SETTINGS, strictMode: true}},
    );
    expect(out.pages).toHaveLength(1);
    expect(out.report).toContain('MARGINALIA_SMALL');
  });
});
