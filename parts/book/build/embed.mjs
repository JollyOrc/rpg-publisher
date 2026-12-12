// US-007 AC-12: build-time helpers that put the compiler into main.js.
// US-009 AC-1 (#25): fflate, not node:zlib, so the bytes do not depend on
// the machine (node:zlib writes the OS into the gzip header).
import {Buffer} from 'node:buffer';
import {gzipSync} from 'fflate';

/**
 * US-009 | AC-1, AC-2: gzip of `bytes`, as base64 without line breaks.
 *
 * fflate `gzipSync`, level 9, `mtime` 0: the header is always
 * `1f 8b 08 00 00 00 00 00 02 03` (no name, no time, OS byte 0x03), and the
 * same bytes give the same text on every machine and Node version (pure
 * JavaScript). Decoded by `decodeWasm` (src/plugin/compiler/wasm-codec.ts)
 * through `DecompressionStream('gzip')`. Build-time only: fflate is a dev
 * dependency and is not bundled into main.js.
 */
export function gzipBase64(bytes) {
  return Buffer.from(gzipSync(bytes, {level: 9, mtime: 0})).toString('base64');
}
