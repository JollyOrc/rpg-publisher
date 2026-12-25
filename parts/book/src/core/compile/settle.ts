// US-028 AC-14 to AC-17 (amendment #116), AC-20 (amendment of 2026-12-03):
// the pure parts of an export that compiles until Typst's layout settles —
// the text a later compile writes, the choice of the next compile, the
// reading of Typst's warnings, the warnings and the notice. No Obsidian,
// Node or I/O imports.
//
// Transforms used (shared-utility register): typstString (the hint keys).
import {FIT_HINT_LINES, type Warning} from '../emit';
import {typstString} from '../emit/typst-string';
import {CORE_STRINGS} from '../strings';

/** US-028 AC-15 (decision J, amends F): the most compiles before the fallback. */
export const FIT_COMPILE_LIMIT = 30;

/** A decision an image of `fit-flow` takes, by its probe's label. */
export interface FitHint {
  key: string;
  d: 'full' | 'shrink' | 'float' | 'move';
  r: number;
}

/** One compile of the loop: how the helper uses the hints, and the hints. */
export interface FitStep {
  mode: 'seeded' | 'pinned';
  hints: readonly FitHint[];
}

/** The largest ratio difference that still counts as the same decision. */
const RATIO_TOLERANCE = 0.001;

const KINDS: ReadonlySet<string> = new Set(['full', 'shrink', 'float', 'move']);

/** The decision record of AC-17, when `value` is one the helper writes. */
interface Record17 {
  key: string;
  d: FitHint['d'];
  r: number;
  want: FitHint['d'];
  wr: number;
}

/**
 * US-028 | AC-15: `value` as the helper's record (AC-17): a text `key`, `d`
 * and `want` among the four decisions, finite `r` and `wr`; anything else
 * (a foreign label, an older engine's record) is null.
 */
function recordOf(value: unknown): Record17 | null {
  if (typeof value !== 'object' || value === null) return null;
  const {key, d, r, want, wr} = value as Record<string, unknown>;
  if (typeof key !== 'string') return null;
  if (typeof d !== 'string' || !KINDS.has(d)) return null;
  if (typeof want !== 'string' || !KINDS.has(want)) return null;
  if (typeof r !== 'number' || !Number.isFinite(r)) return null;
  if (typeof wr !== 'number' || !Number.isFinite(wr)) return null;
  return {key, d: d as FitHint['d'], r, want: want as FitHint['d'], wr};
}

/** True when two decisions are the same within the ratio tolerance. */
const same = (a: FitHint['d'], ar: number, b: FitHint['d'], br: number) =>
  a === b && Math.abs(ar - br) <= RATIO_TOLERANCE;

/**
 * US-028 | AC-15: The next compile after one with `step` that gave `settled`
 * and the decision values `decisions`, or null when this compile is the
 * result, or `'stuck'` when the loop ends without one (step 5, decision 17).
 *
 * In order: unread warnings (`undefined`) or no decisions end the loop (null;
 * nothing to go on, AC-5 never fails an export). A settled compile is the
 * result, seeded or pinned (AC-20: a pinned one also when some images would
 * decide otherwise; `unsettledFitWarnings` reports them). A pinned compile
 * that does not settle while every image wants its decision (`d` = `want`,
 * ratios within 0.001) is stuck. A seeded
 * compile whose decisions equal its hints, and any other pinned compile, pin
 * the next to the wants (`want`, `wr`); else the next is seeded with the
 * decisions taken (`d`, `r`). Values that are not the helper's record are
 * left out; hints keep the document order of the values.
 */
export function nextFitCompile(
  step: FitStep,
  settled: boolean | undefined,
  decisions: readonly unknown[] | undefined,
): FitStep | null | 'stuck' {
  if (settled === undefined || decisions === undefined) return null;
  const records = decisions
    .map(recordOf)
    .filter((record): record is Record17 => record !== null);
  if (records.length === 0) return null;
  if (settled) return null;
  const content = records.every((x) => same(x.d, x.r, x.want, x.wr));
  if (step.mode === 'pinned' && content) return 'stuck';
  const wanted = (): FitStep => ({
    mode: 'pinned',
    hints: records.map((x) => ({key: x.key, d: x.want, r: x.wr})),
  });
  if (step.mode === 'pinned') return wanted();
  const hinted = new Map(step.hints.map((h) => [h.key, h]));
  const unchanged = records.every((x) => {
    const hint = hinted.get(x.key);
    return hint !== undefined && same(hint.d, hint.r, x.d, x.r);
  });
  if (unchanged) return wanted();
  return {
    mode: 'seeded',
    hints: records.map((x) => ({key: x.key, d: x.d, r: x.r})),
  };
}

/** US-049 AC-6: the most single retries after a settled pinned result. */
export const RETRY_BUDGET_CAP = 8;

/**
 * US-049 AC-3: what the keep rule compares — a result's settle state, its
 * count of unsettled images and its page count (read from the compiled PDF
 * plugin-side, SCAR-024).
 */
export interface RetryScore {
  settled: boolean | undefined;
  unsettled: number;
  pages: number;
}

/**
 * US-049 | AC-1, AC-2, AC-5, AC-6: The extra compile steps after a settled
 * *pinned* `result` with unsettled images, or an empty list when no retry
 * runs: a settled *seeded* result, a pinned result with zero unsettled
 * images (within 0.001) and any other result give none. Up to
 * `min(unsettled, budget)` single steps in the document order of the
 * result's unsettled list — each pinning exactly ONE unsettled image's key
 * to its `want`, `wr`, every other image seeded with the result's decisions
 * (`d`, `r`) — plus one pair step pinning the first two adjacent unsettled
 * entries, appended when at least two unsettled images exist. Values that
 * are not the helper's record (AC-17) are left out; hints keep the document
 * order of the values.
 */
export function retrySteps(
  result: FitStep,
  decisions: readonly unknown[],
  budget: number,
): FitStep[] {
  if (result.mode !== 'pinned') return [];
  const records = decisions
    .map(recordOf)
    .filter((record): record is Record17 => record !== null);
  const unsettled = records.filter((x) => !same(x.d, x.r, x.want, x.wr));
  if (unsettled.length === 0) return [];
  const step = (pinned: ReadonlySet<string>): FitStep => ({
    mode: 'pinned',
    hints: records.map((x) =>
      pinned.has(x.key)
        ? {key: x.key, d: x.want, r: x.wr}
        : {key: x.key, d: x.d, r: x.r},
    ),
  });
  const singles = unsettled
    .slice(0, Math.max(0, Math.min(budget, unsettled.length)))
    .map((x) => step(new Set([x.key])));
  if (unsettled.length < 2) return singles;
  const pairKeys = unsettled.slice(0, 2).map((x) => x.key);
  return [...singles, step(new Set(pairKeys))];
}

/**
 * US-049 | AC-3, AC-9: The keep rule — a retry `candidate` replaces the
 * current `best` only when it settles AND has fewer unsettled images than
 * the best; on equal unsettled counts, fewer pages. Otherwise the best is
 * kept (AC-4: no keepable retry exports the original result).
 */
export function keepRetry(best: RetryScore, candidate: RetryScore): boolean {
  if (candidate.settled !== true) return false;
  if (candidate.unsettled !== best.unsettled) {
    return candidate.unsettled < best.unsettled;
  }
  return candidate.pages < best.pages;
}

/** A ratio as a Typst float: always with a point (`1.0`, `0.875`). */
const ratioText = (r: number): string =>
  Number.isInteger(r) ? r.toFixed(1) : String(r);

/**
 * US-028 | AC-17: `typ` with its hints lines (`FIT_HINT_LINES`) replaced by
 * `hints` (in their order, keyed through `typstString`, a ratio with a
 * point) and `pinned`. A text without the lines (the rule is off) is
 * returned as it is; no hints and not pinned give the lines as written.
 */
export function withFitHints(
  typ: string,
  hints: readonly FitHint[],
  pinned: boolean,
): string {
  if (!typ.includes(FIT_HINT_LINES)) return typ;
  const entries = hints
    .map((h) => `${typstString(h.key)}: (d: "${h.d}", r: ${ratioText(h.r)})`)
    .join(', ');
  const lines = [
    `#let o2t-fit-hints = (${entries === '' ? ':' : entries})`,
    `#let o2t-fit-pinned = ${pinned ? 'true' : 'false'}`,
  ].join('\n');
  return typ.replace(FIT_HINT_LINES, () => lines);
}

/** A ratio as a whole percent (`0.536` → `54`). */
const wholePercent = (r: number): number => Math.round(r * 100);

/** US-028 AC-20: how an image is placed, as the warning says it is. */
const AS_IT_IS: Record<FitHint['d'], (r: number) => string> = {
  full: () => 'at full size after its text',
  shrink: (r) => `shrunk to ${wholePercent(r)} % after its text`,
  float: () => 'at the top of the next page',
  move: () => 'on the next page',
};

/** US-028 AC-20: what an image would rather do, as the warning says it. */
const RATHER: Record<FitHint['d'], (r: number) => string> = {
  full: () => 'stand at full size after its text',
  shrink: (r) => `be shrunk to ${wholePercent(r)} % after its text`,
  float: () => 'go to the top of the next page',
  move: () => 'move to the next page',
};

/**
 * US-028 | AC-20: One `IMAGE_FIT_UNSETTLED` per image of a settled pinned
 * compile that would decide otherwise (`d`, `r` differ from `want`, `wr`
 * beyond 0.001), at its source line, in document order. Assumes the caller
 * passes the decisions of a pinned result only (a seeded one decided every
 * image itself). Values that are not the helper's record (AC-17), or lack a
 * whole-number `line` or a text `name` (AC-5), give no warning. Ratios are
 * printed as whole percents.
 */
export function unsettledFitWarnings(decisions: readonly unknown[]): Warning[] {
  const out: Warning[] = [];
  for (const value of decisions) {
    const record = recordOf(value);
    if (record === null) continue;
    const {line, name} = value as Record<string, unknown>;
    if (typeof line !== 'number' || !Number.isInteger(line)) continue;
    if (typeof name !== 'string') continue;
    if (same(record.d, record.r, record.want, record.wr)) continue;
    out.push({
      code: 'IMAGE_FIT_UNSETTLED',
      message: `Image "${name}" was kept ${AS_IT_IS[record.d](record.r)} so that the layout settles; on its own it would ${RATHER[record.want](record.wr)}`,
      line,
    });
  }
  return out;
}

const NOT_CONVERGED = 'layout did not converge';

/**
 * US-028 | AC-14: False when one of Typst's diagnostics says the layout did
 * not converge (measured texts: the `unix` string `: warning: layout did not
 * converge within 5 attempts, …` and a `full` object with that `message`);
 * any other warning or error leaves it true.
 */
export function layoutSettled(diagnostics: readonly unknown[]): boolean {
  return !diagnostics.some((d) => {
    const message =
      typeof d === 'object' && d !== null
        ? (d as {message?: unknown}).message
        : undefined;
    const text =
      typeof d === 'string' ? d : typeof message === 'string' ? message : '';
    return text.includes(NOT_CONVERGED);
  });
}

/** US-028 | AC-14 (decision A): the export's last compile did not settle. */
export const LAYOUT_NOT_SETTLED_WARNING: Warning = Object.freeze({
  code: 'LAYOUT_NOT_SETTLED',
  message:
    'The layout did not settle; page numbers, running headers and image places may be wrong',
  line: 0,
});

/**
 * US-028 | AC-16, AC-22 (decision A): the export fell back to
 * `images.minScale: 100` after `compiles` compiles with image fit (the
 * fallback's own compile is not counted).
 */
export function imageFitOffWarning(compiles: number): Warning {
  return {
    code: 'IMAGE_FIT_OFF',
    message: `Image fit did not settle the layout in ${compiles} ${compiles === 1 ? 'compile' : 'compiles'}; exported without it (images.minScale 100)`,
    line: 0,
  };
}

/**
 * US-028 | AC-15 (decision D): the notice of compile `n` of at most `limit`:
 * `Compiling…` for the first, `Compiling… (n of up to limit)` after it.
 */
export function compilingNotice(n: number, limit: number): string {
  return n <= 1
    ? CORE_STRINGS.compile.first
    : CORE_STRINGS.compile.again(n, limit);
}

/**
 * US-052 AC-5 (#227): the keep-dropped line, written into the preamble when
 * the note has keep regions; `withKeepDropped` replaces it with the lines.
 */
export const KEEP_DROPPED_LINE = '#let o2t-keep-dropped = ()';
/**
 * US-052 AC-4 (#228): the keep-break-before line, written into the preamble
 * next to the keep-dropped line; `withKeepBreakBefore` replaces it.
 */
export const KEEP_BREAK_BEFORE_LINE = '#let o2t-keep-break-before = ()';
/**
 * US-053 AC-7, Book US-009 AC-15 (#118): true (in context) when the current
 * position is below the page's bottom margin — the end of an unbreakable
 * region taller than the page, which Typst lets run over the page foot on one
 * page. Read by the end record (`over`). The margin is the page's bottom
 * margin as the shared `o2t-margin` reads it (`emit/margin.ts`: one length or
 * a dictionary, a relative length's ratio, `auto`), so the helper must be
 * written before this definition (preamble rule `margin`, order 31). Also
 * defines `o2t-keep-pos` (AC-7b), which keeps its name and output. Since
 * #118 the private `o2t-keep-len` and `o2t-keep-side` are gone; the ratio of a
 * relative margin is taken of the page's width on the horizontal sides (it was
 * of the height on every side; Book writes millimetres only).
 */
export const KEEP_OVER_DEF = [
  '#let o2t-keep-over() = {',
  '  here().position().y > page.height - o2t-margin("bottom") + 0.5pt',
  '}',
  // US-053 AC-7b (#235): where a record stands (page, y in pt from the page
  // top), the text size, and the page's text area. Read by the pre record.
  '#let o2t-keep-pos() = (page: here().page(), y: here().position().y / 1pt, em: text.size.to-absolute() / 1pt, top: o2t-margin("top") / 1pt, bottom: (page.height - o2t-margin("bottom")) / 1pt)',
].join('\n');

/**
 * US-052 AC-5 (#227): `typ` with its keep-dropped line replaced by `lines`
 * (the openers whose keep rule is dropped). A text without the line (no keep
 * regions) is returned as it is.
 */
export function withKeepDropped(typ: string, lines: readonly number[]): string {
  if (!typ.includes(KEEP_DROPPED_LINE)) return typ;
  return typ.replace(
    KEEP_DROPPED_LINE,
    () => `#let o2t-keep-dropped = ${typstLineArray(lines)}`,
  );
}

/**
 * US-053 AC-7: `lines` as a Typst array for any count — `()`, `(3,)`,
 * `(3, 9)`. One entry needs the comma: `(3)` is an integer and `.contains`
 * fails on it; `(:)` is an empty dictionary, which has no `.contains`
 * either (both measured 2026-12-08, Typst 0.14.2).
 */
export function typstLineArray(lines: readonly number[]): string {
  if (lines.length === 1) return `(${lines[0]},)`;
  return `(${lines.map((n) => `${n}`).join(', ')})`;
}

/** US-053 AC-7b (#235): the pre record — where the text before a region ends. */
export interface KeepPre {
  page: number;
  /** pt from the page top. */
  y: number;
  /** The text size in pt. */
  em: number;
  /** The text area's top and bottom, pt from the page top. */
  top: number;
  bottom: number;
}

/** US-052 AC-5 (#227): one keep span as the worker sent it. */
export interface KeepSpan {
  line: number;
  spread: boolean;
  /** RPG Publisher #44: move the two blocks after the initial fit pass. */
  previous?: boolean;
  /**
   * RPG Publisher US-018 D2 (#61): the region stands in a column stretch;
   * kept together means one column.
   */
  column?: boolean;
  start: number;
  end: number;
  /** US-053 AC-7: the end lies below the page's bottom margin (too tall). */
  over?: boolean;
  /** US-053 AC-7b: the start and end records' y (pt from the page top). */
  startY?: number;
  endY?: number;
  /** RPG Publisher US-018 D2 (#62): the records' x in a column (pt). */
  startX?: number;
  endX?: number;
  /** US-053 AC-7b: the pre record (facing pages only). */
  pre?: KeepPre;
}

/**
 * US-052 AC-5 (#227): the opener lines whose kept region ran over one page
 * (or one spread when `facingPages`): the end's spread differs from the
 * start's — spread `floor(p / 2)` on facing pages (odd pages are right-hand
 * pages, so the spreads are {1}, {2, 3}, {4, 5} …; US-053 AC-7), the page
 * itself else.
 */
export function keepTooLongLines(
  spans: readonly unknown[],
  facingPages: boolean,
): number[] {
  const spreadOf = (page: number): number =>
    facingPages ? Math.floor(page / 2) : page;
  const out: number[] = [];
  for (const span of spans) {
    const r = span as Partial<KeepSpan>;
    if (
      typeof r.line === 'number' &&
      typeof r.start === 'number' &&
      typeof r.end === 'number' &&
      (spreadOf(r.end) !== spreadOf(r.start) || r.over === true)
    ) {
      out.push(r.line);
    }
  }
  return out;
}

/**
 * US-052 AC-5 (#227): the warning for one dropped keep region, at the
 * opening marker's line (post-compile; strict mode reports it but never
 * stops, as the other post-compile warnings).
 */
export function keepTooLongWarning(line: number): Warning {
  return {
    code: 'KEEP_TOO_LONG',
    message: `The keep-together region from line ${line} runs over one page (or spread); the keep rule is dropped`,
    line,
  };
}

/**
 * The keep-break-before line as it stands in a text: the placeholder, or the
 * list a keep pass wrote into it (`()`, `(30,)`, `(21, 30)`).
 */
const KEEP_BREAK_BEFORE_ANY = /#let o2t-keep-break-before = \([^)]*\)/;

/**
 * US-052 AC-4 (#228): `typ` with its keep-break-before line replaced by
 * `lines` (the regions forced to start on a new spread). A text without the
 * line is returned as it is. US-053 AC-20 (#116): the line may already hold a
 * list (the last check works on the source the passes wrote), which is
 * replaced the same way; `lines` may be empty.
 */
export function withKeepBreakBefore(
  typ: string,
  lines: readonly number[],
): string {
  if (!KEEP_BREAK_BEFORE_ANY.test(typ)) return typ;
  return typ.replace(
    KEEP_BREAK_BEFORE_ANY,
    () => `#let o2t-keep-break-before = ${typstLineArray(lines)}`,
  );
}

/**
 * US-053 AC-7: true when `span` crosses — its end is on another spread
 * (facing pages, `floor(p / 2)`) or page than its start, or runs over the
 * page foot.
 */
function crossesOf(span: KeepSpan, facingPages: boolean): boolean {
  const of = (page: number): number =>
    facingPages ? Math.floor(page / 2) : page;
  return (
    of(span.end) !== of(span.start) || span.over === true || columnCrossed(span)
  );
}

/**
 * RPG Publisher US-018 D2 (#61, #62): true when a column region on one page
 * went on in the next column: its end record stands right of its start
 * (both records open a line of their column; 10 pt is less than the
 * narrowest column, 20 mm), or, without positions across the page, ends
 * above its start (a region of one column only grows downwards).
 */
function columnCrossed(span: KeepSpan): boolean {
  if (span.column !== true || span.start !== span.end) return false;
  if (typeof span.startX === 'number' && typeof span.endX === 'number')
    return span.endX > span.startX + 10;
  return (
    typeof span.startY === 'number' &&
    typeof span.endY === 'number' &&
    span.endY < span.startY
  );
}

/**
 * US-053 AC-7b (#235): true when the forced break before `span`'s region is
 * no longer needed — the region sits on a later page than its pre record and
 * `h + 1.2 em ≤ room`, with `y0 = pre.y + 1.2 em`, `h` read from the start and
 * end records (one page: `endY − startY`; over pages: the rest of the start
 * page, the part on the end page and a full text area per page between),
 * `room = bottom − y0`, plus a full text area when the pre page is a left
 * (even) page. A span without positions is never unneeded.
 */
export function keepBreakUnneeded(span: KeepSpan): boolean {
  const pre = span.pre;
  if (
    pre === undefined ||
    typeof span.startY !== 'number' ||
    typeof span.endY !== 'number' ||
    span.over === true ||
    span.start <= pre.page
  ) {
    return false;
  }
  const area = pre.bottom - pre.top;
  const h =
    span.start === span.end
      ? span.endY - span.startY
      : pre.bottom -
        span.startY +
        (span.endY - pre.top) +
        (span.end - span.start - 1) * area;
  const y0 = pre.y + 1.2 * pre.em;
  const room = pre.bottom - y0 + (pre.page % 2 === 0 ? area : 0);
  return h + 1.2 * pre.em <= room;
}

/** The spans of a compile that have whole `line`, `start` and `end`. */
function validSpans(spans: readonly unknown[]): KeepSpan[] {
  return spans
    .map((x) => x as Partial<KeepSpan>)
    .filter(
      (r): r is KeepSpan =>
        typeof r.line === 'number' &&
        typeof r.start === 'number' &&
        typeof r.end === 'number',
    );
}

/**
 * US-053 AC-20 items 1, 6 (#116): the last check's decision. The lines in
 * `breaks` (the forced breaks standing in the compile that `spans` came from)
 * whose region the fit test (`keepBreakUnneeded`, AC-7b) calls unneeded —
 * pinned or not, which the passes' own removal leaves alone. A region
 * without a pre record (a pair, a column region, facing pages off) is never
 * unneeded. Pure: reports nothing (the caller warns); lines in ascending
 * order.
 */
export function keepLastCheckLines(
  spans: readonly unknown[],
  breaks: readonly number[],
): number[] {
  const standing = new Set(breaks);
  return validSpans(spans)
    .filter((span) => standing.has(span.line) && keepBreakUnneeded(span))
    .map((span) => span.line)
    .sort((a, b) => a - b);
}

/**
 * US-053 AC-20 item 4 (#116): the lines of regions that cross in the compile
 * that `spans` came from, by the rule of AC-7 (a spread on facing pages for a
 * region of the text, a page for a pair or a column region; `over`; a column
 * crossed), without the regions whose keep rule is dropped.
 */
export function keepCrossingLines(
  spans: readonly unknown[],
  dropped: readonly number[],
  facingPages: boolean,
): number[] {
  return crossingSpans(spans, dropped, facingPages)
    .map((span) => span.line)
    .sort((a, b) => a - b);
}

/** The spans of `keepCrossingLines`, as records. */
function crossingSpans(
  spans: readonly unknown[],
  dropped: readonly number[],
  facingPages: boolean,
): KeepSpan[] {
  const off = new Set(dropped);
  return validSpans(spans)
    .filter((span) => !off.has(span.line))
    .filter((span) =>
      crossesOf(
        span,
        facingPages && span.previous !== true && span.column !== true,
      ),
    );
}

/**
 * US-053 AC-24 (#119): true when `span` is a kind that the check looks at
 * without facing pages — a pair (US-017) or a column region (US-018 D2). A
 * region of the text there is one unbreakable block that Typst moves whole
 * (AC-23 item 6); with facing pages every kind counts.
 */
function checkedKind(span: KeepSpan, facingPages: boolean): boolean {
  return facingPages || span.previous === true || span.column === true;
}

/**
 * US-053 AC-20 item 4, AC-23, AC-24 (#116, #117, #119): the regions crossing
 * in `after` that did not cross in `before` (both: the spans of a compile).
 * Three filters, in this order: the region is not in `dropped` (its keep rule
 * is dropped, `KEEP_TOO_LONG`); it crosses in `after` by the rule of its kind
 * (`keepCrossingLines`); it did not cross in `before` (a region that crossed
 * before the check is not the check's doing and does not count). Without
 * facing pages only a pair (US-017) or a column region (US-018 D2) is looked
 * at (`checkedKind`): `keepLateCrossers`, `keepCheckSplit` and the shell's
 * warnings all read this one function, so a region of the text that a record
 * shows crossing on single pages is never reported. Pure; lines ascending;
 * inputs unchanged.
 */
export function keepNewlyCrossing(
  before: readonly unknown[],
  after: readonly unknown[],
  dropped: readonly number[],
  facingPages: boolean,
): number[] {
  const was = new Set(keepCrossingLines(before, dropped, facingPages));
  return crossingSpans(after, dropped, facingPages)
    .filter((span) => checkedKind(span, facingPages))
    .map((span) => span.line)
    .filter((line) => !was.has(line))
    .sort((a, b) => a - b);
}

/**
 * US-053 AC-23 (#117): the late crossers of the layout the export is about to
 * write — the regions that the column balancing (US-018) or the footnote
 * repair (US-022 AC-11) pushed across after the keep passes had ended. A
 * region is one when it crosses in `after` (by the rule of its kind,
 * `keepCrossingLines`: a spread for a region of the text, a page for a pair,
 * a page or its column for a column region) and
 * - did not cross in `before`, the passes' last compile (a region that did
 *   has its break or warned there: not the check's business),
 * - has no forced break in `breaks`, and
 * - is not in `dropped` (its keep rule is dropped, `KEEP_TOO_LONG`).
 * Without facing pages (AC-24, #119) only a pair or a column region can be
 * one (`keepNewlyCrossing`). A record that is not whole is never one. Pure:
 * reports nothing and changes no input (SCAR-038); lines in ascending order.
 */
export function keepLateCrossers(
  before: readonly unknown[],
  after: readonly unknown[],
  breaks: readonly number[],
  dropped: readonly number[],
  facingPages: boolean,
): number[] {
  const standing = new Set(breaks);
  return keepNewlyCrossing(before, after, dropped, facingPages).filter(
    (line) => !standing.has(line),
  );
}

/**
 * US-053 AC-23 item 1, AC-24 items 2, 3 (#117, #119): which of the late
 * crossers `late` get a forced break in the check's first compile. With
 * facing pages every one; without, only a pair (`spans`, the records of the
 * layout about to be written, say which line is one) — a column region gets
 * none, a break cannot move an unbreakable block. Pure, ascending order,
 * inputs unchanged.
 */
export function keepCheckBreakLines(
  spans: readonly unknown[],
  late: readonly number[],
  facingPages: boolean,
): number[] {
  const pairs = new Set(
    validSpans(spans)
      .filter((span) => span.previous === true)
      .map((span) => span.line),
  );
  return [...new Set(late)]
    .filter((line) => facingPages || pairs.has(line))
    .sort((a, b) => a - b);
}

/** US-053 AC-23 items 2, 3: what the check does with each region crossing in its first compile. */
export interface KeepCheckSplit {
  /** Unneeded breaks the check took out whose region crosses without them: they go back. */
  back: number[];
  /** Regions with no break in the compile that the added breaks pushed across: they get one. */
  pushed: number[];
  /** Regions that cross although their break stands in the compile: they warn. */
  rest: number[];
}

/**
 * US-053 AC-23 items 2, 3, AC-20 item 4 (#117): the regions that cross in the
 * check's first compile (`checked`) and did not cross in the passes' last
 * compile (`passes`) — `keepNewlyCrossing`, so a dropped region and a region
 * that crossed in `passes` are in none — split by what the check does:
 * `back` (the lines in `unneeded`), `pushed` (by an added break or, since #116
 * was reopened, by a removed one: not in `first`, the forced
 * breaks of that compile, and not in `unneeded`) and `rest` (the others: their
 * break stands in `first`, whether it stood before or the check added it).
 * Without facing pages (AC-24, #119) `back` is empty (nothing is taken out
 * there), `pushed` holds the pairs only and `rest` the other kinds (a column
 * region has no break to be given). Pure, ascending order in each, inputs
 * unchanged.
 */
export function keepCheckSplit(
  passes: readonly unknown[],
  checked: readonly unknown[],
  first: readonly number[],
  unneeded: readonly number[],
  dropped: readonly number[],
  facingPages: boolean,
): KeepCheckSplit {
  const newly = keepNewlyCrossing(passes, checked, dropped, facingPages);
  const standing = new Set(first);
  const out = new Set(unneeded);
  const pairs = new Set(
    validSpans(checked)
      .filter((span) => span.previous === true)
      .map((span) => span.line),
  );
  const back = facingPages ? newly.filter((line) => out.has(line)) : [];
  const pushed = newly.filter(
    (line) =>
      !standing.has(line) && !out.has(line) && (facingPages || pairs.has(line)),
  );
  const rest = newly.filter(
    (line) => !back.includes(line) && !pushed.includes(line),
  );
  return {back, pushed, rest};
}

/** US-053 AC-7, AC-7b: the keep passes' state between compiles. */
export interface KeepPassState {
  /** Regions with a forced break before them. */
  breaks: number[];
  /** Regions whose keep rule is dropped (too long). */
  dropped: number[];
  /** Regions whose break was ever taken out (AC-7b). */
  removed: number[];
  /** Regions whose break came back after a removal; never taken out again. */
  pinned: number[];
}

/** US-053 AC-7, AC-7b: what one pass decided, and the state after it. */
export interface KeepPassResult {
  state: KeepPassState;
  /** Too long: crossing with their break (facing) or crossing (facing off). */
  tooLong: number[];
  /** Breaks added for regions newly crossing. */
  added: number[];
  /** Breaks taken out as unneeded (AC-7b). */
  taken: number[];
}

/**
 * US-053 AC-7, AC-7b (#235): one pass of the keep loop over the spans of a
 * compile. Facing pages off: a crossing region is too long. Facing pages on,
 * walked in line order: a crossing region with its break is too long
 * (dropped, break removed); a crossing region without one gets a break —
 * all of a pass at once, as in AC-7 (a region whose break was taken out
 * before gets it back, pinned); an unpinned break whose region passes the
 * fit test (`keepBreakUnneeded`) is taken out, but only when no other change
 * lies between the last unchanged break (or the document start) and it: a
 * forced break starts its region on a left page, so the layout after an
 * unchanged break does not depend on what comes before it. `given` is not
 * changed. #44 pairs use a single page in either mode, try one forced break
 * after the normal fit pass, and drop the rule if they still cross.
 */
export function keepPass(
  spans: readonly unknown[],
  given: KeepPassState,
  facingPages: boolean,
): KeepPassResult {
  const breaks = new Set(given.breaks);
  const dropped = new Set(given.dropped);
  const removed = new Set(given.removed);
  const pinned = new Set(given.pinned);
  const tooLong: number[] = [];
  const added: number[] = [];
  const taken: number[] = [];
  const valid = spans
    .map((x) => x as Partial<KeepSpan>)
    .filter(
      (r): r is KeepSpan =>
        typeof r.line === 'number' &&
        typeof r.start === 'number' &&
        typeof r.end === 'number',
    )
    .filter((r) => !dropped.has(r.line))
    .sort((a, b) => a.line - b.line);
  let clean = true;
  for (const span of valid) {
    const line = span.line;
    // US-018 D2: a column region is kept to one column, never a spread.
    const crosses = crossesOf(
      span,
      facingPages && span.previous !== true && span.column !== true,
    );
    if (!facingPages && span.previous !== true) {
      if (crosses) {
        tooLong.push(line);
        dropped.add(line);
      }
      continue;
    }
    if (crosses && breaks.has(line)) {
      tooLong.push(line);
      dropped.add(line);
      breaks.delete(line);
      clean = false;
    } else if (crosses) {
      added.push(line);
      breaks.add(line);
      if (removed.has(line)) pinned.add(line);
      clean = false;
    } else if (breaks.has(line)) {
      if (clean && !pinned.has(line) && keepBreakUnneeded(span)) {
        taken.push(line);
        breaks.delete(line);
        removed.add(line);
        clean = false;
      } else {
        clean = true;
      }
    }
  }
  const sorted = (set: Set<number>): number[] => [...set].sort((a, b) => a - b);
  return {
    state: {
      breaks: sorted(breaks),
      dropped: sorted(dropped),
      removed: sorted(removed),
      pinned: sorted(pinned),
    },
    tooLong,
    added,
    taken,
  };
}

/**
 * US-053 AC-7, AC-7b: the most re-compiles the keep passes make (G0: 3 at
 * N = 10…200; 5 until 0.27.1 — the book needs 7 once unneeded breaks are
 * taken out one per stretch, measured 2026-12-08, #235).
 */
export const KEEP_PASS_LIMIT = 10;

/** US-053 AC-7: a region still newly crossing after the last pass. */
export function keepNotSettledWarning(line: number): Warning {
  return {
    code: 'KEEP_NOT_SETTLED',
    message: `The keep-together region from line ${line} could not be placed within ${KEEP_PASS_LIMIT} passes; it may be split`,
    line,
  };
}

/**
 * US-053 AC-23 item 3 (#117, owner G3 question 2): a region that the column
 * balancing or the footnote repair moved across a spread and that the last
 * check could not put right. Same code as the passes' warning, its own text:
 * the passes' "within 10 passes" is not what happened here.
 */
export function keepCheckNotSettledWarning(line: number): Warning {
  return {
    code: 'KEEP_NOT_SETTLED',
    message: `The keep-together region from line ${line} was moved by the column balancing or the footnote repair and could not be kept together; it may be split`,
    line,
  };
}

/**
 * US-053 AC-20 item 8 (#116, reopened): one `KEEP_PAGE_EMPTY` per forced break
 * in `breaks` (the breaks standing in the compile that `spans` came from,
 * facing pages) whose region starts two or more pages after its pre record:
 * the right-hand page before the region holds no text. Needed and unneeded
 * breaks alike; a region without a pre record (a pair, a column region) is
 * never one. Pure; lines in ascending order.
 */
export function keepPageEmptyWarnings(
  spans: readonly unknown[],
  breaks: readonly number[],
): Warning[] {
  const standing = new Set(breaks);
  return validSpans(spans)
    .filter(
      (span) =>
        standing.has(span.line) &&
        span.pre !== undefined &&
        span.start >= span.pre.page + 2,
    )
    .sort((a, b) => a.line - b.line)
    .map(({line, start}) => ({
      code: 'KEEP_PAGE_EMPTY',
      message: `The keep-together region from line ${line} starts on PDF page ${start}, the next left-hand page; page ${start - 1} before it holds no text`,
      line,
    }));
}

/** US-053 AC-7 (rule 8): a keep re-compile failed; the previous result is kept. */
export function keepRecompileFailedWarning(error: string): Warning {
  return {
    code: 'KEEP_RECOMPILE_FAILED',
    message: `A keep-together re-compile failed; the previous result is kept. Typst says: ${error}`,
    line: 0,
  };
}
