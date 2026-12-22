// RPG Publisher US-023 (#107) — the controls of the tests of this story
// (SCAR-028): the new reader of the header's runs and pictures tried on known
// pages before any test trusts it, the pure measures against the story's own
// numbers (AC-6, AC-9), the widths and the header baseline measured by Typst
// 0.14.2 itself at G2 (today's built-in header, at the geometries of
// SCAR-019), and the golden file and the role table that the controls of AC-3
// stand on. All green now and after #107: they say nothing about the new
// behaviour, they say the instruments read what they claim to. Invented text
// only (SCAR-035); explicit time limits (SCAR-030).
import {afterAll, describe, expect, it} from 'vitest';
import {
  compileBook,
  compileSource,
  disposeBookCompiler,
  filler,
} from '../support/book';
import {disposeEntriesCompiler} from '../support/entries-pdf';
import {png} from '../support/images';
import {readPdfPages} from '../support/pdf';
import {
  A5,
  capAt,
  centreRoom,
  chapterBook,
  compileRoles,
  footerBaseline,
  pageSize,
  deciding,
  GEOS,
  geoOptions,
  GOLDEN_COMMIT,
  headerBaseline,
  headerDrawn,
  headerMax,
  headerSide,
  heightAt,
  HEAVY,
  linesAt,
  LONG_TITLE,
  PAGE_BREAKS,
  PARTS,
  PART_ORDER,
  reachAt,
  readGolden,
  ROLES,
  roomT,
  roomU,
  SCENARIOS,
  SENTINEL,
  sideRoomAlone,
  sideRoomWithCentre,
  snapshot,
  textWidth,
  WIDTH_9,
  type Geo,
} from '../support/rpgp-us-023';

/** Equal to the 2 decimals a story prints them with (0.011 pt). */
const near = (got: number, want: number): void => {
  expect(Math.abs(got - want), `${got} against ${want}`).toBeLessThan(0.011);
};

afterAll(disposeBookCompiler);
afterAll(disposeEntriesCompiler);

describe(
  'US-023 the reader of the header: tried on a known page (SCAR-028)',
  HEAVY,
  () => {
    it('control: a page with a header run, a header picture, a footer run, a footer picture and a body picture reads each in its place', async () => {
      const pdf = await compileSource(
        `#set page(width: 300pt, height: 400pt, margin: (top: 60pt, x: 30pt, bottom: 60pt), header: context { image("i.png", width: 30pt); place(top + left, dx: 40pt, text(size: 9pt, fill: rgb("#445566"))[Hello]) }, footer: context { image("i.png", width: 20pt); place(top + left, dx: 40pt, text(size: 8pt)[Foot]) })
#set text(size: 10pt)
Body text.

#image("i.png", width: 50pt)`,
        {'i.png': png(40, 20)},
      );
      const page = readPdfPages(pdf)[0]!;
      expect(page.headerRuns).toHaveLength(1);
      expect(page.headerRuns[0]).toMatchObject({text: 'Hello', x: 70, size: 9});
      near(page.headerRuns[0]!.top, 5.92);
      expect(page.headerImages).toHaveLength(1);
      const image = page.headerImages[0]!;
      expect([image.left, image.right]).toEqual([30, 60]);
      expect(image.bottom - image.top).toBeCloseTo(15, 3);
      // The header's reader takes none of the footer's and none of the body's.
      expect(page.footerRuns.map((r) => r.text)).toEqual(['Foot']);
      expect(page.footerImages).toHaveLength(1);
      expect(page.images).toHaveLength(3);
      expect(page.runs.map((r) => r.text)).toEqual(['Body text.']);
    });

    it("control: today's built-in header on A5 print is one run on the baseline 41.67 pt from the top, 9 pt, with no picture", async () => {
      const {pages} = await compileBook(chapterBook(null, 3), {
        extra: PAGE_BREAKS,
      });
      const page = pages[1]!;
      expect(page.headerRuns.map((r) => r.text)).toEqual(['Sec2']);
      near(page.headerRuns[0]!.top, 41.67);
      expect(page.headerRuns[0]!.size).toBeCloseTo(9, 3);
      expect(page.headerImages).toEqual([]);
      expect(page.header).toBe('Sec2');
      // A page with no header has none read (the first page of a chapter).
      expect(pages[0]!.headerRuns).toEqual([]);
    });
  },
);

describe('US-023 the measures against the story’s own numbers (AC-6, AC-9)', () => {
  it('AC-9: the cap height and the heights of 1, 2 and 3 lines at 9 pt', () => {
    near(capAt(9), 5.92);
    near(heightAt(1, 9), 5.92);
    near(heightAt(2, 9), 17.69);
    near(heightAt(3, 9), 29.46);
  });

  it.each([
    [16, 31.75],
    [21, 41.67],
    [26, 51.59],
  ])(
    'AC-9: the header baseline at a Typst top margin of %s mm is %s pt',
    (mm, want) => {
      near(headerBaseline(mm), want);
    },
  );

  it.each([
    // top mm, edge (bleed) mm, U, T, bottom, top, center
    [16, 3, 14.74, 13.6, 14.74, 19.53, 23.56],
    [21, 3, 24.66, 17.86, 24.66, 23.78, 41.64],
    [26, 3, 34.58, 22.11, 34.58, 28.03, 50.14],
    [21, 0, 33.17, 17.86, 33.17, 23.78, 41.64],
  ])(
    'AC-9: the table at a top margin of %s mm and an edge of %s mm: U %s, T %s, limits %s / %s / %s',
    (top, edge, u, t, bottom, topMax, center) => {
      near(roomU(top, edge), u);
      near(roomT(top), t);
      near(headerMax('bottom', top, edge), bottom);
      near(headerMax('top', top, edge), topMax);
      near(headerMax('center', top, edge), center);
    },
  );

  it.each([
    [14.74, 1.7],
    [19.53, 2.1],
    [23.56, 2.4],
    [24.66, 2.5],
    [23.78, 2.5],
    [41.64, 4.0],
    [34.58, 3.4],
    [28.03, 2.8],
    [50.14, 4.7],
    [33.17, 3.3],
  ])('AC-9: %s pt are %s lines, rounded down to 0.1', (pt, lines) => {
    expect(linesAt(pt, 9)).toBe(lines);
  });

  it('AC-9: the reading of the table: at 21 mm the default 2 lines fit under all three alignments, 3 lines print at 24.66 pt (`bottom`), 23.78 pt (`top`) and fit under `center`; at 16 mm 2 lines print at 1.7 lines under `bottom`', () => {
    for (const align of ['bottom', 'top', 'center'] as const)
      expect(headerDrawn(2, align, 21, 3)).toBeCloseTo(heightAt(2, 9), 2);
    near(headerDrawn(3, 'bottom', 21, 3), 24.66);
    near(headerDrawn(3, 'top', 21, 3), 23.78);
    expect(headerDrawn(3, 'center', 21, 3)).toBeCloseTo(heightAt(3, 9), 2);
    expect(headerDrawn(2, 'top', 16, 3)).toBeCloseTo(heightAt(2, 9), 2);
    expect(headerDrawn(2, 'center', 16, 3)).toBeCloseTo(heightAt(2, 9), 2);
    near(headerDrawn(2, 'bottom', 16, 3), 14.74);
  });

  it('AC-9: the default 2 lines under `bottom` shrink below a Typst top margin of 17.5 mm with 3 mm bleed (0.7 × margin − 17.01 pt) and 13.2 mm without bleed', () => {
    const shrinks = (top: number, edge: number): boolean =>
      roomU(top, edge) < heightAt(2, 9);
    expect(shrinks(17.4, 3)).toBe(true);
    expect(shrinks(17.6, 3)).toBe(false);
    expect(shrinks(13.1, 0)).toBe(true);
    expect(shrinks(13.3, 0)).toBe(false);
  });

  it('AC-9: which side runs out: `bottom` the trim, `top` the text; `center` the smaller limit', () => {
    expect(headerSide('bottom', 21, 3)).toBe('trim');
    expect(headerSide('top', 21, 3)).toBe('text');
    // At 16 mm 2U − cap (23.56) is under 2T + cap (33.12): the trim side.
    expect(headerSide('center', 16, 3)).toBe('trim');
    // At 21 mm 2T + cap (41.64) is under 2U − cap (43.40): the text side.
    expect(headerSide('center', 21, 3)).toBe('text');
  });

  it('AC-9: where a picture stands against the baseline under each alignment', () => {
    expect(reachAt('bottom', 17.69)).toEqual({above: 17.69, below: 0});
    const top = reachAt('top', 17.69);
    near(top.above, 5.92);
    near(top.below, 11.77);
    const centre = reachAt('center', 17.69);
    near(centre.above, 11.81);
    near(centre.below, 5.89);
  });

  it('AC-6: the example: sides 122.59 pt, centre 198.51 pt, and the 200.24 pt title is 1.73 pt too wide for that centre', () => {
    expect(sideRoomWithCentre(WIDTH_9.harbourWatch)).toBeCloseTo(122.59, 1);
    // The left slot 51.90 pt wide, the right one (the picture) 26.54 pt.
    expect(centreRoom(WIDTH_9.lanternCoast, 26.54)).toBeCloseTo(198.51, 1);
    expect(WIDTH_9.longTitle - centreRoom(51.9, 26.54)).toBeCloseTo(1.73, 1);
    expect(sideRoomAlone(0)).toBe(320.31);
    near(sideRoomAlone(100), 320.31 - 100 - 9);
  });

  it('AC-13: the fixed order has the eleven parts once, and the model decides the examples of the story', () => {
    expect([...PART_ORDER].sort()).toEqual([...PARTS].sort());
    // A glossary's opening page: glossary and chapterOpening → chapterOpening.
    expect(
      deciding(['glossary', 'chapterOpening'], ['glossary', 'chapterOpening']),
    ).toBe('chapterOpening');
    // The next entry page of an entries chapter: entriesChapter.
    expect(
      deciding(['entriesChapter'], ['chapterOpening', 'entriesChapter']),
    ).toBe('entriesChapter');
    // A full-image page inside an entries chapter: fullImagePage.
    expect(
      deciding(
        ['fullImagePage', 'entriesChapter'],
        ['fullImagePage', 'entriesChapter'],
      ),
    ).toBe('fullImagePage');
    // An added blank inside an entries chapter: addedBlank.
    expect(
      deciding(
        ['addedBlank', 'entriesChapter'],
        ['addedBlank', 'entriesChapter'],
      ),
    ).toBe('addedBlank');
    // Padding after the back notes: padding; with only a backNotes override it is the global slots.
    expect(deciding(['padding', 'backNotes'], ['padding', 'backNotes'])).toBe(
      'padding',
    );
    expect(deciding(['padding'], ['backNotes'])).toBeNull();
    // A part with no override for the half is skipped: the page falls through.
    expect(
      deciding(['chapterOpening', 'entriesChapter'], ['entriesChapter']),
    ).toBe('entriesChapter');
    expect(deciding(['chapterOpening'], [])).toBeNull();
  });
});

describe(
  'US-023 the widths and the header baseline measured by Typst at G2 (SCAR-024, SCAR-028)',
  HEAVY,
  () => {
    it.each([
      ['Lantern Coast', WIDTH_9.lanternCoast],
      ['Harbour Watch', WIDTH_9.harbourWatch],
      ['12', WIDTH_9.twelve],
      [LONG_TITLE, WIDTH_9.longTitle],
    ])(
      'control: "%s" is %s pt wide at 9 pt (G1), and the helper reads it',
      async (text, want) => {
        expect(await textWidth(text, 9)).toBeCloseTo(want, 1);
      },
    );

    it('control: widths grow with the size (8 pt and 12 pt, measured here for the tests that use them)', async () => {
      const at9 = await textWidth('Lantern Coast', 9);
      expect(await textWidth('Lantern Coast', 8)).toBeCloseTo((at9 * 8) / 9, 1);
      expect(await textWidth('Lantern Coast', 12)).toBeCloseTo(
        (at9 * 12) / 9,
        1,
      );
    });

    it.each(
      Object.entries(GEOS).map(([name, geo]) => [name, geo] as [string, Geo]),
    )(
      'control: the built-in header baseline at geometry "%s" is 0.7 × the Typst top margin, whatever the size, the font and the bleed (measured at G2)',
      async (_, geo) => {
        for (const facing of [true, false]) {
          const {pages} = await compileBook(chapterBook(null, 3), {
            ...geoOptions(geo, facing),
            extra: PAGE_BREAKS,
          });
          const run = pages[1]!.headerRuns[0]!;
          expect(run.text).toBe('Sec2');
          expect(run.top, `${facing ? 'facing' : 'single'}`).toBeCloseTo(
            headerBaseline(geo.top),
            1,
          );
          expect(run.size).toBeCloseTo(0.9 * geo.body, 3);
        }
      },
    );

    it.each([8, 10, 12, 16, 20])(
      'control: the built-in footer baseline at body %s pt follows pageH − 0.7 m + cap (G2, Libertinus Serif)',
      async (body) => {
        const geo = {...A5, body};
        const {pages} = await compileBook(chapterBook(null, 2), {
          ...geoOptions(geo, false),
          extra: PAGE_BREAKS,
        });
        const folio = pages[0]!.footerRuns[0]!;
        expect(folio.size).toBeCloseTo(0.9 * body, 3);
        expect(folio.top).toBeCloseTo(
          footerBaseline(pageSize(geo).h, geo.bottom, 0.9 * body),
          1,
        );
      },
    );

    it('control: a title wider than the text width wraps and its last line stays on the header baseline, 11.77 pt below the line above (G1)', async () => {
      const {pages} = await compileBook(
        `# Harbour\n\nBodyHarbour.\n\n## ${LONG_TITLE} and the Lantern Coast Guild of Keepers\n\nText.`,
        {extra: PAGE_BREAKS},
      );
      const page = pages.find((p) => p.headerRuns.length === 2)!;
      expect(page, 'a page with a two-line header').toBeDefined();
      const [first, second] = page.headerRuns
        .map((r) => r.top)
        .sort((a, b) => a - b);
      expect(second).toBeCloseTo(41.67, 1);
      expect(second! - first!).toBeCloseTo(11.77, 1);
    });
  },
);

describe(
  'US-023 the golden file and the role table that AC-3’s controls stand on',
  HEAVY,
  () => {
    it('control: the golden file is the output of b758d8d and holds every scenario, each with its pages', () => {
      const golden = readGolden();
      expect(golden.commit).toBe(GOLDEN_COMMIT);
      expect(Object.keys(golden.scenarios).sort()).toEqual(
        SCENARIOS.map((s) => s.id).sort(),
      );
      for (const [id, pages] of Object.entries(golden.scenarios))
        expect(pages.length, id).toBeGreaterThan(1);
    });

    it('control: the golden pages carry what the controls compare: running headers, folios, marginalia runs and pictures (SCAR-015)', () => {
      const roles =
        readGolden().scenarios[
          'roles facing roman=true fullImageHeader=false'
        ]!;
      expect(roles.some((p) => p.header === 'Tides' && p.hr.length === 1)).toBe(
        true,
      );
      expect(roles.some((p) => p.header === 'Fen Hare (continued)')).toBe(true);
      expect(roles.some((p) => p.fr.length === 2 && p.fi.length === 1)).toBe(
        true,
      );
      expect(roles.filter((p) => p.footer === '').length).toBeGreaterThan(2);
    });

    it.each(['facing', 'single'] as const)(
      'control: the role book (%s) has each role of AC-3 on the page of the table, told by its text',
      async (side) => {
        const run = await compileRoles({facing: side === 'facing'});
        const pages = snapshot(run.pages);
        expect(pages).toHaveLength(24);
        const table = ROLES[side];
        for (const [role, sentinel] of Object.entries(SENTINEL)) {
          const at = table[role as keyof typeof table] as number;
          expect(pages[at]!.body, `${side}: ${role}`).toContain(sentinel);
        }
        // Pages the table says are blank have no text; the cover has a picture.
        for (const at of [
          table.coverBlank,
          table.blankBeforeHarbour,
          table.blankBeforeGlossary,
          table.placed,
          table.blankInEntries,
          table.tail,
          ...table.padding,
        ])
          if (at !== null)
            expect(pages[at]!.body, `${side}: page ${at + 1}`).toBe('');
        expect(run.pages[table.cover]!.images).toHaveLength(1);
        expect(run.pages[table.placed]!.images).toHaveLength(1);
        expect(run.pages[table.fullImage]!.images).toHaveLength(1);
      },
    );

    it('control: a book of 20 paragraphs is long enough for the fixtures to span pages', () => {
      expect(filler(20).length).toBeGreaterThan(2000);
      expect(A5.top).toBe(21);
    });
  },
);
