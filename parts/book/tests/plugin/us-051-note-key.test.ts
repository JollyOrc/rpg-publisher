// US-051 AC-7, AC-8 — the exported note's own `typst-break` frontmatter key:
// the direct export reads it from the note's text when it starts and applies
// the rule to the note's first top-level heading; an invalid value refuses
// the export. Without the key nothing changes. Source of truth:
// docs/user-stories/US-051-section-break-from-note-frontmatter.md.
// Red until US-051 is implemented (G2, 2026-12-05).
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
const RIGHT = '#pagebreak(to: "odd", weak: true)';

const NOTE_BODY = 'Intro text.\n\n## Sect\n\nBody text.';
const withKey = (value: string): string =>
  `---\ntypst-break: ${value}\n---\n${NOTE_BODY}`;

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

describe('US-051 AC-7 the note key in the direct export', () => {
  it('US-051 AC-7: typst-break: right puts the odd break before the note’s first top-level heading', async () => {
    const r = await rig(withKey('right'));
    const result = (await exportCurrentNote(r.deps)) as {status: string};
    expect(result.status).toBe('exported');
    const typ = r.requests[0]!.typ;
    expect(typ).toContain(RIGHT);
    expect(typ.indexOf(RIGHT)).toBeLessThan(typ.indexOf('== Sect'));
    expect(typ).not.toContain('typst-break');
  });

  it('US-051 AC-7 (SCAR-022): the key is read from the note as it is now, not as at the last export', async () => {
    const r = await rig(withKey('right'));
    await exportCurrentNote(r.deps);
    expect(r.requests[0]!.typ).toContain(RIGHT);
    r.texts.set(NOTE, withKey('page'));
    r.requests.length = 0;
    await exportCurrentNote(r.deps);
    expect(r.requests[0]!.typ).toContain('#pagebreak(weak: true)');
    expect(r.requests[0]!.typ).not.toContain(RIGHT);
  });

  it('US-051 AC-7: an invalid value refuses the export naming the property', async () => {
    const r = await rig(withKey('spread'));
    const result = (await exportCurrentNote(r.deps)) as {status: string};
    expect(result.status).not.toBe('exported');
    expect(r.requests).toEqual([]);
    expect(r.notices.join(' ')).toContain(
      'the property typst-break must be page, right or left',
    );
  });

  it('US-051 AC-7: a non-text value is refused with the text message', async () => {
    const r = await rig(withKey('[right]'));
    await exportCurrentNote(r.deps);
    expect(r.requests).toEqual([]);
    expect(r.notices.join(' ')).toContain(
      'the property typst-break must be text',
    );
  });
});

describe('US-051 AC-8 the guard', () => {
  it('US-051 AC-8: without the key the export is unchanged (no break lines)', async () => {
    const r = await rig(`---\nschemaVersion: 1\n---\n${NOTE_BODY}`);
    await exportCurrentNote(r.deps);
    expect(r.requests[0]!.typ).not.toContain('#pagebreak(');
  });
});
