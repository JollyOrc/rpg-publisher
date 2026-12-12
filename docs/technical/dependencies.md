# Dependencies

Pinned exactly (no `^`), SCAR-042. The union of the three parts' packages;
every version was already the same in all three (checked 2026-12-10).

| Package | Version | Licence | Used by |
|---|---|---|---|
| @myriaddreamin/typst.ts, typst-ts-web-compiler, typst-ts-renderer | 0.7.0 | Apache-2.0 | Book, Cards (Typst 0.14.2) |
| markdown-it | 15.0.3 | MIT | Book, Cards |
| markdown-it-footnote, markdown-it-mark | 4.0.0 | MIT | Book |
| markdown-it-task-lists | 2.1.1 | ISC | Book |
| yaml | 2.9.1 | ISC | all parts, publish |

Dev: `@eslint/js` 10.0.1, eslint 10.16.0, typescript-eslint 8.74.0,
prettier 3.9.10, typescript 5.9.3, vitest 5.0.5, esbuild 0.28.2,
`@types/node` 22.20.5, `@types/markdown-it` 14.2.0, obsidian 1.14.4 (types),
globals 17.13.0, fflate 0.8.4 (MIT; build time only: the two `embed.mjs`
helpers gzip the embedded texts with it, the same bytes on any machine,
US-009 #25; not bundled into `main.js`).

## Sources of the parts (#1, 2026-12-10)

| Part | Repository | Commit | Release it contains |
|---|---|---|---|
| Compile | ObsidianVaultCompiler | `c67655a` | 0.30.0 (tag `0.30.0` = `e371d9b`; after it only the scars pointer) |
| Book | Obsidian2Typst | `07144da` | 0.27.2 (tag = `89f2109`; after it: manual check M49, scars pointer) |
| Cards | GameCardCreator | `50f75cd` | 0.7.0 (tag = `f3ecd13`) + #59 (eslint/typescript-eslint), #60–#62 (internal: tests, error helper, release check), scars pointers |

Copied with `git archive HEAD` (tracked files only; the old repositories keep
their history). Proof: every file's git blob hash equals the source's.

**Measured 2026-12-10 (#1, `npm run build`):** 13 packages bundled, all
allowed (Apache-2.0 ×3, BSD-2-Clause, ISC ×2, MIT ×7). `main.js` 34,674,061
bytes (33.1 MB) with **two** compilers (Book and Cards each embed theirs
until #4; the target is ≤ 19,364,590 bytes, US-002 AC-1).
