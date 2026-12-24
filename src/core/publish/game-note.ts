// US-005 (D6): the game note — a note whose frontmatter has
// `rpg-publisher: game` describes one release. Read from the file's text, not
// from Obsidian's metadata cache (AC-1, SCAR-022); every field is checked and
// all problems are reported at once, each naming its field (AC-2), before
// anything is asked or written (SCAR-033).
import {parse} from 'yaml';
import {
  checkPublishFolder,
  checkVaultFolder,
  type PathKind,
  type Platform,
} from './paths';

export interface BookEntry {
  preset: string;
  vault: boolean;
}

export type CardsEntry =
  | {deck: string; name: string; vault: boolean}
  | {folder: string; name: string; vault: boolean};

export interface ExtraEntry {
  file: string;
  vault: boolean;
}

/** One release, as the game note describes it, with every default filled. */
export interface Game {
  title: string;
  version: string;
  /** The compile's starting note (vault path). */
  compileStart: string;
  books: BookEntry[];
  cards: CardsEntry[];
  /** The book preset whose statblock look creature cards use (D9). */
  cardsPreset: string;
  extras: ExtraEntry[];
  /** Absolute, normalised, written with `/`. */
  publishFolder: string;
  /** Vault path. */
  vaultFolder: string;
}

export interface GameNoteEnv {
  /** The game note's vault path (its name is the default title). */
  notePath: string;
  presetExists(name: string): boolean;
  /** A link target or a path (no `[[ ]]`, alias or heading) to a vault path, or null. */
  resolveLink(link: string): string | null;
  vaultKindOf: (path: string) => PathKind;
  absKindOf: (path: string) => PathKind;
  vaultPath: string;
  platform: Platform;
  configDir: string;
  compileOutputFolder: string;
  settings: {
    /** Compile's `startingFile`. */
    startingFile: string;
    /** Book's active preset. */
    activePreset: string;
    publishFolder: string;
    vaultFolder: string;
  };
}

export type GameNoteResult =
  {ok: true; game: Game} | {ok: false; errors: string[]};

type Fields = Record<string, unknown>;

/** The frontmatter's text, or null when the note has none. BOM and CRLF are read as LF. */
function frontmatter(text: string): string | null {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
  if (lines[0] !== '---') return null;
  const end = lines.indexOf('---', 1);
  return end < 0 ? null : lines.slice(1, end).join('\n');
}

type Parsed = {ok: true; fields: Fields} | {ok: false; error: string} | null;

/** The frontmatter as fields; null without one; the parser's first line when it is broken. */
function fieldsOf(text: string): Parsed {
  const yaml = frontmatter(text);
  if (yaml === null) return null;
  try {
    const value: unknown = parse(yaml);
    const fields =
      typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Fields)
        : {};
    return {ok: true, fields};
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {ok: false, error: message.split('\n')[0] ?? message};
  }
}

/** US-005 D6: true when the note's frontmatter has `rpg-publisher: game`. */
export function isGameNote(text: string): boolean {
  const parsed = fieldsOf(text);
  return (
    parsed !== null && parsed.ok && parsed.fields['rpg-publisher'] === 'game'
  );
}

/** The target of `[[target|alias]]` or `[[target#heading]]`; a plain value as it is. */
function linkTarget(value: string): string {
  const m = /^!?\[\[([^\]]*)\]\]$/.exec(value.trim());
  if (m === null) return value.trim();
  return m[1]!.split('|')[0]!.split('#')[0]!.trim();
}

const baseName = (path: string): string => path.split('/').pop() ?? path;
const noteName = (path: string): string => baseName(path).replace(/\.md$/i, '');

const isObject = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Text, or undefined for a missing or empty (`~`) field. Other types are an error. */
function optionalText(
  fields: Fields,
  key: string,
  label: string,
  errors: string[],
): string | undefined {
  const value = fields[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') return value;
  errors.push(`${label}: must be text`);
  return undefined;
}

/** The entry's `vault` flag: false when missing. */
function vaultFlag(entry: Fields, label: string, errors: string[]): boolean {
  const value = entry['vault'];
  if (value === undefined || value === null) return false;
  if (typeof value === 'boolean') return value;
  errors.push(`${label}.vault: true or false`);
  return false;
}

/** A list field: [] when missing; null (after an error) when not a list. */
function list(fields: Fields, key: string, errors: string[]): unknown[] | null {
  const value = fields[key];
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value as unknown[];
  errors.push(`${key}: must be a list`);
  return null;
}

function readVersion(fields: Fields, errors: string[]): string {
  const value = fields['version'];
  if (typeof value === 'number') {
    // G1 2026-12-10: a YAML number turns 1.10 into 1.1 — never accepted.
    errors.push('version: write it in quotes ("1.10"), a number loses digits');
    return '';
  }
  if (typeof value === 'string' && value.trim() !== '') return value.trim();
  errors.push(
    value === undefined || value === null || value === ''
      ? 'version: required'
      : 'version: must be text',
  );
  return '';
}

function readBooks(
  fields: Fields,
  env: GameNoteEnv,
  errors: string[],
): BookEntry[] {
  const books: BookEntry[] = [];
  (list(fields, 'books', errors) ?? []).forEach((raw, i) => {
    const label = `books[${i + 1}]`;
    if (!isObject(raw)) {
      errors.push(`${label}: must have a preset`);
      return;
    }
    const preset = raw['preset'];
    const vault = vaultFlag(raw, label, errors);
    if (typeof preset !== 'string' || preset.trim() === '') {
      errors.push(`${label}.preset: required`);
      return;
    }
    if (!env.presetExists(preset.trim())) {
      errors.push(`${label}.preset: no preset "${preset.trim()}"`);
      return;
    }
    books.push({preset: preset.trim(), vault});
  });
  return books;
}

function readCards(
  fields: Fields,
  env: GameNoteEnv,
  errors: string[],
): CardsEntry[] {
  const cards: CardsEntry[] = [];
  (list(fields, 'cards', errors) ?? []).forEach((raw, i) => {
    const label = `cards[${i + 1}]`;
    if (!isObject(raw)) {
      errors.push(`${label}: deck or folder needed`);
      return;
    }
    const before = errors.length;
    const deck = optionalText(raw, 'deck', `${label}.deck`, errors);
    const folder = optionalText(raw, 'folder', `${label}.folder`, errors);
    const name = optionalText(raw, 'name', `${label}.name`, errors)?.trim();
    const vault = vaultFlag(raw, label, errors);
    if (deck !== undefined && folder !== undefined) {
      errors.push(`${label}: deck or folder, not both`);
      return;
    }
    if (deck === undefined && folder === undefined) {
      if (errors.length === before)
        errors.push(`${label}: deck or folder needed`);
      return;
    }
    if (deck !== undefined) {
      const target = linkTarget(deck);
      const path = env.resolveLink(target);
      if (path === null) errors.push(`${label}.deck: no note "${target}"`);
      else if (errors.length === before)
        cards.push({deck: path, name: name || noteName(path), vault});
      return;
    }
    const path = folder!.trim().replace(/\/+$/, '');
    if (env.vaultKindOf(path) !== 'dir')
      errors.push(`${label}.folder: no folder "${path}"`);
    else if (errors.length === before)
      cards.push({folder: path, name: name || baseName(path), vault});
  });
  return cards;
}

function readExtras(
  fields: Fields,
  env: GameNoteEnv,
  errors: string[],
): ExtraEntry[] {
  const extras: ExtraEntry[] = [];
  (list(fields, 'extras', errors) ?? []).forEach((raw, i) => {
    const label = `extras[${i + 1}]`;
    if (!isObject(raw)) {
      errors.push(`${label}.file: required`);
      return;
    }
    const vault = vaultFlag(raw, label, errors);
    const file = optionalText(raw, 'file', `${label}.file`, errors);
    if (file === undefined || file.trim() === '') {
      errors.push(`${label}.file: required`);
      return;
    }
    const target = linkTarget(file);
    const path = env.resolveLink(target);
    if (path === null) errors.push(`${label}.file: no file "${target}"`);
    else extras.push({file: path, vault});
  });
  return extras;
}

/**
 * US-005 | AC-1, AC-2: the release a game note's text describes, or every
 * problem with it, in the order of the fields (D6 table). Asks the
 * environment only about links, presets and folders.
 */
export function readGameNote(text: string, env: GameNoteEnv): GameNoteResult {
  const parsed = fieldsOf(text);
  if (parsed !== null && !parsed.ok)
    return {ok: false, errors: [`frontmatter: ${parsed.error}`]};
  if (parsed === null || parsed.fields['rpg-publisher'] !== 'game')
    return {ok: false, errors: ['rpg-publisher: must be game']};
  const fields = parsed.fields;
  const errors: string[] = [];

  const title =
    optionalText(fields, 'title', 'title', errors)?.trim() ||
    noteName(env.notePath);
  const version = readVersion(fields, errors);

  let compileStart = env.settings.startingFile;
  const compile = fields['compile'];
  if (compile !== undefined && compile !== null && !isObject(compile))
    errors.push('compile: must have start');
  else if (isObject(compile)) {
    const start = optionalText(compile, 'start', 'compile.start', errors);
    if (start !== undefined && start.trim() !== '') {
      const target = linkTarget(start);
      const path = env.resolveLink(target);
      if (path === null) errors.push(`compile.start: no note "${target}"`);
      else compileStart = path;
    }
  }

  const before = errors.length;
  const books = readBooks(fields, env, errors);
  const cards = readCards(fields, env, errors);

  let cardsPreset = env.settings.activePreset;
  const preset = optionalText(
    fields,
    'cards-preset',
    'cards-preset',
    errors,
  )?.trim();
  if (preset !== undefined && preset !== '') {
    if (env.presetExists(preset)) cardsPreset = preset;
    else errors.push(`cards-preset: no preset "${preset}"`);
  }

  const extras = readExtras(fields, env, errors);
  const none = ['books', 'cards', 'extras'].every((k) => {
    const v = fields[k];
    return (
      v === undefined || v === null || (Array.isArray(v) && v.length === 0)
    );
  });
  if (none && errors.length === before)
    errors.push('nothing to publish (no books, cards or extras)');

  const publish = checkPublishFolder(
    optionalText(fields, 'publish-folder', 'publish-folder', errors),
    env.settings.publishFolder,
    {vaultPath: env.vaultPath, platform: env.platform, kindOf: env.absKindOf},
  );
  if (!publish.ok) errors.push(publish.message);
  const vault = checkVaultFolder(
    optionalText(fields, 'vault-folder', 'vault-folder', errors),
    env.settings.vaultFolder,
    {
      compileOutputFolder: env.compileOutputFolder,
      vaultPath: env.vaultPath,
      configDir: env.configDir,
      platform: env.platform,
      kindOf: env.vaultKindOf,
    },
  );
  if (!vault.ok) errors.push(vault.message);

  if (errors.length > 0 || !publish.ok || !vault.ok) return {ok: false, errors};
  return {
    ok: true,
    game: {
      title,
      version,
      compileStart,
      books,
      cards,
      cardsPreset,
      extras,
      publishFolder: publish.path,
      vaultFolder: vault.path,
    },
  };
}
