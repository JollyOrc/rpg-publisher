// US-009 AC-1, AC-2 (#13): the embedded texts are the same bytes on any
// machine. Both copies of the helper (Book's, which the build uses, and
// Cards', SCAR-017) are held to one rule.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {gzipBase64 as bookGzip} from '../../parts/book/build/embed.mjs';
import {decodeWasm} from '../../parts/book/src/plugin/compiler/wasm-codec';

const root = process.cwd();
const FONT = join(root, 'parts/book/assets/fonts/LibertinusSerif-Regular.otf');
const font = new Uint8Array(readFileSync(FONT));

/**
 * US-009 AC-1: fflate 0.8.4, `gzipSync(level 9, mtime 0)` of
 * LibertinusSerif-Regular.otf (337,132 bytes) is 260,856 bytes with this
 * SHA-256 (measured 2026-12-11). `node:zlib` with its header's OS byte set to
 * 0x03 gives other bytes (measured), so the pin tells the rule from its rival.
 */
const PIN = '00ae709004838af9a7c32fbdbf64072e800ff9fb468ce64b13190952fb7f3cb8';

/** The fixed gzip header: magic, deflate, no flags, mtime 0, level 9, OS 3. */
const HEADER = [0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x02, 0x03];

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const bytesOf = (text: string) => new Uint8Array(Buffer.from(text, 'base64'));

/** The helper's output for FONT, computed in a fresh Node process. */
function inFreshProcess(helper: string): string {
  const script = [
    `import {readFileSync} from 'node:fs';`,
    `import {createHash} from 'node:crypto';`,
    `const {gzipBase64} = await import(${JSON.stringify(helper)});`,
    `const t = gzipBase64(new Uint8Array(readFileSync(${JSON.stringify(FONT)})));`,
    `console.log(createHash('sha256').update(Buffer.from(t, 'base64')).digest('hex'));`,
  ].join('\n');
  return execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    encoding: 'utf8',
  }).trim();
}

// Cards' copy has no type declarations; it is loaded by path and typed here.
const cardsGzip = (
  (await import(join(root, 'parts/cards/build/embed.mjs'))) as {
    gzipBase64: (bytes: Uint8Array) => string;
  }
).gzipBase64;

const HELPERS = [
  {part: 'Book', gzip: bookGzip, file: 'parts/book/build/embed.mjs'},
  {part: 'Cards', gzip: cardsGzip, file: 'parts/cards/build/embed.mjs'},
];

describe('US-009 AC-1: the same bytes on any machine', () => {
  for (const {part, gzip, file} of HELPERS) {
    it(`${part}'s helper writes the fixed header, OS byte 0x03`, () => {
      expect([...bytesOf(gzip(font)).subarray(0, 10)]).toEqual(HEADER);
    });

    it(`${part}'s helper gives the pinned bytes (fflate, level 9, mtime 0)`, () => {
      const out = bytesOf(gzip(font));
      expect(out.length).toBe(260_856);
      expect(sha(out)).toBe(PIN);
    });

    it(`${part}'s helper gives the same bytes in two fresh processes`, () => {
      const helper = join(root, file);
      const first = inFreshProcess(helper);
      const second = inFreshProcess(helper);
      expect(first).toBe(PIN);
      expect(second).toBe(first);
    });
  }

  it('neither helper uses node:zlib any more', () => {
    for (const {file} of HELPERS) {
      const code = readFileSync(join(root, file), 'utf8');
      expect(code).not.toMatch(/from\s+['"](node:)?zlib['"]/);
    }
  });
});

describe('US-009 AC-2: same content', () => {
  it("the plugin's own reader decodes the helper's text to the source bytes", async () => {
    const decoded = await decodeWasm(bookGzip(font));
    expect(decoded.length).toBe(font.length);
    expect(sha(decoded)).toBe(sha(font));
  });
});
