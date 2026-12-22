// RPG Publisher US-021 (#49, #106) AC-11 — the two limits of a picture that
// stands against the row's text and what is said when it does not fit:
// upper = the text area's foot (D of AC-10), lower = 3 mm inside the trim edge
// (E = the Typst bottom margin − D − bleed and slug − 3 mm). A picture is at
// most D high under `bottom`, E + cap under `top`, and the smaller of 2D − cap
// and 2E + cap under `center`; a taller one is drawn at that height and
// `MARGINALIA_PICTURE_SHRUNK` names the side (once per declaration, the fewest
// lines, rounded down); under 1 pt of room no picture is drawn and the rest of
// the row is. Read through Book's export (the report and the PDF of one run)
// at AC-11's three geometries (A5 print 25 mm with bleed, 16 mm with bleed,
// 25 mm without bleed), body 10 and 12 pt, the edges of a limit, `center` where
// the lower and where the upper side is the tighter, a row too wide for its
// room, and the controls: D and E measured in the PDF against the formulas of
// the story (SCAR-024, SCAR-028). Red until #106 is implemented (G2,
// 2026-12-21); the controls (named so) pass today. Invented text only
// (SCAR-035); explicit time limits (SCAR-030); every export has its own
// sources (SCAR-047).
//
// Measured at G2 (Typst CLI 0.14.2, scratch issue-106/g2/nb.txt, b12.txt): the
// room E below the baseline to the line 3 mm inside the trim edge is 26.68 pt
// (25 mm with 3 mm bleed), 8.82 pt (16 mm), 35.18 pt (25 mm, no bleed: AC-11's
// computed row, confirmed), 25.49 pt (25 mm, 12 pt); with the shrink rule
// switched off, a 4-line picture under `top` ends 8.64 pt past the line 3 mm
// inside the trim edge at 25 mm with bleed (0.14 pt past the trim edge itself)
// and 3 lines end 3.13 pt before it; without bleed 4 lines end 0.14 pt past
// the line (G0, G2).
// Pages of one book share their geometry, so "the page with the fewest lines"
// of AC-11 cannot be told apart from the one limit in a book of this kind: no
// test of it (a question for the owner in the G2 report).
import {afterAll, describe, expect, it} from 'vitest';
import {
  BOOK_IMAGES,
  compileBook,
  disposeBookCompiler,
  type BookOptions,
} from '../support/book';
import {DEFAULT_FONTS} from '../../src/core/fonts';
import {png} from '../support/images';
import {exportBook} from '../support/rpgp-us-018';
import {
  against,
  BLEED_MM,
  capHeight,
  drawn,
  expectReach,
  fitLines,
  folioOf,
  footerSize,
  furniture,
  geometry,
  geometryEdge,
  geometryNoBleed,
  HEAVY,
  lowerNoRoomPattern,
  lowerShrunkPattern,
  mark,
  marginFor,
  maxHeight,
  measuredD,
  measuredE,
  noRoomPattern,
  pictureHeight,
  reach,
  reportRows,
  roomD,
  roomE,
  shrunkPattern,
  SIDES,
  tighterSide,
  writtenMm,
  type RowAlign,
} from '../support/rpgp-issue-106';

afterAll(disposeBookCompiler);

const IMAGES = {
  'Sample/assets/banner.png': png(800, 20),
};
const onePage = (row: string): string => `# Harbour\n\n${mark(row)}\n\nText.`;
const shrunk = (report: string) =>
  reportRows(report, 'MARGINALIA_PICTURE_SHRUNK');
/** An export with the vault pictures of this file beside the book's. */
const exported = (source: string, options: BookOptions = {}) =>
  exportBook(
    source,
    {...options, images: {...IMAGES, ...options.images}},
    {
      readAsset: async (from: string) =>
        IMAGES[from as keyof typeof IMAGES] ?? BOOK_IMAGES[from],
    },
  );

/**
 * AC-11's three geometries and three more (F1 of G3): the Typst bottom margin,
 * the trim distance `bleed` (bleed + slug, what the limit subtracts) and, where
 * the page is built from them, the bleed and the slug as the page setup has them.
 */
interface Geometry {
  name: string;
  mm: number;
  bleed: number;
  edge?: {bleed?: number; slug?: number};
}
const A5: Geometry = {
  name: 'A5 print, 25 mm with bleed',
  mm: 25,
  bleed: BLEED_MM,
};
const MM16: Geometry = {name: '16 mm with bleed', mm: 16, bleed: BLEED_MM};
const NO_BLEED: Geometry = {name: '25 mm without bleed', mm: 25, bleed: 0};
const BLEED5: Geometry = {
  name: '25 mm with 5 mm bleed',
  mm: 25,
  bleed: 5,
  edge: {bleed: 5},
};
const SLUG4: Geometry = {
  name: '25 mm with a 4 mm slug and no bleed',
  mm: 25,
  bleed: 4,
  edge: {slug: 4},
};
const BLEED5_SLUG4: Geometry = {
  name: '25 mm with 5 mm bleed and 4 mm slug',
  mm: 25,
  bleed: 9,
  edge: {bleed: 5, slug: 4},
};
const geometryOf = (g: Geometry, body = 10): BookOptions =>
  g.edge !== undefined
    ? geometryEdge(g.mm, g.edge, body)
    : g.bleed === 0
      ? geometryNoBleed(g.mm, body)
      : geometry(g.mm, body);

describe(
  'RPG Publisher US-021 AC-11 controls: D and E measured in the PDF (SCAR-024, SCAR-028)',
  HEAVY,
  () => {
    it.each([
      // case name, body, D, E, geometry (measured at G2)
      ['A5 print, 25 mm with bleed', 10, 27.18, 26.68, A5],
      ['16 mm with bleed', 10, 19.53, 8.82, MM16],
      ['25 mm without bleed', 10, 27.18, 35.18, NO_BLEED],
      ['A5 print, 25 mm with bleed', 12, 28.37, 25.49, A5],
      // F1 (G3 follow-up, measured 2026-12-22): E = margin − D − (bleed + slug) − 3 mm
      ['25 mm with 5 mm bleed', 10, 27.18, 21.01, BLEED5],
      ['25 mm with a 4 mm slug and no bleed', 10, 27.18, 23.84, SLUG4],
      ['25 mm with 5 mm bleed and 4 mm slug', 10, 27.18, 9.67, BLEED5_SLUG4],
    ] as const)(
      'AC-11 control: %s at body %s pt: D = %s pt up to the text area’s foot and E = %s pt down to the line 3 mm inside the trim edge',
      async (_name, body, d, e, g) => {
        const {pages} = await compileBook(onePage('![[map.png]]'), {
          ...geometryOf(g, body),
          furniture: furniture(1),
        });
        const page = pages[0]!;
        expect(measuredD(page, 0, g.mm), 'D in the PDF').toBeCloseTo(d, 1);
        expect(measuredE(page, 0, g.bleed), 'E in the PDF').toBeCloseTo(e, 1);
        // The formulas of the helpers say the same (the story’s table).
        expect(roomD(g.mm, body)).toBeCloseTo(d, 1);
        expect(roomE(g.mm, body, g.bleed)).toBeCloseTo(e, 1);
        expect(measuredE(page, 0, g.bleed)).toBeCloseTo(
          roomE(g.mm, body, g.bleed),
          2,
        );
      },
    );

    it('AC-11 control: with `bottom` the shrink rule is AC-10’s alone (3 lines at 16 mm are cut at D, the trim edge is not asked)', async () => {
      const out = await exported(onePage('![[map.png]]'), {
        ...geometry(16),
        furniture: furniture(3, 'bottom'),
      });
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.message).toMatch(shrunkPattern(3, 2.1));
      expect(rows[0]!.message).not.toContain('trim edge');
      expect(against(out.pages[0]!, 0).picture.height).toBeCloseTo(19.53, 1);
    });
  },
);

describe(
  'RPG Publisher US-021 AC-11 the limits of AC-11’s table (export report and PDF)',
  HEAVY,
  () => {
    it.each([
      // case name, geometry, lines, alignment, lines that fit (null: fits, no warning), the side that ran out
      [
        'A5 print, 25 mm with bleed, 3 lines under bottom: 2.8 lines fit (upper side)',
        A5,
        3,
        'bottom',
        2.8,
        'upper',
      ],
      [
        'A5 print, 25 mm with bleed, 3 lines under top: fits, no warning',
        A5,
        3,
        'top',
        null,
        null,
      ],
      [
        'A5 print, 25 mm with bleed, 3 lines under center: fits, no warning',
        A5,
        3,
        'center',
        null,
        null,
      ],
      [
        'A5 print, 25 mm with bleed, 4 lines under bottom: 2.8 lines fit (upper side)',
        A5,
        4,
        'bottom',
        2.8,
        'upper',
      ],
      [
        'A5 print, 25 mm with bleed, 4 lines under top: 3.2 lines fit (lower side)',
        A5,
        4,
        'top',
        3.2,
        'lower',
      ],
      [
        'A5 print, 25 mm with bleed, 4 lines under center: fits, no warning',
        A5,
        4,
        'center',
        null,
        null,
      ],
      [
        'A5 print, 25 mm with bleed, 5 lines under center: 4.6 lines fit (upper side)',
        A5,
        5,
        'center',
        4.6,
        'upper',
      ],
      [
        '16 mm with bleed, 2 lines under bottom: fits, no warning',
        MM16,
        2,
        'bottom',
        null,
        null,
      ],
      [
        '16 mm with bleed, 2 lines under top: 1.7 lines fit (lower side)',
        MM16,
        2,
        'top',
        1.7,
        'lower',
      ],
      [
        '16 mm with bleed, 2 lines under center: fits, no warning',
        MM16,
        2,
        'center',
        null,
        null,
      ],
      [
        '16 mm with bleed, 3 lines under bottom: 2.1 lines fit (upper side)',
        MM16,
        3,
        'bottom',
        2.1,
        'upper',
      ],
      [
        '16 mm with bleed, 3 lines under top: 1.7 lines fit (lower side)',
        MM16,
        3,
        'top',
        1.7,
        'lower',
      ],
      [
        '16 mm with bleed, 3 lines under center: 2.4 lines fit (lower side)',
        MM16,
        3,
        'center',
        2.4,
        'lower',
      ],
      [
        '16 mm with bleed, 4 lines under center: 2.4 lines fit (lower side)',
        MM16,
        4,
        'center',
        2.4,
        'lower',
      ],
      [
        '25 mm without bleed, 3 lines under top: fits, no warning',
        NO_BLEED,
        3,
        'top',
        null,
        null,
      ],
      [
        '25 mm without bleed, 4 lines under bottom: 2.8 lines fit (upper side)',
        NO_BLEED,
        4,
        'bottom',
        2.8,
        'upper',
      ],
      [
        '25 mm without bleed, 4 lines under top: 3.9 lines fit (lower side)',
        NO_BLEED,
        4,
        'top',
        3.9,
        'lower',
      ],
      [
        '25 mm without bleed, 4 lines under center: fits, no warning',
        NO_BLEED,
        4,
        'center',
        null,
        null,
      ],
      // F1: bleed and slug other than 0 and 3 mm (limits measured 2026-12-22: 26.93, 29.76, 15.59 pt under top)
      [
        '25 mm with 5 mm bleed, 4 lines under top: 2.7 lines fit (lower side)',
        BLEED5,
        4,
        'top',
        2.7,
        'lower',
      ],
      [
        '25 mm with 5 mm bleed, 4 lines under center: fits, no warning',
        BLEED5,
        4,
        'center',
        null,
        null,
      ],
      [
        '25 mm with a 4 mm slug and no bleed, 4 lines under top: 3.0 lines fit (lower side)',
        SLUG4,
        4,
        'top',
        3.0,
        'lower',
      ],
      [
        '25 mm with 5 mm bleed and 4 mm slug, 4 lines under top: 1.8 lines fit (lower side)',
        BLEED5_SLUG4,
        4,
        'top',
        1.8,
        'lower',
      ],
      [
        '25 mm with 5 mm bleed and 4 mm slug, 4 lines under center: 2.6 lines fit (lower side)',
        BLEED5_SLUG4,
        4,
        'center',
        2.6,
        'lower',
      ],
      [
        '25 mm with 5 mm bleed and 4 mm slug, 2 lines under center: fits, no warning',
        BLEED5_SLUG4,
        2,
        'center',
        null,
        null,
      ],
      [
        '25 mm with 5 mm bleed and 4 mm slug, 4 lines under bottom: 2.8 lines fit (upper side; the trim edge is not asked)',
        BLEED5_SLUG4,
        4,
        'bottom',
        2.8,
        'upper',
      ],
    ] as const)('AC-11: %s', async (_name, g, lines, align, fit, side) => {
      const out = await exported(onePage('Watch ![[map.png]]'), {
        ...geometryOf(g),
        furniture: furniture(lines, align),
      });
      const label = `${g.name}, ${lines} lines, ${align}`;
      const rows = shrunk(out.report);
      const picture = against(out.pages[0]!, 0, label);
      const height = drawn(lines, align, g.mm, 10, g.bleed);
      // The story's table and the helpers agree (the table is the oracle).
      expect(
        fit === null ? null : fitLines(align, g.mm, 10, g.bleed),
        label,
      ).toBe(fit);
      expect(picture.picture.height, label).toBeCloseTo(height, 1);
      expectReach(picture, reach(align, height), label);
      if (fit === null) {
        expect(rows, `${label}: no warning where it fits`).toHaveLength(0);
        expect(picture.picture.height, label).toBeCloseTo(
          pictureHeight(lines),
          1,
        );
        return;
      }
      expect(rows, label).toHaveLength(1);
      expect(rows[0]!.line, label).toBe(3);
      expect(rows[0]!.message, label).toMatch(
        side === 'upper'
          ? shrunkPattern(lines, fit)
          : lowerShrunkPattern(lines, fit, align),
      );
      // Aspect kept: a shrunk picture is narrower.
      expect(picture.picture.width / picture.picture.height, label).toBeCloseTo(
        3 / 2,
        2,
      );
      if (side === 'lower') {
        // The foot stays 3 mm inside the trim edge (at most, to 0.05 pt).
        expect(
          measuredE(out.pages[0]!, 0, g.bleed) - picture.below,
          label,
        ).toBeGreaterThan(-0.05);
      } else {
        expect(picture.picture.top, label).toBeGreaterThan(
          out.pages[0]!.height - (g.mm * 72) / 25.4 - 0.05,
        );
      }
    });

    it('AC-11 control (the helpers only; the messages are in the table above): the tighter side of `center` is the lower one at 16 mm and the upper one at 25 mm, with the maxima of the story', () => {
      expect(tighterSide('center', 16)).toBe('lower');
      expect(tighterSide('center', 25)).toBe('upper');
      expect(tighterSide('top', 25)).toBe('lower');
      expect(tighterSide('bottom', 16)).toBe('upper');
      expect(maxHeight('center', 16)).toBeCloseTo(23.56, 1);
      expect(maxHeight('center', 25)).toBeCloseTo(48.44, 1);
    });

    it('AC-11: several pages of one chapter: one warning at the declaration’s line, the picture at the limit on every page, the same place', async () => {
      const filler = Array.from(
        {length: 45},
        (_, i) =>
          `Filler ${i} lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.`,
      ).join('\n\n');
      const out = await exported(
        `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\n${filler}`,
        {furniture: furniture(4, 'top')},
      );
      expect(out.pages.length).toBeGreaterThan(2);
      const rows = shrunk(out.report);
      expect(rows).toHaveLength(1);
      expect(rows[0]!.line).toBe(3);
      expect(rows[0]!.message).toMatch(lowerShrunkPattern(4, 3.2, 'top'));
      for (const [i, page] of out.pages.entries()) {
        const seen = against(page, i);
        expect(seen.picture.height).toBeCloseTo(maxHeight('top', 25), 1);
        expectReach(seen, reach('top', maxHeight('top', 25)), `page ${i + 1}`);
      }
    });

    it('AC-11: one warning per declaration that was shrunk, none for a declaration that fits or for text', async () => {
      const out = await exported(
        [
          `# Harbour\n\n${mark('Watch ![[map.png]]')}\n\nText.`,
          `# Pier\n\n${mark('Pier only')}\n\nText.`,
          `# Quay\n\n${mark('![[tall.png]]')}\n\nText.`,
        ].join('\n\n'),
        {furniture: furniture(4, 'top'), extra: {breakBefore: {h1: 'page'}}},
      );
      expect(shrunk(out.report).map((r) => r.line)).toEqual([3, 15]);
    });

    it.each([
      // case name, body, lines, alignment, lines that fit, side (measured at G2, 12 pt)
      [
        'body 12 pt, 3 lines under top: 2.8 lines fit (lower side)',
        12,
        3,
        'top',
        2.8,
        'lower',
      ],
      [
        'body 12 pt, 4 lines under center: fits, no warning',
        12,
        4,
        'center',
        null,
        null,
      ],
      [
        'body 12 pt, 5 lines under center: 4.0 lines fit (upper side)',
        12,
        5,
        'center',
        4.0,
        'upper',
      ],
    ] as const)('AC-11: %s', async (_name, body, lines, align, fit, side) => {
      const out = await exported(onePage('![[map.png]]'), {
        ...geometry(25, body),
        furniture: furniture(lines, align),
      });
      const label = `${body} pt, ${lines} lines, ${align}`;
      const rows = shrunk(out.report);
      const seen = against(out.pages[0]!, 0, label);
      const height = drawn(lines, align, 25, body);
      expect(seen.picture.height, label).toBeCloseTo(height, 1);
      expectReach(seen, reach(align, height, body), label);
      if (fit === null) {
        expect(rows, label).toHaveLength(0);
        return;
      }
      expect(fitLines(align, 25, body), label).toBe(fit);
      expect(rows, label).toHaveLength(1);
      expect(rows[0]!.message, label).toMatch(
        side === 'upper'
          ? shrunkPattern(lines, fit)
          : lowerShrunkPattern(lines, fit, align),
      );
    });
  },
);

describe(
  'RPG Publisher US-021 AC-11 (F3) another body font, DejaVu Sans Mono at 8 pt',
  HEAVY,
  () => {
    // Cap height and the room D are font numbers. Measured 2026-12-22 (Typst
    // CLI 0.14.2, scratch issue-106/g3-followup, prototype of the rule with the
    // limits): footer 7.2 pt, cap 5.4703 pt (0.7598 em), leading 4.68 pt,
    // D 26.730 pt and E 27.128 pt at 25 mm with bleed, D 19.077 pt at 16 mm.
    const dejavu = (mm: number): BookOptions => {
      const fonts = structuredClone(DEFAULT_FONTS);
      fonts.body.family = 'DejaVu Sans Mono';
      fonts.body.size = 8;
      return {over: {...geometry(mm, 8).over, fonts}};
    };
    it.each([
      // case name, margin, lines, alignment, height, above the baseline, below it, lines that fit, side
      [
        '25 mm, 2 lines under top',
        25,
        2,
        'top',
        15.6206,
        5.4703,
        10.1503,
        null,
        null,
      ],
      [
        '2 lines under center',
        25,
        2,
        'center',
        15.6206,
        10.5455,
        5.0751,
        null,
        null,
      ],
      [
        '25 mm, 3 lines under top',
        25,
        3,
        'top',
        25.771,
        5.4703,
        20.3006,
        null,
        null,
      ],
      [
        '3 lines under center',
        25,
        3,
        'center',
        25.771,
        15.6206,
        10.1503,
        null,
        null,
      ],
      [
        '4 lines under top: 3.6 lines fit (lower side)',
        25,
        4,
        'top',
        32.5984,
        5.4703,
        27.1281,
        3.6,
        'lower',
      ],
      [
        '4 lines under center: fits',
        25,
        4,
        'center',
        35.9213,
        20.6958,
        15.2255,
        null,
        null,
      ],
      [
        '5 lines under center: fits',
        25,
        5,
        'center',
        46.0715,
        25.7709,
        20.3006,
        null,
        null,
      ],
      [
        '4 lines under bottom: 3.0 lines fit (upper side)',
        25,
        4,
        'bottom',
        26.7302,
        26.7302,
        0,
        3.0,
        'upper',
      ],
      [
        '16 mm, 3 lines under top: 1.9 lines fit (lower side)',
        16,
        3,
        'top',
        14.7401,
        5.4702,
        9.2699,
        1.9,
        'lower',
      ],
      [
        '16 mm, 3 lines under center: 2.8 lines fit (lower side)',
        16,
        3,
        'center',
        24.01,
        14.7401,
        9.2699,
        2.8,
        'lower',
      ],
      [
        '16 mm, 3 lines under bottom: 2.3 lines fit (upper side)',
        16,
        3,
        'bottom',
        19.0766,
        19.0766,
        0,
        2.3,
        'upper',
      ],
    ] as const)(
      'AC-11 (F3): DejaVu Sans Mono 8 pt, %s',
      async (_name, mm, lines, align, height, above, below, fit, side) => {
        const out = await exported(onePage('Watch ![[map.png]]'), {
          ...dejavu(mm),
          furniture: furniture(lines, align),
        });
        const label = `${mm} mm, ${lines} lines, ${align}`;
        const seen = against(out.pages[0]!, 0, label);
        expect(seen.picture.height, label).toBeCloseTo(height, 1);
        expectReach(seen, {above, below}, label);
        const rows = shrunk(out.report);
        if (fit === null) {
          expect(rows, label).toHaveLength(0);
          return;
        }
        expect(rows, label).toHaveLength(1);
        expect(rows[0]!.message, label).toMatch(
          side === 'upper'
            ? shrunkPattern(lines, fit)
            : lowerShrunkPattern(lines, fit, align),
        );
      },
    );
  },
);

describe(
  'RPG Publisher US-021 AC-11 (F5) `center`: which side is named near the tie (4 lines at a 20.2 mm bottom margin)',
  HEAVY,
  () => {
    // Measured 2026-12-22 (Typst CLI 0.14.2; D and E read from the PDF): the
    // upper limit 2D − cap and the lower limit 2E + cap are
    //   20.20 mm  40.278 / 40.226 (lower tighter by 0.052 pt)
    //   20.21 mm  40.295 / 40.266 (lower tighter by 0.029 pt)
    //   20.22 mm  40.312 / 40.305 (lower tighter by 0.007 pt: "the same
    //                              height", within 0.01 pt, so the upper side)
    // (the computed 40.2909 / 40.2697 and 40.3079 / 40.3094 of the G3 note
    // were 0.004 pt off: D is 0.3 × margin + 5.922 here, not + 5.92).
    it.each([
      [20.2, 'lower', 40.2261],
      [20.21, 'lower', 40.2657],
      [20.22, 'upper', 40.3054],
    ] as const)(
      'AC-11 (F5): `center` with a bottom margin of %s mm: the %s side is named, drawn at %s pt',
      async (mm, side, height) => {
        const out = await exported(onePage('![[map.png]]'), {
          ...geometry(mm),
          furniture: furniture(4, 'center'),
        });
        const label = `${mm} mm`;
        expect(
          against(out.pages[0]!, 0, label).picture.height,
          label,
        ).toBeCloseTo(height, 1);
        const rows = shrunk(out.report);
        expect(rows, label).toHaveLength(1);
        expect(rows[0]!.message, label).toMatch(
          side === 'upper'
            ? shrunkPattern(4, 3.9)
            : lowerShrunkPattern(4, 3.9, 'center'),
        );
      },
    );

    it('AC-11 control: the helpers read the same sides (tolerance 0.01 pt) away from the tie, and the margins are written as two decimals', () => {
      expect(tighterSide('center', 20.2)).toBe('lower');
      expect(tighterSide('center', 16)).toBe('lower');
      expect(tighterSide('center', 25)).toBe('upper');
      expect(maxHeight('center', 20.21)).toBeCloseTo(40.27, 1);
    });
  },
);

describe(
  'RPG Publisher US-021 AC-11 the edges of a limit (a height equal to it, 0.003 pt and 0.04 pt over)',
  HEAVY,
  () => {
    /**
     * The margin is written with two decimals of a mm (the page setup rounds),
     * so the picture’s height is chosen for it: a lines value whose height is
     * the limit plus `over` points.
     */
    const linesFor = (height: number): number =>
      Math.round(((height + 5.85) / (5.922 + 5.85)) * 10000) / 10000;

    it.each([
      // geometry text, alignment, side, margin near which the limit is 2 or 3 lines
      ['A5 print', 'top', 'lower', 17.69, BLEED_MM],
      ['A5 print', 'center', 'lower', 29.46, BLEED_MM],
      ['no bleed', 'center', 'upper', 29.46, 0],
    ] as const)(
      'AC-11: %s, %s (the %s side): equal fits, 0.003 pt over fits, 0.04 pt over warns',
      async (_, align: RowAlign, side, target, bleed) => {
        const mm = writtenMm(marginFor(align, target, side, 10, bleed));
        const limit = maxHeight(align, mm, 10, bleed);
        expect(tighterSide(align, mm, 10, bleed), 'the side under test').toBe(
          side,
        );
        const run = (over: number) => {
          const lines = linesFor(limit + over);
          return exported(onePage('![[map.png]]'), {
            ...(bleed === 0 ? geometryNoBleed(mm) : geometry(mm)),
            furniture: furniture(lines, align),
          }).then((out) => ({out, lines}));
        };
        for (const over of [0, 0.003]) {
          const {out, lines} = await run(over);
          const label = `${align} at ${mm} mm, ${over} pt over`;
          expect(shrunk(out.report), label).toHaveLength(0);
          const seen = against(out.pages[0]!, 0, label);
          expect(seen.picture.height, label).toBeCloseTo(limit + over, 1);
          expect(lines, label).toBeGreaterThan(1);
        }
        const {out, lines} = await run(0.04);
        const label = `${align} at ${mm} mm, 0.04 pt over`;
        const rows = shrunk(out.report);
        expect(rows, label).toHaveLength(1);
        const fit =
          Math.floor(((limit + 5.85) / (5.922 + 5.85)) * 10 + 1e-9) / 10;
        expect(rows[0]!.message, label).toMatch(
          side === 'upper'
            ? shrunkPattern(lines, fit)
            : lowerShrunkPattern(lines, fit, align),
        );
        expect(
          against(out.pages[0]!, 0, label).picture.height,
          label,
        ).toBeCloseTo(limit, 1);
      },
    );
  },
);

describe(
  'RPG Publisher US-021 AC-11 no room, and a row that is too wide',
  HEAVY,
  () => {
    it.each(['top', 'center'] as const)(
      'AC-11: %s with a 6 mm bottom margin (E + cap under 1 pt): no picture, the rest of the row is printed, one message of the lower side',
      async (align) => {
        const out = await exported(onePage('Watch ![[map.png]] pier'), {
          ...geometry(6),
          furniture: furniture(2, align),
        });
        expect(maxHeight(align, 6)).toBeLessThan(1);
        const page = out.pages[0]!;
        expect(page.footerImages).toEqual([]);
        expect(page.footerRuns.map((r) => r.text.trim())).toEqual(
          expect.arrayContaining(['Watch', 'pier', '1']),
        );
        const rows = shrunk(out.report);
        expect(rows).toHaveLength(1);
        expect(rows[0]!.line).toBe(3);
        expect(rows[0]!.message).toMatch(lowerNoRoomPattern(2, align));
      },
    );

    it('AC-11 control: `bottom` at the same 6 mm margin still draws its picture at D (the lower limit is not asked of it)', async () => {
      const out = await exported(onePage('Watch ![[map.png]] pier'), {
        ...geometry(6),
        furniture: furniture(2, 'bottom'),
      });
      expect(out.pages[0]!.footerImages).toHaveLength(1);
      expect(shrunk(out.report)[0]?.message).toMatch(shrunkPattern(2, 1.4));
      expect(shrunk(out.report)[0]?.message).not.toContain('trim edge');
      expect(noRoomPattern(2).test('x')).toBe(false);
    });

    it.each([
      // margin in mm, alignment, the limit in pt (measured 2026-12-22), the height drawn (null: none)
      [9.06, 'top', 0.97, null],
      [9.07, 'top', 0.99, null],
      [9.08, 'top', 1.01, 1.0091],
      [9.08, 'center', -3.9, null],
    ] as const)(
      'AC-11 (F4): the edge of 1 pt: %s mm under %s (limit %s pt): drawn height %s',
      async (mm, align, limit, height) => {
        const out = await exported(onePage('Watch ![[map.png]] pier'), {
          ...geometry(mm),
          furniture: furniture(2, align),
        });
        const label = `${mm} mm, ${align}`;
        expect(maxHeight(align, mm), `${label}: the limit`).toBeCloseTo(
          limit,
          1,
        );
        const page = out.pages[0]!;
        expect(
          page.footerRuns.map((r) => r.text.trim()),
          label,
        ).toEqual(expect.arrayContaining(['Watch', 'pier', '1']));
        const rows = shrunk(out.report);
        expect(rows, label).toHaveLength(1);
        if (height === null) {
          expect(page.footerImages, label).toEqual([]);
          expect(rows[0]!.message, label).toMatch(lowerNoRoomPattern(2, align));
          return;
        }
        const seen = against(page, 0, label);
        expect(seen.picture.height, label).toBeCloseTo(height, 2);
        expectReach(seen, reach(align, height), label);
        expect(rows[0]!.message, label).toMatch(
          lowerShrunkPattern(2, fitLines(align, mm), align),
        );
        expect(fitLines(align, mm), label).toBe(0.5);
      },
    );

    it.each(['top', 'center'] as const)(
      'AC-11 (F4): a 1-line picture at a 6 mm margin (E below zero) is not printed under %s, where `bottom` prints it on the baseline: the lower side names it',
      async (align) => {
        const out = await exported(onePage('Watch ![[map.png]] pier'), {
          ...geometry(6),
          furniture: furniture(1, align),
        });
        expect(out.pages[0]!.footerImages).toEqual([]);
        expect(out.pages[0]!.footerRuns.map((r) => r.text.trim())).toEqual(
          expect.arrayContaining(['Watch', 'pier', '1']),
        );
        const rows = shrunk(out.report);
        expect(rows).toHaveLength(1);
        expect(rows[0]!.message).toMatch(lowerNoRoomPattern(1, align));
        // The same book under `bottom`: the picture, on the baseline, no warning.
        const base = await exported(onePage('Watch ![[map.png]] pier'), {
          ...geometry(6),
          furniture: furniture(1, 'bottom'),
        });
        const seen = against(base.pages[0]!, 0);
        expect(seen.picture.height).toBeCloseTo(capHeight(), 2);
        expectReach(seen, {above: capHeight(), below: 0}, 'bottom');
        expect(shrunk(base.report)).toEqual([]);
        expect(maxHeight(align, 6)).toBeLessThan(capHeight());
      },
    );

    /** The two alignments on facing and on single pages (F6: fit 0.42 and 0.20). */
    const BANNER_CASES = SIDES.flatMap(([name, side]) =>
      (['top', 'center'] as const).map((align) => [name, align, side] as const),
    );

    it.each(BANNER_CASES)(
      'AC-11: a 40 : 1 banner too wide for its room on %s pages under %s is scaled with the text, standing at the scaled distances',
      async (_name, align, side) => {
        const out = await exported(onePage('Watch ![[banner.png]]'), {
          ...side,
          furniture: furniture(2, align),
        });
        const page = out.pages[0]!;
        const seen = against(page, 0);
        const natural = pictureHeight(2);
        const run = page.footerRuns.find((r) => r.text.includes('Watch'))!;
        const fit = run.size / footerSize();
        expect(fit, 'the row was scaled').toBeLessThan(0.6);
        expect(seen.picture.height / natural).toBeCloseTo(fit, 2);
        // The picture keeps its place against the scaled text, around the baseline.
        const was = reach(align, natural);
        expect(seen.above).toBeCloseTo(
          align === 'top' ? capHeight() * fit : was.above * fit,
          1,
        );
        expect(seen.below).toBeCloseTo(was.below * fit, 1);
        expect(run.top).toBeCloseTo(folioOf(page, 0).top, 1);
      },
    );

    it.each(BANNER_CASES)(
      'AC-11 control (F6): the scaled banner on %s pages under %s raises MARGINALIA_SMALL exactly as under `bottom` (the key does not change that warning)',
      async (_name, align, side) => {
        const row = onePage('Watch ![[banner.png]]');
        const small = (report: string) =>
          reportRows(report, 'MARGINALIA_SMALL');
        const base = await exported(row, {
          ...side,
          furniture: furniture(2, 'bottom'),
        });
        const out = await exported(row, {
          ...side,
          furniture: furniture(2, align),
        });
        expect(small(base.report)).toHaveLength(1);
        expect(small(out.report)).toEqual(small(base.report));
        expect(shrunk(out.report)).toEqual([]);
      },
    );

    it.each(BANNER_CASES)(
      'AC-11 (F6): a 4-line banner on %s pages under %s: the limit and the message describe the unscaled picture, the row is scaled afterwards and gives MARGINALIA_SMALL as well',
      async (_name, align, side) => {
        const out = await exported(onePage('Watch ![[banner.png]]'), {
          ...side,
          furniture: furniture(4, align),
        });
        const page = out.pages[0]!;
        const seen = against(page, 0);
        const run = page.footerRuns.find((r) => r.text.includes('Watch'))!;
        const fit = run.size / footerSize();
        expect(fit, 'the row was scaled').toBeLessThan(0.6);
        // Unscaled: 32.60 pt under top (3.2 lines), 41.24 pt under center (fits).
        const unscaled = drawn(4, align);
        expect(seen.picture.height / unscaled).toBeCloseTo(fit, 2);
        expectReach(
          seen,
          {
            above: reach(align, unscaled).above * fit,
            below: reach(align, unscaled).below * fit,
          },
          `${align}, scaled by ${fit.toFixed(3)}`,
        );
        const rows = shrunk(out.report);
        if (align === 'top') {
          expect(rows).toHaveLength(1);
          expect(rows[0]!.message).toMatch(lowerShrunkPattern(4, 3.2, 'top'));
        } else {
          expect(rows).toEqual([]);
        }
        expect(reportRows(out.report, 'MARGINALIA_SMALL')).toHaveLength(1);
      },
    );
  },
);
