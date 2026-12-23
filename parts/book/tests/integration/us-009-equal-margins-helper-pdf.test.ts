// US-009 AC-15 (RPG Publisher #118, G4, SCAR-024): the shared margin helper
// `o2t-margin(side)` by its contract (`core/emit/margin.ts`), compiled with the
// real Typst and read from the PDF. One case per branch of its four
// transforms: the shapes Typst gives back (one length from four equal sides, a
// dictionary of named sides, facing sides, a ratio, a relative length, `auto`,
// an `em`), and, for the keys Typst 0.14.2 expands itself in context (`x`,
// `y`, `rest`, measured 2026-12-23), the helper's own key search on a stand-in
// `page` (the helper text with `page` rebound in a code block). Where a page is
// real, the left margin is also compared with where Typst starts the text.
//
// Written with the helper (G4) and green with it; each branch is mutated in
// turn at G4 (SCAR-018) and every mutant fails here. Invented text only
// (SCAR-035); limits (SCAR-030); no files (SCAR-047).
// Source of truth: parts/book/docs/user-stories/US-009-page-setup.md AC-15.
import {afterAll, describe, expect, it} from 'vitest';
import {MARGIN_HELPER} from '../../src/core/emit/margin';
import {compileSource, disposeBookCompiler} from '../support/book';
import {PT_PER_MM} from '../support/equal-margins-facts';
import {readPdfPages} from '../support/pdf';

afterAll(() => disposeBookCompiler());

const SIDES = ['top', 'bottom', 'left', 'right', 'inside', 'outside'] as const;
type Side = (typeof SIDES)[number];
type Sides = Record<Side, number>;

/**
 * One line of text with every side in mm, to two decimals (`top=20.0 …`), and
 * the em part of every returned length (`em:top=0.0 …`): the helper's result
 * is an absolute length.
 */
const PRINT =
  '#for s in ("top", "bottom", "left", "right", "inside", "outside") [#s=#calc.round(o2t-margin(s) / 1mm, digits: 2) em:#s=#(o2t-margin(s).em) ]';

/** The sides the helper printed on the first page of `typ`; the PDF is the reader. */
async function sidesOf(typ: string): Promise<Sides> {
  const pages = readPdfPages(await compileSource(typ));
  const text = pages[0]?.text ?? '';
  const out: Partial<Sides> = {};
  for (const side of SIDES) {
    const hit = new RegExp(`${side}=(-?[0-9.]+)`).exec(text);
    if (hit === null) throw new Error(`no ${side} in "${text}"\n${typ}`);
    out[side] = Number(hit[1]);
  }
  const ems = [...text.matchAll(/em:\w+=(-?[0-9.]+)/g)].map((hit) => hit[1]);
  if (ems.length !== SIDES.length || ems.some((em) => Number(em) !== 0)) {
    throw new Error(
      `a side is not an absolute length: ${ems.join()} in "${text}"`,
    );
  }
  return out as Sides;
}

/** A document on A4 with the page rule `margin` and the helper. */
const onPage = (margin: string, extra = ''): string =>
  `#set page(width: 210mm, height: 297mm, margin: ${margin})\n${extra}${MARGIN_HELPER}\n#context [${PRINT}]\n`;

/** The helper text as code inside a block, with `page` rebound to a stand-in. */
const standIn = (margin: string): string =>
  `#context {\n  let page = (width: 210mm, height: 297mm, margin: ${margin})\n  ${MARGIN_HELPER.replace(/^#/, '')}\n  ${PRINT.slice(1)}\n}\n`;

const all = (v: number): Sides => ({
  top: v,
  bottom: v,
  left: v,
  right: v,
  inside: v,
  outside: v,
});

/** Typst's default for `auto` on A4: 2.5 / 21 of 210 mm. */
const AUTO_MM = 25;

describe('US-009 AC-15 helper contract: the shapes Typst gives back', () => {
  const cases: [string, string, Sides][] = [
    [
      'four named sides (single pages, unequal): each side its own value; inside and outside are left and right',
      '(top: 10mm, bottom: 12mm, left: 14mm, right: 16mm)',
      {top: 10, bottom: 12, left: 14, right: 16, inside: 14, outside: 16},
    ],
    [
      'four equal sides (Typst folds them to one length): every side 20 mm',
      '(top: 20mm, bottom: 20mm, left: 20mm, right: 20mm)',
      all(20),
    ],
    [
      'one margin for the page (`margin: 20mm`): every side 20 mm',
      '20mm',
      all(20),
    ],
    [
      'facing sides (inside, outside): left is inside and right is outside',
      '(top: 10mm, bottom: 12mm, inside: 14mm, outside: 16mm)',
      {top: 10, bottom: 12, left: 14, right: 16, inside: 14, outside: 16},
    ],
    [
      'facing sides, all equal (a dictionary Typst does not fold): every side 20 mm',
      '(top: 20mm, bottom: 20mm, inside: 20mm, outside: 20mm)',
      all(20),
    ],
    [
      'a ratio (`10%`): of the page width on the horizontal sides (21 mm), of its height on the vertical ones (29.7 mm)',
      '10%',
      {top: 29.7, bottom: 29.7, left: 21, right: 21, inside: 21, outside: 21},
    ],
    [
      'a relative length (`10% + 5mm`): its length plus the ratio of the page span (26 mm across, 34.7 mm down)',
      '10% + 5mm',
      {top: 34.7, bottom: 34.7, left: 26, right: 26, inside: 26, outside: 26},
    ],
    [
      'a dictionary of relative lengths: each side takes the span of its own axis',
      '(top: 10% + 5mm, bottom: 5%, left: 10% + 5mm, right: 2mm)',
      {top: 34.7, bottom: 14.85, left: 26, right: 2, inside: 26, outside: 2},
    ],
    [
      'a relative length with an `em` part (`10% + 2em`): the em made absolute (7.76 mm) plus the ratio (28.76 mm across, 37.46 mm down)',
      '10% + 2em',
      {
        top: 37.46,
        bottom: 37.46,
        left: 28.76,
        right: 28.76,
        inside: 28.76,
        outside: 28.76,
      },
    ],
    [
      "`auto`: Typst's default, 2.5 / 21 of the shorter page side, 25 mm",
      'auto',
      all(AUTO_MM),
    ],
    [
      'a dictionary with one side set: the sides not set are `auto` (25 mm)',
      '(top: 5mm)',
      {
        top: 5,
        bottom: AUTO_MM,
        left: AUTO_MM,
        right: AUTO_MM,
        inside: AUTO_MM,
        outside: AUTO_MM,
      },
    ],
  ];
  for (const [name, margin, want] of cases) {
    it(`AC-15 (helper): ${name}`, async () => {
      expect(await sidesOf(onPage(margin))).toEqual(want);
    }, 30_000);
  }

  it('AC-15 (helper): a margin in `em` comes back absolute (22 pt = 7.76 mm at the default text size), not as an em length', async () => {
    expect(await sidesOf(onPage('2em'))).toEqual(all(7.76));
  }, 30_000);
});

describe('US-009 AC-15 helper contract: the keys of a dictionary (stand-in `page`)', () => {
  const cases: [string, string, Sides][] = [
    [
      'axis keys `x` and `y`: x for left, right, inside and outside; y for top and bottom',
      '(x: 10mm, y: 15mm)',
      {top: 15, bottom: 15, left: 10, right: 10, inside: 10, outside: 10},
    ],
    [
      '`rest` for the sides not named, the named side first',
      '(rest: 12mm, top: 5mm)',
      {top: 5, bottom: 12, left: 12, right: 12, inside: 12, outside: 12},
    ],
    [
      'the twin: `inside` answers for `left`, `outside` for `right`; `y` for the vertical sides',
      '(inside: 10mm, outside: 20mm, y: 15mm)',
      {top: 15, bottom: 15, left: 10, right: 20, inside: 10, outside: 20},
    ],
    [
      'the other twin: `left` answers for `inside`, `right` for `outside`',
      '(left: 10mm, right: 20mm, top: 5mm, bottom: 6mm)',
      {top: 5, bottom: 6, left: 10, right: 20, inside: 10, outside: 20},
    ],
    [
      'the side itself before its twin, the twin before the axis: left 10, inside 14, x 30',
      '(left: 10mm, inside: 14mm, x: 30mm, y: 7mm)',
      {top: 7, bottom: 7, left: 10, right: 30, inside: 14, outside: 30},
    ],
    [
      'the axis before `rest`: x 30, rest 12',
      '(x: 30mm, rest: 12mm)',
      {top: 12, bottom: 12, left: 30, right: 30, inside: 30, outside: 30},
    ],
    [
      'a bare ratio as a key value (`x: 10%`, `y: 5%`): of the page width across (21 mm), of its height down (14.85 mm)',
      '(x: 10%, y: 5%)',
      {top: 14.85, bottom: 14.85, left: 21, right: 21, inside: 21, outside: 21},
    ],
    [
      'a length with an `em` part as a key value (`x: 2em`, `y: 1em`): absolute (7.76 mm across, 3.88 mm down)',
      '(x: 2em, y: 1em)',
      {
        top: 3.88,
        bottom: 3.88,
        left: 7.76,
        right: 7.76,
        inside: 7.76,
        outside: 7.76,
      },
    ],
    [
      'the twin before the axis: `inside` 10 answers for `left` although `x` is 30; `outside` and `right` take `x`; the vertical sides have no key (25 mm)',
      '(inside: 10mm, x: 30mm)',
      {
        top: AUTO_MM,
        bottom: AUTO_MM,
        left: 10,
        right: 30,
        inside: 10,
        outside: 30,
      },
    ],
    ["no key at all: `auto`, Typst's default (25 mm)", '(:)', all(AUTO_MM)],
    [
      'a named side that is `auto` is `auto`, not the next key (top auto, rest 12)',
      '(top: auto, rest: 12mm)',
      {
        top: AUTO_MM,
        bottom: 12,
        left: 12,
        right: 12,
        inside: 12,
        outside: 12,
      },
    ],
  ];
  for (const [name, margin, want] of cases) {
    it(`AC-15 (helper): ${name}`, async () => {
      expect(await sidesOf(standIn(margin))).toEqual(want);
    }, 30_000);
  }
});

describe('US-009 AC-15 helper contract: the value is where Typst puts the text', () => {
  /** The left edge in mm of the first text of page `n` of `typ`. */
  const startOf = async (typ: string, n: number): Promise<number> => {
    const page = readPdfPages(await compileSource(typ))[n - 1];
    return (page?.firstLineX ?? Number.NaN) / PT_PER_MM;
  };
  const twoPages = (margin: string): string =>
    `#set page(width: 210mm, height: 297mm, margin: ${margin})\n${MARGIN_HELPER}\nOne\n#pagebreak()\nTwo\n`;

  it("AC-15 (helper): four equal sides: the text starts at the helper's left margin (20 mm) on both pages", async () => {
    const typ = twoPages('(top: 20mm, bottom: 20mm, left: 20mm, right: 20mm)');
    expect(await startOf(typ, 1)).toBeCloseTo(20, 1);
    expect(await startOf(typ, 2)).toBeCloseTo(20, 1);
  }, 30_000);

  it("AC-15 (helper): facing sides: the odd page starts at inside (14 mm), the even page at outside (16 mm), as the helper's left and inside / outside", async () => {
    const typ = twoPages(
      '(top: 10mm, bottom: 12mm, inside: 14mm, outside: 16mm)',
    );
    expect(await startOf(typ, 1)).toBeCloseTo(14, 1);
    expect(await startOf(typ, 2)).toBeCloseTo(16, 1);
  }, 30_000);

  it('AC-15 (helper): a ratio margin: the text starts at 10 % of the page width (21 mm), the value the helper gives for left', async () => {
    const typ = twoPages('10%');
    expect(await startOf(typ, 1)).toBeCloseTo(21, 1);
  }, 30_000);

  it('AC-15 (helper): relative sides: the text starts at 10 % of the width plus 5 mm (26 mm)', async () => {
    const typ = twoPages(
      '(top: 10% + 5mm, bottom: 5%, left: 10% + 5mm, right: 2mm)',
    );
    expect(await startOf(typ, 1)).toBeCloseTo(26, 1);
  }, 30_000);
});
