// US-009 AC-4 (#27): the check the release workflow runs with the tag before
// any attestation or release. The decisions live in `checkRelease` (tested by
// behaviour, SCAR-031); the command line below only gathers its input.
//
//   node build/release-check.mjs <tag> [folder]
//
// `folder` (default `release`) holds the files the release will carry. The
// shared release-readiness rules of the plugins (scars
// `tools/release-checks.mjs`: notes with a release date, the RELEASES.md row,
// `minAppVersion` in versions.json) run too, so one command says everything
// that stops the release (SCAR-001, SCAR-017).
import {readdirSync, readFileSync, statSync} from 'node:fs';
import {join, resolve} from 'node:path';
import process from 'node:process';
import {pathToFileURL} from 'node:url';

/** US-009 AC-4: the files a release carries, no more, no fewer (owner, decision 2). */
export const SHIPPED = ['main.js', 'manifest.json', 'styles.css'];

/**
 * US-009 | AC-4: the problems that stop a release of `tag`, one line each;
 * empty when it may go ahead.
 *
 * Refuses a tag that is not `X.Y.Z` (no `v`); a `manifest.json` or
 * `package.json` whose version is not the tag; a `versions.json` without an
 * entry for the tag; a file of {@link SHIPPED} that is missing or empty; any
 * other file. Each line names the tag, the file and the value it found.
 * Pure: reads nothing, writes nothing.
 */
export function checkRelease({
  tag,
  manifest,
  packagedManifest,
  packageJson,
  versions,
  files,
}) {
  const problems = [];
  if (!/^\d+\.\d+\.\d+$/.test(tag)) {
    problems.push(`tag ${tag} is not X.Y.Z (no v, no suffix)`);
  }
  if (manifest.version !== tag) {
    problems.push(
      `tag ${tag}, but manifest.json has version ${manifest.version}`,
    );
  }
  if (packageJson.version !== tag) {
    problems.push(
      `tag ${tag}, but package.json has version ${packageJson.version}`,
    );
  }
  if (!Object.hasOwn(versions, tag)) {
    problems.push(`versions.json has no entry for ${tag}`);
  }
  // US-012 AC-1: compare the actual staging folder with the tag and both
  // source manifests. The last pre-migration version keeps its old minimum.
  if (packagedManifest?.version !== tag)
    problems.push('Packaged manifest.json version differs from the tag');
  if (
    !packagedManifest?.minAppVersion ||
    packagedManifest.minAppVersion !== manifest.minAppVersion ||
    packagedManifest.minAppVersion !== versions[tag]
  )
    problems.push(
      'Packaged minAppVersion must match manifest.json and versions.json',
    );
  for (const name of SHIPPED) {
    const file = files.find((f) => f.name === name);
    if (file === undefined) problems.push(`release file ${name} is missing`);
    else if (file.size === 0) problems.push(`release file ${name} is empty`);
  }
  for (const {name} of files) {
    if (!SHIPPED.includes(name)) {
      problems.push(
        `${name} is not a release file (only ${SHIPPED.join(', ')})`,
      );
    }
  }
  return problems;
}

/**
 * US-009 | AC-4: the command line. Reads the three manifests from the
 * repository root and the names and sizes of the files in `folder`, runs
 * {@link checkRelease} and the shared rules, prints every problem and exits
 * 1 when there is one. Assumes the scars submodule is checked out.
 */
async function main([tag, folder = 'release']) {
  const root = join(import.meta.dirname, '..');
  const json = (name) => JSON.parse(readFileSync(join(root, name), 'utf8'));
  if (tag === undefined) {
    console.error('usage: node build/release-check.mjs <tag> [folder]');
    return 2;
  }
  const dir = resolve(root, folder);
  const files = readdirSync(dir).map((name) => ({
    name,
    size: statSync(join(dir, name)).size,
  }));
  const {releaseProblems} = await import(
    pathToFileURL(join(root, 'scars/tools/release-checks.mjs')).href
  );
  let packagedManifest;
  try {
    packagedManifest = JSON.parse(
      readFileSync(join(dir, 'manifest.json'), 'utf8'),
    );
  } catch {
    // A missing or unreadable staged manifest fails the same checks below.
    packagedManifest = null;
  }
  const problems = [
    ...checkRelease({
      packagedManifest,
      tag,
      manifest: json('manifest.json'),
      packageJson: json('package.json'),
      versions: json('versions.json'),
      files,
    }),
    ...releaseProblems(root),
  ];
  for (const p of problems) console.error(`release check: ${p}`);
  if (problems.length === 0) {
    console.log(
      `release check: ${tag} ready (${files.map((f) => f.name).join(', ')})`,
    );
  }
  return problems.length === 0 ? 0 : 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  process.exitCode = await main(process.argv.slice(2));
}
