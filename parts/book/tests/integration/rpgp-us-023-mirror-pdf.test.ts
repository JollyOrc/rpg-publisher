// RPG Publisher US-023 (#107) AC-10 (mirroring, D9) — `page.mirror` (built-in
// true, read only with facing pages on; test plan 21): on a left-hand page the
// `left` and `right` slots swap sides and the order of the items inside them
// reverses, `centre` stays; off, every page prints the slots as written; the
// built-in with `mirror: false` prints its number at the right edge and
// `marginaliaAlign: left` at the left text edge of every page; single pages are
// never mirrored. The positions are read from the PDF and compared with the
// edges of the text area and the widths measured by Typst (SCAR-028). Red until
// #107 is implemented (G2, 2026-12-22): the new keys are ignored today (the
// built-in is drawn and its own mirroring is on), so every check fails at an
// item that is missing or at a place; the controls (named so) pass today.
// Invented text only (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import {
  A5,
  edges,
  HEAVY,
  slotBook,
  snapshot,
  textWidth,
  textsOf,
  WIDTH_9,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const near = (label: string, got: number, want: number, tol = 0.3): void => {
  expect(Math.abs(got - want), `${label}: ${got} against ${want}`).toBeLessThan(
    tol,
  );
};
const EXAMPLE =
  'footer:\n  left: [{text: "Lantern Coast"}]\n  right: [pageNumber]';
const run = (page: {footerRuns: {text: string; x: number}[]}, text: string) => {
  const found = page.footerRuns.find((r) => r.text.trim() === text);
  expect(found, `the footer prints ${text}`).toBeDefined();
  return found!;
};

describe('US-023 AC-10 mirroring of the slots', HEAVY, () => {
  it('AC-10 (the example): footer `left: Lantern Coast`, `right: [pageNumber]`, 12 pages: on the right-hand page 11 the words start at the left text edge and the number ends at the right edge; on the left-hand page 12 the words end at the right text edge and the number starts at the left text edge', async () => {
    const {pages} = await slotBook(EXAMPLE, {n: 12});
    const w12 = await textWidth('12');
    const w11 = await textWidth('11');
    const right = pages[10]!;
    const er = edges(A5, 10, true);
    near('p11 words', run(right, 'Lantern Coast').x, er.left);
    near('p11 number', run(right, '11').x + w11, er.right);
    const left = pages[11]!;
    const el = edges(A5, 11, true);
    near(
      'p12 words end',
      run(left, 'Lantern Coast').x + WIDTH_9.lanternCoast,
      el.right,
    );
    near('p12 number', run(left, '12').x, el.left);
    expect(w12).toBeGreaterThan(0);
  });

  it('AC-10: `right: [marginalia, pageNumber]` prints *Watch, Zq, number* on a right-hand page and *number, Zq, Watch* on a left-hand page: the number is outermost on both', async () => {
    const {pages} = await slotBook(
      'footer:\n  right: [marginalia, {text: "Zq"}, pageNumber]',
      {n: 4},
    );
    const order = (i: number) =>
      [...pages[i]!.footerRuns]
        .sort((a, b) => a.x - b.x)
        .map((r) => r.text.trim())
        .filter((t) => t !== '');
    expect(order(2)).toEqual(['Watch', 'Zq', '3']);
    expect(order(1)).toEqual(['2', 'Zq', 'Watch']);
  });

  it('AC-10: the `centre` slot does not change on a left-hand page', async () => {
    const {pages} = await slotBook(
      'header:\n  centre: [{text: "Lantern Coast"}]',
      {n: 4},
    );
    for (const i of [1, 2]) {
      const words = run({footerRuns: pages[i]!.headerRuns}, 'Lantern Coast');
      near(
        `page ${i + 1}`,
        words.x + WIDTH_9.lanternCoast / 2,
        edges(A5, i, true).centre,
      );
    }
  });

  it('AC-10: `page.mirror: false` prints every page as written: the words at the left text edge and the number at the right edge on the left-hand page too', async () => {
    const {pages} = await slotBook(`${EXAMPLE}\nmirror: false`, {n: 12});
    const left = pages[11]!;
    const e = edges(A5, 11, true);
    near('words', run(left, 'Lantern Coast').x, e.left);
    near('number', run(left, '12').x + (await textWidth('12')), e.right);
  });

  it('AC-10: the built-in with `mirror: false` prints its number at the right edge of every page (today the outside edge: the left edge of a left-hand page)', async () => {
    const {pages} = await slotBook('mirror: false', {n: 4});
    const e = edges(A5, 1, true);
    near(
      'page 2 number',
      run(pages[1]!, '2').x + (await textWidth('2')),
      e.right,
    );
  });

  it('AC-10: the built-in `marginaliaAlign: left` with `mirror: false` is the left text edge on every page (instead of the inside)', async () => {
    const {pages} = await slotBook('marginaliaAlign: left\nmirror: false', {
      n: 4,
    });
    for (const i of [1, 2]) {
      const watch = run(pages[i]!, 'Watch');
      near(`page ${i + 1}`, watch.x, edges(A5, i, true).left);
    }
  });

  it.each([true, false])(
    'AC-10: a single-page book is never mirrored: `mirror: %s` prints every page like a right-hand page',
    async (mirror) => {
      const {pages} = await slotBook(`${EXAMPLE}\nmirror: ${mirror}`, {
        n: 4,
        facing: false,
      });
      for (const i of [1, 2]) {
        const e = edges(A5, i, false);
        near(`p${i + 1} words`, run(pages[i]!, 'Lantern Coast').x, e.left);
        near(
          `p${i + 1} number`,
          run(pages[i]!, String(i + 1)).x + (await textWidth(String(i + 1))),
          e.right,
        );
      }
    },
  );

  it('AC-10 control: with facing pages off `page.mirror` does not change a page: today’s pages are the same with and without it', async () => {
    const a = await slotBook('mirror: false', {n: 4, facing: false});
    const b = await slotBook('folios: true', {n: 4, facing: false});
    expect(snapshot(a.pages)).toEqual(snapshot(b.pages));
    expect(textsOf(a.pages[1]!.footerRuns).length).toBeGreaterThan(0);
  });
});
