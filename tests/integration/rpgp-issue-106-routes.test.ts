// RPG Publisher US-021 (#49, #106) AC-11 — the vertical alignment of the
// chapter picture through the routes the Book PDF tests do not take: the Book
// preview's request, Publish Game (Compile, then Book's publish export) and the
// exported Typst folder of that publish compiled again (SCAR-046). The presets
// set `page.marginaliaPictureLines: 3`, `page.marginaliaAlign: right` and
// `page.rowVerticalAlign: top` through the real chain (SCAR-037): the A5 print
// preset has a 14 mm bottom margin (+ 3 mm bleed = 17 mm in Typst: 3 lines
// reach only 1.9 lines above the line 3 mm inside the trim edge, so the picture
// is shrunk and `MARGINALIA_PICTURE_SHRUNK` names the lower side and the
// preset), the A4 screen preset 22 mm without bleed (3 lines fit: the picture
// stands with its top at the capitals' top and nothing is reported). The same
// book with the lines key and not the alignment is the control (`bottom`: the
// picture's foot on the baseline, AC-10's upper-side message). Red until #106
// is implemented (G2, 2026-12-21); the controls pass today. Invented text only
// (SCAR-035); generous limits (SCAR-030); each publish has its own temporary
// folder (SCAR-047).
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, sep} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {createPreviewController} from '../../parts/book/src/plugin/preview/controller';
import {preparePreview} from '../../parts/book/src/plugin/preview/request';
import {previewRig, RIG_NOTE} from '../../parts/book/tests/support/book-rig';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {
  drawn,
  fitLines,
  lowerShrunkText,
  reach,
  roomD,
  linesThatFit,
  shrunkText,
  type RowAlign,
} from '../../parts/book/tests/support/rpgp-issue-106-measures';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {
  PICTURE,
  START,
  chapters,
  oneNote,
  pictureBytes,
} from '../support/decorated-book';
import {publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

/**
 * Time limits in ms, from the measurement of #101's G3 of the same file shape
 * (2026-12-21, SCAR-030): the two publishes of `beforeAll` took under 5 s alone
 * and 48.6 s with the machine busy; one preview test 2.4 s there. A limit is at
 * least 3.5 times the slower time.
 */
const PREVIEW_LIMIT = 60_000;
const PUBLISH_LIMIT = 180_000;

/** Bottom margins in mm (before bleed): 3 lines fit above the trim edge under `top` at 22, not at 14. */
const PRESETS = [
  {preset: 'A5 Lantern Print', facing: true, bottom: 14, bleed: 3},
  {preset: 'A4 Lantern Screen', facing: false, bottom: 22, bleed: 0},
];
const OUTSIDE_MM = 18;
/** The Typst bottom margin of a preset: its margin and the bleed. */
const typstMargin = (bottom: number, bleed: number): number => bottom + bleed;

/** The keys the presets set: lines and place, and the alignment when `align`. */
const keysOf = (align: RowAlign | null): string[] => [
  '  marginaliaPictureLines: 3',
  '  marginaliaAlign: right',
  ...(align === null ? [] : [`  rowVerticalAlign: ${align}`]),
];

const presetText = (facing: boolean, bottom: number, keys: string[]): string =>
  [
    '---',
    'schemaVersion: 1',
    'page:',
    `  trimSize: ${facing ? 'A5' : 'A4'}`,
    `  facingPages: ${facing}`,
    `  bleed: ${facing ? 3 : 0}`,
    '  slug: 0',
    '  gutter: 0',
    '  folios: true',
    '  runningHeader: false',
    `  margins: {top: 18, bottom: ${bottom}, inside: 20, outside: ${OUTSIDE_MM}}`,
    ...keys,
    'entries:',
    '  statblock:',
    '    stats: [{key: might, label: Might}, {key: wits, label: Wits}]',
    '---',
    '',
  ].join('\n');

const FONTS = [
  'LibertinusSerif-Regular.otf',
  'LibertinusSerif-Bold.otf',
  'LibertinusSerif-Italic.otf',
  'LibertinusSerif-BoldItalic.otf',
  'DejaVuSansMono.ttf',
  'DejaVuSansMono-Bold.ttf',
].map((n) => new Uint8Array(readFileSync(join('parts/book/assets/fonts', n))));
const compiler = createTypstCompiler({
  createWorker: () => new LoopbackWorker(),
  compilerWasm: async () =>
    new Uint8Array(
      readFileSync(
        'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
      ),
    ),
});
afterAll(() => compiler.dispose());

interface Output {
  pdf: Uint8Array;
  typ: string;
  files: Record<string, Uint8Array>;
  warnings: string;
}

/** Publishes the book with the presets, which set `keys`. */
async function publish(keys: string[]): Promise<Record<string, Output>> {
  const rig = await publishRig({
    prepareVault: (root) => {
      for (const [name, text] of Object.entries({
        'Lantern Coast Book': START,
        ...chapters(true),
      }))
        writeFileSync(join(root, `${name}.md`), text);
      writeFileSync(join(root, PICTURE), pictureBytes());
      for (const {preset, facing, bottom} of PRESETS)
        writeFileSync(
          join(root, PRESETS_FOLDER, `${preset}.md`),
          presetText(facing, bottom, keys),
        );
    },
  });
  try {
    expect(await rig.publish()).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    return Object.fromEntries(
      PRESETS.map(({preset}) => {
        const folder = join(rig.release, '_build', 'book', preset);
        const files = Object.fromEntries(
          readdirSync(folder, {recursive: true})
            .map(String)
            .filter((path) => /\.(png|svg)$/.test(path))
            .map((path) => [
              path.split(sep).join('/'),
              new Uint8Array(readFileSync(join(folder, path))),
            ]),
        );
        const report = join(folder, 'export-warnings.md');
        return [
          preset,
          {
            pdf: new Uint8Array(
              readFileSync(
                join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
              ),
            ),
            typ: readFileSync(join(folder, 'Lantern Coast Book.typ'), 'utf8'),
            files,
            warnings: existsSync(report) ? readFileSync(report, 'utf8') : '',
          },
        ];
      }),
    );
  } finally {
    rig.dispose();
  }
}

/**
 * The pages the preview draws of the one-note book and the warning count it
 * shows once its compile is done: the preview controller runs the request of
 * `preparePreview` through the compiler and adds the facts of that compile to
 * the count, as the plugin does (controller.ts, "warnings: prepared.warnings +
 * …"). `preparePreview().warnings` alone is the count before the compile and
 * cannot see a warning that Typst reports (G3 F10, 2026-12-21).
 */
async function preview(
  facing: boolean,
  bottom: number,
  keys: string[],
): Promise<{pages: PdfPage[]; warnings: number}> {
  const {deps} = await previewRig(presetText(facing, bottom, keys), oneNote());
  const files = [RIG_NOTE, `Sample/${PICTURE}`];
  const prepared = {
    ...deps,
    vault: {
      files: () => files,
      readHead: async (_: string, length = 16) =>
        pictureBytes().subarray(0, length),
      readBytes: async () => pictureBytes(),
      readText: async () => null,
    },
  };
  const controller = createPreviewController({
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (handle) =>
      clearTimeout(handle as ReturnType<typeof setTimeout>),
    prepare: (path) =>
      preparePreview(prepared, path, {
        downsample: async () => null,
        bundledFonts: FONTS,
      }),
    compile: (request) => ({
      cancel: () => undefined,
      result: compiler.compile(request).then((done) => {
        if (!done.ok) return done;
        const pages = readPdfPages(done.pdf);
        return {
          ...done,
          pageCount: pages.length,
          pageSize: {width: pages[0]!.width, height: pages[0]!.height},
          document: pages,
        };
      }),
    }),
    onState: () => undefined,
  });
  try {
    controller.setNote(RIG_NOTE);
    await vi.waitFor(
      () => {
        if (controller.state.status === 'error')
          throw new Error(controller.state.error ?? 'preview failed');
        expect(controller.state.status).toBe('ready');
      },
      {timeout: PREVIEW_LIMIT, interval: 50},
    );
    const {warnings} = controller.state;
    if (warnings === null) throw new Error('the preview shows no count');
    return {pages: controller.state.pages!.document as PdfPage[], warnings};
  } finally {
    controller.dispose();
  }
}

const seen = (pages: PdfPage[]) =>
  pages.map(({footer, footerRuns, footerImages}) => ({
    footer,
    footerRuns,
    footerImages,
  }));
const withPicture = (pages: PdfPage[]) =>
  pages.filter((p) => p.footerImages.length > 0);

let top: Record<string, Output>;
let bottom: Record<string, Output>;
beforeAll(async () => {
  top = await publish(keysOf('top'));
  bottom = await publish(keysOf(null));
}, PUBLISH_LIMIT);

/** The baseline and the picture of a page of the published book. */
function standing(page: PdfPage) {
  const run = page.footerRuns.find((r) => /^\d+$/.test(r.text.trim()))!;
  const image = page.footerImages[0]!;
  return {
    height: image.bottom - image.top,
    above: run.top - image.top,
    below: image.bottom - run.top,
  };
}

describe.each(PRESETS)(
  'RPG Publisher #106 Publish Game: $preset',
  ({preset, facing, bottom: margin, bleed}) => {
    const typst = typstMargin(margin, bleed);
    const pages = (from: Record<string, Output>) =>
      readPdfPages(from[preset]!.pdf);

    it('AC-11: with `top` the chapter pictures stand with their top at the capitals’ top, 3 lines high or shrunk to the lower limit', () => {
      const pictured = withPicture(pages(top));
      expect(pictured.length, 'chapters with a picture').toBeGreaterThan(2);
      const height = drawn(3, 'top', typst, 10, bleed);
      for (const page of pictured) {
        expect(page.footerImages).toHaveLength(1);
        const seen = standing(page);
        expect(seen.height).toBeCloseTo(height, 1);
        expect(seen.above).toBeCloseTo(reach('top', height).above, 1);
        expect(seen.below).toBeCloseTo(reach('top', height).below, 1);
        const image = page.footerImages[0]!;
        expect((image.right - image.left) / seen.height).toBeCloseTo(3 / 2, 2);
      }
    });

    it('AC-11 control (SCAR-021): the text of the footer stays where `bottom` has it: every run and the picture’s x are those of the control', () => {
      const moved = pages(top);
      const base = pages(bottom);
      expect(moved).toHaveLength(base.length);
      // A picture of another height is of another width (aspect kept): 3 lines
      // are cut at another limit under `top` and `bottom` here, so the row is another width and its words stand
      // elsewhere (measured at G4: 458.14 against 465.39 pt on A4). The x of
      // the runs and of the picture is compared where the pictures are equally
      // high; the folio's place and every run's text, size and baseline always.
      const plain = (runs: PdfPage['footerRuns']) =>
        runs.map(({text, size, top}) => ({text, size, top}));
      const folio = (page: PdfPage) =>
        page.footerRuns.find((r) => /^\d+$/.test(r.text.trim()))!;
      for (const [i, page] of moved.entries()) {
        const was = base[i]!;
        const same =
          page.footerImages.length === was.footerImages.length &&
          page.footerImages.every(
            (p, k) =>
              Math.abs(
                p.bottom -
                  p.top -
                  (was.footerImages[k]!.bottom - was.footerImages[k]!.top),
              ) < 0.01,
          );
        if (same) {
          expect(page.footerRuns, `page ${i + 1}`).toEqual(was.footerRuns);
          expect(page.footerImages.map((p) => [p.left, p.right])).toEqual(
            was.footerImages.map((p) => [p.left, p.right]),
          );
        } else {
          expect(plain(page.footerRuns), `page ${i + 1}`).toEqual(
            plain(was.footerRuns),
          );
          expect(folio(page).x, `page ${i + 1}`).toBe(folio(was).x);
        }
      }
    });

    it('AC-11: the lower side’s warning is reported once per declaration where 3 lines do not fit above the trim edge, naming the alignment and the preset', () => {
      const rows = [
        ...top[preset]!.warnings.matchAll(
          /\| MARGINALIA_PICTURE_SHRUNK \| (.*) \| (\d+) \|/g,
        ),
      ];
      const fit = fitLines('top', typst, 10, bleed);
      const fits = drawn(3, 'top', typst, 10, bleed) >= 29.46;
      expect(rows).toHaveLength(fits ? 0 : 2);
      for (const row of rows)
        expect(row[1]).toBe(
          lowerShrunkText(3, fit, 'top', {kind: 'preset', name: preset}),
        );
    });

    it(
      'AC-11 (SCAR-046): the exported Typst folder compiled again and the Book preview show the same footers',
      async () => {
        const shown = seen(pages(top));
        // Not the footers of `bottom`: the picture stands by the rule first.
        const height = drawn(3, 'top', typst, 10, bleed);
        for (const page of withPicture(pages(top)))
          expect(standing(page).above).toBeCloseTo(
            reach('top', height).above,
            1,
          );
        const {typ, files} = top[preset]!;
        const done = await compiler.compile({
          file: 'main.typ',
          source: typ,
          files,
          fonts: FONTS,
        });
        if (!done.ok) throw new Error(done.error);
        expect(seen(readPdfPages(done.pdf))).toEqual(shown);
        const {pages: previewed} = await preview(facing, margin, keysOf('top'));
        expect(seen(previewed)).toEqual(shown);
      },
      PREVIEW_LIMIT,
    );

    it('AC-11 control (SCAR-027): without the alignment the pictures stand on the baseline, 3 lines or D high, and the message is AC-10’s upper side', () => {
      const pictured = withPicture(pages(bottom));
      expect(pictured.length).toBeGreaterThan(2);
      const height = drawn(3, 'bottom', typst, 10, bleed);
      for (const page of pictured) {
        const seen = standing(page);
        expect(seen.height).toBeCloseTo(height, 1);
        expect(seen.above).toBeCloseTo(height, 1);
        expect(seen.below).toBeCloseTo(0, 1);
      }
      const rows = [
        ...bottom[preset]!.warnings.matchAll(
          /\| MARGINALIA_PICTURE_SHRUNK \| (.*) \| (\d+) \|/g,
        ),
      ];
      expect(rows).toHaveLength(roomD(typst) >= 29.46 ? 0 : 2);
      for (const row of rows) {
        expect(row[1]).toBe(
          shrunkText(3, linesThatFit(roomD(typst)), {
            kind: 'preset',
            name: preset,
          }),
        );
        expect(row[1]).not.toContain('trim edge');
      }
    });
  },
);

describe('RPG Publisher #106 Book preview', () => {
  /** The warnings of one preview with `keys`: the count the plugin shows after its compile. */
  const count = async (facing: boolean, margin: number, keys: string[]) =>
    (await preview(facing, margin, keys)).warnings;

  it(
    'AC-11 (SCAR-046): the preview draws the picture with its top at the capitals’ top, as Publish Game does (A4 screen, 22 mm)',
    async () => {
      const {pages} = await preview(false, 22, keysOf('top'));
      const pictured = withPicture(pages);
      expect(pictured.length).toBeGreaterThan(2);
      for (const page of pictured) {
        const seen = standing(page);
        expect(seen.above).toBeCloseTo(reach('top', 29.466).above, 1);
        expect(seen.below).toBeCloseTo(reach('top', 29.466).below, 1);
      }
    },
    PREVIEW_LIMIT,
  );

  it(
    'AC-11 (G3 F10 of #101): the count after the compile counts the lower side’s warning, once per declaration: two more at 14 mm with `top` and the default 2 lines (which fit under `bottom`) than without the keys',
    async () => {
      const without = await count(true, 14, []);
      const withKeys = await count(true, 14, [
        '  marginaliaAlign: right',
        '  rowVerticalAlign: top',
      ]);
      // The Harbour property and the Watch comment are two declarations.
      expect(withKeys).toBe(without + 2);
    },
    PREVIEW_LIMIT,
  );

  it(
    'AC-11: where 3 lines fit above the trim edge (A4, 22 mm, `top`) the count is the same as without the keys; with `bottom` the same 3 lines do not fit under the text area (two more)',
    async () => {
      const without = await count(false, 22, []);
      expect(await count(false, 22, keysOf('top'))).toBe(without);
      expect(await count(false, 22, keysOf(null))).toBe(without + 2);
    },
    PREVIEW_LIMIT,
  );
});
