# US-016 Keep sized images within their containers

Related issue [#43](https://github.com/JollyOrc/rpg-publisher/issues/43).

As a game author, I want explicitly sized block images to stay within their
column, list or callout when image fitting is off, so the PDF shows the image
inside the available area.

## Acceptance criteria

- **AC-1.** With image fitting off, use the smaller of an explicitly sized
  block image's requested width and the actual container width.
- **AC-2.** When both dimensions are specified and the width is capped,
  scale the requested height by the same ratio. Preserve captions and the
  existing image fitting and cropping inside the resulting frame.
- **AC-3.** Report each capped image once in the retained Book export, with
  its source line, requested width and resulting width. Publish Game counts
  it as a Book warning. This includes exports that reconvert at 100% after
  image fitting fails to settle.
- **AC-4.** Use the capped width for print-resolution checks. Images that
  already fit produce no cap warning. Unsized images and the regular
  image-fit path keep their existing sizing rules.
