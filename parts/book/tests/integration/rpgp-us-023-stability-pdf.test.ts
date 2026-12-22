// RPG Publisher US-023 (#107) AC-18 (stability) — the furniture changes no
// layout: the page count, the line breaks and the position of every body text
// run are the same with and without any header and footer setting, including
// a tall picture, a wrapped header and footer and a part override on the page
// before a break (SCAR-021); the same input compiles to the same Typst text
// and the same pages twice (rule 7; test plan 28). Each variant also asserts
// that its setting is in force (its needle is printed), so a variant that is
// ignored fails at the needle: red until #107 is implemented (G2, 2026-12-22),
// by assertion, and green for its layout half once the needle is there if no
// layout moves. Invented text only (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {
  A5,
  HEAVY,
  LANTERN,
  LONG_TITLE,
  PT_PER_MM,
  pageSize,
  roleBook,
  slotBook,
  textsOf,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

/** The body text runs of a page: between the text area's top and foot. */
const bodyRuns = (page: PdfPage): [string, number, number][] => {
  const top = A5.top * PT_PER_MM;
  const foot = pageSize(A5).h - A5.bottom * PT_PER_MM;
  return page.runs
    .filter((r) => r.top > top - 1 && r.top < foot)
    .map((r): [string, number, number] => [
      r.text,
      Math.round(r.x * 100) / 100,
      Math.round(r.top * 100) / 100,
    ]);
};
const same = (a: readonly PdfPage[], b: readonly PdfPage[]): void => {
  expect(a.length, 'the page count').toBe(b.length);
  a.forEach((p, i) => {
    expect(p.text, `page ${i + 1} text`).toBe(b[i]!.text);
    expect(bodyRuns(p), `page ${i + 1} body runs`).toEqual(bodyRuns(b[i]!));
  });
};
const pic = (lines: number): string =>
  `{picture: {path: "${LANTERN}", lines: ${lines}}}`;

const VARIANTS: [string, string, (p: PdfPage) => boolean][] = [
  [
    'a tall header picture (10 lines)',
    `header:\n  right: [${pic(10)}]`,
    (p) => p.headerImages.length > 0,
  ],
  [
    'a tall footer picture (10 lines)',
    `footer:\n  left: [${pic(10)}]`,
    (p) => p.footerImages.length > 0,
  ],
  [
    'a wrapped header (a title wider than its room beside a wide text)',
    `header:\n  left: [{text: "${LONG_TITLE}"}]\n  centre: [{text: "${LONG_TITLE}"}]`,
    (p) => new Set(p.headerRuns.map((r) => Math.round(r.top))).size >= 2,
  ],
  [
    'a wrapped footer',
    `footer:\n  left: [{text: "${LONG_TITLE}"}]\n  right: [{text: "${LONG_TITLE}"}]`,
    (p) => new Set(p.footerRuns.map((r) => Math.round(r.top))).size >= 2,
  ],
  [
    'a large style (size 20) in both halves',
    'header:\n  centre: [runningHeader]\n  size: 20\nfooter:\n  right: [pageNumber]\n  size: 20',
    (p) =>
      p.footerRuns.some((r) => Math.abs((r as {size: number}).size - 20) < 0.1),
  ],
  [
    'mirror off with the marginalia in the footer',
    'mirror: false\nfooter:\n  left: [marginalia]\n  right: [{text: "Zq"}, pageNumber]',
    (p) => textsOf(p.footerRuns).includes('Zq'),
  ],
];

describe('US-023 AC-18 the furniture changes no layout', HEAVY, () => {
  it.each(VARIANTS)(
    'AC-18: %s: the page count, the text and every body run are those of the book without it (chapter book, 6 pages, facing and single)',
    async (_, body, needle) => {
      for (const facing of [true, false]) {
        const base = await slotBook('folios: true', {facing});
        const run = await slotBook(body, {facing});
        expect(
          run.pages.some(needle),
          `the setting is in force (${facing})`,
        ).toBe(true);
        same(run.pages, base.pages);
      }
    },
  );

  it('AC-18: a part override on the page before a break (a tall picture and a wrapped text in the chapter opening’s footer, the contents’ header and the padding’s footer) leaves the role book’s pages and body runs as they were', async () => {
    const body = `parts:
  chapterOpening:
    footer:
      left: [${pic(10)}]
      right: [{text: "${LONG_TITLE}"}]
  contents:
    header:
      centre: [{text: "${LONG_TITLE}"}]
  padding:
    footer:
      centre: [{text: "${LONG_TITLE}"}]`;
    for (const facing of [true, false]) {
      const base = await roleBook('folios: true', {facing});
      const run = await roleBook(body, {facing});
      expect(
        run.pages.some((p) =>
          p.footerRuns.some((r) => r.text.includes('Guild')),
        ),
        'the override is in force',
      ).toBe(true);
      same(run.pages, base.pages);
      expect(run.bookmarks).toEqual(base.bookmarks);
    }
  });

  it('AC-18 (rule 7): the same input compiles to the same Typst text and the same pages twice', async () => {
    const body =
      'header:\n  centre: [runningHeader]\n  right: [{text: "Lantern Coast"}]\nfooter:\n  left: [marginalia]\n  right: [pageNumber]';
    const a = await slotBook(body, {n: 4});
    const b = await slotBook(body, {n: 4});
    expect(a.typ).toBe(b.typ);
    expect(a.pages.map((p) => [p.headerRuns, p.footerRuns, p.text])).toEqual(
      b.pages.map((p) => [p.headerRuns, p.footerRuns, p.text]),
    );
    expect(a.typ, 'the slots are in the Typst text').toContain('Lantern Coast');
  });
});
