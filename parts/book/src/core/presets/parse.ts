// US-008 AC-2, AC-4, AC-13: reads a preset note (YAML frontmatter) and checks
// every field. The `yaml` package gives the lines of errors (decided by the
// user on 2026-10-17). Pure core: the parser does no I/O.
import {HEX_COLOUR, isLength} from '../values';
import {LineCounter, isMap, isNode, isScalar, isSeq, parseDocument} from 'yaml';
import {
  FONT_ROLES,
  MAX_FONT_SIZE,
  type FontRoleFields,
  type FontsPresetFields,
} from '../fonts/types';
import {
  COLOR_MODES,
  ENTRY_BUILTINS,
  HEADING_RULE_NAMES,
  headingRuleKey,
  type DetailItem,
  type DetailsSettings,
  type EntriesSettings,
  type NarrowJustification,
  isMarginPicture,
  type CalloutPresetStyle,
  type CalloutsSettings,
  type HeadingRule,
  type HeadingRulesSettings,
} from '../markers';
import {
  BREAK_LEVELS,
  BREAK_RULES,
  IMAGE_PLACES,
  MARGINALIA_ALIGNS,
  ROW_VERTICAL_ALIGNS,
  type ImageKind,
  type ImageKinds,
} from '../layout/page-setup';
import type {DecorationSettings, HeadingDecoration} from '../layout/decoration';
import {isValidNumbering} from './numbering';
import {
  SCHEMA_VERSION,
  type BookPresetFields,
  type ImagesPresetFields,
  type TocPresetFields,
  type CoverPresetFields,
  type PagePresetFields,
  type PresetFields,
} from './schema';
import {CORE_STRINGS} from '../strings';
import {
  isGroup,
  isKey,
  read,
  readColour,
  readPt,
  readSubgroup,
  readText,
  type Group,
  type Problem,
} from './field-readers';
import {readStatblock} from './statblock';
import {FURNITURE_MESSAGES, readHalf, readParts} from './furniture-read';
import {nameFold} from '../../../../../src/core/merge/name-key';

/** An error of a preset note; `line` counts in the note, the first fence is 1. */
export interface PresetError {
  message: string;
  /** `null` when the value does not come from a note (the Defaults). */
  line: number | null;
}

export type ParseResult =
  | {
      ok: true;
      fields: PresetFields;
      /** The line in the note of every field, by path (`page.margins.top`). */
      lines: Record<string, number>;
      /** Messages for values that were replaced (AC-13), not errors. */
      notices: string[];
      /**
       * RPG Publisher US-021 AC-7: the decoration values (and margin icons of
       * callouts) that were left out,
       * for the export's warnings; absent when there are none. They are in
       * `notices` too, for the preset's own message.
       */
      refused?: {message: string; line: number | null}[];
    }
  | {ok: false; error: PresetError};

export type ValidateResult =
  | {ok: true; fields: PresetFields; notices: string[]}
  | {ok: false; error: PresetError};

export const NUMBERING_NOTICE = CORE_STRINGS.presets.numbering;
const NOT_A_MAPPING =
  'Frontmatter must contain settings written as name: value';
const FENCE = /^---[ \t]*$/;
/** US-016 AC-7: a callout style name. */
const STYLE_NAME = /^[a-z0-9][a-z0-9_-]*$/;

/** US-008 AC-4: `<message> (line <n>)`, or the message alone without a line. */
export function formatPresetError(error: PresetError): string {
  return error.line === null
    ? error.message
    : `${error.message} (line ${error.line})`;
}

/**
 * US-019 AC-1 | US-018 AC-1: a heading level is a whole number from 1 to 6.
 *
 * The one check of `page.runningHeaderLevel` and `linkPageLevel` (SCAR-017).
 */
function isHeadingLevel(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 6
  );
}

/** US-021 AC-1, AC-6: one visible character, with its combining marks. */
const ORNAMENT = /^[^\s\p{M}\p{Cc}\p{Cf}\p{Cs}]\p{M}*$/u;

/**
 * RPG Publisher US-021 | AC-1, AC-5, AC-7: reads the `decoration` group of a
 * preset note. A value that cannot be used goes to `refused` with its path
 * and is left out; everything else is kept, so a preset is never invalid for
 * its decoration. `dropCaps` is `true` (level 1), `false`, or a group whose
 * `levels` default to level 1; levels come out sorted, each once. Unknown
 * fields are ignored; `null` is unset.
 */
function readDecoration(
  value: unknown,
  refused: Problem[],
): DecorationSettings {
  const refuse = (path: string, must: string): void => {
    refused.push({path, message: `${path} must be ${must}; it is not used`});
  };
  const out: DecorationSettings = {};
  if (!isGroup(value)) {
    refuse('decoration', 'a group of settings');
    return out;
  }
  const levels = read(value, 'headings');
  if (levels !== undefined && !isGroup(levels)) {
    refuse('decoration.headings', 'a group of heading levels');
  } else if (levels !== undefined) {
    const headings: Record<number, HeadingDecoration> = {};
    for (const key of Object.keys(levels)) {
      const path = `decoration.headings.${key}`;
      const item = read(levels, key);
      if (item === undefined) continue;
      if (!/^[1-6]$/.test(key)) {
        refuse(path, 'a heading level from 1 to 6');
        continue;
      }
      if (!isGroup(item)) {
        refuse(path, 'a group with ornament and rule');
        continue;
      }
      const heading: HeadingDecoration = {};
      const ornament = read(item, 'ornament');
      if (typeof ornament === 'string' && ORNAMENT.test(ornament)) {
        heading.ornament = ornament;
      } else if (ornament !== undefined) {
        refuse(`${path}.ornament`, 'one character, such as ◆');
      }
      const rule = read(item, 'rule');
      if (typeof rule === 'boolean') heading.rule = rule;
      else if (rule !== undefined) refuse(`${path}.rule`, 'true or false');
      if (Object.keys(heading).length > 0) headings[Number(key)] = heading;
    }
    if (Object.keys(headings).length > 0) out.headings = headings;
  }
  const caps = read(value, 'dropCaps');
  if (caps === undefined || caps === false) return out;
  if (caps !== true && !isGroup(caps)) {
    refuse('decoration.dropCaps', 'true, false or a group with levels');
    return out;
  }
  const asked: unknown = caps === true ? undefined : read(caps, 'levels');
  const list: unknown[] = Array.isArray(asked) ? asked : [];
  const usable = list.filter(isHeadingLevel);
  if (
    asked !== undefined &&
    (list.length === 0 || usable.length < list.length)
  ) {
    refuse('decoration.dropCaps.levels', 'a list of levels from 1 to 6');
  }
  const chosen = asked === undefined ? [1] : usable;
  if (chosen.length > 0) {
    out.dropCaps = {levels: [...new Set(chosen)].sort((a, b) => a - b)};
  }
  return out;
}

/** Checks one group of numbers or flags; wrong values become problems. */
function readPage(
  value: unknown,
  problems: Problem[],
  fromNote: boolean,
): PagePresetFields {
  const out: PagePresetFields = {};
  if (!isGroup(value)) {
    problems.push({path: 'page', message: 'page must be a group of settings'});
    return out;
  }
  const size = read(value, 'trimSize');
  if (size !== undefined) {
    if (typeof size === 'string') out.trimSize = size;
    else
      problems.push({
        path: 'page.trimSize',
        message: 'page.trimSize must be text',
      });
  }
  for (const key of [
    'trimWidth',
    'trimHeight',
    'gutter',
    'bleed',
    'slug',
  ] as const) {
    const n = read(value, key);
    if (n === undefined) continue;
    if (isLength(n)) out[key] = n;
    else
      problems.push({
        path: `page.${key}`,
        message: `page.${key} must be a number of at least 0`,
      });
  }
  // RPG Publisher US-018 AC-4, D6: kept as written; never a problem here.
  const columnGap = read(value, 'columnGap');
  if (columnGap !== undefined) out.columnGap = columnGap;
  const facing = read(value, 'facingPages');
  if (facing !== undefined) {
    if (typeof facing === 'boolean') out.facingPages = facing;
    else
      problems.push({
        path: 'page.facingPages',
        message: 'page.facingPages must be true or false',
      });
  }
  // US-019 AC-1: the page furniture.
  for (const key of ['folios', 'runningHeader'] as const) {
    const flag = read(value, key);
    if (flag === undefined) continue;
    if (typeof flag === 'boolean') out[key] = flag;
    else
      problems.push({
        path: `page.${key}`,
        message: `page.${key} must be true or false`,
      });
  }
  const level = read(value, 'runningHeaderLevel');
  if (level !== undefined) {
    if (isHeadingLevel(level)) {
      out.runningHeaderLevel = level;
    } else
      problems.push({
        path: 'page.runningHeaderLevel',
        message: 'page.runningHeaderLevel must be a whole number from 1 to 6',
      });
  }
  // US-021 AC-10: fractions are allowed, and the range excludes NaN and infinity.
  const lines = read(value, 'marginaliaPictureLines');
  if (lines !== undefined) {
    if (typeof lines === 'number' && lines >= 1 && lines <= 10) {
      out.marginaliaPictureLines = lines;
    } else {
      problems.push({
        path: 'page.marginaliaPictureLines',
        message: 'page.marginaliaPictureLines must be a number from 1 to 10',
      });
    }
  }
  const align = read(value, 'marginaliaAlign');
  if (align !== undefined) {
    const position = align === 'centre' ? 'center' : align;
    const valid = MARGINALIA_ALIGNS.find((choice) => choice === position);
    if (valid !== undefined) {
      out.marginaliaAlign = valid;
    } else {
      problems.push({
        path: 'page.marginaliaAlign',
        message:
          'page.marginaliaAlign must be "beside", "left", "center" or "right"',
      });
    }
  }
  // US-021 AC-11: `centre` is stored as `center`.
  const rowAlign = read(value, 'rowVerticalAlign');
  if (rowAlign !== undefined) {
    const position = rowAlign === 'centre' ? 'center' : rowAlign;
    const valid = ROW_VERTICAL_ALIGNS.find((choice) => choice === position);
    if (valid !== undefined) {
      out.rowVerticalAlign = valid;
    } else {
      problems.push({
        path: 'page.rowVerticalAlign',
        message: 'page.rowVerticalAlign must be "top", "center" or "bottom"',
      });
    }
  }
  readFurniture(value, problems, fromNote, out);
  // US-025 AC-1: the break rule per heading level.
  const breaks = read(value, 'breakBefore');
  if (breaks !== undefined) out.breakBefore = readBreakBefore(breaks, problems);
  const margins = read(value, 'margins');
  if (margins !== undefined) {
    if (!isGroup(margins)) {
      problems.push({
        path: 'page.margins',
        message: 'page.margins must be a group of settings',
      });
    } else {
      const m: NonNullable<PagePresetFields['margins']> = {};
      for (const side of ['top', 'bottom', 'inside', 'outside'] as const) {
        const n = read(margins, side);
        if (n === undefined) continue;
        if (isLength(n)) m[side] = n;
        else
          problems.push({
            path: `page.margins.${side}`,
            message: `page.margins.${side} must be a number of at least 0`,
          });
      }
      out.margins = m;
    }
  }
  return out;
}

/**
 * RPG Publisher US-023 | AC-1, AC-10, AC-12, AC-15, AC-17: reads the four
 * keys of the header and footer, the only place that reads them from the
 * page group (SCAR-031). In a preset note the values are read by
 * `furniture-read` and kept; where the settings do not come from a note (the
 * Defaults) a key that is set is refused with the preset-only message, in the
 * order header, footer, parts, mirror (G2-5).
 */
function readFurniture(
  value: Group,
  problems: Problem[],
  fromNote: boolean,
  out: PagePresetFields,
): void {
  const header = read(value, 'header');
  const footer = read(value, 'footer');
  const parts = read(value, 'parts');
  const mirror = read(value, 'mirror');
  if (!fromNote) {
    for (const [key, set] of [
      ['header', header],
      ['footer', footer],
      ['parts', parts],
      ['mirror', mirror],
    ] as const) {
      if (set === undefined) continue;
      problems.push({
        path: `page.${key}`,
        message: FURNITURE_MESSAGES.presetOnly(`page.${key}`),
      });
    }
    return;
  }
  if (header !== undefined) {
    const half = readHalf(header, 'page.header', problems);
    if (half !== undefined) out.header = half;
  }
  if (footer !== undefined) {
    const half = readHalf(footer, 'page.footer', problems);
    if (half !== undefined) out.footer = half;
  }
  if (parts !== undefined) {
    const found = readParts(parts, 'page.parts', problems);
    if (found !== undefined) out.parts = found;
  }
  if (mirror !== undefined) {
    if (typeof mirror === 'boolean') out.mirror = mirror;
    else
      problems.push({path: 'page.mirror', message: FURNITURE_MESSAGES.mirror});
  }
}

/**
 * US-025 | AC-1: Checks `page.breakBefore`: a group whose keys are `h1` to
 * `h6`, each `none`, `page`, `right` or `left` (exactly, as written). An
 * unknown key and another value are problems at their own line; the valid
 * keys are kept.
 */
function readBreakBefore(
  value: unknown,
  problems: Problem[],
): NonNullable<PagePresetFields['breakBefore']> {
  const out: NonNullable<PagePresetFields['breakBefore']> = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'page.breakBefore',
      message: 'page.breakBefore must be a group of settings',
    });
    return out;
  }
  for (const key of Object.keys(value)) {
    const level = BREAK_LEVELS.find((name) => name === key);
    if (level === undefined) {
      problems.push({
        path: `page.breakBefore.${key}`,
        message: `page.breakBefore has no key "${key}"`,
      });
      continue;
    }
    const rule = read(value, level);
    if (rule === undefined) continue;
    const known = BREAK_RULES.find((name) => name === rule);
    if (known !== undefined) out[level] = known;
    else
      problems.push({
        path: `page.breakBefore.${level}`,
        message: `page.breakBefore.${level} must be none, page, right or left`,
      });
  }
  return out;
}

/** US-026 AC-9: the values of `book.signature`. */
const SIGNATURES = [0, 4, 8, 16, 32] as const;

/**
 * US-026 | AC-9: Checks the `book` group: `signature` 0, 4, 8, 16 or 32 (a
 * number, not text), `romanFrontMatter` true or false, `firstChapter` left or
 * right, `colophonHeading` and `backNotesHeading` hidden or printed (exactly,
 * as written). Another value is a problem at its own line; the valid fields
 * are kept, unknown keys ignored (as the other groups).
 */
function readBook(value: unknown, problems: Problem[]): BookPresetFields {
  const out: BookPresetFields = {};
  if (!isGroup(value)) {
    problems.push({path: 'book', message: 'book must be a group of settings'});
    return out;
  }
  const choice = <T extends string>(
    key: keyof BookPresetFields,
    options: readonly T[],
    message: string,
  ): T | undefined => {
    const found = read(value, key);
    if (found === undefined) return undefined;
    const known = options.find((option) => option === found);
    if (known === undefined) {
      problems.push({
        path: `book.${key}`,
        message: `book.${key} must be ${message}`,
      });
    }
    return known;
  };
  const signature = read(value, 'signature');
  if (signature !== undefined) {
    const known = SIGNATURES.find((n) => n === signature);
    if (known !== undefined) out.signature = known;
    else
      problems.push({
        path: 'book.signature',
        message: 'book.signature must be 0, 4, 8, 16 or 32',
      });
  }
  const roman = read(value, 'romanFrontMatter');
  if (roman !== undefined) {
    if (typeof roman === 'boolean') out.romanFrontMatter = roman;
    else
      problems.push({
        path: 'book.romanFrontMatter',
        message: 'book.romanFrontMatter must be true or false',
      });
  }
  const side = choice('firstChapter', ['left', 'right'], 'left or right');
  if (side !== undefined) out.firstChapter = side;
  const HEADING = ['hidden', 'printed'] as const;
  const colophon = choice('colophonHeading', HEADING, 'hidden or printed');
  if (colophon !== undefined) out.colophonHeading = colophon;
  const back = choice('backNotesHeading', HEADING, 'hidden or printed');
  if (back !== undefined) out.backNotesHeading = back;
  return out;
}

/** US-011 AC-1: checks the `cover` group of a preset note. */
function readCover(value: unknown, problems: Problem[]): CoverPresetFields {
  const out: CoverPresetFields = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'cover',
      message: 'cover must be a group of settings',
    });
    return out;
  }
  const mode = read(value, 'mode');
  if (mode !== undefined) {
    if (mode === 'auto' || mode === 'file' || mode === 'none') out.mode = mode;
    else
      problems.push({
        path: 'cover.mode',
        message: 'cover.mode must be auto, file or none',
      });
  }
  const file = read(value, 'file');
  if (file !== undefined) {
    if (typeof file === 'string') out.file = file;
    else
      problems.push({
        path: 'cover.file',
        message: 'cover.file must be a vault path written as text',
      });
  }
  if (out.mode === 'file' && (out.file === undefined || out.file === '')) {
    if (file === undefined || typeof file === 'string') {
      problems.push({
        path: 'cover.mode',
        message: 'cover.file is needed when cover.mode is file',
      });
    }
  }
  const blank = read(value, 'blankPageAfter');
  if (blank !== undefined) {
    if (typeof blank === 'boolean') out.blankPageAfter = blank;
    else
      problems.push({
        path: 'cover.blankPageAfter',
        message: 'cover.blankPageAfter must be true or false',
      });
  }
  const crop = read(value, 'cropWarningPercent');
  if (crop !== undefined) {
    if (
      typeof crop === 'number' &&
      Number.isFinite(crop) &&
      crop >= 0 &&
      crop <= 100
    ) {
      out.cropWarningPercent = crop;
    } else
      problems.push({
        path: 'cover.cropWarningPercent',
        message: 'cover.cropWarningPercent must be a number from 0 to 100',
      });
  }
  if (read(value, 'back') !== undefined) out.back = true;
  return out;
}

/** US-010 AC-1: checks the `fonts` group; unknown roles are ignored. */
function readFonts(value: unknown, problems: Problem[]): FontsPresetFields {
  const out: FontsPresetFields = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'fonts',
      message: 'fonts must be a group of settings',
    });
    return out;
  }
  const folder = readText(
    value,
    'folder',
    'fonts.folder',
    'fonts.folder must be a vault folder path written as text',
    problems,
  );
  if (folder !== undefined) out.folder = folder;
  const family = readText(
    value,
    'default',
    'fonts.default',
    'fonts.default must be a font family name written as text',
    problems,
  );
  if (family !== undefined) out.default = family;
  for (const role of FONT_ROLES) {
    const group = read(value, role);
    if (group === undefined) continue;
    if (!isGroup(group)) {
      problems.push({
        path: `fonts.${role}`,
        message: `fonts.${role} must be a group of settings`,
      });
      continue;
    }
    const fields: FontRoleFields = {};
    const name = readText(
      group,
      'family',
      `fonts.${role}.family`,
      `fonts.${role}.family must be a font family name written as text`,
      problems,
    );
    if (name !== undefined) fields.family = name;
    const size = read(group, 'size');
    if (size !== undefined) {
      if (
        typeof size === 'number' &&
        Number.isFinite(size) &&
        size > 0 &&
        size <= MAX_FONT_SIZE
      ) {
        fields.size = size;
      } else {
        problems.push({
          path: `fonts.${role}.size`,
          message: `fonts.${role}.size must be a number of pt greater than 0 and at most ${MAX_FONT_SIZE}`,
        });
      }
    }
    out[role] = fields;
  }
  return out;
}

/**
 * US-016 | AC-7: Checks one callout style; unknown fields are ignored.
 *
 * RPG Publisher US-021 AC-6, AC-7: a `marginIcon` that is not one character
 * or `none` goes to `refused` and is left out; the preset stays valid.
 */
function readCalloutStyle(
  style: Group,
  at: string,
  problems: Problem[],
  refused: Problem[],
): CalloutPresetStyle {
  const out: CalloutPresetStyle = {};
  const fill = readColour(style, 'fill', true, `${at}.fill`, problems);
  if (fill !== undefined) out.fill = fill;
  const border = readSubgroup(style, 'border', `${at}.border`, problems);
  if (border !== undefined) {
    const fields: NonNullable<CalloutPresetStyle['border']> = {};
    const color = readColour(
      border,
      'color',
      false,
      `${at}.border.color`,
      problems,
    );
    if (color !== undefined) fields.color = color;
    const width = readPt(
      border,
      'width',
      {min: 0, max: 10},
      `${at}.border.width`,
      `${at}.border.width must be a number of pt from 0 to 10`,
      problems,
    );
    if (width !== undefined) fields.width = width;
    out.border = fields;
  }
  const inset = readPt(
    style,
    'inset',
    {min: 0, max: 50},
    `${at}.inset`,
    `${at}.inset must be a number of pt from 0 to 50`,
    problems,
  );
  if (inset !== undefined) out.inset = inset;
  const title = readSubgroup(style, 'title', `${at}.title`, problems);
  if (title !== undefined) {
    const fields: NonNullable<CalloutPresetStyle['title']> = {};
    const text = read(title, 'text');
    if (text !== undefined) {
      if (typeof text === 'string') fields.text = text;
      else
        problems.push({
          path: `${at}.title.text`,
          message: `${at}.title.text must be text`,
        });
    }
    const color = readColour(
      title,
      'color',
      false,
      `${at}.title.color`,
      problems,
    );
    if (color !== undefined) fields.color = color;
    out.title = fields;
  }
  const font = readSubgroup(style, 'font', `${at}.font`, problems);
  if (font !== undefined) {
    const fields: NonNullable<CalloutPresetStyle['font']> = {};
    const family = readText(
      font,
      'family',
      `${at}.font.family`,
      `${at}.font.family must be a font family name written as text`,
      problems,
    );
    if (family !== undefined) fields.family = family;
    const size = readPt(
      font,
      'size',
      {min: 0, max: MAX_FONT_SIZE, minOpen: true},
      `${at}.font.size`,
      `${at}.font.size must be a number of pt greater than 0 and at most ${MAX_FONT_SIZE}`,
      problems,
    );
    if (size !== undefined) fields.size = size;
    out.font = fields;
  }
  const icon = readText(
    style,
    'icon',
    `${at}.icon`,
    `${at}.icon must be a vault path written as text, or "none"`,
    problems,
  );
  if (icon !== undefined) out.icon = icon;
  const marginIcon = read(style, 'marginIcon');
  if (
    typeof marginIcon === 'string' &&
    (marginIcon === 'none' ||
      ORNAMENT.test(marginIcon) ||
      isMarginPicture(marginIcon))
  ) {
    out.marginIcon = marginIcon;
  } else if (marginIcon !== undefined) {
    refused.push({
      path: `${at}.marginIcon`,
      message: `${at}.marginIcon must be one character, such as ◆, a picture (png, jpg, jpeg, gif, webp, svg) or "none"; it is not used`,
    });
  }
  // RPG Publisher US-021 AC-8 (D5): 1 to 10 lines; a refused value goes on to
  // the next of the chain. `null` unsets, as for the other fields.
  const marginLines = read(style, 'marginIconLines');
  if (
    typeof marginLines === 'number' &&
    marginLines >= 1 &&
    marginLines <= 10
  ) {
    out.marginIconLines = marginLines;
  } else if (marginLines !== undefined && marginLines !== null) {
    refused.push({
      path: `${at}.marginIconLines`,
      message: `${at}.marginIconLines must be a number from 1 to 10; it is not used`,
    });
  }
  // US-053 AC-12 and #44: the two pagination options accept booleans.
  for (const key of ['keep', 'keepWithPrevious'] as const) {
    if (!Object.hasOwn(style, key)) continue;
    const value = style[key];
    if (typeof value === 'boolean') out[key] = value;
    else
      problems.push({
        path: `${at}.${key}`,
        message: `${at}.${key} must be true or false`,
      });
  }
  return out;
}

/**
 * US-016 | AC-7: Checks the `callouts` group of a preset note: a group of
 * styles keyed by a name matching `^[a-z0-9][a-z0-9_-]*$`. Problems carry the
 * path `callouts.<name>[.<field>]`, so the error shows the line of the field.
 */
function readCallouts(
  value: unknown,
  problems: Problem[],
  refused: Problem[],
): CalloutsSettings {
  const out: Record<string, CalloutPresetStyle> = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'callouts',
      message: 'callouts must be a group of styles',
    });
    return out;
  }
  for (const name of Object.keys(value)) {
    const at = `callouts.${name}`;
    if (!STYLE_NAME.test(name)) {
      problems.push({
        path: at,
        message: `${at} is not a valid style name (use a-z, 0-9, - and _)`,
      });
      continue;
    }
    const style = read(value, name);
    if (style === undefined) continue;
    if (!isGroup(style)) {
      problems.push({path: at, message: `${at} must be a group of settings`});
      continue;
    }
    out[name] = readCalloutStyle(style, at, problems, refused);
  }
  return out;
}

/**
 * US-017 | AC-1: Checks the `headingRules` group of a preset note: heading
 * texts mapped to a rule name (`glossary` or `none`, compared exactly). Two
 * keys with the same comparison form ({@link headingRuleKey}) are refused at
 * the second one, found through the set of forms already seen (SCAR-011). A
 * `null` entry is unset. Problems carry the path `headingRules.<text>`.
 */
function readHeadingRules(
  value: unknown,
  problems: Problem[],
): HeadingRulesSettings {
  const out: Record<string, HeadingRule> = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'headingRules',
      message: 'headingRules must be a group of heading texts',
    });
    return out;
  }
  const seen = new Set<string>();
  for (const text of Object.keys(value)) {
    const at = `headingRules.${text}`;
    const key = headingRuleKey(text);
    if (seen.has(key)) {
      problems.push({
        path: at,
        message: `headingRules has the heading text "${text}" twice (compared without case and trailing blanks)`,
      });
      continue;
    }
    seen.add(key);
    const rule = read(value, text);
    if (rule === undefined) continue;
    const name = HEADING_RULE_NAMES.find((n) => n === rule);
    if (name === undefined) {
      problems.push({
        path: at,
        message: `${at} must be a rule name: glossary, colophon, back-notes, entries or none`,
      });
      continue;
    }
    out[text] = name;
  }
  return out;
}

/**
 * US-027 | AC-1: Checks the `toc` group: `depth` a whole number from 0 to 6,
 * `title` text (empty allowed: no title), `pageNumbers` and `dotLeaders`
 * true or false; in a preset note (`fromNote`) also `heading` (text) and
 * `position` (before or after). The Defaults drop `heading` and `position`
 * without a problem. Another value is a problem at its own line; the valid
 * fields are kept, unknown keys ignored (as the other groups).
 */
function readToc(
  value: unknown,
  problems: Problem[],
  fromNote: boolean,
): TocPresetFields {
  const out: TocPresetFields = {};
  if (!isGroup(value)) {
    problems.push({path: 'toc', message: 'toc must be a group of settings'});
    return out;
  }
  const problem = (key: string, message: string): void => {
    problems.push({
      path: `toc.${key}`,
      message: `toc.${key} must be ${message}`,
    });
  };
  const depth = read(value, 'depth');
  if (depth !== undefined) {
    if (
      typeof depth === 'number' &&
      Number.isInteger(depth) &&
      depth >= 0 &&
      depth <= 6
    ) {
      out.depth = depth;
    } else problem('depth', 'a whole number from 0 to 6');
  }
  const title = read(value, 'title');
  if (title !== undefined) {
    if (typeof title === 'string') out.title = title;
    else problem('title', 'text');
  }
  for (const key of ['pageNumbers', 'dotLeaders'] as const) {
    const flag = read(value, key);
    if (flag === undefined) continue;
    if (typeof flag === 'boolean') out[key] = flag;
    else problem(key, 'true or false');
  }
  if (!fromNote) return out;
  const heading = read(value, 'heading');
  if (heading !== undefined) {
    if (typeof heading === 'string') out.heading = heading;
    else problem('heading', 'text');
  }
  const position = read(value, 'position');
  if (position !== undefined) {
    if (position === 'before' || position === 'after') {
      out.position = position;
    } else problem('position', 'before or after');
  }
  return out;
}

/** US-048 AC-3 (R3-21): a kind name — letters, digits, hyphens (as `kind <name>`). */
const KIND_NAME = /^[A-Za-z0-9][A-Za-z0-9-]*$/;

/** US-048 AC-3: a minimum scale in percent: a whole number from 10 to 100. */
const isKindMin = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 10 &&
  value <= 100;

/**
 * RPG Publisher US-019 | AC-7: Checks one kind written as a group: `place`
 * (`page` or `bleed`, required) and an optional `min` (as the number form).
 * Each bad value and each unknown key is a problem at its own path
 * (`images.kinds.<name>.<key>`). Returns undefined when refused.
 */
function readKindGroup(
  group: Group,
  path: string,
  problems: Problem[],
): ImageKind | undefined {
  const before = problems.length;
  for (const key of Object.keys(group)) {
    if (key !== 'place' && key !== 'min') {
      problems.push({
        path: `${path}.${key}`,
        message: `${path}.${key} is not a setting of a kind; use place and min`,
      });
    }
  }
  const place = IMAGE_PLACES.find((p) => p === read(group, 'place'));
  if (place === undefined) {
    problems.push({
      path: `${path}.place`,
      message: `${path}.place must be page or bleed`,
    });
  }
  const min = read(group, 'min');
  if (min !== undefined && !isKindMin(min)) {
    problems.push({
      path: `${path}.min`,
      message: `${path}.min must be a whole number from 10 to 100`,
    });
  }
  if (place === undefined || problems.length > before) return undefined;
  return isKindMin(min) ? {place, min} : {place};
}

/**
 * US-028 | AC-1: Checks the `images` group: `minScale` a whole number from 10
 * to 100 (percent). Another value, text such as `"70"` included, is a problem
 * at its own line; unknown keys are ignored (as the other groups). Preset
 * notes and the Defaults alike.
 * US-048 AC-3 (#212, R2-17, R3-21): `kinds`, a group of kind name → whole
 * number from 10 to 100 (percent). Names are letters, digits and hyphens,
 * compared without case; any other name or an out-of-range value is a problem
 * naming `images.kinds.<name>`, as a bad `minScale` names `images.minScale`.
 * An empty or missing `kinds` means no kinds defined.
 * RPG Publisher US-019 AC-7: a kind may also be a group (`readKindGroup`).
 */
function readImages(value: unknown, problems: Problem[]): ImagesPresetFields {
  const out: ImagesPresetFields = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'images',
      message: 'images must be a group of settings',
    });
    return out;
  }
  const minScale = read(value, 'minScale');
  if (minScale !== undefined) {
    if (
      typeof minScale === 'number' &&
      Number.isInteger(minScale) &&
      minScale >= 10 &&
      minScale <= 100
    ) {
      out.minScale = minScale;
    } else {
      problems.push({
        path: 'images.minScale',
        message: 'images.minScale must be a whole number from 10 to 100',
      });
    }
  }
  // US-034 AC-1: the print resolution check.
  const minDpi = read(value, 'minDpi');
  if (minDpi !== undefined) {
    if (
      typeof minDpi === 'number' &&
      Number.isInteger(minDpi) &&
      minDpi >= 0 &&
      minDpi <= 2400
    ) {
      out.minDpi = minDpi;
    } else {
      problems.push({
        path: 'images.minDpi',
        message: 'images.minDpi must be a whole number from 0 to 2400',
      });
    }
  }
  // US-048 AC-3 (#212): the named per-picture minimum scales, one problem per
  // kind at its own path.
  const kinds = readSubgroup(value, 'kinds', 'images.kinds', problems);
  if (kinds !== undefined) {
    const parsed: ImageKinds = {};
    for (const [name, kindValue] of Object.entries(kinds)) {
      const path = `images.kinds.${name}`;
      if (!KIND_NAME.test(name)) {
        problems.push({
          path,
          message: `${path} must be a kind name of letters, digits and hyphens`,
        });
      } else if (isKindMin(kindValue)) {
        parsed[name] = kindValue;
      } else if (isGroup(kindValue)) {
        const kind = readKindGroup(kindValue, path, problems);
        if (kind !== undefined) parsed[name] = kind;
      } else {
        problems.push({
          path,
          message: `${path} must be a whole number from 10 to 100, or a placement (page or bleed)`,
        });
      }
    }
    out.kinds = parsed;
  }
  return out;
}

/**
 * US-030 | AC-8: Checks the `entries` group of a preset note: `statblock`
 * and `tagLabels` (a group of tag → label, both text). Unknown fields are
 * ignored; the later stories of epic #121 add theirs.
 */
function readEntries(value: unknown, problems: Problem[]): EntriesSettings {
  const out: EntriesSettings = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'entries',
      message: 'entries must be a group of settings',
    });
    return out;
  }
  const statblock = readSubgroup(
    value,
    'statblock',
    'entries.statblock',
    problems,
  );
  if (statblock !== undefined)
    out.statblock = readStatblock(statblock, problems);
  // US-033 AC-12: the quick reference.
  const quick = read(value, 'quickReference');
  if (quick !== undefined) {
    if (typeof quick === 'boolean') out.quickReference = quick;
    else
      problems.push({
        path: 'entries.quickReference',
        message: 'entries.quickReference must be true or false',
      });
  }
  const quickTitle = read(value, 'quickReferenceTitle');
  if (quickTitle !== undefined) {
    if (typeof quickTitle === 'string') out.quickReferenceTitle = quickTitle;
    else
      problems.push({
        path: 'entries.quickReferenceTitle',
        message: 'entries.quickReferenceTitle must be text',
      });
  }
  // US-032 AC-1: the illustration's smallest scale and the empty-page warning.
  const image = readSubgroup(value, 'image', 'entries.image', problems);
  if (image !== undefined) {
    const minScale = read(image, 'minScale');
    if (minScale !== undefined) {
      if (
        typeof minScale === 'number' &&
        Number.isInteger(minScale) &&
        minScale >= 10 &&
        minScale <= 100
      )
        out.image = {minScale};
      else
        problems.push({
          path: 'entries.image.minScale',
          message:
            'entries.image.minScale must be a whole number from 10 to 100',
        });
    }
  }
  const emptyWarn = read(value, 'emptyWarn');
  if (emptyWarn !== undefined) {
    if (
      typeof emptyWarn === 'number' &&
      Number.isInteger(emptyWarn) &&
      emptyWarn >= 0 &&
      emptyWarn <= 100
    )
      out.emptyWarn = emptyWarn;
    else
      problems.push({
        path: 'entries.emptyWarn',
        message: 'entries.emptyWarn must be a whole number from 0 to 100',
      });
  }
  // US-034 AC-5: the word-gap scan's threshold (0 = no scan).
  const maxWordGap = read(value, 'maxWordGap');
  if (maxWordGap !== undefined) {
    if (
      typeof maxWordGap === 'number' &&
      Number.isInteger(maxWordGap) &&
      (maxWordGap === 0 || (maxWordGap >= 100 && maxWordGap <= 1000))
    )
      out.maxWordGap = maxWordGap;
    else
      problems.push({
        path: 'entries.maxWordGap',
        message:
          'entries.maxWordGap must be 0 or a whole number from 100 to 1000',
      });
  }
  // US-034 AC-5: the narrow columns' justification limits.
  const narrow = readSubgroup(
    value,
    'narrowJustification',
    'entries.narrowJustification',
    problems,
  );
  if (narrow !== undefined) {
    const limits: NarrowJustification = {};
    let ok = true;
    for (const part of ['spacing', 'tracking'] as const) {
      const at = `entries.narrowJustification.${part}`;
      const group = readSubgroup(narrow, part, at, problems);
      if (group === undefined) continue;
      const pair: {min?: number; max?: number} = {};
      for (const end of ['min', 'max'] as const) {
        const v = read(group, end);
        if (v === undefined) continue;
        const valid =
          typeof v === 'number' &&
          Number.isFinite(v) &&
          (part === 'tracking' || v >= 0);
        if (valid) pair[end] = v;
        else {
          ok = false;
          problems.push({
            path: `${at}.${end}`,
            message:
              part === 'spacing'
                ? `${at}.${end} must be a number of percent, 0 or more`
                : `${at}.${end} must be a number (em)`,
          });
        }
      }
      const built = ENTRY_BUILTINS.narrowJustification[part];
      if ((pair.min ?? built.min) > (pair.max ?? built.max)) {
        ok = false;
        problems.push({
          path: `${at}.min`,
          message: `${at}.min must not be above max`,
        });
      }
      limits[part] = pair;
    }
    if (ok) out.narrowJustification = limits;
  }
  // US-036 AC-1: the encounter sheet.
  for (const key of ['encounterSheet', 'encounterSheetFile'] as const) {
    const on = read(value, key);
    if (on === undefined) continue;
    if (typeof on === 'boolean') out[key] = on;
    else
      problems.push({
        path: `entries.${key}`,
        message: `entries.${key} must be true or false`,
      });
  }
  const sheetBoxes = read(value, 'encounterSheetBoxes');
  if (sheetBoxes !== undefined) {
    if (sheetBoxes === 15 || sheetBoxes === 30 || sheetBoxes === 45)
      out.encounterSheetBoxes = sheetBoxes;
    else
      problems.push({
        path: 'entries.encounterSheetBoxes',
        message: 'entries.encounterSheetBoxes must be 15, 30 or 45',
      });
  }
  const sheetText = readSubgroup(
    value,
    'encounterSheetText',
    'entries.encounterSheetText',
    problems,
  );
  if (sheetText !== undefined) {
    const texts: NonNullable<EntriesSettings['encounterSheetText']> = {};
    for (const key of [
      'title',
      'name',
      'attack',
      'dice',
      'rule',
      'credit',
    ] as const) {
      const v = read(sheetText, key);
      if (v === undefined) continue;
      if (typeof v === 'string' || typeof v === 'number')
        texts[key] = String(v);
      else
        problems.push({
          path: `entries.encounterSheetText.${key}`,
          message: `entries.encounterSheetText.${key} must be text`,
        });
    }
    out.encounterSheetText = texts;
  }
  // US-031 AC-6: a full-image page keeps its header and folio.
  const fullImageHeader = read(value, 'fullImageHeader');
  if (fullImageHeader !== undefined) {
    if (typeof fullImageHeader === 'boolean')
      out.fullImageHeader = fullImageHeader;
    else
      problems.push({
        path: 'entries.fullImageHeader',
        message: 'entries.fullImageHeader must be true or false',
      });
  }
  const tags = readSubgroup(value, 'tagLabels', 'entries.tagLabels', problems);
  if (tags !== undefined) {
    const labels: Record<string, string> = {};
    for (const tag of Object.keys(tags)) {
      const label = read(tags, tag);
      if (label === undefined) continue;
      if (typeof label === 'string' || typeof label === 'number') {
        labels[tag] = String(label);
      } else {
        problems.push({
          path: `entries.tagLabels.${tag}`,
          message: `entries.tagLabels.${tag} must be text`,
        });
      }
    }
    out.tagLabels = labels;
  }
  return out;
}

/**
 * US-038 | AC-5: a map of value → text whose values are all text (`path`
 * names it), or the problem `<path> must be a map of value → <what>`.
 * `blank` is false for icon paths, which cannot be empty.
 */
function readValueMap(
  item: Group,
  key: string,
  path: string,
  what: string,
  blank: boolean,
  problems: Problem[],
): Record<string, string> | undefined {
  const value = read(item, key);
  if (value === undefined) return undefined;
  const ok =
    isGroup(value) &&
    Object.values(value).every(
      (v) => typeof v === 'string' && (blank || v.trim() !== ''),
    );
  if (!ok) {
    problems.push({path, message: `${path} must be a map of value → ${what}`});
    return undefined;
  }
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, String(v)]),
  );
}

/**
 * US-038 | AC-5: checks the `details` group of a preset note: `items` (a
 * list of `{key, icon, icons, label, labels}`; keys unique without regard to
 * case), `color` (`#rrggbb`) and `size` (pt, above 0 up to the font-size
 * limit). Each problem is at its own line (the items are counted from 1).
 * Unknown fields are ignored; `null` is unset.
 */
function readDetails(value: unknown, problems: Problem[]): DetailsSettings {
  const out: DetailsSettings = {};
  if (!isGroup(value)) {
    problems.push({
      path: 'details',
      message: 'details must be a group of settings',
    });
    return out;
  }
  const color = readColour(value, 'color', false, 'details.color', problems);
  if (color !== undefined) out.color = color;
  const size = readPt(
    value,
    'size',
    {min: 0, max: MAX_FONT_SIZE, minOpen: true},
    'details.size',
    `details.size must be a number of pt greater than 0 and at most ${MAX_FONT_SIZE}`,
    problems,
  );
  if (size !== undefined) out.size = size;
  const items = read(value, 'items');
  if (items === undefined) return out;
  if (!Array.isArray(items)) {
    problems.push({
      path: 'details.items',
      message:
        'details.items must be a list of items {key, icon, icons, label, labels}',
    });
    return out;
  }
  const seen = new Set<string>();
  const list: DetailItem[] = [];
  items.forEach((raw: unknown, index) => {
    const at = `details.items[${index + 1}]`;
    if (!isGroup(raw)) {
      problems.push({path: at, message: `${at} must be a group of settings`});
      return;
    }
    const key = read(raw, 'key');
    if (!isKey(key)) {
      problems.push({path: `${at}.key`, message: `${at}.key must be a key`});
      return;
    }
    if (seen.has(nameFold(key.trim()))) {
      problems.push({
        path: `${at}.key`,
        message: `${at}.key "${key.trim()}" is listed twice`,
      });
      return;
    }
    seen.add(nameFold(key.trim()));
    const item: DetailItem = {key: key.trim()};
    const icon = readText(
      raw,
      'icon',
      `${at}.icon`,
      `${at}.icon must be text`,
      problems,
    );
    if (icon !== undefined) item.icon = icon;
    const label = read(raw, 'label');
    if (label !== undefined) {
      if (typeof label === 'string') item.label = label;
      else
        problems.push({
          path: `${at}.label`,
          message: `${at}.label must be text`,
        });
    }
    const icons = readValueMap(
      raw,
      'icons',
      `${at}.icons`,
      'path',
      false,
      problems,
    );
    if (icons !== undefined) item.icons = icons;
    const labels = readValueMap(
      raw,
      'labels',
      `${at}.labels`,
      'text',
      true,
      problems,
    );
    if (labels !== undefined) item.labels = labels;
    list.push(item);
  });
  out.items = list;
  return out;
}

/** Checks the preset fields of `input`; unknown fields are ignored. */
function readFields(
  input: Group,
  problems: Problem[],
  notices: Problem[],
  fromNote: boolean,
  refused: Problem[] = [],
): PresetFields {
  const out: PresetFields = {};
  const colour = read(input, 'highlightColor');
  if (colour !== undefined) {
    if (typeof colour === 'string' && HEX_COLOUR.test(colour)) {
      out.highlightColor = colour;
    } else {
      problems.push({
        path: 'highlightColor',
        message: 'highlightColor must be a colour written #rrggbb',
      });
    }
  }
  const numbering = read(input, 'headingNumbering');
  if (numbering !== undefined) {
    if (typeof numbering !== 'string') {
      problems.push({
        path: 'headingNumbering',
        message: 'headingNumbering must be text',
      });
    } else if (isValidNumbering(numbering)) {
      out.headingNumbering = numbering;
    } else {
      out.headingNumbering = '1.1';
      notices.push({path: 'headingNumbering', message: NUMBERING_NOTICE});
    }
  }
  const footnotes = read(input, 'externalLinkFootnotes');
  if (footnotes !== undefined) {
    if (typeof footnotes === 'boolean') out.externalLinkFootnotes = footnotes;
    else
      problems.push({
        path: 'externalLinkFootnotes',
        message: 'externalLinkFootnotes must be true or false',
      });
  }
  // US-018 AC-1: page numbers after internal links.
  const linkPages = read(input, 'linkPageNumbers');
  if (linkPages !== undefined) {
    if (typeof linkPages === 'boolean') out.linkPageNumbers = linkPages;
    else
      problems.push({
        path: 'linkPageNumbers',
        message: 'linkPageNumbers must be true or false',
      });
  }
  const linkLevel = read(input, 'linkPageLevel');
  if (linkLevel !== undefined) {
    if (isHeadingLevel(linkLevel)) out.linkPageLevel = linkLevel;
    else
      problems.push({
        path: 'linkPageLevel',
        message: 'linkPageLevel must be a whole number from 1 to 6',
      });
  }
  const linkWord = read(input, 'linkPageWord');
  if (linkWord !== undefined) {
    if (typeof linkWord === 'string' && linkWord !== '') {
      out.linkPageWord = linkWord;
    } else
      problems.push({
        path: 'linkPageWord',
        message: 'linkPageWord must be text',
      });
  }
  const template = read(input, 'template');
  if (template !== undefined) {
    if (typeof template === 'string') out.template = template;
    else
      problems.push({
        path: 'template',
        message: 'template must be a path in the vault, written as text',
      });
  }
  const page = read(input, 'page');
  if (page !== undefined) out.page = readPage(page, problems, fromNote);
  const fontsValue = read(input, 'fonts');
  if (fontsValue !== undefined) out.fonts = readFonts(fontsValue, problems);
  // US-026 AC-9: preset notes and the Defaults, as the fonts.
  const bookValue = read(input, 'book');
  if (bookValue !== undefined) out.book = readBook(bookValue, problems);
  // US-027 AC-1: preset notes and the Defaults; the place in notes only.
  const tocValue = read(input, 'toc');
  if (tocValue !== undefined) {
    out.toc = readToc(tocValue, problems, fromNote);
  }
  // US-028 AC-1: preset notes and the Defaults, as the book settings.
  const imagesValue = read(input, 'images');
  if (imagesValue !== undefined) out.images = readImages(imagesValue, problems);
  const coverValue = read(input, 'cover');
  if (fromNote && coverValue !== undefined) {
    out.cover = readCover(coverValue, problems);
  }
  // US-016 AC-8: callout styles exist in preset notes only, as the cover.
  const calloutsValue = read(input, 'callouts');
  if (fromNote && calloutsValue !== undefined) {
    out.callouts = readCallouts(calloutsValue, problems, refused);
  }
  // US-017 AC-1: heading rules exist in preset notes only, as callouts.
  const rulesValue = read(input, 'headingRules');
  if (fromNote && rulesValue !== undefined) {
    out.headingRules = readHeadingRules(rulesValue, problems);
  }
  // US-030 AC-8, AC-9 (G0-C9): preset notes only, as the heading rules.
  const entriesValue = read(input, 'entries');
  if (fromNote && entriesValue !== undefined) {
    out.entries = readEntries(entriesValue, problems);
  }
  // US-038 AC-5: preset notes only, as `entries`.
  const detailsValue = read(input, 'details');
  if (fromNote && detailsValue !== undefined) {
    out.details = readDetails(detailsValue, problems);
  }
  // RPG Publisher US-021 AC-7: preset notes only, as the callouts.
  const decorationValue = read(input, 'decoration');
  if (fromNote && decorationValue !== undefined) {
    const decoration = readDecoration(decorationValue, refused);
    if (Object.keys(decoration).length > 0) out.decoration = decoration;
  }
  const colorMode = read(input, 'colorMode');
  if (fromNote && colorMode !== undefined) {
    const mode = COLOR_MODES.find((m) => m === colorMode);
    if (mode === undefined)
      problems.push({
        path: 'colorMode',
        message: 'colorMode must be color or grayscale',
      });
    else out.colorMode = mode;
  }
  // US-021 AC-1: the group exists in preset notes only, as the cover.
  if (fromNote) {
    const group = readGroupValue(input, problems);
    if (group !== null) out.group = group;
  }
  return out;
}

/**
 * US-021 | AC-1: The group of `input`: the text with blanks at the ends
 * removed, or null when the field is missing, null, empty or blanks. A value
 * that is not text is a problem (`group must be text`) and gives null.
 */
function readGroupValue(input: Group, problems: Problem[]): string | null {
  const value = read(input, 'group');
  if (value === undefined) return null;
  if (typeof value !== 'string') {
    problems.push({path: 'group', message: 'group must be text'});
    return null;
  }
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * US-021 | AC-2 (decision 5): The group of a preset note read on its own, for
 * a note whose other fields are invalid: the frontmatter must be closed YAML
 * holding a mapping, and `group` text (trimmed, not empty); anything else
 * gives null. Never throws; reports nothing.
 */
export function readGroup(text: string): string | null {
  try {
    const found = frontmatter(text);
    if (found === null || 'unclosed' in found) return null;
    const doc = parseDocument(found.yaml, {prettyErrors: false});
    if (doc.errors.length > 0 || !isMap(doc.contents)) return null;
    const value: unknown = doc.toJS({maxAliasCount: 100});
    return isGroup(value) ? readGroupValue(value, []) : null;
  } catch {
    return null;
  }
}

/**
 * US-008 AC-1, AC-4: checks settings that do not come from a note (the
 * Defaults). The first problem, in the order of the fields, is the error.
 */
export function validateFields(value: unknown): ValidateResult {
  if (!isGroup(value)) {
    return {ok: false, error: {message: NOT_A_MAPPING, line: null}};
  }
  const problems: Problem[] = [];
  const notices: Problem[] = [];
  const fields = readFields(value, problems, notices, false);
  const first = problems[0];
  if (first !== undefined) {
    return {ok: false, error: {message: first.message, line: null}};
  }
  return {ok: true, fields, notices: notices.map((n) => n.message)};
}

/** Where the frontmatter of a note is: its YAML and its place in the text. */
export interface FrontmatterSpan {
  /** The lines between the fences, joined by `\n` (line ends as written dropped). */
  yaml: string;
  /** Offset in `text` of the first YAML line (after the opening fence). */
  start: number;
  /** Offset in `text` of the closing fence line. */
  end: number;
  /** The line end of the opening fence (`\n` or `\r\n`). */
  eol: string;
}

/**
 * US-008 AC-2 | US-022 AC-7: The frontmatter of `text`: the lines between the
 * first two `---` lines (a byte-order mark at the start is skipped), with
 * their offsets, so that a caller can replace the YAML and keep every other
 * byte; `{unclosed: true}` when the second fence is missing; null when the
 * first line is not a fence. The one place that finds a preset's
 * frontmatter (SCAR-017).
 */
export function frontmatterSpan(
  text: string,
): FrontmatterSpan | {unclosed: true} | null {
  const offset = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const lines: {text: string; start: number; eol: string}[] = [];
  const pattern = /([^\r\n]*)(\r\n|\n|$)/g;
  pattern.lastIndex = offset;
  for (;;) {
    const match = pattern.exec(text);
    if (match === null) break;
    lines.push({text: match[1] ?? '', start: match.index, eol: match[2] ?? ''});
    if ((match[2] ?? '') === '') break;
  }
  const first = lines[0];
  if (first === undefined || !FENCE.test(first.text)) return null;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] as (typeof lines)[number];
    if (FENCE.test(line.text)) {
      const start = first.start + first.text.length + first.eol.length;
      return {
        yaml: lines
          .slice(1, i)
          .map((l) => l.text)
          .join('\n'),
        start,
        end: line.start,
        eol: first.eol === '' ? '\n' : first.eol,
      };
    }
  }
  return {unclosed: true};
}

/** The text between the first two `---` lines, or null without frontmatter. */
function frontmatter(text: string): {yaml: string} | {unclosed: true} | null {
  const found = frontmatterSpan(text);
  return found === null || 'unclosed' in found ? found : {yaml: found.yaml};
}

function collectLines(
  node: unknown,
  prefix: string,
  lineOf: (offset: number) => number,
  out: Map<string, number>,
): void {
  // US-038 AC-5: the items of a list get a path `list[n]` (n from 1), so a
  // problem inside an item is reported at its own line.
  if (isSeq(node)) {
    node.items.forEach((item, i) => {
      const range = isNode(item) ? item.range : null;
      const path = `${prefix}[${i + 1}]`;
      if (range != null) out.set(path, lineOf(range[0]));
      collectLines(item, path, lineOf, out);
    });
    return;
  }
  if (!isMap(node)) return;
  for (const pair of node.items) {
    if (!isScalar(pair.key) || pair.key.range == null) continue;
    const path =
      prefix === ''
        ? String(pair.key.value)
        : `${prefix}.${String(pair.key.value)}`;
    out.set(path, lineOf(pair.key.range[0]));
    collectLines(pair.value, path, lineOf, out);
  }
}

/**
 * US-038 AC-5: the line of a problem's path; a path through a list item
 * (`details.items[2].key`) that has no line of its own (a field the item
 * lacks) takes the line of the nearest enclosing item or key. Other paths
 * are looked up as they are (null when missing), as before.
 */
function lineOfPath(
  lines: Readonly<Record<string, number>>,
  path: string,
): number | null {
  let at = path;
  while (true) {
    const found = lines[at];
    if (found !== undefined) return found;
    if (!path.includes('[')) return null;
    const cut = Math.max(at.lastIndexOf('.'), at.lastIndexOf('['));
    if (cut < 0) return null;
    at = at.slice(0, cut);
  }
}

/**
 * US-008 AC-2, AC-4, AC-13: reads the preset in `text`. A note without
 * frontmatter is a valid preset that sets nothing; a byte-order mark at the
 * start is ignored. Never throws.
 */
export function parsePreset(text: string): ParseResult {
  try {
    return parse(text);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error: {message: `Frontmatter cannot be read: ${message}`, line: 1},
    };
  }
}

function parse(text: string): ParseResult {
  const found = frontmatter(text);
  if (found === null) return {ok: true, fields: {}, lines: {}, notices: []};
  if ('unclosed' in found) {
    return {ok: false, error: {message: 'Frontmatter is not closed', line: 1}};
  }
  const counter = new LineCounter();
  const doc = parseDocument(found.yaml, {
    lineCounter: counter,
    prettyErrors: false,
    uniqueKeys: true,
  });
  // The fence is line 1 of the note, so the YAML text starts at line 2.
  const lineOf = (offset: number): number => counter.linePos(offset).line + 1;

  const syntax = doc.errors[0];
  if (syntax !== undefined) {
    return {
      ok: false,
      error: {message: syntax.message, line: lineOf(syntax.pos[0])},
    };
  }
  if (doc.contents === null) {
    return {ok: true, fields: {}, lines: {}, notices: []};
  }
  if (!isMap(doc.contents)) {
    const start = doc.contents.range?.[0] ?? 0;
    return {ok: false, error: {message: NOT_A_MAPPING, line: lineOf(start)}};
  }
  const lineMap = new Map<string, number>();
  collectLines(doc.contents, '', lineOf, lineMap);
  const lines = Object.fromEntries(lineMap);

  const value: unknown = doc.toJS({maxAliasCount: 100});
  if (!isGroup(value)) {
    return {ok: false, error: {message: NOT_A_MAPPING, line: 2}};
  }
  const problems: Problem[] = [];
  const notices: Problem[] = [];

  const version = read(value, 'schemaVersion');
  if (version !== undefined) {
    if (
      typeof version !== 'number' ||
      !Number.isInteger(version) ||
      version < 1
    ) {
      problems.push({
        path: 'schemaVersion',
        message: 'schemaVersion must be a whole number of at least 1',
      });
    } else if (version > SCHEMA_VERSION) {
      problems.push({
        path: 'schemaVersion',
        message: `Preset needs a newer version of Obsidian2Typst (schemaVersion ${version})`,
      });
    }
  }
  const refused: Problem[] = [];
  const fields = readFields(value, problems, notices, true, refused);
  if (problems.length > 0) {
    const line = (p: Problem): number =>
      lineOfPath(lines, p.path) ?? Number.MAX_SAFE_INTEGER;
    const first = problems.reduce((a, b) => (line(b) < line(a) ? b : a));
    return {
      ok: false,
      error: {message: first.message, line: lineOfPath(lines, first.path)},
    };
  }
  const left = refused.map(({path, message}) => ({
    message,
    line: lineOfPath(lines, path),
  }));
  return {
    ok: true,
    fields,
    lines,
    notices: [...notices.map((n) => n.message), ...left.map(formatPresetError)],
    ...(left.length === 0 ? {} : {refused: left}),
  };
}
