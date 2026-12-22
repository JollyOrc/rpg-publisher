// RPG Publisher US-023 (#110) AC-11, AC-13, AC-18: the Typst that tells which
// parts a page belongs to, for the header and the footer drawn from the model
// of slots (`furniture-slots.ts`). `o2t-roles(p)` answers the roles of page
// `p` in the one order of AC-13 (most specific first); the rule of a half takes
// the first of them that the preset overrides for that half. The page ranges
// are read from the markers `breaks.ts` writes, once each (SCAR-039); this
// file is their only reader. It changes no layout (SCAR-021). Pure: no
// Obsidian, Node, or I/O imports.
import type {FurniturePart} from '../layout/page-setup';
import type {MarkedPart} from '../presets/furniture';
import {PART_RANGE_LABELS} from './breaks';

/** What the layout needs to know about the parts a book has (decided in the conversion). */
export interface PartPages {
  /** The parts the book has a page of (a part it has not is never written). */
  present: ReadonlySet<FurniturePart>;
  /** The parts whose page ranges are marked (`markedParts`). */
  marks: ReadonlySet<MarkedPart>;
  /** The labels of the headings that open a glossary section: its range starts at their page. */
  glossaryHeads: readonly string[];
  /** The number of cover pages (the cover and its blank page); the cover is the first pages. */
  coverPages: number;
  /** `entries.fullImageHeader`: a full-image page prints the global slots. */
  fullImageHeader: boolean;
}

/**
 * RPG Publisher US-023 | AC-11, AC-18: true on page `p` when it lies in a
 * range `from` to `to` (labels of markers paired in document order, both
 * pages included). Reads where the markers fell and changes no layout.
 */
export const O2T_IN_HELPER = [
  '#let o2t-in(from, to, p, after: false) = {',
  '  query(from).zip(query(to)).any(((s, e)) => (if after { s.location().page() < p } else { s.location().page() <= p }) and p <= e.location().page())',
  '}',
].join('\n');

/**
 * RPG Publisher US-023 | AC-11 (G2-4): true on page `p` when it holds a page
 * that an entries chapter writes after its last entry (the same pages as
 * `o2t-tail-header`: from the last `<o2t-tail>` on or before `p` to the first
 * `<o2t-tail-end>` after it, but not a page where a level-1 heading starts).
 */
export const O2T_IN_TAIL_HELPER = [
  '#let o2t-in-tail(p) = {',
  '  let tails = query(<o2t-tail>).filter(m => m.location().page() <= p)',
  '  if tails.len() == 0 { return false }',
  '  let ends = query(selector(<o2t-tail-end>).after(tails.last().location()))',
  '  if ends.len() == 0 or ends.first().location().page() < p { return false }',
  '  not query(heading.where(level: 1)).any(h => h.location().page() == p)',
  '}',
].join('\n');

/** What `rolesCode` needs: the parts to tell, and what the book writes. */
export interface RolesAsk {
  /** The parts the preset overrides (they are told); the others are only skipped. */
  overridden: ReadonlySet<FurniturePart>;
  pages: PartPages;
  /** A picture has a page of its own (`o2t-placed-on`). */
  placed: boolean;
  /** Pages can be added by a break (`o2t-blank`). */
  breaks: boolean;
  /** An entries chapter is laid out. */
  entries: boolean;
}

/** The Typst helpers `rolesCode` calls, and the roles that keep the global slots away. */
export interface Roles {
  /** The `#let`s, in the order they are defined. */
  helpers: string[];
  /** The roles whose pages have no header and footer unless an override gives them (AC-11). */
  bare: string[];
  /** `o2t-blank` is called. */
  usesBlank: boolean;
}

/**
 * RPG Publisher US-023 | AC-11, AC-13: `o2t-roles(p)`, the roles of page `p`
 * in the order of AC-13: `placedPicture`, `fullImagePage` and `cover` each stand
 * alone (a page of the part has no other role: an `entriesChapter` override
 * never reaches a full-image page, G2-3); then `addedBlank` (not a padding page),
 * `padding`, `chapterOpening` (a page where a level-1 heading starts, but not
 * a colophon, contents or back-notes page, G2-2), `colophon`, `contents`,
 * `backNotes`, `glossary` (from its heading's page to its end marker's, so the
 * blank page a break adds after it is not in it, G2-1) and `entriesChapter`
 * (the chapter's pages and the pages after its last entry, G2-4).
 *
 * Only what the book has and what is asked is written: a range is told only
 * where its markers were written (`pages.marks`), the cover only when the cover is
 * overridden (its pages have no rule otherwise), the full-image page only
 * with `entries.fullImageHeader` or an override of it.
 */
export function rolesCode(ask: RolesAsk): Roles {
  const {overridden, pages, placed, breaks, entries} = ask;
  const helpers: string[] = [];
  const bare: string[] = [];
  const marked = (part: MarkedPart): boolean => pages.marks.has(part);
  const range = (part: MarkedPart): string => {
    const {start, end} = PART_RANGE_LABELS[part];
    // The padding starts on the page after the one that holds its start marker.
    return `o2t-in(<${start}>, <${end}>, p${part === 'padding' ? ', after: true' : ''})`;
  };
  const lines: string[] = [];
  const alone = (condition: string, role: string): void => {
    lines.push(`  if ${condition} { return ("${role}",) }`);
  };
  if (placed) {
    alone('o2t-placed-on(p).len() > 0', 'placedPicture');
    bare.push('placedPicture');
  }
  const fullImage =
    entries &&
    pages.present.has('fullImagePage') &&
    (pages.fullImageHeader || overridden.has('fullImagePage'));
  if (fullImage) {
    alone(
      'query(<o2t-entry>).any(m => m.value.at("layout", default: none) == "full-image" and m.value.page + 1 == p)',
      'fullImagePage',
    );
    if (!pages.fullImageHeader) bare.push('fullImagePage');
  }
  if (overridden.has('cover')) {
    alone(`p <= ${pages.coverPages}`, 'cover');
    bare.push('cover');
  }
  lines.push('  let r = ()');
  const usesBlank = breaks && overridden.has('addedBlank');
  const padded = marked('padding');
  if (usesBlank)
    lines.push(
      `  if o2t-blank(p)${padded ? ` and not ${range('padding')}` : ''} { r.push("addedBlank") }`,
    );
  if (padded) lines.push(`  if ${range('padding')} { r.push("padding") }`);
  const notOpenings = (['colophon', 'contents', 'backNotes'] as const).filter(
    marked,
  );
  lines.push(
    `  if query(heading.where(level: 1)).any(h => h.location().page() == p)${
      notOpenings.length === 0
        ? ''
        : ` and not (${notOpenings.map(range).join(' or ')})`
    } { r.push("chapterOpening") }`,
  );
  for (const part of ['colophon', 'contents', 'backNotes'] as const)
    if (marked(part)) lines.push(`  if ${range(part)} { r.push("${part}") }`);
  if (marked('glossary') && pages.glossaryHeads.length > 0) {
    helpers.push(
      `#let o2t-in-glossary(p) = {\n  let starts = (${pages.glossaryHeads
        .map((label) => `<${label}>`)
        .join(
          ', ',
        )}${pages.glossaryHeads.length === 1 ? ',' : ''}).filter(l => query(l).len() > 0).map(l => query(l).first().location().page())\n  starts.zip(query(<${PART_RANGE_LABELS.glossary.end}>).map(e => e.location().page())).any(((s, e)) => s <= p and p <= e)\n}`,
    );
    lines.push('  if o2t-in-glossary(p) { r.push("glossary") }');
  }
  if (entries && overridden.has('entriesChapter')) {
    helpers.push(O2T_IN_TAIL_HELPER);
    lines.push(
      '  if o2t-in(<o2t-chapter-start>, <o2t-entries-end>, p) or o2t-in-tail(p) { r.push("entriesChapter") }',
    );
  }
  lines.push('  r');
  const rangesUsed = lines.some((line) => line.includes('o2t-in('));
  return {
    helpers: [
      ...(rangesUsed ? [O2T_IN_HELPER] : []),
      ...helpers,
      `#let o2t-roles(p) = {\n${lines.join('\n')}\n}`,
    ],
    bare,
    usesBlank,
  };
}
