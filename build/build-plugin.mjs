// #1 (US-002 AC-7): one build for the three parts. Based on Obsidian2Typst's
// build/build-plugin.mjs (the compiler WASM, worker and fonts embedded as
// text, so the plugin folder needs only main.js, manifest.json, styles.css),
// with Game Card Creator's licence check of everything bundled (SCAR-036) and
// the Vault Compiler's yaml licence banner. #4 (US-002 AC-1, AC-2): one
// compiler WASM, one worker (src/plugin/compiler/worker.ts, serving both
// parts) and one copy of each font file; each part's `embedded:` imports keep
// their names and resolve to these shared modules, and each part gets its
// own font set, in its own order (Book: DejaVu Sans Mono, Libertinus Serif;
// Cards: Libertinus Serif, RPGAwesome).
import {build} from 'esbuild';
import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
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

/** The font folder of each part's set (as each old plugin embedded it). */
const FONT_DIRS = {
  book: join(root, 'parts/book/assets/fonts'),
  cards: join(root, 'parts/cards/assets/fonts'),
};

/** The .otf/.ttf names of a folder, sorted (the order each old build used). */
const fontNames = (dir) =>
  readdirSync(dir)
    .filter((n) => /\.(otf|ttf)$/.test(n))
    .sort();

/**
 * US-002 AC-2: the union of the font files, one text per name; a name found
 * in both folders must be the same bytes (else the build stops: one of the
 * parts would get the other's font).
 */
export function fontUnion() {
  const files = new Map();
  for (const dir of Object.values(FONT_DIRS))
    for (const name of fontNames(dir)) {
      const bytes = new Uint8Array(readFileSync(join(dir, name)));
      const seen = files.get(name);
      if (seen !== undefined && !isDeepStrictEqual(seen, bytes))
        throw new Error(`Font ${name} differs between the parts`);
      files.set(name, bytes);
    }
  return files;
}

/**
 * US-002 AC-2: the font files `part` embeds, in its order (the sorted names
 * of its old folder, as its old build had them), with the bytes the build
 * embeds for them.
 */
export function fontSet(part) {
  const union = fontUnion();
  return fontNames(FONT_DIRS[part]).map((name) => ({
    name,
    bytes: union.get(name),
  }));
}

async function worker(banner) {
  const r = await build({
    entryPoints: [join(root, 'src/plugin/compiler/worker.ts')],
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
  const shared = await worker('// rpg-publisher-worker');
  const fonts = {};
  for (const [name, bytes] of fontUnion()) fonts[name] = gzipBase64(bytes);
  cached = {
    texts: {
      'compiler-wasm': gzipBase64(new Uint8Array(readFileSync(COMPILER_WASM))),
      'renderer-wasm': gzipBase64(new Uint8Array(readFileSync(RENDERER_WASM))),
      'worker-source': shared.text,
    },
    fonts,
    workerMetafiles: [shared.metafile],
  };
  return cached;
}

/**
 * US-002 AC-1: the shared module an `embedded:` import of `part` resolves
 * to. The same path for both parts means esbuild includes it once.
 */
export const EMBEDDED_PATHS = {
  book: {
    'compiler-wasm': 'text/compiler-wasm',
    'renderer-wasm': 'text/renderer-wasm',
    'worker-source': 'text/worker-source',
    'default-fonts': 'fonts/book',
  },
  cards: {
    'compiler-wasm': 'text/compiler-wasm',
    'worker-source': 'text/worker-source',
    fonts: 'fonts/cards',
  },
};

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
    // A font set imports its files as `embedded-font:<name>`.
    b.onResolve({filter: /^embedded-font:/}, (args) => ({
      path: `font/${args.path.slice('embedded-font:'.length)}`,
      namespace: 'embedded',
    }));
    b.onResolve({filter: /^embedded:/}, (args) => {
      const part = partOf(args.importer);
      const key = args.path.slice('embedded:'.length);
      const path = EMBEDDED_PATHS[part][key];
      if (path === undefined)
        throw new Error(`embedded:${key} is not provided for the ${part} part`);
      return {path, namespace: 'embedded'};
    });
    b.onLoad({filter: /.*/, namespace: 'embedded'}, async (args) => {
      const sets = await embeddedSets();
      const [kind, name] = args.path.split('/');
      if (kind === 'fonts') {
        // US-002 AC-2: the part's own set, each file a shared module.
        const names = fontNames(FONT_DIRS[name]);
        return {
          contents: [
            ...names.map(
              (n, i) =>
                `import f${i} from ${JSON.stringify(`embedded-font:${n}`)};`,
            ),
            `export default [${names.map((_, i) => `f${i}`).join(', ')}];`,
          ].join('\n'),
          loader: 'js',
          resolveDir: root,
        };
      }
      const value = kind === 'font' ? sets.fonts[name] : sets.texts[name];
      // Never embed `undefined`: a part would start without its compiler.
      if (typeof value !== 'string' || value === '')
        throw new Error(`embedded module ${args.path} has no content`);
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

/**
 * US-024 AC-6: the cells still without evidence, for which a validation
 * candidate can be made. A verified cell needs none: the Community build
 * offers it.
 */
const OPEN_NATIVE_CELLS = [
  'darwin-x64',
  'win32-x64',
  'win32-arm64',
  'linux-x64',
  'linux-arm64',
];

/** Builds main.js (and styles.css beside it); throws on a licence that is not allowed. */
export async function buildPlugin({
  outfile,
  logLevel = 'info',
  internalNativeCell,
}) {
  if (
    internalNativeCell !== undefined &&
    !OPEN_NATIVE_CELLS.includes(internalNativeCell)
  ) {
    throw new Error('Unsupported internal Native validation cell');
  }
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
    define: {
      RPGP_INTERNAL_NATIVE_CELL:
        internalNativeCell === undefined
          ? 'undefined'
          : JSON.stringify(internalNativeCell),
    },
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
