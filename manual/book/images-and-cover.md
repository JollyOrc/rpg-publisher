# Images and the cover

[Back to the manual](manual.md)

## Contents

- [Images in the note](#images-in-the-note)
- [How images are found and copied](#how-images-are-found-and-copied)
- [Keeping images with their text](#keeping-images-with-their-text)
- [A smallest size per picture](#a-smallest-size-per-picture)
- [Pictures on their own pages](#pictures-on-their-own-pages)
- [The cover](#the-cover)

## Images in the note

Supported types: PNG, JPEG, GIF, WebP and SVG. The plugin checks the first
bytes of each file, so a file whose content does not match its extension is
refused.

| In the note | In the PDF |
| --- | --- |
| `![](assets/map.png)` | the image, no caption |
| `![A map](assets/map.png)` | the image with the caption `A map` |
| `![[map.png]]` | the image, no caption |
| `![[map.png\|A map]]` | the image with the caption `A map` |
| `![[map.png\|300]]` | requests a width of 300 px |
| `![[map.png\|300x200]]` | requests a 300 × 200 px frame |
| `![[map.png\|A map\|300]]` | caption and width |

Obsidian sizes are in CSS pixels; 1 px is printed as 0.75 pt (300 px become
225 pt, about 79 mm). Without a size, an image
gets its natural size but is never wider than the text area and never taller
than the page's text height; small images are not enlarged.
With image fitting off, Book caps an explicitly sized image at the width
available in its column, callout or list. If both dimensions are specified,
the height scales with the width. The export reports `IMAGE_WIDTH_CAPPED`
for each image it caps.

An image is always a block of its own. If a paragraph has text and an image,
the paragraph is split: the text before, the image, the text after.

Images that cannot be placed get a red box with `Missing image: <path>` and a
warning:

| Warning | Cause |
| --- | --- |
| `ASSET_MISSING` | the file does not exist |
| `ASSET_TYPE_UNSUPPORTED` | not one of the supported types |
| `ASSET_INVALID` | the content does not match the extension, or the file is empty |
| `ASSET_REMOTE` | an image from a web address; it is not downloaded |

An image inside a heading is placed after the heading
(`IMAGE_IN_HEADING`).

## How images are found and copied

- A Markdown image `![](path)` is looked up exactly: relative to the note's
  folder, or from the vault root when the path starts with `/`.
- An embed `![[map.png]]` is looked up by file name anywhere in the vault, as
  Obsidian does. A path part (`![[plates/map.png]]`) narrows the search. If
  several files match, the one in the note's own folder wins; otherwise the
  first by path, with the warning `ASSET_AMBIGUOUS`.

At export, each image is copied (never moved) into the export folder, keeping
its path relative to the note: `Sample/assets/map.png` for a note in `Sample/`
becomes `<export>/assets/map.png`. Images from outside the note's folder go to
`<export>/assets/_external/`.

## Keeping images with their text

A large image that does not fit on the rest of the page normally jumps to the
next page and leaves a gap. The setting **Smallest image size**
(`images.minScale`) lets the plugin shrink the image instead, down to that
percentage of its size, so it stays after its text.

```yaml
images:
  minScale: 70   # whole number 10 to 100; built-in 100 = off
```

With 70, an image that does not fit is handled like this:

| Situation | Result | Warning |
| --- | --- | --- |
| It fits at full size | full size after its text | — |
| It fits at 70 % or more | shrunk to fit, after its text | — |
| It does not fit even at 70 %, on a left page (or without facing pages) | full size at the top of the next page; the text after it moves up and fills the gap | `IMAGE_FLOATED` |
| It does not fit even at 70 %, on a right page | full size on the next page; the gap stays (a float would leave the open spread) | `IMAGE_MOVED` |
| The next block starts with a page break, or nothing follows the image | moved to the next page | `IMAGE_MOVED` |

Inside a callout, quote or list item, and in the back notes, images only
shrink; they never float out of their box. If they still do not fit, they
move to the next page with `IMAGE_MOVED`.

The rule does not apply to the cover, to images in table cells, links,
headings or footnotes, or to missing images.

`IMAGE_FLOATED` and `IMAGE_MOVED` are found after the compile. They are
listed in the report and counted in the preview, but they never stop an
export, even in strict mode.

Both say how small the image would have had to be to stay after its text,
when that is under the floor that applies:
`It needs 52 % to fit there; minScale for this run is 70 %.` Below 10 %
they say `It does not fit there at any allowed scale (10–100 %).` When the
image would fit at the floor or above it (for example at 100 % or more),
the message is its first sentence alone: it names no scale. When the
picture has its own floor (see below), the sentence names that floor instead:
`minScale for this picture is 40 %.` The number holds for that image in this
run's layout: when you lower `images.minScale` to it, this image stays, but
the images after it may then fall differently.

Rarely, after a floated image the next paragraph does not fit in the gap
either, and the gap stays.

Each image's choice moves everything after it, so in a long book Typst may
not finish placing the images in one compile. The export then compiles the
note again, starting from the choices of the compile before, until the
layout settles — at most 30 times; the
[progress tab](manual.md#while-an-export-runs) shows `Compiling (2 of up to
30)`. A note that settles at once is compiled once, as before. When the
images keep changing their minds, the export fixes each image to the choice
it wanted last; if the layout then settles, that is the PDF, and an image
kept where it would rather not be is reported with `IMAGE_FIT_UNSETTLED`
(for example kept on the next page while, on its own, it would stand at full
size after its text).

When such a settled result has images kept against their wish, the export
tries a few extra compiles before writing anything: one per unsettled image,
at most 8, each fixing that one image to the choice it wanted (a single extra
compile each, on the same worker), and if none of those helps, one further
compile fixing the first two neighbouring unsettled images together. A retry
is kept only when its layout settles with fewer unsettled images than the
best result so far — on a tie, the one with fewer pages; otherwise the
original result is exported. So the exported PDF never has more unsettled
images or more pages than before, and the extra compiles add a few seconds
(the progress tab keeps counting them as `Compiling (n of up to 30)`).
The `.typ` in
the export folder is always the one the PDF came from, so it compiles to the
same pages on its own. If 30 compiles are not enough, the export compiles the
note once more with image fit off (as `images.minScale: 100`) and reports
`IMAGE_FIT_OFF`. The usual sizing rules for images with fitting off apply,
including the container width cap. The preview compiles only once, so in a
long book it may differ from the export.

## A smallest size per picture

One global `images.minScale` gives every picture the same floor. A single
picture can override it with a `min N%` piece in its reference, or name a
**kind** whose value comes from the preset's `images.kinds` list — both work
in the embed form and the Markdown form:

| In the note | Meaning |
| --- | --- |
| `![[map.png\|min 40%]]` | this picture may shrink to 40 % |
| `![[map.png\|min 40%\|A map]]` | same, with the caption `A map` |
| `![A map\|min 40%](assets/map.png)` | same, Markdown form |
| `![[map.png\|kind flavour]]` | this picture uses the kind `flavour`'s value |
| `![[map.png\|kind diagram\|min 40%]]` | both: the `min 40%` override wins |

Accepted `min` forms are `min 40%`, `min 40` and `min40%`, with `N` a whole
number from 10 to 100. Anything else (`min`, `min 5%`, `min 105%`, `minx`,
`minimum 40%`) is not an override and stays part of the caption. A
recognized `min N%` or `kind <name>` piece never appears in the caption.

The kinds are defined in the preset, and editable in the settings tab as
**Image kinds** beside **Smallest image size** (`diagram: 90, flavour: 40`):

```yaml
images:
  minScale: 70
  kinds:
    diagram: 90
    flavour: 40
```

Names are letters, digits and hyphens, case-insensitive (`Diagram` =
`diagram`); values are whole numbers 10 to 100. Any other name or value is a
settings error naming the path (`images.kinds.<name>`). No `kinds` group
means no kinds defined.

The **effective min** of a picture is its own `min N%` override, else its
kind's value in `images.kinds`, else the preset `images.minScale`. The fit
shrinks the picture only down to its effective min: with `minScale: 70` and
`flavour: 40`, a `kind flavour` picture shrinks to 40 % before it floats,
while a `kind diagram` picture only to 90 %. `min 100%` means the picture
never shrinks to share a page — it floats or moves instead; a picture larger
than a page is still shrunk to fit one page and is never drawn oversized or
clipped. An Obsidian size (`|300`) still stops growth as today; with both,
`|300` and `min 40%`, the picture shrinks to fit but not below 40 %.

A `kind <name>` that is not in `images.kinds` warns `IMAGE_KIND_UNDEFINED`
(listing the defined kinds) and the picture uses the preset `images.minScale`.
Where minScale does not apply — the cover, table cells, links, headings,
footnotes — the pieces are dropped from the caption, have no effect and give
no warning.

The preview shows the same effective min, the same fit decisions and the same
warnings as the export.

## Pictures on their own pages

Use `page` to centre a picture and its caption inside the page margins. Book
shrinks it if needed and keeps its proportions. Use `bleed` to fill the page
to the bleed edge, inside the slug if there is one. Book centres and crops the
picture, warns when the crop exceeds the cover's crop warning threshold, and
reports any caption supplied for a bleed picture.

```markdown
![[chart.png|page|The harbour chart]]
![The harbour chart|page](assets/chart.png)
![[harbour.png|bleed]]
```

Text after the picture can fill the current page before the picture gets its
own page. The picture's page counts towards page numbering. It has no
running header or page number. Image fit and width overrides do not apply.

Use `%% images bleed %%` and `%% /images %%` on their own lines to apply a
placement to a run of pictures. On a heading, the opening marker applies
through the section. In a compiled book with **Normalise headings** off, that
section may end at the note's first sub-heading: see
[Columns, keep and images sections](../compile/headings.md#columns-keep-and-images-sections). A picture's own placement wins over the region, which
wins over the placement of its kind. If you give a picture both `page` and
`bleed`, the last piece wins and Book warns. To set placement by kind, use a
preset such as this one and add `kind plate` to the picture's reference.

```yaml
images:
  kinds:
    plate:
      place: bleed
    chart:
      place: page
      min: 80
```

In a two-column section, the columns above the picture close and balance, the
picture gets its own page, and the text after it resumes in two columns.
Callouts, quotes, lists, tables, links, headings, footnotes, creature
entries, back notes and the cover use their usual layout. An explicit
placement on a picture or its region is reported as ignored in those
contexts. A kept passage also takes priority over placement and reports the
dropped break.

Publish Game carries picture placement through Compile, also when the section
marker stands on the first heading of an embedded note. Compile and Book find
a marked heading by the link Obsidian writes (`[[Ch#Pier columns]]` for
`## Pier %% columns %%`).

## The cover

The cover is a full-page picture on page 1, edge to edge (it fills the trim
size and the bleed), with no page number or header. The cover is set in
preset notes only.

```yaml
cover:
  mode: auto                 # auto, file, none; built-in auto
  file: "Sample/assets/cover.png"   # used with mode: file
  blankPageAfter: false      # built-in false
  cropWarningPercent: 5      # 0 to 100; built-in 5
```

### Modes

- **`auto`** (built-in): if the first block of the note (after the
  frontmatter) is exactly one image and nothing else, that image is the
  cover and is removed from the body. A heading, text, two images, an image
  with text, an image from the web or an image inside a link are not a cover.
- **`file`**: the image at `file` (a vault path, written exactly) is the
  cover. An image at the start of the note is still removed from the body.
- **`none`**: no cover; nothing is removed.

### Setting the cover from a menu

- In the editor, click into a line with an image, right-click and choose
  **O2T: Use as cover** (with several images on the line: `O2T: Use "<file>"
  as cover`).
- In the file explorer, right-click an image file and choose **O2T: Use as
  cover**.

Both set `cover.mode: file` and `cover.file` in the active preset after a
question. On the image that is already the cover, the item reads **Stop using
as cover** and sets the mode back to `auto`.

### The blank page and the page numbers

With `blankPageAfter: true`, page 2 is left blank and the body starts on page
3, a right page. Without it, the body starts on page 2. Either way, the first
body page is page number 1.

If the book has a colophon or contents (see
[Book structure](book-structure.md)), page 2 is always left blank and the
colophon starts on page 3.

### Cropping

The picture fills the whole page and is cut to the page's shape. If more than
`cropWarningPercent` of it is cut off, the export reports `COVER_CROPPED`:

```text
Cover image is cropped by 6.5% (image 2000×3000 px, page 154×216 mm)
```

To avoid cropping, make the image the same shape as the page including bleed.

### Problems

A missing cover file gives `COVER_MISSING`, an unsupported or broken one
`COVER_TYPE_UNSUPPORTED`; the export then has no cover page. `cover.back` is
reserved for a back cover that is not supported yet (`COVER_BACK_UNSUPPORTED`).
