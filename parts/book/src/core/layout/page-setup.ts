// US-009: page geometry, validation, and the `#set page(...)` line.
// Pure core: no Obsidian or I/O imports. All lengths are millimetres.
import type {FontRole} from '../fonts/types';
import {isLength} from '../values';

export interface Margins {
  top: number;
  bottom: number;
  inside: number;
  outside: number;
}

/** Page settings as read from a preset (already merged with Defaults). */
export interface PageSettingsInput {
  trimSize?: string;
  trimWidth?: number;
  trimHeight?: number;
  margins: Margins;
  /** Added to the inside margin on facing pages only. Default 0. */
  gutter?: number;
  /**
   * RPG Publisher US-018 AC-4, D3: the gap between two columns in mm. When
   * given, each column, (text width − gap) / 2, must be at least 20 mm;
   * absent, the built-in 5 mm, not checked.
   */
  columnGap?: number;
  /** Added on all four sides. Default 0. */
  bleed?: number;
  /** Extra area outside the bleed for crop marks. Default 0. */
  slug?: number;
  facingPages: boolean;
}

/**
 * US-019 AC-1, AC-3: what is printed around the text of a body page: the
 * page numbers (folios) and the running header with the chapter title of
 * level `runningHeaderLevel` (1 to 6). Not part of the geometry.
 */
/**
 * US-025 | AC-1: where a top-level heading of a level starts: as it falls
 * (`none`), on a new page, on the next right-hand (odd) page, or on the next
 * left-hand (even) page, which starts a new spread.
 */
export type BreakRule = 'none' | 'page' | 'right' | 'left';

/** US-025 AC-1: the keys of `page.breakBefore`, one per heading level. */
export const BREAK_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'] as const;
export type BreakLevel = (typeof BREAK_LEVELS)[number];

/** US-025 AC-1: the values a rule may take, in the order the rows offer them. */
export const BREAK_RULES: readonly BreakRule[] = [
  'none',
  'page',
  'right',
  'left',
];

/** US-025 AC-1: a rule for every level (the effective settings). */
export type BreakRules = Readonly<Record<BreakLevel, BreakRule>>;

/** US-025 AC-1: no level breaks (the built-in value). */
export const NO_BREAKS: BreakRules = Object.freeze({
  h1: 'none',
  h2: 'none',
  h3: 'none',
  h4: 'none',
  h5: 'none',
  h6: 'none',
});

/**
 * US-026 | AC-2, AC-3 to AC-7, AC-9: the book settings. `signature` is the
 * pages per signature (0 = no padding); the headings of the colophon and the
 * back notes are `hidden` (not written, the label kept) or `printed`.
 */
export interface BookSettings {
  signature: 0 | 4 | 8 | 16 | 32;
  romanFrontMatter: boolean;
  firstChapter: 'left' | 'right';
  colophonHeading: 'hidden' | 'printed';
  backNotesHeading: 'hidden' | 'printed';
}

/** US-026 AC-9: the built-in book settings (nothing changes today's output). */
export const DEFAULT_BOOK: BookSettings = Object.freeze({
  signature: 0,
  romanFrontMatter: false,
  firstChapter: 'left',
  colophonHeading: 'hidden',
  backNotesHeading: 'hidden',
});

/**
 * US-027 | AC-1: the table of contents settings. `depth` 0 writes no contents;
 * an empty `title` writes no title line. `heading` and `position` (the place
 * picked with the menu items, AC-7) exist only when a preset note sets them.
 */
export interface TocSettings {
  depth: number;
  title: string;
  pageNumbers: boolean;
  dotLeaders: boolean;
  heading?: string;
  position?: 'before' | 'after';
}

/** US-027 AC-1: the built-in contents settings (no contents: today's output). */
export const DEFAULT_TOC: Readonly<
  Pick<TocSettings, 'depth' | 'title' | 'pageNumbers' | 'dotLeaders'>
> = Object.freeze({
  depth: 0,
  title: 'Contents',
  pageNumbers: true,
  dotLeaders: true,
});

/**
 * US-028 | AC-1: the image fit settings. `minScale` is the smallest size an
 * image may shrink to, in percent of the size it would otherwise get (10 to
 * 100); 100 turns the rule off (decision 1).
 */
export interface ImagesSettings {
  minScale: number;
  /**
   * US-034 AC-1: images printing below this resolution warn (0 to 2400;
   * 0 = off). Passed on only when a preset or the Defaults set it, so the
   * merged settings are as before; `MIN_DPI_BUILTIN` applies otherwise.
   */
  minDpi?: number;
  /**
   * US-048 AC-3 (#212 parses it from the preset): named per-picture minimum
   * scales in percent (whole 10 to 100, names case-insensitive). Carried on
   * the settings so #211 can resolve a `kind <name>` piece against it.
   * RPG Publisher US-019 AC-7: a kind may be a group with a placement.
   */
  kinds?: ImageKinds;
}

/** RPG Publisher US-019 AC-7: the placements a kind can carry. */
export const IMAGE_PLACES = ['page', 'bleed'] as const;
export type ImagePlace = (typeof IMAGE_PLACES)[number];

/**
 * RPG Publisher US-019 AC-7: one kind of `images.kinds`: a minimum scale in
 * percent (US-048), or a placement with an optional minimum scale. Read the
 * minimum with `kindMin`, never by assuming a number.
 */
export type ImageKind = number | {place: ImagePlace; min?: number};

/** The named kinds of `images.kinds`, as the preset or the Defaults name them. */
export type ImageKinds = Record<string, ImageKind>;

/**
 * US-048 AC-4 | RPG Publisher US-019 AC-7: the minimum scale of a kind in
 * percent, or undefined for a placement without `min` (the preset's
 * `images.minScale` then applies).
 */
export function kindMin(kind: ImageKind): number | undefined {
  return typeof kind === 'number' ? kind : kind.min;
}

/**
 * US-048 AC-4 | RPG Publisher US-019 AC-7: the kind named `name` in `kinds`,
 * without case; undefined when it is not defined.
 */
export function kindOf(name: string, kinds: ImageKinds): ImageKind | undefined {
  const wanted = name.toLowerCase();
  return Object.entries(kinds).find(
    ([key]) => key.toLowerCase() === wanted,
  )?.[1];
}

/** US-034 AC-1: the built-in `images.minDpi`. */
export const MIN_DPI_BUILTIN = 300;

/** US-028 AC-1: the built-in image fit settings (100: today's output). */
export const DEFAULT_IMAGES: Readonly<ImagesSettings> = Object.freeze({
  minScale: 100,
});

/** US-021 AC-10: chapter marginalia row positions before facing-page mirroring. */
export const MARGINALIA_ALIGNS = ['beside', 'left', 'center', 'right'] as const;
export type MarginaliaAlign = (typeof MARGINALIA_ALIGNS)[number];

/** US-021 AC-11: how a picture of the folio row stands against the row's text. */
export const ROW_VERTICAL_ALIGNS = ['top', 'center', 'bottom'] as const;
export type RowVerticalAlign = (typeof ROW_VERTICAL_ALIGNS)[number];

/** RPG Publisher US-023 AC-1: the three slots of a header or a footer. */
export const FURNITURE_SLOTS = ['left', 'centre', 'right'] as const;
export type FurnitureSlot = (typeof FURNITURE_SLOTS)[number];

/** RPG Publisher US-023 AC-1: the two halves of a page's furniture. */
export const FURNITURE_HALVES = ['header', 'footer'] as const;
export type FurnitureHalfName = (typeof FURNITURE_HALVES)[number];

/**
 * RPG Publisher US-023 AC-11: the eleven parts a preset can override, in the
 * order of AC-13 (most specific first).
 */
export const FURNITURE_PARTS = [
  'placedPicture',
  'fullImagePage',
  'cover',
  'addedBlank',
  'padding',
  'chapterOpening',
  'colophon',
  'contents',
  'backNotes',
  'glossary',
  'entriesChapter',
] as const;
export type FurniturePart = (typeof FURNITURE_PARTS)[number];

/**
 * RPG Publisher US-023 AC-2: one item of a slot. `hanging` (AC-6 *Beside the
 * centre*): the row hangs on the right of the centre slot's other items and
 * takes no width. It is set on the marginalia of the built-in's single-page
 * footer (AC-12) and by `marginalia: {beside: true}` in a preset (#114), in the
 * centre slot only and once.
 */
export type FurnitureItem =
  | {kind: 'pageNumber'}
  | {kind: 'runningHeader'}
  | {kind: 'marginalia'; lines?: number; hanging?: true}
  | {kind: 'text'; text: string}
  | {kind: 'picture'; path: string; lines?: number};

/** RPG Publisher US-023 AC-1: the items of the slots that are written. */
export type FurnitureSlots = Partial<Record<FurnitureSlot, FurnitureItem[]>>;

/** RPG Publisher US-023 AC-5: the style keys of a half, as written. */
export interface FurnitureStyle {
  font?: FontRole;
  /** In pt, greater than 0 and at most 200. */
  size?: number;
  /** `#rrggbb`. */
  color?: string;
}

/**
 * RPG Publisher US-023 AC-1: a header or a footer as a preset writes it. A
 * slot that is not written has no entry; `none` and `[]` are an empty list.
 * The half is *explicit* when at least one slot is written (AC-1).
 */
export interface FurnitureHalf {
  slots: FurnitureSlots;
  style?: FurnitureStyle;
}

/** RPG Publisher US-023 AC-12: the override of one part; a half not written is the global one. */
export type FurniturePartOverride = Partial<
  Record<FurnitureHalfName, FurnitureSlots>
>;
export type FurnitureParts = Partial<
  Record<FurniturePart, FurniturePartOverride>
>;

/**
 * US-019 AC-1, US-021 AC-10: the page's folio, running header and marginalia.
 *
 * RPG Publisher US-023: `header`, `footer`, `mirror` and `parts` are set only
 * when the preset note writes the keys (never by the Defaults); the model
 * made of them is `furnitureModel` (core/presets/furniture).
 */
export interface PageFurniture {
  folios: boolean;
  runningHeader: boolean;
  runningHeaderLevel: number;
  marginaliaPictureLines?: number;
  marginaliaAlign?: MarginaliaAlign | 'centre';
  /** US-021 AC-11: a taller picture of the row stands at its top, middle or foot. */
  rowVerticalAlign?: RowVerticalAlign | 'centre';
  header?: FurnitureHalf;
  footer?: FurnitureHalf;
  mirror?: boolean;
  parts?: FurnitureParts;
}

/** Final page size and margins including bleed and slug. */
export interface PageGeometry {
  pageWidth: number;
  pageHeight: number;
  facingPages: boolean;
  /** The slug in mm (US-009 AC-9); the cover keeps it empty (AC-11). 0 without. */
  slug: number;
  /**
   * RPG Publisher US-021 AC-6: the bleed in mm; with the slug it is what the
   * margins hold outside the trimmed page. Absent without bleed.
   */
  bleed?: number;
  /** For single pages `inside` is the left and `outside` the right margin. */
  margins: Margins;
  /** RPG Publisher US-018 AC-4: the gap between two columns in mm. */
  columnGap: number;
}

/** RPG Publisher US-018 AC-4: the gap when nothing sets it, in mm. */
export const DEFAULT_COLUMN_GAP_MM = 5;
/** RPG Publisher US-018 D3: the narrowest column, in mm. */
export const MIN_COLUMN_MM = 20;

export interface PageSetupError {
  field: string;
  message: string;
}

export type PageSetupResult =
  {ok: true; value: PageGeometry} | {ok: false; errors: PageSetupError[]};

export const NAMED_SIZES: Readonly<
  Record<string, {width: number; height: number}>
> = {
  A4: {width: 210, height: 297},
  A5: {width: 148, height: 210},
  A6: {width: 105, height: 148},
  'US Letter': {width: 215.9, height: 279.4},
};

export const BUILTIN_PAGE_PRESETS: Readonly<
  Record<'A5 print' | 'A4 digital', PageSettingsInput>
> = {
  'A5 print': {
    trimSize: 'A5',
    margins: {top: 18, bottom: 22, inside: 15, outside: 15},
    gutter: 5,
    bleed: 3,
    slug: 0,
    facingPages: true,
  },
  'A4 digital': {
    trimSize: 'A4',
    margins: {top: 20, bottom: 20, inside: 20, outside: 20},
    gutter: 0,
    bleed: 0,
    slug: 0,
    facingPages: false,
  },
};

const MIN_TRIM_MM = 50;
const MIN_TEXT_BLOCK_MM = 30;

/** Rounds half up to 2 decimals. */
function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** `18.5` -> `18.5mm`, `18` -> `18mm`, `18.456` -> `18.46mm` (US-009 AC-7). */
export function formatMm(n: number): string {
  return `${round2(n)}mm`;
}

const TRIM_MISSING: PageSetupError = {
  field: 'trimSize',
  message: 'Trim size missing (set trimSize, or both trimWidth and trimHeight)',
};

export function resolvePageSetup(input: PageSettingsInput): PageSetupResult {
  const hasWidth = input.trimWidth !== undefined;
  const hasHeight = input.trimHeight !== undefined;

  // AC-10: trim size must be resolvable.
  let width: number;
  let height: number;
  if (hasWidth && hasHeight) {
    width = input.trimWidth as number;
    height = input.trimHeight as number;
  } else if (hasWidth || hasHeight || input.trimSize === undefined) {
    return {ok: false, errors: [TRIM_MISSING]};
  } else {
    const named = Object.hasOwn(NAMED_SIZES, input.trimSize)
      ? NAMED_SIZES[input.trimSize]
      : undefined;
    if (!named) {
      return {
        ok: false,
        errors: [
          {
            field: 'trimSize',
            message: `Unknown trim size "${input.trimSize}" (use A4, A5, A6, US Letter, or trimWidth and trimHeight)`,
          },
        ],
      };
    }
    width = named.width;
    height = named.height;
  }

  const gutter = input.gutter ?? 0;
  const bleed = input.bleed ?? 0;
  const slug = input.slug ?? 0;
  const m = input.margins;

  // AC-2: numbers and minimum trim.
  const errors: PageSetupError[] = [];
  const checks: [string, number][] = [
    ['margins.top', m.top],
    ['margins.bottom', m.bottom],
    ['margins.inside', m.inside],
    ['margins.outside', m.outside],
    ['gutter', gutter],
    ...(input.columnGap === undefined
      ? []
      : ([['columnGap', input.columnGap]] as [string, number][])),
    ['bleed', bleed],
    ['slug', slug],
  ];
  for (const [field, value] of checks) {
    if (!isLength(value))
      errors.push({field, message: `${field} must be a number of at least 0`});
  }
  if (!(width >= MIN_TRIM_MM))
    errors.push({
      field: 'trimWidth',
      message: `trimWidth must be at least ${MIN_TRIM_MM} mm`,
    });
  if (!(height >= MIN_TRIM_MM))
    errors.push({
      field: 'trimHeight',
      message: `trimHeight must be at least ${MIN_TRIM_MM} mm`,
    });
  if (errors.length > 0) return {ok: false, errors};

  const textWidth =
    width - m.inside - m.outside - (input.facingPages ? gutter : 0);
  const textHeight = height - m.top - m.bottom;
  if (textWidth < MIN_TEXT_BLOCK_MM) {
    errors.push({
      field: 'margins',
      message: `Text block would be only ${round2(textWidth)} mm wide (minimum ${MIN_TEXT_BLOCK_MM} mm)`,
    });
  }
  if (textHeight < MIN_TEXT_BLOCK_MM) {
    errors.push({
      field: 'margins',
      message: `Text block would be only ${round2(textHeight)} mm high (minimum ${MIN_TEXT_BLOCK_MM} mm)`,
    });
  }
  if (errors.length > 0) return {ok: false, errors};

  // RPG Publisher US-018 AC-4, D3: a gap that is given leaves two columns of
  // at least 20 mm.
  const columnGap = input.columnGap ?? DEFAULT_COLUMN_GAP_MM;
  if (input.columnGap !== undefined) {
    const column = (textWidth - columnGap) / 2;
    if (round2(column) < MIN_COLUMN_MM) {
      return {
        ok: false,
        errors: [
          {
            field: 'columnGap',
            message: `Columns would be only ${round2(column)} mm wide (minimum ${MIN_COLUMN_MM} mm)`,
          },
        ],
      };
    }
  }

  // AC-3, AC-4, AC-9: bleed and slug on all four sides; gutter on facing pages only.
  const edge = bleed + slug;
  return {
    ok: true,
    value: {
      pageWidth: width + 2 * edge,
      pageHeight: height + 2 * edge,
      facingPages: input.facingPages,
      slug,
      ...(bleed > 0 ? {bleed} : {}),
      margins: {
        top: m.top + edge,
        bottom: m.bottom + edge,
        inside: m.inside + (input.facingPages ? gutter : 0) + edge,
        outside: m.outside + edge,
      },
      columnGap,
    },
  };
}

export function emitPageSetup(g: PageGeometry): string {
  const m = g.margins;
  const sides = g.facingPages
    ? `top: ${formatMm(m.top)}, bottom: ${formatMm(m.bottom)}, inside: ${formatMm(m.inside)}, outside: ${formatMm(m.outside)}`
    : `top: ${formatMm(m.top)}, bottom: ${formatMm(m.bottom)}, left: ${formatMm(m.inside)}, right: ${formatMm(m.outside)}`;
  return `#set page(width: ${formatMm(g.pageWidth)}, height: ${formatMm(g.pageHeight)}, margin: (${sides}))`;
}
