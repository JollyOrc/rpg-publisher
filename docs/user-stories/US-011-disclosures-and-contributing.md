# US-011 — What the plugin does, said plainly; a contributing guide

**Status:** Done (2026-12-12; #34; not released yet: the README reaches the community page and the Scorecard with the next release, read into #18 then).

**As** someone deciding whether to install RPG Publisher **I want** the
README to explain every behaviour the community directory's Scorecard
flags **so that** I can tell that none of it hides anything. **As** someone
who wants to help **I want** a short contributing guide.

Issue: #18; ticket: #34 (from the Scorecard of release 1.0.0; still listed for 1.1.1,
read 2026-12-12).

## What the Scorecard says (release 1.1.1, read 2026-12-12)

Info rows, no file locations given: *Plugin references unrecognized WASM
files*; *Dynamic Code Execution* (`eval()` or `new Function()`); *Code uses
runtime base64 encode or decode calls*; *Number of network request calls*;
*Vault Enumeration*; *Clipboard Access*. Medium: *Direct Filesystem Access*
(Node's `fs`). Hygiene: *Missing contributing guide*.

## What was measured (2026-12-12, at 017747e / 898e8b5)

- **WASM:** two modules, both embedded in `main.js` as gzip + base64 and
  never downloaded: the Typst compiler `typst_ts_web_compiler_bg.wasm`
  (`@myriaddreamin/typst-ts-web-compiler` 0.7.0) and the page renderer
  `typst_ts_renderer_bg.wasm` (`@myriaddreamin/typst-ts-renderer` 0.7.0),
  both Apache-2.0, from the typst.ts project
  (github.com/Myriad-Dreamin/typst.ts). Book and Cards each decode them
  (`compiler/wasm-codec.ts` in both; Cards' copy is in use, not dead).
- **`new Function`:** 9 times in `main.js`, 0 times in RPG Publisher's own
  sources (`src`, `parts/*/src`). All 9 are in typst.ts's generated
  wasm-bindgen glue (`new Function(getStringFromWasm0(…))`) and its
  `import()` escape (`new Function("m", "return import(m)")`). `eval(`: 0.
- **Base64:** own code: Book's and Cards' `wasm-codec.ts` (`atob`, the
  embedded WASM and fonts); Compile's `textmapper.ts` (`btoa`, data URLs
  for map images and for the downloaded font).
- **Network:** own code: one call, `requestUrl` in Compile's
  `textmapper.ts` (the font download the README already names). The bundle
  also holds `fetch(` 4 times and `XMLHttpRequest` 2 times, in typst.ts's
  loaders; they run only when given a URL. RPG Publisher hands them bytes
  (`init({module_or_path: bytes})`, Book's `worker-core.ts` and
  `preview/renderer.ts`), so they do not run (code read; not measured at
  run time).
- **Vault enumeration** (`getFiles`, `getMarkdownFiles`): Publish Game's
  note list (`src/plugin/publish/command.ts`), Compile's link and image
  resolver and its change check (`resolver.ts`, `main.ts`), Book's vault
  lookup (`obsidian/vault-access.ts`), Cards' note list and run dialog.
  Paths only, used on the computer.
- **Clipboard:** written only (*Copy debug info*, four places), never read.
- **`fs`:** Node's `fs` in Publish Game, Book's and Cards' disk writers,
  Compile's export: the writes outside the vault the README already names.
- **No `CONTRIBUTING.md`.**

## Acceptance criteria

- **AC-1 WASM.** README *Privacy and files* gets a bullet naming both
  modules with project, package, version 0.7.0, licence Apache-2.0, that
  they are embedded in `main.js` and run only on the computer.
- **AC-2 Dynamic code.** A bullet: the Scorecard's `new Function` comes
  from the Typst compiler's generated glue code, not from RPG Publisher's
  own code; nothing is loaded from elsewhere and run.
- **AC-3 Base64.** A bullet: base64 is used to unpack the embedded
  compiler and fonts, and to put images into maps; it hides nothing.
- **AC-4 Network.** The network bullet adds: this font download is the
  plugin's only network call; the compiler's own download code is never
  used, because the plugin hands it the embedded files.
- **AC-5 Vault enumeration.** A bullet: it lists the vault's files to find
  the game note's linked notes and images, and to offer notes and images
  in its dialogs; the list stays on the computer.
- **AC-6 Clipboard and `fs`.** The *Copy debug info* sentence says the
  clipboard is only written, never read; the outside-the-vault bullet
  says this uses Node's file system access, which is why the plugin is
  desktop only.
- **AC-7 Contributing guide.** `CONTRIBUTING.md` at the root, linked from
  *Support and source*: issues welcome (bug: steps, versions, *Copy debug
  info*); a change starts as an issue; how to build and test (`npm ci`,
  `npm run build`, the gate commands as in `CLAUDE.md`); how work is done
  (story → tests → tickets → code, `docs/user-stories/`); only invented
  data in tests and examples, never a real vault.
- **AC-8 The claims stay true.** A test fails when RPG Publisher's own
  sources gain a `new Function` or `eval(`, a network call other than the
  one `requestUrl`, or a clipboard read; and when a command named in
  `CONTRIBUTING.md` is not a script in `package.json`.
- **AC-9 Nothing else changes.** `main.js` is byte-equal before and after
  (only Markdown and a test change).

Effect on the community page: with the next release (the Scorecard reads
the release commit).

## Who uses what this story changes (SCAR-027)

`README.md` is shown on GitHub and on the community page (SCAR-046: check
both renderings of the new bullets after the release). Prettier checks
both files (`npm run lint`).

## Not in scope

The settings-search APIs (#16), CSS features (#17), the size note (#14).
