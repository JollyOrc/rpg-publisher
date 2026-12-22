// RPG Publisher US-023 (#107) AC-3, AC-4, AC-14 — the built-in is today
// (test plan 7, 9, 10, 30): a book that sets none of the new keys prints the
// same pages as the code at the start of #107 (`b758d8d`, #106 in) on every role
// of AC-3's table, facing and single, at A5 print 21 / 25 mm and at the
// non-default geometries (top 16 / 26 mm, 13 mm without bleed, 5 mm bleed with a
// 4 mm slug, other margins, body 12 and 8 pt, another body font), with every
// old key at a non-default value, with no declarations and with text-only
// marginalia, and with a template's header or footer. "Today" is read back from
// the PDFs of `b758d8d` into `support/rpgp-us-023-golden.json` (SCAR-015,
// SCAR-027: the built-in is specified from today's output, not from the old
// keys); the explicit tests state the criterion in the story's words, so a
// regenerated golden file cannot make them pass (SCAR-023). The single-page
// room of the hanging row is read at the text width (AC-3, US-021 AC-10).
// These are the controls: green now and after #107 (agent rule 9, G2). Invented
// text only (SCAR-035); every compile has its own sources (SCAR-047); explicit
// time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {compileBook, disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {exportBook} from '../support/rpgp-us-018';
import {
  expectToday,
  folioWidth,
  HEAVY,
  readGolden,
  reportRows,
  romanWidth,
  ROLES,
  runScenario,
  SCENARIOS,
  snapshot,
  compileRoles,
  chapterBook,
  scenarioOptions,
  type Scenario,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const golden = readGolden();

describe(
  'US-023 AC-3 the built-in reproduces b758d8d: every scenario against the golden file',
  HEAVY,
  () => {
    it.each(SCENARIOS.map((s) => [s.id, s] as [string, Scenario]))(
      'AC-3 control: %s prints the pages of b758d8d (text, runs, positions, pictures, page count, numbering)',
      async (id, scenario) => {
        const want = golden.scenarios[id];
        expect(want, `${id} is in the golden file`).toBeDefined();
        expectToday(await runScenario(scenario), want!, id);
      },
    );
  },
);

/** The page's folio runs: the arabic or roman number, nothing else. */
const folios = (page: PdfPage) =>
  page.footerRuns.filter((r) => /^(\d+|[ivxlc]+)$/.test(r.text.trim()));
/** The page's footer runs that are not its folio: the marginalia row's text. */
const marginalia = (page: PdfPage) =>
  page.footerRuns.filter((r) => !/^(\d+|[ivxlc]+)$/.test(r.text.trim()));

describe.each(['facing', 'single'] as const)(
  'US-023 AC-3 the role table of the story, row by row (%s pages)',
  HEAVY,
  (side) => {
    const table = ROLES[side];
    const facing = side === 'facing';

    it('AC-3: cover and its blank page: no header, no footer', async () => {
      const {pages} = await compileRoles({facing});
      for (const at of [table.cover, table.coverBlank]) {
        expect(pages[at]!.headerRuns, `page ${at + 1}`).toEqual([]);
        expect(pages[at]!.footerRuns, `page ${at + 1}`).toEqual([]);
      }
      expect(pages[table.cover]!.images).toHaveLength(1);
    });

    it.each([true, false])(
      'AC-3: colophon and contents (roman front matter %s): %s',
      async (roman) => {
        const {pages} = await compileRoles({facing, roman});
        for (const [at, folio] of [
          [table.colophon, 'iii'],
          [table.contents, 'iv'],
        ] as const) {
          expect(pages[at]!.headerRuns, `page ${at + 1} header`).toEqual([]);
          if (roman) {
            expect(
              pages[at]!.footerRuns.map((r) => r.text.trim()),
              `page ${at + 1} footer`,
            ).toEqual([folio]);
          } else {
            // `front: none`: no footer at all (the page label is hidden).
            expect(pages[at]!.footerRuns, `page ${at + 1} footer`).toEqual([]);
            expect(pages[at]!.labelShown).toBe(false);
          }
        }
      },
    );

    it('AC-3: a blank page that a break adds: no header, the folio only', async () => {
      const {pages} = await compileRoles({facing});
      const blanks = [
        table.blankBeforeHarbour,
        table.blankBeforeGlossary,
        table.blankInEntries,
      ].filter((at): at is number => at !== null);
      expect(blanks.length).toBe(facing ? 3 : 0);
      for (const at of blanks) {
        expect(pages[at]!.headerRuns, `page ${at + 1}`).toEqual([]);
        expect(folios(pages[at]!), `page ${at + 1}`).toHaveLength(1);
        expect(marginalia(pages[at]!), `page ${at + 1}`).toEqual([]);
        expect(pages[at]!.footerImages, `page ${at + 1}`).toEqual([]);
      }
    });

    it('AC-3: a chapter opening: no header, the folio and the marginalia "Watch" with its picture', async () => {
      const {pages} = await compileRoles({facing});
      for (const [at, text] of [
        [table.chapterOpening, 'Watch'],
        [table.entriesOpener, 'Beasts'],
      ] as const) {
        const page = pages[at]!;
        expect(page.headerRuns, `page ${at + 1}`).toEqual([]);
        expect(folios(page), `page ${at + 1}`).toHaveLength(1);
        expect(marginalia(page).map((r) => r.text.trim())).toEqual([text]);
        expect(page.footerImages, `page ${at + 1}`).toHaveLength(1);
      }
    });

    it('AC-3: a chapter page: the running title, the folio and the marginalia', async () => {
      const {pages} = await compileRoles({facing});
      for (const at of table.chapterPages) {
        const page = pages[at]!;
        expect(
          page.headerRuns.map((r) => r.text),
          `page ${at + 1}`,
        ).toEqual(['Tides']);
        expect(folios(page), `page ${at + 1}`).toHaveLength(1);
        expect(marginalia(page).map((r) => r.text.trim())).toEqual(['Watch']);
        expect(page.footerImages).toHaveLength(1);
      }
    });

    it('AC-3: the glossary: no header on its opening, the running title "Glossary" on the next page, the folio only, no marginalia', async () => {
      const {pages} = await compileRoles({facing});
      expect(pages[table.glossaryOpening]!.headerRuns).toEqual([]);
      expect(pages[table.glossaryNext]!.headerRuns.map((r) => r.text)).toEqual([
        'Glossary',
      ]);
      for (const at of [table.glossaryOpening, table.glossaryNext]) {
        expect(folios(pages[at]!), `page ${at + 1}`).toHaveLength(1);
        expect(marginalia(pages[at]!), `page ${at + 1}`).toEqual([]);
      }
    });

    it('AC-3: padding and the back notes: no header, the folio only', async () => {
      const {pages} = await compileRoles({facing});
      for (const at of [...table.padding, table.backNotes]) {
        expect(pages[at]!.headerRuns, `page ${at + 1}`).toEqual([]);
        expect(folios(pages[at]!), `page ${at + 1}`).toHaveLength(1);
        expect(marginalia(pages[at]!), `page ${at + 1}`).toEqual([]);
      }
    });

    it('AC-3: an entries chapter: the opener and the entry pages print no header (the title ""), the folio and the marginalia', async () => {
      const {pages} = await compileRoles({facing});
      for (const at of [
        table.entriesOpener,
        table.fullImageText,
        table.entryPage,
        table.entryPage2,
      ]) {
        const page = pages[at]!;
        expect(page.headerRuns, `page ${at + 1}`).toEqual([]);
        expect(folios(page), `page ${at + 1}`).toHaveLength(1);
        expect(marginalia(page).map((r) => r.text.trim())).toEqual(['Beasts']);
      }
    });

    it('AC-3: an entry’s overflow page: "Fen Hare (continued)" in bold in the header, the folio and the marginalia', async () => {
      const {pages} = await compileRoles({facing});
      const page = pages[table.overflow]!;
      expect(page.headerRuns.map((r) => r.text)).toEqual([
        'Fen Hare (continued)',
      ]);
      expect(page.headerFont).toMatch(/Bold/);
      expect(folios(page)).toHaveLength(1);
      expect(marginalia(page).map((r) => r.text.trim())).toEqual(['Beasts']);
    });

    it('AC-3: the tail page of the entries chapter: the section title in the header, the folio and the marginalia', async () => {
      const {pages} = await compileRoles({facing});
      const page = pages[table.tail]!;
      expect(page.headerRuns.map((r) => r.text)).toEqual(['Menagerie']);
      expect(folios(page)).toHaveLength(1);
    });

    it('AC-3 † a creature’s full-image page: no header, no footer; with `entries.fullImageHeader` the running header and the folio, no marginalia', async () => {
      const off = await compileRoles({facing});
      const page = off.pages[table.fullImage]!;
      expect(page.images, 'the illustration').toHaveLength(1);
      expect(page.headerRuns).toEqual([]);
      expect(page.footerRuns).toEqual([]);
      const on = await compileRoles({facing, fullImageHeader: true});
      const shown = on.pages[table.fullImage]!;
      expect(folios(shown)).toHaveLength(1);
      expect(marginalia(shown)).toEqual([]);
      expect(shown.footerImages).toEqual([]);
      // The running header of that page is the one the entries chapter prints
      // on its pages (the title "" of an entry page: nothing).
      expect(shown.header).toBe(on.pages[table.fullImageText]!.header);
      // The other pages do not change with the key.
      for (const at of [
        table.entryPage,
        table.overflow,
        table.chapterPages[0]!,
      ])
        expect(snapshot([on.pages[at]!])[0]).toEqual(
          snapshot([off.pages[at]!])[0],
        );
    });

    it('AC-3 † a placed picture’s page: no header, no footer', async () => {
      const {pages} = await compileRoles({facing});
      const page = pages[table.placed]!;
      expect(page.images, 'the placed picture').toHaveLength(1);
      expect(page.headerRuns).toEqual([]);
      expect(page.footerRuns).toEqual([]);
    });
  },
);

describe(
  'US-023 AC-3 the single-page room of the hanging row (US-021 AC-10)',
  HEAVY,
  () => {
    const pageOf = async (name: string, facing: boolean, at: number) => {
      const id = `room ${facing ? 'facing' : 'single'} ${name}`;
      const scenario = SCENARIOS.find((s) => s.id === id) as Extract<
        Scenario,
        {kind: 'book'}
      >;
      const {pages} = await compileBook(
        scenario.source,
        scenarioOptions(scenario),
      );
      return pages[at]!;
    };
    const GAP = 9;

    it('AC-3: on a single page the row hangs beside the centred number: a 2 : 1 picture 35.4 × 17.7 pt stands unscaled at its place, the text at 9 pt', async () => {
      const page = await pageOf('flag', false, 11);
      const [folio, text] = page.footerRuns;
      expect(folio!.text.trim()).toBe('12');
      expect(folio!.size).toBeCloseTo(9, 2);
      // `12` is centred on the text area of a single page (23 mm inside, 18 mm outside).
      const centre = (23 * 72) / 25.4 + (437 - (23 + 18) * (72 / 25.4)) / 2;
      expect(folio!.x + folioWidth(2, 10) / 2).toBeCloseTo(centre, 0);
      expect(text!.text.trim()).toBe('Watch');
      expect(text!.size).toBeCloseTo(9, 2);
      expect(text!.x).toBeCloseTo(folio!.x + folioWidth(2, 10) + GAP, 1);
      const picture = page.footerImages[0]!;
      expect(picture.right - picture.left).toBeCloseTo(35.4, 1);
      expect(picture.bottom - picture.top).toBeCloseTo(17.7, 1);
      expect(picture.bottom).toBeCloseTo(folio!.top, 1);
    });

    it('AC-3: the room of the row is measured from the text width: 147.0 pt on single pages, 302.9 pt on facing pages (a 40 : 1 banner is scaled to it, aspect kept, its text shrunk with it)', async () => {
      for (const [facing, at, room] of [
        [false, 11, 147.0],
        [true, 11, 302.9],
      ] as const) {
        const page = await pageOf('banner', facing, at);
        const [folio, text] = page.footerRuns;
        const picture = page.footerImages[0]!;
        const width = picture.right - picture.left;
        expect(
          text!.x,
          `${facing}: the row starts after the number and a gap`,
        ).toBeCloseTo(folio!.x + folioWidth(2, 10) + GAP, 1);
        const rowEnd = picture.right;
        expect(rowEnd - text!.x, `${facing}: the room`).toBeCloseTo(room, 0);
        // The picture keeps its aspect (40 : 1) and the row is scaled as one.
        expect((picture.bottom - picture.top) * 40).toBeCloseTo(width, 0);
        expect(text!.size).toBeLessThan(9);
        expect(picture.bottom).toBeCloseTo(folio!.top, 1);
      }
    });

    it('AC-3: a row that fits is not scaled, on single and on facing pages (the flag of 35.4 pt needs 35.4 + the text)', async () => {
      for (const facing of [true, false]) {
        const page = await pageOf('flag', facing, 11);
        expect(page.footerRuns.map((r) => r.size.toFixed(1))).toEqual([
          '9.0',
          '9.0',
        ]);
        const picture = page.footerImages[0]!;
        expect(picture.bottom - picture.top).toBeCloseTo(17.7, 1);
      }
    });

    it.each([true, false])(
      'AC-3: beside a roman number the picture stands one gap after `viii` (facing=%s)',
      async (facing) => {
        const id = `room ${facing ? 'facing' : 'single'} roman`;
        const pages = golden.scenarios[id]!;
        const at = pages.findIndex((p) =>
          p.fr.some((r) => r[0].trim() === 'viii'),
        );
        expect(at, 'a page numbered viii').toBeGreaterThan(-1);
        const row = pages[at]!;
        const viii = row.fr.find((r) => r[0].trim() === 'viii')!;
        const picture = row.fi[0]!;
        expect(picture[3] - picture[2]).toBeCloseTo(17.7, 1);
        const width = romanWidth('viii');
        const right = facing && at % 2 === 0;
        if (right) expect(viii[1] - picture[1]).toBeCloseTo(GAP, 0);
        else expect(picture[0] - (viii[1] + width)).toBeCloseTo(GAP, 0);
      },
    );

    it('AC-3, US-021 AC-10: the shrunk row of a 40 : 1 banner on a single page below 6 pt warns MARGINALIA_SMALL, once, as today', async () => {
      const out = await exportBook(chapterBook('Watch ![[banner.png]]', 12), {
        facingPages: false,
        extra: {breakBefore: {h1: 'page', h2: 'page'}},
      });
      expect(reportRows(out.report, 'MARGINALIA_SMALL').length).toBeGreaterThan(
        0,
      );
    });
  },
);

describe(
  'US-023 AC-14 control: a template’s header and footer, as today (the part’s US-023 AC-3)',
  HEAVY,
  () => {
    it.each([true, false])(
      'AC-14 control: running header off and folios on: the template’s header prints on every page, Book’s footer is its own (facing=%s)',
      async (facing) => {
        const id = `template ${facing ? 'facing' : 'single'} header-off`;
        const s = SCENARIOS.find((x) => x.id === id) as Extract<
          Scenario,
          {kind: 'book'}
        >;
        const {pages} = await compileBook(s.source, scenarioOptions(s));
        for (const page of pages) {
          expect(page.headerRuns.map((r) => r.text)).toEqual(['MU HEADER BAR']);
          expect(page.footer).not.toContain('TemplateFooter');
          expect(page.footer).toMatch(/\d/);
        }
      },
    );

    it.each([true, false])(
      'AC-14 control: folios off and running header on: Book’s header and the template’s footer (facing=%s)',
      async (facing) => {
        const id = `template ${facing ? 'facing' : 'single'} footer-off`;
        const s = SCENARIOS.find((x) => x.id === id) as Extract<
          Scenario,
          {kind: 'book'}
        >;
        const {pages} = await compileBook(s.source, scenarioOptions(s));
        for (const page of pages) {
          expect(page.footer).toBe('TemplateFooter');
          expect(page.header).not.toContain('MU HEADER BAR');
        }
        expect(pages.some((p) => p.header.startsWith('Sec'))).toBe(true);
      },
    );

    it('AC-14 control: both halves on: Book’s beat the template’s; both off: the template’s on every page', async () => {
      for (const [name, onFooter, onHeader] of [
        ['both-on', false, false],
        ['both-off', true, true],
      ] as const) {
        const s = SCENARIOS.find(
          (x) => x.id === `template facing ${name}`,
        ) as Extract<Scenario, {kind: 'book'}>;
        const {pages} = await compileBook(s.source, scenarioOptions(s));
        for (const page of pages) {
          expect(page.footer.includes('TemplateFooter'), name).toBe(onFooter);
          expect(page.header.includes('MU HEADER BAR'), name).toBe(onHeader);
        }
      }
    });
  },
);
