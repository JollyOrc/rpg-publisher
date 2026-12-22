// RPG Publisher US-023 (#107) AC-14 (a template's header or footer, D11) —
// with slots Book writes a half only where some Book slot of it has content
// (a global slot or a part override); where every Book slot of the half is
// empty the template's own half prints on every page; as soon as Book writes
// the half it replaces the template's on every page, and a page whose slots
// are empty prints nothing; a per-part `none` prints nothing and never falls
// back to the template's (test plan 25). The built-in's rule (the part's
// US-023 AC-3: the template's half prints only where Book's is off) is the
// control in builtin-pdf. Red until #107 is implemented (G2, 2026-12-22): the
// new keys are ignored today, so the template's half does not print where
// Book's is written empty and does not go where only a part gives content;
// every check fails at a missing or an extra text. Invented text only
// (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import {
  HEAVY,
  roleBook,
  ROLES,
  slotBook,
  TEMPLATE,
  textsOf,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const files = {'template.typ': new TextEncoder().encode(TEMPLATE)};
const over = {template: true, templateHook: true};
const HEADER = 'MU HEADER BAR';
const FOOTER = 'TemplateFooter';
const book = (body: string, facing = true) =>
  slotBook(body, {n: 4, facing, files, over});
const roles = (body: string, facing = true) =>
  roleBook(body, {facing, files, over});
const headers = (pages: {headerRuns: {text: string}[]}[]): string[][] =>
  pages.map((p) => textsOf(p.headerRuns as never));

describe('US-023 AC-14 the template and the slots', HEAVY, () => {
  it.each([
    ['`header: none`', 'header: none\nfooter:\n  right: [pageNumber]'],
    [
      'the built-in header off (`runningHeader: false`) with an explicit footer',
      'runningHeader: false\nfooter:\n  right: [pageNumber]',
    ],
  ])(
    'AC-14: with %s every Book slot of the header is empty: the template’s header prints on every page and Book’s footer is its own',
    async (_, body) => {
      const {pages} = await book(body);
      for (const [i, page] of pages.entries()) {
        expect(textsOf(page.headerRuns), `page ${i + 1} header`).toEqual([
          HEADER,
        ]);
        expect(textsOf(page.footerRuns), `page ${i + 1} footer`).toEqual([
          String(i + 1),
        ]);
      }
    },
  );

  it.each([
    ['`footer: none`', 'footer: none\nheader:\n  centre: [runningHeader]'],
    [
      'an explicit footer with no item',
      'footer:\n  left: []\nheader:\n  centre: [runningHeader]',
    ],
  ])(
    'AC-14: with %s the template’s footer prints on every page and Book’s header is its own',
    async (_, body) => {
      const {pages} = await book(body);
      for (const [i, page] of pages.entries()) {
        expect(textsOf(page.footerRuns), `page ${i + 1} footer`).toEqual([
          FOOTER,
        ]);
        expect(textsOf(page.headerRuns).includes(HEADER)).toBe(false);
      }
    },
  );

  it('AC-14 (the example): a template with `runningHeader: false` and `footer.right: [pageNumber]` prints *MU HEADER BAR* on every body page (the cover, its blank and a full-image page stay clean); the same book with `parts.cover.header.centre` gives Book a header (the cover only): the bar is gone and the body pages have no header', async () => {
    const plain = await roles(
      'runningHeader: false\nfooter:\n  right: [pageNumber]',
      false,
    );
    const clean = new Set([
      ROLES.single.cover,
      ROLES.single.coverBlank,
      ROLES.single.fullImage,
    ]);
    const plainHeaders = headers(plain.pages);
    // G4 follow-up (owner, 2026-12-22): every body page, not the picture pages.
    for (const [i, h] of plainHeaders.entries())
      if (!clean.has(i))
        expect(h.includes(HEADER), `page ${i + 1} prints the bar`).toBe(true);
    // The cover, its blank and the full-image page print neither Book's nor the template's half.
    for (const i of clean) {
      expect(plainHeaders[i], `page ${i + 1} header`).toEqual([]);
      expect(
        textsOf(plain.pages[i]!.footerRuns),
        `page ${i + 1} footer`,
      ).toEqual([]);
    }
    const withCover = await roles(
      'runningHeader: false\nfooter:\n  right: [pageNumber]\nparts:\n  cover:\n    header:\n      centre: [{text: "Lantern Coast"}]',
      false,
    );
    const hs = headers(withCover.pages);
    expect(hs[ROLES.single.cover]).toEqual(['Lantern Coast']);
    expect(hs.flat().includes(HEADER), 'the bar is gone everywhere').toBe(
      false,
    );
    for (const i of ROLES.single.chapterPages)
      expect(hs[i], `page ${i + 1} has no header`).toEqual([]);
  });

  it('AC-14: a part override with content in the footer removes the template’s footer everywhere, and a page whose slots are empty prints nothing, not the template’s', async () => {
    const {pages} = await roles(
      'footer: none\nparts:\n  chapterOpening:\n    footer:\n      centre: [{text: "Lantern Coast"}]',
      true,
    );
    const feet = pages.map((p) => textsOf(p.footerRuns));
    expect(feet[ROLES.facing.chapterOpening]).toEqual(['Lantern Coast']);
    expect(feet.flat().includes(FOOTER), 'the template’s footer is gone').toBe(
      false,
    );
    expect(feet[ROLES.facing.chapterPages[0]!]).toEqual([]);
  });

  it('AC-14: a per-part `none` prints nothing and never falls back to the template’s: added blanks print no header while the other pages print the global one', async () => {
    const {pages} = await roles(
      'header:\n  centre: [{text: "GH"}]\nparts:\n  addedBlank:\n    header: none',
      true,
    );
    const hs = headers(pages);
    expect(hs[ROLES.facing.blankBeforeHarbour!]).toEqual([]);
    expect(hs[ROLES.facing.chapterPages[0]!]).toEqual(['GH']);
    expect(hs.flat().includes(HEADER)).toBe(false);
  });

  it('AC-14: the exported rule is one for each half: a footer written leaves the template’s header alone (the template header prints when only the footer is written and the header is empty)', async () => {
    const {pages} = await book(
      'header: none\nfooter:\n  centre: [{text: "Lantern Coast"}]',
    );
    expect(textsOf(pages[1]!.headerRuns)).toEqual([HEADER]);
    expect(textsOf(pages[1]!.footerRuns)).toEqual(['Lantern Coast']);
  });
});
