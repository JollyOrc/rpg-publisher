// US-017: glossary sections. Finds the top-level headings that a heading rule
// maps to `glossary`, the terms one level below them and the deeper headings
// inside a term. Pure: no Obsidian, Node, or I/O imports; nothing is emitted
// here (the Typst is written by core/emit/glossary.ts). The only place in
// `src` that decides which heading is a term (SCAR-017).
import {isNoteEmbed} from '../parse';
import type {
  BlockNode,
  HeadingIndex,
  HeadingNode,
  InlineNode,
  ParagraphNode,
} from '../parse';
import type {BookPartMark} from './book-part';
import {
  BUILTIN_HEADING_RULES,
  headingRuleKey,
  type HeadingRule,
  type HeadingRulesSettings,
} from './heading-rules';

/** US-017 AC-4, AC-5, AC-14: what the rule makes of one heading. */
export type GlossaryRole =
  | {
      kind: 'term';
      /** AC-4: the paragraph printed after the term; null for AC-5. */
      runIn: ParagraphNode | null;
    }
  | {
      kind: 'in-term';
      /** AC-14: the visible text of the term the heading is in. */
      term: string;
    };

/** A warning of the plan, with its 1-based source line. */
export interface GlossaryWarning {
  code: 'HEADING_RULE_NO_TERMS' | 'HEADING_IN_TERM' | 'BOOK_PART_CONFLICT';
  message: string;
  line: number;
}

/** US-017: the roles of the headings of one note, and its warnings. */
/**
 * US-026 AC-1: one section marked `colophon` or `back-notes`: its top-level
 * heading and every top-level block after it until the section ends.
 */
export interface BookPart {
  rule: 'colophon' | 'back-notes';
  heading: HeadingNode;
  /** The heading's visible text, as the rules compare it (not normalised). */
  text: string;
  line: number;
  blocks: readonly BlockNode[];
}

export interface GlossaryPlan {
  roles: ReadonlyMap<HeadingNode, GlossaryRole>;
  /** The paragraphs that a run-in term prints; the block loop skips them. */
  consumed: ReadonlySet<BlockNode>;
  /**
   * US-018 AC-2: the top-level blocks of the terms' explanations: every block
   * after a term heading until the section ends (the run-in paragraph and the
   * blocks under a deeper heading in the term included; headings excluded).
   */
  explanations: ReadonlySet<BlockNode>;
  /**
   * US-022 AC-1: every top-level heading inside a glossary section (after its
   * heading until the section ends, terms included), where heading rules are
   * not looked at.
   */
  inSection: ReadonlySet<HeadingNode>;
  /**
   * US-022 AC-4: the headings that open a glossary section (by rule or by an
   * `o2t-book-part` block) that has at least one term. They print unnumbered.
   * A section without a term changes nothing (`HEADING_RULE_NO_TERMS`).
   */
  sections: ReadonlySet<HeadingNode>;
  /**
   * US-022 AC-7: the headings that open a glossary section, with or without
   * terms, in document order (the first one receives the assembled entries).
   */
  glossarySections: readonly HeadingNode[];
  /** True when the note has at least one term (AC-6). */
  hasTerms: boolean;
  /** US-026 AC-1: the colophon and back-notes sections, in note order. */
  parts: readonly BookPart[];
  warnings: readonly GlossaryWarning[];
}

/** A plan that changes nothing (no rule, or no heading matched). */
export const EMPTY_GLOSSARY_PLAN: GlossaryPlan = Object.freeze({
  roles: new Map<HeadingNode, GlossaryRole>(),
  consumed: new Set<BlockNode>(),
  explanations: new Set<BlockNode>(),
  inSection: new Set<HeadingNode>(),
  sections: new Set<HeadingNode>(),
  glossarySections: [],
  hasTerms: false,
  parts: [],
  warnings: [],
});

/**
 * US-017 | AC-1: The mapping in use, by comparison form: the built-in
 * mapping, then the preset's entries, a preset key replacing a built-in key
 * of the same form ({@link headingRuleKey}). Keys mapped to `none` stay in the
 * table, so they switch the built-in rule off. The order of the preset keys
 * does not matter: the parser refuses two keys of the same form (TICKET-046).
 */
export function headingRuleTable(
  preset: HeadingRulesSettings = {},
): ReadonlyMap<string, HeadingRule> {
  const table = new Map<string, HeadingRule>();
  for (const source of [BUILTIN_HEADING_RULES, preset]) {
    for (const [text, rule] of Object.entries(source)) {
      table.set(headingRuleKey(text), rule);
    }
  }
  return table;
}

/**
 * US-017 | AC-5: True when the first visible node of `nodes` is an image or a
 * file embed (also inside a mark or link), which the emitter places as a
 * block of its own (US-003 AC-1c), so the term cannot run into it. Blank text
 * and line breaks before it are skipped.
 */
function startsWithImage(nodes: readonly InlineNode[]): boolean {
  for (const node of nodes) {
    if (node.kind === 'softbreak' || node.kind === 'break') continue;
    if (node.kind === 'text' && node.value.trim() === '') continue;
    if (node.kind === 'image') return true;
    if (node.kind === 'embed') return !isNoteEmbed(node.file);
    if ('children' in node && Array.isArray(node.children)) {
      return startsWithImage(node.children);
    }
    return false;
  }
  return false;
}

/** An open section (glossary or book part) while the top level is walked. */
interface Section {
  /** The heading that opened the section. */
  heading: HeadingNode;
  /** US-026: the part the section's blocks go to; null for a glossary. */
  part: {rule: BookPart['rule']; blocks: BlockNode[]} | null;
  level: number;
  line: number;
  text: string;
  terms: number;
  /** The visible text of the last term; null before the first term. */
  term: string | null;
}

/**
 * US-017 | AC-2, AC-3, AC-5, AC-9, AC-14: Plans the glossary of a note.
 *
 * Walks `root` only, so a heading inside a callout, quote or list item never
 * matches and is never a term (AC-2, AC-8). A heading of level `n` (1 to 6)
 * whose visible text from `headings` has the comparison form of a key mapped
 * to `glossary` opens a section that runs to the next top-level heading of
 * level `n` or less (AC-3). Inside it a heading of level `n + 1` is a term:
 * run-in when the very next block is a paragraph that does not start with an
 * image (AC-4), else alone (AC-5);
 * a heading of level `n + 2` or deeper after the first term is `in-term` with
 * `HEADING_IN_TERM` (AC-14). A section without a term gives
 * `HEADING_RULE_NO_TERMS` at its heading's line (AC-9; a level-6 heading has
 * no sub-level and always gives it). US-018 AC-2: every non-heading block
 * after a term until the section ends is in `explanations`. US-022 AC-1:
 * every heading inside a section is in `inSection`. US-026 AC-1: a heading
 * mapped to `colophon` or `back-notes` opens a section by the same rule (the
 * one decider of sections, SCAR-017); its blocks, deeper headings included,
 * are collected in `parts` and are no terms or explanations. US-022 AC-1,
 * AC-2: `marks` (the lines of the headings that an `o2t-book-part` block gave a role) take
 * the place of the rule of their heading text; see {@link BookPartMark}. Empty headings (no entry in `headings`,
 * US-002 AC-7) take no part. Assumes `headings` was built from `root`. Never
 * changes its input; the same input gives the same plan.
 */
export function findGlossary(
  root: readonly BlockNode[],
  headings: HeadingIndex,
  table: ReadonlyMap<string, HeadingRule>,
  marks: ReadonlyMap<number, BookPartMark> = new Map(),
): GlossaryPlan {
  const roles = new Map<HeadingNode, GlossaryRole>();
  const consumed = new Set<BlockNode>();
  const explanations = new Set<BlockNode>();
  const inSection = new Set<HeadingNode>();
  const sections = new Set<HeadingNode>();
  const glossarySections: HeadingNode[] = [];
  const warnings: GlossaryWarning[] = [];
  const parts: BookPart[] = [];
  let section: Section | null = null;
  let hasTerms = false;

  const close = (): void => {
    if (section !== null && section.part === null && section.terms > 0) {
      sections.add(section.heading);
    }
    if (section !== null && section.part === null && section.terms === 0) {
      warnings.push({
        code: 'HEADING_RULE_NO_TERMS',
        message: `Heading "${section.text}" has the rule glossary but no headings one level below it; nothing was changed`,
        line: section.line,
      });
    }
    section = null;
  };

  root.forEach((block, position) => {
    if (block.kind !== 'heading') {
      const open = section;
      // US-026 AC-1: a block of a book part.
      if (open !== null && open.part !== null) {
        open.part.blocks.push(block);
        return;
      }
      // US-018 AC-2: inside a term until the section closes.
      if (open !== null && open.term !== null) explanations.add(block);
      return;
    }
    const info = headings.byNode.get(block);
    if (info === undefined) return;
    const open = section;
    if (open !== null && block.depth <= open.level) close();
    const current = section;
    // US-022 AC-1: a heading inside an open section never opens a rule.
    if (current !== null) inSection.add(block);
    // US-026 AC-1: a heading inside a part belongs to it and opens nothing.
    if (current !== null && current.part !== null) {
      current.part.blocks.push(block);
      return;
    }
    if (current !== null) {
      if (block.depth === current.level + 1) {
        const next = root[position + 1];
        const runIn =
          next?.kind === 'paragraph' && !startsWithImage(next.children)
            ? next
            : null;
        if (runIn !== null) consumed.add(runIn);
        roles.set(block, {kind: 'term', runIn});
        current.terms += 1;
        current.term = info.text;
        hasTerms = true;
      } else if (current.term !== null) {
        roles.set(block, {kind: 'in-term', term: current.term});
        warnings.push({
          code: 'HEADING_IN_TERM',
          message: `Heading "${info.text}" is inside the glossary term "${current.term}"; it is printed without number and outline entry`,
          line: block.line,
        });
      }
      return;
    }
    let rule = table.get(headingRuleKey(info.text));
    // US-022 AC-1, AC-2: a book-part block gives the heading its role,
    // whatever its text; against a different rule the block wins; a rule
    // mapped to `none` yields silently.
    const mark = marks.get(block.line);
    if (mark !== undefined) {
      if (rule !== undefined && rule !== 'none' && rule !== mark.role) {
        warnings.push({
          code: 'BOOK_PART_CONFLICT',
          message: `The heading "${info.text}" has the rule ${rule} but its note says book-part: ${mark.role}; the note wins`,
          line: block.line,
        });
      }
      rule = mark.role;
    }
    if (rule === 'colophon' || rule === 'back-notes') {
      const part = {rule, blocks: [] as BlockNode[]};
      parts.push({
        rule,
        heading: block,
        text: info.text,
        line: block.line,
        blocks: part.blocks,
      });
      section = {
        heading: block,
        part,
        level: block.depth,
        line: block.line,
        text: info.text,
        terms: 0,
        term: null,
      };
      return;
    }
    if (rule === 'glossary') {
      glossarySections.push(block);
      section = {
        heading: block,
        part: null,
        level: block.depth,
        line: block.line,
        text: info.text,
        terms: 0,
        term: null,
      };
    }
  });
  close();
  return {
    roles,
    consumed,
    explanations,
    inSection,
    sections,
    glossarySections,
    hasTerms,
    parts,
    warnings,
  };
}
