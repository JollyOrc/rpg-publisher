// Shared release-readiness check of the Obsidian plugins (plugin review
// 2026-12-02, WP-4 PR-30; one rule set decided 2026-12-03). The master is
// `tools/release-checks.mjs` in the scars repository; each plugin keeps a
// byte-identical copy in `build/shared/release-checks.mjs`, because its
// release build runs in a clone without the scars submodule. Change the
// master, then copy it into every plugin and run each plugin's tests; the
// maintainer's environment check compares the copies by hash.
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/**
 * The problems that stop the tree at `root` from being released, one line
 * each; empty when it is ready.
 *
 * Reads `manifest.json`, `package.json`, `versions.json` and, unless
 * `testBuild`, `releases/v<x.y.z>.md` and `releases/RELEASES.md`. Refuses:
 * versions of package.json and manifest.json that differ; a version that is
 * not a release `x.y.z` (with `testBuild`, a test build `x.y.z-mN.N` is
 * accepted too); a manifest without `minAppVersion`; a `versions.json` that
 * does not map the base version `x.y.z` to that `minAppVersion`; release notes
 * that are missing or have no line `**Release date:** YYYY-MM-DD`; a
 * `RELEASES.md` without the row `| v<x.y.z> |`. Writes nothing.
 */
export function releaseProblems(root, {testBuild = false} = {}) {
  const problems = [];
  const manifest = readJson(join(root, 'manifest.json'));
  const pkg = readJson(join(root, 'package.json'));
  const versions = readJson(join(root, 'versions.json'));
  const version = String(manifest.version);
  if (pkg.version !== version) {
    problems.push(
      `package.json has version ${pkg.version}, manifest.json ${version}`,
    );
  }
  const release = /^\d+\.\d+\.\d+$/.test(version);
  if (!release && !(testBuild && /^\d+\.\d+\.\d+-m\d+\.\d+$/.test(version))) {
    problems.push(
      `version ${version} is not a release version (x.y.z); set it before building`,
    );
  }
  const base = version.replace(/-.*$/, '');
  if (manifest.minAppVersion === undefined) {
    problems.push('manifest.json has no minAppVersion');
  } else if (versions[base] !== manifest.minAppVersion) {
    problems.push(
      `versions.json does not map ${base} to ${manifest.minAppVersion}`,
    );
  }
  if (!testBuild) {
    const notes = join(root, 'releases', `v${base}.md`);
    if (!existsSync(notes)) {
      problems.push(`releases/v${base}.md is missing`);
    } else if (
      !/^\*\*Release date:\*\* \d{4}-\d{2}-\d{2}\s*$/m.test(
        readFileSync(notes, 'utf8'),
      )
    ) {
      problems.push(`releases/v${base}.md has no release date`);
    }
    const table = join(root, 'releases', 'RELEASES.md');
    if (
      !existsSync(table) ||
      !readFileSync(table, 'utf8').includes(`| v${base} |`)
    ) {
      problems.push(`releases/RELEASES.md does not list v${base}`);
    }
  }
  return problems;
}
