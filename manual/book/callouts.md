# Callout styles

[Back to the manual](manual.md)

Obsidian callouts become boxes in the PDF. Each callout type has a style: a
fill colour, a border, an inner margin, a title line and, if you like, its
own font and an icon. The plugin brings styles for Obsidian's callout types,
and you can change them or add your own types in a preset note. This is the
way to mark examples, rules, sidebars and the like in your text.

## Writing a callout

```markdown
> [!example] Rolling dice
> Roll 6d6 and count the *sixes*.
```

- The type is the word in `[!…]`, case does not matter. It has no blanks.
- The title is the rest of the line, after at least one blank. Without a
  title, the style's title is used, else the type with a capital letter
  (`[!EXAMPLE]` gives `Example`).
- The fold signs `+` and `-` (`[!tip]-`) are ignored: in print the body is
  always shown.
- The body can hold anything: paragraphs, lists, tables, code, images,
  footnotes, headings, quotes and other callouts.

Not a callout, printed as an ordinary quote: `> [!note]Title` (no blank before
the title), a `[!note]` that is not on the first line, `> **[!note]**`,
`> [!]` and `> [!my type]`.

A box can break across pages; its title is kept with the first line of the
body.

## Built-in styles

The built-in styles use Obsidian's callout colours: a light fill (the colour
at 10 %), a 0.75 pt border and a bold title in the colour, 8 pt inner margin,
no icon, the body font.

| Style | Colour | Also used for |
| --- | --- | --- |
| `default` | grey `#9e9e9e` | every type without its own style |
| `note` | blue `#086ddd` | |
| `abstract` | cyan `#00bfbc` | `summary`, `tldr` |
| `info` | blue `#086ddd` | |
| `todo` | blue `#086ddd` | |
| `tip` | cyan `#00bfbc` | `hint`, `important` |
| `success` | green `#08b94e` | `check`, `done` |
| `question` | orange `#ec7500` | `help`, `faq` |
| `warning` | orange `#ec7500` | `caution`, `attention` |
| `failure` | red `#e93147` | `fail`, `missing` |
| `danger` | red `#e93147` | `error` |
| `bug` | red `#e93147` | |
| `example` | purple `#7852ee` | |
| `quote` | grey `#9e9e9e` | `cite` |

A type with no style and no alias, such as `[!banana]`, gets the `default`
box and the warning `CALLOUT_TYPE_UNKNOWN`. To give it a style, add one with
that name.

## Styles in a preset

Callout styles are set in preset notes only, under `callouts`, keyed by the
style name. Every field is optional:

```yaml
callouts:
  default:                       # for types without their own style
    fill: "#f5f5f5"
  example:
    fill: "#f3ead7"              # "#rrggbb" or "none"
    border: {color: "#8b5a2b", width: 1}   # width in pt, 0 to 10; 0 = no border
    inset: 8                     # inner margin in pt, 0 to 50
    title: {text: "Example", color: "#8b5a2b"}   # text: "" = no title line
    font: {family: "EB Garamond", size: 9.5}     # size in pt
    icon: "Layout/Icons/quill.png"               # vault path, or "none"
    marginIcon: "◆"              # one character in the outer margin, or "none"
    keep: true                   # keep each box on one page (or spread)
  rule-box:                      # your own type: > [!rule-box]
    fill: "#eeeeee"
```

A style name uses only `a-z`, `0-9`, `-` and `_`, and starts with a letter or
digit. Write colours in quotes.

### Which value is used

For each field of a style, the first of these that sets it wins:

1.  the preset's `callouts.<name>`;
2.  the built-in style `<name>`;
3.  the preset's `callouts.default`;
4.  the built-in `default`.

Example: the preset sets `callouts.example.fill: "#f3ead7"` and
`callouts.default.inset: 4`. The `example` box gets the new fill, the
built-in purple border and the built-in inset of 8 (the built-in `example`
sets an inset, so `default` is not reached). A new style `rule-box` with only
a fill takes border, inset and title colour from `default`.

A style of your own named like an alias (`summary`) wins over the alias.

### Fonts and icons

- `font.family` is looked up like the other fonts (see [Fonts](fonts.md)).
  A family that is not found gives `FONT_MISSING` and the box keeps the body
  font.
- `icon` is a vault path of an image (PNG, JPEG, GIF, WebP, SVG). It is shown
  1 em high before the title and copied into the export like other images. A
  missing icon gives `CALLOUT_ICON_MISSING` and the box is drawn without it. A
  box without a title has no icon.

### An icon in the margin

`marginIcon` is one character, such as ◆ or ❖. It stands in the outer margin
of the page, level with the opening of the box, in the font and colour of the
title: on the right of a right-hand page and of single pages, on the left of a
left-hand page. It follows the same chain as the other fields, so
`callouts.default.marginIcon` gives one to every box, and `"none"` takes it
away from a style.

It stands before the title, inside the box, when

- the margin is too narrow for the character, a small gap and 2 mm before the
  trimmed edge (bleed and slug do not count as margin);
- the box is in the column away from the outer margin;
- the box is in a creature entry, and the statblock or the picture stands
  between it and the outer margin;
- the title just fills its line in a column, so that the character would push
  it to a second line. The icon is then inside in both columns.

In a box without a title the icon stands level with the first line. When it
has to go inside the box, and always in two columns, it gets a line of its own
above the text.

A value that is not one character is left out and gives `DECORATION_REFUSED`
with the preset's name and line. Book warns (`FONT_GLYPH_MISSING`) when the
font lacks the character.

### Keeping a box together

`keep: true` keeps every box of the style on one page, or on one spread with
facing pages, as a [keep-together region](book-structure.md#keep-together-keep)
would: a box that would be split moves to the next page (on facing pages, the
next left page). `keep` follows the same chain as the other fields, so
`callouts.default.keep: true` keeps every box whose own style does not say
`keep: false`; an alias uses its target's `keep`. Only `true` or `false`; any
other value is a preset problem.

Only boxes at the top level of the note are kept. A box inside a list, a quote
or another box, or inside a creature entry, is not kept (a page cannot break
there). A box inside a keep-together region is part of that region. A box
longer than one page (or spread) is split as before and gives
`KEEP_TOO_LONG`.

### Keeping an image-led box with its paragraph

Set `keepWithPrevious: true` under a style such as `callouts.example`.
When a top-level callout starts with an image, Book first tries the normal
image fit. If the box still splits, Book moves it and the paragraph directly
above it to the next page, including in facing-page books. A heading, break
or other block between them stops the rule.

If the pair is taller than a page, Book keeps the content and reports
`KEEP_TOO_LONG` with its source line. The box's own `keep` rule still applies
if enabled. The option defaults to false. Publish Game uses the setting from
each Book preset in the game note.

## Seeing the result

The [style panel](preview-panel.md) redraws when you save a change to the
`callouts` of the active preset. The settings tab and the style panel have no
rows for callout styles; edit them in the preset note. The preset's window
lists the names of the styles a preset sets.
