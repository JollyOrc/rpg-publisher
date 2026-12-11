// RPG Publisher US-007 AC-4 (#12): an output folder inside the vault is read
// and written through Obsidian's Vault API, so the vault's index and other
// plugins see the card sheets; folders outside the vault stay with Node's
// file system (disk-writer.ts). The config folder is never written here.
import {isAbsolute, resolve, sep} from 'node:path';
import {
  createDiskWriter,
  modifiedAt,
  type DiskWriter,
  type InVault,
} from './disk-writer';

/**
 * The part of Obsidian's `App` this file uses (Cards keeps Obsidian imports to
 * main.ts and the settings tab, US-007 SCAR-031 of Game Card Creator).
 */
export interface VaultApp {
  vault: {
    adapter: object;
    configDir: string;
    getFileByPath(path: string): {stat: {mtime: number}} | null;
    getFolderByPath(path: string): object | null;
    createFolder(path: string): Promise<unknown>;
    createBinary(path: string, data: ArrayBuffer): Promise<unknown>;
    modifyBinary(file: never, data: ArrayBuffer): Promise<void>;
  };
}

/** The vault's folder on disk (desktop); null without one. */
function basePath(app: VaultApp): string | null {
  const adapter = app.vault.adapter as {getBasePath?: unknown};
  return typeof adapter.getBasePath === 'function'
    ? String((adapter.getBasePath as () => string).call(app.vault.adapter))
    : null;
}

/** The vault path of `abs` when it lies inside the vault, outside its config folder. */
function vaultPathOf(app: VaultApp, abs: string): string | null {
  const base = basePath(app);
  if (base === null || !isAbsolute(abs)) return null;
  const root = resolve(base);
  const full = resolve(abs);
  if (!full.startsWith(root + sep)) return null;
  const path = full
    .slice(root.length + 1)
    .split(sep)
    .join('/');
  const config = app.vault.configDir;
  if (path === config || path.startsWith(`${config}/`)) return null;
  return path;
}

async function makeFolder(app: VaultApp, path: string): Promise<void> {
  let built = '';
  for (const part of path.split('/')) {
    built = built === '' ? part : `${built}/${part}`;
    if (app.vault.getFolderByPath(built) === null)
      await app.vault.createFolder(built);
  }
}

function inVault(app: VaultApp): InVault {
  return {
    vaultPathOf: (abs) => vaultPathOf(app, abs),
    async write(path, data) {
      const slash = path.lastIndexOf('/');
      if (slash > 0) await makeFolder(app, path.slice(0, slash));
      const bytes = data.slice().buffer;
      const existing = app.vault.getFileByPath(path);
      if (existing === null) await app.vault.createBinary(path, bytes);
      else await app.vault.modifyBinary(existing as never, bytes);
    },
    kind: (path) =>
      app.vault.getFileByPath(path) !== null
        ? 'file'
        : app.vault.getFolderByPath(path) !== null
          ? 'folder'
          : null,
    makeFolder: (path) => makeFolder(app, path),
  };
}

/** US-007 AC-4: `createDiskWriter` with the route into the vault. */
export const vaultDisk =
  (app: VaultApp) =>
  (root: string): DiskWriter =>
    createDiskWriter(root, inVault(app));

/** US-013 AC-3 with US-007 AC-4: the modification time, from the vault inside it. */
export const vaultModifiedAt =
  (app: VaultApp) =>
  async (path: string): Promise<Date | null> => {
    const inside = vaultPathOf(app, path);
    if (inside === null) return modifiedAt(path);
    const mtime = app.vault.getFileByPath(inside)?.stat.mtime;
    return mtime === undefined ? null : new Date(mtime);
  };
