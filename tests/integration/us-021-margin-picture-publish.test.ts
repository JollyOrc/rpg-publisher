// US-021 AC-8 (#99): a callout margin picture through Publish Game — copied
// into the exported Typst folder of each preset, drawn in the PDF at the
// height of its lines, and drawn again by a fresh compile of that folder; and
// a picture that is missing, reported once per style and drawn as a box
// without it. Invented book (Lantern Coast), generated picture.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import {join, sep} from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {readPdfPages} from '../../parts/book/tests/support/pdf';
import {
  PT,
  lineHeight,
  pictures,
  ratioPng,
  type Picture,
} from '../../parts/book/tests/support/rpgp-us-021-margin-picture';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {presetText} from '../support/decorated-book';
import {publishRig} from '../support/publish-rig';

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

const PRESETS = [
  {preset: 'A5 Lantern Print', facing: true},
  {preset: 'A4 Lantern Screen', facing: false},
];
/** The picture's vault path, beside the notes' folder. */
const PICTURE = 'Icons/Lantern Rune.png';
const RATIO = 0.75;
const NOTES = {
  'Lantern Coast Book': '![[1 Harbour]]\n',
  '1 Harbour':
    '# Harbour\n\nThe harbour bell rings.\n\n> [!note] Tide watch\n> Keep the east lantern lit.\n\n> [!note] Night watch\n> Bar the gate.\n',
};

/** The Lantern Coast preset with the `note` callout showing `PICTURE`. */
const withPicture = (facing: boolean): string =>
  presetText(facing, false).replace(
    /---\n$/,
    `callouts:\n  note: {marginIcon: "${PICTURE}", marginIconLines: 3, font: {size: 10}}\n---\n`,
  );

interface Output {
  pdf: Uint8Array;
  typ: string;
  files: Record<string, Uint8Array>;
  warnings: string;
}

/** Publishes the book; `present` writes the picture into the vault. */
async function publish(present: boolean): Promise<Record<string, Output>> {
  const rig = await publishRig({
    prepareVault: (root) => {
      for (const [name, text] of Object.entries(NOTES))
        writeFileSync(join(root, `${name}.md`), text);
      if (present) {
        const folder = join(root, 'Icons');
        mkdirSync(folder, {recursive: true});
        writeFileSync(join(root, PICTURE), ratioPng(RATIO));
      }
      for (const {preset, facing} of PRESETS)
        writeFileSync(
          join(root, PRESETS_FOLDER, `${preset}.md`),
          withPicture(facing),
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

/** The pictures of the book's shape: width : height = RATIO. */
const drawn = (pdf: Uint8Array): (Picture & {page: number})[] =>
  pictures(pdf).flatMap((list, page) =>
    list
      .filter((p) => Math.abs(p.width / p.height - RATIO) < 0.02)
      .map((p) => ({...p, page})),
  );
const rows = (warnings: string): string[] =>
  warnings.match(/^\| [A-Z_]+ \| \d+ \|$/gm) ?? [];

let found: Record<string, Output>;
let missing: Record<string, Output>;
// Measured 2026-12-19 against a scratch prototype of the feature: both
// publishes of this book take about 3 s alone and the whole file 4 s; the
// combined US-021 test runs three heavier publishes in 300 s. 120 s leaves
// 30 times that for a busy machine (SCAR-030).
beforeAll(async () => {
  found = await publish(true);
  missing = await publish(false);
}, 120_000);

describe.each(PRESETS)(
  'US-021 AC-8 a margin picture in Publish Game, $preset',
  ({preset}) => {
    it('AC-8: the picture is copied once into the exported Typst folder and named by its Typst', () => {
      const {files, typ} = found[preset]!;
      const names = Object.keys(files);
      expect(names).toHaveLength(1);
      expect(names[0]).toMatch(/Lantern[ _]Rune\.png$/);
      expect(typ).toContain(names[0]!);
      expect(rows(found[preset]!.warnings)).not.toContain(
        '| CALLOUT_MARGIN_ICON_MISSING | 1 |',
      );
    });

    it('AC-8: each of the two boxes has the picture, 3 lines high, with its own ratio', () => {
      const all = drawn(found[preset]!.pdf);
      expect(all).toHaveLength(2);
      for (const pic of all) {
        expect(Math.abs(pic.height - lineHeight(3))).toBeLessThan(0.1 * PT);
        expect(Math.abs(pic.width / pic.height - RATIO)).toBeLessThan(0.01);
      }
      const pages = readPdfPages(found[preset]!.pdf);
      for (const title of ['Tide watch', 'Night watch']) {
        const page = pages.findIndex((p) => p.text.includes(title));
        const run = pages[page]!.runs.find((r) => r.text.includes(title))!;
        const pic = all.find(
          (p) => p.page === page && Math.abs(p.top - (run.top - 6.45)) < 1,
        );
        expect(pic, title).toBeDefined();
      }
    });

    it('AC-8 (SCAR-046): a fresh compile of the exported folder draws the same pictures', async () => {
      const {typ, files, pdf} = found[preset]!;
      const done = await compiler.compile({
        file: 'main.typ',
        source: typ,
        files,
        fonts: FONTS,
      });
      if (!done.ok) throw new Error(done.error);
      expect(drawn(pdf)).toHaveLength(2);
      expect(drawn(done.pdf)).toEqual(drawn(pdf));
      expect(readPdfPages(done.pdf).map((p) => p.text)).toEqual(
        readPdfPages(pdf).map((p) => p.text),
      );
    }, 60_000);

    it('AC-8: a picture that is missing warns once, the box is drawn without it, and nothing is copied', () => {
      const {warnings, pdf, files} = missing[preset]!;
      expect(rows(warnings).filter((r) => r.includes('MARGIN_ICON'))).toEqual([
        '| CALLOUT_MARGIN_ICON_MISSING | 1 |',
      ]);
      expect(warnings).toContain(
        `Margin icon "${PICTURE}" of callout style "note" was not found; the box is drawn without it`,
      );
      expect(files).toEqual({});
      expect(drawn(pdf)).toEqual([]);
      const text = readPdfPages(pdf)
        .map((p) => p.text)
        .join(' ');
      expect(text).toContain('Tide watch');
      expect(text).toContain('Bar the gate.');
    });
  },
);
