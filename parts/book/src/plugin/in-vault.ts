// RPG Publisher US-007 AC-4 (#12): files the export writes into a folder that
// lies inside the vault go through Obsidian's Vault API, so the vault's index
// and other plugins see them; folders outside the vault stay with Node's
// file system (disk-writer.ts). The config folder is never written here.
import {
  FileSystemAdapter,
  normalizePath,
  type App,
  type TFile,
} from 'obsidian';
import {isAbsolute, resolve, sep} from 'node:path';
import type {InVault} from './disk-writer';

/** The vault's folder on disk; null when the vault has none (mobile). */
export function vaultBase(app: App): string | null {
  const adapter = app.vault.adapter;
  return adapter instanceof FileSystemAdapter ? adapter.getBasePath() : null;
}

/**
 * The vault path of the absolute path `abs` when it lies inside the vault and
 * outside its config folder; null otherwise.
 */
export function vaultPathOf(app: App, abs: string): string | null {
  const base = vaultBase(app);
  if (base === null || !isAbsolute(abs)) return null;
  const root = resolve(base);
  const full = resolve(abs);
  if (!full.startsWith(root + sep)) return null;
  const path = normalizePath(full.slice(root.length + 1).split(sep).join('/'));
  const config = app.vault.configDir;
  if (path === config || path.startsWith(`${config}/`)) return null;
  return path;
}

/** Creates the folders of `path` one by one through the Vault API. */
async function ensureFolders(app: App, path: string): Promise<void> {
  const parts = path.split('/').slice(0, -1);
  let built = '';
  for (const part of parts) {
    built = built === '' ? part : `${built}/${part}`;
    if (app.vault.getFolderByPath(built) === null)
      await app.vault.createFolder(built);
  }
}

/** Writes `data` at the vault path `path`: a new file, or the old one replaced. */
export async function writeVaultBytes(
  app: App,
  path: string,
  data: Uint8Array,
): Promise<void> {
  await ensureFolders(app, path);
  const bytes = data.slice().buffer;
  const existing: TFile | null = app.vault.getFileByPath(path);
  if (existing === null) await app.vault.createBinary(path, bytes);
  else await app.vault.modifyBinary(existing, bytes);
}

/** US-007 AC-4: the disk writer's route into the vault. */
export function inVault(app: App): InVault {
  return {
    vaultPathOf: (abs) => vaultPathOf(app, abs),
    write: (path, data) => writeVaultBytes(app, path, data),
  };
}

/** The modification time of a file inside the vault, from the vault's index. */
export function vaultModifiedAt(app: App, path: string): Date | null {
  const mtime = app.vault.getFileByPath(path)?.stat.mtime;
  return mtime === undefined ? null : new Date(mtime);
}
