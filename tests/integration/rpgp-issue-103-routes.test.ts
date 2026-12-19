// RPG Publisher US-022 AC-11 "Footnote text before its mark" (#103): the
// FOOTNOTE_BEFORE_MARK warning through the
// routes the Book tests do not take: Publish Game (Compile, then Book's
// publish export) and the Book preview. The Book export and the exported
// Typst are covered in parts/book/tests/integration/rpgp-issue-103-footnote-
// before-mark-pdf.test.ts. Read from the PDF (SCAR-015): marks and numbered
// footnote texts per page (texts start with "Note"). One publish in a
// private temporary folder (SCAR-047, through the publish rig); its book
// holds one chapter per lead length, so one publish sweeps the page break
// (SCAR-021). SCAR-030: the publish is one compile loop of a ~60-page book;
// 300 s for a loaded machine; the preview sweep 600 s.
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {preparePreview} from '../../parts/book/src/plugin/preview/request';
import {previewRig, RIG_NOTE} from '../../parts/book/tests/support/book-rig';
import {readPdfPages, type PdfPage} from '../../parts/book/tests/support/pdf';
import {LoopbackWorker} from '../../parts/book/tests/support/fake-worker';
import {createTypstCompiler} from '../../parts/book/src/plugin/compiler';
import {PRESETS_FOLDER} from '../fixtures/lantern-coast/generate';
import {publishRig} from '../support/publish-rig';
import {footnoteEarlyWarnings} from '../../parts/book/src/core/emit';

const rowsOf = (warnings: string): string[] =>
  warnings.match(
    /\| FOOTNOTE_BEFORE_MARK \| Footnote \d+ prints on PDF page \d+, before its mark on PDF page \d+/g,
  ) ?? [];

vi.mock(
  'obsidian',
  async () => await import('../../parts/book/tests/support/fake-obsidian'),
);

const PRESETS = [
  {preset: 'A5 Lantern Print', facing: true},
  {preset: 'A4 Lantern Screen', facing: false},
];
/** No heading numbers and no folios: a number on the page is a footnote's. */
const presetText = (facing: boolean, trim = 'A5'): string =>
  [
    '---',
    'schemaVersion: 1',
    'headingNumbering: none',
    'page:',
    `  trimSize: ${trim}`,
    `  facingPages: ${facing}`,
    '  folios: false',
    '  runningHeader: false',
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

const LONG =
  'lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(
    5,
  );
const lines = (n: number, word: string): string =>
  Array.from({length: n}, (_, i) => `${word} ${i}.`).join('\n\n');

/** A chapter: `lead` lines, then a callout whose line ends in a long footnote. */
const boxNote = (lead: number): string =>
  `# Box ${lead}\n\n${lines(lead, 'Line')}\n\n> [!note] Box\n> Boxed lorem ipsum dolor sit amet.[^1]\n\nAfter.[^2]\n\n${lines(6, 'Tail')}\n\n[^1]: Note carried ${LONG}\n[^2]: Note own.\n`;
/** A two-column chapter: `lead` lines, a marked paragraph, an own footnote. */
const colsNote = (lead: number): string =>
  `# Cols ${lead}\n\n## Rules %% columns %%\n\n${lines(lead * 2, 'Line')}\n\nColumn paragraph lorem ipsum.[^1]\n\nAfter.[^2]\n\n${lines(30, 'Tail')}\n\n[^1]: Note carried ${LONG}\n[^2]: Note own.\n`;

const BOX_LEADS = Array.from({length: 31}, (_, i) => 10 + i);
const COLS_LEADS = Array.from({length: 17}, (_, i) => 10 + i);

interface Placed {
  markPage: number;
  textPage: number;
}
/**
 * Marks and footnote texts per page, read as parts/book/tests/support/
 * footnote-pages.ts reads them (not imported: that module loads the Book
 * test fonts by a path relative to parts/book): a purely numeric run followed
 * by a run starting "Note" is a footnote text, any other purely numeric run
 * a mark.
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
      for (const {preset, facing} of PRESETS)
        writeFileSync(
          join(root, PRESETS_FOLDER, `${preset}.md`),
          presetText(facing, preset.startsWith('A4') ? 'A4' : 'A5'),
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

let boxes: Record<string, Output>;
let cols: Record<string, Output>;
beforeAll(async () => {
  boxes = await publish(
    Object.fromEntries(BOX_LEADS.map((l) => [`Box ${l}`, boxNote(l)])),
  );
  cols = await publish(
    Object.fromEntries(COLS_LEADS.map((l) => [`Cols ${l}`, colsNote(l)])),
  );
}, 600_000);

describe.each(PRESETS)(
  'RPG Publisher #103 Publish Game: $preset',
  ({preset}) => {
    it('AC-11 #103: callouts: one FOOTNOTE_BEFORE_MARK per footnote printed before its mark', () => {
      const list = placed(readPdfPages(boxes[preset]!.pdf));
      expect(list.length).toBe(BOX_LEADS.length * 2);
      const found = early(list);
      expect(
        found.length,
        'a footnote printed before its mark',
      ).toBeGreaterThan(0);
      expect(rowsOf(boxes[preset]!.warnings).length).toBe(found.length);
    });

    it('AC-11 #103: two columns: one FOOTNOTE_BEFORE_MARK per footnote printed before its mark', () => {
      const found = early(placed(readPdfPages(cols[preset]!.pdf)));
      const rows = rowsOf(cols[preset]!.warnings);
      expect(
        found.length,
        'a footnote printed before its mark',
      ).toBeGreaterThan(0);
      expect(rows.length).toBe(found.length);
    });
  },
);

describe('RPG Publisher #103 Book preview', () => {
  /** The preview's pages and its FOOTNOTE_BEFORE_MARK warnings. */
  async function preview(source: string, facing: boolean) {
    const {deps} = await previewRig(presetText(facing), source);
    const result = await preparePreview(deps, RIG_NOTE, {
      downsample: async () => null,
      bundledFonts: FONTS,
    });
    if (!result.ok) throw new Error(result.error);
    const done = await compiler.compile(result.request);
    if (!done.ok) throw new Error(done.error);
    return {
      pages: readPdfPages(done.pdf),
      warned: footnoteEarlyWarnings(done.footnoteEarly ?? []),
    };
  }

  it.each([true, false])(
    'AC-11 #103: a callout: the preview counts one warning per footnote printed before its mark (facing=%s)',
    async (facing) => {
      let seen = 0;
      for (let lead = 10; lead <= 40; lead++) {
        const {pages, warned} = await preview(boxNote(lead), facing);
        const found = early(placed(pages));
        expect(warned.length, `lead ${lead}`).toBe(found.length);
        seen += found.length;
      }
      expect(
        seen,
        'the sweep printed a footnote before its mark',
      ).toBeGreaterThan(0);
    },
    600_000,
  );
});
