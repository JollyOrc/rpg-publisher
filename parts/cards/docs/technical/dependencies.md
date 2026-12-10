# Dependencies

Pinned exactly (no `^`), SCAR-042.

| Package | Version | Licence | Role |
|---|---|---|---|
| @myriaddreamin/typst.ts | 0.7.0 | Apache-2.0 | Typst in WebAssembly (Typst 0.14.2 inside) |
| @myriaddreamin/typst-ts-web-compiler | 0.7.0 | Apache-2.0 | the compiler WASM |
| @myriaddreamin/typst-ts-renderer | 0.7.0 | Apache-2.0 | the renderer WASM (loaded by typst.ts) |

| yaml | 2.9.1 | ISC | the front matter of a note (US-002) |
| markdown-it | 15.0.3 | MIT | the description of a note (US-002) |

`markdown-it` 15.0.3 lists `argparse` (PSF-2.0) as a dependency for its
command-line tool only; the plugin imports the library, not the tool. The
release bundle is checked through esbuild's metafile (SCAR-036); until then
this is an expectation, not a measurement. Its other dependencies (entities
BSD-2-Clause; linkify-it, mdurl, uc.micro, punycode.js MIT) are in
`THIRD_PARTY_NOTICES.md`.

Dev tools (also `@types/markdown-it` 14.2.0): eslint, typescript-eslint, prettier, typescript, vitest, esbuild,
`@types/node`, `obsidian` (types), pinned as in Obsidian2Typst.

**Measured 2026-11-12 (US-008 #13, `npm run build`, from the metafiles of the
plugin and the worker bundle):** 10 packages are bundled, all with an allowed
licence: the three `@myriaddreamin` packages (Apache-2.0; the renderer's glue
only, its WebAssembly is not embedded), entities (BSD-2-Clause), linkify-it,
markdown-it, mdurl, punycode.js, uc.micro (MIT), yaml (ISC). `argparse` is
**not** in the bundle (the build refuses it). `main.js` is 15.6 MB (16 308 950
bytes; estimate was 16 MB).

SCAR-042: the first artefact, the spike build 0.1.0-m01.1, has `main.js`
SHA-256 `68b2ba772948c43728ff82b710f37b886a8049ba8eb270bf269e541a49d77787`; the
checksum is recorded again at each dependency change. Measurements of the Typst packages:
`spike-typst.md`.

## Code adapted from Obsidian2Typst

Same author, MIT licence. Kept as copies (plugin review 2026-12-02, owner's
decision D2 of 2026-12-03): a shared package would couple the two plugins'
releases. A fix in one copy is checked against the other by hand. Source
commit = the Obsidian2Typst version each copy matches best (fewest changed
lines) among the commits before the copy date; lines = changed lines
(`diff`, added plus removed) against that version and against
Obsidian2Typst at `d942dcb` (2026-12-03), measured 2026-12-03.

| File here | Obsidian2Typst file | Source commit | Copied | Lines vs source | Lines vs 2026-12-03 |
|---|---|---|---|---|---|
| `src/plugin/compiler/worker.ts` | `src/plugin/compiler/worker.ts` | `af88af1` (2026-10-27) | 2026-11-12 | 3 | 3 |
| `src/plugin/compiler/start-worker.ts` | `src/plugin/compiler/start-worker.ts` | `af88af1` | 2026-11-12 | 12 | 12 |
| `src/plugin/compiler/wasm-codec.ts` | `src/plugin/compiler/wasm-codec.ts` | `af88af1` | 2026-11-12 | 27 | 34 |
| `src/plugin/compiler/worker-core.ts` | `src/plugin/compiler/worker-core.ts` | `af88af1` | 2026-11-12 | 132 (cut down) | 425 (drifted on purpose) |
| `src/embedded.d.ts` | `src/embedded.d.ts` | `af88af1` | 2026-11-12 | 20 | 20 |
| `src/plugin/disk-writer.ts` | `src/plugin/disk-writer.ts` | `af88af1` | 2026-11-11 | 40 | 49 |
| `build/embed.mjs` | `build/embed.mjs` | `af88af1` | 2026-11-12 | 10 | 10 |
| `build/build-plugin.mjs` | `build/build-plugin.mjs` | `af88af1` | 2026-11-12 | 83 | 97 |
| `tests/support/pdf/inflate.ts` | `src/core/pdf/inflate.ts` | `2166575` (2026-11-07) | 2026-11-11 | 2 (header) | 2 |
| `tests/support/pdf/reader.ts` | `src/core/pdf/reader.ts` | `8042777` (2026-11-09) | 2026-11-11 | 2 (header) | 2 |
| `tests/support/pdf/text.ts` | `src/core/pdf/text.ts` | `d343e44` (2026-11-07) | 2026-11-11 | 2 (header) | 4 |

Line counts are before the provenance lines of 2026-12-03 were added.

The release-readiness check (`build/release-checks.mjs`, adapted from
Obsidian2Typst `d92e726` on 2026-11-12, 22 lines apart) was replaced on
2026-12-03 by the shared copy `build/shared/release-checks.mjs` of scars'
`tools/release-checks.mjs` (#62): one master, byte-identical copies in both
plugins, compared by hash in the maintainer's environment check.

