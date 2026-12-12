// US-009 AC-1, AC-2 (#13): what the real build embeds, and that two builds in
// two fresh processes give one main.js. The builds run into temporary
// folders, never into the repository's main.js.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {buildPlugin, fontUnion} from '../../build/build-plugin.mjs';
import {decodeWasm} from '../../parts/book/src/plugin/compiler/wasm-codec';

const root = process.cwd();
const nm = (p: string) => join(root, 'node_modules', p);
const SOURCES: Record<string, string> = {
  'text/compiler-wasm': nm(
    '@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
  ),
  'text/renderer-wasm': nm(
    '@myriaddreamin/typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm',
  ),
};
const HEADER = [0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x02, 0x03];
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');

const tmp = mkdtempSync(join(tmpdir(), 'rpgp-us009-'));
let js = '';
let bundled: string[] = [];
beforeAll(async () => {
  const outfile = join(tmp, 'main.js');
  const {report} = await buildPlugin({outfile, logLevel: 'silent'});
  bundled = (report as {name: string}[]).map((r) => r.name);
  js = readFileSync(outfile, 'utf8');
}, 180_000);
afterAll(() => rmSync(tmp, {recursive: true, force: true}));

/** Every `// embedded:<kind>/<name>` text of main.js that is gzip + base64. */
function embeddedTexts(): {key: string; text: string}[] {
  const re =
    /\/\/ embedded:([a-z]+\/[^\s]+)\s*\nvar \w+ = "([A-Za-z0-9+/=]+)"/g;
  return [...js.matchAll(re)]
    .map((m) => ({key: m[1] ?? '', text: m[2] ?? ''}))
    .filter(({text}) => text.startsWith('H4sI')); // base64 of 1f 8b 08
}

/** Builds main.js in a fresh Node process; returns its SHA-256. */
function buildInFreshProcess(dir: string): string {
  const outfile = join(dir, 'main.js');
  const script = [
    `const {buildPlugin} = await import(${JSON.stringify(join(root, 'build/build-plugin.mjs'))});`,
    `await buildPlugin({outfile: ${JSON.stringify(outfile)}, logLevel: 'silent'});`,
  ].join('\n');
  execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: root,
    stdio: 'pipe',
  });
  return sha(new Uint8Array(readFileSync(outfile)));
}

// Measured 2026-12-11 on the reference, this file alone: 16.9 s in all, of
// which the two fresh builds 11.0 s and the decode of every text 0.3 s. The
// limit leaves room for a loaded machine and GitHub's runners (SCAR-030).
describe(
  'US-009 AC-1, AC-2: the embedded texts of the real build',
  {timeout: 300_000},
  () => {
    it('AC-1: every embedded gzip text has the fixed header; the count is the compiler, the renderer and every font', () => {
      const texts = embeddedTexts();
      expect(texts.length).toBe(2 + fontUnion().size);
      for (const {key, text} of texts) {
        const head = [
          ...Buffer.from(text.slice(0, 16), 'base64').subarray(0, 10),
        ];
        expect({key, head}).toEqual({key, head: HEADER});
      }
    });

    it("AC-2: each embedded text decodes through the plugin's reader to its source file", async () => {
      const fonts = fontUnion();
      const texts = embeddedTexts();
      for (const {key, text} of texts) {
        const path = SOURCES[key];
        const source = key.startsWith('font/')
          ? fonts.get(key.slice('font/'.length))
          : path === undefined
            ? undefined
            : new Uint8Array(readFileSync(path));
        expect(source, key).toBeDefined();
        const decoded = await decodeWasm(text);
        expect({key, sha: sha(decoded)}).toEqual({key, sha: sha(source!)});
      }
    });

    it('AC-2: fflate is a build tool only; the licence report lists no fflate', () => {
      expect(bundled.length).toBeGreaterThan(0);
      expect(bundled).not.toContain('fflate');
    });

    it('AC-1: two builds in two fresh processes give one main.js', () => {
      const a = mkdtempSync(join(tmp, 'a-'));
      const b = mkdtempSync(join(tmp, 'b-'));
      expect(buildInFreshProcess(b)).toBe(buildInFreshProcess(a));
    });
  },
);
