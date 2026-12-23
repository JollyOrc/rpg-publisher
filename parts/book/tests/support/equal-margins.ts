// Test support for RPG Publisher #118 (US-009 AC-15, equal margins on single
// pages): the page setups of the examples, the exports that report a failure
// as a value (so a test that fails today fails at its assertion, not at a
// thrown "no PDF written"), the invented books, the readers of the facts the
// AC compares with its reference, and the Typst CLI as the second reader of
// the written `.typ` (SCAR-046).
//
// The reference of AC-15 is the same note on single pages with the bottom
// margin 0.01 mm larger: Typst keeps the named sides there, so that route
// never failed (measured 2026-12-23, #118 G0).
// Everything here is invented (SCAR-035): filler words, the headings
// `Rules Chapter`, `Gear Section`, the generated picture `grid.png`.
import {
  BUILTIN_PAGE_PRESETS,
  resolvePageSetup,
  type PageGeometry,
  type PageSettingsInput,
} from '../../src/core/layout/page-setup';
import {expect} from 'vitest';
import {buildPreviewRequest} from '../../src/plugin/preview/request';
import {
  BOOK_FONTS,
  BOOK_IMAGES,
  bookCompiler,
  convertBook,
  type BookOptions,
} from './book';
import {png} from './images';
import {
  GRID,
  exportBook,
  filler,
  type ExportOptions,
  type Exported,
} from './keep-last-check';
import {
  differences,
  factsOfPages,
  labels,
  missingLabels,
  type Facts,
} from './equal-margins-facts';
import {readPdfPages, type PdfPage} from './pdf';
import {LANTERN, PICTURES, pageNote, withPreset} from './rpgp-us-023';

export {LANTERN};
export * from './equal-margins-facts';

/**
 * The time limit of a test that exports (SCAR-030): measured 2026-12-23, one
 * export of these invented books takes 0.5 to 2 s, the Typst CLI about 2 s
 * more; the limit leaves a wide margin for a slow machine.
 */
export const LIMIT = 120_000;

/** The four margins in mm, as the page settings write them. */
export interface Sides {
  top: number;
  bottom: number;
  inside: number;
  outside: number;
}

/** The built-in `A4 digital` preset of US-009 AC-6, as written (single pages, 20/20/20/20, bleed 0). */
export const A4_DIGITAL: PageSettingsInput = {
  ...BUILTIN_PAGE_PRESETS['A4 digital'],
};

/** `input` with other margins (and, when given, other bleed or facing). */
export const withMargins = (
  input: PageSettingsInput,
  margins: Sides,
  more: Partial<PageSettingsInput> = {},
): PageSettingsInput => ({...input, margins, ...more});

/** The same page with the bottom margin 0.01 mm larger: AC-15's reference. */
export const referenceOf = (input: PageSettingsInput): PageSettingsInput => ({
  ...input,
  margins: {...input.margins, bottom: input.margins.bottom + 0.01},
});

/** An A5 page of single pages with the four margins equal and a bleed (AC-15's composed case). */
export const A5_EQUAL: PageSettingsInput = {
  trimSize: 'A5',
  margins: {top: 15, bottom: 15, inside: 15, outside: 15},
  gutter: 0,
  bleed: 3,
  slug: 0,
  facingPages: false,
};

/** The geometry of `input`; throws when the test's own setup is invalid. */
export function geometryOf(input: PageSettingsInput): PageGeometry {
  const result = resolvePageSetup(input);
  if (!result.ok) {
    throw new Error(
      `the test page setup is invalid: ${JSON.stringify(result)}`,
    );
  }
  return result.value;
}

/** What one export gave: the exported book, or why no PDF was written. */
export type Attempt =
  {ok: true; exported: Exported} | {ok: false; error: string};

/** What a run is set up with. */
export interface Setup {
  /** The page of the book (US-009). */
  page: PageSettingsInput;
  /** `images.minScale`; default 100 (the preset default). */
  minScale?: number;
  /** A page break before every heading of level 1 and 2 (keeps the sections of a composed book apart). */
  breaks?: boolean;
  /** The YAML lines of the preset's `page:` group beyond the geometry (header/footer rows). */
  pageYaml?: string;
}

/** The export options of `setup`. */
export function optionsOf(setup: Setup): ExportOptions {
  const geometry = geometryOf(setup.page);
  const base: BookOptions = {
    facingPages: geometry.facingPages,
    over: {page: geometry} as never,
    extra: {
      images: {minScale: setup.minScale ?? 100},
      ...(setup.breaks === true ? {breakBefore: {h1: 'page', h2: 'page'}} : {}),
    },
    images: PICTURES,
  };
  return setup.pageYaml === undefined
    ? base
    : withPreset(pageNote(setup.pageYaml), base);
}

/**
 * Exports `source` on `setup` through `runExport` with the real compiler. A
 * run that wrote no PDF is returned as `{ok: false}` with the export's own
 * message; any other failure is thrown (it is not the defect of #118).
 */
export async function attempt(source: string, setup: Setup): Promise<Attempt> {
  try {
    return {ok: true, exported: await exportBook(source, optionsOf(setup))};
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.startsWith('no PDF written'))
      return {ok: false, error: message};
    throw error;
  }
}

/**
 * The exported book of `run`. A run without PDF fails here, at the feature
 * assertion, with the export's message (AC-15: "the PDF is written").
 */
export function written(run: Attempt): Exported {
  expect(
    run.ok,
    run.ok
      ? ''
      : `AC-15: no PDF was written (${run.error.replace(/\s+/g, ' ').slice(0, 240)})`,
  ).toBe(true);
  if (!run.ok) throw new Error('unreachable');
  return run.exported;
}

// ---------------------------------------------------------------- preview

/** What the preview's compile gave: its pages, or the compiler's error. */
export type PreviewAttempt =
  {ok: true; pages: PdfPage[]} | {ok: false; error: string};

/**
 * The preview of `source` on `setup` (US-012): the request that
 * `buildPreviewRequest` makes of the converted note (the export's Typst
 * with the one line that switches column balancing off), compiled once with
 * the real compiler, the way the preview panel does: as a vector document
 * (the panel's compile) and as a PDF (to read the pages). A failure of either
 * is returned as a value.
 */
export async function previewOf(
  source: string,
  setup: Setup,
): Promise<PreviewAttempt> {
  const images: Record<string, Uint8Array> = {
    ...BOOK_IMAGES,
    [GRID]: png(800, 800),
    ...PICTURES,
  };
  const options = optionsOf(setup);
  const converted = await convertBook(source, {
    ...options,
    images: {[GRID]: images[GRID] as Uint8Array, ...options.images},
  });
  const request = await buildPreviewRequest({
    noteName: 'Rules',
    typ: converted.typ,
    uses: converted.assets,
    template: null,
    fonts: [...BOOK_FONTS],
    readAsset: async (from: string) => images[from] as Uint8Array,
    downsample: async () => null,
  });
  const vector = await bookCompiler().compileVector(request);
  if (!vector.ok) return {ok: false, error: vector.error};
  const pdf = await bookCompiler().compile(request);
  if (!pdf.ok) return {ok: false, error: pdf.error};
  return {ok: true, pages: readPdfPages(pdf.pdf)};
}

/** The pages of a preview, or a failure at the feature assertion (AC-15: the preview compiles). */
export function previewed(run: PreviewAttempt): PdfPage[] {
  expect(
    run.ok,
    run.ok
      ? ''
      : `AC-15: the preview did not compile (${run.error.replace(/\s+/g, ' ').slice(0, 240)})`,
  ).toBe(true);
  if (!run.ok) throw new Error('unreachable');
  return run.pages;
}

/** Header and footer rows with a picture each (RPG Publisher US-023 AC-9), over a book of several pages. */
export const FURNITURE_YAML = `header:\n  right: [{text: "Lantern Coast"}, {picture: {path: "${LANTERN}"}}]\nfooter:\n  left: [{picture: {path: "${LANTERN}"}}]`;
export const FURNITURE_BOOK = `# Rules Chapter\n\n${filler(40, 'Run')}`;
export const FURNITURE_LABELS = ['Rules Chapter', ...labels('Run', 40)];

/** The facts of `exported` for `wanted` labels. */
export function factsOf(exported: Exported, wanted: readonly string[]): Facts {
  return {
    ...factsOfPages(exported.pages, wanted),
    decisions: (exported.compiles.at(-1)?.fit ?? []).map((f) => String(f.d)),
    report: exported.report,
  };
}

/**
 * Exports `source` on `setup` and on its reference (bottom margin + 0.01 mm)
 * and returns both. The reference must be written and hold every label and
 * (when `pictures`) a picture: a control that the comparison is not vacuous
 * (SCAR-015, SCAR-023).
 */
export async function withReference(
  source: string,
  setup: Setup,
  wanted: readonly string[],
): Promise<{run: Attempt; reference: Exported; ref: Facts}> {
  const reference = written(
    await attempt(source, {...setup, page: referenceOf(setup.page)}),
  );
  const gone = missingLabels(reference.pages, wanted);
  if (gone.length > 0) {
    throw new Error(
      `the reference book lost its text (${gone.slice(0, 3).join(', ')}…): the test input is wrong`,
    );
  }
  return {
    run: await attempt(source, setup),
    reference,
    ref: factsOf(reference, wanted),
  };
}

/**
 * AC-15: `source` on `setup` is written (the feature assertion) and gives the
 * pages of its reference (`differences` is empty). Returns both exports and
 * the reference's facts for the test's own premise controls.
 */
export async function sameAsReference(
  source: string,
  setup: Setup,
  wanted: readonly string[],
): Promise<{got: Exported; reference: Exported; ref: Facts}> {
  const {run, reference, ref} = await withReference(source, setup, wanted);
  const got = written(run);
  expect(differences(factsOf(got, wanted), ref)).toEqual([]);
  return {got, reference, ref};
}
