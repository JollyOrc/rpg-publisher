// RPG Publisher US-021 (#49, #101, first step) AC-10 — the size and the place
// of the chapter picture through the routes the Book PDF tests do not take:
// the Book preview's request, Publish Game (Compile, then Book's publish
// export) and the exported Typst folder of that publish compiled again
// (SCAR-046). The presets set `page.marginaliaPictureLines: 3` and
// `page.marginaliaAlign: right` through the real chain (SCAR-037): the A5
// print preset has a 30 mm bottom margin (3 lines fit: 29.5 pt), the A4 screen
// preset 22 mm (D = 24.6 pt: the picture is shrunk to 2.5 lines and
// `MARGINALIA_PICTURE_SHRUNK` is reported once per declaration, naming the
// preset). The same book without the two keys is the control. Red until #101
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
  drawnHeight,
  linesThatFit,
  roomD,
} from '../../parts/book/tests/support/rpgp-issue-101-measures';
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
 * Time limits in ms, from the measurement of G3 (2026-12-21, SCAR-030): the
 * two publishes of `beforeAll` took under 5 s alone (the whole file 5.3 s) and 48.6 s with
 * the machine busy (load average 10 on 8 cores); one preview test 2.4 s there.
 * A limit is at least 3.5 times the slower time.
 */
const PREVIEW_LIMIT = 60_000;
const PUBLISH_LIMIT = 180_000;

/** Bottom margins in mm: 3 lines fit at 30, not at 22. */
const PRESETS = [
  {preset: 'A5 Lantern Print', facing: true, bottom: 30},
  {preset: 'A4 Lantern Screen', facing: false, bottom: 22},
];
const OUTSIDE_MM = 18;
const mm = (n: number): number => (n * 72) / 25.4;

const presetText = (
  facing: boolean,
  bottom: number,
  marginalia = true,
): string =>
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
    ...(marginalia
      ? ['  marginaliaPictureLines: 3', '  marginaliaAlign: right']
      : []),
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

/** Publishes the book with the presets; `marginalia` sets the two keys. */
async function publish(marginalia: boolean): Promise<Record<string, Output>> {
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
          presetText(facing, bottom, marginalia),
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
  marginalia = true,
): Promise<{pages: PdfPage[]; warnings: number}> {
  const {deps} = await previewRig(
    presetText(facing, bottom, marginalia),
    oneNote(),
  );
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

/** What a reader sees of each page, to compare two routes. */
const seen = (pages: PdfPage[]) =>
  pages.map(({footer, footerRuns, footerImages}) => ({
    footer,
    footerRuns,
    footerImages,
  }));
const withPicture = (pages: PdfPage[]) =>
  pages.filter((p) => p.footerImages.length > 0);

let published: Record<string, Output>;
let plain: Record<string, Output>;
beforeAll(async () => {
  published = await publish(true);
  plain = await publish(false);
}, PUBLISH_LIMIT);

describe.each(PRESETS)(
  'RPG Publisher #101 Publish Game: $preset',
  ({preset, facing, bottom}) => {
    const pages = () => readPdfPages(published[preset]!.pdf);

    it('AC-10: the chapter pictures are 3 lines high (or shrunk to D), narrower or wider by their own shape, on the folio’s baseline', () => {
      const pictured = withPicture(pages());
      expect(pictured.length, 'chapters with a picture').toBeGreaterThan(2);
      for (const page of pictured) {
        expect(page.footerImages).toHaveLength(1);
        const image = page.footerImages[0]!;
        const run = page.footerRuns.find((r) => /^\d+$/.test(r.text.trim()))!;
        expect(image.bottom - image.top).toBeCloseTo(drawnHeight(3, bottom), 1);
        expect(image.bottom).toBeCloseTo(run.top, 1);
        expect(
          (image.right - image.left) / (image.bottom - image.top),
        ).toBeCloseTo(3 / 2, 2);
      }
    });

    it('AC-10: `right` stands at the outer text edge on single pages, beside the folio on facing pages', () => {
      for (const [i, page] of pages().entries()) {
        if (page.footerImages.length === 0) continue;
        const image = page.footerImages[0]!;
        const run = page.footerRuns.find((r) => /^\d+$/.test(r.text.trim()))!;
        // The carried Harbour row ends in “ east”, after its picture.
        // Typst 0.14.2 measures that suffix at 16.74 pt in Libertinus Serif at 9 pt.
        const suffix = page.footerRuns.find((r) => r.text.trim() === 'east');
        const right = image.right + (suffix === undefined ? 0 : 16.74);
        if (!facing) expect(right).toBeCloseTo(page.width - mm(OUTSIDE_MM), 0);
        else if (i % 2 === 0) expect(run.x - right).toBeCloseTo(9, 0);
      }
    });

    it('AC-10: the shrunk picture is reported once per declaration, naming the preset, only where 3 lines do not fit', () => {
      const rows = [
        ...published[preset]!.warnings.matchAll(
          /\| MARGINALIA_PICTURE_SHRUNK \| (.*) \| (\d+) \|/g,
        ),
      ];
      const fits = roomD(bottom) >= 29.46;
      expect(rows).toHaveLength(fits ? 0 : 2);
      for (const row of rows) {
        const lines = linesThatFit(roomD(bottom));
        expect(row[1]).toBe(
          `The chapter marginalia picture is set to 3 lines (page.marginaliaPictureLines of preset "${preset}") but only ${lines.toFixed(1)} lines fit between the page number and the text; it is printed at ${lines.toFixed(1)} lines`,
        );
      }
    });

    it(
      'AC-10 (SCAR-046): the exported Typst folder compiled again and the Book preview show the same footers',
      async () => {
        const shown = seen(pages());
        const {typ, files} = published[preset]!;
        const done = await compiler.compile({
          file: 'main.typ',
          source: typ,
          files,
          fonts: FONTS,
        });
        if (!done.ok) throw new Error(done.error);
        expect(seen(readPdfPages(done.pdf))).toEqual(shown);
        const {pages: previewed} = await preview(facing, bottom);
        expect(seen(previewed)).toEqual(shown);
      },
      PREVIEW_LIMIT,
    );

    it('AC-10: without the two keys the pictures are 2 lines high, beside the folio, as the default says', () => {
      const pictured = withPicture(readPdfPages(plain[preset]!.pdf));
      expect(pictured.length).toBeGreaterThan(2);
      for (const page of pictured) {
        const image = page.footerImages[0]!;
        expect(image.bottom - image.top).toBeCloseTo(drawnHeight(2, bottom), 1);
      }
      expect(plain[preset]!.warnings).not.toContain(
        'MARGINALIA_PICTURE_SHRUNK',
      );
    });
  },
);

describe('RPG Publisher #101 Book preview', () => {
  it(
    'AC-10: the preview of a book with the keys draws its pictures 3 lines high, or D high where 3 lines do not fit',
    async () => {
      const {pages} = await preview(false, 22);
      const pictured = withPicture(pages);
      expect(pictured.length).toBeGreaterThan(2);
      for (const page of pictured)
        expect(
          page.footerImages[0]!.bottom - page.footerImages[0]!.top,
        ).toBeCloseTo(roomD(22), 1);
    },
    PREVIEW_LIMIT,
  );

  it(
    'AC-10 (G3 F10): the count the preview shows after its compile is two higher with the keys, whose 3 lines do not fit at 22 mm, than without them (read as the plugin reads it)',
    async () => {
      const withKeys = await preview(false, 22);
      const without = await preview(false, 22, false);
      // The Harbour property and the Watch comment are two declarations.
      expect(withKeys.warnings).toBe(without.warnings + 2);
    },
    PREVIEW_LIMIT,
  );

  it(
    'AC-10 control (G3 F10): where 3 lines fit (30 mm) the count is the same with and without the keys',
    async () => {
      const withKeys = await preview(false, 30);
      const without = await preview(false, 30, false);
      expect(withKeys.warnings).toBe(without.warnings);
    },
    PREVIEW_LIMIT,
  );
});
