// RPG Publisher US-022 AC-11 "Repair: a block moved after its footnote"
// (#104): the repair through the routes the Book tests do not take: Publish
// Game (Compile, then Book's publish export) and the Book preview. The Book
// export, the exported Typst folder and the places are covered in
// parts/book/tests/integration/rpgp-issue-104-*-pdf.test.ts. Read from the
// PDF (SCAR-015): marks and numbered footnote texts per page (texts start
// with "Note"). Each chapter is a heading and a paragraph whose first
// sentence carries the footnote mark, after `lead` one-line paragraphs; one
// publish holds one chapter per lead length, so it sweeps the page break
// (SCAR-021); the chapters of a facing book start on a fresh page, so each
// is laid out on its own.
// SCAR-021 / SCAR-023: the case must occur. The Typst of the preview is
// compiled once as emitted for each chapter, without the probe line that
// records early footnotes (`#o2t-footnote-early(...)`): no probe, no warning,
// so no repair can be made, and the pages are the plain layout. The chapters
// that print a footnote before its mark there are the ones the repair has to
// fix; a sweep without one fails. (parts/book's support/book.ts cannot be
// imported from here: it reads the fonts by a path relative to parts/book.)
// Red until #104 is implemented (G2, 2026-12-20). SCAR-030: the publish is
// one compile loop of a ~100-page book; 300 s for a loaded machine; the
// preview sweeps 600 s.
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {createPreviewController} from '../../parts/book/src/plugin/preview/controller';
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
/**
 * No heading numbers and no folios: a number on the page is a footnote's;
 * every chapter (`h1`) starts a page, so each is laid out on its own.
 */
const presetText = (facing: boolean, trim: string): string =>
  [
    '---',
    'schemaVersion: 1',
    'headingNumbering: none',
    'page:',
    `  trimSize: ${trim}`,
    `  facingPages: ${facing}`,
    '  folios: false',
    '  runningHeader: false',
    '  breakBefore:',
    '    h1: page',
    '    h2: page',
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

const SENTENCE =
  'Sentence lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod. ';
const lines = (n: number, word: string): string =>
  Array.from({length: n}, (_, i) => `${word} ${i}.`).join('\n\n');

/** A chapter: `lead` lines, a heading, a paragraph with a mark in its first sentence. */
const cove = (lead: number): string =>
  `# Cove ${lead}\n\n${lines(lead, 'Line')}\n\n### Tide\n\nFirst words here.[^1] ${SENTENCE.repeat(3)}\n\nTail text.\n\n[^1]: Note one.\n`;
/** The leads of the sweep (the preview: every lead of one A5 page break). */
const LEADS = Array.from({length: 51}, (_, i) => i);
/**
 * Publish Game: the chapters whose heading and paragraph (three sentences)
 * print the footnote before its mark when compiled as emitted, and their
 * neighbours, which do not. In the book a chapter note is a level 2 heading
 * (`h2: page` starts each on a page); compiled alone with `## Cove` it is
 * laid out as in the book (measured equal on 0..130, scratch g2, 2026-12-20,
 * the sweep and the publish of 131 chapters): A5 facing early at 48, 74, 100,
 * 126; A4 single at 35, 75, 114 (the sentences matter: with one, two, five or
 * six none of the A4 leads is early).
 */
const EARLY: Record<string, number[]> = {
  'A5 Lantern Print': [48, 74],
  'A4 Lantern Screen': [35, 75, 114],
};
const PUBLISH_LEADS = [
  ...[47, 48, 49, 73, 74, 75],
  ...[34, 35, 36, 76, 113, 114, 115],
];

interface Placed {
  markPage: number;
  textPage: number;
}
/**
 * Marks and footnote texts per page, read as parts/book/tests/support/
 * footnote-pages.ts reads them (not imported: that module loads the Book
 * test fonts by a path relative to parts/book).
 */
function readNotes(pages: readonly PdfPage[]) {
  return pages.map((page) => {
    const out = {marks: [] as number[], entries: [] as number[]};
    page.runs.forEach((run, i) => {
      if (!/^\d+$/.test(run.text.trim())) return;
      const next = page.runs[i + 1];
      if (next !== undefined && next.text.trim().startsWith('Note'))
        out.entries.push(Number(run.text));
      else out.marks.push(Number(run.text));
    });
    return out;
  });
}

/** Marks paired with their texts in document order (the #102 reader). */
function placed(pages: readonly PdfPage[]): Placed[] {
  const notes = readNotes(pages);
  const marks = notes.flatMap((p, page) => p.marks.map(() => page + 1));
  const texts = notes.flatMap((p, page) => p.entries.map(() => page + 1));
  expect(texts.length, 'footnote texts').toBe(marks.length);
  return marks.map((markPage, i) => ({markPage, textPage: texts[i] ?? 0}));
}
const early = (list: readonly Placed[]) =>
  list.filter((p) => p.textPage < p.markPage);

/** The preview's request for `source`: its Typst and files. */
async function request(source: string, facing: boolean, trim = 'A5') {
  const {deps} = await previewRig(presetText(facing, trim), source);
  const result = await preparePreview(deps, RIG_NOTE, {
    downsample: async () => null,
    bundledFonts: FONTS,
  });
  if (!result.ok) throw new Error(result.error);
  return {deps, request: result.request, converted: result.warnings};
}

/** The Typst of `source` compiled once as emitted: no repair (SCAR-023). */
async function plainEarly(
  source: string,
  facing: boolean,
  trim = 'A5',
): Promise<{pages: PdfPage[]; early: number}> {
  const {request: req} = await request(source, facing, trim);
  const probe = /^#o2t-footnote-early\(.*$/m;
  expect(req.source, 'the Typst has its probe line').toMatch(probe);
  const done = await compiler.compile({
    ...req,
    source: req.source.replace(probe, ''),
  });
  if (!done.ok) throw new Error(done.error);
  const pages = readPdfPages(done.pdf);
  return {pages, early: early(placed(pages)).length};
}

const signature = (pages: readonly PdfPage[]): string[] =>
  pages.map((p) => p.runs.map((r) => `${r.text}@${r.x}:${r.top}`).join('|'));

interface Output {
  pdf: Uint8Array;
  warnings: string;
}

async function publish(
  notes: Record<string, string>,
): Promise<Record<string, Output>> {
  const rig = await publishRig({
    compileOptions: {normaliseHeadings: false},
    prepareVault: (root) => {
      const start = `# Lantern Coast\n\n${Object.keys(notes)
        .map((n) => `![[${n}]]`)
        .join('\n\n')}\n`;
      writeFileSync(join(root, 'Lantern Coast Book.md'), start);
      for (const [name, text] of Object.entries(notes))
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
    return Object.fromEntries(
      PRESETS.map(({preset}) => {
        const folder = join(rig.release, '_build', 'book', preset);
        return [
          preset,
          {
            pdf: new Uint8Array(
              readFileSync(
                join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
              ),
            ),
            warnings: readFileSync(
              join(folder, 'Lantern Coast Book export warnings.md'),
              'utf8',
            ),
          },
        ];
      }),
    );
  } finally {
    rig.dispose();
  }
}

let published: Record<string, Output>;
beforeAll(async () => {
  published = await publish(
    Object.fromEntries(PUBLISH_LEADS.map((l) => [`Cove ${l}`, cove(l)])),
  );
}, 600_000);

describe.each(PRESETS)(
  'RPG Publisher #104 Publish Game: $preset',
  ({preset, facing, trim}) => {
    it('AC-11 #104: no footnote text is printed before its mark, and the report has no FOOTNOTE_BEFORE_MARK row, where the chapters of the sweep would print one', async () => {
      // SCAR-021: the plain layout of the pinned chapters prints a footnote early.
      for (const lead of EARLY[preset]!) {
        expect(
          (await plainEarlyOf(lead, facing, trim)).early,
          `lead ${lead}: a footnote printed before its mark when compiled as emitted`,
        ).toBeGreaterThan(0);
      }
      const list = placed(readPdfPages(published[preset]!.pdf));
      expect(list.length, 'one footnote per chapter').toBe(
        PUBLISH_LEADS.length,
      );
      expect(early(list), 'footnotes printed before their mark').toEqual([]);
      expect(published[preset]!.warnings).not.toContain('FOOTNOTE_BEFORE_MARK');
    }, 300_000);
  },
);

/** Compiled as emitted, chapter by chapter (cached: both tests read it). */
const plainCache = new Map<string, {early: number}>();
async function plainEarlyOf(lead: number, facing: boolean, trim: string) {
  const key = `${lead}/${facing}/${trim}`;
  const known = plainCache.get(key);
  if (known !== undefined) return known;
  const {early: n} = await plainEarly(
    cove(lead).replace('# Cove', '## Cove'),
    facing,
    trim,
  );
  const value = {early: n};
  plainCache.set(key, value);
  return value;
}

/** The preview of `source` as the controller shows it (the compile is the compiler's). */
async function preview(source: string, facing: boolean) {
  const {deps, converted} = await request(source, facing);
  let shown: PdfPage[] = [];
  const controller = createPreviewController({
    setTimer: (fn, delay) => setTimeout(fn, delay),
    clearTimer: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
    prepare: (path) =>
      preparePreview(deps, path, {
        downsample: async () => null,
        bundledFonts: FONTS,
      }),
    compile: (req) => ({
      cancel: () => undefined,
      result: compiler.compile(req).then((compiled) => {
        if (!compiled.ok) return compiled;
        const pages = readPdfPages(compiled.pdf);
        shown = pages;
        return {
          ...compiled,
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
        expect(controller.state.status).toBe('ready');
      },
      {timeout: 20_000},
    );
    // The conversion's own warnings count too; the rest is the layout's.
    return {
      pages: shown,
      warnings: (controller.state.warnings ?? 0) - converted,
    };
  } finally {
    controller.dispose();
  }
}

describe('RPG Publisher #104 Book preview', () => {
  it.each([true, false])(
    'AC-11 #104: a heading and a paragraph with a mark in its first sentence: the preview prints the footnote text on the mark’s page and counts no warning where the Typst as emitted would print it early; and honours the shared #105 repair (sweep of 51, facing=%s)',
    async (facing) => {
      let seen = 0;
      for (const lead of LEADS) {
        const source = cove(lead);
        const base = await plainEarly(source, facing);
        const {pages, warnings} = await preview(source, facing);
        if (base.early > 0) {
          seen++;
          expect(
            early(placed(pages)),
            `lead ${lead}: footnotes printed before their mark`,
          ).toEqual([]);
          expect(warnings, `lead ${lead}: the preview's warning count`).toBe(0);
        } else if (
          base.pages.findIndex((page) => page.text.includes('Tide')) <
          base.pages.findIndex((page) => page.text.includes('First words here'))
        ) {
          const at = pages.findIndex((page) => page.text.includes('Tide'));
          expect(
            at,
            `lead ${lead}: the repaired heading is present`,
          ).toBeGreaterThanOrEqual(0);
          expect(at, `lead ${lead}: repairs #105`).toBe(
            pages.findIndex((page) => page.text.includes('First words here')),
          );
          expect(warnings).toBe(0);
        } else {
          expect(signature(pages), `lead ${lead}: untouched`).toEqual(
            signature(base.pages),
          );
          expect(warnings).toBe(0);
        }
      }
      // SCAR-021: the sweep shows the case.
      expect(seen, 'a lead where the plain layout is early').toBeGreaterThan(0);
    },
    600_000,
  );
});

/** Nearby page breaks of the two paper sizes, each chapter isolated by the preset. */
const HEADING_LEADS = [22, 23, 24, 25, 34, 35, 36, 37, 38, 39];
const headingChapter = (lead: number): string =>
  `# Cove ${lead}\n\n${lines(lead, 'Line')}\n\n### Tide Heading ${lead}xxx\n\nOpening passage ${lead}xxx lorem ipsum.[^1] ${SENTENCE}\n\nTail text.\n\n[^1]: Note one.\n`;
function headingPages(pages: readonly PdfPage[], lead: number) {
  const title =
    pages.findIndex((p) => p.text.includes(`Tide Heading ${lead}xxx`)) + 1;
  const prose =
    pages.findIndex((p) => p.text.includes(`Opening passage ${lead}xxx`)) + 1;
  expect(title, `heading for lead ${lead}`).toBeGreaterThan(0);
  expect(prose, `first line for lead ${lead}`).toBeGreaterThan(0);
  return {title, prose};
}

describe('RPG Publisher #105 AC-12 routes', () => {
  it.each([true, false])(
    'Preview keeps the heading with the first line (facing=%s)',
    async (facing) => {
      const stranded = [];
      for (const lead of HEADING_LEADS) {
        const source = headingChapter(lead);
        const base = await plainEarly(source, facing);
        const at = headingPages(base.pages, lead);
        if (at.title < at.prose && !base.early) stranded.push({source, lead});
      }
      expect(
        stranded.length,
        'the preview input reproduces #105 independently of #104',
      ).toBeGreaterThan(0);
      for (const {source, lead} of stranded) {
        const result = await preview(source, facing);
        const at = headingPages(result.pages, lead);
        expect(at.title, `lead ${lead}: heading joins the paragraph`).toBe(
          at.prose,
        );
        expect(result.warnings).toBe(0);
      }
    },
  );

  let release: Promise<Record<string, Output>>;
  it.each(PRESETS)(
    'Publish Game keeps the headings with their paragraphs in $preset',
    async ({preset, facing, trim}) => {
      release ??= publish(
        Object.fromEntries(
          HEADING_LEADS.map((lead) => [`Cove ${lead}`, headingChapter(lead)]),
        ),
      );
      const released = await release;
      const stranded = [];
      for (const lead of HEADING_LEADS) {
        const source = headingChapter(lead).replace('# Cove', '## Cove');
        const base = await plainEarly(source, facing, trim);
        const at = headingPages(base.pages, lead);
        if (at.title < at.prose && !base.early) stranded.push(lead);
      }
      expect(
        stranded.length,
        `${preset}: a chapter reproduces #105 as emitted`,
      ).toBeGreaterThan(0);
      const pages = readPdfPages(released[preset]!.pdf);
      for (const lead of stranded) {
        const at = headingPages(pages, lead);
        expect(
          at.title,
          `${preset}, lead ${lead}: heading joins the paragraph`,
        ).toBe(at.prose);
      }
      expect(released[preset]!.warnings).not.toMatch(
        /stranded|heading.*PDF page/i,
      );
    },
    300_000,
  );
});
