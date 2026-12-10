// #61 (code review WP-6): one definition of what was written twice. The
// message of a caught error comes from `errorMessage`; `CompileExtra` is
// defined once, in core; the skill sheet entry that only tests used lives with
// the tests. `worker-core.ts` keeps its own copy: it is adapted from
// Obsidian2Typst and stays close to it (owner's decision D2, 2026-12-03).
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {errorMessage} from '../../src/core/error';

/** Every `.ts` file below `dir`, as a path from the repository root. */
function sources(dir: string): string[] {
  return readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

const SRC = sources('src');

describe('#61 errorMessage', () => {
  it('gives the message of an Error', () => {
    expect(errorMessage(new TypeError('no such file'))).toBe('no such file');
  });

  it('gives anything else as text', () => {
    expect(errorMessage('plain text')).toBe('plain text');
    expect(errorMessage(42)).toBe('42');
    expect(errorMessage(undefined)).toBe('undefined');
  });

  it('is the only place that turns a caught error into its message', () => {
    const others = SRC.filter(
      (path) =>
        path !== join('src', 'core', 'error.ts') &&
        path !== join('src', 'plugin', 'compiler', 'worker-core.ts') &&
        readFileSync(path, 'utf8').includes('instanceof Error ?'),
    );
    expect(others).toEqual([]);
  });
});

describe('#61 CompileExtra', () => {
  it('is defined once, in core', () => {
    const defining = SRC.filter((path) =>
      /interface CompileExtra\b/.test(readFileSync(path, 'utf8')),
    );
    expect(defining).toEqual([join('src', 'core', 'run', 'run.ts')]);
  });
});

describe('#61 the skill sheet entry of the tests', () => {
  it('is not in src: the plugin makes sheets through the run', () => {
    expect(existsSync(join('src', 'core', 'skill', 'sheet.ts'))).toBe(false);
    expect(existsSync(join('tests', 'support', 'skill-sheet.ts'))).toBe(true);
  });
});
