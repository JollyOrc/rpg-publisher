// Book US-009 AC-15 (#118): the one reader of the page margins that every
// emitted Typst helper uses. Pure: no Obsidian, Node, or I/O imports.

/**
 * Book US-009 | AC-15 (#118, D1): `o2t-margin(side)`, the one Typst function
 * that reads a margin side of the page. Every reader of `page.margin` in the
 * emitted Typst (image fit, page and bleed pictures, columns, the spread table
 * check, the header and footer picture room, keep-together, the footnote
 * repair) calls it, and `page.margin` appears nowhere else (a structure test
 * pins it), so no reader can miss a shape Typst gives back.
 *
 * Why: in context Typst gives `page.margin` back as one length when the four
 * sides of a single page are equal (`0% + 56.69pt` for 20 mm, Typst 0.14.2,
 * measured 2026-12-23), and as a dictionary otherwise (facing pages keep
 * `inside` and `outside`, even when all are equal). A reader that took one
 * shape failed with "relative length does not contain field "top"".
 *
 * Called in `context`, with `side` one of `"top"`, `"bottom"`, `"left"`,
 * `"right"`, `"inside"`, `"outside"`. Returns an absolute length, never a
 * dictionary or `auto`. Its four transforms (SCAR-001):
 *
 * 1. Shape. `page.margin` is a dictionary (the keys the page rule wrote: `top`,
 *    `bottom`, `left`, `right` on single pages with unequal sides; `top`,
 *    `bottom`, `inside`, `outside` on facing pages; `x`, `y`, `rest` when a
 *    template sets them) or one value (single pages with four equal sides; a
 *    page set with a single `margin:`). One value is the answer for every side.
 * 2. Key. In a dictionary the first key present wins: `side`; its twin (`left`
 *    and `inside`, `right` and `outside`: the text width does not depend on the
 *    parity of the page); the axis key (`x` for `left`, `right`, `inside`,
 *    `outside`; `y` for `top`, `bottom`); `rest`; else `auto`.
 * 3. Value to length. A `length` is itself; a `relative` is its `length` part
 *    plus its `ratio` times the page's span (`page.width` for the horizontal
 *    sides, `page.height` for the vertical ones); a bare `ratio` is that times
 *    the span; `auto` (or anything else) is Typst's default, 2.5 / 21 of the
 *    shorter page side. The result is made absolute (`to-absolute()`), with no
 *    rounding.
 * 4. Preconditions and effects. The page's width and height are set (Book
 *    always writes them; the footnote repair returns before its first call
 *    when either is `auto`). No state, no output.
 *
 * The name is in `PLUGIN_NAMES` (US-016 AC-11): a template's own definition is
 * replaced by this one, which is written after the template import.
 */
export const MARGIN_HELPER = [
  '#let o2t-margin(side) = {',
  '  let m = page.margin',
  '  let across = side in ("left", "right", "inside", "outside")',
  '  let twin = if side == "left" { "inside" } else if side == "right" { "outside" } else if side == "inside" { "left" } else if side == "outside" { "right" } else { side }',
  '  let v = if type(m) == dictionary { m.at(side, default: m.at(twin, default: m.at(if across { "x" } else { "y" }, default: m.at("rest", default: auto)))) } else { m }',
  '  let span = if across { page.width } else { page.height }',
  '  if type(v) == length { v.to-absolute() } else if type(v) == relative { v.length.to-absolute() + v.ratio * span } else if type(v) == ratio { v * span } else { calc.min(page.width, page.height) * 2.5 / 21 }',
  '}',
].join('\n');
