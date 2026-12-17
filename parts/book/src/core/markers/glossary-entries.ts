// RPG Publisher US-022 (#90) AC-5 to AC-8: assembled glossary entries. Compile
// writes one `o2t-glossary-entries` block at the end of the compiled note, one
// JSON object per line (`term`, `file`, `text`, and `notes` when the text
// calls footnotes), for each note with the
// property `glossary` that the book embeds or links to. This file is the only
// reader of the block (SCAR-039): `scanGlossaryEntries` takes it out of the
// tree (it is never printed) and `placeGlossaryEntries` puts the entries into
// the first glossary section as the term headings and run-in paragraphs a
// hand-written glossary has, sorted together with its terms (D5), so every
// later step (labels, links, page numbers, emission) sees an ordinary
// glossary. Which heading opens the section is decided by `findGlossary`
// (SCAR-017). Pure: no Obsidian, Node, or I/O imports.
import {
  indexHeadings,
  parseInline,
  visibleText,
  type BlockNode,
  type FootnoteDefNode,
  type HeadingNode,
  type InlineNode,
  type ParagraphNode,
} from '../parse';
import {findGlossary} from './glossary';
import type {BookPartMark} from './book-part';
import type {HeadingRule} from './heading-rules';
import {nameFold} from '../../../../../src/core/merge/name-key';

/** AC-7: the info string of the block (the writer is Compile, #90). */
export const GLOSSARY_ENTRIES_BLOCK_LANG = 'o2t-glossary-entries';

/**
 * AC-5 (#93): one footnote an entry's text calls, as Compile hands it over:
 * the label the note wrote and the definition's text (one paragraph of inline
 * Markdown).
 */
export interface GlossaryNote {
  label: string;
  text: string;
}

/** AC-5: one assembled entry. */
export interface GlossaryEntry {
  /** The note's name as Compile writes it. */
  term: string;
  /** The note's file name as written, for the duplicate warning. */
  file: string;
  /** The explanation: one paragraph of inline Markdown. */
  text: string;
  /** AC-5 (#93): the definitions of the footnotes the text calls, by label. */
  notes: GlossaryNote[];
  /** The source line of the entry's line in the block. */
  line: number;
}

/** One warning of the scan or the placement. */
export interface GlossaryEntriesWarning {
  code:
    | 'GLOSSARY_ENTRY_INVALID'
    | 'GLOSSARY_TERM_DUPLICATE'
    | 'GLOSSARY_NO_SECTION'
    | 'FOOTNOTE_UNDEFINED';
  message: string;
  line: number;
}

/** What {@link scanGlossaryEntries} returns. */
export interface GlossaryEntriesScan {
  /** The tree with every top-level block taken out. */
  root: BlockNode[];
  /** The entries of every block, in order. */
  entries: GlossaryEntry[];
  warnings: GlossaryEntriesWarning[];
}

/** The entry one line of the block holds, or null when it is none. */
function readLine(text: string, line: number): GlossaryEntry | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return null;
  }
  const {
    term,
    file,
    text: explanation,
    notes: rawNotes,
  } = data as Record<string, unknown>;
  const notes: GlossaryNote[] = [];
  if (rawNotes !== undefined) {
    if (!Array.isArray(rawNotes)) return null;
    for (const item of rawNotes as unknown[]) {
      if (typeof item !== 'object' || item === null) return null;
      const {label, text} = item as Record<string, unknown>;
      if (typeof label !== 'string' || typeof text !== 'string') return null;
      if (label === '' || /[\s\]]/.test(label) || text.trim() === '') {
        return null;
      }
      notes.push({label, text: text.trim()});
    }
  }
  if (
    typeof term !== 'string' ||
    typeof file !== 'string' ||
    typeof explanation !== 'string' ||
    term.trim() === '' ||
    explanation.trim() === ''
  ) {
    return null;
  }
  return {term: term.trim(), file, text: explanation.trim(), notes, line};
}

/**
 * AC-7 (SCAR-034, SCAR-039, SCAR-041): takes every `o2t-glossary-entries`
 * block at the top level out of `root` and reads its lines. A line that is no
 * entry (not JSON, no `term`, `file` or `text` text, an empty term or text)
 * gives `GLOSSARY_ENTRY_INVALID` at its line and is dropped. A block inside a
 * quote, callout or list is not read: it stays an ordinary code block.
 */
export function scanGlossaryEntries(
  root: readonly BlockNode[],
): GlossaryEntriesScan {
  const entries: GlossaryEntry[] = [];
  const warnings: GlossaryEntriesWarning[] = [];
  const out: BlockNode[] = [];
  for (const block of root) {
    if (block.kind !== 'code' || block.lang !== GLOSSARY_ENTRIES_BLOCK_LANG) {
      out.push(block);
      continue;
    }
    block.value.split('\n').forEach((text, index) => {
      if (text.trim() === '') return;
      const line = block.line + 1 + index;
      const entry = readLine(text, line);
      if (entry === null) {
        warnings.push({
          code: 'GLOSSARY_ENTRY_INVALID',
          message: `A line of an ${GLOSSARY_ENTRIES_BLOCK_LANG} block is not an entry; the line is dropped`,
          line,
        });
      } else entries.push(entry);
    });
  }
  return {root: out, entries, warnings};
}

/** What {@link placeGlossaryEntries} returns. */
export interface GlossaryPlacement {
  /** `root` with the entries in the first glossary section; `root` itself when none is added. */
  root: BlockNode[];
  /** The heading of the section that received them; null when none did. */
  section: HeadingNode | null;
  /** The blocks written for the entries. */
  inserted: ReadonlySet<BlockNode>;
  /** The heading blocks of the section's hand-written terms, before the entries came. */
  termHeadings: readonly BlockNode[];
  warnings: GlossaryEntriesWarning[];
}

/** The comparison form of a term: NFC, case ignored, blanks collapsed. */
const termKey = (text: string): string =>
  nameFold(text).replace(/\s+/g, ' ').trim();

/** Unicode root collation, case and accents at the second level only (D5). */
const COLLATOR = new Intl.Collator('und', {sensitivity: 'base'});

/**
 * AC-5 (#93, SCAR-011): the label of an entry's footnote in the book. It
 * holds a blank, which no label an author can write holds (`[^a b]` is no
 * reference), so it is unique against every footnote of the book, the ones
 * that come later included, and against the footnotes of other entries (a
 * note is one entry, and its file name is in the label). It is also what a
 * warning names.
 */
const entryNoteLabel = (label: string, file: string): string =>
  `${label} in ${file}`;

/** `nodes` with every `footnote-ref` replaced by `change(ref)` (null drops it). */
function mapRefs(
  nodes: readonly InlineNode[],
  change: (label: string, line: number) => string | null,
): InlineNode[] {
  const out: InlineNode[] = [];
  for (const node of nodes) {
    if (node.kind === 'footnote-ref') {
      const label = change(node.label, node.line);
      if (label !== null) out.push({...node, label});
    } else if (node.kind !== 'inline-footnote' && 'children' in node) {
      const children = (node as {children: InlineNode[]}).children;
      out.push({...node, children: mapRefs(children, change)});
    } else out.push(node);
  }
  return out;
}

/** One term of the section: its heading and the blocks up to the next term. */
interface TermGroup {
  text: string;
  blocks: BlockNode[];
}

/**
 * AC-7, AC-8, D5, D6: puts `entries` into the first glossary section of
 * `root`: the first section with the glossary role (a `book-part: glossary`
 * block, a built-in or preset heading rule), with or without hand-written
 * terms; a section that only holds an intro gets its terms from the entries,
 * so it no longer gives `HEADING_RULE_NO_TERMS` (US-017 AC-9).
 * - An entry whose term equals (case ignored) a term of that section, or an
 *   earlier entry's, is not added: `GLOSSARY_TERM_DUPLICATE`, quoting the term
 *   as already there and the note's file name as written.
 * - Without a section: nothing is added and `GLOSSARY_NO_SECTION` is given
 *   once, with the number of entries found.
 * - When at least one entry is added, the terms of the section, hand-written
 *   and assembled, are sorted by the root collation, case ignored (a stable
 *   sort); the blocks before the first term stay first. With none added the
 *   section keeps its order.
 * Each entry is a term heading one level below the section's heading and one
 * paragraph (inline Markdown), as a hand-written run-in term is; both carry
 * the line of the block, so no heading-keyed step sees a second heading at
 * the line of a real one. Never changes its input.
 */
export function placeGlossaryEntries(
  root: readonly BlockNode[],
  entries: readonly GlossaryEntry[],
  table: ReadonlyMap<string, HeadingRule>,
  marks: ReadonlyMap<number, BookPartMark>,
): GlossaryPlacement {
  const none: GlossaryPlacement = {
    root: [...root],
    section: null,
    inserted: new Set(),
    termHeadings: [],
    warnings: [],
  };
  if (entries.length === 0) return none;
  const headings = indexHeadings(root, {dropImages: true});
  const plan = findGlossary(root, headings, table, marks);
  const section = plan.glossarySections[0];
  if (section === undefined) {
    return {
      ...none,
      warnings: [
        {
          code: 'GLOSSARY_NO_SECTION',
          message: `${entries.length} glossary ${entries.length === 1 ? 'entry' : 'entries'} found but the book has no glossary section; add a note with book-part: glossary`,
          line: entries[0]!.line,
        },
      ],
    };
  }
  const start = root.indexOf(section);
  let end = start + 1;
  while (
    end < root.length &&
    !(
      root[end]!.kind === 'heading' &&
      (root[end] as HeadingNode).depth <= section.depth
    )
  ) {
    end += 1;
  }
  const preamble: BlockNode[] = [];
  const groups: TermGroup[] = [];
  for (const block of root.slice(start + 1, end)) {
    if (block.kind === 'heading' && plan.roles.get(block)?.kind === 'term') {
      groups.push({
        text: headings.byNode.get(block)?.text ?? '',
        blocks: [block],
      });
    } else (groups.at(-1)?.blocks ?? preamble).push(block);
  }
  const known = new Map(groups.map((g) => [termKey(g.text), g.text]));
  const warnings: GlossaryEntriesWarning[] = [];
  const inserted = new Set<BlockNode>();
  const added: TermGroup[] = [];
  for (const entry of entries) {
    const key = termKey(entry.term);
    const present = known.get(key);
    if (present !== undefined) {
      warnings.push({
        code: 'GLOSSARY_TERM_DUPLICATE',
        message: `The glossary already has the term "${present}"; "${entry.file}" not added`,
        line: entry.line,
      });
      continue;
    }
    known.set(key, entry.term);
    const heading: HeadingNode = {
      kind: 'heading',
      depth: section.depth + 1,
      children: [{kind: 'text', value: entry.term, line: entry.line}],
      line: entry.line,
    };
    // AC-5 (#93): a reference takes the book-unique label of the definition
    // the note held; one without a definition warns as in the body and is
    // left out, as the body leaves it (it never borrows a chapter's).
    const defined = new Set(entry.notes.map((n) => n.label));
    const missing = new Set<string>();
    const paragraph: ParagraphNode = {
      kind: 'paragraph',
      children: mapRefs(parseInline(entry.text, entry.line), (label) => {
        if (defined.has(label)) return entryNoteLabel(label, entry.file);
        missing.add(label);
        return null;
      }),
      line: entry.line,
    };
    for (const label of missing) {
      warnings.push({
        code: 'FOOTNOTE_UNDEFINED',
        message: `Footnote "${label}" has no definition`,
        line: entry.line,
      });
    }
    const notes: FootnoteDefNode[] = entry.notes.map((n) => ({
      kind: 'footnote-def',
      label: entryNoteLabel(n.label, entry.file),
      children: [
        {
          kind: 'paragraph',
          children: parseInline(n.text, entry.line),
          line: entry.line,
        },
      ],
      line: entry.line,
    }));
    inserted.add(heading);
    inserted.add(paragraph);
    for (const note of notes) inserted.add(note);
    added.push({
      text: visibleText(heading.children),
      blocks: [heading, paragraph, ...notes],
    });
  }
  if (added.length === 0) return {...none, warnings};
  const sorted = [...groups, ...added].sort((a, b) =>
    COLLATOR.compare(a.text, b.text),
  );
  return {
    root: [
      ...root.slice(0, start + 1),
      ...preamble,
      ...sorted.flatMap((g) => g.blocks),
      ...root.slice(end),
    ],
    section,
    inserted,
    termHeadings: groups.map((g) => g.blocks[0]!),
    warnings,
  };
}
