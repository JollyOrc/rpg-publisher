// US-053 AC-11 — the exported note's own `typst-keep` key: read from the
// note's text when the direct export starts (SCAR-022), keeps the note's first
// top-level heading's section; false/empty/absent nothing; any other value
// refuses the export; key + o2t-keep block → one region; a look-alike in a code
// block is not read (SCAR-034). Rig as tests/plugin/us-051-note-key.test.ts.
// Source of truth: docs/user-stories/US-053-keep-together-reliably.md.
// Red until US-053 is implemented (G2, 2026-12-08).
// RPG Publisher US-007 AC-12: the preset folder follows the new default (was Obsidian2Typst/presets).
import {exportCurrentNote} from '../support/export-open-note';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {BUILTIN_PRESET_TEXTS} from '../../src/core/presets';
import type {ExportRequest} from '../../src/plugin/export-command';
import {createPresetStore} from '../../src/plugin/presets/store';
import {
  DEFAULT_PLUGIN_DATA,
  type PluginData,
} from '../../src/plugin/settings/data';
import {standIn} from '../support/convert';
import {FakeVault} from '../support/fake-vault';

const FOLDER = 'RPG Publisher/presets';
const A5 = `${FOLDER}/A5 print.md`;
const NOTE = 'Sample/Reed Sheets.md';

const NOTE_BODY = 'Intro text.\n\n## Sect\n\nBody text.';
const withKey = (value: string, body = NOTE_BODY): string =>
  `---\ntypst-keep: ${value}\n---\n${body}`;
const START = '<o2t-keep-start>';
const regions = (typ: string): number => typ.split(START).length - 1;

interface Rig {
  data: PluginData;
  notices: string[];
  requests: ExportRequest[];
  texts: Map<string, string>;
  deps: Parameters<typeof exportCurrentNote>[0];
}

async function rig(note: string): Promise<Rig> {
  const vault = new FakeVault({[A5]: BUILTIN_PRESET_TEXTS['A5 print']}, [
    FOLDER,
  ]);
  const data = JSON.parse(JSON.stringify(DEFAULT_PLUGIN_DATA)) as PluginData;
  data.activePreset = 'A5 print';
  const notices: string[] = [];
  const store = createPresetStore({
    vault,
    folder: () => data.presetsFolder,
    defaults: () => data.defaults,
    notify: () => undefined,
  });
  await store.load();
  const texts = new Map<string, string>([[NOTE, note]]);
  const r = {data, notices, requests: [], texts} as unknown as Rig;
  r.deps = {
    notes: {
      activePath: () => NOTE,
      read: async (path: string) => texts.get(path) ?? '',
    },
    vault: {
      files: () => [NOTE],
      readHead: async (path: string, length = 16) =>
        standIn(path).subarray(0, length),
      readBytes: async (path: string) => standIn(path),
      readText: async (path: string) => texts.get(path) ?? null,
    },
    presets: store,
    settings: {
      get data() {
        return data;
      },
      setLastExportFolder: async () => undefined,
      update: async () => undefined,
    },
    exportDialog: async (request: {preset: string}) => ({
      preset: request.preset,
      folder: '/chosen',
    }),
    run: async (request: ExportRequest) => {
      r.requests.push(request);
      return {status: 'exported'};
    },
    notice: (text: string) => notices.push(text),
  } as never;
  return r;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('US-053 AC-11 the note key in the direct export', () => {
  it('US-053 AC-11: typst-keep: true keeps the first top-level heading’s section, heading inside', async () => {
    const r = await rig(withKey('true'));
    const result = (await exportCurrentNote(r.deps)) as {status: string};
    expect(result.status).toBe('exported');
    const typ = r.requests[0]!.typ;
    expect(regions(typ)).toBe(1);
    const at = typ.indexOf(START);
    expect(typ.indexOf('== Sect')).toBeGreaterThan(at);
    expect(typ.indexOf('Body text.')).toBeGreaterThan(at);
    expect(typ.indexOf('Intro text.')).toBeLessThan(at);
    expect(typ).not.toContain('typst-keep');
  });

  it('US-053 AC-11: false, empty and absent → nothing', async () => {
    for (const note of [
      withKey('false'),
      withKey(''),
      `---\nschemaVersion: 1\n---\n${NOTE_BODY}`,
    ]) {
      const r = await rig(note);
      await exportCurrentNote(r.deps);
      expect(regions(r.requests[0]!.typ), note).toBe(0);
    }
  });

  it('US-053 AC-11: any other value refuses the export naming the property', async () => {
    for (const value of ['yes', '"true"', '1', '[true]']) {
      const r = await rig(withKey(value));
      const result = (await exportCurrentNote(r.deps)) as {status: string};
      expect(result.status, value).not.toBe('exported');
      expect(r.requests, value).toEqual([]);
      expect(r.notices.join(' '), value).toContain(
        'the property typst-keep must be true or false',
      );
    }
  });

  it('US-053 AC-11 (SCAR-022): read from the note as it is now', async () => {
    const r = await rig(withKey('true'));
    await exportCurrentNote(r.deps);
    expect(regions(r.requests[0]!.typ)).toBe(1);
    r.texts.set(NOTE, withKey('false'));
    r.requests.length = 0;
    await exportCurrentNote(r.deps);
    expect(regions(r.requests[0]!.typ)).toBe(0);
  });

  it('US-053 AC-11: key + an o2t-keep block before the first heading → one region', async () => {
    const r = await rig(
      withKey(
        'true',
        'Intro text.\n\n```o2t-keep\n```\n\n## Sect\n\nBody text.',
      ),
    );
    await exportCurrentNote(r.deps);
    expect(regions(r.requests[0]!.typ)).toBe(1);
  });

  it('US-053 AC-11 (SCAR-034): a look-alike in a code block or later in the text is not read', async () => {
    const r = await rig(
      `---\nschemaVersion: 1\n---\nIntro.\n\n\`\`\`\ntypst-keep: true\n\`\`\`\n\ntypst-keep: true\n\n## Sect\n\nBody text.`,
    );
    await exportCurrentNote(r.deps);
    expect(regions(r.requests[0]!.typ)).toBe(0);
  });
});
