// RPG Publisher US-021 AC-9 (#100) — the G3 follow-up of the route tests
// (findings F1, F9, F10 of the G3 review): pictures in declarations at levels
// 2 and 3 through the Book preview and Publish Game (the files of the
// exported Typst folder, that folder compiled again, the PDF), a starting
// note whose first own heading is not an H1, the exact text of the warning in
// the published report, and a property that lands at level 4 copying nothing.
// Red until #100 is implemented. Invented text only (SCAR-035). SCAR-030: the
// limits are generous for a loaded machine.
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {preparePreview} from '../../parts/book/src/plugin/preview/request';
import {previewRig, RIG_NOTE} from '../../parts/book/tests/support/book-rig';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {png} from '../../parts/book/tests/support/images';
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
/** The page that holds `name`'s body, with its folio checked (F4 i). */
function pageOf(pages: readonly PdfPage[], name: string): PdfPage {
  const at = pages.findIndex((p) => p.text.includes(body(name)));
  expect(at, `the page of ${name} exists`).toBeGreaterThan(-1);
  return pages[at]!;
}
/** The footer of `name`'s page less its folio; the folio must be there. */
function footerOf(pages: readonly PdfPage[], name: string): string {
  const page = pageOf(pages, name);
  expect(page.footer, `the page of ${name} has its folio`).toMatch(/\d/);
  return page.footer.replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
}
const footersOf = (pages: readonly PdfPage[], names: readonly string[]) =>
  Object.fromEntries(names.map((n) => [n, footerOf(pages, n)]));
const imagesOf = (pages: readonly PdfPage[], names: readonly string[]) =>
  Object.fromEntries(
    names.map((n) => [n, pageOf(pages, n).footerImages.length]),
  );

/** The preview of `source` with the pictures `map` and `wide` in the vault. */
async function preview(facing: boolean, trim: string, source: string) {
  const {deps} = await previewRig(presetText(facing, trim), source);
  const withImages = {
    ...deps,
    vault: {
      ...deps.vault,
      files: () => [
        RIG_NOTE,
        'Sample/assets/map.png',
        'Sample/assets/wide.png',
      ],
    },
  };
  const prepared = await preparePreview(withImages, RIG_NOTE, {
    downsample: async () => null,
    bundledFonts: FONTS,
  });
  if (!prepared.ok) throw new Error(prepared.error);
  const done = await compiler.compile(prepared.request);
  if (!done.ok) throw new Error(done.error);
  return {
    pages: readPdfPages(done.pdf),
    pictures: Object.keys(prepared.request.files).filter((f) =>
      /\.png$/.test(f),
    ),
    warnings: prepared.warnings,
  };
}

describe.each(PRESETS)(
  'RPG Publisher #100 Book preview with pictures: $preset',
  ({facing, trim}) => {
    it('AC-9 #100 control: the picture of a level-1 declaration is in the preview’s files and drawn in the footer, and not on a page after a clear (reader check)', async () => {
      const r = await preview(
        facing,
        trim,
        `# Rules\n\n${mark('Watch ![](assets/map.png)')}\n\n${body('Rules')}\n\n# Bestiary\n\n${mark('')}\n\n${body('Bestiary')}`,
      );
      expect(r.pictures).toHaveLength(1);
      const names = ['Rules', 'Bestiary'];
      expect(footersOf(r.pages, names)).toEqual({Rules: 'Watch', Bestiary: ''});
      expect(imagesOf(r.pages, names)).toEqual({Rules: 1, Bestiary: 0});
    }, 120_000);

    it('AC-9 #100: a picture in a declaration at level 2 and at level 3 is in the preview’s files and drawn in the footer of its section only', async () => {
      const r = await preview(
        facing,
        trim,
        [
          `# Rules\n\n${mark('Watch')}\n\n${body('Rules')}`,
          `## Combat\n\n${mark('Bow ![](assets/map.png)')}\n\n${body('Combat')}`,
          `### Ranged\n\n${mark('Rune ![[wide.png]]')}\n\n${body('Ranged')}`,
          `## Magic\n\n${body('Magic')}`,
          `# Bestiary\n\n${body('Bestiary')}`,
        ].join('\n\n'),
      );
      expect(r.pictures, 'both pictures are in the request').toHaveLength(2);
      const names = ['Rules', 'Combat', 'Ranged', 'Magic', 'Bestiary'];
      expect(footersOf(r.pages, names)).toEqual({
        Rules: 'Watch',
        Combat: 'Bow',
        Ranged: 'Rune',
        Magic: 'Watch',
        Bestiary: '',
      });
      expect(imagesOf(r.pages, names)).toEqual({
        Rules: 0,
        Combat: 1,
        Ranged: 1,
        Magic: 0,
        Bestiary: 0,
      });
      expect(r.warnings, 'no declaration is ignored').toBe(0);
    }, 120_000);
  },
);

/**
 * The compiled book of Publish Game, as a starting note whose first own
 * heading is an H4 and then an H2 (D2 in Compile), with notes lowered under
 * their parent, a comment with a picture at an H2, and a note at level 4.
 */
const START = [
  '---',
  'chapter-marginalia: Front',
  '---',
  `#### Intro\n\n${body('Intro')}`,
  `## Coast\n\n${body('Coast')}`,
  '![[Harbour]]',
  `### Mid\n\n${body('Mid')}`,
  '![[Rope]]',
  `## Reference\n\n${mark('Gate ![[gatelamp.png]]')}\n\n${body('Reference')}`,
  '![[Detail]]',
  '![[Plain]]',
  `# Bestiary\n\n${body('Bestiary')}`,
].join('\n\n');
const NOTES: Record<string, string> = {
  'Lantern Coast Book': START,
  // Under `## Coast`: level 3, with its property and a picture.
  Harbour: `---\nchapter-marginalia: "Bow ![[harbourlamp.png]]"\n---\n# Harbour\n\n${body('Harbour')}`,
  // Under `### Mid`: level 4, where a property is not used and so not copied.
  Rope: `---\nchapter-marginalia: "Rune ![[ropelamp.png]]"\n---\n# Rope\n\n${body('Rope')}`,
  // Under `## Reference`: level 3.
  Detail: `---\nchapter-marginalia: "Map ![[detaillamp.png]]"\n---\n# Detail\n\n${body('Detail')}`,
  Plain: `# Plain\n\n${body('Plain')}`,
};
const NAMES = [
  'Intro',
  'Coast',
  'Harbour',
  'Mid',
  'Rope',
  'Reference',
  'Detail',
  'Plain',
  'Bestiary',
];
const FOOTERS = {
  Intro: '',
  Coast: 'Front',
  Harbour: 'Bow',
  Mid: 'Front',
  Rope: 'Front',
  Reference: 'Gate',
  Detail: 'Map',
  Plain: 'Gate',
  Bestiary: '',
};
const IMAGES = {
  Intro: 0,
  Coast: 0,
  Harbour: 1,
  Mid: 0,
  Rope: 0,
  Reference: 1,
  Detail: 1,
  Plain: 1,
  Bestiary: 0,
};

interface Output {
  pdf: Uint8Array;
  warnings: string;
  typ: string;
  /** The files of the exported Typst folder, by their path in it. */
  files: Record<string, Uint8Array>;
}
let published: Record<string, Output>;
beforeAll(async () => {
  const rig = await publishRig({
    compileOptions: {normaliseHeadings: true},
    prepareVault: (root) => {
      for (const [name, text] of Object.entries(NOTES))
        writeFileSync(join(root, `${name}.md`), text);
      for (const name of ['gatelamp', 'harbourlamp', 'ropelamp', 'detaillamp'])
        writeFileSync(join(root, `${name}.png`), png(30, 20));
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
  'RPG Publisher #100 Publish Game with pictures: $preset',
  ({preset}) => {
    it('AC-9 #100: the starting note’s property goes to its first own heading of level 1 to 3 (past an H4), the notes at levels 3 and the comment at level 2 print their text and picture, the note at level 4 prints neither', () => {
      const pages = readPdfPages(published[preset]!.pdf);
      expect(pages.length, 'one page per section').toBeGreaterThanOrEqual(9);
      expect(footersOf(pages, NAMES)).toEqual(FOOTERS);
      expect(imagesOf(pages, NAMES)).toEqual(IMAGES);
    }, 120_000);

    it('AC-9 #100: the exported folder holds the three pictures that are printed, once each, and not the one of the level-4 note', () => {
      const names = Object.keys(published[preset]!.files);
      for (const used of ['gatelamp', 'harbourlamp', 'detaillamp'])
        expect(
          names.filter((n) => n.toLowerCase().includes(used)),
          used,
        ).toHaveLength(1);
      expect(names.filter((n) => n.toLowerCase().includes('ropelamp'))).toEqual(
        [],
      );
    });

    it('AC-9 #100: the exported folder, compiled again, draws the same pictures and prints the same footers', async () => {
      const {typ, files, pdf} = published[preset]!;
      const done = await compiler.compile({
        file: 'main.typ',
        source: typ,
        files,
        fonts: FONTS,
      });
      if (!done.ok) throw new Error(done.error);
      const again = readPdfPages(done.pdf);
      expect(footersOf(again, NAMES)).toEqual(FOOTERS);
      expect(imagesOf(again, NAMES)).toEqual(IMAGES);
      expect(again.map((p) => p.footer)).toEqual(
        readPdfPages(pdf).map((p) => p.footer),
      );
    }, 120_000);

    it('AC-9 #100: the one warning is the level-4 note’s, with the text “level 1 to 3”', () => {
      const rows = published[preset]!.warnings.split('\n').filter(
        (row) =>
          row.startsWith('| MARGINALIA_IGNORED |') && row.split('|').length > 4,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toContain(
        'The property chapter-marginalia of a note whose heading is not level 1 to 3 in this book; not used',
      );
    });
  },
);
