// US-047 AC-1 to AC-3, AC-13, AC-15.5, AC-15.6 — the needed scale of a flow
// picture that floated or moved, with the real compiler: the record carries
// `need` and `min`; the warning built from it names both; and the number
// keeps its promise in a note where nothing else moves (SCAR-021): with
// `images.minScale` set to the need the picture stays after its text, one
// above it it floats or moves again. Swept over page edges as in
// tests/integration/us-028-image-fit-pdf.test.ts.
// Source of truth: docs/user-stories/US-047-fit-feedback-and-lone-pictures.md.
// Red until US-047 is implemented (G2, 2026-12-03).
import {afterAll, describe, expect, it} from 'vitest';
import {fitDecisionWarnings} from '../../src/core/emit';
import {
  bookCompiler,
  BOOK_FONTS,
  BOOK_IMAGES,
  convertBook,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';

afterAll(() => disposeBookCompiler());

// SCAR-030: one book compile is about 0.5 to 2 s in a full run; a sweep of
// up to 40 cases with a re-check of each hit.
const SWEEP = 900_000;

interface Record_ {
  d: string;
  line: number;
  name: string;
  need?: number;
  min?: number;
}

async function decisions(
  source: string,
  options: BookOptions,
): Promise<Record_[]> {
  const result = await convertBook(source, options);
  const files: Record<string, Uint8Array> = {};
  for (const use of result.assets) {
    files[use.to] = BOOK_IMAGES[use.from] as Uint8Array;
  }
  const compiled = await bookCompiler().compile({
    file: 'main.typ',
    source: result.typ,
    files,
    fonts: [...BOOK_FONTS],
  });
  if (!compiled.ok) throw new Error(`${compiled.error}\n${result.typ}`);
  return (compiled as unknown as {fitDecisions?: Record_[]}).fitDecisions ?? [];
}

const fit = (minScale: number, facing = true): BookOptions => ({
  facingPages: facing,
  extra: {images: {minScale}},
});

/** Text before (k paragraphs, then j one-line paragraphs), the image, text after. */
const body = (k: number, j: number, image = '![[map.png]]'): string =>
  [
    filler(k),
    '',
    ...Array.from({length: j}, () => ['Line.', '']).flat(),
    'BEFORE END.',
    '',
    image,
    '',
    'AFTER START.',
    '',
    filler(6, 'Tail'),
  ].join('\n');

const inCallout = (k: number, j: number): string =>
  [
    filler(k),
    '',
    ...Array.from({length: j}, () => ['Line.', '']).flat(),
    '> [!note]',
    '> BEFORE END.',
    '>',
    '> ![[map.png]]',
    '>',
    '> AFTER START.',
    '',
    filler(6, 'Tail'),
  ].join('\n');

const SENTENCE =
  /\. (It needs (\d+) % to fit there; minScale for this run is (\d+) %\.|It does not fit there at any allowed scale \(10–100 %\)\.)$/;

/**
 * US-047 AC-1, AC-2, AC-13: a floated or moved record carries a whole need
 * under min and the run's min; its warning ends with the sentence for it.
 */
function expectSentence(rec: Record_, minScale: number, why: string): void {
  expect(Number.isInteger(rec.need), why).toBe(true);
  expect(rec.min, why).toBe(minScale);
  expect(rec.need ?? 100, why).toBeLessThan(minScale);
  const [w] = fitDecisionWarnings([rec]);
  const m = SENTENCE.exec(w?.message ?? '');
  expect(m, `${why}: ${w?.message}`).not.toBeNull();
  if ((rec.need ?? 0) >= 10) expect(m?.[2], why).toBe(String(rec.need));
  else expect(m?.[1], why).toMatch(/any allowed scale/);
}

describe(
  'US-047 AC-1, AC-2 flow pictures with the real compiler',
  {timeout: SWEEP},
  () => {
    for (const [minScale, facing] of [
      [70, true],
      [50, true],
      [70, false],
    ] as const) {
      it(`US-047 AC-1, AC-15.5 (SCAR-019): minScale ${minScale}, facing ${facing ? 'on' : 'off'} — every float and move has its need; the need keeps its promise; floats and moves both reached`, async () => {
        const seen = {float: 0, move: 0, promised: 0};
        for (let k = 0; k <= 30; k++) {
          const source = body(k, 0);
          const [rec] = await decisions(source, fit(minScale, facing));
          if (rec === undefined || (rec.d !== 'float' && rec.d !== 'move'))
            continue;
          seen[rec.d]++;
          expectSentence(rec, minScale, `k = ${k}`);
          const need = rec.need ?? 0;
          if (need < 10 || seen.promised >= 3) continue;
          // AC-1 (SCAR-021): at the need it stays after its text …
          const [at] = await decisions(source, fit(need, facing));
          expect(['full', 'shrink'], `k = ${k} at ${need}`).toContain(at?.d);
          // … and one above it, it does not (the need is the largest that fits).
          const [over] = await decisions(source, fit(need + 1, facing));
          expect(['float', 'move'], `k = ${k} at ${need + 1}`).toContain(
            over?.d,
          );
          seen.promised++;
        }
        expect(seen.float + seen.move, JSON.stringify(seen)).toBeGreaterThan(0);
        if (facing) expect(seen.move, JSON.stringify(seen)).toBeGreaterThan(0);
        expect(seen.float, JSON.stringify(seen)).toBeGreaterThan(0);
        expect(seen.promised, JSON.stringify(seen)).toBeGreaterThan(0);
      });
    }

    it('US-047 AC-2, AC-15.6: one line at a time towards the page foot, a need under 10 is reached and gives the "any allowed scale" sentence', async () => {
      let under = 0;
      for (let j = 0; j <= 40 && under === 0; j++) {
        const [rec] = await decisions(body(14, j), fit(70));
        if (rec === undefined || (rec.d !== 'float' && rec.d !== 'move'))
          continue;
        expectSentence(rec, 70, `j = ${j}`);
        if ((rec.need ?? 100) < 10) under++;
      }
      expect(under, 'a need under 10 reached (SCAR-023)').toBe(1);
    });

    it('US-047 AC-3, AC-15.5: in a callout the picture never floats; a move carries its need (measured with the reserve)', async () => {
      let moved = 0;
      for (let k = 0; k <= 30; k++) {
        const [rec] = await decisions(inCallout(k, 0), fit(50));
        if (rec?.d === 'float')
          throw new Error(`k = ${k}: a float in a callout`);
        if (rec?.d !== 'move') continue;
        expectSentence(rec, 50, `callout k = ${k}`);
        moved++;
      }
      expect(moved).toBeGreaterThan(0);
    });

    it('US-047 AC-3: with images.minScale 100 (fit off) no record and no warning', async () => {
      for (const k of [6, 12, 18]) {
        expect(await decisions(body(k, 0), fit(100))).toEqual([]);
      }
    });
  },
);
