// US-005 AC-2 (SCAR-033): the two folders of a release, checked before
// anything is written. publish-folder is an absolute folder outside the vault;
// vault-folder a folder inside it. Paths are handled as segments, never joined
// as text; normalised first, then "inside" is decided by whole segments.

import {nameFold} from '../merge/name-key';

export type PathKind = 'dir' | 'file' | 'none';
export type Platform = 'darwin' | 'win32' | 'linux';

export type PathResult =
  {ok: true; path: string} | {ok: false; message: string};

export interface PublishFolderEnv {
  /** The vault's absolute path, as the platform writes it. */
  vaultPath: string;
  platform: Platform;
  /** What is at an absolute path (written with `/`). */
  kindOf(path: string): PathKind;
}

export interface VaultFolderEnv {
  /** VC's output folder, the last default of vault-folder. */
  compileOutputFolder: string;
  /** The vault's absolute path, as the platform writes it. */
  vaultPath: string;
  /** Obsidian's config folder (`app.vault.configDir`). */
  configDir: string;
  platform: Platform;
  /** What is at a vault path. */
  kindOf(path: string): PathKind;
}

const PUBLISH_OUTSIDE =
  'publish-folder: must be an absolute folder outside the vault';
const VAULT_INSIDE = 'vault-folder: must be a folder inside the vault';
const VAULT_NOT_SET =
  'vault-folder: not set (game note or Settings → Publish → Vault copy folder); the publish report is saved there';

/** The value of the game note, else the setting's; '' when neither is set. */
const chosen = (note: string | undefined, setting: string): string =>
  note !== undefined && note.trim() !== '' ? note.trim() : setting.trim();

/**
 * `\` is a separator on Windows only; elsewhere it is refused, as a name
 * with `\` is almost always a path written for another system.
 */
function slashes(value: string, platform: Platform): string | null {
  if (!value.includes('\\')) return value;
  return platform === 'win32' ? value.replace(/\\/g, '/') : null;
}

interface AbsPath {
  /** '' for `/…`, `C:` for `C:/…`. */
  root: string;
  segments: string[];
}

/** An absolute path split and normalised (`.` and `..` resolved), or null. */
function absolute(value: string, platform: Platform): AbsPath | null {
  const drive = platform === 'win32' ? /^([A-Za-z]:)\//.exec(value) : null;
  if (drive === null && !value.startsWith('/')) return null;
  const root = drive === null ? '' : drive[1]!.toUpperCase();
  const rest = value.slice(drive === null ? 1 : 3);
  const segments: string[] = [];
  for (const part of rest.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') segments.pop();
    else segments.push(part);
  }
  return {root, segments};
}

const text = (p: AbsPath): string => `${p.root}/${p.segments.join('/')}`;

/**
 * macOS and Windows disks ignore case, so "inside" does too (refuse more,
 * never less); a Mac disk also ignores the Unicode form (NFC/NFD, measured on
 * APFS, #98), which is folded away on both (Windows keeps the two apart, but
 * refusing more is safe).
 */
const same = (a: string, b: string, platform: Platform): boolean =>
  platform === 'linux' ? a === b : nameFold(a) === nameFold(b);

/** `path` is `folder` or below it, by whole segments. */
function within(path: AbsPath, folder: AbsPath, platform: Platform): boolean {
  if (!same(path.root, folder.root, platform)) return false;
  if (path.segments.length < folder.segments.length) return false;
  return folder.segments.every((s, i) => same(s, path.segments[i]!, platform));
}

/**
 * US-005 | AC-2: the publish folder — the game note's value, else the
 * setting. Inside the vault is refused before existence is asked, so a
 * missing folder in the vault reads "outside", not "does not exist".
 */
export function checkPublishFolder(
  noteValue: string | undefined,
  setting: string,
  env: PublishFolderEnv,
): PathResult {
  const raw = chosen(noteValue, setting);
  if (raw === '')
    return {
      ok: false,
      message: 'publish-folder: not set (game note or Settings → Publish)',
    };
  const value = slashes(raw, env.platform);
  if (value === null)
    return {ok: false, message: 'publish-folder: use / between folders'};
  const path = absolute(value, env.platform);
  const vaultText = slashes(env.vaultPath, env.platform) ?? env.vaultPath;
  const vault = absolute(vaultText, env.platform);
  if (path === null || vault === null || within(path, vault, env.platform))
    return {ok: false, message: PUBLISH_OUTSIDE};
  const result = text(path);
  const kind = env.kindOf(result);
  if (kind === 'none')
    return {ok: false, message: 'publish-folder: folder does not exist'};
  if (kind === 'file') return {ok: false, message: 'publish-folder: is a file'};
  return {ok: true, path: result};
}

/** Why a vault folder is refused. */
type VaultRefusal =
  | 'backslash'
  | 'home'
  | 'root'
  | 'absoluteInVault'
  | 'outside'
  | 'dotDot'
  | 'config'
  | 'file';

/** US-005 | AC-5: the reason, written after the setting and its value. */
const INHERITED_REASON: Record<VaultRefusal, string> = {
  backslash: 'uses \\, not / between folders',
  home: 'starts with ~',
  root: 'is the vault root',
  absoluteInVault: 'is an absolute path; it must start from the vault root',
  outside: 'is outside the vault',
  dotDot: 'has ".." in it',
  config: "is in Obsidian's config folder",
  file: 'is a file',
};

/**
 * US-005 | AC-2, AC-5: the vault path a non-empty value names, or the first
 * reason (in the order of the AC-5 table) why it names none. Any `..`, an
 * absolute path, `~` and the config folder are refused, never resolved; a
 * drive letter counts as absolute on every platform.
 */
function readVaultFolder(
  raw: string,
  env: VaultFolderEnv,
): {path: string} | {refusal: VaultRefusal} {
  const value = slashes(raw, env.platform);
  if (value === null) return {refusal: 'backslash'};
  if (value.startsWith('~')) return {refusal: 'home'};
  const parts = value.split('/');
  const segments = parts.filter((p) => p !== '' && p !== '.');
  if (segments.length === 0) return {refusal: 'root'};
  if (value.startsWith('/') || /^[A-Za-z]:/.test(value)) {
    const path = absolute(value, env.platform);
    const vaultText = slashes(env.vaultPath, env.platform) ?? env.vaultPath;
    const vault = absolute(vaultText, env.platform);
    return path !== null && vault !== null && within(path, vault, env.platform)
      ? {refusal: 'absoluteInVault'}
      : {refusal: 'outside'};
  }
  if (parts.includes('..')) return {refusal: 'dotDot'};
  const config = env.configDir.split('/').filter((p) => p !== '');
  if (
    config.length > 0 &&
    config.every((s, i) => same(s, segments[i] ?? '', env.platform))
  )
    return {refusal: 'config'};
  const path = segments.join('/');
  return env.kindOf(path) === 'file' ? {refusal: 'file'} : {path};
}

/** US-005 | AC-2: the refusal of a value that stands in the game note. */
function ownRefusal(value: string, refusal: VaultRefusal): string {
  if (refusal === 'backslash') return 'vault-folder: use / between folders';
  if (refusal === 'file') return 'vault-folder: is a file';
  // `/` alone is an absolute path to the author, not the vault root (AC-2).
  if (refusal === 'root' && value.startsWith('.'))
    return 'vault-folder: name a folder, not the vault root';
  return VAULT_INSIDE;
}

/**
 * US-005 | AC-2, AC-5: the vault folder for vault copies and the publish
 * report — the game note's value, else the setting, else Compile's output
 * folder. A refused value from a setting is named with its setting, so the
 * author is not blamed for a field they never wrote (#113). A missing folder
 * is fine: the run creates it.
 */
export function checkVaultFolder(
  noteValue: string | undefined,
  setting: string,
  env: VaultFolderEnv,
): PathResult {
  const sources: [name: string | null, value: string][] = [
    [null, (noteValue ?? '').trim()],
    ['the setting Vault copy folder', setting.trim()],
    ['the Compile output folder', env.compileOutputFolder.trim()],
  ];
  const source = sources.find(([, value]) => value !== '');
  if (source === undefined) return {ok: false, message: VAULT_NOT_SET};
  const [name, value] = source;
  const read = readVaultFolder(value, env);
  if ('path' in read) return {ok: true, path: read.path};
  return {
    ok: false,
    message:
      name === null
        ? ownRefusal(value, read.refusal)
        : `vault-folder: ${name} "${value}" ${INHERITED_REASON[read.refusal]}; set a folder in the game note or Settings → Publish → Vault copy folder`,
  };
}
