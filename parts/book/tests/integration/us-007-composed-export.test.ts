// US-007 AC-7 — the composed export with the real compiler on a real disk: a
// note with a cover (US-011), a font from the vault (US-010), an image in a
// list item (US-003), a wikilink (US-004) and a table (US-005) exports exactly
// the files of AC-1, the PDF has the cover as page 1 and the vault font, and
// the log of warnings is empty (SCAR-015: content, not only success). Source of
// truth: docs/user-stories/US-007-in-plugin-typst-compilation.md.
// RPG Publisher US-007 AC-12: the preset folder follows the new default (was Obsidian2Typst/presets).
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {createTypstCompiler} from '../../src/plugin/compiler';
import {createDiskWriter} from '../../src/plugin/disk-writer';
import {exportCurrentNote} from '../support/export-open-note';
import {createFontSet} from '../../src/plugin/fonts';
import {createPresetStore} from '../../src/plugin/presets/store';
import {
  createExportLock,
  runExport,
  type RunExportHost,
} from '../../src/plugin/run-export';
import {
  DEFAULT_PLUGIN_DATA,
  type PluginData,
} from '../../src/plugin/settings/data';
import {FakeVault} from '../support/fake-vault';
import {LoopbackWorker} from '../support/fake-worker';
import {VAULT_FAMILY, bundledFontFile, vaultTestFont} from '../support/fonts';
import {png} from '../support/images';
import {readPdfPages} from '../support/pdf';

const wasm = new Uint8Array(
  readFileSync(
    join(
      process.cwd(),
      'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
    ),
  ),
);
const BUNDLED = [
  'LibertinusSerif-Regular.otf',
  'LibertinusSerif-Bold.otf',
  'LibertinusSerif-Italic.otf',
  'DejaVuSansMono.ttf',
].map(bundledFontFile);

const PRESETS = 'RPG Publisher/presets';
const NOTE = 'Sample/Rules.md';
const SOURCE = [
  '![](assets/cover.png)',
  '',
  '# Rules',
  '',
  'Intro with a [[Tessera]] reference.',
  '',
  '## Tessera',
  '',
  '- Strike',
  '- ![Map](assets/map.png)',
  '',
  '| Weapon | Cost |',
  '|:--|--:|',
  '| Sword | 10 |',
  '',
].join('\n');
const PRESET = [
  '---',
  'schemaVersion: 1',
  'fonts:',
  '  folder: "Layouting/Fonts"',
  '  heading:',
  `    family: "${VAULT_FAMILY}"`,
  // US-034 AC-1 (#132): the fixture's images are tiny on purpose; the print
  // resolution check (built-in 300 dpi) has its own tests.
  'images:',
  '  minDpi: 0',
  '---',
  '',
].join('\n');

const IMAGES = new Map<string, Uint8Array>([
  ['Sample/assets/cover.png', png(71, 100)],
  ['Sample/assets/map.png', png(30, 20)],
]);
const FONT_PATH = 'Layouting/Fonts/VaultTest.ttf';

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'o2t-us007-'));
});
afterEach(() => rmSync(root, {recursive: true, force: true}));

/** Lists the files below `dir`, relative, sorted. */
function listing(dir: string, prefix = ''): string[] {
  return readdirSync(dir)
    .flatMap((name) =>
      statSync(join(dir, name)).isDirectory()
        ? listing(join(dir, name), `${prefix}${name}/`)
        : [`${prefix}${name}`],
    )
    .sort();
}

function baseFonts(pdf: Uint8Array): string[] {
  const text = Buffer.from(pdf).toString('latin1');
  return [
    ...new Set(
      [...text.matchAll(/\/BaseFont\s*\/(?:[A-Z]{6}\+)?([^\s/[\]<>]+)/g)].map(
        (m) => m[1] as string,
      ),
    ),
  ];
}

async function exportComposed(
  editSource?: (source: string) => string,
  template?: string,
): Promise<{
  out: string;
  notices: string[];
  status: string;
}> {
  const out = join(root, 'export');
  const presetText =
    template === undefined
      ? PRESET
      : PRESET.replace(
          'schemaVersion: 1',
          'schemaVersion: 1\ntemplate: fixture.typ',
        );
  const vault = new FakeVault({[`${PRESETS}/Composed.md`]: presetText}, [
    PRESETS,
  ]);
  const data: PluginData = JSON.parse(
    JSON.stringify(DEFAULT_PLUGIN_DATA),
  ) as PluginData;
  data.activePreset = 'Composed';
  const store = createPresetStore({
    vault,
    folder: () => data.presetsFolder,
    defaults: () => data.defaults,
    notify: () => undefined,
  });
  await store.load();
  const compiler = createTypstCompiler({
    createWorker: () => new LoopbackWorker(editSource),
    compilerWasm: async () => wasm,
  });
  const files = [NOTE, FONT_PATH, ...IMAGES.keys()];
  const bytes = (path: string): Uint8Array =>
    path === FONT_PATH ? vaultTestFont() : (IMAGES.get(path) as Uint8Array);
  const notices: string[] = [];
  const writer = createDiskWriter(out);
  const host: RunExportHost = {
    notice: (text) => notices.push(text),
    writeExportFile: (path, text) => writer.writeText(path, text),
    writeExportBytes: (path, data) => writer.writeBytes(path, data),
    writeVaultFile: async () => undefined,
  };
  const fonts = createFontSet({
    bundled: async () => BUNDLED,
    vault: {
      files: () => files,
      folderExists: async (path) => path === 'Layouting/Fonts',
      readBytes: async (path) => bytes(path),
    },
    compiler,
  });
  const result = await exportCurrentNote({
    notes: {activePath: () => NOTE, read: async () => SOURCE},
    vault: {
      files: () => files,
      readHead: async (path, length = 16) => bytes(path).subarray(0, length),
      readBytes: async (path) => bytes(path),
      readText: async (path) =>
        path === 'fixture.typ' ? (template ?? null) : null,
    },
    presets: store,
    fonts,
    settings: {
      get data() {
        return data;
      },
      setLastExportFolder: async () => undefined,
      update: async () => undefined,
    },
    exportDialog: async (r) => ({preset: r.preset, folder: out}),
    notice: (text) => notices.push(text),
    run: (request) =>
      runExport({
        ...request,
        host,
        compiler,
        fonts: [...BUNDLED, ...request.fonts],
        lock: createExportLock(),
      }),
  });
  return {out, notices, status: result.status};
}

describe('US-007 AC-7 the composed export', () => {
  it('US-007 AC-7: writes exactly the files of AC-1, and no font file and no warnings log', async () => {
    const {out, status} = await exportComposed();
    expect(status).toBe('exported');
    expect(listing(out)).toEqual([
      'Rules.pdf',
      'Rules.typ',
      'assets/cover.png',
      'assets/map.png',
      'export-warnings.md',
    ]);
    const log = readFileSync(join(out, 'export-warnings.md'), 'utf8');
    expect(log).toBe('# Export warnings\n\nNo warnings.\n');
  });

  it('US-007 AC-7: the PDF opens with the cover as page 1, then the text', async () => {
    const {out} = await exportComposed();
    const pages = readPdfPages(
      new Uint8Array(readFileSync(join(out, 'Rules.pdf'))),
    );
    expect(pages[0]?.hasImage).toBe(true);
    expect(pages[0]?.hasText).toBe(false);
    const text = (pages[1]?.text ?? '').replace(/\s+/g, ' ');
    expect(text).toContain('Rules');
    expect(text).toContain('Strike');
    expect(text).toContain('Sword');
  });

  it('US-007 AC-7: the vault font is embedded for the headings', async () => {
    const {out} = await exportComposed();
    const names = baseFonts(
      new Uint8Array(readFileSync(join(out, 'Rules.pdf'))),
    );
    expect(names.some((n) => n.startsWith('DejaVuSansMono'))).toBe(true);
    expect(names.some((n) => n.startsWith('LibertinusSerif'))).toBe(true);
  });
});

describe('#46: errors from Book export', () => {
  it('reports the Markdown line and original Typst diagnostic', async () => {
    // Replace a marked heading in the worker input without shifting any line.
    const {out, notices, status} = await exportComposed((source) =>
      source.replace(/^= Rules .*$/m, '#missing-book-test-variable'),
    );
    expect(status).toBe('compile-error');
    const typstLine =
      readFileSync(join(out, 'Rules.typ'), 'utf8')
        .split('\n')
        .findIndex((line) => line.startsWith('= Rules ')) + 1;
    expect(typstLine).toBeGreaterThan(0);
    const message = notices.join('\n');
    expect(message).toContain(`Rules.typ:${typstLine}:`);
    expect(message).toContain('unknown variable: missing-book-test-variable');
    expect(message).toContain('Sample/Rules.md:3');
  });

  it('reports a generated preamble error without guessing a Markdown line', async () => {
    const {notices, status} = await exportComposed((source) =>
      source.replace(/^.*$/m, '#missing-preamble-test-variable'),
    );
    expect(status).toBe('compile-error');
    const message = notices.join('\n');
    expect(message).toContain('Rules.typ:1:');
    expect(message).toContain(
      'unknown variable: missing-preamble-test-variable',
    );
    expect(message).not.toContain('Sample/Rules.md:');
  });
  it('keeps the location in an imported template even when the line number matches the book map', async () => {
    const withTemplate = await exportComposed(undefined, '// empty');
    const headingLine =
      readFileSync(join(withTemplate.out, 'Rules.typ'), 'utf8')
        .split('\n')
        .findIndex((line) => line.startsWith('= Rules ')) + 1;
    expect(headingLine).toBeGreaterThan(0);
    const template = `// empty${'\n'.repeat(headingLine - 1)}#missingtemplatevariable`;
    const {notices, status} = await exportComposed(undefined, template);
    expect(status).toBe('compile-error');
    const message = notices.join('\n');
    expect(message).toContain(`template.typ:${headingLine}:`);
    expect(message).toContain('unknown variable: missingtemplatevariable');
    expect(message).not.toContain('Sample/Rules.md:');
  });
});
