// RPG Publisher US-007 (M4 finding, 2026-12-11): the console stays quiet. typst.ts
// 0.7 hands `getModule()` straight to the wasm-bindgen loader, which warns
// "using deprecated parameters for the initialization function" for bare bytes.
// The real worker core in Node, a compile and a font-info request: no such
// warning. Its own file, because the loader initialises once per module graph.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createWorkerCore} from '../../src/plugin/compiler/worker-core';

const root = process.cwd();
const bytes = (path: string): ArrayBuffer => {
  const b = readFileSync(join(root, path));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

afterEach(() => vi.restoreAllMocks());

describe('US-007: the Typst compiler starts without a deprecation warning', () => {
  it('init, compile and font-info log no "deprecated parameters" warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out: {type: string; id?: string}[] = [];
    const core = createWorkerCore((m) => void out.push(m as {type: string}));
    const font = bytes('assets/fonts/DejaVuSansMono.ttf');
    await core.handle({
      type: 'init',
      id: 'i',
      compilerWasm: bytes(
        'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
      ),
      fonts: [font],
    });
    await core.handle({type: 'compile', id: 'c', file: '/main.typ', source: 'Hello', files: []});
    await core.handle({type: 'font-info', id: 'f', fonts: [font]});
    expect(out.map((o) => o.type)).toEqual(['ready', 'compiled', 'font-info-result']);
    const said = warn.mock.calls.map((c) => String(c[0]));
    expect(said.filter((s) => s.includes('deprecated parameters'))).toEqual([]);
  }, 60_000);
});
