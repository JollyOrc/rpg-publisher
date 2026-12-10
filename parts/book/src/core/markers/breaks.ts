// US-051 AC-1, AC-4 to AC-6: the `o2t-break` block. Finds every block, takes
// it out of the tree (it is a marker, never printed), reads its rule and
// attaches it to the next top-level heading after it. Pure: no Obsidian,
// Node, or I/O imports. The only place in `src` that reads `o2t-break` code
// nodes (SCAR-039); the writer is Vault Compiler US-9.8, the rule is applied
// by emit/breaks.ts (US-051 AC-2).
import type {BreakRule} from '../layout/page-setup';
import type {BlockNode, CodeNode, HeadingNode} from '../parse';

/** The info string of a break block (AC-1). */
export const BREAK_BLOCK_LANG = 'o2t-break';

/** US-051 AC-4 to AC-6: one warning of the scan. */
export interface BreakWarning {
  code: 'BREAK_RULE_INVALID' | 'BREAK_NO_HEADING' | 'BREAK_IN_CONTAINER';
  message: string;
  line: number;
}

/** US-051 AC-1: what the scan returns. */
export interface BreakBlockScan {
  /** The tree with every `o2t-break` block taken out. */
  root: BlockNode[];
  /** The next top-level heading after each block → its rules, in note order. */
  noteRules: Map<BlockNode, BreakRule[]>;
  warnings: BreakWarning[];
}

const isBreakBlock = (block: BlockNode | undefined): block is CodeNode =>
  block?.kind === 'code' && block.lang === BREAK_BLOCK_LANG;

const RULES: readonly BreakRule[] = ['page', 'right', 'left'];

/** AC-1: the body as a rule, or null when it is none of the three words. */
const ruleOfBody = (body: string): BreakRule | null => {
  const word = body.trim().toLowerCase();
  return (RULES as readonly string[]).includes(word)
    ? (word as BreakRule)
    : null;
};

const same = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * US-051 AC-1 to AC-6: takes every `o2t-break` block out of `root` (at any
 * depth, so none is ever printed) and reads it:
 * - at the top level, a valid block's rule waits for the next top-level
 *   heading and is attached to it (several blocks merge, in note order);
 * - a valid body that is not `page`, `right` or `left` → `BREAK_RULE_INVALID`
 *   at the block's line, the block is dropped;
 * - rules still waiting at the end of the note → one `BREAK_NO_HEADING` per
 *   block, at its line;
 * - inside a quote, callout, list item or footnote definition (any depth) →
 *   `BREAK_IN_CONTAINER`, not read and not printed (SCAR-041: the container
 *   is known from the tree, not from line starts).
 * Runs after the other marker scans, before any step reads the tree
 * (SCAR-034).
 */
export function scanBreakBlocks(root: readonly BlockNode[]): BreakBlockScan {
  const noteRules = new Map<BlockNode, BreakRule[]>();
  const warnings: BreakWarning[] = [];

  const level = (
    blocks: readonly BlockNode[],
    inContainer: boolean,
  ): BlockNode[] => {
    const out: BlockNode[] = [];
    // Rules of top-level blocks waiting for the next top-level heading.
    let pending: {rule: BreakRule; line: number}[] = [];
    for (const block of blocks) {
      if (isBreakBlock(block)) {
        if (inContainer) {
          warnings.push({
            code: 'BREAK_IN_CONTAINER',
            message:
              'o2t-break block inside a quote or callout; not read and not printed',
            line: block.line,
          });
        } else {
          const rule = ruleOfBody(block.value);
          if (rule === null) {
            warnings.push({
              code: 'BREAK_RULE_INVALID',
              message: `The o2t-break block says "${block.value.trim()}", which is not page, right or left; the block is dropped`,
              line: block.line,
            });
          } else {
            pending.push({rule, line: block.line});
          }
        }
        continue;
      }
      const kept = inner(block, inContainer);
      if (!inContainer && kept.kind === 'heading') {
        if (pending.length > 0) {
          const list = noteRules.get(kept) ?? [];
          for (const {rule} of pending) list.push(rule);
          noteRules.set(kept, list);
          pending = [];
        }
      }
      out.push(kept);
    }
    for (const {line} of pending) {
      warnings.push({
        code: 'BREAK_NO_HEADING',
        message:
          'An o2t-break block with no heading after it; the block is dropped',
        line,
      });
    }
    return out;
  };

  const inner = (block: BlockNode, inContainer: boolean): BlockNode => {
    switch (block.kind) {
      case 'blockquote': {
        const children = level(block.children, true);
        return same(children, block.children) ? block : {...block, children};
      }
      case 'item':
      case 'footnote-def': {
        const children = level(block.children, inContainer);
        return same(children, block.children) ? block : {...block, children};
      }
      case 'list': {
        const children = block.children.map((item) => {
          const kept = inner(item, inContainer);
          return kept as typeof item;
        });
        return same(children, block.children) ? block : {...block, children};
      }
      default:
        return block;
    }
  };

  return {root: level(root, false), noteRules, warnings};
}

/**
 * US-051 AC-7: attaches the exported note's own `typst-break` rule to its
 * first top-level heading (the plugin reads the key and passes it in).
 */
export function attachNoteBreak(
  scan: BreakBlockScan,
  rule: BreakRule,
): BreakBlockScan {
  const first = scan.root.find(
    (block): block is HeadingNode => block.kind === 'heading',
  );
  if (first === undefined) return scan;
  const noteRules = new Map(scan.noteRules);
  noteRules.set(first, [rule, ...(noteRules.get(first) ?? [])]);
  return {...scan, noteRules};
}
