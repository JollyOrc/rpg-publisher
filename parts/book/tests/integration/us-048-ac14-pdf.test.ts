// US-048 AC-14 (#213) — the composed cases end-to-end on the real compiler:
// the effective min (override `min N%` → `images.kinds` → preset minScale)
// through the flow fit and the entry run-on, and the records carrying `min`,
// `kind` and `minOf`. Invented notes and generated pictures only (SCAR-032/
// 035); every sweep asserts its invariant on EVERY case it visits (SCAR-023).
// Cases 6, 7, 10, 11, 12 of AC-14 are pinned at the pure seam in
// tests/unit/us-048-per-picture-minscale.test.ts (named in
// docs/technical/tests.md). AC-8 (#215) both reference forms in the entry
// illustration line end-to-end: the embed form in cases 3 and 4, the markdown
// form in its own case here.
// Source of truth: docs/user-stories/US-048-per-picture-minscale.md.
import {afterAll, describe, expect, it} from 'vitest';
import {entryLayoutWarnings} from '../../src/core/entries/report';
import {fitDecisionWarnings} from '../../src/core/emit';
import {
  bookCompiler,
  BOOK_FONTS,
  BOOK_IMAGES,
  bookSettings,
  disposeBookCompiler,
  filler,
  type BookOptions,
} from '../support/book';
import {convert} from '../../src/core/convert';
import {A5_PRINT, FakeIndex, NOTE_PATH} from '../support/convert';
import {ENTRIES, entry} from '../support/entries';
import {
  compileEntries,
  disposeEntriesCompiler,
  type CompiledEntries,
  type EntryEnd,
  type EntryPlace,
} from '../support/entries-pdf';
import {png} from '../support/images';
import {readPdfPages} from '../support/pdf';

afterAll(() => {
  disposeBookCompiler();
  disposeEntriesCompiler();
});

// SCAR-030: one book compile is about 0.5 to 2 s in a full run.
const SWEEP = 900_000;

const mm = (points: number): number => (points * 25.4) / 72;
const TEXT_W =
  A5_PRINT.pageWidth - A5_PRINT.margins.inside - A5_PRINT.margins.outside;
const TEXT_H =
  A5_PRINT.pageHeight - A5_PRINT.margins.top - A5_PRINT.margins.bottom;

interface Record_ {
  d: string;
  line: number;
  name: string;
  need?: number;
  min?: number;
  kind?: string | null;
  minOf?: string;
}

const IMAGES: Record<string, Uint8Array> = {
  ...BOOK_IMAGES,
  // A picture larger than a text page at print resolution (AC-14 case 5).
  'Sample/assets/big.png': png(3000, 2000),
};

/** Converts `source` over the test images (incl. big.png); compiles it. */
async function convertCompile(
  source: string,
  options: BookOptions,
): Promise<{typ: string; pdf: Uint8Array; fitDecisions: Record_[]}> {
  const index = new FakeIndex([NOTE_PATH, ...Object.keys(IMAGES)]);
  for (const [path, bytes] of Object.entries(IMAGES))
    index.images.set(path, bytes);
  const result = await convert({
    source,
    noteName: 'Rules',
    notePath: NOTE_PATH,
    settings: bookSettings(options),
    assets: index,
  });
  const files: Record<string, Uint8Array> = {};
  for (const use of result.assets) {
    files[use.to] = IMAGES[use.from] as Uint8Array;
  }
  const compiled = await bookCompiler().compile({
    file: 'main.typ',
    source: result.typ,
    files,
    fonts: [...BOOK_FONTS],
  });
  if (!compiled.ok) throw new Error(`${compiled.error}\n${result.typ}`);
  return {
    typ: result.typ,
    pdf: (compiled as unknown as {pdf: Uint8Array}).pdf,
    fitDecisions:
      (compiled as unknown as {fitDecisions?: Record_[]}).fitDecisions ?? [],
  };
}

/** Converts and compiles `source`; returns the `<o2t-fit-decision>` records. */
async function decisions(
  source: string,
  options: BookOptions,
): Promise<Record_[]> {
  return (await convertCompile(source, options)).fitDecisions;
}

/** Converts and compiles `source`; returns the pages and the Typst text. */
async function compiled(
  source: string,
  options: BookOptions,
): Promise<{pages: ReturnType<typeof readPdfPages>; typ: string}> {
  const {typ, pdf} = await convertCompile(source, options);
  return {pages: readPdfPages(pdf), typ};
}

const fit = (
  minScale: number,
  kinds?: Record<string, number>,
): BookOptions => ({
  facingPages: true,
  extra: {images: kinds === undefined ? {minScale} : {minScale, kinds}},
});

/** Text before (k paragraphs), the image, text after. */
const body = (k: number, image: string): string =>
  [filler(k), '', image, '', filler(6, 'Tail')].join('\n');

const inCallout = (k: number, image: string): string =>
  [
    filler(k),
    '',
    '> [!note]',
    '> BEFORE END.',
    '>',
    `> ${image}`,
    '>',
    '> AFTER START.',
    '',
    filler(6, 'Tail'),
  ].join('\n');

const PICTURE_SENTENCE =
  /\. It needs (\d+) % to fit there; minScale for this picture is (\d+) %\.$/;

describe(
  'US-048 AC-14 cases 1, 2, 5, 8, 9, 13 — flow pictures with the real compiler',
  {timeout: SWEEP},
  () => {
    it('case 1: a flow picture with `min 40%` still floats when it needs less than 40 — the record carries min 40, minOf picture, and the warning names the picture’s floor', async () => {
      let hit: Record_ | undefined;
      for (let k = 0; k <= 30 && hit === undefined; k++) {
        const [rec] = await decisions(body(k, '![[map.png|min 40%]]'), fit(70));
        if (
          rec !== undefined &&
          (rec.d === 'float' || rec.d === 'move') &&
          (rec.need ?? 100) < 40
        )
          hit = rec;
      }
      expect(
        hit,
        'a still-floating min 40% case reached (SCAR-023)',
      ).toBeDefined();
      const rec = hit as Record_;
      expect(rec.min).toBe(40);
      expect(rec.minOf).toBe('picture');
      expect(rec.kind ?? null).toBeNull();
      const [w] = fitDecisionWarnings([rec]);
      const m = PICTURE_SENTENCE.exec(w?.message ?? '');
      expect(m, w?.message).not.toBeNull();
      expect(m?.[1]).toBe(String(rec.need));
      expect(m?.[2]).toBe('40');
    });

    it('case 2: a `kind flavour` (40) picture floats at 70 but fits at 40 — same note, same sweep position', async () => {
      const KINDS = {flavour: 40};
      // Find a position where the plain picture needs 40–69 % at minScale 70.
      let hit: {k: number; need: number} | undefined;
      for (let k = 0; k <= 30 && hit === undefined; k++) {
        const [rec] = await decisions(body(k, '![[map.png]]'), fit(70));
        if (
          rec !== undefined &&
          (rec.d === 'float' || rec.d === 'move') &&
          (rec.need ?? 100) >= 40 &&
          (rec.need ?? 100) < 70
        )
          hit = {k, need: rec.need ?? 0};
      }
      expect(
        hit,
        'a 40–69 % float case at 70 reached (SCAR-023)',
      ).toBeDefined();
      const {k} = hit as {k: number; need: number};
      // With kind flavour (40) the same picture fits after its text.
      const [rec] = await decisions(
        body(k, '![[map.png|kind flavour]]'),
        fit(70, KINDS),
      );
      expect(rec, `k = ${k}`).toBeDefined();
      expect(['full', 'shrink'], `k = ${k}`).toContain(rec?.d);
      expect(rec?.min).toBe(40);
      expect(rec?.minOf).toBe('picture');
      expect(rec?.kind).toBe('flavour');
      // … and the run's floor really was 70 for the plain picture.
      const [plain] = await decisions(body(k, '![[map.png]]'), fit(70));
      expect(['float', 'move']).toContain(plain?.d);
      expect(plain?.min).toBe(70);
      expect(plain?.minOf).toBe('run');
    });

    it('case 5 (AC-11, R2-19): `min 100%` on a picture larger than a page — shrunk to one page, never drawn oversized or clipped; the record carries min 100', async () => {
      const source = [
        filler(1),
        '',
        '![[big.png|min 100%]]',
        '',
        filler(6, 'Tail'),
      ].join('\n');
      const [rec] = await decisions(source, fit(70));
      expect(rec, 'the big picture got a record').toBeDefined();
      expect(['full', 'shrink'], `d = ${rec?.d}`).toContain(rec?.d);
      expect(rec?.min).toBe(100);
      expect(rec?.minOf).toBe('picture');
      // Drawn no larger than the text area (never oversized, never clipped).
      const {pages} = await compiled(source, fit(70));
      const drawn = pages.flatMap((p) => p.images);
      expect(drawn.length, 'exactly the big picture drawn').toBe(1);
      expect(mm(drawn[0]?.width ?? 0)).toBeLessThanOrEqual(TEXT_W + 0.5);
      expect(mm(drawn[0]?.height ?? 0)).toBeLessThanOrEqual(TEXT_H + 0.5);
    });

    it('case 8: both reference forms in one note carry their own effective min', async () => {
      const source = [
        filler(10),
        '',
        '![[map.png|min 40%]]',
        '',
        '![a map|kind flavour](assets/map.png)',
        '',
        filler(6, 'Tail'),
      ].join('\n');
      const recs = await decisions(source, fit(70, {flavour: 40}));
      expect(recs).toHaveLength(2);
      expect(recs[0]?.min).toBe(40);
      expect(recs[0]?.minOf).toBe('picture');
      expect(recs[0]?.kind ?? null).toBeNull();
      expect(recs[1]?.min).toBe(40);
      expect(recs[1]?.minOf).toBe('picture');
      expect(recs[1]?.kind).toBe('flavour');
    });

    it('case 9: a `kind flavour` picture in a callout never floats; its move record carries min 40', async () => {
      let hit: Record_ | undefined;
      for (let k = 0; k <= 30 && hit === undefined; k++) {
        const [rec] = await decisions(
          inCallout(k, '![[map.png|kind flavour]]'),
          fit(70, {flavour: 40}),
        );
        if (rec?.d === 'float')
          throw new Error(`k = ${k}: a float in a callout`);
        if (rec !== undefined && rec.d === 'move') hit = rec;
      }
      expect(hit, 'a moved callout picture reached (SCAR-023)').toBeDefined();
      expect(hit?.min).toBe(40);
      expect(hit?.minOf).toBe('picture');
      expect(hit?.kind).toBe('flavour');
    });

    it('case 13 (AC-12): `|300` + `min 40%` — the call keeps the fixed width and carries min 0.4', async () => {
      const {typ} = await compiled(
        body(2, '![[map.png|300|min 40%]]'),
        fit(70),
      );
      const call = typ
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l.startsWith('#fit-flow('));
      expect(call).toBeDefined();
      expect(call).toContain('min: 0.4');
      expect(call).toContain('minof: "picture"');
      expect(call).toContain('width: 225pt');
    });
  },
);

// ---- the entry side (cases 3 and 4): the run-on illustration's effective min

const E_IMAGES: Record<string, Uint8Array> = {
  'Sample/assets/l-wide.png': png(1600, 1200),
};

const LEDE =
  'Glass mantises sit still for hours and strike faster than the eye.';

function e(
  name: string,
  layout: string,
  paragraphs: number,
  image: string,
): string {
  const yaml = ['might: 4', `layout: ${layout}`, `illustration: "${image}"`];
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
}
const compileE = async (
  source: string,
  {
    minScale = 70,
    kinds,
  }: {minScale?: number; kinds?: Record<string, number>} = {},
): Promise<Run> => ({
  c: await compileEntries(source, {
    over: {
      headingRules: {Menagerie: 'entries'},
      entries: {...ENTRIES, image: {minScale}},
      images: kinds === undefined ? {} : {kinds},
    },
    images: E_IMAGES,
    book: {facingPages: true},
  }),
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
const overflowOf = (run: Run, heading: string): string[] =>
  entryLayoutWarnings(
    run.c.places as unknown as Parameters<typeof entryLayoutWarnings>[0],
    run.c.ends as unknown as Parameters<typeof entryLayoutWarnings>[1],
    {emptyWarn: 0},
  )
    .map((w) => `${w.code} ${w.message}`)
    .filter((w) => w.startsWith(`ENTRY_OVERFLOW "${heading}"`));

describe(
  'US-048 AC-14 cases 3, 4 — the entry run-on illustration with the real compiler',
  {timeout: SWEEP},
  () => {
    it('case 3: a run-on entry illustration with `kind flavour` (40) shrinks to 40 and does not run on — the end record carries min 40, kind, minOf picture', async () => {
      const H = 'Glass Mantis';
      const KINDS = {flavour: 40};
      // Find a position that runs on at min 70 with a need of at least 40.
      let hit: {n: number; need: number} | undefined;
      for (let n = 8; n <= 56 && hit === undefined; n++) {
        const run = await compileE(
          chapter(e(H, 'spread-landscape', n, '![[l-wide.png]]')),
        );
        const end = endOf(run.c, H);
        if (end.runOn === 'image' && (end.need ?? 0) >= 40)
          hit = {n, need: end.need ?? 0};
      }
      expect(
        hit,
        'a run-on case with need >= 40 at min 70 reached (SCAR-023)',
      ).toBeDefined();
      const {n} = hit as {n: number; need: number};
      const run = await compileE(
        chapter(e(H, 'spread-landscape', n, '![[l-wide.png|kind flavour]]')),
        {kinds: KINDS},
      );
      const p = placeOf(run.c, H);
      const end = endOf(run.c, H);
      expect(
        end.runOn,
        `n = ${n}: no run-on at the kind's floor`,
      ).toBeUndefined();
      expect(end.page, `n = ${n}`).toBe(p.page + 1);
      expect(overflowOf(run, H), `n = ${n}: no warning`).toEqual([]);
      const scale = p.scale ?? 0;
      expect(scale, `n = ${n}: drawn at a step >= 40`).toBeGreaterThanOrEqual(
        40,
      );
      // AC-5: a position that still runs on at the kind's floor (need < 40)
      // carries min 40, the kind as written and minOf picture in its end record.
      let runOn: EntryEnd | undefined;
      for (let m = 8; m <= 56 && runOn === undefined; m++) {
        const r = await compileE(
          chapter(e(H, 'spread-landscape', m, '![[l-wide.png|kind flavour]]')),
          {kinds: KINDS},
        );
        const end = endOf(r.c, H);
        if (end.runOn === 'image') runOn = end;
      }
      expect(
        runOn,
        'a run-on case at the kind floor 40 reached (SCAR-023)',
      ).toBeDefined();
      expect((runOn as EntryEnd).min).toBe(40);
      expect((runOn as EntryEnd).kind).toBe('flavour');
      expect((runOn as EntryEnd).minOf).toBe('picture');
      expect((runOn as EntryEnd).need ?? 100).toBeLessThan(40);
    });

    it('AC-8 (#215), both reference forms end-to-end: the markdown form in the illustration line — `![credit|kind flavour](assets/l-wide.png)` — shrinks to the kind’s min instead of running on, the credit keeps the alt only', async () => {
      const H = 'Glass Mantis';
      const KINDS = {flavour: 40};
      // Find a position that runs on at min 70 with a need of at least 40
      // (the embed form of the same picture; SCAR-023: assert on every case).
      let hit: {n: number; need: number} | undefined;
      for (let n = 8; n <= 56 && hit === undefined; n++) {
        const run = await compileE(
          chapter(e(H, 'spread-landscape', n, '![[l-wide.png]]')),
        );
        const end = endOf(run.c, H);
        if (end.runOn === 'image' && (end.need ?? 0) >= 40)
          hit = {n, need: end.need ?? 0};
      }
      expect(
        hit,
        'a run-on case with need >= 40 at min 70 reached (SCAR-023)',
      ).toBeDefined();
      const {n} = hit as {n: number; need: number};
      // The markdown reference form in the same illustration line.
      const run = await compileE(
        chapter(
          e(
            H,
            'spread-landscape',
            n,
            '![Illustrated by A. Nobody|kind flavour](assets/l-wide.png)',
          ),
        ),
        {kinds: KINDS},
      );
      const p = placeOf(run.c, H);
      const end = endOf(run.c, H);
      expect(
        end.runOn,
        `n = ${n}: no run-on at the kind's floor`,
      ).toBeUndefined();
      expect(end.page, `n = ${n}`).toBe(p.page + 1);
      expect(overflowOf(run, H), `n = ${n}: no warning`).toEqual([]);
      expect(
        p.scale ?? 0,
        `n = ${n}: drawn at a step >= 40`,
      ).toBeGreaterThanOrEqual(40);
      // The entries call's img dict: the markdown form parsed, the `kind` piece
      // out of the credit, the effective min of the kind carried (AC-5/AC-8).
      const typ = (run.c.result as {typ: string}).typ;
      const m = /img: \(path: "assets\/l-wide\.png"[^)]*\)/.exec(typ);
      expect(m, 'the img dict of the entries call').not.toBeNull();
      expect(m?.[0]).toContain('credit: [Illustrated by A. Nobody]');
      expect(m?.[0]).not.toContain('kind flavour]');
      expect(m?.[0]).toContain('min: 40, kind: "flavour", minOf: "picture"');
    });

    it('case 4: a run-on entry illustration with `min 100%` runs on (never shrinks to share) and the warning names 100', async () => {
      const H = 'Glass Mantis';
      let hit: {n: number; end: EntryEnd} | undefined;
      for (let n = 8; n <= 56 && hit === undefined; n++) {
        const run = await compileE(
          chapter(e(H, 'spread-landscape', n, '![[l-wide.png|min 100%]]')),
        );
        const end = endOf(run.c, H);
        if (end.runOn === 'image') hit = {n, end};
      }
      expect(hit, 'a run-on case at min 100% reached (SCAR-023)').toBeDefined();
      const {n, end} = hit as {n: number; end: EntryEnd};
      expect(end.min).toBe(100);
      expect(end.minOf).toBe('picture');
      expect(end.kind ?? null).toBeNull();
      expect(end.need ?? 100, `n = ${n}: need < min (SCAR-023)`).toBeLessThan(
        100,
      );
      const run = await compileE(
        chapter(e(H, 'spread-landscape', n, '![[l-wide.png|min 100%]]')),
      );
      const ws = overflowOf(run, H);
      expect(ws, `n = ${n}`).toHaveLength(1);
      expect(ws[0], `n = ${n}`).toContain(
        'the illustration runs on to its own page',
      );
      expect(
        ws[0],
        `n = ${n}: the warning names the picture's floor`,
      ).toContain(
        `It needs ${String(end.need)} % to fit; minScale for this picture is 100 %.`,
      );
    });
  },
);
