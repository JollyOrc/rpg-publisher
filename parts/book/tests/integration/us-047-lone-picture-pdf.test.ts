// US-047 AC-5 to AC-7, AC-9 to AC-15 — an entry illustration that runs on
// to a page of its own grows to fill that page (largest fit in the text
// area, centred, capped by images.minDpi, never smaller than today); the
// report names it with the needed scale; nothing else in the layout moves.
// Read from the pages (drawn size and place of each image, the page text),
// the `<o2t-entry>` / `<o2t-entry-end>` facts and the converted Typst.
// "Today" is the same note compiled with `images.minDpi: 2400`: the cap is
// then under every picture's slot here, so no picture grows (AC-9's last
// row), which is today's drawing (SCAR-027: the baseline is the rule's own
// lower bound, checked below against the slot size of US-031 AC-7a).
// The run-on cases are found by a sweep of text lengths, as in
// tests/integration/us-031-grow-pdf.test.ts (SCAR-021), not by fixed counts.
// Source of truth: docs/user-stories/US-047-fit-feedback-and-lone-pictures.md.
// Red until US-047 is implemented (G2, 2026-12-03).
import {afterAll, describe, expect, it} from 'vitest';
import {entryLayoutWarnings} from '../../src/core/entries/report';
import {filler} from '../support/book';
import {A5_PRINT} from '../support/convert';
import {ENTRIES, entry} from '../support/entries';
import {
  compileEntries,
  disposeEntriesCompiler,
  type CompiledEntries,
  type EntryEnd,
  type EntryPlace,
} from '../support/entries-pdf';
import {png} from '../support/images';

afterAll(disposeEntriesCompiler);

// SCAR-030: large pictures (up to 1600 px) make each compile slower than in
// US-031's tests; limits to be confirmed under a full parallel run at G4.
const SLOW = 60_000;
const SWEEP = 600_000;

const pt = (mm: number): number => (mm * 72) / 25.4;
const mm = (points: number): number => (points * 25.4) / 72;
const TEXT_W =
  A5_PRINT.pageWidth - A5_PRINT.margins.inside - A5_PRINT.margins.outside;
const TEXT_H =
  A5_PRINT.pageHeight - A5_PRINT.margins.top - A5_PRINT.margins.bottom;
const BOTTOM = A5_PRINT.margins.bottom;

/** The pictures of AC-9's table and AC-11, in pixels. */
const PX = {
  'l-wide.png': [1600, 1200],
  'l-tall.png': [1200, 1600],
  'l-small.png': [800, 600],
  'l-square.png': [1200, 1200],
} as const;
type Pic = keyof typeof PX;
const IMAGES: Record<string, Uint8Array> = Object.fromEntries(
  Object.entries(PX).map(([name, [w, h]]) => [
    `Sample/assets/${name}`,
    png(w, h),
  ]),
);
// A small picture for AC-12's "today's growth keeps ignoring minDpi".
IMAGES['Sample/assets/l-tiny.png'] = png(200, 200);

const LEDE =
  'Glass mantises sit still for hours and strike faster than the eye.';

function e(
  name: string,
  layout: string,
  paragraphs: number,
  image: string,
  credit = '',
): string {
  const yaml = [
    'might: 4',
    `layout: ${layout}`,
    `illustration: "![${credit}](assets/${image})"`,
  ];
  return entry(`### ${name}`, yaml, [LEDE, '', filler(paragraphs, name)]);
}
const chapter = (...entries: string[]): string =>
  [
    '# Menagerie',
    '',
    '## Beasts',
    '',
    'Beasts intro.',
    '',
    ...entries.flatMap((x) => [x, '']),
  ].join('\n');

interface Run {
  c: CompiledEntries;
  minScale: number;
  minDpi: number;
}
const compile = async (
  source: string,
  {
    minScale = 70,
    minDpi = 300,
    facing = true,
  }: {minScale?: number; minDpi?: number; facing?: boolean} = {},
): Promise<Run> => ({
  c: await compileEntries(source, {
    over: {
      headingRules: {Menagerie: 'entries'},
      entries: {...ENTRIES, image: {minScale}},
      images: {minDpi},
    },
    images: IMAGES,
    book: {facingPages: facing},
  }),
  minScale,
  minDpi,
});

const placeOf = (c: CompiledEntries, heading: string): EntryPlace => {
  const p = c.places.find((x) => x.heading === heading);
  if (p === undefined) throw new Error(`no <o2t-entry> for ${heading}`);
  return p;
};
const endOf = (c: CompiledEntries, heading: string): EntryEnd => {
  const x = c.ends.find((y) => y.heading === heading);
  if (x === undefined) throw new Error(`no <o2t-entry-end> for ${heading}`);
  return x;
};
const centreX = (page: number): number => {
  const even = page % 2 === 0;
  const left = even ? A5_PRINT.margins.outside : A5_PRINT.margins.inside;
  return pt(left + TEXT_W / 2);
};

/**
 * US-031 AC-7a: the slot's height of a landscape layout (spread: half the
 * text height; page: 0.4 of it), as the entry helper sets it.
 */
const slotH = (layout: string): number =>
  layout === 'page-landscape' ? TEXT_H * 0.4 : TEXT_H / 2;

/**
 * US-047 AC-9, AC-11: the expected drawn width in mm, from the rule as the
 * story states it (not from the helper): today = the slot at the scale the
 * fact records; fill = the largest fit in the text area less the credit;
 * cap = pixel width ÷ minDpi inches (none at 0); drawn = max(today,
 * min(fill, cap)).
 */
function expectedWidth(
  pic: Pic,
  layout: string,
  scale: number,
  minDpi: number,
  creditH = 0,
): {today: number; drawn: number} {
  const [w, h] = PX[pic];
  const today = (Math.min(TEXT_W, (slotH(layout) * w) / h) * scale) / 100;
  const fill = Math.min(TEXT_W, ((TEXT_H - creditH) * w) / h);
  const cap = minDpi === 0 ? Infinity : (w / minDpi) * 25.4;
  return {today, drawn: Math.max(today, Math.min(fill, cap))};
}

/**
 * A run-on case: the first text length (in a sweep, SCAR-021) at which the
 * entry's illustration ran on to a page of its own (the end fact's page is
 * after the layout's own pages and `grown` is false). Cached by key.
 */
const found = new Map<string, {n: number; run: Run}>();
async function runOn(
  key: string,
  build: (n: number) => string,
  heading: string,
  options: Parameters<typeof compile>[1] = {},
): Promise<{n: number; run: Run}> {
  const hit = found.get(key);
  if (hit !== undefined) return hit;
  for (let n = 8; n <= 48; n += 2) {
    const run = await compile(build(n), options);
    const p = placeOf(run.c, heading);
    const own = p.page + (p.size === 'spread' ? 1 : 0);
    const end = endOf(run.c, heading);
    if (p.grown === false && end.page > own) {
      const result = {n, run};
      found.set(key, result);
      return result;
    }
  }
  throw new Error(`${key}: no run-on case in the sweep (SCAR-023)`);
}

/** The run-on page's checks of AC-9 (place, size, alone) for one heading. */
function expectLonePicture(
  run: Run,
  heading: string,
  pic: Pic,
  creditH = 0,
): {today: number; drawn: number} {
  const {c} = run;
  const p = placeOf(c, heading);
  const end = endOf(c, heading);
  const page = c.pages[end.page - 1];
  expect(
    page?.images,
    `${heading}: one picture on its run-on page`,
  ).toHaveLength(1);
  const img = page?.images[0];
  const want = expectedWidth(
    pic,
    p.layout,
    p.scale ?? run.minScale,
    run.minDpi,
    creditH,
  );
  expect(mm(img?.width ?? 0), `${heading}: drawn width`).toBeCloseTo(
    want.drawn,
    0,
  );
  const [w, h] = PX[pic];
  expect(mm(img?.height ?? 0)).toBeCloseTo((want.drawn * h) / w, 0);
  // Centred horizontally on the page's text area.
  expect((img?.x ?? 0) + (img?.width ?? 0) / 2).toBeCloseTo(
    centreX(end.page),
    0,
  );
  // Centred vertically: the picture (and its credit) in the middle of the
  // text area.
  const below = mm(img?.y ?? 0) - BOTTOM - creditH;
  const above = TEXT_H - creditH - mm(img?.height ?? 0) - below;
  expect(
    Math.abs(below - above),
    `${heading}: centred vertically`,
  ).toBeLessThan(1);
  // Alone (AC-12): no text of this entry and no next heading on the page.
  expect(page?.text ?? '').not.toContain('Glass mantises');
  expect(page?.text ?? '').not.toMatch(/lorem ipsum/i);
  expect(page?.text ?? '').not.toMatch(/Reed Cat|Marsh Owl|Cave Wyrm/);
  return want;
}

describe('US-047 AC-9 the picture alone on its run-on page grows', () => {
  it(
    'US-047 AC-9, AC-15.1: spread-landscape, facing on — the run-on picture fills the text width (1600 × 1200 px, minDpi 300), centred, alone; larger than today',
    async () => {
      const {run} = await runOn(
        'spread-wide',
        (n) => chapter(e('Glass Mantis', 'spread-landscape', n, 'l-wide.png')),
        'Glass Mantis',
      );
      const want = expectLonePicture(run, 'Glass Mantis', 'l-wide.png');
      expect(want.drawn).toBeGreaterThan(want.today + 5);
    },
    SWEEP,
  );

  it(
    'US-047 AC-9, AC-15.2: page-landscape, facing off — the same rule on a single page',
    async () => {
      const {run} = await runOn(
        'page-wide',
        (n) =>
          chapter(
            e('Glass Mantis', 'page-landscape', n, 'l-wide.png'),
            e('Reed Cat', 'page-text', 1, 'l-wide.png'),
          ),
        'Glass Mantis',
        {facing: false},
      );
      expectLonePicture(run, 'Glass Mantis', 'l-wide.png');
    },
    SWEEP,
  );

  it(
    "US-047 AC-9 (SCAR-019): the table — square 1200 × 1200 px at minDpi 300 is capped at 4 in (101.6 mm), at 0 it fills the text width; small 800 × 600 px and minDpi 2400 keep today's size",
    async () => {
      const build = (pic: string) => (n: number) =>
        chapter(e('Glass Mantis', 'spread-landscape', n, pic));
      const cases: [
        Pic,
        number,
        (w: {today: number; drawn: number}) => void,
      ][] = [
        ['l-square.png', 300, (w) => expect(w.drawn).toBeCloseTo(101.6, 1)],
        ['l-square.png', 0, (w) => expect(w.drawn).toBeCloseTo(TEXT_W, 1)],
        ['l-small.png', 300, (w) => expect(w.drawn).toBeCloseTo(w.today, 5)],
        ['l-wide.png', 2400, (w) => expect(w.drawn).toBeCloseTo(w.today, 5)],
      ];
      for (const [pic, minDpi, check] of cases) {
        const {run} = await runOn(
          `spread-${pic}-${minDpi}`,
          build(pic),
          'Glass Mantis',
          {minDpi},
        );
        check(expectLonePicture(run, 'Glass Mantis', pic));
      }
    },
    SWEEP,
  );

  it(
    'US-047 AC-11, AC-15.3: with a credit the picture still fills the text width (the width limits first); the credit sits directly below it, on the same page',
    async () => {
      const {run} = await runOn(
        'spread-wide-credit',
        (n) =>
          chapter(
            e(
              'Glass Mantis',
              'spread-landscape',
              n,
              'l-wide.png',
              'Drawn by A. Nobody',
            ),
          ),
        'Glass Mantis',
      );
      const page = run.c.pages[endOf(run.c, 'Glass Mantis').page - 1];
      expect(page?.text ?? '').toContain('Drawn by A. Nobody');
      expect(page?.images).toHaveLength(1);
      const img = page?.images[0];
      expect(mm(img?.width ?? 0)).toBeCloseTo(TEXT_W, 0);
      // The pair is centred: the gap under the picture holds the credit, so
      // it is larger than the gap above it by about the credit's height
      // (one line, 3 to 8 mm).
      const below = mm(img?.y ?? 0) - BOTTOM;
      const above = TEXT_H - mm(img?.height ?? 0) - below;
      expect(below - above).toBeGreaterThan(3);
      expect(below - above).toBeLessThan(8);
    },
    SWEEP,
  );

  it(
    'US-047 AC-9, AC-15.4: the last entry of a section, followed by a heading that is not an entry — the picture still grows, alone',
    async () => {
      const {run} = await runOn(
        'spread-last',
        (n) =>
          [
            chapter(e('Glass Mantis', 'spread-landscape', n, 'l-wide.png')),
            '# Afterword',
            '',
            'Closing words.',
          ].join('\n'),
        'Glass Mantis',
      );
      expectLonePicture(run, 'Glass Mantis', 'l-wide.png');
      const page = run.c.pages[endOf(run.c, 'Glass Mantis').page - 1];
      expect(page?.text ?? '').not.toContain('Closing words');
    },
    SWEEP,
  );
});

describe('US-047 AC-12 nothing else moves', () => {
  it(
    "US-047 AC-12: against today (minDpi 2400) the page count, every entry's layout, page and end page are the same; only the run-on picture is larger",
    async () => {
      const build = (n: number) =>
        chapter(
          e('Glass Mantis', 'spread-landscape', n, 'l-wide.png'),
          e('Reed Cat', 'page-landscape', 2, 'l-wide.png'),
          e('Marsh Owl', 'spread-landscape', 2, 'l-wide.png'),
        );
      const {n, run} = await runOn('three', build, 'Glass Mantis');
      const today = await compile(build(n), {minDpi: 2400});
      expect(run.c.pages.length).toBe(today.c.pages.length);
      const view = (c: CompiledEntries) =>
        c.places.map((p) => [p.heading, p.layout, p.page, p.scale, p.grown]);
      expect(view(run.c)).toEqual(view(today.c));
      expect(run.c.ends.map((x) => [x.heading, x.page])).toEqual(
        today.c.ends.map((x) => [x.heading, x.page]),
      );
      const runOnPage = endOf(run.c, 'Glass Mantis').page;
      const sizes = (c: CompiledEntries) =>
        c.pages.map((p, i) =>
          i + 1 === runOnPage
            ? 'run-on'
            : p.images.map((x) => Math.round(x.width)),
        );
      expect(sizes(run.c)).toEqual(sizes(today.c));
      expect(run.c.pages[runOnPage - 1]?.images[0]?.width ?? 0).toBeGreaterThan(
        (today.c.pages[runOnPage - 1]?.images[0]?.width ?? 0) + pt(5),
      );
    },
    SWEEP,
  );

  it(
    "US-047 AC-12 (SCAR-027): today's growth keeps ignoring minDpi — a 200 px picture on a free right page still fills the text width at minDpi 300",
    async () => {
      const {c} = await compile(
        chapter(e('Glass Mantis', 'spread-landscape', 2, 'l-tiny.png')),
      );
      const p = placeOf(c, 'Glass Mantis');
      expect(p.grown).toBe(true);
      const img = c.pages[p.page]?.images[0];
      expect(mm(img?.width ?? 0)).toBeCloseTo(TEXT_W, 0);
    },
    SLOW,
  );
});

describe('US-047 AC-5 to AC-7 the report from the real facts', () => {
  const warnings = (run: Run) =>
    entryLayoutWarnings(
      run.c.places as unknown as Parameters<typeof entryLayoutWarnings>[0],
      run.c.ends as unknown as Parameters<typeof entryLayoutWarnings>[1],
      {emptyWarn: 0},
    ).map((w) => `${w.code} ${w.message}`);

  it(
    'US-047 AC-5, AC-13: the run-on fact carries runOn, need under min, min = 70; the warning names the illustration with the needed scale',
    async () => {
      const {run} = await runOn(
        'spread-wide',
        (n) => chapter(e('Glass Mantis', 'spread-landscape', n, 'l-wide.png')),
        'Glass Mantis',
      );
      const end = endOf(run.c, 'Glass Mantis');
      expect(end.runOn).toBe('image');
      expect(end.min).toBe(70);
      expect(Number.isInteger(end.need)).toBe(true);
      expect(end.need ?? 100).toBeLessThan(70);
      const text = warnings(run).find((w) => w.startsWith('ENTRY_OVERFLOW'));
      expect(text).toMatch(
        /^ENTRY_OVERFLOW "Glass Mantis": spread-landscape, the illustration runs on to its own page\. (It needs \d+ % to fit; minScale for this run is 70 %\.|It does not fit there at any allowed scale \(10–100 %\)\.)$/,
      );
    },
    SWEEP,
  );

  it(
    'US-047 AC-5 (SCAR-021, SCAR-023): the promise of the number — with minScale set to the reported need the illustration stays on the spread; one above the need it runs on',
    async () => {
      const build = (n: number) =>
        chapter(e('Glass Mantis', 'spread-landscape', n, 'l-wide.png'));
      // Search the sweep for a case whose need is 10 or more.
      let checked = 0;
      for (let n = 8; n <= 48 && checked === 0; n += 2) {
        const run = await compile(build(n));
        const end = endOf(run.c, 'Glass Mantis');
        if (end.runOn !== 'image' || (end.need ?? 0) < 10) continue;
        const at = await compile(build(n), {minScale: end.need ?? 0});
        const p = placeOf(at.c, 'Glass Mantis');
        expect(
          endOf(at.c, 'Glass Mantis').runOn,
          `n = ${n} at ${end.need}`,
        ).toBeUndefined();
        expect(endOf(at.c, 'Glass Mantis').page).toBe(p.page + 1);
        // The need is the largest that fits: one above it the illustration
        // still runs on (minScale is then the smallest step tried).
        const above = await compile(build(n), {minScale: (end.need ?? 0) + 1});
        expect(
          endOf(above.c, 'Glass Mantis').runOn,
          `n = ${n} at ${(end.need ?? 0) + 1}`,
        ).toBe('image');
        checked++;
      }
      expect(checked, 'a case with need ≥ 10 reached (SCAR-023)').toBe(1);
    },
    SWEEP,
  );

  it(
    'US-047 AC-5, AC-11 (SCAR-021, G4 #209): with a credit the number keeps its promise too — the credit counts against the free space',
    async () => {
      const build = (n: number) =>
        chapter(
          e(
            'Glass Mantis',
            'spread-landscape',
            n,
            'l-wide.png',
            'Drawn by R. Ward',
          ),
        );
      let checked = 0;
      for (let n = 8; n <= 48 && checked === 0; n += 2) {
        const run = await compile(build(n));
        const end = endOf(run.c, 'Glass Mantis');
        if (end.runOn !== 'image' || (end.need ?? 0) < 10) continue;
        const at = await compile(build(n), {minScale: end.need ?? 0});
        expect(
          endOf(at.c, 'Glass Mantis').runOn,
          `n = ${n} at ${end.need}`,
        ).toBeUndefined();
        const above = await compile(build(n), {minScale: (end.need ?? 0) + 1});
        expect(
          endOf(above.c, 'Glass Mantis').runOn,
          `n = ${n} at ${(end.need ?? 0) + 1}`,
        ).toBe('image');
        checked++;
      }
      expect(checked, 'a credited case with need ≥ 10 reached (SCAR-023)').toBe(
        1,
      );
    },
    SWEEP,
  );

  it(
    'US-047 AC-6 (SCAR-021, G4 #209): the portrait need is the largest 5 % step that fits — at the need the columns fit (colFits); at the next step up they do not (the stacked form may then be chosen, so only the columns are checked)',
    async () => {
      const build = (n: number) =>
        chapter(e('Marsh Owl', 'page-portrait', n, 'l-tall.png'));
      let checked = 0;
      for (let n = 4; n <= 40 && checked === 0; n++) {
        const run = await compile(build(n));
        const end = endOf(run.c, 'Marsh Owl');
        const need = end.need ?? 0;
        if (end.textLines !== undefined || end.runOn !== undefined) continue;
        if (need < 15 || need + 5 > 70) continue;
        const at = await compile(build(n), {minScale: need});
        expect(placeOf(at.c, 'Marsh Owl').colFits, `n = ${n} at ${need}`).toBe(
          true,
        );
        const above = await compile(build(n), {minScale: need + 5});
        expect(
          placeOf(above.c, 'Marsh Owl').colFits,
          `n = ${n} at ${need + 5}`,
        ).toBe(false);
        checked++;
      }
      expect(
        checked,
        'a columns-over case with 15 ≤ need ≤ 65 reached (SCAR-023)',
      ).toBe(1);
    },
    SWEEP,
  );

  it(
    'US-047 AC-6, AC-7, AC-15.7: portrait columns over give "about N lines over" with a need; an entry whose text alone runs over gives no percentage',
    async () => {
      // Portrait: one paragraph at a time, so the narrow window where the
      // text alone fits the page but the columns do not at minScale is hit.
      let overflowed = 0;
      let columns = 0;
      let alone = 0;
      const AC6 =
        /^ENTRY_OVERFLOW "Marsh Owl": page-portrait, about \d+ lines over\. (It needs \d+ % to fit; minScale for this run is 70 %\.|It does not fit there at any allowed scale \(10–100 %\)\.)$/;
      const AC7 =
        /^ENTRY_OVERFLOW "Marsh Owl": page-portrait, the text alone runs over by about \d+ lines\.$/;
      for (let n = 4; n <= 40; n++) {
        const run = await compile(
          chapter(e('Marsh Owl', 'page-portrait', n, 'l-tall.png')),
        );
        for (const w of warnings(run)) {
          if (!w.startsWith('ENTRY_OVERFLOW "Marsh Owl"')) continue;
          overflowed++;
          if (AC6.test(w)) columns++;
          else if (AC7.test(w)) alone++;
          else expect.fail(`n = ${n}: neither AC-6 nor AC-7: ${w}`);
        }
      }
      expect(
        overflowed,
        'a portrait overflow reached (SCAR-023)',
      ).toBeGreaterThan(0);
      expect(columns, 'portrait columns over reached').toBeGreaterThan(0);
      expect(alone, 'portrait text alone reached').toBeGreaterThan(0);
      // Landscape: the text alone over two pages.
      const wyrm = await compile(
        chapter(e('Cave Wyrm', 'spread-landscape', 80, 'l-wide.png')),
      );
      expect(
        warnings(wyrm).filter((w) => w.startsWith('ENTRY_OVERFLOW')),
      ).toEqual([
        expect.stringMatching(
          /^ENTRY_OVERFLOW "Cave Wyrm": spread-landscape, the text alone runs over by about \d+ lines\.$/,
        ),
      ]);
    },
    SWEEP,
  );
});

describe('US-047 AC-13, AC-14 facts read, not measured at G0 (SCAR-024)', () => {
  it(
    "US-047 AC-13: the entry helper gets the picture's pixel size and min-dpi; the converted text is what the preview converts too (same conversion, pixel size from the original file)",
    async () => {
      const {c} = await compile(
        chapter(e('Glass Mantis', 'spread-landscape', 2, 'l-wide.png')),
        {minDpi: 300},
      );
      const typ = c.result.typ;
      expect(typ).toMatch(/w: 1600, h: 1200/);
      expect(typ).toMatch(/min-dpi: 300\b/);
    },
    SLOW,
  );
});
