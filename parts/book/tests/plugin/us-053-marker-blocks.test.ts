// US-053 AC-18 — the `o2t-keep` and `o2t-break` blocks in Obsidian's reading
// view: a small muted line instead of a raw code block. Planned API (Jeeves's
// default, open for the owner): `markerBlockLine(lang, source)` in
// `src/plugin/marker-blocks.ts` gives the line's text; main.ts registers one
// processor per language with the constants. Source of truth:
// docs/user-stories/US-053-keep-together-reliably.md.
// Red until US-053 is implemented (G2, 2026-12-08).
import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
// The planned module does not exist before US-053's code: loaded by a
// computed path so the typecheck stays clean at G2 (the test is red at run time).
const MODULE = '../../src/plugin/marker-blocks';
const load = async (): Promise<{
  markerBlockLine: (lang: string, source: string) => string;
}> => (await import(/* @vite-ignore */ MODULE)) as never;

describe('US-053 AC-18 the blocks in the reading view', () => {
  it('US-053 AC-18: o2t-keep → "keep together"; o2t-break → "break before: <rule>"', async () => {
    const {markerBlockLine} = await load();
    expect(markerBlockLine('o2t-keep', '')).toBe('keep together');
    expect(markerBlockLine('o2t-break', 'right\n')).toBe('break before: right');
    expect(markerBlockLine('o2t-break', '  Page ')).toBe('break before: page');
  });

  it('US-053 AC-18: main.ts registers a processor for each language by its constant', () => {
    const main = readFileSync('src/plugin/main.ts', 'utf8');
    expect(main).toMatch(
      /registerMarkdownCodeBlockProcessor\(\s*KEEP_BLOCK_LANG,/,
    );
    expect(main).toMatch(
      /registerMarkdownCodeBlockProcessor\(\s*BREAK_BLOCK_LANG,/,
    );
  });
});
