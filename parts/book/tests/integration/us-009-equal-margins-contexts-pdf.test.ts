// US-009 AC-15 (RPG Publisher #118, G3 2026-12-23, SCAR-009): the contexts and
// values the first tests did not try. With the real compiler through Book's
// export (`runExport`):
// - a fit picture (`images.minScale: 60`) inside a callout and inside a list
//   item, shrunk and moved (the helper read the margin there too);
// - a `%% columns %%` section after a picture (a fit picture at full size and
//   shrunk; a `page` picture);
// - equal margins other than 20 and 15 mm: 12.5 and 25 mm on A4, all three
//   failing parts in one book;
// - controls on the two readers that already work and move onto the shared
//   helper (D1): the footnote repair on single pages with equal margins, and
//   the spread-table check on facing pages with equal margins.
//
// Each red test is compared with the reference of the AC (the same note with
// the bottom margin 0.01 mm larger; Typst keeps the named sides there). The
// inputs were measured on 2026-12-23 at bottom margins 0.01 mm under and over
// the value: pages, sizes, decisions and report rows were the same, and the
// shrunk sizes are at least 0.04 mm from a rounding line (SCAR-021).
//
// Red until #118 is implemented (AssertionError "no PDF was written"). The
// tests named "(control)" pass today and must stay green. Invented text only
// (SCAR-035); in-memory hosts (SCAR-047); limits from the measured time
// (SCAR-030).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {afterAll, describe, expect, it} from 'vitest';
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
} from '../../src/core/layout/page-setup';
import {compileBook, disposeBookCompiler} from '../support/book';
import {
  A4_DIGITAL,
  LIMIT,
  allThreeBook,
  allThreeLabels,
  attempt,
  calloutFitBook,
  calloutFitLabels,
  columnsAfterFitBook,
  columnsAfterFitLabels,
  columnsAfterPageBook,
  COLUMNS_AFTER_PAGE_LABELS,
  edgesOf,
  factsOf,
  geometryOf,
  listFitBook,
  listFitLabels,
  referenceOf,
  sameAsReference,
  withMargins,
  written,
} from '../support/equal-margins';
import {blockSource, expectRepaired, SINGLE} from '../support/rpgp-issue-104';
import {
  expectPair,
  harbourBook,
  harbourTable,
} from '../support/rpgp-us-020-spread';
import {readPdfPages} from '../support/pdf';

afterAll(disposeBookCompiler);

/** The column edges of an A4 page: the left margin and 107.5 mm (half the page width plus half the 5 mm gap), ±0.5 mm. */
const TOLERANCE_MM = 0.5;
const expectEdges = (
  edges: readonly number[],
  left: number,
  right: number,
): void => {
  expect(edges, 'one left and one right column edge').toHaveLength(2);
  expect(Math.abs(edges[0]! - left)).toBeLessThanOrEqual(TOLERANCE_MM);
  expect(Math.abs(edges[1]! - right)).toBeLessThanOrEqual(TOLERANCE_MM);
};

/** `A4 digital` with all four margins `mm`. */
const equalOf = (mm: number) =>
  withMargins(A4_DIGITAL, {top: mm, bottom: mm, inside: mm, outside: mm});

describe('US-009 AC-15 a fit picture inside a callout and a list item (minScale 60)', () => {
  it(
    'AC-15 (control): the reference decides as measured: the callout picture shrunk to 84.3 mm after 13 paragraphs and moved to page 2 after 17; the list picture shrunk to 65.7 mm (after 16) and moved to page 2',
    async () => {
      const page = referenceOf(A4_DIGITAL);
      const cases = [
        [calloutFitBook(13), calloutFitLabels(13), 'shrink', 1, 84.3],
        [calloutFitBook(17), calloutFitLabels(17), 'move', 2, 105.8],
        [listFitBook(16), listFitLabels(16), 'shrink', 1, 65.7],
        [listFitBook(17), listFitLabels(17), 'move', 2, 105.8],
      ] as const;
      for (const [book, wanted, decision, onPage, widthMm] of cases) {
        const facts = factsOf(
          written(await attempt(book, {page, minScale: 60})),
          wanted,
        );
        expect(facts.decisions, book.slice(-60)).toEqual([decision]);
        expect(facts.pictures).toEqual([
          {page: onPage, widthMm, heightMm: widthMm},
        ]);
        expect(Object.values(facts.where).every((p) => p > 0)).toBe(true);
      }
    },
    LIMIT,
  );

  it.each([
    ['shrunk', 13],
    ['moved to the next page', 17],
  ] as const)(
    'AC-15: `A4 digital` with minScale 60: a callout picture that is %s (after %i paragraphs) is exported as in the reference (same pages, size, decision, report row)',
    async (_name, n) => {
      const {ref} = await sameAsReference(
        calloutFitBook(n),
        {page: A4_DIGITAL, minScale: 60},
        calloutFitLabels(n),
      );
      expect(ref.decisions).toEqual([n === 13 ? 'shrink' : 'move']);
    },
    LIMIT,
  );

  it.each([
    ['shrunk', 16],
    ['moved to the next page', 17],
  ] as const)(
    'AC-15: `A4 digital` with minScale 60: a list item picture that is %s (after %i paragraphs) is exported as in the reference (same pages, size, decision, report row)',
    async (_name, n) => {
      const {ref} = await sameAsReference(
        listFitBook(n),
        {page: A4_DIGITAL, minScale: 60},
        listFitLabels(n),
      );
      expect(ref.decisions).toEqual([n === 16 ? 'shrink' : 'move']);
    },
    LIMIT,
  );
});

describe('US-009 AC-15 columns after a picture on single pages with equal margins', () => {
  it(
    'AC-15 (control): the reference sets the section in two columns at 20 and 107.5 mm after a full-size picture (page 1), after a shrunk one (page 2) and beside a `page` picture (page 1)',
    async () => {
      const page = referenceOf(A4_DIGITAL);
      const full = written(
        await attempt(columnsAfterFitBook(2), {page, minScale: 60}),
      );
      expect(factsOf(full, columnsAfterFitLabels(2)).decisions).toEqual([
        'full',
      ]);
      expectEdges(edgesOf(full.pages[0]!, 'Gear'), 20, 107.5);
      const shrunk = written(
        await attempt(columnsAfterFitBook(14), {page, minScale: 60}),
      );
      const facts = factsOf(shrunk, columnsAfterFitLabels(14));
      expect(facts.decisions).toEqual(['shrink']);
      expect(facts.pictures[0]).toMatchObject({page: 1, widthMm: 94.6});
      expectEdges(edgesOf(shrunk.pages[1]!, 'Gear'), 20, 107.5);
      const beside = written(
        await attempt(columnsAfterPageBook, {page, minScale: 60}),
      );
      expect(factsOf(beside, COLUMNS_AFTER_PAGE_LABELS).pictures).toEqual([
        {page: 2, widthMm: 170, heightMm: 170},
      ]);
      expectEdges(edgesOf(beside.pages[0]!, 'Gear'), 20, 107.5);
    },
    LIMIT,
  );

  it.each([
    ['full size, the section on page 1', 2, 0],
    ['shrunk to 94.6 mm, the section on page 2', 14, 1],
  ] as const)(
    'AC-15: `A4 digital` with minScale 60: a section in two columns after a fit picture %s is exported as in the reference, columns at 20 and 107.5 mm',
    async (_name, n, pageIndex) => {
      const {got} = await sameAsReference(
        columnsAfterFitBook(n),
        {page: A4_DIGITAL, minScale: 60},
        columnsAfterFitLabels(n),
      );
      expectEdges(edgesOf(got.pages[pageIndex]!, 'Gear'), 20, 107.5);
    },
    LIMIT,
  );

  it(
    'AC-15: `A4 digital`: a section in two columns after a `page` picture is exported as in the reference, columns at 20 and 107.5 mm, the picture 170 mm on page 2',
    async () => {
      const {got} = await sameAsReference(
        columnsAfterPageBook,
        {page: A4_DIGITAL, minScale: 60},
        COLUMNS_AFTER_PAGE_LABELS,
      );
      expectEdges(edgesOf(got.pages[0]!, 'Gear'), 20, 107.5);
    },
    LIMIT,
  );
});

describe('US-009 AC-15 equal margins other than 20 and 15 mm', () => {
  /** [margin in mm, paragraphs before the fit picture, picture width after the fit, `page` picture width] (measured 2026-12-23 on the references, minScale 60, A4, each section on its own page). */
  const CASES = [
    [12.5, 22, 66.9, 185],
    [25, 14, 85.1, 160],
  ] as const;

  it(
    'AC-15 (control): the references of 12.5 and 25 mm hold the three parts: the fit picture is shrunk to 66.9 and 85.1 mm on page 3, the columns stand at the margin and 107.5 mm, the `page` picture fills the text width on page 6',
    async () => {
      for (const [mm, n, fitMm, pageMm] of CASES) {
        const reference = written(
          await attempt(allThreeBook(n), {
            page: referenceOf(equalOf(mm)),
            minScale: 60,
            breaks: true,
          }),
        );
        const facts = factsOf(reference, allThreeLabels(n));
        expect(facts.decisions, `${mm} mm`).toEqual(['shrink']);
        expect(facts.pictures, `${mm} mm`).toEqual([
          {page: 3, widthMm: fitMm, heightMm: fitMm},
          {page: 6, widthMm: pageMm, heightMm: pageMm},
        ]);
        expectEdges(edgesOf(reference.pages[1]!, 'Gear'), mm, 107.5);
      }
    },
    LIMIT,
  );

  it.each(CASES.map(([mm, n]) => [mm, n] as const))(
    'AC-15: A4, single pages, all four margins %s mm: columns, fit picture and `page` picture in one book are exported as in the reference (pages, sizes, decision, report, column edges)',
    async (mm, n) => {
      const {got} = await sameAsReference(
        allThreeBook(n),
        {page: equalOf(mm), minScale: 60, breaks: true},
        allThreeLabels(n),
      );
      expectEdges(edgesOf(got.pages[1]!, 'Gear'), mm, 107.5);
    },
    LIMIT,
  );
});

describe('US-009 AC-15 controls for the two readers that already work and move onto the shared helper (D1)', () => {
  it(
    'AC-15 (control, footnote repair): single pages, A5 with 15/15/15/15 mm: a footnoted paragraph that Typst puts before its footnote text is repaired as with other margins (the footnote text on its mark’s page, no warning)',
    async () => {
      const page = geometryOf({
        trimSize: 'A5',
        margins: {top: 15, bottom: 15, inside: 15, outside: 15},
        gutter: 0,
        bleed: 0,
        slug: 0,
        facingPages: false,
      });
      const options = {
        ...SINGLE,
        over: {...SINGLE.over, page},
      } as typeof SINGLE;
      // 23 one-line paragraphs before the block: the case on this page
      // (found by a sweep of 0 to 50, 2026-12-23; the plain layout prints the
      // footnote text before its mark, `expectRepaired` checks that first).
      const source = blockSource('paragraph', 'first', 23);
      const {out} = await expectRepaired(
        source,
        options,
        {block: 'First words here', heading: 'Cove'},
        'A5 15/15/15/15, single pages',
      );
      expect(out.report).not.toContain('FOOTNOTE_BEFORE_MARK');
      // premise (SCAR-023): the export really made the repair compile
      expect(out.compiles).toBeGreaterThanOrEqual(2);
    },
    LIMIT,
  );

  it(
    'AC-15 (control, spread table): facing pages, A5 with 15/15/15/15 mm (`inside`/`outside` keep their names): a table marked `%% spread %%` stands on a left and a right page, its halves aligned',
    async () => {
      const preset = {
        ...BUILTIN_PAGE_PRESETS['A5 print'],
        margins: {top: 15, bottom: 15, inside: 15, outside: 15},
        gutter: 0,
      };
      const resolved = resolvePageSetup(preset);
      if (!resolved.ok) throw new Error('the test page setup is invalid');
      expect(resolved.value.facingPages).toBe(true);
      const book = await compileBook(
        harbourBook(harbourTable(), '%% spread %%').replace(
          '# Lantern Coast',
          '# Lantern Coast\n\n## Harbour rules',
        ),
        {over: {page: resolved.value}},
      );
      expectPair(readPdfPages(book.pdf), 2);
    },
    LIMIT,
  );
});
