// #1 (US-002 AC-7): one build for the three parts. Based on Obsidian2Typst's
// build/build-plugin.mjs (the compiler WASM, worker and fonts embedded as
// text, so the plugin folder needs only main.js, manifest.json, styles.css),
// with Game Card Creator's licence check of everything bundled (SCAR-036) and
// the Vault Compiler's yaml licence banner. Until #4 the Book and Cards parts
// each embed their own compiler: an `embedded:` import is answered from the
// set of the part it is imported from.
import {build} from 'esbuild';
import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {builtinModules} from 'node:module';
import {join, sep} from 'node:path';
import {gzipBase64} from '../parts/book/build/embed.mjs';
import {
  bundledPackages,
  checkLicences,
  licenceReport,
  packageDirs,
} from '../parts/cards/build/licences.mjs';

const root = join(import.meta.dirname, '..');
const nm = (p) => join(root, 'node_modules', p);
const COMPILER_WASM = nm(
  '@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
);
const RENDERER_WASM = nm(
  '@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm',
);

/** Every .otf/.ttf of a folder, sorted by name, as gzip+base64 text. */
const fonts = (dir) =>
  readdirSync(dir)
    .filter((n) => /\.(otf|ttf)$/.test(n))
    .sort()
    .map((n) => gzipBase64(new Uint8Array(readFileSync(join(dir, n)))));

async function worker(part, banner) {
  const r = await build({
    entryPoints: [join(root, 'parts', part, 'src/plugin/compiler/worker.ts')],
    bundle: true,
    write: false,
    metafile: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    banner: {js: banner},
    legalComments: 'none',
    logLevel: 'warning',
  });
  return {text: r.outputFiles[0].text, metafile: r.metafile};
}

/** The embedded texts per part, computed once (gzip of the fonts takes seconds). */
let cached;
async function embeddedSets() {
  if (cached) return cached;
  const [bookWorker, cardsWorker] = await Promise.all([
    worker('book', '// o2t-worker'),
    worker('cards', '// gcc-worker'),
  ]);
  const compiler = gzipBase64(new Uint8Array(readFileSync(COMPILER_WASM)));
  cached = {
    book: {
      'compiler-wasm': compiler,
      'renderer-wasm': gzipBase64(new Uint8Array(readFileSync(RENDERER_WASM))),
      'worker-source': bookWorker.text,
      'default-fonts': fonts(join(root, 'parts/book/assets/fonts')),
    },
    cards: {
      'compiler-wasm': compiler,
      fonts: fonts(join(root, 'parts/cards/assets/fonts')),
      'worker-source': cardsWorker.text,
    },
    workerMetafiles: [bookWorker.metafile, cardsWorker.metafile],
  };
  return cached;
}

/** The part an importing file belongs to, from its path. */
export function partOf(importer) {
  const m = importer
    .split(sep)
    .join('/')
    .match(/\/parts\/(book|cards)\//);
  if (!m)
    throw new Error(
      `embedded: import outside the Book and Cards parts: ${importer}`,
    );
  return m[1];
}

const embeddedModules = {
  name: 'embedded',
  setup(b) {
    b.onResolve({filter: /^embedded:/}, (args) => ({
      path: `${partOf(args.importer)}/${args.path.slice('embedded:'.length)}`,
      namespace: 'embedded',
    }));
    b.onLoad({filter: /.*/, namespace: 'embedded'}, async (args) => {
      const [part, key] = args.path.split('/');
      const value = (await embeddedSets())[part][key];
      if (value === undefined)
        throw new Error(`embedded:${key} is not provided for the ${part} part`);
      return {
        contents: `export default ${JSON.stringify(value)};`,
        loader: 'js',
      };
    });
  },
};

const yamlBanner = () =>
  `/*\nThis plugin bundles yaml 2.9.1 (https://github.com/eemeli/yaml), ISC licence:\n\n${readFileSync(nm('yaml/LICENSE'), 'utf8').trim()}\n*/`;

function readPackage(dir) {
  try {
    return JSON.parse(readFileSync(join(root, dir, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
}

/** styles.css: the three parts' styles, one after the other, then the shell's (#3). */
export function writeStyles(outfile) {
  const parts = [
    ['Compile', 'parts/compile/plugin/styles.css'],
    ['Book', 'parts/book/styles.css'],
    ['Cards', 'parts/cards/styles.css'],
    ['Shell', 'src/plugin/styles.css'],
  ];
  writeFileSync(
    outfile,
    parts
      .map(
        ([name, p]) =>
          `/* ${name} (${p}) */\n${readFileSync(join(root, p), 'utf8').trim()}\n`,
      )
      .join('\n'),
  );
}

/** Builds main.js (and styles.css beside it); throws on a licence that is not allowed. */
export async function buildPlugin({outfile, logLevel = 'info'}) {
  const result = await build({
    entryPoints: [join(root, 'src/plugin/main.ts')],
    outfile,
    bundle: true,
    metafile: true,
    format: 'cjs',
    platform: 'node',
    target: 'es2022',
    sourcemap: false,
    minify: false,
    logLevel,
    banner: {js: yamlBanner()},
    plugins: [embeddedModules],
    external: [
      'obsidian',
      'electron',
      '@codemirror/*',
      '@lezer/*',
      ...builtinModules,
      ...builtinModules.map((m) => `node:${m}`),
    ],
  });
  writeStyles(join(outfile, '..', 'styles.css'));
  const {workerMetafiles} = await embeddedSets();
  const metas = [result.metafile, ...workerMetafiles];
  const dirs = new Map();
  for (const meta of metas)
    for (const [name, dir] of packageDirs(meta)) dirs.set(name, dir);
  const names = [...new Set(metas.flatMap((m) => bundledPackages(m)))].sort();
  const report = licenceReport(names, (name) => readPackage(dirs.get(name)));
  const problems = checkLicences(report);
  if (problems.length > 0)
    throw new Error(`The bundle is not allowed:\n- ${problems.join('\n- ')}`);
  return {report, size: statSync(outfile).size};
}
