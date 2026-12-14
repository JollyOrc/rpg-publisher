# US-015 Resolve wiki block links in compiled Markdown

Related issue [#42](https://github.com/JollyOrc/rpg-publisher/issues/42).

As a game author, I want wiki links to a block to work within the compiled
Markdown so readers can jump to the relevant rule or example.

## Acceptance criteria

- **AC-1.** Resolve `[[#^id]]` in the link's source note and
  `[[Note#^id]]` in the named note. When that note contributes the block
  to the output, write `[label](#^id)`.
- **AC-2.** Keep an explicit alias. Otherwise use the plain-text heading of
  the destination block or its filename without the extension when there
  is no heading. For example, a block under `## **Quayside**` gives
  `[Quayside](#^arrival)`.
- **AC-3.** A duplicate ID links to its first occurrence in compiled order.
  Keep the original IDs in place. The requested note must itself
  contribute the ID before its wiki link can resolve.
- **AC-4.** For a missing block, record a warning at the link's source
  note and line and replace the link with a warning comment. Blocks in
  omitted sections and caret text inside code cannot be targets.
- **AC-5.** Existing Markdown fragments, for example `[existing](#^id)`,
  pass through. PDF links and block embeds have separate scope.
