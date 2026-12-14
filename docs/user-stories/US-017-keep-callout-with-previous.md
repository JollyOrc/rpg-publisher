# US-017 Keep a preceding paragraph with its callout

Related issue [#44](https://github.com/JollyOrc/rpg-publisher/issues/44).

As a game author, I want an image-led example to stay with its introductory
paragraph when they would otherwise land on different pages, so readers can
see the example in context.

## Acceptance criteria

- **AC-1.** A Book preset can opt a callout style in with
  `keepWithPrevious: true`. Missing or false preserves existing pagination.
  The existing `keep` setting governs the box.
- **AC-2.** An eligible callout stays in place if its image fits after normal
  shrinking within `images.minScale`. If it still splits, move the paragraph
  and whole callout to the next page if they fit there. With image fitting
  disabled, use normal image sizing.
- **AC-3.** Only an immediately preceding top-level paragraph is eligible.
  An intervening heading, block, break or container boundary stops the rule.
  If the group is too tall for a fresh page, drop the rule, preserve the
  content and report a warning with the source line.
- **AC-4.** Book and Publish Game apply the selected preset. Recompiling the
  exported Typst with its assets preserves the PDF placement.
