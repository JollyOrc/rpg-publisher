// US-022 (#47) AC-9 (and AC-4, AC-7, AC-8 as the reader sees them): one book
// with colophon, glossary and back notes as separate notes, through every
// route that reads it, in both presets, facing pages and single pages:
// Publish Game (Compile, then Book's publish export), a direct export of the
// same book written by hand as one note, the exported Typst compiled again
// (SCAR-046; the reader is Typst 0.14.2, SCAR-040) and the Book preview of the
// compiled note. The pages are compared run by run and the content is read
// from the PDF (SCAR-015): the colophon before the chapters, the glossary in
// order with its terms run in, no number on the glossary, the contents line,
// the back notes last. Each route runs in a private temporary folder
// (SCAR-047, through the publish rig).
// Source of truth: docs/user-stories/US-022-book-matter-from-notes.md. Red
// until US-022 is implemented (G2, 2026-12-17). SCAR-030: the whole file
// (two publishes, four PDFs, two previews) took 4 s alone, measured at G2
// 2026-12-17; the limits (300 s for the publishes, 120 s per case) are for a
// loaded machine.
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
import {
  BACK_TEXT,
  COLOPHON_TEXT,
  START,
  notes,
  oneNote,
  presetText,
} from '../support/book-matter';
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

interface Output {
  pdf: Uint8Array;
  typ: string;
  files: Record<string, Uint8Array>;
  warnings: string;
}
interface Published {
  outputs: Record<string, Output>;
  /** The compiled note Compile wrote into the vault (what the preview reads). */
  compiled: string;
}

/** Publishes the book; without Compile it is a direct export of one note. */
async function publish(withoutCompile: boolean): Promise<Published> {
  let vault = '';
  const rig = await publishRig({
    withoutCompile,
    prepareVault: (root) => {
      vault = root;
      const all = withoutCompile
        ? {'Lantern Coast Book': oneNote()}
        : {'Lantern Coast Book': START, ...notes()};
      for (const [name, text] of Object.entries(all))
        writeFileSync(join(root, `${name}.md`), text);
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
            warnings: '',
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

/** The pages the preview draws of the compiled note: one compile. */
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
let direct: Published;
beforeAll(async () => {
  published = await publish(false);
  direct = await publish(true);
}, 300_000);

describe.each(PRESETS)('US-022 AC-9 one book, every reader: $preset', (row) => {
  const {preset, facing} = row;
  const pages = () => readPdfPages(published.outputs[preset]!.pdf);
  const text = () =>
    squash(
      pages()
        .map((p) => p.text)
        .join(' '),
    );

  it('AC-9 (SCAR-015): the colophon comes first, with its heading hidden; the back notes last', () => {
    const all = pages();
    const at = (needle: string) =>
      all.findIndex((p) => p.text.includes(needle));
    expect(at(COLOPHON_TEXT)).toBeGreaterThanOrEqual(0);
    expect(at(COLOPHON_TEXT)).toBeLessThan(at('Harbour prose.'));
    expect(at(BACK_TEXT)).toBeGreaterThan(at('Tides prose.'));
    expect(text()).not.toMatch(/Imprint|Afterword/);
  });

  it('AC-4, AC-7, AC-8 (SCAR-015): the glossary prints its terms in order, run in, with no number', () => {
    expect(text()).toMatch(
      /Glossary Terms of the coast\. Anchor\s+—\s+Held fast\. Éclat\s+—\s+Flair in the face of danger\. Gambit\s+—\s+A move you may make twice per round\. Tidal Basin\s+—\s+The pool of dice\./,
    );
    expect(text()).not.toMatch(/\d Glossary Terms/);
  });

  it('AC-4: the contents read the chapters numbered, the glossary without a number, no terms', () => {
    const contents = squash(
      pages().find((p) => p.text.includes('Contents'))!.text,
    );
    expect(contents).toMatch(
      /1\.1 Harbour[ .]+\d+ Glossary[ .]+\d+ 1\.2 Tides[ .]+\d+/,
    );
    expect(contents).not.toMatch(/Gambit|Anchor|Tidal Basin|Éclat/);
  });

  it('AC-9: the same book as one hand-written note gives the same pages, run by run', () => {
    expect(seen(readPdfPages(direct.outputs[preset]!.pdf))).toEqual(
      seen(pages()),
    );
  });

  it(`AC-9 (SCAR-046): the written Typst, compiled again, shows the same pages (facing ${facing})`, async () => {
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

  it('AC-9: the preview of the compiled note shows the same pages', async () => {
    expect(seen(await preview(published.compiled, facing))).toEqual(
      seen(pages()),
    );
  }, 120_000);
});
