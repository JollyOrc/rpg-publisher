// RPG Publisher US-021 (#49, #79) AC-5: the two-line drop caps: which
// paragraphs get one, and their Typst. The only place in `src` that writes
// `o2t-drop-cap` (SCAR-017). Pure: no Obsidian, Node, or I/O imports.
import type {BlockNode, InlineNode} from '../parse';
import {isImageNode} from './inline';
import {typstString} from './typst-string';

type HeadingNode = Extract<BlockNode, {kind: 'heading'}>;

/** US-021 AC-5: what the block emitter needs to write drop caps. */
export interface DropCaps {
  /** The heading levels whose opening paragraph gets a cap. */
  levels: readonly number[];
  /** The width of the text area and of one of two columns, in millimetres. */
  width: number;
  columnWidth: number;
  /** Top-level blocks that never take part (the creature entries). */
  never: ReadonlySet<BlockNode>;
}

/**
 * US-021 | AC-5: sets an opening paragraph with its first letter over two
 * lines. `width` is that of the text area or column, `cap` the letter, `body`
 * the rest of the paragraph. Measured with Typst 0.14.2 (2026-12-16).
 *
 * It stays one paragraph: quotation marks pair across the cut, footnotes
 * keep their order, Typst keeps the first two lines together and with the
 * heading, and the next paragraph gets the indent a template asks for. The
 * cap hangs from an inline box in line 1 and stands on line 2; line 2 starts
 * with an empty box of the same width. The boxes are as high as a capital, so
 * that a line holding nothing else is seen as a line when measured. The ends
 * of lines 1 and 2 are written: the most words that measure as one line
 * (`o2t-cap-atoms`: words, also inside bold and italics; anything else is
 * one piece).
 *
 * An accent gets its height above line 1; a tail below the baseline lifts
 * the cap by up to 0.1em to stay clear of line 3. The paragraph is set as it
 * would be without us when the text does not reach line 2, the cap would take
 * more than a third of the width, line 1 or 2 would stay less than two
 * thirds full, or the tail does not fit. Reads only `measure()` and the
 * context, so it settles in one compile.
 */
export const DROP_CAP_HELPER = `#let o2t-cap-atoms(c) = {
  let out = ()
  for k in if c.func() == [].func() { c.children } else { (c,) } {
    let keys = k.fields().keys()
    if k.func() == [].func() { out += o2t-cap-atoms(k) }
    else if k.func() == text and keys == ("text",) {
      for (i, w) in k.text.split(" ").enumerate() {
        if i > 0 { out.push((space: true, c: [ ])) }
        if w != "" { out.push((space: false, c: text(w))) }
      }
    } else if k == [ ] { out.push((space: true, c: k)) }
    else if k.func() in (strong, emph) and keys == ("body",) {
      out += o2t-cap-atoms(k.body).map(a => if a.space { a } else { (space: false, c: (k.func())(a.c)) })
    } else { out.push((space: false, c: k)) }
  }
  out
}
#let o2t-drop-cap(width, cap, body) = context {
  let w = width.to-absolute()
  if page.columns > 1 {
    let gutter = columns.gutter
    w = (w - (page.columns - 1) * (gutter.length.to-absolute() + gutter.ratio * w)) / page.columns
  }
  let flush(c) = par(first-line-indent: 0pt, hanging-indent: 0pt, c)
  let high(c) = measure(block(width: w, flush(c))).height
  let pitch = high[X \\ X] - high[X]
  let edge(bottom, c) = measure(text(top-edge: "bounds", bottom-edge: bottom, c)).height
  let capital = measure(text(top-edge: "cap-height", bottom-edge: "baseline")[X]).height
  let initial(bottom, c) = text(size: text.size * ((pitch + capital) / capital), top-edge: "bounds", bottom-edge: bottom, c)
  let ink = measure(initial("baseline", cap))
  let tail = measure(initial("bounds", cap)).height - ink.height
  let lift = calc.max(0pt, tail + 0.05em.to-absolute() - (pitch - edge("baseline")[h]))
  let indent = ink.width + 0.15em.to-absolute()
  let atoms = o2t-cap-atoms(body)
  let apart = atoms.len() > 0 and atoms.first().space
  if apart { atoms = atoms.slice(1) }
  let lead = box(width: indent, height: calc.max(capital, ink.height + lift - pitch), place(bottom + left, dy: pitch - lift, initial("baseline", if apart { cap + sym.space.nobreak } else { cap })))
  let gap = box(width: indent, height: capital)
  let end = linebreak(justify: par.justify)
  let words(a) = a.map(x => x.c).join()
  let fill(start, a) = {
    if a.len() == 0 { return none }
    let one = high(start + [X]) + pitch / 2
    if high(start + words(a)) <= one { return (a, ()) }
    let cuts = a.enumerate().filter(((i, x)) => x.space).map(((i, x)) => i)
    let lo = 0
    let hi = cuts.len()
    while lo < hi {
      let mid = calc.div-euclid(lo + hi + 1, 2)
      if high(start + words(a.slice(0, cuts.at(mid - 1))) + end) <= one { lo = mid } else { hi = mid - 1 }
    }
    if lo == 0 { return none }
    let line = a.slice(0, cuts.at(lo - 1))
    if measure(start + words(line)).width < w * 2 / 3 { return none }
    (line, a.slice(cuts.at(lo - 1) + 1))
  }
  let first = if indent > w / 3 or lift > 0.1em.to-absolute() { none } else { fill(lead, atoms) }
  let second = if first == none { none } else { fill(gap, first.at(1)) }
  if second == none { cap + body } else {
    flush({
      lead + words(first.at(0)) + end + gap + words(second.at(0))
      if second.at(1).len() > 0 { end + words(second.at(1)) }
    })
  }
}`;

/** The first letter: a capital with the accents written after it. */
const INITIAL = /^[\p{Lu}\p{Lt}]\p{M}*/u;

/** True when a picture or a written line break is anywhere in `nodes`. */
function breaksUp(nodes: readonly InlineNode[]): boolean {
  return nodes.some(
    (node) =>
      isImageNode(node) ||
      node.kind === 'break' ||
      (node.kind === 'html-inline' && node.name === 'br') ||
      ('children' in node &&
        node.kind !== 'inline-footnote' &&
        breaksUp(node.children)),
  );
}

/**
 * US-021 | AC-5: the letter and the rest of a paragraph that can take a cap,
 * or null: it must begin with plain text whose first letter is a capital (a
 * script without capitals may join its letters) and hold no picture and no
 * written line break. Never changes `nodes`.
 */
export function splitInitial(
  nodes: readonly InlineNode[],
): {cap: string; rest: InlineNode[]} | null {
  const at = nodes.findIndex((node) => node.kind !== 'comment');
  const first = nodes[at];
  if (first?.kind !== 'text' || breaksUp(nodes)) return null;
  const cap = INITIAL.exec(first.value)?.[0];
  if (cap === undefined) return null;
  return {
    cap,
    rest: nodes.map((node, i) =>
      i === at ? {...first, value: first.value.slice(cap.length)} : node,
    ),
  };
}

/**
 * US-021 | AC-5: the paragraphs among the top-level `blocks` that directly
 * follow a heading of a chosen level. Comments and footnote definitions
 * print nothing and do not count. `plain` answers whether a heading is printed as an ordinary one
 * with nothing after it: an empty or hidden heading, a glossary term or one
 * with a detail row has no opening. Whether the paragraph can take a
 * cap is asked of `splitInitial`.
 */
export function dropCapOpenings(
  blocks: readonly BlockNode[],
  caps: DropCaps,
  plain: (heading: HeadingNode) => boolean,
): Set<BlockNode> {
  const out = new Set<BlockNode>();
  blocks.forEach((heading, i) => {
    if (
      heading.kind !== 'heading' ||
      !caps.levels.includes(heading.depth) ||
      caps.never.has(heading) ||
      heading.children.some(isImageNode) ||
      !plain(heading)
    )
      return;
    const next = blocks
      .slice(i + 1)
      .find(
        (block) => block.kind !== 'footnote-def' && block.kind !== 'comment',
      );
    if (next?.kind === 'paragraph') out.add(next);
  });
  return out;
}

/**
 * US-021 | AC-5: the call for one opening. `rest` is the Typst of the text
 * after the letter, emitted as at the start of a block (it begins one).
 */
export const dropCapCall = (width: number, cap: string, rest: string): string =>
  `#o2t-drop-cap(${Number(width.toFixed(4))}mm, ${typstString(cap)})[${rest}]`;
