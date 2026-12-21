// RPG Publisher US-021 (#49, #101, first step) AC-10 — the warning of a
// picture that does not fit (`MARGINALIA_PICTURE_SHRUNK`: once per declaration,
// at its line, with the smallest lines that fitted, rounded down), the books
// the picture is composed in (AC-9 sections, a shared page, a cleared section,
// two columns, an entries chapter with an overflow page and a creature picture
// page, roman and unnumbered front matter, added blank pages, page numbers
// off, a template's footer), and the same footer from the other forms of the
// output: Book's export and the exported folder compiled again (SCAR-046; the
// Book preview and Publish Game are in tests/integration/rpgp-issue-101-routes
// at the root). Red until #101 is implemented (G2, 2026-12-21); the controls
// pass today. Invented text only (SCAR-035); generous timeouts (SCAR-030);
// every compile has its own books and folders (SCAR-047).
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
  isBlank,
  pageOf,
  type BookOptions,
} from '../support/book';
import {ENTRIES} from '../support/entries';
import {compileEntries, disposeEntriesCompiler} from '../support/entries-pdf';
import {png} from '../support/images';
import {readPdfPages, type PdfPage} from '../support/pdf';
import {body, book} from '../support/rpgp-issue-100-pdf';
import {
  chapter,
  folioOf,
  folioWidth,
  footerPicture,
  footerSize,
  furniture,
  geometry,
  HEAVY,
  linesThatFit,
  mark,
  noRoomPattern,
  pictureHeight,
  reportRows,
  romanWidth,
  roomD,
  shrunkPattern,
  SIDES,
  TEXT_WIDTH_PT,
} from '../support/rpgp-issue-101';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {exportBook} from '../support/rpgp-us-018';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const IMAGES = {
  // A raster file: Typst draws an SVG as paths, which `footerImages` cannot see.
  'Sample/assets/lantern.png': png(40, 20),
  'Sample/assets/bow.png': png(30, 30),
  'Sample/assets/banner.png': png(800, 20),
};
const onePage = (row: string): string => `# Harbour\n\n${mark(row)}\n\nText.`;
const shrunk = (report: string) =>
  reportRows(report, 'MARGINALIA_PICTURE_SHRUNK');
/** The message of AC-10 for `set` lines of which `fit` fit (G3 F9: the whole text, one of the three source forms of the owner's Q1). */
const message = shrunkPattern;
/** An export with the vault pictures of this file beside the book's. */
const exported = (
  source: string,
  options: BookOptions = {},
  more: Record<string, unknown> = {},
) =>
  exportBook(
    source,
    {...options, images: {...IMAGES, ...options.images}},
    {
      readAsset: async (from: string) =>
        IMAGES[from as keyof typeof IMAGES] ?? BOOK_IMAGES[from],
      ...more,
    },
  );

describe(
  'RPG Publisher US-021 AC-10 the warning of a picture that is too tall (export report)',
  HEAVY,
  () => {
    it('AC-10: 3 lines at a 25 mm margin: one warning at the declaration’s line, 2.8 lines fit, over many pages', async () => {
      const out = await exported(
        `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\n${filler(45)}`,
        {furniture: furniture(3)},
      );
      expect(out.pages.length).toBeGreaterThan(2);
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.line).toBe(3);
      expect(rows[0]!.message).toMatch(message(3, 2.8));
      // The picture is printed all the same, at D, on every page.
      for (const page of out.pages)
        expect(footerPicture(page).height).toBeCloseTo(roomD(25), 1);
    });

    it('AC-10: one warning per declaration that was shrunk, none for the one that fits or for text', async () => {
      const out = await exported(
        [
          `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\nText.`,
          `# Pier\n\n${mark('Pier only')}\n\nText.`,
          `# Quay\n\n${mark('![[tall.png]]')}\n\nText.`,
        ].join('\n\n'),
        {furniture: furniture(3), extra: {breakBefore: {h1: 'page'}}},
      );
      expect(shrunk(out.report).map((r) => r.line)).toEqual([3, 15]);
    });

    it.each([
      // lines, bottom margin (mm), body (pt)
      [10, 25, 10],
      [4, 30, 10],
      [3, 20, 10],
      [3, 18, 10],
      [3, 25, 12],
      [2, 13, 10],
    ])(
      'AC-10: %s lines at %s mm and %s pt: the warning names the lines that fit, rounded down',
      async (lines, mm, bodySize) => {
        const out = await exported(onePage('![[map.png]]'), {
          ...geometry(mm, bodySize),
          furniture: furniture(lines),
        });
        const rows = shrunk(out.report);
        expect(rows).toHaveLength(1);
        expect(rows[0]!.message).toMatch(
          message(lines, linesThatFit(roomD(mm, bodySize), bodySize)),
        );
        expect(rows[0]!.line).toBe(3);
      },
    );

    it.each([
      [1, 25],
      [1.5, 25],
      [2, 25],
      [2, 14],
      [3, 30],
      [10, 30],
    ])(
      'AC-10: %s lines at %s mm warn exactly when the picture is taller than D',
      async (lines, mm) => {
        const out = await exported(onePage('![[map.png]]'), {
          ...geometry(mm),
          furniture: furniture(lines),
        });
        const fits = pictureHeight(lines) <= roomD(mm) + 1e-9;
        expect(shrunk(out.report)).toHaveLength(fits ? 0 : 1);
      },
    );

    it('AC-10 control: a text-only marginalia never warns about a picture, at any lines or margin', async () => {
      const out = await exported(onePage('Watch ◆ pier'), {
        ...geometry(13),
        furniture: furniture(10),
      });
      expect(shrunk(out.report)).toEqual([]);
    });

    it('AC-10: with page numbers off no picture is printed and nothing is warned', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        furniture: furniture(10, 'right', {folios: false}),
      });
      expect(shrunk(out.report)).toEqual([]);
      expect(out.pages[0]!.footerImages).toEqual([]);
      expect(out.pages[0]!.footer.trim()).toBe('');
    });

    it('AC-10: strict mode reports it and still exports', async () => {
      const out = await exported(
        onePage('![[map.png]]'),
        {furniture: furniture(3)},
        {settings: {...DEFAULT_WARNING_SETTINGS, strictMode: true}},
      );
      expect(out.pages).toHaveLength(1);
      expect(shrunk(out.report)).toHaveLength(1);
    });

    it('AC-10: where no room is left (D under 1 pt) no picture is drawn, the rest of the row is, and the message says so', async () => {
      const out = await exported(onePage('Watch ![[map.png]] pier'), {
        ...geometry(0, 1),
        furniture: furniture(2),
      });
      expect(roomD(0, 1)).toBeLessThan(1);
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.message).toMatch(noRoomPattern(2));
      expect(out.pages[0]!.footerImages).toEqual([]);
      expect(out.pages[0]!.footer).toMatch(/Watch.*pier/);
    });

    it('AC-10: a row that is too tall and too wide gives both warnings, for their own causes, at one line', async () => {
      const out = await exported(onePage('![[banner.png]]'), {
        furniture: furniture(3),
      });
      expect(shrunk(out.report).map((r) => r.line)).toEqual([3]);
      const small = reportRows(out.report, 'MARGINALIA_SMALL');
      expect(small.map((r) => r.line)).toEqual([3]);
      // Drawn at D high, then scaled as a whole to its room (40 : 1).
      const picture = footerPicture(out.pages[0]!);
      expect(picture.width / picture.height).toBeCloseTo(40, 0);
      expect(picture.height).toBeLessThan(roomD(25));
    });

    it('AC-10: a banner at 2 lines is scaled to its room and keeps MARGINALIA_SMALL, as in AC-3 (3.8 pt beside a two-digit folio)', async () => {
      const out = await exported(chapter('![[banner.png]]', 12), {
        extra: {breakBefore: {h1: 'page', h2: 'page'}},
      });
      expect(shrunk(out.report)).toEqual([]);
      const small = reportRows(out.report, 'MARGINALIA_SMALL');
      expect(small).toHaveLength(1);
      expect(small[0]!.message).toContain('at 3.8 pt');
      expect(small[0]!.line).toBe(3);
    });
  },
);

describe.each(SIDES)(
  'RPG Publisher US-021 AC-10 composed with the sections of AC-9 (%s pages)',
  HEAVY,
  (name, side) => {
    const facing = name === 'facing';
    /** 1 em between the folio and the near edge of the row. */
    function gap(page: PdfPage, index: number, digits: number): number {
      const folio = folioOf(page, index);
      const picture = footerPicture(page);
      return facing && index % 2 === 0
        ? folio.x - picture.right
        : (page.footerRuns.find((run) => run.text.includes('Watch'))?.x ??
            picture.left) -
            (folio.x + folioWidth(digits));
    }

    it('AC-10: lantern, lantern, bow, lantern, each at 2 lines, its own width, at the same place; an empty declaration clears it', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch ![[lantern.png]]'],
          [2, 'Combat'],
          [3, 'Ranged', '![[bow.png]]'],
          [3, 'Melee'],
          [2, 'Magic', ''],
        ]),
        {
          ...side,
          extra: {breakBefore: {h1: 'page', h2: 'page', h3: 'page'}},
          images: IMAGES,
        },
      );
      const at = (n: string) => pageOf(pages, body(n)) - 1;
      const want: [string, number][] = [
        ['Rules', 35.4],
        ['Combat', 35.4],
        ['Ranged', 17.7],
        ['Melee', 35.4],
      ];
      for (const [section, width] of want) {
        const page = pages[at(section)]!;
        const picture = footerPicture(page, section);
        expect(picture.height, section).toBeCloseTo(17.7, 1);
        expect(picture.width, section).toBeCloseTo(width, 1);
        expect(picture.bottom, section).toBeCloseTo(
          folioOf(page, at(section)).top,
          1,
        );
        expect(gap(page, at(section), 1), section).toBeCloseTo(footerSize(), 0);
      }
      expect(pages[at('Magic')]!.footerImages).toEqual([]);
    });

    it('AC-10: a page where two chapters start shows the last one’s picture, at its own size', async () => {
      const {pages} = await compileBook(
        `# Harbour\n\n${mark('![[lantern.png]]')}\n\nShort.\n\n# Pier\n\n${mark('![[bow.png]]')}\n\nShort.`,
        {facingPages: facing, images: IMAGES},
      );
      expect(pages).toHaveLength(1);
      const picture = footerPicture(pages[0]!);
      expect(picture.width).toBeCloseTo(17.7, 1);
      expect(picture.height).toBeCloseTo(17.7, 1);
    });

    it('AC-10: in two columns the room is the text area’s width, not a column’s, and the picture stands as on other pages', async () => {
      const {pages} = await compileBook(
        `# Harbour\n\n${mark('![[banner.png]]')}\n\n## Rules %% columns %%\n\n${filler(24)}`,
        {...side, images: IMAGES},
      );
      expect(pages.length).toBeGreaterThan(1);
      const picture = footerPicture(pages[0]!);
      // One digit: the room beside the folio is the text width less it and 1 em.
      const room = facing
        ? TEXT_WIDTH_PT - folioWidth(1) - footerSize()
        : (TEXT_WIDTH_PT - folioWidth(1)) / 2 - footerSize();
      expect(picture.width).toBeGreaterThan(room - 0.8);
      expect(picture.width).toBeLessThan(room + 0.8);
      expect(picture.bottom).toBeCloseTo(folioOf(pages[0]!, 0).top, 1);
    });

    it('AC-10: blank pages that a break adds keep only their folio; the pages around them have the picture', async () => {
      const {pages} = await compileBook(
        book([
          [1, 'Rules', 'Watch ![[lantern.png]]'],
          [2, 'Combat'],
          [2, 'Magic'],
        ]),
        {
          ...side,
          images: IMAGES,
          extra: {breakBefore: {h1: 'page', h2: 'right', h3: 'page'}},
        },
      );
      const blanks = pages.flatMap((p, i) => (i > 0 && isBlank(p) ? [i] : []));
      expect(blanks.length > 0, 'a blank page is added').toBe(facing);
      for (const [i, page] of pages.entries()) {
        if (blanks.includes(i))
          expect(page.footerImages, `blank ${i + 1}`).toEqual([]);
        else
          expect(footerPicture(page, `page ${i + 1}`).height).toBeCloseTo(
            17.7,
            1,
          );
      }
    });

    it('AC-10: roman front matter prints the picture beside the roman folio, `viii` being wider than `12`', async () => {
      const {pages} = await compileBook(
        `# Imprint\n\n${mark('![[lantern.png]]')}\n\n${filler(150)}\n\n# Harbour\n\n${mark('![[lantern.png]]')}\n\nText.`,
        {
          ...side,
          images: IMAGES,
          extra: {
            headingRules: {Imprint: 'colophon'},
            book: {romanFrontMatter: true},
          },
        },
      );
      const viii = pages.findIndex((p) =>
        p.footerRuns.some((r) => r.text.trim() === 'viii'),
      );
      expect(viii, 'a page numbered viii exists').toBeGreaterThan(-1);
      const page = pages[viii]!;
      const folio = folioOf(page, viii, true);
      const picture = footerPicture(page);
      expect(picture.height).toBeCloseTo(17.7, 1);
      expect(picture.bottom).toBeCloseTo(folio.top, 1);
      const width = romanWidth('viii');
      const right = facing && viii % 2 === 0;
      if (right) expect(folio.x - picture.right).toBeCloseTo(footerSize(), 0);
      else
        expect(picture.left - (folio.x + width)).toBeCloseTo(footerSize(), 0);
    });

    it('AC-10: an unnumbered front matter page has no picture; the numbered pages after it do', async () => {
      const {pages} = await compileBook(
        `# Imprint\n\n${mark('![[lantern.png]]')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('![[lantern.png]]')}\n\n${body('Harbour')}`,
        {
          ...side,
          images: IMAGES,
          extra: {
            headingRules: {Imprint: 'colophon'},
            book: {romanFrontMatter: false},
          },
        },
      );
      const front = pageOf(pages, 'Printed by') - 1;
      expect(pages[front]!.footerImages).toEqual([]);
      const main = pageOf(pages, body('Harbour')) - 1;
      expect(footerPicture(pages[main]!).height).toBeCloseTo(17.7, 1);
    });

    it('AC-10: with page numbers off the template’s footer prints and no picture; with them on Book’s footer wins, as today', async () => {
      const template = bytes(
        '#let template(doc) = { set page(footer: [TemplateFooter]); doc }\n',
      );
      const files = {'template.typ': template};
      const source = onePage('Watch ![[map.png]]');
      const off = await compileBook(source, {
        ...side,
        furniture: null,
        over: {template: true, templateHook: true},
        files,
      });
      expect(off.pages[0]!.footer).toBe('TemplateFooter');
      expect(off.pages[0]!.footerImages).toEqual([]);
      const on = await compileBook(source, {
        ...side,
        over: {template: true, templateHook: true},
        files,
      });
      expect(on.pages[0]!.footer).not.toContain('TemplateFooter');
      expect(on.pages[0]!.footer).toContain('Watch');
      expect(footerPicture(on.pages[0]!).height).toBeCloseTo(17.7, 1);
    });
  },
);

describe.each([true, false])(
  'RPG Publisher US-021 AC-10 an entries chapter (facing=%s)',
  HEAVY,
  (facingPages) => {
    it('AC-10: its pages and an overflow page print the picture, a creature’s picture page does not', async () => {
      const creature = (n: string, yaml: string[], text: string): string =>
        `### ${n}\n\n\`\`\`o2t-entry\nmight: 4\n${yaml.join('\n')}\n\`\`\`\n${text}`;
      const {pages, places, ends} = await compileEntries(
        `# Book\n\n${mark('Watch ![[map.png]]')}\n\nIntro.\n\n## Menagerie\n\nIntro.\n\n${creature('Bog Wight', ['layout: full-image', 'illustration: "![](assets/e-wide.png)"'], 'Short.')}\n\n${creature('Fen Hare', ['layout: page-text'], filler(14))}\n\n${creature('Dune Cat', ['layout: page-text'], 'Short.')}`,
        {
          over: {
            headingRules: {Menagerie: 'entries'},
            entries: {...ENTRIES, fullImageHeader: true},
          },
          images: {
            'Sample/assets/e-wide.png': png(300, 200),
            'Sample/assets/map.png': png(300, 200),
          },
          book: {facingPages},
        },
      );
      const overflow = ends.find((e) => (e.overflowLines ?? 0) > 0);
      expect(overflow, 'an entry runs on to an overflow page').toBeDefined();
      const wight = places.find((p) => p.heading === 'Bog Wight')!.page;
      expect(pages[wight]!.hasImage, 'the picture page').toBe(true);
      expect(pages[wight]!.footerImages).toEqual([]);
      const named = new Set([
        ...places.map((p) => p.page - 1),
        ...ends.map((e) => e.page - 1),
        overflow!.page - 1,
      ]);
      let drawn = 0;
      for (const i of named) {
        if (i === wight) continue;
        const picture = footerPicture(pages[i]!, `page ${i + 1}`);
        expect(picture.height).toBeCloseTo(17.7, 1);
        expect(picture.bottom).toBeCloseTo(
          pages[i]!.footerRuns.find((r) => /^\d+$/.test(r.text.trim()))!.top,
          1,
        );
        drawn++;
      }
      expect(drawn).toBeGreaterThan(2);
      expect(pages[overflow!.page - 1]!.header).toContain('continued');
    });
  },
);

describe(
  'RPG Publisher US-021 AC-10 the same footer from every form of the output (SCAR-046)',
  HEAVY,
  () => {
    const source = `# Harbour\n\n${mark('Watch ◆ ![[map.png]]')}\n\n${filler(40)}\n\n## Pier\n\n${mark('![[tall.png]]')}\n\n${filler(20)}`;
    const seen = (pages: PdfPage[]) =>
      pages.map((p) => [p.footer, p.footerRuns, p.footerImages]);

    it.each([
      ['facing', true],
      ['single', false],
    ])(
      'AC-10: Book’s export and the exported Typst compiled again draw what compileBook draws (3 lines, right, 30 mm; %s)',
      async (_, facingPages) => {
        const options: BookOptions = {
          facingPages,
          ...geometry(30, 10, facingPages),
          furniture: furniture(3, 'right'),
        };
        const direct = await compileBook(source, options);
        const out = await exportBook(source, options);
        const again = readPdfPages(await compileSource(out.typ, out.files));
        expect(direct.pages.length).toBeGreaterThan(2);
        expect(seen(out.pages)).toEqual(seen(direct.pages));
        expect(seen(again)).toEqual(seen(direct.pages));
        // Not the 1.4.2 picture: 3 lines high, on the baseline.
        const picture = footerPicture(direct.pages[0]!);
        expect(picture.height).toBeCloseTo(pictureHeight(3), 1);
        expect(out.report).not.toContain('MARGINALIA_PICTURE_SHRUNK');
      },
    );
  },
);
