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
  ENTRY_LIST_KEYS,
  HEADING_RULE_NAMES,
  STATBLOCK_FONT_ROLES,
  STATBLOCK_SIZE_ROLES,
  STATBLOCK_PARTS,
  headingRuleKey,
  type DetailItem,
  type DetailsSettings,
  type EntriesSettings,
  type EntryField,
  type LineStyle,
  type NarrowJustification,
  type StatblockRow,
  type StatblockSettings,
  type TrackCell,
  type CalloutPresetStyle,
  type CalloutsSettings,
  type HeadingRule,
  type HeadingRulesSettings,
} from '../markers';
import {BREAK_LEVELS, BREAK_RULES} from '../layout/page-setup';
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

interface Problem {
  path: string;
  message: string;
}

type Group = Record<string, unknown>;

function isGroup(value: unknown): value is Group {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function read(group: Group, key: string): unknown {
  const value = Object.hasOwn(group, key) ? group[key] : undefined;
  return value === null ? undefined : value;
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

/** Checks one group of numbers or flags; wrong values become problems. */
function readPage(value: unknown, problems: Problem[]): PagePresetFields {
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

/** US-010 AC-1: a family name or folder: text with something in it. */
function readText(
  group: Group,
  key: string,
  path: string,
  message: string,
  problems: Problem[],
): string | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (typeof value === 'string' && value.trim() !== '') return value.trim();
  problems.push({path, message});
  return undefined;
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
 * US-016 | AC-7: A number in pt inside `[min, max]`; `minOpen` makes the lower
 * bound exclusive. Anything else (text, a flag, NaN) is a problem with
 * `message` at `path`. Returns undefined when unset or refused.
 */
function readPt(
  group: Group,
  key: string,
  bounds: {min: number; max: number; minOpen?: boolean},
  path: string,
  message: string,
  problems: Problem[],
): number | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    (bounds.minOpen === true ? value > bounds.min : value >= bounds.min) &&
    value <= bounds.max
  ) {
    return value;
  }
  problems.push({path, message});
  return undefined;
}

/**
 * US-016 | AC-7: A colour `#rrggbb` (either case, the `highlightColor` check),
 * or also `none` when `orNone` is set. Returns undefined when unset or refused.
 */
function readColour(
  group: Group,
  key: string,
  orNone: boolean,
  path: string,
  problems: Problem[],
): string | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (
    typeof value === 'string' &&
    (HEX_COLOUR.test(value) || (orNone && value === 'none'))
  ) {
    return value;
  }
  problems.push({
    path,
    message: `${path} must be a colour "#rrggbb"${orNone ? ' or "none"' : ''}`,
  });
  return undefined;
}

/**
 * US-016 | AC-7: A nested group of a style (`border`, `title`, `font`), or
 * undefined with the problem `<path> must be a group of settings`.
 */
function readSubgroup(
  group: Group,
  key: string,
  path: string,
  problems: Problem[],
): Group | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (isGroup(value)) return value;
  problems.push({path, message: `${path} must be a group of settings`});
  return undefined;
}

/** US-016 | AC-7: Checks one callout style; unknown fields are ignored. */
function readCalloutStyle(
  style: Group,
  at: string,
  problems: Problem[],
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
  // US-053 AC-12: `keep` keeps every top-level callout of the style together;
  // only true or false (also `null` is refused: it would read as unset).
  if (Object.hasOwn(style, 'keep')) {
    const keep = style['keep'];
    if (typeof keep === 'boolean') out.keep = keep;
    else
      problems.push({
        path: `${at}.keep`,
        message: `${at}.keep must be true or false`,
      });
  }
  return out;
}

/**
 * US-016 | AC-7: Checks the `callouts` group of a preset note: a group of
 * styles keyed by a name matching `^[a-z0-9][a-z0-9_-]*$`. Problems carry the
 * path `callouts.<name>[.<field>]`, so the error shows the line of the field.
 */
function readCallouts(value: unknown, problems: Problem[]): CalloutsSettings {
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
    out[name] = readCalloutStyle(style, at, problems);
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
    const parsed: Record<string, number> = {};
    for (const [name, kindValue] of Object.entries(kinds)) {
      const path = `images.kinds.${name}`;
      if (!KIND_NAME.test(name)) {
        problems.push({
          path,
          message: `${path} must be a kind name of letters, digits and hyphens`,
        });
      } else if (
        typeof kindValue === 'number' &&
        Number.isInteger(kindValue) &&
        kindValue >= 10 &&
        kindValue <= 100
      ) {
        parsed[name] = kindValue;
      } else {
        problems.push({
          path,
          message: `${path} must be a whole number from 10 to 100`,
        });
      }
    }
    out.kinds = parsed;
  }
  return out;
}

/** US-030 AC-8: a key of the block: text with something in it. */
const isKey = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

/**
 * US-030 | AC-8: a list of groups whose fields `names` are all text (keys
 * non-empty), or undefined with the problem `<path> must be <shape>`.
 */
function readPairs(
  group: Group,
  key: string,
  names: readonly [string, string],
  path: string,
  shape: string,
  problems: Problem[],
): Record<string, string>[] | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  const ok =
    Array.isArray(value) &&
    value.every(
      (item) => isGroup(item) && names.every((name) => isKey(read(item, name))),
    );
  if (!ok) {
    problems.push({path, message: `${path} must be ${shape}`});
    return undefined;
  }
  return (value as Group[]).map((item) =>
    Object.fromEntries(names.map((name) => [name, String(read(item, name))])),
  );
}

/** US-030 | AC-8: a key (`boxes`, `trackKey`), or the problem `must be a key`. */
function readKey(
  group: Group,
  key: string,
  path: string,
  problems: Problem[],
): string | undefined {
  const value = read(group, key);
  if (value === undefined) return undefined;
  if (isKey(value)) return value;
  problems.push({path, message: `${path} must be a key`});
  return undefined;
}

/** US-030 | AC-8: a frame or rule line `{color, width}`, width 0 to 5 pt. */
function readLine(
  group: Group,
  key: string,
  path: string,
  problems: Problem[],
): LineStyle | undefined {
  const line = readSubgroup(group, key, path, problems);
  if (line === undefined) return undefined;
  const out: LineStyle = {};
  const color = readColour(line, 'color', false, `${path}.color`, problems);
  if (color !== undefined) out.color = color;
  const width = readPt(
    line,
    'width',
    {min: 0, max: 5},
    `${path}.width`,
    `${path}.width must be a number of pt from 0 to 5`,
    problems,
  );
  if (width !== undefined) out.width = width;
  return out;
}

/**
 * US-030 | AC-8: Checks `entries.statblock`. Each field has its own problem
 * at its own line (in the form of US-016 AC-7); `null` is unset; unknown
 * fields are ignored (as the other groups). `trackDefault` names labels of
 * `track` only (compared without case).
 */
function readStatblock(value: Group, problems: Problem[]): StatblockSettings {
  const at = 'entries.statblock';
  const out: StatblockSettings = {};
  const fieldList = (key: 'stats' | 'traits'): void => {
    const list = readPairs(
      value,
      key,
      ['key', 'label'],
      `${at}.${key}`,
      'a list of {key, label}',
      problems,
    );
    if (list !== undefined) out[key] = list as unknown as EntryField[];
  };
  fieldList('stats');
  fieldList('traits');
  const boxes = readKey(value, 'boxes', `${at}.boxes`, problems);
  if (boxes !== undefined) out.boxes = boxes;
  const track = readPairs(
    value,
    'track',
    ['label', 'icon'],
    `${at}.track`,
    'a list of {label, icon} (icon: the vault path of an SVG file)',
    problems,
  );
  if (track !== undefined) out.track = track as unknown as TrackCell[];
  const trackKey = readKey(value, 'trackKey', `${at}.trackKey`, problems);
  if (trackKey !== undefined) out.trackKey = trackKey;
  const trackLabel = read(value, 'trackLabel');
  if (trackLabel !== undefined) {
    if (typeof trackLabel === 'string') out.trackLabel = trackLabel;
    else
      problems.push({
        path: `${at}.trackLabel`,
        message: `${at}.trackLabel must be text`,
      });
  }
  const trackDefault = read(value, 'trackDefault');
  if (trackDefault !== undefined) {
    const path = `${at}.trackDefault`;
    if (!Array.isArray(trackDefault) || !trackDefault.every(isKey)) {
      problems.push({path, message: `${path} must be a list of track labels`});
    } else {
      const known = new Set((track ?? []).map((c) => c.label!.toLowerCase()));
      const unknown = trackDefault.find((l) => !known.has(l.toLowerCase()));
      if (unknown === undefined) out.trackDefault = trackDefault;
      else
        problems.push({
          path,
          message: `${path} names "${unknown}", which is not in ${at}.track`,
        });
    }
  }
  const sum = read(value, 'sum');
  if (sum !== undefined) {
    const of = isGroup(sum) ? read(sum, 'of') : undefined;
    const total = isGroup(sum) ? read(sum, 'total') : undefined;
    if (isKey(total) && Array.isArray(of) && of.length > 0 && of.every(isKey)) {
      out.sum = {total, of};
    } else {
      problems.push({
        path: `${at}.sum`,
        message: `${at}.sum must be {total: key, of: [keys]}`,
      });
    }
  }
  const fill = readColour(value, 'fill', true, `${at}.fill`, problems);
  if (fill !== undefined) out.fill = fill;
  const frame = readLine(value, 'frame', `${at}.frame`, problems);
  if (frame !== undefined) out.frame = frame;
  const rules = readLine(value, 'rules', `${at}.rules`, problems);
  if (rules !== undefined) out.rules = rules;
  const boxFill = readColour(value, 'boxFill', true, `${at}.boxFill`, problems);
  if (boxFill !== undefined) out.boxFill = boxFill;
  // US-044 AC-1: the band's colours, read as `boxFill` (no built-in value).
  const bandFill = readColour(
    value,
    'bandFill',
    true,
    `${at}.bandFill`,
    problems,
  );
  if (bandFill !== undefined) out.bandFill = bandFill;
  const bandColor = readColour(
    value,
    'bandColor',
    false,
    `${at}.bandColor`,
    problems,
  );
  if (bandColor !== undefined) out.bandColor = bandColor;
  const fonts = readSubgroup(value, 'fonts', `${at}.fonts`, problems);
  if (fonts !== undefined) {
    out.fonts = {};
    for (const role of STATBLOCK_FONT_ROLES) {
      const family = readText(
        fonts,
        role,
        `${at}.fonts.${role}`,
        `${at}.fonts.${role} must be a font family name written as text`,
        problems,
      );
      if (family !== undefined) out.fonts[role] = family;
    }
  }
  const sizes = readSubgroup(value, 'sizes', `${at}.sizes`, problems);
  if (sizes !== undefined) {
    out.sizes = {};
    for (const role of STATBLOCK_SIZE_ROLES) {
      const size = readPt(
        sizes,
        role,
        {min: 0, max: MAX_FONT_SIZE, minOpen: true},
        `${at}.sizes.${role}`,
        `${at}.sizes.${role} must be a number of pt greater than 0 and at most ${MAX_FONT_SIZE}`,
        problems,
      );
      if (size !== undefined) out.sizes[role] = size;
    }
  }
  readStatblockParts(value, out, problems);
  return out;
}

/**
 * RPG Publisher US-008 | AC-1, AC-4, AC-8: the keys `skillsLabel`, `rows`,
 * `blocks` and `order` of `entries.statblock`, read into `out`. Each wrong
 * value is a problem with the story's message (AC-8 table); a row's own keys
 * are reported at their line (`rows[n].fields`), a clash at the `rows` or
 * `blocks` line. Clashes are checked only for what rows and blocks bring:
 * the keys a preset used before US-008 are not checked again (AC-7).
 */
function readStatblockParts(
  value: Group,
  out: StatblockSettings,
  problems: Problem[],
): void {
  const at = 'entries.statblock';
  const skillsLabel = read(value, 'skillsLabel');
  if (skillsLabel !== undefined) {
    if (isKey(skillsLabel)) out.skillsLabel = skillsLabel.trim();
    else
      problems.push({
        path: `${at}.skillsLabel`,
        message: `${at}.skillsLabel must be text`,
      });
  }
  const rows = readStatblockRows(value, problems);
  if (rows !== undefined) out.rows = rows;
  const blocks = readPairs(
    value,
    'blocks',
    ['key', 'label'],
    `${at}.blocks`,
    'a list of {key, label}',
    problems,
  );
  if (blocks !== undefined) out.blocks = blocks as unknown as EntryField[];
  checkPartNames(out, problems);
  const order = read(value, 'order');
  if (order !== undefined) {
    const path = `${at}.order`;
    const problem = orderProblem(order, out);
    if (problem === null) out.order = order as string[];
    else problems.push({path, message: `${path} ${problem}`});
  }
}

/** US-008 AC-2, AC-3, AC-8: `rows`, each `{name, table?, fields}`. */
function readStatblockRows(
  value: Group,
  problems: Problem[],
): StatblockRow[] | undefined {
  const at = 'entries.statblock.rows';
  const rows = read(value, 'rows');
  if (rows === undefined) return undefined;
  const listProblem = (path: string): void =>
    void problems.push({
      path,
      message: `${at} must be a list of {name, fields}`,
    });
  if (!Array.isArray(rows)) {
    listProblem(at);
    return undefined;
  }
  const out: StatblockRow[] = [];
  let bad = false;
  rows.forEach((item: unknown, i) => {
    const here = `${at}[${i + 1}]`;
    const name = isGroup(item) ? read(item, 'name') : undefined;
    if (!isGroup(item) || !isKey(name)) {
      listProblem(here);
      bad = true;
      return;
    }
    const fields = read(item, 'fields');
    const fieldsOk =
      Array.isArray(fields) &&
      fields.every(
        (f) => isGroup(f) && isKey(read(f, 'key')) && isKey(read(f, 'label')),
      );
    if (!fieldsOk) {
      problems.push({
        path: `${here}.fields`,
        message: `${at}.${name}.fields must be a list of {key, label}`,
      });
      bad = true;
    }
    const table = read(item, 'table');
    if (table !== undefined && typeof table !== 'boolean') {
      problems.push({
        path: `${here}.table`,
        message: `${at}.${name}.table must be true or false`,
      });
      bad = true;
    }
    if (bad || !fieldsOk) return;
    const row: StatblockRow = {
      name,
      fields: (fields as Group[]).map((f) => ({
        key: String(read(f, 'key')),
        label: String(read(f, 'label')),
      })),
    };
    if (table === true) row.table = true;
    out.push(row);
  });
  return bad ? undefined : out;
}

/**
 * US-008 AC-8 (SCAR-011): a row's name or a block's key that is a built-in
 * part (or `band`) or given twice is taken; a key a row or block brings that
 * the statblock already uses (stats, traits, boxes, trackKey, the list keys,
 * an earlier row or block) is used twice. Compared in lower case.
 */
function checkPartNames(out: StatblockSettings, problems: Problem[]): void {
  const at = 'entries.statblock';
  const lower = (s: string): string => s.toLowerCase();
  const names = new Set<string>(['band', ...STATBLOCK_PARTS]);
  const taken = (where: 'rows' | 'blocks', name: string): boolean => {
    if (!names.has(lower(name))) {
      names.add(lower(name));
      return false;
    }
    problems.push({
      path: `${at}.${where}`,
      message: `${at}.${where} names "${name}", which is taken`,
    });
    return true;
  };
  for (const row of out.rows ?? []) if (taken('rows', row.name)) return;
  for (const block of out.blocks ?? []) if (taken('blocks', block.key)) return;
  const used = new Set<string>(
    [
      ...(out.stats ?? []).map((f) => f.key),
      ...(out.traits ?? []).map((f) => f.key),
      ...(out.boxes === undefined ? [] : [out.boxes]),
      ...(out.trackKey === undefined ? [] : [out.trackKey]),
      ...ENTRY_LIST_KEYS,
    ].map(lower),
  );
  const brings = (where: 'rows' | 'blocks', key: string): boolean => {
    if (!used.has(lower(key))) {
      used.add(lower(key));
      return false;
    }
    problems.push({
      path: `${at}.${where}`,
      message: `${at} uses the key "${key}" twice`,
    });
    return true;
  };
  for (const row of out.rows ?? [])
    for (const field of row.fields) if (brings('rows', field.key)) return;
  for (const block of out.blocks ?? []) if (brings('blocks', block.key)) return;
}

/**
 * US-008 AC-4, AC-8: what is wrong with `order` (the text after its path),
 * or null. Names: the built-in parts, the rows' names, the blocks' keys.
 */
function orderProblem(order: unknown, out: StatblockSettings): string | null {
  if (!Array.isArray(order) || !order.every(isKey))
    return 'must be a list of part names';
  const known = new Set<string>(
    [
      ...STATBLOCK_PARTS,
      ...(out.rows ?? []).map((r) => r.name),
      ...(out.blocks ?? []).map((b) => b.key),
    ].map((n) => n.toLowerCase()),
  );
  const seen = new Set<string>();
  for (const name of order) {
    const n = name.toLowerCase();
    if (n === 'band') return 'cannot name band (it is always first)';
    if (!known.has(n)) return `names "${name}", which is not a part`;
    if (seen.has(n)) return `names "${name}" twice`;
    seen.add(n);
  }
  return null;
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
    if (seen.has(key.trim().toLowerCase())) {
      problems.push({
        path: `${at}.key`,
        message: `${at}.key "${key.trim()}" is listed twice`,
      });
      return;
    }
    seen.add(key.trim().toLowerCase());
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
  if (page !== undefined) out.page = readPage(page, problems);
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
    out.callouts = readCallouts(calloutsValue, problems);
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
  const fields = readFields(value, problems, notices, true);
  if (problems.length > 0) {
    const line = (p: Problem): number =>
      lineOfPath(lines, p.path) ?? Number.MAX_SAFE_INTEGER;
    const first = problems.reduce((a, b) => (line(b) < line(a) ? b : a));
    return {
      ok: false,
      error: {message: first.message, line: lineOfPath(lines, first.path)},
    };
  }
  return {ok: true, fields, lines, notices: notices.map((n) => n.message)};
}
