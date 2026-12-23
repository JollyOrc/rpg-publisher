// US-016: the Typst of callouts. The only file that writes `#callout(`,
// `callout-styles` and `o2t-callout-icon` (SCAR-017; a text check in the
// US-016 tests). Pure: no
// Obsidian, Node, or I/O imports. Recognising a callout and resolving its style
// is core/markers; this file only writes text.
//
// Transforms used (shared-utility register): typstString for style names,
// families and icon paths; ptLength for numbers; colours lower-cased.
import {
  defaultCalloutTitle,
  resolveCalloutStyle,
  type CalloutStyle,
  type CalloutsSettings,
} from '../markers';
import {formatMm, type PageGeometry} from '../layout/page-setup';
import {COLUMNS_FLAG_KEY} from './columns';
import {ptLength} from './length';
import {typstString} from './typst-string';

/**
 * US-016 AC-11: the helper the body calls. Measured with Typst 0.14.2: every
 * composed shape compiles; `breakable` lets the box cross pages (AC-14) and
 * `sticky` keeps the title with the first body line (sweep in the tests).
 * US-016 AC-14b (#116): when that first thing is a picture the fit rule
 * handles, its probe is `sticky` too (`stickFirstFitProbe`, `emit/image.ts`),
 * so the title goes with the picture and not with the empty probe.
 */
export const CALLOUT_HELPER = [
  '#let callout(style, title: none, body) = {',
  '  let s = callout-styles.at(style)',
  '  let txt = (:)',
  '  if s.font != none { txt.insert("font", s.font) }',
  '  if s.size != none { txt.insert("size", s.size) }',
  '  block(width: 100%, breakable: true, fill: s.fill, stroke: s.stroke, inset: s.inset, {',
  '    set text(..txt)',
  '    if title != none {',
  '      block(sticky: true, below: 0.6em, text(fill: s.title-color, weight: "bold", {',
  '        if s.icon != none { box(image(s.icon, height: 1em), baseline: 0.15em); h(0.4em) }',
  '        title',
  '      }))',
  '    }',
  '    body',
  '  })',
  '}',
].join('\n');

/** RPG Publisher US-021 AC-6: the part of the page a margin icon looks at. */
export type IconPage = Pick<
  PageGeometry,
  'facingPages' | 'margins' | 'slug' | 'bleed'
>;

/** RPG Publisher US-021 AC-6: mm kept free between a margin icon and the trim. */
const ICON_TRIM_MM = 2;

/**
 * RPG Publisher US-021 AC-6 (#81): a box further from the outer margin than
 * the text area divided by this has something else beside it: the outer
 * column, a statblock or an entry's picture. Nested boxes and list indents of
 * three levels stay below it (measured on A5).
 */
const ICON_FAR_SHARE = 6;

/**
 * RPG Publisher US-021 | AC-6: the callout helper when a used style has a
 * margin icon; a style without one is drawn as by {@link CALLOUT_HELPER}.
 * Measured with Typst 0.14.2 (2026-12-16).
 *
 * `o2t-callout-icon(glyph, stroke, title)` gives `(margin, line)`, read where
 * it stands: `margin` true for the outer margin, and the title line with the
 * glyph. In the margin the glyph hangs on the title's baseline from a box
 * without size, so no text moves (a first word wider than the line would
 * drop below it; only then a word joiner holds the two, as a PDF reader finds
 * it in the text); else it stands before the title. It goes
 * to the margin when glyph, gap (half an em past the border) and
 * ${ICON_TRIM_MM} mm before the trimmed edge fit there, and the box is not away from it
 * (ICON_FAR_SHARE): in the inner column, or beside a statblock or a
 * picture that stands on the outer side (#81).
 *
 * The inline glyph adds nothing to the height of its line: one from a
 * fallback font is taller than the title and would look like a moved line.
 *
 * In a column the side depends on where the box falls. A glyph that costs a
 * line only when it is inline would move the box, and with it the side, back
 * and forth (SCAR-021), so there it is inline in both columns: beside a title
 * that just fills its line, and in a box without a title.
 *
 * The title line is as wide as its box: a centring template would shift a
 * shorter one, and the position read here with it.
 *
 * The glyph's own position is read inside its box: at the start of a line Typst
 * gives the position before the line is aligned (a centring template).
 *
 * Without a title the glyph hangs at the first line of the body, or has a
 * line of its own when inline.
 */
function calloutHelperWithIcons(page: IconPage): string {
  const {facingPages, margins, slug, bleed = 0} = page;
  const room = margins.outside - slug - bleed - ICON_TRIM_MM;
  const icon = `#let o2t-callout-icon(glyph, stroke, width, title) = {
  let outside = ${formatMm(margins.outside)}
  let area = page.width - outside - ${formatMm(margins.inside)}
  let mark = text(top-edge: "baseline", bottom-edge: "baseline", glyph)
  let wide = measure(mark).width
  let gap = 0.5em.to-absolute() + if stroke == none { 0pt } else { stroke.thickness / 2 }
  let pos = here().position()
  let on-left = ${facingPages ? 'calc.even(here().page())' : 'false'}
  let far = area / ${ICON_FAR_SHARE}
  let narrow = width < area - far
  let away = narrow and far < if on-left { pos.x - outside } else { page.width - outside - pos.x - width }
  let inline = if title == none { glyph } else { mark + sym.space.nobreak + title }
  let high(it) = measure(block(width: width, it)).height
  let moves = narrow and high(inline) > high(title)
  if away or moves or gap + wide > ${formatMm(room)} { return (margin: false, line: inline) }
  let x = if on-left { outside - gap - wide } else { page.width - outside + gap }
  let hang = box(context place(top + left, dx: x - here().position().x, mark))
  (margin: true, line: if title != none and high(hang + title) > high(title) { hang + sym.wj + title } else { hang + title })
}`;
  const line = (body: string): string =>
    `block(sticky: true, below: 0.6em, text(fill: s.title-color, weight: "bold", ${body}))`;
  return [
    icon,
    '#let callout(style, title: none, body) = {',
    '  let s = callout-styles.at(style)',
    '  let txt = (:)',
    '  if s.font != none { txt.insert("font", s.font) }',
    '  if s.size != none { txt.insert("size", s.size) }',
    '  block(width: 100%, breakable: true, fill: s.fill, stroke: s.stroke, inset: s.inset, {',
    '    set text(..txt)',
    '    let head = if title != none {',
    '      if s.icon != none { box(image(s.icon, height: 1em), baseline: 0.15em); h(0.4em) }',
    '      title',
    '    }',
    '    if s.margin-icon == none {',
    `      if title != none { ${line('head')} }`,
    '      body',
    '    } else if title != none {',
    `      ${line('layout(size => block(width: 100%, o2t-callout-icon(s.margin-icon, s.stroke, size.width, head).line))')}`,
    '      body',
    '    } else {',
    '      layout(size => {',
    '        let glyph = text(fill: s.title-color, weight: "bold", s.margin-icon)',
    '        let icon = o2t-callout-icon(glyph, s.stroke, size.width, none)',
    '        if icon.margin { place(top + left, dy: measure[X].height, icon.line) }',
    '        else { block(sticky: true, below: 0.6em, icon.line) }',
    '        body',
    '      })',
    '    }',
    '  })',
    '}',
  ].join('\n');
}

/**
 * RPG Publisher US-021 | AC-8 (#99): the callout helper when a used style has
 * a margin picture; the same `o2t-callout-icon` and `callout` as
 * {@link calloutHelperWithIcons}, which a style with a character, or none,
 * still gets through the same code paths. Measured with Typst 0.14.2
 * (2026-12-20).
 *
 * The picture is `lines` title lines high, N × cap height + (N − 1) × leading
 * of the title's font (D1; the helper reads both where it stands, in the
 * title), at its aspect ratio. Margin or inside is decided as for a character
 * with the picture's width: the outer margin when picture, gap and
 * ${ICON_TRIM_MM} mm fit, the box is not away from it (ICON_FAR_SHARE),
 * and the picture is not inline-costly: inline it costs height when it is
 * taller than a line (it stands in the title's line, which sits on its foot),
 * or when it makes a 1-line title wrap, or in a box without a title (its own
 * line). A picture taller than one line is also inline in both columns of a
 * stretch (D7: a margin picture there let a box near the column end change
 * column and side, SCAR-021; the state is set by `o2t-columns`), but not
 * elsewhere: beside a statblock or an entry's picture the rules of AC-6
 * (`away`) decide (Q5).
 *
 * In the margin the picture hangs from a box without size, level with the top
 * of the capitals of the title's first line (of the first body line without a
 * title), and no text moves. Whose foot would fall below the text area moves
 * up to end at its foot (D3). Inside the box a picture wider than the box is
 * shrunk to its inner width, shape kept (Q2); the title follows it after an
 * ordinary space, so with no room beside it the title starts on the next
 * title line at the start of the text (Q6).
 */
function calloutHelperWithPictures(page: IconPage): string {
  const {facingPages, margins, slug, bleed = 0} = page;
  const room = margins.outside - slug - bleed - ICON_TRIM_MM;
  const icon = `#let o2t-callout-icon(glyph, stroke, width, title, lines) = {
  let outside = ${formatMm(margins.outside)}
  let area = page.width - outside - ${formatMm(margins.inside)}
  let pic = lines != none
  let cap = measure(text(top-edge: "cap-height", bottom-edge: "baseline", "X")).height
  let mark = if pic { image(glyph, height: lines * cap + (lines - 1) * par.leading.to-absolute()) } else { text(top-edge: "baseline", bottom-edge: "baseline", glyph) }
  let wide = measure(mark).width
  let gap = 0.5em.to-absolute() + if stroke == none { 0pt } else { stroke.thickness / 2 }
  let pos = here().position()
  let on-left = ${facingPages ? 'calc.even(here().page())' : 'false'}
  let far = area / ${ICON_FAR_SHARE}
  let narrow = width < area - far
  let away = narrow and far < if on-left { pos.x - outside } else { page.width - outside - pos.x - width }
  let fit = if pic and wide > width { image(glyph, width: width) } else { mark }
  let inline = if title == none { if pic { fit } else { glyph } } else if pic { box(fit) + (if wide > width { [ ] } else { sym.space.nobreak }) + title } else { mark + sym.space.nobreak + title }
  let high(it) = measure(block(width: width, it)).height
  let tall = pic and lines > 1
  let columns = state("${COLUMNS_FLAG_KEY}", false).get()
  let moves = narrow and (if pic { title == none or (tall and columns) or (not tall and high(inline) > high(title)) } else { high(inline) > high(title) })
  if away or moves or gap + wide > ${formatMm(room)} { return (margin: false, line: inline) }
  let x = if on-left { outside - gap - wide } else { page.width - outside + gap }
  let foot = page.height - ${formatMm(margins.bottom)}
  let hang = box(context {
    let y = here().position().y
    let shift = if pic { calc.min(0pt, foot - (y - cap + measure(mark).height)) } else { 0pt }
    place(top + left, dx: x - here().position().x, dy: if pic { shift - cap } else { 0pt }, mark)
  })
  (margin: true, line: if title != none and high(hang + title) > high(title) { hang + sym.wj + title } else { hang + title })
}`;
  const line = (body: string): string =>
    `block(sticky: true, below: 0.6em, text(fill: s.title-color, weight: "bold", ${body}))`;
  return [
    icon,
    '#let callout(style, title: none, body) = {',
    '  let s = callout-styles.at(style)',
    '  let txt = (:)',
    '  if s.font != none { txt.insert("font", s.font) }',
    '  if s.size != none { txt.insert("size", s.size) }',
    '  block(width: 100%, breakable: true, fill: s.fill, stroke: s.stroke, inset: s.inset, {',
    '    set text(..txt)',
    '    let head = if title != none {',
    '      if s.icon != none { box(image(s.icon, height: 1em), baseline: 0.15em); h(0.4em) }',
    '      title',
    '    }',
    '    if s.margin-icon == none {',
    `      if title != none { ${line('head')} }`,
    '      body',
    '    } else if title != none {',
    `      ${line('layout(size => block(width: 100%, o2t-callout-icon(s.margin-icon, s.stroke, size.width, head, s.margin-lines).line))')}`,
    '      body',
    '    } else {',
    '      layout(size => {',
    '        let pic = s.margin-lines != none',
    '        let glyph = if pic { s.margin-icon } else { text(fill: s.title-color, weight: "bold", s.margin-icon) }',
    '        let icon = o2t-callout-icon(glyph, s.stroke, size.width, none, s.margin-lines)',
    '        if icon.margin { place(top + left, dy: measure[X].height, icon.line) }',
    '        else { block(sticky: true, below: 0.6em, icon.line) }',
    '        body',
    '      })',
    '    }',
    '  })',
    '}',
  ].join('\n');
}

/** What the emitter learns about one callout type (US-016 AC-3, AC-8, AC-10). */
export interface CalloutChoice {
  /** The style name to write (`default` for an unknown type). */
  name: string;
  /** False for a type without style or alias (warning of AC-10). */
  known: boolean;
  /** The plain-text title when the header has none ('' = no title line). */
  defaultTitle: string;
  /**
   * US-028 AC-6: the pt the box takes below its body: the style's inset plus
   * its border width (measured 2026-10-28, 2026-10-29).
   */
  reserve: number;
}

/** Resolves callout types for the emitter and remembers the styles it used. */
export interface CalloutRecorder {
  use(type: string, typed: string): CalloutChoice;
  /** The used styles by name, sorted by name (AC-11). */
  used(): ReadonlyMap<string, CalloutStyle>;
}

/**
 * US-016 | AC-8, AC-10, AC-11: A recorder over the preset's `callouts`.
 *
 * `use` resolves a type with `resolveCalloutStyle` and remembers the style
 * under its name; `used` lists them sorted by name (code-unit order), so the
 * dictionary does not depend on the order of the note. No warnings here: the
 * emitter reports unknown types at the header line.
 */
export function createCalloutRecorder(
  settings: CalloutsSettings = {},
): CalloutRecorder {
  const styles = new Map<string, CalloutStyle>();
  return {
    use(type, typed) {
      const {name, style, known} = resolveCalloutStyle(type, settings);
      styles.set(name, style);
      return {
        name,
        known,
        defaultTitle: defaultCalloutTitle(typed, style),
        reserve: style.inset + style.border.width,
      };
    },
    used() {
      return new Map(
        [...styles].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      );
    },
  };
}

/**
 * US-016 | AC-2, AC-6: One callout call in the layout of a quote (US-001
 * AC-6b): the call on its own line, the body indented by 2, `]` alone.
 *
 * `title` is Typst markup already escaped by the caller, or null for
 * `title: none`; `body` is the rendered body already indented by the caller
 * (the block emitter's `indent`); '' gives an empty body `[⏎]`. The style
 * name goes through typstString.
 */
export function emitCallout(
  name: string,
  title: string | null,
  body: string,
): string {
  const head = `#callout(${typstString(name)}, title: ${
    title === null ? 'none' : `[${title}]`
  })[`;
  return body === '' ? `${head}\n]` : `${head}\n${body}\n]`;
}

/** A used style with the font and icon the pipeline resolved (AC-12, AC-13). */
export interface CalloutStyleEntry {
  name: string;
  style: CalloutStyle;
  /** The family as the font reports it, or null for the body font. */
  family: string | null;
  /** The icon's path below the export folder, or null for none. */
  icon: string | null;
  /**
   * RPG Publisher US-021 AC-8: the margin picture's path below the export
   * folder, or null (a character, none, or a picture that was not found).
   */
  marginImage: string | null;
}

const colour = (hex: string): string =>
  `rgb(${typstString(hex.toLowerCase())})`;

/**
 * US-016 | AC-11: The preamble rule `callouts`: the dictionary of the used
 * styles in the order given (the caller sorts by name) and the helper.
 *
 * Writes `fill: none` for no fill, `stroke: none` for border width 0, numbers
 * through ptLength, colours lower-cased in `rgb("…")`, family and icon path
 * through typstString. Returns null without entries (no callout, no rule).
 *
 * RPG Publisher US-021 AC-6, AC-7: only when one of them has a margin icon
 * every style gets `margin-icon` and the helper is the one that draws it on
 * `page`; else the text is as it was. RPG Publisher US-021 AC-8: when one of
 * them has a margin picture, every style also gets `margin-lines` (the lines
 * of a found picture, else `none`), `margin-icon` is the picture's path below
 * the export folder, and the helper is the one that draws pictures.
 */
export function calloutStylesRule(
  entries: readonly CalloutStyleEntry[],
  page: IconPage,
): string | null {
  if (entries.length === 0) return null;
  const icons = entries.some(({style}) => style.marginIcon !== undefined);
  const pictures = entries.some(({marginImage}) => marginImage !== null);
  const lines = entries.map(({name, style, family, icon, marginImage}) => {
    const fields = [
      `fill: ${style.fill === null ? 'none' : colour(style.fill)}`,
      `stroke: ${
        style.border.width === 0
          ? 'none'
          : `${ptLength(style.border.width)} + ${colour(style.border.color)}`
      }`,
      `inset: ${ptLength(style.inset)}`,
      `title-color: ${colour(style.title.color)}`,
      `font: ${family === null ? 'none' : typstString(family)}`,
      `size: ${style.font.size === null ? 'none' : ptLength(style.font.size)}`,
      `icon: ${icon === null ? 'none' : typstString(icon)}`,
      ...(icons
        ? [
            `margin-icon: ${marginImage !== null ? typstString(marginImage) : style.marginIcon === undefined ? 'none' : typstString(style.marginIcon)}`,
          ]
        : []),
      ...(pictures
        ? [
            `margin-lines: ${marginImage !== null ? String(style.marginIconLines ?? 1) : 'none'}`,
          ]
        : []),
    ];
    return `  ${typstString(name)}: (${fields.join(', ')}),`;
  });
  return [
    '#let callout-styles = (',
    ...lines,
    ')',
    pictures
      ? calloutHelperWithPictures(page)
      : icons
        ? calloutHelperWithIcons(page)
        : CALLOUT_HELPER,
  ].join('\n');
}
