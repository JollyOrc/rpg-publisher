// US-011 (#18): the README explains what the Scorecard flags, and the claims
// stay true. AC-8 guards the claims against RPG Publisher's own sources (the
// bundled typst.ts glue is not ours and is described, not counted), and the
// contributing guide's commands against package.json (SCAR-023).
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join, relative} from 'node:path';
import {describe, expect, it} from 'vitest';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const SOURCES = [
  'src',
  'parts/compile/plugin/src',
  'parts/book/src',
  'parts/cards/src',
];

/** Every `.ts` file under the four source trees, tests left out. */
function sourceFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (name === 'node_modules' || name === 'tests') continue;
        walk(path);
      } else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) {
        out.push(relative(root, path));
      }
    }
  };
  for (const dir of SOURCES) walk(join(root, dir));
  return out.sort();
}

/** `file: count` of every source file where `pattern` occurs. */
function sites(pattern: RegExp): Record<string, number> {
  const found: Record<string, number> = {};
  for (const file of sourceFiles()) {
    const n = (read(file).match(new RegExp(pattern, 'g')) ?? []).length;
    if (n > 0) found[file] = n;
  }
  return found;
}

describe('US-011 AC-8: the README claims hold for our own code', () => {
  it('reads a plausible number of source files', () => {
    // A reader that finds nothing would pass every check below (SCAR-028).
    expect(sourceFiles().length).toBeGreaterThan(200);
    expect(sourceFiles()).toContain('parts/compile/plugin/src/textmapper.ts');
  });

  it('has no new Function and no eval', () => {
    expect(sites(/new Function\b|\beval\(/)).toEqual({});
  });

  it('makes exactly one network call: the font download of Compile', () => {
    expect(
      sites(
        /\brequestUrl\(|\brequest\(\{|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/,
      ),
    ).toEqual({'parts/compile/plugin/src/textmapper.ts': 1});
  });

  it('writes the clipboard and never reads it', () => {
    expect(sites(/clipboard\.read/)).toEqual({});
    const writes = Object.keys(sites(/clipboard\.writeText\(/));
    expect(writes.length).toBeGreaterThan(0);
  });
});

describe('US-011 AC-1 to AC-6: the README says it', () => {
  const readme = () => read('README.md');
  const pkg = () =>
    JSON.parse(read('package.json')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      scripts: Record<string, string>;
    };
  const typstVersion = (name: string) => {
    const p = pkg();
    return (p.dependencies ?? {})[name] ?? (p.devDependencies ?? {})[name];
  };

  it('AC-1 names both WASM modules with the version in package.json', () => {
    const text = readme();
    for (const name of [
      '@myriaddreamin/typst-ts-web-compiler',
      '@myriaddreamin/typst-ts-renderer',
    ]) {
      expect(text).toContain(name);
      const version = typstVersion(name);
      expect(version).toBeDefined();
      expect(text).toContain(version!);
    }
    expect(text).toContain('Apache-2.0');
    expect(text).toContain('github.com/Myriad-Dreamin/typst.ts');
  });

  it('AC-2 to AC-6 explain each flagged behaviour', () => {
    const text = readme();
    expect(text).toMatch(/\*\*Code generated at run time\.\*\*.*new Function/s);
    expect(text).toMatch(/\*\*Base64\.\*\*/);
    expect(text).toMatch(/only network call/);
    expect(text).toMatch(/\*\*List of vault files\.\*\*/);
    expect(text).toMatch(/never reads? (it|the clipboard)/);
    expect(text).toMatch(/desktop only/);
  });
});

describe('US-011 AC-7: the contributing guide', () => {
  it('exists and is linked from the README', () => {
    expect(existsSync(join(root, 'CONTRIBUTING.md'))).toBe(true);
    expect(read('README.md')).toContain('(CONTRIBUTING.md)');
  });

  it('names only commands that exist', () => {
    const text = read('CONTRIBUTING.md');
    const scripts = (
      JSON.parse(read('package.json')) as {scripts: Record<string, string>}
    ).scripts;
    const named = [...text.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]);
    expect(named.length).toBeGreaterThan(5);
    for (const name of named) expect(Object.keys(scripts)).toContain(name);
    expect(text).toContain('npm ci');
  });

  it('covers issues, the way work is done and invented data', () => {
    const text = read('CONTRIBUTING.md');
    expect(text).toContain('Copy debug info');
    expect(text).toContain('docs/user-stories/');
    expect(text).toMatch(/invented/i);
  });
});
