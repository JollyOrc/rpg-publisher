// US-006 AC-1, AC-4, AC-6, AC-7, AC-8 (#6): the publish core's `Disk` port —
// the one writer of a publish run (SCAR-033): the release folder and the zip
// on disk (Node's file system), the vault copies and the report note through
// the vault (`VaultWrites`, Obsidian's API in the plugin). It writes only the
// paths of the plan it was made for and refuses any other release folder or
// zip. No Obsidian import: the integration test runs it in Node.
import {copyFile, mkdir, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import type {Plan} from '../../core/publish/plan';
import type {Disk, Existing, Source} from '../../core/publish/run';
import {dateText} from '../../core/publish/wiring';
import {makeZip} from '../../core/publish/zip';

/** Writes into the vault (folders created as needed, a file replaced whole). */
export interface VaultWrites {
  readBinary(vaultPath: string): Promise<Uint8Array>;
  writeBinary(vaultPath: string, data: Uint8Array): Promise<void>;
  writeText(vaultPath: string, text: string): Promise<void>;
}

/** US-006: the `Disk` of one run of `plan`. */
export function publishDisk(plan: Plan, vault: VaultWrites): Disk {
  const release = plan.releaseFolder;
  const mine = (folder: string, zip: string): void => {
    if (folder !== release || zip !== plan.zipPath)
      throw new Error(`Refusing to reset ${folder}: not this run's release`);
  };
  const bytesOf = async (from: Source): Promise<Uint8Array> =>
    'build' in from
      ? new Uint8Array(await readFile(from.build))
      : vault.readBinary(from.vault);

  return {
    // AC-4: only this release folder's contents and this zip; other
    // versions in the publish folder stay.
    async resetRelease(folder, zip) {
      mine(folder, zip);
      await rm(folder, {recursive: true, force: true});
      await rm(zip, {force: true});
      await mkdir(join(folder, '_build'), {recursive: true});
    },
    async toRelease(from, name) {
      const target = join(release, name);
      if ('build' in from) await copyFile(from.build, target);
      else await writeFile(target, await vault.readBinary(from.vault));
    },
    async toVault(from, path) {
      await vault.writeBinary(path, await bytesOf(from));
    },
    // AC-6: the release files, read back from the release folder.
    async writeZip(zip, names) {
      const files = await Promise.all(
        names.map(async (name) => ({
          name,
          bytes: new Uint8Array(await readFile(join(release, name))),
        })),
      );
      await writeFile(zip, makeZip(files));
    },
    async writeReport(text, releasePath, vaultPath) {
      await mkdir(join(release, '_build'), {recursive: true});
      await writeFile(releasePath, text);
      await vault.writeText(vaultPath, text);
    },
  };
}

/**
 * US-006 AC-4 (SCAR-016): what the plan would replace, as it is now — the
 * release folder's date (local time) and the vault copies that exist
 * (`vaultHas`, the vault's answer).
 */
export async function existingOf(
  plan: Plan,
  vaultHas: (vaultPath: string) => boolean,
): Promise<Existing> {
  let releaseFolderDate: string | null = null;
  try {
    const d = new Date((await stat(plan.releaseFolder)).mtimeMs);
    releaseFolderDate = dateText({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      hour: d.getHours(),
      minute: d.getMinutes(),
    });
  } catch {
    // No release folder yet: nothing to replace.
  }
  const copies = plan.artefacts.flatMap((a) => [
    ...(a.vaultPath === null ? [] : [a.vaultPath]),
    ...(a.part === 'book' && a.sheetVaultPath !== null
      ? [a.sheetVaultPath]
      : []),
  ]);
  return {releaseFolderDate, vaultCopies: copies.filter(vaultHas)};
}
