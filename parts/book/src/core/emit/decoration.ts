// RPG Publisher US-021 (#49, #75) AC-1: the Typst of the heading ornaments
// and rules. The only place in `src` that writes `o2t-heading-decor`
// (SCAR-017). Pure: no Obsidian, Node, or I/O imports.
import type {DecorationSettings} from '../layout/decoration';
import {typstString} from './typst-string';

/**
 * US-021 | AC-1: draws a heading with an ornament after its text and a rule
 * below it. Measured with Typst 0.14.2 (2026-12-16).
 *
 * With a rule alone the heading is drawn as it would be without us, so a
 * template's own heading look stays. An ornament has to stand in the last
 * line of the text, so the heading is set here as Typst sets it: number,
 * 0.3em, text, with the lines after the first indented by the number. The
 * mark is joined to the last word by a no-break space. It is not part of
 * `it.body`, so contents, bookmarks, running header and links do not see it.
 * Heading, mark and rule are one unbreakable block; its spacing and
 * stickiness come from Typst's own heading rules.
 */
const HEADING_DECOR_HELPER = `#let o2t-heading-decor(it, ornament: none, rule: false) = {
  let head = if ornament == none { it } else {
    let number = if it.numbering == none { none } else { counter(heading).display(it.numbering) }
    let hang = if it.hanging-indent != auto { it.hanging-indent } else if number == none or align.alignment.x not in (start, left) { 0pt } else { measure(number).width + 0.3em.to-absolute() }
    block(inset: (left: hang), {
      if hang != 0pt { h(-hang) }
      if number != none { number; h(0.3em, weak: true) }
      it.body
      sym.space.nobreak
      ornament
    })
  }
  if not rule { head } else {
    block(breakable: false, {
      set block(above: 0pt, below: 0.45em)
      head
      line(length: 100%, stroke: 0.5pt + text.fill)
    })
  }
}`;

/**
 * US-021 | AC-1, AC-7: the preamble lines of the heading decoration: the
 * helper and one show rule per decorated level, in level order; null when no
 * level draws anything (the output is then as before).
 */
export function headingDecorationRule(
  decoration: DecorationSettings | undefined,
): string | null {
  const rules = Object.entries(decoration?.headings ?? {})
    .map(([level, {ornament, rule}]) => ({
      level: Number(level),
      ornament,
      rule,
    }))
    .filter(({ornament, rule}) => ornament !== undefined || rule === true)
    .sort((a, b) => a.level - b.level)
    .map(({level, ornament, rule}) => {
      const args = [
        'it',
        ...(ornament === undefined
          ? []
          : [`ornament: ${typstString(ornament)}`]),
        ...(rule === true ? ['rule: true'] : []),
      ];
      return `#show heading.where(level: ${level}): it => o2t-heading-decor(${args.join(', ')})`;
    });
  return rules.length === 0
    ? null
    : [HEADING_DECOR_HELPER, ...rules].join('\n');
}
