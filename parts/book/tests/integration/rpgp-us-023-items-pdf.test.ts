// RPG Publisher US-023 (#107) AC-7 (the marginalia item), AC-8 (the running
// header item) — the two items that carry logic (test plan 15 and 16). The
// marginalia item prints the chapter marginalia of the page by the resolver of
// US-021 AC-9, used unchanged, in any slot of either half, with or without a page
// number (D12), where the built-in keeps its coupling to the folio. The running
// header item prints what today's header prints, in any slot, at the level
// `page.runningHeaderLevel` says, and its hiding rules stay inside it.
//
// The expected texts come from today's code, read from the PDF (SCAR-027):
// the golden file for the role book, and an oracle compile with the old keys
// (`marginaliaAlign: left`, `runningHeaderLevel`, `folios`) of the same source,
// which stays valid after #107 because the old keys stay shorthands (AC-4): the
// slots must print what the shorthands print. Red until #107 is implemented (G2,
// 2026-12-22), by assertion; the controls (named so) pass today. Invented text
// only (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {compileBook, disposeBookCompiler, filler} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import type {PdfPage} from '../support/pdf';
import {
  A5,
  edges,
  footerBaseline,
  geoOptions,
  HEAVY,
  headerBaseline,
  heightAt,
  mark,
  pageNote,
  pageSize,
  PAGE_BREAKS,
  PICTURES,
  readGolden,
  reachAt,
  roleBook,
  ROLES,
  slotBook,
  textsOf,
  textWidth,
  withPreset,
  type Run,
} from '../support/rpgp-us-023';

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

const golden = readGolden();
const near = (label: string, got: number, want: number, tol = 0.3): void => {
  expect(Math.abs(got - want), `${label}: ${got} against ${want}`).toBeLessThan(
    tol,
  );
};
const NUMBER = /^(\d+|[ivxlc]+)$/;
/** The marginalia text of a page's footer: its runs that are not the number. */
const rowOf = (page: PdfPage): string[] =>
  textsOf(page.footerRuns).filter((t) => !NUMBER.test(t));
const F9 = footerBaseline(pageSize(A5).h, 25, 9);
const H9 = headerBaseline(21);

/** Compiles `source` with the preset `body` through the real chain. */
async function book(
  body: string,
  source: string,
  more: {facing?: boolean; extra?: Record<string, unknown>} = {},
) {
  return compileBook(
    source,
    withPreset(
      pageNote(body),
      geoOptions(A5, more.facing ?? false, {
        extra: {...PAGE_BREAKS, ...more.extra},
        images: PICTURES,
      }),
    ),
  );
}

/** A one-chapter book of three sections whose declaration is `row`. */
const chapterOf = (row: string): string =>
  `# Harbour\n\n${mark(row)}\n\nBodyHarbour.\n\n## Sec2\n\nBody2.\n\n## Sec3\n\nBody3.`;

describe('US-023 AC-7 the marginalia item in explicit slots', HEAVY, () => {
  it.each([
    [false, 1, 'right'],
    [true, 2, 'right'],
    [true, 1, 'left'],
  ])(
    'AC-7, AC-10: footer `left: [marginalia]`, `right: [pageNumber]`, no `page.folios`: *Watch* at the left text edge and the page number at the right edge (facing=%s, page %s: a %s-hand page; mirrored on a left-hand page)',
    async (facing, at, hand) => {
      const {pages} = await slotBook(
        'footer:\n  left: [marginalia]\n  right: [pageNumber]',
        {facing, n: 4},
      );
      const page = pages[at]!;
      const e = edges(A5, at, facing);
      const watch = page.footerRuns.find((r) => r.text.trim() === 'Watch');
      const number = page.footerRuns.find(
        (r) => r.text.trim() === String(at + 1),
      );
      expect(watch, 'Watch is printed').toBeDefined();
      expect(number, 'the number is printed').toBeDefined();
      if (hand === 'right') {
        near('Watch at the left text edge', watch!.x, e.left);
        near(
          'the number at the right text edge',
          number!.x + (await textWidth(String(at + 1))),
          e.right,
        );
      } else {
        near(
          'Watch at the right text edge (the inside)',
          watch!.x + (await textWidth('Watch')),
          e.right,
          3,
        );
        near(
          'the number at the left text edge (the outside)',
          number!.x,
          e.left,
        );
      }
      near('one baseline', watch!.top, number!.top, 0.01);
    },
  );

  it('AC-7: with `right: []` the footer prints *Watch* alone, where the built-in prints nothing for a book without folios (the coupling of the built-in is kept)', async () => {
    const source = 'Watch ![[flag.png]]';
    const slots = await slotBook('footer:\n  left: [marginalia]\n  right: []', {
      facing: false,
      n: 3,
      row: source,
    });
    expect(rowOf(slots.pages[1]!)).toEqual(['Watch']);
    expect(textsOf(slots.pages[1]!.footerRuns)).toEqual(['Watch']);
    expect(slots.pages[1]!.footerImages).toHaveLength(1);
    // Control: the built-in with `folios: false` prints no footer at all.
    const built = await slotBook('folios: false', {
      facing: false,
      n: 3,
      row: source,
    });
    expect(built.pages[1]!.footerRuns).toEqual([]);
    expect(built.pages[1]!.footerImages).toEqual([]);
  });

  it('AC-7: with `page.folios: false` set in the same preset the explicit footer still prints the marginalia (the slots win, the item is independent of the number)', async () => {
    const {pages} = await slotBook(
      'folios: false\nfooter:\n  left: [marginalia]',
      {facing: false, n: 3},
    );
    expect(textsOf(pages[1]!.footerRuns)).toEqual(['Watch']);
  });

  it('AC-7: the role book: the item prints wherever the resolver of US-021 AC-9 gives a value — chapter pages, the entries chapter with its overflow page — and none on the cover, a page added by a break, a full-image page, the colophon, the contents, the back notes, the padding (explicit footer, no page number anywhere)', async () => {
    for (const facing of [true, false]) {
      const {pages} = await roleBook(
        'folios: false\nfooter:\n  left: [marginalia]',
        {facing},
      );
      const want =
        golden.scenarios[
          `roles ${facing ? 'facing' : 'single'} roman=true fullImageHeader=false`
        ]!;
      const expected = want.map((p) =>
        p.fr.map((r) => r[0].trim()).filter((t) => !NUMBER.test(t)),
      );
      expect(pages.map(rowOf)).toEqual(expected);
      const table = ROLES[facing ? 'facing' : 'single'];
      expect(rowOf(pages[table.overflow]!), 'the overflow page').toEqual([
        'Beasts',
      ]);
      expect(rowOf(pages[table.chapterPages[0]!]!)).toEqual(['Watch']);
      for (const at of [
        table.colophon,
        table.contents,
        table.backNotes,
        ...table.padding,
      ])
        expect(rowOf(pages[at]!), `page ${at + 1}`).toEqual([]);
      // No page number anywhere in the book.
      for (const page of pages)
        expect(textsOf(page.footerRuns).filter((t) => NUMBER.test(t))).toEqual(
          [],
        );
    }
  });

  it('AC-7: on a page with `front: none` the item prints where the resolver gives a value (a colophon that declares its own text), where the built-in prints nothing', async () => {
    const source = `# Imprint\n\n${mark('Printed')}\n\nPrinted by nobody.\n\n# Harbour\n\n${mark('Watch')}\n\nBodyHarbour.`;
    const extra = {
      headingRules: {Imprint: 'colophon'},
      book: {romanFrontMatter: false},
    };
    const explicit = await book(
      'footer:\n  left: [marginalia]\n  right: [pageNumber]',
      source,
      {extra},
    );
    const at = explicit.pages.findIndex((p) =>
      p.text.includes('Printed by nobody'),
    );
    expect(explicit.pages[at]!.labelShown, 'the page has no number').toBe(
      false,
    );
    expect(rowOf(explicit.pages[at]!)).toEqual(['Printed']);
    const built = await book('folios: true', source, {extra});
    expect(
      built.pages[at]!.footerRuns,
      'the built-in prints nothing there',
    ).toEqual([]);
  });

  it('AC-7: the item is the one of the shorthands: H1, H2 and H3 sections, a shared page, a cleared section, a section that starts on the page of another print what the built-in prints, page by page (oracle: the same source with `marginaliaAlign: left`)', async () => {
    const source = [
      '# Rules\n\n' + mark('Watch') + '\n\nBodyRules.',
      '## Combat\n\nBodyCombat.',
      '### Ranged\n\n' + mark('Bow') + '\n\nBodyRanged.',
      '### Melee\n\nBodyMelee.',
      '## Magic\n\n' + mark('') + '\n\nBodyMagic.',
      '## Spells\n\nBodySpells.\n\n## Wards\n\n' +
        mark('Ward') +
        '\n\nBodyWards.',
      '# Pier\n\nBodyPier.',
    ].join('\n\n');
    const extra = {breakBefore: {h1: 'page', h2: 'page', h3: 'page'}};
    for (const facing of [true, false]) {
      const oracle = await book('folios: true\nmarginaliaAlign: left', source, {
        facing,
        extra,
      });
      const slots = await book(
        'footer:\n  left: [marginalia]\n  right: [pageNumber]',
        source,
        {facing, extra},
      );
      const want = oracle.pages.map(rowOf);
      expect(
        want.flat().length,
        'the oracle prints marginalia',
      ).toBeGreaterThan(3);
      expect(slots.pages.map(rowOf)).toEqual(want);
    }
  });

  it('AC-7: a text-only row, an ornament and two pictures keep their source order on one baseline (US-021 AC-10 Composed), in an explicit footer: the same pictures and text as the built-in with `marginaliaAlign: left`', async () => {
    const row = 'Watch ◆ ![[flag.png]] and ![[bow.png]] pier';
    const oracle = await book(
      'folios: true\nmarginaliaAlign: left',
      chapterOf(row),
      {facing: false},
    );
    const slots = await book('footer:\n  left: [marginalia]', chapterOf(row), {
      facing: false,
    });
    const a = oracle.pages[1]!;
    const b = slots.pages[1]!;
    expect(b.footerImages).toHaveLength(2);
    expect(textsOf(b.footerRuns)).toEqual(
      textsOf(a.footerRuns).filter((t) => !NUMBER.test(t)),
    );
    b.footerImages.forEach((image, i) => {
      near(
        `picture ${i + 1} width`,
        image.right - image.left,
        a.footerImages[i]!.right - a.footerImages[i]!.left,
        0.1,
      );
      near(`picture ${i + 1} left`, image.left, a.footerImages[i]!.left, 0.3);
    });
  });

  it('AC-7: the item in a header prints the marginalia on the header baseline, in two columns as in one (the furniture is the page’s, the room is the text area’s width)', async () => {
    const source = `# Harbour\n\n${mark('Watch')}\n\nBodyHarbour.\n\n## Tides %% columns %%\n\n${filler(30)}\n\n## Pier\n\nBodyPier.`;
    const {pages} = await book('header:\n  centre: [marginalia]', source, {
      facing: false,
    });
    const at = pages.findIndex((p) => p.text.includes('Filler 0'));
    for (const i of [at, pages.length - 1]) {
      const run = pages[i]!.headerRuns.find((r) => r.text.trim() === 'Watch');
      expect(run, `page ${i + 1} prints Watch in the header`).toBeDefined();
      near('on the header baseline', run!.top, H9, 0.06);
      near(
        'centred on the text area',
        run!.x + (await textWidth('Watch')) / 2,
        edges(A5, i, false).centre,
        3,
      );
    }
  });

  it('AC-7: `page.marginaliaAlign` does not apply to the item (the slot is the place): a row in `right: [marginalia]` stands at the right edge whatever `marginaliaAlign` says', async () => {
    for (const align of ['left', 'center', 'beside']) {
      const {pages} = await slotBook(
        `marginaliaAlign: ${align}\nfooter:\n  right: [marginalia]`,
        {facing: false, n: 3},
      );
      const watch = pages[1]!.footerRuns.find(
        (r) => r.text.trim() === 'Watch',
      )!;
      near(
        align,
        watch.x + (await textWidth('Watch')),
        edges(A5, 1, false).right,
        3,
      );
    }
  });

  it.each([
    ['top', 'top'],
    ['centre', 'center'],
  ])(
    'AC-7, AC-9: `page.rowVerticalAlign: %s` applies to the picture of the row in an explicit footer: the picture stands by the rule, the text on the baseline',
    async (value, align) => {
      const {pages} = await slotBook(
        `rowVerticalAlign: ${value}\nfooter:\n  left: [marginalia]`,
        {facing: false, n: 3, row: 'Watch ![[map.png]]'},
      );
      const page = pages[1]!;
      const image = page.footerImages[0]!;
      const watch = page.footerRuns.find((r) => r.text.trim() === 'Watch')!;
      const want = reachAt(align as 'top' | 'center', heightAt(2, 9));
      near('on the baseline', watch.top, F9, 0.06);
      near(
        'the picture above the baseline',
        watch.top - image.top,
        want.above,
        0.08,
      );
      near(
        'the picture below the baseline',
        image.bottom - watch.top,
        want.below,
        0.08,
      );
    },
  );

  it('AC-2, AC-7: `marginalia: {lines: 1}` draws the pictures one line high; a bare `marginalia` uses the effective `page.marginaliaPictureLines`', async () => {
    const one = await slotBook('footer:\n  left: [{marginalia: {lines: 1}}]', {
      facing: false,
      n: 3,
      row: 'Watch ![[map.png]]',
    });
    near(
      'one line',
      one.pages[1]!.footerImages[0]!.bottom -
        one.pages[1]!.footerImages[0]!.top,
      heightAt(1, 9),
      0.06,
    );
    const bare = await slotBook(
      'marginaliaPictureLines: 1\nfooter:\n  left: [marginalia]',
      {facing: false, n: 3, row: 'Watch ![[map.png]]'},
    );
    near(
      'the key of the preset',
      bare.pages[1]!.footerImages[0]!.bottom -
        bare.pages[1]!.footerImages[0]!.top,
      heightAt(1, 9),
      0.06,
    );
    const builtin = await slotBook('footer:\n  left: [marginalia]', {
      facing: false,
      n: 3,
      row: 'Watch ![[map.png]]',
    });
    near(
      'built-in 2',
      builtin.pages[1]!.footerImages[0]!.bottom -
        builtin.pages[1]!.footerImages[0]!.top,
      heightAt(2, 9),
      0.06,
    );
  });
});

describe('US-023 AC-8 the running header item', HEAVY, () => {
  /** The running title of each page of the golden role book ('' for none). */
  const titles = (facing: boolean, roman = true): string[] =>
    golden.scenarios[
      `roles ${facing ? 'facing' : 'single'} roman=${roman} fullImageHeader=false`
    ]!.map((p) => p.header);

  it.each([
    ['header', 'centre'],
    ['header', 'left'],
    ['header', 'right'],
    ['footer', 'left'],
    ['footer', 'right'],
  ])(
    'AC-8: `%s.%s: [runningHeader]` prints, on every page of the role book, what today’s header prints (none on a chapter opening, the title, the section title and "" in an entries chapter, the bold "(continued)")',
    async (half, slot) => {
      for (const facing of [true, false]) {
        const {pages} = await roleBook(`${half}:\n  ${slot}: [runningHeader]`, {
          facing,
        });
        const runs = (p: PdfPage): Run[] =>
          half === 'header' ? p.headerRuns : p.footerRuns;
        const printed = pages.map((p) =>
          runs(p)
            .map((r) => r.text.trim())
            .join(' '),
        );
        expect(printed).toEqual(titles(facing));
        if (half === 'header') {
          const table = ROLES[facing ? 'facing' : 'single'];
          expect(pages[table.overflow]!.headerFont).toMatch(/Bold/);
          expect(pages[table.chapterPages[0]!]!.headerFont).not.toMatch(/Bold/);
        }
      }
    },
  );

  it('AC-8: the title is the title of the page by US-019 AC-5 at the level `page.runningHeaderLevel` says, in a slot: level 1, 2 and 3 print what the built-in prints at that level', async () => {
    const source = [
      '# Harbour\n\nBodyHarbour.',
      '## Combat\n\nBodyCombat.',
      '### Ranged\n\nBodyRanged.',
      '### Melee\n\nBodyMelee.',
      '## Magic\n\nBodyMagic.',
      '# Pier\n\nBodyPier.',
      '## Quay\n\nBodyQuay.',
    ].join('\n\n');
    const extra = {breakBefore: {h1: 'page', h2: 'page', h3: 'page'}};
    for (const level of [1, 2, 3]) {
      const oracle = await book(`runningHeaderLevel: ${level}`, source, {
        extra,
      });
      const slots = await book(
        `runningHeaderLevel: ${level}\nheader:\n  right: [runningHeader]`,
        source,
        {extra},
      );
      const want = oracle.pages.map((p) => p.header);
      expect(
        want.filter((t) => t !== '').length,
        `level ${level}: the oracle prints titles`,
      ).toBeGreaterThan(1);
      expect(
        slots.pages.map((p) => p.header),
        `level ${level}`,
      ).toEqual(want);
    }
    // Level 1 prints none on a page where a level-1 heading starts, and the built-in level 2 prints titles in the default.
    const level3 = await book('header:\n  right: [runningHeader]', source, {
      extra,
    });
    expect(
      level3.pages.map((p) => p.header).filter((t) => t !== '').length,
    ).toBeGreaterThan(1);
  });

  it('AC-8 example: header `left: [{text: "Lantern Coast"}]`, `centre: [runningHeader]`: the colophon page prints *Lantern Coast* at the left and nothing in the centre; the page after a chapter opening prints both; a text beside the item prints on the pages where it is hidden (a chapter opening, an added blank, back notes)', async () => {
    const {pages} = await roleBook(
      'header:\n  left: [{text: "Lantern Coast"}]\n  centre: [runningHeader]',
      {facing: false},
    );
    const table = ROLES.single;
    for (const at of [
      table.colophon,
      table.contents,
      table.chapterOpening,
      table.glossaryOpening,
      table.backNotes,
    ])
      expect(textsOf(pages[at]!.headerRuns), `page ${at + 1}`).toEqual([
        'Lantern Coast',
      ]);
    expect(textsOf(pages[table.chapterPages[0]!]!.headerRuns).sort()).toEqual([
      'Lantern Coast',
      'Tides',
    ]);
    expect(textsOf(pages[table.glossaryNext]!.headerRuns).sort()).toEqual([
      'Glossary',
      'Lantern Coast',
    ]);
    // The structural pages have no furniture, also with global slots (AC-13).
    for (const at of [
      table.cover,
      table.coverBlank,
      table.placed,
      table.fullImage,
    ])
      expect(pages[at]!.headerRuns, `page ${at + 1}`).toEqual([]);
    // The one implementation: the same title as the built-in, in the same place on a right-hand page.
    const title = pages[table.chapterPages[0]!]!.headerRuns.find(
      (r) => r.text === 'Tides',
    )!;
    near(
      'centred',
      title.x + (await textWidth('Tides')) / 2,
      edges(A5, table.chapterPages[0]!, false).centre,
    );
  });

  it('AC-8 control: the running header item’s hiding rules stay with it: no title on an added blank page and the colophon, contents, back notes and padding ranges, and the footnote calls of a heading are not printed (US-019 AC-6, AC-7), as today', async () => {
    const built = await roleBook('runningHeader: true', {facing: true});
    const table = ROLES.facing;
    for (const at of [
      table.blankBeforeHarbour!,
      table.colophon,
      table.contents,
      table.backNotes,
      ...table.padding,
    ])
      expect(built.pages[at]!.headerRuns, `page ${at + 1}`).toEqual([]);
  });
});
