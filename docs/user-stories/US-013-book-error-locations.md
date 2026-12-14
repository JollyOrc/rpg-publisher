# US-013 Book export errors point to Markdown

Related issue [#46](https://github.com/JollyOrc/rpg-publisher/issues/46).

As a game author, I want a Typst compilation error to show the Markdown
location when Book can identify it, so I know where to inspect the export.

## Acceptance criteria

- **AC-1.** When the reported error points to a line marked by the Book
  converter in the main generated Typst file, the export notice appends
  the vault-relative Markdown path and one-based source line. For example,
  an error on the heading emitted from line 3 of `Sample/Rules.md` includes
  `Markdown: Sample/Rules.md:3` alongside the original Typst diagnostic.
- **AC-2.** An error originating in an imported template, a generated
  preamble line or any other unmapped line retains the Typst diagnostic
  without an inferred Markdown location. The image-fit fallback uses the
  line map from its own conversion.
- **AC-3.** Publish Game includes the same diagnostic in the report, using
  the compiled Markdown path and line when known. Other artefacts continue
  to build and the run omits the ZIP when a book fails.
- **AC-4.** Successful output and source notes retain their existing content.
  Mapping through compiled Markdown to an original note is an open scope
  decision for the milestone.
