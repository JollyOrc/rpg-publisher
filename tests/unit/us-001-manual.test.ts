// US-001 AC-11 (#7): one manual — a front page, the command table of AC-2,
// the Publish Game page, and each old manual moved as its own part (SCAR-029:
// one file per page). The parts' pages are moved, not rewritten.
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {dirname, join, normalize} from 'node:path';
import {describe, expect, it} from 'vitest';
import {COMMANDS} from '../../src/core/merge/commands';

const ROOT = 'manual';
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8');
const pages = (dir: string): string[] =>
  readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md'));

describe('US-001 AC-11: one manual with a part per old manual', () => {
  // RPG Publisher US-008 AC-11 (#24): Book gains `example-osr-preset.md`.
  // US-024 (#123) adds `native-typst.md`.
  it('each part holds the pages of its old manual (VC 12, O2T 15 + US-008 and US-024, GCC 8)', () => {
    expect(pages('compile')).toHaveLength(12);
    expect(pages('book')).toHaveLength(17);
    expect(pages('book')).toContain('example-osr-preset.md');
    expect(pages('book')).toContain('native-typst.md');
    expect(pages('cards')).toHaveLength(8);
    for (const part of ['compile', 'book', 'cards'])
      expect(existsSync(join('parts', part, 'manual'))).toBe(false);
  });

  it('the front page links the three parts, the commands and Publish Game', () => {
    const front = read('manual.md');
    for (const link of [
      'compile/manual.md',
      'book/manual.md',
      'cards/manual.md',
      'commands.md',
      'publish-game.md',
    ])
      expect(front).toContain(`](${link})`);
  });

  it('the command table lists every command of AC-2 with its old id', () => {
    const table = read('commands.md');
    for (const c of COMMANDS) {
      const row = table
        .split('\n')
        .find((line) => line.startsWith(`| ${c.name} | \`${c.id}\` |`));
      expect(row, c.id).toBeDefined();
      expect(row).toContain(c.was === null ? '| new |' : `\`${c.was}\``);
    }
  });

  it("the API's new address is the one the shell offers (owner 2026-12-11)", () => {
    for (const page of ['manual.md', 'book/entries.md', 'book/details.md'])
      expect(read(page)).toContain('app.plugins.plugins["rpg-publisher"].api');
    for (const page of ['book/entries.md', 'book/details.md'])
      expect(read(page)).not.toContain('app.plugins.plugins["obsidian2typst"]');
  });

  it('the dropped warning is gone from the Cards pages (AC-8)', () => {
    for (const page of pages('cards'))
      expect(read(`cards/${page}`), page).not.toContain(
        'CREATURE_API_UNAVAILABLE',
      );
  });

  it('every relative link of the new pages and the moved pages leads to a file', () => {
    const all = [
      ...pages('.'),
      ...['compile', 'book', 'cards'].flatMap((d) =>
        pages(d).map((p) => `${d}/${p}`),
      ),
    ];
    const broken: string[] = [];
    for (const page of all) {
      // Links in code (blocks and spans) are examples of vault notes, not
      // manual links.
      const text = read(page)
        .replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1/gm, '')
        .replace(/`[^`\n]*`/g, '');
      for (const m of text.matchAll(/\]\(([^)\s#]+\.md)(#[^)]*)?\)/g)) {
        const target = m[1] as string;
        if (/^[a-z]+:/i.test(target)) continue;
        const at = normalize(join(ROOT, dirname(page), decodeURI(target)));
        if (!existsSync(at)) broken.push(`${page} → ${target}`);
      }
    }
    expect(broken).toEqual([]);
  });
});
