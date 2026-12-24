// US-024 AC-4 (#122): the Book report names the bundled Typst version that
// the bundled compiler itself reports at run time (`sys.version`), asked by
// the worker through its own small source after a Book compile.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import type {CompileRequest} from '../../src/core/compile';
import {createTypstCompiler, type WorkerLike} from '../../src/plugin/compiler';
import {NATIVE_TYPST_VERSION} from '../../src/plugin/compiler/native-book';
import {ENGINE_VERSION_FILE} from '../../src/plugin/compiler/worker-core';
import {LoopbackWorker, ScriptedWorker} from '../support/fake-worker';
import {bundledFontFile} from '../support/fonts';

const wasm = new Uint8Array(
  readFileSync(
    join(
      process.cwd(),
      'node_modules/@myriaddreamin/typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm',
    ),
  ),
);
const fonts = ['LibertinusSerif-Regular.otf'].map(bundledFontFile);
const GOOD = '#set page(width: 100pt, height: 100pt)\nLantern Coast watch.\n';
const BAD = '#let broken = (\nLantern Coast watch.\n';

const request = (
  source: string,
  files: Record<string, Uint8Array> = {},
): CompileRequest => ({file: 'Coast Watch.typ', source, files, fonts});

const real = (
  editAnswer?: (answer: unknown) => unknown,
  seen?: Record<string, unknown>[],
) =>
  createTypstCompiler({
    createWorker: () => {
      const worker = new LoopbackWorker(undefined, editAnswer);
      if (seen !== undefined) {
        const post = worker.postMessage.bind(worker);
        worker.postMessage = (message: unknown) => {
          seen.push(message as Record<string, unknown>);
          post(message);
        };
      }
      return worker;
    },
    compilerWasm: async () => wasm,
  });

describe('US-024 AC-4: the bundled version comes from the bundled compiler', () => {
  it('a Book session compile reports the compiler version', async () => {
    const session = real().session();
    const result = await session.compile(request(GOOD));
    session.end();
    expect(result.ok).toBe(true);
    expect(result.engineVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('a Typst error still carries the version', async () => {
    const session = real().session();
    const result = await session.compile(request(BAD));
    session.end();
    expect(result).toMatchObject({ok: false, kind: 'typst'});
    expect(result.engineVersion).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('does not ask the preview or Cards compile (no session)', async () => {
    const seen: Record<string, unknown>[] = [];
    const result = await real(undefined, seen).compile(request(GOOD));
    expect(result.ok).toBe(true);
    expect(result.engineVersion).toBeUndefined();
    expect(seen.some((m) => m.engineVersion === true)).toBe(false);
  });

  /** The PDF without what Typst derives from the clock (dates, ids). */
  const stable = (pdf: Uint8Array): string =>
    Buffer.from(pdf)
      .toString('latin1')
      .replace(/D:\d{14}Z/g, 'D')
      .replace(/\d{4}-\d\d-\d\dT[\d:]+\+00:00/g, 'T')
      .replace(/[A-Za-z0-9+/]{22}==/g, 'ID');

  it('leaves the PDF, the facts and a later compile unchanged', async () => {
    const asked = real().session();
    const first = await asked.compile(request(GOOD));
    const again = await asked.compile(request(GOOD));
    asked.end();
    const plain = await real().compile(request(GOOD));
    if (!first.ok || !again.ok || !plain.ok) throw new Error('compile failed');
    const {pdf: pdfAsked, ...factsAsked} = first;
    const {pdf: pdfAgain, ...factsAgain} = again;
    const {pdf: pdfPlain, ...factsPlain} = plain;
    expect(stable(pdfAsked)).toBe(stable(pdfPlain));
    expect(stable(pdfAgain)).toBe(stable(pdfPlain));
    expect(factsAsked).toEqual({
      ...factsPlain,
      engineVersion: expect.any(String),
    });
    expect(factsAgain).toEqual({
      ...factsPlain,
      engineVersion: expect.any(String),
    });
  });

  it('never reads or changes the book source: it is its own source', async () => {
    const seen: Record<string, unknown>[] = [];
    const session = real(undefined, seen).session();
    const result = await session.compile(request(GOOD));
    session.end();
    expect(result.ok).toBe(true);
    const compile = seen.find((m) => m.type === 'compile');
    expect(compile).toMatchObject({source: GOOD, file: 'Coast Watch.typ'});
    expect(ENGINE_VERSION_FILE).toMatch(/^\/\.o2t-engine\//);
  });

  it('a book file at the version path gives no version, never a failure', async () => {
    const session = real().session();
    const result = await session.compile(
      request(GOOD, {
        '.o2t-engine/version.typ': new TextEncoder().encode(
          '#metadata("1.1.1") <o2t-engine-version>',
        ),
      }),
    );
    session.end();
    expect(result.ok).toBe(true);
    expect(result.engineVersion).toBeUndefined();
  });

  it('a wrong or missing answer gives no version and no failure', async () => {
    for (const wrong of [undefined, 7, '', 'not a version', null]) {
      const worker = (): WorkerLike =>
        new ScriptedWorker((message, w) => {
          if (message.type === 'init') w.emit({type: 'ready', id: message.id});
          if (message.type === 'compile') {
            w.emit({
              type: 'compiled',
              id: message.id,
              pdf: new ArrayBuffer(4),
              engineVersion: wrong,
            });
          }
        });
      const session = createTypstCompiler({
        createWorker: worker,
        compilerWasm: async () => wasm,
      }).session();
      const result = await session.compile(request(GOOD));
      session.end();
      expect(result.ok).toBe(true);
      expect(result.engineVersion).toBeUndefined();
    }
  });

  it('a compiler that crashes gives a failure without a version', async () => {
    const session = createTypstCompiler({
      createWorker: () =>
        new ScriptedWorker((message, w) => {
          if (message.type === 'init') w.emit({type: 'ready', id: message.id});
          else w.fail('compiler crashed');
        }),
      compilerWasm: async () => wasm,
    }).session();
    const result = await session.compile(request(GOOD));
    session.end();
    expect(result.ok).toBe(false);
    expect(result.engineVersion).toBeUndefined();
  });

  it('an injected different version is the one reported (not a constant)', async () => {
    const session = real((answer) =>
      typeof answer === 'object' && answer !== null && 'engineVersion' in answer
        ? {...answer, engineVersion: '9.8.7'}
        : answer,
    ).session();
    const result = await session.compile(request(GOOD));
    session.end();
    expect(result.engineVersion).toBe('9.8.7');
  });

  it('the bundled compiler is the version the Native service is validated against', async () => {
    const session = real().session();
    const result = await session.compile(request(GOOD));
    session.end();
    expect(
      result.engineVersion,
      `The bundled Typst is now ${result.engineVersion ?? '(no answer)'}, ` +
        `but NATIVE_TYPST_VERSION is ${NATIVE_TYPST_VERSION}. Revalidate the ` +
        'Native Typst service (native-book.ts), the Native matrix cells, the ' +
        'checked-in Native evidence and the M30 manual check against the new ' +
        'version, then update NATIVE_TYPST_VERSION.',
    ).toBe(NATIVE_TYPST_VERSION);
  });
});
