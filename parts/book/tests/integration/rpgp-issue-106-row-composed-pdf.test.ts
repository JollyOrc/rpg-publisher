// RPG Publisher US-021 (#49, #106) AC-11 — the vertical alignment composed
// with the rest of the book, and the same footer from the other forms of the
// output: the sections of AC-9 (lantern, lantern, bow, lantern), a row of text,
// an ornament and two pictures (each stands by the same rule, the words stay on
// the baseline), two columns, blank pages that a break adds, roman and
// unnumbered front matter, an entries chapter with an overflow page and a
// creature's picture page, page numbers off, a custom footer template (Book's
// wins with page numbers on, as today), the running header at level 1 and 3
// untouched, and Book's export and the exported Typst folder compiled again
// (SCAR-046; the Book preview and Publish Game are in
// tests/integration/rpgp-issue-106-routes at the root). Red until #106 is
// implemented (G2, 2026-12-21); the controls (named so) pass today. Invented
// text only (SCAR-035); explicit time limits (SCAR-030); every compile has its
// own sources (SCAR-047).
import {afterAll, describe, expect, it} from 'vitest';
import {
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
import {exportBook} from '../support/rpgp-us-018';
import {
  against,
  chapter,
  expectReach,
  folioOf,
  footerPicture,
  furniture,
  geometry,
  HEAVY,
  mark,
  pictureHeight,
  reach,
  reportRows,
  PAGE_BREAKS,
  SIDES,
  type RowAlign,
} from '../support/rpgp-issue-106';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const IMAGES = {
  // Raster files: Typst draws an SVG as paths, which `footerImages` cannot see.
  'Sample/assets/lantern.png': png(40, 20),
  'Sample/assets/bow.png': png(30, 30),
  'Sample/assets/banner.png': png(800, 20),
};
const onePage = (row: string): string => `# Harbour\n\n${mark(row)}\n\nText.`;
const H2 = pictureHeight(2);
const ALIGNED = ['top', 'center'] as const;

describe.each(SIDES)(
  'RPG Publisher US-021 AC-11 composed with the sections of AC-9 (%s pages)',
  HEAVY,
  (name, side) => {
    const facing = name === 'facing';

    it.each(ALIGNED)(
      'AC-11: lantern, lantern, bow, lantern under %s: each 2 lines high at its own width, at the same distances from the baseline; an empty declaration clears it',
      async (align) => {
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
            furniture: furniture(undefined, align),
            extra: {breakBefore: {h1: 'page', h2: 'page', h3: 'page'}},
            images: IMAGES,
          },
        );
        const at = (n: string) => pageOf(pages, body(n)) - 1;
        const places = new Set<string>();
        for (const [section, width] of [
          ['Rules', 35.4],
          ['Combat', 35.4],
          ['Ranged', 17.7],
          ['Melee', 35.4],
        ] as const) {
          const seen = against(pages[at(section)]!, at(section), section);
          expect(seen.picture.height, section).toBeCloseTo(H2, 1);
          expect(seen.picture.width, section).toBeCloseTo(width, 1);
          expectReach(seen, reach(align, H2), section);
          places.add(`${seen.above.toFixed(2)}/${seen.below.toFixed(2)}`);
        }
        expect(places.size).toBe(1);
        expect(pages[at('Magic')]!.footerImages).toEqual([]);
      },
    );

    it.each(ALIGNED)(
      'AC-11: a row of text, an ornament and two pictures under %s: both pictures stand by the rule, the words stay on the baseline where `bottom` has them',
      async (align) => {
        const row = 'Watch ◆ ![[lantern.png]] and ![[bow.png]] pier';
        const options: BookOptions = {...side, images: IMAGES};
        const base = await compileBook(chapter(row, 12), {
          ...options,
          furniture: furniture(undefined, 'bottom'),
        });
        const moved = await compileBook(chapter(row, 12), {
          ...options,
          furniture: furniture(undefined, align),
        });
        for (const index of facing ? [0, 10, 11] : [0, 11]) {
          const page = moved.pages[index]!;
          const was = base.pages[index]!;
          const label = `${align}, page ${index + 1}`;
          expect(page.footerImages, label).toHaveLength(2);
          const baseline = folioOf(page, index).top;
          for (const image of page.footerImages) {
            expect(image.bottom - image.top, label).toBeCloseTo(H2, 1);
            expectReach(
              {above: baseline - image.top, below: image.bottom - baseline},
              reach(align, H2),
              label,
            );
          }
          expect(page.footerRuns, label).toEqual(was.footerRuns);
          const [first, second] = page.footerImages;
          expect(first!.right, label).toBeLessThan(second!.left + 0.5);
          // Source order: text, picture, picture, text.
          expect(page.footer, label).toMatch(/Watch.*◆.*and.*pier/u);
        }
      },
    );

    it.each(ALIGNED)(
      'AC-11: in two columns the footer is the page’s and the picture stands as on other pages (%s)',
      async (align) => {
        const {pages} = await compileBook(
          `# Harbour\n\n${mark('![[lantern.png]]')}\n\n## Rules %% columns %%\n\n${filler(24)}`,
          {...side, images: IMAGES, furniture: furniture(undefined, align)},
        );
        expect(pages.length).toBeGreaterThan(1);
        expectReach(
          against(pages[0]!, 0),
          reach(align, H2),
          `columns ${align}`,
        );
      },
    );

    it.each(ALIGNED)(
      'AC-11: blank pages that a break adds keep only their folio, the pages around them have the picture standing by the rule (%s)',
      async (align) => {
        const {pages} = await compileBook(
          book([
            [1, 'Rules', 'Watch ![[lantern.png]]'],
            [2, 'Combat'],
            [2, 'Magic'],
          ]),
          {
            ...side,
            images: IMAGES,
            furniture: furniture(undefined, align),
            extra: {breakBefore: {h1: 'page', h2: 'right', h3: 'page'}},
          },
        );
        const blanks = pages.flatMap((p, i) =>
          i > 0 && isBlank(p) ? [i] : [],
        );
        expect(blanks.length > 0, 'a blank page is added').toBe(facing);
        for (const [i, page] of pages.entries()) {
          if (blanks.includes(i)) {
            expect(page.footerImages, `blank ${i + 1}`).toEqual([]);
            continue;
          }
          expectReach(against(page, i), reach(align, H2), `page ${i + 1}`);
        }
      },
    );

    it.each(ALIGNED)(
      'AC-11: roman front matter prints the picture beside `viii`, standing by the rule; an unnumbered front matter page has none (%s)',
      async (align) => {
        const {pages} = await compileBook(
          `# Imprint\n\n${mark('![[lantern.png]]')}\n\n${filler(150)}\n\n# Harbour\n\n${mark('![[lantern.png]]')}\n\nText.`,
          {
            ...side,
            images: IMAGES,
            furniture: furniture(undefined, align),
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
        const folio = folioOf(pages[viii]!, viii, true);
        const picture = footerPicture(pages[viii]!);
        expectReach(
          {above: folio.top - picture.top, below: picture.bottom - folio.top},
          reach(align, H2),
          'viii',
        );
        const none = await compileBook(
          `# Imprint\n\n${mark('![[lantern.png]]')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('![[lantern.png]]')}\n\n${body('Harbour')}`,
          {
            ...side,
            images: IMAGES,
            furniture: furniture(undefined, align),
            extra: {
              headingRules: {Imprint: 'colophon'},
              book: {romanFrontMatter: false},
            },
          },
        );
        const front = pageOf(none.pages, 'Printed by') - 1;
        expect(none.pages[front]!.footerImages).toEqual([]);
        const main = pageOf(none.pages, body('Harbour')) - 1;
        // The first chapter restarts the folio at 1 (the unnumbered front
        // matter page before it counts in the PDF, not in the numbering), so
        // the folio of page index `main` reads `1`, not `main + 1`.
        const numbered = none.pages[main]!;
        const folio1 = folioOf(numbered, 0);
        const picture1 = footerPicture(numbered);
        expectReach(
          {
            above: folio1.top - picture1.top,
            below: picture1.bottom - folio1.top,
          },
          reach(align, H2),
          'numbered page',
        );
      },
    );

    it.each(ALIGNED)(
      'AC-11 control: with page numbers off the template’s footer prints, no picture is drawn and nothing is warned, whatever the key says (%s)',
      async (align) => {
        const template = bytes(
          '#let template(doc) = { set page(footer: [TemplateFooter]); doc }\n',
        );
        const source = onePage('Watch ![[map.png]]');
        const off = await compileBook(source, {
          ...side,
          furniture: null,
          over: {template: true, templateHook: true},
          files: {'template.typ': template},
        });
        expect(off.pages[0]!.footer).toBe('TemplateFooter');
        expect(off.pages[0]!.footerImages).toEqual([]);
        const out = await exportBook(source, {
          ...side,
          furniture: furniture(3, align, {folios: false}),
        });
        expect(out.pages[0]!.footerImages).toEqual([]);
        expect(out.pages[0]!.footer.trim()).toBe('');
        expect(reportRows(out.report, 'MARGINALIA_PICTURE_SHRUNK')).toEqual([]);
      },
    );

    it.each(ALIGNED)(
      'AC-11: with page numbers on Book’s footer beats a template’s, as today, and its picture stands by the rule (%s)',
      async (align) => {
        const template = bytes(
          '#let template(doc) = { set page(footer: [TemplateFooter]); doc }\n',
        );
        const on = await compileBook(onePage('Watch ![[map.png]]'), {
          ...side,
          furniture: furniture(undefined, align),
          over: {template: true, templateHook: true},
          files: {'template.typ': template},
        });
        expect(on.pages[0]!.footer).not.toContain('TemplateFooter');
        expectReach(
          against(on.pages[0]!, 0),
          reach(align, H2),
          `template ${align}`,
        );
      },
    );

    it.each([1, 3])(
      'AC-11 control: the running header (level %s) reads the key without effect: its text, font and size are those of `bottom`',
      async (level) => {
        const source = `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\n${filler(20)}\n\n## Tides\n\n${filler(20)}\n\n### Reach\n\n${filler(20)}`;
        const on = (align: RowAlign) => ({
          ...side,
          furniture: furniture(undefined, align, {runningHeaderLevel: level}),
        });
        const base = await compileBook(source, on('bottom'));
        for (const align of ALIGNED) {
          const {pages} = await compileBook(source, on(align));
          expect(pages).toHaveLength(base.pages.length);
          for (const [i, page] of pages.entries()) {
            const was = base.pages[i]!;
            expect(page.header, `${align} page ${i + 1}`).toBe(was.header);
            expect(page.headerFont).toBe(was.headerFont);
            expect(page.headerSize).toBe(was.headerSize);
          }
        }
        expect(base.pages.some((p) => p.header.trim() !== '')).toBe(true);
      },
    );
  },
);

describe.each([true, false])(
  'RPG Publisher US-021 AC-11 an entries chapter (facing=%s)',
  HEAVY,
  (facingPages) => {
    it.each(ALIGNED)(
      'AC-11: its pages and an overflow page print the picture standing by the rule (%s), a creature’s picture page prints none',
      async (align) => {
        const creature = (n: string, yaml: string[], text: string): string =>
          `### ${n}\n\n\`\`\`o2t-entry\nmight: 4\n${yaml.join('\n')}\n\`\`\`\n${text}`;
        const {pages, places, ends} = await compileEntries(
          `# Book\n\n${mark('Watch ![[map.png]]')}\n\nIntro.\n\n## Menagerie\n\nIntro.\n\n${creature('Bog Wight', ['layout: full-image', 'illustration: "![](assets/e-wide.png)"'], 'Short.')}\n\n${creature('Fen Hare', ['layout: page-text'], filler(14))}\n\n${creature('Dune Cat', ['layout: page-text'], 'Short.')}`,
          {
            over: {
              headingRules: {Menagerie: 'entries'},
              entries: {...ENTRIES, fullImageHeader: true},
              pageFurniture: furniture(undefined, align),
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
        expect(pages[wight]!.footerImages).toEqual([]);
        const named = new Set([
          ...places.map((p) => p.page - 1),
          ...ends.map((e) => e.page - 1),
          overflow!.page - 1,
        ]);
        let drawn = 0;
        for (const i of named) {
          if (i === wight) continue;
          const page = pages[i]!;
          const baseline = page.footerRuns.find((r) =>
            /^\d+$/.test(r.text.trim()),
          )!.top;
          const picture = footerPicture(page, `page ${i + 1}`);
          expectReach(
            {above: baseline - picture.top, below: picture.bottom - baseline},
            reach(align, H2),
            `page ${i + 1}`,
          );
          drawn++;
        }
        expect(drawn).toBeGreaterThan(2);
        expect(pages[overflow!.page - 1]!.header).toContain('continued');
      },
    );
  },
);

describe(
  'RPG Publisher US-021 AC-11 the same footer from every form of the output (SCAR-046)',
  HEAVY,
  () => {
    const source = `# Harbour\n\n${mark('Watch ◆ ![[map.png]]')}\n\n${filler(40)}\n\n## Pier\n\n${mark('![[tall.png]]')}\n\n${filler(20)}`;
    const seen = (pages: PdfPage[]) =>
      pages.map((p) => [p.footer, p.footerRuns, p.footerImages]);

    it.each([
      ['facing', true, 'top'],
      ['facing', true, 'center'],
      ['single', false, 'top'],
      ['single', false, 'center'],
    ] as const)(
      'AC-11: Book’s export and the exported Typst compiled again draw what compileBook draws (3 lines, right, 30 mm, %s, %s)',
      async (_, facingPages, align) => {
        const options: BookOptions = {
          facingPages,
          ...geometry(30, 10, facingPages),
          furniture: furniture(3, align, {}, 'right'),
        };
        const direct = await compileBook(source, options);
        const out = await exportBook(source, options);
        const again = readPdfPages(await compileSource(out.typ, out.files));
        expect(direct.pages.length).toBeGreaterThan(2);
        expect(seen(out.pages)).toEqual(seen(direct.pages));
        expect(seen(again)).toEqual(seen(direct.pages));
        // Not the picture of `bottom`: standing by the rule, 3 lines high.
        expectReach(
          against(direct.pages[0]!, 0),
          reach(align, pictureHeight(3)),
          `${align} compiled`,
        );
        expect(out.report).not.toContain('MARGINALIA_PICTURE_SHRUNK');
      },
    );

    it('AC-11: the lower side’s warning reaches the export report and the Typst compiled again draws the same (16 mm, 3 lines, `top`)', async () => {
      const options: BookOptions = {
        ...geometry(16),
        furniture: furniture(3, 'top'),
      };
      const out = await exportBook(source, options);
      const again = readPdfPages(await compileSource(out.typ, out.files));
      expect(reportRows(out.report, 'MARGINALIA_PICTURE_SHRUNK')).toHaveLength(
        2,
      );
      expect(out.report).toContain('above the trim edge');
      expect(seen(again)).toEqual(seen(out.pages));
    });
  },
);

describe('RPG Publisher US-021 AC-11 controls with the fixtures of this file', () => {
  it('AC-11 control: PAGE_BREAKS and the two pictures of the file are read (SCAR-015)', async () => {
    const {pages} = await compileBook(
      `# Harbour\n\n${mark('![[lantern.png]] ![[bow.png]]')}\n\nText.`,
      {images: IMAGES, extra: PAGE_BREAKS},
    );
    expect(pages[0]!.footerImages).toHaveLength(2);
  });
});
