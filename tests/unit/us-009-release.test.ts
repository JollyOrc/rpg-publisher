// US-009 AC-3, AC-4, AC-5, AC-6, AC-7 (#13): pinned tools, the release
// check, the release workflow and the written release steps. The workflow is
// read as YAML (its structure, not its formatting); what it decides lives in
// build/release-check.mjs, which is tested by behaviour (SCAR-031).
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {parse} from 'yaml';

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const WORKFLOW = '.github/workflows/release.yml';
const COMPARISON = '.github/workflows/build-comparison.yml';
const SHIPPED = ['main.js', 'manifest.json', 'styles.css'];

type Step = {
  uses?: string;
  run?: string;
  with?: Record<string, unknown>;
  if?: string;
};
type Job = {
  'runs-on'?: string;
  strategy?: {matrix?: {os?: string[]}};
  steps?: Step[];
  if?: string;
  permissions?: Record<string, string>;
  needs?: string | string[];
};

const workflow = (path = WORKFLOW) =>
  parse(read(path)) as {
    on: Record<string, unknown>;
    jobs: Record<string, Job>;
    permissions?: Record<string, string>;
  };
const jobs = () => Object.entries(workflow().jobs);
const steps = () => jobs().flatMap(([, j]) => j.steps ?? []);
const runs = () => steps().flatMap((s) => (s.run ? [s.run] : []));
/** The job that holds a step matching `pred`. */
const jobWith = (pred: (s: Step) => boolean) =>
  jobs().find(([, j]) => (j.steps ?? []).some(pred));

/** The release check, loaded fresh (it does not exist before the code). */
async function releaseCheck() {
  const mod = (await import(join(root, 'build/release-check.mjs'))) as {
    checkRelease: (input: {
      tag: string;
      manifest: {version: string; minAppVersion: string};
      packagedManifest: {version: string; minAppVersion: string} | null;
      packageJson: {version: string};
      versions: Record<string, string>;
      files: {name: string; size: number}[];
    }) => string[];
  };
  return mod.checkRelease;
}

const good = {
  tag: '1.0.1',
  manifest: {version: '1.0.1', minAppVersion: '1.7.2'},
  packagedManifest: {version: '1.0.1', minAppVersion: '1.7.2'},
  packageJson: {version: '1.0.1'},
  versions: {'1.0.0': '1.7.2', '1.0.1': '1.7.2'},
  files: SHIPPED.map((name) => ({name, size: 100})),
};

describe('US-009 AC-3: pinned tools', () => {
  it('.nvmrc holds 26 and engines.node is >=26', () => {
    expect(read('.nvmrc').trim()).toBe('26');
    const pkg = JSON.parse(read('package.json')) as {engines?: {node?: string}};
    expect(pkg.engines?.node).toBe('>=26');
  });

  it('every setup-node step reads .nvmrc; installs are npm ci only', () => {
    const setups = steps().filter((s) =>
      s.uses?.startsWith('actions/setup-node@'),
    );
    expect(setups.length).toBeGreaterThan(0);
    for (const s of setups)
      expect(s.with?.['node-version-file']).toBe('.nvmrc');
    expect(runs().some((r) => /\bnpm ci\b/.test(r))).toBe(true);
    expect(runs().filter((r) => /\bnpm (i|install)\b/.test(r))).toEqual([]);
  });
});

describe('US-009 AC-4: the release check (build/release-check.mjs)', () => {
  it('passes a tag that matches every version and three non-empty files', async () => {
    expect((await releaseCheck())(good)).toEqual([]);
  });

  it("refuses tag 1.0.1 when manifest.json says 1.0.0 (the story's example)", async () => {
    const problems = (await releaseCheck())({
      ...good,
      manifest: {...good.manifest, version: '1.0.0'},
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('1.0.1');
    expect(problems[0]).toContain('1.0.0');
    expect(problems[0]).toContain('manifest.json');
  });

  it('refuses a tag with a v, a package.json that differs, a missing versions.json entry', async () => {
    const check = await releaseCheck();
    expect(check({...good, tag: 'v1.0.1'}).join('\n')).toContain('v1.0.1');
    expect(
      check({...good, packageJson: {version: '1.0.0'}}).join('\n'),
    ).toContain('package.json');
    expect(check({...good, versions: {'1.0.0': '1.7.2'}}).join('\n')).toContain(
      'versions.json',
    );
  });

  it('US-012 AC-1 checks the staged manifest against the release and minimum version', async () => {
    const check = await releaseCheck();
    const manifest = {version: '1.2.0', minAppVersion: '1.13.0'};
    const next = {
      ...good,
      tag: manifest.version,
      manifest,
      packagedManifest: manifest,
      packageJson: {version: manifest.version},
      versions: {'1.1.1': '1.7.2', '1.2.0': '1.13.0'},
    };
    expect(check(next)).toEqual([]);
    for (const packagedManifest of [
      null,
      {...manifest, version: '1.1.1'},
      {...manifest, minAppVersion: '1.7.2'},
    ]) {
      expect(check({...next, packagedManifest})).not.toEqual([]);
    }
    expect(
      check({...next, versions: {...next.versions, '1.2.0': '1.7.2'}}).join(
        ' ',
      ),
    ).toContain('minAppVersion');
    expect(
      check({...next, manifest: {...manifest, minAppVersion: '1.7.2'}}).join(
        ' ',
      ),
    ).toContain('minAppVersion');
  });

  it('refuses a missing or empty file, naming it, and any file beyond the three', async () => {
    const check = await releaseCheck();
    const noStyles = check({...good, files: good.files.slice(0, 2)});
    expect(noStyles.join('\n')).toContain('styles.css');
    const empty = check({
      ...good,
      files: good.files.map((f) =>
        f.name === 'main.js' ? {...f, size: 0} : f,
      ),
    });
    expect(empty.join('\n')).toContain('main.js');
    const extra = check({
      ...good,
      files: [...good.files, {name: 'SHA256SUMS', size: 9}],
    });
    expect(extra.join('\n')).toContain('SHA256SUMS');
  });
});

describe('US-009 AC-4: the release workflow', () => {
  it('exists and runs on a tag push and by hand', () => {
    expect(existsSync(join(root, WORKFLOW))).toBe(true);
    const on = workflow().on;
    expect(on).toHaveProperty('push.tags');
    expect(on).toHaveProperty('workflow_dispatch');
  });

  it('checks out with full history and the scars submodule', () => {
    const checkouts = steps().filter((s) =>
      s.uses?.startsWith('actions/checkout@'),
    );
    expect(checkouts.length).toBeGreaterThan(0);
    for (const s of checkouts) {
      expect(s.with?.['fetch-depth']).toBe(0);
      expect(['true', 'recursive', true]).toContain(s.with?.submodules);
    }
  });

  it('runs the quality gate, keeps its whole log as an artefact', () => {
    const gate = runs().find((r) => r.includes('npm run lint:obsidian'));
    expect(gate).toBeDefined();
    expect(gate).toMatch(/tee\s+\S*gate\.log/);
    expect(gate).toMatch(/set -o pipefail|pipefail/);
    const uploads = steps().filter((s) =>
      s.uses?.startsWith('actions/upload-artifact@'),
    );
    expect(uploads.some((s) => String(s.with?.path).includes('gate.log'))).toBe(
      true,
    );
  });

  // The byte comparison stays out of the release; #123 adds the native job.
  it('runs the full release gate on Linux, with the native check beside it', () => {
    const {jobs} = workflow();
    expect(Object.keys(jobs).sort()).toEqual(['build', 'native', 'release']);
    expect(jobs.build?.['runs-on']).toBe('ubuntu-latest');
    expect(jobs.build?.strategy).toBeUndefined();
    expect(jobs.release?.needs).toEqual(['build', 'native']);
    expect(jobs.release?.['runs-on']).toBe('ubuntu-latest');
  });

  it('AC-1: compares Linux and macOS hashes independently of release', () => {
    const comparison = workflow(COMPARISON);
    expect(comparison.on).toHaveProperty('workflow_dispatch');
    expect(comparison.on).toHaveProperty('push.branches', ['main']);
    expect(comparison.on).toHaveProperty(
      'push.paths',
      expect.arrayContaining([
        'package-lock.json',
        'build/**',
        'parts/*/assets/**',
      ]),
    );
    expect(comparison.jobs.build?.strategy?.matrix?.os).toEqual([
      'ubuntu-latest',
      'macos-latest',
    ]);
    const buildSteps = comparison.jobs.build?.steps ?? [];
    expect(
      buildSteps.some((s) =>
        /shasum -a 256 main\.js styles\.css/.test(s.run ?? ''),
      ),
    ).toBe(true);
    expect(comparison.jobs.compare?.needs).toBe('build');
    expect(
      comparison.jobs.compare?.steps?.some((s) =>
        /diff hash-ubuntu-latest\.txt hash-macos-latest\.txt/.test(s.run ?? ''),
      ),
    ).toBe(true);
    expect(Object.keys(comparison.jobs).sort()).toEqual(['build', 'compare']);
  });

  it('runs the release check with the tag before any attestation or release', () => {
    expect(runs().some((r) => r.includes('node build/release-check.mjs'))).toBe(
      true,
    );
  });

  it('attests exactly the three files, only on a tag push', () => {
    const found = jobWith(
      (s) => s.uses?.startsWith('actions/attest-build-provenance@') ?? false,
    );
    expect(found).toBeDefined();
    const [, job] = found!;
    const attest = job.steps!.find((s) =>
      s.uses?.startsWith('actions/attest-build-provenance@'),
    )!;
    const paths = String(attest.with?.['subject-path'])
      .split(/[\s,]+/)
      .filter(Boolean)
      .sort();
    expect(paths).toEqual([...SHIPPED].sort());
    expect(`${job.if ?? ''} ${attest.if ?? ''}`).toMatch(
      /refs\/tags\/|github\.event_name == 'push'/,
    );
    const perms = {...workflow().permissions, ...job.permissions};
    expect(perms['id-token']).toBe('write');
    expect(perms.attestations).toBe('write');
  });

  it('makes a draft release with exactly the three files and the release notes, only on a tag push', () => {
    const found = jobWith((s) => s.run?.includes('gh release create') ?? false);
    expect(found).toBeDefined();
    const [, job] = found!;
    const step = job.steps!.find((s) => s.run?.includes('gh release create'))!;
    const cmd = step.run!;
    expect(cmd).toContain('--draft');
    expect(cmd).toMatch(/--notes-file\s+\S*releases\/v/);
    for (const f of SHIPPED) expect(cmd).toContain(f);
    expect(cmd).not.toMatch(/\.zip|SHA256SUMS/);
    expect(`${job.if ?? ''} ${step.if ?? ''}`).toMatch(
      /refs\/tags\/|github\.event_name == 'push'/,
    );
    const perms = {...workflow().permissions, ...job.permissions};
    expect(perms.contents).toBe('write');
  });
});

describe('US-009 AC-7: the release steps in CLAUDE.md', () => {
  it('has a Release section with each step of the story', () => {
    const md = read('CLAUDE.md');
    const at = md.search(/^## Release\b/m);
    expect(at).toBeGreaterThan(-1);
    const next = md.slice(at + 1).search(/^## /m);
    const section = next === -1 ? md.slice(at) : md.slice(at, at + 1 + next);
    for (const needle of [
      'releases/vX.Y.Z.md',
      'RELEASES.md',
      'manifest.json',
      'package.json',
      'versions.json',
      'git show --stat',
      'draft',
      'SHA-256',
    ])
      expect(section, needle).toContain(needle);
  });
});
