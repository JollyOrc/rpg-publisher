// US-008 AC-1, AC-12, AC-14: preset, Defaults and built-ins become the input of
// `convert`. Pure core: no Obsidian, Node, or I/O imports.
import {DEFAULT_COVER, type CoverSettings} from '../cover/types';
import {mergeFonts, type FontsSettings} from '../fonts/types';
import type {
  CalloutsSettings,
  ColorMode,
  DetailsSettings,
  EntriesSettings,
  HeadingRulesSettings,
} from '../markers';
import {
  BREAK_LEVELS,
  DEFAULT_BOOK,
  DEFAULT_COLUMN_GAP_MM,
  DEFAULT_IMAGES,
  DEFAULT_TOC,
  NO_BREAKS,
  resolvePageSetup,
  type BookSettings,
  type BreakRules,
  type ImagesSettings,
  type PageFurniture,
  type PageGeometry,
  type PageSettingsInput,
  type TocSettings,
} from '../layout/page-setup';
import type {DecorationSettings} from '../layout/decoration';
import {isLength} from '../values';
import type {Warning} from '../emit/context';
import {
  conflictMessage,
  furnitureConflicts,
  type FurnitureConflict,
} from './furniture';
import type {PresetError} from './parse';
import {
  BUILTIN_DEFAULTS,
  type PagePresetFields,
  type PresetFields,
} from './schema';

/** Every field with a value: the preset's, else the Defaults', else built-in. */
export interface ResolvedFields {
  highlightColor: string;
  headingNumbering: string;
  externalLinkFootnotes: boolean;
  /** US-018 AC-1: page numbers after internal links, field by field. */
  linkPageNumbers: boolean;
  linkPageLevel: number;
  linkPageWord: string;
  template: string | null;
  page: PageSettingsInput;
  /** US-019 AC-1: the page furniture, field by field. */
  pageFurniture: PageFurniture;
  /** US-025 AC-1: the break rules, level by level. */
  breakBefore: BreakRules;
  /** US-026 AC-9: the book settings, field by field. */
  book: BookSettings;
  /** US-027 AC-1: the contents settings, field by field; the place from the preset. */
  toc: TocSettings;
  /** US-028 AC-1: the image fit settings, field by field. */
  images: ImagesSettings;
}

/** US-019 AC-1: the furniture keys of `page`; never part of the geometry. */
const FURNITURE_KEYS = [
  'folios',
  'runningHeader',
  'runningHeaderLevel',
  'marginaliaPictureLines',
  'marginaliaAlign',
  'rowVerticalAlign',
  // US-025 AC-1: the break rules are no geometry either.
  'breakBefore',
  // RPG Publisher US-018 AC-4, D6: the gap is chosen by `effectiveSettings`.
  'columnGap',
  // RPG Publisher US-023 AC-1: the header and footer keys, preset notes only.
  'header',
  'footer',
  'parts',
  'mirror',
] as const;

/** Copies the set values of `layer` over `target` (undefined is not set; null never gets here, the parser drops it). */
function overlayPage(
  target: PageSettingsInput,
  layer: PagePresetFields | undefined,
): void {
  if (layer === undefined) return;
  // US-009 AC-14: the trim size is one group; a layer that sets any part of it
  // replaces all of it (a preset keeps its own size, whatever the Defaults hold).
  if (
    layer.trimSize !== undefined ||
    layer.trimWidth !== undefined ||
    layer.trimHeight !== undefined
  ) {
    delete target.trimSize;
    delete target.trimWidth;
    delete target.trimHeight;
  }
  const {margins, ...rest} = layer;
  for (const [key, value] of Object.entries(rest)) {
    // US-019: the furniture is resolved on its own (resolveFields).
    if ((FURNITURE_KEYS as readonly string[]).includes(key)) continue;
    if (value !== undefined) {
      (target as unknown as Record<string, unknown>)[key] = value;
    }
  }
  if (margins !== undefined) {
    for (const [side, value] of Object.entries(margins)) {
      if (value !== undefined) {
        (target.margins as unknown as Record<string, number>)[side] = value;
      }
    }
  }
}

/**
 * US-008 AC-1: effective value = preset value if set, else Defaults value if
 * set, else built-in. Nested page settings merge field by field. The
 * arguments are not changed.
 */
export function resolveFields(
  preset: PresetFields,
  defaults: PresetFields,
): ResolvedFields {
  const pick = <
    K extends
      | 'highlightColor'
      | 'headingNumbering'
      | 'externalLinkFootnotes'
      | 'linkPageNumbers'
      | 'linkPageLevel'
      | 'linkPageWord'
      | 'template',
  >(
    key: K,
  ): NonNullable<PresetFields[K]> | (typeof BUILTIN_DEFAULTS)[K] =>
    preset[key] ?? defaults[key] ?? BUILTIN_DEFAULTS[key];
  const {
    folios,
    runningHeader,
    runningHeaderLevel,
    marginaliaPictureLines,
    marginaliaAlign,
    rowVerticalAlign,
    columnGap,
    ...geometry
  } = BUILTIN_DEFAULTS.page;
  void columnGap;
  const page: PageSettingsInput = {
    ...geometry,
    margins: {...BUILTIN_DEFAULTS.page.margins},
  };
  // US-019 AC-1: preset, else Defaults, else built-in, field by field.
  const pageFurniture: PageFurniture = {
    folios: preset.page?.folios ?? defaults.page?.folios ?? folios,
    runningHeader:
      preset.page?.runningHeader ??
      defaults.page?.runningHeader ??
      runningHeader,
    runningHeaderLevel:
      preset.page?.runningHeaderLevel ??
      defaults.page?.runningHeaderLevel ??
      runningHeaderLevel,
    marginaliaPictureLines:
      preset.page?.marginaliaPictureLines ??
      defaults.page?.marginaliaPictureLines ??
      marginaliaPictureLines,
    marginaliaAlign:
      preset.page?.marginaliaAlign ??
      defaults.page?.marginaliaAlign ??
      marginaliaAlign,
    rowVerticalAlign:
      preset.page?.rowVerticalAlign ??
      defaults.page?.rowVerticalAlign ??
      rowVerticalAlign,
    // RPG Publisher US-023 AC-1: from the preset note only (the Defaults
    // refuse the keys), carried only when set; the model is `furnitureModel`.
    ...(preset.page?.header === undefined ? {} : {header: preset.page.header}),
    ...(preset.page?.footer === undefined ? {} : {footer: preset.page.footer}),
    ...(preset.page?.mirror === undefined ? {} : {mirror: preset.page.mirror}),
    ...(preset.page?.parts === undefined ? {} : {parts: preset.page.parts}),
  };
  // US-025 AC-1: preset, else Defaults, else none, level by level.
  const breakBefore = Object.fromEntries(
    BREAK_LEVELS.map((level) => [
      level,
      preset.page?.breakBefore?.[level] ??
        defaults.page?.breakBefore?.[level] ??
        NO_BREAKS[level],
    ]),
  ) as unknown as BreakRules;
  // US-026 AC-9: preset, else Defaults, else built-in, field by field.
  const book = Object.fromEntries(
    (Object.keys(DEFAULT_BOOK) as (keyof BookSettings)[]).map((key) => [
      key,
      preset.book?.[key] ?? defaults.book?.[key] ?? DEFAULT_BOOK[key],
    ]),
  ) as unknown as BookSettings;
  // US-027 AC-1: preset, else Defaults, else built-in, field by field; the
  // place (heading, position) from the preset note only.
  const toc: TocSettings = {
    ...(Object.fromEntries(
      (Object.keys(DEFAULT_TOC) as (keyof typeof DEFAULT_TOC)[]).map((key) => [
        key,
        preset.toc?.[key] ?? defaults.toc?.[key] ?? DEFAULT_TOC[key],
      ]),
    ) as unknown as typeof DEFAULT_TOC),
    ...(preset.toc?.heading === undefined ? {} : {heading: preset.toc.heading}),
    ...(preset.toc?.position === undefined
      ? {}
      : {position: preset.toc.position}),
  };
  // US-028 AC-1: preset, else Defaults, else built-in, field by field.
  const images = Object.fromEntries(
    (Object.keys(DEFAULT_IMAGES) as (keyof ImagesSettings)[]).map((key) => [
      key,
      preset.images?.[key] ?? defaults.images?.[key] ?? DEFAULT_IMAGES[key],
    ]),
  ) as unknown as ImagesSettings;
  // US-034 AC-1: passed on only when set (the built-in is read where used).
  const minDpi = preset.images?.minDpi ?? defaults.images?.minDpi;
  if (minDpi !== undefined) images.minDpi = minDpi;
  // US-048 AC-3 (#212): the named kinds, passed on only when set (no built-in).
  const kinds = preset.images?.kinds ?? defaults.images?.kinds;
  if (kinds !== undefined) images.kinds = kinds;
  overlayPage(page, defaults.page);
  overlayPage(page, preset.page);
  return {
    highlightColor: pick('highlightColor'),
    headingNumbering: pick('headingNumbering'),
    externalLinkFootnotes: pick('externalLinkFootnotes'),
    linkPageNumbers: pick('linkPageNumbers'),
    linkPageLevel: pick('linkPageLevel'),
    linkPageWord: pick('linkPageWord'),
    template: pick('template'),
    page,
    pageFurniture,
    breakBefore,
    book,
    toc,
    images,
  };
}

/** US-011 AC-1: the preset's cover settings over the built-in ones. */
function resolveCover(fields: PresetFields['cover']): CoverSettings {
  const cover = {...DEFAULT_COVER};
  if (fields === undefined) return cover;
  if (fields.mode !== undefined) cover.mode = fields.mode;
  if (fields.file !== undefined && fields.file !== '') cover.file = fields.file;
  if (fields.blankPageAfter !== undefined) {
    cover.blankPageAfter = fields.blankPageAfter;
  }
  if (fields.cropWarningPercent !== undefined) {
    cover.cropWarningPercent = fields.cropWarningPercent;
  }
  if (fields.back === true) cover.back = true;
  return cover;
}

/** US-008 AC-14: the settings that `convert` takes (US-015 AC-3). */
export interface EffectiveSettings {
  page: PageGeometry;
  /** US-019 AC-1: preset, else Defaults, else built-in, field by field. */
  pageFurniture: PageFurniture;
  /**
   * RPG Publisher US-023 AC-9: the lines of the items of the header and the
   * footer in the preset note (`page.header.right[1]`), for the warnings of a
   * picture; absent when the note writes no item.
   */
  furnitureLines?: Readonly<Record<string, number>>;
  /** US-025 AC-1: preset, else Defaults, else `none`, level by level. */
  breakBefore: BreakRules;
  /** US-026 AC-9: preset, else Defaults, else built-in, field by field. */
  book: BookSettings;
  /** US-027 AC-1: preset, else Defaults, else built-in; the place from the preset. */
  toc: TocSettings;
  /** US-028 AC-1: preset, else Defaults, else built-in (100: the rule off). */
  images: ImagesSettings;
  highlightColor: string;
  headingNumbering: string;
  externalLinkFootnotes: boolean;
  /** US-018 AC-1: preset, else Defaults, else built-in, field by field. */
  linkPageNumbers: boolean;
  linkPageLevel: number;
  linkPageWord: string;
  /** True only when the template file exists (AC-11). */
  template: boolean;
  /** US-011 AC-1: from the preset note only; the Defaults have no cover. */
  cover: CoverSettings;
  /** US-010 AC-1: preset, else Defaults, else built-in, per field. */
  fonts: FontsSettings;
  /** US-016 AC-8: from the preset note only; the Defaults have no callouts. */
  callouts: CalloutsSettings;
  /** US-017 AC-1: from the preset note only; the Defaults have none. */
  headingRules: HeadingRulesSettings;
  /** US-030 AC-8: from the preset note only (G0-C9); absent when unset. */
  entries?: EntriesSettings;
  /** US-038 AC-5: from the preset note only; absent when unset. */
  details?: DetailsSettings;
  colorMode?: ColorMode;
  /** RPG Publisher US-021: from the preset note only; absent when unset. */
  decoration?: DecorationSettings;
}

/**
 * RPG Publisher US-018 D6: a warning about a value that was not used; `line`
 * is the preset note's line, null for a value from the Defaults.
 */
export interface SettingsWarning {
  message: string;
  line: number | null;
  /** The warning's code; `COLUMNS_GAP_REFUSED` when absent. */
  code?: 'DECORATION_REFUSED' | 'PAGE_FURNITURE_CONFLICT';
  /**
   * RPG Publisher US-023 AC-4: set on `PAGE_FURNITURE_CONFLICT`; the export's
   * text names the preset, which the effective settings do not know.
   */
  conflict?: FurnitureConflict;
}

export type EffectiveResult =
  | {
      ok: true;
      settings: EffectiveSettings;
      /** RPG Publisher US-018 D6: values replaced by a default; empty when none. */
      warnings: SettingsWarning[];
      /** The selected template and whether it exists; null when none is set. */
      template: {path: string; exists: boolean} | null;
    }
  | {ok: false; error: PresetError};

/**
 * US-008 AC-14: turns a preset, the Defaults and the built-ins into the input
 * of `convert`. The page goes through `resolvePageSetup`; its first error
 * makes the preset invalid, with the line of the field when the note sets it.
 */
export function effectiveSettings(
  preset: {
    fields: PresetFields;
    lines: Readonly<Record<string, number>>;
    /** RPG Publisher US-021 AC-7: decoration values the parser left out. */
    refused?: readonly SettingsWarning[];
  },
  defaults: PresetFields,
  templateExists: (path: string) => boolean,
): EffectiveResult {
  const resolved = resolveFields(preset.fields, defaults);
  const page = resolvePageSetup(resolved.page);
  if (!page.ok) {
    const first = page.errors[0];
    if (first === undefined) {
      return {
        ok: false,
        error: {message: 'The page settings are invalid', line: null},
      };
    }
    return {
      ok: false,
      error: {
        message: first.message,
        line: preset.lines[`page.${first.field}`] ?? null,
      },
    };
  }
  const gap = chooseColumnGap(
    resolved.page,
    preset.fields.page?.columnGap,
    defaults.page?.columnGap,
    preset.lines['page.columnGap'] ?? null,
  );
  const path = resolved.template;
  const exists = path !== null && templateExists(path);
  return {
    ok: true,
    warnings: [
      ...gap.warnings,
      ...(preset.refused ?? []).map((w) => ({
        ...w,
        code: 'DECORATION_REFUSED' as const,
      })),
      // RPG Publisher US-023 AC-4 (E4): an explicit half beside an old key of
      // it in the same note, once per old key, at the explicit key's line.
      ...furnitureConflicts(preset.fields.page ?? {}, preset.lines).map(
        (conflict): SettingsWarning => ({
          code: 'PAGE_FURNITURE_CONFLICT',
          message: conflictMessage(conflict),
          line: conflict.halfLine,
          conflict,
        }),
      ),
    ],
    settings: {
      page: {...page.value, columnGap: gap.value},
      pageFurniture: resolved.pageFurniture,
      ...furnitureItemLines(preset.lines),
      breakBefore: resolved.breakBefore,
      book: resolved.book,
      toc: resolved.toc,
      images: resolved.images,
      highlightColor: resolved.highlightColor,
      headingNumbering: resolved.headingNumbering,
      externalLinkFootnotes: resolved.externalLinkFootnotes,
      linkPageNumbers: resolved.linkPageNumbers,
      linkPageLevel: resolved.linkPageLevel,
      linkPageWord: resolved.linkPageWord,
      template: exists,
      cover: resolveCover(preset.fields.cover),
      fonts: mergeFonts(preset.fields.fonts, defaults.fonts),
      callouts: preset.fields.callouts ?? {},
      headingRules: preset.fields.headingRules ?? {},
      // US-030 AC-8: only when the note sets them, so a preset without them
      // gives the settings it gave before.
      ...(preset.fields.entries === undefined
        ? {}
        : {entries: preset.fields.entries}),
      // US-038 AC-5: as `entries`, only when the note sets the group.
      ...(preset.fields.details === undefined
        ? {}
        : {details: preset.fields.details}),
      ...(preset.fields.colorMode === undefined
        ? {}
        : {colorMode: preset.fields.colorMode}),
      ...(preset.fields.decoration === undefined
        ? {}
        : {decoration: preset.fields.decoration}),
    },
    template: path === null ? null : {path, exists},
  };
}

/**
 * RPG Publisher US-023 | AC-9: the lines of the items of a slot in the preset
 * note, `page.footer.left[2]` → its line, with `center` named as `centre`;
 * empty when the note writes none (so a preset without them gives the
 * settings it gave before).
 */
function furnitureItemLines(lines: Readonly<Record<string, number>>): {
  furnitureLines?: Record<string, number>;
} {
  const found: Record<string, number> = {};
  for (const [path, line] of Object.entries(lines)) {
    // RPG Publisher US-023 AC-12: the items of a part override too
    // (`page.parts.cover.footer.right[1]`).
    const match =
      /^page\.((?:parts\.[A-Za-z]+\.)?)(header|footer)\.(left|center|centre|right)(\[\d+\])$/.exec(
        path,
      );
    if (match === null) continue;
    const slot = match[3] === 'center' ? 'centre' : match[3];
    found[`page.${match[1]}${match[2]}.${slot}${match[4]}`] = line;
  }
  return Object.keys(found).length === 0 ? {} : {furnitureLines: found};
}

/**
 * RPG Publisher US-018 AC-4, D6: the column gap in force. The preset's value
 * if it is set and usable, else the Defaults' if set and usable, else 5 mm.
 * Usable: a number of at least 0 that leaves two columns of at least 20 mm on
 * this page (`resolvePageSetup`). The value that was asked for (the first set
 * one) gives one warning when refused, naming what is used instead; a refused
 * Defaults' gap under it is passed over silently. The preset is never made
 * invalid.
 */
function chooseColumnGap(
  page: PageSettingsInput,
  fromPreset: unknown,
  fromDefaults: unknown,
  presetLine: number | null,
): {value: number; warnings: SettingsWarning[]} {
  const refusal = (value: unknown): string | null => {
    if (!isLength(value))
      return 'page.columnGap must be a number of at least 0';
    const checked = resolvePageSetup({...page, columnGap: value});
    return checked.ok ? null : (checked.errors[0]?.message ?? null);
  };
  const refused: {reason: string; line: number | null}[] = [];
  let value = DEFAULT_COLUMN_GAP_MM;
  for (const [candidate, line] of [
    [fromPreset, presetLine],
    [fromDefaults, null],
  ] as const) {
    if (candidate === undefined) continue;
    const reason = refusal(candidate);
    if (reason === null) {
      value = candidate as number;
      break;
    }
    refused.push({reason, line});
  }
  return {
    value,
    warnings: refused.slice(0, 1).map((r) => ({
      message: `${r.reason}; the default ${value} mm is used`,
      line: r.line,
    })),
  };
}

/**
 * RPG Publisher US-018 D6, US-021 AC-7: a settings warning as an export
 * warning, `COLUMNS_GAP_REFUSED`, `DECORATION_REFUSED` or
 * `PAGE_FURNITURE_CONFLICT` (US-023 AC-4: both lines, not the one), naming the preset and its line, or the Defaults
 * (no line). Line 0: it belongs to no line of the exported note.
 */
export function settingsWarning(
  preset: string,
  warning: SettingsWarning,
): Warning {
  // RPG Publisher US-023 AC-4: the text names both keys' lines and the
  // preset; the warning stands at the explicit key's line (E4).
  if (warning.conflict !== undefined) {
    return {
      code: 'PAGE_FURNITURE_CONFLICT',
      message: conflictMessage(warning.conflict, preset),
      line: warning.conflict.halfLine ?? 0,
    };
  }
  return {
    code: warning.code ?? 'COLUMNS_GAP_REFUSED',
    message:
      warning.line === null
        ? `Defaults: ${warning.message}`
        : `Preset "${preset}", line ${warning.line}: ${warning.message}`,
    line: 0,
  };
}
