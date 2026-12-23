// US-003: the image emitter. Turns an image node into the Typst call of one
// block: a figure, an image, or the red placeholder. Pure: no Obsidian, Node,
// or I/O imports; files are only asked about through the injected resolver.
//
// Transforms used (shared-utility register): escapeMarkup (caption and
// placeholder text), typstString (paths; US-028 the name as written).
import {
  extensionOf,
  SUPPORTED_IMAGE_EXTENSIONS,
  type AssetRequest,
  type AssetResolver,
  type ImageSize,
} from '../assets';
import {cropMessage, cropPercent, fillWidth, type PageMm} from '../cover/crop';
import type {ImageNode, WikilinkNode} from '../parse';
import type {EmitContext, Warning} from './context';
import {FIT_DECISION_LABEL, IMAGE_FACT_LABEL, PLACE_LABEL} from './fit-label';
import {
  formatMm,
  IMAGE_PLACES,
  kindMin,
  kindOf,
  type ImageKinds,
  type ImagePlace,
} from '../layout/page-setup';
import {escapeMarkup} from './escape-markup';
import {typstString} from './typst-string';

/**
 * US-003 AC-2b: the helper that places an image at its natural size, never
 * wider than the available width, never taller than the available height, and
 * never enlarged. The pipeline writes it once into the preamble (US-015).
 * US-034 AC-2: records the file and its drawn width as `<o2t-image>`.
 */
export const FIT_IMAGE_HELPER = [
  '#let fit-image(path) = layout(size => {',
  '  let m = measure(image(path))',
  '  let w = calc.min(m.width, size.width)',
  '  let h = m.height * (w / m.width)',
  '  let dw = w * calc.min(1, size.height / h)',
  `  [#metadata((file: path, widthMm: dw / 1mm)) <${IMAGE_FACT_LABEL}>]`,
  '  image(path, width: dw)',
  '})',
].join('\n');

/**
 * US-016 AC-1 to AC-4: cap the requested frame at the local layout width.
 * Keep the existing crop proportions and record the actual frame width for
 * print checks, with the original requested width and source line.
 */
export const SIZED_IMAGE_HELPER = [
  '#let o2t-sized-image(path, line, width: 0pt, height: auto) = layout(size => {',
  '  let w = calc.min(width, size.width)',
  `  [#metadata((file: path, widthMm: w / 1mm, widthPt: w / 1pt, requestedPt: width / 1pt, line: line)) <${IMAGE_FACT_LABEL}>]`,
  '  if height == auto { image(path, width: w) }',
  '  else { image(path, width: w, height: height * (w / width)) }',
  '})',
].join('\n');

/**
 * RPG Publisher US-019 | AC-2 to AC-5, AC-12, D3: the helpers of a picture on
 * a page of its own, for a page with `slugMm` of slug. Written into the
 * preamble only when a picture is placed (AC-14), before the page furniture,
 * whose header and footer ask `o2t-placed-on`.
 *
 * `o2t-place(kind, path, …)` writes a float as high as the text area: it
 * waits for the next page with room for it, and the text after it fills the
 * current page. It leaves nothing of its page free: through a rest of 0.5 pt
 * Typst ran the callout or columns after it and stopped with "tags weren't
 * properly closed" (#69). Rounding is no risk: a float even 5 pt too high
 * still takes its empty page (measured 2026-12-15). The float carries the metadata `<o2t-place>`. `bleed`: the
 * picture is drawn from the float over trim plus bleed (inside the slug, as
 * the cover), centred and cropped; not as the page background, which would
 * replace the background of a template on every page (US-023). `page`: the
 * float holds the picture at its natural size, scaled down by one factor
 * until it and its caption fit, centred, with its drawn width recorded for
 * the print check (`<o2t-image>`; a `bleed` picture's width is known before
 * the compile, `EmitContext.fixedImage`). Header and footer read where
 * the float fell and change no layout (SCAR-021). Measured 2026-12-15
 * with the bundled Typst 0.14.2 (G1).
 * Book US-009 AC-15 (#118): the text height is read through `o2t-margin`
 * (`emit/margin.ts`), defined before this helper (preamble rule `margin`).
 */
export function placeHelper(slugMm: number): string {
  return [
    `#let o2t-placed-on(p) = query(<${PLACE_LABEL}>).filter(m => m.location().page() == p)`,
    '#let o2t-place(kind, path, line: 0, caption: none) = context {',
    '  let th = page.height - o2t-margin("top") - o2t-margin("bottom")',
    '  place(top, float: true, clearance: 0pt, block(width: 100%, height: th, {',
    `    [#metadata((kind: kind, path: path, line: line)) <${PLACE_LABEL}>]`,
    '    if kind == "bleed" {',
    '      context {',
    '        let at = here().position()',
    `        let slug = ${formatMm(slugMm)}`,
    '        place(top + left, dx: slug - at.x, dy: slug - at.y, image(path, width: page.width - 2 * slug, height: page.height - 2 * slug, fit: "cover"))',
    '      }',
    '    } else {',
    '      layout(size => {',
    '        let m = measure(image(path))',
    '        let fig(w) = if caption == none { image(path, width: w) } else { figure(image(path, width: w), caption: caption, numbering: none) }',
    '        let cap = measure(block(width: size.width, fig(m.width))).height - m.height',
    '        let w = m.width * calc.max(0.01, calc.min(1, size.width / m.width, (size.height - cap) / m.height))',
    `        [#metadata((file: path, widthMm: w / 1mm)) <${IMAGE_FACT_LABEL}>]`,
    '        block(width: size.width, height: size.height, align(center + horizon, fig(w)))',
    '      })',
    '    }',
    '  }))',
    '}',
  ].join('\n');
}

/**
 * RPG Publisher US-019 | AC-1, AC-3: what placing a picture needs; given only
 * at the top level of the body and, with `kept`, directly inside a kept
 * passage. Everywhere else there is none, and a placement has no effect
 * (AC-10).
 */
export interface PlaceEnv {
  /** AC-12, D7: inside a kept passage: a placement is dropped with a warning. */
  kept?: boolean;
  /** Trim plus bleed in mm: what a `bleed` picture fills (`fillArea`). */
  area: PageMm;
  /** `cover.cropWarningPercent`: a larger cropped share warns; null without cover settings (no check, as for the cover). */
  cropWarningPercent: number | null;
  /** AC-7: the effective `images.kinds`, whose `place` places a picture. */
  kinds?: ImageKinds;
  /** The pixel size of a found picture by its Typst path; null when unknown. */
  sizeOf: (path: string) => ImageSize | null;
  /**
   * AC-11 (#69): a paragraph of a column section collects here the
   * `#o2t-place(…)` call of every picture that really was placed, in order,
   * so the section can be interrupted at them. Not set elsewhere.
   */
  calls?: string[];
}

/**
 * US-028 | AC-3, AC-6, AC-12: the arguments of one `#fit-flow(…)` call
 * besides the image's own. `min` is `images.minScale` / 100; `reserve` is
 * written as given (`8.75pt + 2.4em`) and left out when null (the top level
 * of the body and the colophon).
 */
export interface ImageFit {
  min: number;
  sides: boolean;
  floats: boolean;
  reserve: string | null;
  /** US-048 #211: the preset `images.kinds` (percent), to resolve `kind <name>`. */
  kinds?: ImageKinds;
}

/**
 * US-028 AC-3, AC-13 (decision 11): the zero-height block whose position the
 * helper reads. It keeps the normal space above it, as today's image does, so
 * the image does not overprint the last text line.
 */
const fitProbe = (label: string): string =>
  `#block(height: 0pt, below: 0pt, width: 100%)[] <${label}>`;

/**
 * The start of a body that opens with a fit probe, as `fitProbe` writes it: an
 * optional source-line mark (private-use sentinels around digits,
 * `convert/line-map.ts`), the probe's head, and the start of its label.
 */
const LEADING_FIT_PROBE =
  /^((?:[\uE000-\uF8FF]\d+[\uE000-\uF8FF])*#block\(height: 0pt, below: 0pt, width: 100%)(\)\[\] <o2t-fit-)/;

/**
 * US-016 | AC-14b (#116, D3): `text`, the rendered body of a callout that has
 * a title, with its first picture written as a sticky chain when the body
 * opens with a fit probe: the probe gets `sticky: true` and the call gets
 * `stick: true`. The title is `sticky` (`emit/callout.ts`) but bound to the
 * empty probe, not to the picture, so it stayed behind when the fit rule moved
 * the picture; with a sticky probe the chain title → probe → picture moves
 * together. Measured 2026-12-23 (Typst 0.14.2, the AC-14b tests): the sticky
 * probe alone fixes every stranded title but also takes away the shrink
 * below a title (the first layout pass, with no probe position yet, sets the
 * picture full size, the chain does not fit, and moves; the shrink is never
 * tried). `stick: true` seeds that first pass with the picture at its floor
 * (`min`), so the chain fits when any allowed size fits and the later passes
 * read the real room as before. Not written after a titleless box, a text, a
 * nested box or a list (the body then starts with something else): those stay
 * as they were. The label and the rest of the call are unchanged (SCAR-039:
 * the helper and the worker read the label only).
 */
export function stickFirstFitProbe(text: string): string {
  return text
    .replace(LEADING_FIT_PROBE, '$1, sticky: true$2')
    .replace(
      /^(.*sticky: true\)\[\] <o2t-fit-\d+>\n)#fit-flow\(/,
      '$1#fit-flow(stick: true, ',
    );
}

export {FIT_DECISION_LABEL, IMAGE_FACT_LABEL};

/**
 * US-028 | AC-3, AC-4, AC-6, AC-7: the helper that keeps an image with its
 * text, as measured with the bundled Typst 0.14.2 (G1, G2 2026-10-28; the
 * G3 amendment 2026-10-29, scratch probe `g3028/probe.ts`). In `context` it
 * reads the probe's position (`at`) and the page: the text width from the
 * page at the top level, from `layout` in a container (`floats: false`);
 * the image's size (the Obsidian size scaled by one factor, never wider than
 * the text, never taller than the text height less the caption); the room
 * left below the probe less 0.5 pt and the resolved `reserve`. Full size
 * when it fits; shrunk to the room when that is at least `min` of it;
 * floated to the top of the next page when floats are allowed and the probe
 * is on an even page or `sides` is false; else moved (written as a block,
 * which goes to the next page). Each decision is recorded before the image
 * as `metadata((d, line, name))` with the label `o2t-fit-decision`, for
 * the warnings (AC-5). With `floats: false` the helper's output is one
 * full-width block with `above: 0pt` (written bare in a container, the
 * call's content got a paragraph's spacing on top); with `floats: true` it is
 * written bare, since a float inside that block stays in it and the text
 * after it no longer fills the gap (decision 12, C3 measured 2026-10-29). The
 * image or figure is a full-width block with `above: 0pt`, so the image
 * starts at the probe and a captioned figure is centred as today (AC-13,
 * decision 11). A floated figure carries the label `<probe label>-f`; when it
 * stands on the probe's page, the room gets back its height, caption and
 * clearance before the decision, so a float never confirms itself above its
 * own text (decision 13, F1 measured 2026-10-29).
 * Changed from the probe only by the call's `line` and `name` and the
 * decision's value and label (the probe's own `<img>` marker removed).
 * US-028 AC-17 (#116): the decision the image wants (`want`, its ratio `wr`)
 * is computed as above; the one it takes (`d`, `r`) is the hint of
 * `o2t-fit-hints` under the probe's label when one is given and either the
 * compile is pinned (`o2t-fit-pinned`) or the probe has no place yet
 * (Typst's first pass; seeded), else the wanted one. The record carries
 * `d`, `line`, `name` (AC-5) and `key`, `r`, `want`, `wr` (AC-15). Measured
 * 2026-11-03 (scratch probes `bn/`): seeded and pinned compiles reach the
 * fixed point; with no hints compile 1 gives today's pages. * US-047 AC-1, AC-13 (#208): the record also carries `need`, the largest
 * whole percentage at which the image would stay after its text,
 * `floor(100 × (room − cap(w)) / h)` from the same `room`, `cap` and `h` the
 * decision uses (clamped at 0, may be under 10), and `min`, the call's `min`
 * as a whole percentage. Both are written on every record, whatever `d` is;
 * the settle loop reads only its own named fields. * US-048 AC-5 (#213): the
 * record also carries `kind` (the reference's `kind <name>` as written, else
 * none) and `minOf` (`"picture"` when the min came from the picture's own
 * `min N%` or kind, `"run"` when it is the preset's) — the call's `kind` and
 * `minof` arguments; the settle loop reads neither.
 * US-016 AC-14b (#116): with `stick: true` (the first picture of a titled
 * callout, `stickFirstFitProbe`), a pass that has no probe position yet and no
 * hint sets the picture at its floor (`d: "shrink"`, `r: min`) instead of the
 * wanted size, so the sticky chain title → probe → picture is not moved to
 * the next page by a size the later passes would never keep; every other
 * pass decides as above.
 * Book US-009 AC-15 (#118): the text width and height and the room below the
 * picture's position come from `o2t-margin` (`emit/margin.ts`), the one reader
 * of the page margins, which the preamble defines before this helper (rule
 * `margin`, order 31); no helper reads the margins on its own any more.
 */
export const FIT_FLOW_HELPER = [
  '#let fit-flow(path, at, line, name, min: 0.7, sides: true, floats: true, reserve: 0pt, caption: none, width: auto, height: auto, kind: none, minof: "run", stick: false) = {',
  '  let body = context {',
  '    let key = str(at)',
  '    let hint = o2t-fit-hints.at(key, default: none)',
  '    let known = query(at).len() > 0',
  '    let pos = if known { locate(at).position() } else { (page: 1, x: 0pt, y: 0pt) }',
  '    let tw = page.width - o2t-margin("inside") - o2t-margin("outside")',
  '    let th = page.height - o2t-margin("top") - o2t-margin("bottom")',
  '    let decide(cw) = {',
  '      let m = measure(image(path))',
  '      let w0 = if width == auto { m.width } else { width }',
  '      let h0 = if height == auto { m.height * (w0 / m.width) } else { height }',
  '      let w = calc.min(w0, cw)',
  '      let h = h0 * (w / w0)',
  '      let img(iw) = if height == auto { image(path, width: iw) } else { image(path, width: iw, height: h * (iw / w)) }',
  '      let fig(iw) = block(above: 0pt, width: 100%, if caption == none { block[#img(iw)] } else { figure([#img(iw)], caption: caption, numbering: none) })',
  '      let cap(iw) = if caption == none { 0pt } else { measure(fig(iw)).height - h * (iw / w) }',
  '      let s = calc.min(1, (th - cap(w)) / h)',
  '      w = w * s',
  '      h = h * s',
  '      let room = page.height - o2t-margin("bottom") - pos.y - 0.5pt - reserve.to-absolute()',
  '      let own = query(label(str(at) + "-f")).filter(e => e.location().page() == pos.page).len() > 0',
  '      if own { room = room + h + cap(w) + 1em.to-absolute() }',
  '      let want = if h + cap(w) <= room { "full" } else if h * min + cap(w * min) <= room { "shrink" } else if floats and (not sides or calc.even(pos.page)) { "float" } else { "move" }',
  '      let wr = if want == "shrink" { (room - cap(w)) / h } else { 1.0 }',
  '      let use = hint != none and (o2t-fit-pinned or not known)',
  '      let d = if use { hint.d } else { want }',
  '      let r = if use { hint.r } else { wr }',
  '      let seeded = stick and not known and hint == none',
  '      let d = if seeded { "shrink" } else { d }',
  '      let r = if seeded { min } else { r }',
  '      let need = calc.max(0, calc.floor(100 * (room - cap(w)) / h))',
  `      [#metadata((d: d, line: line, name: name, key: key, r: r, want: want, wr: wr, need: need, min: int(calc.round(min * 100)), kind: kind, minOf: minof)) <${FIT_DECISION_LABEL}>]`,
  `      [#metadata((file: path, widthMm: (if d == "shrink" { w * r } else { w }).to-absolute() / 1mm)) <${IMAGE_FACT_LABEL}>]`,
  '      if d == "full" { fig(w) }',
  '      else if d == "shrink" { fig(w * r) }',
  '      else if d == "float" { place(top, float: true, clearance: 1em, [#fig(w) #label(str(at) + "-f")]) }',
  '      else { fig(w) }',
  '    }',
  '    if floats { decide(tw) } else { layout(size => decide(size.width)) }',
  '  }',
  '  if floats { body } else { block(above: 0pt, width: 100%, body) }',
  '}',
].join('\n');

/**
 * US-028 | AC-17: The two preamble lines the helper reads, written before it:
 * no hints and a seeded compile. A later compile of the export replaces them
 * (`withFitHints`, `core/compile`).
 */
export const FIT_HINT_LINES =
  '#let o2t-fit-hints = (:)\n#let o2t-fit-pinned = false';

/**
 * US-028 | AC-5 (decision 2): the warnings of the decisions read back after a
 * compile, in their order: `IMAGE_FLOATED` for `float`, `IMAGE_MOVED` for
 * `move`, at the image's source line; `full`, `shrink` and any other `d`
 * give none. A value of another shape (not an object, or without a whole
 * `line` and a text `name`) is ignored: a foreign label or an older engine
 * never makes a warning up. The name is shown as the note writes it (decision 9). * US-047 AC-1, AC-2 (#208): a record with a whole `need` and `min` adds the
 * second sentence (`needSentence`), only at a need under the record's min
 * (US-047 AC-20, #116).
 */
export function fitDecisionWarnings(
  values: readonly unknown[],
): {code: string; message: string; line: number}[] {
  const out: {code: string; message: string; line: number}[] = [];
  for (const value of values) {
    if (typeof value !== 'object' || value === null) continue;
    const {d, line, name} = value as Record<string, unknown>;
    if (
      typeof line !== 'number' ||
      !Number.isInteger(line) ||
      typeof name !== 'string'
    ) {
      continue;
    }
    if (d === 'float') {
      out.push({
        code: 'IMAGE_FLOATED',
        message: `Image "${name}" did not fit after its text; placed at the top of the next page${needSentence(value)}`,
        line,
      });
    } else if (d === 'move') {
      out.push({
        code: 'IMAGE_MOVED',
        message: `Image "${name}" did not fit after its text; moved to the next page, the space before it stays empty${needSentence(value)}`,
        line,
      });
    }
  }
  return out;
}

/**
 * US-047 | AC-1, AC-2, AC-13 (#208): the second sentence of `IMAGE_FLOATED`
 * and `IMAGE_MOVED`, joined to the first with `. `: the needed scale and the
 * run's minScale, or, for a need under 10, that no allowed scale fits. Empty
 * (today's text) unless the record's `need` and `min` are both whole
 * numbers, so an older engine's record never gets a made-up number.
 */
function needSentence(value: object): string {
  const {need, min, minOf} = value as Record<string, unknown>;
  if (!Number.isInteger(need) || !Number.isInteger(min)) return '';
  // US-047 AC-20 (#116): at a need that reaches the floor the picture fits at
  // an allowed scale, so a warning never says it did not fit while naming a
  // scale at which it does; the sentence is left out, not replaced.
  if ((need as number) >= (min as number)) return '';
  if ((need as number) < 10) {
    return '. It does not fit there at any allowed scale (10–100 %).';
  }
  // US-048 AC-6 (#214): a record with `minOf: 'picture'` names that picture's
  // own floor; without it the US-047 "for this run" text stays.
  const whose = minOf === 'picture' ? 'this picture' : 'this run';
  return `. It needs ${String(need)} % to fit there; minScale for ${whose} is ${String(min)} %.`;
}

/**
 * US-048 AC-7 (#214): the warning of a `kind <name>` piece whose name is not
 * in `images.kinds`. Pure; the caller reports it. `defined` lists the kinds as
 * the preset names them, `min` is the fallback preset minScale (whole %).
 */
export function imageKindWarning(rec: {
  line: number;
  name: string;
  kind: string;
  defined: readonly string[];
  min: number;
}): Warning {
  const list =
    rec.defined.length > 0
      ? `defined: ${rec.defined.join(', ')}`
      : 'no kinds defined';
  return {
    code: 'IMAGE_KIND_UNDEFINED',
    message: `Image "${rec.name}" names kind "${rec.kind}", which is not defined in images.kinds (${list}); using the preset minScale ${String(rec.min)} %.`,
    line: rec.line,
  };
}

/**
 * US-048 AC-7 (#214): the `IMAGE_KIND_UNDEFINED` warnings of the fit-decision
 * records, read after a compile like `fitDecisionWarnings`, so strict mode
 * reports them but never stops. A record with a text `kind` that did not
 * supply the min (`minOf` is not `'picture'` — the kind is not in
 * `images.kinds`; an override wins silently, R1-8) warns once per picture
 * (line + name + kind), with the record's `min` as the fallback preset
 * minScale. Records without a `kind` (older engines, plain pictures) and
 * records whose kind is defined give none.
 */
export function fitKindWarnings(
  values: readonly unknown[],
  defined: readonly string[],
): Warning[] {
  const out: Warning[] = [];
  const seen = new Set<string>();
  // RPG Publisher US-019 AC-7: a defined kind without `min` (a placement) is
  // recorded with the preset's min; it is not undefined.
  const known = new Set(defined.map((name) => name.toLowerCase()));
  for (const value of values) {
    if (typeof value !== 'object' || value === null) continue;
    const {line, name, kind, min, minOf} = value as Record<string, unknown>;
    if (
      typeof line !== 'number' ||
      !Number.isInteger(line) ||
      typeof name !== 'string' ||
      typeof kind !== 'string' ||
      !Number.isInteger(min) ||
      minOf === 'picture' ||
      known.has(kind.toLowerCase())
    ) {
      continue;
    }
    const key = `${String(line)} ${name} ${kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(
      imageKindWarning({
        line,
        name,
        kind,
        defined,
        min: min as number,
      }),
    );
  }
  return out;
}

type EmbedNode = WikilinkNode & {kind: 'embed'};

/** An image node of either kind (`![alt](path)` or `![[file|…]]`). */
export type AnyImageNode = ImageNode | EmbedNode;

interface Size {
  width: number;
  height: number | null;
}

/**
 * US-048 #211 (AC-1, AC-2, AC-9, AC-10): the recognized pieces of one image
 * reference's `|`-split parts, taken out before the caption is formed, so a
 * recognized piece never reaches the caption in any context (fit, heading,
 * table, cover, footnote, link). Pure (SCAR-031). `min` is the whole percent
 * of an accepted `min N%` piece (`min 40%`, `min 40`, `min40%`; whitespace
 * flexible; N whole 10–100; anything else stays in `rest`), `kind` the name
 * of an accepted `kind <name>` piece as written (letters, digits, hyphens).
 * The first recognized piece of each kind wins.
 * RPG Publisher US-019 AC-1: `place` is a whole `page` or `bleed` piece, in
 * any case; here the last one wins, and `placeConflict` says that both were
 * written. Nothing is reported here (SCAR-038).
 */
export interface ImageRefPieces {
  min: number | null;
  kind: string | null;
  place: ImagePlace | null;
  placeConflict: boolean;
  rest: string[];
}

export function parseImagePieces(parts: readonly string[]): ImageRefPieces {
  let min: number | null = null;
  let kind: string | null = null;
  const places: ImagePlace[] = [];
  const rest: string[] = [];
  for (const part of parts) {
    const t = part.trim();
    const m = /^min\s*(\d{1,3})\s*%?$/i.exec(t);
    if (m !== null) {
      const n = Number(m[1]);
      if (n >= 10 && n <= 100) {
        if (min === null) min = n;
        continue;
      }
    }
    const k = /^kind\s+([A-Za-z0-9][A-Za-z0-9-]*)$/i.exec(t);
    if (k !== null) {
      if (kind === null) kind = k[1] as string;
      continue;
    }
    const place = IMAGE_PLACES.find((p) => p === t.toLowerCase());
    if (place !== undefined) {
      places.push(place);
      continue;
    }
    rest.push(part);
  }
  return {
    min,
    kind,
    place: places.at(-1) ?? null,
    placeConflict: new Set(places).size > 1,
    rest,
  };
}

/** US-048 #213 (AC-5): where the effective min came from. */
export type MinSource = 'picture' | 'run';

/**
 * US-048 #211/#213 (AC-4, AC-5): the effective min of one picture as a
 * fraction — its own `min N%` override, else its kind's value in
 * `images.kinds` (case-insensitive; an undefined kind falls back), else the
 * call's preset `min` — with `kind` (as written, or null) and `minOf`
 * (`'picture'` when the override or a defined kind supplied the min,
 * `'run'` when the preset did), so the records and the warnings can name the
 * floor that applied (R1-7, R1-8).
 */
export interface EffectiveMin {
  min: number;
  kind: string | null;
  minOf: MinSource;
}

export function effectiveMinOf(
  pieces: ImageRefPieces,
  fit: Pick<ImageFit, 'min' | 'kinds'>,
): EffectiveMin {
  if (pieces.min !== null)
    return {min: pieces.min / 100, kind: pieces.kind, minOf: 'picture'};
  if (pieces.kind !== null && fit.kinds !== undefined) {
    const value = kindOf(pieces.kind, fit.kinds);
    const min = value === undefined ? undefined : kindMin(value);
    // RPG Publisher US-019 AC-7: a placement without `min` has no floor of
    // its own; the preset's applies.
    if (min !== undefined)
      return {min: min / 100, kind: pieces.kind, minOf: 'picture'};
  }
  return {min: fit.min, kind: pieces.kind, minOf: 'run'};
}

/**
 * RPG Publisher US-019 | AC-7, AC-9: the placement of a picture: its own or
 * its region's piece (`piecesOfNode` has put them in order), else the `place`
 * of its kind; null for none.
 */
export function placeOf(
  pieces: ImageRefPieces,
  kinds: ImageKinds | undefined,
): ImagePlace | null {
  if (pieces.place !== null) return pieces.place;
  const kind =
    pieces.kind === null ? undefined : kindOf(pieces.kind, kinds ?? {});
  return typeof kind === 'object' ? kind.place : null;
}

/** US-003 AC-2c: `N` or `NxM` with whole numbers; null when not a size. */
function sizeOf(part: string): Size | null | 'ignored' {
  const match = /^(\d+)(?:x(\d+))?$/.exec(part);
  if (match === null) return null;
  const width = Number(match[1]);
  const height = match[2] === undefined ? null : Number(match[2]);
  return width > 0 && (height === null || height > 0)
    ? {width, height}
    : 'ignored';
}

/**
 * US-003 AC-1b: a standard image's alt text as its caption (the part before
 * the first pipe, trimmed) and the parts after it. Amended 2026-12-08 (#234):
 * an alt text without a pipe that is a size (`![500](…)`, as Obsidian reads
 * it and as the Vault Compiler writes a sized embed) is the size, not a
 * caption; a zero size is then ignored (AC-2c). The one place that splits a
 * standard image's alt text (SCAR-017): the caption here, the entry
 * illustration's credit (US-048).
 */
export function altPieces(alt: string): {caption: string; parts: string[]} {
  const pieces = alt.split('|');
  const first = (pieces[0] ?? '').trim();
  if (pieces.length === 1 && sizeOf(first) !== null) {
    return {caption: '', parts: [first]};
  }
  return {caption: first, parts: pieces.slice(1)};
}

/**
 * US-048 #211 | RPG Publisher US-019 AC-1: the recognized pieces of an image
 * reference of either form (`![caption|…](…)`, `![[file|…]]`). AC-9: each
 * sort the picture does not name itself comes from its `%% images %%` region;
 * `placeConflict` is the picture's own (the region's was reported there).
 */
export function piecesOfNode(node: AnyImageNode): ImageRefPieces {
  const own = parseImagePieces(
    node.kind === 'image'
      ? altPieces(node.alt).parts
      : (node.alias ?? '').split('|'),
  );
  return {
    ...own,
    min: own.min ?? node.region?.min ?? null,
    kind: own.kind ?? node.region?.kind ?? null,
    place: own.place ?? node.region?.place ?? null,
  };
}

/** Pixels to points (1 px = 0.75 pt), without trailing zeros. */
const points = (pixels: number): string =>
  `${Number((pixels * 0.75).toFixed(4))}pt`;

/** URL-decodes a path; a sequence that is not valid UTF-8 keeps it as written. */
function decode(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** True for `scheme:` with at least two letters (a drive letter is a path). */
const isRemote = (path: string): boolean =>
  /^[A-Za-z][A-Za-z0-9+.-]+:/.test(path);

const PLACEHOLDER = (shown: string): string =>
  `rect(width: 100%, height: 4cm, stroke: 1pt + red)[Missing image: ${escapeMarkup(shown, {atBlockStart: false})}]`;

/**
 * US-003 | AC-2, AC-6 | US-022 AC-3: What the emitter asks the asset resolver
 * for `node`: the request, or why there is none — a remote address
 * (`![](https://…)`) or a type outside `SUPPORTED_IMAGE_EXTENSIONS`. An image's
 * path is URL-decoded first; an embed's file is taken as written. The one
 * place that decides which image nodes are vault files (SCAR-017).
 */
export function imageRequest(
  node: AnyImageNode,
):
  | {request: AssetRequest}
  | {refused: 'remote' | 'unsupported'; target: string} {
  const target = node.kind === 'image' ? decode(node.src) : node.file;
  if (node.kind === 'image' && isRemote(target)) {
    return {refused: 'remote', target};
  }
  if (!SUPPORTED_IMAGE_EXTENSIONS.includes(extensionOf(target))) {
    return {refused: 'unsupported', target};
  }
  return {
    request: {
      source: node.kind === 'image' ? 'image' : 'embed',
      target,
      line: node.line,
    },
  };
}

/**
 * US-003 AC-2c, AC-5, US-030 AC-7: the vault path of the file of `node`, or
 * null when there is none; asks `assets` once (never for a remote address or
 * an unsupported type) and reports `ASSET_REMOTE`, `ASSET_TYPE_UNSUPPORTED`,
 * `ASSET_MISSING`, `ASSET_INVALID` or `ASSET_AMBIGUOUS` at `node.line`. The
 * one place for these messages (SCAR-017): the image emitter and the entry
 * illustration use it.
 */
export function findImage(
  node: AnyImageNode,
  ctx: EmitContext,
  assets: AssetResolver,
): string | null {
  const asked = imageRequest(node);
  const target = 'refused' in asked ? asked.target : asked.request.target;
  const extension = extensionOf(target);
  const missing = (code: string, message: string): null => {
    ctx.warn(code, message, node.line);
    return null;
  };
  if ('refused' in asked && asked.refused === 'remote') {
    return missing('ASSET_REMOTE', `Remote image is not downloaded: ${target}`);
  }
  if ('refused' in asked) {
    return missing(
      'ASSET_TYPE_UNSUPPORTED',
      extension === ''
        ? `Image type is not supported: ${target}`
        : `Image type .${extension} is not supported: ${target}`,
    );
  }
  const result = assets.resolve(asked.request);
  if (result.status === 'missing') {
    return missing('ASSET_MISSING', `Image file not found: ${target}`);
  }
  if (result.status === 'invalid') {
    return missing(
      'ASSET_INVALID',
      `Image file is not a valid .${extension} image: ${target}`,
    );
  }
  if (result.status === 'ambiguous') {
    ctx.warn(
      'ASSET_AMBIGUOUS',
      `"${target}" matches ${result.count} files; the first is used`,
      node.line,
    );
  }
  return result.path;
}

/**
 * US-003 | AC-2c: `N` or `NxM` with whole numbers (an Obsidian size, never a
 * caption or credit). Exported for US-030 AC-7.
 */
export function isImageSize(part: string): boolean {
  return /^\d+(?:x\d+)?$/.test(part.trim());
}

/**
 * RPG Publisher US-019 | AC-10: reports `IMAGE_PLACE_IGNORED` for a found
 * picture that stands where nothing is placed, when its own piece or its
 * region's asks for a place. A place that comes from its kind is silent: the
 * kind may be meant for pictures elsewhere. The one place of this message
 * (SCAR-017): the image emitter and the entry illustration use it.
 */
export function warnPlaceIgnored(node: AnyImageNode, ctx: EmitContext): void {
  const {place} = piecesOfNode(node);
  if (place === null) return;
  const name = node.kind === 'image' ? decode(node.src) : node.file;
  ctx.warn(
    'IMAGE_PLACE_IGNORED',
    `Image "${name}": ${place} has no effect here; only a picture in the running text of the body gets a page of its own`,
    node.line,
  );
}

/**
 * RPG Publisher US-019 | AC-1, AC-3, AC-6, AC-12: the `#o2t-place(…)` call of
 * one found picture, with its warnings at the picture's line. A `bleed`
 * picture has no caption (`IMAGE_BLEED_CAPTION` when one is written), fills
 * `env.area` (its drawn width is recorded for the print check) and warns
 * `IMAGE_BLEED_CROPPED` above the threshold; without a readable size neither
 * is known and both are left out, as for the cover. A `page` picture keeps
 * its caption and is never cropped. AC-11 (#69): the call is also pushed to
 * `env.calls` when a column section collects them.
 */
function placedImage(
  picture: {
    place: ImagePlace;
    path: string;
    name: string;
    caption: string;
    line: number;
  },
  ctx: EmitContext,
  env: PlaceEnv,
): string {
  const {place, path, name, caption, line} = picture;
  ctx.markPicturePlaced();
  const args = [`"${place}"`, typstString(path), `line: ${line}`];
  // AC-11 (#69): the call is the same text everywhere; a column section
  // keeps the list of the calls its paragraph really wrote.
  const call = (): string => {
    const text = `#o2t-place(${args.join(', ')})`;
    env.calls?.push(text);
    return text;
  };
  if (place === 'page') {
    if (caption !== '') {
      args.push(`caption: [${escapeMarkup(caption, {atBlockStart: true})}]`);
    }
    return call();
  }
  if (caption !== '') {
    ctx.warn(
      'IMAGE_BLEED_CAPTION',
      `Image "${name}" is placed bleed, which has no caption; "${caption}" is not printed`,
      line,
    );
  }
  const size = env.sizeOf(path);
  if (size !== null) {
    ctx.fixedImage(path, fillWidth(size, env.area));
    const percent = cropPercent(size, env.area);
    if (env.cropWarningPercent !== null && percent > env.cropWarningPercent) {
      ctx.warn(
        'IMAGE_BLEED_CROPPED',
        cropMessage(percent, size, env.area, `Image "${name}"`),
        line,
      );
    }
  }
  return call();
}

/**
 * US-003 AC-1 to AC-7: the Typst for one image, with its warnings reported
 * into `ctx`. Asks `assets` once for a file (never for a remote or an
 * unsupported type). The result is one block, written as `#...`.
 *
 * US-028 | AC-2, AC-3, AC-7: with `fit` a found image is written as two
 * lines, the probe and the `#fit-flow(…)` call (path, label, source line,
 * the link target as written, `min`, `sides`, `floats`, `reserve`, the
 * Obsidian size, the caption); a missing or refused image is written as
 * today (its placeholder). The label number is taken only for a call.
 *
 * RPG Publisher US-019 | AC-1, AC-3, AC-6, AC-12: with `place` a found image
 * placed by its own piece, its region or its kind is written as one
 * `#o2t-place(…)` call instead, with no fit and no Obsidian size. AC-10:
 * without `placing` (a container, a heading, …) the picture is set as if it
 * had no placement, and an own or region piece warns `IMAGE_PLACE_IGNORED`.
 * AC-12, D7: the same in a kept passage (`placing.kept`), where every
 * placement, a kind's too, warns `KEEP_BREAK_DROPPED`.
 */
export function emitImage(
  node: AnyImageNode,
  ctx: EmitContext,
  assets: AssetResolver,
  fit?: ImageFit,
  placing?: PlaceEnv,
): string {
  let target: string;
  let caption: string;
  let size: Size | null = null;
  if (node.kind === 'image') {
    target = decode(node.src);
    ({caption} = altPieces(node.alt));
  } else {
    target = node.file;
    caption = '';
  }
  // US-048 #211: the `min N%` / `kind <name>` pieces leave the caption in
  // every context (fit or not); unrecognized pieces stay caption as today.
  const ref = piecesOfNode(node);
  let alt: string | null = null;
  for (const part of ref.rest) {
    const found = sizeOf(part.trim());
    if (found === 'ignored') continue;
    if (found === null) {
      if (node.kind === 'embed' && alt === null && part.trim() !== '') {
        alt = part.trim();
      }
    } else if (size === null) {
      size = found;
    }
  }
  if (node.kind === 'embed') caption = alt ?? '';

  const place = (call: string): string => {
    if (caption === '') return `#${call}`;
    const text = escapeMarkup(caption, {atBlockStart: true});
    return `#figure(${call}, caption: [${text}], numbering: none)`;
  };
  const kept = placing?.kept === true;
  if (placing !== undefined && !kept && ref.placeConflict) {
    ctx.warn(
      'IMAGE_PLACE_CONFLICT',
      `Image "${target}" has both page and bleed; the last one, ${String(ref.place)}, is used`,
      node.line,
    );
  }
  const found = findImage(node, ctx, assets);
  if (found === null) return place(PLACEHOLDER(target));
  const placement = placing === undefined ? null : placeOf(ref, placing.kinds);
  if (placing === undefined) {
    warnPlaceIgnored(node, ctx);
  } else if (placement !== null && kept) {
    ctx.warn(
      'KEEP_BREAK_DROPPED',
      `Image "${target}" is placed ${placement} inside a keep-together region; the placement is dropped`,
      node.line,
    );
  } else if (placement !== null) {
    return placedImage(
      {place: placement, path: found, name: target, caption, line: node.line},
      ctx,
      placing,
    );
  }
  const path = typstString(found);
  if (fit !== undefined) {
    const label = `o2t-fit-${ctx.nextFitLabel()}`;
    // US-048 #213 (AC-5): the effective min goes into the call's `min:`, and
    // the record's `kind`/`minOf` arguments are written only when the
    // picture has them (a plain picture's call stays as US-028 wrote it).
    const eff = effectiveMinOf(ref, fit);
    const args = [
      path,
      `<${label}>`,
      String(node.line),
      typstString(target),
      `min: ${eff.min}`,
      `sides: ${fit.sides}`,
      `floats: ${fit.floats}`,
    ];
    if (eff.kind !== null) args.push(`kind: ${typstString(eff.kind)}`);
    if (eff.minOf === 'picture') args.push(`minof: "picture"`);
    if (fit.reserve !== null) args.push(`reserve: ${fit.reserve}`);
    if (size !== null) {
      args.push(`width: ${points(size.width)}`);
      if (size.height !== null) args.push(`height: ${points(size.height)}`);
    }
    if (caption !== '') {
      args.push(`caption: [${escapeMarkup(caption, {atBlockStart: true})}]`);
    }
    return `${fitProbe(label)}\n#fit-flow(${args.join(', ')})`;
  }
  if (size === null) {
    ctx.markFitImagePlaced();
    return place(`fit-image(${path})`);
  }
  ctx.markSizedImagePlaced();
  const dimensions = [`width: ${points(size.width)}`];
  if (size.height !== null) dimensions.push(`height: ${points(size.height)}`);
  return place(
    `o2t-sized-image(${path}, ${node.line}, ${dimensions.join(', ')})`,
  );
}
