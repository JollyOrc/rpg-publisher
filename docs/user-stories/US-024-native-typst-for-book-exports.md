# US-024 — Native Typst for Book exports

**Status** · Built for Macs with Apple silicon, checked with M30 on 2026-12-24, released in 1.6.0 (2026-12-25). Windows, Linux and Intel Macs deferred. [Bug #120](https://github.com/JollyOrc/rpg-publisher/issues/120)

**As** a Book author exporting a large illustrated document, **I want** to use an installed native Typst compiler, **so that** the Book PDF can exceed the memory ceiling of the bundled WebAssembly compiler.

## Acceptance criteria

### AC-1 · Opt in on this computer

Book settings show **Bundled Typst** and **Native Typst**. Bundled is the default for new and existing installations, imports of older settings, and another computer opening a synced vault. Configure Native by explicitly selecting an executable on this computer and testing it. Persist the choice and path in Obsidian's machine-local storage for this vault. Presets, notes, synced plugin settings and imported settings supply no executable path.

Test reports the version or a specific error beside the current selection. Changing the path clears the previous result. If Test for path A finishes after the user selects path B, it leaves path B's status alone. The picker and Test are keyboard operable. Cancel in the picker leaves the previous selection. A book export snapshots the mode and tested executable when that artefact starts. Switching modes while a run is in progress takes effect at the next artefact. After Obsidian restarts with Bundled stored, Native is offered again only after a new successful Test; a stored Native choice stays selected (decision by Christian, 2026-12-24).

### AC-2 · Validate the executable

The first supported native version is Typst **0.14.2**, matching the bundled compiler measured with `sys.version`. Test and Book start both invoke the selected file with the separate argument `--version`. Accept the stock version report `typst 0.14.2 (b33de9de)` and the same version with no build suffix. Report an unsupported version such as `typst 0.15.1`, unrecognised output, missing/unreadable file, directory, permission failure or timeout with the selected path and corrective action. A Native request fails with that diagnostic if the environment changes. It never silently switches engines. A failed check at Book start shows a notice only: no report and no file are written, and the previous PDF stays (decision by Christian, 2026-12-24).

Classify paths using the running OS's rules. The executable is read and invoked, never used as an output location.

| Input | Result |
|---|---|
| Blank or whitespace, `typst`, `bin/typst`, `~/bin/typst` | Refuse before invoking any process. |
| `/usr/local/bin/typst`, `/Users/ana/Proof tools/Élan/typst` on macOS/Linux | Check the selected file and run the version check. |
| `C:\Proof tools\Élan\typst.exe`, `C:/Proof tools/Élan/typst.exe` on Windows | Check the selected file and run the version check. |
| `C:typst.exe`, `\bin\typst.exe` on Windows | Refuse drive-relative or root-relative paths. |
| `\\proof-server\Tools\typst.exe` on Windows | Refuse network paths in the first release. |
| A drive root, `/usr/local/bin/`, or a path whose segments include `..` | Refuse before invocation. |
| A selected local symlink to Typst | Resolve the target for checks and invocation. Refuse an unavailable target or a path invalid under these rules. |
| A note, preset, output PDF, or Windows `.cmd` or `.bat` file | Refuse non-executables and shell wrappers. |

Spawn the selected path directly, without a shell or executable lookup on PATH. Pass paths, options and query selectors as separate arguments. The input path `Élan & coast/Book draft.typ` is one argument.

### AC-3 · Use the same Book export flow

Both **Export current note** and each **Book** artefact in **Publish Game** use the selected backend through the existing Book runner. The same runner decides image fitting and its fallback, keep regions, balanced columns, footnotes, encounter sheet, and PDF finishing. It retains the current pause of preview while Book exports and the existing per-export lock. Preview, Cards and font inventory use the bundled service.

With an invented book containing an embedded chapter, place the sentence “The lantern stays lit.”, one map with a caption, a two-level bookmark path `Coast Watch → Signal Tower`, a footnote and a kept block near a page boundary. For each engine verify the sentence, map, bookmark destinations, order of footnote mark and text, and keep placement in the resulting PDFs. Exercise a facing-page preset and a single-page preset, verify the expected PDF viewer preference, and verify that the encounter-sheet PDF opens and contains its fixture headings. Open the written Typst source independently in pinned Typst with the staged template, fonts and assets. Report unexpected pagination or other content differences with the affected pages. Matching counts alone do not prove parity.

### AC-4 · Isolate the job and report the stage

Each Native export has a private working directory for its request source, template, assets and fonts. Use only its validated relative asset paths and set the CLI project root there. Reject paths that resolve outside it, including absolute asset paths, parent traversal and symlink escapes. A path under `proof-job-copy` is outside `proof-job`. Use the same font bytes as the bundled run. Exclude both system fonts and CLI-embedded fonts. Explicit arguments and a controlled environment prevent a caller's Typst font, package or root variables from overriding the job.

Compile the PDF and read labelled layout facts for the same input. Feed those facts through the existing normalisation used by the bundled worker. A nonzero exit, process crash, no PDF, invalid JSON, failed layout query or timeout reports the engine, version when known, stage and available diagnostic. For `Invalid page.typ:1:13: error: expected expression`, retain that location and append the mapped Markdown location when the existing line map contains it. Successful and failed Book diagnostics identify the selected engine and version. Keep the existing rules for warnings and previous successful outputs.

For an export whose UI exposes Cancel, cancel the active child, wait for it to exit, start no subsequent pass, and write no later output. The existing Publish Game between-artefact cancellation remains available. Private work directories are cleaned up on success, failure and cancellation. The same code never deletes the chosen compiler, source-vault files, or another run's work directory.

### AC-5 · Keep native Book runs offline

RPG Publisher never installs or updates Typst. Both `compile` and `query` use private package and cache directories and a per-process network configuration that refuses package fetches. In a synthetic check, a literal missing `@preview` import and one constructed at runtime both fail with an actionable diagnostic, load no remote code, and write no package to cache. Exercise inherited proxy and bypass variables. Normal local imports still compile. Verify the pinned executable's actual behaviour on each supported platform. A proxy for this version is a compiler configuration, not an operating-system sandbox for arbitrary programs. If the offline boundary cannot be demonstrated, do not enable Native on that platform. State the external executable, local file access, and package behaviour in the README.

### AC-6 · Validate and release

One Community plugin release ships `main.js`, `manifest.json` and `styles.css`. Document installation through the official Typst distribution and selecting the executable for each platform. Publish only verified OS and architecture combinations. The first release offers Native on macOS / Apple Silicon only; Windows, Linux and Intel Macs stay on Bundled until M30 has run there (decision by Christian, 2026-12-24). Each offered combination has a mandatory job in the release workflow at the released commit; the release does not start if one is missing, skipped or failed. The acceptance run covers the two Book routes, both engines, a known PDF and its final Typst source, diagnostics, paths with spaces and Unicode, the offline miss, and live cancellation where offered. Record the OS, architecture, Typst version, reader and result. Run the existing release gate with native Typst absent as well as the separate native platform jobs.

The [#120](https://github.com/JollyOrc/rpg-publisher/issues/120) real-document check uses the private, verified failed-build snapshot on the affected Mac and runs through the actual Obsidian Book export. Record PDF size, pages, bookmarks, wall time, process peak memory if available, layout warnings and affected diagram placement. Evidence from the snapshot stays local. Only measurements go in the public issue.

## G1 evidence and limits

- The exact failed source and staged assets reproduced the bundled WebAssembly trap headlessly. Native Typst completed the existing Book runner with the same original artwork in 173 seconds and a peak process RSS of 4.21 GiB. Layout warnings remained. The result establishes feasibility on Apple Silicon and leaves the Obsidian entry-point check open.
- In the G1 synthetic process probe, Node 26.15.0 on Apple Silicon launched a copy of native Typst 0.14.2 from an absolute Unicode path with spaces. Compile and query of the local synthetic document completed, short diagnostics preserved `Invalid page.typ:1:13`, and the running compile exited on SIGTERM in 0.153 seconds. An existing output was preserved. This exercised the native process contract outside Obsidian.
- In the G0 loopback probe on the same platform, stock 0.14.2 compile and query attempted to fetch an uncached computed package import only through the configured rejecting proxy. Nothing was forwarded or cached. Windows and Linux remain unverified. The literal, computed and bypass cases are automated since #121; the desktop replay is in M30.
- Obsidian desktop verification had not run at G1. It ran on 2026-12-24 on macOS / Apple Silicon; the results are in [M30](../technical/manual-checks/M30.md).
- Single-process reuse of a compiled document to reduce time spent on repeated layout queries is a follow-up. This story sets no compile time or peak memory target.

## References

[Typst 0.14.2](https://github.com/typst/typst/releases/tag/v0.14.2) · [Typst package resolution](https://typst.app/blog/2023/package-manager/) · [Obsidian developer policies](https://docs.obsidian.md/community-directory/developer-policies) · [Obsidian plugin release files](https://docs.obsidian.md/plugins/releasing/submit-plugin)
