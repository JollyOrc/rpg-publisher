// #200, #201 (code review WP-6): what was written twice is written once, and
// code only the tests used is gone. `src/core/values.ts` holds the length
// check, the colour pattern and the millimetres per inch; `worker-core.ts`
// reads every list the document records through one query helper.
import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {HEX_COLOUR, MM_PER_INCH, isLength} from '../../src/core/values';

/** Every `.ts` file below `dir`, as a path from the repository root. */
function sources(dir: string): string[] {
  return readdirSync(dir, {withFileTypes: true}).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

const SRC = sources('src');
const VALUES = join('src', 'core', 'values.ts');
const read = (path: string): string => readFileSync(path, 'utf8');
/** The files of `src` other than `values.ts` whose text matches `pattern`. */
const elsewhere = (pattern: RegExp): string[] =>
  SRC.filter((path) => path !== VALUES && pattern.test(read(path)));

describe('#200 isLength', () => {
  it('accepts a finite number of zero or more', () => {
    expect(isLength(0)).toBe(true);
    expect(isLength(18.5)).toBe(true);
  });

  it('refuses a negative number, NaN, Infinity and a number as text', () => {
    expect(isLength(-0.1)).toBe(false);
    expect(isLength(Number.NaN)).toBe(false);
    expect(isLength(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isLength('18')).toBe(false);
  });

  it('is defined in values.ts only', () => {
    expect(elsewhere(/function isLength\b/)).toEqual([]);
  });
});

describe('#200 HEX_COLOUR', () => {
  it('matches #rrggbb in either case, nothing shorter or without #', () => {
    expect(HEX_COLOUR.test('#a0B1c2')).toBe(true);
    expect(HEX_COLOUR.test('#abc')).toBe(false);
    expect(HEX_COLOUR.test('a0b1c2')).toBe(false);
    expect(HEX_COLOUR.test('#a0b1c2 ')).toBe(false);
  });

  it('is written in values.ts only', () => {
    expect(elsewhere(/#\[0-9a-fA-F\]\{6\}/)).toEqual([]);
  });
});

describe('#200 MM_PER_INCH', () => {
  it('is 25.4 and written in values.ts only', () => {
    expect(MM_PER_INCH).toBe(25.4);
    expect(elsewhere(/\b25\.4\b/)).toEqual([]);
  });
});

describe('#200 and #121 share layout fact normalisation', () => {
  it('normalises labelled values in one place for the worker and native adapters', () => {
    const compiler = join('src', 'plugin', 'compiler');
    const facts = read(join(compiler, 'layout-facts.ts'));
    expect(facts.match(/JSON\.parse\(/g)).toHaveLength(1);
    for (const adapter of ['worker-core.ts', 'native-book.ts']) {
      const source = read(join(compiler, adapter));
      expect(source).toContain(
        "import {readLayoutFacts} from './layout-facts'",
      );
      expect(source).toMatch(/(?:await|return) readLayoutFacts\(/);
    }
  });
});

describe('#201 code only the tests used', () => {
  it('exportCurrentNote is gone: the command calls exportNoteAt', () => {
    expect(elsewhere(/\bexportCurrentNote\b/)).toEqual([]);
  });

  it('SHEET_BOX_COUNTS is gone: the preset parser holds the rule', () => {
    expect(elsewhere(/\bSHEET_BOX_COUNTS\b/)).toEqual([]);
  });
});
