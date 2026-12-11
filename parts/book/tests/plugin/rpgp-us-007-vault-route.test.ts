// RPG Publisher US-007 AC-4: Book's export writer sends a path inside the vault
// through the vault route (`InVault`); others stay on Node's file system.
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, sep} from 'node:path';
import {afterAll, describe, expect, it} from 'vitest';
import {createDiskWriter, type InVault} from '../../src/plugin/disk-writer';

const tmp = mkdtempSync(join(tmpdir(), 'rpgp-book-route-'));
afterAll(() => rmSync(tmp, {recursive: true, force: true}));
const vault = join(tmp, 'Vault');
const written: string[] = [];
const route: InVault = {
  vaultPathOf: (abs) =>
    abs.startsWith(vault + sep)
      ? abs.slice(vault.length + 1).split(sep).join('/')
      : null,
  write: (path, data) => {
    written.push(`${path} ${data.byteLength}`);
    return Promise.resolve();
  },
};

describe('RPG Publisher US-007 AC-4: the export writer and the vault', () => {
  it('a folder inside the vault: written through the route, not on disk', async () => {
    const root = join(vault, 'Export');
    await createDiskWriter(root, route).writeText(join(root, 'Book.typ'), 'ab');
    expect(written).toEqual(['Export/Book.typ 2']);
    expect(existsSync(join(root, 'Book.typ'))).toBe(false);
  });
  it('a folder outside the vault: on disk, the route not asked to write', async () => {
    written.length = 0;
    const root = join(tmp, 'Desktop');
    await createDiskWriter(root, route).writeText(join(root, 'Book.typ'), 'ab');
    expect(written).toEqual([]);
    expect(readFileSync(join(root, 'Book.typ'), 'utf8')).toBe('ab');
  });
  it('the refusal outside the export folder still comes first', async () => {
    await expect(
      createDiskWriter(join(vault, 'Export'), route).writeText(
        join(vault, 'Note.md'),
        'x',
      ),
    ).rejects.toThrow(/outside the export folder/);
  });
});
