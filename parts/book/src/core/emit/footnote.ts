// US-005: footnotes. Pure: no Obsidian, Node, or I/O imports.
//
// A definition emits nothing at its own place; every reference writes the text
// of its definition in place (`#footnote[...]`). The body of a definition is
// rendered once per export, so a warning inside it is reported once. US-018:
// a footnote called from a glossary explanation is a second variant (its
// links follow the explanation rule); it is rendered once more, with a
// context whose warnings are dropped, so each warning is still reported once.
import type {BlockNode, FootnoteDefNode} from '../parse';
import {EmitContext} from './context';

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
 * received there. A text before its mark (#103) is not counted as carried.
 * It needs no page header, so a template's own header does not matter.
 * Until the layout has settled `n` can exceed the footnotes found, or marks
 * and texts can differ in count; the plain number is used for that pass.
 * One line, so that the line numbers of the rest do not move.
 */
export const FOOTNOTE_PAGE_RULE =
  '#let o2t-footnote-number(n) = context { let marks = query(footnote); let texts = query(footnote.entry); if n > marks.len() or texts.len() != marks.len() { numbering("1", n) } else { let top = (:); let num = 0; for i in range(n) { let p = str(marks.at(i).location().page()); num = top.at(p, default: 0) + 1; top.insert(p, num); let e = texts.at(i).location().page(); if e > marks.at(i).location().page() { let k = str(e); top.insert(k, calc.max(top.at(k, default: 0), num)) } }; numbering("1", num) } }; #set footnote(numbering: (..n) => o2t-footnote-number(n.pos().first()))';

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
