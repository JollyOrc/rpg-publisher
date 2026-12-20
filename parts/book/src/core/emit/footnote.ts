// US-005: footnotes. Pure: no Obsidian, Node, or I/O imports.
//
// A definition emits nothing at its own place; every reference writes the text
// of its definition in place (`#footnote[...]`). The body of a definition is
// rendered once per export, so a warning inside it is reported once. US-018:
// a footnote called from a glossary explanation is a second variant (its
// links follow the explanation rule); it is rendered once more, with a
// context whose warnings are dropped, so each warning is still reported once.
import type {BlockNode, FootnoteDefNode} from '../parse';
import {EmitContext, type Warning} from './context';

/**
 * US-005 AC-4b: footnote numbers restart at every level-1 heading. Since
 * US-022 AC-11 (#94) it is no longer the rule of a document with footnotes
 * (`FOOTNOTE_PAGE_RULE`); a document without footnotes keeps this line, so
 * that it converts as before.
 */
export const FOOTNOTE_RESTART_RULE =
  '#show heading.where(level: 1): it => { counter(footnote).update(0); it }';

/**
 * US-022 | AC-11 (#94, #102): footnotes are numbered from 1 on every page, in
 * the order of their marks on that page, for the mark in the text and the
 * number at the foot alike. Measured with Typst 0.14.2 (SCAR-024): the
 * numbering function is given the document-wide number `n`; the footnote
 * `n` is the `n`-th of `query(footnote)` (its mark) and of
 * `query(footnote.entry)` (its text). #102: a text that does not fit under
 * its page is printed on a later page while its mark stays (a mark in a list
 * item, measured 2026-12-19); it keeps the number of its mark, and the marks
 * of the page that receives it continue after the highest carried number,
 * so no two texts on a page share a number. The numbers are counted in
 * document order: `top` holds, per page, the highest number given or
 * received there (`o2t-footnote-num`, none until the layout has settled).
 * A text before its mark (#103) is not counted as carried.
 * It needs no page header, so a template's own header does not matter.
 * Until the layout has settled `n` can exceed the footnotes found, or marks
 * and texts can differ in count; the plain number is used for that pass.
 *
 * #103 (US-022 AC-11 "Footnote text before its mark"): `o2t-footnote-early(lines)`,
 * written once at the end of the body ({@link footnoteEarlyProbe}), records
 * every footnote whose text prints on an earlier page than its mark (a
 * callout's bottom padding at a page foot; Typst's own `columns()`,
 * typst#5314) under `<o2t-footnote-early>`: its
 * printed number, both pages and the line of its mark (`lines`, one per
 * footnote call in document order; 0 for all when the counts differ).
 * One line, so that the line numbers of the rest do not move.
 */
export const FOOTNOTE_PAGE_RULE =
  '#let o2t-footnote-num(n) = { let marks = query(footnote); let texts = query(footnote.entry); if n > marks.len() or texts.len() != marks.len() { none } else { let top = (:); let num = 0; for i in range(n) { let p = str(marks.at(i).location().page()); num = top.at(p, default: 0) + 1; top.insert(p, num); let e = texts.at(i).location().page(); if e > marks.at(i).location().page() { let k = str(e); top.insert(k, calc.max(top.at(k, default: 0), num)) } }; num } }; #let o2t-footnote-number(n) = context { let k = o2t-footnote-num(n); numbering("1", if k == none { n } else { k }) }; #let o2t-footnote-early(lines) = context { let marks = query(footnote); let texts = query(footnote.entry); let out = (); if texts.len() == marks.len() { for i in range(marks.len()) { let m = marks.at(i).location().page(); let t = texts.at(i).location().page(); if t < m { out.push((noteIndex: i, n: o2t-footnote-num(i + 1), mark: m, text: t, line: if lines.len() == marks.len() { lines.at(i) } else { 0 })) } } }; [#metadata(out) <o2t-footnote-early>] }; #set footnote(numbering: (..n) => o2t-footnote-number(n.pos().first()))';

/** #103: the label of the early-footnote record (US-022 AC-11). */
export const FOOTNOTE_EARLY_LABEL = 'o2t-footnote-early';

const FOOTNOTE_CALL = '#footnote[';

/**
 * #103 (US-022 AC-11): the probe line written after the body when it holds
 * footnotes. `lines` are the body's Typst lines (without line marks) and
 * `entries` its line map (`typLine` counted from the first of `lines`); each
 * footnote call, in text order, gets the source line of the nearest marked
 * line at or above it (the block it stands in), 0 without one. Text order is
 * the document order of the footnotes; a call Typst places elsewhere (none
 * known) or a `#footnote[` that is no call makes the counts differ, and the
 * probe then records no lines (Typst side).
 */
export function footnoteEarlyProbe(
  lines: readonly string[],
  entries: readonly {typLine: number; sourceLine: number}[],
): string {
  const found = footnoteLocations(lines, entries);
  return `#o2t-footnote-early((${found.map(({source}) => `${source},`).join(' ')}))`;
}

/** Location of each emitted footnote call, in the order Typst queries them. */
export function footnoteLocations(
  lines: readonly string[],
  entries: readonly {typLine: number; sourceLine: number}[],
): {typ: number; source: number}[] {
  const sorted = [...entries].sort((a, b) => a.typLine - b.typLine);
  const found: {typ: number; source: number}[] = [];
  let at = 0;
  let source = 0;
  lines.forEach((line, index) => {
    while (at < sorted.length && (sorted[at]?.typLine ?? 0) <= index + 1) {
      source = sorted[at]?.sourceLine ?? source;
      at++;
    }
    let from = line.indexOf(FOOTNOTE_CALL);
    while (from !== -1) {
      found.push({typ: index + 1, source});
      from = line.indexOf(FOOTNOTE_CALL, from + FOOTNOTE_CALL.length);
    }
  });
  return found;
}

/**
 * #103 (US-022 AC-11): one `FOOTNOTE_BEFORE_MARK` per footnote whose text
 * prints on an earlier page than its mark, at the mark's line, from the
 * `<o2t-footnote-early>` records of one compile (one record, a list); any
 * other shape is ignored. Post-compile: strict mode reports it, never stops.
 */
export function footnoteEarlyWarnings(values: readonly unknown[]): Warning[] {
  const out: Warning[] = [];
  for (const value of values.flat()) {
    if (typeof value !== 'object' || value === null) continue;
    const {n, mark, text, line} = value as Record<string, unknown>;
    if (
      typeof mark !== 'number' ||
      typeof text !== 'number' ||
      typeof line !== 'number'
    )
      continue;
    const number = typeof n === 'number' ? `Footnote ${n}` : 'A footnote';
    out.push({
      code: 'FOOTNOTE_BEFORE_MARK',
      message: `${number} prints on PDF page ${text}, before its mark on PDF page ${mark}; move the footnote or its sentence a little`,
      line,
    });
  }
  return out;
}

/** True when `typ` (the emitted body) holds a footnote call. */
export function hasFootnotes(typ: string): boolean {
  return typ.includes('#footnote[');
}

/**
 * US-005 AC-4: `#footnote[...]` around a rendered body. A body of one line is
 * written inline; a body with a line break (several blocks, a list, code) in
 * the block form, indented by two blanks.
 */
export function footnoteCall(body: string): string {
  if (!body.includes('\n')) return `#footnote[${body}]`;
  const indented = body
    .split('\n')
    .map((line) => (line === '' ? line : `  ${line}`))
    .join('\n');
  return `#footnote[\n${indented}\n]`;
}

/** What `emitInline` needs to write the footnotes of a document. */
export interface NoteEnv {
  /**
   * The Typst of the footnote `label`, or null if there is none (undefined
   * label, or `nested`: a footnote inside a footnote is omitted). Marks the
   * definition as used. US-018 AC-2: `inExplanation` (default false) is true
   * when the call is in a glossary explanation.
   */
  reference(
    label: string,
    line: number,
    nested: boolean,
    inExplanation?: boolean,
  ): string | null;
}

/** Every footnote definition of `blocks`, in document order. */
function definitions(blocks: readonly BlockNode[]): FootnoteDefNode[] {
  const out: FootnoteDefNode[] = [];
  const visit = (nodes: readonly BlockNode[]): void => {
    for (const node of nodes) {
      if (node.kind === 'footnote-def') out.push(node);
      else if (
        node.kind === 'blockquote' ||
        node.kind === 'list' ||
        node.kind === 'item'
      ) {
        visit(node.children);
      }
    }
  };
  visit(blocks);
  return out;
}

/** The footnotes of one export (US-005 AC-4, AC-4d). */
export class Notes implements NoteEnv {
  private readonly first = new Map<string, FootnoteDefNode>();
  private readonly repeated: FootnoteDefNode[] = [];
  private readonly used = new Set<string>();
  private readonly text = new Map<string, string>();

  constructor(
    blocks: readonly BlockNode[],
    private readonly ctx: EmitContext,
    /**
     * Renders the blocks of a definition as the body of a footnote, in or out
     * of a glossary explanation (US-018), reporting into `ctx`.
     */
    private readonly body: (
      def: FootnoteDefNode,
      inExplanation: boolean,
      ctx: EmitContext,
    ) => string,
  ) {
    for (const def of definitions(blocks)) {
      if (this.first.has(def.label)) this.repeated.push(def);
      else this.first.set(def.label, def);
    }
  }

  reference(
    label: string,
    line: number,
    nested: boolean,
    inExplanation = false,
  ): string | null {
    const def = this.first.get(label);
    if (def === undefined) {
      if (!nested) {
        this.ctx.warn(
          'FOOTNOTE_UNDEFINED',
          `Footnote "${label}" has no definition`,
          line,
        );
      }
      return null;
    }
    this.used.add(label);
    if (nested) return null;
    const key = `${inExplanation ? 'e' : 'b'}:${label}`;
    let call = this.text.get(key);
    if (call === undefined) {
      const other = `${inExplanation ? 'b' : 'e'}:${label}`;
      // The second variant reports nothing: the first one did (US-018).
      const ctx = this.text.has(other) ? new EmitContext() : this.ctx;
      call = footnoteCall(this.body(def, inExplanation, ctx));
      this.text.set(key, call);
    }
    return call;
  }

  /** Reports the definitions that were never used (call after all text). */
  finish(): void {
    for (const [label, def] of this.first) {
      if (!this.used.has(label)) {
        this.ctx.warn(
          'FOOTNOTE_UNUSED',
          `Footnote "${label}" is never referenced`,
          def.line,
        );
      }
    }
    for (const def of this.repeated) {
      this.ctx.warn(
        'FOOTNOTE_UNUSED',
        `Footnote "${def.label}" is defined again; the later definition is not used`,
        def.line,
      );
    }
  }
}
