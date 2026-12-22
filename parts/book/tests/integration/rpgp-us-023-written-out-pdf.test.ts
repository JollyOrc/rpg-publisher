// RPG Publisher US-023 (#107) AC-3 "Written out", AC-4 (test plan 8): the
// built-in written as slots on facing pages, `header.centre: [runningHeader]`
// and `footer.right: [marginalia, pageNumber]` (with `page.mirror` on), prints
// the same pages as the built-in on every row of AC-3's table, at the
// geometries of SCAR-019; the same text written for a single-page book does
// not (the number is where the slot says, at the right edge), the one
// difference the story names (open point 11). Every preset here also sets the
// old keys the other way (`folios: false`, `runningHeader: false`, a
// `marginaliaAlign` that is not `beside`): the explicit slots win (AC-4), so
// the pages are today's only if the slots are read. Without that, "the slots
// print what the built-in prints" would hold for the wrong reason, the built-in
// being what is drawn when the slots are ignored (SCAR-015). Red until #107 is
// implemented (G2, 2026-12-22), by assertion; the golden file is the output of
// `b758d8d` (rpgp-us-023-golden.json). Invented text only (SCAR-035); explicit
// time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {disposeBookCompiler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import {
  A5,
  edges,
  expectToday,
  folioWidth,
  GEOS,
  HEAVY,
  readGolden,
  roleBook,
  ROLES,
  slotBook,
  snapshot,
  textsOf,
  type Geo,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const golden = readGolden();

/** E1 as slots, over old keys that would print nothing: the slots win. */
const WRITTEN_OUT = `header:
  centre: [runningHeader]
footer:
  right: [marginalia, pageNumber]
mirror: true
folios: false
runningHeader: false
marginaliaAlign: left`;
const NO_MIRROR = WRITTEN_OUT.replace('mirror: true', 'mirror: false');
const side = (facing: boolean): string => (facing ? 'facing' : 'single');

describe(
  'US-023 AC-3 written out: the same pages as the built-in on every row of the table (facing)',
  HEAVY,
  () => {
    it.each([
      [true, false],
      [false, false],
      [true, true],
    ])(
      'AC-3: the role book, roman front matter %s, entries.fullImageHeader %s: every page of the built-in',
      async (roman, fullImageHeader) => {
        const {pages} = await roleBook(WRITTEN_OUT, {
          facing: true,
          roman,
          fullImageHeader,
        });
        expectToday(
          snapshot(pages),
          golden.scenarios[
            `roles facing roman=${roman} fullImageHeader=${fullImageHeader}`
          ]!,
          `written out, roman=${roman}, fullImageHeader=${fullImageHeader}`,
        );
      },
    );

    it.each(Object.entries(GEOS) as [string, Geo][])(
      'AC-3: at geometry "%s" (SCAR-019) the chapter book prints the built-in',
      async (name, geo) => {
        const {pages} = await slotBook(WRITTEN_OUT, {
          facing: true,
          geo,
          row: 'Watch ◆ ![[map.png]]',
        });
        expectToday(
          snapshot(pages),
          golden.scenarios[`chapter facing geometry ${name}`]!,
          `written out at ${name}`,
        );
      },
    );

    it.each([
      ['lines-1', 'marginaliaPictureLines: 1'],
      ['lines-3', 'marginaliaPictureLines: 3'],
      ['row-top', 'rowVerticalAlign: top'],
      ['row-center', 'rowVerticalAlign: centre'],
    ])(
      'AC-4: `%s` is still read by the explicit slots: the pages are those of the built-in with that key',
      async (name, old) => {
        const body = WRITTEN_OUT.replace(
          'marginaliaAlign: left',
          `marginaliaAlign: left\n${old}`,
        );
        const {pages} = await slotBook(body, {
          facing: true,
          row: 'Watch ◆ ![[map.png]]',
        });
        expectToday(
          snapshot(pages),
          golden.scenarios[`chapter facing shorthand ${name}`]!,
          `written out with ${name}`,
        );
      },
    );

    it('AC-3: a book of one chapter with no declaration and one with text-only marginalia print the built-in (nothing to hang, nothing to read)', async () => {
      for (const [name, row] of [
        ['no declaration', null],
        ['text-only marginalia', 'Watch'],
      ] as const) {
        const {pages} = await slotBook(WRITTEN_OUT, {facing: true, row});
        expectToday(
          snapshot(pages),
          golden.scenarios[`chapter facing ${name}`]!,
          `written out, ${name}`,
        );
      }
    });
  },
);

describe(
  'US-023 AC-3 written out on single pages: not the built-in, as the story says (open point 11)',
  HEAVY,
  () => {
    it('AC-3: the header is the built-in’s (centre: [runningHeader] is the same on single pages)', async () => {
      const {pages} = await roleBook(WRITTEN_OUT, {facing: false});
      const want =
        golden.scenarios['roles single roman=true fullImageHeader=false']!;
      expect(pages.map((p) => p.header)).toEqual(want.map((p) => p.header));
      expect(
        pages.map((p) =>
          p.headerRuns.map((r) => [r.text, Math.round(r.x * 10) / 10]),
        ),
      ).toEqual(
        want.map((p) => p.hr.map((r) => [r[0], Math.round(r[1] * 10) / 10])),
      );
    });

    it('AC-3: the number stands at the right text edge (the slot says so), after the marginalia row; the built-in centres it and hangs the row beside it', async () => {
      const {pages} = await slotBook(WRITTEN_OUT, {
        facing: false,
        n: 12,
        row: 'Watch ![[flag.png]]',
      });
      const page = pages[11]!;
      const number = page.footerRuns.find((r) => r.text.trim() === '12')!;
      expect(number, 'the number is printed').toBeDefined();
      const edge = edges(A5, 11, false).right;
      expect(number.x + folioWidth(2, 10)).toBeCloseTo(edge, 0);
      // The written order: the marginalia text, its picture, then the number.
      const text = page.footerRuns.find((r) => r.text.trim() === 'Watch')!;
      const picture = page.footerImages[0]!;
      expect(text.x).toBeLessThan(picture.left);
      expect(picture.right).toBeLessThan(number.x);
      expect(number.x - picture.right).toBeCloseTo(9, 0);
      // The built-in on the same book: the number centred, the row after it.
      const built = golden.scenarios['room single flag']![11]!;
      const builtNumber = built.fr.find((r) => r[0].trim() === '12')!;
      expect(builtNumber[1]).toBeLessThan(number.x - 50);
      expect(textsOf(page.footerRuns)).toEqual(['Watch', '12']);
      expect(built.fr.map((r) => r[0].trim())).toEqual(['12', 'Watch']);
    });

    it.each([true, false])(
      'AC-3: with `page.mirror` off the written-out footer is the same on facing and on single pages: the number at the right edge on every page (facing=%s)',
      async (facing) => {
        const {pages} = await slotBook(NO_MIRROR, {
          facing,
          n: 4,
          row: null,
        });
        for (const [i, page] of pages.entries()) {
          const number = page.footerRuns.find(
            (r) => r.text.trim() === String(i + 1),
          )!;
          expect(number, `page ${i + 1}`).toBeDefined();
          expect(
            number.x + folioWidth(1, 10),
            `page ${i + 1} (${side(facing)})`,
          ).toBeCloseTo(edges(A5, i, facing).right, 0);
        }
      },
    );
  },
);

describe(
  'US-023 AC-3 written out: the role table of the story is the one written out',
  HEAVY,
  () => {
    it('AC-3: the cover, the placed picture’s page and the full-image page (without the key) print nothing although the global slots are written (AC-13)', async () => {
      const {pages} = await roleBook(WRITTEN_OUT, {facing: true});
      const table = ROLES.facing;
      for (const at of [
        table.cover,
        table.coverBlank,
        table.placed,
        table.fullImage,
      ]) {
        expect(pages[at]!.headerRuns, `page ${at + 1}`).toEqual([]);
        expect(pages[at]!.footerRuns, `page ${at + 1}`).toEqual([]);
      }
      // And a body page does print them (the slots were read).
      expect(pages[table.chapterPages[0]!]!.footerRuns.length).toBeGreaterThan(
        1,
      );
    });
  },
);
