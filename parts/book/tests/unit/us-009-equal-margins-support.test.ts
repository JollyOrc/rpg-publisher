// US-009 AC-15 (RPG Publisher #118) — the readers of the tests of the AC are
// tried on known input before they judge anything (SCAR-028, SCAR-023): the
// comparison with the reference must find a different page, picture size,
// header picture, fit decision or report row, and must let the 0.01 mm
// difference of the reference through; the column reader must read the edges
// of runs it is given. Pure: no compiler. All green today.
import {describe, expect, it} from 'vitest';
import {
  PT_PER_MM,
  differences,
  edgesOf,
  factsOfPages,
  labels,
  missingLabels,
  textLeftMm,
  type Facts,
} from '../support/equal-margins-facts';
import type {PdfPage} from '../support/pdf';

const base = (): Facts => ({
  pageCount: 2,
  where: {'Gear 0 lorem': 1, 'Tail 1 lorem': 2},
  pictures: [{page: 2, widthMm: 105.8, heightMm: 105.8}],
  furniture: [
    {page: 1, where: 'header', widthMm: 9.4, heightMm: 6.2, topMm: 8},
  ],
  decisions: ['float'],
  report: '| IMAGE_FLOATED | 1 |',
});

/** A page of a given text and runs, the rest of `PdfPage` not needed here. */
const page = (text: string, runs: {text: string; x: number}[] = []): PdfPage =>
  ({
    text,
    images: [],
    headerImages: [],
    footerImages: [],
    runs: runs.map((r) => ({...r, top: 100})),
  }) as unknown as PdfPage;

describe('US-009 AC-15 test support: the comparison with the reference', () => {
  it('finds nothing between equal facts and between a picture size 0.1 mm apart (the reference’s 0.01 mm)', () => {
    const near = base();
    near.pictures[0]!.widthMm = 105.7;
    near.furniture[0]!.topMm = 8.1;
    expect(differences(base(), base())).toEqual([]);
    expect(differences(near, base())).toEqual([]);
  });

  it.each([
    ['a page count', (f: Facts) => void (f.pageCount = 3)],
    ['the page of a label', (f: Facts) => void (f.where['Tail 1 lorem'] = 1)],
    ['a picture page', (f: Facts) => void (f.pictures[0]!.page = 1)],
    ['a picture size', (f: Facts) => void (f.pictures[0]!.heightMm = 94.6)],
    ['a missing picture', (f: Facts) => void (f.pictures = [])],
    ['a header picture size', (f: Facts) => void (f.furniture[0]!.widthMm = 5)],
    [
      'a footer instead of a header',
      (f: Facts) => void (f.furniture[0]!.where = 'footer'),
    ],
    ['a fit decision', (f: Facts) => void (f.decisions = ['shrink'])],
    ['an export report row', (f: Facts) => void (f.report = '')],
  ])('finds a difference in %s', (_name, change) => {
    const other = base();
    change(other);
    expect(differences(other, base()).length).toBeGreaterThan(0);
  });
});

describe('US-009 AC-15 test support: the page readers', () => {
  it('reads the page of a label, the picture sizes and the header pictures of given pages, and misses a label that is nowhere', () => {
    const pages = [page('Rules Chapter Gear 0 lorem'), page('Tail 1 lorem')];
    pages[1]!.images = [
      {width: 300, height: 300, x: 0, y: 0},
    ] as PdfPage['images'];
    const facts = factsOfPages(pages, ['Gear 0 lorem', 'Tail 1 lorem']);
    expect(facts.pageCount).toBe(2);
    expect(facts.where).toEqual({'Gear 0 lorem': 1, 'Tail 1 lorem': 2});
    expect(facts.pictures).toEqual([
      {page: 2, widthMm: 105.8, heightMm: 105.8},
    ]);
    expect(missingLabels(pages, ['Gear 0 lorem', 'Nowhere 1 lorem'])).toEqual([
      'Nowhere 1 lorem',
    ]);
  });

  it('reads the column edges of the paragraphs of a word, in mm, once each, and ignores other runs', () => {
    const left = 20 * PT_PER_MM;
    const right = 107.5 * PT_PER_MM;
    const p = page('', [
      {text: 'Gear 0 lorem ipsum', x: left},
      {text: 'Gear 1 lorem ipsum', x: left},
      {text: 'Gear 2 lorem ipsum', x: right},
      {text: 'Other 3 lorem', x: 50},
      {text: 'dolor sit', x: 30},
    ]);
    expect(edgesOf(p, 'Gear')).toEqual([20, 107.5]);
    expect(edgesOf(p, 'Nothing')).toEqual([]);
    expect(textLeftMm(p)).toBe(10.6);
  });

  it('writes the labels as the paragraphs begin', () => {
    expect(labels('Gear', 3)).toEqual([
      'Gear 0 lorem',
      'Gear 1 lorem',
      'Gear 2 lorem',
    ]);
  });
});
