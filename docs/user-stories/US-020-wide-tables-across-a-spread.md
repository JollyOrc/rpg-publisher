# US-020 Wide tables across a spread

Related issue [#41](https://github.com/JollyOrc/rpg-publisher/issues/41).
Origin: Obsidian2Typst #100.
Status: Draft (2026-12-16). Layout and fallback approved by the owner at G0.

As a game author, I want to put a wide table across facing pages so I can
follow a row from left to right with the cells clear of the fold.

## Acceptance criteria

### AC-1 Mark one table

A standalone `%% spread %%` before a top-level Markdown table marks the next
such table in the compiled reading order. Blank lines are allowed. The
marker is invisible in Book output. A later unmarked table uses the usual
layout. Markers in code are literal. A marker inside a container cannot
mark a table outside it. A marker without a table reports its source line
and adds no page break. Repeated markers for the same table request one
spread.

```markdown
%% spread %%

| Harbour | Distance | Anchorage | Hazard | Notes |
| --- | ---: | --- | --- | --- |
| Beacon | 40 miles | East quay | Waves | Keep watch |
| Shoals | 2 miles | None | Sand | Cross at high tide |
```

### AC-2 Split columns and align rows

For the five-column example, the left page has Harbour, Distance and
Anchorage; the right page has Hazard and Notes. A four-column table divides
two and two. Each page keeps its own contiguous columns, in source order.
The header is at the top of each half. The horizontal row edges line up
across the fold. A cell that wraps on either side increases the height of
the corresponding row on both sides. Each original cell appears once.
Inline formatting and existing cell alignment, padding and missing-cell
handling apply. Print readers follow the aligned row left to right. PDF
text extraction follows page order.

### AC-3 Use the preset's fold clearance

Both halves sit inside the normal text areas of their pages. The clear
distance across the fold is the sum of the two resolved inside margins,
including any gutter the preset adds there. Cell text, backgrounds and
rules stay outside that clearance. With a 20 mm resolved inside margin on
each side, the two halves leave 40 mm clear across the fold. Running headers
and folios use the preset's ordinary rules.

### AC-4 Reserve the next facing pair

The left half starts on the next even PDF page, with the right half on the
following odd page. The two pages are dedicated to the table. After text
on page 1, the table is on pages 2–3 and the next paragraph starts on
page 4. After text on page 2, page 3 has no body content, the table is on
pages 4–5 and the next paragraph starts on page 6. Both halves count
towards normal page numbering. Consecutive marked tables take consecutive
facing pairs. Text and headings around each spread stay in order.

### AC-5 Resume two-column sections

A successful spread table in a two-column section closes the preceding
columns at the table, applying the ordinary column balancing rules for
the route. The table occupies its facing pair. Two columns resume after
it until the section ends. If a spread falls back to an ordinary table,
the existing narrow-table and wide-table rules apply.

### AC-6 Fall back with a warning

If a marked table is too tall for one spread at the available widths, has
only one column, uses a single-page preset, or lies in a context that
cannot place a spread, Book uses its ordinary table layout. This includes
tables inside containers and kept passages. The warning identifies the
reason and points to the marker or table source line. A table exactly as
tall as the available text area fits. Fallback keeps all table content and
adds no spread page breaks. For example, the five-column Harbour table in
a single-page preset stays one table and reports why the spread was skipped.

### AC-7 Support the Book and Publish Game routes

Book export places the table in the PDF and writes Typst that recompiles
with the same split, page order, fold clearance and fallback. Preview
shows the same spread behaviour with its existing single-pass column
layout. Verify the spread pages and warning count in preview and the
warning details in export. Publish Game carries the marker through Compile
and applies the same rules using each selected book preset. A run with
one facing and one single-page preset can produce a spread in one PDF
and the ordinary table and warning in the other. Notes without a spread
marker retain their existing Typst output byte for byte.

## G0 measurements

The bundled Typst 0.14.2 compiled a four-column A5 table with a long cell
on the right. Shared row heights aligned the last-row baselines to 0.1 pt.
With independent row heights the last-row baselines differed by 26.16 pt.
The paired table occupied pages 2–3 after page 1, and pages 4–5 after
page 2. The synthetic preset used 20 mm inside margins. The latter case
left page 3 empty of body content. Compile preserved the top-level marker
and Markdown table in the synthetic source.

The probe covers the paired geometry and the page transition. The story
still requires product tests for odd column counts, fallback, Book route
parity and composition with columns and kept passages.
