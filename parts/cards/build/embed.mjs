// US-008 AC-2: build-time helper that puts binary assets into main.js as text.
// Adapted from Obsidian2Typst's build/embed.mjs (same author, MIT licence).
// Source: Obsidian2Typst `af88af1` (2026-10-27), copied 2026-11-12; kept as a copy, fixes synced
// by hand (docs/technical/dependencies.md, "Code adapted from Obsidian2Typst").
// US-009 AC-1 (#25): the same rule as Book's copy (SCAR-017): fflate, not node:zlib.
import {Buffer} from 'node:buffer';
import {gzipSync} from 'fflate';

/**
 * US-008 | AC-2, US-009 | AC-1: gzip of `bytes`, as base64 without line breaks.
 *
 * fflate `gzipSync`, level 9, `mtime` 0: the header is always
 * `1f 8b 08 00 00 00 00 00 02 03` (no name, no time, OS byte 0x03), and the
 * same bytes give the same text on every machine. The text is decoded by
 * `decodeWasm` (src/plugin/compiler/wasm-codec.ts) on first use. Build-time
 * only: fflate is a dev dependency.
 */
export function gzipBase64(bytes) {
  return Buffer.from(gzipSync(bytes, {level: 9, mtime: 0})).toString('base64');
}
