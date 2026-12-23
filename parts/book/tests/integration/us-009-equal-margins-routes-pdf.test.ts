// US-009 AC-15 (RPG Publisher #118) — the other readers of the same book:
//
//  * the preview (US-012): `buildPreviewRequest` of the converted note,
//    compiled once as the panel does (a vector document) and as a PDF to read
//    the pages. Measured 2026-12-23 (G2; G0 had not measured it): it fails
//    today like the export for columns, `page` pictures, a fit picture with
//    minScale 60 and header/footer pictures (the same Typst, the same
//    errors). The preview compiles once without keep passes and without
//    column balancing, so it is compared with the preview of the reference
//    (bottom margin + 0.01 mm), not with the export.
//  * the written `.typ` (SCAR-046): the export's `.typ` with its picture
//    files recompiled by the Typst CLI 0.14.2 gives the same pages and text
//    as the PDF that Book's export wrote.
//
// Publish Game's route is tested in tests/integration/rpgp-issue-118-routes.test.ts
// (repository root).
//
// Red until #118 is implemented (AssertionError). The tests named "(control)"
// pass today and must stay green. Invented text only (SCAR-035); in-memory
// hosts and one temporary folder per CLI call (SCAR-047); limits (SCAR-030).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {
  A4_DIGITAL,
  A5_EQUAL,
  columnsBook,
  columnsLabels,
  FURNITURE_BOOK,
  FURNITURE_LABELS,
  FURNITURE_YAML,
  LIMIT,
  PAGE_LABELS,
  PLAIN_BOOK,
  allThreeBook,
  allThreeLabels,
  differences,
  edgesOf,
  factsOfPages,
  fitBook,
  fitLabels,
  pagePictureBook,
  previewOf,
  previewed,
  referenceOf,
  sameAsReference,
  type Setup,
} from '../support/equal-margins';
import {cliPages, textOf, typstCli} from '../support/keep-last-check';

afterAll(() => disposeBookCompiler());

/** The cases both routes are tried on: a name, the book, its labels and the setup. */
const CASES: [string, string, string[], Setup][] = [
  ['columns', columnsBook(40), columnsLabels(40), {page: A4_DIGITAL}],
  ['`page` picture', pagePictureBook('page'), PAGE_LABELS, {page: A4_DIGITAL}],
  [
    'fit picture, minScale 60',
    fitBook(14),
    fitLabels(14),
    {page: A4_DIGITAL, minScale: 60},
  ],
  [
    'header and footer pictures',
    FURNITURE_BOOK,
    FURNITURE_LABELS,
    {page: A4_DIGITAL, pageYaml: FURNITURE_YAML},
  ],
  [
    'columns, fit and `page` picture in one book',
    allThreeBook(14),
    allThreeLabels(14),
    {page: A4_DIGITAL, minScale: 60, breaks: true},
  ],
  [
    'A5 15/15/15/15, bleed 3: columns, fit and `page` picture',
    allThreeBook(8),
    allThreeLabels(8),
    {page: A5_EQUAL, minScale: 60, breaks: true},
  ],
];

describe('US-009 AC-15 the preview with equal margins on single pages', () => {
  it(
    'AC-15 (control): the preview of the reference sets the columns section in two columns and the fit picture on its page',
    async () => {
      const columns = previewed(
        await previewOf(columnsBook(40), {page: referenceOf(A4_DIGITAL)}),
      );
      expect(
        columns.some((p) => edgesOf(p, 'Gear').length === 2),
        'a page with two column edges (the preview prints them unbalanced)',
      ).toBe(true);
      const fit = previewed(
        await previewOf(fitBook(14), {
          page: referenceOf(A4_DIGITAL),
          minScale: 60,
        }),
      );
      expect(fit.flatMap((p) => p.images)).toHaveLength(1);
    },
    LIMIT,
  );

  it(
    'AC-15 (control): the preview of plain text with equal margins compiles as before',
    async () => {
      const pages = previewed(await previewOf(PLAIN_BOOK, {page: A4_DIGITAL}));
      expect(pages).toHaveLength(2);
    },
    LIMIT,
  );

  it.each(CASES)(
    'AC-15: the preview of %s compiles and shows the pages of the reference’s preview',
    async (_name, source, labels, setup) => {
      const reference = previewed(
        await previewOf(source, {...setup, page: referenceOf(setup.page)}),
      );
      const wanted = factsOfPages(reference, labels);
      expect(
        Object.values(wanted.where).every((page) => page > 0),
        'the reference preview holds every label',
      ).toBe(true);
      const got = previewed(await previewOf(source, setup));
      expect(differences(factsOfPages(got, labels), wanted)).toEqual([]);
    },
    LIMIT,
  );
});

describe('US-009 AC-15 the written .typ recompiled with the Typst CLI 0.14.2 (SCAR-046)', () => {
  const cli = it.skipIf(typstCli() === null);

  cli.each(CASES)(
    'AC-15 / SCAR-046: the .typ of %s gives the pages and the text of the PDF that was written',
    async (_name, source, labels, setup) => {
      const {got} = await sameAsReference(source, setup, labels);
      const again = cliPages(got.typ, got.files);
      expect(
        differences(
          factsOfPages(again, labels),
          factsOfPages(got.pages, labels),
        ),
      ).toEqual([]);
      expect(textOf(again)).toEqual(textOf(got.pages));
    },
    LIMIT,
  );

  cli(
    'AC-15 / SCAR-046 (control, SCAR-028): the CLI route is read on a known input: the reference’s .typ gives its own PDF’s pages and two column edges',
    async () => {
      const {reference} = await sameAsReference(
        columnsBook(40),
        {page: referenceOf(A4_DIGITAL)},
        columnsLabels(40),
      );
      const again = cliPages(reference.typ, reference.files);
      expect(again).toHaveLength(reference.pages.length);
      expect(
        again.some((p) => edgesOf(p, 'Gear').join() === '20,107.5'),
        'a page with the column edges 20 and 107.5 mm',
      ).toBe(true);
      expect(textOf(again)).toEqual(textOf(reference.pages));
    },
    LIMIT,
  );
});
