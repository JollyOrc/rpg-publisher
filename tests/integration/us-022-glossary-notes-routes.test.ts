// US-022 (#93) AC-5 (amended 2026-12-17 after G5): a glossary entry keeps its
// footnotes and drops its pictures, through every route that reads the book:
// Publish Game (Compile, then Book's publish export), the exported Typst
// compiled again (SCAR-046; the reader is Typst 0.14.2, SCAR-040) and the
// Book preview of the compiled note. The content is read from the PDF
// (SCAR-015): the footnote text stands on the page of the glossary entry, the
// marker after "move", the chapter's own footnote [^1] keeps its text, and no
// picture is drawn on the glossary page. One publish in a private temporary
// folder (SCAR-047, through the publish rig). SCAR-030: the file takes about
// 5 s; the limits (300 s for the publish, 120 s per case) are for a loaded
// machine.
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, sep} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {preparePreview} from '../../parts/book/src/plugin/preview/request';
import {previewRig, RIG_NOTE} from '../../parts/book/tests/support/book-rig';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {
  COMPILED_NOTE,
  PRESETS_FOLDER,
} from '../fixtures/lantern-coast/generate';
import {START, notes, presetText} from '../support/book-matter';
import {publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

const PRESETS = [
  {preset: 'A5 Lantern Print', facing: true},
  {preset: 'A4 Lantern Screen', facing: false},
];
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

// The entry holds a footnote and a picture; a chapter, written after the
// glossary, holds a footnote with the same label.
const GAMBIT_NOTE =
  '---\nglossary: true\n---\n# Gambit\n\nA move[^1] ![[lamp.png]] you may make.\n\n[^1]: Twice per round.\n';
// Long enough that the chapter's footnote is on a page of its own.
const TIDES_NOTE = `# Tides\n\n${Array.from({length: 40}, (_, i) => `Tide line ${i}.`).join('\n\n')}\n\nTides prose.[^1]\n\n[^1]: Spring tide only.\n`;
// A one-pixel PNG: the file exists in the vault, so a picture would be drawn.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

interface Output {
  pdf: Uint8Array;
  typ: string;
  files: Record<string, Uint8Array>;
}
interface Published {
  outputs: Record<string, Output>;
  compiled: string;
}

async function publish(): Promise<Published> {
  let vault = '';
  const rig = await publishRig({
    compileOptions: {normaliseHeadings: false},
    prepareVault: (root) => {
      vault = root;
      const all = {
        'Lantern Coast Book': START,
        ...notes(),
        Gambit: GAMBIT_NOTE,
        Tides: TIDES_NOTE,
      };
      for (const [name, text] of Object.entries(all))
        writeFileSync(join(root, `${name}.md`), text);
      writeFileSync(join(root, 'lamp.png'), PIXEL);
      for (const {preset, facing} of PRESETS)
        writeFileSync(
          join(root, PRESETS_FOLDER, `${preset}.md`),
          presetText(facing),
        );
    },
  });
  try {
    expect(await rig.publish()).toMatchObject({
      kind: 'published',
      result: {complete: true},
    });
    const outputs = Object.fromEntries(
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
          },
        ];
      }),
    );
    return {
      outputs,
      compiled: readFileSync(join(vault, COMPILED_NOTE), 'utf8'),
    };
  } finally {
    rig.dispose();
  }
}

async function preview(source: string, facing: boolean): Promise<PdfPage[]> {
  const {deps} = await previewRig(presetText(facing), source);
  const result = await preparePreview(deps, RIG_NOTE, {
    downsample: async () => null,
    bundledFonts: FONTS,
  });
  if (!result.ok) throw new Error(result.error);
  const done = await compiler.compile(result.request);
  if (!done.ok) throw new Error(done.error);
  return readPdfPages(done.pdf);
}

const seen = (pages: PdfPage[]) =>
  pages.map(({header, footer, runs}) => ({header, footer, runs}));
const squash = (text: string): string => text.replace(/\s+/g, ' ');

let published: Published;
beforeAll(async () => {
  published = await publish();
}, 300_000);

describe.each(PRESETS)(
  'US-022 AC-5 (#93) an entry keeps its footnotes, drops its pictures: $preset',
  (row) => {
    const {preset, facing} = row;
    const pages = () => readPdfPages(published.outputs[preset]!.pdf);

    it('AC-5 (SCAR-015): the footnote text is on the glossary page, the marker after "move", no picture on that page', () => {
      const all = pages();
      const page = all.find((p) => /Gambit\s+—/.test(p.text));
      expect(page, 'the glossary page').toBeDefined();
      const text = squash(page!.text);
      expect(text).toMatch(/Gambit\s+—\s+A move\s+1 you may make\./);
      // The footnote's text stands on the same page as its entry.
      expect(text).toContain('Twice per round.');
      expect(text.indexOf('Twice per round.')).toBeGreaterThan(
        text.indexOf('you may make.'),
      );
      expect(page!.hasImage).toBe(false);
      expect(all.some((p) => p.hasImage)).toBe(false);
      // Once only, and the picture's file name is nowhere.
      const book = squash(all.map((p) => p.text).join(' '));
      expect(book.split('Twice per round.')).toHaveLength(2);
      expect(published.outputs[preset]!.typ).not.toContain('lamp.png');
    });

    it('AC-5 (SCAR-011): the chapter keeps its own footnote [^1] on its own page', () => {
      const all = pages();
      const tides = all.find((p) => p.text.includes('Tides prose.'));
      expect(tides, 'the Tides page').toBeDefined();
      expect(squash(tides!.text)).toContain('Spring tide only.');
      expect(squash(tides!.text)).not.toContain('Twice per round.');
      expect(tides!.text).not.toMatch(/Gambit\s+—/);
    });

    it(`AC-5 (SCAR-046): the written Typst, compiled again, shows the same pages (facing ${facing})`, async () => {
      const {typ, files} = published.outputs[preset]!;
      const again = await compiler.compile({
        file: 'main.typ',
        source: typ,
        files,
        fonts: FONTS,
      });
      if (!again.ok) throw new Error(again.error);
      expect(seen(readPdfPages(again.pdf))).toEqual(seen(pages()));
    }, 120_000);

    it('AC-5: the preview of the compiled note shows the same pages', async () => {
      expect(seen(await preview(published.compiled, facing))).toEqual(
        seen(pages()),
      );
    }, 120_000);
  },
);
