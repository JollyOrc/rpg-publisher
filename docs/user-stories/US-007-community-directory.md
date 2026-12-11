# US-007 — Ready for the community directory

**Status:** Done (release 1.0.0, 2026-12-11; G1 2026-12-11) — the three open points decided by the owner 2026-12-11

**As** the author **I want** RPG Publisher to meet Obsidian's plugin
guidelines and its automatic review **so that** it can be listed in the
community directory (community.obsidian.md) and installed from inside
Obsidian.

The owner's decisions (2026-12-11): the version stays `0.1.0` until this
story is done, then the release is `1.0.0`; a debug switch for logging; the
Vault API wherever the guidelines prefer it; the other fixes as proposed
(inline styles, README disclosures).

## What the review sees (measured 2026-12-11)

Obsidian's own lint rules (`eslint-plugin-obsidianmd` 0.6.0, recommended
config, the scanner's ignores approximated) over `src/` and the three parts'
`src/`: **196 messages**, about 125 errors and 70 warnings. Four shell files
were not linted (not in the root `tsconfig.json`), so the true count is
higher. Largest groups: `prefer-create-el` 51 (warning), type-checked
TypeScript rules about 110 (`no-unnecessary-type-assertion` 35,
`unbound-method` 18, `no-unsafe-*` 41, `no-base-to-string` 13), Obsidian
rules about 30 (console logging 3, inline styles 2, popout-window timers and
`document` 12, hard-coded `.obsidian` 3, `fetch` 1, `revealLeaf` above
`minAppVersion` 1, deprecated `setWarning` 2, `prompt()` 1, settings
definitions 3).

## Acceptance criteria

- **AC-1 Lint like the review.** `npm run lint:obsidian` runs
  `eslint-plugin-obsidianmd`'s recommended config over the plugin's own
  sources (shell and the three parts, tests and build scripts left out as
  the scanner leaves them out) and over `manifest.json`, `package.json` and
  `LICENSE`. It reports **0 errors**. Each remaining warning is either fixed
  or listed in `docs/technical/architecture.md` with its reason. The script
  is part of the quality gate. `main.js` is unchanged by adding it
  (SCAR-042).
- **AC-2 Debug switch.** Settings → RPG Publisher has a toggle *Debug
  logging*, off by default, under a heading *Advanced*. Off: the developer
  console shows nothing from RPG Publisher but errors. On: the Book
  preview's diagnostic lines appear as before, prefixed `[rpg-publisher]`.
  Imported settings keep it off.
- **AC-3 No inline styles.** No code sets `element.style.*`, `cssText` or
  static `setCssStyles`. Sizes that depend on the page (the preview's
  aspect ratio) go through a CSS custom property set with `setCssProps`;
  the rest are CSS classes in `styles.css`.
- **AC-4 The Vault API.** Inside the vault, outside the config folder, every
  read, write, existence check and stat goes through the Vault API
  (`getFileByPath`, `read`/`cachedRead`, `readBinary`, `create`,
  `process`, `modify`, `TFile.stat`). The adapter stays only where the
  Vault API cannot reach: files in the config folder (the old plugins'
  `data.json`, the debug info, Cards' settings backup) and the vault's path
  on disk (`FileSystemAdapter#getBasePath`, checked with `instanceof`
  instead of a cast). Node's `fs` writes only outside the vault (release
  folders, exports to a folder outside the vault). The config folder is
  `Vault#configDir`, never `.obsidian`. Each remaining adapter or `fs` use
  is listed with its reason in `architecture.md`.
- **AC-5 Network.** The map font is read with `requestUrl`, not `fetch`.
- **AC-6 README disclosures.** The README says, in a section *Privacy and
  files*: the plugin writes files outside the vault (release folders and
  any export or card folder the user chooses); it downloads nothing except
  font files that the user's own CSS points to, when a map is compiled; no
  telemetry, no ads, no account, no payment; desktop only; the bundle is
  large because it carries the Typst compiler and fonts.
- **AC-7 Nothing else changes.** Books, cards, compiled text and publish
  runs give the same output as before: the test suites stay green, and one
  publish of *Lantern Coast* gives byte-identical PDFs and compiled text to
  the run before the change (fixed dates). The owner's vault views and one
  real publish are the last check (manual check M4).
- **AC-8 The release.** After AC-1 to AC-7, version `1.0.0` (package,
  manifest, `versions.json`, release notes), then the owner submits on
  community.obsidian.md. Findings of the automatic review become `1.0.1`.

## Decided at G1 (owner, 2026-12-11)

- **AC-9 minAppVersion.** `minAppVersion` becomes `1.7.2` (`revealLeaf`);
  `versions.json` maps each release to it; `no-unsupported-api` reports
  nothing.
- **AC-10 Settings search.** `getSettingDefinitions` is left out; the three
  `prefer-setting-definitions` warnings are listed in `architecture.md`.
- **AC-11 No browser dialogs.** Compile's `prompt()` becomes an Obsidian
  modal with the same question, default and Cancel; Enter confirms
  (SCAR-013), Escape cancels.
- **AC-12 The preset folder is named after RPG Publisher** (amendment,
  owner 2026-12-11: "yes, do that"). Book's default presets folder is
  `RPG Publisher/presets`. The first start keeps Obsidian2Typst's folder
  where a vault used it: the import takes `presetsFolder` from
  Obsidian2Typst's data.json; when that file has no such key (Obsidian2Typst
  wrote it only after a change), cannot be read or is missing, and the vault
  holds `Obsidian2Typst/presets`, Book uses that folder and the import notice
  ends `Book presets stay in Obsidian2Typst/presets.` Examples: a new vault →
  `RPG Publisher/presets` with the two built-in presets; a vault with
  `Obsidian2Typst/presets` and no old data.json → that folder; an old
  data.json naming `Layout/My presets` → that folder. RPG Publisher's own
  saved setting is never changed.
