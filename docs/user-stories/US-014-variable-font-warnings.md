# US-014 Report Typst variable-font warnings

Related issue [#45](https://github.com/JollyOrc/rpg-publisher/issues/45).

As a game author, I want to know when Typst warns that my selected variable
font may render incorrectly so I can check the PDF or install a static font.

## Acceptance criteria

- **AC-1.** When Typst reports that a variable font may render incorrectly,
  Book includes its diagnostic and any font family or static-font hint in
  the export warnings report. Unrelated Typst diagnostics follow their
  existing handling.
- **AC-2.** Report each distinct warning once per book, using the compile
  retained after layout or image-fit retries. A successful export still
  writes its PDF in strict mode and counts the warning in the summary.
- **AC-3.** Publish Game includes the warning in the Book warnings report
  and counts it in the publish report. A successful run still writes the ZIP.
- **AC-4.** Loading a variable font without using it produces no warning
  unless Typst reports it.
