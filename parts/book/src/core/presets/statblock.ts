import {MAX_FONT_SIZE} from '../fonts/types';
import {
  ENTRY_LIST_KEYS,
  STATBLOCK_FONT_ROLES,
  STATBLOCK_SIZE_ROLES,
  STATBLOCK_PARTS,
  type EntryField,
  type LineStyle,
  type StatblockRow,
  type StatblockSettings,
  type TrackCell,
} from '../markers';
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
import {nameFold} from '../../../../../src/core/merge/name-key';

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
export function readStatblock(value: Group, problems: Problem[]): StatblockSettings {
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
      const known = new Set((track ?? []).map((c) => nameFold(c.label!)));
      const unknown = trackDefault.find((l) => !known.has(nameFold(l)));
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
  const lower = nameFold;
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
    ].map(nameFold),
  );
  const seen = new Set<string>();
  for (const name of order) {
    const n = nameFold(name);
    if (n === 'band') return 'cannot name band (it is always first)';
    if (!known.has(n)) return `names "${name}", which is not a part`;
    if (seen.has(n)) return `names "${name}" twice`;
    seen.add(n);
  }
  return null;
}
