// RPG Publisher US-023 (#109) AC-1 to AC-10: the Typst of a page's header and
// footer drawn from the model of slots (`furnitureModel`): left, centre and
// right slots of items on one baseline, `page.mirror`, header pictures by the
// footer's rules with the limits mirrored, the style of each half. The
// built-in's slots are drawn here too: one drawing for every book (SCAR-017).
// The row of a slot is drawn by `o2t-folio-row`, defined once for both halves
// (SCAR-017); the marginalia are the resolver of US-021 AC-9, unchanged
// (`marginaliaResolver`). Pure: no Obsidian, Node, or I/O imports.
import type {FontRole} from '../fonts/types';
import type {
  FurnitureHalfName,
  FurnitureItem,
  FurnitureSlot,
  FurnitureSlots,
  PageFurniture,
} from '../layout/page-setup';
import {furnitureModel} from '../presets/furniture';
import {BUILTIN_DEFAULTS} from '../presets/schema';
import {
  type BookFurniture,
  O2T_BLANK_HELPER,
  O2T_CHAPTER_HEADER_HELPER,
  O2T_CONTINUED_HELPER,
  O2T_PART_HELPER,
  O2T_TAIL_HEADER_HELPER,
  RUNNING_TEXT_HELPER,
  RUNNING_TITLE_HELPER,
  runningTitleCode,
} from './furniture';
import {marginaliaResolver} from './marginalia';
import {MARGINALIA_PICTURE_LABEL, MARGINALIA_SMALL_LABEL} from './fit-label';
import {typstString} from './typst-string';

/** AC-9: a header or footer picture is 2 lines high when `lines` is not written. */
export const DEFAULT_PICTURE_LINES = 2;

/** AC-6: a row shrunk below this many points warns (`MARGINALIA_SMALL`). */
const SMALLEST_PT = 6;

/** What the drawing needs besides the effective settings. */
export interface SlotsContext {
  /** AC-9: the file each found picture item reads, by the item's key (`page.header.right[1]`). */
  pictures: ReadonlyMap<string, string>;
  /** AC-5: the family of each font role (`font: code` sets it); absent: the body's. */
  families?: Partial<Record<FontRole, string>>;
  /** AC-14: the book has a template; its footer is not replaced by an empty one. */
  template?: boolean;
  /** AC-9: the line of each item in the preset note (`page.header.right[1]`). */
  lines?: Readonly<Record<string, number>>;
  /** AC-7: some chapter has marginalia; without any the item prints nothing. */
  marginalia?: boolean;
}

/**
 * RPG Publisher US-023 | AC-9, AC-15: the key of item `index` (0-based) of a
 * slot, as the messages and the preset's lines name it:
 * `page.header.right[1]`.
 */
export const itemKey = (
  half: FurnitureHalfName,
  slot: FurnitureSlot,
  index: number,
): string => `page.${half}.${slot}[${index + 1}]`;

/** The slots of a half, in the order left, centre, right. */
const SLOT_NAMES: readonly FurnitureSlot[] = ['left', 'centre', 'right'];

/** The Typst of one item of a slot, or null when it prints nothing at all. */
function itemTypst(
  item: FurnitureItem,
  half: FurnitureHalfName,
  slot: FurnitureSlot,
  index: number,
  explicit: boolean,
  furniture: PageFurniture,
  context: SlotsContext,
): string | null {
  const key = itemKey(half, slot, index);
  const defaultLines =
    furniture.marginaliaPictureLines ??
    BUILTIN_DEFAULTS.page.marginaliaPictureLines;
  switch (item.kind) {
    case 'text':
      return `(k: "text", v: ${typstString(item.text)})`;
    case 'pageNumber':
      return '(k: "num")';
    case 'runningHeader':
      return '(k: "title")';
    case 'marginalia': {
      if (context.marginalia !== true) return null;
      const asked = item.lines === undefined ? 'none' : String(item.lines);
      // The built-in footer's pictures keep the texts of US-021 (a fact with
      // no item); an explicit slot's name theirs.
      const tag = explicit
        ? `(kind: "marginalia", item: ${typstString(key)}, asked: ${asked})`
        : '(kind: "marginalia")';
      return `(k: "marg", lines: ${item.lines ?? defaultLines}${
        item.hanging === true ? ', hang: true' : ''
      }${explicit ? '' : ', coupled: true'}, tag: ${tag})`;
    }
    case 'picture': {
      const source = context.pictures.get(key);
      if (source === undefined) return null;
      const lines = item.lines ?? DEFAULT_PICTURE_LINES;
      const line = context.lines?.[key] ?? 0;
      return `(k: "pic", src: ${typstString(source)}, lines: ${lines}, tag: (kind: "picture", item: ${typstString(key)}, path: ${typstString(item.path)}, line: ${line}, asked: ${lines}))`;
    }
  }
}

/** A Typst array of `entries` (a one-element array needs its comma). */
const array = (entries: readonly string[]): string =>
  entries.length === 0
    ? '()'
    : `(${entries.join(', ')}${entries.length === 1 ? ',' : ''})`;

/** The Typst of the slots of a half, as the argument `slots` of `o2t-folio-row`. */
function slotsTypst(
  half: FurnitureHalfName,
  slots: Required<FurnitureSlots>,
  explicit: boolean,
  furniture: PageFurniture,
  context: SlotsContext,
): string {
  const fields = SLOT_NAMES.map((slot) => {
    const items = slots[slot].flatMap((item, index) => {
      const written = itemTypst(
        item,
        half,
        slot,
        index,
        explicit,
        furniture,
        context,
      );
      return written === null ? [] : [written];
    });
    return `${slot}: ${array(items)}`;
  });
  return `(${fields.join(', ')})`;
}

/** Whether a half has an item in any slot. */
const hasItems = (slots: Required<FurnitureSlots>): boolean =>
  SLOT_NAMES.some((slot) => slots[slot].length > 0);

/** Whether any item of `slots` is of `kind`. */
const hasKind = (
  slots: Required<FurnitureSlots>,
  kind: FurnitureItem['kind'],
): boolean =>
  SLOT_NAMES.some((slot) => slots[slot].some((item) => item.kind === kind));

/**
 * RPG Publisher US-023 | AC-5: the `set text` of a half: its font role's
 * family (nothing for the body), its size (a number of pt; built-in 0.9 em)
 * and its colour (built-in: the text's).
 */
function styleTypst(
  style: {font: FontRole; size?: number; color?: string},
  context: SlotsContext,
): string {
  const family = context.families?.[style.font];
  const parts = [
    ...(style.font === 'body' || family === undefined
      ? []
      : [`font: ${typstString(family)}`]),
    `size: ${style.size === undefined ? '0.9em' : `${style.size}pt`}`,
    ...(style.color === undefined
      ? []
      : [`fill: rgb(${typstString(style.color)})`]),
  ];
  return `set text(${parts.join(', ')})`;
}

/**
 * RPG Publisher US-023 | AC-8: the `runningHeader` item's function, one
 * implementation for the header and the footer (SCAR-017): the content that
 * today's header prints on the page, or none. `big` is the size of the bold
 * "(continued)" line, which keeps the body size (it always has).
 */
function titleHelper(
  level: number,
  kind: {blank: boolean; part: boolean; continued: boolean},
): string {
  const code = runningTitleCode(
    level,
    kind,
    (v) => v,
    (v) => `text(size: big, ${v})`,
  );
  return `#let o2t-furniture-title(big) = {\n  ${code}\n}`;
}

/**
 * RPG Publisher US-023 | AC-1, AC-2, AC-6, AC-7, AC-9, AC-10: `o2t-folio-row`,
 * the row of a half: the items of its three slots on one baseline, 1 em apart,
 * with the rooms of AC-6 (text wraps, a picture or the marginalia row is
 * scaled), mirrored on left-hand pages of a facing book, a picture's size and
 * place by `rowAlign` within the limits of its half (the footer's of US-021
 * AC-10 and AC-11, the header's mirrored: `up` is the room from the baseline
 * to 3 mm inside the trim edge in a header and to the text area's foot in a
 * footer, `down` the other way). A row is a zero-height box placed at the
 * half's baseline, so it never changes the pagination (SCAR-021).
 *
 * Measured at G0 and G2 (Typst 0.14.2): the header's baseline is the bottom of
 * its region (0.7 × the margin from the page edge), the footer's the top of its
 * region plus the cap height; text is placed top-aligned in a footer (its
 * lines go down) and bottom-aligned in a header (its lines go up).
 */
function slotRowHelper(
  rowAlign: string,
  trimMm: number,
  uses: {marginalia: boolean; pictures: boolean},
): string {
  const flex = uses.marginalia || uses.pictures;
  // The picture's room and size are written only for a book that draws a picture or the marginalia (nothing of them is written otherwise).
  const pictureBlock = flex
    ? `  let row-align = ${typstString(rowAlign)}
  let trim = ${trimMm}mm
`
    : '';
  return `#let o2t-folio-row(half, slots, facing, mirror, big, first) = layout(size => {
  let p = here().page()
  let header = half == "header"
${pictureBlock}  let width = size.width
  let gap = 1em.to-absolute()
  let cap = measure(text(top-edge: "cap-height", bottom-edge: "baseline", "H")).height
  let leading = par.leading.to-absolute()
${
  flex
    ? `  let margin = (if header { page.margin.top } else { page.margin.bottom }).length.to-absolute()
  // The room above the baseline (up) and below it (down) that a picture may use.
  let up = if header { size.height - trim - 3mm } else { margin - size.height + cap }
  let down = if header { margin - size.height } else { margin - up - trim - 3mm }
  let picture(source, lines, tag, original) = {
    let target = lines * cap + (lines - 1) * leading
    let lim-up = if row-align == "center" { 2 * up - cap } else { up }
    let lim-down = if row-align == "center" { 2 * down + cap } else { down + cap }
    // The text side is the lower one in a header and the upper one in a footer; a tie within 0.01 pt is the text side.
    let lower = if row-align == "bottom" { false } else if row-align == "top" { true }
      else if header { not (lim-up + 0.01pt < lim-down) } else { lim-down + 0.01pt < lim-up }
    let limit = if lower { lim-down } else { lim-up }
    let fits = limit >= 1pt and target < limit + 0.01pt
    let fact = if not fits {
      let printed = if limit < 1pt { 0 } else { (limit + leading) / (cap + leading) }
      [#metadata((..tag, lines: printed, side: if lower { "lower" } else { "upper" }, half: half)) <${MARGINALIA_PICTURE_LABEL}>]
    }
    if limit < 1pt { return (w: 0pt, body: fact) }
    let h = if fits { target } else { limit }
    let w = original.width * (h / original.height)
    let img = image(source, width: w, height: h)
    let placed = if row-align == "top" { place(top + left, dy: -cap, fact + img) }
      else if row-align == "center" { place(horizon + left, dy: -cap / 2, fact + img) }
      else { place(bottom + left, fact + img) }
    (w: w, body: box(width: w, height: 0pt, placed))
  }
`
    : ''
}  let evaluate(item) = {
    let kind = item.k
    if kind == "text" {
      let body = text(item.v)
      (w: measure(body).width, body: body)
    } else if kind == "num" {
      if here().page-numbering() == none { return none }
      let body = counter(page).display()
      (w: measure(body).width, body: body)
    } else if kind == "title" {
      let title = o2t-furniture-title(big)
      if title == none { return none }
      let body = [#title]
      (w: measure(body).width, body: body)
    }${
      uses.marginalia
        ? ` else if kind == "marg" {
      if item.at("coupled", default: false) and here().page-numbering() == none { return none }
      let own = o2t-marginalia(p)
      if own == none { return none }
      let words = {
        show image.where(width: auto): it => picture(it.source, item.lines, (..item.tag, line: own.line), measure(it)).body
        own.body
      }
      let wide = measure(words).width
      (w: wide, inner: box(width: wide, words), flex: true, hang: item.at("hang", default: false), line: own.line, item: item.tag.at("item", default: none))
    }`
        : ''
    }${
      uses.pictures
        ? ` else {
      let made = picture(item.src, item.lines, item.tag, measure(image(item.src)))
      (w: made.w, inner: made.body, flex: true)
    }`
        : ''
    }
  }
  let flip = facing and mirror and calc.even(p)
  let order(list) = if flip { list.rev() } else { list }
  let pieces(list) = list.map(evaluate).filter(x => x != none)
  let left-pieces = pieces(order(if flip { slots.right } else { slots.left }))
  let centre-pieces = pieces(slots.centre)
  let right-pieces = pieces(order(if flip { slots.left } else { slots.right }))
  let hanging(x) = x.at("hang", default: false)
  let flexible(x) = x.at("flex", default: false)
  let counted(ps) = ps.filter(x => x.w > 0pt and not hanging(x))
  let natural(ps) = {
    let c = counted(ps)
    calc.min(c.map(x => x.w).sum(default: 0pt) + gap * calc.max(c.len() - 1, 0), width)
  }
  let wl = natural(left-pieces)
  let wc = natural(centre-pieces)
  let wr = natural(right-pieces)
  // What a slot claims from the others: its own width, but a slot with a picture or the row is scaled to what is left, so it claims none.
  let claim(ps, w) = if counted(ps).any(flexible) { 0pt } else { w }
  let sides = calc.max(claim(left-pieces, wl), claim(right-pieces, wr))
  let centre-room = if sides == 0pt { width } else { calc.max(width - 2 * sides - 2 * gap, 0pt) }
  let c = calc.min(wc, centre-room)
  let side-room(other) = if wc > 0pt { calc.max((width - c) / 2 - gap, 0pt) } else if other > 0pt { calc.max(width - other - gap, 0pt) } else { width }
  let scales(ps, room) = {
    let c = counted(ps)
    let fixed = c.filter(x => not flexible(x)).map(x => x.w).sum(default: 0pt) + gap * calc.max(c.len() - 1, 0)
    let remaining = room - fixed
    let out = ()
    for x in ps {
      if flexible(x) and x.w > 0pt and not hanging(x) {
        let s = calc.clamp(remaining / x.w, 0, 1)
        remaining -= x.w * s
        out.push(s)
      } else { out.push(1) }
    }
    out
  }
${
  flex
    ? `  let shown(x, s) = {
    if not flexible(x) { return x.body }
    let small = if s < 1 and x.at("line", default: none) != none and gap / 1pt * s < ${SMALLEST_PT} [#metadata((line: x.line, pt: gap / 1pt * s, item: x.item)) <${MARGINALIA_SMALL_LABEL}>]
    box(width: x.w * s, height: 0pt, place(bottom + left, small + scale(x: s * 100%, y: s * 100%, origin: bottom + left, x.inner)))
  }
`
    : '  let shown(x, s) = x.body\n'
}  let realize(ps, room, al) = {
    let has-flex = counted(ps).any(flexible)
    let s = if has-flex { scales(ps, room) } else { ps.map(x => 1) }
    // A zero-width strut of the cap height gives a line of pictures alone the baseline a line of text has.
    let body = box(width: 0pt, height: cap)
    let total = 0pt
    let seen = false
    for (i, x) in ps.enumerate() {
      let counts = x.w > 0pt and not hanging(x)
      if counts and seen { body += h(gap) }
      if counts { seen = true; total += x.w * s.at(i) }
      if not hanging(x) { body += shown(x, s.at(i)) }
    }
    let sw = total + gap * calc.max(counted(ps).len() - 1, 0)
    if not has-flex and sw > room + 0.01pt {
      (w: room, body: box(width: room, align(al, body)))
    } else { (w: sw, body: box(width: sw, body)) }
  }
  let a = realize(left-pieces, side-room(claim(right-pieces, wr)), left)
  let m = realize(centre-pieces, centre-room, center)
  let b = realize(right-pieces, side-room(claim(left-pieces, wl)), right)
  let anchor = if header { bottom + left } else { top + left }
  let hang-piece = centre-pieces.filter(hanging).at(0, default: none)
  box(width: width, height: 0pt, {
    // The order the marks are written in (the text order of the page): left to right, but the built-in's centre of a single page is first, as its folio always was (\`first\`).
    if first { place(anchor, dx: (width - m.w) / 2, m.body) }
    place(anchor, a.body)
    if not first { place(anchor, dx: (width - m.w) / 2, m.body) }
    place(anchor, dx: width - b.w, b.body)
    if hang-piece != none and hang-piece.w > 0pt {
      let room = calc.max((width - m.w) / 2 - gap, 0pt)
      let s = calc.clamp(room / hang-piece.w, 0, 1)
      place(anchor, dx: (width + m.w) / 2 + gap, box(width: hang-piece.w * s, box(width: 0pt, height: cap) + shown(hang-piece, s)))
    }
  })
})`;
}

/**
 * RPG Publisher US-023 | AC-1 to AC-10: the preamble rule `page-furniture`
 * for a book whose furniture is not the built-in's untouched: the header and
 * the footer drawn from their slots (`furnitureModel`), or null when neither
 * half has an item (the template's header and footer, if any, then print:
 * AC-14). Page numbers are on when a `pageNumber` item is anywhere (AC-4).
 *
 * A half writes its rule only where it has an item; with page numbers on and
 * no footer, `footer: none` keeps Typst from drawing its own number.
 * RPG Publisher US-019 AC-5: both halves are empty on the page of a placed
 * picture; the page still counts. The running header item hides where today's
 * header hides (`runningTitleCode`).
 */
export function slotsFurnitureRule(
  furniture: PageFurniture,
  facingPages: boolean,
  breaks: boolean,
  book: BookFurniture,
  context: SlotsContext,
): string | null {
  const model = furnitureModel(furniture);
  const drawn: SlotsContext = {
    ...context,
    marginalia: book.marginalia === true,
  };
  const set = facingPages ? 'facing' : 'single';
  const halves = (['header', 'footer'] as const).filter((name) =>
    hasItems(model[name][set]),
  );
  if (halves.length === 0) return null;
  const items = (kind: FurnitureItem['kind']): boolean =>
    halves.some((name) => hasKind(model[name][set], kind));
  const title = items('runningHeader');
  const marginalia = items('marginalia') && book.marginalia === true;
  const parts: string[] = [];
  const numbering =
    book.front === 'roman' ? '"i"' : book.front === 'none' ? 'none' : '"1"';
  if (model.pageNumbers) parts.push(`numbering: ${numbering}`);
  const unlessPlaced = (body: string): string =>
    book.placed === true
      ? `if o2t-placed-on(here().page()).len() == 0 { ${body} }`
      : body;
  for (const name of ['header', 'footer'] as const) {
    const half = model[name];
    const slots = half[set];
    if (!hasItems(slots)) continue;
    const big =
      half.style.size === undefined ? 'text.size' : `${half.style.size}pt`;
    const call = `o2t-folio-row(${typstString(name)}, ${slotsTypst(name, slots, half.explicit, furniture, drawn)}, ${facingPages}, ${model.mirror}, big, ${!half.explicit && !facingPages})`;
    parts.push(
      `${name}: context { ${unlessPlaced(`let big = ${big}; ${styleTypst(half.style, drawn)}; ${call}`)} }`,
    );
  }
  if (
    model.pageNumbers &&
    !halves.includes('footer') &&
    context.template !== true
  )
    parts.push('footer: none');
  const helpers: string[] = [];
  const blank = title && breaks;
  const part = title && book.parts;
  if (title) helpers.push(RUNNING_TEXT_HELPER, RUNNING_TITLE_HELPER);
  if (blank || (marginalia && breaks)) helpers.push(O2T_BLANK_HELPER);
  if (marginalia)
    helpers.push(
      marginaliaResolver({
        blank: breaks,
        fullImage: book.fullImageFolio === true,
      }),
    );
  if (part) helpers.push(O2T_PART_HELPER);
  if (title && book.continued === true)
    helpers.push(
      O2T_CONTINUED_HELPER,
      O2T_CHAPTER_HEADER_HELPER,
      O2T_TAIL_HEADER_HELPER,
    );
  if (title)
    helpers.push(
      titleHelper(furniture.runningHeaderLevel, {
        blank,
        part,
        continued: book.continued === true,
      }),
    );
  const rowAlign =
    furniture.rowVerticalAlign ?? BUILTIN_DEFAULTS.page.rowVerticalAlign;
  helpers.push(
    slotRowHelper(
      rowAlign === 'centre' ? 'center' : rowAlign,
      book.trimMm ?? 0,
      {marginalia, pictures: items('picture')},
    ),
  );
  return [...helpers, `#set page(${parts.join(', ')})`].join('\n');
}
