// US-028 AC-14 to AC-18 (amendment #116), AC-19 and AC-21 (amendment of
// 2026-12-03: one worker per export, counted) — a layout that settles, with the
// real compiler: the test readers checked first (SCAR-028); the compiler
// service reports whether Typst settled; generated notes that do not settle
// in one compile settle through the export's loop, and the `.typ` it writes
// settles alone at a fixed point; the fallback at 100; the settings ranges
// (SCAR-019); the sample's Book.md is compiled once. The export runs through
// `runExport` with a fake host. New fields are read by their expected names
// (red until the code). Measured 2026-11-03 (scratch probes `bn/`).
// Source of truth: docs/user-stories/US-028-image-fit.md.
import {afterAll, describe, expect, it} from 'vitest';
import type {CompileResult} from '../../src/core/compile';
import type {Warning} from '../../src/core/emit';
import {createTypstCompiler} from '../../src/plugin/compiler';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  convertBook,
  type BookOptions,
} from '../support/book';
import {LoopbackWorker} from '../support/fake-worker';
import {readPdfPages} from '../support/pdf';
import {disposeWorld, generatedNote, worldFacts} from '../support/settle';
import {readFileSync} from 'node:fs';

afterAll(() => disposeWorld());

const wasm = new Uint8Array(
  readFileSync(
    'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
  ),
);
/** A real worker that counts the compiles posted to it (US-028 AC-19, AC-21). */
class CountingWorker extends LoopbackWorker {
  compiles = 0;
  /** An `init` was posted: a compile worker (the word-gap scan has none). */
  inits = 0;
  override postMessage(message: unknown): void {
    const type = (message as {type?: string}).type;
    if (type === 'compile') this.compiles++;
    if (type === 'init') this.inits++;
    super.postMessage(message);
  }
}

/**
 * A compiler of its own per test (a panic was seen after many big compiles
 * in one instance, #107), with the workers it started.
 */
const freshCompiler = () => {
  const workers: CountingWorker[] = [];
  const compiler = createTypstCompiler({
    createWorker: () => {
      const worker = new CountingWorker();
      workers.push(worker);
      return worker;
    },
    compilerWasm: async () => wasm,
  });
  return {compiler, workers};
};

const NO_CONVERGE =
  '#context if query(<m>).len() == 0 [#metadata(none) <m>]\nHello';

class Host implements RunExportHost {
  readonly notices: string[] = [];
  readonly text = new Map<string, string>();
  readonly bytes = new Map<string, Uint8Array>();
  notice(text: string): void {
    this.notices.push(text);
  }
  async writeExportFile(path: string, text: string): Promise<void> {
    this.text.set(path, text);
  }
  async writeExportBytes(path: string, data: Uint8Array): Promise<void> {
    this.bytes.set(path, data);
  }
  async writeVaultFile(): Promise<void> {}
}

/** What an export of `source` with `options` wrote and reported. */
interface Exported {
  typ: string;
  pages: ReturnType<typeof readPdfPages>;
  report: string;
  /** The compiles posted to the export's workers (AC-21: counted). */
  compiles: number;
  /**
   * The compile workers the export started, and how often each was
   * terminated (the word-gap scan's own worker, US-034, is not counted).
   */
  workers: number[];
  files: Record<string, Uint8Array>;
}

/**
 * Converts `source` with `options` (`extra.images.minScale`), exports it
 * through `runExport` with the real compiler, and hands the run the same
 * note at 100 as its fallback, as the export command does (AC-16).
 */
async function exportBook(
  source: string,
  options: BookOptions,
  more: Record<string, unknown> = {},
): Promise<Exported> {
  const result = await convertBook(source, options);
  const extra = (options.extra ?? {}) as Record<string, unknown>;
  const at100 = await convertBook(source, {
    ...options,
    extra: {...extra, images: {minScale: 100}},
  });
  const {compiler, workers} = freshCompiler();
  const host = new Host();
  try {
    await runExport({
      noteName: 'Rules',
      source: {path: 'Sample/Rules.md', inVault: true},
      typ: result.typ,
      warnings: result.warnings as Warning[],
      uses: result.assets,
      fixedImages: result.images,
      readAsset: async (from: string) => BOOK_IMAGES[from] as Uint8Array,
      template: null,
      exportDir: '/out',
      settings: {...DEFAULT_WARNING_SETTINGS},
      host,
      compiler,
      fonts: [...BOOK_FONTS],
      lock: createExportLock(),
      fallback: async () => ({
        typ: at100.typ,
        warnings: at100.warnings,
        images: at100.images,
        uses: at100.assets,
      }),
      ...more,
    } as RunExportOptions);
  } finally {
    compiler.dispose();
  }
  const files: Record<string, Uint8Array> = {};
  for (const use of result.assets) {
    files[use.to] = BOOK_IMAGES[use.from] as Uint8Array;
  }
  const pdf = host.bytes.get('/out/Rules.pdf');
  return {
    typ: host.text.get('/out/Rules.typ') ?? '',
    pages: pdf === undefined ? [] : readPdfPages(pdf),
    report: host.text.get('/out/export-warnings.md') ?? '',
    compiles: workers.reduce((sum, w) => sum + w.compiles, 0),
    workers: workers.filter((w) => w.inits > 0).map((w) => w.terminated),
    files,
  };
}

/** Every decision of a settled result wants what it got (AC-15 step 2). */
const atFixedPoint = (decisions: Record<string, unknown>[]): boolean =>
  decisions.every(
    (d) =>
      d.want === d.d &&
      typeof d.r === 'number' &&
      typeof d.wr === 'number' &&
      Math.abs(d.r - d.wr) <= 0.001,
  );

const fit = (minScale: number, more: Record<string, unknown> = {}) =>
  ({extra: {images: {minScale}, ...more}}) satisfies BookOptions;

// SCAR-030: 0.02 to 0.73 s per test under a full integration run (2026-11-03)
describe('US-028 AC-18 the test readers (SCAR-028)', {timeout: 30_000}, () => {
  it("US-028 AC-14: worldFacts reads Typst's non-convergence and a font warning (known inputs, measured)", async () => {
    const off = await worldFacts(NO_CONVERGE);
    expect(off.settled).toBe(false);
    expect(off.diagnostics.join('\n')).toContain(
      'layout did not converge within 5 attempts',
    );
    const font = await worldFacts('#text(font: "Nope")[x]');
    expect(font.settled).toBe(true);
    expect(font.diagnostics.join('\n')).toContain('unknown font family: nope');
    expect((await worldFacts('Hello')).diagnostics).toEqual([]);
  });

  it('US-028 AC-18: generatedNote is the same for a seed, a chapter every 10 images, 1 to 7 fillers before each image', () => {
    const note = generatedNote(1, 20);
    expect(generatedNote(1, 20)).toBe(note);
    expect(generatedNote(2, 20)).not.toBe(note);
    expect(note.match(/^# Chapter \d+$/gm)).toEqual([
      '# Chapter 1',
      '# Chapter 2',
    ]);
    const images = note.match(/^!\[\]\(assets\/(map|wide|tall)\.png\)$/gm);
    expect(images).toHaveLength(20);
    // every kind is drawn
    for (const kind of ['map', 'wide', 'tall']) {
      expect(note, kind).toContain(`assets/${kind}.png`);
    }
    for (let i = 0; i < 20; i++) {
      const count = note
        .split('\n')
        .filter((l) => l.startsWith(`S${i} `)).length;
      expect(count, `S${i}`).toBeGreaterThanOrEqual(1);
      expect(count, `S${i}`).toBeLessThanOrEqual(7);
    }
  });

  it('US-028 AC-18 guard (measured): a generated note of 60 images does not settle in one compile at 70 and settles at 100', async () => {
    for (const minScale of [70, 100]) {
      const result = await convertBook(generatedNote(1, 60), fit(minScale));
      const files: Record<string, Uint8Array> = {};
      for (const use of result.assets) {
        files[use.to] = BOOK_IMAGES[use.from] as Uint8Array;
      }
      expect((await worldFacts(result.typ, files)).settled, `${minScale}`).toBe(
        minScale === 100,
      );
    }
  });
});

describe(
  'US-028 AC-14 the compiler service says whether Typst settled',
  // SCAR-030: 0.05 s under a full integration run (2026-11-03)
  {timeout: 30_000},
  () => {
    const settledOf = (r: CompileResult) =>
      (r as unknown as {settled?: boolean}).settled;

    it('US-028 AC-14: settled false for a document that never settles, true for one that does', async () => {
      const {compiler} = freshCompiler();
      try {
        const off = await compiler.compile({
          file: 'main.typ',
          source: NO_CONVERGE,
          files: {},
          fonts: [...BOOK_FONTS],
        });
        expect(off.ok).toBe(true);
        expect(settledOf(off)).toBe(false);
        const on = await compiler.compile({
          file: 'main.typ',
          source: 'Hello',
          files: {},
          fonts: [...BOOK_FONTS],
        });
        expect(settledOf(on)).toBe(true);
      } finally {
        compiler.dispose();
      }
    });
  },
);

describe(
  'US-028 AC-15, AC-17 generated notes settle through the export',
  // SCAR-030: 0.34 to 1.42 s per test under a full integration run (2026-11-03)
  {timeout: 60_000},
  () => {
    // AC-15's examples (measured with the seeded helper of the probe)
    for (const [seed, more, compiles] of [
      [1, {}, 4],
      [3, {}, 6],
      [1, {breakBefore: {h1: 'right'}}, 2],
    ] as const) {
      it(`US-028 AC-15: seed ${seed}, 60 images, ${JSON.stringify(more)}: settles at compile ${compiles}; the written .typ settles alone at a fixed point`, async () => {
        const run = await exportBook(generatedNote(seed, 60), fit(70, more));
        expect(run.compiles).toBe(compiles);
        // AC-19: one worker for the export, terminated once at its end
        expect(run.workers).toEqual([1]);
        expect(run.report).not.toContain('LAYOUT_NOT_SETTLED');
        expect(run.report).not.toContain('IMAGE_FIT_OFF');
        expect(run.typ).toContain('#fit-flow(');
        const facts = await worldFacts(run.typ, run.files);
        expect(facts.settled).toBe(true);
        expect(facts.decisions).toHaveLength(60);
        expect(atFixedPoint(facts.decisions)).toBe(true);
        // SCAR-015: the content is there
        const all = run.pages.map((p) => p.text).join(' ');
        expect(all).toContain('S0 ');
        expect(all).toContain('End 1');
        expect(run.pages.filter((p) => p.hasImage).length).toBeGreaterThan(10);
      });
    }

    it('US-028 AC-17 (rule 7): two exports of the same note write the same .typ', async () => {
      const a = await exportBook(generatedNote(2, 30), fit(70));
      const b = await exportBook(generatedNote(2, 30), fit(70));
      expect(b.typ).toBe(a.typ);
    });
  },
);

describe(
  'US-028 AC-16 the fallback with the real compiler',
  // SCAR-030: 0.47 s under a full integration run (2026-11-03)
  {timeout: 60_000},
  () => {
    it('US-028 AC-16: with the limit 2, seed 3 falls back: the note at 100 is written, settles, and IMAGE_FIT_OFF is reported', async () => {
      const run = await exportBook(generatedNote(3, 60), fit(70), {
        fitCompileLimit: 2,
      });
      expect(run.compiles).toBe(3);
      // AC-19: the fallback runs in the loop's worker
      expect(run.workers).toEqual([1]);
      expect(run.typ).not.toContain('fit-flow');
      expect(run.report).toContain('IMAGE_FIT_OFF');
      expect(run.report).not.toContain('LAYOUT_NOT_SETTLED');
      expect((await worldFacts(run.typ, run.files)).settled).toBe(true);
      expect(run.pages.map((p) => p.text).join(' ')).toContain('End 1');
    });
  },
);

describe(
  'US-028 AC-18 the settings ranges (SCAR-019)',
  // SCAR-030: 0.12 to 0.47 s per case under a full integration run (2026-11-03)
  {timeout: 60_000},
  () => {
    for (const minScale of [10, 50, 70, 99]) {
      for (const facingPages of [true, false]) {
        for (const breaks of [{}, {breakBefore: {h1: 'right'}}]) {
          it(`US-028 AC-18: minScale ${minScale}, facing ${facingPages}, ${JSON.stringify(breaks)}: the written .typ settles alone; IMAGE_FIT_OFF exactly when it has no fit-flow`, async () => {
            const run = await exportBook(generatedNote(2, 20), {
              facingPages,
              ...fit(minScale, breaks),
            });
            expect(run.compiles).toBeLessThanOrEqual(31);
            expect(run.workers).toEqual([1]);
            const facts = await worldFacts(run.typ, run.files);
            expect(facts.settled).toBe(true);
            const fellBack = !run.typ.includes('#fit-flow(');
            expect(run.report.includes('IMAGE_FIT_OFF')).toBe(fellBack);
            if (!fellBack) expect(atFixedPoint(facts.decisions)).toBe(true);
          });
        }
      }
    }
  },
);

describe(
  'US-028 AC-19, AC-21 longer notes settle in one worker (amendment of 2026-12-03)',
  // SCAR-030: 7.4 to 19.2 s per test under three full integration runs
  // (2026-12-03, one worker per export); about 3 times the slowest
  {timeout: 60_000},
  () => {
    // AC-21: generated notes of 200 images, A5, facing pages, 70 (measured
    // 2026-12-03, scratch sweep): seeds 1, 2, 3 settle seeded at 14, 12, 17
    for (const [seed, compiles] of [
      [1, 14],
      [2, 12],
      [3, 17],
    ] as const) {
      it(`US-028 AC-21: seed ${seed}, 200 images: settles at compile ${compiles} (over the old limit 8), all in one worker, terminated once; no fallback, no unsettled image`, async () => {
        const run = await exportBook(generatedNote(seed, 200), fit(70));
        expect(run.compiles).toBe(compiles);
        expect(run.workers).toEqual([1]);
        expect(run.report).not.toContain('IMAGE_FIT_OFF');
        expect(run.report).not.toContain('IMAGE_FIT_UNSETTLED');
        expect(run.report).not.toContain('LAYOUT_NOT_SETTLED');
        const facts = await worldFacts(run.typ, run.files);
        expect(facts.settled).toBe(true);
        expect(facts.decisions).toHaveLength(200);
        expect(atFixedPoint(facts.decisions)).toBe(true);
        expect(run.pages.map((p) => p.text).join(' ')).toContain('End 1');
      });
    }
  },
);

describe('#43: explicitly sized images with image fitting off', () => {
  const opening = 'Opening paragraph.\n\n';
  const nested = (image: string) =>
    `${opening}> [!note] Outer\n>\n> > [!note] Inner\n> >\n> > ${image}`;

  it('caps an oversized body image at the same width as the unsized image and reports the print resolution there', async () => {
    const control = await exportBook(`${opening}![[wide.png]]`, fit(100));
    const sized = await exportBook(`${opening}![[wide.png|800]]`, fit(100), {
      minDpi: 300,
    });
    const [natural] = control.pages.flatMap((page) => page.images);
    const images = sized.pages.flatMap((page) => page.images);
    expect(images).toHaveLength(1);
    expect(images[0]?.width).toBeCloseTo(natural?.width ?? 0, 2);
    expect(images[0]?.width).toBeCloseTo(320.31, 1);
    expect(sized.report).toMatch(
      /\| IMAGE_WIDTH_CAPPED \| .*wide\.png.*600(?:\.0)? pt.*320(?:\.3\d?)? pt.* \| 3 \|/,
    );
    expect(sized.report).toContain('| IMAGE_WIDTH_CAPPED | 1 |');
    expect(sized.report).toContain(
      '"assets/wide.png": 180 dpi at 113.0 mm (min 300)',
    );
    expect(control.report).not.toContain('IMAGE_WIDTH_CAPPED');
  });

  it('scales both dimensions of a captioned frame inside a nested callout', async () => {
    const run = await exportBook(
      nested('![[wide.png|800x200|Chart of the coast]]'),
      fit(100),
    );
    expect(run.pages).toHaveLength(1);
    const page = run.pages[0];
    expect(page?.text).toContain('Chart of the coast');
    expect(page?.images).toHaveLength(1);
    expect(page?.clip?.width).toBeCloseTo(288.31, 1);
    expect(page?.clip?.height).toBeCloseTo(72.08, 1);
    expect(run.report).toMatch(
      /\| IMAGE_WIDTH_CAPPED \| .*wide\.png.* \| 7 \|/,
    );
  });

  it('keeps an explicit width that fits and reports no cap', async () => {
    const run = await exportBook(nested('![[wide.png|200]]'), fit(100));
    const images = run.pages.flatMap((page) => page.images);
    expect(images).toHaveLength(1);
    expect(images[0]?.width).toBeCloseTo(150, 2);
    expect(run.report).not.toContain('IMAGE_WIDTH_CAPPED');
  });

  it('reports the capped image from the retained image-fit fallback only', async () => {
    const source = `${opening}![[wide.png|800]]`;
    const fitting = await convertBook(source, fit(70));
    // Force only the fitting pass to be unsettled, then use the real 100% conversion.
    const run = await exportBook(source, fit(70), {
      typ: `${fitting.typ}\n${NO_CONVERGE}`,
      fitCompileLimit: 1,
      minDpi: 150,
    });
    expect(run.compiles).toBe(2);
    expect(run.report).toContain('IMAGE_FIT_OFF');
    expect(run.report).not.toContain('LAYOUT_NOT_SETTLED');
    const images = run.pages.flatMap((page) => page.images);
    expect(images).toHaveLength(1);
    expect(images[0]?.width).toBeCloseTo(320.31, 1);
    expect(run.report).toContain('| IMAGE_WIDTH_CAPPED | 1 |');
    expect(run.report).toMatch(
      /\| IMAGE_WIDTH_CAPPED \| .*wide\.png.* \| 3 \|/,
    );
    expect(run.report).not.toContain('IMAGE_LOW_DPI');
  });
});

describe('RPG Publisher #44: keep the preceding paragraph with a callout', () => {
  const anchor = 'LanternAnchor stands beside the harbour.';
  const title = 'LanternBox';
  const fillerParagraph =
    'Filler words about the lantern by the harbour. '.repeat(5);
  const callout = (style = 'example', body = '> ![](assets/map.png)') =>
    `> [!${style}] ${title}\n${body}`;
  const source = (count: number, previous = anchor, box = callout()) =>
    [
      '# Book',
      ...Array<string>(count).fill(fillerParagraph),
      previous,
      box,
      'Next paragraph.',
    ].join('\n\n');
  const preset = (minScale = 70, keepWithPrevious?: boolean) => ({
    ...fit(minScale, {
      callouts: {
        example: keepWithPrevious === undefined ? {} : {keepWithPrevious},
      },
    }),
    facingPages: false,
  });
  const locate = (pages: Exported['pages']) => ({
    paragraph: pages.findIndex((page) => page.text.includes(anchor)),
    title: pages.findIndex((page) => page.text.includes(title)),
    images: pages.flatMap((page, index) =>
      page.images.map(({height}) => ({page: index, height})),
    ),
  });

  it('keeps the original page when shrinking the image is enough', async () => {
    const run = await exportBook(source(4), preset(70, true));
    expect(locate(run.pages)).toEqual({
      paragraph: 0,
      title: 0,
      images: [{page: 0, height: expect.closeTo(185.8, 1)}],
    });
  });

  it.each([70, 100])(
    'moves the paragraph, title and full-size image together at minScale %i',
    async (minScale) => {
      const run = await exportBook(source(5), preset(minScale, true));
      const {compiler} = freshCompiler();
      try {
        const rebuilt = await compiler.compile({
          file: 'Rules.typ',
          source: run.typ,
          files: run.files,
          fonts: [...BOOK_FONTS],
        });
        expect(rebuilt.ok).toBe(true);
        if (rebuilt.ok) {
          expect(locate(readPdfPages(rebuilt.pdf))).toEqual(locate(run.pages));
        }
      } finally {
        compiler.dispose();
      }

      expect(locate(run.pages)).toEqual({
        paragraph: 1,
        title: 1,
        images: [{page: 1, height: expect.closeTo(200, 1)}],
      });
      const text = run.pages[1]?.text ?? '';
      expect(text.indexOf(anchor)).toBeLessThan(text.indexOf(title));
      expect(run.report).not.toContain('KEEP_TOO_LONG');
    },
  );

  it.each([undefined, false])(
    'keeps the baseline layout with keepWithPrevious set to %s',
    async (enabled) => {
      const run = await exportBook(source(5), preset(70, enabled));
      // US-016 AC-14b (#116, owner D3): without the pair the paragraph still
      // stays behind on page 0 (the baseline of this test), but the box's
      // title now goes with its picture to page 1. Until #116 this expected
      // `title: 0`, the title alone at the foot of page 0, which AC-14b calls a
      // defect (changed at G4 of #116: the layout of this very input measured
      // `title: 1` once the title is bound to its picture).
      expect(locate(run.pages)).toEqual({
        paragraph: 0,
        title: 1,
        images: [{page: 1, height: expect.closeTo(200, 1)}],
      });
    },
  );

  it('keeps the callout and preceding paragraph together with facing pages', async () => {
    const options = {...preset(70, true), facingPages: true};
    const run = await exportBook(source(16), options, {facingPages: true});
    const {paragraph, title: titlePage, images} = locate(run.pages);
    expect(paragraph).toBeGreaterThanOrEqual(0);
    expect(paragraph).toBe(titlePage);
    expect(images).toEqual([{page: titlePage, height: expect.closeTo(200, 1)}]);
  });

  it('tries fitting with both keep options and retains the box keep for a pair that is too tall', async () => {
    const options = {
      ...fit(70, {callouts: {example: {keep: true, keepWithPrevious: true}}}),
      facingPages: false,
    };
    const fits = await exportBook(source(4), options);
    expect(locate(fits.pages)).toEqual({
      paragraph: 0,
      title: 0,
      images: [{page: 0, height: expect.closeTo(185.8, 1)}],
    });

    const longParagraph = `${anchor} ${fillerParagraph.repeat(9)}`;
    const oversized = await exportBook(source(0, longParagraph), options);
    const placement = locate(oversized.pages);
    expect(placement.paragraph).toBe(0);
    expect(placement.title).toBeGreaterThan(placement.paragraph);
    expect(placement.images).toEqual([
      {page: placement.title, height: expect.closeTo(200, 1)},
    ]);
    expect(oversized.report).toMatch(/\| KEEP_TOO_LONG \| [^\n]+ \| 3 \|/);
  });

  it('does not apply the option to another callout style', async () => {
    const note = source(5, anchor, callout('note'));
    const control = await exportBook(note, preset());
    const optedIn = await exportBook(note, preset(70, true));
    expect(locate(optedIn.pages)).toEqual(locate(control.pages));
    expect(locate(control.pages).images).toHaveLength(1);
  });

  it.each([
    ['heading', '### Intervening heading'],
    ['list', '- Intervening item'],
    ['quote', '> Intervening quote'],
    ['explicit break', '```o2t-break\npage\n```'],
  ])(
    'does not pull a paragraph across an intervening %s',
    async (_label, block) => {
      const note = source(5, `${anchor}\n\n${block}`);
      const control = await exportBook(note, preset());
      const optedIn = await exportBook(note, preset(70, true));
      expect(locate(optedIn.pages)).toEqual(locate(control.pages));
      expect(locate(control.pages).images).toHaveLength(1);
    },
  );

  it('preserves every part of an oversized callout and reports its source line', async () => {
    const body = Array.from(
      {length: 5},
      (_, index) => `> ![](assets/map.png)\n>\n> LanternPart${index}.\n>`,
    ).join('\n');
    const run = await exportBook(
      source(0, anchor, callout('example', body)),
      preset(100, true),
    );
    const text = run.pages.map((page) => page.text).join(' ');
    expect(text).toContain(anchor);
    expect(text).toContain(title);
    for (let index = 0; index < 5; index++) {
      expect(text).toContain(`LanternPart${index}.`);
    }
    expect(locate(run.pages).images).toHaveLength(5);
    expect(run.report).toMatch(/\| KEEP_TOO_LONG \| [^\n]+ \| [35] \|/);
  });
});
