// US-005 AC-5 and AC-10 (rule 2): text checks over the sources. Each check
// matches the whole statement it guards and asserts how many files it looked
// at (SCAR-023). Red until the code ticket.
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';

const root = join(process.cwd(), 'src');
const files: string[] = [];
const walk = (dir: string): void => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path);
    else if (path.endsWith('.ts')) files.push(path);
  }
};
walk(root);
const rel = (f: string) => f.slice(root.length + 1);
const text = (f: string) => readFileSync(f, 'utf8');
const code = (f: string) =>
  text(f)
    .split('\n')
    .filter(
      (l) =>
        !l.trim().startsWith('//') &&
        !l.trim().startsWith('*') &&
        !l.trim().startsWith('/*'),
    )
    .join('\n');

describe('US-005 AC-10: no change to the vault', () => {
  it('looks at every source file (at least 20; 22 with the run files) and the run files exist', () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
    for (const f of [
      'plugin/runner.ts',
      'plugin/commands.ts',
      'plugin/disk-writer.ts',
      'core/run/run.ts',
    ]) {
      expect(files.map(rel)).toContain(f);
    }
  });
  // Narrowed 2026-11-12 (US-007 G2, SCAR-023): the criterion is that a *run* changes
  // no file of the vault. The settings store (US-007 AC-10) is the one module that
  // may touch the vault's adapter, and only with `copy` (the one-time backup of the
  // plugin's own data.json into the plugin's own folder); a run never reaches it
  // (checked in us-007-wiring). Every other file still calls none of these.
  const WRITES =
    /\b(vault|adapter)\.(modify|create|createBinary|createFolder|delete|rename|trash|append|appendBinary|process|copy|write|writeBinary|remove|rmdir|mkdir)\s*\(/;
  // RPG Publisher US-007 AC-4 (2026-12-11): an output folder inside the vault is
  // written through the Vault API (plugin/in-vault.ts) instead of Node's file
  // system: the same card files, now seen by the vault's index. That file may
  // only create folders and create or replace binary files; it changes no note.
  it('no file but the settings store and the vault route calls a write, delete or rename on the vault or its adapter', () => {
    expect(
      files
        .filter((f) => rel(f) !== 'plugin/settings/store.ts')
        .filter((f) => rel(f) !== 'plugin/in-vault.ts')
        .filter((f) => WRITES.test(code(f)))
        .map(rel),
    ).toEqual([]);
  });
  it('RPG Publisher US-007 AC-4: the vault route only creates folders and creates or replaces binary files', () => {
    const route = files.find((f) => rel(f) === 'plugin/in-vault.ts');
    expect(route).toBeDefined();
    const text = code(route!).replace(
      /\bvault\.(createFolder|createBinary|modifyBinary)\s*\(/g,
      '',
    );
    expect(text).not.toMatch(WRITES);
    expect(text).not.toMatch(
      /\bvault\.\w*(delete|rename|trash|process|modify)\w*\s*\(/,
    );
  });
  it('the settings store calls only adapter.copy on the vault or its adapter, nothing else', () => {
    const store = files.find((f) => rel(f) === 'plugin/settings/store.ts');
    expect(store).toBeDefined();
    const text = code(store!);
    expect(text).toMatch(/\badapter\.copy\s*\(/);
    expect(text.replace(/\badapter\.copy\s*\(/g, '')).not.toMatch(WRITES);
  });
  it('the run dependencies offer reading and no vault writing', () => {
    const runner = code(join(root, 'plugin', 'runner.ts'));
    expect(runner).toMatch(/readNote\s*\(/);
    expect(runner).not.toMatch(
      /\b(writeNote|modifyNote|createNote|deleteNote)\b/,
    );
  });
});

describe('US-005 AC-5: one writer, no delete', () => {
  it('only plugin/disk-writer.ts calls a file write of Node', () => {
    const write =
      /\b(writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|copyFile|rename|mkdir|mkdirSync)\s*\(/;
    expect(files.filter((f) => write.test(code(f))).map(rel)).toEqual([
      'plugin/disk-writer.ts',
    ]);
  });
  it('no file deletes anything on disk', () => {
    const del = /\b(unlink|unlinkSync|rm|rmSync|rmdir|rmdirSync)\s*\(/;
    expect(files.filter((f) => del.test(code(f))).map(rel)).toEqual([]);
  });
  it('core imports no Obsidian, Node or I/O module', () => {
    const core = files.filter((f) => rel(f).startsWith('core/'));
    expect(core.length).toBeGreaterThanOrEqual(15);
    for (const f of core) {
      expect(text(f), rel(f)).not.toMatch(
        /from '(obsidian|electron|node:[a-z/]+|fs|path)'/,
      );
    }
  });
});
