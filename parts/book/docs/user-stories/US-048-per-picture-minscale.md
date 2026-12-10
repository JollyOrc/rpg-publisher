# US-048 — Per-picture minScale: named kinds (`kind <name>`, preset `images.kinds`) and the `min N%` override

**Status:** Done (0.22.0, 2026-12-04; M40 + book run passed 2026-12-04)
**Introduced:** 0.22.0
**Implemented:** 0.22.0 (#211–#215)
**Supersedes:** — (extends US-028 AC-1/AC-2 and US-031/US-032 image fit; amends the
warning texts of US-047 AC-1/AC-5 to name the picture's effective min)

---

## Story

**As a** book author whose pictures have different jobs — a diagram that must
stay legible, a flavour illustration that may shrink a lot,
**I want** to set the smallest size per picture, by a named kind in the preset
or an override in the reference itself,
**so that** one global `minScale` does not force every picture to the same
floor, and the fit warnings tell me the floor that actually applied.

Source: the owner's decisions of 2026-12-03 (R1-1 … R3-24, kept in the owner's
private notes, story B2) and the G0 of 2026-12-04 (`docs/state/30_scar_checks.md`).
Every name and number below is invented.

Terms used here:
- **Effective min** — the smallest scale that applies to one picture: its own
  `min N%` override, else its kind's value in `images.kinds`, else the preset's
  minScale (`images.minScale` for flow pictures, `entries.image.minScale` for
  entry illustrations).
- **Reference forms** — the embed `![[file|…]]` and the markdown image
  `![alt](file)`; both split their text on `|`.

---

## Acceptance criteria

### The override and the kind in the reference

- **AC-1 (override syntax, both reference forms, R1-6):** In
  `![[flow.png|min 40%|a map]]` and `![a map](flow.png|min 40%)`-style alt
  text, the piece `min N%` sets that picture's effective min to N. Accepted:
  `min 40%`, `min 40`, `min40%` (whitespace flexible, N a whole number 10 to
  100). Anything else — `min`, `min 5%`, `min 101%`, `minx`, `minimum 40%` —
  is not an override and stays caption as today. Example: with
  `images.minScale: 70`, `![[flow.png|min 40%]]` shrinks to 40 % before it
  floats; `![[flow.png|min 105%]]` is a caption, the picture uses 70 %.

- **AC-2 (kind syntax, R2-16):** The piece `kind <name>` (e.g.
  `![[flow.png|kind diagram]]`) sets the picture's kind. Name rules as in
  AC-3; an undefined name warns (AC-7). `kind` and `min` on one picture: the
  override wins, no warning (R1-8). Example:
  `![[flow.png|kind diagram|min 40%]]` uses 40 %; `![[flow.png|min 40%|kind diagram]]`
  the same.

- **AC-3 (the kinds list, R2-17, R3-21):** The preset group `images.kinds`
  maps kind names to whole numbers 10 to 100, shared by flow and entry
  pictures, editable in the settings tab beside the `minScale` fields:
  ```yaml
  images:
    minScale: 70
    kinds:
      diagram: 90
      flavour: 40
  ```
  Names are letters, digits, hyphens, case-insensitive (`Diagram` =
  `diagram`); any other name, or a value outside 10–100, is a settings error
  naming the path (`images.kinds.<name>`), as for a bad `minScale`. An empty
  or missing `kinds` means no kinds defined.

- **AC-4 (precedence, R1-7):** Effective min = own `min N%` → kind's value →
  preset minScale (`images.minScale` / `entries.image.minScale`). The fit
  decision shrinks the picture only down to its effective min: with
  `images.minScale: 70` and `kind flavour` at 40, a `kind flavour` picture
  shrinks to 40 % before floating; a `kind diagram` picture only to 90 %.

- **AC-5 (records carry the effective min, SCAR-039):** The `<o2t-fit-decision>`
  and entry-end records carry `min` = the picture's **effective** min (whole %)
  and `kind` (the kind name as written, or none). The settle loop reads only
  its named fields (`settle.ts`), so the new fields do not change settling; a
  record from an older engine without them behaves as today.

### The warnings

- **AC-6 (the "needs N %" sentence names the effective min, G0 Q2, amends
  US-047 AC-1/AC-5):** When the picture has its own `min N%` or a kind, the
  second sentence names that picture's floor: `It needs 52 % to fit there;
  minScale for this picture is 40 %.` Without them it stays as US-047 wrote
  it: `… minScale for this run is 70 %.` Both forms appear in
  `IMAGE_FLOATED`, `IMAGE_MOVED` and the entry `ENTRY_OVERFLOW` texts
  (`emit/image.ts`, `entries/report.ts`). Under 10 the US-047 AC-2 sentence is
  unchanged.

- **AC-7 (undefined kind warns, R1-5, G0 Q3):** A `kind <name>` with no
  `<name>` in `images.kinds` warns with the new code `IMAGE_KIND_UNDEFINED`:
  `Image "flow.png" names kind "diagramm", which is not defined in
  images.kinds (defined: diagram, flavour); using the preset minScale 70 %.`
  (no kinds defined: `… not defined in images.kinds (no kinds defined); …`).
  The picture uses the preset minScale. The code is documented in
  `docs/technical/warning-codes.md` and `manual/warnings.md` (R3-24); strict
  mode reports it but never stops, as the other image warnings.

### Where the pieces are read

- **AC-8 (entry illustrations, G0 Q4):** The illustration line of an entry
  block (`spread-landscape`, `page-landscape`, `full-image`, …) is parsed as
  an image reference, so `min N%` / `kind <name>` work there too, with
  `entries.image.minScale` as the fallback min and the same precedence
  (AC-4). Example: an entry block whose illustration line reads
  `![[spider.png|kind flavour]]` with `entries.image.minScale: 70` and
  `flavour: 40` shrinks the run-on illustration to 40 % before running on;
  the `ENTRY_OVERFLOW` text then reads `… minScale for this picture is 40 %.`

- **AC-9 (non-picture contexts, R2-18):** `min`/`kind` pieces on a picture
  where minScale does not apply (tables, cover, footnotes, links, headings)
  are dropped from the caption, have no effect and give no warning. Example:
  a table cell's image with `|min 40%` renders as today, caption without the
  piece.

- **AC-10 (captions stay clean):** A recognized `min N%` / `kind <name>` piece
  never appears in the caption; unrecognized pieces stay caption as today.
  Example: `![[flow.png|min 40%|a map of the vale]]` captions `a map of the
  vale`; `![[flow.png|minimum 40%|a map]]` captions `minimum 40%|a map` (as
  today, unrecognized).

### Semantics kept from the fit

- **AC-11 (`min 100%`, R2-19):** An effective min of 100 means the picture
  never shrinks *to share a page*: it floats or moves instead. A picture
  larger than a page is still shrunk to fit one page; it is never drawn
  oversized or clipped. Today's cap to text width and height in `fit-flow`
  already does this; it is kept and tested.

- **AC-12 (an explicit Obsidian size, R2-11):** `|300` still shrinks to fit as
  today; it only stops growth beyond it (US-047 AC-9). A picture with both
  `|300` and `min 40%` shrinks to fit but not below 40 % of 300 px's size.

- **AC-13 (preview = export, R3-23):** The preview shows the same effective
  min, the same fit decisions and the same warnings as the export.

### Composed cases (SCAR-002)

- **AC-14:** Each case is a note built by its test from invented text and
  generated pictures (as US-028's, US-031's and US-047's tests do; not the
  sample vault) and has an end-to-end test on the real compiler:
  1. flow picture with `min 40%` that still floats (needed 31 < 40);
  2. flow picture with `kind flavour` (40) that floats at 70 but fits at 40;
  3. run-on entry illustration with `kind flavour`: shrinks to 40, no run-on;
  4. run-on entry illustration with `min 100%`: runs on (never shrinks to
     share), warning names 100;
  5. `min 100%` on a picture larger than a page: shrunk to one page, not
     clipped (AC-11);
  6. kind + override on one picture (override wins, no warning, AC-2);
  7. undefined kind → `IMAGE_KIND_UNDEFINED`, preset minScale used (AC-7);
  8. both reference forms (`![[..]]` and `![..](..)`) with `min` and `kind`;
  9. a picture in a callout / quote / list item with a kind (shrink-only
     containers, US-028 AC-2);
  10. `min 40%` on a table / cover / footnote / link / heading picture:
      dropped, no warning (AC-9);
  11. an illegal kind name in the preset (`images.kinds: {"bad name": 40}`)
      → settings error naming `images.kinds.bad name` (AC-3);
  12. `min 40` and `min40%` accepted, `min 5%` / `min 105%` stay caption
      (AC-1);
  13. a fixed size with an override: `|300` + `min 40%` (AC-12).

### Documentation

- **AC-15 (R3-24):** The manual's image page (`manual/images-and-cover.md`),
  the entries page (`manual/entries.md`), `manual/warnings.md` (the new
  `IMAGE_KIND_UNDEFINED` row and the amended `IMAGE_FLOATED` / `IMAGE_MOVED` /
  `ENTRY_OVERFLOW` rows) and `docs/technical/warning-codes.md` say: `min N%`
  and `kind <name>` in both reference forms, the `images.kinds` list and the
  settings tab, the precedence override → kind → preset minScale, and that the
  "needs N %" sentence names the floor that applied to that picture.

---

## Notes

- **Decisions (owner, 2026-12-03, R-requirements):** kinds are free names in the
  preset (R1-5); override syntax and accepted forms (R1-6); precedence
  override → kind → preset (R1-7); override wins over kind, no warning (R1-8);
  kind syntax `kind <name>` (R2-16); one shared `images.kinds` list, settings
  tab beside the minScale fields (R2-17); dropped without warning where
  minScale does not apply (R2-18); `min 100%` semantics (R2-19); kind name
  rules (R3-21); preview = export (R3-23); docs (R3-24).
- **Decisions (owner, G0 2026-12-04):** one story US-048 (Q1); the warning
  names the picture's effective min (Q2); undefined kind warns with a new code
  listing the defined kinds, fallback preset minScale (Q3); entry illustration
  lines accept the same pieces, fallback `entries.image.minScale` (Q4).
- **SCAR-027 readers (listed at G1):** the caption/alt parsing in
  `emitImage` (`src/core/emit/image.ts:356-380`, asserted by
  `tests/unit/us-003*` and the us-028 fit tests); the warning sentences in
  `emit/image.ts:197-207` and `src/core/entries/report.ts` (asserted verbatim in
  `tests/unit/us-047-fit-feedback.test.ts`,
  `tests/plugin/us-028-fit-warnings.test.ts`,
  `tests/unit/us-032-fit.test.ts`,
  `tests/plugin/us-032-entry-report-export.test.ts` — each changes with this
  story where it names "minScale for this run"); `manual/warnings.md`,
  `docs/technical/warning-codes.md` (the new code row); preset parsing
  `presets/parse.ts:754-797, 1046-1061` (asserted in the preset tests);
  settings tab `plugin/settings/details.ts`.
- **Read, not measured (get a test at G2):** the embed alias and the markdown
  alt are both split on `|` before `sizeOf` runs (`emit/image.ts:356-380`);
  entry illustration lines go through the same parse (`markers/entries.ts:514-532`).
- **Settings examples (SCAR-019):** `images.minScale` 10/70/100;
  `entries.image.minScale` 10/70/100; `images.kinds` empty, one kind
  (`diagram: 90`), two kinds (`diagram: 90, flavour: 40`), an illegal name, a
  value of 5 and 105; `min` 10/40/100; `kind` defined and undefined.
- R2-11 (an Obsidian size stops growth) is tested here at AC-12; US-047 noted
  it had no case in B1.

---

## Related tickets

- #211 — reference parsing: `min N%` / `kind <name>` in both reference forms, captions stay clean, pieces dropped where minScale does not apply (AC-1, AC-2, AC-9, AC-10, AC-12).
- #212 — preset `images.kinds`: parsing, validation, settings tab beside the minScale fields (AC-3).
- #213 — effective min through the fit and the records (`min`/`kind`/`minOf`), AC-14 composed cases (AC-4, AC-5, AC-14).
- #214 — warnings: the "needs N %" sentence names the effective min; new `IMAGE_KIND_UNDEFINED` (AC-6, AC-7).
- #215 — entry illustration lines accept the pieces, preview = export, manual + warning-codes docs (AC-8, AC-13, AC-15).
