# US-012 · Settings inventory for AC-10

Baseline 60bf5a8. Compare against the running build at G4. Entries below
are expected destinations, not results. For every row check the visible
label, search result, current value and one changed value after reopening.
For repeated labels check the section and the exact field that changed.
The last column shows editors on the feature’s native page.
Names in parentheses identify the underlying field.

Sources are Compile's SETTINGS_SECTIONS, Book's TAB_LAYOUT and PANEL_LAYOUT,
Cards' FIELDS and sectionOf, and the shell's settings-tab.ts.

| Destination | Row or action | Inside the sub-page |
|---|---|---|
| RPG Publisher | Help, Copy debug info, About with version and import record | — |
| Compile | startingFile, outputFolder, outputFile | — |
| Compile → Maps | enableTextMapper, mapFont, tidyMapLabels | — |
| Compile → Headings | normaliseHeadings | — |
| Compile → Entry data | entryMarkerKeys, entryExcludeKeys, entryAssetKeys, expectCompiledFolders, detailMarkerKeys, encounterCalloutType | — |
| Book → Presets | Preset list | — |
| Book → Page | Page setup | Trim size, Trim width (mm), Trim height (mm), Top margin (mm), Bottom margin (mm), Inside margin (mm), Outside margin (mm), Bleed (mm), Slug (mm), Facing pages, Gutter (mm), Column gap (mm) |
| Book → Page | Page numbers | — |
| Book → Page | Running header | Running header level |
| Book → Page | Page breaks | Break before H1, Break before H2, Break before H3, Break before H4, Break before H5, Break before H6 |
| Book → Text | Fonts | Font folder, Default font, Body font, Body size (pt), Heading font, Heading size (pt), Caption font, Caption size (pt), Code font, Code size (pt) |
| Book → Text | Heading numbering | — |
| Book → Text | Highlight colour | — |
| Book → Text | Page numbers in links | Link page level, Link page word |
| Book → Text | Footnotes for external links | — |
| Book → Text | Template file | — |
| Book → Book | Book parts | First chapter, Colophon heading, Back notes heading |
| Book → Book | Roman folios in the front matter | — |
| Book → Book | Signatures | Pages per signature |
| Book → Book | Contents | Contents depth, Contents title, Contents page numbers, Contents dot leaders |
| Book → Book | Image fit | Smallest image size, Image kinds |
| Book → Book | Print resolution | Minimum print resolution |
| Book → Export | Strict mode | — |
| Book → Export | Presets folder | — |
| Book → Export | Warnings note folder | — |
| Cards → Output | Output — Output folder (outputFolder) | — |
| Cards → Note properties | Skill notes — Tags property (skill.tagsProperty), Timing property (skill.timingProperty), Timing label (skill.timingLabel), Kind property (skill.kindProperty), Kind label (skill.kindLabel), Requires property (skill.requiresProperty), Requires label (skill.requiresLabel) | — |
| Cards → Note properties | Spell notes — Tags property (spell.tagsProperty) | — |
| Cards → Note properties | Creature notes — Instincts heading (creature.instinctsHeading), Actions heading (creature.actionsHeading), Signs heading (creature.signsHeading) | — |
| Cards → Note properties | Scheme note — Scheme note (schemeNote) | — |
| Cards → Page and text size | Sheet — Card width (sheet.cardWidth), Card height (sheet.cardHeight), Margin (sheet.margin), Gap (sheet.gap), Cut marks (sheet.cutMarks), Bleed (sheet.bleed) | — |
| Cards → Page and text size | Text size — Largest size (skill.maxSize), Smallest size (skill.minSize), Size step (skill.sizeStep) | — |
| Cards → Titles | Skill titles — Equal title bars (skill.equalTitles) | Title size (skill.titleSize), Smallest title size (skill.minTitleSize) |
| Cards → Titles | Spell titles — Equal title bars (spell.equalTitles) | Title size (spell.titleSize), Smallest title size (spell.minTitleSize) |
| Cards → Titles | Creature titles — Equal title bars (creature.equalTitles) | Title size (creature.titleSize), Smallest title size (creature.minTitleSize) |
| Cards → Which note is which card | Ordered rules, add, folder suggestion, kind, delete | — |
| Publish | Publish folder, Vault copy folder, Ask before replacing a release or vault copy | — |
| Publish | Release book name, Release cards name, Vault copy book name, Vault copy cards name, each with placeholders, example and Reset to default | — |
| Advanced | Debug logging | — |

## Additional checks by destination

- Compile keeps the folder picker, resolved path and each section reset.
- Book keeps grouped presets, active and invalid indicators, New, Use and
  details with Duplicate, Rename and Delete. Keep existing confirmations.
  Reset Page, Text and Book separately. The style panel shares those three
  sections and holds Cover. Cover appears only in PANEL_LAYOUT at baseline.
- Cards keeps Choose folder, Ready / Not ready, the first problem, grid and
  scheme lines, warnings and conditional fields. Reset Note properties,
  Page and text size and Titles separately. Never reset Output or rules.
- Follow More options twice from each command dialog. Check the destination
  after switching parts. Check keyboard navigation and Escape in confirmations.

## 2026-12-12 · Verification at #39

The combined-index test in `tests/integration/us-012-settings.test.ts`
loads all three real parts into the registered shell. Its reviewed snapshot
covers the names, parent paths and order within each group above, including
a preset, a folder rule, conditional sizes and reset actions. About is
descriptive. Readiness, grid and scheme are live feedback. The indexed
names alone cannot prove desktop search, focus or persistence.

Compared with 60bf5a8, the Compile layout, Book layout, row data, preset
details and reset rules, and Cards fields, sections, commit, rules and
status helpers are unchanged. The part suites exercise real editor callbacks.
The diagram of former gear destinations above now reflects the native Maps
page. Running header and Page numbers in links each have their switch
inside the named Book page. Preset actions still open from the preset row.

| Surface | Desktop evidence | Final retest |
|---|---|---|
| Publish and Advanced | M7 passed, including invalid input, preview, reset, close and restart | M11 steps 1, 5 |
| Compile | M8 passed, including output and cancelled reset | M11 steps 2, 6 |
| Cards | M9 passed, including rule edits, warnings and scoped title reset | M11 steps 3, 6 |
| Book and style panel | M10 step 1 failed, M10b passed all six after the index fix | M11 steps 4, 6 with normal font timing |

The desktop runs cover the named scenarios. A desktop edit of every
individual field has not been recorded. See [M11](manual-checks/M11.md)
for the completed combined check and bundle comparison.
