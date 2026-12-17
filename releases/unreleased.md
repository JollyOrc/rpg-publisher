<!-- Draft of the next release notes. At release time: rename to vX.Y.Z.md,
add the title, the **Release date:** line and the row in RELEASES.md. -->

## Upgrading

- **A glossary heading is no longer numbered.** With a heading numbering on
  (`1.1`, `I.1`, ...), a `# Glossary` heading, or any heading a heading rule
  or an `o2t-book-part` block marks as glossary, printed as `3 Glossary`; it
  now prints as `Glossary`, in the table of contents and in the PDF
  bookmarks too, and the next chapter takes the number the glossary used to
  have (`1 Rules`, `Glossary`, `2 Tides`). Page numbers and page references
  are unchanged. The same holds for a printed colophon or back-notes heading
  (`colophonHeading: printed`, `backNotesHeading: printed`). Hidden headings
  stay out of the contents as before, and with `headingNumbering: none`
  nothing changes. A reference to a chapter number that counted the glossary
  (for example "see chapter 4" after the glossary) needs a second look.
  [#89](https://github.com/JollyOrc/rpg-publisher/issues/89)
