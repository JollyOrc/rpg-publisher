// #1: the old suites expect, inside each part, what they had in their own
// repository: node_modules/ (they open the compiler WASM and obsidian.d.ts
// by path) and scars/ (the release-check tests compare with its master).
// Both must be real folders — Obsidian2Typst's published-files walk reads a
// link to a folder as a file (EISDIR). So node_modules/ is a folder of links,
// one per package of the root node_modules, and scars/ a copy of the root
// submodule's files. Both are git-ignored; run after every npm install
// (postinstall) and after a scars update.
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import {join, relative} from 'node:path';

const root = join(import.meta.dirname, '..');
const rootModules = join(root, 'node_modules');
for (const dir of ['parts/compile/plugin', 'parts/book', 'parts/cards']) {
  const nm = join(root, dir, 'node_modules');
  if (lstatSync(nm, {throwIfNoEntry: false})?.isSymbolicLink()) rmSync(nm);
  mkdirSync(nm, {recursive: true});
  for (const name of readdirSync(rootModules)) {
    if (name.startsWith('.')) continue;
    const link = join(nm, name);
    if (!existsSync(link) && !lstatSync(link, {throwIfNoEntry: false}))
      symlinkSync(relative(nm, join(rootModules, name)), link);
  }
  // The Vault Compiler's repository root is parts/compile (its code in plugin/).
  const scars = join(
    root,
    dir === 'parts/compile/plugin' ? 'parts/compile' : dir,
    'scars',
  );
  rmSync(scars, {recursive: true, force: true});
  cpSync(join(root, 'scars'), scars, {
    recursive: true,
    filter: (s) => !s.endsWith('/.git') && !s.includes('/.git/'),
  });
}
console.log('parts linked: node_modules (links per package), scars (copy)');
