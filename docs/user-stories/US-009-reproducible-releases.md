# US-009 — Reproducible, attested releases

**Status:** Done (1.1.0, 2026-12-12; #25–#28; Scorecard of 1.1.0: build reproduced, attestations verified) — the owner's five
decisions of 2026-12-11 are in the criteria

**As** the author **I want** every release built by GitHub from the tagged
commit, the same bytes on any machine, with GitHub's build attestations
**so that** the community directory's Scorecard can rebuild `main.js` from
the source and get the released file, and anyone can check where the
release files came from.

Issue: #13 (from the Scorecard of release 1.0.0, read 2026-12-11).
Tickets: #25, #26, #27, #28 (G3 2026-12-12).

## What the Scorecard says (release 1.0.0, read 2026-12-11)

- *Build output does not match the released main.js artifact* (medium):
  "Releases should be built directly from source via CI/CD with a committed
  lockfile."
- *Missing GitHub artifact attestations for release assets* (info):
  `main.js`, `styles.css`.
- *Release contains extra unsupported files* (info):
  `rpg-publisher-1.0.0.zip`, `SHA256SUMS`.

## What was measured (2026-12-11, macOS arm64, Node 26.12.0, npm 11.20.0)

- A fresh clone of tag `1.0.0` with `npm ci` and `npm run build` gives a
  `main.js` byte-equal to the release asset (SHA-256 `59c79ddd…`). The build
  is reproducible **on this machine**; no other machine was measured.
- The build embeds the Typst compiler, the renderer and seven fonts as gzip +
  base64 (`parts/book/build/embed.mjs`, `parts/cards/build/embed.mjs`,
  `gzipSync` from `node:zlib`, level 9). The gzip header's tenth byte names
  the operating system: `0x13` on macOS (measured). zlib's documented code
  for Unix/Linux is `0x03` (not measured on Linux). So a Linux rebuild
  differs in at least these 11 header bytes inside `main.js`.
- Not measured: whether Node's zlib gives the same compressed bytes on
  another Node version or another CPU (x64 against arm64).
- fflate 0.8.4 (MIT, pure JavaScript), `gzipSync(level 9, mtime 0)` on the
  compiler WASM (28,325,178 bytes): 11,068,415 bytes, header
  `1f8b0800000000000203`, the same bytes in two runs, decoded by the
  plugin's own path (`DecompressionStream('gzip')`) to the source bytes.
  `node:zlib` level 9: 10,733,195 bytes. fflate costs about 335 KB
  compressed, about 447 KB in `main.js`.
- The two parts' `build/release.mjs` write zips with `deflateRawSync` from
  `node:zlib` too: the same class (SCAR-017), if a zip stays in the release.
- Tool minimums (`engines`): eslint `^22.13 || >=24`, vitest
  `^22.12 || ^24 || >=26`; the highest common floor is Node 22.13; Node 26
  is the version measured.
- The Scorecard's own build environment (Node version, OS, CPU, command) is
  not published as far as found; not measured. Whether its check passes can
  only be seen after a release.

## Decided by the owner (2026-12-11)

1. **Compressor: fflate** (pure JavaScript, the same bytes everywhere;
   `main.js` about 0.45 MB larger, measured).
2. **Release files: only `main.js`, `manifest.json`, `styles.css`.** No zip,
   no `SHA256SUMS`; the attestations replace the checksums.
3. **The workflow makes a draft;** the owner publishes it on GitHub.
4. **Node 26.**
5. **After the dry run, release `1.0.1`** with this story and the README
   note of #14.
   *Amended 2026-12-12 (owner, "yes"):* the release is **`1.1.0`** from
   `main`, because `main` also carries US-008 (new features, a minor
   version by the versioning rule); its notes cover US-008, US-009 and #14.

## Who uses what this story changes (SCAR-027)

- `parts/book/build/embed.mjs` (`gzipBase64`): the shipped build
  (`build/build-plugin.mjs`) and the tests that build their own embedded
  texts with it (`tests/integration/merge.test.ts`,
  `tests/support/publish-rig.ts`, Book's `us-007-packaging`,
  `us-007-wasm-codec`, `us-007-default-fonts`). They call the helper, so
  they follow the change; `us-007-packaging` compares `main.js` with the
  helper's output and must stay green unchanged.
- `parts/cards/build/embed.mjs`: Cards' own build, not on the shipped path;
  changed too, so that one rule holds for both copies (SCAR-017).
- Cards' `scheme-font` and `glyph-check` tests gzip with `node:zlib` to
  make inputs for the decoder; any valid gzip is a valid input, so they
  stay.
- The release steps: `CLAUDE.md` names none today (agent rule: the
  project's release steps live there); 1.0.0 was released by hand. AC-7
  writes them.
- The parts' `build/release.mjs` (zip with `node:zlib`) are not used by the
  merged plugin's release; unchanged.

The owner approved separating the cross-platform comparison from the
release gate on 2026-12-14 so availability of a macOS runner does not delay
Linux verification and draft creation.

## Acceptance criteria

- **AC-1 The same bytes on any machine.** Every embedded text (compiler,
  renderer, seven fonts) is gzip from fflate, level 9, `mtime` 0, so its
  header is `1f 8b 08 00 00 00 00 00 02 03` on every machine. `main.js`
  built from one commit on `ubuntu-latest` and on `macos-latest` has one
  SHA-256. The separate build comparison workflow checks the hashes of
  `main.js` and `styles.css` on demand and after changes to dependencies,
  tooling or bundled assets on `main`. A difference fails that check.
- **AC-2 Same content.** Decoded through the plugin's own reader
  (`decodeWasm`), each embedded text equals its source file byte for byte
  (example: the compiler, 28,325,178 bytes, SHA-256 `1fc968438a67…`). The
  publish outputs of *Lantern Coast* are unchanged (the US-007 hash list).
  fflate is a dev dependency only: the esbuild metafile lists no fflate
  input (SCAR-036).
- **AC-3 Pinned tools.** `.nvmrc` holds `26`; `package.json` `engines.node`
  is `>=26`; the workflow reads `.nvmrc`; every install in the workflow is
  `npm ci` with the committed lockfile.
- **AC-4 Release workflow.** Pushing a tag `X.Y.Z` (no `v`) runs
  `.github/workflows/release.yml`: checkout with full history and the
  `scars` submodule; `npm ci`; the quality gate, stopping on any failure,
  its whole output kept as a workflow artefact; the Linux build; a check (`build/release-check.mjs`) that the tag is `X.Y.Z`, equals
  the `version` of `manifest.json` and of `package.json`, and has its
  `versions.json` entry, and that the release holds exactly the three files,
  none empty (amended at G2: `package.json` and "exactly");
  `actions/attest-build-provenance` for the three files; a **draft**
  release named `X.Y.Z` with exactly the three files and the text of
  `releases/vX.Y.Z.md`. Example: tag `1.0.1` with `manifest.json` at
  `1.0.0` ends red before any attestation or release.
- **AC-5 The gate stops the workflow.** Run once by hand on a throwaway
  branch with one deliberately failing test: the run ends red at the gate
  and makes no attestation and no release (SCAR-006). The run's link goes
  into the ticket.
- **AC-6 Tried before it is needed.** The workflow also runs by hand
  (`workflow_dispatch`): the Linux quality gate and build, no attestation
  and no release. The cross-platform comparison runs on its own. It runs once before the first
  tag, and its environment is written into the ticket against the local
  one: Node version, clone depth, submodule, token permissions, the
  longest test times (SCAR-045, SCAR-030).
- **AC-7 The release steps.** `CLAUDE.md` gets a section *Release*: local
  gate; release notes `releases/vX.Y.Z.md` and the `RELEASES.md` row;
  version in `manifest.json`, `package.json`, `versions.json`; one release
  commit (`git add` by name `&&` commit, `git show --stat` read); the tag
  and its push on the owner's word; the workflow; the owner publishes the
  draft; the published `main.js` is downloaded and its SHA-256 compared
  with a local build of the tag.
- **AC-8 The gate is green in CI.** The known baseline failure
  `parts/book/tests/tooling/us-000-test-build-version.test.ts` is fixed or
  marked `skip` with a linked issue before AC-4's first run (SCAR-006).
- **AC-9 Release 1.1.0** (was 1.0.1; amended 2026-12-12, decision 5). Made with the workflow after AC-5 and AC-6 passed:
  its `main.js` from the draft equals a local build of the tag (SHA-256),
  and the attestations verify with `gh attestation verify`. The Scorecard
  is read again after its rescan; what it then says is recorded in #13,
  whatever it is (the Scorecard's verdict is not a criterion: not in our
  hands).

## Known gaps (from G0), and where each went

- The baseline failure of Book's `us-000-test-build-version`: AC-8.
- Test time limits measured on this Mac; GitHub's runners are slower
  (SCAR-030): measured in AC-6's run.
- The Scorecard's build environment is not published; reports of false
  positives on attestations exist (Obsidian forum). Whether the Scorecard
  is satisfied is seen only after AC-9 (not measured, not a criterion).
