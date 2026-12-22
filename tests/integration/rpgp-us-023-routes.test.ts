// RPG Publisher US-023 (#107) AC-4, AC-9, AC-15, AC-16 — the header and footer
// slots through the routes the Book PDF tests do not take (test plan 27, and
// the route halves of 5, 15 and 19): Publish Game (Compile, then Book's publish
// export), the exported Typst folder of that publish compiled again with its
// copied assets, and the Book preview (its PDF and its count of warnings after
// the compile), SCAR-046. Two presets through the real chain (SCAR-037): an A5
// print preset with a header (a text and a 3-line picture at a 16 mm top
// margin: it is shrunk) and an explicit footer next to `folios: false` (the
// conflict warning), and an A4 screen preset with a header picture that is not
// in the vault (`PAGE_PICTURE_MISSING`). The same pages and the same warning
// codes and texts must come out of every route; a preset with a bad slot name is
// refused with its line in the preview and not published. Red until #107 is
// implemented (G2, 2026-12-22): the new keys are ignored today, so no header
// text, no picture and no warning is there; the controls (named so) pass today.
// Invented text only (SCAR-035); generous limits (SCAR-030); each publish has
// its own temporary folder (SCAR-047).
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
  conflictText,
  MSG,
} from '../../parts/book/tests/support/rpgp-us-023-measures';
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

/** Limits in ms, as rpgp-issue-106-routes (SCAR-030): 3.5 times the slower time seen there. */
const PREVIEW_LIMIT = 60_000;
const PUBLISH_LIMIT = 180_000;

const A5_NAME = 'A5 Lantern Print';
const A4_NAME = 'A4 Lantern Screen';
const MISSING = 'Gone Light.png';
/** Letters and digits only, lower case: a copied file's name may be sanitised. */
const letters = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The page group of the A5 preset: line numbers below are those of the note. */
const A5_KEYS = [
  '  folios: false', // line 11 of the note
  '  header:',
  '    left: [{text: "Lantern Coast"}]',
  `    right: [{picture: {path: "${PICTURE}", lines: 3}}]`,
  '  footer:',
  '    right: [marginalia, pageNumber]',
];
const A4_KEYS = [
  '  header:',
  `    right: [{picture: {path: "${MISSING}"}}, {text: "Lantern Coast"}]`,
];

const presetText = (
  facing: boolean,
  top: number,
  keys: string[],
  tail: string[] = [],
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
    '  runningHeader: true',
    `  margins: {top: ${top}, bottom: 22, inside: 20, outside: 18}`,
    ...keys,
    'entries:',
    '  statblock:',
    '    stats: [{key: might, label: Might}, {key: wits, label: Wits}]',
    ...tail,
    '---',
    '',
  ].join('\n');

const PRESETS = [
  {preset: A5_NAME, facing: true, top: 13, keys: A5_KEYS},
  {preset: A4_NAME, facing: false, top: 22, keys: A4_KEYS},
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

/** Publishes the book with the presets of `PRESETS` (or the one text `only`). */
async function publish(presets: {preset: string; text: string}[]): Promise<{
  kind: string;
  complete?: boolean;
  outputs: Record<string, Output>;
}> {
  const rig = await publishRig({
    prepareVault: (root) => {
      for (const [name, text] of Object.entries({
        'Lantern Coast Book': START,
        ...chapters(true),
      }))
        writeFileSync(join(root, `${name}.md`), text);
      writeFileSync(join(root, PICTURE), pictureBytes());
      for (const {preset, text} of presets)
        writeFileSync(join(root, PRESETS_FOLDER, `${preset}.md`), text);
    },
  });
  try {
    // US-006, rule 8: a refused book is a failed part of a run that still
    // ends `published` with `complete: false`; its folder is not written.
    const outcome = (await rig.publish()) as {
      kind: string;
      result?: {complete?: boolean};
    };
    const outputs: Record<string, Output> = {};
    if (outcome.kind === 'published')
      for (const {preset} of presets) {
        const folder = join(rig.release, '_build', 'book', preset);
        if (!existsSync(folder)) continue;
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
        outputs[preset] = {
          pdf: new Uint8Array(
            readFileSync(
              join(rig.release, `Lantern Coast 1.2.0 - ${preset}.pdf`),
            ),
          ),
          typ: readFileSync(join(folder, 'Lantern Coast Book.typ'), 'utf8'),
          files,
          warnings: existsSync(report) ? readFileSync(report, 'utf8') : '',
        };
      }
    return {kind: outcome.kind, complete: outcome.result?.complete, outputs};
  } finally {
    rig.dispose();
  }
}

/** The pages the preview draws of the one-note book and the count it shows after its compile. */
async function preview(
  text: string,
): Promise<{pages: PdfPage[]; warnings: number}> {
  const {deps} = await previewRig(text, oneNote());
  const files = [RIG_NOTE, `Sample/${PICTURE}`, PICTURE];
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
        // An error ends the wait at once (thrown below), not after the limit.
        if (controller.state.status === 'error') return;
        expect(controller.state.status).toBe('ready');
      },
      {timeout: PREVIEW_LIMIT, interval: 50},
    );
    if (controller.state.status === 'error')
      throw new Error(controller.state.error ?? 'preview failed');
    const {warnings} = controller.state;
    if (warnings === null) throw new Error('the preview shows no count');
    return {pages: controller.state.pages!.document as PdfPage[], warnings};
  } finally {
    controller.dispose();
  }
}

const seen = (pages: PdfPage[]) =>
  pages.map(
    ({footer, header, headerRuns, footerRuns, headerImages, footerImages}) => ({
      header,
      footer,
      headerRuns,
      footerRuns,
      headerImages,
      footerImages,
    }),
  );
const rows = (
  report: string,
  code: string,
): {message: string; line: number}[] =>
  [
    ...report.matchAll(new RegExp(`\\| ${code} \\| (.*) \\| (\\d+) \\|`, 'g')),
  ].map((m) => ({
    // G4 follow-up (2026-12-22). Old: the cell as the report writes it, with
    // US-006's escapes (`\\[1\\]`); new: the cell with those escapes undone
    // (`\\`, `\|`, `\[`, `\]`), as the reader of the report sees it.
    message: m[1]!.replace(/\\([\\|[\]])/g, '$1'),
    line: Number(m[2]),
  }));

let published: Record<string, Output>;
beforeAll(async () => {
  const done = await publish(
    PRESETS.map(({preset, facing, top, keys}) => ({
      preset,
      text: presetText(facing, top, keys),
    })),
  );
  expect(done.kind).toBe('published');
  published = done.outputs;
}, PUBLISH_LIMIT);

describe.each(PRESETS)(
  'RPG Publisher #107 Publish Game: $preset',
  ({preset, facing, top, keys}) => {
    const pages = () => readPdfPages(published[preset]!.pdf);

    it('AC-1, AC-6: the published book’s header prints the words of the slot on every body page, and the picture where it is found', () => {
      const body = pages().slice(1);
      expect(body.length).toBeGreaterThan(3);
      for (const [i, page] of body.entries())
        expect(
          page.headerRuns.map((r) => r.text.trim()),
          `page ${i + 2} header`,
        ).toContain('Lantern Coast');
      const pictured = body.filter((p) => p.headerImages.length > 0);
      if (preset === A5_NAME)
        expect(pictured.length, 'the picture is in the header').toBe(
          body.length,
        );
      else expect(pictured, 'a missing picture prints nothing').toHaveLength(0);
    });

    it(
      'AC-16 (SCAR-046): the exported Typst folder compiled again and the Book preview show the same headers and footers as the published PDF',
      async () => {
        const shown = seen(pages());
        const {typ, files} = published[preset]!;
        // Jeeves, #111 G4: both books print the chapter row's picture in the
        // built-in footer, so one file is copied for each; in A5 the header
        // picture is the same file (copied once, AC-9). The missing picture
        // of A4 is never copied.
        expect(
          Object.keys(files).length,
          'one picture is copied (the chapter row’s; A5’s header uses the same file)',
        ).toBe(1);
        expect(
          Object.keys(files).some((path) =>
            letters(path).includes(letters(MISSING.replace(/\.png$/, ''))),
          ),
          'the missing picture is not copied',
        ).toBe(false);
        const done = await compiler.compile({
          file: 'main.typ',
          source: typ,
          files,
          fonts: FONTS,
        });
        if (!done.ok) throw new Error(done.error);
        expect(seen(readPdfPages(done.pdf))).toEqual(shown);
        const {pages: previewed} = await preview(presetText(facing, top, keys));
        expect(seen(previewed)).toEqual(shown);
      },
      PREVIEW_LIMIT,
    );
  },
);

describe('RPG Publisher #107 warnings in every route', () => {
  // Owner 2026-12-22: an old key warns beside an explicit half even at its
  // built-in value (AC-4, once per old key): the A5 preset's
  // `runningHeader: true` beside its explicit header gives the second row.
  it('AC-4, AC-16: `PAGE_FURNITURE_CONFLICT` is reported once per old key: the explicit footer next to `folios: false` and the explicit header next to `runningHeader: true`, with the lines of both keys and the preset’s name', () => {
    const got = rows(published[A5_NAME]!.warnings, 'PAGE_FURNITURE_CONFLICT');
    expect(got).toHaveLength(2);
    expect(got.map((row) => row.message).sort()).toEqual(
      [
        conflictText('footer', 15, 'folios', 11, A5_NAME),
        conflictText('header', 12, 'runningHeader', 9, A5_NAME),
      ].sort(),
    );
  });

  it('AC-9, AC-16: `MARGINALIA_PICTURE_SHRUNK` names the header picture, its key and the preset (3 lines do not fit at a 13 mm top margin, bottom)', () => {
    const got = rows(published[A5_NAME]!.warnings, 'MARGINALIA_PICTURE_SHRUNK');
    expect(got).toHaveLength(1);
    expect(got[0]!.message).toContain(`The header picture "${PICTURE}"`);
    expect(got[0]!.message).toContain(
      `is set to 3 lines (page.header.right[1] of preset "${A5_NAME}")`,
    );
    expect(got[0]!.message).toContain('below the trim edge');
  });

  it('AC-9, AC-16: `PAGE_PICTURE_MISSING` is reported once for the path that is not in the vault, and the rest of the slot is printed', () => {
    const got = rows(published[A4_NAME]!.warnings, 'PAGE_PICTURE_MISSING');
    expect(got).toHaveLength(1);
    expect(got[0]!.message).toBe(
      `Header picture "${MISSING}" (page.header.right[1]) was not found; it is not printed`,
    );
  });

  it(
    'AC-16: the preview’s count after its compile is the number of rows of the export report, for each preset',
    async () => {
      for (const {preset, facing, top, keys} of PRESETS) {
        const {warnings} = await preview(presetText(facing, top, keys));
        const expected =
          rows(published[preset]!.warnings, 'PAGE_PICTURE_MISSING').length +
          rows(published[preset]!.warnings, 'PAGE_FURNITURE_CONFLICT').length +
          rows(published[preset]!.warnings, 'MARGINALIA_PICTURE_SHRUNK').length;
        expect(expected, `${preset}: the report has rows`).toBeGreaterThan(0);
        const base = await preview(presetText(facing, top, []));
        expect(warnings, preset).toBe(base.warnings + expected);
      }
    },
    PREVIEW_LIMIT * 2,
  );
});

describe('RPG Publisher #107 a preset with a problem', () => {
  const bad = (): string =>
    presetText(true, 13, ['  footer:', '    middle: []']);

  it(
    'AC-15, AC-16: the preview shows the error of the preset with the line of the key: `page.footer.middle is not a slot: use left, centre or right (line N)`',
    async () => {
      const shown = await preview(bad()).then(
        () => 'no error: the preview was drawn',
        (error: unknown) => (error as Error).message,
      );
      expect(shown).toContain(`${MSG.notSlot('page.footer.middle')} (line 12)`);
    },
    PREVIEW_LIMIT,
  );

  it(
    'AC-15, AC-16: Publish Game refuses the book of that preset and publishes nothing',
    async () => {
      const done = await publish([{preset: A5_NAME, text: bad()}]);
      // US-006, rule 8: the run ends incomplete and the book is not written.
      expect(done.kind).toBe('published');
      expect(done.complete).toBe(false);
      expect(done.outputs[A5_NAME]).toBeUndefined();
    },
    PUBLISH_LIMIT,
  );
});
