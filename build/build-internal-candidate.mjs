// US-024 (#122) AC-6: the internal Native validation candidate. It is the
// ordinary plugin build plus one compile-time constant that opens Native Typst
// for one named OS and architecture that has no evidence yet. Nothing here runs in the
// Community release (`esbuild.config.mjs` never passes a cell), and the
// release check compares the shipped `main.js` with a build made without one.
// Usage: node build/build-internal-candidate.mjs <output folder> <cell>
// e.g. `node build/build-internal-candidate.mjs /tmp/candidate win32-x64`.
import {createHash} from 'node:crypto';
import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import process from 'node:process';
import {buildPlugin} from './build-plugin.mjs';

const [folder, cell] = process.argv.slice(2);
if (folder === undefined || cell === undefined) {
  throw new Error('Usage: build-internal-candidate.mjs <folder> <cell>');
}
const out = resolve(folder);
mkdirSync(out, {recursive: true});
const {size} = await buildPlugin({
  outfile: join(out, 'main.js'),
  internalNativeCell: cell,
  logLevel: 'warning',
});
copyFileSync(
  join(import.meta.dirname, '..', 'manifest.json'),
  join(out, 'manifest.json'),
);
const files = ['main.js', 'manifest.json', 'styles.css'];
const sums = files
  .map(
    (name) =>
      `${createHash('sha256')
        .update(readFileSync(join(out, name)))
        .digest('hex')}  ${name}`,
  )
  .join('\n');
writeFileSync(join(out, 'SHA256SUMS'), `${sums}\n`);
console.log(`Internal candidate for ${cell}: main.js ${size} bytes\n${sums}`);
