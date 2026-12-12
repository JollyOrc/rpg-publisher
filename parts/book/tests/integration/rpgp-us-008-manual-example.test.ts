// RPG Publisher US-008 AC-11 (test plan item 32) — the manual's OSR example
// cannot rot: `manual/book/example-osr-preset.md` is read, its preset note is
// parsed, its creature note is converted and compiled with that preset's
// effective settings (the path of ~/Documents/Scratch/rpg-publisher/osr-preset/
// render.ts: parsePreset -> effectiveSettings -> convert -> Typst) with 0
// problems, 0 notices, 0 warnings and 0 compiler diagnostics; and
// `manual/book/entries.md` names every new key and both forms of a missing
// value.
//
// FILE FORMAT pinned for the docs ticket: the example file holds exactly two
// fenced blocks whose info string is `markdown`, fenced with four backticks
// (so the notes' own ``` fences nest). The first is the whole preset note
// (frontmatter with `schemaVersion: 1` and the `entries` group); the second is
// the creature note (a heading and an ```o2t-entry block). Any text outside
// the two blocks is free. The preset uses `skillsLabel`, a row (a saves row),
// `order` and one block (AC-11).
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
// Red until the US-008 code tickets (G2, 2026-12-11).
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterAll, describe, expect, it} from 'vitest';
import {
  entryLayoutWarnings,
  sectionWarnings,
  statblockWarnings,
} from '../../src/core/entries/report';
import {effectiveSettings} from '../../src/core/presets/merge';
import {parsePreset} from '../../src/core/presets/parse';
import {compileEntries, disposeEntriesCompiler} from '../support/entries-pdf';

const LIMIT = 120_000;
/** The repository's manual; the tests run with cwd = parts/book. */
const MANUAL = join(process.cwd(), '..', '..', 'manual', 'book');
const EXAMPLE = join(MANUAL, 'example-osr-preset.md');
afterAll(disposeEntriesCompiler);

/** The bodies of the four-backtick `markdown` fences of the example file. */
function fences(file: string): string[] {
  return [
    ...file.matchAll(/^````markdown[ \t]*\n([\s\S]*?)\n````[ \t]*$/gm),
  ].map((m) => m[1] as string);
}
const read = (): string => readFileSync(EXAMPLE, 'utf8');

describe('US-008 AC-11 the manual’s example preset', () => {
  it('US-008 AC-11: manual/book/example-osr-preset.md exists with two four-backtick markdown blocks', () => {
    expect(existsSync(EXAMPLE), EXAMPLE).toBe(true);
    const blocks = fences(read());
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toMatch(/^---\nschemaVersion: 1\n/);
    expect(blocks[0]).toMatch(/^entries:/m);
    expect(blocks[1]).toMatch(/^#+ \S/m);
    expect(blocks[1]).toMatch(/^```o2t-entry$/m);
  });

  it('US-008 AC-11: the preset parses with no problem and no notice, and uses skillsLabel, a row, order and one block', () => {
    const parsed = parsePreset(fences(read())[0] ?? '');
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.error));
    expect(parsed.notices).toEqual([]);
    const sb = (
      parsed.fields as unknown as {
        entries?: {
          statblock?: {
            skillsLabel?: string;
            rows?: {name: string; fields: unknown[]}[];
            order?: string[];
            blocks?: {key: string; label: string}[];
          };
        };
      }
    ).entries?.statblock;
    expect(typeof sb?.skillsLabel).toBe('string');
    expect(sb?.skillsLabel?.trim()).not.toBe('');
    expect(sb?.rows?.length).toBeGreaterThanOrEqual(1);
    expect(sb?.rows?.[0]?.fields.length).toBeGreaterThanOrEqual(1);
    expect(sb?.order?.length).toBeGreaterThanOrEqual(1);
    expect(sb?.blocks).toHaveLength(1);
  });

  it(
    'US-008 AC-11: the creature note converts and compiles with that preset: 0 warnings, 0 diagnostics',
    async () => {
      const [presetNote, creature] = fences(read());
      const parsed = parsePreset(presetNote ?? '');
      if (!parsed.ok) throw new Error(JSON.stringify(parsed.error));
      const eff = effectiveSettings(parsed, {}, () => false);
      if (!eff.ok) throw new Error(JSON.stringify(eff.error));
      const c = await compileEntries(creature ?? '', {
        over: {...eff.settings} as unknown as Record<string, unknown>,
      });
      expect(
        c.result.warnings.map((w) => `${w.code} ${w.message}`),
        'warnings',
      ).toEqual([]);
      expect(c.diagnostics, 'diagnostics').toEqual([]);
      // M5 (2026-12-12): the real export also reports the notes found after
      // the compile (run-export.ts); the example gives none of them either.
      type Facts = Parameters<typeof sectionWarnings>;
      const places = c.places as unknown as Facts[1];
      const ends = c.ends as unknown as Facts[2];
      expect(
        [
          ...entryLayoutWarnings(places, ends, {emptyWarn: 50}),
          ...statblockWarnings(c.statblocks),
          ...sectionWarnings(c.sections as unknown as Facts[0], places, ends),
        ].map((w) => `${w.code} ${w.message}`),
        'warnings after the compile',
      ).toEqual([]);
      expect(c.places.length, 'the creature is placed as an entry').toBe(1);
      // the example draws a statblock with its saves row (not an empty note)
      expect(c.statblocks.length).toBeGreaterThanOrEqual(1);
      const parts = (c.statblocks[0] as unknown as {parts: string[]}).parts;
      expect(parts.length).toBeGreaterThan(2);
    },
    LIMIT,
  );
});

describe('US-008 AC-11 the entries page of the manual', () => {
  const page = (): string => readFileSync(join(MANUAL, 'entries.md'), 'utf8');

  for (const key of ['skillsLabel', 'rows', 'table', 'blocks', 'order']) {
    it(`US-008 AC-11: manual/book/entries.md names the key \`${key}\``, () => {
      expect(page()).toContain(`\`${key}\``);
    });
  }

  it('US-008 AC-11: it says a missing value is left out in the PDF and shown as — in Obsidian', () => {
    const text = page();
    expect(text).toMatch(/left out/i);
    expect(text).toMatch(/shown? as `?—`?/);
  });

  it('US-008 AC-11: it points to the example file', () => {
    expect(page()).toContain('example-osr-preset');
  });
});
