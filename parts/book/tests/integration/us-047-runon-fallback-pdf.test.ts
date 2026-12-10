// US-047 amendment AC-17 to AC-19 (ticket #211) — the run-on fallback of
// page- and spread-landscape tries down to `entries.image.minScale` in 5 %
// steps against the drawn free space (run-on only when no step >= minScale
// fits, then `need` < `min`); the `<o2t-entry>` fact's `scale` records the
// drawn scale; AC-7 is decided from where the text ends as drawn (every
// landscape overflow gets exactly one of the three texts). Sweeps over text
// lengths as in tests/integration/us-047-lone-picture-pdf.test.ts, and every
// sweep asserts its invariant on EVERY case it visits, not only the first
// run-on case (SCAR-021/023: the G2 tests of #208–#210 took the first run-on
// case of each sweep, so the estimate path was never reached — measured in
// Gits/scratch/m39/, e.g. no-Defaults spread-landscape n 21: scale 90,
// need 86, minScale 70).
// Source of truth: docs/user-stories/US-047-fit-feedback-and-lone-pictures.md
// (Amendment of 2026-12-03, AC-15 cases 9–10).
// Red until #211's code (G2, 2026-12-03).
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

// SCAR-030: large pictures (1600 px) make each compile slower than in
// US-031's tests; limits to be confirmed under a full parallel run at G4.
const SWEEP = 900_000;

const mm = (points: number): number => (points * 25.4) / 72;
const TEXT_W =
  A5_PRINT.pageWidth - A5_PRINT.margins.inside - A5_PRINT.margins.outside;
const TEXT_H =
  A5_PRINT.pageHeight - A5_PRINT.margins.top - A5_PRINT.margins.bottom;

const IMAGES: Record<string, Uint8Array> = {
  'Sample/assets/l-wide.png': png(1600, 1200),
};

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
}
const compile = async (
  source: string,
  {minScale = 70, facing = true}: {minScale?: number; facing?: boolean} = {},
): Promise<Run> => ({
  c: await compileEntries(source, {
    over: {
      headingRules: {Menagerie: 'entries'},
      entries: {...ENTRIES, image: {minScale}},
    },
    images: IMAGES,
    book: {facingPages: facing},
  }),
  minScale,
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
const warningsOf = (run: Run, heading: string): string[] =>
  entryLayoutWarnings(
    run.c.places as unknown as Parameters<typeof entryLayoutWarnings>[0],
    run.c.ends as unknown as Parameters<typeof entryLayoutWarnings>[1],
    {emptyWarn: 0},
  )
    .map((w) => `${w.code} ${w.message}`)
    .filter((w) => w.startsWith(`ENTRY_OVERFLOW "${heading}"`));

/**
 * US-031 AC-7a: the slot's height of a landscape layout (spread: half the
 * text height; page: 0.4 of it), as the entry helper sets it.
 */
const slotH = (layout: string): number =>
  layout === 'page-landscape' ? TEXT_H * 0.4 : TEXT_H / 2;

/** The slot's drawn width in mm at `scale` % for the 1600 × 1200 px picture. */
const slotW = (layout: string, scale: number): number =>
  (Math.min(TEXT_W, (slotH(layout) * 1600) / 1200) * scale) / 100;

const AC5 = (h: string, layout: string): RegExp =>
  new RegExp(
    `^ENTRY_OVERFLOW "${h}": ${layout}, the illustration runs on to its own page`,
  );
const AC7 = (h: string, layout: string): RegExp =>
  new RegExp(
    `^ENTRY_OVERFLOW "${h}": ${layout}, the text alone runs over by about \\d+ lines\\.$`,
  );

describe('US-047 AC-17 to AC-19 (SCAR-021/023): the sweep asserts on every case', () => {
  it(
    'AC-17, AC-18, AC-19, AC-15.9/10: spread-landscape, facing on, minScale 70 — every run-on case has need < min with the AC-5 text; every fitted case is drawn under the text at a 5 % step >= minScale with scale = the drawn scale and no warning; every text-over case has textLines and the AC-7 text',
    async () => {
      const H = 'Glass Mantis';
      const build = (n: number) =>
        chapter(e(H, 'spread-landscape', n, 'l-wide.png'));
      let runOns = 0;
      let fitted = 0;
      let textOver = 0;
      for (let n = 8; n <= 56; n++) {
        const run = await compile(build(n));
        const p = placeOf(run.c, H);
        const end = endOf(run.c, H);
        const own = p.page + (p.size === 'spread' ? 1 : 0);
        const ws = warningsOf(run, H);
        if (end.runOn === 'image') {
          // AC-17: run-on only when no step >= minScale fits the drawn space.
          runOns++;
          expect(end.min, `n = ${n}`).toBe(70);
          expect(Number.isInteger(end.need), `n = ${n}`).toBe(true);
          expect(
            end.need ?? 100,
            `n = ${n}: every run-on case has need < min (SCAR-023)`,
          ).toBeLessThan(70);
          expect(ws, `n = ${n}`).toHaveLength(1);
          expect(ws[0], `n = ${n}`).toMatch(AC5(H, 'spread-landscape'));
        } else if (end.page > own) {
          // AC-19: the text alone ran over as drawn — textLines and the AC-7
          // text, not today's plain "about N lines over" (probe n 16).
          textOver++;
          expect(
            Number.isInteger(end.textLines) && (end.textLines ?? 0) >= 1,
            `n = ${n}: the text-over case carries textLines (AC-19)`,
          ).toBe(true);
          expect(ws, `n = ${n}`).toHaveLength(1);
          expect(ws[0], `n = ${n}`).toMatch(AC7(H, 'spread-landscape'));
        } else {
          // AC-17/AC-18: drawn under the text at a 5 % step >= minScale; the
          // fact's scale is the drawn scale.
          fitted++;
          expect(ws, `n = ${n}: no warning when it fits`).toEqual([]);
          const scale = p.scale ?? 0;
          expect(scale % 5, `n = ${n}`).toBe(0);
          expect(scale, `n = ${n}`).toBeGreaterThanOrEqual(70);
          expect(scale, `n = ${n}`).toBeLessThanOrEqual(100);
          const img = run.c.pages[end.page - 1]?.images;
          expect(
            img,
            `n = ${n}: one picture on the entry's last page`,
          ).toHaveLength(1);
          // US-031 AC-7a: never smaller than the slot at the recorded scale
          // (AC-18: the fact's scale is the drawn scale; the picture may grow
          // beyond it into the free space).
          expect(
            mm(img?.[0]?.width ?? 0),
            `n = ${n}: drawn width is at least the slot at the recorded scale (AC-18)`,
          ).toBeGreaterThanOrEqual(slotW('spread-landscape', scale) - 0.2);
        }
      }
      expect(runOns, 'run-on cases reached (SCAR-023)').toBeGreaterThan(0);
      expect(fitted, 'fitted cases reached (SCAR-023)').toBeGreaterThan(0);
      expect(textOver, 'text-over cases reached (SCAR-023)').toBeGreaterThan(0);
    },
    SWEEP,
  );

  it(
    'AC-17, AC-18, AC-15.9a: a spread-landscape whose estimated scale’s slot does not fit the drawn free space but a smaller step >= minScale does — at minScale 100 it runs on with need >= 70; at minScale 70 it stays under the text at a 5 % step <= need, scale records the drawn step, no run-on, no warning',
    async () => {
      const H = 'Glass Mantis';
      for (const credit of ['', 'Drawn by R. Ward']) {
        const build = (n: number) =>
          chapter(e(H, 'spread-landscape', n, 'l-wide.png', credit));
        // Find the case: at minScale 100 the illustration runs on although a
        // step >= 70 fits the drawn free space (the reported need).
        let hit: {n: number; need: number} | undefined;
        for (let n = 8; n <= 48 && hit === undefined; n++) {
          const run = await compile(build(n), {minScale: 100});
          const end = endOf(run.c, H);
          if (end.runOn === 'image' && (end.need ?? 0) >= 70)
            hit = {n, need: end.need ?? 0};
        }
        expect(
          hit,
          `credit "${credit}": a case with need >= 70 at minScale 100 reached (SCAR-023)`,
        ).toBeDefined();
        const {n, need} = hit as {n: number; need: number};
        const run = await compile(build(n));
        const p = placeOf(run.c, H);
        const end = endOf(run.c, H);
        expect(
          end.runOn,
          `n = ${n}: no run-on when a step >= minScale fits`,
        ).toBeUndefined();
        expect(end.page, `n = ${n}`).toBe(p.page + 1);
        expect(warningsOf(run, H), `n = ${n}: no warning`).toEqual([]);
        // AC-17/AC-18: drawn under the text at a 5 % step in [minScale, need]
        // (the largest step whose slot fits the drawn free space when the
        // estimate's pick does not fit; the estimate itself when it does),
        // and the fact's scale records the drawn step.
        const scale = p.scale ?? 0;
        expect(scale % 5, `n = ${n}`).toBe(0);
        expect(scale, `n = ${n}`).toBeGreaterThanOrEqual(70);
        expect(scale, `n = ${n}`).toBeLessThanOrEqual(need);
        const img = run.c.pages[end.page - 1]?.images;
        expect(
          img,
          `n = ${n}: one picture on the entry's last page`,
        ).toHaveLength(1);
        expect(mm(img?.[0]?.width ?? 0), `n = ${n}`).toBeGreaterThanOrEqual(
          slotW('spread-landscape', scale) - 0.2,
        );
      }
    },
    SWEEP,
  );

  it(
    'AC-17 (SCAR-002): page-landscape, facing off — the same invariant holds on a single page (guard; the probe measured page-landscape clean)',
    async () => {
      const H = 'Glass Mantis';
      const build = (n: number) =>
        chapter(
          e(H, 'page-landscape', n, 'l-wide.png'),
          e('Reed Cat', 'page-text', 1, 'l-wide.png'),
        );
      let runOns = 0;
      for (let n = 8; n <= 40; n += 2) {
        const run = await compile(build(n), {facing: false});
        const p = placeOf(run.c, H);
        const end = endOf(run.c, H);
        if (end.runOn === 'image') {
          runOns++;
          expect(end.min, `n = ${n}`).toBe(70);
          expect(
            end.need ?? 100,
            `n = ${n}: every run-on case has need < min (SCAR-023)`,
          ).toBeLessThan(70);
          expect(warningsOf(run, H), `n = ${n}`).toHaveLength(1);
          expect(warningsOf(run, H)[0], `n = ${n}`).toMatch(
            AC5(H, 'page-landscape'),
          );
        } else {
          const scale = p.scale ?? 0;
          expect(scale % 5, `n = ${n}`).toBe(0);
          expect(scale, `n = ${n}`).toBeGreaterThanOrEqual(70);
        }
      }
      expect(runOns, 'run-on cases reached (SCAR-023)').toBeGreaterThan(0);
    },
    SWEEP,
  );
});
