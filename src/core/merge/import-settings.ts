// US-003 (D5): the old plugins' settings, imported once into RPG Publisher's
// own data.json. Pure: the shell reads the old files and writes the result.
// Each old file's keys go unchanged under its part (AC-3); a key the part
// does not know is listed, not imported; each part's own reader checks the
// values when the part loads, as before (AC-3, SCAR-037: defaults first,
// imported values over them).

/** The parts whose settings come from an old plugin, in the notice's order. */
export const IMPORTED_PARTS = [
  {
    part: 'compile',
    id: 'obsidian-vault-compiler',
    name: 'Obsidian Vault Compiler',
    label: 'Compile',
  },
  {part: 'book', id: 'obsidian2typst', name: 'Obsidian2Typst', label: 'Book'},
  {
    part: 'cards',
    id: 'game-card-creator',
    name: 'Game Card Creator',
    label: 'Cards',
  },
] as const;

export type ImportedPart = (typeof IMPORTED_PARTS)[number]['part'];

/**
 * One old plugin's files: the text of its `data.json` and the version from
 * its `manifest.json` (null when that could not be read); `error` when the
 * data file exists but could not be read. `null`: no data file.
 */
export interface OldFile {
  version: string | null;
  text: string;
  error?: string;
}

export type OldFiles = Record<ImportedPart, OldFile | null>;

/** US-003 AC-4/AC-5: what was imported per part, and when. */
export interface ImportRecord {
  compile: string;
  book: string;
  cards: string;
  date: string;
}

export interface SettingsDefaults {
  compile: object;
  book: object;
  cards: object;
  publish: object;
}

export interface ImportResult<D extends SettingsDefaults> {
  data: D & {imported: ImportRecord};
  notice: string;
}

type Group = Record<string, unknown>;

/** US-007 AC-12: Obsidian2Typst's preset folder, kept for vaults that used it. */
export const LEGACY_PRESETS_FOLDER = 'Obsidian2Typst/presets';

/** True when `text` is a JSON object that has `key`. */
function hasKey(text: string, key: string): boolean {
  try {
    const raw: unknown = JSON.parse(text);
    return isGroup(raw) && Object.hasOwn(raw, key);
  } catch {
    return false;
  }
}

const isGroup = (value: unknown): value is Group =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

type Outcome =
  | {kind: 'none'}
  | {kind: 'failed'; reason: string}
  | {kind: 'imported'; values: Group; unknown: string[]};

/** One old file read against the part's known keys. */
function readOld(file: OldFile | null, known: Set<string>): Outcome {
  if (file === null) return {kind: 'none'};
  if (file.error !== undefined)
    return {kind: 'failed', reason: `could not read (${file.error})`};
  let raw: unknown;
  try {
    raw = JSON.parse(file.text);
  } catch {
    return {kind: 'failed', reason: 'not valid JSON'};
  }
  if (!isGroup(raw)) return {kind: 'failed', reason: 'not a settings object'};
  const values: Group = {};
  const unknown: string[] = [];
  for (const [key, value] of Object.entries(raw)) {
    if (known.has(key)) values[key] = clone(value);
    else unknown.push(key);
  }
  return {kind: 'imported', values, unknown: unknown.sort()};
}

/**
 * US-003 | AC-3, AC-4, AC-5: the new data.json from the old files: each part
 * its defaults, then the old file's known keys over them; `extraKeys` names
 * keys a part knows that have no default (Cards' saved `selection`). The
 * record says per part `none`, `<old id> <version>` or `failed: <reason>`;
 * the notice says the same in one line and lists the keys not imported.
 * `defaults` is never changed.
 */
export function importSettings<D extends SettingsDefaults>(
  old: OldFiles,
  defaults: D,
  date: string,
  extraKeys: Partial<Record<ImportedPart, readonly string[]>> = {},
  legacyPresets = false,
): ImportResult<D> {
  const data = clone(defaults) as D & {imported: ImportRecord};
  const imported: ImportRecord = {
    compile: 'none',
    book: 'none',
    cards: 'none',
    date,
  };
  const said: string[] = [];
  const notImported: string[] = [];
  for (const {part, id, name, label} of IMPORTED_PARTS) {
    const known = new Set([
      ...Object.keys(defaults[part]),
      ...(extraKeys[part] ?? []),
    ]);
    const outcome = readOld(old[part], known);
    if (outcome.kind === 'none') {
      said.push(`${label}: none found`);
      continue;
    }
    if (outcome.kind === 'failed') {
      imported[part] = `failed: ${outcome.reason}`;
      said.push(`${label}: failed (${outcome.reason})`);
      continue;
    }
    Object.assign(data[part], outcome.values);
    const version = old[part]?.version ?? null;
    const from = version === null ? '(version unknown)' : version;
    imported[part] = `${id} ${from}`;
    said.push(`${label} from ${name} ${from}`);
    notImported.push(...outcome.unknown.map((key) => `${part}.${key}`));
  }
  data.imported = imported;
  // US-007 AC-12: Obsidian2Typst wrote its data.json only after a change, so
  // a vault can hold its preset notes without a saved folder. When that
  // folder exists and none was imported, Book keeps it.
  const book = old.book;
  const folderImported =
    book !== null &&
    imported.book !== 'none' &&
    !imported.book.startsWith('failed') &&
    hasKey(book.text, 'presetsFolder');
  let kept = '';
  if (legacyPresets && !folderImported) {
    (data.book as Group)['presetsFolder'] = LEGACY_PRESETS_FOLDER;
    kept = ` Book presets stay in ${LEGACY_PRESETS_FOLDER}.`;
  }
  const unknown =
    notImported.length === 0
      ? ''
      : ` Not imported (unknown): ${notImported.join(', ')}.`;
  return {
    data,
    notice: `RPG Publisher imported settings: ${said.join(', ')}.${unknown}${kept}`,
  };
}
