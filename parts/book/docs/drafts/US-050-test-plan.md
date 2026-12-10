# US-050 — test plan (plain language, G2)

Shown to the owner before any test is written. Every note is invented.
All new tests are red until the code is written; existing tests that assert
the old behaviour change with a pointer to US-050.

## A. Links with heading paths (unit, the real parser and converter)

One small note with two `Intro` headings under `One` and `Two`, plus a few
variations. For each, the test converts a link and compares the Typst exactly.

1. `[x](#Two#Intro)` and `[[#Two#Intro]]` go to the second Intro; no warning. (AC-1)
2. Upper/lower case in the path does not matter. (AC-1)
3. A parent may be skipped: `#Part B#Intro` finds the Intro two levels below Part B. (AC-1)
4. A heading at the same level is not a parent. (AC-1)
5. Three-part path `#Lantern#Two#Intro` works. (AC-1)
6. A heading whose own text contains `#` (`C# basics`) is still found by its full name. (AC-2)
7. Every link form: wikilink with a file name, `.md` link, `#` link, and
   percent-encoded spaces — all find the same heading; a wikilink without
   alias shows the last part as text. (AC-3)
8. Regression of today's bug: `[[#Two#Intro]]` no longer goes to the first
   Intro. (AC-3)
9. A path that fits two headings: the first one, with the "matches 2
   headings" warning in today's wording. (AC-4)
10. A heading inside a quote can be the target, but a quoted heading as a
    parent makes the link unresolved. A heading in a list item is a parent. (AC-5)
11. A path that fits nothing: link text only, "No heading matches" warning
    with the path as written. Block references (`^id`) stay unresolved.
    `#Two##Intro` works like `#Two#Intro`. Blanks around parts are ignored. (AC-6)
12. Composed: a path link inside a heading, a callout, a list item, a table
    cell and a footnote; with page references switched on; to a heading of a
    part that is not printed (unresolved); via a hidden part heading and a
    glossary term as parent; an empty heading is skipped. (AC-7)

## B. Quoted headings and the "level skipped" warning (unit)

13. The seven cases of AC-8, each with the exact warnings expected:
    normal skip still warned; a quoted heading not warned; the heading after
    a quote measured from the one before the quote; a callout; a list item
    still warned; a quote inside a list item not warned. (AC-8)
14. A quoted heading is still written, numbered and labelled as before
    (its Typst unchanged). (AC-8)

## C. Against the real Typst compiler (integration)

15. A sample note with the path links of A compiles to a PDF without errors,
    and each link in the PDF points to the page of the intended heading
    (the second Intro, not the first). (AC-1, AC-3, AC-5)
16. The level-check note of B compiles; the export reports exactly the
    expected warnings. (AC-8)

## D. Existing tests that change (SCAR-027)

17. US-002 tests asserting "1 to 3" for a heading inside a quote, and US-004
    tests asserting "after the last `#`" for wikilinks, are updated to the new
    expectation with a pointer to US-050. Every other US-002, US-004, US-015
    and US-017 test stays green unchanged.

## E. Docs check

18. The manual's warnings page and links page mention heading paths and
    quoted headings; the warning codes list is unchanged. (AC-9)

## Later, not tests in the code

- Manual check (one short file, your run): a small vault note with path
  links and a quoted heading, exported; you click the links in the PDF.
- Book run on a checked snapshot: the 6 path links resolve, the one quoted
  heading warning is gone, no other warning counts change.

## Notes from writing the tests (G2, 2026-12-04)

- C.15 checks the link's label in what Typst reads; a label is unique in the
  document, so the right label is the right page.
- A.12's "part that is not printed" case is not reachable by a path (a book
  part heading is level 1 and has no parents); US-026 AC-8's own test covers it.
