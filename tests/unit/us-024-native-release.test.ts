// US-024 AC-6 (#123): Native Typst is offered only on cells that a mandatory
// job of the release workflow checks at the released commit, with the official
// pinned Typst; and the README and the manual say what the user gets. The
// workflow is read as YAML (its structure, not its formatting).
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {parse} from 'yaml';
import {
  VERIFIED_COMMUNITY_CELLS,
  nativeBookAvailable,
} from '../../parts/book/src/plugin/compiler/book-native-capability';
import {NATIVE_TYPST_VERSION} from '../../parts/book/src/plugin/compiler/native-book';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const flat = (p: string) => read(p).replace(/\s+/g, ' ');

type Step = {
  name?: string;
  run?: string;
  if?: string;
  env?: Record<string, string>;
  'continue-on-error'?: unknown;
};
type Job = {
  if?: string;
  needs?: string | string[];
  env?: Record<string, string>;
  'runs-on'?: string;
  'timeout-minutes'?: number;
  'continue-on-error'?: unknown;
  strategy?: {
    'fail-fast'?: boolean;
    matrix?: {include?: Record<string, string>[]};
  };
  steps?: Step[];
};
const jobs = () =>
  (parse(read('.github/workflows/release.yml')) as {jobs: Record<string, Job>})
    .jobs;
const native = () => jobs().native!;
const runs = () => (native().steps ?? []).map((s) => s.run ?? '');

describe('US-024 AC-6: the cells of the Community build', () => {
  it('offers Native on Apple silicon Macs and nowhere else', () => {
    expect(VERIFIED_COMMUNITY_CELLS).toEqual(['darwin-arm64']);
    expect(nativeBookAvailable('darwin', 'arm64')).toBe(true);
    for (const [platform, arch] of [
      ['darwin', 'x64'],
      ['win32', 'x64'],
      ['win32', 'arm64'],
      ['linux', 'x64'],
      ['linux', 'arm64'],
    ] as const)
      expect(nativeBookAvailable(platform, arch), platform + arch).toBe(false);
  });
});

describe('US-024 AC-6: the native job of the release workflow', () => {
  it('checks exactly the offered cells', () => {
    const cells = native().strategy?.matrix?.include?.map((c) => c.cell);
    expect(cells).toEqual([...VERIFIED_COMMUNITY_CELLS]);
    // The runner proves its own cell; a label or an emulation does not.
    expect(
      runs().some(
        (r) =>
          r.includes('process.platform') &&
          r.includes('process.arch') &&
          r.includes('$CELL'),
      ),
    ).toBe(true);
  });

  it('is mandatory: the release needs it and nothing lets it pass or skip', () => {
    const all = jobs();
    expect([...(all.release?.needs ?? [])].sort()).toEqual(['build', 'native']);
    // A status function in the condition would let the release run after a
    // failed or skipped job.
    expect(all.release?.if).not.toMatch(/always\(|failure\(|cancelled\(/);
    expect(native().if).toBeUndefined();
    expect(native()['continue-on-error']).toBeUndefined();
    for (const step of native().steps ?? []) {
      expect(step['continue-on-error'], step.name).toBeUndefined();
      expect(step.if, step.name).toBeUndefined();
    }
    expect(native()['timeout-minutes']).toBeGreaterThan(0);
  });

  it('installs the official pinned Typst archive by checksum, not a package', () => {
    const install = runs().find((r) => r.includes('github.com/typst/typst'));
    expect(install).toBeDefined();
    expect(install).toContain('/releases/download/v$TYPST_VERSION/');
    expect(install).toMatch(/shasum -a 256 (-c|--check)/);
    expect(native().env?.TYPST_VERSION).toBe(NATIVE_TYPST_VERSION);
    for (const cell of native().strategy?.matrix?.include ?? []) {
      expect(cell.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(cell.archive).toMatch(/^typst-/);
    }
    expect(runs().join('\n')).not.toMatch(/\bbrew\b/);
  });

  it('runs the native suites with Typst required', () => {
    const step = (native().steps ?? []).find((s) =>
      s.run?.includes('npm run test:book:native'),
    );
    expect(step?.env?.RPGP_REQUIRE_NATIVE_TYPST).toBe('1');
    const script = (
      JSON.parse(read('package.json')) as {scripts: Record<string, string>}
    ).scripts['test:book:native']!;
    const files = script.match(/tests\/\S+\.test\.ts/g) ?? [];
    // Vitest ignores a filter that matches nothing, so each file is looked up.
    for (const file of files)
      expect(existsSync(join(root, 'parts/book', file)), file).toBe(true);
    for (const needle of [
      'US-024-native-book',
      'US-024-book-routes',
      'US-024-book-settings',
      'US-024-native-typst-parity',
      'US-024-composed-routes',
      'US-024-bundled-version',
    ])
      expect(files.join(' ')).toContain(needle);
  });
});

describe('US-024 AC-6: what the user reads', () => {
  const PAGE = 'manual/book/native-typst.md';

  it('the manual page names the computers, the version, the source and the limits', () => {
    const text = flat(PAGE);
    expect(text).toMatch(/Apple silicon/);
    expect(text).toMatch(/Windows, Linux and Intel Macs/);
    expect(text).toContain(NATIVE_TYPST_VERSION);
    expect(text).toContain(
      `https://github.com/typst/typst/releases/tag/v${NATIVE_TYPST_VERSION}`,
    );
    expect(text).toMatch(/Homebrew/);
    expect(text).toMatch(/this vault on this machine/);
    expect(text).toMatch(/offline/i);
    expect(text).toMatch(/@preview/);
    expect(text).toMatch(/\*\*Cancel\*\*/);
    expect(text).toMatch(/never switches/);
  });

  it('gives the checksum that the release job uses', () => {
    const [cell] = native().strategy!.matrix!.include!;
    expect(read(PAGE)).toContain(cell!.sha256);
    expect(read(PAGE)).toContain(cell!.archive);
  });

  it('uses the names on the settings page', () => {
    const strings = read('parts/book/src/plugin/strings.ts');
    for (const label of [
      'Book export compiler',
      'Choose executable',
      'Native Typst',
      'Bundled Typst',
      'Native Typst is unavailable in this build on this platform',
    ]) {
      expect(strings).toContain(`'${label}'`);
      expect(flat(PAGE)).toContain(label);
    }
  });

  it('is linked from the Book manual, Publish Game and the README', () => {
    expect(read('manual/book/manual.md')).toContain('](native-typst.md)');
    expect(read('manual/publish-game.md')).toContain('](book/native-typst.md)');
    expect(read('README.md')).toContain('](manual/book/native-typst.md)');
  });

  it('the README discloses the external program, its files and its network rule', () => {
    const at = read('README.md').indexOf('**External program.**');
    expect(at).toBeGreaterThan(-1);
    const text = read('README.md')
      .slice(at, at + 1200)
      .replace(/\s+/g, ' ');
    expect(text).toMatch(/off by default/);
    expect(text).toMatch(/never (installs|downloads)/);
    expect(text).toMatch(/temporary folder/);
    expect(text).toMatch(/refuse/);
    expect(text).toMatch(/not a sandbox/);
  });
});
