// US-010 AC-5: Obsidian's guideline rules (`npm run lint:obsidian`, the rules
// the community directory's review runs) report no `prefer-create-el` and no
// `prefer-window-timers` over the plugin's sources (40 on 9337a97), and every
// other rule must now be clean too (US-012 AC-1).
// SCAR-043: counted over the four
// source folders and the three root files the script names, nothing
// generated. Book's plugin code, where the 40 were, carries no
// `eslint-disable` comment (SCAR-023: a passed rule is not its criterion met;
// the diff is also read for disguised forms at G4).
// Measured 2026-12-12: the full run takes 11.5 s alone (macOS arm64); the
// limit is set with margin for a parallel gate (SCAR-030).
// Source of truth: docs/user-stories/US-010-popout-ready-views.md.
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {ESLint} from 'eslint';
import {beforeAll, describe, expect, it} from 'vitest';

const ROOT = join(__dirname, '..', '..');
const FILES = [
  'src',
  'parts/compile/plugin/src',
  'parts/book/src',
  'parts/cards/src',
  'manifest.json',
  'package.json',
  'LICENSE',
];

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

describe('US-010 AC-5: the guideline lint over the plugin', () => {
  const counts = new Map<string, number>();
  beforeAll(async () => {
    const eslint = new ESLint({
      cwd: ROOT,
      overrideConfigFile: join(ROOT, 'eslint.obsidian.config.mjs'),
    });
    for (const result of await eslint.lintFiles(FILES)) {
      // US-012 AC-1: an inline suppression must not make the migration pass.
      const hidden = result.suppressedMessages.filter(
        (m) =>
          m.ruleId?.startsWith('obsidianmd/settings-tab/') ||
          m.ruleId === '@typescript-eslint/no-deprecated',
      );
      for (const m of [...result.messages, ...hidden]) {
        const rule = m.ruleId ?? '(parse error)';
        counts.set(rule, (counts.get(rule) ?? 0) + 1);
      }
    }
  }, 120_000);

  it('US-010 AC-5: no prefer-create-el and no prefer-window-timers', () => {
    expect(counts.get('obsidianmd/prefer-create-el') ?? 0).toBe(0);
    expect(counts.get('obsidianmd/prefer-window-timers') ?? 0).toBe(0);
  });

  it('US-012 AC-1: no remaining guideline warnings or errors', () => {
    const others = Object.fromEntries(
      [...counts].filter(
        ([rule]) =>
          rule !== 'obsidianmd/prefer-create-el' &&
          rule !== 'obsidianmd/prefer-window-timers',
      ),
    );
    expect(others).toEqual({});
  });

  it("US-010 AC-5: Book's plugin code has no eslint-disable comment", () => {
    const dir = join(ROOT, 'parts', 'book', 'src', 'plugin');
    const files = filesUnder(dir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(30);
    const found = files.filter((f) =>
      readFileSync(f, 'utf8').includes('eslint-disable'),
    );
    expect(found).toEqual([]);
  });
});
