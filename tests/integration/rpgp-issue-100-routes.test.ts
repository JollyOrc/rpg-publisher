// RPG Publisher US-021 AC-9 (#100) "Marginalia at heading levels 2 and 3",
// through the routes the Book tests do not take: the Book preview's request
// and Publish Game (Compile, then Book's publish export), and the exported
// Typst folder of that publish compiled again. The Book export and its
// exported folder are in
// parts/book/tests/integration/rpgp-issue-100-marginalia-levels-pdf.test.ts
// (parts/book's support/book.ts reads its fonts by a path relative to
// parts/book, so it cannot be imported from here). Read from the PDF
// (SCAR-015): the footer of the page that holds a section's body text, less
// its folio (SCAR-023). Red until #100 is implemented (G2, 2026-12-21).
// Invented text only (SCAR-035). SCAR-030: a publish is one compile loop of a
// few pages here; the generous limits are for a loaded machine.
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {preparePreview} from '../../parts/book/src/plugin/preview/request';
import {previewRig, RIG_NOTE} from '../../parts/book/tests/support/book-rig';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

const PRESETS = [
  {preset: 'A5 Lantern Print', facing: true, trim: 'A5'},
  {preset: 'A4 Lantern Screen', facing: false, trim: 'A4'},
];
/** Folios on, each section of level 1 to 4 on a page of its own. */
const presetText = (facing: boolean, trim: string): string =>
  [
    '---',
    'schemaVersion: 1',
    'headingNumbering: none',
    'page:',
    `  trimSize: ${trim}`,
    `  facingPages: ${facing}`,
    '  folios: true',
    '  runningHeader: false',
    '  breakBefore:',
    '    h1: page',
    '    h2: page',
    '    h3: page',
    '    h4: page',
    'toc:',
    '  depth: 0',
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

const mark = (value: string): string => `%% chapter-marginalia: ${value} %%`;
const body = (name: string): string => `Body${name}.`;
/** The footer of the page that holds `name`'s body, less its folio. */
function footerOf(pages: readonly PdfPage[], name: string): string {
  const at = pages.findIndex((p) => p.text.includes(body(name)));
  expect(at, `the page of ${name} exists`).toBeGreaterThan(-1);
  return pages[at]!.footer.replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
}
const footersOf = (pages: readonly PdfPage[], names: readonly string[]) =>
  Object.fromEntries(names.map((n) => [n, footerOf(pages, n)]));

/** The worked example of AC-9, as a note read directly. */
const DIRECT = [
  `# Rules\n\n${mark('Watch')}\n\n${body('Rules')}`,
  `## Combat\n\n${body('Combat')}`,
  `### Ranged\n\n${mark('Bow')}\n\n${body('Ranged')}`,
  `### Melee\n\n${body('Melee')}`,
  `## Magic\n\n${mark('Rune')}\n\n${body('Magic')}`,
  `# Bestiary\n\n${body('Bestiary')}`,
].join('\n\n');
const DIRECT_EXPECTED = {
  Rules: 'Watch',
  Combat: 'Watch',
  Ranged: 'Bow',
  Melee: 'Watch',
  Magic: 'Rune',
  Bestiary: '',
};

describe.each(PRESETS)(
  'RPG Publisher #100 Book preview: $preset',
  ({facing, trim}) => {
    it('AC-9 #100: the preview’s Typst, compiled, prints the worked example, with no MARGINALIA_IGNORED', async () => {
      const {deps} = await previewRig(presetText(facing, trim), DIRECT);
      const prepared = await preparePreview(deps, RIG_NOTE, {
        downsample: async () => null,
        bundledFonts: FONTS,
      });
      if (!prepared.ok) throw new Error(prepared.error);
      const done = await compiler.compile(prepared.request);
      if (!done.ok) throw new Error(done.error);
      const pages = readPdfPages(done.pdf);
      expect(pages.length, 'one page per section').toBeGreaterThanOrEqual(6);
      expect(footersOf(pages, Object.keys(DIRECT_EXPECTED))).toEqual(
        DIRECT_EXPECTED,
      );
      expect(prepared.warnings, 'no declaration is ignored').toBe(0);
    }, 120_000);

    it('AC-9 #100 control: a book whose declarations are all at level 1 prints as before', async () => {
      const source = [
        `# Harbour\n\n${mark('Watch')}\n\n${body('Harbour')}`,
        `## Pier\n\n${body('Pier')}`,
        `### Slip\n\n${body('Slip')}`,
        `# Fog\n\n${body('Fog')}`,
      ].join('\n\n');
      const {deps} = await previewRig(presetText(facing, trim), source);
      const prepared = await preparePreview(deps, RIG_NOTE, {
        downsample: async () => null,
        bundledFonts: FONTS,
      });
      if (!prepared.ok) throw new Error(prepared.error);
      const done = await compiler.compile(prepared.request);
      if (!done.ok) throw new Error(done.error);
      expect(
        footersOf(readPdfPages(done.pdf), ['Harbour', 'Pier', 'Slip', 'Fog']),
      ).toEqual({Harbour: 'Watch', Pier: 'Watch', Slip: 'Watch', Fog: ''});
    }, 120_000);
  },
);

/** The compiled book of Publish Game: notes are lowered under their parent. */
const BOOK_NOTES: Record<string, string> = {
  // The start note: H1 with a comment, an H2 and an H3 of its own, embeds.
  'Lantern Coast Book': [
    `# Lantern Coast\n\n${mark('Watch')}\n\n${body('Coast')}`,
    '![[Harbour]]',
    '![[Pier]]',
    `## Reference\n\n${body('Reference')}`,
    '![[Detail]]',
    '![[Plain]]',
    `### Mid\n\n${body('Mid')}`,
    '![[Rope]]',
    `# Bestiary\n\n${body('Bestiary')}`,
  ].join('\n\n'),
  // Under `# Lantern Coast`: level 2, with its property carried by Compile.
  Harbour: `---\nchapter-marginalia: Bow\n---\n# Harbour\n\n${body('Harbour')}`,
  Pier: `# Pier\n\n${body('Pier')}`,
  // Under `## Reference`: level 3.
  Detail: `---\nchapter-marginalia: Map\n---\n# Detail\n\n${body('Detail')}`,
  Plain: `# Plain\n\n${body('Plain')}`,
  // Under `### Mid`: level 4, where a property is not used (D1).
  Rope: `---\nchapter-marginalia: Rune\n---\n# Rope\n\n${body('Rope')}`,
};
const PUBLISHED_EXPECTED = {
  Coast: 'Watch',
  Harbour: 'Bow',
  Pier: 'Watch',
  Reference: 'Watch',
  Detail: 'Map',
  Plain: 'Watch',
  Mid: 'Watch',
  Rope: 'Watch',
  Bestiary: '',
};

interface Output {
  pdf: Uint8Array;
  warnings: string;
  /** The exported Typst folder of the publish: its .typ and the files. */
  typ: string;
  files: Record<string, Uint8Array>;
}
let published: Record<string, Output>;
beforeAll(async () => {
  const rig = await publishRig({
    compileOptions: {normaliseHeadings: true},
    prepareVault: (root) => {
      for (const [name, text] of Object.entries(BOOK_NOTES))
        writeFileSync(join(root, `${name}.md`), text);
      for (const {preset, facing, trim} of PRESETS)
        writeFileSync(
          join(root, PRESETS_FOLDER, `${preset}.md`),
          presetText(facing, trim),
        );
    },
  });
  try {
    expect(await rig.publish()).toMatchObject({kind: 'published'});
    published = Object.fromEntries(
      PRESETS.map(({preset}) => {
        const folder = join(rig.release, '_build', 'book', preset);
        const names = readdirSync(folder, {recursive: true}).map(String);
        const typName = names.find((n) => n.endsWith('.typ'));
        if (typName === undefined) throw new Error(`no .typ in ${folder}`);
        const files: Record<string, Uint8Array> = {};
        for (const n of names)
          if (/\.(png|jpe?g|svg|gif|webp|ttf|otf)$/i.test(n))
            files[n] = new Uint8Array(readFileSync(join(folder, n)));
        return [
          preset,
          {
            pdf: new Uint8Array(
              readFileSync(
                join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
              ),
            ),
            warnings: readFileSync(join(folder, 'export-warnings.md'), 'utf8'),
            typ: readFileSync(join(folder, typName), 'utf8'),
            files,
          },
        ];
      }),
    );
  } finally {
    rig.dispose();
  }
}, 600_000);

describe.each(PRESETS)(
  'RPG Publisher #100 Publish Game: $preset',
  ({preset}) => {
    it('AC-9 #100: notes Compile puts at levels 2 and 3 print their property, the one at level 4 does not, an unmarked sibling returns to its parent', () => {
      const pages = readPdfPages(published[preset]!.pdf);
      expect(pages.length, 'one page per section').toBeGreaterThanOrEqual(9);
      expect(footersOf(pages, Object.keys(PUBLISHED_EXPECTED))).toEqual(
        PUBLISHED_EXPECTED,
      );
    }, 120_000);

    it('AC-9 #100: the level-4 property is the only one reported, as MARGINALIA_IGNORED', () => {
      // The detail rows (a code, a message, a line), not the count row.
      const rows = published[preset]!.warnings.split('\n').filter(
        (row) =>
          row.startsWith('| MARGINALIA_IGNORED |') && row.split('|').length > 4,
      );
      expect(rows).toHaveLength(1);
    });

    it('AC-9 #100: the exported Typst folder, compiled again, prints the same footers as the PDF', async () => {
      const {typ, files, pdf} = published[preset]!;
      const done = await compiler.compile({
        file: 'main.typ',
        source: typ,
        files,
        fonts: FONTS,
      });
      if (!done.ok) throw new Error(done.error);
      const again = readPdfPages(done.pdf);
      expect(footersOf(again, Object.keys(PUBLISHED_EXPECTED))).toEqual(
        PUBLISHED_EXPECTED,
      );
      expect(again.map((p) => p.footer)).toEqual(
        readPdfPages(pdf).map((p) => p.footer),
      );
    }, 120_000);
  },
);
