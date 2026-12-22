// US-021 AC-7 (#81): heading decoration, marginalia with a picture, drop caps
// and margin icons in one book, the same in the Book preview, a direct
// export, the written Typst compiled again and Publish Game, with facing and
// with single pages; and the book without them, undecorated.
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, sep} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {preparePreview} from '../../parts/book/src/plugin/preview/request';
import {previewRig, RIG_NOTE} from '../../parts/book/tests/support/book-rig';
import {
  readPdfPages,
  readPdfPaint,
  type PdfPage,
} from '../../parts/book/tests/support/pdf';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {
  BLEED_MM,
  ICON,
  OPENINGS,
  ORNAMENT,
  OUTSIDE_MM,
  PICTURE,
  START,
  TITLES,
  chapters,
  oneNote,
  pictureBytes,
  presetText,
} from '../support/decorated-book';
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
  /** Every file beside the Typst, by its path there. */
  files: Record<string, Uint8Array>;
  warnings: string;
}

/** Publishes the book; without Compile it is a direct export of one note. */
async function publish(
  decorated: boolean,
  withoutCompile: boolean,
): Promise<Record<string, Output>> {
  const rig = await publishRig({
    withoutCompile,
    prepareVault: (root) => {
      const notes = withoutCompile
        ? {'Lantern Coast Book': oneNote(decorated)}
        : {'Lantern Coast Book': START, ...chapters(decorated)};
      for (const [name, text] of Object.entries(notes))
        writeFileSync(join(root, `${name}.md`), text);
      writeFileSync(join(root, PICTURE), pictureBytes());
      for (const {preset, facing} of PRESETS)
        writeFileSync(
          join(root, PRESETS_FOLDER, `${preset}.md`),
          presetText(facing, decorated),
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

async function compile(request: {
  file: string;
  source: string;
  files: Record<string, Uint8Array>;
  fonts: Uint8Array[];
}): Promise<Uint8Array> {
  const done = await compiler.compile(request);
  if (!done.ok) throw new Error(done.error);
  return done.pdf;
}

/** The pages the preview draws of the one-note book: one compile. */
async function preview(facing: boolean): Promise<PdfPage[]> {
  const {deps} = await previewRig(presetText(facing), oneNote());
  const files = [RIG_NOTE, `Sample/${PICTURE}`];
  const result = await preparePreview(
    {
      ...deps,
      vault: {
        files: () => files,
        readHead: async (_, length = 16) => pictureBytes().subarray(0, length),
        readBytes: async () => pictureBytes(),
        readText: async () => null,
      },
    },
    RIG_NOTE,
    {downsample: async () => null, bundledFonts: FONTS},
  );
  if (!result.ok) throw new Error(result.error);
  const done = await compiler.compile(result.request);
  if (!done.ok) throw new Error(done.error);
  return readPdfPages(done.pdf);
}

/** What a reader sees of each page, to compare two routes. */
const seen = (pages: PdfPage[]) =>
  pages.map(({header, footer, runs, footerRuns, footerImages}) => ({
    header,
    footer,
    runs,
    footerRuns,
    footerImages,
  }));

const pageOf = (pages: PdfPage[], text: string): number =>
  pages.findIndex((page) => page.runs.some((run) => run.text.includes(text)));
const joined = (text: string): string => text.replace(/\s/g, '');

let published: Record<string, Output>;
let direct: Record<string, Output>;
let plain: Record<string, Output>;
beforeAll(async () => {
  published = await publish(true, false);
  direct = await publish(true, true);
  plain = await publish(false, false);
}, 300_000);

describe.each(PRESETS)('US-021 AC-7 the decorated book, $preset', (row) => {
  const {preset, facing} = row;
  const pages = () => readPdfPages(published[preset]!.pdf);

  it('AC-1: each chapter heading has its ornament once and a rule', () => {
    const paint = readPdfPaint(published[preset]!.pdf);
    for (const name of ['Harbour', 'Watch', 'Fog']) {
      const at = pages().findIndex((page) =>
        new RegExp(`\\d ${name}\\s*${ORNAMENT}`, 'u').test(page.text),
      );
      expect(at, name).toBeGreaterThan(-1);
      expect(pages()[at]!.text.split(ORNAMENT)).toHaveLength(2);
      expect(
        paint[at]!.some((p) => p.bottom - p.top < 1 && p.right - p.left > 200),
      ).toBe(true);
    }
  });

  it('AC-2, AC-3: every page shows its own chapter’s marginalia and picture, none after Fog begins', () => {
    const all = pages();
    const watch = pageOf(all, 'very night');
    const fog = pageOf(all, 'og rolls');
    expect(watch).toBeGreaterThan(0);
    expect(fog).toBeGreaterThan(watch + 1);
    all.forEach((page, i) => {
      const text = i >= fog ? null : i >= watch ? /Bell/ : /Pier.*◆.*east/u;
      if (text === null) expect(page.footer).toBe(String(i + 1));
      else expect(page.footer).toMatch(text);
      expect(page.footerImages).toHaveLength(text === null ? 0 : 1);
      expect(page.footer).toContain(String(i + 1));
      expect(page.text).not.toMatch(/chapter-marginalia|Bell/);
    });
  });

  it('AC-5: each chapter opens with a two-line capital and its whole text', () => {
    for (const text of Object.values(OPENINGS)) {
      const page = pages()[pageOf(pages(), text.slice(1, 12))]!;
      const first = page.runs.findIndex((r) =>
        r.text.includes(text.slice(1, 12)),
      );
      const [cap, one, two, rest] = page.runs.slice(first - 1);
      expect(cap!.text).toBe(text[0]);
      expect(two!.x).toBeCloseTo(one!.x, 0);
      expect(one!.x).toBeGreaterThan(cap!.x + 5);
      expect(rest!.x).toBeCloseTo(cap!.x, 0);
      const body = page.runs.slice(first - 1).map((r) => r.text);
      expect(joined(body.join(''))).toContain(joined(text));
    }
  });

  it('AC-6: each callout has its icon once, level with its title and on the right side', () => {
    const points = (mm: number): number => (mm * 72) / 25.4;
    const trim = facing ? points(BLEED_MM) : 0;
    const outside = trim + points(OUTSIDE_MM);
    const all = pages();
    const icons = all.flatMap((p) =>
      p.runs.filter((r) => r.text.includes(ICON)),
    );
    expect(icons).toHaveLength(TITLES.length);
    for (const title of TITLES) {
      const at = pageOf(all, title);
      const {runs, width} = all[at]!;
      const label = runs.find((r) => r.text.includes(title))!;
      const icon = runs.find(
        (r) => r.text.includes(ICON) && Math.abs(r.top - label.top) < 1,
      );
      expect(icon, title).toBeDefined();
      const left = facing && at % 2 === 1;
      // Beside the statblock on a right page the box is away from the margin.
      if (title === 'Hare watch' && !left) {
        expect(Math.abs(icon!.x - label.x)).toBeLessThan(20);
      } else if (left) {
        expect(icon!.x).toBeGreaterThan(trim);
        expect(icon!.x + 5).toBeLessThan(outside);
      } else {
        expect(icon!.x).toBeGreaterThan(width - outside);
        expect(icon!.x + 5).toBeLessThan(width - trim);
      }
    }
  });

  it('AC-7: the decorations add no warning', () => {
    for (const {warnings} of [published, direct, plain].map((o) => o[preset]!))
      expect(warnings.match(/^\| [A-Z_]+ \| \d+ \|$/gm)).toEqual([
        '| ENTRY_OUTSIDE_CHAPTER | 1 |',
      ]);
  });

  it('AC-7 (SCAR-046): direct export, recompiled Typst and preview show the same pages', async () => {
    const shown = seen(pages());
    expect(seen(readPdfPages(direct[preset]!.pdf))).toEqual(shown);
    const {typ, files} = published[preset]!;
    expect(Object.keys(files)).toHaveLength(1);
    const again = await compile({
      file: 'main.typ',
      source: typ,
      files,
      fonts: FONTS,
    });
    expect(seen(readPdfPages(again))).toEqual(shown);
    expect(seen(await preview(facing))).toEqual(shown);
  }, 120_000);

  it('AC-7: without settings and declarations the book is ordinary, with the same text', () => {
    const {pdf, typ, files} = plain[preset]!;
    // G4 follow-up (2026-12-22), owner decision A. Old: no `o2t-folio-row` in
    // the Typst of an ordinary book. New: the page number is drawn by the one
    // row helper (SCAR-017), so the name is there; nothing of the marginalia is
    // (the pattern without `folio-row`), and the PDF criterion below is the
    // same: the footer of page i is the number i + 1, no picture.
    expect(typ).not.toMatch(
      /o2t-(heading-decor|marginalia|drop-cap|cap-atoms|callout-icon)|margin-icon/,
    );
    expect(files).toEqual({});
    const ordinary = readPdfPages(pdf);
    ordinary.forEach((page, i) => {
      expect(page.footer).toBe(String(i + 1));
      expect(page.footerImages).toEqual([]);
    });
    const text = (all: PdfPage[]): string =>
      joined(all.map((p) => p.runs.map((r) => r.text).join('')).join(''));
    expect(text(ordinary)).not.toMatch(/[§¶]/u);
    expect(text(pages()).replace(/[§¶]/gu, '')).toBe(text(ordinary));
  });
});
