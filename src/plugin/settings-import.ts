// US-003 AC-1, AC-2: on the first start (no data.json of RPG Publisher's
// own), the old plugins' data.json files are read — never changed — and the
// result of `importSettings` is written once. Only the reads and the write
// live here, through the I/O handed in (so the integration test runs it on
// real files); every decision is in `src/core/merge/import-settings.ts`
// (SCAR-031).
import {DEFAULT_SETTINGS as COMPILE_DEFAULTS} from '../../parts/compile/plugin/src/settings-layout';
import {DEFAULT_PLUGIN_DATA as BOOK_DEFAULTS} from '../../parts/book/src/plugin/settings/data';
import {readSettingsFile} from '../../parts/cards/src/plugin/settings-file';
import {
  IMPORTED_PARTS,
  LEGACY_PRESETS_FOLDER,
  importSettings,
  type OldFile,
  type OldFiles,
} from '../core/merge/import-settings';
import {DEFAULT_PUBLISH} from '../core/publish/settings';

/** Each part's defaults, as its own reader gives them for no file. */
export function partDefaults() {
  return {
    compile: {...COMPILE_DEFAULTS},
    book: {...BOOK_DEFAULTS},
    cards: readSettingsFile(null).settings,
    publish: {...DEFAULT_PUBLISH},
  };
}

/** Keys a part knows that have no default: Cards' saved selection (its US-013). */
const EXTRA_KEYS = {cards: ['selection']} as const;

/** What the import needs: vault-relative paths, as Obsidian's adapter takes them. */
export interface ImportIo {
  /** The vault's config folder (`app.vault.configDir`). */
  configDir: string;
  /** RPG Publisher's own folder (`manifest.dir`). */
  ownDir: string;
  exists(path: string): Promise<boolean>;
  read(path: string): Promise<string>;
  /** Writes RPG Publisher's data.json (`saveData`). */
  save(data: unknown): Promise<void>;
  notice(text: string): void;
  /** Today as YYYY-MM-DD. */
  today(): string;
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** One old plugin's data.json and manifest version; null when it has no data.json. */
async function readOld(io: ImportIo, id: string): Promise<OldFile | null> {
  // SCAR-033: fixed ids only, under the vault's config folder.
  const dir = `${io.configDir}/plugins/${id}`;
  const dataPath = `${dir}/data.json`;
  if (!(await io.exists(dataPath))) return null;
  let version: string | null = null;
  try {
    const manifest: unknown = JSON.parse(await io.read(`${dir}/manifest.json`));
    const v = (manifest as {version?: unknown} | null)?.version;
    if (typeof v === 'string') version = v;
  } catch {
    version = null;
  }
  try {
    return {version, text: await io.read(dataPath)};
  } catch (error) {
    return {version, text: '', error: errorText(error)};
  }
}

/**
 * US-003 | AC-1: imports once; true when it did. Reads nothing old when
 * RPG Publisher's own data.json exists, so a later change in an old file is
 * never imported. Runs before any part reads its settings (SCAR-022).
 */
export async function importOnce(io: ImportIo): Promise<boolean> {
  if (await io.exists(`${io.ownDir}/data.json`)) return false;
  const old = {} as OldFiles;
  for (const {part, id} of IMPORTED_PARTS) old[part] = await readOld(io, id);
  const {data, notice} = importSettings(
    old,
    partDefaults(),
    io.today(),
    EXTRA_KEYS,
    await io.exists(LEGACY_PRESETS_FOLDER),
  );
  await io.save(data);
  io.notice(notice);
  return true;
}

/** Today as YYYY-MM-DD, local time. */
export function localToday(): string {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
