// RPG Publisher US-007 AC-4: an output folder inside the vault is written
// through the vault route (the Vault API); a folder outside it stays on Node's
// file system. A fake vault on a temporary folder.
import {existsSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {vaultDisk, vaultModifiedAt, type VaultApp} from '../../src/plugin/in-vault';

let base = '';
let calls: string[] = [];
let files: Map<string, number> = new Map();
let folders: Set<string> = new Set();
const app = (): VaultApp => ({
  vault: {
    adapter: {getBasePath: () => join(base, 'Vault')},
    configDir: '.config-x',
    getFileByPath: (p) => (files.has(p) ? {stat: {mtime: files.get(p)!}} : null),
    getFolderByPath: (p) => (folders.has(p) ? {} : null),
    createFolder: (p) => {
      calls.push(`createFolder ${p}`);
      folders.add(p);
      return Promise.resolve();
    },
    createBinary: (p, d) => {
      calls.push(`createBinary ${p} ${d.byteLength}`);
      files.set(p, 1_700_000_000_000);
      return Promise.resolve();
    },
    modifyBinary: (_f, d) => {
      calls.push(`modifyBinary ${d.byteLength}`);
      return Promise.resolve();
    },
  },
});
beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), 'rpgp-route-'));
  calls = [];
  files = new Map();
  folders = new Set();
});
afterEach(() => rmSync(base, {recursive: true, force: true}));

describe('RPG Publisher US-007 AC-4: the vault route of the card writer', () => {
  it('inside the vault: folders and files through the vault, nothing on disk', async () => {
    const root = join(base, 'Vault', 'Export');
    const writer = vaultDisk(app())(root);
    await writer.ensureFolder();
    await writer.writeBytes(join(root, 'Spells cards.pdf'), new Uint8Array(3));
    await writer.writeBytes(join(root, 'Spells cards.pdf'), new Uint8Array(4));
    expect(calls).toEqual([
      'createFolder Export',
      'createBinary Export/Spells cards.pdf 3',
      'modifyBinary 4',
    ]);
    expect(existsSync(join(root, 'Spells cards.pdf'))).toBe(false);
    expect(await writer.isFile(join(root, 'Spells cards.pdf'))).toBe(true);
    expect(await writer.exists(root)).toBe(true);
    expect(
      await vaultModifiedAt(app())(join(root, 'Spells cards.pdf')),
    ).toEqual(new Date(1_700_000_000_000));
  });

  it('outside the vault: Node file system, the vault untouched', async () => {
    const root = join(base, 'Elsewhere');
    const writer = vaultDisk(app())(root);
    await writer.ensureFolder();
    await writer.writeText(join(root, 'a.md'), 'x');
    expect(calls).toEqual([]);
    expect(existsSync(join(root, 'a.md'))).toBe(true);
  });

  it('the config folder is not routed into the vault', async () => {
    const root = join(base, 'Vault', '.config-x', 'out');
    const writer = vaultDisk(app())(root);
    await writer.writeText(join(root, 'a.md'), 'x');
    expect(calls).toEqual([]);
  });

  it('still refuses a path outside the output folder', async () => {
    const writer = vaultDisk(app())(join(base, 'Vault', 'Export'));
    await expect(
      writer.writeText(join(base, 'Vault', 'Note.md'), 'x'),
    ).rejects.toThrow(/outside the output folder/);
    expect(calls).toEqual([]);
  });
});
