// RPG Publisher US-021 (#49, #76, #77) AC-2 to AC-4, AC-9: the Typst of the
// section marginalia: the mark at a heading of level 1 to 3 and the resolver
// the folio row reads it by. The only place in `src` that writes
// `o2t-marginalia` and `o2t-marginalia-image`; the row itself is drawn in
// `furniture-slots.ts` (SCAR-017).
// Pure: no Obsidian, Node, or I/O imports.
import {PART_START_LABEL} from './breaks';
import type {Warning} from './context';
import {escapeMarkup} from './escape-markup';
import type {RowVerticalAlign} from '../layout/page-setup';
import {BUILTIN_DEFAULTS} from '../presets/schema';
import {typstString} from './typst-string';

const LABEL = 'o2t-marginalia';

/** AC-3 (owner, 2026-12-16): a row shrunk below this many points warns. */
const SMALLEST_PT = 6;

/** AC-2, AC-4: a piece of the row: text, or an image by its path beside the `.typ`. */
export type MarginaliaPiece = {text: string} | {image: string};

/**
 * AC-2, AC-4, AC-9: the mark after a heading: its section's pieces in their order, or
 * none, which clears the row; so does a row with nothing left to print (its
 * only image is missing). Blanks at both ends are dropped. `line` is the
 * declaration's, for {@link marginaliaSmallWarnings}. It follows the heading, because a mark before one can stay on the
 * page before it. It draws nothing.
 */
export function marginaliaMark(
  pieces: readonly MarginaliaPiece[],
  line: number,
): string {
  const row = pieces
    .map((piece, index) =>
      'image' in piece
        ? `#${LABEL}-image(${typstString(piece.image)});`
        : escapeMarkup(piece.text, {atBlockStart: index === 0}),
    )
    .join('')
    .trim();
  return `#metadata(${row === '' ? 'none' : `(line: ${line}, body: [${row}])`}) <${LABEL}>`;
}

/** What else is in the book that the row has to look at. */
export interface MarginaliaPages {
  /** Pages can be added by a break (`o2t-blank` is written). */
  blank: boolean;
  /** Creature pictures with a page of their own keep their folio. */
  fullImage: boolean;
}

/**
 * US-021 AC-2, AC-3, AC-9; RPG Publisher US-023 | AC-7: the resolver of the
 * chapter marginalia (`o2t-marginalia-image`, `o2t-marginalia`), used by the
 * one row drawing of `furniture-slots.ts` (SCAR-017). `o2t-marginalia(p)` is the
 * value for page `p`: that of the last mark before the row that asks, which is
 * the last one on or before page `p` (AC-9: only the marks before it are
 * queried, so the cost does not grow with pages × marks; measured at #100 G0).
 * The start of the contents, the back notes or the padding (`o2t-part-start`,
 * no value) ends a chapter too. None on a page added by a break and on a
 * creature's picture page.
 */
export function marginaliaResolver(pages: MarginaliaPages): string {
  const off = [
    ...(pages.blank ? ['o2t-blank(p)'] : []),
    ...(pages.fullImage
      ? [
          'query(<o2t-entry>).any(m => m.value.at("layout", default: none) == "full-image" and m.value.page + 1 == p)',
        ]
      : []),
  ];
  return `#let o2t-marginalia-image(path) = image(path, width: auto)
#let o2t-marginalia(p) = {
${off.length === 0 ? '' : `  if ${off.join(' or ')} { return none }\n`}  let marks = query(selector(<${LABEL}>).or(<${PART_START_LABEL}>).before(here()))
  if marks.len() == 0 { none } else { marks.last().value }
}`;
}

/**
 * AC-3: one `MARGINALIA_SMALL` per declaration whose row was shrunk below
 * the readable size, at its line, with the smallest size on any page
 * (rounded down to 0.1 pt, so it never reads as the limit itself). `values`
 * are the facts of one compile, one per page; any other shape is ignored.
 */
export function marginaliaSmallWarnings(values: readonly unknown[]): Warning[] {
  const smallest = new Map<number, {pt: number; item: string | null}>();
  for (const value of values) {
    if (typeof value !== 'object' || value === null) continue;
    const {line, pt, item} = value as Record<string, unknown>;
    if (typeof line !== 'number' || typeof pt !== 'number') continue;
    const seen = smallest.get(line);
    if (seen === undefined || pt < seen.pt)
      smallest.set(line, {pt, item: typeof item === 'string' ? item : null});
  }
  // RPG Publisher US-023 AC-6: an explicit slot's row names its slot.
  return [...smallest].map(([line, {pt, item}]) => ({
    code: 'MARGINALIA_SMALL',
    message: `The chapter marginalia are printed at ${(Math.floor(pt * 10) / 10).toFixed(1)} pt to fit ${item === null ? 'beside the page number' : `in ${item.replace(/\[\d+\]$/, '')}`} (under ${SMALLEST_PT} pt); shorten them`,
    line,
  }));
}

/** US-021 AC-10: the chosen picture height and its source in the preset chain. */
export interface MarginaliaPictureSetting {
  lines: number;
  source: {preset: string} | 'defaults' | 'built-in';
  /**
   * US-021 AC-11: the row's vertical alignment, named by a lower-side message.
   * The preview's count does not read it, so it may be missing.
   */
  align?: RowVerticalAlign | 'centre';
  /**
   * RPG Publisher US-023 AC-9: the active preset's name, which the messages of
   * the header's and the explicit slots' pictures name; absent where the
   * export does not know it.
   */
  preset?: string;
}

/**
 * US-021 AC-10: report the least room available on any page, once per
 * declaration. Zero means the picture was omitted. Otherwise round down to
 * a tenth of a line. Ignore malformed facts from the compiler.
 *
 * US-021 AC-11: a fact carries the `side` that ran out, `upper` (the text
 * area's foot; AC-10's texts) or `lower` (3 mm inside the trim edge; the text
 * names `page.rowVerticalAlign`). No `side` is the upper one. Where pages
 * differ, the page with the fewest lines names the side; at equal lines the
 * upper side wins, whatever the order of the facts.
 */
export function marginaliaPictureWarnings(
  values: readonly unknown[],
  setting: MarginaliaPictureSetting = {
    lines: BUILTIN_DEFAULTS.page.marginaliaPictureLines,
    source: 'built-in',
  },
): Warning[] {
  const slotFacts = values.filter(isSlotFact);
  return [
    ...builtinPictureWarnings(
      values.filter((value) => !isSlotFact(value)),
      setting,
    ),
    ...slotPictureWarnings(slotFacts, setting),
  ];
}

/** The fact of a picture of an explicit slot or of the header: it names its item. */
function isSlotFact(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>)['item'] === 'string'
  );
}

/**
 * RPG Publisher US-023 | AC-9: one `MARGINALIA_PICTURE_SHRUNK` per picture
 * item of an explicit slot or of the header (per declaration for the
 * marginalia item, as US-021 AC-10), at its line, with the fewest lines on any
 * page, rounded down to 0.1. The fact names the `half` and the `side` that ran
 * out: `upper` is the text's side in a footer and the trim edge's in a header;
 * where pages differ the page with the fewest lines names the side, and at the
 * same lines the text side. The texts (AC-9): `The header picture "<path>" is
 * set to 3 lines (page.header.right[1] of preset "Book") but only 2.5 lines fit
 * between the header and the text; it is printed at 2.5 lines`, `… below the
 * trim edge with page.rowVerticalAlign "bottom" (3 mm are kept clear for the
 * cut) …` (`above` in a footer), `… but no room is left …; it is not printed (a
 * larger top margin gives it room)` (`bottom margin` in a footer).
 */
function slotPictureWarnings(
  values: readonly unknown[],
  setting: MarginaliaPictureSetting,
): Warning[] {
  interface Seen {
    line: number;
    lines: number;
    trim: boolean;
    half: 'header' | 'footer';
    item: string;
    path: string | null;
    asked: number | null;
  }
  const smallest = new Map<string, Seen>();
  for (const value of values) {
    const fact = value as Record<string, unknown>;
    const {line, lines, side, half, item, path, asked} = fact;
    if (
      typeof item !== 'string' ||
      typeof line !== 'number' ||
      !Number.isInteger(line) ||
      line < 0 ||
      typeof lines !== 'number' ||
      !Number.isFinite(lines) ||
      lines < 0 ||
      (half !== 'header' && half !== 'footer')
    )
      continue;
    // `upper` is the text's side in a footer, the trim edge's in a header.
    const trim = (side === 'lower') === (half === 'footer');
    const key = `${item}\u0000${typeof path === 'string' ? '' : line}`;
    const seen = smallest.get(key);
    if (
      seen === undefined ||
      lines < seen.lines ||
      (lines === seen.lines && !trim)
    )
      smallest.set(key, {
        line,
        lines,
        trim,
        half,
        item,
        path: typeof path === 'string' ? path : null,
        asked: typeof asked === 'number' ? asked : null,
      });
  }
  const align =
    (setting.align ?? BUILTIN_DEFAULTS.page.rowVerticalAlign) === 'centre'
      ? 'center'
      : (setting.align ?? BUILTIN_DEFAULTS.page.rowVerticalAlign);
  const preset =
    setting.preset === undefined ? '' : ` of preset "${setting.preset}"`;
  return [...smallest.values()].map(
    ({line, lines, trim, half, item, path, asked}) => {
      const count = asked ?? setting.lines;
      const origin =
        path === null && asked === null
          ? setting.source === 'built-in'
            ? `built-in ${setting.lines}`
            : setting.source === 'defaults'
              ? 'page.marginaliaPictureLines in the Defaults'
              : `page.marginaliaPictureLines of preset "${setting.source.preset}"`
          : `${item}${preset}`;
      const prefix =
        path === null
          ? `The chapter marginalia picture in the ${half} is set to ${count} lines (${origin})`
          : `The ${half} picture "${path}" is set to ${count} lines (${origin})`;
      const place = trim
        ? `${half === 'header' ? 'below' : 'above'} the trim edge with page.rowVerticalAlign "${align}" (3 mm are kept clear for the cut)`
        : `between the ${half} and the text`;
      const fit = (Math.floor(lines * 10) / 10).toFixed(1);
      return {
        line,
        code: 'MARGINALIA_PICTURE_SHRUNK',
        message:
          lines === 0
            ? `${prefix} but no room is left ${place}; it is not printed (a larger ${half === 'header' ? 'top' : 'bottom'} margin gives it room)`
            : `${prefix} but only ${fit} lines fit ${place}; it is printed at ${fit} lines`,
      };
    },
  );
}

/**
 * US-021 AC-10, AC-11: the warnings of the built-in footer's marginalia
 * pictures, by declaration (a fact names no item).
 */
function builtinPictureWarnings(
  values: readonly unknown[],
  setting: MarginaliaPictureSetting,
): Warning[] {
  const smallest = new Map<number, {lines: number; lower: boolean}>();
  for (const value of values) {
    if (typeof value !== 'object' || value === null) continue;
    const {line, lines, side} = value as Record<string, unknown>;
    if (
      typeof line !== 'number' ||
      !Number.isInteger(line) ||
      line < 1 ||
      typeof lines !== 'number' ||
      !Number.isFinite(lines) ||
      lines < 0
    )
      continue;
    const lower = side === 'lower';
    const seen = smallest.get(line);
    if (
      seen === undefined ||
      lines < seen.lines ||
      (lines === seen.lines && !lower)
    )
      smallest.set(line, {lines, lower});
  }
  const {source} = setting;
  const align =
    (setting.align ?? BUILTIN_DEFAULTS.page.rowVerticalAlign) === 'centre'
      ? 'center'
      : (setting.align ?? BUILTIN_DEFAULTS.page.rowVerticalAlign);
  const origin =
    source === 'built-in'
      ? `built-in ${setting.lines}`
      : source === 'defaults'
        ? 'page.marginaliaPictureLines in the Defaults'
        : `page.marginaliaPictureLines of preset "${source.preset}"`;
  const prefix = `The chapter marginalia picture is set to ${setting.lines} lines (${origin})`;
  return [...smallest].map(([line, {lines, lower}]) => {
    const fit = (Math.floor(lines * 10) / 10).toFixed(1);
    const place = lower
      ? `above the trim edge with page.rowVerticalAlign "${align}" (3 mm are kept clear for the cut)`
      : 'between the page number and the text';
    return {
      line,
      code: 'MARGINALIA_PICTURE_SHRUNK',
      message:
        lines === 0
          ? `${prefix} but no room is left ${place}; it is not printed (a larger bottom margin gives it room)`
          : `${prefix} but only ${fit} lines fit ${place}; it is printed at ${fit} lines`,
    };
  });
}
