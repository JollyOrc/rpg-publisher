// RPG Publisher US-007 (M4 finding, 2026-12-11): the console stays quiet. typst.ts
// 0.7 hands `getModule()` straight to the wasm-bindgen loader, which warns
// "using deprecated parameters for the initialization function" for bare bytes.
// The real worker core in Node, a compile and a font-info request: no such
// warning. Its own file, because the loader initialises once per module graph.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {gzipSync} from 'node:zlib';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createWorkerCore} from '../../src/plugin/compiler/worker-core';

const root = process.cwd();
const gz = (path: string): string =>
  gzipSync(readFileSync(join(root, path))).toString('base64');

afterEach(() => vi.restoreAllMocks());

describe('US-007: the Typst compiler starts without a deprecation warning', () => {
  it('init, compile and font-info log no "deprecated parameters" warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out: {type: string; id?: string}[] = [];
    const core = createWorkerCore((m) => void out.push(m as {type: string}));
    await core.handle({
      type: 'init',
      id: 'i',
      compilerText: gz(
        'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
      ),
      fontTexts: [gz('tests/fixtures/fonts/DejaVuSansMono.ttf')],
    });
    await core.handle({type: 'compile', id: 'c', source: 'Hello'});
    await core.handle({type: 'font-info', id: 'f'});
    expect(out.map((o) => o.type)).toEqual(['ready', 'compiled', 'font-info-result']);
    const said = warn.mock.calls.map((c) => String(c[0]));
    expect(said.filter((s) => s.includes('deprecated parameters'))).toEqual([]);
  }, 60_000);
});
