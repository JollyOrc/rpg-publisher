// RPG Publisher US-008 AC-3, AC-9 (#21) — the statblock warnings reach the
// export report and the worker reads the facts they come from: the export
// adds `statblockWarnings` of the compile's `<o2t-statblock>` facts to its
// report (publish runs the same export, `publish-export.ts`); the worker
// queries the label only for documents with the extended helper (the one
// that records `room`), so older documents are not queried.
// Added at G4 of #21 (2026-12-11): the plugin wiring was left open at G2
// (ticket #21, implementation notes), modelled on
// us-032-entry-report-export.test.ts.
// Source of truth: docs/user-stories/US-008-statblock-layouts.md (repo root).
import {describe, expect, it} from 'vitest';
import type {CompileResult} from '../../src/core/compile';
import type {Warning} from '../../src/core/emit';
import {
  STATBLOCK_HELPER_DEF,
  STATBLOCK_HELPER_EXT_DEF,
} from '../../src/core/emit/entry';
import type {TypstCompiler} from '../../src/plugin/compiler';
import {
  readLayoutFacts,
  STATBLOCK_FACTS,
} from '../../src/plugin/compiler/worker-core';
import {
  createExportLock,
  runExport,
  type RunExportHost,
  type RunExportOptions,
} from '../../src/plugin/run-export';
import {DEFAULT_WARNING_SETTINGS} from '../../src/plugin/warning-flow';

class FakeHost implements RunExportHost {
  readonly text = new Map<string, string>();
  notice(): void {}
  async writeExportFile(path: string, text: string): Promise<void> {
    this.text.set(path, text);
  }
  async writeExportBytes(): Promise<void> {}
  async writeVaultFile(): Promise<void> {}
}

/** Two invented creatures: one too wide, one too tall (the story's names). */
const FACTS = [
  {
    band: 'Fen Witch',
    parts: ['band', 'abilities'],
    tables: [{name: 'abilities', size: 6, wide: ['STR', 'CON']}],
    height: 60,
    room: 170,
    line: 7,
  },
  {
    band: 'Reed Hag',
    parts: ['band', 'spells'],
    tables: [],
    height: 210,
    room: 170,
    line: 31,
  },
];

function exportWith(statblocks: unknown[] | undefined) {
  const host = new FakeHost();
  const compiler: TypstCompiler = {
    fontInfo: () => Promise.resolve([]),
    compile: async (): Promise<CompileResult> =>
      ({
        ok: true,
        pdf: new Uint8Array([37, 80, 68, 70]),
        settled: true,
        ...(statblocks === undefined ? {} : {statblocks}),
      }) as CompileResult,
    dispose: () => undefined,
  };
  const options = {
    noteName: 'Rules',
    source: {path: 'Sample/Rules.md', inVault: true},
    typ: 'Body.\n',
    warnings: [] as Warning[],
    uses: [],
    readAsset: async () => new Uint8Array(0),
    template: null,
    exportDir: '/out/run1',
    settings: {...DEFAULT_WARNING_SETTINGS},
    host,
    compiler,
    fonts: [],
    lock: createExportLock(),
  } as RunExportOptions;
  return {host, run: () => runExport(options)};
}
const report = (host: FakeHost) =>
  host.text.get('/out/run1/export-warnings.md') ?? '';

describe('US-008 AC-3, AC-9: the export reports the statblock facts', () => {
  it('US-008 AC-3, AC-9: too wide and too tall reach the report', async () => {
    const {host, run} = exportWith(FACTS);
    await run();
    const text = report(host);
    expect(text).toContain('STATBLOCK_VALUE_TOO_WIDE');
    expect(text).toContain('"Fen Witch": STR, CON');
    expect(text).toContain('STATBLOCK_TOO_TALL');
    expect(text).toContain('"Reed Hag"');
    expect(text).not.toMatch(/STATBLOCK_TOO_TALL[^\n]*Fen Witch/);
  });

  it('US-008 AC-7: without statblock facts (an older preset) no statblock warning', async () => {
    const {host, run} = exportWith(undefined);
    await run();
    expect(report(host)).not.toContain('STATBLOCK_');
  });
});

describe('US-008 AC-3, AC-9: the worker reads the statblock facts', () => {
  it('US-008: only the extended helper carries the marker the worker looks for', () => {
    expect(STATBLOCK_HELPER_EXT_DEF).toContain(STATBLOCK_FACTS);
    expect(STATBLOCK_HELPER_DEF).not.toContain(STATBLOCK_FACTS);
  });

  it('US-008: with the flag it queries <o2t-statblock>; without, not', async () => {
    const asked: string[] = [];
    const compiler = {
      runWithWorld: async <T>(
        _: {mainFilePath: string},
        cb: (w: {
          compile(x?: unknown): Promise<unknown>;
          query(x: {selector: string}): Promise<unknown>;
        }) => Promise<T>,
      ): Promise<T> =>
        cb({
          compile: async () => ({diagnostics: []}),
          query: async ({selector}) => {
            asked.push(selector);
            return JSON.stringify(FACTS);
          },
        }),
    };
    const facts = await readLayoutFacts(
      compiler,
      '/main.typ',
      false,
      false,
      false,
      false,
      true,
    );
    expect(asked).toEqual(['<o2t-statblock>']);
    expect(facts.statblocks).toEqual(FACTS);
    asked.length = 0;
    const none = await readLayoutFacts(compiler, '/main.typ', false);
    expect(asked).toEqual([]);
    expect(none.statblocks).toBeUndefined();
  });
});
