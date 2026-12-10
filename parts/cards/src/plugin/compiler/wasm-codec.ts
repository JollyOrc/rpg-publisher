// US-008 AC-2, AC-13: the embedded compiler and fonts are gzip + base64 text and
// are decoded in the compile worker (worker-core.ts), never on the main thread.
// Adapted from Obsidian2Typst's wasm-codec.ts (same author, MIT licence).
// Source: Obsidian2Typst `af88af1` (2026-10-27), copied 2026-11-12; kept as a copy, fixes synced
// by hand (docs/technical/dependencies.md, "Code adapted from Obsidian2Typst").

/**
 * US-008 | AC-2, AC-13: Decodes gzip + base64 text to the original bytes.
 *
 * Refuses text that is not base64 with an error naming base64 (a build fault
 * must be loud, never an empty compiler).
 */
export async function decodeWasm(text: string): Promise<Uint8Array> {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text)) {
    throw new Error('The embedded data is not valid base64');
  }
  const binary = atob(text);
  const packed = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) packed[i] = binary.charCodeAt(i);
  const stream = new Blob([packed])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
